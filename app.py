"""DevVerify - Flask backend.

Serves the single-page front end (templates/index.html + static/) and a small
JSON API backed by SQLite.

The front end also works on its own ("Local Mode": data stays in the browser).
This backend adds optional persistence and sync on top of it.

Run:
    python app.py                      # http://127.0.0.1:5000
    flask --app app run                # same thing via the Flask CLI
"""
import json
import os
import re
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

from flask import Flask, g, jsonify, render_template, request

BASE_DIR = Path(__file__).resolve().parent
VERSION = "1.0.0"
MAX_BODY_BYTES = 8 * 1024 * 1024  # 8 MB per request
ID_RE = re.compile(r"^[A-Za-z0-9_\-]{1,64}$")  # certificate / record ids

SCHEMA = """
CREATE TABLE IF NOT EXISTS app_state (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    data TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS certificates (
    cid TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cid TEXT NOT NULL,
    sha256 TEXT NOT NULL,
    data TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE (cid, sha256)
);
CREATE TABLE IF NOT EXISTS appeals (
    cid TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS reasoning_records (
    record_id TEXT PRIMARY KEY,
    cid TEXT,
    data TEXT NOT NULL,
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS viva_audit (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT,
    action TEXT,
    data TEXT NOT NULL,
    created_at TEXT NOT NULL
);
"""


def utc_now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def valid_id(value):
    return isinstance(value, str) and bool(ID_RE.match(value))


def create_app(db_path=None):
    app = Flask(__name__)
    app.config["MAX_CONTENT_LENGTH"] = MAX_BODY_BYTES
    app.config["DB_PATH"] = str(
        db_path or os.getenv("DEVVERIFY_DB") or BASE_DIR / "instance" / "devverify.db"
    )
    Path(app.config["DB_PATH"]).parent.mkdir(parents=True, exist_ok=True)

    con = sqlite3.connect(app.config["DB_PATH"])
    con.executescript(SCHEMA)
    con.commit()
    con.close()

    # ------------------------------------------------------------ helpers
    def get_db():
        if "db" not in g:
            g.db = sqlite3.connect(app.config["DB_PATH"])
            g.db.row_factory = sqlite3.Row
        return g.db

    @app.teardown_appcontext
    def close_db(_exc):
        db = g.pop("db", None)
        if db is not None:
            db.close()

    def json_body():
        body = request.get_json(silent=True)
        return body if isinstance(body, dict) else None

    def bad_request(message):
        return jsonify(success=False, error=message), 400

    def upsert_certificate(db, cert):
        cid = cert.get("cid")
        if not valid_id(cid):
            raise ValueError("certificate needs a valid 'cid'")
        db.execute(
            "INSERT INTO certificates (cid, data, updated_at) VALUES (?, ?, ?) "
            "ON CONFLICT(cid) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at",
            (cid, json.dumps(cert), utc_now()),
        )

    def count_certificates(db):
        return db.execute("SELECT COUNT(*) FROM certificates").fetchone()[0]

    # ------------------------------------------------------------- pages
    @app.get("/")
    def index():
        return render_template("index.html")

    # --------------------------------------------------------------- API
    @app.get("/api/health")
    def health():
        return jsonify(
            status="healthy",
            version=VERSION,
            totalCertificates=count_certificates(get_db()),
        )

    @app.get("/api/state")
    def get_state():
        row = get_db().execute("SELECT data, updated_at FROM app_state WHERE id = 1").fetchone()
        if row is None:
            return jsonify(data=None)
        return jsonify(data=json.loads(row["data"]), updatedAt=row["updated_at"])

    @app.post("/api/state")
    def save_state():
        body = json_body()
        if body is None or not isinstance(body.get("data"), dict):
            return bad_request("expected JSON like {\"data\": {...}}")
        db = get_db()
        db.execute(
            "INSERT INTO app_state (id, data, updated_at) VALUES (1, ?, ?) "
            "ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at",
            (json.dumps(body["data"]), utc_now()),
        )
        db.commit()
        return jsonify(success=True)

    @app.get("/api/certificates")
    def list_certificates():
        rows = get_db().execute("SELECT cid, data FROM certificates ORDER BY updated_at DESC").fetchall()
        return jsonify({r["cid"]: json.loads(r["data"]) for r in rows})

    @app.get("/api/certificates/<cid>")
    def get_certificate(cid):
        if not valid_id(cid):
            return bad_request("invalid certificate id")
        row = get_db().execute("SELECT data FROM certificates WHERE cid = ?", (cid,)).fetchone()
        if row is None:
            return jsonify(success=False, error="certificate not found"), 404
        return jsonify(json.loads(row["data"]))

    @app.post("/api/certificates")
    def save_certificate():
        body = json_body()
        if body is None:
            return bad_request("expected a JSON object")
        db = get_db()
        try:
            upsert_certificate(db, body)
        except ValueError as exc:
            return bad_request(str(exc))
        db.commit()
        return jsonify(success=True)

    @app.post("/api/reasoning")
    def save_reasoning():
        body = json_body()
        if body is None or not valid_id(body.get("recordId")):
            return bad_request("expected a JSON object with a valid 'recordId'")
        cid = body.get("cid") if valid_id(body.get("cid")) else None
        db = get_db()
        db.execute(
            "INSERT OR REPLACE INTO reasoning_records (record_id, cid, data, created_at) VALUES (?, ?, ?, ?)",
            (body["recordId"], cid, json.dumps(body), utc_now()),
        )
        db.commit()
        return jsonify(success=True)

    @app.post("/api/viva/audit")
    def save_viva_audit():
        body = json_body()
        if body is None or not isinstance(body.get("action"), str):
            return bad_request("expected a JSON object with an 'action'")
        session_id = body.get("sessionId") if isinstance(body.get("sessionId"), str) else None
        db = get_db()
        db.execute(
            "INSERT INTO viva_audit (session_id, action, data, created_at) VALUES (?, ?, ?, ?)",
            (session_id, body["action"][:200], json.dumps(body), utc_now()),
        )
        db.commit()
        return jsonify(success=True)

    @app.post("/api/sync")
    def sync():
        body = json_body()
        if body is None:
            return bad_request("expected {\"certs\": {...}, \"subs\": [...], \"appeals\": {...}}")
        certs = body.get("certs") if isinstance(body.get("certs"), dict) else {}
        subs = body.get("subs") if isinstance(body.get("subs"), list) else []
        appeals = body.get("appeals") if isinstance(body.get("appeals"), dict) else {}

        db = get_db()
        n_certs = n_subs = 0
        for key, cert in certs.items():
            if isinstance(cert, dict) and valid_id(key):
                upsert_certificate(db, {**cert, "cid": key})
                n_certs += 1
        for sub in subs:
            if isinstance(sub, dict) and valid_id(sub.get("cid")) and isinstance(sub.get("sha256"), str) \
                    and len(sub["sha256"]) <= 64:
                cur = db.execute(
                    "INSERT OR IGNORE INTO submissions (cid, sha256, data, created_at) VALUES (?, ?, ?, ?)",
                    (sub["cid"], sub["sha256"], json.dumps(sub), utc_now()),
                )
                n_subs += cur.rowcount
        for cid, appeal in appeals.items():
            if valid_id(cid):
                db.execute(
                    "INSERT INTO appeals (cid, data, updated_at) VALUES (?, ?, ?) "
                    "ON CONFLICT(cid) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at",
                    (cid, json.dumps(appeal), utc_now()),
                )
        db.commit()

        cert_rows = db.execute("SELECT cid, data FROM certificates").fetchall()
        sub_rows = db.execute("SELECT data FROM submissions ORDER BY id").fetchall()
        return jsonify(
            success=True,
            message=f"Received {n_certs} certificates and {n_subs} new submissions. "
                    f"Server now holds {len(cert_rows)} certificates.",
            serverCerts={r["cid"]: json.loads(r["data"]) for r in cert_rows},
            serverSubmissions=[json.loads(r["data"]) for r in sub_rows],
        )

    @app.post("/api/ai")
    def ai_not_configured():
        # Intentionally not implemented. Add your own provider call here and keep
        # any API key in an environment variable on the server, never in the browser.
        return jsonify(error="AI endpoint is not configured on this server."), 501

    # ---------------------------------------------------- errors / headers
    def wants_json():
        return request.path.startswith("/api/")

    @app.errorhandler(404)
    def not_found(err):
        if wants_json():
            return jsonify(success=False, error="not found"), 404
        return err

    @app.errorhandler(405)
    def method_not_allowed(err):
        if wants_json():
            return jsonify(success=False, error="method not allowed"), 405
        return err

    @app.errorhandler(413)
    def too_large(_err):
        return jsonify(success=False, error="payload too large (limit 8 MB)"), 413

    @app.after_request
    def security_headers(resp):
        resp.headers.setdefault("X-Content-Type-Options", "nosniff")
        resp.headers.setdefault("X-Frame-Options", "DENY")
        resp.headers.setdefault("Referrer-Policy", "no-referrer")
        return resp

    return app


if __name__ == "__main__":
    create_app().run(
        host=os.getenv("HOST", "127.0.0.1"),
        port=int(os.getenv("PORT", "5000")),
        debug=os.getenv("FLASK_DEBUG") == "1",
    )

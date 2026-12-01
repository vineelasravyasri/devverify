# DevVerify

Code verification, security analysis and voice viva in one web tool.
It gives **evidence** about code originality and understanding, not an automated verdict.
**Author:** Vineela Sravya Sri Magaapu, International Institute of Technology and Sciences, Rajahmundry
## Problem

Students and developers can paste code they cannot explain. DevVerify scans the code
and then asks the author to explain it.

## Features

- Security scan mapped to CWE/OWASP, with fix advice (16 languages detected)
- AI-associated block flags (evidence for a human reviewer, not an accusation)
- AST-style structure analysis and dead-code detection
- Winnowing-based similarity comparison (the technique used by MOSS) with side-by-side diff
- Voice viva with dynamic questions, plus a Code Behaviour and Reasoning Lab
- Digital certificate (SHA-256 fingerprint + QR) with verify page and PDF export
- Role-based dashboards: Student, Teacher, Developer, Examiner/Reviewer
- Light / dark theme

## Tech stack

- Front end: HTML, CSS, vanilla JavaScript, Web Speech API (voice works best in Chrome/Edge)
- Back end (optional): Python, Flask, SQLite

## Project structure

```text
devverify/
  app.py                 Flask app + JSON API (SQLite)
  requirements.txt
  templates/index.html   Page shell
  static/css/            main.css, chatbot.css, viva.css
  static/js/             app.js, addons.js, chatbot.js, viva.js
  scripts/build_pages.py Builds docs/ for GitHub Pages (Local Mode demo)
  tests/test_api.py      API tests (unittest)
  screenshots/           Add your screenshots here
```

## How to run

```bash
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python app.py                    # open http://127.0.0.1:5000
```

Without the backend, you can also open the page from any static host: the app then runs in
**Local Mode** and keeps its data in your browser (localStorage).

Run the tests:

```bash
python -m unittest discover -s tests -v
```

Optional settings (environment variables): `HOST` (default 127.0.0.1), `PORT` (default 5000),
`DEVVERIFY_DB` (SQLite file path), `FLASK_DEBUG=1` (development only).

## API

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/health` | Status, version, certificate count |
| GET / POST | `/api/state` | Save / load the app state |
| GET / POST | `/api/certificates` | List / save certificates |
| GET | `/api/certificates/<cid>` | Fetch one certificate |
| POST | `/api/sync` | Merge certificates, submissions and appeals |
| POST | `/api/reasoning` | Store a reasoning-lab record |
| POST | `/api/viva/audit` | Store a viva audit entry |
| POST | `/api/ai` | Returns 501 (not configured, see below) |

## Limitations (please read)

- **Prototype.** Login is a browser-side demo only. It is not real authentication.
- The reviewer PIN is a demo value stored in the front-end code. Do not rely on it for security.
- The API has **no authentication**. Run it locally or with demo data; do not expose it publicly
  with real student data.
- The AI chat endpoint (`/api/ai`) is intentionally not implemented. If you add one, keep the
  provider API key on the server (environment variable), never in the browser.
- Similarity uses a winnowing technique like the one MOSS uses. DevVerify is not MOSS and is not
  affiliated with it.
- Submitted code is never executed. The Reasoning Lab compares the output you type in.
- `API_KEY = "REDACTED_DEMO_KEY"` inside the sample code is a deliberately vulnerable example for the scanner, not a real key.

## GitHub Pages demo (Local Mode)

```bash
python scripts/build_pages.py
```

Remove `docs/` from `.gitignore`, commit, then GitHub -> Settings -> Pages -> Branch `main`,
folder `/docs`. The Pages version has no backend, so it runs in Local Mode.

## Screenshots


| Home | Scan result |
|---|---|
| ![Home](screenshots/home.png) | ![Scan](screenshots/scan.png) |

| Voice viva | Certificate |
|---|---|
| ![Viva](screenshots/viva.png) | ![Certificate](screenshots/certificate.png) |

## License

MIT License. See the LICENSE file.

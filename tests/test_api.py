import re
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app import create_app  # noqa: E402


class ApiTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.app = create_app(Path(self.tmp.name) / "test.db")
        self.client = self.app.test_client()

    def tearDown(self):
        self.tmp.cleanup()

    def test_index_and_assets_are_served(self):
        page = self.client.get("/")
        self.assertEqual(page.status_code, 200)
        html = page.get_data(as_text=True)
        self.assertIn("DevVerify", html)
        assets = re.findall(r'(?:href|src)="(static/[^"]+)"', html)
        self.assertGreaterEqual(len(assets), 7)
        for path in assets:
            resp = self.client.get("/" + path)
            self.assertEqual(resp.status_code, 200, path)
            resp.close()

    def test_health_counts_certificates(self):
        self.assertEqual(self.client.get("/api/health").get_json()["totalCertificates"], 0)
        self.client.post("/api/certificates", json={"cid": "CA-1A2B3C4D", "trust": 88})
        data = self.client.get("/api/health").get_json()
        self.assertEqual(data["status"], "healthy")
        self.assertEqual(data["totalCertificates"], 1)

    def test_certificate_roundtrip_and_validation(self):
        self.assertEqual(self.client.post("/api/certificates", json={"cid": "CA-1", "trust": 70}).status_code, 200)
        self.assertEqual(self.client.get("/api/certificates/CA-1").get_json()["trust"], 70)
        self.assertEqual(self.client.get("/api/certificates/CA-NOPE").status_code, 404)
        self.assertEqual(self.client.post("/api/certificates", json={"cid": "bad id!"}).status_code, 400)
        self.assertEqual(self.client.post("/api/certificates", data="not json").status_code, 400)

    def test_sync_merges_and_returns_server_data(self):
        payload = {
            "certs": {"CA-AAA": {"cid": "CA-AAA", "trust": 91}},
            "subs": [{"name": "a", "code": "print(1)", "cid": "CA-AAA", "sha256": "ab" * 32}],
            "appeals": {"CA-AAA": {"reason": "test"}},
        }
        first = self.client.post("/api/sync", json=payload).get_json()
        self.assertTrue(first["success"])
        self.assertIn("CA-AAA", first["serverCerts"])
        self.assertEqual(len(first["serverSubmissions"]), 1)
        again = self.client.post("/api/sync", json=payload).get_json()  # idempotent
        self.assertEqual(len(again["serverSubmissions"]), 1)

    def test_state_roundtrip(self):
        self.assertIsNone(self.client.get("/api/state").get_json()["data"])
        self.client.post("/api/state", json={"data": {"subs": [], "certs": {}}})
        self.assertEqual(self.client.get("/api/state").get_json()["data"]["certs"], {})
        self.assertEqual(self.client.post("/api/state", json={"data": "nope"}).status_code, 400)

    def test_reasoning_and_audit(self):
        ok = self.client.post("/api/reasoning", json={"recordId": "r-1", "cid": "CA-1", "matched": True})
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(self.client.post("/api/reasoning", json={"cid": "CA-1"}).status_code, 400)
        self.assertEqual(self.client.post("/api/viva/audit", json={"action": "viva_started"}).status_code, 200)
        self.assertEqual(self.client.post("/api/viva/audit", json={}).status_code, 400)

    def test_ai_endpoint_is_not_configured(self):
        resp = self.client.post("/api/ai", json={"question": "hi"})
        self.assertEqual(resp.status_code, 501)
        self.assertIn("error", resp.get_json())

    def test_unknown_api_route_returns_json(self):
        resp = self.client.get("/api/does-not-exist")
        self.assertEqual(resp.status_code, 404)
        self.assertFalse(resp.get_json()["success"])


if __name__ == "__main__":
    unittest.main()

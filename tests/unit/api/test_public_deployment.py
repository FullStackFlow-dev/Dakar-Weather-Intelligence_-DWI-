from fastapi.testclient import TestClient

from app import main


def test_public_mode_rejects_writes_and_unlisted_routes(monkeypatch):
    monkeypatch.setattr(main, "PUBLIC_READ_ONLY", True)
    monkeypatch.setenv("DWI_INGEST_ENABLED", "false")
    with TestClient(main.app) as client:
        assert client.get("/health").status_code == 200
        assert client.post("/refresh").status_code == 403
        assert client.get("/docs").status_code == 403
        assert client.get("/unknown").status_code == 403

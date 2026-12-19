from app.main import collector_enabled


def test_public_api_does_not_collect_by_default(monkeypatch):
    monkeypatch.setenv("DWI_PUBLIC_READ_ONLY", "true")
    monkeypatch.setenv("DWI_INGEST_ENABLED", "true")
    monkeypatch.delenv("DWI_EMBEDDED_COLLECTOR", raising=False)
    assert not collector_enabled()


def test_free_preview_can_collect_with_read_only_api(monkeypatch):
    monkeypatch.setenv("DWI_PUBLIC_READ_ONLY", "true")
    monkeypatch.setenv("DWI_INGEST_ENABLED", "false")
    monkeypatch.setenv("DWI_EMBEDDED_COLLECTOR", "true")
    assert collector_enabled()


def test_local_collection_remains_enabled(monkeypatch):
    monkeypatch.delenv("DWI_EMBEDDED_COLLECTOR", raising=False)
    monkeypatch.setenv("DWI_PUBLIC_READ_ONLY", "false")
    monkeypatch.setenv("DWI_INGEST_ENABLED", "true")
    assert collector_enabled()
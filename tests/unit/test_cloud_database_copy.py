from app.deployment.copy_weather_database import main


def test_copy_is_disabled_without_target(monkeypatch):
    monkeypatch.delenv("DWI_TARGET_DATABASE_URL", raising=False)
    assert main() == 0

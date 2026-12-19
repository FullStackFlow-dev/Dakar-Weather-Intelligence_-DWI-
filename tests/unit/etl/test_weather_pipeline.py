from datetime import datetime, timezone

import pytest

from app.etl.weather_pipeline import normalize


def payload():
    return {
        "current": {"time": "2026-12-19T10:15", "temperature_2m": 28,
                    "relative_humidity_2m": 70, "wind_speed_10m": 18},
        "hourly": {"time": ["2026-12-19T10:00", "2026-12-19T11:00", "2026-12-19T12:00"],
                   "temperature_2m": [27, 29, 30], "relative_humidity_2m": [70, 65, 60],
                   "wind_speed_10m": [18, 36, 18]},
    }


def test_normalize_separates_current_and_forecast_and_converts_units():
    rows, rejected = normalize(payload())
    assert rejected == 0
    assert [r["kind"] for r in rows] == ["current", "forecast", "forecast"]
    assert rows[1]["valid_at"] == datetime(2026, 12, 19, 11, tzinfo=timezone.utc)
    assert rows[0]["wind_ms"] == 5
    assert rows[1]["wind_ms"] == 10
    assert rows[1]["pressure_hpa"] is None


def test_invalid_measurement_is_rejected_without_inventing_values():
    raw = payload()
    raw["hourly"]["relative_humidity_2m"][1] = 150
    rows, rejected = normalize(raw)
    assert rejected == 1
    assert len(rows) == 2


def test_misaligned_series_fail():
    raw = payload()
    raw["hourly"]["wind_speed_10m"].pop()
    with pytest.raises(ValueError, match="longueurs"):
        normalize(raw)


def test_duplicate_forecast_is_rejected():
    raw = payload()
    raw["hourly"]["time"][2] = raw["hourly"]["time"][1]
    rows, rejected = normalize(raw)
    assert len(rows) == 2
    assert rejected == 1


def test_optional_hourly_fields_are_normalized():
    raw = payload()
    raw["hourly"].update(wind_direction_10m=[90, 180, 270],
                         surface_pressure=[1010, 1011, 1012], precipitation=[0, 1.2, None])
    rows, rejected = normalize(raw)
    assert rejected == 0
    assert rows[1]["wind_direction_deg"] == 180
    assert rows[1]["pressure_hpa"] == 1011
    assert rows[1]["precipitation_mm"] == 1.2
    assert rows[2]["precipitation_mm"] is None


def test_forecasts_must_be_valid_after_collection():
    rows, rejected = normalize(payload(), datetime(2026, 12, 19, 11, 30, tzinfo=timezone.utc))
    assert rejected == 0
    assert [r["kind"] for r in rows] == ["current", "forecast"]
    assert rows[1]["valid_at"].hour == 12

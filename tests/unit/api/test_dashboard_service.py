from datetime import datetime

import pytest
from dashboard_fixtures import NOW, make_raw

from app.api.dashboard_service import UpstreamDataError, build_dashboard

def test_current_conditions_mapping():
    c = build_dashboard(make_raw()).current
    assert (c.temperature_c, c.feels_like_c, c.humidity_pct, c.wind_kmh, c.pressure_hpa) == (28.4, 31.6, 78, 24, 1011)
    assert c.wind_direction == "NO" and c.condition == "partly" and c.condition_label == "Partiellement nuageux"


def test_forecast_starts_today_and_has_seven_days():
    f = build_dashboard(make_raw()).forecast
    assert len(f) == 7
    assert f[0].label == "Ven." and f[0].max_c == 28 and f[0].min_c == 24 and f[0].rain_mm == 2.0  # 2026-12-18 est un vendredi
    assert [x.label for x in f][:3] == ["Ven.", "Sam.", "Dim."]


def test_incomplete_forecast_day_is_skipped_not_invented():
    raw = make_raw()
    raw["daily"]["temperature_2m_max"][8] = None  # lendemain d'aujourd'hui
    labels = [x.label for x in build_dashboard(raw).forecast]
    # Le samedi est écarté et remplacé par rien : 6 jours, jamais 7 avec une valeur inventée.
    assert labels == ["Ven.", "Dim.", "Lun.", "Mar.", "Mer.", "Jeu."]


def test_hourly_is_today_only_with_24_points():
    h = build_dashboard(make_raw()).hourly
    assert len(h) == 24 and h[0].hour == "00h" and h[-1].hour == "23h"


def test_cooling_detected_builds_insight_indicator_and_alert():
    # La hausse 21,0 -> 21,6 coupe la suite : 4 nuits de baisse (21,6 -> 18,5), vent nocturne 8 -> 11.
    mins = [21.0, 22.0, 21.0, 21.6, 20.8, 20.0, 19.2, 18.5]
    winds = [8, 8, 8, 8, 8, 9, 10, 11]
    d = build_dashboard(make_raw(night_mins=mins, night_winds=winds))
    ind = {i.code: i for i in d.comfort_indicators}
    assert ind["nocturnal_cooling"].value == "4 nuits"
    assert ind["nocturnal_cooling"].detail == "Minimale en baisse de 3,1 °C sur 4 nuits consécutives."
    assert d.comfort_insight.title == "Changement de confort nocturne détecté à Dakar"
    assert "vent nocturne" in d.comfort_insight.summary
    assert "Nuits plus fraîches" in [a.title for a in d.alerts]


def test_no_cooling_gives_neutral_insight_and_no_cooling_alert():
    d = build_dashboard(make_raw(night_mins=[21.0] * 8))
    assert d.comfort_insight.title == "Pas de changement de confort nocturne détecté"
    assert "night-cooling" not in [a.id for a in d.alerts]


def test_night_in_progress_is_not_counted():
    # À 04h30 la nuit du jour est incomplète : seule la série jusqu'à la veille compte.
    now = datetime(2026, 12, 18, 4, 30)
    mins = [22.0, 22.0, 22.0, 22.0, 22.0, 22.0, 22.0, 15.0]  # la nuit en cours serait très froide
    d = build_dashboard(make_raw(now=now, night_mins=mins))
    assert d.comfort_insight.title == "Pas de changement de confort nocturne détecté"


def test_rain_alert_levels_and_no_alert_when_dry():
    assert all(a.id != "rain" for a in build_dashboard(make_raw(rain_today=2.0)).alerts)
    watch = [a for a in build_dashboard(make_raw(rain_today=8.0)).alerts if a.id == "rain"][0]
    warning = [a for a in build_dashboard(make_raw(rain_today=25.0)).alerts if a.id == "rain"][0]
    assert watch.level == "watch" and warning.level == "warning" and "8,0 mm" in watch.message


def test_strong_wind_alert():
    assert any(a.id == "wind" for a in build_dashboard(make_raw(day_wind=40.0)).alerts)


def test_anomaly_is_honestly_not_computed():
    ind = {i.code: i for i in build_dashboard(make_raw()).comfort_indicators}
    assert ind["anomaly"].value == "—" and "pas encore disponible" in ind["anomaly"].detail
    assert [i.status for i in build_dashboard(make_raw()).comfort_indicators].count("planned") == 3


def test_missing_required_field_raises():
    raw = make_raw()
    del raw["current"]["surface_pressure"]
    with pytest.raises(UpstreamDataError):
        build_dashboard(raw)


def test_null_current_value_raises_instead_of_inventing():
    raw = make_raw()
    raw["current"]["temperature_2m"] = None
    with pytest.raises(UpstreamDataError):
        build_dashboard(raw)


def test_mismatched_hourly_lengths_raise():
    raw = make_raw()
    raw["hourly"]["wind_speed_10m"] = raw["hourly"]["wind_speed_10m"][:-1]
    with pytest.raises(UpstreamDataError):
        build_dashboard(raw)


def test_json_is_camel_case_and_complete():
    data = build_dashboard(make_raw()).model_dump(by_alias=True)
    assert set(data) == {"current", "forecast", "alerts", "hourly", "comfortIndicators", "comfortInsight", "pipeline"}
    assert set(data["current"]) == {"location", "temperatureC", "feelsLikeC", "humidityPct", "windKmh", "windDirection", "pressureHpa", "condition", "conditionLabel"}
    assert isinstance(data["forecast"][0]["maxC"], int)
    assert set(data["forecast"][0]) == {"label", "condition", "maxC", "minC", "rainMm"}
    assert set(data["hourly"][0]) == {"hour", "temperatureC", "windKmh"}

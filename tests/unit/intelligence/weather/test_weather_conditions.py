import pytest

from app.intelligence.weather.alert_thresholds import AlertThresholds
from app.intelligence.weather.conditions import compass_fr, condition_from_wmo


@pytest.mark.parametrize(
    "code, expected",
    [(0, "sunny"), (1, "sunny"), (2, "partly"), (3, "cloudy"), (45, "cloudy"),
     (61, "rain"), (81, "rain"), (95, "storm"), (99, "storm"), (73, "cloudy"), (999, "cloudy")],
)
def test_condition_from_wmo(code, expected):
    assert condition_from_wmo(code) == expected


@pytest.mark.parametrize(
    "deg, expected", [(0, "N"), (90, "E"), (180, "S"), (270, "O"), (315, "NO"), (359, "N"), (360, "N"), (-45, "NO")]
)
def test_compass_fr(deg, expected):
    assert compass_fr(deg) == expected


def test_alert_thresholds_validation():
    with pytest.raises(ValueError):
        AlertThresholds(rain_watch_mm=10, rain_warning_mm=5)
    with pytest.raises(ValueError):
        AlertThresholds(strong_wind_kmh=0)

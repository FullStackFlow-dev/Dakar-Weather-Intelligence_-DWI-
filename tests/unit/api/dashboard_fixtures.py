"""Données Open-Meteo SIMULÉES partagées par les tests du tableau de bord (aucun réseau)."""

from datetime import datetime, timedelta

NOW = datetime(2026, 12, 18, 10, 30)


def make_raw(now=NOW, night_mins=None, night_winds=None, rain_today=2.0, day_wind=18.0, code=2):
    """Réponse Open-Meteo simulée : 7 jours passés + 7 jours à venir, au pas horaire."""
    start = datetime(now.year, now.month, now.day) - timedelta(days=7)
    night_mins = night_mins or [21.0] * 8  # nuits des jours -7 .. 0
    night_winds = night_winds or [10.0] * 8
    times, temps, hum, wind = [], [], [], []
    for d in range(14):
        for h in range(24):
            t = start + timedelta(days=d, hours=h)
            times.append(t.strftime("%Y-%m-%dT%H:%M"))
            idx = d if d < len(night_mins) else len(night_mins) - 1
            if h < 7:
                temps.append(night_mins[idx] + (0.4 if h else 0.0))
                wind.append(night_winds[idx])
            else:
                temps.append(27.0)
                wind.append(day_wind)
            hum.append(70)
    dtimes = [(start + timedelta(days=d)).strftime("%Y-%m-%d") for d in range(14)]
    return {
        "current": {
            "time": now.strftime("%Y-%m-%dT%H:%M"), "temperature_2m": 28.4, "relative_humidity_2m": 78,
            "apparent_temperature": 31.6, "wind_speed_10m": 23.6, "wind_direction_10m": 315,
            "surface_pressure": 1011.2, "weather_code": code,
        },
        "hourly": {"time": times, "temperature_2m": temps, "relative_humidity_2m": hum, "wind_speed_10m": wind},
        "daily": {
            "time": dtimes,
            "weather_code": [3] * 7 + [code] + [61] * 6,
            "temperature_2m_max": [30.0] * 7 + [28.4] + [27.0] * 6,
            "temperature_2m_min": [22.0] * 7 + [24.0] + [23.0] * 6,
            "precipitation_sum": [0.0] * 7 + [rain_today] + [1.0] * 6,
        },
    }

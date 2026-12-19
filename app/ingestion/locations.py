"""Coordonnées approximatives des zones interrogées dans Open-Meteo."""
from dataclasses import dataclass


@dataclass(frozen=True)
class Location:
    key: str
    name: str
    latitude: float
    longitude: float


LOCATIONS = (
    Location("dakar", "Dakar", 14.6937, -17.4441),
    Location("plateau", "Plateau", 14.671, -17.438),
    Location("almadies", "Almadies", 14.744, -17.524),
    Location("yoff", "Yoff", 14.733, -17.483),
    Location("guediawaye", "Guédiawaye", 14.769, -17.412),
    Location("pikine", "Pikine", 14.755, -17.391),
    Location("rufisque", "Rufisque", 14.717, -17.267),
)
LOCATION_BY_KEY = {location.key: location for location in LOCATIONS}

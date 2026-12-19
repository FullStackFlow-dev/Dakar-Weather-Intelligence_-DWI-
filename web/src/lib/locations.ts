export const LOCATIONS = [
  { key: "dakar", name: "Dakar" }, { key: "plateau", name: "Plateau" },
  { key: "almadies", name: "Almadies" }, { key: "yoff", name: "Yoff" },
  { key: "guediawaye", name: "Guédiawaye" }, { key: "pikine", name: "Pikine" },
  { key: "rufisque", name: "Rufisque" },
] as const;

export interface LocationReading {
  key: string; name: string; latitude: number; longitude: number; collectedAt: string;
  temperatureC: number | null; humidityPct: number | null;
  windKmh: number | null; precipitationMm: number | null;
}
export type MapLayer = "temperatureC" | "windKmh" | "humidityPct" | "precipitationMm";
export const LAYERS: { key: MapLayer; label: string; unit: string }[] = [
  { key: "temperatureC", label: "Température", unit: "°C" },
  { key: "windKmh", label: "Vent", unit: "km/h" },
  { key: "humidityPct", label: "Humidité", unit: "%" },
  { key: "precipitationMm", label: "Précipitations", unit: "mm" },
];

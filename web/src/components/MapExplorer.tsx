"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { LAYERS, type LocationReading, type MapLayer } from "@/lib/locations";
const LocationMap = dynamic(() => import("./LocationMap"), { ssr: false });

export function MapExplorer() {
  const [readings, setReadings] = useState<LocationReading[]>([]);
  const [layer, setLayer] = useState<MapLayer>("temperatureC");
  const [selected, setSelected] = useState("dakar");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [readOnly, setReadOnly] = useState(true);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/dwi/locations", { cache: "no-store" });
      if (!response.ok) throw new Error();
      setReadings(await response.json());
    } catch {
      setError("Zones indisponibles. Vérifiez l’API et PostgreSQL.");
    } finally { setLoading(false); }
  }, []);
  async function refreshZones() {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/dwi/refresh", { method: "POST" });
      if (!response.ok) throw new Error();
      await load();
    } catch {
      setError("Collecte impossible. Vérifiez l’API et PostgreSQL."); setLoading(false);
    }
  }
  useEffect(() => {
    void fetch("/api/dwi/system/status", { cache: "no-store" })
      .then((r) => r.ok ? r.json() : null).then((s) => setReadOnly(s?.readOnly !== false)).catch(() => {});
    void load(); window.addEventListener("dwi:updated", load);
    return () => window.removeEventListener("dwi:updated", load);
  }, [load]);
  const active = readings.find((r) => r.key === selected);
  return <>
    <div className="map-toolbar" aria-label="Couche affichée">
      {LAYERS.map((l) => <button key={l.key} className="action-button"
        aria-pressed={layer === l.key} onClick={() => setLayer(l.key)}>{l.label}</button>)}
      {!readOnly && <button className="action-button" onClick={refreshZones} disabled={loading}>
        {loading ? "Chargement…" : "Actualiser les zones"}
      </button>}
    </div>
    {error && <p className="notice" role="alert">{error}</p>}
    <div className="explorer-grid">
      <LocationMap readings={readings} layer={layer} selected={selected} onSelect={setSelected} />
      <aside className="card"><h2>Zones</h2><div className="stack">
        {readings.map((r) => <button key={r.key} className="zone-button"
          aria-pressed={selected === r.key} onClick={() => setSelected(r.key)}>
          {r.name} · {r[layer] ?? "—"} {LAYERS.find((l) => l.key === layer)?.unit}
        </button>)}
      </div>{active && <p className="muted small">Collecté le {new Date(active.collectedAt).toLocaleString("fr-FR", { timeZone: "Africa/Dakar" })}</p>}</aside>
    </div>
    <p className="notice">Valeurs du modèle Open-Meteo aux coordonnées approximatives des zones. Les marqueurs ne représentent pas des stations de mesure.</p>
  </>;
}

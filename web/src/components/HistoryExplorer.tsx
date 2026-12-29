"use client";

import { useCallback, useEffect, useState } from "react";
import { LOCATIONS, type LocationReading } from "@/lib/locations";

export function HistoryExplorer() {
  const [location, setLocation] = useState("dakar");
  const [limit, setLimit] = useState(48);
  const [rows, setRows] = useState<LocationReading[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [historyNote, setHistoryNote] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch(`/api/dwi/history?location=${location}&limit=${limit}`, { cache: "no-store" });
      if (!response.ok) throw new Error();
      const mode = response.headers.get("x-dwi-history-mode");
      const extLast = response.headers.get("x-dwi-external-last");
      if (mode === "merged") {
        const dt = extLast
          ? new Date(extLast).toLocaleString("fr-FR", { timeZone: "Africa/Dakar" })
          : "date inconnue";
        setHistoryNote(
          `Collecte PostgreSQL externe arrêtée au ${dt} UTC — les relevés récents sont complétés en direct par Open-Meteo (modèle horaire) tout en conservant l'historique archivé.`,
        );
      } else if (mode === "engine") {
        setHistoryNote(
          "Relevé actuel et points horaires récents issus directement d'Open-Meteo (UTC+0).",
        );
      } else {
        setHistoryNote("");
      }
      setRows(await response.json());
    } catch {
      setRows([]); setHistoryNote(""); setError("Historique indisponible. Vérifiez la source météo.");
    } finally { setLoading(false); }
  }, [location, limit]);
  useEffect(() => {
    void load(); window.addEventListener("dwi:updated", load);
    return () => window.removeEventListener("dwi:updated", load);
  }, [load]);
  function exportCsv() {
    const csv = ["date_utc;zone;temperature_c;humidite_pct;vent_kmh;precipitation_mm",
      ...rows.map((r) => [r.collectedAt, r.key, r.temperatureC, r.humidityPct, r.windKmh, r.precipitationMm].join(";"))
    ].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = `dwi-${location}.csv`;
    link.click(); URL.revokeObjectURL(url);
  }
  return <section className="card"><h2>Historique des collectes</h2>
    <div className="map-toolbar">
      <label>Zone <select value={location} onChange={(e) => setLocation(e.target.value)}>
        {LOCATIONS.map((l) => <option key={l.key} value={l.key}>{l.name}</option>)}
      </select></label>
      <label>Nombre <select value={limit} onChange={(e) => setLimit(Number(e.target.value))}>
        {[24, 48, 100, 500].map((n) => <option key={n} value={n}>{n}</option>)}
      </select></label>
      <button className="action-button" onClick={load} disabled={loading}>Actualiser</button>
      <button className="action-button" onClick={exportCsv} disabled={!rows.length}>Exporter CSV</button>
    </div>
    {historyNote && <p className="notice">{historyNote}</p>}
    {error && <p role="alert" className="notice">{error}</p>}
    {loading ? <p>Chargement…</p> : !rows.length ? <p>Aucune collecte enregistrée pour cette zone.</p> :
      <div className="table-scroll"><table className="table">
        <thead><tr><th>Collecte</th><th>Température</th><th>Humidité</th><th>Vent</th><th>Pluie</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.collectedAt}>
          <td>{new Date(r.collectedAt).toLocaleString("fr-FR", { timeZone: "Africa/Dakar" })}</td>
          <td>{r.temperatureC ?? "—"} °C</td><td>{r.humidityPct ?? "—"} %</td>
          <td>{r.windKmh ?? "—"} km/h</td><td>{r.precipitationMm ?? "—"} mm</td>
        </tr>)}</tbody>
      </table></div>}
  </section>;
}

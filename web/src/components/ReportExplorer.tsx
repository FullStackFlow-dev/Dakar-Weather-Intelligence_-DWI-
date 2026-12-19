"use client";
import { useEffect, useState } from "react";
import { LOCATIONS, type LocationReading } from "@/lib/locations";

export function ReportExplorer() {
  const [zone, setZone] = useState("dakar");
  const [rows, setRows] = useState<LocationReading[]>([]);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setMessage("Chargement…"); setRows([]);
    fetch(`/api/dwi/history?location=${zone}&limit=100`, { signal: controller.signal, cache: "no-store" })
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then((data: LocationReading[]) => { setRows(data); setMessage(""); })
      .catch(() => { if (!controller.signal.aborted) setMessage("Rapport indisponible."); });
    return () => controller.abort();
  }, [zone]);
  const temperatures = rows.flatMap((r) => r.temperatureC === null ? [] : [r.temperatureC]);
  const average = temperatures.length ? temperatures.reduce((a, b) => a + b, 0) / temperatures.length : null;
  return <section className="card report-panel">
    <h2>Synthèse des dernières collectes</h2>
    <div className="map-toolbar">
      <label>Zone <select value={zone} onChange={(e) => setZone(e.target.value)}>
        {LOCATIONS.map((l) => <option key={l.key} value={l.key}>{l.name}</option>)}
      </select></label>
      <button className="action-button" disabled={!rows.length} onClick={() => window.print()}>Imprimer le rapport</button>
    </div>
    {message && <p role="status">{message}</p>}
    {!message && !rows.length && <p>Aucune collecte disponible.</p>}
    {!!rows.length && <dl className="settings-list">
      <div><dt>Collectes</dt><dd>{rows.length}</dd></div>
      <div><dt>Température moyenne</dt><dd>{average?.toFixed(1) ?? "—"} °C</dd></div>
      <div><dt>Minimum</dt><dd>{temperatures.length ? Math.min(...temperatures).toFixed(1) : "—"} °C</dd></div>
      <div><dt>Maximum</dt><dd>{temperatures.length ? Math.max(...temperatures).toFixed(1) : "—"} °C</dd></div>
      <div><dt>Dernière collecte</dt><dd>{new Date(rows[0].collectedAt).toLocaleString("fr-FR", { timeZone: "Africa/Dakar" })}</dd></div>
    </dl>}
    <p className="muted small">Synthèse des valeurs de modèle enregistrées, sur les 100 dernières collectes au maximum.</p>
  </section>;
}

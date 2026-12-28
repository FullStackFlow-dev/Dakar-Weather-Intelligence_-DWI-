"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LOCATIONS, type LocationReading } from "@/lib/locations";

function escapeCsvCell(value: string | number | null): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[;"\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function computeAverage(values: number[]): number | null {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

export function ReportExplorer() {
  const [zone, setZone] = useState("dakar");
  const [rows, setRows] = useState<LocationReading[]>([]);
  const [message, setMessage] = useState("");
  const [exportStatus, setExportStatus] = useState("");
  const [exportingJson, setExportingJson] = useState(false);

  const [refreshNonce, setRefreshNonce] = useState(0);

  useEffect(() => {
    const onUpdated = () => setRefreshNonce((n) => n + 1);
    window.addEventListener("dwi:updated", onUpdated);
    return () => window.removeEventListener("dwi:updated", onUpdated);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setMessage("Chargement…");
    setExportStatus("");
    fetch(`/api/dwi/history?location=${zone}&limit=100`, { signal: controller.signal, cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((data: LocationReading[]) => {
        setRows(data);
        setMessage("");
      })
      .catch(() => {
        if (!controller.signal.aborted) setMessage("Rapport indisponible.");
      });
    return () => controller.abort();
  }, [zone, refreshNonce]);

  const temperatures = rows.flatMap((r) => (r.temperatureC === null ? [] : [r.temperatureC]));
  const humidities = rows.flatMap((r) => (r.humidityPct === null ? [] : [r.humidityPct]));
  const winds = rows.flatMap((r) => (r.windKmh === null ? [] : [r.windKmh]));
  const average = computeAverage(temperatures);
  const avgHumidity = computeAverage(humidities);
  const avgWind = computeAverage(winds);
  const minTemp = temperatures.length ? Math.min(...temperatures) : null;
  const maxTemp = temperatures.length ? Math.max(...temperatures) : null;

  function handleExportCsv() {
    if (!rows.length) return;
    const header = [
      "date_utc",
      "zone",
      "nom_zone",
      "latitude",
      "longitude",
      "temperature_c",
      "humidite_pct",
      "vent_kmh",
      "precipitation_mm",
    ].join(";");
    const lines = rows.map((r) =>
      [
        r.collectedAt,
        r.key,
        r.name,
        r.latitude,
        r.longitude,
        r.temperatureC,
        r.humidityPct,
        r.windKmh,
        r.precipitationMm,
      ]
        .map(escapeCsvCell)
        .join(";"),
    );
    const csv = `\uFEFF${[header, ...lines].join("\r\n")}\r\n`;
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerDownload(csv, `dwi-rapport-${zone}-${dateStamp}.csv`, "text/csv;charset=utf-8");
    setExportStatus(`Export CSV téléchargé (${rows.length} collectes, séparateur « ; »).`);
  }

  async function handleExportJson() {
    if (!rows.length) return;
    setExportingJson(true);
    setExportStatus("Préparation de l'export JSON…");
    let metarStations: unknown = null;
    try {
      const stationRes = await fetch("/api/stations", { cache: "no-store" });
      if (stationRes.ok) {
        metarStations = await stationRes.json();
      }
    } catch {
      metarStations = null;
    }

    const payload = {
      generatedAt: new Date().toISOString(),
      sourceNote:
        "Valeurs de modèle (Open-Meteo / flux public DWI). Les observations METAR réelles (GOOY/GOBD), lorsqu'elles sont disponibles, sont jointes séparément dans metarStations.",
      zone,
      summary: {
        count: rows.length,
        averageTemperatureC: average === null ? null : Number(average.toFixed(2)),
        minTemperatureC: minTemp === null ? null : Number(minTemp.toFixed(2)),
        maxTemperatureC: maxTemp === null ? null : Number(maxTemp.toFixed(2)),
        averageHumidityPct: avgHumidity === null ? null : Number(avgHumidity.toFixed(1)),
        averageWindKmh: avgWind === null ? null : Number(avgWind.toFixed(1)),
        lastCollectedAt: rows[0]?.collectedAt ?? null,
      },
      readings: rows,
      metarStations,
    };

    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerDownload(
      JSON.stringify(payload, null, 2),
      `dwi-rapport-${zone}-${dateStamp}.json`,
      "application/json;charset=utf-8",
    );
    setExportingJson(false);
    setExportStatus(
      metarStations
        ? `Export JSON téléchargé (${rows.length} collectes + observations METAR).`
        : `Export JSON téléchargé (${rows.length} collectes, METAR indisponible).`,
    );
  }

  return (
    <section className="card report-panel">
      <h2>Synthèse des dernières collectes</h2>
      <div className="map-toolbar">
        <label>
          Zone{" "}
          <select value={zone} onChange={(e) => setZone(e.target.value)}>
            {LOCATIONS.map((l) => (
              <option key={l.key} value={l.key}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="action-button" disabled={!rows.length} onClick={handleExportCsv}>
          Exporter CSV (BI)
        </button>
        <button
          type="button"
          className="action-button"
          disabled={!rows.length || exportingJson}
          onClick={handleExportJson}
        >
          {exportingJson ? "Export JSON…" : "Exporter JSON"}
        </button>
        <button type="button" className="action-button" disabled={!rows.length} onClick={() => window.print()}>
          Imprimer le rapport
        </button>
      </div>
      {message && <p role="status">{message}</p>}
      {exportStatus && (
        <p className="small" role="status">
          {exportStatus}
        </p>
      )}
      {!message && !rows.length && <p>Aucune collecte disponible.</p>}
      {!!rows.length && (
        <dl className="settings-list">
          <div><dt>Collectes</dt><dd>{rows.length}</dd></div>
          <div><dt>Température moyenne</dt><dd>{average?.toFixed(1) ?? "—"} °C</dd></div>
          <div><dt>Minimum</dt><dd>{minTemp !== null ? minTemp.toFixed(1) : "—"} °C</dd></div>
          <div><dt>Maximum</dt><dd>{maxTemp !== null ? maxTemp.toFixed(1) : "—"} °C</dd></div>
          <div><dt>Humidité moyenne</dt><dd>{avgHumidity?.toFixed(0) ?? "—"} %</dd></div>
          <div><dt>Vent moyen</dt><dd>{avgWind?.toFixed(1) ?? "—"} km/h</dd></div>
          <div><dt>Dernière collecte</dt><dd>{new Date(rows[0].collectedAt).toLocaleString("fr-FR", { timeZone: "Africa/Dakar" })}</dd></div>
        </dl>
      )}
      <p className="muted small">
        Synthèse des valeurs de modèle enregistrées, sur les 100 dernières collectes au maximum.
        Pour la qualité des prévisions sur 24 h face aux stations réelles (GOOY / GOBD), consultez{" "}
        <Link href="/previsions">la page Prévisions</Link>.
      </p>
    </section>
  );
}

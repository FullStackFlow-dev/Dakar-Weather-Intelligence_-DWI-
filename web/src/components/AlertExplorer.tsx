"use client";
import { useState } from "react";
import { LevelBadge } from "./Badges";
import type { WeatherAlert, AlertLevel } from "@/lib/types";

export function AlertExplorer({ alerts }: { alerts: WeatherAlert[] }) {
  const [level, setLevel] = useState<AlertLevel | "all">("all");
  const visible = alerts.filter((a) => level === "all" || a.level === level);
  return <section className="card">
    <h2>Alertes en cours</h2>
    <div className="map-toolbar" aria-label="Filtrer les alertes">
      {(["all", "info", "watch", "warning"] as const).map((v) =>
        <button key={v} className="action-button" aria-pressed={level === v} onClick={() => setLevel(v)}>
          {{ all: "Toutes", info: "Information", watch: "Surveillance", warning: "Avertissement" }[v]}
        </button>)}
    </div>
    {visible.length === 0 ? <p>Aucune alerte pour ce filtre.</p> :
      <div className="stack">{visible.map((a) => <details key={a.id} className="alert-item">
        <summary><strong>{a.title}</strong> <LevelBadge level={a.level} /></summary>
        <p>{a.message}</p><span className="muted small">{a.period}</span>
      </details>)}</div>}
  </section>;
}

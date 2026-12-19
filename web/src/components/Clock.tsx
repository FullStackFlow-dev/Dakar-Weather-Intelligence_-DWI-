"use client";

import { useEffect, useState } from "react";

/** Heure de Dakar (GMT). Rendu vide côté serveur pour éviter tout écart d'hydratation. */
export function Clock() {
  const [label, setLabel] = useState<string>("--:--");

  useEffect(() => {
    const fmt = new Intl.DateTimeFormat("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Africa/Dakar",
    });
    const tick = () => setLabel(fmt.format(new Date()));
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);

  return (
    <span className="pill" aria-label="Heure à Dakar">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" strokeLinecap="round" />
      </svg>
      {label} (GMT)
    </span>
  );
}

/** Date du jour à Dakar, calculée dans le navigateur (jamais figée au build). */
export function DakarDate() {
  const [label, setLabel] = useState<string>("");

  useEffect(() => {
    setLabel(
      new Intl.DateTimeFormat("fr-FR", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Africa/Dakar",
      }).format(new Date()),
    );
  }, []);

  return (
    <span className="pill" aria-label="Date à Dakar">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <rect x="4" y="5" width="16" height="15" rx="2" />
        <path d="M4 10h16M9 3v4M15 3v4" strokeLinecap="round" />
      </svg>
      {label || "—"}
    </span>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { VigilanceCategoryKey, VigilanceItem, VigilanceReport } from "@/lib/vigilance";

function fmtTimeUtc(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString("fr-FR", {
    timeZone: "Africa/Dakar",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function CategoryIcon({ category }: { category: VigilanceCategoryKey }) {
  if (category === "cool") {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <line x1="12" y1="2" x2="12" y2="22" />
        <line x1="2" y1="12" x2="22" y2="12" />
        <path d="M5 5l14 14M19 5L5 19" />
      </svg>
    );
  }
  if (category === "heat") {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3L2 20h20L12 3z" />
        <path d="M12 9v5M12 17h.01" />
      </svg>
    );
  }
  if (category === "wind") {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9.6 4.6A2 2 0 1 1 11 8H2" />
        <path d="M12.6 19.4A2 2 0 1 0 14 16H2" />
        <path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2" />
      </svg>
    );
  }
  if (category === "uv") {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
    );
  }
  if (category === "rain") {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M16 13v8M8 13v8M12 15v8" />
        <path d="M20 16.6A5 5 0 0 0 18 7h-1.3A8 8 0 1 0 4 15.3" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 12.5l2.5 2.5 4.8-5.2" />
    </svg>
  );
}

function VigilanceRow({
  item,
  expanded,
  onToggle,
}: {
  item: VigilanceItem;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <li className={`vig-row vig-${item.level}${item.isGlobal ? " vig-global" : ""}`}>
      <button
        type="button"
        className="vig-trigger"
        aria-expanded={expanded}
        onClick={onToggle}
      >
        <span className={`vig-icon vig-tone-${item.level}`}>
          <CategoryIcon category={item.key} />
        </span>

        <span className="vig-main">
          <span className="vig-title-line">
            <span className="vig-title">{item.title}</span>
            {item.isGlobal && <span className="vig-tag-global">État global</span>}
          </span>
          <span className="vig-summary">{item.summary}</span>
        </span>

        <span className="vig-right">
          <span className={`badge vig-badge vig-badge-${item.level}`}>{item.statusLabel}</span>
          <span className="vig-value">{item.value}</span>
        </span>
      </button>

      {expanded && (
        <dl className="vig-details">
          {item.details.map((row) => (
            <div key={row.label}>
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </li>
  );
}

export function VigilancePanel({ report }: { report: VigilanceReport }) {
  const router = useRouter();
  const [expandedKey, setExpandedKey] = useState<VigilanceCategoryKey | null>(null);

  useEffect(() => {
    const onUpdated = () => router.refresh();
    window.addEventListener("dwi:updated", onUpdated);
    return () => window.removeEventListener("dwi:updated", onUpdated);
  }, [router]);

  const indicators = report.items.filter((i) => !i.isGlobal);
  const overall = report.overall;

  return (
    <section className="card vigilance-panel" aria-label={`Vigilance météorologique – ${report.city}`}>
      <div className="vig-head">
        <div>
          <h2>Vigilance météorologique – {report.city}</h2>
          <p className="muted small">
            Période : <strong>{report.periodLabel}</strong>
            {" · "}
            {report.isToday
              ? "Prévisions Open-Meteo et observations METAR du jour."
              : "Prévisions modèle Open-Meteo (pas d'observation METAR future)."}
            {" "}Cliquez sur un indicateur pour afficher le détail et les seuils.
          </p>
        </div>
        {report.updatedAt && (
          <span className="vig-updated muted small">
            Maj {fmtTimeUtc(report.updatedAt)} (Africa/Dakar)
          </span>
        )}
      </div>

      <ul className="vig-list vig-grid">
        {indicators.map((item) => (
          <VigilanceRow
            key={item.key}
            item={item}
            expanded={expandedKey === item.key}
            onToggle={() => setExpandedKey((cur) => (cur === item.key ? null : item.key))}
          />
        ))}
        <VigilanceRow
          item={overall}
          expanded={expandedKey === overall.key}
          onToggle={() => setExpandedKey((cur) => (cur === overall.key ? null : overall.key))}
        />
      </ul>

      <p className="vig-footnote muted">
        Vigilances calculées par DWI (seuils locaux provisoires, Open-Meteo
        {report.isToday && report.hasMetar ? " + observations METAR" : ""}) — distinctes des alertes officielles de l&apos;ANACIM.
      </p>
    </section>
  );
}

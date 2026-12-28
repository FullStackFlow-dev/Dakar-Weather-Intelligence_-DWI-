import type { AlertLevel, ComfortStatus, FeatureStatus } from "@/lib/types";

export function DemoBadge({ isDemo }: { isDemo: boolean }) {
  if (!isDemo) return null;
  return (
    <span className="badge badge-demo" title="Valeurs fictives : aucune API n'est branchée pour l'instant.">
      Données de démo
    </span>
  );
}

const STATUS_META: Record<
  FeatureStatus | ComfortStatus,
  { label: string; className: string }
> = {
  available: { label: "Calcul disponible", className: "badge-ok" },
  insufficient_data: { label: "Données insuffisantes", className: "badge-watch" },
  unavailable: { label: "Calcul indisponible", className: "badge-planned" },
  error: { label: "Erreur de calcul", className: "badge-warning" },
  implemented: { label: "Calcul prêt", className: "badge-ok" },
  planned: { label: "Prévu", className: "badge-planned" },
};

export function StatusBadge({ status }: { status: FeatureStatus | ComfortStatus }) {
  const meta = STATUS_META[status] ?? STATUS_META.unavailable;
  return <span className={`badge ${meta.className}`}>{meta.label}</span>;
}

const LEVEL_LABEL: Record<AlertLevel, string> = {
  info: "Information",
  watch: "Vigilance",
  warning: "Alerte",
};

export function LevelBadge({ level }: { level: AlertLevel }) {
  return <span className={`badge badge-${level}`}>{LEVEL_LABEL[level]}</span>;
}

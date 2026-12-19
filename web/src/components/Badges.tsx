import type { AlertLevel, FeatureStatus } from "@/lib/types";

export function DemoBadge({ isDemo }: { isDemo: boolean }) {
  if (!isDemo) return null;
  return (
    <span className="badge badge-demo" title="Valeurs fictives : aucune API n'est branchée pour l'instant.">
      Données de démo
    </span>
  );
}

export function StatusBadge({ status }: { status: FeatureStatus }) {
  return status === "implemented" ? (
    <span className="badge badge-ok">Calcul prêt</span>
  ) : (
    <span className="badge badge-planned">Prévu</span>
  );
}

const LEVEL_LABEL: Record<AlertLevel, string> = {
  info: "Information",
  watch: "Vigilance",
  warning: "Alerte",
};

export function LevelBadge({ level }: { level: AlertLevel }) {
  return <span className={`badge badge-${level}`}>{LEVEL_LABEL[level]}</span>;
}

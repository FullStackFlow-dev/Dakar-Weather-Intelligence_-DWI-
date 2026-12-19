import type { ReactNode } from "react";
import { DemoBadge } from "./Badges";

export function PageHeader({
  title,
  subtitle,
  isDemo,
  actions,
}: {
  title: string;
  subtitle?: string;
  isDemo?: boolean;
  actions?: ReactNode;
}) {
  return (
    <div className="page-header">
      <div>
        <h1>
          {title} {isDemo !== undefined && <DemoBadge isDemo={isDemo} />}
        </h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {actions}
    </div>
  );
}

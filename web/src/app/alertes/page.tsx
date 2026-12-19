import { AlertExplorer } from "@/components/AlertExplorer";
import { DataUnavailable } from "@/components/DataUnavailable";
import { PageHeader } from "@/components/PageHeader";
import { getDashboard } from "@/lib/api";

export const metadata = { title: "Alertes – DWI" };
export default async function AlertesPage() {
  const d = await getDashboard();
  if (!d) return <DataUnavailable />;
  return <><PageHeader title="Alertes" subtitle="Alertes calculées à partir des données disponibles" />
    <AlertExplorer alerts={d.alerts} />
    <p className="notice">Les seuils sont provisoires et doivent être calibrés localement. Les notifications restent prévues.</p>
  </>;
}

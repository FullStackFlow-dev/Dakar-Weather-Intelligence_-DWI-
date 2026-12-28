import { AlertExplorer } from "@/components/AlertExplorer";
import { AlertPreferences } from "@/components/AlertPreferences";
import { DataUnavailable } from "@/components/DataUnavailable";
import { PageHeader } from "@/components/PageHeader";
import { PageRefreshButton } from "@/components/PageRefreshButton";
import { getDashboard } from "@/lib/api";

export const metadata = { title: "Alertes – DWI" };
export const dynamic = "force-dynamic";
export default async function AlertesPage() {
  const d = await getDashboard();
  if (!d) return <DataUnavailable />;
  return <><PageHeader title="Alertes" subtitle="Alertes calculées à partir des données disponibles" actions={<PageRefreshButton pageLabel="Alertes" />} />
    <div className="stack">
      <AlertExplorer alerts={d.alerts} />
      <AlertPreferences alerts={d.alerts} />
    </div>
    <p className="notice">Les seuils sont provisoires et doivent être calibrés localement (ne constituent pas un conseil médical ou de sécurité). Les notifications navigateur sont disponibles ci-dessus ; l&apos;envoi serveur (Telegram / e-mail) reste optionnel.</p>
  </>;
}

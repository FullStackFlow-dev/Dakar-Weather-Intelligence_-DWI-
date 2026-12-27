"use client";

import { useEffect, useMemo, useState } from "react";
import type { AlertLevel, WeatherAlert } from "@/lib/types";

type NotificationMinLevel = "all" | "watch" | "warning";

interface StoredPrefs {
  enabled: boolean;
  minLevel: NotificationMinLevel;
}

interface StoredSent {
  date: string;
  ids: string[];
}

const PREFS_KEY = "dwi:alert-prefs";
const SENT_KEY = "dwi:notified-alerts";

const LEVEL_RANK: Record<AlertLevel, number> = {
  info: 1,
  watch: 2,
  warning: 3,
};

const MIN_LEVEL_RANK: Record<NotificationMinLevel, number> = {
  all: 1,
  watch: 2,
  warning: 3,
};

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

function readPrefs(): StoredPrefs {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return { enabled: false, minLevel: "watch" };
    const parsed = JSON.parse(raw) as Partial<StoredPrefs>;
    const minLevel: NotificationMinLevel =
      parsed.minLevel === "all" || parsed.minLevel === "watch" || parsed.minLevel === "warning"
        ? parsed.minLevel
        : "watch";
    return { enabled: Boolean(parsed.enabled), minLevel };
  } catch {
    return { enabled: false, minLevel: "watch" };
  }
}

function writePrefs(prefs: StoredPrefs) {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Stockage local indisponible (navigation privée stricte, quota, etc.)
  }
}

function readSentToday(): string[] {
  try {
    const raw = window.localStorage.getItem(SENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<StoredSent>;
    if (parsed.date !== todayUtc() || !Array.isArray(parsed.ids)) return [];
    return parsed.ids.filter((id): id is string => typeof id === "string");
  } catch {
    return [];
  }
}

function writeSentToday(ids: string[]) {
  try {
    const payload: StoredSent = { date: todayUtc(), ids };
    window.localStorage.setItem(SENT_KEY, JSON.stringify(payload));
  } catch {
    // Ignorer si localStorage est bloqué
  }
}

function permissionLabel(permission: NotificationPermission | "unsupported"): string {
  if (permission === "granted") return "Autorisée";
  if (permission === "denied") return "Refusée dans le navigateur";
  if (permission === "default") return "Non encore demandée";
  return "Non prise en charge par ce navigateur";
}

export function AlertPreferences({ alerts }: { alerts: WeatherAlert[] }) {
  const [supported, setSupported] = useState<boolean>(false);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("unsupported");
  const [prefs, setPrefs] = useState<StoredPrefs>({ enabled: false, minLevel: "watch" });
  const [ready, setReady] = useState<boolean>(false);
  const [status, setStatus] = useState<string>("");

  useEffect(() => {
    const hasApi = typeof window !== "undefined" && "Notification" in window;
    setSupported(hasApi);
    setPermission(hasApi ? Notification.permission : "unsupported");
    setPrefs(readPrefs());
    setReady(true);
  }, []);

  const matchingAlerts = useMemo(() => {
    const minRank = MIN_LEVEL_RANK[prefs.minLevel];
    return alerts.filter((alert) => LEVEL_RANK[alert.level] >= minRank);
  }, [alerts, prefs.minLevel]);

  useEffect(() => {
    if (!ready || !supported || !prefs.enabled || permission !== "granted") return;
    if (!matchingAlerts.length) return;

    const alreadySent = new Set(readSentToday());
    const pending = matchingAlerts.filter((alert) => !alreadySent.has(alert.id));
    if (!pending.length) return;

    let sentCount = 0;
    for (const alert of pending) {
      try {
        new Notification(`DWI — ${alert.title}`, {
          body: `${alert.message} (${alert.period})`,
          tag: `dwi-${alert.id}`,
        });
        alreadySent.add(alert.id);
        sentCount += 1;
      } catch {
        setStatus("Impossible d'afficher une notification dans ce contexte.");
        break;
      }
    }

    if (sentCount > 0) {
      writeSentToday(Array.from(alreadySent));
      setStatus(
        sentCount === 1
          ? "1 nouvelle alerte envoyée en notification navigateur."
          : `${sentCount} nouvelles alertes envoyées en notification navigateur.`,
      );
    }
  }, [ready, supported, prefs.enabled, permission, matchingAlerts]);

  async function toggleEnabled() {
    if (!supported) {
      setStatus("Votre navigateur ne prend pas en charge les notifications Web.");
      return;
    }

    if (prefs.enabled) {
      const next: StoredPrefs = { ...prefs, enabled: false };
      setPrefs(next);
      writePrefs(next);
      setStatus("Notifications navigateur désactivées.");
      return;
    }

    let currentPermission = Notification.permission;
    if (currentPermission === "default") {
      try {
        currentPermission = await Notification.requestPermission();
      } catch {
        setStatus("La demande d'autorisation n'a pas pu aboutir.");
        return;
      }
    }
    setPermission(currentPermission);

    if (currentPermission !== "granted") {
      const next: StoredPrefs = { ...prefs, enabled: false };
      setPrefs(next);
      writePrefs(next);
      setStatus("Autorisation refusée : activez les notifications dans les réglages du navigateur.");
      return;
    }

    const next: StoredPrefs = { ...prefs, enabled: true };
    setPrefs(next);
    writePrefs(next);
    setStatus("Notifications navigateur activées pour cette session et vos prochaines visites.");
  }

  function changeMinLevel(minLevel: NotificationMinLevel) {
    const next: StoredPrefs = { ...prefs, minLevel };
    setPrefs(next);
    writePrefs(next);
    setStatus("Seuil minimal de notification enregistré.");
  }

  function sendTestNotification() {
    if (!supported) {
      setStatus("Votre navigateur ne prend pas en charge les notifications Web.");
      return;
    }
    if (Notification.permission !== "granted") {
      setStatus("Activez d'abord les notifications pour envoyer un test.");
      return;
    }
    try {
      new Notification("DWI — Test de notification", {
        body: "Les alertes météo locales s'afficheront ici selon votre seuil choisi.",
        tag: "dwi-test",
      });
      setStatus("Notification de test envoyée.");
    } catch {
      setStatus("Le navigateur a bloqué l'affichage de la notification de test.");
    }
  }

  return (
    <section className="card" aria-labelledby="alert-prefs-title">
      <h2 id="alert-prefs-title">Notifications navigateur</h2>
      <div className="map-toolbar">
        <button
          type="button"
          className="action-button"
          aria-pressed={prefs.enabled}
          disabled={!ready || !supported}
          onClick={toggleEnabled}
        >
          {prefs.enabled ? "Désactiver les notifications" : "Activer les notifications"}
        </button>
        <label>
          Seuil{" "}
          <select
            value={prefs.minLevel}
            onChange={(e) => changeMinLevel(e.target.value as NotificationMinLevel)}
            disabled={!ready}
          >
            <option value="all">Toutes les alertes</option>
            <option value="watch">Surveillance et avertissement</option>
            <option value="warning">Avertissement uniquement</option>
          </select>
        </label>
        <button
          type="button"
          className="action-button"
          disabled={!ready || !supported || permission !== "granted"}
          onClick={sendTestNotification}
        >
          Tester une notification
        </button>
      </div>
      <dl className="settings-list">
        <div>
          <dt>Autorisation navigateur</dt>
          <dd>{ready ? permissionLabel(permission) : "Vérification…"}</dd>
        </div>
        <div>
          <dt>Alertes éligibles actuellement</dt>
          <dd>{matchingAlerts.length}</dd>
        </div>
        <div>
          <dt>Déduplication</dt>
          <dd>1 envoi max par alerte et par jour (UTC)</dd>
        </div>
      </dl>
      {status && (
        <p className="small" role="status">
          {status}
        </p>
      )}
      <p className="muted small">
        Préférences enregistrées localement dans votre navigateur. Chaque alerte correspondant au
        seuil choisi n&apos;est notifiée qu&apos;une fois par jour UTC à l&apos;ouverture de cette
        page.
      </p>
    </section>
  );
}

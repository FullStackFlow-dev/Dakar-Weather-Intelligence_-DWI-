import {
  getEngineDashboard,
  getEngineHistory,
  getEngineLocations,
  getEngineRecentReadings,
  getEngineStatus,
  refreshEngine,
} from "@/lib/dwi-engine";
import {
  EXTERNAL_DWI_API_URL,
  isTimestampStale,
  probeExternalApiStatus,
} from "@/lib/server-api";

type Context = { params: Promise<{ path: string[] }> };
const READ = new Set(["dashboard", "locations", "history", "system/status", "health"]);

async function handleBuiltIn(request: Request, endpoint: string, method: "GET" | "POST") {
  const url = new URL(request.url);
  try {
    if (method === "POST" && endpoint === "refresh") {
      const result = await refreshEngine();
      return Response.json(result, { headers: { "cache-control": "no-store" } });
    }
    if (endpoint === "health") {
      return Response.json({ status: "ok" }, { headers: { "cache-control": "no-store" } });
    }
    if (endpoint === "system/status") {
      return Response.json(await getEngineStatus(), { headers: { "cache-control": "no-store" } });
    }
    if (endpoint === "dashboard") {
      const data = await getEngineDashboard();
      if (!data) return Response.json({ detail: "Données météo indisponibles" }, { status: 503 });
      return Response.json(data, { headers: { "cache-control": "no-store" } });
    }
    if (endpoint === "locations") {
      return Response.json(await getEngineLocations(), { headers: { "cache-control": "no-store" } });
    }
    if (endpoint === "history") {
      const location = url.searchParams.get("location") ?? "dakar";
      const rawLimit = Number(url.searchParams.get("limit") ?? "48");
      const limit = Number.isFinite(rawLimit) ? rawLimit : 48;
      const rows = await getEngineHistory(location, limit);
      if (rows === null) return Response.json({ detail: "Zone inconnue" }, { status: 404 });
      return Response.json(rows, {
        headers: {
          "cache-control": "no-store",
          "x-dwi-history-mode": "engine",
        },
      });
    }
    return Response.json({ detail: "Route inconnue" }, { status: 404 });
  } catch {
    return Response.json({ detail: "Source météo indisponible" }, { status: 503 });
  }
}

async function proxy(request: Request, context: Context, method: "GET" | "POST") {
  if (method === "POST" && process.env.DWI_READ_ONLY === "true") {
    return Response.json({ detail: "Collecte automatique uniquement" }, { status: 403 });
  }
  const { path } = await context.params;
  const endpoint = path.join("/");
  if ((method === "GET" && !READ.has(endpoint)) || (method === "POST" && endpoint !== "refresh")) {
    return Response.json({ detail: "Route inconnue" }, { status: 404 });
  }
  if (!EXTERNAL_DWI_API_URL) {
    return handleBuiltIn(request, endpoint, method);
  }
  const query = new URL(request.url).search;
  try {
    const upstream = await fetch(`${EXTERNAL_DWI_API_URL}/${endpoint}${query}`, {
      method, cache: "no-store", signal: AbortSignal.timeout(method === "POST" ? 60000 : 25000),
    });

    if (!upstream.ok && method === "GET") {
      return handleBuiltIn(request, endpoint, method);
    }

    const bodyText = await upstream.text();

    // Si l'API externe renvoie une collecte figée (> 2 h), basculer automatiquement
    // vers le moteur temps réel Open-Meteo + METAR pour éviter des données périmées en production.
    if (method === "GET" && upstream.ok) {
      if (endpoint === "system/status") {
        try {
          const parsed = JSON.parse(bodyText) as {
            database?: string;
            lastCollectedAt?: string | null;
          };
          if (parsed.database === "degraded" || isTimestampStale(parsed.lastCollectedAt)) {
            const fallback = await getEngineStatus();
            return Response.json(
              {
                ...fallback,
                externalLastCollectedAt: parsed.lastCollectedAt ?? null,
                feedStatus: "stale",
              },
              { headers: { "cache-control": "no-store" } },
            );
          }
        } catch {
          return handleBuiltIn(request, endpoint, method);
        }
      } else if (endpoint === "locations") {
        try {
          const rows = JSON.parse(bodyText) as { collectedAt?: string | null }[];
          const latestTs = Array.isArray(rows)
            ? rows.reduce<string | null>(
                (max, r) => (!max || (r?.collectedAt && r.collectedAt > max) ? (r.collectedAt ?? max) : max),
                null,
              )
            : null;
          if (!Array.isArray(rows) || rows.length === 0 || isTimestampStale(latestTs)) {
            return handleBuiltIn(request, endpoint, method);
          }
        } catch {
          return handleBuiltIn(request, endpoint, method);
        }
      } else if (endpoint === "dashboard") {
        try {
          const extStatus = await probeExternalApiStatus();
          const parsed = JSON.parse(bodyText) as { meta?: { collectedAt?: string | null } };
          const ts = parsed.meta?.collectedAt ?? extStatus.lastCollectedAt;
          if (extStatus.stale || isTimestampStale(ts)) {
            return handleBuiltIn(request, endpoint, method);
          }
        } catch {
          return handleBuiltIn(request, endpoint, method);
        }
      } else if (endpoint === "history") {
        try {
          const url = new URL(request.url);
          const location = url.searchParams.get("location") ?? "dakar";
          const rawLimit = Number(url.searchParams.get("limit") ?? "48");
          const limit = Math.max(1, Math.min(500, Number.isFinite(rawLimit) ? rawLimit : 48));
          const rows = JSON.parse(bodyText) as { collectedAt?: string }[];
          const latestTs = Array.isArray(rows)
            ? rows.reduce<string | null>(
                (max, r) => (!max || (r?.collectedAt && r.collectedAt > max) ? (r.collectedAt ?? max) : max),
                null,
              )
            : null;

          if (!Array.isArray(rows) || rows.length === 0 || isTimestampStale(latestTs)) {
            const fresh = (await getEngineRecentReadings(location, limit).catch(() => null)) ?? [];
            const cutoffMs = latestTs ? Date.parse(latestTs) : -Infinity;
            const newerOnly = fresh.filter((r) => Date.parse(r.collectedAt) > cutoffMs);
            if (newerOnly.length > 0) {
              const merged = [...newerOnly, ...(Array.isArray(rows) ? rows : [])].slice(0, limit);
              return Response.json(merged, {
                headers: {
                  "cache-control": "no-store",
                  "x-dwi-history-mode": "merged",
                  ...(latestTs ? { "x-dwi-external-last": latestTs } : {}),
                },
              });
            }
          }
        } catch {
          return handleBuiltIn(request, endpoint, method);
        }
      }
    }

    return new Response(bodyText, {
      status: upstream.status,
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    });
  } catch {
    if (method === "GET") {
      return handleBuiltIn(request, endpoint, method);
    }
    return Response.json({ detail: "API DWI indisponible" }, { status: 503 });
  }
}
export const GET = (request: Request, context: Context) => proxy(request, context, "GET");
export const POST = (request: Request, context: Context) => proxy(request, context, "POST");

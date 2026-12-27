import {
  getEngineDashboard,
  getEngineHistory,
  getEngineLocations,
  getEngineStatus,
  refreshEngine,
} from "@/lib/dwi-engine";
import { EXTERNAL_DWI_API_URL } from "@/lib/server-api";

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
      return Response.json(rows, { headers: { "cache-control": "no-store" } });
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
    return new Response(await upstream.text(), {
      status: upstream.status,
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    });
  } catch {
    return Response.json({ detail: "API DWI indisponible" }, { status: 503 });
  }
}
export const GET = (request: Request, context: Context) => proxy(request, context, "GET");
export const POST = (request: Request, context: Context) => proxy(request, context, "POST");

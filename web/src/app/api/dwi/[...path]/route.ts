import { DWI_API_URL } from "@/lib/server-api";

type Context = { params: Promise<{ path: string[] }> };
const READ = new Set(["dashboard", "locations", "history", "system/status", "health"]);

async function proxy(request: Request, context: Context, method: "GET" | "POST") {
  if (method === "POST" && process.env.DWI_READ_ONLY === "true") {
    return Response.json({ detail: "Collecte automatique uniquement" }, { status: 403 });
  }
  const { path } = await context.params;
  const endpoint = path.join("/");
  if ((method === "GET" && !READ.has(endpoint)) || (method === "POST" && endpoint !== "refresh")) {
    return Response.json({ detail: "Route inconnue" }, { status: 404 });
  }
  const query = new URL(request.url).search;
  try {
    const upstream = await fetch(`${DWI_API_URL}/${endpoint}${query}`, {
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

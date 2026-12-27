import { getCityHourlyForecast, getForecastMapPayload } from "@/lib/senegal-forecast";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const EDGE_CACHE_CONTROL = "public, s-maxage=300, stale-while-revalidate=600";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const city = params.get("city");
  const force = params.get("refresh") === "1";
  const cacheControl = force ? "no-store" : EDGE_CACHE_CONTROL;

  try {
    if (city) {
      const hourly = await getCityHourlyForecast(city, force);
      if (!hourly) {
        return Response.json(
          { detail: "Localité inconnue" },
          { status: 404, headers: { "cache-control": "no-store" } },
        );
      }
      return Response.json({ cityKey: city, hourly }, { headers: { "cache-control": cacheControl } });
    }
    const payload = await getForecastMapPayload(force);
    return Response.json(payload, { headers: { "cache-control": cacheControl } });
  } catch (err) {
    console.error(
      "[DWI /api/forecast-map] erreur:",
      err instanceof Error ? `${err.name}: ${err.message}` : String(err),
    );
    return Response.json(
      { detail: "Carte des prévisions momentanément indisponible." },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
}

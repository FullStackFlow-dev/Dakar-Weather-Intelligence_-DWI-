import { getCityHourlyForecast, getForecastMapPayload } from "@/lib/senegal-forecast";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const city = params.get("city");
  const force = params.get("refresh") === "1";

  try {
    if (city) {
      const hourly = await getCityHourlyForecast(city);
      if (!hourly) {
        return Response.json({ detail: "Localité inconnue" }, { status: 404 });
      }
      return Response.json({ cityKey: city, hourly }, { headers: { "cache-control": "no-store" } });
    }
    const payload = await getForecastMapPayload(force);
    return Response.json(payload, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json(
      { detail: "Carte des prévisions momentanément indisponible." },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
}

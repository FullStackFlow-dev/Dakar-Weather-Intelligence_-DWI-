import { getDakarAirQuality } from "@/lib/air-quality";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const force = new URL(request.url).searchParams.get("refresh") === "1";
  try {
    const payload = await getDakarAirQuality(force);
    return Response.json(payload, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json(
      { detail: "Données de qualité de l'air momentanément indisponibles." },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
}

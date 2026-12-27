import { getMetarStations } from "@/lib/stations";

export async function GET() {
  const stations = await getMetarStations();
  return Response.json(stations, { headers: { "cache-control": "no-store" } });
}

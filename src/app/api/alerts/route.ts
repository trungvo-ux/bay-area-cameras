import { NextResponse } from "next/server";

const ALERTS_URL =
  "https://data.sfgov.org/resource/gnap-fj3t.json?$limit=200&$order=received_datetime%20DESC";

export async function GET() {
  try {
    const response = await fetch(ALERTS_URL, { next: { revalidate: 60 } });
    if (!response.ok) {
      return NextResponse.json({ error: "Failed to fetch alerts" }, { status: 502 });
    }

    const data = (await response.json()) as Array<Record<string, string>>;
    const mapped = data
      .map((item, index) => {
        const lat = Number(item.latitude ?? item.lat ?? item.y);
        const lon = Number(item.longitude ?? item.lon ?? item.x);
        return {
          id: item.incident_number ?? item.cad_number ?? item.call_number ?? `sf-${index}`,
          title: item.call_type_final ?? item.call_type_original ?? "Report",
          address: item.address ?? item.location ?? "Unknown",
          neighborhood: item.neighborhoods_analysis_boundaries ?? "",
          received: item.received_datetime ?? item.call_received_datetime ?? "",
          disposition: item.disposition ?? "",
          priority: item.priority ?? "",
          lat,
          lon,
        };
      })
      .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lon));

    return NextResponse.json({ alerts: mapped }, { status: 200 });
  } catch (error) {
    return NextResponse.json({ error: "Unexpected error" }, { status: 500 });
  }
}

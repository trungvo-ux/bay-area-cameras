import { NextResponse } from "next/server";

const API_TOKEN = process.env.SF_BAY_511_TOKEN ?? "";
const EVENTS_URL = "https://api.511.org/traffic/events?api_key=";

type Open511Event = {
  id: string;
  headline?: string;
  description?: string;
  severity?: string;
  created?: string;
  updated?: string;
  geography?: {
    type?: string;
    coordinates?: number[] | number[][];
  };
};

function extractCoordinates(event: Open511Event) {
  const geometry = event.geography;
  if (!geometry?.coordinates) {
    return null;
  }

  if (geometry.type === "Point" && Array.isArray(geometry.coordinates)) {
    const [lon, lat] = geometry.coordinates as number[];
    return { lat, lon };
  }

  if (Array.isArray(geometry.coordinates)) {
    const coords = geometry.coordinates as number[][];
    if (coords.length > 0) {
      const [lon, lat] = coords[0];
      return { lat, lon };
    }
  }

  return null;
}

export async function GET() {
  if (!API_TOKEN) {
    return NextResponse.json({ events: [], error: "Missing 511 API token" }, { status: 200 });
  }

  try {
    const response = await fetch(`${EVENTS_URL}${API_TOKEN}`, { next: { revalidate: 120 } });
    if (!response.ok) {
      return NextResponse.json({ error: "Failed to fetch traffic events" }, { status: 502 });
    }

    const payload = (await response.json()) as { events?: Open511Event[] };
    const events = (payload.events ?? [])
      .map((event) => {
        const coords = extractCoordinates(event);
        return {
          id: event.id,
          title: event.headline ?? "Traffic Event",
          description: event.description ?? "",
          severity: event.severity ?? "",
          created: event.created ?? "",
          updated: event.updated ?? "",
          lat: coords?.lat,
          lon: coords?.lon,
        };
      })
      .filter((event) => Number.isFinite(event.lat) && Number.isFinite(event.lon));

    return NextResponse.json({ events }, { status: 200 });
  } catch (error) {
    return NextResponse.json({ error: "Unexpected error" }, { status: 500 });
  }
}

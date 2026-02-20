import { NextResponse } from "next/server";

const CCTV_URL = "https://cwwp2.dot.ca.gov/data/d4/cctv/cctvStatusD04.json";
const SANTA_CLARA_WEBMAP =
  "https://missioncity.maps.arcgis.com/sharing/rest/content/items/f63b2c7c406c48628ade221f2a0659d9/data?f=json";
const CALTRANS_GIS_QUERY =
  "https://caltrans-gis.dot.ca.gov/arcgis/rest/services/CHhighway/CCTV/FeatureServer/0/query";

const BAY_COUNTIES = [
  "San Francisco",
  "San Mateo",
  "Santa Clara",
  "Alameda",
  "Contra Costa",
  "Marin",
  "Solano",
  "Sonoma",
  "Napa",
];

type CCTVRecord = {
  index?: string;
  recordTimestamp?: { recordDate?: string; recordTime?: string };
  location?: {
    district?: number;
    locationName?: string;
    nearbyPlace?: string;
    longitude?: number | string;
    latitude?: number | string;
    county?: string;
  };
  imageData?: {
    streamingVideoURL?: string;
    static?: {
      currentImageURL?: string;
    };
  };
};

type CCTVPayload = {
  data?: {
    cctv?: CCTVRecord[];
  };
};

type ArcGISWebMap = {
  operationalLayers?: Array<{
    url?: string;
    layerType?: string;
  }>;
};

type ArcGISFeature = {
  attributes?: Record<string, string | number | null>;
  geometry?: {
    x?: number;
    y?: number;
  };
};

type ArcGISQueryResponse = {
  features?: ArcGISFeature[];
};

function pickFirstUrl(attributes: Record<string, string | number | null>) {
  const candidates = Object.entries(attributes)
    .filter(([key, value]) => typeof value === "string" && key.toLowerCase().includes("url"))
    .map(([, value]) => value as string);
  return candidates.find((value) => value.startsWith("http")) ?? "";
}

export async function GET() {
  try {
    const response = await fetch(CCTV_URL, { next: { revalidate: 120 } });
    if (!response.ok) {
      return NextResponse.json({ error: "Failed to fetch CCTV" }, { status: 502 });
    }

    const payload = (await response.json()) as CCTVPayload;
    const records = payload.data?.cctv ?? [];
    const caltrans = records
      .map((item) => {
        const location = item.location ?? {};
        const imageData = item.imageData ?? {};
        const staticImage = imageData.static ?? {};
        const streamUrl = imageData.streamingVideoURL ?? "";
        const imageUrl = staticImage.currentImageURL ?? "";
        const lat = Number(location.latitude);
        const lon = Number(location.longitude);

        return {
          id: item.index ?? `${location.locationName ?? "camera"}-${lat}-${lon}`,
          name: location.locationName ?? "Caltrans CCTV",
          location: location.nearbyPlace ?? location.county ?? "",
          lat,
          lon,
          imageUrl: streamUrl === "Not Reported" ? "" : imageUrl,
          streamUrl: streamUrl === "Not Reported" ? "" : streamUrl,
          updated: `${item.recordTimestamp?.recordDate ?? ""} ${item.recordTimestamp?.recordTime ?? ""}`.trim(),
        };
      })
      .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lon))
      .filter((item) => item.imageUrl || item.streamUrl);

    let santaClara: Array<{
      id: string;
      name: string;
      location: string;
      lat: number;
      lon: number;
      imageUrl: string;
      streamUrl: string;
      updated: string;
    }> = [];

    try {
      const webmapRes = await fetch(SANTA_CLARA_WEBMAP, { next: { revalidate: 600 } });
      if (webmapRes.ok) {
        const webmap = (await webmapRes.json()) as ArcGISWebMap;
        const layerUrl = webmap.operationalLayers?.find((layer) => layer.url)?.url;
        if (layerUrl) {
          const queryUrl = `${layerUrl}/query?where=1%3D1&outFields=*&f=pjson`;
          const queryRes = await fetch(queryUrl, { next: { revalidate: 600 } });
          if (queryRes.ok) {
            const query = (await queryRes.json()) as ArcGISQueryResponse;
            santaClara = (query.features ?? [])
              .map((feature, index) => {
                const attrs = feature.attributes ?? {};
                const imageUrl = pickFirstUrl(attrs);
                const name =
                  (attrs.Name as string) ||
                  (attrs.Title as string) ||
                  (attrs.Location as string) ||
                  "Santa Clara Camera";
                const lat = Number(feature.geometry?.y);
                const lon = Number(feature.geometry?.x);
                return {
                  id: `sc-${attrs.OBJECTID ?? index}`,
                  name,
                  location: (attrs.Location as string) ?? "",
                  lat,
                  lon,
                  imageUrl,
                  streamUrl: "",
                  updated: "",
                };
              })
              .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lon))
              .filter((item) => item.imageUrl);
          }
        }
      }
    } catch (error) {
      // ignore
    }

    let caltransGis: Array<{
      id: string;
      name: string;
      location: string;
      lat: number;
      lon: number;
      imageUrl: string;
      streamUrl: string;
      updated: string;
    }> = [];

    try {
      const countyFilter = BAY_COUNTIES.map((county) => `'${county}'`).join(",");
      const query = `${CALTRANS_GIS_QUERY}?where=county%20IN%20(${encodeURIComponent(
        countyFilter,
      )})&outFields=*&f=pjson`;
      const queryRes = await fetch(query, { next: { revalidate: 300 } });
      if (queryRes.ok) {
        const queryData = (await queryRes.json()) as ArcGISQueryResponse;
        caltransGis = (queryData.features ?? [])
          .map((feature) => {
            const attrs = feature.attributes ?? {};
            const lat = Number(attrs.latitude);
            const lon = Number(attrs.longitude);
            const streamUrl = (attrs.streamingVideoURL as string) ?? "";
            const imageUrl = (attrs.currentImageURL as string) ?? "";
            return {
              id: `ct-${attrs.OBJECTID ?? attrs.index_ ?? `${lat}-${lon}`}`,
              name: (attrs.locationName as string) ?? "Caltrans CCTV",
              location: (attrs.nearbyPlace as string) ?? (attrs.county as string) ?? "",
              lat,
              lon,
              imageUrl,
              streamUrl,
              updated: `${attrs.recordDate ?? ""} ${attrs.recordTime ?? ""}`.trim(),
            };
          })
          .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lon))
          .filter((item) => item.imageUrl || item.streamUrl);
      }
    } catch (error) {
      // ignore
    }

    const cameras = [...caltransGis, ...caltrans, ...santaClara];

    return NextResponse.json({ cameras }, { status: 200 });
  } catch (error) {
    return NextResponse.json({ error: "Unexpected error" }, { status: 500 });
  }
}

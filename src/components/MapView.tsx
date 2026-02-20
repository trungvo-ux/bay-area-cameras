"use client";

import mapboxgl from "mapbox-gl";
import { useEffect, useMemo, useRef } from "react";

export type MapMarker = {
  id: string;
  lat: number;
  lon: number;
  type: "alert" | "camera";
  label?: string;
  address?: string;
  description?: string;
  actionLabel?: string;
  actionUrl?: string;
  imageUrl?: string;
  streamUrl?: string;
};

type MapViewProps = {
  className?: string;
  markers?: MapMarker[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  flyTo?: { lat: number; lon: number; zoom?: number } | null;
  onMoveEnd?: (center: { lat: number; lon: number }) => void;
  onOpenCamera?: (marker: MapMarker) => void;
};

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "";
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
const COUNTY_COLORS: Record<string, string> = {
  "San Francisco": "#ff990a",
  "San Mateo": "#ff6f59",
  "Santa Clara": "#ff4d6d",
  "Alameda": "#ffd166",
  "Contra Costa": "#06d6a0",
  "Marin": "#7b5cff",
  "Solano": "#4cc9f0",
  "Sonoma": "#f72585",
  "Napa": "#c77dff",
};

export default function MapView({
  className,
  markers = [],
  selectedId,
  onSelect,
  flyTo,
  onMoveEnd,
  onOpenCamera,
}: MapViewProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markerRefs = useRef<Map<string, mapboxgl.Marker>>(new Map());
  const popupRef = useRef<mapboxgl.Popup | null>(null);

  const markerData = useMemo(() => markers.filter((marker) => Number.isFinite(marker.lat) && Number.isFinite(marker.lon)), [markers]);

  useEffect(() => {
    if (mapRef.current || !mapContainerRef.current || !MAPBOX_TOKEN) {
      return;
    }

    mapboxgl.accessToken = MAPBOX_TOKEN;

    mapRef.current = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: "mapbox://styles/mapbox/light-v11",
      center: [-122.4194, 37.7749],
      zoom: 13.6,
      pitch: 0,
      bearing: 0,
      attributionControl: false,
    });

    mapRef.current.addControl(new mapboxgl.NavigationControl({ showCompass: false }));

    mapRef.current.on("load", () => {
      const map = mapRef.current;
      if (!map) {
        return;
      }
      if (!map.getSource("bay-counties")) {
        map.addSource("bay-counties", {
          type: "vector",
          url: "mapbox://mapbox.boundaries-adm2-v4",
        });
      }

      if (!map.getLayer("county-fill")) {
        map.addLayer({
          id: "county-fill",
          type: "fill",
          source: "bay-counties",
          "source-layer": "boundaries_admin_2",
          filter: [
            "all",
            ["==", ["get", "iso_3166_2"], "US-CA"],
            ["in", ["get", "name"], ["literal", BAY_COUNTIES]],
          ],
          paint: {
            "fill-color": [
              "match",
              ["get", "name"],
              ...BAY_COUNTIES.flatMap((name) => [name, COUNTY_COLORS[name] ?? "#ffffff"]),
              "#ffffff",
            ],
            "fill-opacity": 0.18,
          },
        });
      }

      if (!map.getLayer("county-outline")) {
        map.addLayer({
          id: "county-outline",
          type: "line",
          source: "bay-counties",
          "source-layer": "boundaries_admin_2",
          filter: [
            "all",
            ["==", ["get", "iso_3166_2"], "US-CA"],
            ["in", ["get", "name"], ["literal", BAY_COUNTIES]],
          ],
          paint: {
            "line-color": "#1a1a1a",
            "line-width": 1.2,
            "line-opacity": 0.6,
          },
        });
      }
    });

    mapRef.current.on("click", () => {
      popupRef.current?.remove();
      popupRef.current = null;
    });

    mapRef.current.on("moveend", () => {
      const center = mapRef.current?.getCenter();
      if (center) {
        onMoveEnd?.({ lat: center.lat, lon: center.lng });
      }
    });

    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current || !flyTo) {
      return;
    }

    mapRef.current.flyTo({
      center: [flyTo.lon, flyTo.lat],
      zoom: flyTo.zoom ?? 12.5,
      essential: true,
    });
  }, [flyTo]);

  useEffect(() => {
    if (!mapRef.current) {
      return;
    }

    const map = mapRef.current;
    const nextIds = new Set(markerData.map((marker) => marker.id));

    for (const [id, marker] of markerRefs.current.entries()) {
      if (!nextIds.has(id)) {
        marker.remove();
        markerRefs.current.delete(id);
      }
    }

    const buildPopup = (marker: MapMarker) => {
      const wrapper = document.createElement("div");
      wrapper.className = "popup-card";

      const badge = document.createElement("div");
      badge.className = `popup-badge ${marker.type === "camera" ? "camera" : "alert"}`;
      wrapper.appendChild(badge);

      const title = document.createElement("div");
      title.className = "popup-title";
      title.textContent = "Address";
      wrapper.appendChild(title);

      const value = document.createElement("div");
      value.className = "popup-value";
      value.textContent = marker.address ?? marker.label ?? "Unknown";
      wrapper.appendChild(value);

      if (marker.type === "alert" && marker.description) {
        const descTitle = document.createElement("div");
        descTitle.className = "popup-title";
        descTitle.textContent = "Vitals";
        wrapper.appendChild(descTitle);

        const descValue = document.createElement("div");
        descValue.className = "popup-value";
        descValue.textContent = marker.description;
        wrapper.appendChild(descValue);
      }

      const meta = document.createElement("div");
      meta.className = "popup-meta";
      meta.innerHTML = `
        <div>Longitude<br/>${marker.lon.toFixed(3)}</div>
        <div>Latitude<br/>${marker.lat.toFixed(3)}</div>
        <div>Location<br/>N/A</div>
      `;
      wrapper.appendChild(meta);

      if (marker.type === "camera") {
        const divider = document.createElement("div");
        divider.className = "popup-divider";
        wrapper.appendChild(divider);

        const button = document.createElement("button");
        button.className = "popup-button";
        button.textContent = marker.actionLabel ?? "View Camera";
        button.addEventListener("click", (event) => {
          event.stopPropagation();
          if (onOpenCamera) {
            onOpenCamera(marker);
            return;
          }
          if (marker.actionUrl) {
            window.open(marker.actionUrl, "_blank", "noopener,noreferrer");
          }
        });
        wrapper.appendChild(button);
      }

      return wrapper;
    };

    markerData.forEach((marker) => {
      const existing = markerRefs.current.get(marker.id);
      if (existing) {
        existing.setLngLat([marker.lon, marker.lat]);
        return;
      }

      const el = document.createElement("div");
      el.className = `map-marker ${marker.type}`;
      if (marker.id === selectedId) {
        el.classList.add("selected");
      }
      if (marker.label) {
        el.title = marker.label;
      }
      el.innerHTML =
        marker.type === "camera"
          ? `<svg viewBox="0 0 24 24" fill="none"><path d="M4 7.5h3l1.6-2h6.8l1.6 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="13" r="3.5" stroke="currentColor" stroke-width="1.8"/></svg>`
          : `<svg viewBox="0 0 24 24" fill="none"><circle cx="10" cy="8" r="3" stroke="currentColor" stroke-width="1.8"/><path d="M4 19c0-3.3 2.7-6 6-6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M16 9l4 4M20 9l-4 4" stroke="currentColor" stroke-width="1.8"/></svg>`;

      el.addEventListener("click", (event) => {
        event.stopPropagation();
        onSelect?.(marker.id);
        popupRef.current?.remove();
        map.flyTo({
          center: [marker.lon, marker.lat],
          zoom: Math.max(map.getZoom(), 14.2),
          essential: true,
        });
        const popup = new mapboxgl.Popup({
          offset: 24,
          closeButton: false,
          closeOnClick: false,
          anchor: "bottom",
        })
          .setDOMContent(buildPopup(marker))
          .setLngLat([marker.lon, marker.lat])
          .addTo(map);
        popupRef.current = popup;
      });

      const mapMarker = new mapboxgl.Marker({ element: el }).setLngLat([marker.lon, marker.lat]).addTo(map);
      markerRefs.current.set(marker.id, mapMarker);
    });
  }, [markerData, onSelect, selectedId]);

  useEffect(() => {
    if (!mapRef.current) {
      return;
    }

    markerRefs.current.forEach((marker, id) => {
      const el = marker.getElement();
      if (id === selectedId) {
        el.classList.add("selected");
      } else {
        el.classList.remove("selected");
      }
    });

    const selected = markerData.find((marker) => marker.id === selectedId);
    if (selected) {
      markerRefs.current.get(selected.id)?.setLngLat([selected.lon, selected.lat]);
    }
  }, [markerData, selectedId]);

  if (!MAPBOX_TOKEN) {
    return (
      <div
        className={className}
        style={{
          display: "grid",
          placeItems: "center",
          background: "#f0f2f5",
          color: "#4a4a4a",
          fontSize: 14,
          fontWeight: 500,
        }}
      >
        Mapbox token missing
      </div>
    );
  }

  return <div ref={mapContainerRef} className={className} />;
}

"use client";

import { useEffect, useMemo, useState } from "react";
import styles from "./page.module.css";
import MapView, { MapMarker } from "../components/MapView";
import { CameraIcon, LocationIcon, SearchIcon } from "../components/Icons";

type AlertItem = {
  id: string;
  title: string;
  address: string;
  neighborhood: string;
  received: string;
  priority: string;
  lat: number;
  lon: number;
};


type CameraItem = {
  id: string;
  name: string;
  location: string;
  lat: number;
  lon: number;
  imageUrl: string;
  streamUrl: string;
  updated: string;
};

type TrafficItem = {
  id: string;
  title: string;
  description: string;
  severity: string;
  created: string;
  updated: string;
  lat: number;
  lon: number;
};

const counties = [
  { name: "San Francisco", lat: 37.7749, lon: -122.4194, zoom: 12.8 },
  { name: "San Mateo", lat: 37.4969, lon: -122.3331, zoom: 11.7 },
  { name: "Santa Clara", lat: 37.3337, lon: -121.8907, zoom: 11.7 },
  { name: "Alameda", lat: 37.6017, lon: -121.7195, zoom: 11.5 },
  { name: "Contra Costa", lat: 37.8534, lon: -121.9018, zoom: 11.2 },
  { name: "Marin", lat: 38.0834, lon: -122.7633, zoom: 11.4 },
  { name: "Solano", lat: 38.2676, lon: -121.9399, zoom: 11.1 },
  { name: "Sonoma", lat: 38.578, lon: -122.9888, zoom: 11.0 },
  { name: "Napa", lat: 38.5025, lon: -122.2654, zoom: 11.2 },
];
const countyColors: Record<string, string> = {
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

function getCategory(title: string) {
  const upper = title.toUpperCase();
  if (upper.includes("HOMICIDE") || upper.includes("SHOOTING") || upper.includes("ASSAULT")) {
    return "Killings";
  }
  if (upper.includes("OVERDOSE") || upper.includes("NARCOTIC")) {
    return "Overdose";
  }
  if (upper.includes("ROBBERY") || upper.includes("BURGLARY")) {
    return "Robberies";
  }
  return "Security";
}

function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export default function Home() {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [traffic, setTraffic] = useState<TrafficItem[]>([]);
  const [cameras, setCameras] = useState<CameraItem[]>([]);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [cameraRefresh, setCameraRefresh] = useState(Date.now());
  const [locationTitle, setLocationTitle] = useState("San Francisco, CA");
  const [locationSubtitle, setLocationSubtitle] = useState("Tenderloin");
  const [mapCenter, setMapCenter] = useState({ lat: 37.7749, lon: -122.4194 });
  const [flyTo, setFlyTo] = useState<{ lat: number; lon: number; zoom?: number } | null>(null);
  const [cityQuery, setCityQuery] = useState("");
  const [cameraModal, setCameraModal] = useState<CameraItem | null>(null);
  const [cameraMinimized, setCameraMinimized] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const fetchAlerts = async () => {
      const res = await fetch("/api/alerts");
      const data = await res.json();
      if (isMounted) {
        setAlerts(data.alerts ?? []);
      }
    };


    const fetchCameras = async () => {
      const res = await fetch("/api/cctv");
      const data = await res.json();
      if (isMounted) {
        setCameras(data.cameras ?? []);
      }
    };

    const fetchTraffic = async () => {
      const res = await fetch("/api/traffic");
      const data = await res.json();
      if (isMounted) {
        setTraffic(data.events ?? []);
      }
    };

    fetchAlerts();
    fetchCameras();
    fetchTraffic();

    const alertsTimer = setInterval(fetchAlerts, 60000);
    const trafficTimer = setInterval(fetchTraffic, 120000);
    const cameraTimer = setInterval(() => setCameraRefresh(Date.now()), 60000);

    return () => {
      isMounted = false;
      clearInterval(alertsTimer);
      clearInterval(trafficTimer);
      clearInterval(cameraTimer);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${mapCenter.lon},${mapCenter.lat}.json?types=neighborhood,locality,place&access_token=${process.env.NEXT_PUBLIC_MAPBOX_TOKEN}`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) {
          return;
        }
        const data = await res.json();
        const place = data.features?.find((feature: any) => feature.place_type?.includes("place"));
        const locality = data.features?.find((feature: any) => feature.place_type?.includes("locality"));
        const neighborhood = data.features?.find((feature: any) => feature.place_type?.includes("neighborhood"));
        setLocationTitle(place?.text ? `${place.text}, ${place?.context?.[0]?.text ?? "CA"}` : "Bay Area");
        setLocationSubtitle(neighborhood?.text || locality?.text || "Live view");
      } catch (error) {
        // ignore
      }
    }, 300);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [mapCenter]);

  const handleCitySearch = async () => {
    if (!cityQuery.trim()) {
      return;
    }
    const query = encodeURIComponent(`${cityQuery} bay area`);
    const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${query}.json?types=place,locality&access_token=${process.env.NEXT_PUBLIC_MAPBOX_TOKEN}`;
    const res = await fetch(url);
    if (!res.ok) {
      return;
    }
    const data = await res.json();
    const [lon, lat] = data.features?.[0]?.center ?? [];
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      setFlyTo({ lat, lon, zoom: 12.5 });
    }
  };

  useEffect(() => {
    if (!selectedId && alerts.length > 0) {
      setSelectedId(`alert-${alerts[0].id}`);
    }
  }, [alerts, selectedId]);

  const filteredAlerts = useMemo(() => {
    return alerts.filter((alert) => {
      const matchesSearch =
        alert.title.toLowerCase().includes(search.toLowerCase()) ||
        alert.address.toLowerCase().includes(search.toLowerCase()) ||
        alert.neighborhood.toLowerCase().includes(search.toLowerCase());
      return matchesSearch;
    });
  }, [alerts, search]);

  const listItems = filteredAlerts.slice(0, 12);

  const markers = useMemo<MapMarker[]>(() => {
    const alertMarkers = filteredAlerts.map((alert) => ({
      id: `alert-${alert.id}`,
      lat: alert.lat,
      lon: alert.lon,
      type: "alert" as const,
      label: alert.title,
      address: alert.address,
      description: alert.title,
      actionLabel: "View Report",
      actionUrl: "https://data.sfgov.org",
    }));

    const cameraMarkers = cameras.slice(0, 200).map((camera) => ({
      id: `camera-${camera.id}`,
      lat: camera.lat,
      lon: camera.lon,
      type: "camera" as const,
      label: camera.name,
      address: camera.location || camera.name,
      actionLabel: "View Camera",
      actionUrl: camera.streamUrl || camera.imageUrl,
      imageUrl: camera.imageUrl,
      streamUrl: camera.streamUrl,
    }));

    const trafficMarkers = traffic.slice(0, 150).map((event) => ({
      id: `traffic-${event.id}`,
      lat: event.lat,
      lon: event.lon,
      type: "alert" as const,
      label: event.title,
      address: event.title,
      description: event.description,
      actionLabel: "View Report",
      actionUrl: "https://511.org/open-data/traffic",
    }));

    return [...alertMarkers, ...trafficMarkers, ...cameraMarkers];
  }, [filteredAlerts, cameras, traffic]);

  const selectedAlert = filteredAlerts.find((alert) => `alert-${alert.id}` === selectedId) ?? null;
  const selectedCamera = cameras.find((camera) => `camera-${camera.id}` === selectedId) ?? null;
  const selectedCoords = selectedAlert
    ? { lat: selectedAlert.lat, lon: selectedAlert.lon }
    : selectedCamera
      ? { lat: selectedCamera.lat, lon: selectedCamera.lon }
      : null;

  const nearestCamera = useMemo(() => {
    if (!selectedCoords || cameras.length === 0) {
      return null;
    }

    return cameras.reduce<CameraItem | null>((closest, camera) => {
      const candidateDistance = distanceKm(selectedCoords, { lat: camera.lat, lon: camera.lon });
      if (!closest) {
        return camera;
      }
      const closestDistance = distanceKm(selectedCoords, { lat: closest.lat, lon: closest.lon });
      return candidateDistance < closestDistance ? camera : closest;
    }, null);
  }, [cameras, selectedCoords]);

  const nearestCameraToCenter = useMemo(() => {
    if (cameras.length === 0) {
      return null;
    }

    return cameras.reduce<CameraItem | null>((closest, camera) => {
      const candidateDistance = distanceKm(mapCenter, { lat: camera.lat, lon: camera.lon });
      if (!closest) {
        return camera;
      }
      const closestDistance = distanceKm(mapCenter, { lat: closest.lat, lon: closest.lon });
      return candidateDistance < closestDistance ? camera : closest;
    }, null);
  }, [cameras, mapCenter]);

  return (
    <div className={styles.page}>
      <main className={styles.mapShell}>
        <MapView
          className={styles.map}
          markers={markers}
          selectedId={selectedId}
          onSelect={setSelectedId}
          flyTo={flyTo}
          onMoveEnd={({ lat, lon }) => setMapCenter({ lat, lon })}
          onOpenCamera={(marker) => {
            const camera = cameras.find((item) => `camera-${item.id}` === marker.id);
            if (camera) {
              setCameraModal(camera);
            }
          }}
        />

        <aside className={styles.sidebar}>
          <section className={styles.panel}>
            <div className={styles.locationHeader}>
              <div>
                <div className={styles.locationTitle}>{locationTitle}</div>
                <div className={styles.locationSubtitle}>{locationSubtitle}</div>
              </div>
              <LocationIcon className={styles.headerIcon} />
            </div>
            <div className={styles.divider} />
            <div className={styles.statsRow}>
              <div>
                <div className={styles.statLabel}>Risk</div>
                <div className={styles.statValue}>
                  <span className={`${styles.statusDot} ${styles.statusDanger}`} />
                  <span style={{ color: "var(--red-600)" }}>Danger</span>
                </div>
              </div>
              <div>
                <div className={styles.statLabel}>Reports</div>
                <div className={styles.statValue}>
                  <span className={`${styles.statusDot} ${styles.statusDanger}`} />
                  <span>{alerts.length}+ This week</span>
                </div>
              </div>
            </div>
            <div className={styles.legend}>
              {counties.map((county) => (
                <span key={county.name} className={styles.legendItem}>
                  <span
                    className={styles.legendSwatch}
                    style={{ background: countyColors[county.name] ?? "var(--amber-800)" }}
                  />
                  {county.name}
                </span>
              ))}
            </div>
          </section>

          <section className={styles.panelSecondary}>
            <div style={{ paddingLeft: 24, paddingRight: 24, display: "flex", flexDirection: "column", gap: 4 }}>
              <div className={styles.sectionTitle}>Recent</div>
              <div className={styles.subtleText}>Live citizen alerts across SF + Bay</div>
            </div>
            <div className={styles.searchBox}>
              <SearchIcon width={18} height={18} />
              <input
                className={styles.searchInput}
                placeholder="Search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <div className={styles.countyRow}>
              {counties.map((county) => (
                <button
                  key={county.name}
                  className={styles.countyChip}
                  type="button"
                  onClick={() => setFlyTo({ lat: county.lat, lon: county.lon, zoom: county.zoom })}
                >
                  {county.name}
                </button>
              ))}
            </div>
            <div className={styles.recentList}>
              {alerts.length === 0 && (
                <div style={{ padding: "16px 24px", color: "var(--gray-500)", fontSize: 12 }}>
                  No live alerts available right now.
                </div>
              )}
              {listItems.map((item) => (
                <div
                  key={item.id}
                  className={`${styles.recentItem} ${
                    `alert-${item.id}` === selectedId ? styles.recentItemActive : ""
                  }`}
                  onClick={() => setSelectedId(`alert-${item.id}`)}
                >
                  <div style={{ display: "flex", gap: 11, alignItems: "center" }}>
                    <CameraIcon width={16} height={16} />
                    <div>
                      <div className={styles.recentTitle}>{item.title}</div>
                      <div className={styles.recentSubtitle}>{item.address}</div>
                    </div>
                  </div>
                  <div className={styles.recentStatus}>
                    <div className={styles.statValue}>
                      <span className={`${styles.statusDot} ${styles.statusLive}`} />
                      <span>Live</span>
                    </div>
                    <div className={styles.recentTime}>{item.received?.slice(11, 16) ?? ""}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </aside>

        <div className={styles.mapSearch}>
          <SearchIcon width={16} height={16} />
          <input
            className={styles.mapSearchInput}
            placeholder="Search for City"
            value={cityQuery}
            onChange={(event) => setCityQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                handleCitySearch();
              }
            }}
          />
        </div>

        <section
          className={`${styles.floatingCamera} ${cameraMinimized ? styles.floatingCameraMinimized : ""}`}
        >
          <div className={styles.floatingCameraHeader}>
            <span>Nearest Live Camera</span>
            <button
              className={styles.floatingCameraToggle}
              type="button"
              onClick={() => setCameraMinimized((value) => !value)}
            >
              {cameraMinimized ? "Expand" : "Minimize"}
            </button>
          </div>
          {!cameraMinimized && (
            <div className={styles.floatingCameraBody}>
              {nearestCameraToCenter ? (
                <>
                  <div className={styles.floatingCameraSquare}>
                    {nearestCameraToCenter.streamUrl ? (
                      <iframe
                        src={nearestCameraToCenter.streamUrl}
                        title={nearestCameraToCenter.name}
                        allow="autoplay"
                      />
                    ) : (
                      <img
                        src={`${nearestCameraToCenter.imageUrl}?t=${cameraRefresh}`}
                        alt={nearestCameraToCenter.name}
                      />
                    )}
                  </div>
                  <div className={styles.cameraMeta}>
                    <div>{nearestCameraToCenter.name}</div>
                    <div>{nearestCameraToCenter.location}</div>
                  </div>
                </>
              ) : (
                <div className={styles.subtleText}>No live camera data available.</div>
              )}
            </div>
          )}
        </section>

        {cameraModal && (
          <div className="camera-modal" onClick={() => setCameraModal(null)}>
            <div className="camera-modal-card" onClick={(event) => event.stopPropagation()}>
              <div className="camera-modal-header">
                <div>
                  <div className="camera-modal-title">{cameraModal.name}</div>
                  <div className={styles.subtleText}>{cameraModal.location}</div>
                </div>
                <button className="camera-modal-close" type="button" onClick={() => setCameraModal(null)}>
                  ✕
                </button>
              </div>
              <div className="camera-modal-media">
                {cameraModal.streamUrl ? (
                  <iframe src={cameraModal.streamUrl} title={cameraModal.name} allow="autoplay" />
                ) : (
                  <img
                    src={`${cameraModal.imageUrl}?t=${cameraRefresh}`}
                    alt={cameraModal.name}
                  />
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

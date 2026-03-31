import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { MTDVehicle, MTDShapePoint, MTDRoute } from '../lib/mtdTypes';
import type { UserLocation } from '../hooks/useUserLocation';
import { ghostEngine } from '../lib/ghostEngine';

// Alias built-in Map so it remains accessible inside the exported `Map`
// component function (which would otherwise shadow the global `Map`).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type BuiltinMap<K, V> = globalThis.Map<K, V>;
const BuiltinMap = globalThis.Map;

// UIUC campus center
const UIUC_CENTER: [number, number] = [-88.2272, 40.1020];
const UIUC_ZOOM = 13.5;

export type MapProps = {
  vehicles: MTDVehicle[];
  serverTimeMs: number;
  clientFetchTimeMs: number;
  shapeMap: Map<string, MTDShapePoint[]>;
  routes: MTDRoute[];
  activeRouteIds: Set<string>;
  userLocation: UserLocation | null;
  onBusClick: (vehicle: MTDVehicle) => void;
};

function getRouteColor(routeId: string, routes: MTDRoute[]): string {
  const route = routes.find((r) => r.route_id === routeId);
  return route ? `#${route.route_color}` : '#6b7280';
}

function createMarkerElement(color: string): HTMLDivElement {
  const el = document.createElement('div');
  el.className = 'bus-marker';
  // SVG is 36x36 but the ring overflows — overflow:visible lets it expand freely.
  el.innerHTML = `
    <svg width="36" height="36" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" style="overflow:visible">
      <circle class="uncertainty-ring" cx="18" cy="18" r="14"
        stroke="${color}" stroke-width="1.5" stroke-dasharray="4 3" fill="none" opacity="0.6"/>
      <circle cx="18" cy="18" r="9" fill="${color}" />
      <circle cx="18" cy="18" r="5" fill="white" opacity="0.3" />
    </svg>
  `;
  return el;
}

function updateMarkerConfidence(el: HTMLElement, confidence: number): void {
  const ring = el.querySelector('.uncertainty-ring');
  if (!(ring instanceof SVGCircleElement)) return;
  // Ring radius: 14 at full confidence → 40 at zero confidence (26px range)
  const radius = 14 + (1 - confidence) * 26;
  ring.setAttribute('r', String(radius.toFixed(1)));
  ring.setAttribute('opacity', String((0.1 + confidence * 0.6).toFixed(2)));
}

export function Map({
  vehicles,
  serverTimeMs,
  clientFetchTimeMs,
  shapeMap,
  routes,
  activeRouteIds,
  userLocation,
  onBusClick,
}: MapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<BuiltinMap<string, maplibregl.Marker>>(new BuiltinMap());
  const prevSnapshotRef = useRef<BuiltinMap<string, MTDVehicle>>(new BuiltinMap());
  const currentSnapshotRef = useRef<BuiltinMap<string, MTDVehicle>>(new BuiltinMap());
  const rafRef = useRef<number>(0);
  const userMarkerRef = useRef<maplibregl.Marker | null>(null);

  // --- Init map ---
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: 'https://tiles.openfreemap.org/styles/liberty',
      center: UIUC_CENTER,
      zoom: UIUC_ZOOM,
      attributionControl: false,
    });

    map.addControl(
      new maplibregl.AttributionControl({ compact: true }),
      'bottom-left',
    );

    mapRef.current = map;

    return () => {
      cancelAnimationFrame(rafRef.current);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // --- Route layers ---
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    function addOrUpdateLayers() {
      if (!map) return;
      const routeMap = new BuiltinMap(routes.map((r) => [r.route_id, r] as [string, MTDRoute]));

      // Build a set of shape_ids that belong to active routes
      const activeShapeIds = new Set<string>();
      for (const v of vehicles) {
        if (activeRouteIds.has(v.trip.route_id)) {
          activeShapeIds.add(v.trip.shape_id);
        }
      }

      // Add/update a layer per shape_id that has data
      for (const [shapeId, points] of shapeMap.entries()) {
        const sourceId = `shape-${shapeId}`;
        const layerId = `layer-${shapeId}`;

        // Find the route for this shape via the active vehicles
        const vehicle = vehicles.find((v) => v.trip.shape_id === shapeId);
        const route = vehicle ? routeMap.get(vehicle.trip.route_id) : undefined;
        const color = route ? `#${route.route_color}` : '#6b7280';
        const visible = activeShapeIds.has(shapeId);

        const geojson: GeoJSON.FeatureCollection = {
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              properties: {},
              geometry: {
                type: 'LineString',
                coordinates: points.map((p) => [p.shape_pt_lon, p.shape_pt_lat]),
              },
            },
          ],
        };

        if (!map.getSource(sourceId)) {
          map.addSource(sourceId, { type: 'geojson', data: geojson });
          map.addLayer({
            id: layerId,
            type: 'line',
            source: sourceId,
            layout: {
              'line-join': 'round',
              'line-cap': 'round',
              visibility: visible ? 'visible' : 'none',
            },
            paint: {
              'line-color': color,
              'line-width': 3,
              'line-opacity': 0.8,
            },
          });
        } else {
          (map.getSource(sourceId) as maplibregl.GeoJSONSource).setData(geojson);
          map.setLayoutProperty(layerId, 'visibility', visible ? 'visible' : 'none');
        }
      }
    }

    if (map.isStyleLoaded()) {
      addOrUpdateLayers();
    } else {
      map.once('load', addOrUpdateLayers);
    }
  }, [routes, shapeMap, activeRouteIds, vehicles]);

  // --- Bus markers + ghost animation loop ---
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    cancelAnimationFrame(rafRef.current);

    // Update snapshot refs for speed estimation
    prevSnapshotRef.current = currentSnapshotRef.current;
    const newSnapshot = new BuiltinMap<string, MTDVehicle>();
    for (const v of vehicles) newSnapshot.set(v.vehicle_id, v);
    currentSnapshotRef.current = newSnapshot;

    // Remove markers for vehicles no longer present
    const vehicleIds = new Set(vehicles.map((v) => v.vehicle_id));
    for (const [id, marker] of markersRef.current) {
      if (!vehicleIds.has(id)) {
        marker.remove();
        markersRef.current.delete(id);
      }
    }

    // Add markers for new vehicles (when map style is ready)
    function addMarkers() {
      if (!map) return;
      for (const vehicle of vehicles) {
        if (!markersRef.current.has(vehicle.vehicle_id)) {
          const color = getRouteColor(vehicle.trip.route_id, routes);
          const el = createMarkerElement(color);
          el.addEventListener('click', (e) => {
            e.stopPropagation();
            onBusClick(vehicle);
          });
          const marker = new maplibregl.Marker({ element: el })
            .setLngLat([vehicle.location.lon, vehicle.location.lat])
            .addTo(map);
          markersRef.current.set(vehicle.vehicle_id, marker);
        }
      }
    }

    if (map.isStyleLoaded()) {
      addMarkers();
    } else {
      map.once('load', addMarkers);
    }

    // Animation loop
    function tick() {
      const now = Date.now();
      for (const vehicle of vehicles) {
        const marker = markersRef.current.get(vehicle.vehicle_id);
        if (!marker) continue;

        if (!activeRouteIds.has(vehicle.trip.route_id)) {
          (marker.getElement() as HTMLElement).style.display = 'none';
          continue;
        }
        (marker.getElement() as HTMLElement).style.display = '';

        const shape = shapeMap.get(vehicle.trip.shape_id) ?? [];
        const prev = prevSnapshotRef.current.get(vehicle.vehicle_id) ?? null;
        const ghost = ghostEngine(vehicle, prev, shape, serverTimeMs, clientFetchTimeMs, now);

        marker.setLngLat([ghost.lon, ghost.lat]);
        updateMarkerConfidence(marker.getElement() as HTMLElement, ghost.confidence);
      }
      rafRef.current = requestAnimationFrame(tick);
    }

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafRef.current);
    };
  }, [vehicles, serverTimeMs, clientFetchTimeMs, shapeMap, activeRouteIds, routes, onBusClick]);

  // --- User location marker ---
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!userLocation) {
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      return;
    }

    const isFirstLocation = !userMarkerRef.current;

    const el = document.createElement('div');
    el.innerHTML = `
      <div style="position:relative;width:20px;height:20px;">
        <div class="user-location-pulse" style="
          position:absolute;inset:0;border-radius:50%;
          background:#3b82f6;opacity:0.4;
        "></div>
        <div style="
          position:absolute;inset:4px;border-radius:50%;
          background:#3b82f6;border:2px solid white;
          box-shadow:0 0 0 2px rgba(59,130,246,0.4);
        "></div>
      </div>
    `;

    if (userMarkerRef.current) {
      userMarkerRef.current.setLngLat([userLocation.lon, userLocation.lat]);
    } else {
      userMarkerRef.current = new maplibregl.Marker({ element: el })
        .setLngLat([userLocation.lon, userLocation.lat])
        .addTo(map);
    }

    if (isFirstLocation) {
      map.flyTo({ center: [userLocation.lon, userLocation.lat], zoom: 15, duration: 1200 });
    }
  }, [userLocation]);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0"
      style={{ width: '100%', height: '100%' }}
    />
  );
}

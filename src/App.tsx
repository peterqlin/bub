import { useEffect, useMemo, useState, useCallback } from 'react';
import { Map } from './components/Map';
import { RouteChips } from './components/RouteChips';
import { RouteDrawer } from './components/RouteDrawer';
import { BusTooltip } from './components/BusTooltip';
import { ErrorToast } from './components/ErrorToast';
import { useVehicles } from './hooks/useVehicles';
import { useRoutes } from './hooks/useRoutes';
import { useShapes } from './hooks/useShapes';
import { useUserLocation } from './hooks/useUserLocation';
import type { MTDVehicle } from './lib/mtdTypes';

export default function App() {
  const { data: snapshot, isError: vehiclesError } = useVehicles();
  const vehicles = snapshot?.vehicles ?? [];
  const serverTimeMs = snapshot?.serverTimeMs ?? Date.now();
  const clientFetchTimeMs = snapshot?.clientFetchTimeMs ?? Date.now();
  const { data: routes = [], isError: routesError } = useRoutes();
  const [activeRouteIds, setActiveRouteIds] = useState<Set<string>>(new Set());
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedVehicle, setSelectedVehicle] = useState<MTDVehicle | null>(null);
  const { state: locationState, requestLocation } = useUserLocation();

  // Activate all routes once they load (first time only)
  useEffect(() => {
    if (routes.length > 0 && activeRouteIds.size === 0) {
      setActiveRouteIds(new Set(routes.map((r) => r.route_id)));
    }
  }, [routes]);

  const shapeIds = useMemo(
    () => [...new Set(vehicles.map((v) => v.trip.shape_id))],
    [vehicles],
  );
  const { shapeMap } = useShapes(shapeIds);

  const handleToggleRoute = useCallback((routeId: string) => {
    setActiveRouteIds((prev) => {
      const next = new Set(prev);
      if (next.has(routeId)) next.delete(routeId);
      else next.add(routeId);
      return next;
    });
  }, []);

  const userLocation =
    locationState.status === 'granted' ? locationState.location : null;

  const hasError = vehiclesError || routesError;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-900">
      <Map
        vehicles={vehicles}
        serverTimeMs={serverTimeMs}
        clientFetchTimeMs={clientFetchTimeMs}
        shapeMap={shapeMap}
        routes={routes}
        activeRouteIds={activeRouteIds}
        userLocation={userLocation}
        onBusClick={setSelectedVehicle}
      />

      {hasError && (
        <ErrorToast message="Having trouble reaching MTD — retrying…" />
      )}

      <RouteChips
        routes={routes}
        activeRouteIds={activeRouteIds}
        onToggle={handleToggleRoute}
        onOpenDrawer={() => setDrawerOpen(true)}
      />

      <RouteDrawer
        routes={routes}
        activeRouteIds={activeRouteIds}
        onToggle={handleToggleRoute}
        onClose={() => setDrawerOpen(false)}
        isOpen={drawerOpen}
      />

      {selectedVehicle && (
        <BusTooltip
          vehicle={selectedVehicle}
          routes={routes}
          onClose={() => setSelectedVehicle(null)}
        />
      )}

      {/* Locate me button */}
      <button
        onClick={requestLocation}
        disabled={locationState.status === 'denied'}
        title={locationState.status === 'denied' ? 'Location access denied' : 'Locate me'}
        className="absolute bottom-6 right-4 z-10 w-10 h-10 rounded-full bg-slate-700 shadow-lg flex items-center justify-center text-slate-200 hover:bg-slate-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="3"/>
          <path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>
        </svg>
      </button>
    </div>
  );
}

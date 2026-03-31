import { useEffect, useMemo, useState } from 'react';
import { Map } from './components/Map';
import { useVehicles } from './hooks/useVehicles';
import { useRoutes } from './hooks/useRoutes';
import { useShapes } from './hooks/useShapes';
import { useUserLocation } from './hooks/useUserLocation';
import type { MTDVehicle } from './lib/mtdTypes';

export default function App() {
  const { data: vehicles = [] } = useVehicles();
  const { data: routes = [] } = useRoutes();
  const [activeRouteIds, setActiveRouteIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [_selectedVehicle, setSelectedVehicle] = useState<MTDVehicle | null>(null);
  const { state: locationState } = useUserLocation();

  // Collect unique shape IDs from active vehicles
  const shapeIds = useMemo(
    () => [...new Set(vehicles.map((v) => v.trip.shape_id))],
    [vehicles],
  );
  const { shapeMap } = useShapes(shapeIds);

  // Activate all routes once they load (first time only)
  useEffect(() => {
    if (routes.length > 0 && activeRouteIds.size === 0) {
      setActiveRouteIds(new Set(routes.map((r) => r.route_id)));
    }
  }, [routes]);

  const userLocation =
    locationState.status === 'granted' ? locationState.location : null;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-900">
      <Map
        vehicles={vehicles}
        shapeMap={shapeMap}
        routes={routes}
        activeRouteIds={activeRouteIds}
        userLocation={userLocation}
        onBusClick={setSelectedVehicle}
      />
    </div>
  );
}

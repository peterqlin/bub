import { useQuery } from '@tanstack/react-query';
import type { MTDVehicle, VehiclesResponse } from '../lib/mtdTypes';

export type VehicleSnapshot = {
  vehicles: MTDVehicle[];
  serverTimeMs: number;
  clientFetchTimeMs: number;
};

async function fetchVehicles(): Promise<VehicleSnapshot> {
  const res = await fetch('/api/vehicles');
  if (!res.ok) throw new Error(`Vehicles fetch failed: ${res.status}`);
  const clientFetchTimeMs = Date.now();
  const data: VehiclesResponse = await res.json();
  const parsedServerTime = new Date(data.time).getTime();
  // Fall back to clientFetchTimeMs if server time is missing/unparseable.
  // This collapses elapsed to (now − lastUpdated) in browser time — same as before.
  const serverTimeMs = isNaN(parsedServerTime) ? clientFetchTimeMs : parsedServerTime;
  return {
    vehicles: data.vehicles ?? [],
    serverTimeMs,
    clientFetchTimeMs,
  };
}

export function useVehicles() {
  return useQuery({
    queryKey: ['vehicles'],
    queryFn: fetchVehicles,
    refetchInterval: 60_000,
  });
}

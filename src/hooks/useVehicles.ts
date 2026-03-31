import { useQuery } from '@tanstack/react-query';
import type { MTDVehicle, VehiclesResponse } from '../lib/mtdTypes';

async function fetchVehicles(): Promise<MTDVehicle[]> {
  const res = await fetch('/api/vehicles');
  if (!res.ok) throw new Error(`Vehicles fetch failed: ${res.status}`);
  const data: VehiclesResponse = await res.json();
  return data.vehicles ?? [];
}

export function useVehicles() {
  return useQuery({
    queryKey: ['vehicles'],
    queryFn: fetchVehicles,
    refetchInterval: 60_000,
  });
}

import { useQuery } from '@tanstack/react-query';
import type { MTDStop, StopsResponse } from '../lib/mtdTypes';

async function fetchStops(): Promise<MTDStop[]> {
  const res = await fetch('/api/stops');
  if (!res.ok) throw new Error(`Stops fetch failed: ${res.status}`);
  const data: StopsResponse = await res.json();
  return data.stops ?? [];
}

export function useStops() {
  return useQuery({
    queryKey: ['stops'],
    queryFn: fetchStops,
    staleTime: Infinity,
    gcTime: Infinity,
  });
}

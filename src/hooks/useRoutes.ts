import { useQuery } from '@tanstack/react-query';
import type { MTDRoute, RoutesResponse } from '../lib/mtdTypes';

async function fetchRoutes(): Promise<MTDRoute[]> {
  const res = await fetch('/api/routes');
  if (!res.ok) throw new Error(`Routes fetch failed: ${res.status}`);
  const data: RoutesResponse = await res.json();
  return data.routes ?? [];
}

export function useRoutes() {
  return useQuery({
    queryKey: ['routes'],
    queryFn: fetchRoutes,
    staleTime: Infinity,
    gcTime: Infinity,
  });
}

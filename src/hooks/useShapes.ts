import { useQueries } from '@tanstack/react-query';
import type { MTDShapePoint, ShapesResponse } from '../lib/mtdTypes';

async function fetchShape(shapeId: string): Promise<MTDShapePoint[]> {
  const res = await fetch(`/api/shapes?shape_id=${encodeURIComponent(shapeId)}`);
  if (!res.ok) throw new Error(`Shape fetch failed for ${shapeId}: ${res.status}`);
  const data: ShapesResponse = await res.json();
  return data.shapes ?? [];
}

export function useShapes(shapeIds: string[]) {
  const results = useQueries({
    queries: shapeIds.map((id) => ({
      queryKey: ['shape', id],
      queryFn: () => fetchShape(id),
      staleTime: Infinity,
      gcTime: Infinity,
    })),
  });

  const shapeMap = new Map<string, MTDShapePoint[]>();
  shapeIds.forEach((id, i) => {
    const data = results[i]?.data;
    if (data) shapeMap.set(id, data);
  });

  const isLoading = results.some((r) => r.isLoading);
  const isError = results.some((r) => r.isError);

  return { shapeMap, isLoading, isError };
}

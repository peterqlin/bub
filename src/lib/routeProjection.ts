import type { MTDShapePoint } from './mtdTypes';

/**
 * Haversine distance between two lat/lon points, in metres.
 */
export function haversineDistance(
  lat1: number, lon1: number,
  lat2: number, lon2: number,
): number {
  const R = 6_371_000;
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(Δφ / 2) ** 2 +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Project a lat/lon onto a shape polyline.
 * Returns the shape_dist_traveled value at the nearest point on the polyline.
 * Uses equirectangular approximation (valid for small areas like a campus).
 */
export function projectOntoPolyline(
  lat: number,
  lon: number,
  shape: MTDShapePoint[],
): number {
  if (shape.length === 0) return 0;
  if (shape.length === 1) return shape[0].shape_dist_traveled;

  let bestDist = Infinity;
  let bestShapeDist = shape[0].shape_dist_traveled;

  for (let i = 0; i < shape.length - 1; i++) {
    const a = shape[i];
    const b = shape[i + 1];

    const ax = a.shape_pt_lon, ay = a.shape_pt_lat;
    const bx = b.shape_pt_lon, by = b.shape_pt_lat;

    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;

    let t = lenSq === 0 ? 0 : ((lon - ax) * dx + (lat - ay) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));

    const nx = ax + t * dx;
    const ny = ay + t * dy;
    const d = Math.sqrt((lon - nx) ** 2 + (lat - ny) ** 2);

    if (d < bestDist) {
      bestDist = d;
      bestShapeDist =
        a.shape_dist_traveled + t * (b.shape_dist_traveled - a.shape_dist_traveled);
    }
  }

  return bestShapeDist;
}

/**
 * Given a target distance along a shape polyline, return the lat/lon at that point.
 * Clamps to the start/end of the shape if targetDist is out of range.
 */
export function advanceAlongPolyline(
  shape: MTDShapePoint[],
  targetDist: number,
): { lat: number; lon: number } {
  if (shape.length === 0) return { lat: 0, lon: 0 };

  const first = shape[0];
  const last = shape[shape.length - 1];

  if (targetDist <= first.shape_dist_traveled) {
    return { lat: first.shape_pt_lat, lon: first.shape_pt_lon };
  }
  if (targetDist >= last.shape_dist_traveled) {
    return { lat: last.shape_pt_lat, lon: last.shape_pt_lon };
  }

  for (let i = 0; i < shape.length - 1; i++) {
    const a = shape[i];
    const b = shape[i + 1];
    if (targetDist >= a.shape_dist_traveled && targetDist <= b.shape_dist_traveled) {
      const segLen = b.shape_dist_traveled - a.shape_dist_traveled;
      const t = segLen === 0 ? 0 : (targetDist - a.shape_dist_traveled) / segLen;
      return {
        lat: a.shape_pt_lat + t * (b.shape_pt_lat - a.shape_pt_lat),
        lon: a.shape_pt_lon + t * (b.shape_pt_lon - a.shape_pt_lon),
      };
    }
  }

  return { lat: last.shape_pt_lat, lon: last.shape_pt_lon };
}

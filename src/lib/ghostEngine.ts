import type { MTDVehicle, MTDShapePoint } from './mtdTypes';
import { projectOntoPolyline, advanceAlongPolyline } from './routeProjection';

export type GhostPosition = {
  lat: number;
  lon: number;
  confidence: number; // [0, 1] — 1 = just updated, 0 = stale
};

const DEFAULT_SPEED_MS = 6;      // m/s ≈ 22 km/h
const MAX_SPEED_MS = 15;         // m/s ≈ 54 km/h — clamp against GPS noise
const CONFIDENCE_DECAY_S = 120;  // seconds until confidence reaches 0
const DWELL_SECONDS = 20;        // seconds ghost pauses at each stop

export function ghostEngine(
  vehicle: MTDVehicle,
  prevVehicle: MTDVehicle | null,
  shape: MTDShapePoint[],
  serverTimeMs: number,
  clientFetchTimeMs: number,
  nowMs: number,
): GhostPosition {
  const lastUpdatedMs = new Date(vehicle.last_updated).getTime();
  const dataAgeAtFetch = serverTimeMs - lastUpdatedMs;
  const timeSinceFetch = nowMs - clientFetchTimeMs;
  const elapsedS = Math.max(0, (dataAgeAtFetch + timeSinceFetch) / 1000);
  const confidence = Math.max(0, 1 - elapsedS / CONFIDENCE_DECAY_S);

  // No shape — fall back to raw GPS position
  if (shape.length === 0) {
    return { lat: vehicle.location.lat, lon: vehicle.location.lon, confidence };
  }

  // 1. Project last known GPS onto the route shape
  const distAtLastPing = projectOntoPolyline(
    vehicle.location.lat,
    vehicle.location.lon,
    shape,
  );

  // 2. Estimate speed from previous ping, or use default
  let speed = DEFAULT_SPEED_MS;
  if (prevVehicle) {
    const prevMs = new Date(prevVehicle.last_updated).getTime();
    const dt = (lastUpdatedMs - prevMs) / 1000;
    if (dt > 0) {
      const prevDist = projectOntoPolyline(
        prevVehicle.location.lat,
        prevVehicle.location.lon,
        shape,
      );
      const traveled = distAtLastPing - prevDist;
      if (traveled > 0) {
        speed = Math.min(MAX_SPEED_MS, traveled / dt);
      }
    }
  }

  // 3. Find the shape_dist_traveled of next_stop_id (if it appears in shape points)
  let nextStopDist: number | null = null;
  if (vehicle.next_stop_id) {
    const stopPoint = shape.find((p) => p.stop_id === vehicle.next_stop_id);
    if (stopPoint) nextStopDist = stopPoint.shape_dist_traveled;
  }

  // 4. Advance ghost along route, pausing at next stop for DWELL_SECONDS
  let ghostDist: number;

  if (nextStopDist !== null && nextStopDist > distAtLastPing && speed > 0) {
    const timeToStop = (nextStopDist - distAtLastPing) / speed;

    if (elapsedS <= timeToStop) {
      // Approaching the stop
      ghostDist = distAtLastPing + speed * elapsedS;
    } else if (elapsedS <= timeToStop + DWELL_SECONDS) {
      // Dwelling at the stop
      ghostDist = nextStopDist;
    } else {
      // Past dwell — continue along route
      ghostDist = nextStopDist + speed * (elapsedS - timeToStop - DWELL_SECONDS);
    }
  } else {
    ghostDist = distAtLastPing + speed * elapsedS;
  }

  const pos = advanceAlongPolyline(shape, ghostDist);
  return { ...pos, confidence };
}

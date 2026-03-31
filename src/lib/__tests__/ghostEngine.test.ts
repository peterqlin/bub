import { describe, it, expect } from 'vitest';
import { ghostEngine } from '../ghostEngine';
import type { MTDVehicle, MTDShapePoint } from '../mtdTypes';

// Shape: straight line, 200m total, going east
const SHAPE: MTDShapePoint[] = [
  { shape_pt_lat: 40.1100, shape_pt_lon: -88.2300, shape_dist_traveled: 0,   shape_pt_sequence: 1 },
  { shape_pt_lat: 40.1100, shape_pt_lon: -88.2287, shape_dist_traveled: 100, shape_pt_sequence: 2, stop_id: 'STOP_A:1' },
  { shape_pt_lat: 40.1100, shape_pt_lon: -88.2274, shape_dist_traveled: 200, shape_pt_sequence: 3 },
];

function makeVehicle(overrides: Partial<MTDVehicle> = {}): MTDVehicle {
  return {
    vehicle_id: 'v1',
    trip: {
      trip_id: 't1',
      trip_headsign: 'EAST',
      route_id: 'GREEN',
      block_id: 'b1',
      direction: 'East',
      service_id: 's1',
      shape_id: 'S1',
    },
    location: { lat: 40.1100, lon: -88.2300 },
    previous_stop_id: null,
    next_stop_id: 'STOP_A:1',
    origin_stop_id: 'ORIG:1',
    destination_stop_id: 'DEST:1',
    last_updated: new Date(1000).toISOString(),
    ...overrides,
  };
}

// Compat helper: simulates data that was fresh at fetch time (server and client
// clocks both anchored to lastUpdatedMs). Reproduces old 4-param semantics:
// elapsed = nowMs − lastUpdatedMs.
function callGhost(
  v: MTDVehicle,
  prev: MTDVehicle | null,
  shape: MTDShapePoint[],
  nowMs: number,
) {
  const lastUpdatedMs = new Date(v.last_updated).getTime();
  return ghostEngine(v, prev, shape, lastUpdatedMs, lastUpdatedMs, nowMs);
}

describe('ghostEngine', () => {
  it('returns vehicle location when shape is empty', () => {
    const v = makeVehicle();
    const result = callGhost(v, null, [], 2000);
    expect(result.lat).toBeCloseTo(40.1100, 4);
    expect(result.lon).toBeCloseTo(-88.2300, 4);
  });

  it('does not move at t=0 (no elapsed time)', () => {
    const v = makeVehicle({ last_updated: new Date(5000).toISOString() });
    const result = callGhost(v, null, SHAPE, 5000);
    expect(result.lat).toBeCloseTo(40.1100, 3);
  });

  it('advances with default speed when no prevVehicle', () => {
    // Default speed = 6 m/s. After 10 seconds → 60m along shape.
    const v = makeVehicle({ last_updated: new Date(0).toISOString() });
    const result = callGhost(v, null, SHAPE, 10_000);
    // 60m along a 200m shape — lon should be between start and STOP_A
    expect(result.lon).toBeGreaterThan(-88.2300);
    expect(result.lon).toBeLessThan(-88.2287);
  });

  it('pauses at next_stop for 20 seconds', () => {
    // Default speed 6 m/s. STOP_A is at 100m → reached in ~16.7s.
    // At 20s total elapsed: 20 > 16.7 but 20 < 16.7+20 → should be AT the stop.
    const v = makeVehicle({ last_updated: new Date(0).toISOString() });
    const result = callGhost(v, null, SHAPE, 20_000);
    expect(result.lat).toBeCloseTo(40.1100, 4);
    expect(result.lon).toBeCloseTo(-88.2287, 4); // exactly at STOP_A
  });

  it('resumes after dwell time', () => {
    // At 40s elapsed: stop reached at ~16.7s + 20s dwell = 36.7s.
    const v = makeVehicle({ last_updated: new Date(0).toISOString() });
    const result = callGhost(v, null, SHAPE, 40_000);
    expect(result.lon).toBeGreaterThan(-88.2287);
  });

  it('uses estimated speed from prevVehicle', () => {
    // prev: at dist 0, t=0. current: at dist ~50m, t=5s → speed ≈ 10 m/s.
    const prev = makeVehicle({
      location: { lat: 40.1100, lon: -88.2300 },
      last_updated: new Date(0).toISOString(),
    });
    const curr = makeVehicle({
      location: { lat: 40.1100, lon: -88.2293 }, // ~50m along
      last_updated: new Date(5000).toISOString(),
    });
    const result = callGhost(curr, prev, SHAPE, 10_000);
    expect(result.lon).toBeGreaterThanOrEqual(-88.2287);
  });

  it('confidence is 1 at t=0', () => {
    const v = makeVehicle({ last_updated: new Date(5000).toISOString() });
    const result = callGhost(v, null, SHAPE, 5000);
    expect(result.confidence).toBeCloseTo(1, 2);
  });

  it('confidence is 0.5 at 60 seconds elapsed', () => {
    const v = makeVehicle({ last_updated: new Date(0).toISOString() });
    const result = callGhost(v, null, SHAPE, 60_000);
    expect(result.confidence).toBeCloseTo(0.5, 2);
  });

  it('confidence clamps to 0 at >= 120 seconds elapsed', () => {
    const v = makeVehicle({ last_updated: new Date(0).toISOString() });
    const result = ghostEngine(v, null, SHAPE, 0, 0, 200_000);
    expect(result.confidence).toBe(0);
  });

  it('stops at end of shape when ghost would overshoot', () => {
    const v = makeVehicle({
      last_updated: new Date(0).toISOString(),
      next_stop_id: null,
    });
    const result = callGhost(v, null, SHAPE, 60_000);
    expect(result.lon).toBeCloseTo(-88.2274, 3);
  });

  // --- Clock-anchor behavior ---

  it('uses server time to account for data age at fetch', () => {
    // Vehicle last pinged at server time 0.
    // Server responded at server time 30_000 (30s after last ping).
    // Client received at client time 1_000.
    // Now = client time 6_000 (5s after fetch).
    // Expected elapsed = 30s + 5s = 35s → 210m at 6 m/s, clamped to end of 200m shape.
    const v = makeVehicle({
      last_updated: new Date(0).toISOString(),
      next_stop_id: null,
    });
    const result = ghostEngine(v, null, SHAPE, 30_000, 1_000, 6_000);
    expect(result.lon).toBeCloseTo(-88.2274, 3);
  });

  it('corrects for browser clock skew relative to server clock', () => {
    // Vehicle last pinged at server time 0.
    // Server responded at server time 5_000.
    // Client browser clock is 1_000_000ms ahead of server.
    // Client received at client time 1_000_000; now = 1_005_000 (5s after fetch).
    // Correct elapsed = 5s + 5s = 10s → 60m at 6 m/s, between start and STOP_A.
    // Without clock-anchor: elapsed = (1_005_000 − 0) / 1000 = 1005s → clamped at end.
    const v = makeVehicle({
      last_updated: new Date(0).toISOString(),
      next_stop_id: null,
    });
    const result = ghostEngine(v, null, SHAPE, 5_000, 1_000_000, 1_005_000);
    expect(result.lon).toBeGreaterThan(-88.2300);  // past start
    expect(result.lon).toBeLessThan(-88.2287);      // before STOP_A (60m < 100m)
  });
});

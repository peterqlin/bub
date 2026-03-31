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
    location: { lat: 40.1100, lon: -88.2300 }, // at start of shape
    previous_stop_id: null,
    next_stop_id: 'STOP_A:1',
    origin_stop_id: 'ORIG:1',
    destination_stop_id: 'DEST:1',
    last_updated: new Date(1000).toISOString(), // timestamp 1000ms
    ...overrides,
  };
}

describe('ghostEngine', () => {
  it('returns vehicle location when shape is empty', () => {
    const v = makeVehicle();
    const result = ghostEngine(v, null, [], 2000);
    expect(result.lat).toBeCloseTo(40.1100, 4);
    expect(result.lon).toBeCloseTo(-88.2300, 4);
  });

  it('does not move at t=0 (no elapsed time)', () => {
    const v = makeVehicle({ last_updated: new Date(5000).toISOString() });
    const result = ghostEngine(v, null, SHAPE, 5000);
    expect(result.lat).toBeCloseTo(40.1100, 3);
  });

  it('advances with default speed when no prevVehicle', () => {
    // Default speed = 6 m/s. After 10 seconds → 60m along shape.
    const v = makeVehicle({ last_updated: new Date(0).toISOString() });
    const result = ghostEngine(v, null, SHAPE, 10_000); // 10s later
    // 60m along a 200m shape — lon should be between start and STOP_A
    expect(result.lon).toBeGreaterThan(-88.2300);
    expect(result.lon).toBeLessThan(-88.2287);
  });

  it('pauses at next_stop for 20 seconds', () => {
    // Default speed 6 m/s. STOP_A is at 100m → reached in ~16.7s.
    // At 20s total elapsed: 20 > 16.7 but 20 < 16.7+20 → should be AT the stop.
    const v = makeVehicle({ last_updated: new Date(0).toISOString() });
    const result = ghostEngine(v, null, SHAPE, 20_000);
    expect(result.lat).toBeCloseTo(40.1100, 4);
    expect(result.lon).toBeCloseTo(-88.2287, 4); // exactly at STOP_A
  });

  it('resumes after dwell time', () => {
    // At 40s elapsed: stop reached at ~16.7s + 20s dwell = 36.7s.
    // Remaining = 3.3s × 6 m/s = ~20m past stop (at dist 120m)
    const v = makeVehicle({ last_updated: new Date(0).toISOString() });
    const result = ghostEngine(v, null, SHAPE, 40_000);
    // Should be past the stop (lon greater than STOP_A)
    expect(result.lon).toBeGreaterThan(-88.2287);
  });

  it('uses estimated speed from prevVehicle', () => {
    // prev: at dist 0, t=0. current: at dist 50m, t=5s → speed = 10 m/s.
    const prev = makeVehicle({
      location: { lat: 40.1100, lon: -88.2300 },
      last_updated: new Date(0).toISOString(),
    });
    const curr = makeVehicle({
      location: { lat: 40.1100, lon: -88.2293 }, // ~50m along
      last_updated: new Date(5000).toISOString(),
    });
    // 5 seconds after current ping, speed=10 → should advance ~50m more from ~50m = ~100m
    const result = ghostEngine(curr, prev, SHAPE, 10_000);
    expect(result.lon).toBeGreaterThanOrEqual(-88.2287); // at or past STOP_A
  });

  it('confidence is 1 at t=0', () => {
    const v = makeVehicle({ last_updated: new Date(5000).toISOString() });
    const result = ghostEngine(v, null, SHAPE, 5000);
    expect(result.confidence).toBeCloseTo(1, 2);
  });

  it('confidence is 0.5 at 60 seconds elapsed', () => {
    const v = makeVehicle({ last_updated: new Date(0).toISOString() });
    const result = ghostEngine(v, null, SHAPE, 60_000);
    expect(result.confidence).toBeCloseTo(0.5, 2);
  });

  it('confidence clamps to 0 at >= 120 seconds elapsed', () => {
    const v = makeVehicle({ last_updated: new Date(0).toISOString() });
    const result = ghostEngine(v, null, SHAPE, 200_000);
    expect(result.confidence).toBe(0);
  });

  it('stops at end of shape when ghost would overshoot', () => {
    // Default 6 m/s, 200m shape — after 60s the ghost should be at end, not past it
    const v = makeVehicle({
      last_updated: new Date(0).toISOString(),
      next_stop_id: null, // no stop to dwell at
    });
    const result = ghostEngine(v, null, SHAPE, 60_000);
    expect(result.lon).toBeCloseTo(-88.2274, 3); // last shape point
  });
});

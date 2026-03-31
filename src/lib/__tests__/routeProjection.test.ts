import { describe, it, expect } from 'vitest';
import {
  haversineDistance,
  projectOntoPolyline,
  advanceAlongPolyline,
} from '../routeProjection';
import type { MTDShapePoint } from '../mtdTypes';

// A simple 3-point shape going east along a straight street
// Points are roughly 100 meters apart
const STRAIGHT_SHAPE: MTDShapePoint[] = [
  { shape_pt_lat: 40.1100, shape_pt_lon: -88.2300, shape_dist_traveled: 0,   shape_pt_sequence: 1 },
  { shape_pt_lat: 40.1100, shape_pt_lon: -88.2287, shape_dist_traveled: 100, shape_pt_sequence: 2 },
  { shape_pt_lat: 40.1100, shape_pt_lon: -88.2274, shape_dist_traveled: 200, shape_pt_sequence: 3 },
];

describe('haversineDistance', () => {
  it('returns 0 for same point', () => {
    expect(haversineDistance(40.11, -88.23, 40.11, -88.23)).toBe(0);
  });

  it('returns ~111km per degree of latitude', () => {
    const dist = haversineDistance(40.0, -88.0, 41.0, -88.0);
    expect(dist).toBeGreaterThan(110_000);
    expect(dist).toBeLessThan(112_000);
  });

  it('is symmetric', () => {
    const a = haversineDistance(40.11, -88.23, 40.12, -88.22);
    const b = haversineDistance(40.12, -88.22, 40.11, -88.23);
    expect(Math.abs(a - b)).toBeLessThan(0.001);
  });
});

describe('projectOntoPolyline', () => {
  it('returns start dist for point before the shape', () => {
    const dist = projectOntoPolyline(40.1100, -88.2310, STRAIGHT_SHAPE);
    expect(dist).toBeCloseTo(0, 0);
  });

  it('returns end dist for point past the shape', () => {
    const dist = projectOntoPolyline(40.1100, -88.2260, STRAIGHT_SHAPE);
    expect(dist).toBeCloseTo(200, 0);
  });

  it('returns midpoint dist for point at midpoint', () => {
    // Exactly at the second shape point
    const dist = projectOntoPolyline(40.1100, -88.2287, STRAIGHT_SHAPE);
    expect(dist).toBeCloseTo(100, 1);
  });

  it('returns ~50m for point halfway along first segment', () => {
    const midLon = (-88.2300 + -88.2287) / 2;
    const dist = projectOntoPolyline(40.1100, midLon, STRAIGHT_SHAPE);
    expect(dist).toBeGreaterThan(40);
    expect(dist).toBeLessThan(60);
  });

  it('handles single-point shape', () => {
    const single = [STRAIGHT_SHAPE[0]];
    const dist = projectOntoPolyline(40.1200, -88.2400, single);
    expect(dist).toBe(0);
  });
});

describe('advanceAlongPolyline', () => {
  it('returns first point for dist <= 0', () => {
    const pos = advanceAlongPolyline(STRAIGHT_SHAPE, -10);
    expect(pos.lat).toBeCloseTo(40.1100, 4);
    expect(pos.lon).toBeCloseTo(-88.2300, 4);
  });

  it('returns last point for dist >= total length', () => {
    const pos = advanceAlongPolyline(STRAIGHT_SHAPE, 999);
    expect(pos.lat).toBeCloseTo(40.1100, 4);
    expect(pos.lon).toBeCloseTo(-88.2274, 4);
  });

  it('returns second shape point at dist=100', () => {
    const pos = advanceAlongPolyline(STRAIGHT_SHAPE, 100);
    expect(pos.lat).toBeCloseTo(40.1100, 4);
    expect(pos.lon).toBeCloseTo(-88.2287, 4);
  });

  it('interpolates halfway through first segment at dist=50', () => {
    const pos = advanceAlongPolyline(STRAIGHT_SHAPE, 50);
    expect(pos.lat).toBeCloseTo(40.1100, 3);
    expect(pos.lon).toBeCloseTo((-88.2300 + -88.2287) / 2, 3);
  });
});

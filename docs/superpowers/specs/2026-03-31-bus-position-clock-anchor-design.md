# Bus Position Clock-Anchor Fix

**Date:** 2026-03-31  
**Status:** Approved  
**Scope:** Ghost engine elapsed-time calculation

---

## Problem

The ghost engine computes how far to extrapolate a bus past its last known GPS position using:

```
elapsedS = (Date.now() − last_updated) / 1000
```

`Date.now()` is the browser's clock. `last_updated` is a timestamp from the MTD server's clock. If these clocks diverge — by even 10–30 seconds, which is plausible for a user device — every ghost position is systematically offset, causing buses to appear behind (or ahead of) their real-world position.

The MTD API response already includes a top-level `time` field (the server's clock at response generation time). The Vercel proxy function passes it through unchanged. The client discards it:

```ts
// useVehicles.ts — data.time is thrown away here
return data.vehicles ?? [];
```

---

## Solution

Capture two timestamps at fetch time and use them to split the elapsed-time calculation into two same-clock segments:

```
dataAgeAtFetch  = serverTimeMs − lastUpdatedMs    // both MTD server clock → no skew
timeSinceFetch  = nowMs        − clientFetchTimeMs // both browser clock   → no skew
elapsedS        = (dataAgeAtFetch + timeSinceFetch) / 1000
```

This also correctly handles the `s-maxage=55` CDN cache on the Vercel function: even if the browser receives a 40-second-old cached response, `data.time` reflects when MTD actually generated it, so `dataAgeAtFetch` remains accurate.

---

## Files Changed

| File | Change |
|---|---|
| `src/lib/mtdTypes.ts` | Add `time: string` to `VehiclesResponse` |
| `src/hooks/useVehicles.ts` | Capture `serverTimeMs` + `clientFetchTimeMs`, return as `VehicleSnapshot` |
| `src/lib/ghostEngine.ts` | Replace single `nowMs` param with three time params; new `elapsedS` formula |
| `src/components/Map.tsx` | Destructure snapshot fields from `useVehicles`, pass to `ghostEngine` |

No changes to `api/vehicles.ts`, `routeProjection.ts`, or any other file.

---

## Type Changes

### `mtdTypes.ts`

```ts
export type VehiclesResponse = { vehicles: MTDVehicle[]; time: string };
```

### `useVehicles.ts`

New return type from `fetchVehicles`:

```ts
type VehicleSnapshot = {
  vehicles: MTDVehicle[];
  serverTimeMs: number;   // new Date(data.time).getTime()
  clientFetchTimeMs: number; // Date.now() captured after fetch resolves
};
```

`useQuery` data type becomes `VehicleSnapshot`.

### `ghostEngine.ts`

Signature change:

```ts
// Before
export function ghostEngine(
  vehicle: MTDVehicle,
  prevVehicle: MTDVehicle | null,
  shape: MTDShapePoint[],
  nowMs: number,
): GhostPosition

// After
export function ghostEngine(
  vehicle: MTDVehicle,
  prevVehicle: MTDVehicle | null,
  shape: MTDShapePoint[],
  serverTimeMs: number,
  clientFetchTimeMs: number,
  nowMs: number,
): GhostPosition
```

Internal change — replace:

```ts
const lastUpdatedMs = new Date(vehicle.last_updated).getTime();
const elapsedS = Math.max(0, (nowMs - lastUpdatedMs) / 1000);
```

With:

```ts
const lastUpdatedMs = new Date(vehicle.last_updated).getTime();
const dataAgeAtFetch = serverTimeMs - lastUpdatedMs;
const timeSinceFetch = nowMs - clientFetchTimeMs;
const elapsedS = Math.max(0, (dataAgeAtFetch + timeSinceFetch) / 1000);
```

---

## Edge Cases

**`data.time` missing or unparseable:** If `new Date(data.time).getTime()` returns `NaN`, `fetchVehicles` falls back to using `clientFetchTimeMs` for `serverTimeMs`. This collapses the calculation back to the current behavior — no worse than today.

**Large clock skew:** If `dataAgeAtFetch` is negative (browser clock behind server) or implausibly large, no special handling is needed. The existing confidence decay in `ghostEngine` already handles stale data by expanding the uncertainty ring toward zero confidence.

---

## What Does Not Change

- `api/vehicles.ts` — already passes full MTD response through
- `routeProjection.ts` — untouched
- Speed estimation logic in `ghostEngine`
- Dwell logic in `ghostEngine`
- `GhostPosition` type
- `confidence` calculation
- All other hooks and components

# bub

Live bus tracker for the UIUC MTD transit system, with smooth animation between GPS pings.

## What it does

MTD buses report GPS positions every ~60 seconds. bub's ghost bus engine projects each bus's position onto its route polyline, estimates speed from consecutive pings, and advances the marker in real time — so buses move smoothly instead of jumping every minute.

**Features**

- Live bus positions with 60fps interpolated animation
- Route toggle chips (top-left) and full route bottom sheet
- Bus tap shows route, headsign, next stop, and GPS age
- User location dot with fly-to on first fix
- Uncertainty ring grows as confidence fades between pings
- Error toast if the MTD API is unreachable

## Tech stack

| Layer | Choice |
|-------|--------|
| Frontend | React 19 + Vite + TypeScript |
| Map | MapLibre GL JS + [OpenFreeMap](https://openfreemap.org) tiles (no API token) |
| Data fetching | TanStack Query v5 — vehicles polled every 60s, static data cached forever |
| Styling | Tailwind CSS v4 |
| API proxy | Vercel Functions (`@vercel/node`) — keeps the MTD API key server-side |
| Tests | Vitest — 22 unit tests on pure functions |
| Local dev | `vercel dev` — runs Vite + Vercel Functions together |

## Getting started

**Prerequisites**: Node.js 20+, [Vercel CLI](https://vercel.com/docs/cli), an MTD API key from [developer.mtd.org](https://developer.mtd.org)

```bash
git clone https://github.com/peterqlin/bub.git
cd bub
npm install
cp .env.local.example .env.local   # add your MTD_API_KEY
vercel link                        # link to a Vercel project
vercel env add MTD_API_KEY development
vercel dev                         # http://localhost:3000
```

## Development

```bash
npm test          # Vitest unit tests
npm run build     # Production build (vite build)
```

The animation loop in `Map.tsx` uses `requestAnimationFrame` and updates MapLibre markers imperatively — no React state is involved in the 60fps loop.

## Ghost bus algorithm

`src/lib/ghostEngine.ts` runs as a pure function on every animation frame:

1. Projects the last known GPS lat/lon onto the route polyline via `shape_dist_traveled`
2. Estimates speed from the distance traveled between the two most recent pings (defaults to 6 m/s ≈ 22 km/h if no previous ping)
3. Advances the marker along the polyline, pausing 20s at the next stop
4. Confidence decays linearly from 1.0 → 0 over 120s; the uncertainty ring grows accordingly

## Project structure

```
bub/
├── api/                        # Vercel Functions — MTD API proxy
│   ├── vehicles.ts             # GET /api/vehicles        (55s CDN cache)
│   ├── shapes.ts               # GET /api/shapes?shape_id (24h CDN cache)
│   ├── stops.ts                # GET /api/stops           (24h CDN cache)
│   └── routes.ts               # GET /api/routes          (24h CDN cache)
└── src/
    ├── lib/
    │   ├── mtdTypes.ts             # MTD API TypeScript types
    │   ├── routeProjection.ts      # haversine, projectOntoPolyline, advanceAlongPolyline
    │   ├── ghostEngine.ts          # Ghost bus position + confidence
    │   └── __tests__/              # Vitest unit tests
    ├── hooks/
    │   ├── useVehicles.ts          # Polls /api/vehicles every 60s
    │   ├── useRoutes.ts            # Fetches /api/routes (cached forever)
    │   ├── useShapes.ts            # Parallel shape fetches via useQueries
    │   ├── useStops.ts             # Fetches /api/stops (cached forever)
    │   └── useUserLocation.ts      # Geolocation API wrapper
    └── components/
        ├── Map.tsx                 # MapLibre map, route layers, ghost bus rAF loop
        ├── RouteChips.tsx          # Floating route toggle pills
        ├── RouteDrawer.tsx         # Bottom sheet — all routes
        ├── BusTooltip.tsx          # Tap-to-show bus info card
        └── ErrorToast.tsx          # API error notification
```

## MTD API proxy

All requests to the [MTD Developer API v2.2](https://developer.mtd.org) are proxied through Vercel Functions so the API key is never sent to the browser. Cache headers prevent redundant upstream calls across concurrent users.

| Endpoint | CDN cache | Stale-while-revalidate |
|----------|-----------|------------------------|
| `/api/vehicles` | 55s | 5s |
| `/api/shapes` | 24h | 1h |
| `/api/routes` | 24h | 1h |
| `/api/stops` | 24h | 1h |

## License

MIT

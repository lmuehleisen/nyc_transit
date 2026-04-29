# NYC Ferry Ridership

SvelteKit + Svelte 5 app for mapping NYC Ferry boardings by stop. It is configured for Cloudflare Workers via `@sveltejs/adapter-cloudflare`.

## Data

- Ridership: NYC Open Data `t5n6-gx8c`, hourly boardings by date, hour, route, direction, stop, and service day type.
- Station geodata: NYC Ferry static GTFS `stops.txt`, loaded server-side from the published developer feed.
- Basemap: shared CARTO Voyager vector style in `@nyc-transit/shared`.

The app defaults to 2025 because the ridership dataset currently has partial 2026 data through `2026-01-28`. The endpoint caches aggregate responses for 15 minutes.

## Local Development

```sh
pnpm install
pnpm dev:ferry
```

## Deploy

```sh
pnpm --filter @nyc-transit/ferry-ridership deploy
```

## Future Work

- Render GTFS route shapes as selectable, color-coded route lines.
- Add a station comparison table for the selected filters.
- Add a persisted Socrata app token or edge cache if public API throttling becomes a problem.

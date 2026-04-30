import { error, json } from '@sveltejs/kit';
import { unzipSync } from 'fflate';
import {
  FALLBACK_FERRY_STOP_LOCATIONS,
  FERRY_RIDERSHIP_DATASET,
  FERRY_STOP_ALIASES,
  NYC_FERRY_GTFS,
  getFerryRouteColor,
  getFerryRouteName,
  normalizeFerryStopName,
  type LngLat
} from '@nyc-transit/shared';
import type { RequestHandler } from './$types';
import type { FerryRidershipResponse, FerryRouteBreakdown, FerryStopRidership } from '$lib/types';

type SocrataRouteAggregate = {
  stop: string;
  route: string;
  total_boardings?: string;
};

type GtfsStop = {
  stop_name: string;
  stop_lat: string;
  stop_lon: string;
};

type StopIdentity = {
  key: string;
  stop: string;
  coordinates: LngLat | null;
};

type MutableStopRidership = Omit<FerryStopRidership, 'routes'> & {
  routeBoardings: Map<string, number>;
};

const DEFAULT_YEAR = FERRY_RIDERSHIP_DATASET.latestCompleteYear;
const DEFAULT_START = `${DEFAULT_YEAR}-01-01`;
const DEFAULT_END = `${DEFAULT_YEAR}-12-31`;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const fallbackStopNames = new Map(
  FALLBACK_FERRY_STOP_LOCATIONS.map((stop) => [normalizeFerryStopName(stop.name), stop.name])
);

let cachedStopLocations: Promise<Map<string, LngLat>> | null = null;

export const GET: RequestHandler = async ({ fetch, url, setHeaders }) => {
  const filters = parseFilters(url.searchParams);
  const where = buildSocrataWhere(filters);
  const [routeRows, stopLocations] = await Promise.all([
    fetchRouteAggregates(fetch, where),
    loadStopLocations(fetch)
  ]);

  const days = countInclusiveDays(filters.start, filters.end);
  const stopsByKey = new Map<string, MutableStopRidership>();
  const routesByCode = new Map<string, { boardings: number }>();

  for (const row of routeRows) {
    const stop = row.stop?.trim();
    const route = row.route?.trim();
    const boardings = Number(row.total_boardings ?? 0);

    if (!stop || !route || !Number.isFinite(boardings)) {
      continue;
    }

    const identity = resolveStopIdentity(stopLocations, stop);
    const stopRecord =
      stopsByKey.get(identity.key) ??
      ({
        stop: identity.stop,
        coordinates: identity.coordinates,
        totalBoardings: 0,
        averageDailyBoardings: 0,
        dominantRoute: null,
        dominantRouteName: null,
        dominantRouteColor: '#2b6f7f',
        routeBoardings: new Map()
      } satisfies MutableStopRidership);

    stopRecord.totalBoardings += boardings;
    stopRecord.routeBoardings.set(route, (stopRecord.routeBoardings.get(route) ?? 0) + boardings);
    stopsByKey.set(identity.key, stopRecord);

    const routeRecord = routesByCode.get(route) ?? { boardings: 0 };
    routeRecord.boardings += boardings;
    routesByCode.set(route, routeRecord);
  }

  const stops = [...stopsByKey.values()]
    .map((stop) => {
      const routes = [...stop.routeBoardings.entries()]
        .map(([route, boardings]) => ({
          route,
          routeName: getFerryRouteName(route),
          color: getFerryRouteColor(route),
          boardings,
          share: stop.totalBoardings > 0 ? boardings / stop.totalBoardings : 0
        }))
        .sort((a, b) => b.boardings - a.boardings);
      const { routeBoardings, ...stopBase } = stop;

      return {
        ...stopBase,
        averageDailyBoardings: stop.totalBoardings / days,
        dominantRoute: routes[0]?.route ?? null,
        dominantRouteName: routes[0]?.routeName ?? null,
        dominantRouteColor: routes[0]?.color ?? '#2b6f7f',
        routes
      } satisfies FerryStopRidership;
    })
    .sort((a, b) => b.totalBoardings - a.totalBoardings);

  const totalBoardings = stops.reduce((sum, stop) => sum + stop.totalBoardings, 0);
  const routes: FerryRouteBreakdown[] = [...routesByCode.entries()]
    .map(([route, aggregate]) => ({
      route,
      routeName: getFerryRouteName(route),
      color: getFerryRouteColor(route),
      boardings: aggregate.boardings,
      share: totalBoardings > 0 ? aggregate.boardings / totalBoardings : 0
    }))
    .sort((a, b) => b.boardings - a.boardings);

  const response: FerryRidershipResponse = {
    generatedAt: new Date().toISOString(),
    filters: {
      ...filters,
      days
    },
    totals: {
      boardings: totalBoardings,
      averageDailyBoardings: totalBoardings / days,
      stops: stops.length,
      geocodedStops: stops.filter((stop) => stop.coordinates).length
    },
    routes,
    stops,
    sources: {
      ridership: FERRY_RIDERSHIP_DATASET.landingPage,
      gtfs: NYC_FERRY_GTFS.developerTools
    }
  };

  setHeaders({
    'cache-control': 'public, max-age=0, s-maxage=900, stale-while-revalidate=86400'
  });

  return json(response);
};

function parseFilters(searchParams: URLSearchParams) {
  const start = parseDate(searchParams.get('start'), DEFAULT_START);
  const end = parseDate(searchParams.get('end'), DEFAULT_END);

  if (start > end) {
    throw error(400, 'Start date must be before or equal to end date.');
  }

  const hourParam = searchParams.get('hour');
  const hour =
    hourParam && hourParam !== 'all'
      ? Number.isInteger(Number(hourParam)) && Number(hourParam) >= 0 && Number(hourParam) <= 23
        ? Number(hourParam)
        : null
      : null;

  if (hourParam && hourParam !== 'all' && hour === null) {
    throw error(400, 'Hour must be all or an integer from 0 to 23.');
  }

  const routeParam = searchParams.get('route')?.trim();
  const route = routeParam && routeParam !== 'all' ? routeParam.toUpperCase() : null;

  return { start, end, hour, route };
}

function parseDate(value: string | null, fallback: string): string {
  return value && ISO_DATE.test(value) ? value : fallback;
}

function buildSocrataWhere(filters: { start: string; end: string; hour: number | null; route: string | null }) {
  const clauses = [`date between '${filters.start}T00:00:00' and '${filters.end}T00:00:00'`];

  if (filters.hour !== null) {
    clauses.push(`hour = ${filters.hour}`);
  }

  if (filters.route) {
    clauses.push(`route = '${filters.route.replace(/'/g, "''")}'`);
  }

  return clauses.join(' AND ');
}

async function fetchRouteAggregates(
  fetcher: typeof fetch,
  where: string
): Promise<SocrataRouteAggregate[]> {
  const params = new URLSearchParams({
    $select: 'stop, route, sum(boardings) as total_boardings',
    $where: where,
    $group: 'stop, route',
    $order: 'total_boardings DESC',
    $limit: '50000'
  });
  const requestUrl = `${FERRY_RIDERSHIP_DATASET.apiUrl}?${params.toString()}`;
  const response = await fetcher(requestUrl, {
    headers: {
      accept: 'application/json'
    }
  });

  if (!response.ok) {
    throw error(response.status, `NYC Open Data request failed: ${response.statusText}`);
  }

  return response.json();
}

async function loadStopLocations(fetcher: typeof fetch): Promise<Map<string, LngLat>> {
  cachedStopLocations ??= loadStopLocationsUncached(fetcher);
  return cachedStopLocations;
}

async function loadStopLocationsUncached(fetcher: typeof fetch): Promise<Map<string, LngLat>> {
  const locations = new Map<string, LngLat>();

  for (const stop of FALLBACK_FERRY_STOP_LOCATIONS) {
    locations.set(normalizeFerryStopName(stop.name), stop.coordinates);
  }

  try {
    const response = await fetcher(NYC_FERRY_GTFS.url, {
      headers: {
        accept: 'application/zip,application/octet-stream'
      }
    });

    if (!response.ok) {
      return locations;
    }

    const archive = unzipSync(new Uint8Array(await response.arrayBuffer()));
    const stopsFile = archive['stops.txt'];

    if (!stopsFile) {
      return locations;
    }

    const stops = parseCsv<GtfsStop>(new TextDecoder().decode(stopsFile));

    for (const stop of stops) {
      const latitude = Number(stop.stop_lat);
      const longitude = Number(stop.stop_lon);

      if (!stop.stop_name || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        continue;
      }

      locations.set(normalizeFerryStopName(stop.stop_name), [longitude, latitude]);
    }
  } catch {
    return locations;
  }

  return locations;
}

function resolveStopIdentity(locations: Map<string, LngLat>, stopName: string): StopIdentity {
  const normalized = normalizeFerryStopName(stopName);
  const aliased = FERRY_STOP_ALIASES[normalized];
  const canonicalName = aliased ?? normalized;
  const coordinates = locations.get(canonicalName) ?? locations.get(normalized) ?? null;

  return {
    key: coordinates ? coordinates.map((value) => value.toFixed(5)).join(',') : canonicalName,
    stop: fallbackStopNames.get(canonicalName) ?? fallbackStopNames.get(normalized) ?? stopName,
    coordinates
  };
}

function countInclusiveDays(start: string, end: string): number {
  const startDate = Date.UTC(...toDateParts(start));
  const endDate = Date.UTC(...toDateParts(end));
  return Math.max(1, Math.round((endDate - startDate) / 86_400_000) + 1);
}

function toDateParts(value: string): [number, number, number] {
  const [year, month, day] = value.split('-').map(Number);
  return [year, month - 1, day];
}

function parseCsv<T extends Record<string, string>>(csv: string): T[] {
  const [headerLine, ...lines] = csv.trim().split(/\r?\n/);
  const headers = parseCsvLine(headerLine);

  return lines.map((line) => {
    const values = parseCsvLine(line);
    return Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ''])) as T;
  });
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let quoted = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const next = line[index + 1];

    if (char === '"' && quoted && next === '"') {
      cell += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === ',' && !quoted) {
      cells.push(cell);
      cell = '';
    } else {
      cell += char;
    }
  }

  cells.push(cell);
  return cells;
}

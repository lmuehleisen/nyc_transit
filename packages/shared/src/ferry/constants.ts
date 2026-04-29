import type { LngLat } from '../map/base-map';

export type FerryRouteCode = 'AS' | 'ER' | 'SB' | 'SV' | 'RW' | 'SG' | 'LE' | 'GI' | 'RS' | 'RR';

export type FerryRoute = {
  code: FerryRouteCode;
  name: string;
  color: string;
};

export type FerryStopLocation = {
  name: string;
  coordinates: LngLat;
};

export const FERRY_RIDERSHIP_DATASET = {
  id: 't5n6-gx8c',
  name: 'NYC Ferry Ridership',
  apiUrl: 'https://data.cityofnewyork.us/resource/t5n6-gx8c.json',
  landingPage: 'https://data.cityofnewyork.us/d/t5n6-gx8c',
  lastObservedDate: '2026-01-28',
  latestCompleteYear: 2025
} as const;

export const NYC_FERRY_GTFS = {
  url: 'http://nycferry.connexionz.net/rtt/public/utility/gtfs.aspx',
  developerTools: 'https://www.ferry.nyc/developer-tools/'
} as const;

export const FERRY_ROUTES: readonly FerryRoute[] = [
  { code: 'AS', name: 'Astoria', color: '#0f9b8e' },
  { code: 'ER', name: 'East River', color: '#1976d2' },
  { code: 'SB', name: 'South Brooklyn', color: '#f2a900' },
  { code: 'SV', name: 'Soundview', color: '#7e57c2' },
  { code: 'RW', name: 'Rockaway', color: '#d64545' },
  { code: 'SG', name: 'St. George', color: '#2e7d32' },
  { code: 'LE', name: 'Lower East Side', color: '#d65a9a' },
  { code: 'GI', name: 'Governors Island', color: '#6aa84f' },
  { code: 'RS', name: 'Rockaway Shuttle', color: '#546e7a' },
  { code: 'RR', name: 'Rockaway Rocket', color: '#8d3b2f' }
] as const;

export const FERRY_ROUTE_BY_CODE = Object.fromEntries(
  FERRY_ROUTES.map((route) => [route.code, route])
) as Record<FerryRouteCode, FerryRoute>;

export function getFerryRouteColor(routeCode: string | null | undefined): string {
  return FERRY_ROUTE_BY_CODE[routeCode as FerryRouteCode]?.color ?? '#2b6f7f';
}

export function getFerryRouteName(routeCode: string | null | undefined): string {
  const route = FERRY_ROUTE_BY_CODE[routeCode as FerryRouteCode];
  return route ? `${route.name} (${route.code})` : routeCode || 'Unknown route';
}

export function normalizeFerryStopName(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/\bstreet\b/g, 'st')
    .replace(/\bavenue\b/g, 'ave')
    .replace(/\bbrooklyn army terminal\b/g, 'bat')
    .replace(/\bbrooklyn bridge park\b/g, 'bbp')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const FERRY_STOP_ALIASES: Record<string, string> = {
  [normalizeFerryStopName('Wall St/Pier 11')]: normalizeFerryStopName('Wall Street/Pier 11'),
  [normalizeFerryStopName('East 34th Street')]: normalizeFerryStopName('East 34th St'),
  [normalizeFerryStopName('East 90th St')]: normalizeFerryStopName('East 90th Street'),
  [normalizeFerryStopName('Dumbo/Fulton Ferry')]: normalizeFerryStopName('DUMBO/Fulton Ferry'),
  [normalizeFerryStopName('Dumbo/BBP Pier 1')]: normalizeFerryStopName('DUMBO/Fulton Ferry'),
  [normalizeFerryStopName('Atlantic Ave/BBP Pier 6')]: normalizeFerryStopName('Brooklyn Bridge Park Pier 6'),
  [normalizeFerryStopName('Sunset Park/BAT')]: normalizeFerryStopName('Sunset Park/Brooklyn Army Terminal'),
  [normalizeFerryStopName('Hunters Point South')]: normalizeFerryStopName('Hunterspoint South'),
  [normalizeFerryStopName('Governors Island')]: normalizeFerryStopName('Governors Island/Yankee Pier'),
  [normalizeFerryStopName('Gov. Island/Yankee Pier')]: normalizeFerryStopName('Governors Island/Yankee Pier'),
  [normalizeFerryStopName('Midtown West/W 39th St-Pier 79')]: normalizeFerryStopName('Midtown West/W 39th St'),
  [normalizeFerryStopName('Dumbo')]: normalizeFerryStopName('DUMBO/Fulton Ferry'),
  [normalizeFerryStopName('Battery Park City')]: normalizeFerryStopName('Battery Park City/Vesey St')
};

export const FALLBACK_FERRY_STOP_LOCATIONS: readonly FerryStopLocation[] = [
  { name: 'Astoria', coordinates: [-73.9346, 40.7741] },
  { name: 'Atlantic Ave/BBP Pier 6', coordinates: [-74.0018, 40.6921] },
  { name: 'Battery Park City/Vesey St', coordinates: [-74.0172, 40.7132] },
  { name: 'Bay Ridge', coordinates: [-74.0368, 40.6393] },
  { name: 'Brooklyn Army Terminal', coordinates: [-74.0179, 40.6452] },
  { name: 'Brooklyn Bridge Park Pier 6', coordinates: [-74.0018, 40.6921] },
  { name: 'Brooklyn Navy Yard', coordinates: [-73.9723, 40.7005] },
  { name: 'Coney Island', coordinates: [-73.9802, 40.5728] },
  { name: 'Corlears Hook', coordinates: [-73.976, 40.7111] },
  { name: 'Dumbo', coordinates: [-73.99, 40.7033] },
  { name: 'DUMBO/Fulton Ferry', coordinates: [-73.99, 40.7033] },
  { name: 'East 34th St', coordinates: [-73.9708, 40.7444] },
  { name: 'East 90th Street', coordinates: [-73.9435, 40.7776] },
  { name: 'Ferry Point Park', coordinates: [-73.8304, 40.8158] },
  { name: 'Governors Island', coordinates: [-74.0169, 40.6895] },
  { name: 'Governors Island/Yankee Pier', coordinates: [-74.0169, 40.6895] },
  { name: 'Greenpoint', coordinates: [-73.9587, 40.7318] },
  { name: 'Hunterspoint South', coordinates: [-73.9594, 40.7422] },
  { name: 'Hunters Point South', coordinates: [-73.9594, 40.7422] },
  { name: 'Long Island City', coordinates: [-73.957, 40.7447] },
  { name: 'Midtown West/W 39th St', coordinates: [-74.0027, 40.7619] },
  { name: 'North Williamsburg', coordinates: [-73.9633, 40.7211] },
  { name: 'Red Hook/Atlantic Basin', coordinates: [-74.0131, 40.6793] },
  { name: 'Rockaway', coordinates: [-73.8086, 40.587] },
  { name: 'Roosevelt Island', coordinates: [-73.9496, 40.7614] },
  { name: 'Soundview', coordinates: [-73.8653, 40.8108] },
  { name: 'South Williamsburg', coordinates: [-73.965, 40.7111] },
  { name: 'St. George', coordinates: [-74.0733, 40.6437] },
  { name: 'Stuyvesant Cove', coordinates: [-73.9741, 40.7317] },
  { name: 'Sunset Park/BAT', coordinates: [-74.0179, 40.6452] },
  { name: 'Throgs Neck/Ferry Point Park', coordinates: [-73.8304, 40.8158] },
  { name: 'Wall Street/Pier 11', coordinates: [-74.0054, 40.7033] },
  { name: 'Wall St/Pier 11', coordinates: [-74.0054, 40.7033] }
] as const;

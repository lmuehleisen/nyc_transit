import type { LngLat } from '@nyc-transit/shared';

export type TimeRangeMode = 'year' | 'month' | 'dates';
export type DisplayMetric = 'total' | 'averageDaily';

export type FerryRouteBreakdown = {
  route: string;
  routeName: string;
  color: string;
  boardings: number;
  share: number;
};

export type FerryStopRidership = {
  stop: string;
  coordinates: LngLat | null;
  totalBoardings: number;
  averageDailyBoardings: number;
  dominantRoute: string | null;
  dominantRouteName: string | null;
  dominantRouteColor: string;
  routes: FerryRouteBreakdown[];
};

export type FerryRidershipResponse = {
  generatedAt: string;
  filters: {
    start: string;
    end: string;
    hour: number | null;
    route: string | null;
    days: number;
  };
  totals: {
    boardings: number;
    averageDailyBoardings: number;
    stops: number;
    geocodedStops: number;
  };
  routes: FerryRouteBreakdown[];
  stops: FerryStopRidership[];
  sources: {
    ridership: string;
    gtfs: string;
  };
};

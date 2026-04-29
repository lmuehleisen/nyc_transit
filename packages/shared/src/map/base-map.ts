export type LngLat = [longitude: number, latitude: number];
export type LngLatBounds = [
  west: number,
  south: number,
  east: number,
  north: number
];

export const CARTO_VOYAGER_VECTOR_STYLE =
  'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json';

export const NYC_MAP_VIEW = {
  center: [-73.9508, 40.7109] as LngLat,
  zoom: 10.15,
  minZoom: 9,
  maxZoom: 15.5,
  maxBounds: [-74.35, 40.45, -73.66, 40.95] as LngLatBounds
};

export const NYC_VECTOR_BASEMAP = {
  id: 'carto-voyager',
  label: 'CARTO Voyager',
  styleUrl: CARTO_VOYAGER_VECTOR_STYLE,
  attribution:
    'Basemap: CARTO, OpenStreetMap contributors. Data: NYC Open Data, NYC Ferry GTFS.'
};

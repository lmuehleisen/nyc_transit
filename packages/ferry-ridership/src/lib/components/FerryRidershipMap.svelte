<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import maplibregl, { type GeoJSONSource, type Map as MapLibreMap, type Popup } from 'maplibre-gl';
  import 'maplibre-gl/dist/maplibre-gl.css';
  import { NYC_MAP_VIEW, NYC_VECTOR_BASEMAP, type LngLat } from '@nyc-transit/shared';
  import type { DisplayMetric, FerryRidershipResponse, FerryStopRidership } from '$lib/types';

  type Props = {
    data: FerryRidershipResponse | null;
    metric: DisplayMetric;
  };

  type GeocodedStop = FerryStopRidership & { coordinates: LngLat };

  let { data, metric }: Props = $props();

  let mapElement: HTMLDivElement;
  let map: MapLibreMap | null = null;
  let popup: Popup | null = null;
  let ready = $state(false);

  const featureCollection = $derived(buildFeatureCollection(data, metric));

  onMount(() => {
    map = new maplibregl.Map({
      container: mapElement,
      style: NYC_VECTOR_BASEMAP.styleUrl,
      center: NYC_MAP_VIEW.center,
      zoom: NYC_MAP_VIEW.zoom,
      minZoom: NYC_MAP_VIEW.minZoom,
      maxZoom: NYC_MAP_VIEW.maxZoom
    });

    popup = new maplibregl.Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 14
    });

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: false }), 'top-right');

    map.on('load', () => {
      if (!map) return;
      map.addSource('ferry-stops', {
        type: 'geojson',
        data: featureCollection
      });

      map.addLayer({
        id: 'ferry-stop-bubbles',
        type: 'circle',
        source: 'ferry-stops',
        paint: {
          'circle-radius': ['get', 'radius'],
          'circle-color': ['get', 'color'],
          'circle-opacity': 0.78,
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 1.5
        }
      });

      map.addLayer({
        id: 'ferry-stop-labels',
        type: 'symbol',
        source: 'ferry-stops',
        minzoom: 10.75,
        layout: {
          'text-field': ['get', 'label'],
          'text-font': ['Open Sans Semibold', 'Arial Unicode MS Bold'],
          'text-size': 11,
          'text-offset': [0, 1.5],
          'text-anchor': 'top'
        },
        paint: {
          'text-color': '#102a33',
          'text-halo-color': '#ffffff',
          'text-halo-width': 1.2
        }
      });

      map.on('mouseenter', 'ferry-stop-bubbles', (event) => {
        if (!map || !popup || !event.features?.[0]) return;
        map.getCanvas().style.cursor = 'pointer';
        const feature = event.features[0];
        const coordinates = (feature.geometry as GeoJSON.Point).coordinates as LngLat;
        popup.setLngLat(coordinates).setHTML(String(feature.properties?.html ?? '')).addTo(map);
      });

      map.on('mouseleave', 'ferry-stop-bubbles', () => {
        if (!map || !popup) return;
        map.getCanvas().style.cursor = '';
        popup.remove();
      });

      ready = true;
    });
  });

  $effect(() => {
    if (!ready || !map) return;
    const source = map.getSource('ferry-stops') as GeoJSONSource | undefined;
    source?.setData(featureCollection);
  });

  onDestroy(() => {
    popup?.remove();
    map?.remove();
  });

  function buildFeatureCollection(response: FerryRidershipResponse | null, selectedMetric: DisplayMetric) {
    const geocodedStops =
      response?.stops.filter((stop): stop is GeocodedStop => Boolean(stop.coordinates)) ?? [];
    const maxValue = Math.max(
      1,
      ...geocodedStops.map((stop) =>
        selectedMetric === 'total' ? stop.totalBoardings : stop.averageDailyBoardings
      )
    );

    return {
      type: 'FeatureCollection',
      features: geocodedStops.map((stop) => {
        const value = selectedMetric === 'total' ? stop.totalBoardings : stop.averageDailyBoardings;
        const radius = 7 + Math.sqrt(value / maxValue) * 29;
        return {
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: stop.coordinates
          },
          properties: {
            stop: stop.stop,
            label: shortLabel(stop.stop),
            value,
            radius,
            color: stop.dominantRouteColor,
            html: renderPopup(stop, selectedMetric, response?.filters.days ?? 1)
          }
        };
      })
    } satisfies GeoJSON.FeatureCollection<GeoJSON.Point>;
  }

  function renderPopup(
    stop: FerryStopRidership,
    selectedMetric: DisplayMetric,
    days: number
  ): string {
    const metricValue =
      selectedMetric === 'total'
        ? `${formatInteger(stop.totalBoardings)} boardings`
        : `${formatNumber(stop.averageDailyBoardings)} avg daily boardings`;
    const routeRows = stop.routes
      .slice(0, 4)
      .map(
        (route) => {
          const value = selectedMetric === 'total' ? route.boardings : route.boardings / days;
          const formatted = selectedMetric === 'total' ? formatInteger(value) : formatNumber(value);
          return `<li><span style="background:${route.color}"></span>${escapeHtml(route.routeName)}: ${formatted}</li>`;
        }
      )
      .join('');

    return `<div class="ferry-popup">
      <strong>${escapeHtml(stop.stop)}</strong>
      <p>${metricValue}</p>
      <ul>${routeRows}</ul>
    </div>`;
  }

  function shortLabel(stop: string): string {
    return stop
      .replace('Street', 'St')
      .replace('Avenue', 'Ave')
      .replace('Brooklyn Bridge Park', 'BBP')
      .replace('Brooklyn Army Terminal', 'BAT');
  }

  function formatInteger(value: number): string {
    return Math.round(value).toLocaleString('en-US');
  }

  function formatNumber(value: number): string {
    return value.toLocaleString('en-US', { maximumFractionDigits: 1 });
  }

  function escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
</script>

<div class="map-wrap" bind:this={mapElement} aria-label="NYC Ferry ridership map"></div>

<style>
  .map-wrap {
    position: absolute;
    inset: 0;
  }

  :global(.maplibregl-ctrl-top-right) {
    top: 14px;
    right: 14px;
  }

  :global(.ferry-popup) {
    min-width: 210px;
    color: #0e252d;
    font-family:
      Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }

  :global(.ferry-popup strong) {
    display: block;
    margin-bottom: 3px;
    font-size: 0.94rem;
  }

  :global(.ferry-popup p) {
    margin: 0 0 7px;
    color: #2a4a55;
    font-size: 0.83rem;
  }

  :global(.ferry-popup ul) {
    display: grid;
    gap: 4px;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 0.78rem;
  }

  :global(.ferry-popup li) {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  :global(.ferry-popup span) {
    width: 8px;
    height: 8px;
    flex: 0 0 auto;
    border-radius: 999px;
  }
</style>

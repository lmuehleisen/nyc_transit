<script lang="ts">
  import {
    FERRY_RIDERSHIP_DATASET,
    FERRY_ROUTES,
    NYC_FERRY_GTFS,
    NYC_VECTOR_BASEMAP
  } from '@nyc-transit/shared';
  import FerryRidershipMap from '$lib/components/FerryRidershipMap.svelte';
  import type { DisplayMetric, FerryRidershipResponse, TimeRangeMode } from '$lib/types';

  let rangeMode = $state<TimeRangeMode>('year');
  let selectedYear = $state(String(FERRY_RIDERSHIP_DATASET.latestCompleteYear));
  let selectedMonth = $state(`${FERRY_RIDERSHIP_DATASET.latestCompleteYear}-07`);
  let customStart = $state(`${FERRY_RIDERSHIP_DATASET.latestCompleteYear}-01-01`);
  let customEnd = $state(`${FERRY_RIDERSHIP_DATASET.latestCompleteYear}-12-31`);
  let selectedHour = $state('all');
  let selectedRoute = $state('all');
  let metric = $state<DisplayMetric>('total');
  let data = $state<FerryRidershipResponse | null>(null);
  let loading = $state(true);
  let errorMessage = $state<string | null>(null);
  let activeRequest: AbortController | null = null;

  let queryStart = $derived(resolveStartDate(rangeMode, selectedYear, selectedMonth, customStart));
  let queryEnd = $derived(resolveEndDate(rangeMode, selectedYear, selectedMonth, customEnd));
  let activeRangeLabel = $derived(formatDateRange(queryStart, queryEnd));
  let visibleStops = $derived(data?.stops.filter((stop) => stop.coordinates).length ?? 0);

  $effect(() => {
    const params = {
      start: queryStart,
      end: queryEnd,
      hour: selectedHour,
      route: selectedRoute
    };
    void loadRidership(params);
  });

  async function loadRidership(params: { start: string; end: string; hour: string; route: string }) {
    activeRequest?.abort();
    const request = new AbortController();
    activeRequest = request;
    loading = true;
    errorMessage = null;

    try {
      const searchParams = new URLSearchParams(params);
      const response = await fetch(`/api/ferry-ridership?${searchParams.toString()}`, {
        signal: request.signal
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      data = (await response.json()) as FerryRidershipResponse;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }
      errorMessage = error instanceof Error ? error.message : 'Unable to load ferry ridership.';
    } finally {
      if (activeRequest === request) {
        activeRequest = null;
        loading = false;
      }
    }
  }

  function resolveStartDate(
    mode: TimeRangeMode,
    yearValue: string,
    monthValue: string,
    customValue: string
  ): string {
    if (mode === 'year') return `${yearValue}-01-01`;
    if (mode === 'month') return `${monthValue}-01`;
    return customValue;
  }

  function resolveEndDate(
    mode: TimeRangeMode,
    yearValue: string,
    monthValue: string,
    customValue: string
  ): string {
    if (mode === 'year') return `${yearValue}-12-31`;
    if (mode === 'month') return lastDayOfMonth(monthValue);
    return customValue;
  }

  function lastDayOfMonth(monthValue: string): string {
    const [year, month] = monthValue.split('-').map(Number);
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return `${monthValue}-${String(lastDay).padStart(2, '0')}`;
  }

  function formatDateRange(start: string, end: string): string {
    const dateFormat = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC'
    });
    const startLabel = dateFormat.format(new Date(`${start}T00:00:00Z`));
    const endLabel = dateFormat.format(new Date(`${end}T00:00:00Z`));
    return start === end ? startLabel : `${startLabel} - ${endLabel}`;
  }

  function formatInteger(value: number | undefined): string {
    return Math.round(value ?? 0).toLocaleString('en-US');
  }

  function formatDecimal(value: number | undefined): string {
    return (value ?? 0).toLocaleString('en-US', { maximumFractionDigits: 1 });
  }

  function formatRouteMetric(boardings: number, selectedMetric: DisplayMetric, days: number): string {
    if (selectedMetric === 'averageDaily') {
      return formatDecimal(boardings / days);
    }

    return formatInteger(boardings);
  }
</script>

<svelte:head>
  <title>NYC Ferry Ridership Map</title>
  <meta
    name="description"
    content="Interactive map of NYC Ferry ridership by stop, date range, hour, and route."
  />
</svelte:head>

<main class="workspace">
  <aside class="control-panel">
    <div class="title-group">
      <p class="eyebrow">NYC Open Data</p>
      <h1>NYC Ferry Ridership</h1>
      <p>{activeRangeLabel}</p>
    </div>

    <section class="metrics" aria-label="Ridership summary">
      <div>
        <span>Total boardings</span>
        <strong>{formatInteger(data?.totals.boardings)}</strong>
      </div>
      <div>
        <span>Average daily</span>
        <strong>{formatDecimal(data?.totals.averageDailyBoardings)}</strong>
      </div>
      <div>
        <span>Mapped stops</span>
        <strong>{visibleStops}/{data?.totals.stops ?? 0}</strong>
      </div>
    </section>

    <section class="controls" aria-label="Filters">
      <div class="segmented" aria-label="Date range mode">
        <button class:active={rangeMode === 'year'} type="button" onclick={() => (rangeMode = 'year')}>
          Year
        </button>
        <button class:active={rangeMode === 'month'} type="button" onclick={() => (rangeMode = 'month')}>
          Month
        </button>
        <button class:active={rangeMode === 'dates'} type="button" onclick={() => (rangeMode = 'dates')}>
          Dates
        </button>
      </div>

      {#if rangeMode === 'year'}
        <label>
          <span>Year</span>
          <select bind:value={selectedYear}>
            {#each [2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018] as year}
              <option value={String(year)}>{year}</option>
            {/each}
          </select>
        </label>
      {:else if rangeMode === 'month'}
        <label>
          <span>Month</span>
          <input bind:value={selectedMonth} max="2026-01" min="2017-07" type="month" />
        </label>
      {:else}
        <div class="date-grid">
          <label>
            <span>Start</span>
            <input bind:value={customStart} max="2026-01-28" min="2017-07-01" type="date" />
          </label>
          <label>
            <span>End</span>
            <input bind:value={customEnd} max="2026-01-28" min="2017-07-01" type="date" />
          </label>
        </div>
      {/if}

      <label>
        <span>Hour</span>
        <select bind:value={selectedHour}>
          <option value="all">All hours</option>
          {#each Array.from({ length: 24 }, (_, hour) => hour) as hour}
            <option value={String(hour)}>{hour.toString().padStart(2, '0')}:00</option>
          {/each}
        </select>
      </label>

      <label>
        <span>Route</span>
        <select bind:value={selectedRoute}>
          <option value="all">All routes</option>
          {#each FERRY_ROUTES as route}
            <option value={route.code}>{route.name} ({route.code})</option>
          {/each}
        </select>
      </label>

      <div class="segmented" aria-label="Bubble metric">
        <button class:active={metric === 'total'} type="button" onclick={() => (metric = 'total')}>
          Total
        </button>
        <button
          class:active={metric === 'averageDaily'}
          type="button"
          onclick={() => (metric = 'averageDaily')}
        >
          Avg daily
        </button>
      </div>
    </section>

    <section class="route-list" aria-label="Route totals">
      <div class="section-heading">
        <span>Routes</span>
        {#if loading}<small>Loading</small>{/if}
      </div>
      {#if errorMessage}
        <p class="error">{errorMessage}</p>
      {:else if data?.routes.length}
        {#each data.routes.slice(0, 8) as route}
          <div class="route-row">
            <span class="swatch" style={`background:${route.color}`}></span>
            <span>{route.routeName}</span>
            <strong>{formatRouteMetric(route.boardings, metric, data.filters.days)}</strong>
          </div>
        {/each}
      {:else}
        <p class="empty">No ridership returned for these filters.</p>
      {/if}
    </section>

    <div class="sources">
      <a href={FERRY_RIDERSHIP_DATASET.landingPage} rel="noreferrer" target="_blank">Ridership</a>
      <a href={NYC_FERRY_GTFS.developerTools} rel="noreferrer" target="_blank">GTFS</a>
      <a href={NYC_VECTOR_BASEMAP.styleUrl} rel="noreferrer" target="_blank">Basemap</a>
    </div>
  </aside>

  <section class="map-stage" aria-label="Map">
    <FerryRidershipMap {data} {metric} />
    {#if loading}
      <div class="loading-pill">Updating</div>
    {/if}
  </section>
</main>

<style>
  :global(*) {
    box-sizing: border-box;
  }

  :global(body) {
    margin: 0;
    color: #102a33;
    background: #eef4f1;
    font-family:
      Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }

  button,
  input,
  select {
    font: inherit;
  }

  .workspace {
    display: grid;
    min-height: 100svh;
    grid-template-columns: minmax(320px, 380px) minmax(0, 1fr);
  }

  .control-panel {
    z-index: 1;
    display: grid;
    align-content: start;
    gap: 22px;
    padding: 28px;
    overflow-y: auto;
    background: #fbfcfa;
    border-right: 1px solid #d8e3df;
    box-shadow: 0 0 30px rgb(19 58 68 / 12%);
  }

  .title-group {
    display: grid;
    gap: 6px;
  }

  .eyebrow {
    margin: 0;
    color: #596f74;
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0;
    text-transform: uppercase;
  }

  h1 {
    margin: 0;
    color: #0b2028;
    font-size: clamp(2rem, 8vw, 2.8rem);
    line-height: 0.96;
    letter-spacing: 0;
  }

  .title-group p:last-child {
    margin: 0;
    color: #48636a;
    font-size: 0.94rem;
  }

  .metrics {
    display: grid;
    grid-template-columns: 1fr;
    gap: 10px;
  }

  .metrics div {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 14px;
    padding: 12px 0;
    border-bottom: 1px solid #e1e9e6;
  }

  .metrics span,
  label span,
  .section-heading,
  .sources {
    color: #52686e;
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0;
    text-transform: uppercase;
  }

  .metrics strong {
    color: #0b2028;
    font-size: 1.18rem;
  }

  .controls {
    display: grid;
    gap: 14px;
  }

  label {
    display: grid;
    gap: 7px;
  }

  input,
  select {
    width: 100%;
    height: 42px;
    padding: 0 11px;
    color: #102a33;
    background: #ffffff;
    border: 1px solid #cddbd6;
    border-radius: 6px;
  }

  input:focus,
  select:focus,
  button:focus-visible {
    outline: 2px solid #2e7f91;
    outline-offset: 2px;
  }

  .segmented {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 4px;
    padding: 4px;
    background: #e8f0ed;
    border: 1px solid #d2dfdb;
    border-radius: 8px;
  }

  .segmented:last-child {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .segmented button {
    min-height: 34px;
    color: #2d4a52;
    background: transparent;
    border: 0;
    border-radius: 5px;
    cursor: pointer;
  }

  .segmented button.active {
    color: #ffffff;
    background: #174a59;
    box-shadow: 0 1px 5px rgb(13 42 48 / 18%);
  }

  .date-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .route-list {
    display: grid;
    gap: 10px;
  }

  .section-heading {
    display: flex;
    justify-content: space-between;
  }

  .section-heading small {
    color: #2e7f91;
    font-size: 0.72rem;
  }

  .route-row {
    display: grid;
    grid-template-columns: 10px minmax(0, 1fr) auto;
    gap: 9px;
    align-items: center;
    color: #233f47;
    font-size: 0.88rem;
  }

  .route-row span:nth-child(2) {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .route-row strong {
    color: #0f2931;
  }

  .swatch {
    width: 10px;
    height: 10px;
    border-radius: 999px;
  }

  .sources {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    padding-top: 6px;
  }

  .sources a {
    color: #2b6f7f;
    text-decoration: none;
  }

  .sources a:hover {
    text-decoration: underline;
  }

  .error,
  .empty {
    margin: 0;
    color: #8a3a2d;
    font-size: 0.88rem;
    line-height: 1.45;
  }

  .empty {
    color: #52686e;
  }

  .map-stage {
    position: relative;
    min-height: 100svh;
  }

  .loading-pill {
    position: absolute;
    top: 16px;
    left: 16px;
    z-index: 1;
    padding: 8px 12px;
    color: #0e3944;
    background: rgb(255 255 255 / 90%);
    border: 1px solid #d6e2de;
    border-radius: 999px;
    box-shadow: 0 8px 20px rgb(21 49 56 / 14%);
    font-size: 0.82rem;
    font-weight: 700;
  }

  @media (max-width: 820px) {
    .workspace {
      grid-template-columns: 1fr;
      grid-template-rows: minmax(430px, 58svh) auto;
    }

    .control-panel {
      order: 2;
      max-height: none;
      padding: 20px;
      border-right: 0;
      border-bottom: 1px solid #d8e3df;
    }

    .map-stage {
      order: 1;
      min-height: 430px;
    }

    .loading-pill {
      top: 12px;
      left: 12px;
    }

    .metrics {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
    }

    .metrics div {
      display: grid;
      align-content: start;
      gap: 6px;
      padding: 0;
      border-bottom: 0;
    }

    .metrics strong {
      font-size: 1rem;
    }

    .controls {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .segmented,
    .segmented:last-child,
    .route-list,
    .sources {
      grid-column: 1 / -1;
    }
  }

  @media (max-width: 560px) {
    .controls,
    .date-grid,
    .metrics {
      grid-template-columns: 1fr;
    }

    h1 {
      font-size: 2.1rem;
    }
  }
</style>

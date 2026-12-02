import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  type ReactElement,
  type ReactNode,
} from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  render as mount,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { axe } from 'vitest-axe';
import { routes } from '@/app/router';
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';
import {
  RealtimeProvider,
  useConnection,
} from '@/features/realtime/RealtimeProvider';
import { updateZone, updateAdvisory } from '@/features/realtime/cache';
import live from '../../contract/examples/zones_live.json';
import notices from '../../contract/examples/advisories.json';
import detail from '../../contract/examples/zone_public_detail.json';
import helpFixture from '../../contract/examples/help_info.json';
import type {
  PublicZoneDetail,
  PublicZoneState,
  Advisory,
  HelpInfo,
} from '@contract/types';
import { EventEmitter } from 'node:events';

function render(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity } },
  });
  client.setQueryData(['help'], helpFixture);
  client.setQueryData(['zones', 'live'], live.data);
  client.setQueryData(['zones', 'public', 1], detail.data);
  for (const key of ['all', detail.data.state.zone_id]) {
    client.setQueryData(['advisories', key], notices.data);
  }
  return mount(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const mock = vi.hoisted(() => ({ socket: null as unknown as EventEmitter }));

const mapTestState = vi.hoisted(() => ({
  fitBounds: vi.fn(),
  flyTo: vi.fn(),
  getZoom: vi.fn(() => 18),
  getSource: vi.fn((id: string) => (id === 'zones' ? { id } : undefined)),
  setFeatureState: vi.fn(),
  resize: vi.fn(),
  lastProps: null as Record<string, unknown> | null,
  deferLoad: false,
  throwOnRender: false,
  reset() {
    this.fitBounds.mockClear();
    this.flyTo.mockClear();
    this.getZoom.mockClear();
    this.getZoom.mockImplementation(() => 18);
    this.getSource.mockClear();
    this.getSource.mockImplementation((id: string) =>
      id === 'zones' ? { id } : undefined,
    );
    this.setFeatureState.mockClear();
    this.resize.mockClear();
    this.lastProps = null;
    this.deferLoad = false;
    this.throwOnRender = false;
  },
}));

vi.mock('@/lib/socket', async () => {
  const { EventEmitter } = await import('node:events');
  const socket = Object.assign(new EventEmitter(), {
    connect: vi.fn(),
    disconnect: vi.fn(),
  });
  mock.socket = socket;
  return { socket };
});

vi.mock('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url', () => ({
  default: 'mock-worker-url',
}));

vi.mock('maplibre-gl', () => ({
  LngLatBounds: class {
    extend() {
      return this;
    }
  },
  setWorkerUrl: vi.fn(),
}));

vi.mock('@vis.gl/react-maplibre', () => {
  const MapMock = forwardRef<unknown, Record<string, unknown>>(
    function MapMock(props, ref) {
      mapTestState.lastProps = props;
      if (mapTestState.throwOnRender) {
        throw new Error('WebGL initialization failed');
      }

      useImperativeHandle(
        ref,
        () => ({
          fitBounds: mapTestState.fitBounds,
          flyTo: mapTestState.flyTo,
          getZoom: mapTestState.getZoom,
          getSource: mapTestState.getSource,
          setFeatureState: mapTestState.setFeatureState,
          resize: mapTestState.resize,
          getMap: () => mapTestState,
        }),
        [],
      );

      useEffect(() => {
        if (!mapTestState.deferLoad) {
          (props.onLoad as (() => void) | undefined)?.();
        }
      }, [props.onLoad]);

      return (
        <div
          data-testid="mock-maplibre"
          data-cursor={(props.cursor as string | undefined) ?? ''}
          data-interactive-layers={
            Array.isArray(props.interactiveLayerIds)
              ? props.interactiveLayerIds.join(',')
              : ''
          }
        >
          {props.children as ReactNode}
        </div>
      );
    },
  );

  return {
    default: MapMock,
    AttributionControl: () => null,
    Source: ({
      id,
      data,
      children,
    }: {
      id: string;
      data: unknown;
      children?: ReactNode;
    }) => (
      <div data-testid={`map-source-${id}`} data-geojson={JSON.stringify(data)}>
        {children}
      </div>
    ),
    Layer: ({ id, paint }: { id: string; paint?: unknown }) => (
      <div
        data-testid={`map-layer-${id}`}
        data-paint={JSON.stringify(paint ?? {})}
      />
    ),
    Popup: ({
      longitude,
      latitude,
      onClose,
      children,
    }: {
      longitude: number;
      latitude: number;
      onClose?: (event: unknown) => void;
      children?: ReactNode;
    }) => (
      <div
        role="dialog"
        aria-label="Zone popup"
        data-testid="map-popup"
        data-longitude={longitude}
        data-latitude={latitude}
      >
        <button
          type="button"
          aria-label="Close popup"
          onClick={() => onClose?.({ type: 'close' })}
        >
          ×
        </button>
        {children}
      </div>
    ),
  };
});

const originalMatchMediaDesc = Object.getOwnPropertyDescriptor(
  window,
  'matchMedia',
);
const originalResizeObserverDesc = Object.getOwnPropertyDescriptor(
  window,
  'ResizeObserver',
);
const originalScrollIntoView = Element.prototype.scrollIntoView;

function stubReducedMotion(reduced: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn((query: string) => ({
      matches: query.includes('prefers-reduced-motion') ? reduced : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

function makeQueryClient() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  client.setQueryData(['config'], {
    target_fps: 3,
    frame_width: 640,
    jpeg_quality: 0.7,
    stale_after_s: 15,
    vapid_public_key: null,
    app_version: '0.1.0',
    contract_version: '1.1.0',
  });
  return client;
}

afterEach(() => {
  mapTestState.reset();
  useConnection.setState({ status: 'connected' });
  queryClient.clear();
  if (originalMatchMediaDesc) {
    Object.defineProperty(window, 'matchMedia', originalMatchMediaDesc);
  } else {
    delete (window as unknown as Record<string, unknown>).matchMedia;
  }
  if (originalResizeObserverDesc) {
    Object.defineProperty(window, 'ResizeObserver', originalResizeObserverDesc);
  }
  Element.prototype.scrollIntoView = originalScrollIntoView;
  vi.restoreAllMocks();
});

it.each([
  ['/', 'Live map'],
  ['/zones/1', 'Zone advisories'],
  ['/advisories', 'Advisories'],
  ['/help', 'Help'],
])('checks accessibility on %s', async (path, title) => {
  const { container } = render(
    <RouterProvider
      router={createMemoryRouter(routes, { initialEntries: [path!] })}
    />,
  );
  await screen.findByRole('heading', { name: title });
  if (path === '/')
    expect(
      within(screen.getAllByRole('article')[0]!).getByText('No data', {
        exact: true,
      }),
    ).toBeInTheDocument();
  expect(
    (await axe(container, { rules: { 'color-contrast': { enabled: false } } }))
      .violations,
  ).toEqual([]);
});

it('resyncs active queries on hello and flags a disconnected feed', async () => {
  const fetcher = vi.fn(async () => 1);
  function Observer() {
    useQuery({ queryKey: ['observed'], queryFn: fetcher });
    return null;
  }
  queryClient.setQueryData(['config'], {});
  render(
    <QueryClientProvider client={queryClient}>
      <RealtimeProvider>
        <Observer />
      </RealtimeProvider>
    </QueryClientProvider>,
  );
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
  act(() => {
    mock.socket.emit('hello');
  });
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
  act(() => {
    mock.socket.emit('disconnect');
  });
  expect(screen.getByText(/live data may be stale/)).toBeVisible();
  act(() => {
    mock.socket.emit('hello');
  });
  expect(screen.queryByText(/live data may be stale/)).toBeNull();
  queryClient.clear();
});

it('upserts zones and filters or retracts advisories by id', () => {
  const zone = live.data[0] as PublicZoneState,
    item = notices.data[0] as Advisory;
  queryClient.setQueryData(['zones', 'live'], []);
  updateZone(queryClient, zone);
  queryClient.setQueryData(['zones', 'public', zone.zone_id], {
    state: zone,
    alternatives: [],
  });
  updateZone(queryClient, { ...zone, level: 'CRITICAL', count: 42 });
  expect(queryClient.getQueryData(['zones', 'live'])).toEqual([
    { ...zone, level: 'CRITICAL', count: 42 },
  ]);
  expect(
    queryClient.getQueryData<PublicZoneDetail>(['zones', 'public', zone.zone_id])
      ?.state.count,
  ).toBe(42);
  queryClient.setQueryData(['advisories', 'all'], []);
  queryClient.setQueryData(['advisories', 9], []);
  updateAdvisory(queryClient, item.id, { ...item, zone_id: 1 });
  updateAdvisory(queryClient, 9999);
  expect(queryClient.getQueryData(['advisories', 'all'])).toHaveLength(1);
  expect(queryClient.getQueryData(['advisories', 9])).toEqual([]);
  updateAdvisory(queryClient, item.id);
  expect(queryClient.getQueryData(['advisories', 'all'])).toEqual([]);
  queryClient.clear();
});

describe('Phase 4 public pages & ZoneMap interactions', () => {
  it('coordinates map/list selection, flyTo with reduced motion, MapLibre Popup, scrollIntoView, and hover feature-state', async () => {
    const user = userEvent.setup();
    const scrollSpy = vi.fn();
    Element.prototype.scrollIntoView = scrollSpy;
    stubReducedMotion(false);

    const baseZones = live.data as PublicZoneState[];
    const stageZone: PublicZoneState = {
      ...baseZones[1]!,
      level: 'WARNING',
      trend: 'RISING',
      density: 3.4,
      updated_at: new Date().toISOString(),
    };
    const zonesData: PublicZoneState[] = [baseZones[0]!, stageZone];

    const client = makeQueryClient();
    client.setQueryData(['zones', 'live'], zonesData);
    client.setQueryData(['advisories', 'all'], []);

    const { LiveMap } = await import('@/features/zones/PublicPages');
    const router = createMemoryRouter(
      [
        { path: '/', element: <LiveMap /> },
        { path: '/zones/:id', element: <div>Zone detail page</div> },
        { path: '/report/crowd', element: <div>Crowd report</div> },
        { path: '/help', element: <div>Help page</div> },
      ],
      { initialEntries: ['/'] },
    );

    render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    const mapEl = await screen.findByTestId('mock-maplibre');
    expect(mapEl).toHaveAttribute('data-interactive-layers', 'zone-fill');
    expect(mapTestState.fitBounds).toHaveBeenCalledTimes(1);

    // Verify semantic colors and selected/hover outlines in MapLibre layers.
    const fillPaint = screen
      .getByTestId('map-layer-zone-fill')
      .getAttribute('data-paint');
    expect(fillPaint).toContain('#15803d');
    expect(fillPaint).toContain('#d97706');
    expect(fillPaint).toContain('#b91c1c');
    expect(fillPaint).toContain('#64748b');
    const outlinePaint = screen
      .getByTestId('map-layer-zone-outline')
      .getAttribute('data-paint');
    expect(outlinePaint).toContain('#1e40af');
    expect(outlinePaint).toContain('#262339');
    expect(outlinePaint).toContain('hover');

    // Click list item -> pans/flies MapLibre map, shows Popup, highlights card.
    await user.click(screen.getByRole('button', { name: /Stage Area/i }));
    expect(mapTestState.flyTo).toHaveBeenCalledWith(
      expect.objectContaining({
        center: [stageZone.centroid.lng, stageZone.centroid.lat],
        duration: 450,
      }),
    );

    const popup = screen.getByTestId('map-popup');
    expect(within(popup).getByText('Stage Area')).toBeVisible();
    expect(within(popup).getByText('Warning')).toBeVisible();
    expect(within(popup).getByText('3.4')).toBeVisible();
    expect(
      within(popup).getByRole('link', { name: /View Stage Area/i }),
    ).toHaveAttribute('href', '/zones/2');

    const articles = screen.getAllByRole('article');
    expect(articles[1]!.className).toContain('ring-2');
    expect(articles[1]!.className).toContain('ring-primary');

    // Close popup -> clears selection and card outline.
    await user.click(
      within(popup).getByRole('button', { name: /Close popup/i }),
    );
    expect(screen.queryByTestId('map-popup')).toBeNull();
    expect(articles[1]!.className).not.toContain('ring-2');

    // Reduced motion -> duration: 0 on flyTo and behavior: 'auto' on scrollIntoView.
    stubReducedMotion(true);
    await user.click(screen.getByRole('button', { name: /Main Gate/i }));
    expect(mapTestState.flyTo).toHaveBeenLastCalledWith(
      expect.objectContaining({
        center: [baseZones[0]!.centroid.lng, baseZones[0]!.centroid.lat],
        duration: 0,
      }),
    );
    const noDataPopup = screen.getByTestId('map-popup');
    expect(within(noDataPopup).getByText('No live data')).toBeVisible();

    // Clicking a zone on the map scrolls its list article into view.
    act(() => {
      (
        mapTestState.lastProps?.onClick as
          ((e: { features?: Array<{ id?: number }> }) => void) | undefined
      )?.({ features: [{ id: 2 }] });
    });
    expect(scrollSpy).toHaveBeenCalledWith({
      block: 'nearest',
      behavior: 'auto',
    });

    // Hover feature-state updates cursor and calls setFeatureState safely.
    act(() => {
      (
        mapTestState.lastProps?.onMouseMove as
          ((e: { features?: Array<{ id?: number }> }) => void) | undefined
      )?.({ features: [{ id: 1 }] });
    });
    expect(mapTestState.setFeatureState).toHaveBeenCalledWith(
      { source: 'zones', id: 1 },
      { hover: true },
    );
    expect(screen.getByTestId('mock-maplibre')).toHaveAttribute(
      'data-cursor',
      'pointer',
    );

    act(() => {
      (
        mapTestState.lastProps?.onMouseMove as
          ((e: { features?: Array<{ id?: number }> }) => void) | undefined
      )?.({ features: [{ id: 2 }] });
    });
    expect(mapTestState.setFeatureState).toHaveBeenCalledWith(
      { source: 'zones', id: 1 },
      { hover: false },
    );
    expect(mapTestState.setFeatureState).toHaveBeenCalledWith(
      { source: 'zones', id: 2 },
      { hover: true },
    );

    act(() => {
      (mapTestState.lastProps?.onMouseLeave as (() => void) | undefined)?.();
    });
    expect(mapTestState.setFeatureState).toHaveBeenCalledWith(
      { source: 'zones', id: 2 },
      { hover: false },
    );
    expect(screen.getByTestId('mock-maplibre')).toHaveAttribute(
      'data-cursor',
      '',
    );
  });

  it('guards map.getSource / Popup before map loads and notifies MapLibre on container resize', async () => {
    mapTestState.deferLoad = true;
    const resizeCallbacks: ResizeObserverCallback[] = [];
    Object.defineProperty(window, 'ResizeObserver', {
      configurable: true,
      writable: true,
      value: class ResizeObserver {
        cb: ResizeObserverCallback;
        constructor(cb: ResizeObserverCallback) {
          this.cb = cb;
          resizeCallbacks.push(cb);
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    });

    const { default: ZoneMap } = await import('@/features/zones/ZoneMap');
    const zones = live.data as PublicZoneState[];

    render(<ZoneMap zones={zones} selected={1} select={vi.fn()} />);

    // Before onLoad: Popup is not mounted and hover does not call setFeatureState.
    expect(screen.queryByTestId('map-popup')).toBeNull();
    act(() => {
      (
        mapTestState.lastProps?.onMouseMove as
          ((e: { features?: Array<{ id?: number }> }) => void) | undefined
      )?.({ features: [{ id: 1 }] });
    });
    expect(mapTestState.setFeatureState).not.toHaveBeenCalled();

    // After ResizeObserver fires, map.resize() is invoked.
    act(() => {
      for (const cb of resizeCallbacks) {
        cb([], {} as ResizeObserver);
      }
    });
    expect(mapTestState.resize).toHaveBeenCalled();

    // Even after onLoad, if getSource returns undefined, hover safely skips setFeatureState.
    mapTestState.getSource.mockReturnValue(undefined);
    act(() => {
      (mapTestState.lastProps?.onLoad as (() => void) | undefined)?.();
    });
    expect(screen.getByTestId('map-popup')).toBeVisible();
    act(() => {
      (
        mapTestState.lastProps?.onMouseMove as
          ((e: { features?: Array<{ id?: number }> }) => void) | undefined
      )?.({ features: [{ id: 1 }] });
    });
    expect(mapTestState.setFeatureState).not.toHaveBeenCalled();
  });

  it('supports mobile zone drawer toggle, expands automatically when ZoneMap fails, and flags stale SAFE readings', async () => {
    const user = userEvent.setup();
    const staleSafeZone: PublicZoneState = {
      ...(live.data[0] as PublicZoneState),
      zone_id: 1,
      name: 'Main Gate',
      level: 'SAFE',
      density: 1.2,
      trend: 'STEADY',
      updated_at: new Date(Date.now() - 120_000).toISOString(),
    };
    const noDataZone: PublicZoneState = {
      ...(live.data[1] as PublicZoneState),
      zone_id: 2,
      name: 'East Exit (Unmonitored)',
      level: 'NO_DATA',
      density: null,
      trend: 'STEADY',
      updated_at: null,
    };

    const client = makeQueryClient();
    client.setQueryData(['zones', 'live'], [staleSafeZone, noDataZone]);
    client.setQueryData(['advisories', 'all'], []);

    const { LiveMap } = await import('@/features/zones/PublicPages');
    const router = createMemoryRouter([{ path: '/', element: <LiveMap /> }], {
      initialEntries: ['/'],
    });

    const { container } = render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    const listRegion = container.querySelector('#public-zone-list')!;
    expect(listRegion.className).toContain('hidden');

    // Toggle mobile drawer open and closed.
    const browseBtn = screen.getByRole('button', {
      name: /Browse zones \(2\)/i,
    });
    expect(browseBtn.className).toContain('min-h-11');
    await user.click(browseBtn);
    expect(listRegion.className).not.toContain('hidden');
    const closeBtn = screen.getByRole('button', { name: /Close/i });
    expect(closeBtn.className).toContain('min-h-11');
    await user.click(closeBtn);
    expect(listRegion.className).toContain('hidden');

    // Stale SAFE reading shows explicit Stale chip adjacent to reading.
    const articles = screen.getAllByRole('article');
    expect(within(articles[0]!).getByText('Safe')).toBeInTheDocument();
    expect(within(articles[0]!).getByText('Stale')).toBeInTheDocument();

    // NO_DATA zone never renders Safe or 0.
    expect(within(articles[1]!).getByText('No data')).toBeInTheDocument();
    expect(within(articles[1]!).getByText('No live data')).toBeInTheDocument();
    expect(articles[1]!.textContent).not.toMatch(/\bSafe\b/i);
    expect(articles[1]!.textContent).not.toMatch(/\b0\b/);

    // Map failure keeps mobile zone list expanded and accessible.
    act(() => {
      (mapTestState.lastProps?.onError as (() => void) | undefined)?.();
    });
    expect(await screen.findByText('Map unavailable')).toBeVisible();
    expect(listRegion.className).not.toContain('hidden');
    expect(
      screen.getByRole('button', { name: /East Exit \(Unmonitored\)/i }),
    ).toBeVisible();
  });

  it('keeps mobile zone list expanded when ErrorBoundary catches a ZoneMap error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mapTestState.throwOnRender = true;

    const client = makeQueryClient();
    client.setQueryData(['zones', 'live'], live.data);
    client.setQueryData(['advisories', 'all'], []);

    const { LiveMap } = await import('@/features/zones/PublicPages');
    const router = createMemoryRouter([{ path: '/', element: <LiveMap /> }], {
      initialEntries: ['/'],
    });

    const { container } = render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Map unavailable')).toBeVisible();
    const listRegion = container.querySelector('#public-zone-list')!;
    expect(listRegion.className).not.toContain('hidden');
    expect(
      screen.getByRole('button', { name: /Main Gate/i }),
    ).toBeInTheDocument();
  });

  it('renders ZoneDetail with back link, dominant reading card, alternatives, and AdvisoryCard notices', async () => {
    const baseZones = live.data as PublicZoneState[];
    const detailData: PublicZoneDetail = {
      state: {
        ...baseZones[0]!,
        level: 'WARNING',
        density: 3.6,
        trend: 'RISING',
        updated_at: new Date(Date.now() - 90_000).toISOString(),
      },
      alternatives: [
        {
          ...baseZones[1]!,
          level: 'SAFE',
          density: 1.1,
          trend: 'FALLING',
          updated_at: new Date().toISOString(),
        },
        {
          ...baseZones[2]!,
          level: 'NO_DATA',
          density: null,
          trend: 'STEADY',
          updated_at: null,
        },
      ],
    };
    const zoneAdvisories: Advisory[] = [
      {
        ...(notices.data[0] as Advisory),
        id: 10,
        severity: 'URGENT',
        title: 'Gate A entry paused',
        zone_id: 1,
        zone_name: 'Main Gate',
        expires_at: '2027-01-01T12:00:00Z',
      },
    ];

    const client = makeQueryClient();
    client.setQueryData(['zones', 'public', 1], detailData);
    client.setQueryData(['advisories', 1], zoneAdvisories);

    const { ZoneDetail } = await import('@/features/zones/PublicPages');
    const router = createMemoryRouter(
      [
        { path: '/', element: <div>Live map target</div> },
        { path: '/zones/:id', element: <ZoneDetail /> },
      ],
      { initialEntries: ['/zones/1'] },
    );

    render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    const backLink = await screen.findByRole('link', {
      name: /Back to live map/i,
    });
    expect(backLink).toHaveAttribute('href', '/');

    const currentCard = screen.getByLabelText('Current zone reading');
    expect(
      within(currentCard).getByRole('heading', { name: 'Main Gate' }),
    ).toBeVisible();
    expect(within(currentCard).getByText('Warning')).toBeVisible();
    expect(within(currentCard).getByText('3.6')).toBeVisible();
    expect(within(currentCard).getByText('Rising')).toBeVisible();
    expect(within(currentCard).getByText('Stale')).toBeVisible();

    // AdvisoryCard shows severity, scope, issued and expires when non-null.
    expect(screen.getByText('URGENT')).toBeVisible();
    expect(screen.getByText('Gate A entry paused')).toBeVisible();
    expect(screen.getByText(/Expires/i)).toBeVisible();

    // Alternatives use only PublicZoneState fields (no fabricated distance).
    const altLink = screen.getByRole('link', { name: /View Stage Area/i });
    expect(altLink).toHaveAttribute('href', '/zones/2');
    const altCard = altLink.closest('article')!;
    expect(within(altCard).getByText('Safe')).toBeVisible();
    expect(within(altCard).getByText('1.1')).toBeVisible();
    expect(within(altCard).getByText('Falling')).toBeVisible();
    expect(altCard.textContent).not.toMatch(/\bm away\b|\bkm\b/i);

    const noDataAlt = screen
      .getByRole('link', { name: /View Exit Lane/i })
      .closest('article')!;
    expect(within(noDataAlt).getByText('No data')).toBeVisible();
    expect(within(noDataAlt).getByText('No live data')).toBeVisible();
  });

  it('renders Advisories with AdvisoryCard, optional expiry only when set, and contextual EmptyState', async () => {
    const client = makeQueryClient();
    const list: Advisory[] = [
      {
        ...(notices.data[0] as Advisory),
        id: 1,
        severity: 'INFO',
        title: 'Older notice',
        created_at: '2026-11-24T10:00:00Z',
        expires_at: null,
      },
      {
        ...(notices.data[0] as Advisory),
        id: 2,
        severity: 'URGENT',
        title: 'Immediate urgent guidance',
        zone_id: 2,
        zone_name: 'Stage Area',
        created_at: '2026-11-24T12:00:00Z',
        expires_at: '2027-01-01T12:00:00Z',
      },
    ];
    client.setQueryData(['advisories', 'all'], list);

    const { Advisories } = await import('@/features/zones/PublicPages');
    const router = createMemoryRouter(
      [
        { path: '/', element: <div>Home</div> },
        { path: '/advisories', element: <Advisories /> },
        { path: '/zones/:id', element: <div>Zone</div> },
      ],
      { initialEntries: ['/advisories'] },
    );

    const view = render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    const cards = await screen.findAllByRole('article');
    expect(cards).toHaveLength(2);
    expect(
      within(cards[0]!).getByText('Immediate urgent guidance'),
    ).toBeVisible();
    expect(within(cards[0]!).getByText('URGENT')).toBeVisible();
    expect(within(cards[0]!).getByText(/Expires/i)).toBeVisible();
    expect(within(cards[1]!).getByText('Older notice')).toBeVisible();
    expect(within(cards[1]!).getByText('All zones')).toBeVisible();
    expect(within(cards[1]!).queryByText(/Expires/i)).toBeNull();

    view.unmount();

    // Empty state with Bell icon and link back to /.
    const emptyClient = makeQueryClient();
    emptyClient.setQueryData(['advisories', 'all'], []);
    render(
      <QueryClientProvider client={emptyClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole('heading', { name: 'No active advisories' }),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: /Back to live map/i }),
    ).toHaveAttribute('href', '/');
  });

  it('renders Help contact rows, handles null notes without trailing spaces, and guards empty emergency list', async () => {
    const client = makeQueryClient();
    client.setQueryData(['help'], helpFixture as HelpInfo);

    const { Help } = await import('@/features/zones/PublicPages');
    const router = createMemoryRouter([{ path: '/help', element: <Help /> }], {
      initialEntries: ['/help'],
    });

    const view = render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    const telLink = await screen.findByRole('link', {
      name: /Unified emergency\s*112/i,
    });
    expect(telLink).toHaveAttribute('href', 'tel:112');
    expect(telLink.className).toContain('min-h-11');

    // Exit Lane has note: null -> rendered without trailing whitespace.
    const exitRow = screen.getByText('Exit Lane').closest('li')!;
    expect(exitRow.textContent).toBe('Exit Lane');

    expect(screen.getByText('Photos and video are not stored.')).toBeVisible();

    view.unmount();

    const emptyHelpClient = makeQueryClient();
    emptyHelpClient.setQueryData(['help'], {
      emergency_numbers: [],
      medical_points: [],
      exits: [],
    } satisfies HelpInfo);
    render(
      <QueryClientProvider client={emptyHelpClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    expect(
      await screen.findByText('No emergency numbers listed.'),
    ).toBeVisible();
    expect(screen.getAllByText('None listed.')).toHaveLength(2);
  });
});

import { afterEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import { Suspense, type ReactElement } from 'react';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { toast } from 'sonner';
import type {
  Alert,
  AlertDetail,
  AlertStatus,
  AlertEvent,
  ZoneState,
  ApiList,
} from '@contract/types';
import seed from '../../contract/examples/alert.json';
import alertDetailSeed from '../../contract/examples/alert_detail.json';
import zoneSeed from '../../contract/examples/zone_state.json';
import zonesFixture from '../../contract/examples/zones.json';
import { AlertCard } from '@/features/police/Alerts';
import { Detail, Timeline } from '@/features/police/Detail';
import { Queue } from '@/features/police/Queue';
import { Dashboard } from '@/features/police/Dashboard';
import { PoliceMap } from '@/features/police/PoliceMap';
import {
  updateAlert,
  updatePoliceZone,
  updateSource,
  useSeries,
  activeFeed,
} from '@/features/police/data';
import { queryKeys as k } from '@/lib/queryKeys';
const zoneMapMock = vi.hoisted(() => ({
  impl: (): ReactElement | null => null,
}));
vi.mock('@/features/zones/ZoneMap', () => ({
  default: () => zoneMapMock.impl(),
}));
const alert = seed as Alert,
  alertDetail = alertDetailSeed as AlertDetail,
  zone = zoneSeed as ZoneState,
  zonesList = zonesFixture.data as ZoneState[];
const active = { ...activeFeed, limit: 10, status: '', level: '', zone_id: '' };
const page = (rows: Alert[]) => ({
  data: rows,
  pagination: {
    page: 1,
    limit: 10,
    total: rows.length,
    total_pages: rows.length ? 1 : 0,
  },
});
function client() {
  const c = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  c.setQueryData(k.zones.list, [zone]);
  c.setQueryData(k.config, {
    target_fps: 3,
    frame_width: 640,
    jpeg_quality: 0.7,
    stale_after_s: 15,
    vapid_public_key: null,
    app_version: '1.0.0',
    contract_version: '1.1.0',
  });
  for (const f of [activeFeed, active, { ...active, active: false }])
    c.setQueryData(k.alerts(f), page([alert]));
  return c;
}
function mount(ui: ReactElement, c = client()) {
  return render(
    <QueryClientProvider client={c}>
      <MemoryRouter>
        <main id="main" tabIndex={-1}>
          <Suspense fallback="Loading">{ui}</Suspense>
        </main>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
afterEach(() => {
  zoneMapMock.impl = () => null;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
it.each<[AlertStatus, string[], string | null]>([
  ['NEW', ['Acknowledge', 'Respond', 'Resolve'], 'Acknowledge'],
  ['ACKNOWLEDGED', ['Respond', 'Resolve'], 'Respond'],
  ['RESPONDING', ['Resolve'], 'Resolve'],
  ['RESOLVED', [], null],
  ['AUTO_CLEARED', [], null],
])(
  'shows only legal actions and primary styling for %s',
  (status, buttons, primaryName) => {
    mount(
      <AlertCard
        alert={{ ...alert, status, condition_active: false }}
        choose={() => {}}
      />,
    );
    const renderedButtons = screen.queryAllByRole('button');
    expect(renderedButtons.map((b) => b.textContent)).toEqual(buttons);
    if (primaryName) {
      expect(screen.getByRole('button', { name: primaryName })).toHaveAttribute(
        'data-variant',
        'default',
      );
      for (const secondaryName of buttons.filter((b) => b !== primaryName)) {
        expect(
          screen.getByRole('button', { name: secondaryName }),
        ).toHaveAttribute('data-variant', 'outline');
      }
    }
    expect(!!screen.queryByText('Condition cleared - awaiting review')).toBe(
      status === 'NEW',
    );
  },
);
it('names feed loss, restoration and re-raise events', () => {
  const events = ['FEED_LOST', 'FEED_RESTORED', 'CREATED'].map((type, id) => ({
    type,
    id,
    alert_id: 12,
    actor: null,
    created_at: alert.created_at,
    data: { reason: 'STILL_ACTIVE_AFTER_RESOLVE' },
  })) as AlertEvent[];
  mount(<Timeline events={events} />);
  for (const title of [
    'Camera feed lost',
    'Camera feed restored',
    'Raised again: still over the limit',
  ])
    expect(screen.getByText(title)).toBeVisible();
});
it('deduplicates events and moves resolved rows out of active results', () => {
  const c = client(),
    all = k.alerts({ ...active, active: false });
  const fresh = { ...alert, id: 99 };
  updateAlert(c, fresh);
  updateAlert(c, fresh);
  updateAlert(c, { ...fresh, status: 'RESOLVED' });
  expect(c.getQueryData<ApiList<Alert>>(k.alerts(active))?.data).toEqual([
    alert,
  ]);
  const history = c.getQueryData<ApiList<Alert>>(all)!;
  expect(history.data.filter((a) => a.id === 99)).toMatchObject([
    { status: 'RESOLVED' },
  ]);
  expect(history.pagination.total).toBe(2);
  expect(c.getQueryData(k.alertDetail(99))).toMatchObject({
    status: 'RESOLVED',
  });
});
it('keeps a cold zone list stale until its full snapshot arrives', () => {
  const c = new QueryClient();
  updatePoliceZone(c, zone);
  expect(c.getQueryData(k.zones.list)).toEqual([zone]);
  expect(c.getQueryState(k.zones.list)?.dataUpdatedAt).toBe(0);
});
it('bounds the live series and updates source status in both zone caches', () => {
  const c = client();
  useSeries.setState({ zones: {} });
  for (let i = 0; i < 302; i++)
    updatePoliceZone(c, {
      ...zone,
      count: i,
      live_updated_at: new Date(i * 1000).toISOString(),
    });
  const points = useSeries.getState().zones[zone.id]!;
  expect(points.length).toBe(300);
  expect(points[0]?.count).toBe(2);
  expect(points.at(-1)?.count).toBe(301);
  updateSource(c, {
    zone_id: zone.id,
    source_id: zone.sources[0]!.id,
    status: 'OFFLINE',
    last_frame_at: null,
  });
  for (const z of [
    c.getQueryData<ZoneState[]>(k.zones.list)![0],
    c.getQueryData<ZoneState>(k.zones.detail(zone.id)),
  ])
    expect(z?.sources[0]?.status).toBe('OFFLINE');
});
it.each([
  ['dashboard', <Dashboard />],
  ['queue', <Queue />],
] as const)('passes axe on the police %s', async (_name, ui) => {
  const view = mount(ui);
  expect(
    (
      await axe(view.container, {
        rules: { 'color-contrast': { enabled: false } },
      })
    ).violations,
  ).toEqual([]);
});
it('operates tabs and dialog by keyboard and rolls back an optimistic acknowledgement on conflict', async () => {
  const c = client(),
    user = userEvent.setup();
  let finish!: (r: Response) => void;
  const fetcher = vi.fn(async (_url: string, opts: RequestInit) =>
    opts.method === 'POST'
      ? new Promise<Response>((resolve) => {
          finish = resolve;
        })
      : Response.json(page([alert])),
  );
  vi.stubGlobal('fetch', fetcher);
  const error = vi.spyOn(toast, 'error');
  mount(<Queue />, c);
  await user.tab();
  expect(screen.getByRole('tab', { name: 'Active' })).toHaveFocus();
  await user.keyboard('{ArrowRight}');
  await waitFor(() =>
    expect(screen.getByRole('tab', { name: 'All' })).toHaveAttribute(
      'aria-selected',
      'true',
    ),
  );
  const button = within(screen.getByRole('table')).getByRole('button', {
    name: 'Acknowledge',
  });
  for (let i = 0; i < 30 && document.activeElement !== button; i++)
    await user.tab();
  expect(button).toHaveFocus();
  await user.keyboard('{Enter}');
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByRole('textbox')).toHaveFocus();
  await user.keyboard('Checking{Tab}{Tab}{Enter}');
  const key = k.alerts({ ...active, active: false });
  await waitFor(() =>
    expect(c.getQueryData<ApiList<Alert>>(key)?.data[0]?.status).toBe(
      'ACKNOWLEDGED',
    ),
  );
  await act(async () =>
    finish(
      Response.json(
        { error: { code: 'INVALID_TRANSITION', message: 'Conflict' } },
        { status: 409 },
      ),
    ),
  );
  await waitFor(() =>
    expect(error).toHaveBeenCalledWith(
      'Someone already updated this alert',
      expect.objectContaining({ id: expect.anything() }),
    ),
  );
  expect(c.getQueryData<ApiList<Alert>>(key)?.data[0]?.status).toBe('NEW');
  expect(
    fetcher.mock.calls.some(
      ([url, opts]) => url.includes('/alerts?') && opts.method !== 'POST',
    ),
  ).toBe(true);
});

it('shows removable active filter chips, filtered empty state, reset filters button, and polite live arrival indicator on Queue', async () => {
  const c = client();
  const user = userEvent.setup();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url.includes('status=RESPONDING')) {
        return Response.json(page([]));
      }
      return Response.json(page([alert]));
    }),
  );

  mount(<Queue />, c);
  expect(screen.getByRole('table')).toBeInTheDocument();

  // New active alert pushed via realtime cache update triggers polite aria-live announcement immediately.
  act(() => {
    updateAlert(c, { ...alert, id: 77, zone_name: 'East Exit' }, false);
  });
  const polite = await screen.findByText(
    'New active alert arrived: East Exit · #77',
  );
  expect(polite).toBeVisible();
  expect(polite.closest('[aria-live="polite"]')).not.toBeNull();
  expect(
    within(screen.getByRole('table')).getByRole('link', {
      name: 'East Exit · #77',
    }),
  ).toBeVisible();

  // Filter to RESPONDING -> shows active filter chip + contextual filtered EmptyState + Reset filters.
  await user.selectOptions(screen.getByLabelText('Status'), 'RESPONDING');
  expect(
    await screen.findByText('No alerts match these filters'),
  ).toBeVisible();
  expect(
    screen.getByRole('button', { name: 'Remove Status filter: Responding' }),
  ).toBeVisible();

  const resetButtons = screen.getAllByRole('button', { name: 'Reset filters' });
  expect(resetButtons.length).toBe(2);
  await user.click(resetButtons[0]!);

  expect(screen.getByLabelText('Status')).toHaveValue('');
  expect(
    screen.queryByRole('button', { name: /Remove Status filter/ }),
  ).toBeNull();
  expect(await screen.findByRole('table')).toBeVisible();
});

it('renders Dashboard hierarchy, threshold meters without fabricated capacity, mode-specific dominant metric, and source coverage states', async () => {
  const countZone: ZoneState = {
    ...zonesList[0]!,
    mode: 'COUNT',
    level: 'WARNING',
    trend: 'RISING',
    count: 4,
    density: 0.1,
    warning_count: 3,
    critical_count: 5,
    live_updated_at: new Date().toISOString(),
    sources: [
      { ...zonesList[0]!.sources[0]!, is_active: true, status: 'OFFLINE' },
    ],
  };
  const densityZone: ZoneState = {
    ...zonesList[2]!,
    mode: 'DENSITY',
    level: 'SAFE',
    trend: 'STEADY',
    count: 14,
    density: 1.8,
    warning_density: 3,
    critical_density: 4,
    live_updated_at: new Date().toISOString(),
    sources: [
      { ...zonesList[2]!.sources[0]!, is_active: true, status: 'ONLINE' },
      {
        ...zonesList[2]!.sources[0]!,
        id: 32,
        name: 'Exit Lane cam 2',
        is_active: true,
        status: 'OFFLINE',
      },
    ],
  };
  const unconfiguredZone: ZoneState = {
    ...zonesList[1]!,
    mode: 'COUNT',
    level: 'NO_DATA',
    count: null,
    density: null,
    live_updated_at: null,
    sources: [],
  };

  const c = client();
  c.setQueryData(k.zones.list, [countZone, densityZone, unconfiguredZone]);
  mount(<Dashboard />, c);

  // Hierarchy order: Active alerts -> Venue live map -> Zones -> Source health.
  const headings = screen
    .getAllByRole('heading', { level: 2 })
    .map((h) => h.textContent);
  expect(headings[0]).toContain('Active alerts');
  expect(headings[1]).toBe('Venue live map');
  expect(headings[2]).toBe('Zones');
  expect(headings[3]).toBe('Source health');

  // COUNT zone: dominant smoothed count, Meter max = Math.max(5*1.25, 4*1.1, 1) = 6.25, all sources offline.
  const countCard = screen
    .getByRole('heading', { name: countZone.name })
    .closest('article')!;
  expect(within(countCard).getByText('4')).toBeVisible();
  expect(within(countCard).getByText('people (smoothed)')).toBeVisible();
  const countMeter = within(countCard).getByRole('meter');
  expect(countMeter).toHaveAttribute('aria-valuenow', '4');
  expect(countMeter).toHaveAttribute('aria-valuemax', '6.25');
  expect(countMeter).toHaveAttribute('data-low', '3');
  expect(countMeter).toHaveAttribute('data-high', '5');
  expect(
    within(countCard).getByText('All sources offline (0/1 online)'),
  ).toBeVisible();

  // DENSITY zone: dominant density, Meter max = Math.max(4*1.25, 1.8*1.1, 1) = 5, 1/2 online.
  const densityCard = screen
    .getByRole('heading', { name: densityZone.name })
    .closest('article')!;
  expect(
    within(densityCard).getByLabelText('1.8 people per square metre'),
  ).toBeVisible();
  expect(within(densityCard).getByText('Smoothed count: 14')).toBeVisible();
  const densityMeter = within(densityCard).getByRole('meter');
  expect(densityMeter).toHaveAttribute('aria-valuenow', '1.8');
  expect(densityMeter).toHaveAttribute('aria-valuemax', '5');
  expect(within(densityCard).getByText('1/2 sources online')).toBeVisible();

  // NO_DATA unconfigured zone: No sources configured, no fabricated percentage.
  const unconfiguredCard = screen
    .getByRole('heading', { name: unconfiguredZone.name })
    .closest('article')!;
  expect(
    within(unconfiguredCard).getByText('No sources configured'),
  ).toBeVisible();
  expect(within(unconfiguredCard).getByText('No live data yet')).toBeVisible();
  expect(within(unconfiguredCard).getByRole('meter')).toHaveAttribute(
    'aria-valuetext',
    'No live data',
  );
  expect(unconfiguredCard.textContent).not.toMatch(/%\s*(full|capacity)/i);
});

it('renders accessible zone links inside PoliceMap ErrorBoundary fallback', async () => {
  zoneMapMock.impl = () => {
    throw new Error('WebGL unavailable');
  };
  vi.spyOn(console, 'error').mockImplementation(() => {});
  mount(<PoliceMap zones={[zone]} select={() => {}} />);
  expect(await screen.findByText('Map unavailable')).toBeVisible();
  expect(
    screen.getByRole('link', { name: new RegExp(zone.name) }),
  ).toHaveAttribute('href', `/police/zones/${zone.id}`);

  mount(<PoliceMap zones={[]} select={() => {}} />);
  expect(screen.getByText('No zones to map')).toBeVisible();
});

it('renders AlertDetail definition list, CopyButton feedback, and Radix Collapsible long notes', async () => {
  const user = userEvent.setup();
  const writeText = vi.fn(async () => {});
  Object.defineProperty(globalThis.navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  });

  const longResolution =
    'A'.repeat(150) + ' final crowd dispersion confirmed by gate stewards.';
  const longEventNote =
    'B'.repeat(130) + ' escalated patrol positioned at north barricade.';

  const richDetail: AlertDetail = {
    ...alertDetail,
    resolution_note: longResolution,
    events: [
      ...alertDetail.events,
      {
        id: 99,
        alert_id: alertDetail.id,
        type: 'NOTE',
        actor: { id: 2, name: 'Inspector Asha Rao' },
        data: { note: longEventNote },
        created_at: '2026-11-24T10:18:00Z',
      },
    ],
  };

  const c = client();
  c.setQueryData(k.alertDetail(12), richDetail);
  c.setQueryData(k.zones.detail(richDetail.zone_id), zonesList[1]!);

  const view = render(
    <QueryClientProvider client={c}>
      <MotionConfig reducedMotion="user">
        <LazyMotion features={domAnimation}>
          <MemoryRouter initialEntries={['/police/alerts/12']}>
            <Routes>
              <Route
                path="/police/alerts/:id"
                element={
                  <main id="main" tabIndex={-1}>
                    <Suspense fallback="Loading">
                      <Detail />
                    </Suspense>
                  </main>
                }
              />
            </Routes>
          </MemoryRouter>
        </LazyMotion>
      </MotionConfig>
    </QueryClientProvider>,
  );

  expect(
    await screen.findByRole('heading', {
      name: `${richDetail.zone_name} · Alert #12`,
      level: 1,
    }),
  ).toBeVisible();

  // CopyButton copies #12 and shows "Copied" feedback.
  const copyBtn = screen.getByRole('button', {
    name: 'Copy alert reference #12',
  });
  await user.click(copyBtn);
  expect(writeText).toHaveBeenCalledWith('#12');
  expect(copyBtn).toHaveAttribute('data-status', 'success');
  await waitFor(() => expect(screen.getByText('Copied')).toBeVisible());

  // Summary definition list renders dt/dd terms.
  expect(screen.getByText('Peak level').tagName).toBe('DT');
  expect(screen.getByText('Peak density').tagName).toBe('DT');
  expect(screen.getByText('Resolution note').tagName).toBe('DT');

  // Long resolution note & long timeline note are collapsed behind "Show full note" triggers.
  const expandTriggers = screen.getAllByRole('button', {
    name: 'Show full note',
  });
  expect(expandTriggers).toHaveLength(2);
  expect(
    screen.queryByText(/final crowd dispersion confirmed/),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByText(/escalated patrol positioned/),
  ).not.toBeInTheDocument();

  await user.click(expandTriggers[0]!);
  expect(screen.getByText(/final crowd dispersion confirmed/)).toBeVisible();

  await user.click(expandTriggers[1]!);
  expect(screen.getByText(/escalated patrol positioned/)).toBeVisible();
  expect(screen.getByText('Actor: Inspector Asha Rao')).toBeVisible();

  // Vertical timeline uses semantic <ol> and li.timeline-item.
  expect(view.container.querySelectorAll('ol > li.timeline-item')).toHaveLength(
    richDetail.events.length,
  );

  expect(
    (
      await axe(view.container, {
        rules: { 'color-contrast': { enabled: false } },
      })
    ).violations,
  ).toEqual([]);
});

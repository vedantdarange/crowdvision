import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { MemoryRouter } from 'react-router';
import { toast } from 'sonner';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { Component as Users } from '@/features/admin/Users';
import { Component as Settings } from '@/features/admin/Settings';
import { Component as Analytics, duration } from '@/features/admin/Analytics';
import { Component as Audit } from '@/features/admin/Audit';
import { downloadAlerts } from '@/features/admin/managementApi';
import { useSession } from '@/features/auth';
import users from '../../contract/examples/users_list.json';
import settings from '../../contract/examples/settings.json';
import analytics from '../../contract/examples/analytics_summary.json';
import audit from '../../contract/examples/audit_logs_list.json';

const emptySummary = {
  ...analytics,
  alerts_by_zone: [],
  peak_hours: [],
  reports_by_status: { PENDING: 0, VERIFIED: 0, DISMISSED: 0 },
};

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  useSession.setState({
    user: { ...users.data[0]!, role: 'admin' },
    tokens: { access_token: 'access', refresh_token: 'refresh' },
  });
  fetchMock.mockReset().mockImplementation(async (url, options) => {
    const path = String(url).split('?')[0] ?? '';
    if (path.endsWith('/users')) return Response.json(users);
    if (path.endsWith('/settings'))
      return Response.json({
        data: { ...settings, ...JSON.parse(String(options?.body ?? '{}')) },
      });
    if (path.endsWith('/summary')) return Response.json({ data: emptySummary });
    if (path.endsWith('/audit-logs')) return Response.json(audit);
    throw Error(path);
  });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useSession.setState({ user: null, tokens: null });
});

function mount(Page: typeof Users) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MotionConfig reducedMotion="user">
        <LazyMotion features={domAnimation}>
          <MemoryRouter>
            <main>
              <Page />
            </main>
          </MemoryRouter>
        </LazyMotion>
      </MotionConfig>
    </QueryClientProvider>,
  );
}

it('protects the signed-in administrator and reports a server conflict', async () => {
  mount(Users);
  expect(await screen.findByLabelText('Role for Admin Meera')).toBeDisabled();
  expect(
    screen.getByRole('button', { name: 'Disable Admin Meera' }),
  ).toBeDisabled();
  fetchMock.mockResolvedValueOnce(
    Response.json(
      {
        error: {
          code: 'CONFLICT',
          message: 'This account cannot be disabled.',
        },
      },
      { status: 409 },
    ),
  );
  await userEvent.click(
    screen.getByRole('button', { name: 'Disable Inspector Arjun' }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'This account cannot be disabled.',
  );
});

it('keeps a duplicate account form open with an email-specific error', async () => {
  mount(Users);
  await screen.findByLabelText('Role for Admin Meera');
  fireEvent.change(screen.getByLabelText('Name', { exact: true }), {
    target: { value: 'Officer' },
  });
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'officer@example.org' },
  });
  fireEvent.change(screen.getByLabelText(/Temporary password/), {
    target: { value: 'local-demo-123' },
  });
  fetchMock.mockResolvedValueOnce(
    Response.json(
      { error: { code: 'CONFLICT', message: 'Email is already registered.' } },
      { status: 409 },
    ),
  );
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
  expect(
    await screen.findByText('An account already uses this email.'),
  ).toBeVisible();
  expect(screen.getAllByRole('alert')).toHaveLength(1);
  expect(screen.getByLabelText('Name', { exact: true })).toHaveValue('Officer');
});

it('confirms role changes with focus restoration, toggles password visibility, and resets directory filters without unmounting CreateUser', async () => {
  const loadingSpy = vi.spyOn(toast, 'loading');
  const successSpy = vi.spyOn(toast, 'success');

  fetchMock.mockImplementation(async (url, options) => {
    const rawUrl = String(url);
    const [path, qs = ''] = rawUrl.split('?');
    if (path?.endsWith('/users/2') && options?.method === 'PATCH') {
      const patch = JSON.parse(String(options.body)) as { role?: string };
      return Response.json({
        data: { ...users.data[1]!, role: patch.role ?? 'admin' },
      });
    }
    if (path?.endsWith('/users')) {
      const q = new URLSearchParams(qs).get('q') ?? '';
      if (q.includes('zz-none')) {
        return Response.json({
          data: [],
          pagination: { total: 0, page: 1, limit: 20, total_pages: 0 },
        });
      }
      return Response.json(users);
    }
    throw Error(rawUrl);
  });

  mount(Users);
  const roleSelect = await screen.findByLabelText(
    'Role for Inspector Asha Rao',
  );

  // Password visibility toggle
  const passwordInput = screen.getByLabelText(/Temporary password/);
  expect(passwordInput).toHaveAttribute('type', 'password');
  await userEvent.click(screen.getByRole('button', { name: 'Show password' }));
  expect(passwordInput).toHaveAttribute('type', 'text');
  await userEvent.click(screen.getByRole('button', { name: 'Hide password' }));
  expect(passwordInput).toHaveAttribute('type', 'password');

  // Keep draft in CreateUser while filtering later
  await userEvent.type(
    screen.getByLabelText('Name', { exact: true }),
    'Draft Officer',
  );

  // Cancel role change restores focus and sends no PATCH
  await userEvent.selectOptions(roleSelect, 'admin');
  const dialog = await screen.findByRole('dialog');
  expect(dialog).toHaveTextContent('Confirm role change');
  expect(dialog).toHaveTextContent('Inspector Asha Rao');
  expect(dialog).toHaveTextContent('Police');
  expect(dialog).toHaveTextContent('Admin');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(roleSelect).toHaveFocus();
  expect(roleSelect).toHaveValue('police');
  expect(
    fetchMock.mock.calls.filter(([, o]) => o?.method === 'PATCH'),
  ).toHaveLength(0);

  // Confirm role change sends PATCH and updates toast
  await userEvent.selectOptions(roleSelect, 'admin');
  await userEvent.click(
    await screen.findByRole('button', { name: 'Confirm role change' }),
  );
  await waitFor(() =>
    expect(
      fetchMock.mock.calls.some(
        ([u, o]) =>
          String(u).endsWith('/users/2') &&
          o?.method === 'PATCH' &&
          String(o.body) === JSON.stringify({ role: 'admin' }),
      ),
    ).toBe(true),
  );
  expect(loadingSpy).toHaveBeenCalledWith('Updating account…');
  expect(successSpy).toHaveBeenCalledWith(
    'Account updated.',
    expect.any(Object),
  );

  // Empty filter state keeps CreateUser mounted and resets cleanly
  await userEvent.type(
    screen.getByLabelText('Search name or email'),
    'zz-none',
  );
  const resetBtn = await screen.findByRole('button', { name: 'Reset filters' });
  expect(screen.getByLabelText('Name', { exact: true })).toHaveValue(
    'Draft Officer',
  );
  expect(screen.getByText('Page 1 of 1 · 0 total')).toBeVisible();

  await userEvent.click(resetBtn);
  expect(await screen.findByText('Inspector Asha Rao')).toBeVisible();
  expect(screen.getByText('Page 1 of 1 · 4 total')).toBeVisible();
});

it('patches only changed numeric settings, and saves help separately', async () => {
  mount(Settings);
  const delay = await screen.findByLabelText('Re-raise delay (s)');
  expect(delay).toHaveAttribute('min', '10');
  expect(delay).toHaveAttribute('max', '600');
  fireEvent.change(delay, { target: { value: '70' } });
  await userEvent.click(screen.getByRole('button', { name: 'Save settings' }));
  const bodies = () =>
    fetchMock.mock.calls
      .filter(([, o]) => o?.method === 'PATCH')
      .map(([, o]) => JSON.parse(String(o?.body)));
  await waitFor(() => expect(bodies()).toEqual([{ reraise_after_s: 70 }]));
  await userEvent.click(
    screen.getByRole('button', { name: 'Add emergency number' }),
  );
  fireEvent.change(screen.getAllByLabelText('Label').at(-1)!, {
    target: { value: 'Desk' },
  });
  fireEvent.change(screen.getAllByLabelText('Phone number').at(-1)!, {
    target: { value: '123' },
  });
  await userEvent.click(
    screen.getByRole('button', { name: 'Save help information' }),
  );
  await waitFor(() =>
    expect(bodies()[1]).toEqual({
      help_info: {
        ...settings.help_info,
        emergency_numbers: [
          ...settings.help_info.emergency_numbers,
          { label: 'Desk', number: '123' },
        ],
      },
    }),
  );
});

it('supports Settings section navigation, dirty-state discard, and HelpEditor inline & collapsed error visibility', async () => {
  mount(Settings);
  const delay = await screen.findByLabelText('Re-raise delay (s)');

  // Section nav buttons exist
  const nav = screen.getByRole('navigation', { name: 'Settings sections' });
  expect(within(nav).getByRole('button', { name: /Detection/ })).toBeVisible();
  expect(within(nav).getByRole('button', { name: /Alerting/ })).toBeVisible();
  expect(within(nav).getByRole('button', { name: /Defaults/ })).toBeVisible();
  expect(
    within(nav).getByRole('button', { name: /Public help information/ }),
  ).toBeVisible();

  // Dirty-state save bar & Discard reset
  const saveBtn = screen.getByRole('button', { name: 'Save settings' });
  const discardBtn = screen.getByRole('button', { name: 'Discard' });
  expect(saveBtn).toBeDisabled();
  expect(discardBtn).toBeDisabled();

  fireEvent.change(delay, { target: { value: '95' } });
  expect(saveBtn).toBeEnabled();
  expect(discardBtn).toBeEnabled();
  expect(screen.getByText(/unsaved threshold or capture/i)).toBeVisible();

  await userEvent.click(discardBtn);
  expect(delay).toHaveValue(settings.reraise_after_s);
  expect(saveBtn).toBeDisabled();

  // HelpEditor: enter invalid latitude (> 90) in Medical points, collapse section, then submit
  const latInput = screen.getAllByLabelText('Latitude')[0]!;
  fireEvent.change(latInput, { target: { value: '120' } });
  await userEvent.click(
    screen.getByRole('button', { name: /Medical points/i }),
  );
  expect(screen.queryAllByLabelText('Latitude')).toHaveLength(1); // Only Exits remains expanded

  await userEvent.click(
    screen.getByRole('button', { name: 'Save help information' }),
  );

  // Auto-expands Medical points, marks invalid input, shows inline & summary alerts, and skips PATCH
  await waitFor(() =>
    expect(screen.getAllByLabelText('Latitude')[0]).toHaveAttribute(
      'aria-invalid',
      'true',
    ),
  );
  expect(
    screen.getByText(/Review public help entries before saving/i),
  ).toBeVisible();
  expect(screen.getAllByRole('alert').length).toBeGreaterThanOrEqual(2);
  expect(
    fetchMock.mock.calls.filter(([, o]) => o?.method === 'PATCH'),
  ).toHaveLength(0);
});

it.each([
  [null, 'No data'],
  [0, '0:00'],
  [8, '0:08'],
  [59.8, '1:00'],
  [121, '2:01'],
] as const)('formats %s seconds', (value, expected) =>
  expect(duration(value)).toBe(expected),
);

it('explains empty analytics sections', async () => {
  const immediate = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation(async (...args) => {
    await new Promise((resolve) => setTimeout(resolve, 20));
    return immediate(...args);
  });
  mount(Analytics);
  expect(await screen.findByText(/No alerts in this range/)).toBeVisible();
  expect(screen.getByText(/No reports in this range/)).toBeVisible();
  expect(screen.getByText(/No density readings/)).toBeVisible();
  expect(screen.getAllByText('No data')).toHaveLength(2);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it('renders populated Analytics KPIs, labeled horizontal status bars, peak hours, and CSV toast feedback', async () => {
  const loadingSpy = vi.spyOn(toast, 'loading');
  const successSpy = vi.spyOn(toast, 'success');

  const populatedSummary = {
    ...analytics,
    avg_ack_seconds: 95,
    avg_resolve_seconds: 210,
    reports_by_status: { PENDING: 3, VERIFIED: 1, DISMISSED: 0 },
  };

  let resolveCsv!: (res: Response) => void;
  fetchMock.mockImplementation(async (url) => {
    const path = String(url).split('?')[0] ?? '';
    if (path.endsWith('/summary')) {
      return Response.json({ data: populatedSummary });
    }
    if (path.endsWith('/alerts.csv')) {
      return new Promise<Response>((resolve) => {
        resolveCsv = resolve;
      });
    }
    throw Error(path);
  });

  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = vi.fn(() => 'blob:csv');
      static revokeObjectURL = vi.fn();
    },
  );
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

  mount(Analytics);
  expect(await screen.findByText('1:35')).toBeVisible();
  expect(screen.getByText('3:30')).toBeVisible();
  expect(screen.getAllByText('m:ss')).toHaveLength(2);
  expect(screen.getByText('Warning 0 · Critical 1')).toBeVisible();
  expect(screen.getByText('15:00 IST')).toBeVisible();
  expect(screen.getByText('0.2 people/m²')).toBeVisible();

  const statusList = screen.getByRole('list', { name: 'Reports by status' });
  expect(within(statusList).getByText('Pending')).toBeVisible();
  expect(within(statusList).getByText('3')).toBeVisible();
  expect(within(statusList).getByText('Verified')).toBeVisible();
  expect(within(statusList).getByText('1')).toBeVisible();
  expect(within(statusList).getByText('Dismissed')).toBeVisible();
  expect(within(statusList).getByText('0')).toBeVisible();

  const downloadBtn = screen.getByRole('button', {
    name: 'Download alerts CSV',
  });
  await userEvent.click(downloadBtn);
  expect(loadingSpy).toHaveBeenCalledWith('Preparing alerts CSV…');
  expect(
    screen.getByRole('button', { name: /Downloading CSV/i }),
  ).toBeDisabled();

  resolveCsv(
    new Response('id,zone', { headers: { 'Content-Type': 'text/csv' } }),
  );
  await waitFor(() =>
    expect(successSpy).toHaveBeenCalledWith(
      'Downloaded alerts.csv.',
      expect.any(Object),
    ),
  );
});

it('downloads the selected CSV as a Blob using the session bearer', async () => {
  fetchMock.mockResolvedValueOnce(
    new Response('id,zone', { headers: { 'Content-Type': 'text/csv' } }),
  );
  const make = vi.fn(() => 'blob:csv');
  const revoke = vi.fn();
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = make;
      static revokeObjectURL = revoke;
    },
  );
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, 'click')
    .mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe('alerts.csv');
      expect(this.href).toBe('blob:csv');
    });
  await downloadAlerts({ from: analytics.from, to: analytics.to });
  const [url, init] = fetchMock.mock.calls[0]!;
  expect(String(url)).toContain('/analytics/export/alerts.csv?from=');
  expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer access');
  expect(make.mock.calls[0]).toEqual([
    expect.objectContaining({ type: 'text/csv' }),
  ]);
  expect(click).toHaveBeenCalledOnce();
});

it('renders readable Audit labels, entity links, copy feedback, actor filter, and structured details with Raw JSON toggle', async () => {
  const writeText = vi.fn(async () => {});
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  });

  const richAudit = {
    data: [
      {
        ...audit.data[0]!,
        id: 2,
        action: 'SETTINGS_UPDATED',
        entity_type: 'alert',
        entity_id: 11,
        data: { reraise_after_s: 90, reason: 'Manual override' },
      },
    ],
    pagination: { total: 1, page: 1, limit: 20, total_pages: 1 },
  };

  fetchMock.mockImplementation(async (url) => {
    const raw = String(url);
    if (raw.includes('action=ZONE_DELETED')) {
      return Response.json({
        data: [],
        pagination: { total: 0, page: 1, limit: 20, total_pages: 0 },
      });
    }
    return Response.json(richAudit);
  });

  const { container } = mount(Audit);
  const table = await screen.findByRole('table');

  // Filter select displays readable labels
  const actionSelect = screen.getByLabelText('Action');
  expect(within(actionSelect).getByText('Alert resolved')).toBeInTheDocument();
  expect(
    within(actionSelect).getByText('Settings updated'),
  ).toBeInTheDocument();

  // Desktop table and mobile cards both render readable action & entity link
  expect(within(table).getByText('Settings updated')).toBeVisible();
  const entityLink = within(table).getByRole('link', { name: 'Alert #11' });
  expect(entityLink).toHaveAttribute('href', '/police/alerts/11');
  expect(container.querySelector('.queue-cards')?.textContent).toMatch(
    /Settings updated/,
  );

  // Copy feedback
  const copyBtn = within(table).getByRole('button', {
    name: 'Copy entity alert #11',
  });
  await userEvent.click(copyBtn);
  expect(writeText).toHaveBeenCalledWith('alert #11');
  expect(copyBtn).toHaveAttribute('data-status', 'success');
  await waitFor(() => expect(within(table).getByText('Copied')).toBeVisible());

  // Collapsible structured details & Raw JSON toggle
  await userEvent.click(
    within(table).getByRole('button', { name: 'View details' }),
  );
  expect(within(table).getByText('Reraise after s')).toBeVisible();
  expect(within(table).getByText('90')).toBeVisible();
  expect(within(table).getByText('Manual override')).toBeVisible();

  const rawToggle = within(table).getByRole('button', { name: 'Raw JSON' });
  expect(rawToggle).toHaveAttribute('aria-pressed', 'false');
  await userEvent.click(rawToggle);
  expect(rawToggle).toHaveAttribute('aria-pressed', 'true');
  expect(within(table).getByText(/"reraise_after_s": 90/)).toBeVisible();

  // Actor quick-filter
  const actorFilterBtn = within(table).getByRole('button', {
    name: 'Filter by Inspector Asha Rao',
  });
  await userEvent.click(actorFilterBtn);
  await waitFor(() =>
    expect(
      fetchMock.mock.calls.some(([u]) => String(u).includes('actor_id=2')),
    ).toBe(true),
  );

  // Filtered empty state + Reset filters
  await userEvent.selectOptions(actionSelect, 'ZONE_DELETED');
  const resetBtn = await screen.findByRole('button', { name: 'Reset filters' });
  await userEvent.click(resetBtn);
  expect(await screen.findByRole('table')).toBeVisible();
});

it.each([
  [Users, 'Disable Admin Meera'],
  [Settings, 'Save settings'],
  [Analytics, 'Download alerts CSV'],
  [Audit, 'View details'],
] as const)(
  'checks the populated management page for accessibility (%s)',
  async (Page, control) => {
    const { container } = mount(Page);
    if (Page === Audit)
      await screen.findByRole('cell', { name: 'Alert resolved' });
    else await screen.findByRole('button', { name: control });
    const result = await axe(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(result.violations.map((v) => v.id)).toEqual([]);
  },
);

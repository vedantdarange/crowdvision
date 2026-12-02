import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Report } from '@contract/types';
import reportsListFixture from '../../contract/examples/reports_list.json';
import userFixture from '../../contract/examples/user.json';
import zonesFixture from '../../contract/examples/zones.json';
import { useSession } from '@/features/auth';
import { ReportReviewPage } from '@/features/reports';

const toastMock = vi.hoisted(() =>
  Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
  }),
);
vi.mock('sonner', () => ({ toast: toastMock }));
vi.mock('@/features/reports/ReportPinMap', () => ({
  default: ({ report }: { report: Report }) => (
    <div data-testid="pin-map-stub">Pin #{report.id}</div>
  ),
}));

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
}

describe('ReportReviewPage Phase 6 enhancements', () => {
  beforeEach(() => {
    toastMock.mockClear();
    toastMock.success.mockClear();
    toastMock.error.mockClear();
    useSession.setState({
      user: { ...userFixture, id: 2, name: 'Inspector Asha', role: 'police' },
      tokens: { access_token: 'pol-tok', refresh_token: 'pol-ref' },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    useSession.setState({ user: null, tokens: null });
  });

  it('keeps cards in place without reordering during active review, updates detail panel, opens mobile sheet, and resets filter chips', async () => {
    const reports = reportsListFixture.data as Report[];
    const pendingFirst: Report = {
      ...reports[0]!,
      id: 45,
      kind: 'SOS',
      status: 'PENDING',
      created_at: '2026-11-24T10:16:00Z',
    };
    const pendingSecond: Report = {
      ...reports[1]!,
      id: 46,
      kind: 'CROWD',
      status: 'PENDING',
      created_at: '2026-11-24T10:15:30Z',
    };
    let serverReports: Report[] = [pendingFirst, pendingSecond];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes('/zones')) {
        return new Response(JSON.stringify(zonesFixture), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/reports/45') && init?.method === 'PATCH') {
        const updated: Report = {
          ...pendingFirst,
          status: 'VERIFIED',
          reviewed_at: '2026-11-28T14:35:00Z',
        };
        serverReports = serverReports.map((r) => (r.id === 45 ? updated : r));
        return new Response(JSON.stringify({ data: updated }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const parsed = new URL(url, 'http://localhost');
      const kind = parsed.searchParams.get('kind');
      const filtered = kind
        ? serverReports.filter((r) => r.kind === kind)
        : serverReports;
      return new Response(
        JSON.stringify({
          data: filtered,
          pagination: {
            total: filtered.length,
            page: 1,
            limit: 20,
            total_pages: 1,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    const client = makeQueryClient();
    const router = createMemoryRouter(
      [
        {
          path: '/police/reports',
          element: (
            <main>
              <ReportReviewPage />
            </main>
          ),
        },
      ],
      { initialEntries: ['/police/reports'] },
    );

    render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    const items = await screen.findAllByRole('listitem');
    expect(items.map((el) => el.getAttribute('data-report-id'))).toEqual([
      '45',
      '46',
    ]);

    // Selecting "Pin on map" on report #46 updates the coordinated detail panel.
    await userEvent.click(
      within(items[1]!).getByRole('button', { name: /Pin on map/i }),
    );
    const detailAside = screen.getByRole('complementary', {
      name: 'Selected report details',
    });
    expect(
      within(detailAside).getByRole('heading', { name: 'Report #46' }),
    ).toBeVisible();

    // Verify first item #45 -> stays in position 0 (order paused during review).
    await userEvent.click(
      within(items[0]!).getByRole('button', { name: 'Verify' }),
    );
    await userEvent.click(
      screen.getByRole('button', { name: /Confirm verify/i }),
    );
    await waitFor(() =>
      expect(within(items[0]!).getByText('Verified')).toBeInTheDocument(),
    );
    const afterReview = screen.getAllByRole('listitem');
    expect(afterReview.map((el) => el.getAttribute('data-report-id'))).toEqual([
      '45',
      '46',
    ]);
    expect(
      screen.getByText(/Order paused during review so cards stay in place/i),
    ).toBeVisible();

    // Explicit re-sort moves pending #46 back to first.
    await userEvent.click(
      screen.getByRole('button', { name: /Re-sort pending first/i }),
    );
    await waitFor(() => {
      expect(
        screen
          .getAllByRole('listitem')
          .map((el) => el.getAttribute('data-report-id')),
      ).toEqual(['46', '45']);
    });

    // Mobile "Inspect report" opens dialog sheet.
    const user = userEvent.setup();
    await user.click(
      within(screen.getAllByRole('listitem')[0]!).getByRole('button', {
        name: /Inspect report/i,
      }),
    );
    expect(
      await screen.findByRole('heading', { name: /Report #46 details/i }),
    ).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: /Report #46 details/i }),
      ).toBeNull();
    });

    // Filter chips & Reset filters.
    await user.selectOptions(screen.getByLabelText('Kind'), 'SOS');
    expect(
      await screen.findByRole('button', { name: /Remove kind filter SOS/i }),
    ).toBeVisible();
    await userEvent.click(
      screen.getByRole('button', { name: /Reset filters/i }),
    );
    await waitFor(() => {
      expect(
        screen.queryByRole('region', { name: 'Active filters' }),
      ).toBeNull();
    });
  });
});

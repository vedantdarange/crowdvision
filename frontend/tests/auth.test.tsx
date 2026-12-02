import { afterEach, expect, it, vi } from 'vitest';
import { render } from './renderPublic';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { axe } from 'vitest-axe';
import { routes } from '@/app/router';
import { useSession } from '@/features/auth';
import type { Role } from '@contract/types';
import fixture from '../../contract/examples/user.json';
afterEach(() => {
  useSession.getState().logout();
  vi.unstubAllGlobals();
});
function mount(path: string, role: Role | null = null) {
  if (role) useSession.setState({ user: { ...fixture, role } });
  if (path === '/police/alerts')
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        Response.json(
          url.includes('/alerts')
            ? {
                data: [],
                pagination: { total: 0, page: 1, limit: 10, total_pages: 0 },
              }
            : { data: [] },
        ),
      ),
    );
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const view = render(<RouterProvider router={router} />);
  return { ...view, router };
}
const audiences = [null, 'citizen', 'police', 'admin'] as const;
const paths = [
  ['/help', 'Help', 0],
  ['/my-reports', 'My reports', 1],
  ['/police/alerts', 'Alert queue', 2],
  ['/admin/zones', 'Zones', 3],
] as const;
for (const [index, role] of audiences.entries()) {
  it.each(paths)(
    'checks ' + (role ?? 'anonymous') + ' access to %s',
    async (path, title, min) => {
      const { router } = mount(path, role);
      const heading = index >= min ? title : role ? 'Forbidden' : 'Sign in';
      expect(
        await screen.findByRole('heading', { name: heading, level: 1 }),
      ).toBeVisible();
      if (!role && min)
        expect(router.state.location.search).toBe(
          '?next=' + encodeURIComponent(path),
        );
    },
  );
  it('shows allowed navigation for ' + (role ?? 'anonymous'), async () => {
    mount('/', role);
    const sidebar = within(await screen.findByRole('complementary'));
    expect(!!sidebar.queryByRole('link', { name: 'Police workspace' })).toBe(
      index >= 2,
    );
    expect(!!sidebar.queryByRole('link', { name: 'Admin workspace' })).toBe(
      index === 3,
    );
    expect(!!sidebar.queryByRole('link', { name: 'My reports' })).toBe(
      index > 0,
    );
    const report = sidebar.getByRole('link', { name: 'Report a crowd' });
    expect(report).toHaveAttribute(
      'href',
      role ? '/report/crowd' : '/login?next=%2Freport%2Fcrowd',
    );
    expect(
      within(
        screen.getByRole('navigation', { name: 'Mobile navigation' }),
      ).getByRole('link', { name: 'Report a crowd' }),
    ).toHaveAttribute('href', report.getAttribute('href'));
  });
}
it.each(['/login', '/register'])('passes axe on %s', async (path) => {
  const { container } = mount(path);
  await screen.findByLabelText('Email');
  expect(
    (await axe(container, { rules: { 'color-contrast': { enabled: false } } }))
      .violations,
  ).toEqual([]);
});
it.each([
  [401, 'Email or password is incorrect.'],
  [403, 'Your account is disabled. Contact an administrator.'],
  [409, 'This email is already registered.'],
  [429, 'Too many attempts. Please try again later.'],
  [422, 'Use a valid email.'],
] as const)('maps server response %i', async (status, message) => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      Response.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Failed',
            details: { email: ['Use a valid email.'] },
          },
        },
        { status },
      ),
    ),
  );
  mount('/login');
  await userEvent.type(await screen.findByLabelText('Email'), 'a@example.com');
  await userEvent.type(screen.getByLabelText('Password'), '12345678');
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(message);
  if (status === 422)
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(message);
});

it('explicit Log out on a protected route lands on / cleanly without setting ?next=, while protected navigation preserves ?next=', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/alerts')) {
        return Response.json({
          data: [],
          pagination: { total: 0, page: 1, limit: 10, total_pages: 0 },
        });
      }
      if (url.includes('/advisories')) {
        return Response.json({
          data: [],
          pagination: { total: 0, page: 1, limit: 10, total_pages: 0 },
        });
      }
      if (url.includes('/zones/live') || url.includes('/reports')) {
        return Response.json({
          data: [],
          pagination: { total: 0, page: 1, limit: 10, total_pages: 0 },
        });
      }
      if (url.includes('/config')) {
        return Response.json({
          data: {
            target_fps: 3,
            frame_width: 640,
            jpeg_quality: 0.7,
            stale_after_s: 10,
            vapid_public_key: null,
            app_version: '0.0.0-test',
            contract_version: '1.1.0',
          },
        });
      }
      return Response.json({ data: [] });
    }),
  );

  useSession.setState({
    user: { ...fixture, role: 'police' },
    tokens: { access_token: 'tok-p', refresh_token: 'ref-p' },
  });
  const router = createMemoryRouter(routes, {
    initialEntries: ['/police/alerts'],
  });
  render(<RouterProvider router={router} />);

  expect(
    await screen.findByRole('heading', { name: 'Alert queue', level: 1 }),
  ).toBeVisible();

  await userEvent.click(
    screen.getByRole('button', { name: new RegExp('Account for', 'i') }),
  );
  await userEvent.click(
    await screen.findByRole('menuitem', { name: 'Log out' }),
  );

  expect(
    await screen.findByRole('heading', {
      name: /More clarity.*Every step of the way/,
      level: 1,
    }),
  ).toBeVisible();
  expect(router.state.location.pathname).toBe('/');
  expect(router.state.location.search).toBe('');

  // Re-opening a protected route while signed out still redirects to /login?next=...
  await router.navigate('/police/alerts');
  expect(
    await screen.findByRole('heading', { name: 'Sign in', level: 1 }),
  ).toBeVisible();
  expect(router.state.location.pathname).toBe('/login');
  expect(router.state.location.search).toBe('?next=%2Fpolice%2Falerts');
});

it('toggles password visibility inside the input wrapper, shows registration helper text, and keeps submit pending state accessible', async () => {
  const user = userEvent.setup();
  let resolveLogin!: (res: Response) => void;
  vi.stubGlobal(
    'fetch',
    vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveLogin = resolve;
        }),
    ),
  );

  const registerMount = mount('/register');
  const regPassword = await screen.findByLabelText('Password');
  expect(regPassword).toHaveAttribute('type', 'password');
  expect(regPassword).toHaveAccessibleDescription('Use at least 8 characters.');

  const toggleBtn = screen.getByRole('button', { name: 'Show password' });
  expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');
  await user.click(toggleBtn);
  expect(regPassword).toHaveAttribute('type', 'text');
  expect(screen.getByRole('button', { name: 'Hide password' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await user.click(screen.getByRole('button', { name: 'Hide password' }));
  expect(regPassword).toHaveAttribute('type', 'password');
  registerMount.unmount();

  mount('/login');
  await user.type(await screen.findByLabelText('Email'), 'cit@example.com');
  await user.type(screen.getByLabelText('Password'), 'password123');
  const submitBtn = screen.getByRole('button', { name: 'Sign in' });
  expect(submitBtn).toHaveClass('w-full');
  await user.click(submitBtn);

  expect(
    await screen.findByRole('button', { name: /Signing in…/i }),
  ).toHaveAttribute('aria-busy', 'true');

  resolveLogin(
    Response.json({
      data: {
        access_token: 'tok',
        refresh_token: 'ref',
        user: { ...fixture, role: 'citizen' },
      },
    }),
  );
});

it('renders themed session restoration cards and contextual AccessPage without nested main landmarks', async () => {
  useSession.setState({
    user: null,
    tokens: { access_token: 'tok-restore', refresh_token: 'ref-restore' },
  });

  const loginCheck = mount('/login');
  const loginStatusText = await screen.findByText('Checking your session…');
  expect(loginStatusText.closest('[role="status"]')).toHaveClass('cv-panel');
  loginCheck.unmount();

  const guardCheck = mount('/my-reports');
  const guardStatusText = await screen.findByText('Checking your session…');
  expect(guardStatusText.closest('[role="status"]')).toHaveClass('cv-panel');
  guardCheck.unmount();

  useSession.setState({ user: { ...fixture, role: 'police' }, tokens: null });
  const forbidden = mount('/forbidden', 'police');
  expect(
    await screen.findByRole('heading', { name: 'Forbidden', level: 1 }),
  ).toBeVisible();
  expect(screen.getByRole('link', { name: 'Return home' })).toHaveAttribute(
    'href',
    '/police',
  );
  expect(screen.getAllByRole('main')).toHaveLength(1);
  expect(
    (
      await axe(forbidden.container, {
        rules: { 'color-contrast': { enabled: false } },
      })
    ).violations,
  ).toEqual([]);
  forbidden.unmount();

  const missing = mount('/does-not-exist', 'citizen');
  expect(
    await screen.findByRole('heading', { name: 'Page not found', level: 1 }),
  ).toBeVisible();
  expect(screen.getByText(/We could not find that page/i)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Return home' })).toHaveAttribute(
    'href',
    '/',
  );
  missing.unmount();
});

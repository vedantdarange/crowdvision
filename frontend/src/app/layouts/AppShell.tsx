import { useEffect, useState } from 'react';
import {
  Link,
  NavLink,
  Outlet,
  ScrollRestoration,
  useLocation,
  useMatches,
  useNavigate,
} from 'react-router';
import {
  Activity,
  Map,
  Bell,
  NotebookPen,
  LifeBuoy,
  UserRound,
  LayoutDashboard,
  Siren,
  ScanLine,
  Inbox,
  Megaphone,
  FileText,
  MapPinned,
  Camera,
  Users,
  SlidersHorizontal,
  ChartNoAxesColumn,
  History,
  Moon,
  Sun,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  Layers,
  ChevronRight,
  ShieldCheck,
  Globe,
  Sliders,
  type LucideIcon,
} from 'lucide-react';
import { LazyMotion, MotionConfig, domAnimation, m } from 'motion/react';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { ThemeProvider, useTheme } from '../ThemeProvider';
import { SuspenseBoundary } from '@/components/SuspenseBoundary';
import { renderSkeleton, type SkeletonKind } from '../router';
import { useSession } from '@/features/auth';
import { loginPath } from '@/features/auth/access';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuItem,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import './shell.css';
import '@/features/police/police.css';
import './frost.css';
import { ConnectionDot } from '@/components/status/ConnectionDot';
import { useConnection } from '@/features/realtime/RealtimeProvider';
import {
  rejectPendingToast,
  resolvePendingToast,
  startPendingToast,
} from '@/lib/toast';
import { InstallHint, sendTestPush } from '@/features/push';

type Audience = 'public' | 'auth' | 'police' | 'admin';
type Item = readonly [string, string, LucideIcon];

const publicMenu: Item[] = [
  ['/', 'Venue overview', Map],
  ['/advisories', 'Advisories', Bell],
  ['/report/crowd', 'Report a crowd', NotebookPen],
  ['/help', 'Help centre', LifeBuoy],
];
const operations: Item[] = [
  ['/police', 'Dashboard', LayoutDashboard],
  ['/police/alerts', 'Alerts', Siren],
  ['/police/monitor', 'Monitor', ScanLine],
  ['/police/reports', 'Reports', Inbox],
];
const extra: Item[] = [
  ['/police/advisories', 'Broadcast', Megaphone],
  ['/my-reports', 'My reports', FileText],
  ['/help', 'Help centre', LifeBuoy],
];
const administration: Item[] = [
  ['/admin/zones', 'Zones', MapPinned],
  ['/admin/sources', 'Sources', Camera],
  ['/admin/users', 'Users', Users],
  ['/admin/settings', 'Settings', SlidersHorizontal],
  ['/admin/analytics', 'Analytics', ChartNoAxesColumn],
  ['/admin/audit', 'Audit log', History],
];
const spaces: Item[] = [
  ['/', 'Public workspace', Globe],
  ['/police', 'Police workspace', ShieldCheck],
  ['/admin/zones', 'Admin workspace', Sliders],
];

function isNestedParentMatch(
  path: string,
  pathname: string,
  section: 'main' | 'admin' | 'workspace' | 'mobile',
): boolean {
  if (section === 'workspace') {
    if (path === '/') {
      return (
        !pathname.startsWith('/police') &&
        !pathname.startsWith('/admin') &&
        pathname !== '/login' &&
        pathname !== '/register'
      );
    }
    if (path === '/police') return pathname.startsWith('/police');
    if (path === '/admin/zones') return pathname.startsWith('/admin');
    return false;
  }

  if (path === '/') {
    return pathname === '/' || pathname.startsWith('/zones/');
  }
  if (path === '/police') {
    return pathname === '/police' || pathname.startsWith('/police/zones/');
  }
  if (path === '/police/alerts') {
    return (
      pathname === '/police/alerts' || pathname.startsWith('/police/alerts/')
    );
  }
  if (path === '/admin/zones') {
    return pathname === '/admin/zones' || pathname.startsWith('/admin/zones/');
  }
  return pathname === path;
}

function RailTooltip({
  enabled,
  label,
  children,
}: {
  enabled: boolean;
  label: string;
  children: import('react').ReactElement;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Tooltip
      delayDuration={100}
      open={enabled ? open : false}
      onOpenChange={(next) => {
        setOpen(enabled && next);
      }}
    >
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}

function MenuLinks({
  items,
  section,
  close = false,
  compact = false,
  showIndicator = false,
}: {
  items: Item[];
  section: 'main' | 'admin' | 'workspace' | 'mobile';
  close?: boolean;
  compact?: boolean;
  showIndicator?: boolean;
}) {
  const { pathname } = useLocation();

  return items.map(([path, name, Icon]) => {
    const parentActive = isNestedParentMatch(path, pathname, section);
    const link = (
      <NavLink
        key={path}
        to={path}
        end
        aria-label={name}
        data-parent-active={parentActive ? 'true' : undefined}
        className="rail-link"
      >
        {({ isActive }) => {
          const active = isActive || parentActive;
          return (
            <>
              {showIndicator && active && (
                <m.span
                  layoutId={`cv-nav-${section}`}
                  aria-hidden="true"
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="pointer-events-none absolute inset-0 -z-10 rounded-[15px]"
                />
              )}
              <Icon aria-hidden size={18} />
              <span className="rail-label">{name}</span>
            </>
          );
        }}
      </NavLink>
    );

    if (close) {
      return (
        <SheetClose key={path} asChild>
          {link}
        </SheetClose>
      );
    }

    return (
      <RailTooltip key={path} enabled={compact} label={name}>
        {link}
      </RailTooltip>
    );
  });
}

type ShellProps = { audience: Audience; children?: import('react').ReactNode };

function Shell({ audience, children }: ShellProps) {
  const { theme, toggle } = useTheme();
  const connection = useConnection((s) => s.status);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('cv-sidebar') === 'compact';
    } catch {
      return false;
    }
  });
  const [hoverExpanded, setHoverExpanded] = useState(false);
  const [hoverSuppressed, setHoverSuppressed] = useState(false);

  function resize() {
    const nextCollapsed = !collapsed;
    setCollapsed(nextCollapsed);
    setHoverExpanded(false);
    setHoverSuppressed(nextCollapsed);
    try {
      localStorage.setItem(
        'cv-sidebar',
        nextCollapsed ? 'compact' : 'expanded',
      );
    } catch {
      /* Keep the current session preference. */
    }
  }

  function handleRailMouseEnter() {
    if (!collapsed || hoverSuppressed) return;
    setHoverExpanded(true);
  }

  function handleRailMouseLeave() {
    setHoverSuppressed(false);
    if (hoverExpanded) {
      setHoverExpanded(false);
    }
  }

  function handleRailKeyDown(
    event: import('react').KeyboardEvent<HTMLElement>,
  ) {
    if (event.key === 'Escape' && hoverExpanded) {
      setHoverExpanded(false);
    }
  }

  const isHoverOpen = collapsed && hoverExpanded;
  const isCompactVisual = collapsed && !hoverExpanded;
  const professional = audience === 'admin' || audience === 'police';
  const { user, logout, logoutFromPath, clearLogoutFromPath } = useSession();
  const [sendingTestPush, setSendingTestPush] = useState(false);

  const location = useLocation();
  const matches = useMatches();
  const navigate = useNavigate();

  const routeHandle = matches.at(-1)?.handle as
    { skeleton?: SkeletonKind } | undefined;
  const fallbackSkeleton = renderSkeleton(routeHandle?.skeleton);

  useEffect(() => {
    const currentPath = location.pathname + location.search + location.hash;
    if (logoutFromPath && currentPath !== logoutFromPath) {
      clearLogoutFromPath();
    }
  }, [
    logoutFromPath,
    clearLogoutFromPath,
    location.pathname,
    location.search,
    location.hash,
  ]);

  function handleExplicitLogout() {
    const currentPath = location.pathname + location.search + location.hash;
    logout({ manualFrom: currentPath });
    void navigate('/', { replace: true });
  }

  async function handleSendTestPush() {
    if (sendingTestPush) return;
    setSendingTestPush(true);
    const toastId = startPendingToast('Sending test notification...');
    try {
      const result = await sendTestPush();
      resolvePendingToast(
        toastId,
        result.sent === 1
          ? 'Sent test notification to 1 device.'
          : `Sent test notification to ${result.sent} devices.`,
      );
    } catch {
      rejectPendingToast(toastId, 'Could not send test notification.');
    } finally {
      setSendingTestPush(false);
    }
  }

  const workspaces = spaces.filter(
    ([path]) =>
      path === '/' ||
      (path === '/police' && user && user.role !== 'citizen') ||
      user?.role === 'admin',
  );
  const main: Item[] = professional
    ? operations
    : publicMenu.map((item) =>
        item[0] === '/report/crowd' && !user
          ? [loginPath(item[0]), item[1], item[2]]
          : item,
      );
  const more: Item[] = professional
    ? extra
    : user
      ? [
          ['/my-reports', 'My reports', FileText],
          ['/report/sos', 'Send SOS', Siren],
        ]
      : [['/login', 'Account', UserRound]];
  const space =
    audience === 'admin'
      ? 'Administration'
      : professional
        ? 'Police operations'
        : 'Public workspace';

  const navigation = (mobile = false) => (
    <>
      <nav aria-label="Main navigation">
        <p className="rail-caption">Main menu</p>
        <MenuLinks
          items={[...main, ...more]}
          section="main"
          compact={!mobile && isCompactVisual}
          close={mobile}
          showIndicator={!mobile}
        />
      </nav>
      {user?.role === 'admin' && (
        <nav aria-label="Administration">
          <p className="rail-caption">Administration</p>
          <MenuLinks
            items={administration}
            section="admin"
            compact={!mobile && isCompactVisual}
            close={mobile}
            showIndicator={!mobile}
          />
        </nav>
      )}
      {workspaces.length > 1 && (
        <nav aria-label="Workspaces">
          <p className="rail-caption">Workspaces</p>
          <MenuLinks
            items={workspaces}
            section="workspace"
            compact={!mobile && isCompactVisual}
            close={mobile}
            showIndicator={!mobile}
          />
        </nav>
      )}
    </>
  );

  const collapseLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar';

  const brandLink = (
    <Link
      to="/"
      className="cv-brand"
      aria-label="CrowdVision — Crowd Safety Monitor"
    >
      <span className="brand-icon">
        <Activity size={23} aria-hidden />
      </span>
      <span className="brand-name">CrowdVision</span>
    </Link>
  );

  const collapseButton = (
    <button
      type="button"
      className="rail-link collapse-btn"
      onClick={resize}
      aria-controls="venue-sidebar"
      aria-expanded={!collapsed}
      aria-label={collapseLabel}
    >
      {collapsed ? (
        <PanelLeftOpen size={18} aria-hidden />
      ) : (
        <PanelLeftClose size={18} aria-hidden />
      )}
      <span className="rail-label">{collapseLabel}</span>
    </button>
  );

  return (
    <div
      className="cv-frame"
      data-compact={collapsed}
      data-hover-open={isHoverOpen}
      data-audience={audience}
    >
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <aside
        id="venue-sidebar"
        className="cv-rail"
        onMouseEnter={handleRailMouseEnter}
        onMouseLeave={handleRailMouseLeave}
        onKeyDown={handleRailKeyDown}
      >
        <RailTooltip enabled={isCompactVisual} label="CrowdVision — Home">
          {brandLink}
        </RailTooltip>
        {navigation()}
        <div className="rail-footer">
          <RailTooltip enabled={isCompactVisual} label={collapseLabel}>
            {collapseButton}
          </RailTooltip>
        </div>
      </aside>
      <div className="cv-main">
        <header className="cv-top">
          <span className="breadcrumb">
            <Layers size={16} aria-hidden /> Crowd Safety Monitor{' '}
            <ChevronRight size={13} aria-hidden /> <strong>{space}</strong>
          </span>
          <div className="top-actions">
            {professional && <ConnectionDot state={connection} />}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="cv-tool"
                  onClick={toggle}
                  aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                >
                  {theme === 'dark' ? (
                    <Sun size={18} aria-hidden />
                  ) : (
                    <Moon size={18} aria-hidden />
                  )}
                </button>
              </TooltipTrigger>
              <TooltipContent>
                Switch to {theme === 'dark' ? 'light' : 'dark'} mode
              </TooltipContent>
            </Tooltip>
            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="cv-tool"
                    aria-label={'Account for ' + user.name}
                  >
                    <UserRound size={18} aria-hidden />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>
                    {user.name} · {user.role}
                  </DropdownMenuLabel>
                  <DropdownMenuItem onSelect={toggle}>
                    Switch to {theme === 'dark' ? 'light' : 'dark'} mode
                  </DropdownMenuItem>
                  {(user.role === 'police' || user.role === 'admin') && (
                    <DropdownMenuItem
                      disabled={sendingTestPush}
                      onSelect={() => {
                        void handleSendTestPush();
                      }}
                    >
                      Send test notification
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onSelect={handleExplicitLogout}>
                    Log out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Link className="cv-tool" to="/login" aria-label="Open account">
                <UserRound size={18} aria-hidden />
              </Link>
            )}
          </div>
        </header>
        <main id="main" tabIndex={-1}>
          <InstallHint />
          {children}
          <SuspenseBoundary fallback={fallbackSkeleton}>
            <Outlet />
          </SuspenseBoundary>
        </main>
      </div>
      <nav className="cv-bottom" aria-label="Mobile navigation">
        <MenuLinks items={main.slice(0, 4)} section="mobile" />
        <Sheet>
          <SheetTrigger asChild>
            <button
              className="rail-link"
              aria-label={
                professional ? 'More navigation' : 'Account navigation'
              }
            >
              {professional ? (
                <Menu size={18} aria-hidden />
              ) : (
                <UserRound size={18} aria-hidden />
              )}
              <span>{professional ? 'More' : 'Account'}</span>
            </button>
          </SheetTrigger>
          <SheetContent className="overflow-y-auto">
            <SheetHeader>
              <SheetTitle>
                {professional
                  ? 'Navigation'
                  : user
                    ? user.name + ' · ' + user.role
                    : 'Account'}
              </SheetTitle>
            </SheetHeader>
            <div className="drawer-links">
              {navigation(true)}
              {!professional && user && (
                <SheetClose asChild>
                  <button className="rail-link" onClick={handleExplicitLogout}>
                    Log out
                  </button>
                </SheetClose>
              )}
            </div>
          </SheetContent>
        </Sheet>
      </nav>
      <ScrollRestoration />
    </div>
  );
}

export function AppShell({ audience, children }: ShellProps) {
  return (
    <ThemeProvider defaultTheme="light">
      <MotionConfig reducedMotion="user">
        <LazyMotion features={domAnimation}>
          <TooltipProvider delayDuration={350} skipDelayDuration={150}>
            <Shell audience={audience}>{children}</Shell>
          </TooltipProvider>
        </LazyMotion>
      </MotionConfig>
    </ThemeProvider>
  );
}

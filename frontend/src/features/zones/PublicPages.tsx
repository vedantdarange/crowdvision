import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ErrorBoundary } from 'react-error-boundary';
import {
  ArrowLeft,
  Bell,
  ChevronUp,
  DoorOpen,
  HeartPulse,
  Info,
  LifeBuoy,
  MapPinned,
  NotebookPen,
  OctagonAlert,
  Phone,
  ShieldCheck,
  TriangleAlert,
  X,
} from 'lucide-react';
import type { PublicZoneState } from '@contract/types';
import { EmptyState } from '@/components/EmptyState';
import {
  AnimatedAggregate,
  SpotlightCard,
} from '@/components/motion/MotionPrimitives';
import { ConnectionDot } from '@/components/status/ConnectionDot';
import { DensityValue } from '@/components/status/DensityValue';
import { PeopleCount } from '@/components/status/PeopleCount';
import { FreshnessBadge } from '@/components/status/FreshnessBadge';
import { LevelBadge } from '@/components/status/LevelBadge';
import { TrendIcon } from '@/components/status/TrendIcon';
import { Button } from '@/components/ui/button';
import { AdvisoryCard } from '@/features/advisories/AdvisoryCard';
import { useConnection } from '@/features/realtime/RealtimeProvider';
import { LEVELS } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { useAdvisories, useHelp, useLiveZones, usePublicZone } from './api';

const ZoneMap = lazy(() => import('./ZoneMap'));

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)
  );
}

function Reading({ zone }: { zone: PublicZoneState }) {
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <LevelBadge level={zone.level} size="sm" />
      <TrendIcon trend={zone.trend} />
      <span className="text-sm font-semibold text-foreground">
        <PeopleCount zone={zone} />
      </span>
      <span className="text-sm font-medium text-foreground">
        {zone.level === 'NO_DATA' || zone.density === null ? (
          <span className="text-muted-foreground">No live data</span>
        ) : (
          <DensityValue value={zone.density} />
        )}
      </span>
      <FreshnessBadge
        ts={zone.updated_at}
        prefix={zone.updated_at ? 'Updated' : undefined}
        className="w-full text-xs text-muted-foreground"
      />
    </div>
  );
}

export function LiveMap() {
  const { data: zones } = useLiveZones();
  const { data: advisories } = useAdvisories();
  const status = useConnection((s) => s.status);
  const [selected, select] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);
  const [mapScrollRequest, setMapScrollRequest] = useState<{
    id: number;
    seq: number;
  } | null>(null);
  const zoneArticleRefs = useRef<Map<number, HTMLElement>>(new Map());

  function chooseFromMap(id: number) {
    select(id);
    setOpen(true);
    setMapScrollRequest((prev) => ({
      id,
      seq: (prev?.seq ?? 0) + 1,
    }));
  }

  function chooseFromList(id: number) {
    select(id);
    setOpen(true);
  }

  useEffect(() => {
    if (!mapScrollRequest) return;
    const article = zoneArticleRefs.current.get(mapScrollRequest.id);
    if (!article) return;
    if (typeof article.scrollIntoView === 'function') {
      article.scrollIntoView({
        block: 'nearest',
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      });
    }
  }, [mapScrollRequest]);

  const latestAdvisories = [...advisories]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 2);

  const showZoneList = open || mapFailed;

  return (
    <section className="public-overview space-y-6">
      <header className="frost-hero">
        <div>
          <p className="eyebrow">
            <ShieldCheck size={16} aria-hidden /> A little awareness. A safer
            day.
          </p>
          <h1>
            More clarity.
            <br />
            <span>Every step of the way.</span>
          </h1>
          <p>
            See the crowd before you join it. Explore live zones and find your
            way with confidence.
          </p>
        </div>
        <ConnectionDot state={status} />
      </header>

      <div className="overview-stats" aria-label="Venue summary">
        <div className="glass overview-stat">
          <MapPinned aria-hidden />
          <div>
            <span>Monitored zones</span>
            <strong>
              <AnimatedAggregate value={zones.length} />
            </strong>
          </div>
        </div>
        <div className="glass overview-stat">
          <ShieldCheck aria-hidden />
          <div>
            <span>Zones within safe limits</span>
            <strong>
              <AnimatedAggregate
                value={zones.filter((zone) => zone.level === 'SAFE').length}
              />
            </strong>
          </div>
        </div>
        <div className="glass overview-stat">
          <Bell aria-hidden />
          <div>
            <span>Active advisories</span>
            <strong>
              <AnimatedAggregate value={advisories.length} />
            </strong>
          </div>
        </div>
      </div>

      <div className="map-section-heading">
        <div>
          <p className="eyebrow">Your venue, at a glance</p>
          <h2>Live map</h2>
        </div>
        <div aria-label="Map legend" className="flex flex-wrap gap-2">
          {LEVELS.map((l) => (
            <LevelBadge level={l} key={l} />
          ))}
        </div>
      </div>

      {latestAdvisories.length > 0 && (
        <div
          role="region"
          aria-label="Active advisories"
          className="rounded-xl border border-border bg-card px-4 py-3"
        >
          <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wide">
            <span>Latest advisories</span>
            <Link
              className="inline-flex min-h-11 items-center underline underline-offset-4"
              to="/advisories"
            >
              All advisories ({advisories.length})
            </Link>
          </div>
          <ul className="space-y-1.5 text-sm">
            {latestAdvisories.map((a) => {
              const meta = {
                INFO: {
                  icon: Info,
                  badgeClass: 'bg-info-bg text-info',
                },
                WARNING: {
                  icon: TriangleAlert,
                  badgeClass: 'bg-warning-bg text-warning',
                },
                URGENT: {
                  icon: OctagonAlert,
                  badgeClass: 'bg-critical-bg text-critical',
                },
              }[a.severity];
              const Icon = meta.icon;
              return (
                <li key={a.id} className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold uppercase',
                      meta.badgeClass,
                    )}
                  >
                    <Icon size={14} aria-hidden />
                    <strong>{a.severity}</strong>
                  </span>
                  <span className="font-medium text-foreground">{a.title}</span>
                  {a.zone_name && (
                    <span className="text-muted-foreground text-xs">
                      ({a.zone_name})
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="venue-map-card relative grid min-w-0 overflow-hidden rounded-2xl border bg-card lg:grid-cols-[1fr_21rem]">
        <div
          className="relative isolate h-[60vh] min-w-0"
          style={
            mapFailed ? { height: 'auto', minHeight: '7.5rem' } : undefined
          }
        >
          <ErrorBoundary
            onError={() => setMapFailed(true)}
            fallback={
              <div
                role="status"
                className="flex h-full min-h-[7.5rem] items-center gap-3 rounded-[18px] bg-surface-inset p-4 text-sm text-muted-foreground"
              >
                <MapPinned className="size-5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-foreground">
                    Map unavailable
                  </p>
                  <p>
                    Browse the zone list to inspect live readings and open any
                    zone.
                  </p>
                </div>
              </div>
            }
          >
            <Suspense
              fallback={
                <div
                  role="status"
                  className="flex h-full items-center justify-center rounded-[18px] bg-surface-inset p-4 text-sm text-muted-foreground"
                >
                  Loading map…
                </div>
              }
            >
              <ZoneMap
                zones={zones}
                selected={selected}
                select={chooseFromMap}
                onClearSelection={() => select(null)}
                onError={() => setMapFailed(true)}
              />
            </Suspense>
          </ErrorBoundary>
        </div>

        <div
          className={cn(
            'flex flex-col bg-card shadow-lg lg:static lg:max-h-[460px] lg:overflow-hidden lg:rounded-xl lg:shadow-none',
            mapFailed
              ? 'static max-h-none rounded-xl border border-border/60'
              : 'absolute inset-x-0 bottom-0 z-10 max-h-[58%] overflow-hidden rounded-t-xl',
          )}
        >
          <div
            className={cn(
              'sticky top-0 z-10 flex shrink-0 items-center justify-between gap-2 border-b border-border/70 bg-card/95 px-4 py-2 backdrop-blur-md lg:hidden',
              !showZoneList && 'border-b-0',
            )}
          >
            <span className="font-heading text-sm font-semibold text-foreground">
              Zones ({zones.length})
            </span>
            {!mapFailed ? (
              <Button
                type="button"
                variant={open ? 'outline' : 'secondary'}
                size="sm"
                className="min-h-11 gap-1.5"
                aria-expanded={open}
                aria-controls="public-zone-list"
                onClick={() => setOpen((prev) => !prev)}
              >
                {open ? (
                  <>
                    <X className="size-4" aria-hidden="true" />
                    <span>Close</span>
                  </>
                ) : (
                  <>
                    <ChevronUp className="size-4" aria-hidden="true" />
                    <span>Browse zones ({zones.length})</span>
                  </>
                )}
              </Button>
            ) : (
              <span className="text-xs font-medium text-muted-foreground">
                Map offline · list open
              </span>
            )}
          </div>

          <div
            id="public-zone-list"
            className={cn(
              'min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-smooth p-4 motion-reduce:scroll-auto',
              showZoneList ? 'block' : 'hidden lg:block',
            )}
          >
            <h2 className="mb-3 sr-only text-xl font-semibold lg:not-sr-only">
              Zones
            </h2>
            {!zones.length ? (
              <EmptyState
                variant="unconfigured"
                icon={MapPinned}
                title="No active zones"
                description="Monitored venue zones will appear here once configured."
              />
            ) : (
              <div className="space-y-2.5">
                {zones.map((z) => {
                  const isSelected = selected === z.zone_id;
                  return (
                    <article
                      key={z.zone_id}
                      ref={(el) => {
                        if (el) zoneArticleRefs.current.set(z.zone_id, el);
                        else zoneArticleRefs.current.delete(z.zone_id);
                      }}
                      style={
                        isSelected
                          ? { borderColor: 'var(--primary)' }
                          : undefined
                      }
                      className={cn(
                        'rounded-xl border border-border/80 bg-surface-inset/50 p-3.5 transition-colors',
                        isSelected &&
                          'ring-2 ring-primary border-primary bg-accent/20',
                      )}
                    >
                      <button
                        type="button"
                        className="min-h-11 w-full text-left font-semibold text-foreground underline-offset-4 hover:underline aria-pressed:underline"
                        aria-pressed={isSelected}
                        onClick={() => chooseFromList(z.zone_id)}
                      >
                        {z.name}
                      </button>
                      <Reading zone={z} />
                      <Link
                        className="inline-flex min-h-11 items-center underline"
                        to={'/zones/' + z.zone_id}
                      >
                        View {z.name}
                      </Link>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="quick-actions">
        <SpotlightCard>
          <Link
            to="/report/crowd"
            className="glass quick-action relative z-10 h-full focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <NotebookPen aria-hidden />
            <div>
              <h2>Be another pair of eyes.</h2>
              <p>Share a crowd report with the response team.</p>
            </div>
            <span>Report a crowd</span>
          </Link>
        </SpotlightCard>
        <SpotlightCard>
          <Link
            to="/help"
            className="glass quick-action relative z-10 h-full focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <LifeBuoy aria-hidden />
            <div>
              <h2>A helping hand, nearby.</h2>
              <p>Find emergency contacts, medical points, and exits.</p>
            </div>
            <span>Help centre</span>
          </Link>
        </SpotlightCard>
      </div>
    </section>
  );
}

function Notices({ id }: { id?: number }) {
  const { data } = useAdvisories(id);
  if (!data.length) {
    return (
      <EmptyState
        icon={Bell}
        title="No active advisories"
        description={
          id !== undefined
            ? 'There are no active advisories for this zone right now.'
            : 'There are no active advisories across the venue right now.'
        }
        action={
          id !== undefined ? undefined : (
            <Button asChild variant="outline">
              <Link to="/">Back to live map</Link>
            </Button>
          )
        }
      />
    );
  }

  const headingLevel = id !== undefined ? 'h3' : 'h2';

  return (
    <div className="space-y-3">
      {[...data]
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map((advisory) => (
          <AdvisoryCard
            key={advisory.id}
            advisory={advisory}
            headingLevel={headingLevel}
          />
        ))}
    </div>
  );
}

export function ZoneDetail() {
  const { id } = useParams();
  const {
    data: { state, alternatives },
  } = usePublicZone(Number(id));

  return (
    <section className="space-y-6 p-4">
      <Link
        to="/"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        <span>Back to live map</span>
      </Link>

      <section
        aria-label="Current zone reading"
        className="cv-panel space-y-4 p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Live zone status</p>
            <h1 className="mt-1 text-3xl font-semibold">{state.name}</h1>
          </div>
          <LevelBadge level={state.level} />
        </div>

        <div className="cv-inset flex flex-wrap items-center justify-between gap-4 p-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Live people count
            </p>
            <div className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
              <PeopleCount zone={state} />
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Current crowd density
            </p>
            <div className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
              {state.level === 'NO_DATA' || state.density === null ? (
                <span className="text-xl font-medium text-muted-foreground">
                  No live data
                </span>
              ) : (
                <DensityValue value={state.density} className="text-3xl" />
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <TrendIcon trend={state.trend} />
            <FreshnessBadge
              ts={state.updated_at}
              prefix={state.updated_at ? 'Updated' : undefined}
              className="text-xs text-muted-foreground"
            />
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Zone advisories</h2>
        <Notices id={state.zone_id} />
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Less crowded nearby</h2>
        {alternatives.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {alternatives.map((z) => (
              <article
                key={z.zone_id}
                className="cv-panel flex flex-col justify-between gap-3 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="font-heading text-base font-bold text-foreground">
                    {z.name}
                  </h3>
                  <LevelBadge level={z.level} size="sm" />
                </div>

                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <PeopleCount zone={z} />
                  {z.level === 'NO_DATA' || z.density === null ? (
                    <span className="font-medium text-muted-foreground">
                      No live data
                    </span>
                  ) : (
                    <DensityValue value={z.density} className="font-semibold" />
                  )}
                  <TrendIcon trend={z.trend} />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2">
                  <FreshnessBadge
                    ts={z.updated_at}
                    prefix={z.updated_at ? 'Updated' : undefined}
                    className="text-xs text-muted-foreground"
                  />
                  <Link
                    className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4"
                    to={'/zones/' + z.zone_id}
                  >
                    View {z.name}
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="cv-inset px-4 py-3 text-sm text-muted-foreground">
            No nearby safe alternatives.
          </p>
        )}
      </section>
    </section>
  );
}

export function Advisories() {
  return (
    <section className="space-y-4 p-4">
      <p className="eyebrow">Stay a step ahead</p>
      <h1 className="text-3xl font-semibold">Advisories</h1>
      <p className="text-muted-foreground">
        The latest guidance from your venue response team.
      </p>
      <Notices />
    </section>
  );
}

export function Help() {
  const { data } = useHelp();
  return (
    <section className="help-page space-y-4 p-4">
      <p className="eyebrow">Support, close at hand</p>
      <h1 className="text-3xl font-semibold">Help</h1>
      <p className="text-muted-foreground">
        Know who to call and where to go when you need a hand.
      </p>
      <div className="help-grid">
        <section className="glass help-panel">
          <div className="mb-3 flex items-center gap-2.5">
            <Phone
              className="size-5 shrink-0 text-primary"
              aria-hidden="true"
            />
            <h2 className="mb-0!">Emergency numbers</h2>
          </div>
          {data.emergency_numbers.length ? (
            <ul>
              {data.emergency_numbers.map((n, index) => (
                <li key={`${n.label}-${n.number}-${index}`}>
                  <a
                    className="flex min-h-11 items-center justify-between gap-3 underline"
                    href={'tel:' + n.number}
                  >
                    <span className="inline-flex items-center gap-2 font-medium text-foreground">
                      <Phone
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <span>{n.label}</span>
                    </span>
                    <span className="tabular-nums text-base font-semibold text-foreground">
                      {n.number}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p>No emergency numbers listed.</p>
          )}
        </section>

        {(
          [
            ['medical_points', 'Medical points', HeartPulse],
            ['exits', 'Exits', DoorOpen],
          ] as const
        ).map(([key, title, PointIcon]) => (
          <section className="glass help-panel" key={key}>
            <div className="mb-3 flex items-center gap-2.5">
              <PointIcon
                className="size-5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <h2 className="mb-0!">{title}</h2>
            </div>
            {data[key].length ? (
              <ul className="divide-y divide-border/70 border-t border-border">
                {data[key].map((p, index) => (
                  <li key={`${p.name}-${index}`} className="py-3">
                    <div className="flex items-start gap-2.5">
                      <PointIcon
                        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-medium text-foreground">
                          {p.name}
                        </div>
                        {p.note && (
                          <div className="text-sm text-muted-foreground">
                            {p.note}
                          </div>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p>None listed.</p>
            )}
          </section>
        ))}

        <section className="glass help-panel">
          <div className="mb-3 flex items-center gap-2.5">
            <ShieldCheck
              className="size-5 shrink-0 text-primary"
              aria-hidden="true"
            />
            <h2 className="mb-0!">Privacy</h2>
          </div>
          <p className="font-medium text-foreground!">
            Photos and video are not stored.
          </p>
          <p>
            Crowd report counts, locations, and notes are kept for up to 30 days
            to support venue safety response.
          </p>
        </section>
      </div>
    </section>
  );
}

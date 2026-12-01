import { lazy, Suspense, useState, useEffect } from 'react';
import { Link, useParams } from 'react-router';
import { ErrorBoundary } from 'react-error-boundary';
import {
  Info,
  TriangleAlert,
  OctagonAlert,
  MapPinned,
  ShieldCheck,
  Bell,
  LifeBuoy,
  NotebookPen,
} from 'lucide-react';
import type { PublicZoneState } from '@contract/types';
import { LevelBadge } from '@/components/status/LevelBadge';
import { TrendIcon } from '@/components/status/TrendIcon';
import { DensityValue } from '@/components/status/DensityValue';
import { ConnectionDot } from '@/components/status/ConnectionDot';
import { relativeTime } from '@/lib/format';
import { LEVELS } from '@/lib/constants';
import { useConnection } from '@/features/realtime/RealtimeProvider';
import { useHelp, useAdvisories, useLiveZones, usePublicZone } from './api';
const ZoneMap = lazy(() => import('./ZoneMap'));
function Reading({ zone }: { zone: PublicZoneState }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const stale = useConnection((s) => s.status !== 'connected');
  return (
    <div className="flex flex-wrap items-center gap-3">
      <LevelBadge level={zone.level} />
      <TrendIcon trend={zone.trend} />
      {zone.level === 'NO_DATA' ? (
        'No live data'
      ) : (
        <DensityValue value={zone.density} />
      )}
      <small>
        {zone.updated_at ? 'Updated ' : ''}
        {relativeTime(zone.updated_at, now)}
        {stale ? ' · May be stale' : ''}
      </small>
    </div>
  );
}
export function LiveMap() {
  const { data: zones } = useLiveZones();
  const { data: advisories } = useAdvisories();
  const status = useConnection((s) => s.status);
  const [selected, select] = useState<number | null>(null),
    [open, setOpen] = useState(false);
  function choose(id: number) {
    select(id);
    setOpen(true);
  }
  const latestAdvisories = [...advisories]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 2);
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
            <strong>{zones.length}</strong>
          </div>
        </div>
        <div className="glass overview-stat">
          <ShieldCheck aria-hidden />
          <div>
            <span>Zones within safe limits</span>
            <strong>
              {zones.filter((zone) => zone.level === 'SAFE').length}
            </strong>
          </div>
        </div>
        <div className="glass overview-stat">
          <Bell aria-hidden />
          <div>
            <span>Active advisories</span>
            <strong>{advisories.length}</strong>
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
          className="rounded-xl border bg-card px-4 py-3"
        >
          <div className="mb-1 flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wide">
            <span>Latest advisories</span>
            <Link
              className="inline-flex min-h-11 items-center underline"
              to="/advisories"
            >
              All advisories ({advisories.length})
            </Link>
          </div>
          <ul className="space-y-1 text-sm">
            {latestAdvisories.map((a) => {
              const Icon = {
                INFO: Info,
                WARNING: TriangleAlert,
                URGENT: OctagonAlert,
              }[a.severity];
              return (
                <li key={a.id} className="flex flex-wrap items-center gap-2">
                  <Icon size={15} aria-hidden />
                  <strong>{a.severity}:</strong>
                  <span>{a.title}</span>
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
        <div className="relative isolate h-[60vh] min-w-0">
          <ErrorBoundary
            fallback={<p>Map unavailable. Browse the zone list.</p>}
          >
            <Suspense fallback={<p>Loading map…</p>}>
              <ZoneMap zones={zones} selected={selected} select={choose} />
            </Suspense>
          </ErrorBoundary>
        </div>
        <div className="absolute inset-x-0 bottom-0 max-h-[65%] overflow-auto rounded-t-xl bg-card p-4 shadow-lg lg:static lg:max-h-[60vh]">
          <button
            className="min-h-11 lg:hidden"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? 'Close' : 'Browse'} zones ({zones.length})
          </button>
          <div className={open ? 'block' : 'hidden lg:block'}>
            <h2 className="text-xl font-semibold">Zones</h2>
            {!zones.length && <p>No active zones.</p>}
            {zones.map((z) => (
              <article className="border-b py-3" key={z.zone_id}>
                <button
                  className="min-h-11 font-semibold aria-pressed:underline"
                  aria-pressed={selected === z.zone_id}
                  onClick={() => choose(z.zone_id)}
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
            ))}
          </div>
        </div>
      </div>
      <div className="quick-actions">
        <Link to="/report/crowd" className="glass quick-action">
          <NotebookPen aria-hidden />
          <div>
            <h2>Be another pair of eyes.</h2>
            <p>Share a crowd report with the response team.</p>
          </div>
          <span>Report a crowd</span>
        </Link>
        <Link to="/help" className="glass quick-action">
          <LifeBuoy aria-hidden />
          <div>
            <h2>A helping hand, nearby.</h2>
            <p>Find emergency contacts, medical points, and exits.</p>
          </div>
          <span>Help centre</span>
        </Link>
      </div>
    </section>
  );
}
function Notices({ id }: { id?: number }) {
  const Heading = id ? 'h3' : 'h2';
  const { data } = useAdvisories(id);
  if (!data.length) return <p>No active advisories.</p>;
  return [...data]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((a) => {
      const Icon = { INFO: Info, WARNING: TriangleAlert, URGENT: OctagonAlert }[
        a.severity
      ];
      return (
        <article className="rounded-xl border bg-card p-4" key={a.id}>
          <span className="inline-flex items-center gap-1 rounded border px-2">
            <Icon size={16} />
            {a.severity}
          </span>
          <Heading className="font-semibold">{a.title}</Heading>
          <p>{a.body}</p>
        </article>
      );
    });
}
export function ZoneDetail() {
  const { id } = useParams();
  const {
    data: { state, alternatives },
  } = usePublicZone(Number(id));
  return (
    <section className="space-y-4 p-4">
      <h1 className="text-3xl font-semibold">{state.name}</h1>
      <Reading zone={state} />
      <h2>Zone advisories</h2>
      <Notices id={state.zone_id} />
      <h2>Less crowded nearby</h2>
      {alternatives.length ? (
        alternatives.map((z) => (
          <Link
            className="flex min-h-11 items-center underline"
            key={z.zone_id}
            to={'/zones/' + z.zone_id}
          >
            {z.name}
          </Link>
        ))
      ) : (
        <p>No nearby safe alternatives.</p>
      )}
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
          <h2>Emergency numbers</h2>
          {data.emergency_numbers.map((n) => (
            <a
              className="flex min-h-11 items-center underline"
              key={n.label}
              href={'tel:' + n.number}
            >
              {n.label} · {n.number}
            </a>
          ))}
        </section>
        {(['medical_points', 'exits'] as const).map((k) => (
          <section className="glass help-panel" key={k}>
            <h2>{k === 'exits' ? 'Exits' : 'Medical points'}</h2>
            {data[k].length ? (
              data[k].map((p) => (
                <p key={p.name}>
                  {p.name} {p.note}
                </p>
              ))
            ) : (
              <p>None listed.</p>
            )}
          </section>
        ))}
        <section className="glass help-panel">
          <h2>Privacy</h2>
          <p>Photos and video are not stored.</p>
        </section>
      </div>
    </section>
  );
}

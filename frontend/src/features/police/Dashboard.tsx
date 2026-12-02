import { Link, useNavigate } from 'react-router';
import { OctagonAlert, Radio, Settings2, WifiOff } from 'lucide-react';
import type { SourceInfo, ZoneState } from '@contract/types';
import { EmptyState } from '@/components/EmptyState';
import { DensityValue } from '@/components/status/DensityValue';
import { FreshnessBadge } from '@/components/status/FreshnessBadge';
import { LevelBadge } from '@/components/status/LevelBadge';
import { TrendIcon } from '@/components/status/TrendIcon';
import { Meter } from '@/components/ui/meter';
import { LEVELS } from '@/lib/constants';
import { formatDensity } from '@/lib/format';
import { Age, Status } from './Alerts';
import { activeFeed, useZones, useAlerts } from './data';
import { PoliceMap } from './PoliceMap';

function summarizeSourceCoverage(sources: SourceInfo[]) {
  const active = sources.filter((s) => s.is_active);
  const online = active.filter((s) => s.status === 'ONLINE').length;

  if (active.length === 0) {
    return {
      activeCount: 0,
      onlineCount: 0,
      label: 'No sources configured',
      state: 'unconfigured' as const,
    };
  }
  if (online === 0) {
    return {
      activeCount: active.length,
      onlineCount: 0,
      label: `All sources offline (0/${active.length} online)`,
      state: 'offline' as const,
    };
  }
  return {
    activeCount: active.length,
    onlineCount: online,
    label: `${online}/${active.length} sources online`,
    state: 'online' as const,
  };
}

function getZoneMeterProps(z: ZoneState) {
  const isCount = z.mode === 'COUNT';
  const warning = isCount ? z.warning_count : z.warning_density;
  const critical = isCount ? z.critical_count : z.critical_density;
  const current = isCount ? z.count : z.density;
  const max = Math.max((critical ?? 0) * 1.25, (current ?? 0) * 1.1, 1);
  const tone: 'safe' | 'warning' | 'critical' | 'no-data' =
    z.level === 'CRITICAL'
      ? 'critical'
      : z.level === 'WARNING'
        ? 'warning'
        : z.level === 'NO_DATA' || current === null
          ? 'no-data'
          : 'safe';

  const valueText =
    current === null
      ? 'No live data'
      : isCount
        ? `${current} people (warning ${warning ?? '—'}, critical ${critical ?? '—'})`
        : `${formatDensity(current)} people/m² (warning ${warning ?? '—'}, critical ${critical ?? '—'})`;

  return {
    isCount,
    warning,
    critical,
    current,
    max,
    tone,
    valueText,
  };
}

export function Dashboard() {
  const { data: zones } = useZones(),
    { data: feed } = useAlerts(activeFeed);
  const navigate = useNavigate();

  const hasCriticalAlert = feed.data.some((a) => a.level === 'CRITICAL');
  const allSources = zones.flatMap((z) => z.sources);
  const overallCoverage = summarizeSourceCoverage(allSources);
  const unconfiguredZones = zones.filter(
    (z) => summarizeSourceCoverage(z.sources).state === 'unconfigured',
  );
  const allOfflineZones = zones.filter(
    (z) => summarizeSourceCoverage(z.sources).state === 'offline',
  );

  return (
    <section className="police-page">
      <header>
        <div>
          <p className="eyebrow">Awareness into action</p>
          <h1>Operations dashboard</h1>
          <p className="text-muted-foreground mt-3">
            A clear view of your venue. A coordinated response when it matters.
          </p>
        </div>
        <Link
          className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-4 text-sm font-medium no-underline hover:bg-muted"
          to="/police/alerts"
        >
          Open alert queue
        </Link>
      </header>

      <section
        aria-labelledby="active-alerts-heading"
        className={`glass space-y-3 ${hasCriticalAlert ? 'border-critical/45' : ''}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 id="active-alerts-heading" className="m-0">
              Active alerts{' '}
              <span className="tabular-nums text-base font-semibold text-muted-foreground">
                ({feed.pagination.total})
              </span>
            </h2>
            {hasCriticalAlert && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-critical/35 bg-critical-bg px-2.5 py-0.5 text-xs font-semibold text-critical">
                <OctagonAlert aria-hidden="true" className="size-3.5" />
                Critical active
              </span>
            )}
          </div>
          <Link
            className="inline-flex min-h-11 items-center"
            to="/police/alerts"
          >
            Open alert queue
          </Link>
        </div>

        {!feed.data.length ? (
          <EmptyState
            variant="empty"
            title="No active alerts"
            description="All monitored zones are currently within configured limits."
          />
        ) : (
          <ul>
            {feed.data.map((a) => (
              <li key={a.id} className="justify-between">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Link
                    className="inline-flex min-h-11 items-center font-medium"
                    to={'/police/alerts/' + a.id}
                  >
                    {a.zone_name} · #{a.id}
                  </Link>
                  <LevelBadge level={a.level} size="sm" />
                  <Status alert={a} />
                </div>
                <span className="text-xs text-muted-foreground">
                  <Age ts={a.created_at} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="venue-map-heading" className="glass space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="venue-map-heading" className="m-0">
            Venue live map
          </h2>
          <div aria-label="Zone level legend" className="flex flex-wrap gap-2">
            {LEVELS.map((l) => (
              <LevelBadge key={l} level={l} size="sm" />
            ))}
          </div>
        </div>
        {zones.length ? (
          <PoliceMap
            zones={zones}
            select={(id) => void navigate('/police/zones/' + id)}
          />
        ) : (
          <EmptyState
            variant="unconfigured"
            title="No active zones"
            description="Create an active zone in Admin to monitor live crowd occupancy."
          />
        )}
      </section>

      <section aria-labelledby="zones-heading" className="space-y-4">
        <h2 id="zones-heading" className="m-0">
          Zones
        </h2>
        {!zones.length ? (
          <EmptyState
            variant="unconfigured"
            title="No active zones"
            description="Active zones and live occupancy readings will appear here."
          />
        ) : (
          <div className="police-zones">
            {zones.map((z) => {
              const coverage = summarizeSourceCoverage(z.sources);
              const meter = getZoneMeterProps(z);

              return (
                <article
                  key={z.id}
                  className="glass flex flex-col justify-between gap-3"
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3>
                        <Link
                          className="inline-flex min-h-11 items-center"
                          to={'/police/zones/' + z.id}
                        >
                          {z.name}
                        </Link>
                      </h3>
                      <div className="police-actions">
                        <LevelBadge level={z.level} size="sm" />
                        <TrendIcon trend={z.trend} />
                      </div>
                    </div>

                    <div className="cv-inset space-y-2.5 p-3">
                      {meter.isCount ? (
                        <>
                          <div className="flex flex-wrap items-baseline gap-2">
                            <span className="reading text-2xl text-foreground">
                              {z.count ?? '—'}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {z.count === null
                                ? 'No live count'
                                : z.count === 1
                                  ? 'person (smoothed)'
                                  : 'people (smoothed)'}
                            </span>
                          </div>
                          <div className="text-xs text-muted-foreground">
                            Density:{' '}
                            <DensityValue
                              value={z.density}
                              className="font-medium text-foreground"
                              unitClassName="text-xs"
                            />
                          </div>
                        </>
                      ) : (
                        <>
                          <div>
                            <DensityValue
                              value={z.density}
                              className="text-2xl font-semibold text-foreground"
                            />
                          </div>
                          <div className="tabular-nums text-xs text-muted-foreground">
                            Smoothed count: {z.count ?? '—'}
                          </div>
                        </>
                      )}

                      <Meter
                        value={meter.current ?? 0}
                        max={meter.max}
                        low={meter.warning ?? undefined}
                        high={meter.critical ?? undefined}
                        optimum={0}
                        tone={meter.tone}
                        label={`${z.name} ${meter.isCount ? 'count' : 'density'} against configured thresholds`}
                        valueText={meter.valueText}
                      />

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span>Warning {meter.warning ?? '—'}</span>
                        <span>
                          Critical {meter.critical ?? '—'}{' '}
                          {meter.isCount ? 'people' : 'people/m²'}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <FreshnessBadge
                        ts={z.live_updated_at}
                        prefix="Updated"
                        emptyLabel="No live data yet"
                        className="text-muted-foreground"
                      />
                      <div
                        className={`flex items-center gap-1.5 font-medium ${
                          coverage.state === 'online'
                            ? 'text-safe'
                            : coverage.state === 'offline'
                              ? 'text-warning'
                              : 'text-muted-foreground'
                        }`}
                      >
                        {coverage.state === 'online' ? (
                          <Radio aria-hidden="true" className="size-3.5" />
                        ) : coverage.state === 'offline' ? (
                          <WifiOff aria-hidden="true" className="size-3.5" />
                        ) : (
                          <Settings2 aria-hidden="true" className="size-3.5" />
                        )}
                        <span>{coverage.label}</span>
                      </div>
                    </div>
                  </div>

                  <Link
                    className="inline-flex min-h-11 items-center self-start"
                    to={'/police/zones/' + z.id}
                  >
                    View live chart
                  </Link>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section
        aria-labelledby="source-health-heading"
        className="glass space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="source-health-heading" className="m-0">
            Source health
          </h2>
          <Link
            className="inline-flex min-h-11 items-center"
            to="/police/monitor"
          >
            Open camera control
          </Link>
        </div>

        {!zones.length ? (
          <EmptyState
            variant="unconfigured"
            title="No sources configured"
            description="Create an active zone first before configuring camera or video sources."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="cv-inset space-y-1 px-4 py-3">
              <span className="text-xs font-medium text-muted-foreground">
                Active source coverage
              </span>
              <div className="text-base font-semibold text-foreground">
                {overallCoverage.label}
              </div>
            </div>
            <div className="cv-inset space-y-1 px-4 py-3">
              <span className="text-xs font-medium text-muted-foreground">
                Zones with all sources offline
              </span>
              <div className="tabular-nums text-base font-semibold text-foreground">
                {allOfflineZones.length}
              </div>
            </div>
            <div className="cv-inset space-y-1 px-4 py-3">
              <span className="text-xs font-medium text-muted-foreground">
                Zones with no sources configured
              </span>
              <div className="tabular-nums text-base font-semibold text-foreground">
                {unconfiguredZones.length}
              </div>
            </div>
          </div>
        )}
      </section>
    </section>
  );
}

import { lazy, Suspense, useDeferredValue, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileBarChart2,
  Flame,
} from 'lucide-react';
import type { ReportStatus } from '@contract/types';
import { EmptyState } from '@/components/EmptyState';
import { AnimatedAggregate } from '@/components/motion/MotionPrimitives';
import { AnalyticsSkeleton } from '@/components/PageSkeletons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { ManagementPage, WriteError } from './ManagementLayout';
import { downloadAlerts, useAnalytics, type Range } from './managementApi';

const Chart = lazy(() => import('./AlertsByZoneChart'));

const REPORT_STATUS_META: Array<{
  key: ReportStatus;
  label: string;
  barClass: string;
}> = [
  { key: 'PENDING', label: 'Pending', barClass: 'bg-warning' },
  { key: 'VERIFIED', label: 'Verified', barClass: 'bg-safe' },
  { key: 'DISMISSED', label: 'Dismissed', barClass: 'bg-no-data' },
];

export function duration(seconds: number | null) {
  if (seconds === null) return 'No data';
  const whole = Math.round(seconds);
  return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0');
}

function localInput(iso: string) {
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

function KpiCard({
  title,
  seconds,
  icon: Icon,
  emptyHint,
}: {
  title: string;
  seconds: number | null;
  icon: typeof Clock;
  emptyHint: string;
}) {
  return (
    <section className="glass flex flex-col justify-between gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="!mb-0 text-base font-semibold text-foreground">
          {title}
        </h2>
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-inset text-muted-foreground"
        >
          <Icon className="size-4" />
        </span>
      </div>
      <div className="flex items-baseline gap-2">
        {seconds === null ? (
          <p className="text-2xl font-semibold text-muted-foreground">
            No data
          </p>
        ) : (
          <p className="text-3xl font-semibold tracking-tight text-foreground tabular-nums">
            <AnimatedAggregate
              value={Math.round(seconds)}
              format={(n) => duration(n)}
            />
          </p>
        )}
        <span className="text-xs font-medium text-muted-foreground">m:ss</span>
      </div>
      <p className="text-xs text-muted-foreground">
        {seconds === null ? emptyHint : 'Calculated across alerts in range.'}
      </p>
    </section>
  );
}

function Analytics({
  range,
  isRangePending,
  setRange,
}: {
  range: Range;
  isRangePending: boolean;
  setRange: (range: Range) => void;
}) {
  const [from, setFrom] = useState(() => localInput(range.from));
  const [to, setTo] = useState(() => localInput(range.to));
  const { data } = useAnalytics(range);
  const csv = useMutation({ mutationFn: downloadAlerts });
  const hasAlerts = data.alerts_by_zone.some((z) => z.warning || z.critical);
  const totalReports = REPORT_STATUS_META.reduce(
    (sum, item) => sum + (data.reports_by_status[item.key] ?? 0),
    0,
  );

  return (
    <>
      <form
        className="glass grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          setRange({
            from: new Date(from).toISOString(),
            to: new Date(to).toISOString(),
          });
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="analytics-from">From (local time)</Label>
          <Input
            id="analytics-from"
            type="datetime-local"
            required
            value={from}
            max={to}
            onChange={(event) => setFrom(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="analytics-to">To (local time)</Label>
          <Input
            id="analytics-to"
            type="datetime-local"
            required
            value={to}
            min={from}
            onChange={(event) => setTo(event.target.value)}
          />
        </div>
        <Button type="submit" pending={isRangePending} pendingText="Applying…">
          <Calendar className="size-4" aria-hidden="true" />
          Apply range
        </Button>
      </form>

      <div className="grid gap-4 sm:grid-cols-2">
        <KpiCard
          title="Average acknowledge time"
          seconds={data.avg_ack_seconds}
          icon={Clock}
          emptyHint="No acknowledged alerts in this range."
        />
        <KpiCard
          title="Average resolve time"
          seconds={data.avg_resolve_seconds}
          icon={CheckCircle2}
          emptyHint="No resolved alerts in this range."
        />
      </div>

      <section className="glass space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="!mb-0">Alerts per zone</h2>
            <p className="text-xs text-muted-foreground">
              Warning and critical alerts triggered within the selected range.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            pending={csv.isPending}
            pendingText="Downloading CSV…"
            onClick={() => csv.mutate(range)}
          >
            <Download className="size-4" aria-hidden="true" />
            Download alerts CSV
          </Button>
        </header>
        <WriteError error={csv.error} />
        {hasAlerts ? (
          <div className="space-y-3">
            <Suspense
              fallback={<Skeleton className="h-60 w-full rounded-2xl" />}
            >
              <Chart rows={data.alerts_by_zone} />
            </Suspense>
            <ul
              aria-label="Alerts per zone summary"
              className="grid gap-2 sm:grid-cols-2"
            >
              {data.alerts_by_zone.map((z) => (
                <li
                  key={z.zone_id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-inset px-3.5 py-2.5 text-sm"
                >
                  <span className="font-medium text-foreground">
                    {z.zone_name}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    Warning {z.warning} · Critical {z.critical}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <EmptyState
            variant="empty"
            icon={BarChart3}
            title="No alerts recorded"
            description="No alerts in this range. Select a wider date range."
          />
        )}
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="glass space-y-3">
          <div>
            <h2 className="!mb-0">Peak hours by zone (IST)</h2>
            <p className="text-xs text-muted-foreground">
              Highest average crowd density hour reported per zone.
            </p>
          </div>
          {data.peak_hours.length ? (
            <ul className="space-y-2">
              {data.peak_hours.map((p) => (
                <li
                  key={p.zone_id + '-' + p.hour}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-inset px-3.5 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-foreground">{p.zone_name}</p>
                    <p className="inline-flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                      <Clock className="size-3.5" aria-hidden="true" />
                      {String(p.hour).padStart(2, '0')}:00 IST
                    </p>
                  </div>
                  <span className="rounded-full border border-border bg-card px-2.5 py-0.5 text-xs font-semibold text-foreground tabular-nums">
                    {p.avg_density.toFixed(1)} people/m²
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              variant="empty"
              icon={Flame}
              title="No peak density data"
              description="No density readings in this range."
            />
          )}
        </section>

        <section className="glass space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="!mb-0">Reports by status</h2>
              <p className="text-xs text-muted-foreground">
                Citizen crowd and SOS submissions grouped by review state.
              </p>
            </div>
            {totalReports > 0 && (
              <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                {totalReports} total
              </span>
            )}
          </div>
          {totalReports > 0 ? (
            <ul className="space-y-3" aria-label="Reports by status">
              {REPORT_STATUS_META.map(({ key, label, barClass }) => {
                const count = data.reports_by_status[key] ?? 0;
                const widthPct =
                  totalReports > 0
                    ? Math.round((count / totalReports) * 1000) / 10
                    : 0;
                return (
                  <li
                    key={key}
                    className="space-y-1.5 rounded-xl border border-border bg-surface-inset p-3"
                  >
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-medium text-foreground">
                        {label}
                      </span>
                      <span className="font-semibold text-foreground tabular-nums">
                        <AnimatedAggregate value={count} />
                      </span>
                    </div>
                    <div
                      aria-hidden="true"
                      className="h-2.5 w-full overflow-hidden rounded-full bg-secondary"
                    >
                      <div
                        className={cn(
                          'h-full rounded-full transition-[width] duration-200',
                          barClass,
                        )}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState
              variant="empty"
              icon={FileBarChart2}
              title="No citizen reports"
              description="No reports in this range."
            />
          )}
        </section>
      </div>
    </>
  );
}

export function Component() {
  const [range, setRange] = useState<Range>(() => {
    const now = Date.now();
    return {
      from: new Date(now - 86400000).toISOString(),
      to: new Date(now).toISOString(),
    };
  });
  const deferredRange = useDeferredValue(range);
  const isRangePending = range !== deferredRange;

  return (
    <ManagementPage
      title="Analytics"
      description="Inspect response times, alert volume by zone, peak density hours, and citizen report totals."
      fallback={<AnalyticsSkeleton />}
    >
      <Analytics
        range={deferredRange}
        isRangePending={isRangePending}
        setRange={setRange}
      />
    </ManagementPage>
  );
}

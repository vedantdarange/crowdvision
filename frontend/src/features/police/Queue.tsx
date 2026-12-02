import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { BellRing, X } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { SuspenseBoundary } from '@/components/SuspenseBoundary';
import { TableSkeleton } from '@/components/PageSkeletons';
import { EmptyState } from '@/components/EmptyState';
import { Alert as AlertBanner } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { LevelBadge } from '@/components/status/LevelBadge';
import {
  Actions,
  Age,
  AlertCard,
  Status,
  label,
  useAlertDialog,
  type Choose,
} from './Alerts';
import { useAlerts, useZones, type Filters } from './data';

const statuses = [
  'NEW',
  'ACKNOWLEDGED',
  'RESPONDING',
  'RESOLVED',
  'AUTO_CLEARED',
];

const EMPTY_FIELDS = {
  status: '',
  level: '',
  zone_id: '',
  from: '',
  to: '',
};

type FilterFields = typeof EMPTY_FIELDS;

export function Queue() {
  const { data: zones } = useZones();
  const [tab, setTab] = useState('active'),
    [page, setPage] = useState(1);
  const [fields, setFields] = useState<FilterFields>(EMPTY_FIELDS);

  function change(key: keyof FilterFields, value: string) {
    setFields((f) => ({ ...f, [key]: value }));
    setPage(1);
  }

  function resetFilters() {
    setFields(EMPTY_FIELDS);
    setPage(1);
  }

  const activeChips: Array<{
    key: keyof FilterFields;
    name: string;
    display: string;
  }> = [];
  if (fields.status) {
    activeChips.push({
      key: 'status',
      name: 'Status',
      display: label(fields.status),
    });
  }
  if (fields.level) {
    activeChips.push({
      key: 'level',
      name: 'Level',
      display: label(fields.level),
    });
  }
  if (fields.zone_id) {
    const zoneName =
      zones.find((z) => String(z.id) === fields.zone_id)?.name ??
      `Zone #${fields.zone_id}`;
    activeChips.push({ key: 'zone_id', name: 'Zone', display: zoneName });
  }
  if (fields.from) {
    activeChips.push({ key: 'from', name: 'From', display: fields.from });
  }
  if (fields.to) {
    activeChips.push({ key: 'to', name: 'Through', display: fields.to });
  }

  const filters: Filters = {
    ...fields,
    active: tab === 'active',
    page,
    limit: 10,
    from: fields.from
      ? new Date(fields.from + 'T00:00:00').toISOString()
      : undefined,
    to: fields.to
      ? new Date(fields.to + 'T23:59:59.999').toISOString()
      : undefined,
  };
  const { choose, dialog } = useAlertDialog();

  return (
    <section className="police-page">
      <header>
        <div>
          <h1>Alert queue</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Triage active threshold breaches and inspect resolved incidents.
          </p>
        </div>
      </header>

      <Tabs
        value={tab}
        onValueChange={(value) => {
          setTab(value);
          setPage(1);
          if (value === 'active' && statuses.slice(3).includes(fields.status))
            change('status', '');
        }}
      >
        <TabsList aria-label="Alert history">
          <TabsTrigger value="active">Active</TabsTrigger>
          <TabsTrigger value="all">All</TabsTrigger>
        </TabsList>

        <section
          aria-label="Filter alerts"
          className="glass mt-3 space-y-3 p-4 sm:p-5"
        >
          <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
            <fieldset className="grid gap-3 sm:grid-cols-3">
              <legend className="sr-only">Alert classification</legend>
              <label className="grid gap-1.5 text-sm font-medium">
                Status
                <select
                  className="min-h-11 rounded-[13px] border border-input bg-card px-3 py-1.5 text-sm text-foreground"
                  value={fields.status}
                  onChange={(e) => change('status', e.target.value)}
                >
                  <option value="">Any status</option>
                  {(tab === 'active' ? statuses.slice(0, 3) : statuses).map(
                    (s) => (
                      <option key={s} value={s}>
                        {label(s)}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <label className="grid gap-1.5 text-sm font-medium">
                Level
                <select
                  className="min-h-11 rounded-[13px] border border-input bg-card px-3 py-1.5 text-sm text-foreground"
                  value={fields.level}
                  onChange={(e) => change('level', e.target.value)}
                >
                  <option value="">Any level</option>
                  <option value="WARNING">Warning</option>
                  <option value="CRITICAL">Critical</option>
                </select>
              </label>
              <label className="grid gap-1.5 text-sm font-medium">
                Zone
                <select
                  className="min-h-11 rounded-[13px] border border-input bg-card px-3 py-1.5 text-sm text-foreground"
                  value={fields.zone_id}
                  onChange={(e) => change('zone_id', e.target.value)}
                >
                  <option value="">All zones</option>
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.name}
                    </option>
                  ))}
                </select>
              </label>
            </fieldset>

            <fieldset className="grid gap-3 sm:grid-cols-2">
              <legend className="sr-only">Date range</legend>
              <label className="grid gap-1.5 text-sm font-medium">
                From
                <input
                  type="date"
                  className="min-h-11 rounded-[13px] border border-input bg-card px-3 py-1.5 text-sm text-foreground"
                  max={fields.to || undefined}
                  value={fields.from}
                  onChange={(e) => change('from', e.target.value)}
                />
              </label>
              <label className="grid gap-1.5 text-sm font-medium">
                Through
                <input
                  type="date"
                  className="min-h-11 rounded-[13px] border border-input bg-card px-3 py-1.5 text-sm text-foreground"
                  min={fields.from || undefined}
                  value={fields.to}
                  onChange={(e) => change('to', e.target.value)}
                />
              </label>
            </fieldset>
          </div>

          {activeChips.length > 0 && (
            <div
              aria-label="Active filters"
              className="flex flex-wrap items-center gap-2 border-t border-border pt-3"
            >
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Active filters
              </span>
              {activeChips.map((chip) => (
                <Button
                  key={chip.key}
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-label={`Remove ${chip.name} filter: ${chip.display}`}
                  onClick={() => change(chip.key, '')}
                >
                  <span>
                    {chip.name}: {chip.display}
                  </span>
                  <X aria-hidden="true" className="size-3.5" />
                </Button>
              ))}
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={resetFilters}
              >
                Reset filters
              </Button>
            </div>
          )}
        </section>

        {['active', 'all'].map((value) => (
          <TabsContent key={value} value={value}>
            {fields.from && fields.to && fields.from > fields.to ? (
              <AlertBanner variant="critical" role="alert">
                Choose an end date on or after the start date.
              </AlertBanner>
            ) : (
              <SuspenseBoundary fallback={<TableSkeleton rows={6} />}>
                <Results
                  filters={filters}
                  setPage={setPage}
                  choose={choose}
                  onResetFilters={resetFilters}
                />
              </SuspenseBoundary>
            )}
          </TabsContent>
        ))}
      </Tabs>
      {dialog}
    </section>
  );
}

function Results({
  filters,
  setPage,
  choose,
  onResetFilters,
}: {
  filters: Filters;
  setPage: (n: number) => void;
  choose: Choose;
  onResetFilters: () => void;
}) {
  const {
    data: { data: rows, pagination },
  } = useAlerts(filters);

  const hasFilter = Boolean(
    filters.status ||
    filters.zone_id ||
    filters.level ||
    filters.from ||
    filters.to,
  );

  const filterKey = JSON.stringify({
    active: filters.active,
    status: filters.status,
    level: filters.level,
    zone_id: filters.zone_id,
    from: filters.from,
    to: filters.to,
    page: filters.page,
  });

  const prevFilterKeyRef = useRef<string | null>(null);
  const knownIdsRef = useRef<Set<number>>(new Set());
  const [arrivalNotice, setArrivalNotice] = useState<string | null>(null);

  useEffect(() => {
    if (prevFilterKeyRef.current !== filterKey) {
      prevFilterKeyRef.current = filterKey;
      knownIdsRef.current = new Set(rows.map((r) => r.id));
      setArrivalNotice(null);
      return;
    }
    const newcomers = rows.filter(
      (r) =>
        !knownIdsRef.current.has(r.id) &&
        !['RESOLVED', 'AUTO_CLEARED'].includes(r.status),
    );
    for (const r of rows) knownIdsRef.current.add(r.id);
    if (newcomers.length > 0) {
      setArrivalNotice(
        newcomers.length === 1
          ? `New active alert arrived: ${newcomers[0]!.zone_name} · #${newcomers[0]!.id}`
          : `${newcomers.length} new active alerts arrived.`,
      );
    }
  }, [filterKey, rows]);

  return (
    <div className="cv-operational space-y-4 p-4 sm:p-5">
      <div
        role="status"
        aria-live="polite"
        className={
          arrivalNotice
            ? 'cv-inset flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-sm text-foreground'
            : 'sr-only'
        }
      >
        {arrivalNotice ? (
          <>
            <span className="inline-flex items-center gap-2 font-medium">
              <BellRing
                aria-hidden="true"
                className="size-4 text-warning shrink-0"
              />
              {arrivalNotice}
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setArrivalNotice(null)}
            >
              Dismiss
            </Button>
          </>
        ) : null}
      </div>

      {!rows.length ? (
        hasFilter ? (
          <EmptyState
            variant="filtered"
            title="No alerts match these filters"
            description="Adjust or clear your active status, level, zone, or date filters."
            action={
              <Button type="button" variant="outline" onClick={onResetFilters}>
                Reset filters
              </Button>
            }
          />
        ) : filters.active && !pagination.total ? (
          <EmptyState
            variant="empty"
            title="No active alerts"
            description="All monitored zones are currently within limits."
          />
        ) : (
          <EmptyState
            variant="empty"
            title={
              filters.page > 1 ? 'No alerts on this page' : 'No alerts recorded'
            }
            description={
              filters.page > 1
                ? 'Return to the previous page to view recorded alerts.'
                : 'Historical and active threshold alerts will appear here.'
            }
            action={
              filters.page > 1 ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPage(filters.page - 1)}
                >
                  Previous page
                </Button>
              ) : undefined
            }
          />
        )
      ) : (
        <>
          <div className="queue-table">
            <Table>
              <TableCaption className="sr-only">
                Alerts by creation time
              </TableCaption>
              <TableHeader>
                <TableRow>
                  {['Zone', 'Level', 'Status', 'Created', 'Actions'].map(
                    (s) => (
                      <TableHead key={s} scope="col">
                        {s}
                      </TableHead>
                    ),
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>
                      <Link
                        className="inline-flex min-h-11 items-center font-medium"
                        to={'/police/alerts/' + a.id}
                      >
                        {a.zone_name} · #{a.id}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <LevelBadge level={a.level} size="sm" />
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <Status alert={a} />
                    </TableCell>
                    <TableCell>
                      <Age ts={a.created_at} />
                    </TableCell>
                    <TableCell>
                      <Actions alert={a} choose={choose} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="queue-cards">
            {rows.map((a) => (
              <AlertCard key={a.id} alert={a} choose={choose} />
            ))}
          </div>
        </>
      )}
      {(pagination.total_pages > 1 || filters.page > 1) && (
        <nav aria-label="Alert pages" className="police-actions">
          <Button
            type="button"
            variant="outline"
            disabled={filters.page === 1}
            onClick={() => setPage(filters.page - 1)}
          >
            Previous
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {filters.page} of {Math.max(1, pagination.total_pages)}
          </span>
          <Button
            type="button"
            variant="outline"
            disabled={filters.page >= pagination.total_pages}
            onClick={() => setPage(filters.page + 1)}
          >
            Next
          </Button>
        </nav>
      )}
    </div>
  );
}

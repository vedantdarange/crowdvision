import { useDeferredValue, useState } from 'react';
import { Link, useInRouterContext } from 'react-router';
import {
  ChevronDown,
  ChevronRight,
  Code2,
  Filter,
  History,
} from 'lucide-react';
import type { AuditLog } from '@contract/types';
import { EmptyState } from '@/components/EmptyState';
import { CopyButton } from '@/components/motion/MotionPrimitives';
import { TableSkeleton } from '@/components/PageSkeletons';
import { SuspenseBoundary } from '@/components/SuspenseBoundary';
import { Button } from '@/components/ui/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Age } from '@/features/police/Alerts';
import { ManagementPage, Pager } from './ManagementLayout';
import { useAudit } from './managementApi';

const actions = [
  'USER_CREATED',
  'USER_UPDATED',
  'ZONE_CREATED',
  'ZONE_UPDATED',
  'ZONE_DELETED',
  'SOURCE_CREATED',
  'SOURCE_UPDATED',
  'SOURCE_DELETED',
  'SETTINGS_UPDATED',
  'ALERT_ACKNOWLEDGED',
  'ALERT_RESPONDING',
  'ALERT_RESOLVED',
  'ADVISORY_CREATED',
  'ADVISORY_RETRACTED',
  'REPORT_REVIEWED',
] as const;

const ACTION_LABELS: Record<string, string> = {
  USER_CREATED: 'User created',
  USER_UPDATED: 'User updated',
  ZONE_CREATED: 'Zone created',
  ZONE_UPDATED: 'Zone updated',
  ZONE_DELETED: 'Zone deleted',
  SOURCE_CREATED: 'Source created',
  SOURCE_UPDATED: 'Source updated',
  SOURCE_DELETED: 'Source deleted',
  SETTINGS_UPDATED: 'Settings updated',
  ALERT_ACKNOWLEDGED: 'Alert acknowledged',
  ALERT_RESPONDING: 'Alert responding',
  ALERT_RESOLVED: 'Alert resolved',
  ADVISORY_CREATED: 'Advisory created',
  ADVISORY_RETRACTED: 'Advisory retracted',
  REPORT_REVIEWED: 'Report reviewed',
};

export function formatAuditAction(action: string): string {
  if (action in ACTION_LABELS) return ACTION_LABELS[action]!;
  return action
    .toLowerCase()
    .split('_')
    .filter(Boolean)
    .map((part, idx) =>
      idx === 0 ? part[0]!.toUpperCase() + part.slice(1) : part,
    )
    .join(' ');
}

function entityRoute(
  entityType: string,
  entityId: number | null,
): string | null {
  switch (entityType.toUpperCase()) {
    case 'ALERT':
      return entityId !== null
        ? `/police/alerts/${entityId}`
        : '/police/alerts';
    case 'ZONE':
      return entityId !== null
        ? `/admin/zones/${entityId}/edit`
        : '/admin/zones';
    case 'REPORT':
      return entityId !== null
        ? `/police/reports?focus=${entityId}`
        : '/police/reports';
    case 'SOURCE':
      return '/admin/sources';
    case 'SETTINGS':
      return '/admin/settings';
    case 'USER':
      return '/admin/users';
    case 'ADVISORY':
      return '/police/advisories';
    default:
      return null;
  }
}

function formatEntityLabel(
  entityType: string,
  entityId: number | null,
): string {
  const normalized = entityType.trim().toLowerCase().replaceAll('_', ' ');
  const readable =
    normalized.length > 0
      ? normalized[0]!.toUpperCase() + normalized.slice(1)
      : 'Entity';
  return entityId !== null ? `${readable} #${entityId}` : readable;
}

function formatDetailKey(key: string): string {
  const cleaned = key.replaceAll('_', ' ').trim();
  if (!cleaned) return key;
  return cleaned[0]!.toUpperCase() + cleaned.slice(1);
}

function formatDetailValue(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value);
  }
  return JSON.stringify(value);
}

function ActorCell({
  actor,
  activeActorId,
  onFilterActor,
}: {
  actor: AuditLog['actor'];
  activeActorId: string;
  onFilterActor: (actorId: string) => void;
}) {
  if (!actor) {
    return <span className="text-muted-foreground">System</span>;
  }
  const isFiltered = activeActorId === String(actor.id);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="font-medium text-foreground">{actor.name}</span>
      <span className="text-xs text-muted-foreground tabular-nums">
        (#{actor.id})
      </span>
      <Button
        type="button"
        variant={isFiltered ? 'secondary' : 'ghost'}
        size="xs"
        aria-pressed={isFiltered}
        aria-label={
          isFiltered
            ? `Clear actor filter for ${actor.name}`
            : `Filter by ${actor.name}`
        }
        onClick={() => onFilterActor(isFiltered ? '' : String(actor.id))}
      >
        <Filter className="size-3" aria-hidden="true" />
        {isFiltered ? 'Filtered' : 'Filter'}
      </Button>
    </div>
  );
}

function EntityCell({
  entityType,
  entityId,
}: {
  entityType: string;
  entityId: number | null;
}) {
  const inRouter = useInRouterContext();
  const route = entityRoute(entityType, entityId);
  const label = formatEntityLabel(entityType, entityId);
  const copyValue =
    entityId !== null ? `${entityType} #${entityId}` : entityType;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {route ? (
        inRouter ? (
          <Link
            to={route}
            className="inline-flex min-h-9 items-center font-medium underline underline-offset-4"
          >
            {label}
          </Link>
        ) : (
          <a
            href={route}
            className="inline-flex min-h-9 items-center font-medium underline underline-offset-4"
          >
            {label}
          </a>
        )
      ) : (
        <span className="font-medium text-foreground">{label}</span>
      )}
      <CopyButton value={copyValue} ariaLabel={`Copy entity ${copyValue}`} />
    </div>
  );
}

function AuditDetails({ data }: { data: Record<string, unknown> }) {
  const [open, setOpen] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const entries = Object.entries(data);

  if (!entries.length) {
    return <span className="text-muted-foreground">—</span>;
  }

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger asChild>
        <Button type="button" variant="outline" size="xs" className="gap-1.5">
          {open ? (
            <ChevronDown className="size-3.5" aria-hidden="true" />
          ) : (
            <ChevronRight className="size-3.5" aria-hidden="true" />
          )}
          {open ? 'Hide details' : 'View details'}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-2 min-w-52 rounded-xl border border-border bg-surface-inset p-3 text-xs">
        <div className="mb-2 flex items-center justify-between gap-2 border-b border-border/70 pb-1.5">
          <span className="font-semibold text-foreground">
            {showRaw ? 'Raw JSON' : 'Structured details'}
          </span>
          <Button
            type="button"
            variant={showRaw ? 'secondary' : 'ghost'}
            size="xs"
            aria-pressed={showRaw}
            onClick={() => setShowRaw((current) => !current)}
          >
            <Code2 className="size-3" aria-hidden="true" />
            Raw JSON
          </Button>
        </div>
        {showRaw ? (
          <pre className="max-w-sm overflow-x-auto whitespace-pre-wrap break-all font-mono text-foreground">
            {JSON.stringify(data, null, 2)}
          </pre>
        ) : (
          <dl className="grid gap-1.5">
            {entries.map(([key, value]) => (
              <div
                key={key}
                className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-border/40 pb-1 last:border-0 last:pb-0"
              >
                <dt className="font-medium text-muted-foreground">
                  {formatDetailKey(key)}
                </dt>
                <dd className="font-mono text-foreground break-all">
                  {formatDetailValue(value)}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}

type AuditFilters = {
  action: string;
  actor_id: string;
  page: string;
};

const INITIAL_FILTERS: AuditFilters = {
  action: '',
  actor_id: '',
  page: '1',
};

function AuditResults({
  filters,
  hasActiveFilters,
  resetFilters,
  onFilterActor,
  setPage,
}: {
  filters: AuditFilters;
  hasActiveFilters: boolean;
  resetFilters: () => void;
  onFilterActor: (actorId: string) => void;
  setPage: (page: number) => void;
}) {
  const { data } = useAudit(filters);

  return (
    <>
      {data.data.length ? (
        <>
          <div className="glass queue-table">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Entity</TableHead>
                  <TableHead>Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.data.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <Age ts={row.created_at} />
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <ActorCell
                        actor={row.actor}
                        activeActorId={filters.actor_id}
                        onFilterActor={onFilterActor}
                      />
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center rounded-full border border-border bg-surface-inset px-2.5 py-0.5 text-xs font-semibold text-foreground">
                        {formatAuditAction(row.action)}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <EntityCell
                        entityType={row.entity_type}
                        entityId={row.entity_id}
                      />
                    </TableCell>
                    <TableCell className="whitespace-normal align-top">
                      <AuditDetails data={row.data} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="queue-cards space-y-3">
            {data.data.map((row) => (
              <article key={row.id} className="glass space-y-3 rounded-2xl p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-full border border-border bg-surface-inset px-2.5 py-0.5 text-xs font-semibold text-foreground">
                    {formatAuditAction(row.action)}
                  </span>
                  <Age ts={row.created_at} />
                </div>
                <div className="space-y-1 text-sm">
                  <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Actor
                  </div>
                  <ActorCell
                    actor={row.actor}
                    activeActorId={filters.actor_id}
                    onFilterActor={onFilterActor}
                  />
                </div>
                <div className="space-y-1 text-sm">
                  <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Entity
                  </div>
                  <EntityCell
                    entityType={row.entity_type}
                    entityId={row.entity_id}
                  />
                </div>
                <div className="space-y-1 text-sm">
                  <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Details
                  </div>
                  <AuditDetails data={row.data} />
                </div>
              </article>
            ))}
          </div>
        </>
      ) : (
        <EmptyState
          variant={hasActiveFilters ? 'filtered' : 'empty'}
          icon={hasActiveFilters ? undefined : History}
          title={
            hasActiveFilters
              ? 'No matching audit entries'
              : 'No audit entries yet'
          }
          description={
            hasActiveFilters
              ? 'No audit entries match the selected action or actor.'
              : 'Administrative and operational audit records will appear here.'
          }
          action={
            hasActiveFilters ? (
              <Button type="button" variant="outline" onClick={resetFilters}>
                Reset filters
              </Button>
            ) : undefined
          }
        />
      )}
      <Pager data={data.pagination} setPage={setPage} />
    </>
  );
}

function Audit() {
  const [filters, setFilters] = useState<AuditFilters>(INITIAL_FILTERS);
  const deferredFilters = useDeferredValue(filters);
  const hasActiveFilters = Boolean(filters.action || filters.actor_id);

  function resetFilters() {
    setFilters(INITIAL_FILTERS);
  }

  return (
    <>
      <div className="glass space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="!mb-0">Filter audit entries</h2>
          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={resetFilters}
            >
              Clear filters
            </Button>
          )}
        </div>
        <div className="police-filters !my-0">
          <div className="space-y-1.5">
            <Label htmlFor="audit-filter-action">Action</Label>
            <select
              id="audit-filter-action"
              value={filters.action}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  action: event.target.value,
                  page: '1',
                }))
              }
            >
              <option value="">All actions</option>
              {actions.map((a) => (
                <option key={a} value={a}>
                  {formatAuditAction(a)}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="audit-filter-actor">Actor ID</Label>
            <Input
              id="audit-filter-actor"
              type="number"
              min="1"
              placeholder="Any actor ID"
              value={filters.actor_id}
              onChange={(event) => {
                if (event.target.validity.valid) {
                  setFilters((current) => ({
                    ...current,
                    actor_id: event.target.value,
                    page: '1',
                  }));
                }
              }}
            />
          </div>
        </div>
      </div>

      <SuspenseBoundary fallback={<TableSkeleton rows={5} />}>
        <AuditResults
          filters={deferredFilters}
          hasActiveFilters={hasActiveFilters}
          resetFilters={resetFilters}
          onFilterActor={(actorId) =>
            setFilters((current) => ({
              ...current,
              actor_id: actorId,
              page: '1',
            }))
          }
          setPage={(page) =>
            setFilters((current) => ({ ...current, page: String(page) }))
          }
        />
      </SuspenseBoundary>
    </>
  );
}

export function Component() {
  return (
    <ManagementPage
      title="Audit log"
      description="Inspect staff actions, linked records, and structured change details across the workspace."
    >
      <Audit />
    </ManagementPage>
  );
}

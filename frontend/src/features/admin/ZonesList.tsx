import { useState } from 'react';
import { Link } from 'react-router';
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Pencil,
  Plus,
  PowerOff,
  XCircle,
} from 'lucide-react';
import type { ZoneState } from '@contract/types';
import { EmptyState } from '@/components/EmptyState';
import { TableSkeleton } from '@/components/PageSkeletons';
import { SuspenseBoundary } from '@/components/SuspenseBoundary';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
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
import { ApiRequestError } from '@/lib/apiClient';
import { useAdminZones, useDeactivateZone } from './api';

type ZoneStatusFilter = 'all' | 'active' | 'inactive';

interface DeactivateTarget {
  zone: ZoneState;
  trigger: HTMLElement;
}

function formatThresholds(zone: ZoneState): string {
  const density = `${zone.warning_density} / ${zone.critical_density} p/m²`;
  if (
    zone.mode === 'COUNT' &&
    zone.warning_count !== null &&
    zone.critical_count !== null
  ) {
    return `${zone.warning_count} / ${zone.critical_count} people (${density})`;
  }
  return density;
}

function ZoneActiveBadge({ active }: { active: boolean }) {
  return active ? (
    <span className="bg-safe-bg text-safe border-safe/30 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold">
      <CheckCircle2 size={13} aria-hidden />
      Active
    </span>
  ) : (
    <span className="bg-muted text-muted-foreground inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold">
      <XCircle size={13} aria-hidden />
      Inactive
    </span>
  );
}

function ZoneRowActions({
  zone,
  onRequestDeactivate,
}: {
  zone: ZoneState;
  onRequestDeactivate: (target: DeactivateTarget) => void;
}) {
  return (
    <>
      <Button asChild variant="outline" className="min-h-11 gap-1.5">
        <Link to={`/admin/zones/${zone.id}/edit`}>
          <Pencil size={15} aria-hidden />
          Edit
        </Link>
      </Button>
      {zone.is_active && (
        <Button
          type="button"
          variant="outline"
          className="min-h-11 gap-1.5"
          onClick={(event) =>
            onRequestDeactivate({
              zone,
              trigger: event.currentTarget,
            })
          }
        >
          <PowerOff size={15} aria-hidden />
          Deactivate
        </Button>
      )}
    </>
  );
}

function DeactivateDialog({
  target,
  onConflictAlert,
  close,
}: {
  target: DeactivateTarget;
  onConflictAlert: (zone: ZoneState) => void;
  close: () => void;
}) {
  const { zone, trigger } = target;
  const deactivateMutation = useDeactivateZone();

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !deactivateMutation.isPending) close();
      }}
    >
      <DialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          (trigger.isConnected
            ? trigger
            : document.getElementById('main')
          )?.focus();
        }}
      >
        <DialogTitle>Deactivate &ldquo;{zone.name}&rdquo;?</DialogTitle>
        <DialogDescription>
          Visitors and monitoring streams will stop tracking this zone, and its
          name can be reused later. Zones with an open alert cannot be
          deactivated.
        </DialogDescription>
        <div className="police-actions justify-end pt-2">
          <DialogClose asChild>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={deactivateMutation.isPending}
            >
              Cancel
            </Button>
          </DialogClose>
          <Button
            type="button"
            className="min-h-11"
            pending={deactivateMutation.isPending}
            pendingText="Deactivating..."
            onClick={() =>
              deactivateMutation.mutate(zone.id, {
                onError: (error) => {
                  if (
                    error instanceof ApiRequestError &&
                    error.status === 409
                  ) {
                    onConflictAlert(zone);
                  }
                },
                onSettled: close,
              })
            }
          >
            Confirm deactivate
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ZonesTableBody({
  onRequestDeactivate,
  conflictZone,
  clearConflict,
}: {
  onRequestDeactivate: (target: DeactivateTarget) => void;
  conflictZone: ZoneState | null;
  clearConflict: () => void;
}) {
  const { data: zones } = useAdminZones();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ZoneStatusFilter>('all');

  if (!zones.length) {
    return (
      <EmptyState
        title="No zones configured"
        description="Draw your first monitored venue zone on the map to begin crowd counting."
        action={
          <Button asChild className="min-h-11 gap-1.5">
            <Link to="/admin/zones/new">
              <Plus size={16} aria-hidden />
              New zone
            </Link>
          </Button>
        }
      />
    );
  }

  const query = search.trim().toLowerCase();
  const hasFilters = query !== '' || statusFilter !== 'all';
  const filteredZones = zones.filter((zone) => {
    if (statusFilter === 'active' && !zone.is_active) return false;
    if (statusFilter === 'inactive' && zone.is_active) return false;
    if (query && !zone.name.toLowerCase().includes(query)) return false;
    return true;
  });

  function resetFilters() {
    setSearch('');
    setStatusFilter('all');
  }

  return (
    <div className="space-y-4">
      {conflictZone && (
        <div
          role="alert"
          className="bg-critical-bg text-critical border-critical/40 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle size={18} aria-hidden />
            <span>
              Resolve its alert first before deactivating{' '}
              <strong>{conflictZone.name}</strong>.
            </span>
          </div>
          <div className="flex items-center gap-2">
            {conflictZone.open_alert_id && (
              <Link
                to={`/police/alerts/${conflictZone.open_alert_id}`}
                className="inline-flex min-h-11 items-center underline"
              >
                Open alert #{conflictZone.open_alert_id}
              </Link>
            )}
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={clearConflict}
            >
              Dismiss
            </Button>
          </div>
        </div>
      )}

      <div className="glass space-y-3">
        <div className="police-filters items-end">
          <div className="space-y-1.5">
            <Label htmlFor="zones-search">Search zones</Label>
            <Input
              id="zones-search"
              type="search"
              placeholder="Search by zone name..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="zones-status-filter">Status</Label>
            <select
              id="zones-status-filter"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as ZoneStatusFilter)
              }
            >
              <option value="all">All</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-muted-foreground">
            Showing {filteredZones.length} of {zones.length}{' '}
            {zones.length === 1 ? 'zone' : 'zones'}
          </span>
          {hasFilters && filteredZones.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={resetFilters}
            >
              Reset filters
            </Button>
          )}
        </div>
      </div>

      {!filteredZones.length ? (
        <EmptyState
          variant="filtered"
          title="No matching zones"
          description="No zones match the current name search or status filter."
          action={
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={resetFilters}
            >
              Reset filters
            </Button>
          }
        />
      ) : (
        <>
          <div className="glass queue-table">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Mode</TableHead>
                  <TableHead>Thresholds</TableHead>
                  <TableHead>Area</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Sources</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredZones.map((zone) => (
                  <TableRow key={zone.id}>
                    <TableCell className="font-semibold">
                      <div className="flex items-center gap-2">
                        <MapPin size={15} aria-hidden />
                        <span>{zone.name}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      {zone.mode === 'COUNT' ? 'Count' : 'Density'}
                    </TableCell>
                    <TableCell>{formatThresholds(zone)}</TableCell>
                    <TableCell>{zone.area_m2.toFixed(1)} m²</TableCell>
                    <TableCell>
                      <ZoneActiveBadge active={zone.is_active} />
                    </TableCell>
                    <TableCell>
                      <Link
                        to={`/admin/sources?zone_id=${zone.id}`}
                        className="inline-flex min-h-11 items-center underline"
                      >
                        {zone.sources.length}{' '}
                        {zone.sources.length === 1 ? 'source' : 'sources'}
                      </Link>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="police-actions justify-end">
                        <ZoneRowActions
                          zone={zone}
                          onRequestDeactivate={onRequestDeactivate}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="glass queue-cards">
            {filteredZones.map((zone) => (
              <article key={zone.id} className="alert-card">
                <div className="flex w-full flex-wrap items-center justify-between gap-2">
                  <strong className="inline-flex items-center gap-1.5">
                    <MapPin size={15} aria-hidden />
                    {zone.name}
                  </strong>
                  <ZoneActiveBadge active={zone.is_active} />
                </div>
                <p className="w-full text-sm">
                  {zone.mode === 'COUNT' ? 'Count' : 'Density'} ·{' '}
                  {formatThresholds(zone)} · {zone.area_m2.toFixed(1)} m²
                </p>
                <div className="police-actions w-full justify-between">
                  <Link
                    to={`/admin/sources?zone_id=${zone.id}`}
                    className="inline-flex min-h-11 items-center underline"
                  >
                    {zone.sources.length}{' '}
                    {zone.sources.length === 1 ? 'source' : 'sources'}
                  </Link>
                  <div className="police-actions">
                    <ZoneRowActions
                      zone={zone}
                      onRequestDeactivate={onRequestDeactivate}
                    />
                  </div>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function AdminZonesPage() {
  const [deactivateTarget, setDeactivateTarget] =
    useState<DeactivateTarget | null>(null);
  const [conflictZone, setConflictZone] = useState<ZoneState | null>(null);

  return (
    <section className="police-page min-w-0">
      <header>
        <div>
          <p className="eyebrow">Workspace management</p>
          <h1>Zones</h1>
          <p className="text-muted-foreground text-sm">
            Draw venue zone polygons, configure Fruin density/count limits, and
            manage active zones.
          </p>
        </div>
        <Button asChild className="min-h-11 gap-1.5">
          <Link to="/admin/zones/new">
            <Plus size={16} aria-hidden />
            New zone
          </Link>
        </Button>
      </header>

      <SuspenseBoundary fallback={<TableSkeleton />}>
        <ZonesTableBody
          onRequestDeactivate={setDeactivateTarget}
          conflictZone={conflictZone}
          clearConflict={() => setConflictZone(null)}
        />
      </SuspenseBoundary>

      {deactivateTarget && (
        <DeactivateDialog
          key={deactivateTarget.zone.id}
          target={deactivateTarget}
          onConflictAlert={(zone) => setConflictZone(zone)}
          close={() => setDeactivateTarget(null)}
        />
      )}
    </section>
  );
}

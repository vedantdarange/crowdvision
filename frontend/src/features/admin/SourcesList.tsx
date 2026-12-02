import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  Camera,
  CheckCircle2,
  Pencil,
  Plus,
  PowerOff,
  Radio,
  Video,
  WifiOff,
} from 'lucide-react';
import type { SourceInfo, ZoneState } from '@contract/types';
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
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Age } from '@/features/police/Alerts';
import { ApiRequestError } from '@/lib/apiClient';
import {
  useAdminSources,
  useAdminZones,
  useCreateAdminSource,
  useDisableAdminSource,
  useUpdateAdminSource,
} from './api';

type SourceActiveFilter = 'all' | 'active' | 'disabled';

const COVERAGE_HELPER =
  'the area your camera actually sees; smaller than the zone is fine';

const createSourceSchema = z.object({
  zone_id: z.coerce.number().int().min(1, 'Select a zone.'),
  name: z
    .string()
    .trim()
    .min(1, 'Enter a source name.')
    .max(255, 'Keep name under 255 characters.'),
  kind: z.enum(['WEBCAM', 'VIDEO_FILE']),
  coverage_area_m2: z.coerce
    .number({ error: 'Enter a valid coverage area.' })
    .min(1, 'Coverage must be at least 1 m².'),
});

type CreateSourceInputValues = z.input<typeof createSourceSchema>;
type CreateSourceValues = z.output<typeof createSourceSchema>;

const editSourceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a source name.')
    .max(255, 'Keep name under 255 characters.'),
  coverage_area_m2: z.coerce
    .number({ error: 'Enter a valid coverage area.' })
    .min(1, 'Coverage must be at least 1 m².'),
  is_active: z.boolean(),
});

type EditSourceInputValues = z.input<typeof editSourceSchema>;
type EditSourceValues = z.output<typeof editSourceSchema>;

function SourceActiveBadge({ active }: { active: boolean }) {
  return active ? (
    <span className="bg-safe-bg text-safe border-safe/30 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold">
      <CheckCircle2 size={12} aria-hidden />
      Active
    </span>
  ) : (
    <span className="bg-muted text-muted-foreground inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold">
      <PowerOff size={12} aria-hidden />
      Disabled
    </span>
  );
}

function SourceHealthBadge({ status }: { status: SourceInfo['status'] }) {
  return status === 'ONLINE' ? (
    <span className="bg-safe-bg text-safe border-safe/30 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold">
      <Radio size={12} aria-hidden />
      Online
    </span>
  ) : (
    <span className="bg-muted text-muted-foreground inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold">
      <WifiOff size={12} aria-hidden />
      Offline
    </span>
  );
}

function SourceFreshness({ lastFrameAt }: { lastFrameAt: string | null }) {
  if (!lastFrameAt) {
    return <span className="text-muted-foreground text-xs">No frames yet</span>;
  }
  return <Age ts={lastFrameAt} />;
}

function SourceKindLabel({ kind }: { kind: SourceInfo['kind'] }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {kind === 'WEBCAM' ? (
        <Camera size={14} aria-hidden />
      ) : (
        <Video size={14} aria-hidden />
      )}
      <span>{kind === 'WEBCAM' ? 'Webcam' : 'Video file'}</span>
    </span>
  );
}

function CreateSourceForm({
  zones,
  selectedZoneId,
}: {
  zones: ZoneState[];
  selectedZoneId: number | null;
}) {
  const activeZones = useMemo(
    () => zones.filter((zone) => zone.is_active),
    [zones],
  );
  const initialZone =
    activeZones.find((z) => z.id === selectedZoneId) ?? activeZones[0];

  const createMutation = useCreateAdminSource();

  const {
    register,
    control,
    watch,
    setValue,
    setError,
    reset,
    handleSubmit,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm<CreateSourceInputValues, unknown, CreateSourceValues>({
    resolver: zodResolver(createSourceSchema),
    defaultValues: {
      zone_id: initialZone?.id ?? 0,
      name: '',
      kind: 'WEBCAM',
      coverage_area_m2: initialZone
        ? Math.round(initialZone.area_m2 * 10) / 10
        : 10,
    },
  });

  const watchedZoneId = Number(watch('zone_id'));
  const currentZone =
    activeZones.find((z) => z.id === watchedZoneId) ?? initialZone;

  useEffect(() => {
    if (!currentZone || dirtyFields.coverage_area_m2) return;
    setValue('coverage_area_m2', Math.round(currentZone.area_m2 * 10) / 10);
  }, [currentZone, dirtyFields.coverage_area_m2, setValue]);

  if (!activeZones.length) {
    return null;
  }

  async function onSubmit(values: CreateSourceValues) {
    const zone = activeZones.find((z) => z.id === values.zone_id);
    if (!zone) {
      setError('zone_id', { message: 'Choose an active zone.' });
      return;
    }
    const maxCoverage = zone.area_m2 * 2;
    if (values.coverage_area_m2 > maxCoverage) {
      setError(
        'coverage_area_m2',
        {
          message: `Coverage must be between 1 and ${maxCoverage.toFixed(1)} m² (2x ${zone.name} area).`,
        },
        { shouldFocus: true },
      );
      return;
    }

    try {
      await createMutation.mutateAsync({
        zone_id: values.zone_id,
        name: values.name.trim(),
        kind: values.kind,
        coverage_area_m2: values.coverage_area_m2,
      });
      reset({
        zone_id: zone.id,
        name: '',
        kind: values.kind,
        coverage_area_m2: Math.round(zone.area_m2 * 10) / 10,
      });
    } catch (error) {
      if (
        error instanceof ApiRequestError &&
        error.status === 422 &&
        error.details
      ) {
        let mapped = false;
        const nameErr = error.details.name;
        if (Array.isArray(nameErr) && typeof nameErr[0] === 'string') {
          setError('name', { message: nameErr[0] }, { shouldFocus: !mapped });
          mapped = true;
        }
        const covErr = error.details.coverage_area_m2;
        if (Array.isArray(covErr) && typeof covErr[0] === 'string') {
          setError(
            'coverage_area_m2',
            { message: covErr[0] },
            { shouldFocus: !mapped },
          );
          mapped = true;
        }
        if (mapped) return;
      }
      setError('root', {
        message:
          error instanceof Error ? error.message : 'Could not create source.',
      });
    }
  }

  const isCreating = isSubmitting || createMutation.isPending;

  return (
    <form
      onSubmit={(e) => void handleSubmit(onSubmit)(e)}
      className="glass grid gap-4"
      noValidate
    >
      <h2>Add camera source</h2>

      <div className="police-filters">
        <div className="space-y-1.5">
          <Label htmlFor="admin-src-zone">Zone</Label>
          <Controller
            name="zone_id"
            control={control}
            render={({ field }) => (
              <select
                id="admin-src-zone"
                aria-invalid={Boolean(errors.zone_id)}
                value={String(field.value)}
                onChange={(e) => field.onChange(Number(e.target.value))}
              >
                {activeZones.map((zone) => (
                  <option key={zone.id} value={zone.id}>
                    {zone.name} ({zone.area_m2.toFixed(1)} m²)
                  </option>
                ))}
              </select>
            )}
          />
          {errors.zone_id && (
            <p role="alert" className="text-critical text-sm">
              {errors.zone_id.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="admin-src-name">Source name</Label>
          <Input
            id="admin-src-name"
            placeholder="E.g. Gate East Cam 2"
            aria-invalid={Boolean(errors.name)}
            {...register('name')}
          />
          {errors.name && (
            <p role="alert" className="text-critical text-sm">
              {errors.name.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="admin-src-kind">Kind</Label>
          <Controller
            name="kind"
            control={control}
            render={({ field }) => (
              <select
                id="admin-src-kind"
                value={field.value}
                onChange={(e) => field.onChange(e.target.value)}
              >
                <option value="WEBCAM">Webcam</option>
                <option value="VIDEO_FILE">Video file</option>
              </select>
            )}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="admin-src-coverage">Coverage area (m²)</Label>
          <Input
            id="admin-src-coverage"
            type="number"
            step="0.1"
            aria-invalid={Boolean(errors.coverage_area_m2)}
            {...register('coverage_area_m2')}
          />
          <p className="text-muted-foreground text-xs">
            {COVERAGE_HELPER}
            {currentZone
              ? ` (1 to ${(currentZone.area_m2 * 2).toFixed(1)} m²).`
              : '.'}
          </p>
          {errors.coverage_area_m2 && (
            <p role="alert" className="text-critical text-sm">
              {errors.coverage_area_m2.message}
            </p>
          )}
        </div>
      </div>

      {errors.root && (
        <p role="alert" className="text-critical text-sm font-medium">
          {errors.root.message}
        </p>
      )}

      <div>
        <Button
          type="submit"
          className="min-h-11 gap-2"
          pending={isCreating}
          pendingText="Adding source..."
        >
          <Plus size={16} aria-hidden />
          Add source
        </Button>
      </div>
    </form>
  );
}

function EditSourceDialog({
  source,
  zoneAreaM2,
  trigger,
  close,
}: {
  source: SourceInfo;
  zoneAreaM2: number;
  trigger: HTMLElement;
  close: () => void;
}) {
  const updateMutation = useUpdateAdminSource();

  const {
    register,
    control,
    setError,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<EditSourceInputValues, unknown, EditSourceValues>({
    resolver: zodResolver(editSourceSchema),
    defaultValues: {
      name: source.name,
      coverage_area_m2: source.coverage_area_m2,
      is_active: source.is_active,
    },
  });

  const maxCoverage = zoneAreaM2 * 2;
  const isUpdating = isSubmitting || updateMutation.isPending;

  async function onSubmit(values: EditSourceValues) {
    if (values.coverage_area_m2 > maxCoverage) {
      setError(
        'coverage_area_m2',
        {
          message: `Coverage must be between 1 and ${maxCoverage.toFixed(1)} m² (2x zone area).`,
        },
        { shouldFocus: true },
      );
      return;
    }
    try {
      await updateMutation.mutateAsync({
        id: source.id,
        name: values.name.trim(),
        coverage_area_m2: values.coverage_area_m2,
        is_active: values.is_active,
      });
      close();
    } catch (error) {
      if (
        error instanceof ApiRequestError &&
        error.status === 422 &&
        error.details
      ) {
        let mapped = false;
        const nameErr = error.details.name;
        if (Array.isArray(nameErr) && typeof nameErr[0] === 'string') {
          setError('name', { message: nameErr[0] }, { shouldFocus: !mapped });
          mapped = true;
        }
        const covErr = error.details.coverage_area_m2;
        if (Array.isArray(covErr) && typeof covErr[0] === 'string') {
          setError(
            'coverage_area_m2',
            { message: covErr[0] },
            { shouldFocus: !mapped },
          );
          mapped = true;
        }
        if (mapped) return;
      }
      setError('root', {
        message:
          error instanceof Error ? error.message : 'Could not update source.',
      });
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isUpdating) close();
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
        <DialogTitle>Edit source &ldquo;{source.name}&rdquo;</DialogTitle>
        <DialogDescription>
          Update source name, camera field-of-view coverage, or active state.
        </DialogDescription>
        <form
          className="grid gap-3"
          onSubmit={(e) => void handleSubmit(onSubmit)(e)}
          noValidate
        >
          <div className="space-y-1.5">
            <Label htmlFor="edit-src-name">Name</Label>
            <Input
              id="edit-src-name"
              aria-invalid={Boolean(errors.name)}
              {...register('name')}
            />
            {errors.name && (
              <p role="alert" className="text-critical text-sm">
                {errors.name.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-src-coverage">Coverage area (m²)</Label>
            <Input
              id="edit-src-coverage"
              type="number"
              step="0.1"
              aria-invalid={Boolean(errors.coverage_area_m2)}
              {...register('coverage_area_m2')}
            />
            <p className="text-muted-foreground text-xs">
              {COVERAGE_HELPER} (1 to {maxCoverage.toFixed(1)} m²).
            </p>
            {errors.coverage_area_m2 && (
              <p role="alert" className="text-critical text-sm">
                {errors.coverage_area_m2.message}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <Label htmlFor="edit-src-active">Active source</Label>
            <Controller
              name="is_active"
              control={control}
              render={({ field }) => (
                <Switch
                  id="edit-src-active"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              )}
            />
          </div>

          {errors.root && (
            <p role="alert" className="text-critical text-sm">
              {errors.root.message}
            </p>
          )}

          <div className="police-actions justify-end pt-1">
            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                disabled={isUpdating}
              >
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              className="min-h-11"
              pending={isUpdating}
              pendingText="Saving..."
            >
              Save changes
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DisableSourceDialog({
  source,
  trigger,
  close,
}: {
  source: SourceInfo;
  trigger: HTMLElement;
  close: () => void;
}) {
  const disableMutation = useDisableAdminSource();

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !disableMutation.isPending) close();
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
        <DialogTitle>Disable &ldquo;{source.name}&rdquo;?</DialogTitle>
        <DialogDescription>
          Frames from this source will stop updating its zone until re-enabled.
        </DialogDescription>
        <div className="police-actions justify-end pt-2">
          <DialogClose asChild>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={disableMutation.isPending}
            >
              Cancel
            </Button>
          </DialogClose>
          <Button
            type="button"
            className="min-h-11"
            pending={disableMutation.isPending}
            pendingText="Disabling..."
            onClick={() =>
              disableMutation.mutate(source.id, { onSettled: close })
            }
          >
            Confirm disable
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SourceRowActions({
  source,
  zoneAreaM2,
  onEdit,
  onDisable,
}: {
  source: SourceInfo;
  zoneAreaM2: number;
  onEdit: (target: {
    source: SourceInfo;
    zoneAreaM2: number;
    trigger: HTMLElement;
  }) => void;
  onDisable: (target: { source: SourceInfo; trigger: HTMLElement }) => void;
}) {
  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="min-h-11 gap-1.5"
        onClick={(event) =>
          onEdit({
            source,
            zoneAreaM2,
            trigger: event.currentTarget,
          })
        }
      >
        <Pencil size={15} aria-hidden />
        Edit
      </Button>
      {source.is_active && (
        <Button
          type="button"
          variant="outline"
          className="min-h-11 gap-1.5"
          onClick={(event) =>
            onDisable({
              source,
              trigger: event.currentTarget,
            })
          }
        >
          <PowerOff size={15} aria-hidden />
          Disable
        </Button>
      )}
    </>
  );
}

function SourcesContent({
  filterZoneId,
  setFilterZoneId,
}: {
  filterZoneId: number | null;
  setFilterZoneId: (id: number | null) => void;
}) {
  const { data: zones } = useAdminZones();
  const { data: sources } = useAdminSources('all');

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<SourceActiveFilter>('all');
  const [editTarget, setEditTarget] = useState<{
    source: SourceInfo;
    zoneAreaM2: number;
    trigger: HTMLElement;
  } | null>(null);
  const [disableTarget, setDisableTarget] = useState<{
    source: SourceInfo;
    trigger: HTMLElement;
  } | null>(null);

  const activeZones = useMemo(
    () => zones.filter((zone) => zone.is_active),
    [zones],
  );

  if (!activeZones.length) {
    return (
      <EmptyState
        title="Create a zone first"
        description="Camera sources belong to a monitored zone. Draw a zone before adding sources."
        action={
          <Button asChild className="min-h-11">
            <Link to="/admin/zones/new">New zone</Link>
          </Button>
        }
      />
    );
  }

  const query = searchQuery.trim().toLowerCase();
  const hasFilters =
    filterZoneId !== null || query !== '' || activeFilter !== 'all';

  function resetFilters() {
    setFilterZoneId(null);
    setSearchQuery('');
    setActiveFilter('all');
  }

  const zoneGroups = activeZones
    .filter((zone) => filterZoneId === null || zone.id === filterZoneId)
    .map((zone) => {
      const zoneAllSources = sources.filter((s) => s.zone_id === zone.id);
      const zoneMatchesQuery =
        query !== '' && zone.name.toLowerCase().includes(query);
      const filteredSources = zoneAllSources.filter((src) => {
        if (activeFilter === 'active' && !src.is_active) return false;
        if (activeFilter === 'disabled' && src.is_active) return false;
        if (
          query &&
          !zoneMatchesQuery &&
          !src.name.toLowerCase().includes(query)
        ) {
          return false;
        }
        return true;
      });
      const includeEmptyZone =
        zoneAllSources.length === 0 &&
        activeFilter === 'all' &&
        (query === '' || zoneMatchesQuery);
      return {
        zone,
        sources: filteredSources,
        includeEmptyZone,
      };
    })
    .filter((group) => group.sources.length > 0 || group.includeEmptyZone);

  const activeZoneIdSet = new Set(activeZones.map((zone) => zone.id));
  const totalSources = sources.filter((src) =>
    activeZoneIdSet.has(src.zone_id),
  ).length;
  const visibleSourceCount = zoneGroups.reduce(
    (sum, group) => sum + group.sources.length,
    0,
  );

  return (
    <div className="space-y-5">
      <CreateSourceForm zones={zones} selectedZoneId={filterZoneId} />

      <div className="glass space-y-3">
        <div className="police-filters items-end">
          <div className="space-y-1.5">
            <Label htmlFor="sources-search">Search zone or source</Label>
            <Input
              id="sources-search"
              type="search"
              placeholder="Search by zone or source name..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sources-zone-filter">Filter by zone</Label>
            <select
              id="sources-zone-filter"
              value={filterZoneId !== null ? String(filterZoneId) : ''}
              onChange={(e) =>
                setFilterZoneId(e.target.value ? Number(e.target.value) : null)
              }
            >
              <option value="">All active zones</option>
              {activeZones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sources-active-filter">Active state</Label>
            <select
              id="sources-active-filter"
              value={activeFilter}
              onChange={(event) =>
                setActiveFilter(event.target.value as SourceActiveFilter)
              }
            >
              <option value="all">All</option>
              <option value="active">Active</option>
              <option value="disabled">Disabled</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-muted-foreground">
            Showing {visibleSourceCount} of {totalSources}{' '}
            {totalSources === 1 ? 'source' : 'sources'} across{' '}
            {zoneGroups.length} {zoneGroups.length === 1 ? 'zone' : 'zones'}
          </span>
          {hasFilters && zoneGroups.length > 0 && (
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

      {!zoneGroups.length ? (
        <EmptyState
          variant="filtered"
          title="No matching sources"
          description="No camera sources match the current zone, search, or active-state filter."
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
        zoneGroups.map(({ zone, sources: zoneSources }) => (
          <section
            key={zone.id}
            className="glass space-y-3"
            aria-label={`Sources in ${zone.name}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2>
                {zone.name}{' '}
                <span className="text-muted-foreground text-sm font-normal">
                  (zone area {zone.area_m2.toFixed(1)} m²)
                </span>
              </h2>
              <span className="text-muted-foreground text-xs">
                {zoneSources.length}{' '}
                {zoneSources.length === 1 ? 'source' : 'sources'}
              </span>
            </div>

            {!zoneSources.length ? (
              <p className="text-muted-foreground text-sm">
                No camera sources configured for this zone yet.
              </p>
            ) : (
              <>
                <div className="queue-table">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Kind</TableHead>
                        <TableHead>Coverage area</TableHead>
                        <TableHead>Configured</TableHead>
                        <TableHead>Live health</TableHead>
                        <TableHead>Last frame</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {zoneSources.map((src) => (
                        <TableRow key={src.id}>
                          <TableCell className="font-semibold">
                            {src.name}
                          </TableCell>
                          <TableCell>
                            <SourceKindLabel kind={src.kind} />
                          </TableCell>
                          <TableCell>
                            {src.coverage_area_m2.toFixed(1)} m²
                          </TableCell>
                          <TableCell>
                            <SourceActiveBadge active={src.is_active} />
                          </TableCell>
                          <TableCell>
                            <SourceHealthBadge status={src.status} />
                          </TableCell>
                          <TableCell>
                            <SourceFreshness lastFrameAt={src.last_frame_at} />
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="police-actions justify-end">
                              <SourceRowActions
                                source={src}
                                zoneAreaM2={zone.area_m2}
                                onEdit={setEditTarget}
                                onDisable={setDisableTarget}
                              />
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <div className="queue-cards">
                  {zoneSources.map((src) => (
                    <article key={src.id} className="alert-card">
                      <div className="flex w-full flex-wrap items-center justify-between gap-2">
                        <strong>{src.name}</strong>
                        <SourceKindLabel kind={src.kind} />
                      </div>
                      <dl className="grid w-full grid-cols-1 gap-x-4 gap-y-1.5 text-sm sm:grid-cols-2">
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-muted-foreground">Configured</dt>
                          <dd>
                            <SourceActiveBadge active={src.is_active} />
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-muted-foreground">Live health</dt>
                          <dd>
                            <SourceHealthBadge status={src.status} />
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-muted-foreground">Coverage</dt>
                          <dd>{src.coverage_area_m2.toFixed(1)} m²</dd>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-muted-foreground">Last frame</dt>
                          <dd>
                            <SourceFreshness lastFrameAt={src.last_frame_at} />
                          </dd>
                        </div>
                      </dl>
                      <div className="police-actions w-full">
                        <SourceRowActions
                          source={src}
                          zoneAreaM2={zone.area_m2}
                          onEdit={setEditTarget}
                          onDisable={setDisableTarget}
                        />
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>
        ))
      )}

      {editTarget && (
        <EditSourceDialog
          key={editTarget.source.id}
          source={editTarget.source}
          zoneAreaM2={editTarget.zoneAreaM2}
          trigger={editTarget.trigger}
          close={() => setEditTarget(null)}
        />
      )}

      {disableTarget && (
        <DisableSourceDialog
          key={disableTarget.source.id}
          source={disableTarget.source}
          trigger={disableTarget.trigger}
          close={() => setDisableTarget(null)}
        />
      )}
    </div>
  );
}

export function AdminSourcesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawZone = searchParams.get('zone_id');
  const parsedZone = rawZone ? Number(rawZone) : null;
  const filterZoneId =
    parsedZone !== null && Number.isFinite(parsedZone) && parsedZone > 0
      ? parsedZone
      : null;

  function handleZoneFilterChange(id: number | null) {
    if (id === null) {
      setSearchParams({});
    } else {
      setSearchParams({ zone_id: String(id) });
    }
  }

  return (
    <section className="police-page min-w-0">
      <header>
        <div>
          <p className="eyebrow">Workspace management</p>
          <h1>Sources</h1>
          <p className="text-muted-foreground text-sm">
            Configure cameras and video sources per zone with calibrated
            field-of-view coverage areas.
          </p>
        </div>
      </header>

      <SuspenseBoundary fallback={<TableSkeleton />}>
        <SourcesContent
          filterZoneId={filterZoneId}
          setFilterZoneId={handleZoneFilterChange}
        />
      </SuspenseBoundary>
    </section>
  );
}

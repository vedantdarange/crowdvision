import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ErrorBoundary } from 'react-error-boundary';
import {
  CheckCircle2,
  Eye,
  MapPin,
  RotateCcw,
  Siren,
  X,
  XCircle,
} from 'lucide-react';
import type {
  Report,
  ReportKind,
  ReportStatus,
  ZoneState,
} from '@contract/types';
import { EmptyState } from '@/components/EmptyState';
import { SuspenseBoundary } from '@/components/SuspenseBoundary';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { Age } from '@/features/police/Alerts';
import { useZones } from '@/features/police/data';
import { formatDensity } from '@/lib/format';
import {
  compareReportsPendingFirst,
  useReports,
  useReviewReport,
  type ReportFilters,
} from './api';
import { ReportKindBadge, ReportStatusChip } from './ReportStatusBadge';

const ReportPinMap = lazy(() => import('./ReportPinMap'));

const KIND_LABELS: Record<ReportKind, string> = {
  SOS: 'SOS',
  CROWD: 'Crowd photo',
};

const STATUS_LABELS: Record<ReportStatus, string> = {
  PENDING: 'Pending',
  VERIFIED: 'Verified',
  DISMISSED: 'Dismissed',
};

interface ReviewSelection {
  report: Report;
  status: 'VERIFIED' | 'DISMISSED';
  trigger: HTMLElement;
}

function ReviewDialog({
  selection,
  close,
}: {
  selection: ReviewSelection;
  close: () => void;
}) {
  const { report, status, trigger } = selection;
  const [note, setNote] = useState('');
  const reviewMutation = useReviewReport();
  const actionLabel = status === 'VERIFIED' ? 'Verify' : 'Dismiss';

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !reviewMutation.isPending) close();
      }}
    >
      <DialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          const fallbackCardBtn =
            document.querySelector<HTMLElement>(
              `[data-report-id="${report.id}"] button`,
            ) ?? undefined;
          (trigger.isConnected
            ? trigger
            : (fallbackCardBtn ?? document.getElementById('main'))
          )?.focus();
        }}
      >
        <DialogTitle>
          {actionLabel} report #{report.id}
        </DialogTitle>
        <DialogDescription>
          {report.kind === 'SOS'
            ? `SOS report (${report.sos_type ?? 'OTHER'})`
            : 'Crowd photo report'}{' '}
          in {report.zone_name ?? 'Outside monitored zones'} by{' '}
          {report.created_by.name}.
        </DialogDescription>
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (!reviewMutation.isPending) {
              reviewMutation.mutate(
                { report, status, review_note: note },
                { onSettled: close },
              );
            }
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="report-review-note">Optional review note</Label>
            <Textarea
              id="report-review-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={1000}
              rows={3}
              placeholder="E.g. Stewards dispatched to entrance barricade"
            />
          </div>
          <div className="police-actions justify-end">
            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                disabled={reviewMutation.isPending}
              >
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              className="min-h-11"
              pending={reviewMutation.isPending}
              pendingText={status === 'VERIFIED' ? 'Verifying…' : 'Dismissing…'}
            >
              Confirm {actionLabel.toLowerCase()}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ReportDetailPanel({
  report,
  zones,
  showMap,
  chooseReview,
}: {
  report: Report;
  zones: ZoneState[];
  showMap: boolean;
  chooseReview: (selection: ReviewSelection) => void;
}) {
  const isSos = report.kind === 'SOS';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <ReportKindBadge kind={report.kind} sosType={report.sos_type} />
        <ReportStatusChip status={report.status} />
      </div>

      {isSos && (
        <Alert variant="critical" role="status">
          <Siren aria-hidden="true" />
          <AlertTitle>Priority SOS request</AlertTitle>
          <AlertDescription>
            Confirm location on the map and coordinate responder dispatch.
          </AlertDescription>
        </Alert>
      )}

      <dl className="cv-inset grid grid-cols-1 gap-x-4 gap-y-2.5 p-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted-foreground">Zone</dt>
          <dd className="font-semibold text-foreground">
            {report.zone_name ?? 'Outside monitored zones'}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Reporter</dt>
          <dd className="font-medium text-foreground">
            {report.created_by.name}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Submitted</dt>
          <dd className="text-foreground">
            <Age ts={report.created_at} />
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">GPS coordinates</dt>
          <dd className="tabular-nums text-xs text-foreground">
            {report.lat.toFixed(5)}, {report.lng.toFixed(5)}
          </dd>
        </div>
        {report.kind === 'CROWD' && report.count !== null && (
          <div className="sm:col-span-2">
            <dt className="text-xs text-muted-foreground">Crowd estimate</dt>
            <dd className="font-medium text-foreground">
              {report.count} counted
              {report.density_hint !== null
                ? ` (≈ ${formatDensity(report.density_hint)} /m²)`
                : ''}
            </dd>
          </div>
        )}
      </dl>

      <div className="space-y-1">
        <span className="text-xs font-medium text-muted-foreground">
          Citizen note
        </span>
        <p className="text-sm text-foreground">
          {report.note || 'No note provided.'}
        </p>
      </div>

      {report.reviewed_at && (
        <div className="cv-inset space-y-1 p-3 text-xs text-muted-foreground">
          <p className="font-medium text-foreground">
            Reviewed by {report.reviewed_by?.name ?? 'Safety officer'} ·{' '}
            <Age ts={report.reviewed_at} />
          </p>
          {report.review_note && <p>&ldquo;{report.review_note}&rdquo;</p>}
        </div>
      )}

      {report.status === 'PENDING' && (
        <div className="police-actions pt-1">
          <Button
            type="button"
            className="min-h-11 gap-1.5"
            onClick={(event) =>
              chooseReview({
                report,
                status: 'VERIFIED',
                trigger: event.currentTarget,
              })
            }
          >
            <CheckCircle2 size={16} aria-hidden="true" />
            Verify
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 gap-1.5"
            onClick={(event) =>
              chooseReview({
                report,
                status: 'DISMISSED',
                trigger: event.currentTarget,
              })
            }
          >
            <XCircle size={16} aria-hidden="true" />
            Dismiss
          </Button>
        </div>
      )}

      {showMap && (
        <div className="police-map border border-border">
          <ErrorBoundary
            fallback={
              <p className="text-muted-foreground p-4 text-sm">
                Map unavailable. Location: {report.lat.toFixed(5)},{' '}
                {report.lng.toFixed(5)}
              </p>
            }
          >
            <Suspense
              fallback={
                <p className="text-muted-foreground p-4 text-sm">
                  Loading location map...
                </p>
              }
            >
              <ReportPinMap zones={zones} report={report} />
            </Suspense>
          </ErrorBoundary>
        </div>
      )}
    </div>
  );
}

function ReportQueueBody({
  filters,
  setPage,
  onClearFilters,
  focusId,
  chooseReview,
}: {
  filters: ReportFilters;
  setPage: (page: number) => void;
  onClearFilters: () => void;
  focusId: number | null;
  chooseReview: (selection: ReviewSelection) => void;
}) {
  const {
    data: { data: rawRows, pagination },
  } = useReports(filters);
  const { data: zones } = useZones();

  const filterKey = `${filters.kind ?? ''}|${filters.status ?? ''}|${filters.zone_id ?? ''}|${filters.page}|${filters.limit}`;
  const freshSorted = useMemo(
    () => [...rawRows].sort(compareReportsPendingFirst),
    [rawRows],
  );
  const freshIds = useMemo(() => freshSorted.map((r) => r.id), [freshSorted]);

  const [orderState, setOrderState] = useState<{ key: string; ids: number[] }>(
    () => ({
      key: filterKey,
      ids: freshIds,
    }),
  );

  // Re-snapshot sort order ONLY when filter/page changes (or when snapshot was empty),
  // never when an operator verifies/dismisses a report in place.
  useEffect(() => {
    if (
      orderState.key !== filterKey ||
      (orderState.ids.length === 0 && freshIds.length > 0)
    ) {
      setOrderState({ key: filterKey, ids: freshIds });
    }
  }, [orderState.key, orderState.ids.length, filterKey, freshIds]);

  const effectiveIds =
    orderState.key === filterKey && orderState.ids.length > 0
      ? orderState.ids
      : freshIds;

  const ordered = useMemo(() => {
    const byId = new Map(rawRows.map((r) => [r.id, r]));
    const kept = effectiveIds
      .map((id) => byId.get(id))
      .filter((r): r is Report => Boolean(r));
    const seen = new Set(kept.map((r) => r.id));
    const newcomers = freshSorted.filter((r) => !seen.has(r.id));
    return [...kept, ...newcomers];
  }, [rawRows, effectiveIds, freshSorted]);

  const orderPaused = useMemo(
    () =>
      ordered.length > 1 &&
      ordered.some((row, index) => freshSorted[index]?.id !== row.id),
    [ordered, freshSorted],
  );

  const [selectedPinId, setSelectedPinId] = useState<number | null>(focusId);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const cardRefs = useRef(new Map<number, HTMLElement>());
  const scrolledFocusRef = useRef<number | null>(null);

  useEffect(() => {
    if (focusId !== null) {
      setSelectedPinId(focusId);
    }
  }, [focusId]);

  useEffect(() => {
    if (focusId === null || scrolledFocusRef.current === focusId) return;
    const target = cardRefs.current.get(focusId);
    if (!target) return;
    scrolledFocusRef.current = focusId;
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'center',
      });
    }
  }, [focusId, ordered]);

  const activeReport =
    ordered.find((r) => r.id === selectedPinId) ??
    ordered.find((r) => r.id === focusId) ??
    ordered[0] ??
    null;

  const hasActiveFilter = Boolean(filters.kind || filters.status);
  const focusMissing =
    focusId !== null && !ordered.some((r) => r.id === focusId);

  if (!ordered.length) {
    return (
      <EmptyState
        variant={hasActiveFilter ? 'filtered' : 'empty'}
        title="No matching reports"
        description={
          hasActiveFilter
            ? 'No citizen reports match these filters.'
            : 'No crowd photos or SOS alerts have been submitted yet.'
        }
        action={
          hasActiveFilter ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={onClearFilters}
            >
              Reset filters
            </Button>
          ) : undefined
        }
      />
    );
  }

  return (
    <div className="police-grid items-start">
      <div className="space-y-3">
        {focusMissing && hasActiveFilter && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-3 text-sm"
          >
            <span>Report #{focusId} is hidden by the current filters.</span>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={onClearFilters}
            >
              Show all reports
            </Button>
          </div>
        )}

        {orderPaused && (
          <div
            role="status"
            className="cv-inset flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
          >
            <span className="text-muted-foreground">
              Order paused during review so cards stay in place.
            </span>
            <Button
              type="button"
              variant="outline"
              size="xs"
              className="gap-1.5"
              onClick={() => setOrderState({ key: filterKey, ids: freshIds })}
            >
              <RotateCcw size={13} aria-hidden="true" />
              Re-sort pending first
            </Button>
          </div>
        )}

        <ul className="space-y-3">
          {ordered.map((report) => {
            const isSos = report.kind === 'SOS';
            const isFocused = focusId === report.id;
            const isPinned = activeReport?.id === report.id;

            return (
              <li
                key={report.id}
                ref={(el) => {
                  if (el) cardRefs.current.set(report.id, el);
                  else cardRefs.current.delete(report.id);
                }}
                data-report-id={report.id}
                data-focused={isFocused ? 'true' : undefined}
                tabIndex={isFocused ? -1 : undefined}
                className={`space-y-2 rounded-xl border bg-card p-4 transition ${
                  isSos ? 'border-l-4 border-l-critical shadow-sm' : ''
                } ${isPinned && !isFocused ? 'border-primary/50 bg-accent/20' : ''} ${
                  isFocused ? 'ring-primary bg-primary/5 ring-2' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <ReportKindBadge
                      kind={report.kind}
                      sosType={report.sos_type}
                    />
                    <ReportStatusChip status={report.status} />
                    <span className="text-muted-foreground text-xs">
                      #{report.id} · {report.created_by.name}
                    </span>
                  </div>
                  <Age ts={report.created_at} />
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                  <strong>
                    {report.zone_name ?? 'Outside monitored zones'}
                  </strong>
                  <span className="text-muted-foreground text-xs">
                    GPS: {report.lat.toFixed(5)}, {report.lng.toFixed(5)}
                  </span>
                  {report.kind === 'CROWD' && report.count !== null && (
                    <span>
                      {report.count} counted
                      {report.density_hint !== null
                        ? ` (≈ ${formatDensity(report.density_hint)} /m²)`
                        : ''}
                    </span>
                  )}
                </div>

                {report.note && <p className="text-sm">{report.note}</p>}

                {report.reviewed_at && (
                  <p className="text-muted-foreground text-xs">
                    Reviewed by {report.reviewed_by?.name ?? 'Safety officer'} ·{' '}
                    <Age ts={report.reviewed_at} />
                    {report.review_note ? ` — "${report.review_note}"` : ''}
                  </p>
                )}

                <div className="police-actions pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11 gap-1.5"
                    aria-pressed={isPinned}
                    onClick={() => setSelectedPinId(report.id)}
                  >
                    <MapPin size={15} aria-hidden="true" />
                    {isPinned ? 'Showing pin' : 'Pin on map'}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11 gap-1.5 lg:hidden"
                    onClick={() => {
                      setSelectedPinId(report.id);
                      setMobileDetailOpen(true);
                    }}
                  >
                    <Eye size={15} aria-hidden="true" />
                    Inspect report
                  </Button>

                  {report.status === 'PENDING' && (
                    <>
                      <Button
                        type="button"
                        className="min-h-11 gap-1.5"
                        onClick={(event) =>
                          chooseReview({
                            report,
                            status: 'VERIFIED',
                            trigger: event.currentTarget,
                          })
                        }
                      >
                        <CheckCircle2 size={16} aria-hidden="true" />
                        Verify
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="min-h-11 gap-1.5"
                        onClick={(event) =>
                          chooseReview({
                            report,
                            status: 'DISMISSED',
                            trigger: event.currentTarget,
                          })
                        }
                      >
                        <XCircle size={16} aria-hidden="true" />
                        Dismiss
                      </Button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        {pagination.total_pages > 1 && (
          <div className="police-actions">
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={filters.page <= 1}
              onClick={() => setPage(filters.page - 1)}
            >
              Previous
            </Button>
            <span className="text-sm">
              Page {pagination.page} of {pagination.total_pages}
            </span>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={filters.page >= pagination.total_pages}
              onClick={() => setPage(filters.page + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </div>

      {activeReport && (
        <aside
          aria-label="Selected report details"
          className="glass h-fit space-y-4 lg:sticky lg:top-24"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="m-0">Report #{activeReport.id}</h2>
            <span className="text-xs text-muted-foreground">
              {activeReport.zone_name ?? 'Outside monitored zones'}
            </span>
          </div>

          <ReportDetailPanel
            report={activeReport}
            zones={zones}
            showMap={!mobileDetailOpen}
            chooseReview={chooseReview}
          />
        </aside>
      )}

      {activeReport && (
        <Sheet open={mobileDetailOpen} onOpenChange={setMobileDetailOpen}>
          <SheetContent
            side="bottom"
            className="max-h-[88vh] overflow-y-auto rounded-t-3xl p-5"
          >
            <SheetHeader className="p-0 pr-10">
              <SheetTitle>Report #{activeReport.id} details</SheetTitle>
              <SheetDescription>
                {activeReport.zone_name ?? 'Outside monitored zones'} ·{' '}
                {activeReport.lat.toFixed(5)}, {activeReport.lng.toFixed(5)}
              </SheetDescription>
            </SheetHeader>
            <ReportDetailPanel
              report={activeReport}
              zones={zones}
              showMap={mobileDetailOpen}
              chooseReview={(selection) => {
                setMobileDetailOpen(false);
                chooseReview(selection);
              }}
            />
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}

export function ReportReviewPage() {
  const [searchParams] = useSearchParams();
  const focusParam = searchParams.get('focus');
  const parsedFocus = focusParam ? Number(focusParam) : null;
  const focusId =
    parsedFocus !== null && Number.isFinite(parsedFocus) ? parsedFocus : null;

  const [kind, setKind] = useState<ReportKind | ''>('');
  const [status, setStatus] = useState<ReportStatus | ''>('');
  const [page, setPage] = useState(1);
  const [review, setReview] = useState<ReviewSelection | null>(null);

  const filters: ReportFilters = {
    kind,
    status,
    page,
    limit: 20,
  };

  function clearFilters() {
    setKind('');
    setStatus('');
    setPage(1);
  }

  const hasFilters = Boolean(kind || status);

  return (
    <section className="police-page">
      <header>
        <div>
          <h1>Report review</h1>
          <p className="text-muted-foreground text-sm">
            Citizen crowd reports and SOS requests sorted with pending items
            first.
          </p>
        </div>
      </header>

      <div className="space-y-3">
        <div className="police-filters">
          <label>
            Kind
            <select
              value={kind}
              onChange={(e) => {
                setKind(e.target.value as ReportKind | '');
                setPage(1);
              }}
            >
              <option value="">All kinds</option>
              <option value="SOS">SOS</option>
              <option value="CROWD">Crowd photo</option>
            </select>
          </label>
          <label>
            Status
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as ReportStatus | '');
                setPage(1);
              }}
            >
              <option value="">All (pending first)</option>
              <option value="PENDING">Pending</option>
              <option value="VERIFIED">Verified</option>
              <option value="DISMISSED">Dismissed</option>
            </select>
          </label>
        </div>

        {hasFilters && (
          <div
            role="region"
            aria-label="Active filters"
            className="flex flex-wrap items-center gap-2"
          >
            {kind && (
              <Button
                type="button"
                variant="secondary"
                size="xs"
                aria-label={`Remove kind filter ${KIND_LABELS[kind]}`}
                onClick={() => {
                  setKind('');
                  setPage(1);
                }}
              >
                <span>Kind: {KIND_LABELS[kind]}</span>
                <X size={13} aria-hidden="true" />
              </Button>
            )}
            {status && (
              <Button
                type="button"
                variant="secondary"
                size="xs"
                aria-label={`Remove status filter ${STATUS_LABELS[status]}`}
                onClick={() => {
                  setStatus('');
                  setPage(1);
                }}
              >
                <span>Status: {STATUS_LABELS[status]}</span>
                <X size={13} aria-hidden="true" />
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="xs"
              className="gap-1"
              onClick={clearFilters}
            >
              <RotateCcw size={13} aria-hidden="true" />
              Reset filters
            </Button>
          </div>
        )}
      </div>

      <SuspenseBoundary>
        <ReportQueueBody
          filters={filters}
          setPage={setPage}
          onClearFilters={clearFilters}
          focusId={focusId}
          chooseReview={setReview}
        />
      </SuspenseBoundary>

      {review && (
        <ReviewDialog
          key={`${review.report.id}-${review.status}`}
          selection={review}
          close={() => setReview(null)}
        />
      )}
    </section>
  );
}

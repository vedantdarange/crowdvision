import { useState } from 'react';
import { Link } from 'react-router';
import { ChevronDown, FileText, MapPin } from 'lucide-react';
import { EmptyState } from '@/components/EmptyState';
import { CopyButton } from '@/components/motion/MotionPrimitives';
import { DetailSkeleton } from '@/components/PageSkeletons';
import { SuspenseBoundary } from '@/components/SuspenseBoundary';
import { Button } from '@/components/ui/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Age } from '@/features/police/Alerts';
import { formatDensity } from '@/lib/format';
import { useMyReports } from './api';
import { ReportKindBadge, ReportStatusChip } from './ReportStatusBadge';

function MyReportsContent({
  page,
  setPage,
}: {
  page: number;
  setPage: (next: number) => void;
}) {
  const {
    data: { data: rows, pagination },
  } = useMyReports(page, 20);

  if (!rows.length && page === 1) {
    return (
      <EmptyState
        variant="empty"
        icon={FileText}
        title="No reports sent yet"
        description="Share a crowd photo or send an SOS report when you see congestion or need help."
        action={
          <>
            <Button asChild className="min-h-11">
              <Link to="/report/crowd">Report a crowd</Link>
            </Button>
            <Button asChild variant="outline" className="min-h-11">
              <Link to="/report/sos">Send SOS</Link>
            </Button>
          </>
        }
      />
    );
  }

  if (!rows.length && page > 1) {
    return (
      <EmptyState
        variant="filtered"
        icon={FileText}
        title="No reports on this page"
        description={`Page ${page} has no reports. Return to the first page to view your submitted reports.`}
        action={
          <>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => setPage(page - 1)}
            >
              Previous page
            </Button>
            <Button
              type="button"
              className="min-h-11"
              onClick={() => setPage(1)}
            >
              Go to page 1
            </Button>
          </>
        }
      />
    );
  }

  const ordered = [...rows].sort(
    (a, b) =>
      Date.parse(b.created_at) - Date.parse(a.created_at) || b.id - a.id,
  );

  return (
    <div className="space-y-4">
      <ul className="space-y-3">
        {ordered.map((report) => (
          <li
            key={report.id}
            className={`cv-panel space-y-3 p-4 sm:p-5 ${
              report.kind === 'SOS' ? 'border-l-4 border-l-critical' : ''
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <ReportKindBadge kind={report.kind} sosType={report.sos_type} />
              <ReportStatusChip status={report.status} />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-2.5 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                  <MapPin
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span>{report.zone_name ?? 'Outside monitored zones'}</span>
                </span>
                <span className="font-mono text-xs text-muted-foreground">
                  #{report.id}
                </span>
                <CopyButton
                  value={`#${report.id}`}
                  label="Copy"
                  copiedLabel="Copied"
                  ariaLabel={`Copy reference #${report.id}`}
                />
              </div>
              <span className="text-xs text-muted-foreground">
                <Age ts={report.created_at} />
              </span>
            </div>

            {report.kind === 'CROWD' && report.count !== null && (
              <p className="text-sm text-foreground">
                <span className="font-semibold tabular-nums">
                  {report.count} detected
                </span>
                {report.density_hint !== null
                  ? ` (≈ ${formatDensity(report.density_hint)} /m²)`
                  : ''}
              </p>
            )}

            {report.note && (
              <p className="text-sm text-foreground">{report.note}</p>
            )}

            {(report.reviewed_at || report.review_note) && (
              <div className="space-y-2 border-t border-border/70 pt-2.5 text-xs text-muted-foreground">
                {report.reviewed_at && (
                  <p>
                    Reviewed by {report.reviewed_by?.name ?? 'Safety officer'} ·{' '}
                    <Age ts={report.reviewed_at} />
                  </p>
                )}
                {report.review_note && (
                  <Collapsible defaultOpen>
                    <CollapsibleTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="group/note -ml-2 px-2.5 text-xs font-semibold text-foreground"
                      >
                        <ChevronDown
                          className="size-4 transition-transform duration-150 group-data-[state=open]/note:rotate-180"
                          aria-hidden="true"
                        />
                        Responder note
                      </Button>
                    </CollapsibleTrigger>
                    <CollapsibleContent className="pt-1.5">
                      <p className="cv-inset px-3 py-2 text-sm text-foreground">
                        {report.review_note}
                      </p>
                    </CollapsibleContent>
                  </Collapsible>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>

      {pagination.total_pages > 1 && (
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </Button>
          <span className="text-sm tabular-nums">
            Page {pagination.page} of {pagination.total_pages}
          </span>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={page >= pagination.total_pages}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}

export function MyReportsPage() {
  const [page, setPage] = useState(1);

  return (
    <section className="mx-auto max-w-3xl space-y-5 p-4 pb-12">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold">My reports</h1>
          <p className="text-sm text-muted-foreground">
            Live review status of crowd photos and SOS alerts you have
            submitted.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" className="min-h-11">
            <Link to="/report/crowd">Report crowd</Link>
          </Button>
          <Button asChild variant="outline" className="min-h-11">
            <Link to="/report/sos">Send SOS</Link>
          </Button>
        </div>
      </header>

      <SuspenseBoundary fallback={<DetailSkeleton />}>
        <MyReportsContent page={page} setPage={setPage} />
      </SuspenseBoundary>
    </section>
  );
}

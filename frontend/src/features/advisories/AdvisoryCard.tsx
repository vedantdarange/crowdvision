import { Link } from 'react-router';
import { Info, OctagonAlert, TriangleAlert } from 'lucide-react';
import type { Advisory } from '@contract/types';
import { TimeTooltip } from '@/components/TimeTooltip';
import { cn } from '@/lib/utils';

const SEVERITY_META = {
  INFO: {
    icon: Info,
    label: 'Info',
    badgeClass: 'border-border bg-info-bg text-info',
    cardClass: 'border-border',
  },
  WARNING: {
    icon: TriangleAlert,
    label: 'Warning',
    badgeClass: 'border-warning/35 bg-warning-bg text-warning',
    cardClass: 'border-warning/35',
  },
  URGENT: {
    icon: OctagonAlert,
    label: 'Urgent',
    badgeClass: 'border-critical/40 bg-critical-bg text-critical',
    cardClass: 'border-critical/40',
  },
} as const;

export type AdvisoryCardItem = Pick<
  Advisory,
  | 'title'
  | 'body'
  | 'severity'
  | 'zone_id'
  | 'zone_name'
  | 'created_at'
  | 'expires_at'
>;

export function AdvisoryCard({
  advisory,
  preview = false,
  headingLevel = 'h2',
  className,
}: {
  advisory: AdvisoryCardItem;
  preview?: boolean;
  headingLevel?: 'h2' | 'h3';
  className?: string;
}) {
  const meta = SEVERITY_META[advisory.severity];
  const Icon = meta.icon;
  const Heading = headingLevel;
  const scopeLabel = advisory.zone_name ?? 'All zones';

  return (
    <article
      className={cn('cv-panel space-y-2.5 p-4', meta.cardClass, className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold uppercase',
            meta.badgeClass,
          )}
        >
          <Icon size={14} aria-hidden="true" />
          <span>{advisory.severity}</span>
        </span>
        {advisory.zone_id && !preview ? (
          <Link
            to={`/zones/${advisory.zone_id}`}
            className="text-xs font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            {scopeLabel}
          </Link>
        ) : (
          <span className="text-xs font-medium text-muted-foreground">
            {scopeLabel}
          </span>
        )}
      </div>

      <Heading className="font-heading text-lg font-bold text-foreground">
        {advisory.title}
      </Heading>
      <p className="text-sm leading-relaxed text-foreground/90 whitespace-pre-line">
        {advisory.body}
      </p>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-muted-foreground">
        <span>
          Issued <TimeTooltip ts={advisory.created_at} />
        </span>
        {advisory.expires_at && (
          <span>
            · Expires <TimeTooltip ts={advisory.expires_at} mode="future" />
          </span>
        )}
      </div>
    </article>
  );
}

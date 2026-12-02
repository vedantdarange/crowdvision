import { useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router';
import {
  ArrowUpCircle,
  BellRing,
  ChevronDown,
  CircleCheck,
  Eye,
  MessageSquareText,
  OctagonAlert,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Video,
  VideoOff,
  type LucideIcon,
} from 'lucide-react';
import type { AlertEvent, AlertEventType } from '@contract/types';
import { Actions, Age, Status, label, useAlertDialog } from './Alerts';
import { useAlert, useZone } from './data';
import { LevelBadge } from '@/components/status/LevelBadge';
import { EmptyState } from '@/components/EmptyState';
import { SuspenseBoundary } from '@/components/SuspenseBoundary';
import { CopyButton } from '@/components/motion/MotionPrimitives';
import { Button } from '@/components/ui/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { PoliceMap } from './PoliceMap';

const EVENT_META: Record<
  AlertEventType,
  { icon: LucideIcon; toneClass: string }
> = {
  CREATED: {
    icon: OctagonAlert,
    toneClass: 'border-critical/40 bg-critical-bg text-critical',
  },
  ESCALATED: {
    icon: ArrowUpCircle,
    toneClass: 'border-critical/40 bg-critical-bg text-critical',
  },
  REMINDER: {
    icon: BellRing,
    toneClass: 'border-warning/35 bg-warning-bg text-warning',
  },
  ACKNOWLEDGED: {
    icon: Eye,
    toneClass: 'border-border bg-info-bg text-info',
  },
  RESPONDING: {
    icon: ShieldAlert,
    toneClass: 'border-border bg-info-bg text-info',
  },
  RESOLVED: {
    icon: CircleCheck,
    toneClass: 'border-safe/30 bg-safe-bg text-safe',
  },
  AUTO_CLEARED: {
    icon: Sparkles,
    toneClass: 'border-safe/30 bg-safe-bg text-safe',
  },
  REOPENED: {
    icon: RotateCcw,
    toneClass: 'border-warning/35 bg-warning-bg text-warning',
  },
  FEED_LOST: {
    icon: VideoOff,
    toneClass: 'border-warning/35 bg-warning-bg text-warning',
  },
  FEED_RESTORED: {
    icon: Video,
    toneClass: 'border-safe/30 bg-safe-bg text-safe',
  },
  NOTE: {
    icon: MessageSquareText,
    toneClass: 'border-border bg-muted text-foreground',
  },
};

function ExpandableNote({ text, limit }: { text: string; limit: number }) {
  const [open, setOpen] = useState(false);

  if (text.length <= limit) {
    return (
      <p className="text-sm text-foreground whitespace-pre-wrap">{text}</p>
    );
  }

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="space-y-1.5">
      {!open && (
        <p className="text-sm text-foreground">
          {text.slice(0, limit).trimEnd()}…
        </p>
      )}
      <CollapsibleContent>
        <p className="text-sm text-foreground whitespace-pre-wrap">{text}</p>
      </CollapsibleContent>
      <CollapsibleTrigger asChild>
        <Button type="button" variant="ghost" size="sm" className="h-auto px-2">
          <span>{open ? 'Show less' : 'Show full note'}</span>
          <ChevronDown
            aria-hidden="true"
            className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </Button>
      </CollapsibleTrigger>
    </Collapsible>
  );
}

export function Timeline({ events }: { events: AlertEvent[] }) {
  const ordered = [...events].sort(
    (a, b) =>
      Date.parse(a.created_at) - Date.parse(b.created_at) || a.id - b.id,
  );

  return (
    <section className="glass space-y-4">
      <h2>Timeline</h2>
      {!ordered.length ? (
        <EmptyState
          variant="empty"
          title="No events recorded"
          description="Lifecycle transitions and camera feed events for this alert will appear here."
        />
      ) : (
        <ol className="relative ml-4 space-y-5 border-l-2 border-border pl-6">
          {ordered.map((e) => {
            const title =
              e.type === 'FEED_LOST'
                ? 'Camera feed lost'
                : e.type === 'FEED_RESTORED'
                  ? 'Camera feed restored'
                  : e.type === 'CREATED' &&
                      e.data.reason === 'STILL_ACTIVE_AFTER_RESOLVE'
                    ? 'Raised again: still over the limit'
                    : label(e.type);
            const meta = EVENT_META[e.type];
            const Icon = meta.icon;
            const note =
              typeof e.data.note === 'string' && e.data.note.trim().length > 0
                ? e.data.note
                : null;

            return (
              <li key={e.id} className="timeline-item relative">
                <span
                  aria-hidden="true"
                  className={`absolute -left-[41px] top-0.5 flex size-8 items-center justify-center rounded-full border shadow-xs ${meta.toneClass}`}
                >
                  <Icon size={15} />
                </span>
                <div className="cv-inset space-y-1.5 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="font-semibold text-foreground">
                      {title}
                    </strong>
                    <span className="text-xs text-muted-foreground">
                      <Age ts={e.created_at} />
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Actor: {e.actor?.name ?? 'System'}
                  </p>
                  {note && <ExpandableNote text={note} limit={120} />}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function DetailMap({ id }: { id: number }) {
  const { data: zone } = useZone(id),
    navigate = useNavigate();
  return (
    <PoliceMap
      zones={[zone]}
      selected={id}
      select={() => void navigate('/police/zones/' + id)}
    />
  );
}

export function Detail() {
  const { id } = useParams(),
    { data: a } = useAlert(Number(id)),
    { choose, dialog } = useAlertDialog();

  return (
    <section className="police-page">
      <Link
        className="inline-flex min-h-11 items-center justify-self-start"
        to="/police/alerts"
      >
        Alert queue
      </Link>
      <header>
        <div className="flex flex-wrap items-center gap-3">
          <h1>
            {a.zone_name} · Alert #{a.id}
          </h1>
          <CopyButton
            value={`#${a.id}`}
            label="Copy"
            copiedLabel="Copied"
            ariaLabel={`Copy alert reference #${a.id}`}
          />
        </div>
      </header>

      <div className="police-grid">
        <section className="glass space-y-4">
          <h2>Alert summary</h2>
          <div className="police-actions">
            <LevelBadge level={a.level} />
            <Status alert={a} />
          </div>
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="cv-inset space-y-0.5 px-3.5 py-2.5">
              <dt className="text-xs font-medium text-muted-foreground">
                Peak level
              </dt>
              <dd className="text-sm font-semibold text-foreground">
                {label(a.peak_level)}
              </dd>
            </div>
            <div className="cv-inset space-y-0.5 px-3.5 py-2.5">
              <dt className="text-xs font-medium text-muted-foreground">
                Peak density
              </dt>
              <dd className="tabular-nums text-sm font-semibold text-foreground">
                {a.peak_density} people/m²
              </dd>
            </div>
            <div className="cv-inset space-y-0.5 px-3.5 py-2.5">
              <dt className="text-xs font-medium text-muted-foreground">
                Peak count
              </dt>
              <dd className="tabular-nums text-sm font-semibold text-foreground">
                {a.peak_count}
              </dd>
            </div>
            <div className="cv-inset space-y-0.5 px-3.5 py-2.5">
              <dt className="text-xs font-medium text-muted-foreground">
                Created
              </dt>
              <dd className="text-sm font-semibold text-foreground">
                <Age ts={a.created_at} />
              </dd>
            </div>
            {(['acknowledged', 'responding', 'resolved'] as const).map(
              (step) => (
                <div key={step} className="cv-inset space-y-0.5 px-3.5 py-2.5">
                  <dt className="text-xs font-medium text-muted-foreground">
                    {label(step)}
                  </dt>
                  <dd className="text-sm font-medium text-foreground">
                    {a[`${step}_at`] ? (
                      <>
                        {a[`${step}_by`]?.name ?? 'System'} ·{' '}
                        <Age ts={a[`${step}_at`]} />
                      </>
                    ) : (
                      '—'
                    )}
                  </dd>
                </div>
              ),
            )}
            {a.resolution_note && (
              <div className="cv-inset space-y-1 px-3.5 py-2.5 sm:col-span-2">
                <dt className="text-xs font-medium text-muted-foreground">
                  Resolution note
                </dt>
                <dd>
                  <ExpandableNote text={a.resolution_note} limit={140} />
                </dd>
              </div>
            )}
          </dl>
          <Actions alert={a} choose={choose} />
        </section>

        <section className="glass detail-map space-y-3">
          <h2>Zone location</h2>
          <SuspenseBoundary>
            <DetailMap id={a.zone_id} />
          </SuspenseBoundary>
          <Link
            className="inline-flex min-h-11 items-center"
            to={'/police/zones/' + a.zone_id}
          >
            Open zone live view
          </Link>
        </section>
      </div>

      <Timeline events={a.events} />
      {dialog}
    </section>
  );
}

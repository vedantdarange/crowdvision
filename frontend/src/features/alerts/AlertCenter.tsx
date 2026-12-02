import { Link } from 'react-router';
import { BellRing, OctagonAlert, Volume2, VolumeX } from 'lucide-react';
import type { Alert, Report } from '@contract/types';
import { Button } from '@/components/ui/button';
import { LevelBadge } from '@/components/status/LevelBadge';
import { useAlertAction, label } from '@/features/police/Alerts';
import { useConnection } from '@/features/realtime/RealtimeProvider';
import { useBannerFeed } from './useBannerFeed';
import { useAlertAudio } from './useAlertAudio';
import {
  useWebPush,
  type WebPushState,
  type WebPushStatus,
} from '@/features/push';
import { useAlertTitle } from './useAlertTitle';
import { cn } from '@/lib/utils';

type Entry = { key: string; critical: boolean; time: string } & (
  { alert: Alert } | { report: Report }
);

export function AlertBanner({
  entry,
  acknowledge,
}: {
  entry: Entry;
  acknowledge: (a: Alert) => void;
}) {
  return (
    <div
      role="alert"
      aria-live="assertive"
      className={cn(
        'flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border px-3.5 py-2 text-sm shadow-xs',
        entry.critical
          ? 'border-critical/45 bg-critical-bg/95 text-foreground'
          : 'border-warning/35 bg-card text-card-foreground',
      )}
    >
      {'alert' in entry ? (
        <>
          <strong className="font-semibold">{entry.alert.zone_name}</strong>
          <LevelBadge level={entry.alert.level} size="sm" />
          <span className="tabular-nums">
            Peak {entry.alert.peak_density} people/m²
          </span>
          <button
            type="button"
            className="min-h-11 rounded-md px-1.5 font-semibold underline underline-offset-4 hover:text-primary"
            onClick={() => acknowledge(entry.alert)}
          >
            Acknowledge
          </button>
          <Link
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-2 font-medium underline underline-offset-4 hover:text-primary"
            to={'/police/alerts/' + entry.alert.id}
          >
            Open
          </Link>
        </>
      ) : (
        <>
          <span className="inline-flex items-center gap-1.5 font-semibold text-critical">
            <OctagonAlert className="size-4 shrink-0" aria-hidden="true" />
            <strong>SOS - {label(entry.report.sos_type!)}</strong>
          </span>
          <span>{entry.report.zone_name ?? 'location outside zones'}</span>
          <Link
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-2 font-medium underline underline-offset-4 hover:text-primary"
            to={'/police/reports?focus=' + entry.report.id}
          >
            Open
          </Link>
        </>
      )}
    </div>
  );
}

const PUSH_STATUS_LABELS: Record<WebPushStatus, string> = {
  on: 'Push: On',
  off: 'Push: Off',
  blocked: 'Push: Blocked',
  unsupported: 'Push: Unsupported',
};

function ArmAlertsButton({
  audio,
  push,
}: {
  audio: ReturnType<typeof useAlertAudio>;
  push: WebPushState;
}) {
  const statusNotice =
    push.status === 'blocked'
      ? (push.notice ?? audio.notice)
      : (audio.notice ?? push.notice);

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {audio.armed ? (
        <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-safe/30 bg-safe-bg px-3 py-1 text-xs font-semibold text-safe">
          Alerts armed
        </span>
      ) : (
        <button
          type="button"
          title={
            audio.intent
              ? 'Tap again to enable audio on this page'
              : 'Arm alerts'
          }
          onClick={audio.arm}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-warning/40 bg-warning-bg px-3.5 text-sm font-semibold text-warning transition-colors hover:opacity-90"
        >
          <BellRing size={18} aria-hidden />
          Alerts not armed - tap to enable
        </button>
      )}
      {audio.armed && push.status === 'off' && push.supported && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          pending={push.busy}
          pendingText="Enabling push..."
          onClick={() => void push.subscribe()}
        >
          {push.canRetry ? 'Retry background push' : 'Enable background push'}
        </Button>
      )}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={audio.toggleMute}
        aria-pressed={audio.muted}
      >
        {audio.muted ? (
          <VolumeX size={18} aria-hidden />
        ) : (
          <Volume2 size={18} aria-hidden />
        )}
        Mute alert sound
      </Button>
      <span
        data-push-status={push.status}
        className="rounded-full border border-border bg-muted px-2.5 py-1 text-xs font-medium text-foreground"
      >
        {PUSH_STATUS_LABELS[push.status]}
      </span>
      <small className="text-xs text-muted-foreground">
        Check volume / silent switch
      </small>
      {statusNotice && (
        <small role="status" className="text-xs text-muted-foreground">
          {statusNotice}
        </small>
      )}
    </div>
  );
}

export function AlertCenter() {
  const feed = useBannerFeed();
  const mutation = useAlertAction();
  const disconnected = useConnection((s) => s.status !== 'connected');
  const entries: Entry[] = [
    ...feed.alerts.map((alert) => ({
      alert,
      key: 'a' + alert.id,
      critical: alert.level === 'CRITICAL',
      time: alert.created_at,
    })),
    ...feed.reports.map((report) => ({
      report,
      key: 'r' + report.id,
      critical: true,
      time: report.created_at,
    })),
  ].sort(
    (a, b) =>
      Number(b.critical) - Number(a.critical) ||
      b.time.localeCompare(a.time) ||
      a.key.localeCompare(b.key),
  );
  const keys = (critical: boolean) =>
    entries
      .filter((e) => e.critical === critical)
      .map((e) => e.key)
      .sort()
      .join(',');
  const push = useWebPush();
  const audio = useAlertAudio(keys(true), keys(false), {
    onPermissionResult: (permission) => {
      push.reportPermission(permission);
      if (permission === 'granted') {
        void push.subscribe('granted');
      }
    },
  });
  useAlertTitle(entries.length);

  return (
    <section
      aria-label="Alert center"
      className={cn(
        'sticky z-20 mt-3 grid max-h-[45svh] gap-2 overflow-y-auto rounded-2xl border border-border bg-card/95 px-4 py-2.5 shadow-sm backdrop-blur-md',
        disconnected ? 'top-11' : 'top-0',
      )}
    >
      <ArmAlertsButton audio={audio} push={push} />
      {feed.failed && (
        <p className="text-sm text-critical">
          Could not sync alert banners.{' '}
          <button
            type="button"
            className="min-h-11 min-w-11 px-2 font-medium underline underline-offset-4"
            onClick={feed.retry}
          >
            Retry
          </button>
        </p>
      )}
      {entries.slice(0, 3).map((entry) => (
        <AlertBanner
          key={entry.key}
          entry={entry}
          acknowledge={(alert) =>
            mutation.mutate({ alert, action: 'acknowledge' })
          }
        />
      ))}
      {entries.length > 3 && (
        <span className="text-xs font-semibold text-muted-foreground">
          +{entries.length - 3} more
        </span>
      )}
    </section>
  );
}

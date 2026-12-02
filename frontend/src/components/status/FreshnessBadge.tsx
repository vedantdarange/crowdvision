import { useEffect, useState } from 'react';
import { ClockAlert } from 'lucide-react';
import { useConnection } from '@/features/realtime/RealtimeProvider';
import { useConfig } from '@/features/zones/api';
import { TimeTooltip } from '@/components/TimeTooltip';
import { isStaleTimestamp } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Shows a live relative timestamp tooltip and an explicit Stale pill when disconnected or past stale_after_s. */
export function FreshnessBadge({
  ts,
  prefix,
  emptyLabel = 'No data yet',
  className,
}: {
  ts: string | null;
  prefix?: string;
  emptyLabel?: string;
  className?: string;
}) {
  const disconnected = useConnection((s) => s.status !== 'connected');
  const staleAfterS = useConfig().data?.stale_after_s ?? 15;
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (!ts) return;
    const timer = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(timer);
  }, [ts]);

  const staleByAge = isStaleTimestamp(ts, staleAfterS, now);
  const isStale = disconnected || staleByAge;

  return (
    <span className={cn('inline-flex flex-wrap items-center gap-2', className)}>
      <TimeTooltip ts={ts} prefix={prefix} emptyLabel={emptyLabel} />
      {isStale && (
        <span className="inline-flex items-center gap-1 rounded-md border border-warning/35 bg-warning-bg px-2 py-0.5 text-xs font-semibold text-warning">
          <ClockAlert className="size-3.5" aria-hidden="true" />
          <span>Stale</span>
        </span>
      )}
    </span>
  );
}

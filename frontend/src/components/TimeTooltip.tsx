import { useEffect, useState } from 'react';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { relativeFutureTime, relativeTime } from '@/lib/format';

/** Displays a live-updating relative timestamp wrapped in a keyboard- and Escape-accessible Radix Tooltip. */
export function TimeTooltip({
  ts,
  mode = 'past',
  prefix,
  emptyLabel = 'No data yet',
  className,
}: {
  ts: string | null;
  mode?: 'past' | 'future';
  prefix?: string;
  emptyLabel?: string;
  className?: string;
}) {
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (!ts) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [ts]);

  if (!ts) {
    return <span className={className}>{emptyLabel}</span>;
  }

  const parsed = Date.parse(ts);
  const absolute = Number.isFinite(parsed)
    ? new Date(parsed).toLocaleString()
    : ts;
  const label =
    mode === 'future' ? relativeFutureTime(ts, now) : relativeTime(ts, now);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <time
          dateTime={ts}
          tabIndex={0}
          className={cn(
            'cursor-help rounded-sm underline decoration-dotted underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
            className,
          )}
        >
          {prefix ? `${prefix} ${label}` : label}
        </time>
      </TooltipTrigger>
      <TooltipContent>{absolute}</TooltipContent>
    </Tooltip>
  );
}

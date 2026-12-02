import { cn } from '@/lib/utils';

type MeterTone = 'safe' | 'warning' | 'critical' | 'no-data';

const toneClasses: Record<MeterTone, string> = {
  safe: 'bg-safe',
  warning: 'bg-warning',
  critical: 'bg-critical',
  'no-data': 'bg-no-data',
};

/** Semantic bounded measurement meter (never use for fabricated capacity percentages). */
export function Meter({
  value,
  min = 0,
  max,
  low,
  high,
  optimum,
  label,
  valueText,
  tone = 'safe',
  className,
}: {
  value: number;
  min?: number;
  max: number;
  low?: number;
  high?: number;
  optimum?: number;
  label: string;
  valueText?: string;
  tone?: MeterTone;
  className?: string;
}) {
  const span = max - min;
  const ratio = span > 0 ? Math.min(1, Math.max(0, (value - min) / span)) : 0;
  const lowPct =
    low != null && span > 0
      ? Math.min(100, Math.max(0, ((low - min) / span) * 100))
      : null;
  const highPct =
    high != null && span > 0
      ? Math.min(100, Math.max(0, ((high - min) / span) * 100))
      : null;

  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={valueText}
      data-low={low}
      data-high={high}
      data-optimum={optimum}
      className={cn(
        'relative h-2.5 w-full overflow-hidden rounded-full bg-secondary',
        className,
      )}
    >
      <div
        className={cn(
          'h-full rounded-full transition-[width] duration-200',
          toneClasses[tone],
        )}
        style={{ width: `${(ratio * 100).toFixed(1)}%` }}
      />
      {lowPct !== null && (
        <span
          aria-hidden="true"
          className="absolute inset-y-0 w-0.5 bg-warning/75"
          style={{ left: `${lowPct.toFixed(1)}%` }}
        />
      )}
      {highPct !== null && (
        <span
          aria-hidden="true"
          className="absolute inset-y-0 w-0.5 bg-critical/85"
          style={{ left: `${highPct.toFixed(1)}%` }}
        />
      )}
    </div>
  );
}

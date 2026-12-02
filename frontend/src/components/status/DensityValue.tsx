import { formatDensity } from '@/lib/format';
import { cn } from '@/lib/utils';

export function DensityValue({
  value,
  className,
  unitClassName,
}: {
  value: number | null;
  className?: string;
  unitClassName?: string;
}) {
  return (
    <span
      className={cn('tabular-nums', className)}
      aria-label={
        value === null
          ? 'Density unavailable'
          : `${formatDensity(value)} people per square metre`
      }
    >
      {formatDensity(value)}
      {value !== null && (
        <span
          className={cn(
            'ml-1 text-sm font-normal text-muted-foreground',
            unitClassName,
          )}
        >
          people/m²
        </span>
      )}
    </span>
  );
}

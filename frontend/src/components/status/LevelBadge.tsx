import {
  CircleCheck,
  TriangleAlert,
  OctagonAlert,
  WifiOff,
} from 'lucide-react';
import type { Level } from '@contract/types';
import { cn } from '@/lib/utils';

const presentation = {
  SAFE: {
    icon: CircleCheck,
    text: 'Safe',
    style: 'border-safe/25 bg-safe-bg text-safe',
  },
  WARNING: {
    icon: TriangleAlert,
    text: 'Warning',
    style: 'border-warning/30 bg-warning-bg text-warning',
  },
  CRITICAL: {
    icon: OctagonAlert,
    text: 'Critical',
    style: 'border-critical/35 bg-critical-bg text-critical',
  },
  NO_DATA: {
    icon: WifiOff,
    text: 'No data',
    style: 'border-no-data/25 bg-no-data-bg text-no-data',
  },
} as const;

export function LevelBadge({
  level,
  size = 'default',
  className,
}: {
  level: Level;
  size?: 'sm' | 'default';
  className?: string;
}) {
  const { icon: Icon, text, style } = presentation[level];
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-lg border font-semibold',
        size === 'sm'
          ? 'gap-1.5 px-2.5 py-1 text-xs'
          : 'gap-2 px-3 py-1.5 text-sm',
        style,
        className,
      )}
    >
      <Icon aria-hidden="true" size={size === 'sm' ? 14 : 18} />
      <span>{text}</span>
    </span>
  );
}

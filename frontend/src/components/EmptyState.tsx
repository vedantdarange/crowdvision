import type { ReactNode } from 'react';
import {
  FilterX,
  Inbox,
  Settings2,
  WifiOff,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export type EmptyStateVariant =
  'empty' | 'filtered' | 'unconfigured' | 'offline';

const DEFAULT_ICONS: Record<EmptyStateVariant, LucideIcon> = {
  empty: Inbox,
  filtered: FilterX,
  unconfigured: Settings2,
  offline: WifiOff,
};

export function EmptyState({
  title,
  description,
  action,
  icon,
  variant = 'empty',
  className,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: LucideIcon;
  variant?: EmptyStateVariant;
  className?: string;
}) {
  const Icon = icon ?? DEFAULT_ICONS[variant];

  return (
    <section
      data-slot="empty-state"
      data-variant={variant}
      className={cn(
        'cv-inset flex flex-col items-center justify-center border-dashed px-6 py-8 text-center',
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="mb-3 flex size-11 items-center justify-center rounded-2xl border border-border bg-card text-muted-foreground shadow-xs"
      >
        <Icon className="size-5" />
      </div>
      <h2 className="font-heading text-lg font-semibold text-foreground">
        {title}
      </h2>
      <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
        {description}
      </p>
      {action && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {action}
        </div>
      )}
    </section>
  );
}

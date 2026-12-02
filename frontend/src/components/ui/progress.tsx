import * as React from 'react';
import { Progress as ProgressPrimitive } from 'radix-ui';
import { cn } from '@/lib/utils';

function Progress({
  className,
  value,
  ...props
}: React.ComponentProps<typeof ProgressPrimitive.Root>) {
  const isIndeterminate = value == null;

  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      value={value}
      className={cn(
        'relative h-2.5 w-full overflow-hidden rounded-full bg-secondary',
        className,
      )}
      {...props}
    >
      <ProgressPrimitive.Indicator
        data-slot="progress-indicator"
        className={cn(
          'h-full rounded-full bg-primary transition-transform duration-200 ease-out',
          isIndeterminate
            ? 'w-2/5 animate-pulse motion-reduce:w-full motion-reduce:animate-none'
            : 'w-full',
        )}
        style={
          isIndeterminate
            ? undefined
            : {
                transform: `translateX(-${100 - Math.min(100, Math.max(0, value))}%)`,
              }
        }
      />
    </ProgressPrimitive.Root>
  );
}

export { Progress };

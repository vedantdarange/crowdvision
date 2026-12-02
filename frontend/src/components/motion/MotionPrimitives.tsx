import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Copy } from 'lucide-react';
import { AnimatePresence, animate, m, useReducedMotion } from 'motion/react';
import { Button, type ButtonStatus } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** Animates slow aggregate counts (never active risk, density, or telemetry). */
export function AnimatedAggregate({
  value,
  format = (n: number) => String(Math.round(n)),
  className,
}: {
  value: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const previousRef = useRef(value);
  const formatRef = useRef(format);
  formatRef.current = format;

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (reduceMotion || previousRef.current === value) {
      previousRef.current = value;
      node.textContent = formatRef.current(value);
      return;
    }
    const from = previousRef.current;
    previousRef.current = value;
    const controls = animate(from, value, {
      duration: 0.45,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        if (ref.current) {
          ref.current.textContent = formatRef.current(latest);
        }
      },
      onComplete: () => {
        if (ref.current) {
          ref.current.textContent = formatRef.current(value);
        }
      },
    });
    return () => controls.stop();
  }, [value, reduceMotion]);

  return (
    <span ref={ref} className={cn('tabular-nums', className)}>
      {format(value)}
    </span>
  );
}

/** Short opacity + subtle vertical transition for secondary panels and filter expansions. */
export function TransitionPanel({
  panelKey,
  children,
  className,
}: {
  panelKey: string | number;
  children: ReactNode;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      <m.div
        key={panelKey}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
        className={className}
      >
        {children}
      </m.div>
    </AnimatePresence>
  );
}

/** Copy-to-clipboard button with restrained "Copy" -> "Copied" feedback. */
export function CopyButton({
  value,
  label = 'Copy',
  copiedLabel = 'Copied',
  ariaLabel,
  size = 'xs',
  variant = 'outline',
  className,
}: {
  value: string;
  label?: string;
  copiedLabel?: string;
  ariaLabel?: string;
  size?: 'xs' | 'sm' | 'default';
  variant?: 'outline' | 'ghost' | 'secondary';
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  async function handleCopy() {
    try {
      await navigator.clipboard?.writeText(value);
      setCopied(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  const status: ButtonStatus = copied ? 'success' : 'idle';

  return (
    <Button
      type="button"
      size={size}
      variant={variant}
      status={status}
      aria-label={ariaLabel ?? `${label} ${value}`}
      onClick={() => void handleCopy()}
      className={cn('min-w-[4.75rem] justify-center', className)}
    >
      {!copied && <Copy className="size-3.5" aria-hidden="true" />}
      {reduceMotion ? (
        <span>{copied ? copiedLabel : label}</span>
      ) : (
        <AnimatePresence mode="wait" initial={false}>
          <m.span
            key={copied ? 'copied' : 'copy'}
            initial={{ opacity: 0, y: 2 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -2 }}
            transition={{ duration: 0.14 }}
          >
            {copied ? copiedLabel : label}
          </m.span>
        </AnimatePresence>
      )}
      <span className="sr-only" aria-live="polite">
        {copied ? `${value} copied` : ''}
      </span>
    </Button>
  );
}

/** Subtle pointer-following spotlight surface for noncritical quick-action cards (static on touch & reduced motion). */
export function SpotlightCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  const [coords, setCoords] = useState<{ x: number; y: number } | null>(null);

  return (
    <div
      className={cn('relative overflow-hidden rounded-[24px]', className)}
      onPointerMove={(event) => {
        if (reduceMotion || event.pointerType !== 'mouse') return;
        const rect = event.currentTarget.getBoundingClientRect();
        setCoords({
          x: event.clientX - rect.left,
          y: event.clientY - rect.top,
        });
      }}
      onPointerLeave={() => setCoords(null)}
    >
      {coords && !reduceMotion && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{
            background: `radial-gradient(240px circle at ${coords.x}px ${coords.y}px, color-mix(in srgb, var(--primary) 9%, transparent), transparent 70%)`,
          }}
        />
      )}
      {children}
    </div>
  );
}

import { useState } from 'react';
import type { FallbackProps } from 'react-error-boundary';
import { AlertTriangle, RefreshCw, WifiOff } from 'lucide-react';
import { ApiRequestError } from '@/lib/request';
import { Button } from '@/components/ui/button';

function describeError(error: unknown): {
  title: string;
  description: string;
  offline: boolean;
} {
  if (error instanceof ApiRequestError) {
    if (error.status === 403) {
      return {
        title: 'Access unavailable',
        description:
          'You do not have permission to load this view. Please retry or return to your workspace.',
        offline: false,
      };
    }
    if (error.status === 404) {
      return {
        title: 'Record not found',
        description:
          'The requested item could not be found. Please retry or return to the previous page.',
        offline: false,
      };
    }
    if (error.status >= 500) {
      return {
        title: 'Server temporarily unavailable',
        description:
          'Please retry in a moment. If the problem continues, check your connection.',
        offline: false,
      };
    }
    return {
      title: 'Request failed',
      description: `${error.message} Please retry. If the problem continues, check your connection.`,
      offline: false,
    };
  }

  const isOffline =
    typeof navigator !== 'undefined' && navigator.onLine === false;
  if (isOffline) {
    return {
      title: 'Connection lost',
      description:
        'You appear to be offline. Please retry once your connection returns.',
      offline: true,
    };
  }

  return {
    title: 'Something went wrong',
    description:
      'Please retry. If the problem continues, check your connection.',
    offline: false,
  };
}

export function ErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
  const [retrying, setRetrying] = useState(false);
  const { title, description, offline } = describeError(error);
  const Icon = offline ? WifiOff : AlertTriangle;

  return (
    <section
      role="alert"
      className="cv-panel flex flex-col items-start gap-3 border-critical/30 p-6"
    >
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-critical-bg text-critical"
        >
          <Icon className="size-5" />
        </span>
        <div>
          <h2 className="font-heading text-lg font-semibold text-foreground">
            {title}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        pending={retrying}
        pendingText="Retrying..."
        onClick={() => {
          setRetrying(true);
          resetErrorBoundary();
        }}
      >
        <RefreshCw className="size-4" aria-hidden="true" />
        Retry
      </Button>
    </section>
  );
}

import type { ReactNode } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Pagination } from '@contract/types';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { SuspenseBoundary } from '@/components/SuspenseBoundary';
import { ApiRequestError } from '@/lib/apiClient';

export function ManagementPage({
  title,
  description,
  fallback,
  children,
}: {
  title: string;
  description?: string;
  fallback?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="police-page min-w-0">
      <header>
        <div>
          <p className="eyebrow">Workspace management</p>
          <h1>{title}</h1>
          {description && (
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              {description}
            </p>
          )}
        </div>
      </header>
      <SuspenseBoundary fallback={fallback}>{children}</SuspenseBoundary>
    </section>
  );
}

export function Pager({
  data,
  setPage,
}: {
  data: Pagination;
  setPage: (page: number) => void;
}) {
  const totalPages = Math.max(1, data.total_pages);
  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-between gap-3 pt-1"
    >
      <span className="text-sm text-muted-foreground tabular-nums">
        Page {data.page} of {totalPages} · {data.total.toLocaleString()} total
      </span>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={data.page <= 1}
          onClick={() => setPage(data.page - 1)}
        >
          <ChevronLeft aria-hidden="true" />
          Previous
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={data.page >= totalPages}
          onClick={() => setPage(data.page + 1)}
        >
          Next
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}

export function WriteError({ error }: { error: Error | null }) {
  if (!error) return null;
  const details =
    error instanceof ApiRequestError ? Object.entries(error.details ?? {}) : [];
  return (
    <Alert variant="critical" role="alert">
      <AlertCircle aria-hidden="true" />
      <div className="space-y-1">
        <AlertTitle>{error.message}</AlertTitle>
        {details.length > 0 && (
          <AlertDescription className="space-y-1">
            {details.map(([field, messages]) => (
              <p key={field}>
                <span className="font-medium">{field}:</span>{' '}
                {Array.isArray(messages)
                  ? messages.join(' ')
                  : String(messages)}
              </p>
            ))}
          </AlertDescription>
        )}
      </div>
    </Alert>
  );
}

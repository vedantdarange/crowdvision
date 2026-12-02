import { Skeleton } from '@/components/ui/skeleton';

export function MapListSkeleton() {
  return (
    <div role="status" className="space-y-6 py-4">
      <span className="sr-only">Loading map and live zones</span>
      <div className="space-y-3">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-10 w-72 max-w-full" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton className="h-24 w-full rounded-2xl" />
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_21rem]">
        <Skeleton className="h-[420px] w-full rounded-2xl" />
        <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status" className="space-y-4 py-4">
      <span className="sr-only">Loading table</span>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-10 w-32 rounded-full" />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Skeleton className="h-11 w-full rounded-xl" />
        <Skeleton className="h-11 w-full rounded-xl" />
        <Skeleton className="h-11 w-full rounded-xl" />
      </div>
      <div className="space-y-2.5 rounded-2xl border border-border bg-card p-4">
        <Skeleton className="h-9 w-full" />
        {Array.from({ length: rows }, (_, idx) => (
          <Skeleton key={idx} className="h-12 w-full" />
        ))}
      </div>
    </div>
  );
}

export function MonitorSkeleton() {
  return (
    <div role="status" className="space-y-4 py-4">
      <span className="sr-only">Loading camera monitor</span>
      <Skeleton className="h-8 w-52" />
      <div className="grid gap-6 lg:grid-cols-[2fr_3fr]">
        <div className="space-y-4 rounded-2xl border border-border bg-card p-5">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-11 w-full rounded-xl" />
          <Skeleton className="h-11 w-full rounded-xl" />
          <Skeleton className="h-11 w-44 rounded-full" />
        </div>
        <div className="space-y-4">
          <Skeleton className="aspect-video w-full rounded-2xl" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function AnalyticsSkeleton() {
  return (
    <div role="status" className="space-y-5 py-4">
      <span className="sr-only">Loading analytics</span>
      <div className="grid gap-3 sm:grid-cols-3">
        <Skeleton className="h-11 w-full rounded-xl" />
        <Skeleton className="h-11 w-full rounded-xl" />
        <Skeleton className="h-11 w-40 rounded-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-28 w-full rounded-2xl" />
      </div>
      <Skeleton className="h-64 w-full rounded-2xl" />
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-44 w-full rounded-2xl" />
        <Skeleton className="h-44 w-full rounded-2xl" />
      </div>
    </div>
  );
}

export function FormSectionSkeleton({ sections = 2 }: { sections?: number }) {
  return (
    <div role="status" className="space-y-5 py-4">
      <span className="sr-only">Loading form</span>
      <Skeleton className="h-8 w-56" />
      {Array.from({ length: sections }, (_, idx) => (
        <div
          key={idx}
          className="space-y-4 rounded-2xl border border-border bg-card p-5"
        >
          <Skeleton className="h-6 w-40" />
          <div className="grid gap-3 sm:grid-cols-2">
            <Skeleton className="h-11 w-full rounded-xl" />
            <Skeleton className="h-11 w-full rounded-xl" />
          </div>
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      ))}
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div role="status" className="space-y-5 py-4">
      <span className="sr-only">Loading details</span>
      <Skeleton className="h-5 w-32" />
      <Skeleton className="h-9 w-64 max-w-full" />
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-48 w-full rounded-2xl" />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </div>
      <Skeleton className="h-56 w-full rounded-2xl" />
    </div>
  );
}

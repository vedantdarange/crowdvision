import { lazy, Suspense } from 'react';
import { Link } from 'react-router';
import { ErrorBoundary } from 'react-error-boundary';
import { MapPinned } from 'lucide-react';
import type { ZoneState } from '@contract/types';
import { EmptyState } from '@/components/EmptyState';
import { LevelBadge } from '@/components/status/LevelBadge';
import { Skeleton } from '@/components/ui/skeleton';

const ZoneMap = lazy(() => import('@/features/zones/ZoneMap'));

function MapFallback({ zones }: { zones: ZoneState[] }) {
  return (
    <EmptyState
      variant="offline"
      icon={MapPinned}
      className="h-full justify-center overflow-y-auto px-4 py-5"
      title="Map unavailable"
      description="Interactive map tiles could not load. Open a zone directly below."
      action={
        zones.length > 0 ? (
          <nav
            aria-label="Accessible zone links"
            className="flex flex-wrap items-center justify-center gap-2"
          >
            {zones.map((z) => (
              <Link
                key={z.id}
                to={'/police/zones/' + z.id}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-sm font-medium text-foreground no-underline hover:bg-muted"
              >
                <span>{z.name}</span>
                <LevelBadge level={z.level} size="sm" />
              </Link>
            ))}
          </nav>
        ) : undefined
      }
    />
  );
}

export function PoliceMap({
  zones,
  select,
  selected = null,
}: {
  zones: ZoneState[];
  select: (id: number) => void;
  selected?: number | null;
}) {
  const regionLabel =
    zones.length === 1
      ? `Zone location map for ${zones[0]!.name}`
      : 'Venue live zone map';

  return (
    <div
      className="police-map cv-operational"
      role="region"
      aria-label={regionLabel}
    >
      {zones.length === 0 ? (
        <EmptyState
          variant="unconfigured"
          className="h-full justify-center"
          title="No zones to map"
          description="Active zones will appear on the venue map once configured."
        />
      ) : (
        <ErrorBoundary fallback={<MapFallback zones={zones} />}>
          <Suspense
            fallback={
              <div role="status" className="h-full w-full">
                <span className="sr-only">Loading venue map</span>
                <Skeleton className="h-full w-full rounded-[18px]" />
              </div>
            }
          >
            <ZoneMap
              zones={zones.map((z) => ({
                ...z,
                zone_id: z.id,
                updated_at: z.live_updated_at,
              }))}
              select={select}
              selected={selected}
            />
          </Suspense>
        </ErrorBoundary>
      )}
    </div>
  );
}

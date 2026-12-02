import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useInRouterContext } from 'react-router';
import Map, {
  AttributionControl,
  Layer,
  Popup,
  Source,
  type MapLayerMouseEvent,
  type MapRef,
} from '@vis.gl/react-maplibre';
import { LngLatBounds, setWorkerUrl } from 'maplibre-gl';
import worker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { MapPinned } from 'lucide-react';
import type { PublicZoneState } from '@contract/types';
import { DensityValue } from '@/components/status/DensityValue';
import { PeopleCount } from '@/components/status/PeopleCount';
import { LevelBadge } from '@/components/status/LevelBadge';
import { mapStyle } from '@/lib/mapStyle';

setWorkerUrl(worker);

const LEVEL_COLORS = {
  SAFE: '#15803d',
  WARNING: '#d97706',
  CRITICAL: '#b91c1c',
  NO_DATA: '#64748b',
} as const;

const SELECTED_OUTLINE_COLOR = '#1e40af';
const HOVER_OUTLINE_COLOR = '#262339';
const CRITICAL_OUTLINE_COLOR = '#991b1b';
const DEFAULT_OUTLINE_COLOR = '#334155';

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)
  );
}

function formatZoneLabel(z: PublicZoneState): string {
  if (z.level === 'NO_DATA') return z.name;
  const parts = [z.name];
  if (z.count != null) {
    const count = Math.round(z.count);
    parts.push(
      `${count.toLocaleString()} ${count === 1 ? 'person' : 'people'}`,
    );
  }
  if (z.density !== null) {
    parts.push(`${z.density.toFixed(1)}/m²`);
  }
  return parts.join(' · ');
}

function useZoneLayers(zones: PublicZoneState[]) {
  return useMemo(
    () => ({
      type: 'FeatureCollection' as const,
      features: zones.map((z) => ({
        type: 'Feature' as const,
        id: z.zone_id,
        geometry: z.geometry,
        properties: {
          level: z.level,
          label: formatZoneLabel(z),
        },
      })),
    }),
    [zones],
  );
}

export default function ZoneMap({
  zones,
  selected,
  select,
  onClearSelection,
  onError,
  linkBasePath = '/zones',
}: {
  zones: PublicZoneState[];
  selected: number | null;
  select: (id: number) => void;
  onClearSelection?: () => void;
  onError?: () => void;
  linkBasePath?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const ref = useRef<MapRef>(null);
  const fitted = useRef(false);
  const lastFlownRef = useRef<number | null>(null);
  const hoveredIdRef = useRef<number | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [popupDismissed, setPopupDismissed] = useState(false);
  const inRouter = useInRouterContext();
  const data = useZoneLayers(zones);

  const selectedZone = useMemo(
    () =>
      selected === null
        ? null
        : (zones.find((z) => z.zone_id === selected) ?? null),
    [zones, selected],
  );

  useEffect(() => {
    setPopupDismissed(false);
  }, [selected]);

  useEffect(() => {
    if (!loaded || fitted.current || !zones.length) return;
    const bounds = new LngLatBounds();
    for (const z of zones) {
      for (const point of z.geometry.coordinates.flat()) {
        bounds.extend([point[0]!, point[1]!]);
      }
    }
    if (typeof ref.current?.fitBounds === 'function') {
      ref.current.fitBounds(bounds, {
        padding: { top: 52, right: 28, bottom: 100, left: 28 },
        duration: 0,
        maxZoom: 19,
      });
    }
    fitted.current = true;
  }, [loaded, zones]);

  useEffect(() => {
    if (selected === null) {
      lastFlownRef.current = null;
      return;
    }
    if (!loaded || lastFlownRef.current === selected) return;
    const target = zones.find((z) => z.zone_id === selected);
    if (!target) return;
    lastFlownRef.current = selected;
    const map = ref.current;
    if (map && typeof map.flyTo === 'function') {
      const currentZoom =
        typeof map.getZoom === 'function' ? map.getZoom() : undefined;
      map.flyTo({
        center: [target.centroid.lng, target.centroid.lat],
        zoom:
          typeof currentZoom === 'number' && Number.isFinite(currentZoom)
            ? Math.max(currentZoom, 17)
            : 17,
        duration: prefersReducedMotion() ? 0 : 450,
      });
    }
  }, [loaded, selected, zones]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      const map = ref.current;
      if (map && typeof map.resize === 'function') {
        map.resize();
      }
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [loaded]);

  useEffect(() => {
    const activeHover = hoveredIdRef.current;
    if (activeHover !== null && !zones.some((z) => z.zone_id === activeHover)) {
      hoveredIdRef.current = null;
      setHoveredId(null);
    }
  }, [zones]);

  function updateHoverFeatureState(id: number, hover: boolean) {
    const map = ref.current;
    if (!loaded || !map) return;
    if (
      typeof map.getSource !== 'function' ||
      typeof map.setFeatureState !== 'function'
    ) {
      return;
    }
    try {
      if (!map.getSource('zones')) return;
      map.setFeatureState({ source: 'zones', id }, { hover });
    } catch {
      // Ignore transient style/source disposal races during unmount or reload.
    }
  }

  function handleMouseMove(event: MapLayerMouseEvent) {
    const rawId = event.features?.[0]?.id;
    const nextId = typeof rawId === 'number' ? rawId : null;
    if (hoveredIdRef.current === nextId) return;
    if (hoveredIdRef.current !== null) {
      updateHoverFeatureState(hoveredIdRef.current, false);
    }
    if (nextId !== null) {
      updateHoverFeatureState(nextId, true);
    }
    hoveredIdRef.current = nextId;
    setHoveredId(nextId);
  }

  function handleMouseLeave() {
    if (hoveredIdRef.current !== null) {
      updateHoverFeatureState(hoveredIdRef.current, false);
      hoveredIdRef.current = null;
    }
    setHoveredId(null);
  }

  if (failed) {
    return (
      <div
        ref={containerRef}
        role="status"
        className="flex h-full min-h-[7.5rem] items-center gap-3 rounded-[18px] bg-surface-inset p-4 text-sm text-muted-foreground"
      >
        <MapPinned className="size-5 shrink-0" aria-hidden="true" />
        <div>
          <p className="font-semibold text-foreground">Map unavailable</p>
          <p>
            Browse the zone list to inspect live readings and open any zone.
          </p>
        </div>
      </div>
    );
  }

  const zoneHref = selectedZone
    ? `${linkBasePath}/${selectedZone.zone_id}`
    : '#';

  return (
    <div ref={containerRef} className="relative h-full w-full">
      <Map
        ref={ref}
        mapStyle={mapStyle}
        attributionControl={false}
        cursor={hoveredId !== null ? 'pointer' : undefined}
        onLoad={() => setLoaded(true)}
        onError={() => {
          setFailed(true);
          onError?.();
        }}
        interactiveLayerIds={['zone-fill']}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={(event) => {
          const id = event.features?.[0]?.id;
          if (typeof id === 'number') {
            setPopupDismissed(false);
            select(id);
          }
        }}
      >
        <AttributionControl position="top-right" compact={false} />
        <Source id="zones" type="geojson" data={data}>
          <Layer
            id="zone-fill"
            type="fill"
            paint={{
              'fill-color': [
                'match',
                ['get', 'level'],
                'SAFE',
                LEVEL_COLORS.SAFE,
                'WARNING',
                LEVEL_COLORS.WARNING,
                'CRITICAL',
                LEVEL_COLORS.CRITICAL,
                'NO_DATA',
                LEVEL_COLORS.NO_DATA,
                LEVEL_COLORS.NO_DATA,
              ],
              'fill-opacity': [
                'case',
                ['==', ['id'], selected ?? -1],
                0.78,
                ['boolean', ['feature-state', 'hover'], false],
                0.76,
                0.58,
              ],
            }}
          />
          <Layer
            id="zone-outline"
            type="line"
            paint={{
              'line-width': [
                'case',
                ['==', ['id'], selected ?? -1],
                4.5,
                ['boolean', ['feature-state', 'hover'], false],
                3.5,
                ['==', ['get', 'level'], 'CRITICAL'],
                4,
                2,
              ],
              'line-color': [
                'case',
                ['==', ['id'], selected ?? -1],
                SELECTED_OUTLINE_COLOR,
                ['boolean', ['feature-state', 'hover'], false],
                HOVER_OUTLINE_COLOR,
                ['==', ['get', 'level'], 'CRITICAL'],
                CRITICAL_OUTLINE_COLOR,
                DEFAULT_OUTLINE_COLOR,
              ],
            }}
          />
          <Layer
            id="zone-label"
            type="symbol"
            layout={{
              'text-field': ['get', 'label'],
              'text-size': 13,
              'text-font': ['Noto Sans Regular'],
            }}
            paint={{ 'text-halo-color': 'white', 'text-halo-width': 2 }}
          />
        </Source>
        {loaded && selectedZone && !popupDismissed && (
          <Popup
            key={selectedZone.zone_id}
            longitude={selectedZone.centroid.lng}
            latitude={selectedZone.centroid.lat}
            anchor="bottom"
            offset={12}
            closeButton
            closeOnClick={false}
            focusAfterOpen={false}
            style={{ color: '#202033' }}
            onClose={() => {
              setPopupDismissed(true);
              onClearSelection?.();
            }}
          >
            <div className="min-w-[12rem] space-y-2 pr-7 text-[#202033]">
              <p className="font-heading text-sm font-bold leading-snug text-[#202033]">
                {selectedZone.name}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <LevelBadge level={selectedZone.level} size="sm" />
                <PeopleCount zone={selectedZone} />
                {selectedZone.level === 'NO_DATA' ||
                selectedZone.density === null ? (
                  <span className="text-xs font-medium text-[#555873]">
                    No live data
                  </span>
                ) : (
                  <DensityValue
                    value={selectedZone.density}
                    className="text-xs font-semibold text-[#202033]"
                    unitClassName="text-xs text-[#555873]"
                  />
                )}
              </div>
              {inRouter ? (
                <Link
                  to={zoneHref}
                  className="inline-flex min-h-11 items-center text-xs font-semibold text-[#262339] underline underline-offset-4 hover:opacity-80"
                >
                  View {selectedZone.name}
                </Link>
              ) : (
                <a
                  href={zoneHref}
                  className="inline-flex min-h-11 items-center text-xs font-semibold text-[#262339] underline underline-offset-4 hover:opacity-80"
                >
                  View {selectedZone.name}
                </a>
              )}
            </div>
          </Popup>
        )}
      </Map>
    </div>
  );
}

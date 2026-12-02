import { useMemo } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  XAxis,
  YAxis,
} from 'recharts';
import type { HistoryPoint, Level, ZoneState } from '@contract/types';
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from '@/components/ui/chart';
import { EmptyState } from '@/components/EmptyState';
import { useSeries, type SeriesPoint } from '@/features/police/data';
import { formatDensity } from '@/lib/format';

export interface ZoneChartPoint {
  ts: string;
  count: number | null;
  density: number | null;
  level: Level;
}

export interface ZoneChartProps {
  zone: ZoneState;
  historyPoints?: readonly HistoryPoint[];
  /** Explicit point override (useful in unit tests); otherwise merges history + live series. */
  points?: readonly ZoneChartPoint[];
  showSeconds?: boolean;
}

const LEVEL_TEXT: Record<Level, string> = {
  SAFE: 'Safe',
  WARNING: 'Warning',
  CRITICAL: 'Critical',
  NO_DATA: 'No data',
};

const chartConfig = {
  value: {
    label: 'Metric',
    color: 'var(--chart-1)',
  },
  warning: {
    label: 'Warning threshold',
    color: 'var(--level-warning)',
  },
  critical: {
    label: 'Critical threshold',
    color: 'var(--level-critical)',
  },
} satisfies ChartConfig;

export function mergeChartPoints(
  historyPoints: readonly HistoryPoint[],
  livePoints: readonly SeriesPoint[],
): ZoneChartPoint[] {
  const byTs = new Map<string, ZoneChartPoint>();
  for (const p of historyPoints) {
    byTs.set(p.ts, {
      ts: p.ts,
      count: p.count,
      density: p.density,
      level: p.level,
    });
  }
  const lastHistoryTs = historyPoints.at(-1)?.ts ?? '';
  for (const p of livePoints) {
    if (!lastHistoryTs || p.ts >= lastHistoryTs) {
      byTs.set(p.ts, {
        ts: p.ts,
        count: p.count,
        density: p.density,
        level: p.level,
      });
    }
  }
  return [...byTs.values()]
    .sort((a, b) => Date.parse(a.ts) - Date.parse(b.ts))
    .slice(-300);
}

function formatAxisTime(ts: string, showSeconds: boolean): string {
  const date = new Date(ts);
  if (Number.isNaN(date.getTime())) return ts;
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    ...(showSeconds ? { second: '2-digit' } : {}),
  });
}

export function ZoneTooltipContent({
  active,
  payload,
  zone,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{
    payload?: ZoneChartPoint & { value: number | null; timeLabel: string };
  }>;
  zone: ZoneState;
}) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  const isCount = zone.mode === 'COUNT';
  const metricText =
    row.value === null
      ? 'No data'
      : isCount
        ? `${row.count ?? '—'} people (${formatDensity(row.density)} /m²)`
        : `${formatDensity(row.density)} people/m² (${row.count ?? '—'} people)`;

  return (
    <div className="grid min-w-36 gap-1 rounded-lg border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-lg">
      <p className="font-medium text-popover-foreground">
        {new Date(row.ts).toLocaleTimeString()}
      </p>
      <p className="tabular-nums font-semibold text-popover-foreground">
        {metricText}
      </p>
      <p className="text-muted-foreground">
        Level:{' '}
        <strong className="text-popover-foreground">
          {LEVEL_TEXT[row.level]}
        </strong>
      </p>
    </div>
  );
}

export default function ZoneChart({
  zone,
  historyPoints = [],
  points,
  showSeconds = true,
}: ZoneChartProps) {
  const liveSeries = useSeries((s) => s.zones[zone.id]);

  const merged = useMemo(() => {
    if (points) return points.slice(-300);
    return mergeChartPoints(historyPoints, liveSeries ?? []);
  }, [points, historyPoints, liveSeries]);

  const isCount = zone.mode === 'COUNT';
  const warningThreshold = isCount ? zone.warning_count : zone.warning_density;
  const criticalThreshold = isCount
    ? zone.critical_count
    : zone.critical_density;

  const chartData = useMemo(
    () =>
      merged.map((p) => ({
        ...p,
        value: isCount ? p.count : p.density,
        timeLabel: formatAxisTime(p.ts, showSeconds),
      })),
    [merged, isCount, showSeconds],
  );

  if (chartData.length === 0) {
    return (
      <EmptyState
        title="No history samples yet"
        description="Start a camera or video feed in Monitor to stream live occupancy samples."
      />
    );
  }

  const maxData = chartData.reduce(
    (max, item) => (item.value !== null && item.value > max ? item.value : max),
    0,
  );
  const maxThreshold = Math.max(
    warningThreshold ?? 0,
    criticalThreshold ?? 0,
    isCount ? 1 : 0.5,
  );
  const yMax = Math.ceil(Math.max(maxData, maxThreshold) * 1.15 * 10) / 10;
  const warningBandTop =
    criticalThreshold !== null &&
    warningThreshold !== null &&
    criticalThreshold > warningThreshold
      ? criticalThreshold
      : yMax;

  return (
    <div className="space-y-3">
      <div className="cv-operational p-3 sm:p-4">
        <ChartContainer config={chartConfig} className="h-64 w-full">
          <LineChart
            data={chartData}
            margin={{ top: 18, right: 24, bottom: 8, left: 4 }}
          >
            <CartesianGrid
              vertical={false}
              stroke="var(--border)"
              strokeDasharray="3 3"
              strokeOpacity={0.7}
            />
            {warningThreshold !== null && (
              <ReferenceArea
                y1={warningThreshold}
                y2={warningBandTop}
                fill="var(--level-warning-bg)"
                fillOpacity={0.45}
                strokeOpacity={0}
                ifOverflow="extendDomain"
              />
            )}
            {criticalThreshold !== null && (
              <ReferenceArea
                y1={criticalThreshold}
                y2={yMax}
                fill="var(--level-critical-bg)"
                fillOpacity={0.5}
                strokeOpacity={0}
                ifOverflow="extendDomain"
              />
            )}
            <XAxis
              dataKey="timeLabel"
              tickLine={false}
              axisLine={false}
              minTickGap={28}
              tickMargin={8}
              tick={{ fontSize: 11 }}
            />
            <YAxis
              domain={[0, yMax]}
              tickLine={false}
              axisLine={false}
              width={46}
              tickMargin={6}
              tick={{ fontSize: 11 }}
              tickFormatter={(v: number) =>
                isCount ? String(v) : v.toFixed(1)
              }
            />
            <ChartTooltip
              content={<ZoneTooltipContent zone={zone} />}
              isAnimationActive={false}
            />
            {warningThreshold !== null && (
              <ReferenceLine
                y={warningThreshold}
                stroke="var(--level-warning)"
                strokeDasharray="4 4"
                strokeWidth={1.5}
                ifOverflow="extendDomain"
                label={{
                  value: `Warning (${warningThreshold})`,
                  position: 'insideTopRight',
                  fill: 'var(--level-warning)',
                  fontSize: 11,
                  fontWeight: 600,
                }}
              />
            )}
            {criticalThreshold !== null && (
              <ReferenceLine
                y={criticalThreshold}
                stroke="var(--level-critical)"
                strokeDasharray="4 4"
                strokeWidth={1.5}
                ifOverflow="extendDomain"
                label={{
                  value: `Critical (${criticalThreshold})`,
                  position: 'insideTopRight',
                  fill: 'var(--level-critical)',
                  fontSize: 11,
                  fontWeight: 600,
                }}
              />
            )}
            <Line
              type="linear"
              dataKey="value"
              name={isCount ? 'Count' : 'Density'}
              stroke="var(--color-value)"
              strokeWidth={2.25}
              dot={false}
              activeDot={{
                r: 4,
                fill: 'var(--color-value)',
                stroke: 'var(--surface-operational)',
                strokeWidth: 2,
              }}
              connectNulls={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ChartContainer>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <div
          aria-label="Chart legend"
          className="flex flex-wrap items-center gap-4"
        >
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-0.5 w-4 rounded-full"
              style={{ backgroundColor: 'var(--chart-1)' }}
            />
            <span>{isCount ? 'Measured count' : 'Measured density'}</span>
          </span>
          {warningThreshold !== null && (
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-xs border"
                style={{
                  backgroundColor: 'var(--level-warning-bg)',
                  borderColor: 'var(--level-warning)',
                }}
              />
              <span>Warning zone</span>
            </span>
          )}
          {criticalThreshold !== null && (
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-xs border"
                style={{
                  backgroundColor: 'var(--level-critical-bg)',
                  borderColor: 'var(--level-critical)',
                }}
              />
              <span>Critical zone</span>
            </span>
          )}
        </div>
        <p>
          {isCount ? 'People count' : 'Density (people/m²)'} · Showing{' '}
          {chartData.length} point{chartData.length === 1 ? '' : 's'} (max 300)
        </p>
      </div>
    </div>
  );
}

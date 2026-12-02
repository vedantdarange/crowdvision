import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import type { AnalyticsSummary } from '@contract/types';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';

const chartConfig = {
  warning: {
    label: 'Warning',
    color: 'var(--chart-2)',
  },
  critical: {
    label: 'Critical',
    color: 'var(--chart-3)',
  },
} satisfies ChartConfig;

export default function AlertsByZoneChart({
  rows,
}: {
  rows: AnalyticsSummary['alerts_by_zone'];
}) {
  return (
    <div aria-hidden="true" className="cv-operational p-3">
      <ChartContainer config={chartConfig} className="aspect-auto h-60 w-full">
        <BarChart
          data={rows}
          accessibilityLayer={false}
          margin={{ top: 12, right: 12, bottom: 4, left: 0 }}
        >
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis
            dataKey="zone_name"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            width={36}
          />
          <ChartTooltip
            content={<ChartTooltipContent />}
            isAnimationActive={false}
          />
          <ChartLegend content={<ChartLegendContent />} />
          <Bar
            dataKey="warning"
            name="warning"
            fill="var(--color-warning)"
            radius={[6, 6, 0, 0]}
            isAnimationActive={false}
          />
          <Bar
            dataKey="critical"
            name="critical"
            fill="var(--color-critical)"
            radius={[6, 6, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ChartContainer>
    </div>
  );
}

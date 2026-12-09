import type { ChartBlockData } from '../../content/types';

/**
 * WP0 placeholder for the chart renderer (the study WP replaces it). The same component serves
 * the lesson `chart` block and the `#/practice/charts/:chartId` screen (architecture.md §3.4).
 */
export function ChartView({ chart }: { chart: ChartBlockData }) {
  return (
    <div class="chart-view" data-testid="chart-view" data-chart={chart.id}>
      <p class="muted">Chart: {chart.id}</p>
    </div>
  );
}

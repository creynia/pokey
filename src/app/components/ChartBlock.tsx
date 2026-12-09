import type { ChartBlockData } from '../../content/types';
import { ChartView } from './ChartView';

/** A lesson's ```chart block: any chart id from the registry. */
export function ChartBlock({ chart }: { chart: ChartBlockData }) {
  return (
    <figure class="card chart-block" data-testid="chart-block">
      <ChartView chart={chart} />
    </figure>
  );
}

import { useEffect, useState } from 'preact/hooks';
import type { ChartBlockData } from '../../content/types';
import { ChartLoadFailed } from './ChartLoadFailed';

type ChartViewType = typeof import('./ChartView').ChartView;

/**
 * A lesson's ```chart block: any chart id from the registry. The chart view (and the chart's own
 * module) load after the lesson text has painted, so they stay off the lesson's critical path.
 */
export function ChartBlock({ chart }: { chart: ChartBlockData }) {
  const [View, setView] = useState<ChartViewType | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    import('./ChartView').then(
      (m) => live && setView(() => m.ChartView),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, []);
  return (
    <figure class="card chart-block" data-testid="chart-block">
      {View ? (
        <View chart={chart} />
      ) : failed ? (
        <ChartLoadFailed id={chart.id} />
      ) : (
        <div class="chart-view" aria-busy="true" style={{ minHeight: '14rem' }}>
          <p class="muted">Loading chart…</p>
        </div>
      )}
    </figure>
  );
}

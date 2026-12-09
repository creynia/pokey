import { getChart } from '../../sim/charts';
import { ChartView } from '../components/ChartView';
import { PracticeTabs } from '../components/PracticeTabs';
import { NotFound } from './NotFound';

/** `#/practice/charts/:chartId`: WP0 placeholder around the shared `ChartView`. */
export function ChartScreen({ id, query }: { id: string; query: URLSearchParams }) {
  const def = getChart(id);
  if (!def) return <NotFound what="That chart" />;
  const game = query.get('game');
  return (
    <div class="page">
      <PracticeTabs active="charts" />
      <h1>{id}</h1>
      <ChartView
        chart={{
          id,
          ...(game && def.games.some((g) => g === game) ? { game: def.games[0]! } : {}),
        }}
      />
    </div>
  );
}

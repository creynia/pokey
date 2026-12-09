import { getChart } from '../../sim/charts';
import { ChartView } from '../components/ChartView';
import { useProvidedContent } from '../context';
import { useRouteContent } from '../lazy';
import { PracticeTabs } from '../components/PracticeTabs';
import { NotFound } from './NotFound';

/** `#/practice/charts/:chartId`: WP0 placeholder around the shared `ChartView`. */
export function ChartScreen({ id, query }: { id: string; query: URLSearchParams }) {
  const content = useRouteContent(useProvidedContent(), true);
  const def = getChart(id);
  if (!def) return <NotFound what="That chart" />;
  const game = query.get('game');
  return (
    <div class="page">
      <PracticeTabs active="charts" />
      <h1>{content?.charts[id]?.title ?? 'Chart'}</h1>
      <ChartView
        chart={{
          id,
          ...(game && def.games.some((g) => g === game) ? { game: def.games[0]! } : {}),
        }}
      />
    </div>
  );
}

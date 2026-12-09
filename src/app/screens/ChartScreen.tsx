import { useEffect } from 'preact/hooks';
import { CHART_META, getChart } from '../../sim/charts';
import type { GameId } from '../../sim/engine/types';
import { ChartView } from '../components/ChartView';
import { Html } from '../components/Html';
import { Link } from '../components/Link';
import { PracticeTabs } from '../components/PracticeTabs';
import { useProvidedContent } from '../context';
import { useRouteContent } from '../lazy';
import { href } from '../router';
import { NotFound } from './NotFound';

const PARAM = 'param.';

/** `#/practice/charts/:chartId`: `?game=`, `?highlight=AKs,QQ`, `?param.<id>=<value>` deep-link. */
export function ChartScreen({ id, query }: { id: string; query: URLSearchParams }) {
  const content = useRouteContent(useProvidedContent(), true);
  const def = getChart(id);
  // TODO(app): call store.noteChart(id) here once the app WP's `recentCharts` lands (main wires it).
  useEffect(() => {
    document.getElementById('main')?.scrollTo?.(0, 0);
  }, [id]);
  if (!def) return <NotFound what="That chart" />;
  const copy = content?.charts[id];
  const meta = CHART_META[id];
  const game = query.get('game');
  const params: Record<string, string> = {};
  query.forEach((v, k) => {
    if (k.startsWith(PARAM)) params[k.slice(PARAM.length)] = v;
  });
  const highlight = query.get('highlight')?.split(',').filter(Boolean);
  const gameOk = def.games.find((g) => g === game);
  const onChange = (next: { game: GameId; params: Record<string, string> }) => {
    const q = new URLSearchParams();
    q.set('game', next.game);
    for (const [k, v] of Object.entries(next.params)) q.set(PARAM + k, v);
    history.replaceState(null, '', href(`/practice/charts/${id}?${q.toString()}`));
  };
  const lesson = copy?.lessonId ? content?.lessons.find((l) => l.id === copy.lessonId) : undefined;
  const deck = copy?.deckId ? content?.decks[copy.deckId] : undefined;
  return (
    <div class="page study">
      <PracticeTabs active="charts" />
      <h1>{copy?.title ?? meta?.title ?? 'Chart'}</h1>
      {(copy?.summary ?? meta?.summary) && <p class="muted">{copy?.summary ?? meta?.summary}</p>}
      {copy?.howToRead && (
        <details class="card how-to-read" open>
          <summary>How to read it</summary>
          <Html html={copy.howToRead} />
        </details>
      )}
      <ChartView
        key={id}
        chart={{
          id,
          ...(gameOk ? { game: gameOk } : {}),
          params,
          ...(highlight ? { highlight } : {}),
        }}
        onChange={onChange}
        tools
      />
      <nav class="chart-links" aria-label="Related">
        {lesson && (
          <Link to={`/learn/${lesson.id}`} class="btn btn-ghost">
            Lesson: {lesson.title}
          </Link>
        )}
        {copy?.deckId && (
          <Link to={`/practice/cards/${copy.deckId}`} class="btn btn-ghost">
            Flashcards: {deck?.title ?? copy.deckId}
          </Link>
        )}
        <Link to="/practice/charts" class="btn btn-ghost">
          All charts
        </Link>
      </nav>
    </div>
  );
}

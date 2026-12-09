import { useEffect, useState } from 'preact/hooks';
import { CHART_META } from '../../sim/charts/meta';
import { CHART_INDEX } from '../../sim/charts/lazy';
import type { GameId } from '../../sim/engine/types';
import { ChartLoadFailed } from '../components/ChartLoadFailed';
import { Html } from '../components/Html';
import { Link } from '../components/Link';
import { PracticeTabs } from '../components/PracticeTabs';
import { useProvidedContent, useStore } from '../context';
import { useRouteContent } from '../lazy';
import { href } from '../router';
import { NotFound } from './NotFound';

const PARAM = 'param.';

/** `#/practice/charts/:chartId`: `?game=`, `?highlight=AKs,QQ`, `?param.<id>=<value>` deep-link. */
export function ChartScreen({ id, query }: { id: string; query: URLSearchParams }) {
  // The lesson copy (title, how to read, links) is not needed for the first paint: fetch it once
  // the chart page has painted, so the content chunk stays off the critical path to LCP.
  const [painted, setPainted] = useState(false);
  const [viewFailed, setViewFailed] = useState(false);
  const [View, setView] = useState<typeof import('../components/ChartView').ChartView | null>(null);
  useEffect(() => {
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setPainted(true)));
    return () => cancelAnimationFrame(raf);
  }, []);
  // the chart itself loads after the page frame is up, so the heading and summary paint first
  useEffect(() => {
    if (!painted) return;
    let live = true;
    setViewFailed(false);
    import('../components/ChartView').then(
      (m) => live && setView(() => m.ChartView),
      () => live && setViewFailed(true),
    );
    return () => {
      live = false;
    };
  }, [painted]);
  const content = useRouteContent(useProvidedContent(), painted);
  const def = CHART_INDEX.find((c) => c.id === id);
  const store = useStore();
  useEffect(() => {
    if (def) store.noteChart(id);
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
      {/* Closed and always present until the copy is known: the copy arrives with the content chunk,
          and a large paragraph painting that late would become the page's LCP (and push the chart
          down). A closed card is small and holds its place. */}
      {(!content || copy?.howToRead) && (
        <details class="card how-to-read">
          <summary>How to read it</summary>
          {copy?.howToRead ? <Html html={copy.howToRead} /> : <p class="muted">Loading…</p>}
        </details>
      )}
      {View ? (
        <View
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
      ) : viewFailed ? (
        <ChartLoadFailed id={id} />
      ) : (
        <div
          class="chart-view"
          data-testid="chart-view"
          data-chart={id}
          aria-busy="true"
          style={{ minHeight: '14rem' }}
        >
          <p class="muted">Loading chart…</p>
        </div>
      )}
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

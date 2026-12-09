import '../styles/study.css';
import { useMemo, useState } from 'preact/hooks';
import {
  DECK_META,
  deckProgress,
  deckSources,
  getDeckGenerator,
  localDay,
  resetDeck,
  setDeckOption,
} from '../../sim/flash';
import { Link } from '../components/Link';
import { PracticeTabs } from '../components/PracticeTabs';
import { useProvidedContent, useStore } from '../context';
import { useRouteContent } from '../lazy';
import { NotFound } from './NotFound';

/** `#/practice/cards/:deckId`: summary, Leitner box histogram, Study now, new per day, reset. */
export function DeckScreen({ id }: { id: string }) {
  const content = useRouteContent(useProvidedContent(), true);
  const store = useStore();
  const [confirming, setConfirming] = useState(false);
  const sources = useMemo(() => deckSources(content?.staticDecks ?? {}), [content]);
  const src = sources.find((s) => s.id === id);
  if (!getDeckGenerator(id) && !(content ? content.staticDecks[id] : false) && !src)
    return content ? (
      <NotFound what="That deck" />
    ) : (
      <div class="page" aria-busy="true">
        <h1>Deck</h1>
      </div>
    );
  const copy = content?.decks[id];
  const meta = DECK_META[id];
  const p = src ? deckProgress(store.flash, src, localDay()) : undefined;
  const state = store.flash.decks[id];
  const per = state?.newPerDay ?? 10;
  const maxBox = Math.max(1, ...(p?.boxes ?? [1]));
  const lesson = copy?.lessonId ? content?.lessons.find((l) => l.id === copy.lessonId) : undefined;
  return (
    <div class="page study">
      <PracticeTabs active="cards" />
      <h1>{copy?.title ?? meta?.title ?? 'Deck'}</h1>
      <p class="muted">{copy?.summary ?? meta?.summary}</p>
      <Link to={`/practice/cards/study?deck=${id}`} class="btn btn-big">
        Study now
        {p && (
          <span class="btn-sub">
            {' '}
            {p.due} due {'·'} {p.fresh} new
          </span>
        )}
      </Link>
      {p && (
        <section class="card" aria-labelledby="boxes-h">
          <h2 id="boxes-h">Your progress</h2>
          <p>
            {p.mastered} of {p.total} {getDeckGenerator(id) ? 'templates' : 'cards'} mastered (box 4
            or 5).
          </p>
          <ol class="box-hist" aria-label="Cards per Leitner box">
            {p.boxes.map((n, i) => (
              <li key={i}>
                <span
                  class="box-bar"
                  style={{ height: `${Math.max(4, (n / maxBox) * 64)}px` }}
                  aria-hidden="true"
                />
                <span class="box-n">{n}</span>
                <span class="box-l muted">Box {i + 1}</span>
              </li>
            ))}
          </ol>
          <p class="muted">Boxes come back after 0, 1, 3, 7 and 21 days.</p>
        </section>
      )}
      <section class="card" aria-labelledby="opts-h">
        <h2 id="opts-h">Options</h2>
        <div class="deck-stepper">
          <span id="npd-l">New cards per day</span>
          <button
            type="button"
            class="btn"
            aria-label="Fewer new cards per day"
            disabled={per <= 0}
            onClick={() =>
              store.setFlash(setDeckOption(store.flash, id, { newPerDay: Math.max(0, per - 5) }))
            }
          >
            {'−'}
          </button>
          <output aria-labelledby="npd-l">{per}</output>
          <button
            type="button"
            class="btn"
            aria-label="More new cards per day"
            disabled={per >= 50}
            onClick={() =>
              store.setFlash(setDeckOption(store.flash, id, { newPerDay: Math.min(50, per + 5) }))
            }
          >
            +
          </button>
        </div>
        {!confirming ? (
          <button type="button" class="btn btn-ghost" onClick={() => setConfirming(true)}>
            Reset this deck
          </button>
        ) : (
          <div class="deck-confirm" role="alertdialog" aria-label="Confirm reset">
            <p>Forget your progress in this deck?</p>
            <button
              type="button"
              class="btn btn-danger"
              onClick={() => {
                store.setFlash(resetDeck(store.flash, id));
                setConfirming(false);
              }}
            >
              Reset deck
            </button>
            <button type="button" class="btn btn-ghost" onClick={() => setConfirming(false)}>
              Keep it
            </button>
          </div>
        )}
      </section>
      <nav class="chart-links" aria-label="Related">
        {lesson && (
          <Link to={`/learn/${lesson.id}`} class="btn btn-ghost">
            Lesson: {lesson.title}
          </Link>
        )}
        {copy?.chartId && (
          <Link to={`/practice/charts/${copy.chartId}`} class="btn btn-ghost">
            Chart: {content?.charts[copy.chartId]?.title ?? copy.chartId}
          </Link>
        )}
      </nav>
    </div>
  );
}

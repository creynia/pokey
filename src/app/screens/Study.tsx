import '../styles/study.css';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  DECK_META,
  buildSession,
  deckSources,
  dueToday,
  localDay,
  recordAnswer,
  requeueIndex,
  resolveCard,
} from '../../sim/flash';
import type { SessionPlan } from '../../sim/flash';
import { trackEvent } from '../analytics';
import { FlashCardView } from '../components/FlashCardView';
import { Link } from '../components/Link';
import { useProvidedContent, useStore } from '../context';
import { useRouteContent } from '../lazy';

type Entry = SessionPlan['cards'][number] & { retry?: boolean };

/**
 * `#/practice/cards/study` (`?deck=<id>` or all due). One card at a time, an "End" button instead
 * of the Practice sub-tabs, and the whole height for the card. A miss comes back after three
 * other cards; the retry is practice only (the miss already moved the card to box 1).
 */
export function Study({ query }: { query: URLSearchParams }) {
  const content = useRouteContent(useProvidedContent(), true);
  const store = useStore();
  const deck = query.get('deck') ?? undefined;
  const today = useRef(localDay());
  const seed = useRef((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0);
  const [queue, setQueue] = useState<Entry[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState({ right: 0, wrong: 0 });
  const [run, setRun] = useState(0);
  const tracked = useRef(false);

  // Build (or rebuild) the session when the deck changes or "Study more" bumps `run`.
  useEffect(() => {
    if (!content) return;
    seed.current = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
    today.current = localDay();
    const plan = buildSession(store.flash, today.current, {
      size: store.settings.flashSessionSize,
      seed: seed.current,
      decks: deckSources(content.staticDecks),
      ...(deck ? { deck } : {}),
    });
    tracked.current = false;
    setIdx(0);
    setScore({ right: 0, wrong: 0 });
    setQueue(plan.cards);
  }, [content, deck, run]);

  const entry = queue?.[idx];
  const card = useMemo(
    () =>
      entry && content
        ? resolveCard(entry.deckId, entry.code, seed.current + idx * 7919, content.staticDecks)
        : undefined,
    [entry, idx, content],
  );
  const done = !!queue && idx >= queue.length;

  useEffect(() => {
    if (done && !tracked.current && queue.length > 0) {
      tracked.current = true;
      trackEvent(`study-session/${deck ?? 'all'}`);
    }
  }, [done]);

  const end = (
    <Link to={deck ? `/practice/cards/${deck}` : '/practice/cards'} class="btn btn-ghost study-end">
      {'✕'} End
    </Link>
  );

  if (!queue || !content) {
    return (
      <div class="page study study-session" aria-busy="true">
        <div class="study-bar">{end}</div>
        <h1 class="study-h">Study</h1>
        <p class="muted">Loading cards…</p>
      </div>
    );
  }
  if (queue.length === 0) {
    const t = dueToday(store.flash, today.current, deckSources(content.staticDecks));
    return (
      <div class="page study study-session" data-deck={deck ?? 'all'}>
        <div class="study-bar">{end}</div>
        <h1 class="study-h">All caught up</h1>
        <p>
          Nothing is due{deck ? ' in this deck' : ''} right now
          {t.fresh === 0 ? ', and today’s new cards are used up' : ''}. Come back tomorrow, or try
          another deck.
        </p>
        <Link to="/practice/cards" class="btn btn-big">
          Choose a deck
        </Link>
      </div>
    );
  }
  if (done) {
    const total = score.right + score.wrong;
    const left = dueToday(store.flash, today.current, deckSources(content.staticDecks));
    return (
      <div class="page study study-session" data-deck={deck ?? 'all'} data-testid="study-summary">
        <h1 class="study-h">Session done</h1>
        <p class="card study-score">
          <strong>
            {score.right} of {total}
          </strong>{' '}
          right.
          {store.flash.streak.current > 0 &&
            ` Streak: ${store.flash.streak.current} day${store.flash.streak.current === 1 ? '' : 's'}.`}
        </p>
        {left.due > 0 && (
          <button type="button" class="btn btn-big" onClick={() => setRun((n) => n + 1)}>
            Study more ({left.due} due)
          </button>
        )}
        <Link to="/practice/cards" class="btn btn-ghost">
          Back to decks
        </Link>
      </div>
    );
  }
  const e = entry!;
  const onGrade = (correct: boolean) => {
    setScore((s) =>
      e.retry ? s : { right: s.right + (correct ? 1 : 0), wrong: s.wrong + (correct ? 0 : 1) },
    );
    if (e.retry) return;
    store.setFlash(recordAnswer(store.flash, e.deckId, e.code, correct, today.current));
    if (!correct) {
      setQueue((q) => {
        if (!q) return q;
        const at = idx + 1 + requeueIndex(q.length - idx - 1);
        const next = q.slice();
        next.splice(at, 0, { ...e, retry: true });
        return next;
      });
    }
  };
  const next = () => {
    setIdx((i) => i + 1);
  };
  const meta = content.decks[e.deckId]?.title ?? DECK_META[e.deckId]?.title ?? e.deckId;
  return (
    <div class="page study study-session" data-deck={deck ?? 'all'}>
      <div class="study-bar">
        {end}
        <span class="study-progress" aria-label={`Card ${idx + 1} of ${queue.length}`}>
          {idx + 1} / {queue.length}
        </span>
      </div>
      <h1 class="study-h">
        {meta}
        {e.isNew && <span class="badge"> New</span>}
        {e.retry && <span class="badge"> Try again</span>}
      </h1>
      {card ? (
        <FlashCardView
          key={`${idx}-${e.code}`}
          card={card}
          onGrade={onGrade}
          onNext={next}
          nextLabel={idx + 1 >= queue.length ? 'Finish' : 'Next'}
        />
      ) : (
        <p>
          This card is missing.{' '}
          <button type="button" class="btn" onClick={next}>
            Skip
          </button>
        </p>
      )}
    </div>
  );
}

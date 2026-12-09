import '../styles/study.css';
import { useMemo } from 'preact/hooks';
import {
  DECK_META,
  GENERATED_DECK_IDS,
  deckProgress,
  deckSources,
  dueToday,
  getDeckGenerator,
  localDay,
  setDeckOption,
} from '../../sim/flash';
import type { DeckProgress, DeckSource } from '../../sim/flash';
import { GAMES } from '../../sim/engine/games';
import type { GameId } from '../../sim/engine/types';
import { Link } from '../components/Link';
import { PracticeTabs } from '../components/PracticeTabs';
import { useProvidedContent, useStore } from '../context';
import { useRouteContent } from '../lazy';

const GROUPS: { id: string; title: string; match: (g: readonly GameId[]) => boolean }[] = [
  { id: 'any', title: 'Any game', match: (g) => g.length === 0 },
  { id: 'nlhe', title: 'Hold’em', match: (g) => g.length > 0 && g.every((x) => x === 'nlhe') },
  {
    id: 'omaha',
    title: 'Omaha',
    match: (g) => g.some((x) => x === 'plo4' || x === 'plo5') && !g.every((x) => x === 'nlhe'),
  },
  {
    id: 'hilo',
    title: 'Hi-Lo',
    match: (g) => g.length > 0 && g.every((x) => x === 'plo8' || x === 'plo5-8'),
  },
];

export function deckGames(id: string, staticGame?: GameId): GameId[] {
  const gen = getDeckGenerator(id);
  if (gen) return gen.games;
  return staticGame ? [staticGame] : [];
}

function Ring({ p }: { p: DeckProgress }) {
  const r = 17;
  const c = 2 * Math.PI * r;
  const f = p.total ? p.mastered / p.total : 0;
  return (
    <svg
      class="ring deck-ring"
      width="44"
      height="44"
      viewBox="0 0 44 44"
      role="img"
      aria-label={`${p.mastered} of ${p.total} mastered`}
    >
      <circle cx="22" cy="22" r={r} class="ring-bg" />
      <circle
        cx="22"
        cy="22"
        r={r}
        class="ring-fg"
        stroke-dasharray={`${c * f} ${c}`}
        transform="rotate(-90 22 22)"
      />
    </svg>
  );
}

/** `#/practice/cards`: "Study all due", then decks grouped by game with due / new / mastered. */
export function Cards() {
  const content = useRouteContent(useProvidedContent(), true);
  const store = useStore();
  const today = localDay();
  const sources = useMemo(() => deckSources(content?.staticDecks ?? {}), [content]);
  const bySource = new Map<string, DeckSource>(sources.map((s) => [s.id, s]));
  const totals = dueToday(store.flash, today, sources);
  const ids = [
    ...new Set([...GENERATED_DECK_IDS, ...Object.keys(content?.staticDecks ?? {})]),
  ].filter((id) => !id.startsWith('sample-') || GENERATED_DECK_IDS.length === 1);
  const order = (id: string) => content?.decks[id]?.order ?? 1000;
  ids.sort((a, b) => order(a) - order(b));
  const shown = (id: string) => {
    const sg = content?.staticDecks[id]?.[0]?.prompt.game;
    return deckGames(id, sg);
  };
  return (
    <div class="page study">
      <PracticeTabs active="cards" />
      <h1>Flashcards</h1>
      <p class="muted">
        Spaced repetition: right answers come back later, misses come back soon.
        {totals.streak > 0 && ` Streak: ${totals.streak} day${totals.streak === 1 ? '' : 's'}.`}
      </p>
      <Link
        to="/practice/cards/study"
        class="btn btn-big"
        aria-label={`Study all due: ${totals.due} due, ${totals.fresh} new`}
      >
        Study all due ({totals.due})
        {totals.fresh > 0 && <span class="btn-sub"> {totals.fresh} new</span>}
      </Link>
      {GROUPS.map((grp) => {
        const list = ids.filter((id) => grp.match(shown(id)));
        if (!list.length) return null;
        return (
          <section key={grp.id} aria-labelledby={`dg-${grp.id}`}>
            <h2 id={`dg-${grp.id}`}>{grp.title}</h2>
            <ul class="plain-list deck-list">
              {list.map((id) => {
                const src = bySource.get(id);
                const p = src ? deckProgress(store.flash, src, today) : undefined;
                const copy = content?.decks[id];
                const meta = DECK_META[id];
                const include = store.flash.decks[id]?.include ?? true;
                return (
                  <li key={id} class="card deck-row" data-deck={id}>
                    <Link to={`/practice/cards/${id}`} class="deck-main">
                      {p && <Ring p={p} />}
                      <span class="deck-text">
                        <strong>{copy?.title ?? meta?.title ?? id}</strong>
                        <span class="muted">{copy?.summary ?? meta?.summary}</span>
                        {p && (
                          <span class="deck-counts">
                            {p.due} due {'·'} {p.fresh} new {'·'} {p.mastered}/{p.total} mastered
                          </span>
                        )}
                        <span class="chart-games">
                          {shown(id)
                            .map((x) => GAMES[x].short)
                            .join(' · ')}
                        </span>
                      </span>
                    </Link>
                    <label class="deck-include">
                      <input
                        type="checkbox"
                        checked={include}
                        onChange={(e) =>
                          store.setFlash(
                            setDeckOption(store.flash, id, {
                              include: (e.target as HTMLInputElement).checked,
                            }),
                          )
                        }
                      />
                      <span>In &ldquo;all due&rdquo;</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

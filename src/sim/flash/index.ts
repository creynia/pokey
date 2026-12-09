export * from './types';
export {
  gradeItem,
  buildSession,
  recordAnswer,
  rollDay,
  dayNumber,
  localDay,
  dueToday,
  deckProgress,
  streakNow,
  setDeckOption,
  resetDeck,
  staticSource,
  isMastered,
  requeueIndex,
  emptyDeckState,
  DEFAULT_NEW_PER_DAY,
  REQUEUE_GAP,
} from './srs';
export type { SessionPlan, DeckSource, DeckProgress } from './srs';
import { RANK_CHARS } from '../engine/types';
import { randBelow, seedRng } from '../engine/rng';
import type { DeckGenerator, DeckId, FlashCard } from './types';

/**
 * WP0 registry: one `sample-*` generated deck ("which rank is higher?"). The study WP adds every
 * deck from curriculum.md; the sample stays for the compiler and registry tests.
 */
const sampleDeck: DeckGenerator = {
  id: 'sample-deck',
  games: ['nlhe'],
  sample(seed, n) {
    const out = new Set<string>();
    let rng = seedRng(seed);
    while (out.size < Math.min(n, 78)) {
      let a: number, b: number;
      [a, rng] = randBelow(rng, 13);
      [b, rng] = randBelow(rng, 13);
      if (a === b) continue;
      out.add(
        `sample-deck/${RANK_CHARS.charAt(Math.max(a, b))}${RANK_CHARS.charAt(Math.min(a, b))}`,
      );
    }
    return [...out];
  },
  card(code): FlashCard {
    const m = /^sample-deck\/([2-9TJQKA])([2-9TJQKA])$/.exec(code);
    if (!m) throw new Error(`Bad sample-deck code "${code}"`);
    const hi = RANK_CHARS.indexOf(m[1]!);
    const lo = RANK_CHARS.indexOf(m[2]!);
    if (hi <= lo) throw new Error(`Bad sample-deck code "${code}"`);
    return {
      code,
      deckId: 'sample-deck',
      prompt: { text: `Which rank is higher: ${m[2]} or ${m[1]}?` },
      answer: { kind: 'choice', choices: [m[2]!, m[1]!], answer: 1 },
      explain: `${m[1]} outranks ${m[2]}.`,
    };
  },
};

export const DECK_GENERATORS: readonly DeckGenerator[] = [sampleDeck];
export const GENERATED_DECK_IDS: readonly DeckId[] = DECK_GENERATORS.map((d) => d.id);
export function getDeckGenerator(id: DeckId): DeckGenerator | undefined {
  return DECK_GENERATORS.find((d) => d.id === id);
}

// Five-card hands by category (rank-hands, hand-names). Built constructively, then verified by
// the engine's evaluator; a hand that does not evaluate to its category is rejected.
import { describeHand, evaluateN } from '../../engine/eval';
import type { Card, HandCategory } from '../../engine/types';
import { R, makeCard, tok } from './kit';

export const CATEGORY_ORDER: readonly HandCategory[] = [
  'high-card',
  'pair',
  'two-pair',
  'trips',
  'straight',
  'flush',
  'full-house',
  'quads',
  'straight-flush',
];
export const CATEGORY_NAME: Record<string, string> = {
  'high-card': 'High card',
  pair: 'One pair',
  'two-pair': 'Two pair',
  trips: 'Three of a kind',
  straight: 'Straight',
  flush: 'Flush',
  'full-house': 'Full house',
  quads: 'Four of a kind',
  'straight-flush': 'Straight flush',
  'royal-flush': 'Royal flush',
};
/** Counts per category (5 cards, exact): curriculum 2.2, used in the explanations. */
export const FIVE_CARD_COUNT: Record<string, number> = {
  'straight-flush': 40,
  quads: 624,
  'full-house': 3744,
  flush: 5108,
  straight: 10200,
  trips: 54912,
  'two-pair': 123552,
  pair: 1098240,
  'high-card': 1302540,
};

const distinctRanks = (r: R, n: number, not: readonly number[] = []): number[] => {
  const out: number[] = [];
  while (out.length < n) {
    const x = r.int(13);
    if (!out.includes(x) && !not.includes(x)) out.push(x);
  }
  return out;
};
const suitsOf = (r: R, n: number): number[] => r.shuffle([0, 1, 2, 3]).slice(0, n);

function straightRanks(r: R): number[] {
  const top = r.range(3, 12); // 3 = the wheel (five high)
  return [0, 1, 2, 3, 4]
    .map((i) => (top - 4 + i + 13) % 13)
    .map((x) => (x > top ? 12 : x))
    .sort((a, b) => a - b);
}

/** One random 5-card hand of `cat`, or null if the construction was rejected. */
export function makeHand(r: R, cat: HandCategory): Card[] | null {
  let h: Card[];
  switch (cat) {
    case 'quads': {
      const [q, k] = distinctRanks(r, 2) as [number, number];
      h = [0, 1, 2, 3].map((s) => makeCard(q, s));
      h.push(makeCard(k, r.int(4)));
      break;
    }
    case 'full-house': {
      const [t, p] = distinctRanks(r, 2) as [number, number];
      h = suitsOf(r, 3)
        .map((s) => makeCard(t, s))
        .concat(suitsOf(r, 2).map((s) => makeCard(p, s)));
      break;
    }
    case 'trips': {
      const [t, a, b] = distinctRanks(r, 3) as [number, number, number];
      h = suitsOf(r, 3)
        .map((s) => makeCard(t, s))
        .concat([makeCard(a, r.int(4)), makeCard(b, r.int(4))]);
      break;
    }
    case 'two-pair': {
      const [a, b, k] = distinctRanks(r, 3) as [number, number, number];
      h = suitsOf(r, 2)
        .map((s) => makeCard(a, s))
        .concat(
          suitsOf(r, 2).map((s) => makeCard(b, s)),
          [makeCard(k, r.int(4))],
        );
      break;
    }
    case 'pair': {
      const [p, a, b, c] = distinctRanks(r, 4) as [number, number, number, number];
      h = suitsOf(r, 2)
        .map((s) => makeCard(p, s))
        .concat([a, b, c].map((x) => makeCard(x, r.int(4))));
      break;
    }
    case 'straight': {
      h = straightRanks(r).map((x) => makeCard(x, r.int(4)));
      break;
    }
    case 'royal-flush': {
      const s = r.int(4);
      h = [8, 9, 10, 11, 12].map((x) => makeCard(x, s));
      break;
    }
    case 'straight-flush': {
      const s = r.int(4);
      h = straightRanks(r).map((x) => makeCard(x, s));
      break;
    }
    case 'flush': {
      const s = r.int(4);
      h = distinctRanks(r, 5).map((x) => makeCard(x, s));
      break;
    }
    default:
      h = distinctRanks(r, 5).map((x) => makeCard(x, r.int(4)));
  }
  if (h.length !== 5 || new Set(h).size !== 5) return null;
  return evaluateN(h).category === cat ? r.shuffle(h) : null;
}

export const nameOf = (h: readonly Card[]): string => describeHand(evaluateN(h));
export const handTok = tok;

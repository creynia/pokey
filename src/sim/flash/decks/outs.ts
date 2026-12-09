// "Count the outs": both hands face up, hero behind. Outs are found by trying every unseen card
// through the engine's evaluators; cards that only tie are counted separately.
import { describeHand, evaluateN, omahaHigh } from '../../engine/eval';
import type { Card, GameId, HandCategory } from '../../engine/types';
import { R, codesOf, makeCard, makeDeck, rankOf, suitOf, tok } from './kit';
import type { Made, Template } from './kit';

const value = (game: GameId, hole: readonly Card[], board: readonly Card[]): number =>
  game === 'nlhe' ? evaluateN([...hole, ...board]).value : omahaHigh(hole, board);
const CAT_TEXT: Record<string, string> = {
  pair: 'a pair',
  'two-pair': 'two pair',
  trips: 'trips',
  straight: 'a straight',
  flush: 'a flush',
  'full-house': 'a full house',
  quads: 'quads',
  'straight-flush': 'a straight flush',
};
const CATS: HandCategory[] = [
  'high-card',
  'pair',
  'two-pair',
  'trips',
  'straight',
  'flush',
  'full-house',
  'quads',
  'straight-flush',
  'royal-flush',
];
const categoryOfValue = (v: number): HandCategory => CATS[v >>> 20]!;

export interface OutsInfo {
  outs: Card[];
  ties: Card[];
  byCat: Record<string, number>;
  heroNow: HandCategory;
}

export function countOuts(
  game: GameId,
  hero: readonly Card[],
  villain: readonly Card[],
  board: readonly Card[],
): OutsInfo {
  const outs: Card[] = [];
  const ties: Card[] = [];
  const byCat: Record<string, number> = {};
  const known = new Set([...hero, ...villain, ...board]);
  for (let c = 0; c < 52; c++) {
    if (known.has(c)) continue;
    const b = [...board, c];
    const h = value(game, hero, b);
    const v = value(game, villain, b);
    if (h > v) {
      outs.push(c);
      const k = categoryOfValue(h);
      byCat[k] = (byCat[k] ?? 0) + 1;
    } else if (h === v) ties.push(c);
  }
  return { outs, ties, byCat, heroNow: categoryOfValue(value(game, hero, board)) };
}

type Pred = (i: OutsInfo) => boolean;
const n = (i: OutsInfo, ...cats: string[]) => cats.reduce((s, c) => s + (i.byCat[c] ?? 0), 0);

interface Kind {
  id: string;
  /** Biased hero holding. */
  hero(r: R, game: GameId): Card[];
  ok: Pred;
  note: string;
}

const suited = (r: R, k: number): Card[] => {
  const s = r.int(4);
  const ranks: number[] = [];
  while (ranks.length < k) {
    const x = r.int(13);
    if (!ranks.includes(x)) ranks.push(x);
  }
  return ranks.map((x) => makeCard(x, s));
};
const connected = (r: R, k: number): Card[] => {
  const lo = r.range(0, 12 - k + 1 - (r.chance(0.3) ? 0 : 1));
  const ranks = Array.from(
    { length: k },
    (_, i) => lo + i + (k > 2 && i === 2 && r.chance(0.3) ? 1 : 0),
  );
  return ranks.filter((x) => x <= 12).map((x) => makeCard(x, r.int(4)));
};
const fill = (r: R, cards: Card[], len: number): Card[] => {
  const out = [...new Set(cards)];
  while (out.length < len) out.push(...r.deal(1, out));
  return out.slice(0, len);
};

const NL_KINDS: Kind[] = [
  {
    id: 'flush-draw',
    hero: (r) => suited(r, 2),
    ok: (i) => n(i, 'flush') >= 7 && n(i, 'straight') < 3,
    note: 'flush outs',
  },
  {
    id: 'open-ended',
    hero: (r) => connected(r, 2),
    ok: (i) => n(i, 'straight') >= 6 && n(i, 'flush') === 0,
    note: 'straight outs',
  },
  {
    id: 'gutshot',
    hero: (r) =>
      fill(r, [makeCard(r.range(3, 11), r.int(4)), makeCard(r.range(0, 8), r.int(4))], 2),
    ok: (i) =>
      n(i, 'straight') >= 3 && n(i, 'straight') <= 4 && n(i, 'flush') === 0 && i.outs.length <= 5,
    note: 'straight outs',
  },
  {
    id: 'overcards',
    hero: (r) =>
      fill(r, [makeCard(r.range(9, 12), r.int(4)), makeCard(r.range(9, 12), r.int(4))], 2),
    ok: (i) => i.heroNow === 'high-card' && i.outs.length >= 3 && n(i, 'straight', 'flush') === 0,
    note: 'overcards that pair',
  },
  {
    id: 'pair-to-trips',
    hero: (r) => {
      const x = r.int(13);
      return [makeCard(x, 0), makeCard(x, 1)];
    },
    ok: (i) => i.outs.length >= 2 && n(i, 'trips', 'full-house', 'quads') === i.outs.length,
    note: 'cards that make trips or better',
  },
  {
    id: 'combo-draw',
    hero: (r) => {
      const s = r.int(4);
      const x = r.range(2, 10);
      return [makeCard(x, s), makeCard(x + 1, s)];
    },
    ok: (i) => n(i, 'flush') >= 5 && n(i, 'straight') >= 4 && i.outs.length >= 12,
    note: 'flush and straight outs',
  },
];
const PLO_KINDS: Kind[] = [
  {
    id: 'flush-draw',
    hero: (r) => fill(r, suited(r, 2), 4),
    ok: (i) => n(i, 'flush') >= 6 && n(i, 'straight') <= 2,
    note: 'flush outs',
  },
  {
    id: 'wrap',
    hero: (r) => fill(r, connected(r, 3), 4),
    ok: (i) => n(i, 'straight') >= 8,
    note: 'straight outs',
  },
  {
    id: 'set-to-boat',
    hero: (r) => {
      const x = r.int(13);
      return fill(r, [makeCard(x, 0), makeCard(x, 1)], 4);
    },
    ok: (i) => i.outs.length >= 5 && n(i, 'full-house', 'quads') === i.outs.length,
    note: 'cards that make a full house or better',
  },
  {
    id: 'pair-to-two-pair',
    hero: (r) => fill(r, [], 4),
    ok: (i) =>
      i.heroNow === 'pair' &&
      i.outs.length >= 4 &&
      n(i, 'two-pair', 'trips', 'full-house') === i.outs.length,
    note: 'cards that improve your pair',
  },
];

function outsTemplate(game: GameId, k: Kind): Template {
  const len = game === 'nlhe' ? 2 : 4;
  return {
    id: k.id,
    make(r: R): Made | null {
      const street = r.chance(0.5) ? 3 : 4;
      const hero = fill(r, k.hero(r, game), len);
      if (hero.length !== len) return null;
      const board = r.deal(street, hero);
      const villain = r.deal(len, [...hero, ...board]);
      const heroV = value(game, hero, board);
      const vilV = value(game, villain, board);
      if (heroV >= vilV) return null;
      const info = countOuts(game, hero, villain, board);
      if (!k.ok(info)) return null;
      const count = info.outs.length;
      const wrong = new Set<number>();
      for (const d of r.shuffle([-3, -2, -1, 1, 2, 3, 4])) {
        if (count + d >= 0 && wrong.size < 3) wrong.add(count + d);
      }
      if (info.ties.length > 0) wrong.add(count + info.ties.length);
      const options = r.shuffle([count, ...[...wrong].filter((x) => x !== count).slice(0, 3)]);
      const byRank = new Map<number, Card[]>();
      for (const c of info.outs) byRank.set(rankOf(c), [...(byRank.get(rankOf(c)) ?? []), c]);
      const listing = [...byRank.entries()]
        .sort((a, b) => b[0] - a[0])
        .map(([, cs]) => tok(cs.sort((a, b) => suitOf(a) - suitOf(b))))
        .join(' ');
      return {
        prompt: {
          text: `You are ${street === 3 ? 'on the flop' : 'on the turn'} and both hands are face up. How many cards next make you the best hand?${game === 'nlhe' ? '' : ' (Omaha: exactly two from your hand.)'}`,
          game,
          hole: [codesOf(hero), codesOf(villain)],
          board: codesOf(board),
        },
        answer: { kind: 'choice', choices: options.map(String), answer: options.indexOf(count) },
        explain: `${count} outs (${Object.entries(info.byCat)
          .map(([c, x]) => `${x} make ${CAT_TEXT[c] ?? c}`)
          .join(
            ', ',
          )}): ${listing}. You have ${describeHand({ value: heroV })}; they have ${describeHand({ value: vilV })}.${info.ties.length ? ` ${info.ties.length} more card${info.ties.length === 1 ? '' : 's'} only split the pot (${tok(info.ties)}).` : ''}`,
      };
    },
  };
}
export const outsNlhe = makeDeck(
  'outs-nlhe',
  ['nlhe'],
  NL_KINDS.map((k) => outsTemplate('nlhe', k)),
);
export const outsPlo = makeDeck(
  'outs-plo',
  ['plo4'],
  PLO_KINDS.map((k) => outsTemplate('plo4', k)),
);

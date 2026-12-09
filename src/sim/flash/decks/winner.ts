// "Which hand wins?" for Hold'em, Omaha and PLO5. The winner comes from `evaluateShowdown`
// (exactly two from the hand in Omaha); the traps are the templates.
import { describeHand, evaluateN, evaluateShowdown } from '../../engine/eval';
import { GAMES } from '../../engine/games';
import type { Card, GameId, HandCategory, ShowdownHand } from '../../engine/types';
import { makeHand } from './hands';
import { R, codesOf, makeDeck, rankOf, suitOf, tok } from './kit';
import type { Made, Template } from './kit';

interface Spot {
  game: GameId;
  board: Card[];
  a: Card[];
  b: Card[];
  ea: ShowdownHand;
  eb: ShowdownHand;
  cmp: number; // sign(a - b)
}

function spot(game: GameId, board: Card[], a: Card[], b: Card[]): Spot {
  const ea = evaluateShowdown(game, a, board);
  const eb = evaluateShowdown(game, b, board);
  return { game, board, a, b, ea, eb, cmp: Math.sign(ea.hi - eb.hi) };
}
const randomSpot = (r: R, game: GameId): Spot => {
  const n = GAMES[game].holeCards;
  const cards = r.deal(5 + 2 * n);
  return spot(game, cards.slice(0, 5), cards.slice(5, 5 + n), cards.slice(5 + n));
};
const cat = (e: ShowdownHand): HandCategory => e.hiCategory;
const suitCounts = (cards: readonly Card[]): number[] => {
  const c = [0, 0, 0, 0];
  for (const x of cards) c[suitOf(x)]!++;
  return c;
};
const rankCounts = (cards: readonly Card[]): number[] => {
  const c = new Array<number>(13).fill(0);
  for (const x of cards) c[rankOf(x)]!++;
  return c;
};
const hasFourInARow = (cards: readonly Card[]): boolean => {
  const have = new Set(cards.map(rankOf));
  if (have.has(12)) have.add(-1);
  for (let lo = -1; lo <= 9; lo++) if ([0, 1, 2, 3].every((i) => have.has(lo + i))) return true;
  return false;
};

const line = (label: string, e: ShowdownHand) =>
  `${label}: ${describeHand({ value: e.hi })} (${tok(e.hiCards)}).`;

function build(s: Spot, trap: string): Made {
  const choices = ['Hand A', 'Hand B', 'Split pot'];
  const answer = s.cmp > 0 ? 0 : s.cmp < 0 ? 1 : 2;
  const tail =
    s.cmp === 0
      ? 'The best five cards are identical, so the pot is split.'
      : `${s.cmp > 0 ? 'A' : 'B'} wins.`;
  return {
    prompt: {
      text: GAMES[s.game].exactlyTwo
        ? 'Which hand wins? In Omaha you must use exactly two hole cards and three board cards.'
        : 'Which hand wins at showdown?',
      game: s.game,
      hole: [codesOf(s.a), codesOf(s.b)],
      board: codesOf(s.board),
    },
    answer: { kind: 'choice', choices, answer },
    explain: `${line('A', s.ea)} ${line('B', s.eb)} ${trap ? `${trap} ` : ''}${trap && s.cmp === 0 ? '' : tail}`,
  };
}

type Pred = (s: Spot) => boolean;
function t(
  id: string,
  game: GameId,
  ok: Pred,
  trap: (s: Spot) => string,
  gen: (r: R) => Spot = (r) => randomSpot(r, game),
): Template {
  return {
    id,
    make(r) {
      const s = gen(r);
      return ok(s) ? build(s, trap(s)) : null;
    },
  };
}

// ---- Hold'em ----
const nl = (id: string, cats: [HandCategory, HandCategory], trap: string) =>
  t(
    id,
    'nlhe',
    (s) =>
      s.cmp !== 0 &&
      ((cat(s.ea) === cats[0] && cat(s.eb) === cats[1]) ||
        (cat(s.ea) === cats[1] && cat(s.eb) === cats[0])),
    () => trap,
  );
const nlheTemplates: Template[] = [
  t(
    'kicker',
    'nlhe',
    (s) =>
      cat(s.ea) === 'pair' &&
      cat(s.eb) === 'pair' &&
      s.ea.hi >> 16 === s.eb.hi >> 16 &&
      s.cmp !== 0,
    () => 'Same pair, so the kicker (the highest other card) decides.',
  ),
  {
    id: 'board-plays',
    make(r) {
      const bc = r.pick<HandCategory>(['straight', 'flush', 'full-house']);
      const board = makeHand(r, bc);
      if (!board) return null;
      const a = r.deal(2, board);
      const b = r.deal(2, [...board, ...a]);
      const s = spot('nlhe', board, a, b);
      const plays = evaluateN(board).value;
      return s.cmp === 0 && s.ea.hi === plays && s.eb.hi === plays
        ? build(s, 'Both players’ best five cards are the five on the board: the board plays.')
        : null;
    },
  },
  nl('flush-vs-straight', ['flush', 'straight'], 'A flush beats a straight.'),
  t(
    'full-house-vs-flush',
    'nlhe',
    (s) =>
      s.cmp !== 0 &&
      [cat(s.ea), cat(s.eb)].includes('full-house') &&
      [cat(s.ea), cat(s.eb)].includes('flush'),
    () => 'A full house beats a flush.',
    (r) => {
      // a paired board with four to a flush: one hand holds the full house, the other the flush
      const suit = r.int(4);
      const ranks = r.shuffle(Array.from({ length: 13 }, (_, i) => i)).slice(0, 4);
      const [x, y, z, w] = ranks as [number, number, number, number];
      const others = [0, 1, 2, 3].filter((u) => u !== suit);
      const other = (): number => others[r.int(3)]!;
      const x2 = other();
      const board = [x * 4 + suit, x * 4 + x2, y * 4 + suit, z * 4 + suit, w * 4 + suit];
      const xs = others.filter((u) => u !== x2);
      const fh = [x * 4 + xs[r.int(2)]!, y * 4 + other()];
      const spades = r
        .shuffle(Array.from({ length: 13 }, (_, i) => i).filter((k) => !ranks.includes(k)))
        .slice(0, 2)
        .map((k) => k * 4 + suit);
      return r.chance(0.5) ? spot('nlhe', board, fh, spades) : spot('nlhe', board, spades, fh);
    },
  ),
  nl('trips-vs-two-pair', ['trips', 'two-pair'], 'Three of a kind beats two pair.'),
  nl('two-pair-vs-pair', ['two-pair', 'pair'], 'Two pair beats one pair.'),
  t(
    'higher-flush',
    'nlhe',
    (s) => cat(s.ea) === 'flush' && cat(s.eb) === 'flush' && s.cmp !== 0,
    () => 'Both flushes: the highest card decides, then the next.',
  ),
  {
    id: 'counterfeit-two-pair',
    make(r) {
      const board = makeHand(r, 'two-pair');
      if (!board) return null;
      const rc = rankCounts(board);
      const pairs = rc.map((n, i) => (n === 2 ? i : -1)).filter((x) => x >= 0);
      const low = Math.min(...pairs);
      // A holds a pocket pair below the board's lowest pair; B holds two unpaired overcards
      const pr = r.range(0, Math.max(0, low - 1));
      if (pr >= low) return null;
      const a = [pr * 4, pr * 4 + 1].filter((c) => !board.includes(c));
      if (a.length !== 2) return null;
      const b = r.deal(2, [...board, ...a]);
      const s = spot('nlhe', board, a, b);
      return rankOf(b[0]!) !== rankOf(b[1]!) &&
        s.cmp !== 0 &&
        cat(s.ea) === 'two-pair' &&
        cat(s.eb) === 'two-pair'
        ? build(
            s,
            'The board’s two pair is better than A’s pocket pair, so the pocket pair is counterfeited: only the kicker is left to play.',
          )
        : null;
    },
  },
  t(
    'random',
    'nlhe',
    (s) => s.cmp !== 0 || s.ea.hi === s.eb.hi,
    () => '',
  ),
];
export const winnerNlhe = makeDeck('winner-nlhe', ['nlhe'], nlheTemplates);

// ---- Omaha (4 and 5 cards share the traps) ----
function omahaTemplates(game: GameId): Template[] {
  const g = (ok: Pred, id: string, trap: (s: Spot) => string) => t(id, game, ok, trap);
  return [
    g(
      (s) => {
        const bs = suitCounts(s.board);
        const m = bs.indexOf(Math.max(...bs));
        return bs[m]! >= 3 && suitCounts(s.a)[m]! === 1 && s.cmp !== 0;
      },
      'one-card-flush',
      () =>
        'A holds only one card of the flush suit. Exactly two hole cards must play, so A has no flush.',
    ),
    g(
      (s) => hasFourInARow(s.board) && s.cmp !== 0,
      'four-straight-board',
      () =>
        'Four connected cards on the board: a straight needs exactly two hole cards that fill it.',
    ),
    g(
      (s) => Math.max(...rankCounts(s.board)) >= 3 && s.cmp !== 0,
      'board-trips',
      () => 'Three of a kind on the board: a full house or quads needs the right two hole cards.',
    ),
    g(
      (s) => {
        const hc = rankCounts(s.a);
        return hc.includes(2) && Math.max(...rankCounts(s.board)) === 2 && s.cmp !== 0;
      },
      'pair-and-pair',
      () =>
        'A pair in the hand plus a pair on the board is two pair; check what the other hand makes.',
    ),
    g(
      (s) => {
        const c = [cat(s.ea), cat(s.eb)];
        return s.cmp !== 0 && c.includes('flush') && c.includes('full-house');
      },
      'flush-vs-boat',
      () => 'A full house beats a flush.',
    ),
    g(
      (s) => s.cmp !== 0 && cat(s.ea) === 'straight' && cat(s.eb) === 'straight',
      'straight-vs-straight',
      () => 'Both make a straight: the higher top card wins.',
    ),
    g(
      (s) => s.cmp !== 0 || s.ea.hi === s.eb.hi,
      'random',
      () => '',
    ),
  ];
}
export const winnerPlo = makeDeck('winner-plo', ['plo4'], omahaTemplates('plo4'));
export const winnerPlo5 = makeDeck('winner-plo5', ['plo5'], omahaTemplates('plo5'));

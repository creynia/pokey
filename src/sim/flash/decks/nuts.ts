// "Name the nuts": the best possible hand on a board, found by evaluating every unseen holding.
import { describeHand, evaluateN } from '../../engine/eval';
import type { Card, GameId } from '../../engine/types';
import { R, codesOf, makeDeck, rankOf, suitOf, tok } from './kit';
import type { Made, Template } from './kit';

const SUITS = ['spades', 'hearts', 'diamonds', 'clubs'];

/** Value of a two-card holding on the board: Hold'em best five of seven, Omaha exactly two. */
function holdingValue(omaha: boolean, hole: readonly Card[], board: readonly Card[]): number {
  if (!omaha) return evaluateN([...hole, ...board]).value;
  let best = -1;
  for (let x = 0; x < board.length - 2; x++)
    for (let y = x + 1; y < board.length - 1; y++)
      for (let z = y + 1; z < board.length; z++) {
        const v = evaluateN([...hole, board[x]!, board[y]!, board[z]!]).value;
        if (v > best) best = v;
      }
  return best;
}

function checklist(board: readonly Card[]): string {
  const out: string[] = [];
  const rc = new Array<number>(13).fill(0);
  const sc = [0, 0, 0, 0];
  for (const c of board) {
    rc[rankOf(c)]!++;
    sc[suitOf(c)]!++;
  }
  const maxRank = Math.max(...rc);
  if (maxRank >= 3) out.push('Trips on the board: quads and full houses are possible.');
  else if (maxRank === 2) out.push('Paired board: a full house or quads is possible.');
  const m = Math.max(...sc);
  if (m >= 3) out.push(`${m} ${SUITS[sc.indexOf(m)]} on the board: a flush is possible.`);
  const have = new Set(board.map(rankOf));
  if (have.has(12)) have.add(-1);
  let conn = false;
  for (let lo = -1; lo <= 8 && !conn; lo++) {
    let n = 0;
    for (let i = 0; i < 5; i++) if (have.has(lo + i)) n++;
    if (n >= 3) conn = true;
  }
  if (conn) out.push('Connected cards: a straight is possible.');
  return out.length
    ? out.join(' ')
    : 'Dry board: the best you can make is the top set or two pair.';
}

type BoardPred = (b: Card[]) => boolean;
const maxSuit = (b: readonly Card[]) => {
  const s = [0, 0, 0, 0];
  for (const c of b) s[suitOf(c)]!++;
  return Math.max(...s);
};
const maxRank = (b: readonly Card[]) => {
  const s = new Array<number>(13).fill(0);
  for (const c of b) s[rankOf(c)]!++;
  return Math.max(...s);
};
const span = (b: readonly Card[]) => {
  const r = b.map(rankOf).sort((x, y) => x - y);
  return r[r.length - 1]! - r[0]!;
};

interface BoardKind {
  id: string;
  len: number[];
  ok: BoardPred;
}
const KINDS: BoardKind[] = [
  { id: 'dry-flop', len: [3], ok: (b) => maxSuit(b) === 1 && maxRank(b) === 1 && span(b) > 4 },
  { id: 'two-tone-flop', len: [3], ok: (b) => maxSuit(b) === 2 && maxRank(b) === 1 },
  { id: 'paired-board', len: [3, 4, 5], ok: (b) => maxRank(b) === 2 && maxSuit(b) < 3 },
  { id: 'flush-board', len: [4, 5], ok: (b) => maxSuit(b) >= 3 && maxRank(b) === 1 },
  {
    id: 'connected-board',
    len: [4, 5],
    ok: (b) => span(b) <= 5 && maxRank(b) === 1 && maxSuit(b) < 3,
  },
];

function nutsTemplate(game: GameId, k: BoardKind): Template {
  const omaha = game !== 'nlhe';
  return {
    id: k.id,
    make(r: R): Made | null {
      const board = r.deal(r.pick(k.len));
      if (!k.ok(board)) return null;
      const unseen: Card[] = [];
      for (let c = 0; c < 52; c++) if (!board.includes(c)) unseen.push(c);
      const scored: { hole: Card[]; v: number }[] = [];
      for (let i = 0; i < unseen.length - 1; i++)
        for (let j = i + 1; j < unseen.length; j++) {
          const hole = [unseen[i]!, unseen[j]!];
          scored.push({ hole, v: holdingValue(omaha, hole, board) });
        }
      const best = Math.max(...scored.map((s) => s.v));
      const nuts = scored.filter((s) => s.v === best);
      const correct = r.pick(nuts);
      // plausible wrong answers: strong holdings that fall short of the nuts, with distinct values
      const sorted = scored
        .filter((s) => s.v < best)
        .sort((a, b) => b.v - a.v)
        .slice(0, 120);
      const seen = new Set<number>();
      const wrong = r
        .shuffle(sorted)
        .filter((s) => (seen.has(s.v) ? false : (seen.add(s.v), true)))
        .slice(0, 3);
      if (wrong.length < 3) return null;
      const options = r.shuffle([correct, ...wrong]);
      const hand = (
        omaha
          ? evaluateBest(correct.hole, board)
          : describeHand(evaluateN([...correct.hole, ...board]))
      ).replace(/^./, (c) => c.toLowerCase());
      return {
        prompt: {
          text: `Which holding is the nuts, the best possible hand, on this board?${omaha ? ' Use exactly two hole cards.' : ''}`,
          game,
          board: codesOf(board),
        },
        answer: {
          kind: 'choice',
          choices: options.map((o) => tok(o.hole)),
          answer: options.indexOf(correct),
        },
        explain: `${tok(correct.hole)} makes ${hand}, the best hand possible here. ${checklist(board)}`,
      };
    },
  };
}
function evaluateBest(hole: readonly Card[], board: readonly Card[]): string {
  let best = -1;
  for (let x = 0; x < board.length - 2; x++)
    for (let y = x + 1; y < board.length - 1; y++)
      for (let z = y + 1; z < board.length; z++) {
        const v = evaluateN([...hole, board[x]!, board[y]!, board[z]!]).value;
        if (v > best) best = v;
      }
  return describeHand({ value: best });
}

export const nutsNlhe = makeDeck(
  'nuts-nlhe',
  ['nlhe'],
  KINDS.map((k) => nutsTemplate('nlhe', k)),
);
export const nutsPlo = makeDeck(
  'nuts-plo',
  ['plo4'],
  KINDS.map((k) => nutsTemplate('plo4', k)),
);

// Omaha Hi-Lo (8 or better) decks: does a low qualify, best low, scoop / split / quarter.
// Lows come from the engine's `omahaLow` (exactly two hole cards, three board cards).
import { boardAllowsLow, evaluateShowdown, lowRankOf, omahaLow } from '../../engine/eval';
import { GAMES } from '../../engine/games';
import type { Card, GameId, LowValue } from '../../engine/types';
import { choose, codesOf, makeDeck, rankOf, tok } from './kit';
import type { R, Template } from './kit';

/** 0x86421 -> "8-6-4-2-A". */
export function lowText(v: LowValue): string {
  const out: string[] = [];
  for (let s = 16; s >= 0; s -= 4) {
    const d = (v >> s) & 15;
    out.push(d === 1 ? 'A' : String(d));
  }
  return out.join('-');
}
const lowRanks = (cards: readonly Card[]): string =>
  [...new Set(cards.map(lowRankOf).filter((x) => x > 0))]
    .sort((a, b) => a - b)
    .map((x) => (x === 1 ? 'A' : String(x)))
    .join(', ');
const lowOf = (hole: readonly Card[], board: readonly Card[]) => omahaLow(hole, board);

const holeLen = (g: GameId) => GAMES[g].holeCards;

function qualifyTemplates(game: GameId): Template[] {
  const n = holeLen(game);
  const boardLine = (b: readonly Card[]) => {
    const rs = lowRanks(b);
    const k = rs ? rs.split(', ').length : 0;
    return `The board's low ranks are ${rs || 'none'}${k >= 3 ? ': a low is possible' : ': it needs three different low ranks for a low to be possible'}.`;
  };
  return [
    {
      id: 'board-can-make-low',
      make(r) {
        const board = r.deal(r.pick([3, 4, 5]));
        const yes = boardAllowsLow(board);
        const want = r.chance(0.5);
        if (yes !== want) return null;
        return {
          prompt: {
            text: 'Right now, with only these board cards, can any player make a low (8 or better)?',
            game,
            board: codesOf(board),
          },
          answer: { kind: 'choice', choices: ['Yes', 'No'], answer: yes ? 0 : 1 },
          explain: boardLine(board),
        };
      },
    },
    {
      id: 'your-hand-makes-low',
      make(r) {
        const board = r.deal(r.pick([4, 5]));
        if (!boardAllowsLow(board)) return null;
        const hole = r.deal(n, board);
        const low = lowOf(hole, board);
        if ((low !== null) !== r.chance(0.5)) return null;
        return {
          prompt: {
            text: 'Does your hand make a qualifying low (8 or better)?',
            game,
            hole: [codesOf(hole)],
            board: codesOf(board),
          },
          answer: { kind: 'choice', choices: ['Yes', 'No'], answer: low ? 0 : 1 },
          explain: low
            ? `${boardLine(board)} Your two low cards add to it: ${lowText(low.value)} (${tok(low.cards)}).`
            : `${boardLine(board)} You need two different low cards (8 or lower) that are not already on the board; you do not have them.`,
        };
      },
    },
    {
      id: 'whose-low',
      make(r) {
        const board = r.deal(5);
        const a = r.deal(n, board);
        const b = r.deal(n, [...board, ...a]);
        const la = lowOf(a, board);
        const lb = lowOf(b, board);
        const res =
          !la && !lb
            ? 2
            : la && !lb
              ? 0
              : !la && lb
                ? 1
                : la!.value < lb!.value
                  ? 0
                  : la!.value > lb!.value
                    ? 1
                    : 3;
        if (r.int(4) !== res && r.chance(0.8)) return null;
        const line = (label: string, l: ReturnType<typeof lowOf>) =>
          `${label}: ${l ? lowText(l.value) : 'no low'}.`;
        return {
          prompt: {
            text: 'Who has the best low?',
            game,
            hole: [codesOf(a), codesOf(b)],
            board: codesOf(board),
          },
          answer: { kind: 'choice', choices: ['Hand A', 'Hand B', 'Nobody', 'A tie'], answer: res },
          explain: `${line('A', la)} ${line('B', lb)} A lower low wins: compare from the highest card down.`,
        };
      },
    },
  ];
}
export const lowQualify = makeDeck(
  'low-qualify',
  ['plo8', 'plo5-8'],
  [
    ...qualifyTemplates('plo8').map((t) => ({ ...t, id: `plo8/${t.id}` })),
    ...qualifyTemplates('plo5-8')
      .filter((t) => t.id === 'your-hand-makes-low')
      .map((t) => ({ ...t, id: `plo5-8/${t.id}` })),
  ],
);

function altLows(r: R, right: LowValue, hole: readonly Card[], board: readonly Card[]): string[] {
  const rightS = lowText(right);
  const out = new Set<string>();
  // the mistake of using more than two hole cards or fewer: best five distinct low ranks of all cards
  const all = [...new Set([...hole, ...board].map(lowRankOf).filter((x) => x > 0))].sort(
    (a, b) => a - b,
  );
  if (all.length >= 5)
    out.add(
      all
        .slice(0, 5)
        .reverse()
        .map((x) => (x === 1 ? 'A' : x))
        .join('-'),
    );
  const digits = rightS.split('-');
  for (let k = 0; k < 40 && out.size < 6; k++) {
    const d = [...digits];
    d[r.int(5)] = String(r.pick([1, 2, 3, 4, 5, 6, 7, 8])).replace('1', 'A');
    if (new Set(d).size === 5) {
      const num = d.map((x) => (x === 'A' ? 1 : Number(x))).sort((a, b) => b - a);
      out.add(num.map((x) => (x === 1 ? 'A' : x)).join('-'));
    }
  }
  out.delete(rightS);
  return [...out];
}

function bestLowTemplates(game: GameId, prefix: string): Template[] {
  const n = holeLen(game);
  return [
    {
      id: `${prefix}your-low`,
      make(r) {
        const board = r.deal(r.pick([4, 5]));
        if (!boardAllowsLow(board)) return null;
        const hole = r.deal(n, board);
        const low = lowOf(hole, board);
        if (!low) return null;
        const wrong = r.shuffle(altLows(r, low.value, hole, board)).slice(0, 3);
        if (wrong.length < 3) return null;
        const { choices, answer } = choose(r, lowText(low.value), wrong);
        return {
          prompt: {
            text: `What is your best low? Use exactly two hole cards and three board cards, five different ranks.`,
            game,
            hole: [codesOf(hole)],
            board: codesOf(board),
          },
          answer: { kind: 'choice', choices, answer },
          explain: `${lowText(low.value)} using ${tok(low.cards)}. Read a low from the top: the highest card decides first, so a lower top card is better.`,
        };
      },
    },
    ...(game === 'plo8'
      ? [
          {
            id: 'best-of-three',
            make(r: R) {
              const board = r.deal(5);
              if (!boardAllowsLow(board)) return null;
              const hands = [0, 1, 2].map(() => r.deal(n, board));
              if (new Set([...board, ...hands.flat()]).size !== 5 + 3 * n) return null;
              const lows = hands.map((h) => lowOf(h, board));
              if (lows.some((l) => !l)) return null;
              const vals = lows.map((l) => l!.value);
              const best = Math.min(...vals);
              if (vals.filter((v) => v === best).length !== 1) return null;
              return {
                prompt: {
                  text: 'Which hand has the best low?',
                  game,
                  hole: hands.map(codesOf),
                  board: codesOf(board),
                },
                answer: {
                  kind: 'choice',
                  choices: ['Hand A', 'Hand B', 'Hand C'],
                  answer: vals.indexOf(best),
                } as const,
                explain: `${vals.map((v, i) => `${'ABC'[i]}: ${lowText(v)}`).join('. ')}. The lowest top card wins; if equal, compare the next.`,
              };
            },
          } satisfies Template,
        ]
      : []),
  ];
}
export const bestLow = makeDeck(
  'best-low',
  ['plo8', 'plo5-8'],
  [...bestLowTemplates('plo8', 'plo8/'), ...bestLowTemplates('plo5-8', 'plo5-8/').slice(0, 1)],
);

// ---- scoop, split or quarter ----
const POT_EACH = 40;
interface Share {
  hi: number[];
  lo: number[];
  amount: number[];
}
function shares(game: GameId, holes: Card[][], board: Card[]): Share {
  const evals = holes.map((h) => evaluateShowdown(game, h, board));
  const bestHi = Math.max(...evals.map((e) => e.hi));
  const hi = evals.map((e, i) => (e.hi === bestHi ? i : -1)).filter((i) => i >= 0);
  const lows = evals.map((e) => e.lo);
  const qual = lows.filter((l): l is number => l !== null);
  const bestLo = qual.length ? Math.min(...qual) : null;
  const lo =
    bestLo === null ? [] : lows.map((l, i) => (l === bestLo ? i : -1)).filter((i) => i >= 0);
  const pot = POT_EACH * holes.length;
  const amount = holes.map(() => 0);
  const hiPot = lo.length ? pot / 2 : pot;
  for (const i of hi) amount[i]! += hiPot / hi.length;
  for (const i of lo) amount[i]! += pot / 2 / lo.length;
  return { hi, lo, amount };
}
const money = (x: number) => `$${Number.isInteger(x) ? x : x.toFixed(2)}`;

function scoopTemplate(
  id: string,
  ok: (s: Share) => boolean,
  bias?: (r: R, board: Card[]) => Card[][] | null,
): Template {
  return {
    id,
    make(r) {
      const board = r.deal(5);
      const holes = bias?.(r, board) ?? [0, 1, 2].map(() => r.deal(4, board));
      if (new Set([...board, ...holes.flat()]).size !== 5 + 4 * holes.length) return null;
      const s = shares('plo8', holes, board);
      if (!ok(s)) return null;
      const pot = POT_EACH * holes.length;
      const mine = s.amount[0]!;
      const cand = [0, pot / 4, pot / 2, (pot * 3) / 4, pot, pot / 3, pot / 6].filter(
        (x) => x !== mine,
      );
      const { choices, answer } = choose(r, money(mine), r.shuffle(cand).slice(0, 3).map(money));
      const names = (xs: number[]) => xs.map((i) => 'ABC'[i]).join(' and ');
      const lowPart = s.lo.length
        ? `Low half (${money(pot / 2)}) to ${names(s.lo)}${s.lo.length > 1 ? `, ${money(pot / 2 / s.lo.length)} each` : ''}`
        : 'No qualifying low, so the high hand takes the whole pot';
      return {
        prompt: {
          text: `${holes.length} players each put in ${money(POT_EACH)}: the pot is ${money(pot)}. How much does Hand A win?`,
          game: 'plo8',
          hole: holes.map(codesOf),
          board: codesOf(board),
        },
        answer: { kind: 'choice', choices, answer },
        explain: `High: ${names(s.hi)}${s.hi.length > 1 ? ' (tie)' : ''}. ${lowPart}. Hand A gets ${money(mine)}.`,
      };
    },
  };
}
/** Same A-2 low cards in both A and B so the lows tie (the quartering spot). */
const sharedLow = (r: R, board: Card[]): Card[][] | null => {
  const a = r.deal(4, board);
  const aces = a.filter((c) => rankOf(c) === 12);
  const twos = a.filter((c) => rankOf(c) === 0);
  if (!aces.length || !twos.length) return null;
  const rest = [...board, ...a];
  const spare = [0, 1, 2, 3].map((s) => 12 * 4 + s).filter((c) => !rest.includes(c));
  const spare2 = [0, 1, 2, 3].map((s) => s).filter((c) => !rest.includes(c));
  if (!spare.length || !spare2.length) return null;
  const b = [spare[0]!, spare2[0]!, ...r.deal(2, [...rest, spare[0]!, spare2[0]!])];
  const c = r.deal(4, [...rest, ...b]);
  return [a, b, c];
};
export const scoopOrSplit = makeDeck(
  'scoop-or-split',
  ['plo8'],
  [
    scoopTemplate(
      'scoop',
      (s) => s.hi.length === 1 && s.hi[0] === 0 && s.lo.length === 1 && s.lo[0] === 0,
    ),
    scoopTemplate(
      'half',
      (s) =>
        s.lo.length > 0 && s.amount[0] === (POT_EACH * 3) / 2 && !(s.hi[0] === 0 && s.lo[0] === 0),
    ),
    scoopTemplate(
      'quarter',
      (s) => s.lo.length === 2 && s.lo.includes(0) && !s.hi.includes(0),
      sharedLow,
    ),
    scoopTemplate(
      'high-and-quarter',
      (s) => s.lo.length === 2 && s.lo.includes(0) && s.hi.length === 1 && s.hi[0] === 0,
      sharedLow,
    ),
    scoopTemplate('no-low', (s) => s.lo.length === 0 && s.hi.length === 1),
  ],
);

// Preflop decks: the NLHE teaching charts (R14) and the PLO points guide (R16). Answers come from
// the same range strings and `ploPoints` the charts and the bots use.
import { ALL_CLASSES, parseRange } from '../../charts/ranges';
import { DEFEND_RANGES, OPEN_RANGES } from '../../charts/tables/teaching-ranges';
import type { DefendSpot, Seat } from '../../charts/tables/teaching-ranges';
import { classLabel } from '../../math/combos';
import { PLO_OPEN_RULES, ploBreakdown, ploOpens, ploPoints } from '../../math/ploPoints';
import type { PloSeat } from '../../math/ploPoints';
import { vsRandomEquityNumber } from '../../math/vsRandom';
import type { Card } from '../../engine/types';
import type { R } from './kit';
import { codesOf, makeCard, makeDeck } from './kit';
import type { Template } from './kit';

const SEATS: Seat[] = ['utg', 'hj', 'co', 'btn', 'sb'];
const OPEN_SETS = Object.fromEntries(
  SEATS.map((s) => [s, parseRange(OPEN_RANGES[s].range)]),
) as Record<Seat, Set<string>>;
const RANK_IDX = 'AKQJT98765432';
const CLASS_ID = new Map(
  Array.from({ length: 169 }, (_, i): [string, number] => [classLabel(i), i]),
);
const eq = (l: string) => vsRandomEquityNumber(CLASS_ID.get(l)!);

/** Concrete cards for a class label, random suits. */
export function dealClass(r: R, label: string): Card[] {
  const a = RANK_IDX.length - 1 - RANK_IDX.indexOf(label[0]!);
  const b = RANK_IDX.length - 1 - RANK_IDX.indexOf(label[1]!);
  if (label.length === 2) {
    const s = r.shuffle([0, 1, 2, 3]);
    return [makeCard(a, s[0]!), makeCard(b, s[1]!)];
  }
  if (label.endsWith('s')) {
    const s = r.int(4);
    return [makeCard(a, s), makeCard(b, s)];
  }
  const s = r.shuffle([0, 1, 2, 3]);
  return [makeCard(a, s[0]!), makeCard(b, s[1]!)];
}

const rk = (l: string, i: number) => RANK_IDX.indexOf(l[i]!); // 0 = ace
type Kind = { id: string; test: (l: string) => boolean };
export const KINDS: Kind[] = [
  { id: 'pair', test: (l) => l.length === 2 },
  { id: 'suited-ace', test: (l) => l.endsWith('s') && l[0] === 'A' },
  { id: 'suited-broadway', test: (l) => l.endsWith('s') && l[0] !== 'A' && rk(l, 0) <= 3 },
  {
    id: 'suited-connector',
    test: (l) => l.endsWith('s') && rk(l, 0) > 3 && rk(l, 1) - rk(l, 0) <= 2,
  },
  { id: 'offsuit-ace', test: (l) => l.endsWith('o') && l[0] === 'A' },
  {
    id: 'offsuit-broadway',
    test: (l) => l.endsWith('o') && l[0] !== 'A' && rk(l, 0) <= 4 && rk(l, 1) <= 4,
  },
  {
    id: 'offsuit-other',
    test: (l) => l.endsWith('o') && l[0] !== 'A' && !(rk(l, 0) <= 4 && rk(l, 1) <= 4),
  },
  {
    id: 'suited-gapper',
    test: (l) => l.endsWith('s') && l[0] !== 'A' && rk(l, 0) > 3 && rk(l, 1) - rk(l, 0) > 2,
  },
];
const FIRST_SEATS: Seat[] = ['utg', 'hj', 'co', 'btn'];

function seatTemplate(seat: Seat, kind: Kind): Template | null {
  const pool = ALL_CLASSES.filter(kind.test);
  const set = OPEN_SETS[seat];
  const near = SEATS[SEATS.indexOf(seat) - 1] ?? undefined;
  const far = SEATS[SEATS.indexOf(seat) + 1] ?? undefined;
  const edge = pool.filter(
    (l) =>
      (near && OPEN_SETS[near].has(l) !== set.has(l)) ||
      (far && OPEN_SETS[far].has(l) !== set.has(l)),
  );
  if (pool.length === 0) return null;
  return {
    id: `${seat.toUpperCase()}/${kind.id}`,
    make(r) {
      const label = r.chance(0.6) && edge.length ? r.pick(edge) : r.pick(pool);
      const open = set.has(label);
      const earliest = FIRST_SEATS.find((s) => OPEN_SETS[s].has(label));
      const s = OPEN_RANGES[seat];
      const cards = dealClass(r, label);
      const why = open
        ? `${label} is in the ${s.label} opening range${earliest && earliest !== seat ? ` (the earliest seat that opens it is ${OPEN_RANGES[earliest].label})` : ''}.`
        : `${label} is not in the ${s.label} opening range${earliest ? `; the first seat that opens it is ${OPEN_RANGES[earliest].label}` : '; no seat opens it first in'}.`;
      return {
        prompt: {
          text: `${s.label}, 100 bb, everyone folds to you. Raise to ${s.size} or fold?`,
          game: 'nlhe',
          hole: [codesOf(cards)],
          position: s.label,
        },
        answer: { kind: 'choice', choices: ['Raise', 'Fold'], answer: open ? 0 : 1 },
        explain: `${why} Simplified teaching chart: ${OPEN_RANGES[seat].combos} of 1,326 hands.`,
      };
    },
  };
}
export const openFoldNlhe = makeDeck(
  'open-fold-nlhe',
  ['nlhe'],
  SEATS.flatMap((s) => KINDS.map((k) => seatTemplate(s, k)).filter((t): t is Template => !!t)),
);

const DEF_SPOTS: DefendSpot[] = ['bb-vs-btn', 'btn-vs-open'];
const priceLine: Record<DefendSpot, string> = {
  'bb-vs-btn':
    'The big blind calls 1.5 bb to win a 5.5 bb pot, so a call needs 3/11 = 27.3% equity.',
  'btn-vs-open':
    'On the button you have position, so you can call more but should 3-bet the strongest hands.',
};
function defendTemplates(spot: DefendSpot): Template[] {
  const d = DEFEND_RANGES[spot];
  const tb = parseRange(d.threeBet);
  const call = parseRange(d.call);
  const folds = ALL_CLASSES.filter((l) => !tb.has(l) && !call.has(l)).sort((a, b) => eq(b) - eq(a));
  const closeFolds = folds.slice(0, Math.round(folds.length / 4));
  const farFolds = folds.slice(Math.round(folds.length / 4));
  const bands: [string, string[], number][] = [
    ['3bet', [...tb], 0],
    ['call', [...call], 1],
    ['fold-close', closeFolds, 2],
    ['fold-far', farFolds, 2],
  ];
  return bands.map(([band, pool, ans]) => ({
    id: `${spot}/${band}`,
    make(r) {
      const label = r.pick(pool);
      const cards = dealClass(r, label);
      const action = ['3-bet', 'call', 'fold'][ans]!;
      return {
        prompt: {
          text: `${d.situation} What do you do?`,
          game: 'nlhe',
          hole: [codesOf(cards)],
          position: spot === 'bb-vs-btn' ? 'BB' : 'BTN',
        },
        answer: { kind: 'choice', choices: ['3-bet', 'Call', 'Fold'], answer: ans },
        explain: `${label}: ${action} on the teaching chart (3-bet ${d.threeBetCombos} combos, call ${d.callCombos}). ${priceLine[spot]} It has ${(eq(label) * 100).toFixed(1)}% against a random hand. Simplified chart, not solver output.`,
      };
    },
  }));
}
export const defendNlhe = makeDeck('defend-nlhe', ['nlhe'], DEF_SPOTS.flatMap(defendTemplates));

const PLO_SEATS: PloSeat[] = ['UTG', 'HJ', 'CO', 'BTN', 'SB'];
const ploTemplate = (game: 'plo4' | 'plo5', seat: PloSeat): Template => ({
  id: `${game}/${seat}`,
  make(r) {
    const want = r.chance(0.5);
    const n = game === 'plo4' ? 4 : 5;
    const hole = r.deal(n);
    // lean toward interesting hands: rundowns and suited aces are rare in a pure random deal
    if (ploOpens(game, seat, hole) !== want) return null;
    const score = ploPoints(hole);
    const rule = PLO_OPEN_RULES[game][seat];
    return {
      prompt: {
        text: `${seat}, 100 bb, everyone folds to you. Pot-raise or fold?`,
        game,
        hole: [codesOf(hole)],
        position: seat,
      },
      answer: { kind: 'choice', choices: ['Raise', 'Fold'], answer: want ? 0 : 1 },
      explain: `Points: ${ploBreakdown(score)}. ${seat} needs ${rule.min}${rule.minSuitedAce < rule.min ? ` (${rule.minSuitedAce} with a suited ace)` : ''}, so ${want ? 'raise' : 'fold'}. Simplified teaching guide, not solver output.`,
    };
  },
});
export const openFoldPlo = makeDeck(
  'open-fold-plo',
  ['plo4', 'plo5'],
  (['plo4', 'plo5'] as const).flatMap((g) => PLO_SEATS.map((s) => ploTemplate(g, s))),
);

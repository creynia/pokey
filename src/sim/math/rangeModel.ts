// What the advice assumes about each opponent (simulator.md 4.5): the Bayes posterior over its
// holdings, w(h) = prior(h) x product over its voluntary actions of P_policy(action | view, h).
// Hold'em: exact over 1326 combos. Omaha: a weighted particle set resampled to M equal particles.
import { cardCode } from '../engine/cards';
import type { ActionRecord, Card, HandState, PublicHandState, SeatIndex } from '../engine/types';
import { GAMES } from '../engine/games';
import { COMBO_CARDS, COMBO_CLASS, NUM_CLASSES, classLabel, classSize } from './combos';
import { botView } from './history';
import { omahaValue, BoardCtx } from './showdown';
import { categoryOf } from '../engine/eval/high';
import { Prng } from './prng';
import type {
  ActionDistribution,
  HoldemRange,
  ParticleRange,
  PolicyFn,
  Range,
  RangeSummary,
} from './types';
import { ploPoints } from './ploPoints';

/** Probability floor so a surprising action never zeroes a whole range. */
export const PROB_FLOOR = 1e-6;
export const PARTICLES = 2000;
const MIN_PROPOSALS = 200;
const PROPOSAL_BATCH = 4000;
const MAX_PROPOSALS = 24000;

/** P(observed action) under a distribution: same type, same amount (else the nearest amount). */
export function probOfAction(
  dist: ActionDistribution,
  rec: Pick<ActionRecord, 'type' | 'to'>,
): number {
  let p = 0;
  let nearest: { d: number; p: number } | null = null;
  for (const o of dist.options) {
    if (o.type !== rec.type) continue;
    if (rec.to === undefined || o.to === undefined || o.to === rec.to) p += o.p;
    else {
      const d = Math.abs(o.to - rec.to);
      if (!nearest || d < nearest.d) nearest = { d, p: o.p };
    }
  }
  if (p === 0 && nearest) p = nearest.p * 0.5;
  return Math.max(p, PROB_FLOOR);
}

export interface OppRange {
  seat: SeatIndex;
  style: string;
  range: Range;
  summary: RangeSummary;
}

export interface RangeInputs {
  pub: PublicHandState;
  /** State before each public action (history.replayPublic). */
  before: readonly HandState[];
  /** Opponent seats still live (not folded). */
  live: readonly SeatIndex[];
  styles: Readonly<Partial<Record<SeatIndex, string>>>;
  policyFor: (style: string) => PolicyFn;
  seed: number;
  /** Absolute `performance.now()` time by which range building should finish (optional). */
  deadline?: number;
}

/** Synchronous convenience wrapper (tests); the advice job uses `buildRangesGen` so it can yield. */
export function buildRanges(inp: RangeInputs): OppRange[] {
  const g = buildRangesGen(inp);
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
}

/** How many policy evaluations between yields (keeps worker slices short and cancellable). */
const YIELD_EVERY = 200;
const STYLE_RE = /^[a-z][a-z0-9_-]{0,31}$/i;

export function* buildRangesGen(inp: RangeInputs): Generator<undefined, OppRange[], void> {
  const { pub } = inp;
  const holeN = GAMES[pub.game].holeCards;
  const blocked = new Uint8Array(52);
  for (const c of pub.board) blocked[c] = 1;
  for (const c of pub.viewerHole) blocked[c] = 1;
  const out: OppRange[] = [];
  const startT = performance.now();
  let seatIdx = 0;
  for (const seat of inp.live) {
    seatIdx++;
    const seatDeadline =
      inp.deadline === undefined
        ? Infinity
        : startT + ((inp.deadline - startT) * seatIdx) / inp.live.length;
    const style = inp.styles[seat] ?? 'tag';
    if (!STYLE_RE.test(style)) throw new Error(`rangeModel: invalid style '${style}'`);
    const policy = inp.policyFor(style);
    const recs: { idx: number; rec: ActionRecord }[] = [];
    pub.actions.forEach((rec, idx) => {
      if (rec.seat === seat) recs.push({ idx, rec });
    });
    if (holeN === 2) out.push(yield* holdemRange(inp, seat, style, policy, recs, blocked));
    else
      out.push(yield* particleRange(inp, seat, style, policy, recs, blocked, holeN, seatDeadline));
  }
  return out;
}

function* holdemRange(
  inp: RangeInputs,
  seat: SeatIndex,
  style: string,
  policy: PolicyFn,
  recs: { idx: number; rec: ActionRecord }[],
  blocked: Uint8Array,
): Generator<undefined, OppRange, void> {
  const w = new Float64Array(1326);
  for (let i = 0; i < 1326; i++) {
    const [a, b] = COMBO_CARDS[i]!;
    w[i] = blocked[a] || blocked[b] ? 0 : 1;
  }
  let unblocked = 0;
  for (let i = 0; i < 1326; i++) unblocked += w[i]!;
  for (const { idx, rec } of recs) {
    const state = inp.before[idx]!;
    const view = botView(state, seat, style);
    for (let i = 0; i < 1326; i++) {
      if (i % YIELD_EVERY === 0) yield undefined;
      if (w[i] === 0) continue;
      const hole: Card[] = [COMBO_CARDS[i]![0], COMBO_CARDS[i]![1]];
      w[i]! *= probOfAction(policy(view, hole), rec);
    }
  }
  const range: HoldemRange = { kind: 'holdem', weights: w };
  return { seat, style, range, summary: summarizeHoldem(seat, w, unblocked) };
}

function summarizeHoldem(seat: SeatIndex, w: Float64Array, unblocked: number): RangeSummary {
  const classW = new Float64Array(NUM_CLASSES);
  const classN = new Float64Array(NUM_CLASSES);
  let sum = 0;
  let max = 0;
  for (let i = 0; i < 1326; i++) {
    const c = COMBO_CLASS[i]!;
    classW[c]! += w[i]!;
    sum += w[i]!;
    if (w[i]! > max) max = w[i]!;
    classN[c]! += 1;
  }
  const grid = new Float64Array(NUM_CLASSES);
  const top: { label: string; weight: number }[] = [];
  for (let c = 0; c < NUM_CLASSES; c++) {
    const avail = classN[c]!;
    grid[c] = max > 0 && avail > 0 ? classW[c]! / avail / max : 0;
    if (classW[c]! > 0) top.push({ label: classLabel(c), weight: sum > 0 ? classW[c]! / sum : 0 });
  }
  top.sort((a, b) => b.weight - a.weight);
  void classSize;
  return {
    seat,
    combos: sum,
    pctOfHands: unblocked > 0 ? (100 * sum) / unblocked : 0,
    exact: true,
    top: top.slice(0, 6),
    grid,
  };
}

function* particleRange(
  inp: RangeInputs,
  seat: SeatIndex,
  style: string,
  policy: PolicyFn,
  recs: { idx: number; rec: ActionRecord }[],
  blocked: Uint8Array,
  holeN: number,
  deadline: number,
): Generator<undefined, OppRange, void> {
  const rng = new Prng(inp.seed * 31 + seat * 7919 + 17);
  const unseen: Card[] = [];
  for (let c = 0; c < 52; c++) if (!blocked[c]) unseen.push(c);
  const propCards: number[] = [];
  const propW: number[] = [];
  let proposals = 0;
  const views = recs.map(({ idx }) => botView(inp.before[idx]!, seat, style));
  // Partial Fisher-Yates stays uniform from any starting permutation, so one scratch pool is reused.
  const pool = unseen.slice();
  const h: Card[] = new Array<Card>(holeN).fill(0);
  const drawBatch = function* (n: number): Generator<undefined, void, void> {
    for (let t = 0; t < n; t++) {
      if (t % YIELD_EVERY === 0) {
        yield undefined;
        // out of time: stop topping up (a minimum sample is always drawn)
        if (proposals >= MIN_PROPOSALS && performance.now() > deadline) return;
      }
      for (let j = 0; j < holeN; j++) {
        const r = j + rng.below(pool.length - j);
        const tmp = pool[j]!;
        pool[j] = pool[r]!;
        pool[r] = tmp;
        h[j] = pool[j]!;
      }
      let wt = 1;
      for (let v = 0; v < views.length; v++) wt *= probOfAction(policy(views[v]!, h), recs[v]!.rec);
      for (let j = 0; j < holeN; j++) propCards.push(h[j]!);
      propW.push(wt);
      proposals++;
    }
  };
  yield* drawBatch(PARTICLES);
  const ess = (): number => {
    let s = 0;
    let s2 = 0;
    for (const x of propW) {
      s += x;
      s2 += x * x;
    }
    return s2 > 0 ? (s * s) / s2 : 0;
  };
  while (
    recs.length > 0 &&
    ess() < 200 &&
    proposals < MAX_PROPOSALS &&
    performance.now() < deadline
  )
    yield* drawBatch(PROPOSAL_BATCH);
  const sumW = propW.reduce((a, b) => a + b, 0);
  const essNow = ess();
  // systematic resampling to PARTICLES equal-weight particles
  const cards = new Uint8Array(PARTICLES * holeN);
  const weights = new Float64Array(PARTICLES).fill(1);
  const step = sumW / PARTICLES;
  const u = rng.next() * step;
  let cum = 0;
  let i = 0;
  for (let m = 0; m < PARTICLES; m++) {
    const target = u + m * step;
    while (i < propW.length - 1 && cum + propW[i]! < target) {
      cum += propW[i]!;
      i++;
    }
    for (let j = 0; j < holeN; j++) cards[m * holeN + j] = propCards[i * holeN + j]!;
  }
  const range: ParticleRange = { kind: 'particles', holeCards: holeN as 4 | 5, cards, weights };
  return {
    seat,
    style,
    range,
    summary: {
      seat,
      combos: essNow,
      pctOfHands: proposals > 0 ? (100 * sumW) / proposals : 0,
      exact: false,
      top: summarizeParticles(inp.pub, cards, holeN),
    },
  };
}

/** Rough labels for an Omaha particle set: made-hand classes on the board, or hand features preflop. */
function summarizeParticles(
  pub: PublicHandState,
  cards: Uint8Array,
  holeN: number,
): { label: string; weight: number }[] {
  const n = cards.length / holeN;
  const counts = new Map<string, number>();
  const bump = (k: string): void => void counts.set(k, (counts.get(k) ?? 0) + 1);
  const postflop = pub.board.length >= 3;
  const ctx = new BoardCtx(true);
  if (pub.board.length === 5) ctx.set([...pub.board]);
  for (let m = 0; m < n; m++) {
    const hole = Array.from(cards.subarray(m * holeN, (m + 1) * holeN));
    if (postflop && pub.board.length === 5) {
      const cat = categoryOf(omahaValue(ctx, hole, 0, holeN));
      bump(CATEGORY_LABEL[cat] ?? cat);
    } else {
      const sc = ploPoints(hole);
      for (const part of sc.parts) bump(part.label);
      if (sc.parts.length === 0) bump('no points');
    }
  }
  void cardCode;
  return [...counts.entries()]
    .map(([label, c]) => ({ label, weight: c / n }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 6);
}
const CATEGORY_LABEL: Record<string, string> = {
  'high-card': 'high card',
  pair: 'one pair',
  'two-pair': 'two pair',
  trips: 'sets or trips',
  straight: 'straights',
  flush: 'flushes',
  'full-house': 'full houses',
  quads: 'quads',
  'straight-flush': 'straight flushes',
  'royal-flush': 'royal flushes',
};

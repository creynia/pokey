// The one-round EV model (simulator.md 3.5, 3.6). EV is chips relative to folding now.
//  - closing options (the action ends the round): E x pot - cost, no model needed;
//  - heads-up (one live opponent): exact over the opponent's range using per-holding equities;
//  - multiway: Monte Carlo rollouts through the real engine with common random numbers.
// Money is integer cents internally; EVs convert to big blinds at the edge.
import { applyAction, legalActions, validateAction } from '../engine/betting';
import { potsOf } from '../engine/pots';
import type { Action, Card, HandState, LegalActions, SeatIndex } from '../engine/types';
import { GAMES } from '../engine/games';
import { botView, withHoles } from './history';
import { buildHoldings, drawJoint, type Holdings } from './holdings';
import type { OppRange } from './rangeModel';
import { Prng } from './prng';
import {
  BoardCtx,
  NO_LOW,
  heroShare,
  holdemValue,
  omahaLowValue,
  omahaValue,
  shapeOf,
} from './showdown';
import type { ActionDistribution, PolicyFn } from './types';

export interface Lin {
  c0: number;
  c1: number;
}

/** Payout structure at a terminal state: value = c0 + c1 * E (cents, relative to folding at `s0`). */
export function linearValue(s0: HandState, s: HandState, hero: SeatIndex): Lin {
  let c0 = 0;
  let c1 = 0;
  for (const pot of potsOf(s.players)) {
    if (!pot.eligible.includes(hero)) continue;
    if (pot.eligible.length === 1) c0 += pot.amount;
    else c1 += pot.amount;
  }
  const a = s0.players.find((p) => p.seat === hero)!;
  const b = s.players.find((p) => p.seat === hero)!;
  c0 -= b.committedHand - a.committedHand;
  return { c0, c1 };
}

export const isClosed = (s0: HandState, s: HandState): boolean =>
  s.phase !== s0.phase || s.round.toAct === null;

/** Apply `a`, or null when the engine rejects it. */
export function tryApply(s: HandState, a: Action): HandState | null {
  if (!validateAction(s, a).ok) return null;
  return applyAction(s, a).hand;
}

/** A policy option as an engine action; falls back to call / check when the amount is not legal. */
export function toEngineAction(
  s: HandState,
  seat: SeatIndex,
  o: { type: Action['type']; to?: number },
): Action {
  const a: Action = { seat, type: o.type, ...(o.to !== undefined ? { to: o.to } : {}) };
  if (validateAction(s, a).ok) return a;
  const legal = legalActions(s, seat);
  if (o.type === 'bet' || o.type === 'raise') {
    // clamp into the legal range
    if (legal.aggressive) {
      const to = Math.min(legal.aggressive.maxTo, Math.max(legal.aggressive.minTo, o.to ?? 0));
      const b: Action = { seat, type: legal.aggressive.type, to };
      if (validateAction(s, b).ok) return b;
    }
  }
  return legal.toCall > 0 ? { seat, type: 'call' } : { seat, type: 'check' };
}

const respKey = (type: string, to: number | undefined): string => `${type}:${to ?? 0}`;

export interface RawEv {
  /** Cents relative to folding now. */
  cents: number;
  seCents: number;
  model: 'closing-exact' | 'closing' | 'heads-up-exact' | 'rollout';
  /** Heads-up: d EV / d E_h per holding (cents), for paired standard errors. */
  coef?: Float64Array;
  /** Heads-up: standard error of each holding's equity. */
  seVec?: Float64Array;
  /** Rollouts: per-rollout cents, shared across options (common random numbers). */
  samples?: Float64Array;
  foldEquity?: { allFold: number; called: number; raised: number; equityWhenCalled: number };
}

// ---------------------------------------------------------------- heads-up exact

export interface HuData {
  opp: OppRange;
  hold: Holdings;
  /** Per-holding hero equity and its standard error, aligned with `hold`. */
  e: Float64Array;
  se: Float64Array;
  policy: PolicyFn;
}

export function prepareHu(
  opp: OppRange,
  blocked: Uint8Array,
  perHolding: Float64Array,
  perSe: Float64Array | null,
  policy: PolicyFn,
  holeN: number,
): HuData {
  const hold = buildHoldings(opp.range, blocked, holeN);
  const e = new Float64Array(hold.n);
  const se = new Float64Array(hold.n);
  for (let h = 0; h < hold.n; h++) {
    e[h] = perHolding[hold.src[h]!]!;
    se[h] = perSe ? perSe[hold.src[h]!]! : 0;
  }
  return { opp, hold, e, se, policy };
}

/** Closing-model EV expressed over holdings (so heads-up options share noise sources). */
export function huClosing(hu: HuData, lin: Lin): RawEv {
  const coef = new Float64Array(hu.hold.n);
  let ev = lin.c0;
  for (let h = 0; h < hu.hold.n; h++) {
    const w = hu.hold.w[h]! / hu.hold.total;
    coef[h] = w * lin.c1;
    ev += coef[h]! * hu.e[h]!;
  }
  return { cents: ev, seCents: coefSe(coef, hu.se), model: 'heads-up-exact', coef, seVec: hu.se };
}

export function coefSe(coef: Float64Array, se: Float64Array): number {
  let v = 0;
  for (let h = 0; h < coef.length; h++) v += coef[h]! * coef[h]! * se[h]! * se[h]!;
  return Math.sqrt(v);
}

/**
 * EV of hero action `a` with exactly one live opponent responding (at most one raise back,
 * which the hero answers by call-or-fold). Returns null when the action closes the round.
 */
export function evHeadsUp(
  s0: HandState,
  hero: SeatIndex,
  a: Action,
  hu: HuData,
  style: string,
): RawEv | null {
  const g = evHeadsUpGen(s0, hero, a, hu, style);
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
}

/** As `evHeadsUp`, yielding about every 200 holdings. */
export function* evHeadsUpGen(
  s0: HandState,
  hero: SeatIndex,
  a: Action,
  hu: HuData,
  style: string,
): Generator<undefined, RawEv | null, void> {
  const s1 = tryApply(s0, a);
  if (!s1) return null;
  if (isClosed(s0, s1)) return null;
  const oppSeat = hu.opp.seat;
  if (s1.round.toAct !== oppSeat) return null;
  const n = hu.hold.n;
  const holeN = hu.hold.holeN;
  const view = botView(s1, oppSeat, style);
  // distributions per holding -> distinct responses
  const probs = new Map<string, { type: Action['type']; to?: number; p: Float64Array }>();
  const hole: Card[] = new Array<Card>(holeN).fill(0);
  for (let h = 0; h < n; h++) {
    if (h % 200 === 0) yield undefined;
    for (let j = 0; j < holeN; j++) hole[j] = hu.hold.cards[h * holeN + j]!;
    const dist: ActionDistribution = hu.policy(view, hole);
    for (const o of dist.options) {
      const act = toEngineAction(s1, oppSeat, o);
      const k = respKey(act.type, act.to);
      let slot = probs.get(k);
      if (!slot) {
        slot = {
          type: act.type,
          ...(act.to !== undefined ? { to: act.to } : {}),
          p: new Float64Array(n),
        };
        probs.set(k, slot);
      }
      slot.p[h]! += o.p;
    }
  }
  const W = hu.hold.total;
  const coef = new Float64Array(n);
  let ev = 0;
  let allFold = 0;
  let called = 0;
  let raised = 0;
  let calledE = 0;
  for (const r of probs.values()) {
    const act: Action = {
      seat: oppSeat,
      type: r.type,
      ...(r.to !== undefined ? { to: r.to } : {}),
    };
    const s2 = tryApply(s1, act);
    if (!s2) continue;
    let lin: Lin;
    let kind: 'fold' | 'called' | 'raised';
    if (r.type === 'fold') {
      lin = linearValue(s0, s2, hero);
      kind = 'fold';
    } else if (isClosed(s0, s2)) {
      lin = linearValue(s0, s2, hero);
      kind = 'called';
    } else {
      kind = 'raised';
      // hero responds: call iff the closing EV against the range that makes this raise is >= 0
      const sCall = tryApply(s2, { seat: hero, type: 'call' });
      // hero folds: loses what it already put in since the decision, no pot share
      const heroNow = s2.players.find((p) => p.seat === hero)!;
      const hero0 = s0.players.find((p) => p.seat === hero)!;
      const linFold: Lin = { c0: -(heroNow.committedHand - hero0.committedHand), c1: 0 };
      if (sCall) {
        const linCall = linearValue(s0, sCall, hero);
        let num = 0;
        let den = 0;
        for (let h = 0; h < n; h++) {
          const wp = hu.hold.w[h]! * r.p[h]!;
          num += wp * hu.e[h]!;
          den += wp;
        }
        const eS = den > 0 ? num / den : 0;
        lin = linCall.c0 + linCall.c1 * eS >= linFold.c0 ? linCall : linFold;
      } else lin = linFold;
    }
    for (let h = 0; h < n; h++) {
      const pw = (hu.hold.w[h]! * r.p[h]!) / W;
      if (pw === 0) continue;
      ev += pw * (lin.c0 + lin.c1 * hu.e[h]!);
      coef[h]! += pw * lin.c1;
      if (kind === 'fold') allFold += pw;
      else if (kind === 'called') {
        called += pw;
        calledE += pw * hu.e[h]!;
      } else raised += pw;
    }
  }
  return {
    cents: ev,
    seCents: coefSe(coef, hu.se),
    model: 'heads-up-exact',
    coef,
    seVec: hu.se,
    foldEquity: { allFold, called, raised, equityWhenCalled: called > 0 ? calledE / called : 0 },
  };
}

// ---------------------------------------------------------------- multiway rollouts

export interface RolloutCtx {
  s0: HandState;
  hero: SeatIndex;
  heroHole: readonly Card[];
  board: readonly Card[];
  opps: { seat: SeatIndex; style: string; hold: Holdings; policy: PolicyFn }[];
  /** Hero's equity vs the live ranges, used by the responder rule. */
  heroEquity: number;
  runouts: number;
  seed: number;
}

/** Runs `n` rollouts for every candidate with shared holdings (common random numbers). */
export function rolloutBatch(
  ctx: RolloutCtx,
  candidates: readonly Action[],
  from: number,
  to: number,
  out: Float64Array[],
): void {
  const { s0, hero, opps } = ctx;
  const game = s0.game;
  const shape = shapeOf(game);
  const holeN = shape.holeN;
  const boardCtx = new BoardCtx(shape.omaha);
  const used = new Uint8Array(52);
  const hi = new Int32Array(7);
  const lo = new Int32Array(7);
  const prng = new Prng(1);
  const rng = new Prng(1);
  const baseUsed = new Uint8Array(52);
  for (const c of ctx.heroHole) baseUsed[c] = 1;
  for (const c of ctx.board) baseUsed[c] = 1;
  const holes = new Map<SeatIndex, readonly Card[]>();
  const holdsOf = opps.map((o) => o.hold);
  const pickBuf = new Array<number>(opps.length).fill(0);
  for (let i = from; i < to; i++) {
    prng.reseed(ctx.seed * 1000003 + i * 7919 + 1);
    // joint holdings (whole-draw rejection keeps every marginal exact)
    const picked = pickBuf;
    if (!drawJoint(holdsOf, baseUsed, used, () => prng.next(), picked)) {
      for (let c = 0; c < candidates.length; c++) out[c]![i] = NaN;
      continue;
    }
    holes.clear();
    holes.set(hero, ctx.heroHole);
    opps.forEach((o, k) => {
      holes.set(
        o.seat,
        Array.from(o.hold.cards.subarray(picked[k]! * holeN, (picked[k]! + 1) * holeN)),
      );
    });
    const s0h = withHoles(s0, holes);
    // shared runouts for the check-down: R boards completing the current board
    const need = 5 - ctx.board.length;
    const boards: number[][] = [];
    for (let r = 0; r < ctx.runouts; r++) {
      const take: number[] = [];
      for (let j = 0; j < need; j++) {
        let c = prng.below(52);
        while (used[c] || take.includes(c)) c = prng.below(52);
        take.push(c);
      }
      boards.push([...ctx.board, ...take]);
    }
    for (let ci = 0; ci < candidates.length; ci++) {
      const cand = candidates[ci]!;
      rng.reseed(ctx.seed * 99991 + i * 104729 + 3);
      let s: HandState | null = tryApply(s0h, cand);
      if (!s) {
        out[ci]![i] = NaN;
        continue;
      }
      let guard = 0;
      while (!isClosed(s0h, s) && guard++ < 24) {
        const seat = s.round.toAct!;
        let act: Action;
        if (seat === hero) {
          const l = legalActions(s, hero);
          const callEv = ctx.heroEquity * l.potIfCall - l.call;
          act =
            callEv >= 0 && l.toCall > 0
              ? { seat, type: 'call' }
              : l.toCall > 0
                ? { seat, type: 'fold' }
                : { seat, type: 'check' };
        } else {
          const k = opps.findIndex((o) => o.seat === seat);
          const o = opps[k]!;
          const hole = holes.get(seat)!;
          const dist = o.policy(botView(s, seat, o.style), hole);
          let u = rng.next();
          let chosen = dist.options[dist.options.length - 1]!;
          for (const opt of dist.options) {
            u -= opt.p;
            if (u < 0) {
              chosen = opt;
              break;
            }
          }
          act = toEngineAction(s, seat, chosen);
        }
        const next = tryApply(s, act);
        if (!next) break;
        s = next;
      }
      // terminal value
      const lin = linearValue(s0h, s, hero);
      let value = lin.c0;
      if (lin.c1 !== 0) {
        // contested pots: average hero share over the shared boards among eligible live players
        const live = s.players.filter((p) => p.status !== 'folded');
        if (live.length > 1) {
          value += contestedValue(s, hero, holes, boards, boardCtx, shape, hi, lo, holeN);
        } else value += lin.c1;
      }
      out[ci]![i] = value;
    }
  }
}

/** Average over `boards` of the hero's payout from every contested pot (hi-lo aware). */
function contestedValue(
  s: HandState,
  hero: SeatIndex,
  holes: ReadonlyMap<SeatIndex, readonly Card[]>,
  boards: number[][],
  ctx: BoardCtx,
  shape: ReturnType<typeof shapeOf>,
  hi: Int32Array,
  lo: Int32Array,
  holeN: number,
): number {
  const pots = potsOf(s.players).filter((p) => p.eligible.includes(hero) && p.eligible.length > 1);
  if (pots.length === 0) return 0;
  let total = 0;
  const out = { eq: 0, hi: 0, lo: 0, scoop: 0, lowExists: 0 };
  for (const b of boards) {
    ctx.set(b);
    needSeat.fill(0);
    for (const p of pots) for (const e of p.eligible) needSeat[e] = 1;
    for (let seat = 0; seat < needSeat.length; seat++) {
      if (!needSeat[seat]) continue;
      const hole = holes.get(seat as SeatIndex)!;
      const h = shape.omaha
        ? omahaValue(ctx, hole, 0, holeN)
        : holdemValue(ctx, hole[0]!, hole[1]!);
      const l = shape.omaha && shape.hiLo ? omahaLowValue(ctx, hole, 0, holeN) : NO_LOW;
      seatHi[seat] = h;
      seatLo[seat] = l;
    }
    for (const p of pots) {
      const order = [hero, ...p.eligible.filter((e) => e !== hero)];
      for (let k = 0; k < order.length; k++) {
        hi[k] = seatHi[order[k]!]!;
        lo[k] = seatLo[order[k]!]!;
      }
      heroShare(hi, lo, order.length, shape.hiLo, out);
      total += (p.amount * out.eq) / 120;
    }
  }
  return total / boards.length;
}

const needSeat = new Uint8Array(16);
const seatHi = new Int32Array(16);
const seatLo = new Int32Array(16);

export function describeGame(game: HandState['game']): { holeN: number } {
  return { holeN: GAMES[game].holeCards };
}
export type { LegalActions };

// Equity (simulator.md 3.2): exact enumeration where the budget allows, seeded Monte Carlo with n
// and a standard error otherwise. Hero is always the first player; opponents are weighted ranges.
// Hi-lo: `hi` + `lo` are the hero's expected pot share earned from each half (they sum to
// `equity`); `scoop` is P(hero takes the whole pot); `lowPossible` is P(some live hand has a low).
import { Prng } from './prng';
import type { Job, Progress } from '../engine/job';
import { frac } from './fraction';
import { buildHoldings, drawJoint, type Holdings } from './holdings';
import {
  BoardCtx,
  NO_LOW,
  heroShare,
  holdemValue,
  omahaLowValue,
  omahaValue,
  shapeOf,
  type GameShape,
  type ShareOut,
} from './showdown';
import { evalMasks } from '../engine/eval/high';
import type { EquityRequest, EquityResult, Estimate } from './types';

export interface EquityOptions {
  /** First Monte Carlo stage (samples). Default 2000 Hold'em / 500 Omaha. */
  firstN?: number;
  /** Stop after this many samples. Default 20000 Hold'em / 5000 Omaha. */
  targetN?: number;
  /** Largest exact job, in showdown evaluations. Default 4,000,000. */
  exactBudget?: number;
  /** Never enumerate (tests, speculative previews). */
  forceMc?: boolean;
}
const DEFAULT_MAX_MS = 1500;
const DEFAULT_BUDGET = 4_000_000;

interface Acc {
  n: number;
  w: number;
  eq: number;
  hi: number;
  lo: number;
  scoop: number;
  low: number;
  eq2: number;
  hi2: number;
  lo2: number;
  scoop2: number;
  low2: number;
}
const newAcc = (): Acc => ({
  n: 0,
  w: 0,
  eq: 0,
  hi: 0,
  lo: 0,
  scoop: 0,
  low: 0,
  eq2: 0,
  hi2: 0,
  lo2: 0,
  scoop2: 0,
  low2: 0,
});

/** Longest stretch of sampling between yields (keeps worker slices short and cancellable). */
const SLICE_MS = 200;

function mcEstimate(sum: number, sum2: number, n: number, scale: number): Estimate {
  if (n === 0) return { value: 0, exact: null, se: 0, n: 0 };
  const mean = sum / n;
  const variance = Math.max(0, sum2 / n - mean * mean) * (n / Math.max(1, n - 1));
  return { value: mean / scale, exact: null, se: Math.sqrt(variance / n) / scale, n };
}

function exactEstimate(
  sumUnits: number,
  weight: number,
  scale: number,
  integer: boolean,
): Estimate {
  const value = sumUnits / (weight * scale);
  if (integer && Number.isSafeInteger(sumUnits) && Number.isSafeInteger(weight * scale)) {
    return { value, exact: frac(BigInt(sumUnits), BigInt(weight * scale)), se: 0, n: 0 };
  }
  return { value, exact: null, se: 0, n: 0 };
}

interface Prepared {
  shape: GameShape;
  hero: number[];
  board: number[];
  blocked: Uint8Array;
  opps: Holdings[];
  k: number;
}

function prepare(req: EquityRequest): Prepared {
  const shape = shapeOf(req.game);
  if (req.hero.length !== shape.holeN)
    throw new Error(`${req.game} needs ${shape.holeN} hero cards`);
  if (![0, 3, 4, 5].includes(req.board.length))
    throw new Error('Board must have 0, 3, 4 or 5 cards');
  const blocked = new Uint8Array(52);
  const mark = (c: number) => {
    if (c < 0 || c > 51 || blocked[c]) throw new Error(`Duplicate or invalid card ${c}`);
    blocked[c] = 1;
  };
  req.hero.forEach(mark);
  req.board.forEach(mark);
  (req.dead ?? []).forEach(mark);
  const opps = req.opponents.map((r) => {
    const h = buildHoldings(r, blocked, shape.holeN);
    if (h.n === 0) throw new Error('An opponent range has no holdings left after card removal');
    return h;
  });
  return {
    shape,
    hero: [...req.hero],
    board: [...req.board],
    blocked,
    opps,
    k: 5 - req.board.length,
  };
}

function choose(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return Math.round(r);
}

/** Estimated evaluator calls of the heads-up enumeration (Omaha: pair table or direct, the cheaper). */
function headsUpCost(p: Prepared, unseen: number): number {
  const runouts = choose(unseen, p.k);
  const n = p.opps[0]!.n;
  if (!p.shape.omaha) return n * runouts;
  const pairs = (p.shape.holeN * (p.shape.holeN - 1)) / 2;
  return (
    runouts *
    Math.min(
      (10 * ((unseen - p.k) * (unseen - p.k - 1))) / 2 + n * pairs,
      n * pairs * 10 + 10 * pairs,
    )
  );
}

export function* equityGen(
  req: EquityRequest,
  opts: EquityOptions = {},
): Generator<Progress | undefined, EquityResult, void> {
  const p = prepare(req);
  const { shape, opps, k } = p;
  if (opps.length === 0) {
    const one: Estimate = { value: 1, exact: frac(1), se: 0, n: 0 };
    const zero: Estimate = { value: 0, exact: frac(0), se: 0, n: 0 };
    return {
      equity: one,
      hi: one,
      lo: shape.hiLo ? zero : null,
      scoop: shape.hiLo ? one : null,
      lowPossible: shape.hiLo ? zero : null,
      method: 'exact',
    };
  }
  const budget = opts.exactBudget ?? DEFAULT_BUDGET;
  const unseen = 52 - p.blocked.reduce((a, b) => a + b, 0);
  const particles = req.opponents.some((r) => r.kind === 'particles');
  const method: EquityResult['method'] = particles ? 'exact-over-sample' : 'exact';

  if (!opts.forceMc) {
    if (opps.length === 1) {
      if (headsUpCost(p, unseen) <= budget) return yield* exactHeadsUp(req, p, method);
    } else if (k === 0) {
      let work = 1;
      for (const o of opps) work *= o.n;
      if (work <= budget) return yield* exactRiverMulti(p, method);
    }
  }
  return yield* monteCarlo(req, p, opts);
}

// ---------------------------------------------------------------- exact, one opponent

function* exactHeadsUp(
  req: EquityRequest,
  p: Prepared,
  method: EquityResult['method'],
): Generator<Progress | undefined, EquityResult, void> {
  const { shape, hero, board, blocked, k } = p;
  const opp = p.opps[0]!;
  const { holeN, omaha, hiLo } = shape;
  const unseenCards: number[] = [];
  for (let c = 0; c < 52; c++) if (!blocked[c]) unseenCards.push(c);
  const U = unseenCards.length;
  const D = choose(U - holeN, k); // valid runouts per holding (constant)

  const n = opp.n;
  const eqU = new Float64Array(n);
  const hiU = new Float64Array(n);
  const loU = new Float64Array(n);
  const scoopC = new Float64Array(n);
  const lowC = new Float64Array(n);
  const mark = new Uint8Array(52);
  const ctx = new BoardCtx(omaha);
  const full = new Array<number>(5);
  for (let i = 0; i < board.length; i++) full[i] = board[i]!;
  const hi2 = new Int32Array(2);
  const lo2 = new Int32Array(2);
  const out: ShareOut = { eq: 0, hi: 0, lo: 0, scoop: 0, lowExists: 0 };
  const pairVals = omaha ? new Int32Array(U * U) : null;
  const cs: number[] = [];
  const pos = new Int16Array(52);
  const total = choose(U, k);
  const useTable =
    omaha && 10 * (((U - k) * (U - k - 1)) / 2) < n * ((holeN * (holeN - 1)) / 2) * 10;
  const ro = new Array<number>(k);
  const idx = new Array<number>(k);
  for (let j = 0; j < k; j++) idx[j] = j;
  for (let ri = 0; ri < total; ri++) {
    for (let j = 0; j < k; j++) ro[j] = unseenCards[idx[j]!]!;
    for (let j = 0; j < k; j++) full[board.length + j] = ro[j]!;
    ctx.set(full);
    for (const c of ro) mark[c] = 1;
    let heroHi: number;
    let heroLo = NO_LOW;
    if (omaha) {
      heroHi = omahaValue(ctx, hero, 0, holeN);
      if (hiLo) heroLo = omahaLowValue(ctx, hero, 0, holeN);
      let m = 0;
      if (useTable) {
        // pair table over the cards not in hero/board/runout
        cs.length = 0;
        for (let i = 0; i < U; i++) {
          const c = unseenCards[i]!;
          if (mark[c]) pos[c] = -1;
          else {
            pos[c] = m++;
            cs.push(c);
          }
        }
        buildPairTable(ctx, cs, pairVals!, m);
      }
      for (let h = 0; h < n; h++) {
        const o = h * holeN;
        let bad = false;
        for (let j = 0; j < holeN; j++) if (mark[opp.cards[o + j]!]) bad = true;
        if (bad) continue;
        let best = -1;
        if (useTable) {
          for (let a = 0; a < holeN - 1; a++) {
            const pa = pos[opp.cards[o + a]!]!;
            for (let b = a + 1; b < holeN; b++) {
              let x = pa;
              let y = pos[opp.cards[o + b]!]!;
              if (x > y) [x, y] = [y, x];
              const v = pairVals![x * m + y]!;
              if (v > best) best = v;
            }
          }
        } else best = omahaValue(ctx, opp.cards, o, holeN);
        hi2[0] = heroHi;
        hi2[1] = best;
        lo2[0] = heroLo;
        lo2[1] = hiLo ? omahaLowValue(ctx, opp.cards, o, holeN) : NO_LOW;
        heroShare(hi2, lo2, 2, hiLo, out);
        eqU[h]! += out.eq;
        hiU[h]! += out.hi;
        loU[h]! += out.lo;
        scoopC[h]! += out.scoop;
        lowC[h]! += out.lowExists;
      }
    } else {
      heroHi = holdemValue(ctx, hero[0]!, hero[1]!);
      for (let h = 0; h < n; h++) {
        const c1 = opp.cards[h * 2]!;
        const c2 = opp.cards[h * 2 + 1]!;
        if (mark[c1] || mark[c2]) continue;
        const ov = holdemValue(ctx, c1, c2);
        // no low in Hold'em: inline share in units of 1/120
        if (heroHi > ov) {
          eqU[h]! += 120;
          hiU[h]! += 120;
          scoopC[h]! += 1;
        } else if (heroHi === ov) {
          eqU[h]! += 60;
          hiU[h]! += 60;
        }
      }
    }
    for (const c of ro) mark[c] = 0;
    if ((ri & 1023) === 1023) yield { done: ri + 1, total };
    // next k-combination of U
    let j = k - 1;
    while (j >= 0 && idx[j] === U - k + j) j--;
    if (j < 0) break;
    idx[j]!++;
    for (let q = j + 1; q < k; q++) idx[q] = idx[q - 1]! + 1;
  }
  // finalize
  let W = 0;
  let sEq = 0;
  let sHi = 0;
  let sLo = 0;
  let sScoop = 0;
  let sLow = 0;
  const per = new Float64Array(
    req.opponents[0]!.kind === 'holdem'
      ? 1326
      : (req.opponents[0] as { weights: Float64Array }).weights.length,
  );
  for (let h = 0; h < n; h++) {
    const w = opp.w[h]!;
    W += w;
    sEq += w * eqU[h]!;
    sHi += w * hiU[h]!;
    sLo += w * loU[h]!;
    sScoop += w * scoopC[h]!;
    sLow += w * lowC[h]!;
    per[opp.src[h]!] = eqU[h]! / (120 * D);
  }
  const ig = opp.integerWeights;
  const denom = W * D;
  const res: EquityResult = {
    equity: exactEstimate(sEq, denom, 120, ig),
    hi: exactEstimate(sHi, denom, 120, ig),
    lo: hiLo ? exactEstimate(sLo, denom, 120, ig) : null,
    scoop: hiLo ? exactEstimate(sScoop, denom, 1, ig) : null,
    lowPossible: hiLo ? exactEstimate(sLow, denom, 1, ig) : null,
    perHolding: per,
    method,
  };
  yield { done: total, total };
  return res;
}

/** values[a*m+b] (a<b): best Omaha high of the two cards cs[a], cs[b] with the board in `ctx`. */
function buildPairTable(ctx: BoardCtx, cs: number[], values: Int32Array, m: number): void {
  const tri = ctx.tri;
  for (let a = 0; a < m - 1; a++) {
    const ca = cs[a]!;
    for (let b = a + 1; b < m; b++) {
      const cb = cs[b]!;
      let p0 = 0;
      let p1 = 0;
      let p2 = 0;
      let p3 = 0;
      const ba = 1 << (ca >> 2);
      const bb = 1 << (cb >> 2);
      switch (ca & 3) {
        case 0:
          p0 |= ba;
          break;
        case 1:
          p1 |= ba;
          break;
        case 2:
          p2 |= ba;
          break;
        default:
          p3 |= ba;
      }
      switch (cb & 3) {
        case 0:
          p0 |= bb;
          break;
        case 1:
          p1 |= bb;
          break;
        case 2:
          p2 |= bb;
          break;
        default:
          p3 |= bb;
      }
      let best = -1;
      for (let t = 0; t < 40; t += 4) {
        const v = evalMasks(p0 | tri[t]!, p1 | tri[t + 1]!, p2 | tri[t + 2]!, p3 | tri[t + 3]!);
        if (v > best) best = v;
      }
      values[a * m + b] = best;
    }
  }
}

// ---------------------------------------------------------------- exact river, 2+ opponents

function* exactRiverMulti(
  p: Prepared,
  method: EquityResult['method'],
): Generator<Progress | undefined, EquityResult, void> {
  const { shape, hero, board, opps } = p;
  const { holeN, omaha, hiLo } = shape;
  const ctx = new BoardCtx(omaha);
  ctx.set(board);
  const heroHi = omaha ? omahaValue(ctx, hero, 0, holeN) : holdemValue(ctx, hero[0]!, hero[1]!);
  const heroLo = omaha && hiLo ? omahaLowValue(ctx, hero, 0, holeN) : NO_LOW;
  const nOpp = opps.length;
  const hiV: Int32Array[] = [];
  const loV: Int32Array[] = [];
  for (const o of opps) {
    const hv = new Int32Array(o.n);
    const lv = new Int32Array(o.n).fill(NO_LOW);
    for (let h = 0; h < o.n; h++) {
      if (omaha) {
        hv[h] = omahaValue(ctx, o.cards, h * holeN, holeN);
        if (hiLo) lv[h] = omahaLowValue(ctx, o.cards, h * holeN, holeN);
      } else hv[h] = holdemValue(ctx, o.cards[h * 2]!, o.cards[h * 2 + 1]!);
    }
    hiV.push(hv);
    loV.push(lv);
  }
  const hi = new Int32Array(nOpp + 1);
  const lo = new Int32Array(nOpp + 1).fill(NO_LOW);
  hi[0] = heroHi;
  lo[0] = heroLo;
  const acc = newAcc();
  let integer = true;
  for (const o of opps) integer = integer && o.integerWeights;
  const out: ShareOut = { eq: 0, hi: 0, lo: 0, scoop: 0, lowExists: 0 };
  let counter = 0;
  const rec = function* (
    i: number,
    m0: number,
    m1: number,
    w: number,
  ): Generator<Progress | undefined, void, void> {
    if (i === nOpp) {
      heroShare(hi, lo, nOpp + 1, hiLo, out);
      acc.w += w;
      acc.eq += w * out.eq;
      acc.hi += w * out.hi;
      acc.lo += w * out.lo;
      acc.scoop += w * out.scoop;
      acc.low += w * out.lowExists;
      return;
    }
    const o = opps[i]!;
    for (let h = 0; h < o.n; h++) {
      if ((o.m0[h]! & m0) !== 0 || (o.m1[h]! & m1) !== 0) continue;
      hi[i + 1] = hiV[i]![h]!;
      lo[i + 1] = loV[i]![h]!;
      yield* rec(i + 1, m0 | o.m0[h]!, m1 | o.m1[h]!, w * o.w[h]!);
      if (i === 0 && (++counter & 15) === 0) yield { done: counter, total: o.n };
    }
  };
  yield* rec(0, 0, 0, 1);
  return {
    equity: exactEstimate(acc.eq, acc.w, 120, integer),
    hi: exactEstimate(acc.hi, acc.w, 120, integer),
    lo: hiLo ? exactEstimate(acc.lo, acc.w, 120, integer) : null,
    scoop: hiLo ? exactEstimate(acc.scoop, acc.w, 1, integer) : null,
    lowPossible: hiLo ? exactEstimate(acc.low, acc.w, 1, integer) : null,
    method,
  };
}

// ---------------------------------------------------------------- Monte Carlo

function* monteCarlo(
  req: EquityRequest,
  p: Prepared,
  opts: EquityOptions,
): Generator<Progress | undefined, EquityResult, void> {
  const { shape, hero, board, opps, blocked, k } = p;
  const { holeN, omaha, hiLo } = shape;
  const nOpp = opps.length;
  const rng = new Prng(req.seed);
  const firstN = opts.firstN ?? (omaha ? 500 : 2000);
  const targetN = opts.targetN ?? (omaha ? 5000 : 20000);
  const maxMs = req.maxMs ?? DEFAULT_MAX_MS;
  const t0 = performance.now();
  const ctx = new BoardCtx(omaha);
  const used = new Uint8Array(52);
  const full = new Array<number>(5);
  for (let i = 0; i < board.length; i++) full[i] = board[i]!;
  const hi = new Int32Array(nOpp + 1);
  const lo = new Int32Array(nOpp + 1).fill(NO_LOW);
  const pick = new Int32Array(nOpp);
  const out: ShareOut = { eq: 0, hi: 0, lo: 0, scoop: 0, lowExists: 0 };
  const acc = newAcc();
  const snapshot = (): EquityResult => {
    const n = acc.n;
    // No compatible sample at all (e.g. ranges that cannot coexist): the equity is unknown, not
    // 0%. An infinite standard error says so and makes every dependent option provisional.
    if (n === 0) {
      const unknown: Estimate = { value: 0, exact: null, se: Infinity, n: 0 };
      return {
        equity: unknown,
        hi: unknown,
        lo: hiLo ? unknown : null,
        scoop: hiLo ? unknown : null,
        lowPossible: hiLo ? unknown : null,
        method: 'mc',
      };
    }
    return {
      equity: mcEstimate(acc.eq, acc.eq2, n, 120),
      hi: mcEstimate(acc.hi, acc.hi2, n, 120),
      lo: hiLo ? mcEstimate(acc.lo, acc.lo2, n, 120) : null,
      scoop: hiLo ? mcEstimate(acc.scoop, acc.scoop2, n, 1) : null,
      lowPossible: hiLo ? mcEstimate(acc.low, acc.low2, n, 1) : null,
      method: 'mc',
    };
  };

  const sample = (): boolean => {
    if (!drawJoint(opps, blocked, used, () => rng.next(), pick)) return false;
    for (let j = 0; j < k; j++) {
      let c = rng.below(52);
      while (used[c]) c = rng.below(52);
      used[c] = 1;
      full[board.length + j] = c;
    }
    ctx.set(full);
    if (omaha) {
      hi[0] = omahaValue(ctx, hero, 0, holeN);
      if (hiLo) lo[0] = omahaLowValue(ctx, hero, 0, holeN);
      for (let i = 0; i < nOpp; i++) {
        const o = opps[i]!;
        hi[i + 1] = omahaValue(ctx, o.cards, pick[i]! * holeN, holeN);
        if (hiLo) lo[i + 1] = omahaLowValue(ctx, o.cards, pick[i]! * holeN, holeN);
      }
    } else {
      hi[0] = holdemValue(ctx, hero[0]!, hero[1]!);
      for (let i = 0; i < nOpp; i++) {
        const o = opps[i]!;
        hi[i + 1] = holdemValue(ctx, o.cards[pick[i]! * 2]!, o.cards[pick[i]! * 2 + 1]!);
      }
    }
    heroShare(hi, lo, nOpp + 1, hiLo, out);
    acc.n++;
    acc.eq += out.eq;
    acc.eq2 += out.eq * out.eq;
    acc.hi += out.hi;
    acc.hi2 += out.hi * out.hi;
    acc.lo += out.lo;
    acc.lo2 += out.lo * out.lo;
    acc.scoop += out.scoop;
    acc.scoop2 += out.scoop;
    acc.low += out.lowExists;
    acc.low2 += out.lowExists;
    return true;
  };

  let stageEnd = firstN;
  let attempts = 0;
  let lastYield = performance.now();
  for (;;) {
    while (acc.n < stageEnd && attempts < stageEnd * 4) {
      attempts++;
      sample();
      if ((attempts & 15) === 0) {
        const now = performance.now();
        if (now - t0 > maxMs) {
          stageEnd = acc.n;
          break;
        }
        if (now - lastYield > SLICE_MS) {
          // keep worker slices short and cancellable even inside one stage
          lastYield = now;
          yield acc.n > 0 ? { done: acc.n, total: targetN, partial: snapshot() } : undefined;
        }
      }
    }
    const done = acc.n >= targetN || performance.now() - t0 > maxMs || attempts >= targetN * 4;
    if (done) break;
    yield { done: acc.n, total: targetN, partial: snapshot() };
    stageEnd = Math.min(targetN, stageEnd * 2);
  }
  yield { done: acc.n, total: targetN };
  return snapshot();
}

/** Runs the whole job synchronously (tests, charts). */
export function computeEquity(req: EquityRequest, opts: EquityOptions = {}): EquityResult {
  const g = equityGen(req, opts);
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
}

/** The worker's equity job. */
export const equityJob: Job<EquityRequest, EquityResult> = function* (req) {
  return yield* equityGen(req);
};

/**
 * Heads-up only: each opponent holding's equity against the hero by `runs` random runouts of its
 * own (stratified Monte Carlo; the advice's EV model uses it when exact enumeration is too big).
 * `value` and `se` are indexed by range entry (combo index or particle index); entries that
 * collide with known cards stay 0 with se 0.
 */
export function perHoldingMc(
  req: EquityRequest,
  runs: number,
): { value: Float64Array; se: Float64Array } {
  const g = perHoldingMcGen(req, runs);
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
}

/** As `perHoldingMc`, yielding about every 200 holdings so the worker can slice and cancel. */
export function* perHoldingMcGen(
  req: EquityRequest,
  runs: number,
): Generator<undefined, { value: Float64Array; se: Float64Array }, void> {
  const p = prepare(req);
  const { shape, hero, board, blocked, k } = p;
  const opp = p.opps[0]!;
  const { holeN, omaha, hiLo } = shape;
  const rangeLen =
    req.opponents[0]!.kind === 'holdem'
      ? 1326
      : (req.opponents[0] as { weights: Float64Array }).weights.length;
  const value = new Float64Array(rangeLen);
  const se = new Float64Array(rangeLen);
  const rng = new Prng(req.seed ^ 0x9e3779b9);
  const ctx = new BoardCtx(omaha);
  const full = new Array<number>(5);
  for (let i = 0; i < board.length; i++) full[i] = board[i]!;
  const used = new Uint8Array(52);
  const hi = new Int32Array(2);
  const lo = new Int32Array(2).fill(NO_LOW);
  const out: ShareOut = { eq: 0, hi: 0, lo: 0, scoop: 0, lowExists: 0 };
  const taken = new Int32Array(5);
  for (let h = 0; h < opp.n; h++) {
    if (h % 200 === 0) yield undefined;
    used.set(blocked);
    for (let j = 0; j < holeN; j++) used[opp.cards[h * holeN + j]!] = 1;
    let s = 0;
    let s2 = 0;
    for (let r = 0; r < runs; r++) {
      for (let j = 0; j < k; j++) {
        let c = rng.below(52);
        while (used[c]) c = rng.below(52);
        used[c] = 1;
        taken[j] = c;
        full[board.length + j] = c;
      }
      ctx.set(full);
      if (omaha) {
        hi[0] = omahaValue(ctx, hero, 0, holeN);
        hi[1] = omahaValue(ctx, opp.cards, h * holeN, holeN);
        if (hiLo) {
          lo[0] = omahaLowValue(ctx, hero, 0, holeN);
          lo[1] = omahaLowValue(ctx, opp.cards, h * holeN, holeN);
        }
      } else {
        hi[0] = holdemValue(ctx, hero[0]!, hero[1]!);
        hi[1] = holdemValue(ctx, opp.cards[h * 2]!, opp.cards[h * 2 + 1]!);
      }
      heroShare(hi, lo, 2, hiLo, out);
      const x = out.eq / 120;
      s += x;
      s2 += x * x;
      for (let j = 0; j < k; j++) used[taken[j]!] = 0;
    }
    const mean = s / runs;
    const idx = opp.src[h]!;
    value[idx] = mean;
    se[idx] = Math.sqrt(Math.max(0, s2 / runs - mean * mean) / Math.max(1, runs - 1));
  }
  return { value, se };
}

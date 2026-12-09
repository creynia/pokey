// The advice job (simulator.md 3.4-3.7): the opponents' likely ranges come from the bots' own
// policies, equity from equity.ts, the EV of every candidate from ev.ts, tiers from tiers.ts.
// The request carries only public information (R5); nothing here can see hidden cards.
import { legalActions, sizePresets } from '../engine/betting';
import { totalPot } from '../engine/pots';
import type { Job, Progress } from '../engine/job';
import type { Action } from '../engine/types';
import { GAMES } from '../engine/games';
import { baselineFor } from './baseline';
import { equityGen, perHoldingMcGen } from './equity';
import {
  evHeadsUpGen,
  huClosing,
  isClosed,
  linearValue,
  prepareHu,
  rolloutBatch,
  tryApply,
  type HuData,
  type RawEv,
  type RolloutCtx,
} from './ev';
import { div, frac, sub } from './fraction';
import { buildHoldings } from './holdings';
import { replayPublic } from './history';
import { impliedOddsNeeded, potOddsOf } from './potOdds';
import { oneCard, twoCards } from './outs';
import { buildRangesGen, type OppRange } from './rangeModel';
import { isProvisional, tierOf } from './tiers';
import type {
  Advice,
  AdviceRequest,
  EquityResult,
  Estimate,
  Fraction,
  OptionAdvice,
  OptionKey,
  PolicyFn,
} from './types';

export type PolicyFor = (style: string) => PolicyFn;

/**
 * Equity computed by exact enumeration over the real range (no sampling error), even when the
 * weights are not integers. Omaha particle posteriors enumerate a sample ('exact-over-sample'),
 * which is not exact and is not labelled so.
 */
const enumerated = (r: EquityResult): boolean =>
  r.method === 'exact' && r.equity.n === 0 && r.equity.se === 0;

const DEFAULT_MAX_MS = 1500;
const ROLLOUT_MAX = 4000;
const ROLLOUT_RUNOUTS = 4;

function approxFraction(x: number): Fraction {
  return frac(BigInt(Math.round(x * 1e9)), 1_000_000_000n);
}

function optionKeyOf(
  a: Action,
  presets: readonly { preset: NonNullable<OptionKey['preset']>; to: number }[],
): OptionKey {
  if (a.type !== 'bet' && a.type !== 'raise') return { type: a.type };
  const hit = presets.find((p) => p.to === a.to);
  return {
    type: a.type,
    ...(a.to !== undefined ? { to: a.to } : {}),
    preset: hit ? hit.preset : 'custom',
  };
}

interface Built {
  ev: RawEv;
  action: Action;
}

/** Paired standard error (cents) of EV(a) - EV(b). */
function pairedSe(a: RawEv, b: RawEv): number {
  if (a.coef && b.coef && a.coef.length === b.coef.length) {
    // both heads-up: per-holding noise is shared; only the equity noise differs by coefficients
    const d = new Float64Array(a.coef.length);
    for (let h = 0; h < d.length; h++) d[h] = a.coef[h]! - b.coef[h]!;
    return Math.sqrt(sumSq(d, a, b));
  }
  if (a.samples && b.samples) {
    const n = Math.min(a.samples.length, b.samples.length);
    let s = 0;
    let s2 = 0;
    let m = 0;
    for (let i = 0; i < n; i++) {
      const d = a.samples[i]! - b.samples[i]!;
      if (Number.isNaN(d)) continue;
      s += d;
      s2 += d * d;
      m++;
    }
    if (m < 2) return 0;
    const mean = s / m;
    return Math.sqrt(Math.max(0, s2 / m - mean * mean) / (m - 1));
  }
  return Math.hypot(a.seCents, b.seCents);
}
function sumSq(d: Float64Array, a: RawEv, b: RawEv): number {
  const se = a.seVec ?? b.seVec;
  if (!se) return 0;
  let v = 0;
  for (let h = 0; h < d.length; h++) v += d[h]! * d[h]! * se[h]! * se[h]!;
  return v;
}

export function adviceGen(
  req: AdviceRequest,
  policyFor: PolicyFor,
): Generator<Progress | undefined, Advice, void> {
  return adviceInner(req, policyFor);
}

function* adviceInner(
  req: AdviceRequest,
  policyFor: PolicyFor,
): Generator<Progress | undefined, Advice, void> {
  const pub = req.hand;
  const hero = req.hero;
  if (pub.viewer !== hero) throw new Error('Advice request must be the hero view');
  const t0 = performance.now();
  const maxMs = req.maxMs ?? DEFAULT_MAX_MS;
  const game = pub.game;
  const holeN = GAMES[game].holeCards;
  const bb = pub.blindAmounts.bb;
  const replay = replayPublic(pub);
  const s0 = replay.now;
  if (s0.round.toAct !== hero) throw new Error('It is not the hero turn');
  const legal = legalActions(pub, hero);
  const liveOpps = pub.players
    .filter((p) => p.seat !== hero && p.status !== 'folded')
    .map((p) => p.seat);

  const ranges = yield* buildRangesGen({
    pub,
    before: replay.before,
    live: liveOpps,
    styles: req.styles,
    policyFor,
    seed: req.seed,
  });
  const blocked = new Uint8Array(52);
  for (const c of pub.board) blocked[c] = 1;
  for (const c of pub.viewerHole) blocked[c] = 1;

  // ---- equity
  const eqReq = {
    game,
    hero: pub.viewerHole,
    board: pub.board,
    opponents: ranges.map((r) => r.range),
    seed: req.seed,
    maxMs: Math.max(100, maxMs * 0.5 - (performance.now() - t0)),
  };
  const potNow = totalPot(pub.players);
  const po = potOddsOf(legal.potIfCall, legal.call);
  const presets = sizePresets(pub, hero).map((p) => ({ preset: p.preset, to: p.to }));

  // Implied odds only matter when drawing: at least four outs' worth of equity with cards to come.
  const unseenN = 52 - pub.board.length - holeN;
  const fourOutsEquity =
    pub.board.length === 3
      ? Number(twoCards(4, unseenN).num) / Number(twoCards(4, unseenN).den)
      : Number(oneCard(4, unseenN).num) / Number(oneCard(4, unseenN).den);

  const baseDone = (equity: EquityResult, opts: OptionAdvice[], done: boolean): Advice => {
    const required = po ? Number(po.required.num) / Number(po.required.den) : null;
    const base = baselineFor(pub, hero, legal, equity.equity.value, required);
    const bestOpt = opts.length
      ? opts.reduce((a, b) => (b.ev.value > a.ev.value ? b : a)).option
      : ({ type: 'check' } as OptionKey);
    const advice: Advice = {
      equity,
      potOdds: po
        ? { pot: potNow, call: legal.call, ratio: po.ratio, required: po.required }
        : null,
      options: opts,
      best: bestOpt,
      ranges: ranges.map((r) => r.summary),
      baseline: base.baseline,
      done,
    };
    if (base.chartLine) advice.chartLine = base.chartLine;
    if (
      po &&
      equity.equity.value < (required ?? 0) &&
      equity.equity.value > 0 &&
      pub.board.length >= 3 &&
      pub.board.length < 5 &&
      equity.equity.value >= fourOutsEquity
    ) {
      const x = impliedOddsNeeded(
        equity.equity.exact ?? approxFraction(equity.equity.value),
        legal.potIfCall,
        legal.call,
      );
      if (x) advice.impliedOddsNeeded = div(x, frac(bb));
    }
    return advice;
  };

  // ---- candidates
  const cands = req.candidates.filter((c) => c.seat === hero);
  const states = cands.map((c) => ({ c, s1: tryApply(s0, c) }));

  let equity: EquityResult | undefined;
  {
    const g = equityGen(eqReq);
    for (;;) {
      const r = g.next();
      if (r.done) {
        equity = r.value;
        break;
      }
      const partial = r.value?.partial as EquityResult | undefined;
      if (partial) {
        yield {
          done: 0,
          total: 1,
          partial: baseDone(partial, closingOnly(partial), false),
        };
      } else yield r.value;
    }
  }
  const E = equity.equity;

  function closingRaw(lin: { c0: number; c1: number }, exactOk: boolean): RawEv {
    const cents = lin.c0 + lin.c1 * E.value;
    if (exactOk && enumerated(equity!)) {
      return { cents, seCents: 0, model: 'closing-exact' };
    }
    return { cents, seCents: lin.c1 * E.se, model: 'closing' };
  }
  function closingOnly(eq: EquityResult): OptionAdvice[] {
    // a lightweight partial: only options that close the round
    const out: Built[] = [];
    for (const { c, s1 } of states) {
      if (c.type === 'fold')
        out.push({ action: c, ev: { cents: 0, seCents: 0, model: 'closing-exact' } });
      else if (s1 && isClosed(s0, s1)) {
        const lin = linearValue(s0, s1, hero);
        out.push({
          action: c,
          ev: {
            cents: lin.c0 + lin.c1 * eq.equity.value,
            seCents: lin.c1 * eq.equity.se,
            model: enumerated(eq) ? 'closing-exact' : 'closing',
          },
        });
      }
    }
    return finish(out, true, eq);
  }

  function finish(
    built: Built[],
    provisionalAll = false,
    eqRes: EquityResult = equity!,
  ): OptionAdvice[] {
    const E = eqRes.equity;
    if (built.length === 0) return [];
    let best = built[0]!;
    for (const b of built) if (b.ev.cents > best.ev.cents) best = b;
    return built.map((b) => {
      const regretCents = best.ev.cents - b.ev.cents;
      const se = b === best ? 0 : pairedSe(best.ev, b.ev) / bb;
      const regret = Math.max(0, regretCents / bb);
      const tier = tierOf(regret, se);
      const evEst: Estimate = {
        value: b.ev.cents / bb,
        exact: null,
        se: b.ev.seCents / bb,
        n: b.ev.samples ? b.ev.samples.length : 0,
      };
      if (b.ev.model === 'closing-exact' && E.exact) {
        const lin = b.action.type === 'fold' ? { c0: 0, c1: 0 } : closingLin(b.action);
        if (lin) {
          // EV = (c0 * den + c1 * num) / den, in bb
          evEst.exact = frac(
            BigInt(lin.c0) * E.exact.den + BigInt(lin.c1) * E.exact.num,
            E.exact.den * BigInt(bb),
          );
        }
      }
      const regretEst: Estimate = { value: regret, exact: null, se, n: evEst.n };
      if (b.ev.model === 'closing-exact' && best.ev.model === 'closing-exact' && evEst.exact) {
        const bestLin = best.action.type === 'fold' ? { c0: 0, c1: 0 } : closingLin(best.action);
        if (bestLin && E.exact) {
          const bestExact = frac(
            BigInt(bestLin.c0) * E.exact.den + BigInt(bestLin.c1) * E.exact.num,
            E.exact.den * BigInt(bb),
          );
          regretEst.exact = sub(bestExact, evEst.exact);
        }
      }
      const adv: OptionAdvice = {
        option: optionKeyOf(b.action, presets),
        ev: evEst,
        regret: regretEst,
        tier,
        provisional: provisionalAll || isProvisional(regret, se),
        model: b.ev.model,
      };
      if (b.ev.foldEquity) adv.foldEquity = b.ev.foldEquity;
      return adv;
    });
  }
  function closingLin(a: Action): { c0: number; c1: number } | null {
    const s1 = tryApply(s0, a);
    return s1 && isClosed(s0, s1) ? linearValue(s0, s1, hero) : null;
  }

  // ---- heads-up data (one live opponent)
  const built: Built[] = [];
  let hu: HuData | null = null;
  if (ranges.length === 1) {
    const r = ranges[0]!;
    let per = equity.perHolding;
    let perSe: Float64Array | null = null;
    if (!per) {
      const m = yield* perHoldingMcGen(eqReq, holeN === 2 ? 200 : 40);
      per = m.value;
      perSe = m.se;
    }
    hu = prepareHu(r, blocked, per, perSe, policyFor(r.style), holeN);
  }

  const nonClosing: { action: Action }[] = [];
  for (const { c, s1 } of states) {
    if (c.type === 'fold') {
      built.push({ action: c, ev: { cents: 0, seCents: 0, model: 'closing-exact' } });
      continue;
    }
    if (!s1) continue;
    if (isClosed(s0, s1)) {
      const lin = linearValue(s0, s1, hero);
      if (hu && !equity.perHolding) {
        const raw = huClosing(hu, lin);
        built.push({ action: c, ev: raw });
      } else built.push({ action: c, ev: closingRaw(lin, true) });
    } else nonClosing.push({ action: c });
  }

  const oppRanges: OppRange[] = ranges;
  if (hu) {
    for (const { action } of nonClosing) {
      const raw = yield* evHeadsUpGen(s0, hero, action, hu, oppRanges[0]!.style);
      if (!raw) continue;
      built.push({ action, ev: raw });
    }
    const opts = finish(built);
    const out = baseDone(equity, opts, true);
    yield { done: 1, total: 1 };
    return out;
  }

  // ---- multiway rollouts
  if (nonClosing.length > 0) {
    const holds = oppRanges.map((o) => ({
      seat: o.seat,
      style: o.style,
      hold: buildHoldings(o.range, blocked, holeN),
      policy: policyFor(o.style),
    }));
    const rctx: RolloutCtx = {
      s0,
      hero,
      heroHole: pub.viewerHole,
      board: pub.board,
      opps: holds,
      heroEquity: E.value,
      runouts: ROLLOUT_RUNOUTS,
      seed: req.seed,
    };
    const acts = nonClosing.map((n) => n.action);
    const samples = acts.map(() => new Float64Array(ROLLOUT_MAX));
    let done = 0;
    const rawFor = (n: number): Built[] => {
      const extra: Built[] = acts.map((action, i) => {
        const v = samples[i]!.subarray(0, n);
        let s = 0;
        let s2 = 0;
        let m = 0;
        for (const x of v) {
          if (Number.isNaN(x)) continue;
          s += x;
          s2 += x * x;
          m++;
        }
        const mean = m ? s / m : 0;
        const se = m > 1 ? Math.sqrt(Math.max(0, s2 / m - mean * mean) / (m - 1)) : 0;
        return { action, ev: { cents: mean, seCents: se, model: 'rollout' as const, samples: v } };
      });
      return [...built, ...extra];
    };
    // Batches are sized from the measured time per rollout so one slice never overruns the
    // budget (the old doubling only checked the clock after a batch had already run).
    const SLICE_MS = 200;
    const MIN_BATCH = 25;
    let batch = MIN_BATCH;
    for (;;) {
      const target = Math.min(ROLLOUT_MAX, done + batch);
      const tb = performance.now();
      rolloutBatch(rctx, acts, done, target, samples);
      const perRollout = Math.max(1e-3, (performance.now() - tb) / (target - done));
      done = target;
      const left = maxMs - (performance.now() - t0);
      const finalStep = done >= ROLLOUT_MAX || left < perRollout * MIN_BATCH;
      const opts = finish(rawFor(done));
      if (finalStep) {
        const out = baseDone(equity, opts, true);
        yield { done: done, total: ROLLOUT_MAX };
        return out;
      }
      yield { done, total: ROLLOUT_MAX, partial: baseDone(equity, opts, false) };
      batch = Math.max(
        MIN_BATCH,
        Math.min(ROLLOUT_MAX - done, Math.floor(Math.min(SLICE_MS, left * 0.5) / perRollout)),
      );
    }
  }
  const out = baseDone(equity, finish(built), true);
  yield { done: 1, total: 1 };
  return out;
}

/** The worker's advice job, given the bots' `policyFor`. */
export function makeAdviceJob(policyFor: PolicyFor): Job<AdviceRequest, Advice> {
  return function* (req) {
    return yield* adviceGen(req, policyFor);
  };
}

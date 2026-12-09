// The range posterior against REAL bot play: tables of real bots are played through the engine
// (deep, short and all-in lines), and for sampled decisions the actor's true hole cards are
// located inside the posterior that `buildRanges` computes from the public history alone. If the
// posterior is the true Bayesian one, the probability-integral-transform value of the true hand
// is uniform on (0, 1) (an exact consequence of the deal being uniform), so a chi-square test on
// binned values checks the model against what the bots actually do, not against itself.
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createTable,
  publicView,
  seedRng,
  settleTable,
  startHand,
  validateAction,
  STAKES,
} from '../engine';
import type { GameId, HandState, RngState, SeatConfig, SeatIndex } from '../engine/types';
import { CHIP_UNIT } from '../engine/types';
import { decide } from '../bots/policy';
import { policyFor, type BotStyleId } from '../bots';
import { buildRanges, replayPublic } from '../math';
import { COMBO_CLASS, comboIndex } from '../math/combos';
import { vsRandomEquityNumber } from '../math/vsRandom';
import { ploPoints } from '../math/ploPoints';
import { Prng } from '../math/prng';

const SLOW = !!process.env.SLOW_TESTS;

/** Upper 1% point of chi-square with k degrees of freedom (Wilson-Hilferty). */
function chi2Crit(k: number): number {
  const z = 2.3263;
  const a = 2 / (9 * k);
  return k * Math.pow(1 - a + z * Math.sqrt(a), 3);
}

const STYLES: BotStyleId[] = ['tag', 'lag', 'rock', 'station', 'maniac', 'tag'];

interface Spot {
  /** PIT value of the actor's true hand in the posterior. */
  u: number;
  allIn: boolean;
}

/** Plays real bots and returns one PIT value per sampled hand (one random decision per hand). */
function collect(game: GameId, topUp: number, seed: number, hands: number): Spot[] {
  const seats: SeatConfig[] = STYLES.map((s, i) => ({
    seat: i as SeatIndex,
    name: `${s}${i}`,
    kind: 'bot',
    style: s,
  }));
  let table = createTable(
    {
      game,
      stakes: STAKES['0.5/1'],
      chipUnit: CHIP_UNIT,
      seats,
      botTopUpTo: topUp,
    },
    seed,
  );
  const rngs: RngState[] = STYLES.map((_, i) => seedRng(seed * 31 + i + 1));
  const pick = new Prng(seed + 99);
  const out: Spot[] = [];
  const holeN = game === 'nlhe' ? 2 : game.startsWith('plo5') ? 5 : 4;
  for (let h = 0; h < hands; h++) {
    table = startHand(table).table;
    let hand: HandState = table.hand!;
    const taken: { before: HandState; after: HandState; seat: SeatIndex }[] = [];
    let guard = 0;
    while (hand.phase !== 'complete' && hand.round.toAct !== null) {
      if (guard++ > 200) throw new Error('runaway hand');
      const seat = hand.round.toAct;
      const hole = hand.players.find((p) => p.seat === seat)!.hole;
      const view = { game, hand: publicView(hand, seat), seat, style: STYLES[seat]! };
      const d = decide(view, hole, rngs[seat]!);
      rngs[seat] = d.rng;
      if (!validateAction(hand, d.action).ok) throw new Error('illegal bot action');
      const after = applyAction(hand, d.action).hand;
      taken.push({ before: hand, after, seat });
      hand = after;
    }
    table = settleTable(table, hand);
    const usable = taken.filter((t) => t.after.phase !== 'complete');
    if (usable.length === 0) continue;
    // the decision index is drawn independently of the hand's length (skip if the hand is shorter)
    const t = usable[pick.below(4)];
    if (!t) continue;
    const hero = t.after.players.find((p) => p.seat !== t.seat && p.status !== 'folded');
    if (!hero) continue;
    const pub = publicView(t.after, hero.seat);
    const replay = replayPublic(pub);
    const [r] = buildRanges({
      pub,
      before: replay.before,
      live: [t.seat],
      styles: { [t.seat]: STYLES[t.seat]! },
      policyFor: (s) => policyFor(s as BotStyleId),
      seed: seed + h,
    });
    const truth = t.after.players.find((p) => p.seat === t.seat)!.hole;
    let below = 0;
    let at = 0;
    let total = 0;
    if (r!.range.kind === 'holdem') {
      const w = r!.range.weights;
      // order hands by strength (vs-random equity of the class), ties randomised
      const str = (i: number) => vsRandomEquityNumber(COMBO_CLASS[i]!);
      const ts = str(comboIndex(truth[0]!, truth[1]!));
      for (let i = 0; i < w.length; i++) {
        total += w[i]!;
        const si = str(i);
        if (si < ts - 1e-12) below += w[i]!;
        else if (Math.abs(si - ts) <= 1e-12) at += w[i]!;
      }
    } else {
      const { cards, weights } = r!.range;
      const score = (c: ArrayLike<number>) => ploPoints(Array.from(c)).total;
      const ts = score(truth);
      for (let m = 0; m < weights.length; m++) {
        const s = score(cards.subarray(m * holeN, (m + 1) * holeN));
        total += weights[m]!;
        if (s < ts) below += weights[m]!;
        else if (s === ts) at += weights[m]!;
      }
    }
    if (total <= 0) continue;
    const u = (below + pick.next() * at) / total;
    const anyAllIn = t.after.players.some((p) => p.status === 'all-in');
    out.push({ u, allIn: anyAllIn });
  }
  return out;
}

function uniformChi(us: readonly number[], bins: number): { chi: number; df: number } {
  const c = new Float64Array(bins);
  for (const u of us) c[Math.min(bins - 1, Math.floor(u * bins))]!++;
  const e = us.length / bins;
  let chi = 0;
  for (const x of c) chi += (x - e) ** 2 / e;
  return { chi, df: bins - 1 };
}

const CASES: [string, GameId, number][] = [
  ['NLHE 100bb', 'nlhe', 10000],
  ['NLHE 20bb', 'nlhe', 2000],
  ['NLHE 6bb (all-in lines)', 'nlhe', 600],
  ['PLO4 100bb', 'plo4', 10000],
  ['PLO4 20bb', 'plo4', 2000],
];

describe('range posterior vs real bot tables (PIT uniformity, chi-square at 1%)', () => {
  for (const [name, game, topUp] of CASES) {
    const hands = SLOW ? (game === 'nlhe' ? 700 : 110) : game === 'nlhe' ? 80 : 4;
    const bins = SLOW ? (game === 'nlhe' ? 8 : 4) : 3;
    it(`${name}: ${SLOW ? 'full' : 'smoke'}`, { timeout: SLOW ? 900000 : 20000 }, () => {
      const spots = collect(game, topUp, 17 + topUp, hands);
      expect(spots.length).toBeGreaterThan(hands * 0.25);
      for (const s of spots) expect(s.u >= 0 && s.u <= 1).toBe(true);
      // the smoke version of the (slow) Omaha cases only checks the machinery runs end to end
      if (game !== 'nlhe' && !SLOW) {
        // too few hands for a chi-square: the true hand must not sit systematically at one end
        const mean = spots.reduce((a, b) => a + b.u, 0) / spots.length;
        expect(mean).toBeGreaterThan(0.05);
        expect(mean).toBeLessThan(0.95);
        return;
      }
      if (topUp <= 600) expect(spots.some((s) => s.allIn)).toBe(true);
      const { chi, df } = uniformChi(
        spots.map((s) => s.u),
        bins,
      );
      expect(chi).toBeLessThan(chi2Crit(df));
    });
  }
});

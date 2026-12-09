// Integration: the advice job with the REAL bot policies (math itself never imports bots).
import { describe, expect, it } from 'vitest';
import { policyFor } from '../bots';
import {
  botView,
  buildRanges,
  classIdOf,
  makeAdviceJob,
  replayPublic,
  betterAlternative,
} from '../math';
import { adviceReq, scenario } from '../math/advice.testkit';
import { Prng } from '../math/prng';
import { ploPoints } from '../math/ploPoints';
import { COMBO_CARDS, COMBO_CLASS } from '../math/combos';
import type { Advice, AdviceRequest } from '../math/types';
import type { BotStyleId } from '../bots';
import { JOBS } from './jobs';

function runJob(req: AdviceRequest): Advice {
  const g = makeAdviceJob((s) => policyFor(s as BotStyleId))(req);
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
}

/** Upper 1% point of chi-square with k degrees of freedom (Wilson-Hilferty). */
function chi2Crit(k: number): number {
  const z = 2.3263;
  const a = 2 / (9 * k);
  return k * Math.pow(1 - a + z * Math.sqrt(a), 3);
}

describe('advice with the real bots', () => {
  it('preflop NLHE: TAG opens from the button, hero in the BB sees the chart line', () => {
    const base = {
      game: 'nlhe' as const,
      seats: [0, 1] as (0 | 1)[],
      button: 1 as const,
      holes: { 0: 'Qs Js', 1: '7h 2c' },
    };
    // find the open size of the TAG bot
    const probe = scenario({ ...base, script: [] });
    const dist = policyFor('tag')(botView(replayPublic(probe.pub).now, 1, 'tag'), [51, 50]);
    const open = dist.options.find((o) => o.type === 'raise')!;
    const sc = scenario({ ...base, script: [[1, 'raise', open.to]] });
    const adv = runJob(adviceReq(sc.pub, { styles: { 1: 'tag' }, seed: 9 }));
    expect(adv.done).toBe(true);
    expect(adv.options.length).toBeGreaterThan(1);
    expect(adv.ranges[0]!.exact).toBe(true);
    // range after an open is narrower than every hand but not empty
    expect(adv.ranges[0]!.pctOfHands).toBeGreaterThan(5);
    expect(adv.ranges[0]!.pctOfHands).toBeLessThan(80);
    expect(adv.baseline).toBeDefined();
    const best = adv.options.find((o) => o.tier === 'best')!;
    expect(best).toBeDefined();
    // the alternative helper explains any non-best choice
    for (const o of adv.options) {
      const alt = betterAlternative(adv, o.option);
      if (o.tier === 'small' || o.tier === 'costly' || o.tier === 'blunder') {
        expect(alt?.text.length).toBeGreaterThan(5);
      } else expect(alt).toBeNull();
    }
  });
  it('the registered worker job runs the same code', () => {
    const sc = scenario({
      game: 'nlhe',
      seats: [0, 1],
      button: 1,
      holes: { 0: 'Ah Ad', 1: '7h 2c' },
      script: [[1, 'raise', 250]],
    });
    const g = JOBS.advice(adviceReq(sc.pub, { styles: { 1: 'lag' } }));
    let last: unknown;
    for (;;) {
      const r = g.next();
      if (r.done) {
        last = r.value;
        break;
      }
    }
    expect((last as Advice).done).toBe(true);
  });

  it('posterior range of a TAG open equals the empirical holdings (chi-square at 1%)', () => {
    const base = {
      game: 'nlhe' as const,
      seats: [0, 1] as (0 | 1)[],
      button: 1 as const,
      holes: { 0: 'Qs Js', 1: '7h 2c' },
    };
    const probe = scenario({ ...base, script: [] });
    const before = replayPublic(probe.pub).now;
    const view = botView(before, 1, 'tag');
    const policy = policyFor('tag');
    const open = policy(view, [51, 50]).options.find((o) => o.type === 'raise')!;
    const sc = scenario({ ...base, script: [[1, 'raise', open.to]] });
    const replay = replayPublic(sc.pub);
    const [range] = buildRanges({
      pub: sc.pub,
      before: replay.before,
      live: [1],
      styles: { 1: 'tag' },
      policyFor: (s) => policyFor(s as BotStyleId),
      seed: 1,
    });
    const w = (range!.range as { weights: Float64Array }).weights;
    const rng = new Prng(2024);
    const counts = new Float64Array(169);
    let accepted = 0;
    const combos: number[] = [];
    for (let i = 0; i < 1326; i++) combos.push(i);
    const heroCards = new Set(sc.pub.viewerHole);
    const open2 = combos.filter(
      (i) => !heroCards.has(COMBO_CARDS[i]![0]) && !heroCards.has(COMBO_CARDS[i]![1]),
    );
    for (let t = 0; t < 60000; t++) {
      const i = open2[rng.below(open2.length)]!;
      const hole = [COMBO_CARDS[i]![0], COMBO_CARDS[i]![1]];
      const dist = policy(view, hole);
      let u = rng.next();
      let pick = dist.options[dist.options.length - 1]!;
      for (const o of dist.options) {
        u -= o.p;
        if (u < 0) {
          pick = o;
          break;
        }
      }
      if (pick.type === 'raise' && pick.to === open.to) {
        counts[COMBO_CLASS[i]!]!++;
        accepted++;
      }
    }
    expect(accepted).toBeGreaterThan(5000);
    // posterior mass per class
    const post = new Float64Array(169);
    let total = 0;
    for (let i = 0; i < 1326; i++) {
      post[COMBO_CLASS[i]!]! += w[i]!;
      total += w[i]!;
    }
    let chi = 0;
    let df = -1;
    let poolO = 0;
    let poolE = 0;
    for (let c = 0; c < 169; c++) {
      const e = (post[c]! / total) * accepted;
      if (e < 8) {
        poolE += e;
        poolO += counts[c]!;
        continue;
      }
      chi += (counts[c]! - e) ** 2 / e;
      df++;
    }
    if (poolE >= 5) {
      chi += (poolO - poolE) ** 2 / poolE;
      df++;
    }
    expect(chi).toBeLessThan(chi2Crit(df));
    void classIdOf;
  });

  it('Omaha particle range after a raise matches empirical point totals (chi-square at 1%)', () => {
    const base = {
      game: 'plo4' as const,
      seats: [0, 1] as (0 | 1)[],
      button: 1 as const,
      holes: { 0: 'As Kd Qh Jc', 1: '7h 2c 3d 9s' },
    };
    const probe = scenario({ ...base, script: [] });
    const before = replayPublic(probe.pub).now;
    const view = botView(before, 1, 'tag');
    const policy = policyFor('tag');
    const strong = policy(view, [48, 49, 44, 45]).options.find((o) => o.type === 'raise');
    expect(strong).toBeDefined();
    const sc = scenario({ ...base, script: [[1, 'raise', strong!.to]] });
    const replay = replayPublic(sc.pub);
    const [range] = buildRanges({
      pub: sc.pub,
      before: replay.before,
      live: [1],
      styles: { 1: 'tag' },
      policyFor: (s) => policyFor(s as BotStyleId),
      seed: 5,
    });
    const pr = range!.range as { cards: Uint8Array; weights: Float64Array };
    const bin = (hole: number[]) => Math.max(-1, Math.min(4, ploPoints(hole).total));
    const post = new Float64Array(7);
    const M = pr.weights.length;
    for (let m = 0; m < M; m++) post[bin(Array.from(pr.cards.subarray(m * 4, m * 4 + 4))) + 1]!++;
    const rng = new Prng(77);
    const emp = new Float64Array(7);
    let accepted = 0;
    const blocked = new Set(sc.pub.viewerHole);
    const deck = Array.from({ length: 52 }, (_, i) => i).filter((c) => !blocked.has(c));
    for (let t = 0; t < 30000; t++) {
      const pool = deck.slice();
      const hole: number[] = [];
      for (let j = 0; j < 4; j++) {
        const r = j + rng.below(pool.length - j);
        [pool[j], pool[r]] = [pool[r]!, pool[j]!];
        hole.push(pool[j]!);
      }
      const dist = policy(view, hole);
      let u = rng.next();
      let pick = dist.options[dist.options.length - 1]!;
      for (const o of dist.options) {
        u -= o.p;
        if (u < 0) {
          pick = o;
          break;
        }
      }
      if (pick.type === 'raise' && pick.to === strong!.to) {
        emp[bin(hole) + 1]!++;
        accepted++;
      }
    }
    expect(accepted).toBeGreaterThan(1500);
    // two-sample chi-square: posterior particles (M) against empirical (accepted)
    let chi = 0;
    let df = -1;
    for (let b = 0; b < 7; b++) {
      const a = post[b]!;
      const c = emp[b]!;
      if (a + c < 10) continue;
      const k1 = Math.sqrt(accepted / M);
      const k2 = Math.sqrt(M / accepted);
      chi += (k1 * a - k2 * c) ** 2 / (a + c);
      df++;
    }
    expect(df).toBeGreaterThan(1);
    expect(chi).toBeLessThan(chi2Crit(df));
  });
});

import { describe, expect, it } from 'vitest';
import { legalActions } from '../engine/betting';
import { publicView } from '../engine/table';
import {
  adviceReq,
  candidatesFor,
  flatPolicy,
  mockPolicy,
  scenario,
  uniformPolicy,
} from './advice.testkit';
import { adviceGen } from './advice';
import { computeEquity } from './equity';
import { frac } from './fraction';
import { allHoldemCombos } from './testkit';
import { parseCards } from '../engine/cards';
import type { Advice, AdviceRequest, PolicyFn } from './types';
import type { PolicyFor } from './advice';

function run(req: AdviceRequest, policy: PolicyFn): Advice {
  const g = adviceGen(req, () => policy);
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
}

describe('advice: closing options (exact)', () => {
  it('river call: EV = E x pot - call, fold = 0, tiers and pot odds', () => {
    // 3 players are folded out; BB (seat 1) bets the river into hero in the SB... use heads-up
    const sc = scenario({
      game: 'nlhe',
      seats: [0, 1],
      button: 1,
      holes: { 0: 'Kc Jd', 1: 'Ah Qh' },
      board: 'Qs 7d 2c 9h 4s',
      // HU: button (seat 1) posts SB and acts first preflop; call, check; then postflop BB(hero) first
      script: [
        [1, 'call'],
        [0, 'check'],
        [0, 'check'],
        [1, 'check'],
        [0, 'check'],
        [1, 'check'],
        [0, 'check'],
        [1, 'bet', 300],
      ],
    });
    const pub = sc.pub;
    const l = legalActions(pub, 0);
    expect(l.call).toBe(300);
    const adv = run(adviceReq(pub, { seed: 5 }), uniformPolicy);
    expect(adv.potOdds!.call).toBe(300);
    expect(adv.potOdds!.required).toEqual(frac(300, l.potIfCall));
    const byType = Object.fromEntries(adv.options.map((o) => [o.option.type, o]));
    expect(byType.fold!.ev.value).toBe(0);
    const call = byType.call!;
    expect(call.model).toBe('closing-exact');
    // equity from the posterior of flatPolicy (no info: full range minus blocked)
    const eq = adv.equity.equity;
    expect(eq.n).toBe(0);
    expect(eq.se).toBe(0);
    const expected = eq.value * l.potIfCall - 300;
    expect(call.ev.value * 100).toBeCloseTo(expected, 6);
    expect(adv.options.some((o) => o.tier === 'best')).toBe(true);
    expect(adv.done).toBe(true);
    expect(adv.baseline?.source).toBe('pot-odds');
  });
});

describe('advice: heads-up model', () => {
  const sc = scenario({
    game: 'nlhe',
    seats: [0, 1],
    button: 0,
    holes: { 0: 'As Kd', 1: '7h 2c' },
    board: 'Ks 8d 3c',
    // button = hero (SB): preflop hero calls, BB checks; flop BB acts first: check
    script: [
      [0, 'call'],
      [1, 'check'],
      [1, 'check'],
    ],
  });
  it('bet EV matches the closed form with a holding-independent policy', () => {
    const pub = sc.pub;
    const legal = legalActions(pub, 0);
    const cands = candidatesFor(pub);
    const betAct =
      cands.find((c) => c.type === 'bet' && c.to === legal.aggressive!.minTo) ??
      cands.find((c) => c.type === 'bet')!;
    const adv = run(
      adviceReq(pub, { candidates: [{ seat: 0, type: 'check' }, betAct] }),
      flatPolicy(0.4),
    );
    // opponent range is the whole uncollided range (it only checked: flat policy has no preference)
    const eq = computeEquity({
      game: 'nlhe',
      hero: parseCards('As Kd'),
      board: parseCards('Ks 8d 3c'),
      opponents: [allHoldemCombos()],
      seed: 1,
    }).equity.value;
    const P = 200;
    const b = betAct.to!;
    const expected = 0.4 * P + 0.6 * (eq * (P + 2 * b) - b);
    const o = adv.options.find((x) => x.option.type === 'bet')!;
    expect(o.model).toBe('heads-up-exact');
    expect(o.ev.value * 100).toBeCloseTo(expected, 6);
    expect(o.foldEquity!.allFold).toBeCloseTo(0.4, 9);
    expect(o.foldEquity!.called).toBeCloseTo(0.6, 9);
    expect(o.foldEquity!.raised).toBeCloseTo(0, 9);
    expect(o.ev.se).toBe(0);
  });
  it('ranges narrow after a raise (posterior from the policy) and equity falls with it', () => {
    const raised = scenario({
      game: 'nlhe',
      seats: [0, 1],
      button: 1,
      holes: { 0: 'Qs Qd', 1: '5h 4h' },
      script: [[1, 'raise', 300]],
    });
    const adv = run(adviceReq(raised.pub), mockPolicy);
    const r = adv.ranges[0]!;
    expect(r.exact).toBe(true);
    expect(r.grid).toHaveLength(169);
    // QQ is a favourite against any random hand but less so against a raising range
    const vsRandom = computeEquity(
      {
        game: 'nlhe',
        hero: parseCards('Qs Qd'),
        board: [],
        opponents: [allHoldemCombos()],
        seed: 1,
      },
      { targetN: 5000 },
    ).equity.value;
    expect(adv.equity.equity.value).toBeLessThan(vsRandom);
    expect(r.pctOfHands).toBeLessThan(100);
    expect(adv.baseline?.source).toBe('chart');
    expect(adv.options.length).toBeGreaterThan(2);
  });
});

describe('advice: honesty and multiway', () => {
  it('opponent hole cards never change the advice', () => {
    const mk = (opp: string) =>
      scenario({
        game: 'nlhe',
        seats: [0, 1, 2],
        button: 1,
        holes: { 0: 'Ah Kh', 1: opp, 2: '9c 9d' },
        script: [
          [1, 'raise', 300],
          [2, 'fold'],
        ],
      }).pub;
    const a = run(adviceReq(mk('2c 3d'), { seed: 3, maxMs: 0 }), mockPolicy);
    const b = run(adviceReq(mk('Ad Ac'), { seed: 3, maxMs: 0 }), mockPolicy);
    const ser = (x: unknown): string =>
      JSON.stringify(x, (_k: string, v: unknown): unknown =>
        typeof v === 'bigint' ? v.toString() : v,
      );
    expect(ser(a)).toEqual(ser(b));
  });
  it('multiway: rollout EVs with standard errors, deterministic per seed', () => {
    const sc = scenario({
      game: 'nlhe',
      seats: [0, 1, 2],
      button: 0,
      holes: { 0: 'Ah Kh', 1: 'Qc Qd', 2: '8s 7s' },
      board: 'Kd 7c 2h',
      script: [
        [0, 'call'],
        [1, 'call'],
        [2, 'check'],
        [1, 'check'],
        [2, 'check'],
      ],
    });
    const req = adviceReq(sc.pub, { seed: 21, maxMs: 20000 });
    const a = run(req, mockPolicy);
    const b = run(req, mockPolicy);
    expect(JSON.stringify(a)).toEqual(JSON.stringify(b));
    const bets = a.options.filter((o) => o.option.type === 'bet');
    expect(bets.length).toBeGreaterThan(0);
    for (const o of bets) {
      expect(o.model).toBe('rollout');
      expect(o.ev.se).toBeGreaterThan(0);
      expect(o.ev.n).toBeGreaterThan(100);
    }
    const best = a.options.find((o) => o.tier === 'best')!;
    expect(best).toBeDefined();
  });
  it('Omaha: particles, heads-up model labelled and range summary says sampled', () => {
    const sc = scenario({
      game: 'plo4',
      seats: [0, 1],
      button: 1,
      holes: { 0: 'As Ah Ks Kh', 1: '9c 8c 4d 2s' },
      script: [[1, 'raise', 300]],
    });
    const adv = run(adviceReq(sc.pub, { seed: 4 }), mockPolicy);
    expect(adv.ranges[0]!.exact).toBe(false);
    expect(adv.equity.method).toBe('mc');
    expect(adv.options.every((o) => Number.isFinite(o.ev.value))).toBe(true);
  });
});

void (null as unknown as PolicyFor);
void publicView;

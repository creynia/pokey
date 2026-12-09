// Integration: the advice job with the REAL bot policies (math itself never imports bots).
import { describe, expect, it } from 'vitest';
import { policyFor } from '../bots';
import { botView, makeAdviceJob, replayPublic, betterAlternative } from '../math';
import { adviceReq, scenario } from '../math/advice.testkit';
import type { Advice, AdviceRequest } from '../math/types';
import type { BotStyleId } from '../bots';
import { JOBS } from './jobs';
import { positionsOf } from '../bots/view';
import { seatPosition } from '../math/history';
import type { SeatIndex } from '../engine/types';

function runJob(req: AdviceRequest): Advice {
  const g = makeAdviceJob((s) => policyFor(s as BotStyleId))(req);
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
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
});

describe('advice honours its time budget with the real bots', () => {
  it('multiway rollouts stop near maxMs and yield in short slices', () => {
    const sc = scenario({
      game: 'nlhe',
      seats: [0, 1, 2, 3],
      button: 0,
      holes: { 0: 'Ah Kh', 1: 'Qc Qd', 2: '8s 7s', 3: 'Jc Tc' },
      board: 'Kd 7c 2h',
      script: [
        [3, 'call'],
        [0, 'call'],
        [1, 'call'],
        [2, 'check'],
        [1, 'check'],
        [2, 'check'],
        [3, 'check'],
      ],
    });
    const maxMs = 600;
    const g = makeAdviceJob((s) => policyFor(s as BotStyleId))(
      adviceReq(sc.pub, { styles: { 1: 'tag', 2: 'lag', 3: 'station' }, seed: 4, maxMs }),
    );
    const t0 = performance.now();
    let last = t0;
    let worst = 0;
    for (;;) {
      const r = g.next();
      const now = performance.now();
      worst = Math.max(worst, now - last);
      last = now;
      if (r.done) break;
    }
    // generous CI margin: the budget is 1.5 s by default; here 0.6 s plus one slice
    expect(last - t0).toBeLessThan(maxMs * 4);
    expect(worst).toBeLessThan(700);
  });
  it('the default budget (1.5 s) holds on a four-way flop', () => {
    const sc = scenario({
      game: 'nlhe',
      seats: [0, 1, 2, 3],
      button: 0,
      holes: { 0: 'Ah Kh', 1: 'Qc Qd', 2: '8s 7s', 3: 'Jc Tc' },
      board: 'Kd 7c 2h',
      script: [
        [3, 'call'],
        [0, 'call'],
        [1, 'call'],
        [2, 'check'],
        [1, 'check'],
        [2, 'check'],
        [3, 'check'],
      ],
    });
    const t0 = performance.now();
    runJob(adviceReq(sc.pub, { styles: { 1: 'tag', 2: 'lag', 3: 'station' }, seed: 4 }));
    expect(performance.now() - t0).toBeLessThan(6000);
  });
});

describe('position helper parity (math baseline vs bots)', () => {
  it('math positionOf equals bots positionsOf for every table size and button', () => {
    for (let n = 2; n <= 6; n++) {
      for (let button = 0; button < n; button++) {
        const seats = Array.from({ length: n }, (_, i) => i as SeatIndex);
        const holes: Record<number, string> = {};
        const deck = ['As Ah', 'Kd Kc', 'Qs Qh', 'Jd Jc', 'Ts Th', '9d 9c'];
        seats.forEach((s) => (holes[s] = deck[s]!));
        const sc = scenario({
          game: 'nlhe',
          seats,
          button: button as SeatIndex,
          holes,
          script: [],
        });
        const theirs = positionsOf(sc.pub);
        for (const s of seats) expect(seatPosition(sc.pub, s)).toBe(theirs.get(s));
      }
    }
  });
});

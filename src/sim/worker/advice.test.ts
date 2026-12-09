// Integration: the advice job with the REAL bot policies (math itself never imports bots).
import { describe, expect, it } from 'vitest';
import { policyFor } from '../bots';
import { botView, makeAdviceJob, replayPublic, betterAlternative } from '../math';
import { adviceReq, scenario } from '../math/advice.testkit';
import type { Advice, AdviceRequest } from '../math/types';
import type { BotStyleId } from '../bots';
import { JOBS } from './jobs';
import { legalActions } from '../engine/betting';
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
  const holes4: Record<number, string> = {
    0: 'Ah Kh Qc Jd',
    1: '7h 2c 3d 9s',
    2: 'Td 8c 6h 5s',
    3: 'Kc Qd Js 4h',
  };
  const cases: [string, 'nlhe' | 'plo4' | 'plo5'][] = [
    ['NLHE', 'nlhe'],
    ['PLO4', 'plo4'],
    ['PLO5', 'plo5'],
  ];
  const spot = (game: 'nlhe' | 'plo4' | 'plo5') => {
    const holes: Record<number, string> =
      game === 'nlhe'
        ? { 0: 'Ah Kh', 1: '7h 2c', 2: 'Td 8c', 3: 'Kc Qd' }
        : game === 'plo4'
          ? holes4
          : { 0: 'Ah Kh Qc Jd 3s', 1: '7h 2c 3d 9s 4c', 2: 'Td 8c 6h 5s 2d', 3: 'Kc Qd Js 4h 9c' };
    return scenario({
      game,
      seats: [0, 1, 2, 3],
      button: 0,
      holes,
      board: 'Kd 7c 2h',
      script: [
        [3, 'raise', 300],
        [0, 'call'],
        [1, 'call'],
        [2, 'call'],
        [1, 'check'],
        [2, 'bet', 400],
        [3, 'call'],
      ],
    });
  };
  const run = (game: 'nlhe' | 'plo4' | 'plo5', maxMs: number) => {
    const sc = spot(game);
    const req = adviceReq(sc.pub, { styles: { 1: 'tag', 2: 'lag', 3: 'station' }, seed: 4, maxMs });
    const g = makeAdviceJob((s) => policyFor(s as BotStyleId))(req);
    const t0 = performance.now();
    let last = t0;
    let worst = 0;
    let first = true;
    let out: Advice | undefined;
    for (;;) {
      const r = g.next();
      const now = performance.now();
      // the first slice includes module warm-up and is excluded explicitly
      if (!first) worst = Math.max(worst, now - last);
      first = false;
      last = now;
      if (r.done) {
        out = r.value;
        break;
      }
    }
    return { total: last - t0, worst, out: out };
  };
  for (const [name, game] of cases) {
    it(`${name}: four-way flop finishes within about 1.3x maxMs, in short slices`, () => {
      const maxMs = 800;
      run(game, 50); // warm-up
      const { total, worst, out } = run(game, maxMs);
      expect(total).toBeLessThan(maxMs * 1.3);
      expect(worst).toBeLessThan(300);
      expect(out.done).toBe(true);
      expect(out.options.length).toBeGreaterThan(1);
    });
  }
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

describe('regression: AQo on the button facing three limpers at 100bb', () => {
  // Integration flagged a large jam EV. Checked against real play: with station limpers the
  // bots fold to a 100bb shove most of the time and the jam really earns about +8bb (700 real
  // continuations, mean +8.6 bb, se 2.7), against +7.1 from the model. A fold-heavy range can
  // never make the jam worth more than the dead money plus the occasional called pot.
  const spot = () =>
    scenario({
      game: 'nlhe',
      seats: [0, 1, 2, 3, 4, 5],
      button: 0,
      holes: { 0: 'Ac Qd', 1: '7h 2c', 2: '9s 3c', 3: 'Kd 5s', 4: 'Jh 4c', 5: 'Tc 8d' },
      script: [
        [3, 'call'],
        [4, 'call'],
        [5, 'call'],
      ],
    });
  const jamTo = (sc: ReturnType<typeof spot>) => {
    const l = legalActions(sc.pub, 0);
    return l.aggressive!.maxTo;
  };
  const adviceFor = (sty: BotStyleId) => {
    const sc = spot();
    const req = adviceReq(sc.pub, {
      styles: { 1: sty, 2: sty, 3: sty, 4: sty, 5: sty },
      seed: 3,
      maxMs: 800,
    });
    req.candidates = [
      { seat: 0, type: 'fold' },
      { seat: 0, type: 'call' },
      { seat: 0, type: 'raise', to: jamTo(sc) },
    ];
    return runJob(req);
  };
  it('station limpers: the jam is best by a wide margin and the EV is plausible', () => {
    const adv = adviceFor('station');
    const jam = adv.options.find((o) => o.option.type === 'raise')!;
    expect(jam.tier).toBe('best');
    expect(jam.ev.value).toBeGreaterThan(3);
    expect(jam.ev.value).toBeLessThan(12);
    for (const o of adv.options.filter((x) => x.option.type !== 'raise'))
      expect(['costly', 'blunder']).toContain(o.tier);
    // EV is relative to the decision point: folding is exactly 0
    expect(adv.options.find((o) => o.option.type === 'fold')!.ev.value).toBe(0);
  });
  it('tight limpers: the jam is not worth more than a few big blinds', () => {
    const jam = adviceFor('tag').options.find((o) => o.option.type === 'raise')!;
    expect(jam.ev.value).toBeLessThan(6);
  });
});

import { describe, expect, it, vi } from 'vitest';
import type { Advice } from '../math/types';
import type { EvClient } from '../worker/protocol';
import type { SceneConfig } from '../scene';
import { createEvClient } from '../worker';
import { TableController } from './controller';
import type { ControllerInit } from './controller';
import { START_BANKROLL, memoryHost } from './host';
import type { SimSettings } from './types';
import { DEFAULT_SIM_SETTINGS } from './types';

/** Manual clock and timer queue: nothing in the controller depends on real time. */
function clock() {
  let t = 0;
  const q: { at: number; fn: () => void; id: number }[] = [];
  let n = 0;
  return {
    now: () => t,
    timers: {
      set: (fn: () => void, ms: number) => {
        q.push({ at: t + ms, fn, id: ++n });
        return n;
      },
      clear: (h: unknown) => {
        const i = q.findIndex((x) => x.id === h);
        if (i >= 0) q.splice(i, 1);
      },
    },
    advance(ms: number) {
      const end = t + ms;
      for (;;) {
        q.sort((a, b) => a.at - b.at);
        const next = q[0];
        if (!next || next.at > end) break;
        q.shift();
        t = next.at;
        next.fn();
      }
      t = end;
    },
  };
}

/** An advice client that never answers (the estimate "is still computing"). */
const silentEv: EvClient = {
  mode: 'inthread',
  run: () => new Promise(() => undefined),
  dispose: () => undefined,
};

const settings = (over: Partial<SimSettings> = {}): SimSettings => ({
  ...DEFAULT_SIM_SETTINGS,
  adviceMode: 'never',
  confirmOn: 'never',
  pacing: 'instant',
  reduceMotion: true,
  ...over,
});

function make(over: Partial<SimSettings> = {}, init: Partial<ControllerInit> = {}) {
  const host = memoryHost({ ev: silentEv });
  const c = clock();
  const ctl = new TableController({
    settings: settings(over),
    host,
    now: c.now,
    timers: c.timers,
    ...init,
  });
  const sub = ctl.subscribe(() => undefined);
  void sub;
  ctl.start();
  return { ctl, host, c };
}

/** Plays the current hand: the hero calls or checks, folding to anything over a bet if `fold`. */
function playHand(ctl: TableController, fold = false, shove = false): void {
  for (let i = 0; i < 200 && ctl.driver.handInProgress; i++) {
    if (ctl.driver.heroTurn) {
      const l = ctl.driver.legal()!;
      if (shove && l.aggressive) ctl.act(l.aggressive.type, l.aggressive.maxTo);
      else ctl.act(l.canCheck ? 'check' : fold ? 'fold' : 'call');
    } else ctl.pump();
  }
  expect(ctl.driver.handInProgress).toBe(false);
}

const tierScene = {
  id: 't-tier',
  version: 1,
  game: 'nlhe',
  seats: [
    { seat: 0, kind: 'hero' },
    { seat: 1, kind: 'bot', style: 'rock' },
    { seat: 2, kind: 'bot', style: 'tag' },
  ],
  button: 0,
  adviceMode: 'before',
  prelude: [
    { seat: 0, type: 'raise', to: 250 },
    { seat: 1, type: 'fold' },
    { seat: 2, type: 'call' },
    { seat: 2, type: 'check' },
    { seat: 0, type: 'check' },
  ],
  steps: [
    {
      id: 'turn',
      text: 'Turn.',
      deals: [{ hole: { 0: ['Ah', '6h'], 2: ['Ks', 'Qd'] }, board: ['Kh', '9h', '2c', '4s'] }],
      script: [{ seat: 2, type: 'bet', to: 550 }],
      allowedActions: ['fold', 'call', 'raise'],
      completeWhen: { action: { type: 'fold', tierAtLeast: 'blunder' } },
    },
  ],
} as unknown as SceneConfig;

describe('TableController: table creation', () => {
  it('saves the table at once, so a visit without a Deal cannot burn the buy-in', () => {
    const { ctl, host } = make();
    expect(host.loadTable()).not.toBeNull();
    expect(host.bankroll('nlhe') + ctl.heroStack).toBe(START_BANKROLL);
    // a second visit resumes it instead of debiting again
    const again = new TableController({ settings: settings(), host });
    expect(host.bankroll('nlhe') + again.heroStack).toBe(START_BANKROLL);
    expect(host.bankroll('nlhe')).toBe(START_BANKROLL - ctl.buyIn);
  });

  it('a spot table (?seed=) neither debits, saves nor writes history', () => {
    const host = memoryHost();
    const ctl = new TableController({ settings: settings(), host, options: { seed: 7 } });
    ctl.start();
    ctl.next();
    playHand(ctl);
    expect(host.bankroll('nlhe')).toBe(START_BANKROLL);
    expect(host.loadTable()).toBeNull();
    expect(host.history()).toHaveLength(0);
  });
});

describe('TableController: advice not ready', () => {
  it('a tap before the estimate settles commits after the wait with no verdict', () => {
    const { ctl, c } = make({ adviceMode: 'before', confirmOn: 'costly' });
    ctl.next();
    for (let i = 0; i < 50 && !ctl.driver.heroTurn; i++) ctl.pump();
    expect(ctl.driver.heroTurn).toBe(true);
    const before = ctl.driver.hand!.actions.length;
    ctl.act('fold');
    expect(ctl.pending).not.toBeNull();
    expect(ctl.driver.hand!.actions.length).toBe(before);
    c.advance(1700);
    expect(ctl.pending).toBeNull();
    expect(ctl.notReady).toBe(1);
    expect(ctl.driver.verdicts).toHaveLength(0);
  });
});

describe('TableController: chips', () => {
  it('a top-up survives the next deal', () => {
    const { ctl, host } = make();
    ctl.next();
    playHand(ctl, true);
    // lose a little, then top up to a full buy-in
    const short = ctl.heroStack < ctl.buyIn;
    ctl.topUp();
    if (short) expect(ctl.heroStack).toBe(ctl.buyIn);
    const stack = ctl.heroStack;
    ctl.next();
    const start = ctl.driver.record()!.startStacks[0];
    expect(start).toBe(stack);
    expect(host.bankroll('nlhe') + ctl.driver.heroTotal).toBe(
      START_BANKROLL + host.stats('nlhe').netCents,
    );
  });

  it('a top-up or rebuy survives a reload between hands', () => {
    const { ctl, host } = make();
    ctl.next();
    playHand(ctl, true);
    ctl.topUp();
    const topped = ctl.heroStack;
    const back = new TableController({ settings: settings(), host });
    expect(back.heroStack).toBe(topped);
    expect(host.bankroll('nlhe') + back.driver.heroTotal).toBe(
      START_BANKROLL + host.stats('nlhe').netCents,
    );
  });

  it('bust, rebuy and reset', () => {
    const { ctl, host } = make();
    host.setBankroll('nlhe', 0);
    ctl.bankroll = 0;
    // an unfunded hero cannot be dealt in and nothing throws
    ctl.driver.topUp(0);
    expect(() => ctl.next()).not.toThrow();
    ctl.resetBankroll();
    expect(host.stats('nlhe').resets).toBe(1);
    expect(host.bankroll('nlhe') + ctl.heroStack).toBe(START_BANKROLL);
    expect(() => {
      ctl.next();
      playHand(ctl);
    }).not.toThrow();
  });

  /** Plays `hands` hands with random top-ups, rebuys, resets and reloads; returns the first broken invariant. */
  function conservation(
    seed: number,
    hands = 20,
  ): { fail: string | null; resets: number; rebuys: number; topUps: number } {
    const count = { resets: 0, rebuys: 0, topUps: 0 };
    let r = seed * 2654435761 + 1;
    const rnd = () => (r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    let s2 = seed + 1;
    const newSeed = () => (s2 = (s2 * 1664525 + 1013904223) >>> 0);
    const host = memoryHost({ ev: silentEv });
    // About two buy-ins, so shoving hands bust the hero within a few hands
    const START = 25000;
    host.setBankroll('nlhe', START);
    const mk = () => {
      const c = new TableController({ settings: settings(), host, newSeed });
      c.subscribe(() => undefined);
      c.start();
      return c;
    };
    let ctl = mk();
    let base = START;
    let netBase = 0; // a reset gives a fresh $1,000 and drops whatever dust was left on the table
    const check = (where: string): string | null => {
      const stats = host.stats('nlhe');
      const have = host.bankroll('nlhe') + ctl.driver.heroTotal;
      const want = base + stats.netCents - netBase;
      return have === want ? null : `seed ${seed} ${where}: ${have} != ${want}`;
    };
    for (let h = 0; h < hands; h++) {
      if (ctl.needsRebuy) {
        if (ctl.busted) {
          ctl.resetBankroll();
          count.resets++;
          base = START_BANKROLL;
          netBase = host.stats('nlhe').netCents;
        } else {
          ctl.rebuy();
          count.rebuys++;
        }
      } else if (rnd() < 0.4 && ctl.canTopUp) {
        ctl.topUp();
        count.topUps++;
      }
      let bad = check('after top-up/rebuy/reset');
      if (bad) return { fail: bad, ...count };
      if (rnd() < 0.3) ctl = mk(); // between hands, right after a top-up or rebuy
      bad = check('after reload');
      if (bad) return { fail: bad, ...count };
      ctl.next();
      if (!ctl.driver.handInProgress) continue;
      if (rnd() < 0.2) ctl = mk(); // mid-hand
      playHand(ctl, rnd() < 0.5, rnd() < 0.5);
      if (rnd() < 0.3) ctl = mk(); // hand finished, not yet dealt again
      bad = check('after hand');
      if (bad) return { fail: bad, ...count };
    }
    return { fail: null, ...count };
  }

  it('a reset saves its new table: a reload afterwards keeps the buy-in (regression)', () => {
    const { ctl, host } = make();
    ctl.next();
    playHand(ctl);
    ctl.resetBankroll();
    expect(host.bankroll('nlhe') + ctl.heroStack).toBe(START_BANKROLL);
    const back = new TableController({ settings: settings(), host });
    expect(host.bankroll('nlhe') + back.heroStack).toBe(START_BANKROLL);
  });

  it('bankroll plus the hero stack follows the results exactly, over many seeds', () => {
    const bad: string[] = [];
    const total = { resets: 0, rebuys: 0, topUps: 0 };
    for (let seed = 0; seed < 40; seed++) {
      const r = conservation(seed);
      if (r.fail) bad.push(r.fail);
      total.resets += r.resets;
      total.rebuys += r.rebuys;
      total.topUps += r.topUps;
    }
    expect(bad).toEqual([]);
    // the property must provably exercise every chip path
    expect(total.resets).toBeGreaterThan(0);
    expect(total.rebuys).toBeGreaterThan(0);
    expect(total.topUps).toBeGreaterThan(0);
  }, 60000);
});

describe('TableController: confirm tiers', () => {
  it('asks again under confirm "all" even before any advice', () => {
    const { ctl } = make({ adviceMode: 'before', confirmOn: 'all' });
    ctl.next();
    for (let i = 0; i < 50 && !ctl.driver.heroTurn; i++) ctl.pump();
    ctl.act('fold');
    expect(ctl.sheet?.mode).toBe('confirm');
    ctl.cancel();
    expect(ctl.sheet).toBeNull();
    expect(ctl.driver.heroTurn).toBe(true);
  });

  it('never asks when confirm is off and advice is hidden', () => {
    const { ctl } = make({ adviceMode: 'never', confirmOn: 'never' });
    ctl.next();
    for (let i = 0; i < 50 && !ctl.driver.heroTurn; i++) ctl.pump();
    ctl.act('fold');
    expect(ctl.sheet).toBeNull();
    expect(ctl.driver.heroTurn).toBe(false);
  });
});

describe('TableController: advice types', () => {
  it('Advice is the real type (compile-time guard for the silent client)', () => {
    const none: Advice | null = null;
    expect(none).toBeNull();
  });
});

describe('TableController: advice job errors', () => {
  it('a tier-judging step stops waiting when the advice job fails, and records not-ready', () => {
    const c = clock();
    const failing: EvClient = {
      mode: 'inthread',
      dispose: () => undefined,
      run: () => Promise.reject(new Error('boom')),
    };
    const ctl = new TableController({
      scene: tierScene,
      settings: settings({ adviceMode: 'before', confirmOn: 'never' }),
      host: memoryHost({ ev: failing }),
      now: c.now,
      timers: c.timers,
    });
    ctl.subscribe(() => undefined);
    ctl.start();
    for (let i = 0; i < 50 && !ctl.driver.heroTurn; i++) ctl.pump();
    ctl.act('fold');
    return vi.waitFor(() => {
      c.advance(100);
      expect(ctl.pending).toBeNull();
      expect(ctl.notReady).toBe(1);
      // the tier condition counts as passed (it can never be judged), and the step says so
      expect(ctl.driver.runner?.runtime.done).toBe(true);
      expect(ctl.toasts.some((t) => /Advice isn't available/.test(t.text))).toBe(true);
    });
  });
});

describe('TableController: scene steps that judge the tier', () => {
  const scene = tierScene;

  it('waits for slow advice past the 1.5 s deadline, then completes', async () => {
    const real = createEvClient({ mode: 'inthread' });
    const c = clock();
    // every advice job answers 6 s (fake time) after it is asked
    const slow: EvClient = {
      mode: 'inthread',
      dispose: () => undefined,
      run: (kind, req, opts) =>
        new Promise((resolve, reject) => {
          c.timers.set(() => {
            real.run(kind, req, opts).then(resolve, reject);
          }, 6000);
        }) as never,
    };
    const events: string[] = [];
    const ctl = new TableController({
      scene,
      settings: settings({ adviceMode: 'before', confirmOn: 'never' }),
      host: memoryHost({ ev: slow }),
      now: c.now,
      timers: c.timers,
      onEvent: (e) => events.push(e.type),
    });
    ctl.subscribe(() => undefined);
    ctl.start();
    for (let i = 0; i < 50 && !ctl.driver.heroTurn; i++) ctl.pump();
    expect(ctl.driver.heroTurn).toBe(true);
    expect(ctl.driver.needsTier).toBe(true);
    ctl.act('fold');
    expect(ctl.pending).not.toBeNull();
    c.advance(3000); // past the 1.5 s deadline, the estimate is not here yet
    expect(ctl.pending).not.toBeNull();
    expect(ctl.driver.heroTurn).toBe(true);
    c.advance(4000); // the job starts at 6 s
    await vi.waitFor(
      () => {
        c.advance(200);
        expect(ctl.pending).toBeNull();
      },
      { timeout: 20000 },
    );
    expect(ctl.notReady).toBe(0);
    expect(events).toContain('scene-completed');
  }, 30000);
});

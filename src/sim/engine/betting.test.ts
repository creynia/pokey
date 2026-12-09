import { describe, expect, it } from 'vitest';
import { applyAction, legalActions, presetTo, sizePresets, validateAction } from './betting';
import { parseCards } from './cards';
import { publicView } from './table';
import { deal, play, toAction } from './__tests__/helpers';
import type { HandState } from './types';

// 6 players, 0.5/1, stacks $100 (10000). Button seat 3: SB seat 4, BB seat 5, UTG seat 0.
const six = (game: 'nlhe' | 'plo4' = 'nlhe'): HandState =>
  deal(game, { 0: 10000, 1: 10000, 2: 10000, 3: 10000, 4: 10000, 5: 10000 }, 3);

describe('blinds and order', () => {
  it('posts blinds and starts left of the big blind', () => {
    const h = six();
    expect([h.sb, h.bb, h.round.toAct]).toEqual([4, 5, 0]);
    expect(h.players.find((p) => p.seat === 4)!.committedStreet).toBe(50);
    expect(h.round.currentBet).toBe(100);
  });
  it('heads-up: the button posts the small blind and acts first preflop, last after', () => {
    const h = deal('nlhe', { 1: 10000, 4: 10000 }, 1);
    expect([h.sb, h.bb, h.round.toAct]).toEqual([1, 4, 1]);
    const f = play(h, 'c x');
    expect(f.phase).toBe('flop');
    expect(f.round.toAct).toBe(4); // big blind acts first postflop
  });
  it('a short big blind posts all-in; the bet to match is still the full blind', () => {
    const h = deal('nlhe', { 0: 10000, 1: 10000, 2: 30 }, 0);
    // button 0, sb 1, bb 2 (short, posts 30)
    expect(h.players.find((p) => p.seat === 2)!.status).toBe('all-in');
    expect(h.round.currentBet).toBe(100);
    expect(h.round.lastFullRaise).toBe(100);
  });
});

describe('sizes', () => {
  it('NL: min raise is to 2bb, max is all-in', () => {
    const l = legalActions(six(), 0);
    expect(l.aggressive).toMatchObject({ type: 'raise', minTo: 200, maxTo: 10000, allInTo: 10000 });
    expect(l.toCall).toBe(100);
    expect(l.canFold).toBe(true);
    expect(l.canCheck).toBe(false);
  });
  it('PL: UTG pot-open is 3.5 bb, the button re-pot is 12 bb (pinned)', () => {
    const h = six('plo4');
    expect(legalActions(h, 0).aggressive!.maxTo).toBe(350);
    const h2 = play(h, 'r350 f f');
    expect(h2.round.toAct).toBe(3);
    expect(legalActions(h2, 3).aggressive!.maxTo).toBe(1200);
  });
  it('PL: a pot-size raise of a 5 bet into 10 is to 25 (pinned)', () => {
    // heads-up postflop: pot 10, bet 5 -> raise to 5 + (10 + 5 + 5)... pot after call is 20, raise 20 -> 25
    const h0 = deal('plo4', { 0: 10000, 1: 10000 }, 0);
    // limp-check to the flop with a 500-chip pot: SB raise to 250, BB call -> pot 500
    const h = play(h0, 'r250 c');
    expect(h.round.street).toBe('flop');
    const h2 = play(h, 'b250');
    const l = legalActions(h2, 0);
    // pot 500 + bet 250 + call 250 = 1000 -> raise to 250 + 1000 = 1250
    expect(l.aggressive!.potTo).toBe(1250);
  });
  it('postflop opening bet minimum is one big blind', () => {
    const h = play(deal('nlhe', { 0: 10000, 1: 10000 }, 0), 'c x');
    expect(legalActions(h, 1).aggressive).toMatchObject({ type: 'bet', minTo: 100 });
  });
  it('incomplete all-in raises: the pinned reopening example', () => {
    // blinds 50/100; flop heads: A bets 1000, B all-in 1500 (incomplete), C all-in 2200 (incomplete)
    let h = deal('nlhe', { 0: 20000, 1: 1600, 2: 2300, 3: 20000 }, 3, {
      hole: { 0: ['As', 'Ad'], 1: ['Ks', 'Kd'], 2: ['Qs', 'Qd'], 3: ['Js', 'Jd'] },
      board: ['2c', '7d', '9h', '3s', '4d'],
    });
    // button 3: sb 0, bb 1; seat 2 limps, seat 3 limps, seat 0 completes, seat 1 checks
    h = play(h, 'c c c x');
    expect(h.round.street).toBe('flop');
    expect(h.round.toAct).toBe(0);
    h = play(h, 'b1000');
    expect(legalActions(h, 1).aggressive).toMatchObject({ minTo: 1500, maxTo: 1500 }); // capped by the stack
    h = play(h, 'a'); // seat 1 all-in to 1500 (incomplete: a full raise needs 2000)
    expect(h.actions[h.actions.length - 1]!.incomplete).toBe(true);
    expect(h.round.lastFullRaise).toBe(1000);
    h = play(h, 'a'); // seat 2 all-in to 2200 (incomplete over 1500)
    h = play(h, 'c'); // seat 3 calls 2200
    expect(h.round.toAct).toBe(0);
    const la = legalActions(h, 0);
    expect(la.toCall).toBe(1200);
    expect(la.aggressive!.minTo).toBe(3200); // reopened by the cumulative 1200 >= 1000
    // had seat 2 not raised, seat 0 would face 500 < 1000 and could only call or fold
  });
  it('an incomplete raise alone does not reopen the betting', () => {
    let h = deal('nlhe', { 0: 20000, 1: 1600, 2: 20000 }, 2);
    h = play(h, 'c c x');
    h = play(h, 'b1000 a'); // seat 0 bets 1000, seat 1 all-in 1500 (+500 < 1000)
    // seat 2 to act first: it has not acted so it may raise
    expect(h.round.toAct).toBe(2);
    h = play(h, 'c');
    expect(h.round.toAct).toBe(0);
    const la = legalActions(h, 0);
    expect(la.toCall).toBe(500);
    expect(la.aggressive).toBeNull();
    expect(validateAction(h, toAction(h, 0, 'r2000'))).toMatchObject({
      ok: false,
      code: 'betting-closed',
    });
  });
  it('presets snap down to the 5 cent unit and clamp to the legal range (R1, R3)', () => {
    const h = six();
    // pot 150, toCall 100, base 250; third: 100 + floor(250/3)=83 -> 183 -> snapped 180, below min 200 -> 200
    expect(presetTo(h, 0, 'third')).toBe(200);
    expect(presetTo(h, 0, 'half')).toBe(225);
    expect(presetTo(h, 0, 'two-thirds')).toBe(265);
    expect(presetTo(h, 0, 'pot')).toBe(350);
    expect(presetTo(h, 0, 'all-in')).toBe(10000);
    const nl = sizePresets(h, 0).map((x) => x.preset);
    expect(nl).toContain('all-in');
    expect(sizePresets(six('plo4'), 0).map((x) => x.preset)).not.toContain('all-in');
    for (const x of sizePresets(h, 0)) expect(x.to % 5).toBe(0);
  });
});

describe('validation', () => {
  const h = six();
  it('rejects with codes and plain messages', () => {
    const code = (a: Parameters<typeof validateAction>[1]): string | true => {
      const v = validateAction(h, a);
      return v.ok ? true : v.code;
    };
    expect(code({ seat: 1, type: 'fold' })).toBe('not-your-turn');
    expect(code({ seat: 0, type: 'check' })).toBe('cannot-check');
    expect(code({ seat: 0, type: 'bet', to: 300 })).toBe('bet-when-facing-bet');
    expect(code({ seat: 0, type: 'raise' })).toBe('missing-amount');
    expect(code({ seat: 0, type: 'raise', to: 150 })).toBe('below-minimum');
    expect(code({ seat: 0, type: 'raise', to: 20000 })).toBe('above-maximum');
    expect(code({ seat: 0, type: 'raise', to: 303 })).toBe('not-multiple-of-unit');
    expect(code({ seat: 0, type: 'raise', to: 300 })).toBe(true);
    const v = validateAction(h, { seat: 0, type: 'raise', to: 150 });
    expect(!v.ok && v.message).toContain('$2');
  });
  it('folding for free and calling nothing are rejected', () => {
    const f = play(deal('nlhe', { 0: 10000, 1: 10000 }, 0), 'c x');
    expect(validateAction(f, { seat: 1, type: 'fold' })).toMatchObject({
      code: 'cannot-fold-free',
    });
    expect(validateAction(f, { seat: 1, type: 'call' })).toMatchObject({ code: 'nothing-to-call' });
    expect(validateAction(f, { seat: 1, type: 'raise', to: 300 })).toMatchObject({
      code: 'raise-without-bet',
    });
    expect(validateAction(f, { seat: 9 as 0, type: 'check' })).toMatchObject({
      code: 'not-your-turn',
    });
  });
  it('rejects after the hand ends', () => {
    const done = play(six(), 'f f f f f');
    expect(done.phase).toBe('complete');
    expect(validateAction(done, { seat: 5, type: 'check' })).toMatchObject({
      code: 'hand-complete',
    });
    expect(() => applyAction(done, { seat: 5, type: 'check' })).toThrow();
  });
});

describe('publicView', () => {
  it('has no hole cards or runout, and the read-only queries never touch them', () => {
    const h = six('plo4');
    const pv = publicView(h, 0);
    expect(pv.viewerHole).toEqual(h.players.find((p) => p.seat === 0)!.hole);
    expect('runout' in pv).toBe(false);
    for (const p of pv.players) expect('hole' in p).toBe(false);
    // A proxy that throws on `hole` / `runout` proves the queries never read them.
    const guard = <T extends object>(o: T): T =>
      new Proxy(o, {
        get(t, k, r) {
          if (k === 'hole' || k === 'runout') throw new Error(`read ${String(k)}`);
          return Reflect.get(t, k, r) as unknown;
        },
      });
    const g = { ...pv, players: pv.players.map((p) => guard(p)) };
    for (const seat of [0, 1, 2, 3, 4, 5] as const) {
      expect(legalActions(g, seat)).toEqual(legalActions(h, seat));
    }
    expect(presetTo(g, 0, 'half')).toBe(presetTo(h, 0, 'half'));
    expect(sizePresets(g, 0)).toEqual(sizePresets(h, 0));
    expect(validateAction(g, { seat: 0, type: 'call' })).toEqual({ ok: true });
  });
  it('board shows only the revealed cards', () => {
    const h = play(six(), 'c c c c c x');
    expect(h.board).toHaveLength(3);
    expect(parseCards('As').length).toBe(1);
  });
});

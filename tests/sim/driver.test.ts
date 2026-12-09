import { describe, expect, it } from 'vitest';
import { TableDriver, sceneTable } from '../../src/sim/scene';
import type { DriverSnapshot, SceneConfig } from '../../src/sim/scene';
import { STAKES } from '../../src/sim/engine';
import type { TableConfig } from '../../src/sim/engine/types';

const freeConfig = (game: 'nlhe' | 'plo8' = 'nlhe'): TableConfig => ({
  game,
  stakes: STAKES['0.5/1'],
  chipUnit: 5,
  botTopUpTo: 10000,
  seats: [0, 1, 2, 3, 4, 5].map((seat) => ({
    seat: seat as 0,
    kind: seat === 0 ? ('hero' as const) : ('bot' as const),
    name: seat === 0 ? 'You' : `Bot${seat}`,
    style: seat === 0 ? null : (['rock', 'station', 'tag', 'lag', 'maniac'][seat - 1] as string),
  })),
});

/** Plays the hero as a calling station for n hands. */
function play(d: TableDriver, hands: number): void {
  d.start();
  for (let h = 0; h < hands; h++) {
    for (let g = 0; g < 400 && d.handInProgress; g++) {
      if (d.tick()) continue;
      const l = d.legal()!;
      d.heroAct(l.canCheck ? { type: 'check' } : { type: 'call' });
    }
    expect(d.handInProgress).toBe(false);
    d.nextHand();
  }
}

describe('TableDriver', () => {
  it('is deterministic from the seed', () => {
    const a = new TableDriver({ config: freeConfig(), seed: 7 });
    const b = new TableDriver({ config: freeConfig(), seed: 7 });
    play(a, 8);
    play(b, 8);
    expect(a.record()!.actions).toBe(b.record()!.actions);
    expect(a.table.stacks).toEqual(b.table.stacks);
  });
  it('resumes mid-hand to the same state and the same bot choices', () => {
    for (const game of ['nlhe', 'plo8'] as const) {
      const live = new TableDriver({ config: freeConfig(game), seed: 21 });
      live.start();
      // advance until the hero's turn on the flop (or the hand ends)
      for (let g = 0; g < 100 && live.handInProgress; g++) {
        if (live.tick()) continue;
        const l = live.legal()!;
        live.heroAct(l.canCheck ? { type: 'check' } : { type: 'call' });
        if (live.hand!.phase !== 'preflop') break;
      }
      const snap = JSON.parse(JSON.stringify(live.snapshot())) as DriverSnapshot;
      const back = new TableDriver({ config: freeConfig(game), seed: 21, resume: snap });
      expect(back.record()!.actions).toBe(live.record()!.actions);
      expect(back.toAct).toBe(live.toAct);
      // continue both: identical futures
      for (const d of [live, back]) {
        for (let g = 0; g < 400 && d.handInProgress; g++) {
          if (d.tick()) continue;
          const l = d.legal()!;
          d.heroAct(l.canCheck ? { type: 'check' } : { type: 'call' });
        }
      }
      expect(back.record()!.actions).toBe(live.record()!.actions);
      expect(back.table.stacks).toEqual(live.table.stacks);
    }
  });
  it('keeps chips: the stacks always sum to the buy-ins plus top-ups', () => {
    const d = new TableDriver({ config: freeConfig(), seed: 3 });
    play(d, 20);
    const hand = d.hand!;
    const total = hand.players.reduce((s, p) => s + p.stack, 0);
    expect(total).toBe(hand.players.reduce((s, p) => s + p.startStack, 0));
  });
  it('a scene replaces the script at step start and deals hand 2 on Next hand', () => {
    const scene = {
      id: 'x',
      version: 1,
      game: 'nlhe',
      seats: [
        { seat: 0, kind: 'hero' },
        { seat: 3, kind: 'bot', style: 'tag' },
      ],
      button: 0,
      steps: [
        {
          id: 'a',
          text: 'a',
          deals: [{ hole: { 0: ['As', 'Ad'] } }],
          completeWhen: { street: 'complete' },
        },
        {
          id: 'b',
          text: 'b',
          deals: [{ hole: { 0: ['Kc', 'Kd'] } }],
          completeWhen: { street: 'complete' },
        },
      ],
    } as unknown as SceneConfig;
    const { config, stacks } = sceneTable(scene);
    const d = new TableDriver({ config, seed: 1, scene, stacks });
    d.start();
    const first = d.hand!.players.find((p) => p.seat === 0)!.hole;
    expect(first.length).toBe(2);
    for (let g = 0; g < 400 && d.handInProgress; g++) {
      if (d.tick()) continue;
      const l = d.legal()!;
      d.heroAct(l.canCheck ? { type: 'check' } : { type: 'call' });
    }
    expect(d.step?.id).toBe('b');
    d.nextHand();
    expect(d.hand!.handNo).toBe(2);
    expect(d.hand!.button).not.toBe(0);
  });
});

describe('TableDriver: top-ups across a reload', () => {
  it('chips added between hands survive snapshot, resume and the next deal', () => {
    const d = new TableDriver({ config: freeConfig(), seed: 9, stacks: { 0: 10000 } });
    play(d, 1);
    const topTo = (d.heroStack % 10000) + 1000 > 10000 ? 10000 : d.heroStack + 1000;
    expect(d.topUp(topTo)).toBe(true);
    const snap = d.snapshot();
    const back = new TableDriver({
      config: freeConfig(),
      seed: 9,
      resume: JSON.parse(JSON.stringify(snap)) as DriverSnapshot,
    });
    expect(back.heroStack).toBe(topTo);
    back.nextHand();
    expect(back.record()!.startStacks[0]).toBe(topTo);
  });
});

import { describe, expect, it } from 'vitest';
import { createTable, publicView, startHand } from '../engine';
import type { HandState, SeatIndex } from '../engine/types';
import { tableConfig } from './testkit';
import { policyFor } from './policy';
import { topPercent, omahaScore } from './omahaScore';
import { parseCards } from '../engine';
import { classifyFull } from './classify';
import type { BotStyleId } from './types';

function utgDist(style: BotStyleId, hole: string) {
  const t = createTable(tableConfig('nlhe', Array(6).fill(style) as BotStyleId[]), 1);
  const probe = startHand(t).table.hand!;
  const utg = probe.round.toAct as SeatIndex;
  const forced = { hole: { [utg]: hole.match(/../g)! } } as never;
  const hand: HandState = startHand(t, { forced }).table.hand!;
  const view = { game: 'nlhe' as const, hand: publicView(hand, utg), seat: utg, style };
  return policyFor(style)(view, hand.players.find((p) => p.seat === utg)!.hole);
}

describe('golden preflop spots', () => {
  it('TAG opens AA from UTG to 2.5bb and folds 72o', () => {
    const aa = utgDist('tag', 'AsAh');
    expect(aa.options).toEqual([{ type: 'raise', to: 250, p: 1 }]);
    const junk = utgDist('tag', '7c2d');
    expect(junk.options).toEqual([{ type: 'fold', p: 1 }]);
  });
  it('the rock folds KJo from UTG where the TAG opens it; the station limps what the TAG folds', () => {
    expect(utgDist('tag', 'KsJd').options[0]!.type).toBe('raise');
    expect(utgDist('rock', 'KsJd').options).toEqual([{ type: 'fold', p: 1 }]);
    expect(utgDist('tag', '8c4d').options).toEqual([{ type: 'fold', p: 1 }]);
    expect(utgDist('station', '8c4d').options.some((o) => o.type === 'call')).toBe(false);
    expect(utgDist('station', '7h6h').options.some((o) => o.type === 'call')).toBe(true);
  });
});

describe('Omaha score and classification', () => {
  it('double-suited rundowns rank above rainbow junk; the percentile is monotone', () => {
    const good = parseCards('AhKhQsJs');
    const junk = parseCards('2c7d9hKs');
    expect(omahaScore(good, false)).toBeGreaterThan(omahaScore(junk, false));
    expect(topPercent('plo4', good)).toBeLessThan(topPercent('plo4', junk));
    expect(topPercent('plo4', good)).toBeLessThan(10);
  });
  it('classifies the nuts and a made flush draw sensibly', () => {
    const nuts = classifyFull('nlhe', parseCards('AsKs'), parseCards('QsJsTs'));
    expect(nuts.made).toBe('nutted');
    const fd = classifyFull('nlhe', parseCards('AsKs'), parseCards('Qs7s2c'));
    expect(['normal', 'big']).toContain(fd.draw);
    expect(fd.drawEq).toBeGreaterThan(0.3);
    const air = classifyFull('nlhe', parseCards('7c2d'), parseCards('AsKsQh'));
    expect(air.made).toBe('weak');
  });
  it('hi-lo: the nut low is recognised', () => {
    const c = classifyFull('plo8', parseCards('Ah2dKcQs'), parseCards('3s5h8c'));
    expect(c.low).toBe('nut');
    expect(c.lowPossible).toBe(true);
  });
});

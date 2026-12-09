// Style statistics from simulated all-bot hands (used by tests and by tuning).
import type { GameId } from '../engine/types';
import { playBots } from './testkit';
import type { BotStyleId } from './types';

export interface StyleStats {
  hands: number;
  vpip: number;
  pfr: number;
  /** share of postflop decisions facing a bet that fold */
  foldToBet: number;
  /** share of postflop decisions that bet or raise */
  aggression: number;
}

export function measure(game: GameId, styles: readonly BotStyleId[], seed: number, hands: number) {
  const acc = new Map<
    BotStyleId,
    {
      dec: number;
      vol: number;
      raise: number;
      fb: number;
      fbFold: number;
      post: number;
      postAgg: number;
    }
  >();
  const get = (s: BotStyleId) => {
    let a = acc.get(s);
    if (!a) acc.set(s, (a = { dec: 0, vol: 0, raise: 0, fb: 0, fbFold: 0, post: 0, postAgg: 0 }));
    return a;
  };
  const seenPre = new Set<string>();
  playBots(game, styles, seed, hands, (d) => {
    const a = get(d.style);
    const agg = d.action.type === 'bet' || d.action.type === 'raise';
    if (d.hand.phase === 'preflop') {
      const key = `${d.hand.handNo}:${d.seat}`;
      if (!seenPre.has(key)) {
        seenPre.add(key);
        a.dec++;
      }
      // voluntary = call (not a free check) or raise
      if (d.action.type === 'call' || agg) {
        if (!seenPre.has(`v${key}`)) {
          seenPre.add(`v${key}`);
          a.vol++;
        }
      }
      if (agg && !seenPre.has(`r${key}`)) {
        seenPre.add(`r${key}`);
        a.raise++;
      }
    } else {
      a.post++;
      if (agg) a.postAgg++;
      if (d.action.type === 'fold' || d.action.type === 'call' || agg) {
        const facing = d.dist.options.some((o) => o.type === 'fold');
        if (facing) {
          a.fb++;
          if (d.action.type === 'fold') a.fbFold++;
        }
      }
    }
  });
  const out = new Map<BotStyleId, StyleStats>();
  for (const [s, a] of acc)
    out.set(s, {
      hands: a.dec,
      vpip: a.vol / a.dec,
      pfr: a.raise / a.dec,
      foldToBet: a.fb ? a.fbFold / a.fb : 0,
      aggression: a.post ? a.postAgg / a.post : 0,
    });
  return out;
}

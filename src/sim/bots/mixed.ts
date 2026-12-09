import { nextU32, seedRng } from '../engine/rng';
import type { BotStyleId, BotsApi } from './types';

/** Weights of the seeded mixed table (simulator 4.4): tag 30, station 25, rock 20, lag 15, maniac 10. */
const MIX: readonly (readonly [BotStyleId, number])[] = [
  ['tag', 30],
  ['station', 25],
  ['rock', 20],
  ['lag', 15],
  ['maniac', 10],
];

export const mixedTable: BotsApi['mixedTable'] = (seed, seats) => {
  let rng = seedRng(seed ^ 0x5eed7ab1);
  const out: BotStyleId[] = [];
  for (let i = 0; i < seats; i++) {
    const [u, next] = nextU32(rng);
    rng = next;
    let x = (u / 4294967296) * 100;
    let pick: BotStyleId = 'tag';
    for (const [id, w] of MIX) {
      pick = id;
      if (x < w) break;
      x -= w;
    }
    out.push(pick);
  }
  return out;
};

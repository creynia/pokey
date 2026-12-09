import type { BotStyle, Position, PostflopParams } from '../types';
import { TAG_BB_VS_BTN, TAG_BTN_VS_OPEN, TAG_OPEN } from './tag';

const all = (s: string): Record<Position, string> => ({
  UTG: s,
  HJ: s,
  CO: s,
  BTN: s,
  SB: s,
  BB: s,
});

// ---- postflop base (TAG numbers, simulator 4.4); styles scale them ----
const clamp = (x: number): number => Math.min(0.95, Math.max(0, x));
function postflop(
  agg: number,
  loose: number,
  bluff: number,
  sizes: readonly number[],
): PostflopParams {
  const a = (x: number): number => clamp(x * agg);
  return {
    betWhenChecked: {
      nutted: a(0.75),
      strong: a(0.85),
      good: a(0.6),
      marginal: a(0.25),
      weak: clamp(a(0.1) * bluff),
      drawBig: a(0.6),
      drawNormal: a(0.4),
      drawSmall: a(0.15),
    },
    raiseVsBet: {
      nutted: a(0.6),
      strong: a(0.35),
      good: a(0.05),
      marginal: 0,
      weak: clamp(a(0.03) * bluff),
      drawBig: a(0.25),
    },
    callMaxR: {
      nutted: 1,
      strong: 0.5 * loose,
      good: 0.38 * loose,
      marginal: 0.25 * loose,
      weak: 0,
    },
    drawLooseness: loose,
    bluff,
    sizes,
  };
}

const tag: BotStyle = {
  id: 'tag',
  name: 'TAG',
  blurb: 'Tight and aggressive: plays a solid range and bets its good hands.',
  preflop: {
    open: { ...TAG_OPEN },
    facingRaise: {
      'bb-vs-btn': { ...TAG_BB_VS_BTN },
      'btn-vs-open': { ...TAG_BTN_VS_OPEN },
      'bb-vs-early': {
        threeBet: 'QQ+,AKs,AKo,A5s,A4s',
        call: '22-JJ,A9s-AQs,A3s-A2s,KTs+,Q9s+,J9s+,T8s+,97s+,86s+,76s,65s,54s,AJo-AQo,KQo',
      },
      'sb-vs-open': { threeBet: 'TT+,AQs+,AKo,A5s,A4s', call: '' },
    },
    fourBet: 'QQ+,AKs,AKo',
    callThreeBet: '77-JJ,AQs,AJs,KQs,AQo',
    ploOpenPct: { UTG: 15.24, HJ: 15.24, CO: 23.79, BTN: 45.15, SB: 23.79, BB: 12 },
    ploCallPct: 28,
    ploReraisePct: 6,
  },
  postflop: postflop(1, 1, 1, [1 / 3, 2 / 3, 1]),
};

const rock: BotStyle = {
  id: 'rock',
  name: 'Rock',
  blurb: 'Very tight: only plays premium hands and rarely bluffs.',
  preflop: {
    open: all('66+,ATs+,KQs,AQo+'),
    facingRaise: {
      'bb-vs-btn': { threeBet: 'QQ+,AKs,AKo', call: '66-JJ,AJs-AQs,KQs,AQo' },
      'btn-vs-open': { threeBet: 'QQ+,AKs,AKo', call: '77-JJ,AQs,AJs,KQs' },
      'bb-vs-early': { threeBet: 'QQ+,AKs,AKo', call: '77-JJ,AQs,KQs' },
      'sb-vs-open': { threeBet: 'QQ+,AKs,AKo', call: '' },
    },
    fourBet: 'KK+,AKs',
    callThreeBet: 'QQ,AKo',
    ploOpenPct: { UTG: 8, HJ: 8, CO: 8, BTN: 8, SB: 8, BB: 6 },
    ploCallPct: 12,
    ploReraisePct: 3,
  },
  postflop: postflop(0.7, 0.8, 0.2, [0.5, 2 / 3]),
};

const STATION_RANGE =
  '22+,A2s+,K2s+,Q4s+,J6s+,T6s+,96s+,85s+,75s+,64s+,54s,A2o+,K7o+,Q8o+,J8o+,T8o+,98o';
const station: BotStyle = {
  id: 'station',
  name: 'Calling Station',
  blurb: 'Loves to see flops and calls too much; rarely raises.',
  preflop: {
    // A station almost never raises first in: it limps (the `limp` table) and calls.
    open: all('QQ+,AKs,AKo'),
    limp: all(STATION_RANGE),
    facingRaise: {
      'bb-vs-btn': { threeBet: 'QQ+,AKs,AKo', call: STATION_RANGE },
      'btn-vs-open': { threeBet: 'QQ+,AKs,AKo', call: STATION_RANGE },
      'bb-vs-early': { threeBet: 'QQ+,AKs,AKo', call: STATION_RANGE },
      'sb-vs-open': { threeBet: 'QQ+,AKs,AKo', call: STATION_RANGE },
    },
    fourBet: 'KK+',
    callThreeBet: '22+,A2s+,KTs+,QTs+,JTs,AJo+,KQo',
    ploOpenPct: { UTG: 3, HJ: 3, CO: 3, BTN: 3, SB: 3, BB: 3 },
    ploCallPct: 50,
    ploReraisePct: 3,
  },
  // The station calls with almost anything: its thresholds are far above a pot-sized bet's 0.33.
  postflop: {
    ...postflop(0.3, 1.5, 0, [0.5]),
    callMaxR: { nutted: 1, strong: 1, good: 1, marginal: 0.8, weak: 0.4 },
  },
};

const LAG_BLUFFS = 'T9s:0.5,98s:0.5,87s:0.5,76s:0.5,65s:0.5,54s:0.5';
const lag: BotStyle = {
  id: 'lag',
  name: 'LAG',
  blurb: 'Loose and aggressive: plays many hands and applies pressure.',
  preflop: {
    open: {
      UTG: `${TAG_OPEN.UTG},K8s+,Q9s+,J8s+,T8s+,97s+,76s,65s,A9o,KTo,QJo`,
      HJ: `${TAG_OPEN.HJ},K6s+,Q8s+,J8s+,86s+,75s+,54s,A8o,K9o,Q9o,J9o,T9o`,
      CO: `${TAG_OPEN.CO},K3s+,Q5s+,J6s+,T6s+,96s+,85s+,64s+,53s+,A3o+,K8o+,Q8o+,J8o+,T8o+,98o`,
      BTN: `${TAG_OPEN.BTN},Q2s+,J4s+,T5s+,95s+,84s+,73s+,63s+,52s+,42s+,K5o+,Q6o+,J7o+,T7o+,97o+,86o+,76o`,
      SB: `${TAG_OPEN.SB},K2s+,Q4s+,J5s+,T6s+,95s+,85s+,74s+,64s+,53s+,A2o+,K6o+,Q7o+,J8o+,T8o+,98o,87o`,
      BB: '99+,ATs+,KQs,AQo+,A5s,A4s',
    },
    facingRaise: {
      'bb-vs-btn': {
        threeBet: `TT+,AJs+,KQs,A5s,A4s,AQo+,99:0.5,${LAG_BLUFFS}`,
        call: TAG_BB_VS_BTN.call,
      },
      'btn-vs-open': {
        threeBet: `QQ+,AKs,AKo,A5s,A4s,JJ:0.5,${LAG_BLUFFS}`,
        call: TAG_BTN_VS_OPEN.call,
      },
      'bb-vs-early': {
        threeBet: `QQ+,AKs,AKo,A5s,A4s,${LAG_BLUFFS}`,
        call: '22-JJ,A8s-AQs,A3s-A2s,KTs+,Q9s+,J9s+,T8s+,97s+,86s+,76s,65s,54s,AJo-AQo,KQo,KJo',
      },
      'sb-vs-open': { threeBet: `TT+,AQs+,AKo,A5s,A4s,${LAG_BLUFFS}`, call: '' },
    },
    fourBet: 'QQ+,AKs,AKo,A5s:0.5',
    callThreeBet: '66-JJ,ATs-AQs,KQs,AQo,KJs,QJs,JTs',
    ploOpenPct: { UTG: 22, HJ: 26, CO: 32, BTN: 50, SB: 40, BB: 18 },
    ploCallPct: 38,
    ploReraisePct: 10,
  },
  postflop: postflop(1.3, 1.15, 2.5, [0.5, 2 / 3, 1]),
};

const MANIAC_RANGE =
  'AA,KK,QQ,AKs,JJ,AQs,AKo,AJs,KQs,TT,AQo,KJs,QJs,JTs,99,AJo,ATs,KQo,KTs,QTs,J9s,T9s,88,98s,' +
  'A9s,A8s,A7s,A6s,A5s,A4s,A3s,A2s,KJo,QJo,Q9s,JTo,T8s,87s,77,97s,76s,ATo,KTo,K9s,QTo,J9o,J8s,' +
  'T9o,86s,66,65s,98o,75s,54s,A9o,A8o,A7o,A6o,A5o,A4o,A3o,A2o,K8s,K7s,K6s,K5s,K4s,K3s,K2s,Q9o,' +
  'Q8s,T8o,T7s,87o,64s,55,44,43s,33,22,97o,96s,76o,53s,32s,K9o,Q7s,Q6s,Q5s,Q4s,Q3s,Q2s,J8o,J7s,' +
  '86o,85s,65o,42s,75o,74s,54o,K8o,K7o,K6o,K5o,K4o,K3o,K2o,Q8o,J6s,J5s,J4s,J3s,J2s,T7o,T6s,63s,95s';
const maniac: BotStyle = {
  id: 'maniac',
  name: 'Maniac',
  blurb: 'Raises almost everything and bets huge. Hard to read.',
  preflop: {
    open: all(MANIAC_RANGE),
    facingRaise: {
      'bb-vs-btn': {
        threeBet: 'TT+,AJs+,KQs,A2s-A5s,87s,76s,65s,54s,AQo+,KJs,QJs',
        call: MANIAC_RANGE,
      },
      'btn-vs-open': {
        threeBet: 'TT+,AJs+,KQs,A2s-A5s,87s,76s,65s,54s,AQo+,KJs,QJs',
        call: MANIAC_RANGE,
      },
      'bb-vs-early': { threeBet: 'TT+,AJs+,KQs,A2s-A5s,87s,76s,65s,54s,AQo+', call: MANIAC_RANGE },
      'sb-vs-open': { threeBet: 'TT+,AJs+,KQs,A2s-A5s,87s,76s,65s,54s,AQo+,KJs,QJs', call: '' },
    },
    fourBet: 'TT+,AJs+,AQo+,A5s',
    callThreeBet: '22+,A2s+,KTs+,QTs+,JTs,T9s,98s,ATo+,KQo',
    ploOpenPct: { UTG: 60, HJ: 60, CO: 60, BTN: 60, SB: 60, BB: 40 },
    ploCallPct: 65,
    ploReraisePct: 20,
  },
  postflop: postflop(2, 1.3, 5, [1]),
};

export const STYLES = { rock, station, tag, lag, maniac } as const;

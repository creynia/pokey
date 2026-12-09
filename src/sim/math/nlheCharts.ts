// The 6-max NLHE teaching charts (100 bb, no ante): curriculum.md section 5.4, canonical per
// decisions R14. They are the TAG bot's preflop tables and the charts' data (R15). Simplified
// teaching charts, not solver output. Range text per `rangeText.ts`.
export type ChartPosition = 'UTG' | 'HJ' | 'CO' | 'BTN' | 'SB';

/** Open-raise (first in): 2.5 bb (SB 3 bb, raise or fold). */
export const OPEN_RANGES: Readonly<Record<ChartPosition, string>> = {
  UTG: '22+, A2s+, KTs+, QTs+, J9s+, T9s, 98s, 87s, ATo+, KJo+',
  HJ: '22+, A2s+, K8s+, Q9s+, J9s+, T8s+, 98s, 87s, 76s, 65s, A9o+, KTo+, QTo+, JTo',
  CO: '22+, A2s+, K5s+, Q7s+, J7s+, T7s+, 97s+, 86s+, 75s+, 65s, 54s, A5o+, K9o+, Q9o+, J9o+, T9o',
  BTN: '22+, A2s+, K2s+, Q4s+, J6s+, T6s+, 96s+, 85s+, 74s+, 64s+, 53s+, 43s, A2o+, K7o+, Q8o+, J8o+, T8o+, 98o, 87o',
  SB: '22+, A2s+, K4s+, Q6s+, J7s+, T7s+, 96s+, 86s+, 75s+, 65s, 54s, A4o+, K8o+, Q9o+, J9o+, T9o',
};

export const OPEN_COMBOS: Readonly<Record<ChartPosition, number>> = {
  UTG: 238,
  HJ: 322,
  CO: 466,
  BTN: 642,
  SB: 502,
};

export type DefendSpot = 'bb-vs-btn' | 'btn-vs-open';
export interface DefendRanges {
  /** Raise (3-bet) range. */
  threeBet: string;
  /** Flat-call range. Everything else folds. */
  call: string;
  threeBetCombos: number;
  callCombos: number;
}
export const DEFEND_RANGES: Readonly<Record<DefendSpot, DefendRanges>> = {
  // BB vs a BTN 2.5 bb open (SB folded); 3-bet to 10 bb.
  'bb-vs-btn': {
    threeBet: 'TT+, AJs+, KQs, A5s, A4s, AQo+',
    call: '22-99, A6s-ATs, A3s, A2s, K2s-KJs, Q5s-QJs, J6s-JTs, T6s+, 96s+, 85s+, 74s+, 64s+, 53s+, 43s, A2o-AJo, K8o-KQo, Q9o-QJo, J9o-JTo, T8o+, 98o, 87o',
    threeBetCombos: 78,
    callCombos: 524,
  },
  // BTN vs a UTG / HJ / CO open; 3-bet to 3x.
  'btn-vs-open': {
    threeBet: 'QQ+, AKs, AKo, A5s',
    call: '22-JJ, ATs-AQs, KJs, KQs, QJs, JTs, T9s, 98s, 87s, AQo',
    threeBetCombos: 38,
    callCombos: 112,
  },
};

export const OPEN_POSITIONS: readonly ChartPosition[] = ['UTG', 'HJ', 'CO', 'SB', 'BTN'];

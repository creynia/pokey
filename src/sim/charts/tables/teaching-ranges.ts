// The curriculum section 5.4 range strings (decisions R14: canonical; they are the `tag` bot's NLHE
// tables). Simplified teaching charts, not solver output.
// TODO(math): R15 puts these in src/sim/math (rangeText); read them from there once it lands and
// keep tests/sim charts-ranges.test.ts as the cross-check.
export type Seat = 'utg' | 'hj' | 'co' | 'btn' | 'sb';
export const OPEN_RANGES: Record<Seat, { label: string; range: string; combos: number; size: string }> = {
  utg: { label: 'UTG', size: '2.5 bb', combos: 238, range: '22+, A2s+, KTs+, QTs+, J9s+, T9s, 98s, 87s, ATo+, KJo+' },
  hj: { label: 'HJ', size: '2.5 bb', combos: 322, range: '22+, A2s+, K8s+, Q9s+, J9s+, T8s+, 98s, 87s, 76s, 65s, A9o+, KTo+, QTo+, JTo' },
  co: { label: 'CO', size: '2.5 bb', combos: 466, range: '22+, A2s+, K5s+, Q7s+, J7s+, T7s+, 97s+, 86s+, 75s+, 65s, 54s, A5o+, K9o+, Q9o+, J9o+, T9o' },
  btn: { label: 'BTN', size: '2.5 bb', combos: 642, range: '22+, A2s+, K2s+, Q4s+, J6s+, T6s+, 96s+, 85s+, 74s+, 64s+, 53s+, 43s, A2o+, K7o+, Q8o+, J8o+, T8o+, 98o, 87o' },
  sb: { label: 'SB', size: '3 bb', combos: 502, range: '22+, A2s+, K4s+, Q6s+, J7s+, T7s+, 96s+, 86s+, 75s+, 65s, 54s, A4o+, K8o+, Q9o+, J9o+, T9o' },
};
export type DefendSpot = 'bb-vs-btn' | 'btn-vs-open';
export const DEFEND_RANGES: Record<
  DefendSpot,
  { label: string; situation: string; threeBet: string; call: string; threeBetCombos: number; callCombos: number }
> = {
  'bb-vs-btn': {
    label: 'BB vs BTN open',
    situation: 'You are in the big blind; the button opened to 2.5 bb and the small blind folded. 3-bet to 10 bb.',
    threeBet: 'TT+, AJs+, KQs, A5s, A4s, AQo+',
    call: '22-99, A6s-ATs, A3s, A2s, K2s-KJs, Q5s-QJs, J6s-JTs, T6s+, 96s+, 85s+, 74s+, 64s+, 53s+, 43s, A2o-AJo, K8o-KQo, Q9o-QJo, J9o-JTo, T8o+, 98o, 87o',
    threeBetCombos: 78,
    callCombos: 524,
  },
  'btn-vs-open': {
    label: 'BTN vs an open',
    situation: 'You are on the button; UTG, HJ or CO opened. 3-bet to 3x the open.',
    threeBet: 'QQ+, AKs, AKo, A5s',
    call: '22-JJ, ATs-AQs, KJs, KQs, QJs, JTs, T9s, 98s, 87s, AQo',
    threeBetCombos: 38,
    callCombos: 112,
  },
};

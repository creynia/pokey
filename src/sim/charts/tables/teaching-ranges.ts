// Teaching-chart metadata around the range text, which lives in src/sim/math (R15, curriculum 5.4;
// decisions R14: canonical, and the `tag` bot's NLHE tables). Simplified teaching charts, not
// solver output.
import { DEFEND_RANGES as MATH_DEFEND, OPEN_COMBOS, OPEN_RANGES as MATH_OPEN } from '../../math/nlheCharts';
import type { ChartPosition, DefendSpot } from '../../math/nlheCharts';

export type Seat = 'utg' | 'hj' | 'co' | 'btn' | 'sb';
export type { DefendSpot };
const pos = (s: Seat): ChartPosition => s.toUpperCase() as ChartPosition;

export const OPEN_RANGES: Record<Seat, { label: string; range: string; combos: number; size: string }> =
  Object.fromEntries(
    (['utg', 'hj', 'co', 'btn', 'sb'] as const).map((s) => [
      s,
      {
        label: pos(s),
        size: s === 'sb' ? '3 bb' : '2.5 bb',
        range: MATH_OPEN[pos(s)],
        combos: OPEN_COMBOS[pos(s)],
      },
    ]),
  ) as Record<Seat, { label: string; range: string; combos: number; size: string }>;

const SITUATION: Record<DefendSpot, { label: string; situation: string }> = {
  'bb-vs-btn': {
    label: 'BB vs BTN open',
    situation:
      'You are in the big blind; the button opened to 2.5 bb and the small blind folded. 3-bet to 10 bb.',
  },
  'btn-vs-open': {
    label: 'BTN vs an open',
    situation: 'You are on the button; UTG, HJ or CO opened. 3-bet to 3x the open.',
  },
};
export const DEFEND_RANGES = Object.fromEntries(
  (Object.keys(SITUATION) as DefendSpot[]).map((k) => [k, { ...SITUATION[k], ...MATH_DEFEND[k] }]),
) as Record<
  DefendSpot,
  { label: string; situation: string; threeBet: string; call: string; threeBetCombos: number; callCombos: number }
>;

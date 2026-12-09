// TAG: the curriculum's teaching charts (decisions R14), read from math's canonical data (R15) so the
// lessons, charts and the table agree. Spots 'bb-vs-early' and 'sb-vs-open' are bot-only derivations.
import { DEFEND_RANGES, OPEN_RANGES } from '../../math/nlheCharts';

export const TAG_OPEN = {
  ...OPEN_RANGES,
  /** Raising limpers from the big blind (not a chart). */
  BB: 'TT+, AQs+, AKo, A5s, A4s',
} as const;
export const TAG_BB_VS_BTN = DEFEND_RANGES['bb-vs-btn'];
export const TAG_BTN_VS_OPEN = DEFEND_RANGES['btn-vs-open'];

import type { ChartDef } from '../types';
import { rakeCostChart, varianceChart } from './bankroll';
import { handRankings } from './hand-rankings';
import { hiloLowOdds } from './hilo';
import { matchupsNlhe } from './matchups';
import { outsOddsNlhe, outsOddsPlo } from './outs';
import { ploHandClasses, ploOpenGuide } from './plo';
import { betSizeMath, plMax, potOdds } from './pot';
import { preflopOdds } from './preflop-odds';
import { DEFEND_CHARTS, OPEN_CHARTS, equity169 } from './ranges';

/** In the order of curriculum.md section 11 (the index groups them by `group`). */
export const ALL_DEFS: readonly ChartDef[] = [
  handRankings,
  preflopOdds,
  outsOddsNlhe,
  outsOddsPlo,
  potOdds,
  betSizeMath,
  plMax,
  ...OPEN_CHARTS,
  ...DEFEND_CHARTS,
  equity169,
  matchupsNlhe,
  ploHandClasses,
  ploOpenGuide,
  hiloLowOdds,
  rakeCostChart,
  varianceChart,
];

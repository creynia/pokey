// R4: the "baseline" play (lens A): the teaching chart preflop (NLHE charts, PLO points guide),
// otherwise the pot-odds play. The sheet shows "Baseline: X . Against this {style}: Y" only when
// they differ (lesson 32).
import { GAMES } from '../engine/games';
import type { Card, Cents, LegalActions, PublicHandState, SeatIndex } from '../engine/types';
import { classIdOf } from './combos';
import { positionOf } from './history';
import { DEFEND_RANGES, OPEN_RANGES } from './nlheCharts';
import { parseRange } from './rangeText';
import { ploOpens, ploPoints, ploBreakdown } from './ploPoints';
import type { Advice } from './types';

type Baseline = NonNullable<Advice['baseline']>;
export interface BaselineResult {
  baseline: Baseline;
  chartLine?: string;
}

const classWeights = new Map<string, Float64Array>();
function cachedRange(text: string): Float64Array {
  let r = classWeights.get(text);
  if (!r) {
    r = parseRange(text);
    classWeights.set(text, r);
  }
  return r;
}

function snap(to: number, unit: Cents, legal: LegalActions): Cents {
  const a = legal.aggressive;
  const s = Math.floor(to / unit) * unit;
  return a ? Math.min(a.maxTo, Math.max(a.minTo, s)) : s;
}

export function baselineFor(
  pub: PublicHandState,
  hero: SeatIndex,
  legal: LegalActions,
  equity: number | null,
  required: number | null,
): BaselineResult {
  const potOddsPlay = (): BaselineResult => {
    if (legal.toCall > 0) {
      const call = equity !== null && required !== null && equity >= required;
      return { baseline: { option: { type: call ? 'call' : 'fold' }, source: 'pot-odds' } };
    }
    return { baseline: { option: { type: 'check' }, source: 'pot-odds' } };
  };
  if (pub.phase !== 'preflop' || pub.viewerHole.length === 0) return potOddsPlay();
  const seats = pub.players.map((p) => p.seat);
  const pos = positionOf(seats, pub.button, hero);
  if (!pos) return potOddsPlay();
  const bb = pub.blindAmounts.bb;
  const unit = pub.chipUnit;
  const aggressive = pub.actions.filter(
    (a) => a.street === 'preflop' && (a.type === 'raise' || a.type === 'bet'),
  );
  const calls = pub.actions.filter((a) => a.street === 'preflop' && a.type === 'call').length;
  const game = pub.game;
  const hole: readonly Card[] = pub.viewerHole;

  if (game === 'nlhe') {
    const id = classIdOf(hole[0]!, hole[1]!);
    if (aggressive.length === 0 && calls === 0 && pos !== 'BB') {
      const range = cachedRange(OPEN_RANGES[pos] ?? OPEN_RANGES.BTN);
      const open = range[id]! > 0;
      const size = pos === 'SB' ? 3 * bb : Math.floor((5 * bb) / 2);
      const line = `Chart (TAG, ${pos}): ${open ? 'open' : 'fold'}`;
      if (!open)
        return { baseline: { option: { type: 'fold' }, source: 'chart' }, chartLine: line };
      const to = snap(size, unit, legal);
      return {
        baseline: { option: { type: legal.aggressive?.type ?? 'raise', to }, source: 'chart' },
        chartLine: line,
      };
    }
    if (aggressive.length === 1 && calls === 0) {
      const raiser = positionOf(seats, pub.button, aggressive[0]!.seat);
      const openTo = aggressive[0]!.to ?? pub.round.currentBet;
      let spot: 'bb-vs-btn' | 'btn-vs-open' | null = null;
      let label = '';
      if (pos === 'BB' && raiser === 'BTN') {
        spot = 'bb-vs-btn';
        label = 'BB vs BTN';
      } else if (pos === 'BTN' && (raiser === 'UTG' || raiser === 'HJ' || raiser === 'CO')) {
        spot = 'btn-vs-open';
        label = 'BTN vs open';
      }
      if (spot) {
        const d = DEFEND_RANGES[spot];
        const three = cachedRange(d.threeBet)[id]! > 0;
        const call = cachedRange(d.call)[id]! > 0;
        const word = three ? '3-bet' : call ? 'call' : 'fold';
        const line = `Chart (TAG, ${label}): ${word}`;
        if (three) {
          const to = snap(spot === 'bb-vs-btn' ? 10 * bb : 3 * openTo, unit, legal);
          return { baseline: { option: { type: 'raise', to }, source: 'chart' }, chartLine: line };
        }
        return {
          baseline: { option: { type: call ? 'call' : 'fold' }, source: 'chart' },
          chartLine: line,
        };
      }
    }
    return potOddsPlay();
  }

  if (
    (game === 'plo4' || game === 'plo5') &&
    aggressive.length === 0 &&
    calls === 0 &&
    pos !== 'BB'
  ) {
    const g = game;
    const score = ploPoints(hole);
    const open = ploOpens(g, pos, hole);
    const line = `Guide (${GAMES[game].short}, ${pos}): ${open ? 'open' : 'fold'} (${ploBreakdown(score)})`;
    if (!open) return { baseline: { option: { type: 'fold' }, source: 'chart' }, chartLine: line };
    const to = legal.aggressive ? legal.aggressive.maxTo : 0;
    return {
      baseline: {
        option: { type: legal.aggressive?.type ?? 'raise', to, preset: 'pot' },
        source: 'chart',
      },
      chartLine: line,
    };
  }
  return potOddsPlay();
}

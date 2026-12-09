import { toNumber } from '../../math/fraction';
import { RAKE_PRESETS, SIGMA, interval95, rakeCost, riskOfRuin } from '../calc/bankroll';
import type { ChartDef } from '../types';
import { cell } from '../util';

const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export const rakeCostChart: ChartDef = {
  id: 'rake-cost',
  group: 'bankroll',
  games: ['nlhe', 'plo4', 'plo5', 'plo8', 'plo5-8'],
  data: () => ({
    kind: 'table',
    columns: ['Model', 'You pay per hand', 'bb/100', 'Per hour'],
    rows: (['online', 'live'] as const).map((k) => {
      const p = RAKE_PRESETS[k];
      const r = rakeCost(p.inputs);
      const hand = toNumber(r.perPlayerHand);
      return [
        cell(p.label, { label: `${p.label}: ${p.blurb}` }),
        cell(`${hand.toFixed(1)}¢`, { value: hand }),
        cell(toNumber(r.bbPer100).toFixed(1), { value: toNumber(r.bbPer100) }),
        cell(dollars(toNumber(r.perPlayerHour)), { value: toNumber(r.perPlayerHour) }),
      ];
    }),
    exactness: { exact: true },
    note: 'A model: exact arithmetic under stated assumptions, not any card room’s real rake. Online: 5% of pots that see a flop, average raked pot $12, 55% of hands see a flop, 75 hands an hour. Live: average rake 450¢ a hand at a 9-handed table, 30 hands an hour.',
  }),
};

export const varianceChart: ChartDef = {
  id: 'variance',
  group: 'bankroll',
  games: ['nlhe', 'plo4', 'plo5', 'plo8', 'plo5-8'],
  data(game) {
    const sigma = game === 'nlhe' ? SIGMA.nlhe : SIGMA.plo;
    const hands = [1000, 10000, 30000, 100000];
    const rows = hands.map((n) => [
      cell(n.toLocaleString('en-US'), { value: n }),
      cell(`±${interval95(sigma, n).toFixed(1)} bb/100`, { value: interval95(sigma, n) }),
    ]);
    const wr = 5;
    for (const b of game === 'nlhe' ? [2000, 3000, 4000] : [4000, 6000]) {
      rows.push([
        cell(`Risk of ruin, ${wr} bb/100, ${b.toLocaleString('en-US')} bb`),
        cell(`${(riskOfRuin(wr, sigma, b) * 100).toPrecision(3)}%`, {
          value: riskOfRuin(wr, sigma, b),
        }),
      ]);
    }
    return {
      kind: 'table',
      columns: ['Measure', 'Result'],
      rows,
      exactness: { exact: true },
      note: `A model with teaching values (σ = ${sigma} bb per 100 hands): interval = ±1.96σ / √(hands/100); risk of ruin = exp(−2·winrate·bankroll / σ²), normal approximation, never refilling. Floating-point, to 3 significant digits.`,
    };
  },
};

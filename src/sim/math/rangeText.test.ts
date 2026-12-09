import { describe, expect, it } from 'vitest';
import {
  classId,
  classIdOf,
  classLabel,
  classSize,
  comboIndex,
  COMBO_CARDS,
  NUM_COMBOS,
} from './combos';
import {
  classesToCombos,
  comboCount,
  formatRange,
  parseRange,
  rangePercent,
  rangeToCombos,
  removeCards,
} from './rangeText';
import { DEFEND_RANGES, OPEN_COMBOS, OPEN_RANGES } from './nlheCharts';
import { parseCards } from '../engine/cards';

const combos = (t: string) => comboCount(parseRange(t));

describe('combo and class indexing', () => {
  it('indexes 1326 combos uniquely and in c1 < c2 order', () => {
    const seen = new Set<number>();
    for (let i = 0; i < NUM_COMBOS; i++) {
      const [a, b] = COMBO_CARDS[i]!;
      expect(a).toBeLessThan(b);
      expect(comboIndex(a, b)).toBe(i);
      expect(comboIndex(b, a)).toBe(i);
      seen.add(i);
    }
    expect(seen.size).toBe(1326);
  });
  it('169 classes sum to 1326 combos: 13 pairs, 78 suited, 78 offsuit', () => {
    let total = 0;
    for (let id = 0; id < 169; id++) total += classSize(id);
    expect(total).toBe(1326);
  });
  it('labels and ids round-trip; grid corners', () => {
    expect(classLabel(0)).toBe('AA');
    expect(classLabel(1)).toBe('AKs');
    expect(classLabel(13)).toBe('AKo');
    expect(classLabel(168)).toBe('22');
    const [as, kd, ks] = parseCards('As Kd Ks');
    expect(classIdOf(as!, ks!)).toBe(1);
    expect(classIdOf(as!, kd!)).toBe(13);
    expect(classId(12, 11, true)).toBe(1);
    for (let id = 0; id < 169; id++) {
      const l = classLabel(id);
      const w = parseRange(l);
      expect(w[id]).toBe(1);
      expect(w.reduce((a, b) => a + b, 0)).toBe(1);
    }
  });
});

describe('range text', () => {
  it('counts basic shapes exactly', () => {
    expect(combos('22+')).toBe(78);
    expect(combos('A2s+')).toBe(48);
    expect(combos('ATo+')).toBe(48);
    expect(combos('AK')).toBe(16);
    expect(combos('KQo')).toBe(12);
    expect(combos('A5s:0.5')).toBe(2);
    expect(combos('22-99')).toBe(48);
    expect(combos('A6s-ATs')).toBe(20);
    expect(combos('T6s+')).toBe(16);
    expect(combos('')).toBe(0);
  });
  it('rejects malformed text', () => {
    for (const bad of ['AKx', 'KA', 'AAs', 'A2s+-', '2Z', 'AKs:2', 'A2s-K2s', 'AA-KQ']) {
      expect(() => parseRange(bad), bad).toThrow();
    }
  });
  it('expands to 1326 weights and removes dead cards', () => {
    const w = rangeToCombos('AA');
    expect(w.length).toBe(1326);
    expect(w.reduce((a, b) => a + b, 0)).toBe(6);
    removeCards(w, parseCards('As Kd'));
    expect(w.reduce((a, b) => a + b, 0)).toBe(3);
    expect(classesToCombos(parseRange('72o')).reduce((a, b) => a + b, 0)).toBe(12);
  });
  it('formatRange round-trips', () => {
    for (const t of [
      '22+, A2s+, KTs+, ATo+, KQo, A5s:0.5',
      ...Object.values(OPEN_RANGES),
      ...Object.values(DEFEND_RANGES).flatMap((d) => [d.threeBet, d.call]),
    ]) {
      const w = parseRange(t);
      expect(parseRange(formatRange(w))).toEqual(w);
    }
    expect(formatRange(parseRange('AA, KK, QQ'))).toBe('QQ+');
    expect(formatRange(parseRange('A2s, A3s, A4s, A5s'))).toBe('A5s-A2s');
  });
});

describe('NLHE teaching charts (curriculum 5.4, decisions R14)', () => {
  it('open-raise combo counts are 238 / 322 / 466 / 642 / 502', () => {
    expect(Object.fromEntries(Object.entries(OPEN_RANGES).map(([k, v]) => [k, combos(v)]))).toEqual(
      {
        UTG: 238,
        HJ: 322,
        CO: 466,
        BTN: 642,
        SB: 502,
      },
    );
    for (const [k, v] of Object.entries(OPEN_RANGES))
      expect(combos(v)).toBe(OPEN_COMBOS[k as keyof typeof OPEN_COMBOS]);
  });
  it('percentages match the curriculum', () => {
    const pct = (t: string) => Math.round(rangePercent(parseRange(t)) * 100) / 100;
    expect(pct(OPEN_RANGES.UTG)).toBe(17.95);
    expect(pct(OPEN_RANGES.HJ)).toBe(24.28);
    expect(pct(OPEN_RANGES.CO)).toBe(35.14);
    expect(pct(OPEN_RANGES.BTN)).toBe(48.42);
    expect(pct(OPEN_RANGES.SB)).toBe(37.86);
    expect(pct(DEFEND_RANGES['bb-vs-btn'].threeBet)).toBe(5.88);
    expect(pct(DEFEND_RANGES['bb-vs-btn'].call)).toBe(39.52);
    expect(pct(DEFEND_RANGES['btn-vs-open'].threeBet)).toBe(2.87);
    expect(pct(DEFEND_RANGES['btn-vs-open'].call)).toBe(8.45);
  });
  it('nesting: UTG < HJ < CO < SB < BTN', () => {
    const order = ['UTG', 'HJ', 'CO', 'SB', 'BTN'] as const;
    for (let i = 0; i + 1 < order.length; i++) {
      const a = parseRange(OPEN_RANGES[order[i]!]);
      const b = parseRange(OPEN_RANGES[order[i + 1]!]);
      for (let id = 0; id < 169; id++) expect(a[id]! <= b[id]!).toBe(true);
    }
  });
  it('facing-a-raise: BB vs BTN 78 / 524, BTN vs open 38 / 112, disjoint', () => {
    for (const [spot, d] of Object.entries(DEFEND_RANGES)) {
      expect(combos(d.threeBet)).toBe(d.threeBetCombos);
      expect(combos(d.call)).toBe(d.callCombos);
      const a = parseRange(d.threeBet);
      const b = parseRange(d.call);
      for (let id = 0; id < 169; id++)
        expect(a[id]! + b[id]!, `${spot} ${classLabel(id)}`).toBeLessThanOrEqual(1);
    }
    expect(DEFEND_RANGES['bb-vs-btn'].threeBetCombos).toBe(78);
    expect(DEFEND_RANGES['bb-vs-btn'].callCombos).toBe(524);
    expect(DEFEND_RANGES['btn-vs-open'].threeBetCombos).toBe(38);
    expect(DEFEND_RANGES['btn-vs-open'].callCombos).toBe(112);
  });
});

import { describe, expect, it } from 'vitest';
import {
  DECK_GENERATORS,
  GENERATED_DECK_IDS,
  MASTERED_BOX,
  SRS_INTERVALS_DAYS,
  templatesOf,
} from './index';

describe('flash contract constants (R18)', () => {
  it('has five boxes at 0/1/3/7/21 days, mastered from box 4', () => {
    expect(SRS_INTERVALS_DAYS).toEqual([0, 1, 3, 7, 21]);
    expect(MASTERED_BOX).toBe(4);
  });
});

describe('deck registry (WP0 sample)', () => {
  it('samples are deterministic per seed and every code builds a card', () => {
    expect(new Set(GENERATED_DECK_IDS).size).toBe(GENERATED_DECK_IDS.length);
    for (const d of DECK_GENERATORS) {
      const a = d.sample(7, 5);
      expect(d.sample(7, 5)).toEqual(a);
      expect(a.length).toBe(Math.min(5, templatesOf(d.id).length));
      expect(a.length).toBeGreaterThanOrEqual(3);
      for (const code of a) {
        const card = d.card(code);
        expect(card.code).toBe(code);
        expect(card.deckId).toBe(d.id);
      }
    }
  });
});

import { describe, expect, it } from 'vitest';
import {
  buildSession,
  dayNumber,
  deckProgress,
  dueToday,
  gradeItem,
  recordAnswer,
  requeueIndex,
  streakNow,
} from './srs';
import type { DeckSource } from './srs';
import type { FlashState } from './types';

const empty = (): FlashState => ({
  decks: {},
  today: { day: 0, newShown: {}, reviewed: 0 },
  streak: { current: 0, best: 0, lastDay: 0 },
});
const deck = (id: string, n: number): DeckSource => ({
  id,
  codes: () => Array.from({ length: n }, (_, i) => `${id}/t${i}`),
});

describe('gradeItem (Leitner 0/1/3/7/21)', () => {
  it('climbs the boxes with the right intervals and stays in box 5', () => {
    let it = gradeItem(undefined, true, 100);
    expect([it.box, it.due]).toEqual([2, 101]);
    it = gradeItem(it, true, 101);
    expect([it.box, it.due]).toEqual([3, 104]);
    it = gradeItem(it, true, 104);
    expect([it.box, it.due]).toEqual([4, 111]);
    it = gradeItem(it, true, 111);
    expect([it.box, it.due]).toEqual([5, 132]);
    it = gradeItem(it, true, 132);
    expect([it.box, it.due, it.seen, it.lapses]).toEqual([5, 153, 5, 0]);
  });
  it('a wrong answer goes to box 1, due today, and counts a lapse', () => {
    const it = gradeItem(gradeItem(undefined, true, 5), false, 6);
    expect(it).toMatchObject({ box: 1, due: 6, lapses: 1, last: 6 });
  });
});

describe('recordAnswer', () => {
  it('counts new cards, reviews and the streak, and rolls the day', () => {
    let s = recordAnswer(empty(), 'd', 'd/a', true, 10);
    expect(s.today).toEqual({ day: 10, newShown: { d: 1 }, reviewed: 1 });
    expect(s.streak).toMatchObject({ current: 1, lastDay: 10 });
    s = recordAnswer(s, 'd', 'd/a', true, 10);
    expect(s.today.newShown.d).toBe(1);
    s = recordAnswer(s, 'd', 'd/b', false, 11);
    expect(s.today).toEqual({ day: 11, newShown: { d: 1 }, reviewed: 1 });
    expect(s.streak).toMatchObject({ current: 2, best: 2 });
    expect(streakNow(s, 12)).toBe(2);
    expect(streakNow(s, 13)).toBe(0);
    s = recordAnswer(s, 'd', 'd/c', true, 20);
    expect(s.streak).toMatchObject({ current: 1, best: 2 });
  });
  it('never mutates the input', () => {
    const s = empty();
    const copy = structuredClone(s);
    recordAnswer(s, 'd', 'd/a', true, 3);
    expect(s).toEqual(copy);
  });
});

describe('buildSession', () => {
  it('puts due cards first, most overdue first, then new up to newPerDay', () => {
    const decks = [deck('a', 30), deck('b', 30)];
    let s = recordAnswer(empty(), 'a', 'a/t5', false, 1);
    s = recordAnswer(s, 'b', 'b/t2', false, 3);
    const plan = buildSession(s, 5, { size: 20, seed: 1, decks });
    expect(plan.cards.slice(0, 2).map((c) => c.code)).toEqual(['a/t5', 'b/t2']);
    expect(plan.cards.slice(0, 2).every((c) => !c.isNew)).toBe(true);
    const fresh = plan.cards.filter((c) => c.isNew);
    expect(fresh.length).toBe(18);
    expect(fresh.filter((c) => c.deckId === 'a').length).toBe(9);
    expect(new Set(plan.cards.map((c) => c.code)).size).toBe(plan.cards.length);
  });
  it('respects newShown today, include=false and the deck filter', () => {
    const decks = [deck('a', 30), deck('b', 30)];
    let s = empty();
    for (let i = 0; i < 10; i++) s = recordAnswer(s, 'a', `a/t${i}`, true, 9);
    const p1 = buildSession(s, 9, { size: 50, seed: 1, decks });
    expect(p1.cards.every((c) => c.deckId === 'b')).toBe(true);
    s = { ...s, decks: { ...s.decks, b: { include: false, newPerDay: 10, items: {} } } };
    expect(buildSession(s, 9, { size: 50, seed: 1, decks }).cards).toEqual([]);
    expect(buildSession(s, 9, { size: 5, seed: 1, decks, deck: 'b' }).cards.length).toBe(5);
    // next day the quota is back
    expect(buildSession(s, 10, { size: 50, seed: 1, decks, deck: 'a' }).cards.length).toBe(20);
  });
  it('is deterministic for a seed', () => {
    const decks = [deck('a', 30)];
    expect(buildSession(empty(), 1, { size: 8, seed: 4, decks })).toEqual(
      buildSession(empty(), 1, { size: 8, seed: 4, decks }),
    );
  });
});

describe('progress and the due API', () => {
  it('counts boxes, mastered, due and fresh', () => {
    const d = deck('a', 12);
    let s = empty();
    s = recordAnswer(s, 'a', 'a/t0', true, 1);
    s = recordAnswer(s, 'a', 'a/t0', true, 2);
    s = recordAnswer(s, 'a', 'a/t0', true, 5);
    s = recordAnswer(s, 'a', 'a/t1', false, 5);
    const p = deckProgress(s, d, 5);
    expect(p.boxes).toEqual([1, 0, 0, 1, 0]);
    expect(p.mastered).toBe(1);
    expect(p.due).toBe(1);
    expect(p.fresh).toBe(9);
    expect(dueToday(s, 5, [d])).toEqual({ due: 1, fresh: 9, streak: 1 });
  });
  it('day numbers follow the device offset and requeue is after 3 cards', () => {
    expect(dayNumber(Date.UTC(2026, 0, 1, 1), 300)).toBe(dayNumber(Date.UTC(2025, 11, 31, 12), 0));
    expect(requeueIndex(10)).toBe(3);
    expect(requeueIndex(1)).toBe(1);
  });
});

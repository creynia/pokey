// Leitner scheduler (architecture.md §4.5, decisions R18). Pure: `today` is a local day number
// injected by the caller, so tests never touch the clock.
import { randBelow, seedRng } from '../engine/rng';
import type { Box, DeckId, DeckState, FlashCard, FlashCode, FlashState, SrsItem } from './types';
import { MASTERED_BOX, SRS_INTERVALS_DAYS } from './types';

/** Most codes kept per deck; when full the learned items seen longest ago go first. */
export const MAX_ITEMS_PER_DECK = 400;
export const DEFAULT_NEW_PER_DAY = 10;
/** A card answered wrong comes back after this many other cards in the same session. */
export const REQUEUE_GAP = 3;

/** The local day number: days since 1970-01-01 in the device's time zone. */
export function dayNumber(nowMs: number, tzOffsetMinutes: number): number {
  return Math.floor((nowMs - tzOffsetMinutes * 60_000) / 86_400_000);
}

/** `today` for "right now" on this device (the only place the clock is read). */
export function localDay(now = Date.now()): number {
  return dayNumber(now, new Date(now).getTimezoneOffset());
}

const clampBox = (b: number): Box => Math.min(5, Math.max(1, b)) as Box;

/**
 * Grades one answer. A new item starts in box 1. Correct moves up one box (box 5 stays), wrong
 * goes back to box 1 (a lapse). The next due day is today + the interval of the box it lands in.
 */
export function gradeItem(item: SrsItem | undefined, correct: boolean, today: number): SrsItem {
  const prev: SrsItem = item ?? { box: 1, due: today, seen: 0, lapses: 0, last: today };
  const box = correct ? clampBox(prev.box + 1) : 1;
  return {
    box,
    due: today + SRS_INTERVALS_DAYS[box - 1]!,
    seen: prev.seen + 1,
    lapses: prev.lapses + (correct ? 0 : 1),
    last: today,
  };
}

export const isMastered = (item: SrsItem | undefined): boolean =>
  !!item && item.box >= MASTERED_BOX;

export const emptyDeckState = (): DeckState => ({
  include: true,
  newPerDay: DEFAULT_NEW_PER_DAY,
  items: {},
});

/** Counters of the current day; a new day clears "new shown" and "reviewed". */
export function rollDay(state: FlashState, today: number): FlashState {
  if (state.today.day === today) return state;
  return { ...state, today: { day: today, newShown: {}, reviewed: 0 } };
}

function prune(items: Record<FlashCode, SrsItem>): Record<FlashCode, SrsItem> {
  const keys = Object.keys(items);
  if (keys.length <= MAX_ITEMS_PER_DECK) return items;
  const learned = keys
    .filter((k) => isMastered(items[k]))
    .sort((a, b) => items[a]!.last - items[b]!.last);
  const drop = new Set(learned.slice(0, keys.length - MAX_ITEMS_PER_DECK));
  return Object.fromEntries(keys.filter((k) => !drop.has(k)).map((k) => [k, items[k]!]));
}

/** The next state after one answer: the item, today's counters and the streak. Never mutates. */
export function recordAnswer(
  state: FlashState,
  deckId: DeckId,
  code: FlashCode,
  correct: boolean,
  today: number,
): FlashState {
  const s = rollDay(state, today);
  const deck = s.decks[deckId] ?? emptyDeckState();
  const prev = Object.hasOwn(deck.items, code) ? deck.items[code] : undefined;
  const item = gradeItem(prev, correct, today);
  const newShown = { ...s.today.newShown };
  if (!prev) newShown[deckId] = (newShown[deckId] ?? 0) + 1;
  const streak = { ...s.streak };
  if (streak.lastDay !== today) {
    streak.current = streak.lastDay === today - 1 ? streak.current + 1 : 1;
    streak.best = Math.max(streak.best, streak.current);
    streak.lastDay = today;
  }
  return {
    decks: {
      ...s.decks,
      [deckId]: { ...deck, items: prune({ ...deck.items, [code]: item }) },
    },
    today: { day: today, newShown, reviewed: s.today.reviewed + 1 },
    streak,
  };
}

/** The streak as shown today: it breaks when a whole day was skipped. */
export function streakNow(state: FlashState, today: number): number {
  return state.streak.lastDay >= today - 1 ? state.streak.current : 0;
}

export function setDeckOption(
  state: FlashState,
  deckId: DeckId,
  patch: Partial<Pick<DeckState, 'include' | 'newPerDay'>>,
): FlashState {
  const deck = state.decks[deckId] ?? emptyDeckState();
  return { ...state, decks: { ...state.decks, [deckId]: { ...deck, ...patch } } };
}

export function resetDeck(state: FlashState, deckId: DeckId): FlashState {
  const deck = state.decks[deckId] ?? emptyDeckState();
  const newShown = { ...state.today.newShown };
  delete newShown[deckId];
  return {
    ...state,
    decks: { ...state.decks, [deckId]: { ...deck, items: {} } },
    today: { ...state.today, newShown },
  };
}

/** What the session builder and the lists need to know about a deck. */
export interface DeckSource {
  id: DeckId;
  /** Every template (generated decks) or card id (static decks) in the order new ones come. */
  codes(): FlashCode[];
}

export interface SessionPlan {
  cards: { deckId: DeckId; code: FlashCode; isNew: boolean }[];
}

/**
 * Due cards first (most overdue first, decks interleaved by sorting on the due day, ties broken
 * by the seed), then new cards up to each deck's `newPerDay` minus what was shown today, capped
 * at `size`. `decks` lists the decks that exist; `opts.deck` narrows to one (and ignores its
 * `include` switch).
 */
export function buildSession(
  state: FlashState,
  today: number,
  opts: { size: number; deck?: DeckId; seed: number; decks: readonly DeckSource[] },
): SessionPlan {
  const s = rollDay(state, today);
  const sources = opts.decks.filter((d) =>
    opts.deck ? d.id === opts.deck : (s.decks[d.id]?.include ?? true),
  );
  let rng = seedRng(opts.seed);
  const due: { deckId: DeckId; code: FlashCode; due: number; tie: number }[] = [];
  const fresh: { deckId: DeckId; code: FlashCode }[][] = [];
  for (const src of sources) {
    const deck = s.decks[src.id] ?? emptyDeckState();
    const known = new Set(src.codes());
    for (const [code, item] of Object.entries(deck.items)) {
      if (item.due <= today && known.has(code)) {
        let tie: number;
        [tie, rng] = randBelow(rng, 1 << 30);
        due.push({ deckId: src.id, code, due: item.due, tie });
      }
    }
    const quota = Math.max(0, deck.newPerDay - (s.today.newShown[src.id] ?? 0));
    fresh.push(
      src
        .codes()
        .filter((c) => !Object.hasOwn(deck.items, c))
        .slice(0, quota)
        .map((code) => ({ deckId: src.id, code })),
    );
  }
  due.sort((a, b) => a.due - b.due || a.tie - b.tie);
  const cards: SessionPlan['cards'] = due
    .slice(0, opts.size)
    .map(({ deckId, code }) => ({ deckId, code, isNew: false }));
  // New cards: round-robin across decks so one deck does not fill the whole session.
  for (let i = 0; cards.length < opts.size; i++) {
    let any = false;
    for (const list of fresh) {
      const c = list[i];
      if (c && cards.length < opts.size) {
        cards.push({ ...c, isNew: true });
        any = true;
      }
    }
    if (!any) break;
  }
  return { cards };
}

/** Where a wrong card is put back in the queue: after `REQUEUE_GAP` others, or at the end. */
export function requeueIndex(queueLength: number): number {
  return Math.min(REQUEUE_GAP, queueLength);
}

export interface DeckProgress {
  total: number;
  /** items per box 1..5 */
  boxes: [number, number, number, number, number];
  mastered: number;
  due: number;
  /** new cards that can still be shown today */
  fresh: number;
}

export function deckProgress(state: FlashState, src: DeckSource, today: number): DeckProgress {
  const deck = state.decks[src.id] ?? emptyDeckState();
  const codes = src.codes();
  const known = new Set(codes);
  const boxes: DeckProgress['boxes'] = [0, 0, 0, 0, 0];
  let due = 0;
  let mastered = 0;
  for (const [code, item] of Object.entries(deck.items)) {
    if (!known.has(code)) continue;
    boxes[item.box - 1]!++;
    if (isMastered(item)) mastered++;
    if (item.due <= today) due++;
  }
  const unseen = codes.filter((c) => !Object.hasOwn(deck.items, c)).length;
  const shown = state.today.day === today ? (state.today.newShown[src.id] ?? 0) : 0;
  return {
    total: codes.length,
    boxes,
    mastered,
    due,
    fresh: Math.min(unseen, Math.max(0, deck.newPerDay - shown)),
  };
}

/** "Due today" for Home: cards due now and new cards still available across included decks. */
export function dueToday(
  state: FlashState,
  today: number,
  decks: readonly DeckSource[],
): { due: number; fresh: number; streak: number } {
  let due = 0;
  let fresh = 0;
  for (const d of decks) {
    if (!(state.decks[d.id]?.include ?? true)) continue;
    const p = deckProgress(state, d, today);
    due += p.due;
    fresh += p.fresh;
  }
  return { due, fresh, streak: streakNow(state, today) };
}

/** A deck source for a static deck's cards (codes are the card codes, in file order). */
export function staticSource(id: DeckId, cards: readonly FlashCard[]): DeckSource {
  const codes = cards.map((c) => c.code);
  return { id, codes: () => codes };
}

/**
 * Registry-free due count for Home and the Practice redirect: items already scheduled and due,
 * across included decks. (New cards need the deck registry; `dueToday` adds them.)
 */
export function dueCountFromState(
  state: FlashState,
  today: number,
  sources?: readonly DeckSource[],
): { due: number; streak: number } {
  const known = sources
    ? new Map(sources.map((x): [string, Set<string>] => [x.id, new Set(x.codes())]))
    : undefined;
  let due = 0;
  for (const [id, deck] of Object.entries(state.decks)) {
    if (!deck.include || isPlaceholderDeck(id)) continue;
    const codes = known?.get(id);
    if (known && !codes) continue;
    for (const [code, item] of Object.entries(deck.items))
      if (item.due <= today && (!codes || codes.has(code))) due++;
  }
  return { due, streak: streakNow(state, today) };
}

/** WP0 placeholder decks (`sample-*`, `_sample-*`) are never scheduled or counted. */
export const isPlaceholderDeck = (id: string): boolean => /^_?sample-/.test(id);

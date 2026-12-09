// Persistence: one localStorage key with an in-memory fallback (private windows, file:// quirks).
// The store loads with Home, so it imports no simulator module that the lazy table chunks share
// (Rollup would split it into a chunk Home preloads): the setting value lists live in
// ./settingValues, kept equal to the simulator's by tests/app/settings-values.test.ts.
import {
  ADVICE_MODES,
  BOT_PRESETS,
  BOT_STYLES,
  CONFIRM_ON,
  FLASH_SESSION_SIZES,
  GAME_ID_VALUES,
  PACINGS,
  STAKES_IDS,
} from './settingValues';
import { DEFAULT_SETTINGS } from './settings';
import type { Settings } from './settings';
import { CHIP_UNIT } from '../sim/engine/types';
import type { GameId, PlayStats, VerdictCode } from '../sim/engine/types';
import type { Box, DeckState, FlashState, SrsItem } from '../sim/flash/types';

export { DEFAULT_SETTINGS };
export type { Settings };

export const STORAGE_KEY = 'pokey:v1';
export const EXPORT_PREFIX = 'pokey1:';
/** Hand history ring buffer (newest first, max 50) and the table snapshot; owned by sim/ui. */
export const HISTORY_KEY = 'pokey:history:v1';
export const TABLE_KEY = 'pokey:table:v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class MemoryStorage implements StorageLike {
  private m = new Map<string, string>();
  getItem(k: string) {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
  keys(): string[] {
    return [...this.m.keys()];
  }
}

export interface StorageHandle {
  storage: StorageLike;
  /** false when localStorage is unavailable: progress lives in memory only (show a banner). */
  persistent: boolean;
}

/** localStorage when it really works, else memory. Never throws. */
export function createStorage(): StorageHandle {
  try {
    const ls = globalThis.localStorage;
    const probe = '__pokey_probe__';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return { storage: ls, persistent: true };
  } catch {
    return { storage: new MemoryStorage(), persistent: false };
  }
}

export interface LessonProgress {
  startedAt?: number;
  completedAt?: number;
  /** `firstTry`: the first attempt was correct (retries never count toward the exam badge) */
  quizzes: Record<string, { correct: boolean; attempts: number; firstTry?: boolean }>;
  scenes: Record<string, { completed: boolean; step: number }>;
}

/** Most card codes kept per deck (architecture.md §4.5). */
export const MAX_ITEMS_PER_DECK = 400;

export const emptyFlash = (): FlashState => ({
  decks: {},
  today: { day: 0, newShown: {}, reviewed: 0 },
  streak: { current: 0, best: 0, lastDay: 0 },
});

export const emptyPlayStats = (): PlayStats => ({
  hands: 0,
  netCents: 0,
  rebuys: 0,
  resets: 0,
  vpipHands: 0,
  pfrHands: 0,
  showdownHands: 0,
  showdownWins: 0,
  netShowdownCents: 0,
  netNoShowdownCents: 0,
  verdicts: { b: 0, c: 0, s: 0, m: 0, x: 0 },
  regretCbb: 0,
});

/** The shape is a contract (baton): architecture.md §4.4 with decisions.md R9, R12, R18. */
export interface PersistedV1 {
  version: 1;
  lessons: Record<string, LessonProgress>;
  settings: Settings;
  flash: FlashState;
  play: {
    /**
     * The hero's fixed bankroll per game in cents (it can bust; rebuy is manual, R12). Chips at
     * the table come out of it at buy-in and go back when the hero leaves.
     */
    bankrollCents: Partial<Record<GameId, number>>;
    /** Lifetime counters per game, including rebuys and bankroll resets. */
    stats: Partial<Record<GameId, PlayStats>>;
  };
  /** Chart ids most recently opened, newest first, at most MAX_RECENT_CHARTS (Home shortcut). */
  recentCharts: string[];
}

export const MAX_RECENT_CHARTS = 5;
/** The hero's starting bankroll per game: $1,000 (simulator.md S4). */
export const START_BANKROLL_CENTS = 100_000;

export function defaultPersisted(): PersistedV1 {
  return {
    version: 1,
    lessons: {},
    settings: { ...DEFAULT_SETTINGS },
    flash: emptyFlash(),
    play: { bankrollCents: {}, stats: {} },
    recentCharts: [],
  };
}

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const safeEntries = (o: Record<string, unknown>) =>
  Object.entries(o).filter(([k]) => !UNSAFE_KEYS.has(k));

const isObj = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);
const num = (x: unknown): number | undefined =>
  typeof x === 'number' && Number.isFinite(x) ? x : undefined;
const bool = (x: unknown, d: boolean) => (typeof x === 'boolean' ? x : d);
const oneOf = <T extends string | number>(x: unknown, opts: readonly T[], d: T): T =>
  (opts as readonly unknown[]).includes(x) ? (x as T) : d;
const clampInt = (x: unknown, lo: number, hi: number, d: number) => {
  const n = num(x);
  return n === undefined || n < lo ? d : Math.min(Math.round(n), hi);
};

export function sanitizeSettings(raw: unknown): Settings {
  const d = DEFAULT_SETTINGS;
  const o = isObj(raw) ? raw : {};
  const bots = Array.isArray(o.bots)
    ? o.bots.filter((b): b is Settings['bots'][number] => BOT_STYLES.includes(b as never))
    : [];
  return {
    game: oneOf(o.game, GAME_ID_VALUES, d.game),
    stakes: oneOf(o.stakes, STAKES_IDS, d.stakes),
    bots: bots.length === 5 ? bots : [...d.bots],
    botPreset: oneOf(o.botPreset, BOT_PRESETS, d.botPreset),
    adviceMode: oneOf(o.adviceMode, ADVICE_MODES, d.adviceMode),
    confirmOn: oneOf(o.confirmOn, CONFIRM_ON, d.confirmOn),
    pacing: oneOf(o.pacing, PACINGS, d.pacing),
    reduceMotion: bool(o.reduceMotion, d.reduceMotion),
    fourColorDeck: bool(o.fourColorDeck, d.fourColorDeck),
    sounds: bool(o.sounds, d.sounds),
    theme: oneOf(o.theme, ['system', 'light', 'dark'] as const, d.theme),
    flashSessionSize: oneOf(o.flashSessionSize, FLASH_SESSION_SIZES, d.flashSessionSize),
    ...(o.practiceTab === 'charts' || o.practiceTab === 'cards'
      ? { practiceTab: o.practiceTab }
      : {}),
    persistAsked: oneOf(o.persistAsked, ['no', 'granted', 'denied'] as const, d.persistAsked),
  };
}

function sanitizeSrsItem(raw: unknown): SrsItem | null {
  if (!isObj(raw)) return null;
  return {
    box: clampInt(raw.box, 1, 5, 1) as Box,
    due: clampInt(raw.due, 0, 10_000_000, 0),
    seen: clampInt(raw.seen, 0, 1_000_000, 0),
    lapses: clampInt(raw.lapses, 0, 1_000_000, 0),
    last: clampInt(raw.last, 0, 10_000_000, 0),
  };
}

function sanitizeFlash(raw: unknown): FlashState {
  const out = emptyFlash();
  if (!isObj(raw)) return out;
  if (isObj(raw.decks)) {
    for (const [id, v] of safeEntries(raw.decks)) {
      if (!isObj(v)) continue;
      const items: DeckState['items'] = {};
      if (isObj(v.items)) {
        for (const [code, it] of safeEntries(v.items).slice(0, MAX_ITEMS_PER_DECK)) {
          const item = sanitizeSrsItem(it);
          if (item) items[code] = item;
        }
      }
      out.decks[id] = {
        include: bool(v.include, true),
        newPerDay: clampInt(v.newPerDay, 0, 50, 10),
        items,
      };
    }
  }
  if (isObj(raw.today)) {
    const newShown: Record<string, number> = {};
    if (isObj(raw.today.newShown)) {
      for (const [id, n] of safeEntries(raw.today.newShown)) newShown[id] = clampInt(n, 0, 1000, 0);
    }
    out.today = {
      day: clampInt(raw.today.day, 0, 10_000_000, 0),
      newShown,
      reviewed: clampInt(raw.today.reviewed, 0, 1_000_000, 0),
    };
  }
  if (isObj(raw.streak)) {
    out.streak = {
      current: clampInt(raw.streak.current, 0, 100_000, 0),
      best: clampInt(raw.streak.best, 0, 100_000, 0),
      lastDay: clampInt(raw.streak.lastDay, 0, 10_000_000, 0),
    };
  }
  return out;
}

const int = (x: unknown, lo: number, hi: number) => clampInt(x, lo, hi, 0);
const CENTS = 1_000_000_000_000;

function sanitizePlayStats(raw: unknown): PlayStats {
  const d = emptyPlayStats();
  if (!isObj(raw)) return d;
  const verdicts = isObj(raw.verdicts) ? raw.verdicts : {};
  const v = (k: VerdictCode) => int(verdicts[k], 0, 100_000_000);
  return {
    hands: int(raw.hands, 0, 100_000_000),
    netCents: int(raw.netCents, -CENTS, CENTS) || 0,
    rebuys: int(raw.rebuys, 0, 1_000_000),
    resets: int(raw.resets, 0, 1_000_000),
    vpipHands: int(raw.vpipHands, 0, 100_000_000),
    pfrHands: int(raw.pfrHands, 0, 100_000_000),
    showdownHands: int(raw.showdownHands, 0, 100_000_000),
    showdownWins: int(raw.showdownWins, 0, 100_000_000),
    netShowdownCents: int(raw.netShowdownCents, -CENTS, CENTS) || 0,
    netNoShowdownCents: int(raw.netNoShowdownCents, -CENTS, CENTS) || 0,
    verdicts: { b: v('b'), c: v('c'), s: v('s'), m: v('m'), x: v('x') },
    regretCbb: int(raw.regretCbb, 0, 1_000_000_000),
  };
}

function sanitizePlay(raw: unknown): PersistedV1['play'] {
  const out: PersistedV1['play'] = { bankrollCents: {}, stats: {} };
  if (!isObj(raw)) return out;
  for (const g of GAME_ID_VALUES) {
    const b = isObj(raw.bankrollCents) ? num(raw.bankrollCents[g]) : undefined;
    if (b !== undefined) out.bankrollCents[g] = snapToUnit(clampInt(b, 0, 1_000_000_000, 0));
    if (isObj(raw.stats) && raw.stats[g] !== undefined) {
      out.stats[g] = sanitizePlayStats(raw.stats[g]);
    }
  }
  return out;
}

/** Validates arbitrary parsed JSON into PersistedV1; malformed parts fall back to defaults. */
export function sanitize(raw: unknown): PersistedV1 | null {
  if (!isObj(raw) || raw.version !== 1) return null;
  return sanitizeV1(raw);
}

/** Upgrades any known stored version to the current shape. v1 is the identity (then sanitized). */
export function migrate(raw: unknown): PersistedV1 | null {
  if (!isObj(raw)) return null;
  switch (raw.version) {
    case 1:
      return sanitizeV1(raw);
    default:
      return null;
  }
}

function sanitizeV1(raw: Record<string, unknown>): PersistedV1 {
  const lessons: Record<string, LessonProgress> = {};
  if (isObj(raw.lessons)) {
    for (const [id, v] of safeEntries(raw.lessons)) {
      if (!isObj(v)) continue;
      const p: LessonProgress = { quizzes: {}, scenes: {} };
      const s = num(v.startedAt);
      const c = num(v.completedAt);
      if (s !== undefined && s >= 0) p.startedAt = s;
      if (c !== undefined && c >= 0) p.completedAt = c;
      if (isObj(v.quizzes))
        for (const [qid, q] of safeEntries(v.quizzes))
          if (isObj(q))
            p.quizzes[qid] = {
              correct: q.correct === true,
              attempts: Math.max(0, Math.floor(num(q.attempts) ?? 0)),
              ...(typeof q.firstTry === 'boolean' ? { firstTry: q.firstTry } : {}),
            };
      if (isObj(v.scenes))
        for (const [sid, sc] of safeEntries(v.scenes))
          if (isObj(sc))
            p.scenes[sid] = {
              completed: sc.completed === true,
              step: Math.max(0, Math.floor(num(sc.step) ?? 0)),
            };
      lessons[id] = p;
    }
  }
  return {
    version: 1,
    lessons,
    settings: sanitizeSettings(raw.settings),
    flash: sanitizeFlash(raw.flash),
    play: sanitizePlay(raw.play),
    recentCharts: sanitizeRecentCharts(raw.recentCharts),
  };
}

function sanitizeRecentCharts(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const x of raw) {
    if (typeof x === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(x) && !out.includes(x))
      out.push(x);
    if (out.length === MAX_RECENT_CHARTS) break;
  }
  return out;
}

export interface LoadResult {
  data: PersistedV1;
  /** true when the stored data came from a newer app: never overwrite it */
  readOnly: boolean;
}

function backUp(storage: StorageLike, text: string, now: number) {
  try {
    storage.setItem(`${STORAGE_KEY}:backup-${now}`, text);
  } catch {
    /* best effort */
  }
}

/**
 * Never throws. Unreadable or unknown-version data is copied to `pokey:v1:backup-<ts>` before
 * defaults are used; data from a newer version (version > 1) is also left untouched (readOnly).
 */
export function loadDetailed(storage: StorageLike, now = Date.now()): LoadResult {
  let text: string | null;
  try {
    text = storage.getItem(STORAGE_KEY);
  } catch {
    return { data: defaultPersisted(), readOnly: false };
  }
  if (!text) return { data: defaultPersisted(), readOnly: false };
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    backUp(storage, text, now);
    return { data: defaultPersisted(), readOnly: false };
  }
  const data = migrate(parsed);
  if (data) return { data, readOnly: false };
  backUp(storage, text, now);
  const newer = isObj(parsed) && typeof parsed.version === 'number' && parsed.version > 1;
  return { data: defaultPersisted(), readOnly: newer };
}

export function load(storage: StorageLike): PersistedV1 {
  return loadDetailed(storage).data;
}

export function save(storage: StorageLike, data: PersistedV1): boolean {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

// ---- export / import: a base64 code of the JSON (copy-pasteable) ----

/** Hand history is opaque to the app (sim/ui owns its shape): only "an array" is checked. */
export interface ImportResult {
  data: PersistedV1;
  history?: unknown[];
}

const MAX_HISTORY = 50;
/** Bankrolls are whole chip units (R1). */
const snapToUnit = (cents: number) => Math.floor(cents / CHIP_UNIT) * CHIP_UNIT;
/** R10: a hand record id is `${seed}-${handNo}`. Anything else in an imported history is dropped. */
const HAND_ID = /^\d+-\d+$/;
const cleanHistory = (h: unknown[]): unknown[] =>
  h.filter((r) => isObj(r) && typeof r.id === 'string' && HAND_ID.test(r.id)).slice(0, MAX_HISTORY);

export function encodeExport(data: PersistedV1, history?: unknown[]): string {
  const payload = history ? { ...data, history: history.slice(0, MAX_HISTORY) } : data;
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return EXPORT_PREFIX + btoa(bin);
}

export function decodeImportFull(code: string): ImportResult | null {
  try {
    const t = code.trim();
    if (!t.startsWith(EXPORT_PREFIX)) return null;
    const bin = atob(t.slice(EXPORT_PREFIX.length));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const raw: unknown = JSON.parse(new TextDecoder().decode(bytes));
    const data = sanitize(raw);
    if (!data) return null;
    const h = isObj(raw) ? raw.history : undefined;
    return Array.isArray(h) ? { data, history: cleanHistory(h) } : { data };
  } catch {
    return null;
  }
}

/** True when a code is well formed but written by a newer pokey (so the message can say so). */
export function isNewerCode(code: string): boolean {
  try {
    const t = code.trim();
    if (!t.startsWith(EXPORT_PREFIX)) return false;
    const bin = atob(t.slice(EXPORT_PREFIX.length));
    const raw: unknown = JSON.parse(
      new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))),
    );
    return isObj(raw) && typeof raw.version === 'number' && raw.version > 1;
  } catch {
    return false;
  }
}

export function decodeImport(code: string): PersistedV1 | null {
  return decodeImportFull(code)?.data ?? null;
}

/** What an import code holds, for the confirm step ("23 lessons, 410 cards, settings"). */
export function summarizeImport(r: ImportResult): string {
  const lessons = Object.values(r.data.lessons).filter((l) => l.completedAt).length;
  const cards = Object.values(r.data.flash.decks).reduce(
    (n, d) => n + Object.keys(d.items).length,
    0,
  );
  const hands = Object.values(r.data.play.stats).reduce((n, st) => n + (st?.hands ?? 0), 0);
  const parts = [
    `${lessons} ${lessons === 1 ? 'lesson' : 'lessons'} done`,
    `${cards} ${cards === 1 ? 'card' : 'cards'} learned or in review`,
    `${hands} ${hands === 1 ? 'hand' : 'hands'} played`,
    'settings',
  ];
  parts.push(
    r.history
      ? `${r.history.length} saved ${r.history.length === 1 ? 'hand' : 'hands'}`
      : 'hand history cleared',
  );
  return parts.join(', ');
}

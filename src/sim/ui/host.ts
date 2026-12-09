// What the simulator needs from its host (R11): storage, bankroll and the worker. `src/sim` never
// touches storage itself; the app implements this over its Store, tests use `memoryHost()`.
import type { Cents, GameId, HandRecord, PlayStats } from '../engine/types';
import type { TablePresetId } from '../bots/types';
import type { DecisionTier } from '../math/types';
import type { EvClient } from '../worker/protocol';

/** One stored hand (the app keeps these opaque except for `id`). */
export interface HistoryItem {
  /** `${seed}-${handNo}` (R10). */
  id: string;
  record: HandRecord;
  /** Hero's net result in cents. */
  net: Cents;
  /** Hero's hole cards. */
  hole: number[];
  worst?: DecisionTier;
  ts: number;
}

export const START_BANKROLL = 100_000;
export const MAX_HISTORY = 50;

export interface SimHost {
  /** The worker client (one per page). */
  ev?: EvClient;
  /** Chips off the table, per game (cents). */
  bankroll(game: GameId): Cents;
  setBankroll(game: GameId, cents: Cents): void;
  stats(game: GameId): PlayStats;
  setStats(game: GameId, stats: PlayStats): void;
  /** R12: reset to the starting bankroll, counted in `stats.resets`; also drops the saved table. */
  resetBankroll(game: GameId): void;
  /** The saved table (opaque JSON) or null. */
  loadTable(): unknown;
  saveTable(snapshot: unknown): void;
  clearTable(): void;
  history(): HistoryItem[];
  pushHistory(item: HistoryItem): void;
  /** The table preset for bot seats (settings); `mixed` when absent. */
  botPreset?(): TablePresetId;
  /** Anonymous event counts (`play-session/<game>`), once per table per visit. */
  track?(event: string): void;
}

export const emptyStats = (): PlayStats => ({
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

/** In-memory host for tests, the gallery and lesson scenes outside the app. */
export function memoryHost(init: { ev?: EvClient } = {}): SimHost & { tracked: string[] } {
  const bank: Partial<Record<GameId, Cents>> = {};
  const stats: Partial<Record<GameId, PlayStats>> = {};
  let table: unknown = null;
  let hist: HistoryItem[] = [];
  const tracked: string[] = [];
  return {
    ev: init.ev,
    tracked,
    bankroll: (g) => bank[g] ?? START_BANKROLL,
    setBankroll: (g, c) => {
      bank[g] = c;
    },
    stats: (g) => stats[g] ?? emptyStats(),
    setStats: (g, s) => {
      stats[g] = s;
    },
    resetBankroll: (g) => {
      bank[g] = START_BANKROLL;
      const s = stats[g] ?? emptyStats();
      stats[g] = { ...s, resets: s.resets + 1 };
      table = null;
    },
    loadTable: () => table,
    saveTable: (s) => {
      table = s;
    },
    clearTable: () => {
      table = null;
    },
    history: () => hist,
    pushHistory: (i) => {
      hist = [i, ...hist.filter((h) => h.id !== i.id)].slice(0, MAX_HISTORY);
    },
    track: (e) => {
      tracked.push(e);
    },
  };
}

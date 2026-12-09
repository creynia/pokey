import {
  TABLE_KEY,
  createStorage,
  decodeImportFull,
  HISTORY_KEY,
  MAX_RECENT_CHARTS,
  START_BANKROLL_CENTS,
  emptyPlayStats,
  defaultPersisted,
  encodeExport,
  loadDetailed,
  save,
  type LessonProgress,
  type PersistedV1,
  type Settings,
  type StorageLike,
} from './storage';
import type { GameId } from '../sim/engine/types';
import type { ContentBundle } from '../content/types';
import type { FlashState } from '../sim/flash/types';

export type LessonStatus = 'new' | 'progress' | 'done';

const emptyLesson = (): LessonProgress => ({ quizzes: {}, scenes: {} });

export class Store {
  private data: PersistedV1;
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private unavailable = false; // localStorage missing: memory only
  private readOnly = false; // stored data is from a newer app: never overwrite it
  private dirty = false; // unsaved changes: only these are written (another tab's data survives)
  private saveFailed = false; // a write was refused (quota)

  /** false when progress cannot be saved; the app shows a banner. Observable via subscribe(). */
  get persistent(): boolean {
    return !this.unavailable && !this.readOnly && !this.saveFailed;
  }

  constructor(
    storage?: StorageLike,
    private debounceMs = 300,
  ) {
    if (storage) {
      this.storage = storage;
    } else {
      const h = createStorage();
      this.storage = h.storage;
      this.unavailable = !h.persistent;
    }
    const loaded = loadDetailed(this.storage);
    this.data = loaded.data;
    this.readOnly = loaded.readOnly;
  }
  private storage: StorageLike;

  get snapshot(): PersistedV1 {
    return this.data;
  }
  get settings(): Settings {
    return this.data.settings;
  }
  get flash(): FlashState {
    return this.data.flash;
  }
  get play(): PersistedV1['play'] {
    return this.data.play;
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  private commit(next: PersistedV1) {
    this.data = next; // new object identity on every change
    this.dirty = true;
    this.listeners.forEach((l) => l());
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), this.debounceMs);
  }

  /** Write to storage now. */
  flush() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (this.readOnly || this.unavailable || !this.dirty) return;
    const ok = save(this.storage, this.data);
    if (ok) this.dirty = false;
    if (ok === this.saveFailed) {
      this.saveFailed = !ok;
      this.listeners.forEach((l) => l());
    }
  }

  private patchLesson(id: string, fn: (p: LessonProgress) => LessonProgress) {
    const cur = this.lesson(id) ?? emptyLesson();
    this.commit({ ...this.data, lessons: { ...this.data.lessons, [id]: fn(cur) } });
  }

  lesson(id: string): LessonProgress | undefined {
    return Object.hasOwn(this.data.lessons, id) ? this.data.lessons[id] : undefined;
  }

  /** Clear a lesson's quiz results (keeps completedAt and scene progress), e.g. to retake an exam. */
  resetLesson(id: string) {
    if (!Object.hasOwn(this.data.lessons, id)) return;
    this.patchLesson(id, (l) => ({ ...l, quizzes: {} }));
  }

  status(id: string): LessonStatus {
    const p = this.lesson(id);
    if (!p) return 'new';
    if (p.completedAt) return 'done';
    if (p.startedAt || Object.keys(p.quizzes).length || Object.keys(p.scenes).length)
      return 'progress';
    return 'new';
  }

  /** Called when a lesson is opened. */
  start(id: string, now = Date.now()) {
    if (this.lesson(id)?.startedAt) return;
    this.patchLesson(id, (l) => ({ ...l, startedAt: now }));
  }

  markQuiz(lessonId: string, quizId: string, correct: boolean) {
    this.patchLesson(lessonId, (l) => {
      const prev = l.quizzes[quizId];
      return {
        ...l,
        startedAt: l.startedAt ?? Date.now(),
        quizzes: {
          ...l.quizzes,
          [quizId]: {
            correct: (prev?.correct ?? false) || correct,
            attempts: (prev?.attempts ?? 0) + 1,
            firstTry: prev ? (prev.firstTry ?? (prev.attempts === 1 && prev.correct)) : correct,
          },
        },
      };
    });
  }

  markSceneStep(lessonId: string, sceneId: string, step: number) {
    this.patchLesson(lessonId, (l) => {
      const prev = l.scenes[sceneId];
      return {
        ...l,
        scenes: {
          ...l.scenes,
          [sceneId]: { completed: prev?.completed ?? false, step: Math.max(prev?.step ?? 0, step) },
        },
      };
    });
  }

  markSceneComplete(lessonId: string, sceneId: string) {
    this.patchLesson(lessonId, (l) => ({
      ...l,
      scenes: { ...l.scenes, [sceneId]: { step: l.scenes[sceneId]?.step ?? 0, completed: true } },
    }));
  }

  completeLesson(id: string, done = true, now = Date.now()) {
    this.patchLesson(id, (l) => {
      const { completedAt: _drop, ...rest } = l;
      return done ? { ...rest, startedAt: l.startedAt ?? now, completedAt: now } : rest;
    });
  }

  /** Replaces the flashcard state (the study WP builds the next state with its pure scheduler). */
  setFlash(next: FlashState) {
    this.commit({ ...this.data, flash: next });
  }

  /** Replaces the play state (bankrolls and stats); the integration WP owns the updates. */
  setPlay(next: PersistedV1['play']) {
    this.commit({ ...this.data, play: next });
  }

  /**
   * Cashes the saved table's chips back into its game's bankroll, then drops it (the error screen's
   * "reset the table"): clearing alone would lose the hero's stack.
   */
  discardTable() {
    const t = this.readTable() as { game?: unknown; hero?: unknown } | null;
    const game = t?.game as GameId | undefined;
    const hero = t?.hero;
    if (game && typeof hero === 'number' && Number.isFinite(hero) && hero > 0) {
      const have = this.data.play.bankrollCents[game] ?? START_BANKROLL_CENTS;
      // table first, then the bankroll: a crash in between can lose chips but never duplicate them
      this.clearTable();
      this.setPlay({
        ...this.data.play,
        bankrollCents: { ...this.data.play.bankrollCents, [game]: have + hero },
      });
    } else this.clearTable();
    this.flush();
  }

  /** Drops the table snapshot (the error screen's "reset the table"); everything else stays. */
  clearTable() {
    this.removeKey(TABLE_KEY);
  }

  private removeKey(key: string) {
    try {
      this.storage.removeItem(key);
    } catch {
      /* best effort */
    }
  }

  /** The saved table snapshot (opaque; sim/ui owns the shape), or null. */
  readTable(): unknown {
    try {
      const raw = this.storage.getItem(TABLE_KEY);
      return raw ? (JSON.parse(raw) as unknown) : null;
    } catch {
      return null;
    }
  }

  writeTable(snapshot: unknown): void {
    try {
      this.storage.setItem(TABLE_KEY, JSON.stringify(snapshot));
    } catch {
      /* best effort: a table that cannot be saved is just not resumed */
    }
  }

  writeHistory(items: unknown[]): void {
    try {
      this.storage.setItem(HISTORY_KEY, JSON.stringify(items));
    } catch {
      /* best effort */
    }
  }

  /** The hero's chips at the saved table of `game`, in cents, or undefined when there is none. */
  heroStackCents(game?: GameId): number | undefined {
    const t = this.readTable();
    if (typeof t !== 'object' || t === null) return undefined;
    if (game !== undefined && (t as { game?: unknown }).game !== game) return undefined;
    const h = (t as { hero?: unknown }).hero;
    return typeof h === 'number' && Number.isFinite(h) && h >= 0 ? h : undefined;
  }

  /** R12: a busted hero starts over at the default bankroll; the reset is counted, never hidden. */
  resetBankroll(game: GameId) {
    this.clearTable(); // a saved stack must not duplicate the chips the new bankroll gives
    const stats = this.data.play.stats[game] ?? emptyPlayStats();
    this.setPlay({
      bankrollCents: { ...this.data.play.bankrollCents, [game]: START_BANKROLL_CENTS },
      stats: { ...this.data.play.stats, [game]: { ...stats, resets: stats.resets + 1 } },
    });
    this.flush();
  }

  updateSettings(patch: Partial<Settings>) {
    this.commit({ ...this.data, settings: { ...this.data.settings, ...patch } });
  }

  /** Moves a chart to the front of the recent list (study's chart screen calls it on open). */
  noteChart(id: string) {
    const cur = this.data.recentCharts;
    if (cur[0] === id) return;
    const next = [id, ...cur.filter((c) => c !== id)].slice(0, MAX_RECENT_CHARTS);
    this.commit({ ...this.data, recentCharts: next });
  }

  /** The stored hand history (opaque; sim/ui owns the shape), or [] when there is none. */
  readHistory(): unknown[] {
    try {
      const v: unknown = JSON.parse(this.storage.getItem(HISTORY_KEY) ?? '[]');
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  }

  exportCode(opts: { history?: boolean } = {}): string {
    return encodeExport(this.data, opts.history ? this.readHistory() : undefined);
  }

  importCode(code: string): boolean {
    const r = decodeImportFull(code);
    if (!r) return false;
    // An import replaces everything: the old table and (unless the code has one) history go too.
    this.commit(r.data);
    this.clearTable();
    if (r.history) {
      try {
        this.storage.setItem(HISTORY_KEY, JSON.stringify(r.history));
      } catch {
        /* best effort */
      }
    } else this.removeKey(HISTORY_KEY);
    return true;
  }

  /**
   * Clear lesson, flashcard and play progress, the saved table and the hand history (keeps
   * settings unless `settings` is true).
   */
  reset(settings = false) {
    this.clearTable();
    this.removeKey(HISTORY_KEY);
    const fresh = defaultPersisted();
    this.commit(settings ? fresh : { ...fresh, settings: this.data.settings });
  }
}

/** First lesson (chapter order) that is not complete, else null. */
export function nextLesson(content: ContentBundle, store: Store): string | null {
  for (const l of content.lessons) if (store.status(l.id) !== 'done') return l.id;
  return null;
}

export function overallProgress(
  content: ContentBundle,
  store: Store,
): { done: number; total: number } {
  const total = content.lessons.length;
  return { total, done: content.lessons.filter((l) => store.status(l.id) === 'done').length };
}

import { describe, expect, it, vi } from 'vitest';
import { MemoryStorage, STORAGE_KEY, emptyFlash, load } from '../../src/app/storage';
import { Store, nextLesson, overallProgress } from '../../src/app/store';
import type { ContentBundle } from '../../src/content/types';

const bundle = (ids: string[]): ContentBundle => ({
  chapters: [{ id: 'c', title: 'C', summary: '', lessons: ids }],
  sources: [],
  lessons: ids.map((id) => ({
    id,
    title: id,
    summary: '',
    minutes: 1,
    chapterId: 'c',
    blocks: [],
  })),
  glossary: [],
  charts: {},
  decks: {},
  staticDecks: {},
});

describe('Store', () => {
  it('tracks status: new -> progress -> done and back (all lessons open)', () => {
    const s = new Store(new MemoryStorage());
    expect(s.status('a')).toBe('new');
    s.start('a');
    expect(s.status('a')).toBe('progress');
    s.completeLesson('a');
    expect(s.status('a')).toBe('done');
    s.completeLesson('a', false);
    expect(s.status('a')).toBe('progress');
  });
  it('records quizzes and scene progress', () => {
    const s = new Store(new MemoryStorage());
    s.markQuiz('a', 'q1', false);
    s.markQuiz('a', 'q1', true);
    expect(s.lesson('a')?.quizzes.q1).toEqual({ correct: true, attempts: 2, firstTry: false });
    s.markSceneStep('a', 's', 2);
    s.markSceneStep('a', 's', 1);
    s.markSceneComplete('a', 's');
    expect(s.lesson('a')?.scenes.s).toEqual({ completed: true, step: 2 });
  });
  it('notifies subscribers with a new snapshot per change', () => {
    const s = new Store(new MemoryStorage());
    const fn = vi.fn();
    const off = s.subscribe(fn);
    const before = s.snapshot;
    s.updateSettings({ theme: 'light' });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(s.snapshot).not.toBe(before);
    off();
    s.updateSettings({ theme: 'dark' });
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it('debounces saves and flushes on demand', () => {
    vi.useFakeTimers();
    const m = new MemoryStorage();
    const s = new Store(m, 300);
    s.completeLesson('a');
    expect(m.getItem(STORAGE_KEY)).toBeNull();
    vi.advanceTimersByTime(301);
    expect(load(m).lessons.a?.completedAt).toBeTypeOf('number');
    vi.useRealTimers();
  });
  it('export/import and reset keep settings unless asked', () => {
    const s = new Store(new MemoryStorage());
    s.completeLesson('a');
    s.updateSettings({ theme: 'dark' });
    const code = s.exportCode();
    s.reset();
    expect(s.status('a')).toBe('new');
    expect(s.settings.theme).toBe('dark');
    expect(s.importCode('nope')).toBe(false);
    expect(s.importCode(code)).toBe(true);
    expect(s.status('a')).toBe('done');
    s.reset(true);
    expect(s.settings.theme).toBe('system');
  });
  it('nextLesson / overallProgress', () => {
    const s = new Store(new MemoryStorage());
    const c = bundle(['a', 'b', 'c']);
    s.completeLesson('a');
    s.completeLesson('c');
    expect(nextLesson(c, s)).toBe('b');
    expect(overallProgress(c, s)).toEqual({ done: 2, total: 3 });
  });
  it('keeps flash and play state, and keeps them through export/import', () => {
    const mem = new MemoryStorage();
    const s = new Store(mem, 0);
    expect(s.flash).toEqual(emptyFlash());
    s.setFlash({ ...emptyFlash(), streak: { current: 2, best: 3, lastDay: 100 } });
    s.setPlay({ bankrollCents: { nlhe: 9_000 }, stats: {} });
    s.flush();
    expect(load(mem).flash.streak.best).toBe(3);
    const code = s.exportCode();
    const t = new Store(new MemoryStorage(), 0);
    expect(t.importCode(code)).toBe(true);
    expect(t.flash.streak.current).toBe(2);
    expect(t.play.bankrollCents.nlhe).toBe(9_000);
  });
  it('clearTable removes the table snapshot only', () => {
    const mem = new MemoryStorage();
    mem.setItem('pokey:table:v1', '{}');
    mem.setItem('pokey:history:v1', '[]');
    const s = new Store(mem, 0);
    s.clearTable();
    expect(mem.getItem('pokey:table:v1')).toBeNull();
    expect(mem.getItem('pokey:history:v1')).toBe('[]');
  });
});

describe('recent charts and history export', () => {
  it('noteChart keeps five, newest first, no repeats, and survives a reload', () => {
    const m = new MemoryStorage();
    const s = new Store(m, 0);
    for (const id of ['a', 'b', 'c', 'd', 'e', 'f', 'c']) s.noteChart(id);
    expect(s.snapshot.recentCharts).toEqual(['c', 'f', 'e', 'd', 'b']);
    s.flush();
    expect(load(m).recentCharts).toEqual(['c', 'f', 'e', 'd', 'b']);
  });
  it('drops junk recent ids when loading', () => {
    const m = new MemoryStorage();
    m.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: 1, recentCharts: ['ok-1', 'Bad Id', 7, 'ok-1', '__proto__'] }),
    );
    expect(load(m).recentCharts).toEqual(['ok-1']);
  });
  it('exports history only on request and restores it on import', () => {
    const m = new MemoryStorage();
    m.setItem('pokey:history:v1', JSON.stringify([{ id: '1-1' }, { id: '1-2' }]));
    const s = new Store(m, 0);
    expect(s.exportCode()).not.toBe(s.exportCode({ history: true }));
    const other = new MemoryStorage();
    const t = new Store(other, 0);
    expect(t.importCode(s.exportCode({ history: true }))).toBe(true);
    expect(JSON.parse(other.getItem('pokey:history:v1')!)).toEqual([{ id: '1-1' }, { id: '1-2' }]);
    const plain = new MemoryStorage();
    expect(new Store(plain, 0).importCode(s.exportCode())).toBe(true);
    expect(plain.getItem('pokey:history:v1')).toBeNull();
  });
});

import { describe, expect, it, vi } from 'vitest';
import {
  HISTORY_KEY,
  MemoryStorage,
  STORAGE_KEY,
  TABLE_KEY,
  decodeImport,
  defaultPersisted,
  emptyPlayStats,
  encodeExport,
  load,
  migrate,
  sanitize,
  sanitizeSettings,
  save,
} from '../../src/app/storage';
import { Store } from '../../src/app/store';

const backups = (m: MemoryStorage) => m.keys().filter((k) => k.startsWith('pokey:v1:backup-'));

describe('storage', () => {
  it('uses the pokey keys and reads back what it wrote', () => {
    const m = new MemoryStorage();
    const d = defaultPersisted();
    d.settings.game = 'plo4';
    expect(save(m, d)).toBe(true);
    expect(STORAGE_KEY).toBe('pokey:v1');
    expect(HISTORY_KEY).toBe('pokey:history:v1');
    expect(TABLE_KEY).toBe('pokey:table:v1');
    expect(load(m).settings.game).toBe('plo4');
  });
  it('never throws on junk and falls back to defaults', () => {
    const m = new MemoryStorage();
    m.setItem(STORAGE_KEY, '{not json');
    expect(load(m)).toEqual(defaultPersisted());
    expect(sanitize({ version: 2 })).toBeNull();
  });
  it('defaults follow R19', () => {
    const s = defaultPersisted().settings;
    expect(s).toMatchObject({ stakes: '0.5/1', confirmOn: 'costly', pacing: 'normal' });
    expect(s.bots).toEqual(['rock', 'station', 'tag', 'lag', 'maniac']);
  });
  it('sanitizes persistAsked to no | granted | denied', () => {
    expect(sanitizeSettings({ persistAsked: 'granted' }).persistAsked).toBe('granted');
    expect(sanitizeSettings({ persistAsked: 'yes' }).persistAsked).toBe('no');
    expect(sanitizeSettings({}).persistAsked).toBe('no');
  });
  it('sanitizes settings and drops prototype keys', () => {
    const s = sanitizeSettings({
      game: 'bogus',
      stakes: '9/9',
      bots: ['rock'],
      confirmOn: 'never',
      pacing: 'instant',
      flashSessionSize: 7,
      practiceTab: 'cards',
    });
    expect(s.game).toBe('nlhe');
    expect(s.stakes).toBe('0.5/1');
    expect(s.bots).toHaveLength(5);
    expect(s.confirmOn).toBe('never');
    expect(s.pacing).toBe('instant');
    expect(s.flashSessionSize).toBe(20);
    expect(s.practiceTab).toBe('cards');
    const bad: unknown = JSON.parse('{"version":1,"lessons":{"__proto__":{"quizzes":{}},"ok":{}}}');
    const out = sanitize(bad)!;
    expect(Object.keys(out.lessons)).toEqual(['ok']);
  });
  it('clamps flash state and play stats, and reads them back', () => {
    const d = defaultPersisted();
    d.flash.decks['sample-deck'] = {
      include: true,
      newPerDay: 10,
      items: { a: { box: 3, due: 5, seen: 2, lapses: 0, last: 4 } },
    };
    d.play.bankrollCents.nlhe = 12_345;
    d.play.stats.nlhe = { ...emptyPlayStats(), hands: 3, netCents: -250 };
    expect(sanitize(JSON.parse(JSON.stringify(d)))).toEqual(d);
    const wild = sanitize({
      version: 1,
      flash: { decks: { x: { items: { y: { box: 99, due: -5 } } } } },
      play: { bankrollCents: { nlhe: -1 }, stats: { nlhe: { hands: 'many' } } },
    })!;
    expect(wild.flash.decks.x?.items.y?.box).toBe(5);
    expect(wild.flash.decks.x?.items.y?.due).toBe(0);
    expect(wild.play.bankrollCents.nlhe).toBe(0);
    expect(wild.play.stats.nlhe?.hands).toBe(0);
  });
  it('export codes round-trip and reject other prefixes', () => {
    const d = defaultPersisted();
    expect(decodeImport(encodeExport(d))).toEqual(d);
    expect(decodeImport('crappy1:abc')).toBeNull();
    expect(decodeImport('pokey1:!!!')).toBeNull();
  });
  it('a throwing localStorage falls back to memory without throwing', () => {
    const boom = {
      getItem() {
        throw new Error('blocked');
      },
      setItem() {
        throw new Error('blocked');
      },
      removeItem() {},
    };
    const real = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', { value: boom, configurable: true });
    try {
      const s = new Store();
      expect(s.persistent).toBe(false);
      s.completeLesson('a');
      s.flush();
      expect(s.status('a')).toBe('done');
    } finally {
      if (real) Object.defineProperty(globalThis, 'localStorage', real);
    }
  });

  it('backs up corrupt JSON before loading defaults', () => {
    const m = new MemoryStorage();
    m.setItem(STORAGE_KEY, '{oops');
    const s = new Store(m);
    expect(s.snapshot).toEqual(defaultPersisted());
    expect(s.persistent).toBe(true);
    expect(backups(m).map((k) => m.getItem(k))).toEqual(['{oops']);
  });
  it('a newer version is backed up, never overwritten, and shows the banner', () => {
    const m = new MemoryStorage();
    const newer = JSON.stringify({ version: 2, lessons: { x: 1 } });
    m.setItem(STORAGE_KEY, newer);
    const s = new Store(m);
    expect(s.persistent).toBe(false);
    s.completeLesson('a');
    s.flush();
    expect(m.getItem(STORAGE_KEY)).toBe(newer);
    expect(backups(m).map((k) => m.getItem(k))).toEqual([newer]);
  });
  it('an unknown older version is backed up but stays writable', () => {
    const m = new MemoryStorage();
    m.setItem(STORAGE_KEY, JSON.stringify({ version: 0 }));
    const s = new Store(m);
    expect(s.persistent).toBe(true);
    expect(backups(m)).toHaveLength(1);
  });
  it('migrate: v1 is the identity, others are refused', () => {
    const d = defaultPersisted();
    expect(migrate(d)).toEqual(d);
    expect(migrate({ version: 7 })).toBeNull();
    expect(migrate('x')).toBeNull();
  });
  it('a refused save (quota) flips persistent and notifies; a later save recovers', () => {
    const m = new MemoryStorage();
    const s = new Store(m);
    const fn = vi.fn();
    s.subscribe(fn);
    let full = true;
    const set = m.setItem.bind(m);
    m.setItem = (k, v) => {
      if (full) throw new Error('QuotaExceededError');
      set(k, v);
    };
    s.completeLesson('a');
    fn.mockClear();
    s.flush();
    expect(s.persistent).toBe(false);
    expect(fn).toHaveBeenCalledTimes(1);
    full = false;
    s.flush();
    expect(s.persistent).toBe(true);
  });
});

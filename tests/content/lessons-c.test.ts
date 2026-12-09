// Lessons 22-35 (content-c): the PLO, PLO5, Hi-Lo and practical chapters.
// Structure, wording, scene legality (a tiny table driver) and every number the prose quotes,
// recomputed here (exact fractions, enumeration) or pinned from the offline enumerations that the
// design docs name (hu.c / low.py style scripts; counts are exact, see each comment).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildContent } from '../../src/content/load';
import { expandNumbers } from '../../src/content/compile';
import { parseCards } from '../../src/sim/engine/cards';
import { GAMES } from '../../src/sim/engine/games';
import { validateScene } from '../../src/sim/scene/validate';
import type { SceneConfig, ScriptedAction } from '../../src/sim/scene/types';

const root = process.cwd();
const bundle = buildContent(root);

const LESSONS: { id: string; n: number; chapter: string; game?: string; quizzes?: [number, number] }[] = [
  { id: 'omaha-rules', n: 22, chapter: 'plo', game: 'plo4' },
  { id: 'plo-starting-hands', n: 23, chapter: 'plo', game: 'plo4' },
  { id: 'plo-postflop', n: 24, chapter: 'plo', game: 'plo4' },
  { id: 'plo-outs-and-wraps', n: 25, chapter: 'plo', game: 'plo4' },
  { id: 'plo5-basics', n: 26, chapter: 'plo5', game: 'plo5' },
  { id: 'plo5-strategy', n: 27, chapter: 'plo5', game: 'plo5' },
  { id: 'hilo-rules', n: 28, chapter: 'hilo', game: 'plo8' },
  { id: 'scoop-and-quarter', n: 29, chapter: 'hilo', game: 'plo8' },
  { id: 'hilo-starting-hands', n: 30, chapter: 'hilo', game: 'plo8' },
  { id: 'big-o', n: 31, chapter: 'hilo', game: 'plo5-8' },
  { id: 'player-types', n: 32, chapter: 'practical' },
  { id: 'bankroll-and-rake', n: 33, chapter: 'practical' },
  { id: 'playing-for-real', n: 34, chapter: 'practical' },
  { id: 'final-exam', n: 35, chapter: 'practical' },
];
const IDS = LESSONS.map((l) => l.id);
const raw = (id: string): string => {
  const l = LESSONS.find((x) => x.id === id)!;
  return readFileSync(join(root, 'content/lessons', `${l.n}-${id}.md`), 'utf8');
};
const text = (id: string): string => expandNumbers(raw(id));
const lessonOf = (id: string) => bundle.lessons.find((l) => l.id === id)!;
const scenesOf = (id: string): SceneConfig[] =>
  lessonOf(id).blocks.flatMap((b) => (b.kind === 'scene' ? [b.scene] : []));

// ---------- exact arithmetic helpers ----------
const choose = (n: number, k: number): bigint => {
  if (k < 0 || k > n) return 0n;
  let r = 1n;
  for (let i = 1; i <= k; i++) r = (r * BigInt(n - k + i)) / BigInt(i);
  return r;
};
const gcd = (a: bigint, b: bigint): bigint => (b === 0n ? (a < 0n ? -a : a) : gcd(b, a % b));
const frac = (n: bigint, d: bigint): string => {
  const g = gcd(n, d);
  return `${n / g}/${d / g}`;
};
/** exact fraction -> percent string with `d` decimals, rounded half up (no float error) */
const pct = (num: bigint, den: bigint, d: number): string => {
  const n = num * 10n ** BigInt(d + 2) * 2n;
  const q = (n / den + 1n) / 2n;
  const s = q.toString().padStart(d + 1, '0');
  return `${s.slice(0, -d)}.${s.slice(-d)}`;
};
const hasAll = (t: string, parts: string[]) => {
  for (const s of parts) expect(t, s).toContain(s);
};

// ---------- structure ----------
describe('lessons 22-35: structure and wording', () => {
  it('exist in order with the right ids, chapters, games and chapter lists', () => {
    const got = bundle.lessons.filter((l) => IDS.includes(l.id));
    expect(got.map((l) => l.id)).toEqual(IDS);
    for (const e of LESSONS) {
      const l = lessonOf(e.id);
      expect(l.chapterId).toBe(e.chapter);
      expect(l.game).toBe(e.game);
      expect(l.sources?.length ?? 0).toBeGreaterThan(0);
    }
    const ch = (id: string) => bundle.chapters.find((c) => c.id === id)!.lessons;
    expect(ch('plo')).toEqual(IDS.slice(0, 4));
    expect(ch('plo5')).toEqual(IDS.slice(4, 6));
    expect(ch('hilo')).toEqual(IDS.slice(6, 10));
    expect(ch('practical')).toEqual(IDS.slice(10, 14));
  });

  it('has real content: no stub text, no banned wording, a citation and a source list in each', () => {
    const banned =
      /being written|todo|lorem|guarantee|can't lose|sure thing|get rich|risk[- ]free|—|–|\bcasino\b.*\bbeat\b/i;
    for (const id of IDS) {
      const t = raw(id);
      expect(t, id).not.toMatch(banned);
      expect(t, `${id} cites a source`).toMatch(/\[\^1\]/);
      const body = lessonOf(id).blocks;
      expect(body.length).toBeGreaterThan(2);
      expect(body.at(-1)?.kind === 'quiz' || body.at(-1)?.kind === 'practise', id).toBe(true);
    }
  });

  it('every lesson has 2 to 4 quizzes (the exam has 12) with answers in range and no placeholder', () => {
    for (const id of IDS) {
      const qs = lessonOf(id).blocks.flatMap((b) => (b.kind === 'quiz' ? [b.quiz] : []));
      if (id === 'final-exam') expect(qs).toHaveLength(12);
      else {
        expect(qs.length, id).toBeGreaterThanOrEqual(2);
        expect(qs.length, id).toBeLessThanOrEqual(4);
      }
      for (const q of qs) {
        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(q.answer).toBeLessThan(q.choices.length);
        expect(q.explanation.length).toBeGreaterThan(10);
      }
    }
  });

  it('every lesson has at least one math box and a practise block (the exam excepted for math)', () => {
    for (const id of IDS) {
      const kinds = lessonOf(id).blocks.map((b) => b.kind);
      if (id !== 'final-exam' && id !== 'playing-for-real') expect(kinds, id).toContain('math');
      expect(kinds, id).toContain('practise');
    }
  });

  it('chart embeds follow the curriculum (wired by content-a); practise links use the curriculum ids', () => {
    const embeds = IDS.flatMap((id) =>
      lessonOf(id).blocks.flatMap((b) => (b.kind === 'chart' ? [`${id}:${b.chart.id}`] : [])),
    );
    expect(embeds).toEqual([
      'plo-starting-hands:plo-hand-classes',
      'plo-outs-and-wraps:outs-odds-plo',
      'hilo-starting-hands:hilo-low-odds',
      'bankroll-and-rake:rake-cost',
    ]);
    for (const id of IDS) expect(lessonOf(id).blocks.map((b) => b.kind)).not.toContain('deck');
    const links = IDS.flatMap((id) =>
      lessonOf(id).blocks.flatMap((b) => (b.kind === 'practise' ? b.links.map((k) => k.to) : [])),
    );
    const ids = links.map((to) => to.split('/').pop());
    for (const want of [
      'winner-plo',
      'open-fold-plo',
      'plo-hand-classes',
      'nuts-plo',
      'outs-odds-plo',
      'outs-plo',
      'winner-plo5',
      'low-qualify',
      'scoop-or-split',
      'hilo-low-odds',
      'rake-cost',
      'variance',
    ])
      expect(ids, want).toContain(want);
  });
});

// ---------- scenes ----------
const HERO = 0;
interface Snap {
  street: string;
  next: number | null;
  pot: number;
}
/** A tiny table (blinds 50/100, unit 5, pot-limit or no-limit) that replays preludes and scripts. */
class Table {
  readonly SB = 50;
  readonly BB = 100;
  stack = new Map<number, number>();
  alive = new Set<number>();
  total = new Map<number, number>();
  cs = new Map<number, number>();
  B = 0;
  lastFull = 100;
  acted = new Set<number>();
  last: number | null = null;
  street = 'preflop';
  order: number[] = [];
  sbSeat: number;
  bbSeat: number;
  constructor(
    readonly seats: number[],
    readonly button: number,
    readonly game: string,
  ) {
    this.seats = [...seats].sort((a, b) => a - b);
    const n = this.seats.length;
    const i = this.seats.indexOf(button);
    this.sbSeat = n === 2 ? button : this.seats[(i + 1) % n]!;
    this.bbSeat = n === 2 ? this.seats[(i + 1) % n]! : this.seats[(i + 2) % n]!;
    for (const s of this.seats) {
      this.stack.set(s, 10000);
      this.alive.add(s);
      this.total.set(s, 0);
      this.cs.set(s, 0);
    }
    this.post(this.sbSeat, this.SB);
    this.post(this.bbSeat, this.BB);
    this.B = this.BB;
    this.setOrder();
  }
  post(s: number, a: number) {
    this.stack.set(s, this.stack.get(s)! - a);
    this.cs.set(s, this.cs.get(s)! + a);
    this.total.set(s, this.total.get(s)! + a);
  }
  pot() {
    return [...this.total.values()].reduce((a, b) => a + b, 0);
  }
  setOrder() {
    const n = this.seats.length;
    const start =
      this.street === 'preflop'
        ? n > 2
          ? this.seats[(this.seats.indexOf(this.bbSeat) + 1) % n]!
          : this.button
        : this.seats[(this.seats.indexOf(this.button) + 1) % n]!;
    const i = this.seats.indexOf(start);
    this.order = Array.from({ length: n }, (_, k) => this.seats[(i + k) % n]!);
  }
  over() {
    return this.street === 'done' || this.street === 'showdown';
  }
  next(): number | null {
    if (this.over()) return null;
    let seq = this.order;
    if (this.last !== null) {
      const i = seq.indexOf(this.last);
      seq = [...seq.slice(i + 1), ...seq.slice(0, i + 1)];
    }
    for (const s of seq)
      if (
        this.alive.has(s) &&
        this.stack.get(s)! > 0 &&
        (!this.acted.has(s) || this.cs.get(s)! < this.B)
      )
        return s;
    return null;
  }
  toCall(s: number) {
    return this.B - this.cs.get(s)!;
  }
  potTo(s: number) {
    return this.B + this.pot() + this.toCall(s);
  }
  bounds(s: number) {
    const minTo = this.B === 0 ? this.BB : this.B + this.lastFull;
    let maxTo = this.cs.get(s)! + this.stack.get(s)!;
    if (this.game !== 'nlhe') maxTo = Math.min(maxTo, this.potTo(s));
    return { minTo, maxTo };
  }
  act(s: number, type: string, to?: number) {
    const exp = this.next();
    if (exp !== s) throw new Error(`${this.street}: seat ${s} ${type} but ${exp} is next`);
    const tc = this.toCall(s);
    if (type === 'fold') {
      if (tc === 0) throw new Error('free fold');
      this.alive.delete(s);
    } else if (type === 'check') {
      if (tc !== 0) throw new Error(`check facing ${tc}`);
      this.acted.add(s);
    } else if (type === 'call') {
      if (tc === 0) throw new Error('call with nothing to call');
      this.post(s, Math.min(tc, this.stack.get(s)!));
      this.acted.add(s);
    } else if (type === 'bet' || type === 'raise') {
      if (to === undefined || to % 5 !== 0) throw new Error(`amount ${to} is off the 5c unit`);
      if (this.street !== 'preflop' && (type === 'bet') !== (this.B === 0))
        throw new Error(`${type} with a current bet of ${this.B}`);
      const { minTo, maxTo } = this.bounds(s);
      if (to < minTo || to > maxTo) throw new Error(`to ${to} outside ${minTo}..${maxTo}`);
      this.post(s, to - this.cs.get(s)!);
      this.lastFull = Math.max(this.lastFull, to - this.B);
      this.B = to;
      this.acted = new Set([s]);
    } else throw new Error(`bad action ${type}`);
    this.last = s;
    if (this.alive.size === 1) {
      this.street = 'done';
      return;
    }
    if (this.next() === null) {
      if (this.street === 'river') {
        this.street = 'showdown';
        return;
      }
      this.street = { preflop: 'flop', flop: 'turn', turn: 'river' }[this.street] as string;
      for (const k of this.seats) this.cs.set(k, 0);
      this.B = 0;
      this.lastFull = this.BB;
      this.acted = new Set();
      this.last = null;
      this.setOrder();
    }
  }
  snap(): Snap {
    return { street: this.street, next: this.next(), pot: this.pot() };
  }
}

interface Played {
  complete: boolean;
  heroActions: string[];
  final: Snap;
  table: Table;
}
const snapDown = (c: number) => Math.floor(c / 5) * 5;
/** Replays prelude + scripts + the hero's `expect`ed actions. Stops at the first unscripted bot. */
function playScene(scene: SceneConfig): Played {
  const t = new Table(
    scene.seats.map((s) => s.seat),
    scene.button ?? 0,
    scene.game,
  );
  for (const a of scene.prelude ?? []) t.act(a.seat, a.type, a.to);
  const queues = new Map<number, ScriptedAction[]>();
  const heroActions: string[] = [];
  let blocked = false;
  const drain = () => {
    for (;;) {
      const nx = t.next();
      if (nx === null || nx === HERO) return;
      const q = queues.get(nx);
      if (!q || q.length === 0) {
        blocked = true;
        return;
      }
      const a = q.shift()!;
      t.act(nx, a.type, a.to);
    }
  };
  for (const step of scene.steps ?? []) {
    const bySeat = new Map<number, ScriptedAction[]>();
    for (const a of step.script ?? []) bySeat.set(a.seat, [...(bySeat.get(a.seat) ?? []), a]);
    for (const [seat, list] of bySeat) queues.set(seat, list);
    const c = step.completeWhen;
    drain();
    if ('acknowledged' in c) continue;
    for (let guard = 0; guard < 12 && !blocked && !t.over() && t.next() === HERO; guard++) {
      const m = step.expect?.[0];
      const types = m ? (Array.isArray(m.type) ? m.type : [m.type]) : ['check', 'call'];
      const tc = t.toCall(HERO);
      const type =
        types.find((x) => (x === 'check' ? tc === 0 : x === 'call' ? tc > 0 : x === 'fold' ? tc > 0 : true)) ??
        types[0]!;
      if (step.allowedActions) expect(step.allowedActions, `${scene.id}/${step.id}`).toContain(type);
      let to: number | undefined;
      if (type === 'bet' || type === 'raise') {
        const size = m?.size ?? step.allowedSizes?.[0];
        const b = t.bounds(HERO);
        if (size === 'pot') to = b.maxTo;
        else if (size === 'half') to = t.cs.get(HERO)! + snapDown(t.pot() / 2);
        else if (size === 'third') to = t.cs.get(HERO)! + snapDown(t.pot() / 3);
        else if (size === 'two-thirds') to = t.cs.get(HERO)! + snapDown((t.pot() * 2) / 3);
        else to = b.minTo;
        if (m?.minTo !== undefined) to = Math.max(to, m.minTo);
      }
      t.act(HERO, type, to);
      heroActions.push(`${type}${to ? ` ${to}` : ''}`);
      if ('action' in c && !('street' in c)) break;
      drain();
    }
    drain();
  }
  return { complete: t.over(), heroActions, final: t.snap(), table: t };
}

describe('scenes (lessons 22-35)', () => {
  const EXPECTED: Record<string, string[]> = {
    'omaha-rules': ['l22-s1'],
    'plo-starting-hands': ['l23-s1', 'l23-s2', 'l23-s3'],
    'plo-postflop': ['l24-s1'],
    'plo5-strategy': ['l27-s1'],
    'hilo-rules': ['l28-s1'],
    'scoop-and-quarter': ['l29-s1', 'l29-s2'],
    'player-types': ['l32-s1', 'l32-s2'],
  };
  it('are exactly the planned set with lNN-sN ids', () => {
    for (const id of IDS)
      expect(
        scenesOf(id).map((s) => s.id),
        id,
      ).toEqual(EXPECTED[id] ?? []);
  });

  it('validate, use the lesson game, and have a hero plus forced cards that deal legally', () => {
    for (const id of IDS)
      for (const s of scenesOf(id)) {
        const v = validateScene(s);
        expect(v.ok, `${s.id}: ${v.ok ? '' : v.errors.join('; ')}`).toBe(true);
        expect(s.game).toBe(lessonOf(id).game ?? s.game);
        expect(s.seats.find((x) => x.kind === 'hero')?.seat).toBe(HERO);
        const need = GAMES[s.game].holeCards;
        for (const step of s.steps ?? [])
          for (const d of step.deals ?? []) {
            const used: string[] = [];
            for (const cards of Object.values(d.hole ?? {})) {
              expect(cards).toHaveLength(need);
              used.push(...(cards as string[]));
            }
            used.push(...(d.board ?? []));
            expect(parseCards(used.join(' ')).length).toBe(used.length); // throws on a duplicate
          }
        // scripted actions are bots' only, on the 5c unit; every step has a way to finish
        const scripted = [...(s.prelude ?? []), ...(s.steps ?? []).flatMap((x) => x.script ?? [])];
        for (const a of (s.steps ?? []).flatMap((x) => x.script ?? [])) expect(a.seat).not.toBe(HERO);
        for (const a of scripted) if (a.to !== undefined) expect(a.to % 5).toBe(0);
        for (const step of s.steps ?? []) {
          const to = (m: { minTo?: number; maxTo?: number }) => [m.minTo, m.maxTo];
          for (const m of step.expect ?? []) for (const v2 of to(m)) if (v2 !== undefined) expect(v2 % 5).toBe(0);
          expect(step.completeWhen).toBeDefined();
          // C8: a step that plays to the end of the hand lets the hero call and fold
          if ('street' in step.completeWhen && step.completeWhen.street === 'complete' && step.allowedActions)
            expect(step.allowedActions, `${s.id}/${step.id}`).toEqual(expect.arrayContaining(['call', 'fold']));
        }
      }
  });

  it('replay: preludes are legal, the hero acts next, and scripted scenes run to the end', () => {
    const fully = ['l22-s1', 'l28-s1', 'l29-s1', 'l29-s2', 'l32-s1'];
    for (const id of IDS)
      for (const s of scenesOf(id)) {
        const r = playScene(s);
        if (fully.includes(s.id)) expect(r.complete, `${s.id} ends: ${JSON.stringify(r.final)}`).toBe(true);
        expect(r.heroActions.length, s.id).toBeGreaterThan(0);
      }
  });

  it('scene pots and amounts quoted in the copy', () => {
    const l22 = playScene(scenesOf('omaha-rules')[0]!);
    expect(l22.heroActions).toEqual(['fold']);
    // river: pot 1550 (750 preflop + 2 x 400), the big blind bets it, the hero folds facing 1550
    expect(l22.table.pot()).toBe(3100);
    const l24 = playScene(scenesOf('plo-postflop')[0]!);
    expect(l24.table.B).toBe(5350); // 1200 + (2950 + 1200) re-pot
    expect(l24.table.pot()).toBe(8300); // "$83"
    expect(l24.table.B - 1200).toBe(4150); // "$41.50 to call"
    const t24 = text('plo-postflop');
    hasAll(t24, ['$53.50', '$41.50', '$83', '$12 ']);
    // 4150 into a pot of 8300 needs 4150 / (8300 + 4150) = 1/3
    expect(frac(4150n, 8300n + 4150n)).toBe('1/3');
    expect(pct(4150n, 12450n, 1)).toBe('33.3');
    const l28 = playScene(scenesOf('hilo-rules')[0]!);
    expect(l28.heroActions).toEqual(['bet 1550']); // the pot-sized bet (the Pot chip), on the unit
    expect(l28.table.pot()).toBe(4650);
    const l23 = playScene(scenesOf('plo-starting-hands')[1]!);
    expect(l23.heroActions).toEqual(['raise 350']); // pot-limit open: 100 + 150 + 100
    const l27 = playScene(scenesOf('plo5-strategy')[0]!);
    expect(l27.heroActions).toEqual(['raise 350']);
    const l32 = playScene(scenesOf('player-types')[0]!);
    expect(l32.heroActions).toEqual(['bet 365']); // two-thirds of 550, on the unit
    expect(l32.final.street).toBe('done');
  });
});

// ---------- numbers ----------
const PLO4 = {
  total: 463563500400n,
  cats: [411293760n, 2225270496n, 29424798576n, 31216782384n, 52289648688n, 40712657408n, 170775844104n, 122655542152n, 13851662832n],
};
const PLO5 = {
  total: 3986646103440n,
  cats: [5845374592n, 28693457712n, 381206810304n, 382907839304n, 607873573392n, 385060493256n, 1499524587864n, 664484779176n, 31049187840n],
};
// decisions.md C3 / simulator.md 2.9: exhaustive counts, straight flush ... high card.

describe('lesson 22 (omaha-rules)', () => {
  it('60 hands, the exact PLO4 table (C3) and the Hold\'em comparison', () => {
    expect(choose(4, 2) * choose(5, 3)).toBe(60n);
    expect(choose(52, 5) * choose(47, 4)).toBe(PLO4.total);
    expect(PLO4.cats.reduce((a, b) => a + b, 0n)).toBe(PLO4.total);
    const t = text('omaha-rules');
    const want = ['0.09', '0.48', '6.35', '6.73', '11.28', '8.78', '36.84', '26.46', '2.99'];
    PLO4.cats.forEach((c, i) => {
      expect(pct(c, PLO4.total, 2)).toBe(want[i]);
      expect(t).toContain(`| ${want[i]}% |`);
    });
    const top5 = PLO4.cats.slice(0, 5).reduce((a, b) => a + b, 0n);
    expect(top5).toBe(115567793904n);
    expect(pct(top5, PLO4.total, 2)).toBe('24.93');
    // 7-card Hold'em: straight or better
    const he = 41584n + 224848n + 3473184n + 4047644n + 6180020n;
    expect(he).toBe(13967280n);
    expect(choose(52, 7)).toBe(133784560n);
    expect(pct(he, 133784560n, 2)).toBe('10.44');
    hasAll(t, ['115,567,793,904', '24.93%', '13,967,280 of 133,784,560', '10.44%', '463,563,500,400']);
  });
});

/** pokey's points (curriculum 5.5, R16: any connected triple counts), written independently. */
function points(hole: string): { total: number; suitedAce: boolean } {
  const cs = parseCards(hole);
  const rc = new Array<number>(13).fill(0);
  const sc = [0, 0, 0, 0];
  for (const c of cs) {
    rc[c >> 2]!++;
    sc[c & 3]!++;
  }
  const suitedAce = cs.some((c) => c >> 2 === 12 && sc[c & 3]! >= 2);
  let p = suitedAce ? 1 : 0;
  if (sc.filter((x) => x >= 2).length >= 2) p += 1;
  const has = new Array<number>(16).fill(0);
  for (let r = 0; r < 13; r++) if (rc[r]) has[r + 2] = 1;
  if (has[14]) has[1] = 1;
  const win = (lo: number) => [0, 1, 2, 3, 4].reduce((a, k) => a + (has[lo + k] ?? 0), 0);
  let rundown = false;
  for (let lo = 1; lo <= 10; lo++) if (win(lo) >= 4) rundown = true;
  if (rundown) p += 2;
  else for (let lo = 8; lo <= 14; lo++) if (has[lo] && win(lo) >= 3) { p += 1; break; }
  if (rc[12]! >= 2) p += 2;
  else if (rc[11]! >= 2 || rc[10]! >= 2) p += 1;
  if (rc.slice(8).reduce((a, b) => a + b, 0) >= 4) p += 1;
  if (Math.max(...rc) >= 3) p -= 2;
  return { total: p, suitedAce };
}
function shares(n: 4 | 5) {
  const thr = n === 4 ? { u: 2, c: 2, ca: 1, b: 1 } : { u: 3, c: 3, ca: 2, b: 2 };
  let total = 0, utg = 0, co = 0, btn = 0;
  const h = new Array<number>(n);
  const code = (c: number) => 'AKQJT98765432'[12 - (c >> 2)]! + 'shdc'[c & 3]!;
  const rec = (start: number, d: number) => {
    if (d === n) {
      total++;
      const r = points(h.map(code).join(' '));
      if (r.total >= thr.u) utg++;
      if (r.total >= thr.c || (r.suitedAce && r.total >= thr.ca)) co++;
      if (r.total >= thr.b) btn++;
      return;
    }
    for (let c = start; c < 52; c++) {
      h[d] = c;
      rec(c + 1, d + 1);
    }
  };
  rec(0, 0);
  return { total, utg, co, btn };
}

describe('lesson 23 (plo-starting-hands)', () => {
  it('scores the lesson hands and re-derives the R16 shares of all 270,725 hands', () => {
    expect(points('Kd Qc Jd 3h').total).toBe(1);
    expect(points('Jh Th 9s 8s').total).toBe(3);
    expect(points('As 8s 5d 2h')).toEqual({ total: 1, suitedAce: true });
    expect(points('As Ah Ks Kh').total).toBe(5);
    expect(points('As Ah 7c 2d').total).toBe(2);
    const s = shares(4);
    expect(s).toEqual({ total: 270725, utg: 41270, co: 64414, btn: 122221 });
    const t = text('plo-starting-hands');
    expect(pct(BigInt(s.utg), 270725n, 1)).toBe('15.2');
    expect(pct(BigInt(s.co), 270725n, 1)).toBe('23.8');
    expect(pct(BigInt(s.btn), 270725n, 1)).toBe('45.1');
    hasAll(t, ['15.2%', '23.8%', '45.1%', '41,270 (15.24%)', '64,414 (23.79%)', '122,221 (45.15%)']);
  });
  it('suit patterns and the exact equities', () => {
    const t = text('plo-starting-hands');
    const ds = choose(4, 2) * choose(13, 2) ** 2n; // which two of the four suits, then a pair in each
    expect(ds).toBe(36504n);
    expect(choose(52, 4)).toBe(270725n);
    expect(pct(ds, 270725n, 2)).toBe('13.48');
    expect(13n ** 4n).toBe(28561n);
    expect(4n * choose(13, 4)).toBe(2860n * 1n);
    expect(frac(44373n, 77572n)).toBe('44373/77572');
    expect(pct(44373n, 77572n, 2)).toBe('57.20');
    expect(pct(10106n, 19393n, 2)).toBe('52.11');
    expect(pct(668445n, 1086008n, 2)).toBe('61.55');
    expect(choose(44, 5)).toBe(1086008n);
    hasAll(t, ['44373/77572', '10106/19393', '668445/1086008', '57.20%', '52.11%', '61.55%', '82.64%', '36,504 (13.48%)', '28,561 (10.55%)', '2,860 (1.06%)', '158,184 (58.43%)', '44,616 (16.48%)']);
    expect(pct(158184n, 270725n, 2)).toBe('58.43');
    expect(pct(28561n, 270725n, 2)).toBe('10.55');
    expect(pct(44616n, 270725n, 2)).toBe('16.48');
    expect(pct(2860n, 270725n, 2)).toBe('1.06');
    // simulated, N = 2,000,000 each (quoted with the symbol and a "simulated" label)
    hasAll(t, ['≈ 70.6%', '≈ 59.2%', '(simulated']);
  });
});

describe('lesson 24 (plo-postflop)', () => {
  it('set vs wrap: 187/410, SPR examples', () => {
    expect(choose(41, 2)).toBe(820n);
    expect(frac(374n, 820n)).toBe('187/410');
    expect(frac(446n, 820n)).toBe('223/410');
    expect(pct(374n, 820n, 2)).toBe('45.61');
    expect(pct(446n, 820n, 2)).toBe('54.39');
    expect((965 * 100) / 75 / 100).toBeCloseTo(12.87, 2);
    expect(88 / 25.5).toBeCloseTo(3.45, 2);
    const t = text('plo-postflop');
    hasAll(t, ['374/820 = 187/410 = 45.61%', '223/410 = 54.39%', '12.87', '3.45', '45.6%', '12.9']);
  });
});

describe('lesson 25 (plo-outs-and-wraps)', () => {
  const both = (n: number, u: number): [bigint, bigint] => [choose(u, 2) - choose(u - n, 2), choose(u, 2)];
  it('exact out odds with 45 and 44 unseen cards', () => {
    expect(both(20, 45)).toEqual([690n, 990n]);
    expect(frac(...both(20, 45))).toBe('23/33');
    expect(pct(...both(20, 45), 2)).toBe('69.70');
    expect(frac(20n, 45n)).toBe('4/9');
    expect(frac(...both(13, 45))).toBe('247/495');
    expect(pct(...both(13, 45), 2)).toBe('49.90');
    expect(frac(...both(9, 45))).toBe('4/11');
    expect(frac(...both(8, 45))).toBe('18/55');
    expect(frac(...both(20, 44))).toBe('335/473');
    expect(pct(...both(20, 44), 2)).toBe('70.82');
    // outs for the examples: 4 + 4 + 3 + 3 + 3 + 3, and 5s + 7s, 8s, Ts
    expect(4 + 4 + 3 * 4).toBe(20);
    expect(4 + 3 + 3 + 3).toBe(13);
  });
  it('the shortcuts: plain rule of 4 is low by 0.4-1.2 (1-8 outs); corrected is low by 1.4-3.1 (9-20)', () => {
    const gap = (n: number, corrected: boolean) => {
      const [a, b] = both(n, 45);
      const exact = Number((a * 1000000n) / b) / 10000;
      const rule = 4 * n - (corrected && n > 8 ? n - 8 : 0);
      return exact - rule;
    };
    const plain = Array.from({ length: 8 }, (_, i) => gap(i + 1, false));
    const corr = Array.from({ length: 12 }, (_, i) => gap(i + 9, true));
    expect(Math.min(...plain)).toBeCloseTo(0.44, 1);
    expect(Math.max(...plain)).toBeCloseTo(1.21, 1);
    expect(Math.min(...corr)).toBeCloseTo(1.36, 1);
    expect(Math.max(...corr)).toBeCloseTo(3.06, 1);
    expect(gap(20, true)).toBeCloseTo(1.7, 1);
    expect(gap(15, true)).toBeCloseTo(3.06, 1);
    hasAll(text('plo-outs-and-wraps'), ['23/33 = 69.70%', '247/495 = 49.90%', '4/11 = 36.36%', '18/55 = 32.73%', '335/473 = 70.82%', '0.4 to 1.2', '1.4 to 3.1', '56.06% exact against 53%', '69.7%', '68%']);
  });
});

describe('lessons 26-27 (PLO5)', () => {
  it('PLO5 table (C3), 100 hands, pair and aces', () => {
    expect(choose(5, 2) * choose(5, 3)).toBe(100n);
    expect(choose(52, 5) * choose(47, 5)).toBe(PLO5.total);
    expect(PLO5.cats.reduce((a, b) => a + b, 0n)).toBe(PLO5.total);
    const want = ['0.15', '0.72', '9.56', '9.60', '15.25', '9.66', '37.61', '16.67', '0.78'];
    const t = text('plo5-basics');
    PLO5.cats.forEach((c, i) => {
      expect(pct(c, PLO5.total, 2)).toBe(want[i]);
      expect(t).toContain(`| ${want[i]}% |`);
    });
    const top5 = PLO5.cats.slice(0, 5).reduce((a, b) => a + b, 0n);
    expect(frac(top5, PLO5.total)).toBe('8372184853/23730036330');
    expect(pct(top5, PLO5.total, 2)).toBe('35.28');
    const all = choose(52, 5);
    const noPair = choose(13, 5) * 4n ** 5n;
    expect(frac(all - noPair, all)).toBe('2053/4165');
    expect(pct(all - noPair, all, 2)).toBe('49.29');
    const twoAces = [2, 3, 4].reduce((a, k) => a + choose(4, k) * choose(48, 5 - k), 0n);
    expect(frac(twoAces, all)).toBe('2257/54145');
    expect(pct(twoAces, all, 2)).toBe('4.17');
    expect(pct(146827n, 283556n, 2)).toBe('51.78');
    expect(pct(312477n, 567112n, 2)).toBe('55.10');
    hasAll(t, ['8372184853/23730036330', '35.28%', '2053/4165', '49.29%', '2257/54145', '4.17%', '146827/283556', '312477/567112', '51.78%', '55.10%', '850,668', '3,986,646,103,440']);
  });
  it('PLO5 points shares over all 2,598,960 hands (R16) and the lesson hands', () => {
    expect(points('Ah Kh Qs Js Ts').total).toBe(5);
    expect(points('Ac Ad 9s 5h 2c').total).toBe(3);
    expect(points('Kd Qd Jc Th 4s').total).toBe(3);
    const s = shares(5);
    expect(s).toEqual({ total: 2598960, utg: 471284, co: 703452, btn: 1108960 });
    expect(pct(BigInt(s.utg), 2598960n, 1)).toBe('18.1');
    expect(pct(BigInt(s.co), 2598960n, 1)).toBe('27.1');
    expect(pct(BigInt(s.btn), 2598960n, 1)).toBe('42.7');
    hasAll(text('plo5-strategy'), ['18.1%', '27.1%', '42.7%', '471,284 hands (18.13%)', '703,452 (27.07%)', '1,108,960', '(42.67%)']);
  }, 120_000);
});

/** Rank-level count of boards (k cards) with at least `min` different ranks from A to 8. */
function lowBoards(k: number, min: number): [bigint, bigint] {
  let good = 0n;
  const rec = (rank: number, left: number, distinct: number, w: bigint) => {
    if (rank === 8) {
      if (distinct >= min) good += w * choose(20, left);
      return;
    }
    for (let c = 0; c <= Math.min(4, left); c++)
      rec(rank + 1, left - c, distinct + (c > 0 ? 1 : 0), w * choose(4, c));
  };
  rec(0, k, 0, 1n);
  return [good, choose(52, k)];
}

describe('lessons 28-31 (Hi-Lo)', () => {
  it('board lows: 664/1105, flop 896/5525 and 3472/5525, turn 15104/38675', () => {
    expect(frac(...lowBoards(5, 3))).toBe('664/1105');
    expect(lowBoards(5, 3)[0]).toBe(1561728n);
    expect(pct(...lowBoards(5, 3), 2)).toBe('60.09');
    expect(frac(...lowBoards(3, 3))).toBe('896/5525');
    expect(pct(...lowBoards(3, 3), 2)).toBe('16.22');
    expect(frac(...lowBoards(3, 2))).toBe('3472/5525');
    expect(pct(...lowBoards(3, 2), 2)).toBe('62.84');
    expect(frac(...lowBoards(4, 3))).toBe('15104/38675');
    expect(pct(...lowBoards(4, 3), 2)).toBe('39.05');
    expect(frac(1105n - 664n, 1105n)).toBe('441/1105');
    expect(pct(441n, 1105n, 2)).toBe('39.91');
    hasAll(text('hilo-rules'), ['664/1105 = 60.09%', '441/1105 = 39.91%', '896/5525 = 16.22%', '3472/5525 =', '15104/38675 = 39.05%', '20881856/59984925', '34.81%', '1,561,728']);
  });
  it('quartering and the odd chip (R2) in cents, as in the quartered scene and the $40 example', () => {
    expect(3 * 4000).toBe(12000);
    expect(12000 / 2 / 2).toBe(3000);
    expect(6000 + 3000).toBe(9000);
    // $120: hi 60, lo 60 split two ways = 30 each; net for a $40 stake = -10
    expect(3000 - 4000).toBe(-1000);
    // scene l29-s1: 350c = 70 units. hi = ceil(70/2) = 35 (odd unit to the high half), lo = 35
    const units = 350 / 5;
    const hi = Math.ceil(units / 2);
    const lo = units - hi;
    expect([hi, lo]).toEqual([35, 35]);
    // two low winners: 17 each, one odd unit to the first tied seat left of the button (seat 4)
    const winners = [0, 3];
    const order = [5, 0, 1, 2, 3, 4].filter((s) => winners.includes(s)); // starting left of the button
    const share = new Map(winners.map((s) => [s, Math.floor(lo / winners.length)]));
    for (let i = 0; i < lo % winners.length; i++) share.set(order[i]!, share.get(order[i]!)! + 1);
    expect(share.get(0)! * 5).toBe(90);
    expect(share.get(3)! * 5).toBe(85);
    expect(hi * 5).toBe(175);
    hasAll(text('scoop-and-quarter'), ['90¢', '85¢', '$1.75', '87.5¢', '17 chips each plus 1 odd chip']);
  });
  it('counterfeit and equity figures (exhaustive counts pinned)', () => {
    // 990 turn-river pairs; nut low (ties included) kept on 765 and on 990
    expect(choose(45, 2)).toBe(990n);
    expect(frac(765n, 990n)).toBe('17/22');
    expect(pct(765n, 990n, 2)).toBe('77.27');
    const aOrTwo = choose(45, 2) - choose(39, 2);
    expect(frac(aOrTwo, choose(45, 2))).toBe('83/330');
    expect(pct(aOrTwo, choose(45, 2), 2)).toBe('25.15');
    expect(pct(279810n, 1086008n, 2)).toBe('25.77');
    expect(frac(285555n, 543004n)).toBe('285555/543004');
    expect(pct(285555n, 543004n, 2)).toBe('52.59');
    hasAll(text('scoop-and-quarter'), ['17/22 = 77.27%', '83/330 = **25.15%**'.replace(/\*\*/g, ''), '279,810', '25.77%', '285555/543004', '52.59%', '990']);
  });
  it('Hi-Lo starting-hand figures', () => {
    const t = text('hilo-starting-hands');
    expect(pct(203641n, 310288n, 2)).toBe('65.63');
    expect(pct(2542513n, 4344032n, 2)).toBe('58.53');
    expect(pct(14501n, 28208n, 2)).toBe('51.41');
    expect(pct(13028n, 35673n, 2)).toBe('36.52');
    expect(pct(11777n, 23782n, 2)).toBe('49.52');
    expect(pct(18937n, 35673n, 2)).toBe('53.08');
    expect(pct(20881856n, 59984925n, 2)).toBe('34.81');
    hasAll(t, ['203641/310288 = **65.63%**'.replace(/\*\*/g, ''), '2542513/4344032 = **58.53%**'.replace(/\*\*/g, ''), '14501/28208', '13028/35673', '11777/23782', '18937/35673 = 53.08%', '441/1105 = 39.91%', '65.6%', '58.5%', '36.5%', '49.5%', '53.1%', '≈ 64.9%', '≈ 60.4%', '≈ 60.1%', '≈ 57.3%']);
  });
  it('Big O figures', () => {
    const t = text('big-o');
    expect(pct(5106015296n, 11865018165n, 2)).toBe('43.03');
    expect(pct(586304n, 1533939n, 2)).toBe('38.22');
    expect(pct(71864n, 139449n, 2)).toBe('51.53');
    const ace2 = (k: number) => {
      const all = choose(52, k);
      return [all - 2n * choose(48, k) + choose(44, k), all] as [bigint, bigint];
    };
    expect(frac(...ace2(5))).toBe('6509/64974');
    expect(pct(...ace2(5), 2)).toBe('10.02');
    expect(frac(...ace2(4))).toBe('1332/20825');
    expect(pct(...ace2(4), 2)).toBe('6.40');
    hasAll(t, ['5106015296/11865018165', '43.03%', '586304/1533939', '38.22%', '71864/139449', '51.53%', '6509/64974', '10.02%', '1332/20825', '6.40%']);
  });
});

describe('lessons 32-35 (practical)', () => {
  const ci = (sigma: number, n: number) => (1.96 * sigma) / Math.sqrt(n / 100);
  const ror = (wr: number, b: number, sigma: number) => Math.exp((-2 * wr * b) / sigma ** 2);
  it('confidence intervals, risk of ruin and rake (the lesson 33 models)', () => {
    const t = text('bankroll-and-rake');
    expect(ci(100, 1000).toFixed(1)).toBe('62.0');
    expect(ci(100, 10000).toFixed(1)).toBe('19.6');
    expect(ci(100, 30000).toFixed(1)).toBe('11.3');
    expect(ci(100, 100000).toFixed(1)).toBe('6.2');
    expect(ci(160, 10000).toFixed(1)).toBe('31.4');
    expect(ci(160, 100000).toFixed(1)).toBe('9.9');
    expect(ci(100, 5000).toFixed(1)).toBe('27.7');
    expect(1.96 * 100 * Math.sqrt(100)).toBeCloseTo(1960, 6); // bb over 10,000 hands
    expect(500 - 1960).toBe(-1460);
    expect(500 + 1960).toBe(2460);
    expect(ror(5, 3000, 100) * 100).toBeCloseTo(4.98, 2);
    expect(ror(5, 2000, 100) * 100).toBeCloseTo(13.53, 2);
    expect(ror(5, 4000, 100) * 100).toBeCloseTo(1.83, 2);
    expect(ror(2, 3000, 100) * 100).toBeCloseTo(30.12, 2);
    expect(ror(5, 4000, 160) * 100).toBeCloseTo(20.96, 2);
    expect(ror(5, 6000, 160) * 100).toBeCloseTo(9.6, 1);
    // online rake: 5% x 1200c x 0.55 = 33c a hand; your sixth 5.5c = 5.5 bb/100; 75 hands = 412.5c
    expect(0.05 * 1200 * 0.55).toBeCloseTo(33, 9);
    expect((0.05 * 1200 * 0.55) / 6).toBeCloseTo(5.5, 9);
    expect(((0.05 * 1200 * 0.55) / 6) * 75).toBeCloseTo(412.5, 9);
    // live: 450c / 9 = 50c = 0.25 of a 200c big blind; 30 hands = 1500c
    expect(450 / 9 / 200).toBe(0.25);
    expect((450 / 9) * 30).toBe(1500);
    expect(5 - 5.5).toBe(-0.5);
    hasAll(t, ['62.0', '± 19.6 bb/100', '11.3', '6.2', '31.4', '9.9', '−1,460 bb', '+2,460 bb', '−14.6 to +24.6', '4.98%', '13.5%', '1.83%', '30.1%', '21.0%', '9.60%', '33¢', '5.5 bb/100', '412.5¢', '$4.13', '25 bb/100', '$15', '1,500¢']);
  });
  it('the player types table: five bots, the two lenses', () => {
    const t = text('player-types');
    hasAll(t, ['Rock', 'Calling station', 'Maniac', 'TAG', 'LAG', 'VPIP', 'Baseline']);
    // margin on a measured VPIP (true rate 25%), in points
    const margin = (n: number) => 196 * Math.sqrt((0.25 * 0.75) / n);
    expect(margin(20).toFixed(1)).toBe('19.0');
    expect(margin(100).toFixed(1)).toBe('8.5');
    expect(margin(400).toFixed(1)).toBe('4.2');
    hasAll(t, ['± 19.0 points', '± 8.5 points', '± 4.2 points']);
  });
  it('final exam: twelve questions, 9 to pass, pinned answers', () => {
    const qs = lessonOf('final-exam').blocks.flatMap((b) => (b.kind === 'quiz' ? [b.quiz] : []));
    expect(qs).toHaveLength(12);
    const t = text('final-exam');
    expect(t).toContain('**9 correct**');
    expect(frac(20n, 80n)).toBe('1/4'); // pot 40 + bet 20 + call 20
    expect(pct(378n, 1081n, 2)).toBe('34.97');
    expect(choose(47, 2) - choose(38, 2)).toBe(378n); // nine outs, two cards: 1081 - 703
    expect(choose(47, 2)).toBe(1081n);
    expect(3 * 10 + 30).toBe(60); // pot-limit raise to: 3 x bet + rest of pot
    expect(10 + (30 + 10 + 10)).toBe(60);
    expect(pct(299687n, 428076n, 1)).toBe('70.0');
    expect(1.96 * 100 / Math.sqrt(100)).toBeCloseTo(19.6, 9);
    expect(120 / 2 / 2).toBe(30); // quarter of $120
    const ans = (i: number) => qs[i]!.choices[qs[i]!.answer];
    expect(ans(0)).toBe('25%');
    expect(ans(1)).toBe('35%');
    expect(ans(2)).toBe('{{Ks Ts}}');
    expect(ans(3)).toBe('Fold');
    expect(ans(4)).toBe('Call');
    expect(ans(5)).toBe('$60');
    expect(ans(6)).toBe('King-high flush');
    expect(ans(7)).toBe('7-6-4-3-2');
    expect(ans(8)).toBe('−$10');
    expect(ans(9)).toBe('Calling station');
    expect(ans(10)).toBe('±20 bb/100');
    expect(ans(11)).toBe('70%');
  });
});

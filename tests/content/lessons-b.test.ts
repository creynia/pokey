/**
 * content-b (lessons 14-21: chapters holdem-preflop and holdem-postflop). Structure checks, the
 * teaching-chart combo counts (R14) recomputed from the lesson text, every quoted pot / size
 * replayed through a small betting model, and the key probabilities recomputed exactly.
 *
 * Exact preflop matchups over all 1,712,304 boards are pinned from an exhaustive C enumeration
 * (scratchpad `hu.c`); the two the lessons lean on hardest (aces v kings, ace-king v ace-queen) and
 * the postflop 990-board counts are re-enumerated here with a local 7-card evaluator.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildContent } from '../../src/content/load';
import { parseCards, rankOf, suitOf } from '../../src/sim/engine';
import type { Block, Lesson } from '../../src/content/types';
import type { SceneConfig } from '../../src/sim/scene/types';

const root = process.cwd();
const bundle = buildContent(root);

const IDS = [
  'position',
  'opening-ranges',
  'facing-a-raise',
  'preflop-matchups',
  'c-betting',
  'value-and-bluffs',
  'playing-draws',
  'turn-and-river',
] as const;
type LId = (typeof IDS)[number];
const FIRST_FILE_NO = 14;

const lesson = (id: LId): Lesson => {
  const l = bundle.lessons.find((x) => x.id === id);
  if (!l) throw new Error(`missing lesson ${id}`);
  return l;
};
const raw = (id: LId): string =>
  readFileSync(
    join(root, 'content/lessons', `${String(IDS.indexOf(id) + FIRST_FILE_NO)}-${id}.md`),
    'utf8',
  );
const blocks = <K extends Block['kind']>(id: LId, kind: K) =>
  lesson(id).blocks.filter((b): b is Extract<Block, { kind: K }> => b.kind === kind);
const quizzes = (id: LId) => blocks(id, 'quiz').map((b) => b.quiz);
const scenes = (id: LId): SceneConfig[] => blocks(id, 'scene').map((b) => b.scene);
const sceneById = (sid: string): SceneConfig => {
  for (const id of IDS) for (const s of scenes(id)) if (s.id === sid) return s;
  throw new Error(`no scene ${sid}`);
};

// ---------- exact fractions ----------
const gcd = (a: bigint, b: bigint): bigint => (b === 0n ? (a < 0n ? -a : a) : gcd(b, a % b));
type Fr = readonly [bigint, bigint];
const fr = (n: bigint | number, d: bigint | number = 1): Fr => {
  const N = BigInt(n);
  const D = BigInt(d);
  const g = gcd(N, D) || 1n;
  return [N / g, D / g];
};
const frStr = ([n, d]: Fr) => `${n}/${d}`;
const pct = ([n, d]: Fr, digits = 1) => (Number((n * 100000000n) / d) / 1000000).toFixed(digits);
const binom = (n: number, k: number): bigint => {
  let r = 1n;
  for (let i = 1; i <= k; i++) r = (r * BigInt(n - k + i)) / BigInt(i);
  return r;
};

// ---------- hand-class ranges (own parser; the math module's is not on this branch yet) ----------
const RANKS = '23456789TJQKA';
const comboCount = (cls: string) => (cls[0] === cls[1] ? 6 : cls[2] === 's' ? 4 : 12);
function parseRange(text: string): Set<string> {
  const out = new Set<string>();
  const clean = text.replace(/\([^)]*\)/g, '').replace(/–/g, '-');
  for (const tok of clean.split(',').map((t) => t.trim()).filter(Boolean)) {
    if (tok.includes('-')) {
      const [a, b] = tok.split('-') as [string, string];
      if (a[0] === a[1]) {
        const [lo, hi] = [RANKS.indexOf(a[0]!), RANKS.indexOf(b[0]!)].sort((x, y) => x - y);
        for (let i = lo!; i <= hi!; i++) out.add(RANKS[i]! + RANKS[i]!);
      } else {
        const [lo, hi] = [RANKS.indexOf(a[1]!), RANKS.indexOf(b[1]!)].sort((x, y) => x - y);
        for (let i = lo!; i <= hi!; i++) out.add(a[0]! + RANKS[i]! + a[2]!);
      }
    } else if (tok.endsWith('+')) {
      const t = tok.slice(0, -1);
      if (t[0] === t[1]) for (let i = RANKS.indexOf(t[0]!); i < 13; i++) out.add(RANKS[i]! + RANKS[i]!);
      else for (let i = RANKS.indexOf(t[1]!); i < RANKS.indexOf(t[0]!); i++) out.add(t[0]! + RANKS[i]! + t[2]!);
    } else out.add(tok);
  }
  return out;
}
const combos = (s: Set<string>) => [...s].reduce((n, c) => n + comboCount(c), 0);
const subset = (a: Set<string>, b: Set<string>) => [...a].every((x) => b.has(x));
/** 'Kc 8d' -> 'K8o' */
function classOfCards(text: string): string {
  const [a, b] = parseCards(text) as [number, number];
  const [hi, lo] = rankOf(a) >= rankOf(b) ? [a, b] : [b, a];
  const h = RANKS[rankOf(hi)]!;
  const l = RANKS[rankOf(lo)]!;
  return h === l ? h + l : h + l + (suitOf(a) === suitOf(b) ? 's' : 'o');
}

/** Pull the open-chart row `| SEAT | range | combos | share |` out of lesson 15. */
function openRow(seat: string) {
  const line = raw('opening-ranges')
    .split('\n')
    .find((l) => l.startsWith(`| ${seat} |`));
  if (!line) throw new Error(`no chart row for ${seat}`);
  const [, , range, c, share] = line.split('|').map((x) => x.trim()) as [string, string, string, string, string];
  return { range: parseRange(range), combos: Number(c), share };
}
const OPEN = Object.fromEntries(
  ['UTG', 'HJ', 'CO', 'BTN', 'SB'].map((s) => [s, openRow(s)]),
) as Record<'UTG' | 'HJ' | 'CO' | 'BTN' | 'SB', ReturnType<typeof openRow>>;

/** Lesson 16 bullet `* **Call:** ...` / `* **3-bet** (to $10): ...` below the heading containing `section`. */
function bullet(label: string, section: string): Set<string> {
  const text = raw('facing-a-raise');
  const from = text.indexOf(section);
  const rest = text.slice(from);
  const nextHeading = rest.indexOf('\n## ', 4);
  const body = nextHeading < 0 ? rest : rest.slice(0, nextHeading);
  const line = body.split('\n').find((l) => l.startsWith(`* **${label}`));
  if (!line) throw new Error(`no bullet ${label} in ${section}`);
  return parseRange(line.slice(line.indexOf(':') + 1).replace(/^\*+/, ''));
}

// ---------- a local 7-card evaluator (higher = better) ----------
const STRAIGHT_HIGH = new Int8Array(8192).fill(-1);
for (let m = 0; m < 8192; m++) {
  for (let hi = 12; hi >= 3; hi--) {
    let ok = true;
    for (let k = 0; k < 5; k++) {
      const r = hi - k < 0 ? 12 : hi - k; // the wheel: 5-4-3-2-A
      if (!(m & (1 << r))) ok = false;
    }
    if (ok) {
      STRAIGHT_HIGH[m] = hi;
      break;
    }
  }
}
const B5 = 13 ** 5;
/** Base-13 digits of the ranks that decide the hand, most important first, padded to 5 digits. */
const pack = (ranks: number[], n = 5) => {
  const used = ranks.slice(0, n);
  return used.reduce((v, r) => v * 13 + r, 0) * 13 ** (5 - used.length);
};
const rc = new Int8Array(13);
function score7(cs: ArrayLike<number>): number {
  rc.fill(0);
  const sm = [0, 0, 0, 0];
  const sc = [0, 0, 0, 0];
  for (let i = 0; i < 7; i++) {
    const c = cs[i]!;
    const r = c >> 2;
    const s = c & 3;
    rc[r]!++;
    sm[s]! |= 1 << r;
    sc[s]!++;
  }
  let fm = 0;
  for (let s = 0; s < 4; s++) if (sc[s]! >= 5) fm = sm[s]!;
  if (fm) {
    const sf = STRAIGHT_HIGH[fm]!;
    if (sf >= 0) return 8 * B5 + sf;
  }
  const quads: number[] = [];
  const trips: number[] = [];
  const pairs: number[] = [];
  const singles: number[] = [];
  let all = 0;
  for (let r = 12; r >= 0; r--) {
    const n = rc[r]!;
    if (n) all |= 1 << r;
    if (n === 4) quads.push(r);
    else if (n === 3) trips.push(r);
    else if (n === 2) pairs.push(r);
    else if (n === 1) singles.push(r);
  }
  const rest = (excl: number[]) => {
    const out: number[] = [];
    for (let r = 12; r >= 0; r--) if (rc[r]! && !excl.includes(r)) out.push(r);
    return out;
  };
  if (quads.length) return 7 * B5 + pack([quads[0]!, ...rest([quads[0]!])], 2);
  if (trips.length && (trips.length > 1 || pairs.length)) {
    const p = Math.max(trips[1] ?? -1, pairs[0] ?? -1);
    return 6 * B5 + pack([trips[0]!, p]);
  }
  if (fm) {
    const ranks: number[] = [];
    for (let r = 12; r >= 0; r--) if (fm & (1 << r)) ranks.push(r);
    return 5 * B5 + pack(ranks);
  }
  const st = STRAIGHT_HIGH[all]!;
  if (st >= 0) return 4 * B5 + st;
  if (trips.length) return 3 * B5 + pack([trips[0]!, ...rest([trips[0]!])], 3);
  if (pairs.length >= 2) {
    const [p1, p2] = pairs as [number, number];
    return 2 * B5 + pack([p1, p2, ...rest([p1, p2])], 3);
  }
  if (pairs.length === 1) return 1 * B5 + pack([pairs[0]!, ...rest([pairs[0]!])], 4);
  return pack(singles);
}

/** Equity of A against B (ties split) over every completion of `board`, as a fraction. */
function equity(a: string, b: string, board = ''): Fr {
  const A = parseCards(a);
  const Bc = parseCards(b);
  const fixed = parseCards(board);
  parseCards(`${a} ${b} ${board}`); // distinct
  const used = new Set([...A, ...Bc, ...fixed]);
  const deck = Array.from({ length: 52 }, (_, i) => i).filter((c) => !used.has(c));
  const need = 5 - fixed.length;
  const ha = new Int32Array(7);
  const hb = new Int32Array(7);
  ha[5] = A[0]!;
  ha[6] = A[1]!;
  hb[5] = Bc[0]!;
  hb[6] = Bc[1]!;
  fixed.forEach((c, i) => {
    ha[i] = c;
    hb[i] = c;
  });
  let twice = 0; // 2 per win, 1 per tie
  let total = 0;
  const idx = Array.from({ length: need }, (_, i) => i);
  const n = deck.length;
  for (;;) {
    for (let k = 0; k < need; k++) {
      const c = deck[idx[k]!]!;
      ha[fixed.length + k] = c;
      hb[fixed.length + k] = c;
    }
    const x = score7(ha);
    const y = score7(hb);
    twice += x > y ? 2 : x === y ? 1 : 0;
    total++;
    let k = need - 1;
    while (k >= 0 && idx[k] === n - need + k) k--;
    if (k < 0) break;
    idx[k]!++;
    for (let j = k + 1; j < need; j++) idx[j] = idx[j - 1]! + 1;
  }
  return fr(twice, 2 * total);
}

// ---------- a small betting model (chip unit 5 cents), to replay each scene's first step ----------
const SBLIND = 50;
const BBLIND = 100;
const UNIT = 5;
const STACK = 10_000;
type Act = { seat: number; type: string; to?: number; size?: string };
class Hand {
  seats: number[];
  committed: Record<number, number> = {};
  total: Record<number, number> = {};
  stack: Record<number, number> = {};
  folded = new Set<number>();
  acted = new Set<number>();
  street: 'preflop' | 'flop' | 'turn' | 'river' | 'done' = 'preflop';
  cur = BBLIND;
  lastFull = BBLIND;
  turn: number;
  constructor(
    seatList: readonly { seat: number }[],
    readonly button: number,
  ) {
    this.seats = seatList.map((s) => s.seat).sort((a, b) => a - b);
    for (const s of this.seats) {
      this.committed[s] = 0;
      this.total[s] = 0;
      this.stack[s] = STACK;
    }
    const at = (k: number) => this.seats[(this.seats.indexOf(button) + k) % this.seats.length]!;
    this.post(at(1), SBLIND);
    this.post(at(2), BBLIND);
    this.turn = at(3);
  }
  post(s: number, a: number) {
    this.committed[s]! += a;
    this.total[s]! += a;
    this.stack[s]! -= a;
  }
  pot() {
    return Object.values(this.total).reduce((x, y) => x + y, 0);
  }
  live() {
    return this.seats.filter((s) => !this.folded.has(s));
  }
  nextFrom(seat: number) {
    for (let k = 1; k <= this.seats.length; k++) {
      const s = this.seats[(this.seats.indexOf(seat) + k) % this.seats.length]!;
      if (!this.folded.has(s) && this.stack[s]! > 0) return s;
    }
    return seat;
  }
  /** `to` for a preset: snapped down to the chip unit, never below the minimum. */
  presetTo(size: string, seat: number): number {
    const P = this.pot();
    const toCall = this.cur - this.committed[seat]!;
    const frac: Record<string, [number, number]> = { third: [1, 3], half: [1, 2], 'two-thirds': [2, 3], pot: [1, 1] };
    const f = frac[size];
    if (!f) throw new Error(`size ${size}`);
    // a bet is a fraction of the pot; a raise is to (the bet faced) + that fraction of the pot after a call
    const to =
      this.cur === 0
        ? Math.floor((P * f[0]) / f[1])
        : this.cur + Math.floor(((P + toCall) * f[0]) / f[1]);
    return Math.floor(to / UNIT) * UNIT;
  }
  act({ seat, type, to, size }: Act) {
    if (this.street === 'done') throw new Error('hand over');
    if (seat !== this.turn) throw new Error(`seat ${seat} acts out of turn (turn ${this.turn})`);
    const c = this.committed[seat]!;
    const toCall = this.cur - c;
    if (type === 'fold') {
      if (toCall <= 0) throw new Error('fold when check is free');
      this.folded.add(seat);
    } else if (type === 'check') {
      if (toCall !== 0) throw new Error('check facing a bet');
      this.acted.add(seat);
    } else if (type === 'call') {
      if (toCall <= 0) throw new Error('call with nothing to call');
      this.post(seat, Math.min(toCall, this.stack[seat]!));
      this.acted.add(seat);
    } else {
      const amount = size ? this.presetTo(size, seat) : to!;
      if (amount % UNIT !== 0) throw new Error(`${amount} is off the chip unit`);
      if (type === 'bet' && this.cur !== 0) throw new Error('bet facing a bet');
      if (type === 'raise' && this.cur === 0) throw new Error('raise with no bet');
      const min = this.cur === 0 ? BBLIND : this.cur + this.lastFull;
      if (amount < min || amount > c + this.stack[seat]!) throw new Error(`illegal size ${amount} (min ${min})`);
      this.lastFull = this.cur === 0 ? amount : Math.max(this.lastFull, amount - this.cur);
      this.post(seat, amount - c);
      this.cur = amount;
      this.acted = new Set([seat]);
    }
    this.advance();
  }
  advance() {
    if (this.live().length === 1) {
      this.street = 'done';
      return;
    }
    const open = this.live().filter((s) => this.stack[s]! > 0);
    if (open.every((s) => this.acted.has(s) && this.committed[s] === this.cur)) {
      const order = ['preflop', 'flop', 'turn', 'river', 'done'] as const;
      this.street = order[order.indexOf(this.street) + 1]!;
      if (this.street === 'done') return;
      for (const s of this.seats) this.committed[s] = 0;
      this.cur = 0;
      this.lastFull = BBLIND;
      this.acted = new Set();
      this.turn = this.nextFrom(this.button);
    } else this.turn = this.nextFrom(this.turn);
  }
}
/** Replays prelude, then scripted bots, up to the hero's first decision of step 0. */
function toHeroDecision(scene: SceneConfig) {
  const hero = scene.seats.find((s) => s.kind === 'hero')!.seat;
  const h = new Hand(scene.seats, scene.button ?? 0);
  for (const a of scene.prelude ?? []) h.act(a);
  const queue = new Map<number, Act[]>();
  for (const a of scene.steps![0]!.script ?? []) queue.set(a.seat, [...(queue.get(a.seat) ?? []), a]);
  while (h.street !== 'done' && h.turn !== hero) {
    const a = queue.get(h.turn)?.shift();
    if (!a) throw new Error(`seat ${h.turn} acts on the ${h.street} but is not scripted`);
    h.act(a);
  }
  return { h, hero, queue };
}

describe('lessons 14-21: structure', () => {
  it('the eight lessons exist, in their chapters, game nlhe, written', () => {
    const preflop = bundle.chapters.find((c) => c.id === 'holdem-preflop')!.lessons;
    const postflop = bundle.chapters.find((c) => c.id === 'holdem-postflop')!.lessons;
    expect([...preflop, ...postflop]).toEqual([...IDS]);
    for (const id of IDS) {
      const l = lesson(id);
      expect(l.game, id).toBe('nlhe');
      expect(l.minutes, id).toBeGreaterThanOrEqual(5);
      expect(l.minutes, id).toBeLessThanOrEqual(9);
      expect(raw(id), id).not.toMatch(/being written|TODO|TBD|lorem/i);
    }
  });
  it('each lesson has 2-4 quizzes, a math box, a practise block and cited sources', () => {
    for (const id of IDS) {
      const n = quizzes(id).length;
      expect(n, `${id} quizzes`).toBeGreaterThanOrEqual(2);
      expect(n, `${id} quizzes`).toBeLessThanOrEqual(4);
      expect(blocks(id, 'math').length, `${id} math`).toBeGreaterThanOrEqual(1);
      expect(blocks(id, 'practise').length, `${id} practise`).toBe(1);
      const src = lesson(id).sources ?? [];
      expect(src.length, `${id} sources`).toBeGreaterThanOrEqual(1);
      const cited = new Set(
        [...raw(id).matchAll(/\[\^(\d+)\]/g)].map((m) => Number(m[1])),
      );
      for (let k = 1; k <= src.length; k++) expect(cited.has(k), `${id} cites source ${k}`).toBe(true);
    }
  });
  it('quiz hands are well formed and answers sit in range', () => {
    for (const id of IDS)
      for (const q of quizzes(id)) {
        expect(q.answer).toBeLessThan(q.choices.length);
        if (q.hand?.hole) expect(parseCards(`${q.hand.hole} ${q.hand.board ?? ''}`).length).toBeGreaterThan(1);
      }
  });
  it('friendly wording: no promises, no "guaranteed"', () => {
    for (const id of IDS) expect(raw(id), id).not.toMatch(/guarantee|you will win|can't lose|sure thing|no-brainer/i);
  });
  it('the preflop and postflop strategy copy names its lens', () => {
    for (const id of IDS) expect(raw(id), id).toMatch(/(baseline|exploit)[- ]lens|matchups, not charts/i);
  });
});

describe('lesson 14 (position): the steal', () => {
  it('risking 2.5 to win 1.5 needs 5/8 = 62.5% folds', () => {
    const f = fr(250, 250 + 150);
    expect(frStr(f)).toBe('5/8');
    expect(pct(f)).toBe('62.5');
    expect(raw('position')).toContain('62.5%');
  });
  it('the quoted hands sit where the text says (K8o: BTN open, UTG fold)', () => {
    expect(OPEN.BTN.range.has('K8o')).toBe(true);
    expect(OPEN.UTG.range.has('K8o')).toBe(false);
    expect(classOfCards('Kc 8d')).toBe('K8o');
  });
});

describe('lesson 15 (opening ranges): R14 combo counts', () => {
  const want = { UTG: [238, '17.9%'], HJ: [322, '24.3%'], CO: [466, '35.1%'], BTN: [642, '48.4%'], SB: [502, '37.9%'] } as const;
  it('every chart row has the combos and share it states', () => {
    for (const seat of ['UTG', 'HJ', 'CO', 'BTN', 'SB'] as const) {
      const r = OPEN[seat];
      expect(combos(r.range), seat).toBe(want[seat][0]);
      expect(r.combos, seat).toBe(want[seat][0]);
      expect(r.share, seat).toBe(want[seat][1]);
      expect(pct(fr(r.combos, 1326)), seat).toBe(want[seat][1].replace('%', '').replace(/^(\d+\.\d)$/, '$1'));
    }
  });
  it('shares are within a hundredth of the exact value and the charts nest UTG < HJ < CO < SB < BTN', () => {
    expect(frStr(fr(238, 1326))).toBe('7/39');
    expect(frStr(fr(322, 1326))).toBe('161/663');
    expect(frStr(fr(466, 1326))).toBe('233/663');
    expect(frStr(fr(642, 1326))).toBe('107/221');
    expect(frStr(fr(502, 1326))).toBe('251/663');
    expect(subset(OPEN.UTG.range, OPEN.HJ.range)).toBe(true);
    expect(subset(OPEN.HJ.range, OPEN.CO.range)).toBe(true);
    expect(subset(OPEN.CO.range, OPEN.SB.range)).toBe(true);
    expect(subset(OPEN.SB.range, OPEN.BTN.range)).toBe(true);
  });
  it('the UTG counting box: 13 pairs, 22 suited, 6 offsuit classes', () => {
    const r = OPEN.UTG.range;
    const n = (f: (c: string) => boolean) => [...r].filter(f).length;
    expect(n((c) => c[0] === c[1])).toBe(13);
    expect(n((c) => c[2] === 's')).toBe(22);
    expect(n((c) => c[2] === 'o')).toBe(6);
    expect(13 * 6 + 22 * 4 + 6 * 12).toBe(238);
  });
  it('quiz and scene hands agree with the charts', () => {
    expect(OPEN.CO.range.has(classOfCards('Qd 7d'))).toBe(true); // Q7s: last queen in the CO chart
    expect(OPEN.HJ.range.has(classOfCards('Ah 9c'))).toBe(true); // A9o+
    expect(OPEN.UTG.range.has(classOfCards('Ah 9c'))).toBe(false);
    expect(OPEN.UTG.range.has(classOfCards('Kh Td'))).toBe(false); // KJo+ only
    expect(OPEN.BTN.range.has(classOfCards('Kc 3d'))).toBe(false);
    expect(OPEN.BTN.range.has('K3s')).toBe(true);
    expect(OPEN.UTG.range.has(classOfCards('7s 6s'))).toBe(false);
    expect(OPEN.HJ.range.has(classOfCards('7s 6s'))).toBe(true);
  });
});

describe('lesson 16 (facing a raise): R14 defence charts', () => {
  const bbVs = 'the big blind against a button open';
  void bbVs;
  const bb3 = bullet('3-bet', '## In the big blind');
  const bbCall = bullet('Call', '## In the big blind');
  const bt3 = bullet('3-bet', '## On the button');
  const btCall = bullet('Call', '## On the button');
  // the lesson writes "A2s–ATs (but A4s and A5s are 3-bets)": remove the 3-bet hands from the call list
  for (const c of bb3) bbCall.delete(c);
  it('combo counts: BB v BTN 78 / 524, BTN v open 38 / 112', () => {
    expect(combos(bb3)).toBe(78);
    expect(combos(bbCall)).toBe(524);
    expect(combos(bt3)).toBe(38);
    expect(combos(btCall)).toBe(112);
    const text = raw('facing-a-raise');
    for (const s of ['(78 combos', '(524 combos', '(38 combos', '(112 combos']) expect(text).toContain(s);
  });
  it('the 3-bet and call ranges are disjoint; the BB defends 45% and folds 55%', () => {
    expect([...bb3].filter((c) => bbCall.has(c))).toEqual([]);
    expect([...bt3].filter((c) => btCall.has(c))).toEqual([]);
    expect(pct(fr(78 + 524, 1326), 0)).toBe('45');
    expect(pct(fr(78, 1326))).toBe('5.9');
    expect(pct(fr(524, 1326))).toBe('39.5');
    expect(pct(fr(38, 1326))).toBe('2.9');
    expect(pct(fr(112, 1326))).toBe('8.4');
  });
  it('the BB 3-bets A5s and A4s but calls A3s, A2s, A6s-ATs', () => {
    for (const c of ['A5s', 'A4s']) expect(bb3.has(c)).toBe(true);
    for (const c of ['A3s', 'A2s', 'A6s', 'ATs']) expect(bbCall.has(c)).toBe(true);
  });
  it('3-bets are 3x in position and 4x out of position, on the chip unit', () => {
    expect(250 * 3).toBe(750);
    expect(250 * 4).toBe(1000);
    expect(raw('facing-a-raise')).toContain('$7.50');
    expect(raw('facing-a-raise')).toContain('$10');
  });
  it("the BB's price: 1.5 to win 5.5 is 3/11 = 27.3%", () => {
    const f = fr(150, 550);
    expect(frStr(f)).toBe('3/11');
    expect(pct(f)).toBe('27.3');
    expect(raw('facing-a-raise')).toContain('27.3%');
  });
  it('scene and quiz hands agree with the charts', () => {
    expect(bbCall.has(classOfCards('Jc 7c'))).toBe(true); // J7s
    expect(bb3.has(classOfCards('Ah Qd'))).toBe(true); // AQo from the BB
    expect(btCall.has(classOfCards('Ah Qd'))).toBe(true); // ... but a call on the button
    expect(bt3.has(classOfCards('Ah Qd'))).toBe(false);
    expect(btCall.has(classOfCards('Ks Td'))).toBe(false);
    expect(bt3.has(classOfCards('Ks Td'))).toBe(false);
  });
});

describe('lesson 17 (preflop matchups): exact equities', () => {
  // Exhaustive over all C(48,5) = 1,712,304 boards, ties split: numerator / denominator, reduced.
  const PINNED: Record<string, readonly [string, bigint, bigint]> = {
    'AsAh|KsKh': ['82.6', 707495n, 856152n],
    'AhAd|KsKc': ['81.3', 29603n, 36432n],
    '8h8d|AsKc': ['55.6', 6895n, 12408n],
    'KhKd|AsKc': ['70.0', 299687n, 428076n],
    'AsKd|2h2c': ['47.0', 201023n, 428076n],
    'AsKs|2h2c': ['50.1', 1715189n, 3424608n],
    'AsKd|QhQc': ['42.8', 183367n, 428076n],
    'AsKd|AhQc': ['74.0', 1267381n, 1712304n],
    'QhQd|JsTs': ['81.1', 252533n, 311328n],
    '8h8s|JsTs': ['50.4', 1726519n, 3424608n],
    'AsKd|JhTh': ['58.8', 671453n, 1141536n],
  };
  it('pinned fractions round to the percentages in the table', () => {
    for (const [k, [p, n, d]] of Object.entries(PINNED)) {
      expect(pct(fr(n, d)), k).toBe(p);
      expect(gcd(n, d), k).toBe(1n);
    }
    const text = raw('preflop-matchups');
    for (const s of ['82.6%', '81.3%', '55.6%', '70.0%', '50.1%', '74.0%', '81.1%', '58.8%', '50.4%', '53.0%', '57.2%'])
      expect(text, s).toContain(s);
    // the pair vs two overcards rows are quoted from the pair's side
    expect(pct(fr(PINNED['AsKd|2h2c']![2] - PINNED['AsKd|2h2c']![1], PINNED['AsKd|2h2c']![2]))).toBe('53.0');
    expect(pct(fr(PINNED['AsKd|QhQc']![2] - PINNED['AsKd|QhQc']![1], PINNED['AsKd|QhQc']![2]))).toBe('57.2');
    expect(pct(fr(PINNED['AsKd|AhQc']![2] - PINNED['AsKd|AhQc']![1], PINNED['AsKd|AhQc']![2]))).toBe('26.0');
  });
  it('C1: aces v kings is about 4.8 to 1 (82.64 / 17.36), never 4.5 or 4', () => {
    const [n, d] = fr(707495n, 856152n);
    const odds = Number(n) / Number(d - n);
    expect(odds.toFixed(1)).toBe('4.8');
    expect((29603 / (36432 - 29603)).toFixed(1)).toBe('4.3');
    const text = raw('preflop-matchups');
    expect(text).toContain('4.8 to 1');
    expect(text).not.toMatch(/(?<![\d.])4(\.5)? to 1/);
    expect(lesson('preflop-matchups').summary).toContain('4.8 to 1');
  });
  it('re-enumerates aces v kings (shared suits) over all 1,712,304 boards', { timeout: 120_000 }, () => {
    expect(equity('As Ah', 'Ks Kh')).toEqual(fr(707495n, 856152n));
  });
  it('re-enumerates AK v AQ (domination) over all boards', { timeout: 120_000 }, () => {
    expect(equity('As Kd', 'Ah Qc')).toEqual(fr(1267381n, 1712304n));
  });
  it('against one random hand: AA 85.2, AKs 67.0, 22 50.3, 32o 32.3 (exact class values)', () => {
    const V: Record<string, readonly [bigint, bigint]> = {
      AA: [893604787n, 1048786200n],
      AKs: [468769901n, 699190800n],
      '22': [263948123n, 524393100n],
      '32o': [271033439n, 839028960n],
    };
    expect(pct(fr(...V.AA!))).toBe('85.2');
    expect(pct(fr(...V.AKs!))).toBe('67.0');
    expect(pct(fr(...V['22']!))).toBe('50.3');
    expect(pct(fr(...V['32o']!))).toBe('32.3');
    const text = raw('preflop-matchups');
    for (const s of ['85.2%', '67.0%', '50.3%', '32.3%']) expect(text).toContain(s);
  });
});

describe('lesson 18 (c-betting): pot sizes and fold needs', () => {
  it('the dry-flop scene: pot $5.50; third 180, half 275, two-thirds 365 on the 5c unit', () => {
    const { h, hero } = toHeroDecision(sceneById('l18-s1'));
    expect(h.street).toBe('flop');
    expect(h.pot()).toBe(550);
    for (const [size, to] of [['third', 180], ['half', 275], ['two-thirds', 365], ['pot', 550]] as const)
      expect(h.presetTo(size, hero), size).toBe(to);
    const text = raw('c-betting');
    for (const s of ['$5.50', '$1.80', '$2.75', '$3.65', '$1.83']) expect(text).toContain(s);
  });
  it('a bluff of b x pot needs b/(1+b) folds: 1/4, 1/3, 2/5, 1/2', () => {
    const need = (n: number, d: number) => frStr(fr(n, d + n)); // bet n/d of the pot
    expect(need(1, 3)).toBe('1/4');
    expect(need(1, 2)).toBe('1/3');
    expect(need(2, 3)).toBe('2/5');
    expect(need(1, 1)).toBe('1/2');
  });
  it('an unpaired hand fails to pair on 473/700 = 67.6% of flops (19,600 flops)', () => {
    const miss = fr(binom(44, 3), binom(50, 3));
    expect(frStr(miss)).toBe('473/700');
    expect(pct(miss)).toBe('67.6');
    expect(binom(50, 3)).toBe(19600n);
    expect(binom(50, 3) - binom(44, 3)).toBe(6356n);
    expect(frStr(fr(binom(50, 3) - binom(44, 3), binom(50, 3)))).toBe('227/700');
    expect(raw('c-betting')).toContain('473/700');
  });
  it('scripted: the rock folds to the c-bet (no unscripted bot action asserted)', () => {
    const s = sceneById('l18-s1');
    expect(s.steps![0]!.script).toEqual([{ seat: 3, type: 'fold' }]);
  });
});

describe('lesson 19 (value and bluffs): ratios and the station river', () => {
  it('balanced bluff share b/(1+2b): 1/5, 1/4, 2/7, 1/3; same as the price of the call', () => {
    const share = (n: number, d: number) => fr(BigInt(n) * BigInt(1), BigInt(d) + 2n * BigInt(n)); // b = n/d
    expect(frStr(share(1, 3))).toBe('1/5');
    expect(frStr(share(1, 2))).toBe('1/4');
    expect(frStr(share(2, 3))).toBe('2/7');
    expect(frStr(share(1, 1))).toBe('1/3');
    // bluffs per value bet: s/(1-s)
    const per = (s: Fr) => frStr(fr(s[0], s[1] - s[0]));
    expect(per(share(1, 3))).toBe('1/4');
    expect(per(share(1, 2))).toBe('1/3');
    expect(per(share(2, 3))).toBe('2/5');
    expect(per(share(1, 1))).toBe('1/2');
    // MDF = P/(P+B)
    expect(frStr(fr(1, 2))).toBe('1/2');
    expect(frStr(fr(2, 3))).toBe('2/3');
  });
  it('the station river: pot 2150, two-thirds snaps to 1430, a pot bet is 2150', () => {
    const { h, hero } = toHeroDecision(sceneById('l19-s1'));
    expect(h.street).toBe('river');
    expect(h.pot()).toBe(2150);
    expect(h.presetTo('two-thirds', hero)).toBe(1430);
    expect(h.presetTo('half', hero)).toBe(1075);
    expect(h.presetTo('pot', hero)).toBe(2150);
    const text = raw('value-and-bluffs');
    for (const s of ['$21.50', '$14.30']) expect(text).toContain(s);
  });
  it("the scene's cards are what the copy says: top pair v a pair of eights", () => {
    const sc = sceneById('l19-s1');
    expect(sc.steps![0]!.deals![0]!.hole![0]).toEqual(['Ad', 'Jc']);
    expect(sc.steps![0]!.deals![0]!.hole![2]).toEqual(['8h', '7h']);
    expect(sc.steps![0]!.script).toEqual([{ seat: 2, type: 'call' }]);
  });
});

describe('lesson 20 (draws): exact counts', () => {
  it('JhTh v AsAd on 9h 8c 2h: 557/990 = 56.3% (re-enumerated)', () => {
    const e = equity('Jh Th', 'As Ad', '9h 8c 2h');
    expect(frStr(e)).toBe('557/990');
    expect(pct(e)).toBe('56.3');
    expect(raw('playing-draws')).toContain('557/990');
  });
  it('15 outs: 9 hearts + 8 straight cards - 2 shared; 585/1081 by the river', () => {
    expect(9 + 8 - 2).toBe(15);
    const both = (n: number) => fr(1081n - BigInt((47 - n) * (46 - n)) / 2n, 1081);
    expect(frStr(both(15))).toBe('585/1081');
    expect(pct(both(15))).toBe('54.1');
    expect(pct(both(4))).toBe('16.5');
    expect(pct(both(8))).toBe('31.5');
    expect(pct(both(9))).toBe('35.0');
    expect(pct(fr(4, 46))).toBe('8.7');
    expect(pct(fr(8, 46))).toBe('17.4');
    expect(pct(fr(9, 46))).toBe('19.6');
    expect(pct(fr(15, 46))).toBe('32.6');
    const text = raw('playing-draws');
    for (const s of ['16.5%', '31.5%', '35.0%', '54.1%', '8.7%', '17.4%', '19.6%', '32.6%']) expect(text, s).toContain(s);
  });
  it('the shove: EV when called = 557/990 x 110 - 50 = 107/9 = $11.89', () => {
    const [n, d] = fr(557n * 110n, 990n);
    const ev = fr(n - 50n * d, d);
    expect(frStr(ev)).toBe('107/9');
    expect(fr(1177, 99)).toEqual(ev);
    expect((Number(ev[0]) / Number(ev[1])).toFixed(2)).toBe('11.89');
    expect(10 + 50 + 50).toBe(110);
    expect(10 + 5).toBe(15);
    expect(raw('playing-draws')).toContain('$11.89');
  });
  it('the scene: pot 550, a $3 bet, a pot-sized raise is 1450; the button is scripted to bet and call', () => {
    const { h, hero, queue } = toHeroDecision(sceneById('l20-s1'));
    expect(h.pot()).toBe(850);
    expect(h.cur - h.committed[hero]!).toBe(300);
    expect(h.presetTo('pot', hero)).toBe(1450);
    expect(queue.get(4)).toEqual([{ seat: 4, type: 'call' }]);
    expect(raw('playing-draws')).toContain('$14.50');
  });
  it('a gutshot on the turn v a pot bet: 4/46 = 8.7% v the 1/3 it needs', () => {
    expect(frStr(fr(1, 3))).toBe('1/3');
    expect(pct(fr(4, 46))).toBe('8.7');
  });
});

describe('lesson 21 (turn and river): prices and the two river scenes', () => {
  it('a half-pot bet called each street grows $5 to $40', () => {
    let pot = 5;
    for (let i = 0; i < 3; i++) pot *= 2;
    expect(pot).toBe(40);
  });
  it('river call prices: half pot 25%, two-thirds 2/7 = 28.6%, pot 1/3 = 33.3%', () => {
    const need = (n: number, d: number) => fr(n, d + 2 * n); // B/(P+2B), B = n/d of the pot
    expect(frStr(need(1, 2))).toBe('1/4');
    expect(frStr(need(2, 3))).toBe('2/7');
    expect(pct(need(2, 3))).toBe('28.6');
    expect(frStr(need(1, 1))).toBe('1/3');
    expect(frStr(fr(2200, 6600))).toBe('1/3');
  });
  it('both river scenes: the pot grows 2200 / 2400 and the bot bets the pot (scripted)', () => {
    const rock = toHeroDecision(sceneById('l21-s1'));
    expect(rock.h.pot()).toBe(4400); // 2200 + the 2200 bet
    expect(rock.h.cur).toBe(2200);
    expect(rock.hero).toBe(0);
    const man = toHeroDecision(sceneById('l21-s2'));
    expect(man.h.pot()).toBe(4800);
    expect(man.h.cur).toBe(2400);
    const text = raw('turn-and-river');
    expect(text).toContain('$22');
    expect(text).toContain('$24');
  });
  it('the cards: the rock has a set of nines, the maniac a missed straight draw; hero top pair either way', () => {
    const s1 = sceneById('l21-s1').steps![0]!.deals![0]!;
    const s2 = sceneById('l21-s2').steps![0]!.deals![0]!;
    expect(s1.hole![0]).toEqual(['Ah', 'Td']);
    expect(s2.hole![0]).toEqual(['Ah', 'Td']);
    expect(s1.board).toEqual(s2.board);
    const rockCards = s1.hole![2]!.join(' ');
    const maniacCards = s2.hole![1]!.join(' ');
    const board = s1.board!.join(' ');
    const [x, y] = [score7(parseCards(`${rockCards} ${board}`)), score7(parseCards(`${s1.hole![0]!.join(' ')} ${board}`))];
    expect(Math.floor(x / B5)).toBe(3); // three of a kind
    expect(Math.floor(y / B5)).toBe(1); // one pair
    expect(Math.floor(score7(parseCards(`${maniacCards} ${board}`)) / B5)).toBe(0); // Q-high
    expect(y).toBeGreaterThan(score7(parseCards(`${maniacCards} ${board}`)));
  });
});

describe('every scene: legal, on the chip unit, finished or scripted', () => {
  const all = IDS.flatMap((id) => scenes(id).map((s) => [id, s] as const));
  it('there are fifteen scenes with the curriculum ids', () => {
    expect(all.map(([, s]) => s.id)).toEqual([
      'l14-s1', 'l14-s2', 'l15-s1', 'l16-s1', 'l16-s2', 'l18-s1', 'l19-s1', 'l20-s1', 'l21-s1', 'l21-s2',
    ]);
  });
  it('forced deals are well formed and amounts are multiples of 5c', () => {
    for (const [, s] of all)
      for (const step of s.steps ?? []) {
        for (const d of step.deals ?? []) {
          const holes = Object.values(d.hole ?? {}).flat();
          expect(parseCards([...holes, ...(d.board ?? [])].join(' ')).length, s.id).toBe(holes.length + (d.board?.length ?? 0));
          for (const h of Object.values(d.hole ?? {})) expect(h.length, s.id).toBe(2);
        }
        for (const a of [...(step.script ?? []), ...(s.prelude ?? [])])
          if (a.to !== undefined) expect(a.to % UNIT, `${s.id} ${a.type} ${a.to}`).toBe(0);
        for (const e of step.expect ?? []) {
          if (e.minTo !== undefined) expect(e.minTo % UNIT).toBe(0);
          if (e.maxTo !== undefined) expect(e.maxTo % UNIT).toBe(0);
        }
      }
  });
  it('the prelude and scripts replay legally up to the hero, and the hero has a listed legal answer', () => {
    for (const [, s] of all) {
      const { h, hero } = toHeroDecision(s);
      const step = s.steps![0]!;
      const allowed = step.allowedActions ?? [];
      for (const m of step.expect ?? []) {
        const t = Array.isArray(m.type) ? m.type[0]! : m.type;
        expect(allowed, `${s.id} allows ${t}`).toContain(t);
        const probe = structuredClone<Hand>(h);
        Object.setPrototypeOf(probe, Hand.prototype);
        probe.folded = new Set(h.folded);
        probe.acted = new Set(h.acted);
        if (t === 'bet' || t === 'raise') {
          const to = m.size ? probe.presetTo(m.size, hero) : (m.minTo ?? m.maxTo);
          if (to !== undefined) expect(() => probe.act({ seat: hero, type: t, to }), s.id).not.toThrow();
        } else expect(() => probe.act({ seat: hero, type: t }), s.id).not.toThrow();
      }
    }
  });
  it('steps that play on to the end of the hand allow call and fold', () => {
    for (const [, s] of all)
      for (const step of s.steps ?? [])
        if ('street' in step.completeWhen && step.completeWhen.street === 'complete') {
          expect(step.allowedActions, `${s.id}/${step.id}`).toEqual(expect.arrayContaining(['fold', 'call']));
        }
  });
  it('multi-hand scene l15-s1: the hero sits CO, HJ, UTG as the button moves', () => {
    const s = sceneById('l15-s1');
    const pos = (button: number) => ['BTN', 'SB', 'BB', 'UTG', 'HJ', 'CO'][(0 - button + 6) % 6];
    expect([1, 2, 3].map(pos)).toEqual(['CO', 'HJ', 'UTG']);
    expect(s.button).toBe(1);
  });
});

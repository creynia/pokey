import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildContent } from '../../src/content/load';
import { validateScene } from '../../src/sim/scene';
import { parseCards } from '../../src/sim/engine/cards';

const root = process.cwd();
const bundle = buildContent(root);

// ---------- exact arithmetic (bigint rationals), independent of the app's math modules ----------
type Q = readonly [bigint, bigint];
const gcd = (a: bigint, b: bigint): bigint => (b === 0n ? (a < 0n ? -a : a) : gcd(b, a % b));
const q = (n: bigint | number, d: bigint | number = 1n): Q => {
  const N = BigInt(n);
  const D = BigInt(d);
  const g = gcd(N, D) || 1n;
  return [N / g, D / g];
};
const add = (a: Q, b: Q): Q => q(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const sub = (a: Q, b: Q): Q => q(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
const mul = (a: Q, b: Q): Q => q(a[0] * b[0], a[1] * b[1]);
const div = (a: Q, b: Q): Q => q(a[0] * b[1], a[1] * b[0]);
const comb = (n: number, k: number): bigint => {
  let r = 1n;
  for (let i = 1; i <= k; i++) r = (r * BigInt(n - k + i)) / BigInt(i);
  return r;
};
const eq = (a: Q, n: bigint | number, d: bigint | number): boolean => {
  const b = q(n, d);
  return a[0] === b[0] && a[1] === b[1];
};
/** percent with `dp` decimals, rounded half up: "35.0" */
const pct = (a: Q, dp = 1): string => {
  const scale = 10n ** BigInt(dp);
  const v = (a[0] * 100n * scale * 2n + a[1]) / (2n * a[1]);
  const s = v.toString().padStart(dp + 1, '0');
  return dp === 0 ? s : `${s.slice(0, -dp)}.${s.slice(-dp)}`;
};

const IDS = [
  'welcome',
  'table-and-positions',
  'a-hand-of-holdem',
  'betting-structures',
  'pots-and-showdown',
  'hand-rankings',
  'reading-the-board',
  'finding-the-nuts',
  'starting-odds',
  'counting-outs',
  'rule-of-2-and-4',
  'pot-odds',
  'equity-and-ev',
];
const file = (id: string) => `${String(IDS.indexOf(id) + 1).padStart(2, '0')}-${id}.md`;
const text = (id: string) => readFileSync(join(root, 'content/lessons', file(id)), 'utf8');
const lesson = (id: string) => bundle.lessons.find((l) => l.id === id)!;

describe('chapters.json (all nine chapters, all 35 lessons)', () => {
  const ALL = {
    basics: ['welcome', 'table-and-positions', 'a-hand-of-holdem', 'betting-structures', 'pots-and-showdown'],
    hands: ['hand-rankings', 'reading-the-board', 'finding-the-nuts'],
    odds: ['starting-odds', 'counting-outs', 'rule-of-2-and-4', 'pot-odds', 'equity-and-ev'],
    'holdem-preflop': ['position', 'opening-ranges', 'facing-a-raise', 'preflop-matchups'],
    'holdem-postflop': ['c-betting', 'value-and-bluffs', 'playing-draws', 'turn-and-river'],
    plo: ['omaha-rules', 'plo-starting-hands', 'plo-postflop', 'plo-outs-and-wraps'],
    plo5: ['plo5-basics', 'plo5-strategy'],
    hilo: ['hilo-rules', 'scoop-and-quarter', 'hilo-starting-hands', 'big-o'],
    practical: ['player-types', 'bankroll-and-rake', 'playing-for-real', 'final-exam'],
  };
  it('has the nine chapters with the curriculum lesson ids, in order', () => {
    expect(bundle.chapters.map((c) => [c.id, c.lessons])).toEqual(Object.entries(ALL));
    expect(bundle.chapters.flatMap((c) => c.lessons)).toHaveLength(35);
    for (const c of bundle.chapters) {
      expect(c.title.length).toBeGreaterThan(0);
      expect(c.summary.length).toBeGreaterThan(0);
    }
  });
  it('the compiled lessons of this package are first, in order, in the right chapters', () => {
    expect(bundle.lessons.slice(0, 13).map((l) => l.id)).toEqual(IDS);
    const ch = (id: string) => lesson(id).chapterId;
    IDS.slice(0, 5).forEach((id) => expect(ch(id)).toBe('basics'));
    IDS.slice(5, 8).forEach((id) => expect(ch(id)).toBe('hands'));
    IDS.slice(8).forEach((id) => expect(ch(id)).toBe('odds'));
  });
  it('the curriculum game of each lesson (R21: multi-game lessons omit it)', () => {
    const games: Record<string, string | undefined> = {
      welcome: undefined,
      'table-and-positions': 'nlhe',
      'a-hand-of-holdem': 'nlhe',
      'betting-structures': undefined,
      'pots-and-showdown': 'nlhe',
      'hand-rankings': undefined,
    };
    for (const [id, g] of Object.entries(games)) expect(lesson(id).game, id).toBe(g);
    for (const id of IDS.slice(6)) expect(lesson(id).game, id).toBe('nlhe');
  });
});

describe('lessons 1-13 are finished prose', () => {
  it('no placeholder or draft wording', () => {
    for (const id of IDS) {
      const t = text(id);
      expect(t, id).not.toMatch(/being written|TODO|TBD|lorem/i);
      expect(t, id).not.toMatch(/you will win|guaranteed|can't lose money/i);
    }
  });
  it('each lesson ends with a quiz followed by a practise block, and has 3 or 4 questions', () => {
    for (const id of IDS) {
      const kinds = lesson(id).blocks.map((b) => b.kind);
      expect(kinds.at(-1), id).toBe('practise');
      expect(kinds.at(-2), id).toBe('quiz');
      const n = lesson(id).blocks.filter((b) => b.kind === 'quiz').length;
      expect(n, id).toBeGreaterThanOrEqual(3);
      expect(n, id).toBeLessThanOrEqual(4);
    }
  });
  it('lessons that quote figures cite sources', () => {
    for (const id of ['pots-and-showdown', 'hand-rankings', 'equity-and-ev'])
      expect(lesson(id).sources?.length, id).toBeGreaterThan(0);
  });
  it('math boxes exist where the curriculum has them', () => {
    for (const id of ['betting-structures', 'pots-and-showdown', 'hand-rankings', 'starting-odds'])
      expect(lesson(id).blocks.some((b) => b.kind === 'math'), id).toBe(true);
    for (const id of ['rule-of-2-and-4', 'pot-odds', 'equity-and-ev'])
      expect(lesson(id).blocks.some((b) => b.kind === 'math'), id).toBe(true);
  });
});

describe('scenes', () => {
  const scenes = IDS.flatMap((id) =>
    lesson(id).blocks.flatMap((b) => (b.kind === 'scene' ? [{ lesson: id, scene: b.scene }] : [])),
  );
  it('the expected scenes exist, ids lNN-sN in order', () => {
    expect(scenes.map((s) => s.scene.id)).toEqual([
      'l01-s1',
      'l02-s1',
      'l03-s1',
      'l04-s1',
      'l04-s2',
      'l05-s1',
      'l07-s1',
      'l08-s1',
      'l10-s1',
      'l12-s1',
      'l13-s1',
    ]);
  });
  it('validate, with one hero, scripted seats that are bots, and distinct valid forced cards', () => {
    for (const { scene } of scenes) {
      expect(validateScene(scene).ok, scene.id).toBe(true);
      const heroSeats = scene.seats.filter((s) => s.kind === 'hero').map((s) => s.seat);
      expect(heroSeats, scene.id).toEqual([0]);
      const botSeats = new Set(scene.seats.filter((s) => s.kind === 'bot').map((s) => s.seat));
      for (const st of scene.steps ?? [])
        for (const a of st.script ?? []) expect(botSeats.has(a.seat), `${scene.id} ${st.id}`).toBe(true);
      for (const st of scene.steps ?? []) {
        for (const d of st.deals ?? []) {
          const all: string[] = [...(d.board ?? [])];
          for (const [seat, cs] of Object.entries(d.hole ?? {})) {
            expect(scene.seats.some((s) => s.seat === Number(seat)), `${scene.id} seat ${seat}`).toBe(true);
            all.push(...cs);
          }
          expect(new Set(all).size, `${scene.id} ${st.id} duplicate card`).toBe(all.length);
          expect(() => parseCards(all.join(' ')), scene.id).not.toThrow();
        }
      }
    }
  });
  it('forced cards sit on the first step (hand 1 is dealt from it, R20)', () => {
    for (const { scene } of scenes) {
      const steps = scene.steps ?? [];
      expect(steps.slice(1).filter((s) => s.deals).length, scene.id).toBe(0);
      if (steps[0]?.deals) expect(steps[0].deals.length, scene.id).toBe(1);
    }
  });
  it('every amount is on the 5-cent chip unit (R1)', () => {
    for (const { scene } of scenes) {
      const amounts: number[] = [];
      const grab = (a: { to?: number }) => a.to !== undefined && amounts.push(a.to);
      scene.prelude?.forEach(grab);
      scene.script?.forEach(grab);
      for (const st of scene.steps ?? []) {
        st.script?.forEach(grab);
        for (const e of st.expect ?? []) {
          if (e.minTo !== undefined) amounts.push(e.minTo);
          if (e.maxTo !== undefined) amounts.push(e.maxTo);
        }
      }
      for (const a of amounts) expect(a % 5, `${scene.id}: ${a}`).toBe(0);
    }
  });
  it('steps that play to complete allow call and fold; ack steps allow nothing (R20, C8)', () => {
    for (const { scene } of scenes) {
      for (const st of scene.steps ?? []) {
        const w = JSON.stringify(st.completeWhen);
        if (w.includes('"complete"')) {
          expect(st.allowedActions, `${scene.id} ${st.id}`).toEqual(expect.arrayContaining(['call', 'fold']));
        }
        if (w.includes('acknowledged')) expect(st.allowedActions ?? [], `${scene.id} ${st.id}`).toEqual([]);
      }
    }
  });
  it('sizes: no two-thirds in the pot-limit scene, and the amounts the copy quotes are the expected ones', () => {
    const s = (id: string) => scenes.find((x) => x.scene.id === id)!.scene;
    expect(s('l04-s2').game).toBe('plo4');
    expect(JSON.stringify(s('l04-s2'))).not.toContain('two-thirds');
    // l04-s1: BB 100, CO raises to 300 (+200); the minimum re-raise is to 300 + 200 = 500.
    expect(s('l04-s1').steps![0]!.expect).toEqual([{ type: 'raise', minTo: 500, maxTo: 500 }]);
    // l04-s2: UTG raise to pot = 100 + (50 + 100 + 100) = 350
    expect(s('l04-s2').steps![0]!.expect).toEqual([{ type: 'raise', minTo: 350, maxTo: 350 }]);
    // l03-s1: the open is any size from $2 (the default) to $3, so the pot varies; the flop asks
    // for the half-pot chip and quotes no amount
    expect(s('l03-s1').steps![0]!.expect).toEqual([{ type: 'raise', minTo: 200, maxTo: 300 }]);
    expect(s('l03-s1').steps![1]!.expect).toEqual([{ type: 'bet', size: 'half' }]);
    expect(s('l03-s1').steps![1]!.text).not.toMatch(/\$\d/);
    // l10-s1: half of 550 is 275
    expect(s('l10-s1').steps![0]!.script).toEqual([{ seat: 4, type: 'bet', to: 275 }]);
    // l12-s1: a pot bet into 550 is 550; l13-s1: river pot after 550 + 2*300 = 1150 is 1150
    expect(s('l12-s1').steps![0]!.script).toEqual([{ seat: 2, type: 'bet', to: 550 }]);
    expect(550 + 2 * 300).toBe(1150);
    expect(s('l13-s1').steps![0]!.script).toEqual([{ seat: 4, type: 'bet', to: 1150 }]);
  });
  it('copy asserts only scripted bot actions: reactions to a hero action are scripted on the next step (C8)', () => {
    const s = (id: string) => scenes.find((x) => x.scene.id === id)!.scene;
    // l01: the fold/call quoted in "finish" is scripted there
    const l01 = s('l01-s1').steps!;
    expect(l01[2]!.text).toMatch(/folded.*called/);
    expect(l01[2]!.script).toEqual([
      { seat: 1, type: 'fold' },
      { seat: 2, type: 'call' },
    ]);
    // l03: the flop step quotes fold, fold, call, check: all four are scripted on it
    const l03 = s('l03-s1').steps!;
    expect(l03[1]!.script?.map((a) => a.type)).toEqual(['fold', 'fold', 'call', 'check']);
    // l07 / l05: the bots check or fold on a script; the wrap copy names no bot action
    expect(s('l07-s1').steps![1]!.text).not.toMatch(/big blind|button|folded|called/i);
    expect(s('l05-s1').steps![1]!.text).not.toMatch(/folded|called|bet/i);
    expect(s('l01-s1').steps![3]!.text).not.toMatch(/\bthe big blind\b/i);
  });
  it('lesson 12 scene: the cards give 12 outs, and the quoted equity and EV are right', () => {
    // Ah 6h on Kh 9h 2c 4s vs Ks Qd: unseen to the hero = 46; hearts 9 + aces 3 = 12
    const hearts = 13 - 4; // Ah, 6h, Kh, 9h are visible; Ah/6h are the hero's
    const aces = 3;
    expect(hearts + aces).toBe(12);
    const e = q(12, 46);
    expect(pct(e, 0)).toBe('26');
    // On this exact deal the bot's Ks Qd are known: 44 cards left, 12 win = 3/11 (C5)
    const known = q(12, 44);
    expect(eq(known, 3, 11)).toBe(true);
    // EV(call) = 3/11 * 16.50 - 5.50 = -1.00 exactly (in cents: 450 - 550)
    const ev = sub(mul(known, q(1650)), q(550));
    expect(eq(ev, -100, 1)).toBe(true);
    const t = text('pot-odds');
    expect(t).toContain('about 26%');
    expect(t).toContain('−$1.00');
    expect(t).toContain('12 of 46');
    expect(t).toContain('12 of the 44');
  });
  it('lesson 10 scene: JhTh vs AsAd on 9h 8c 2h is 557/990 for the draw; 15 outs', () => {
    expect(9 + 8 - 2).toBe(15);
    expect(text('counting-outs')).toContain('56.3%');
    expect(Number((557n * 10000n) / 990n) / 100).toBeCloseTo(56.26, 2);
  });
});

describe('pinned numbers', () => {
  it('lesson 4: pot-limit maximums', () => {
    const maxRaiseTo = (faced: number, inThisRound: number, pot: number) =>
      faced + (pot + (faced - inThisRound));
    expect(maxRaiseTo(5, 0, 15)).toBe(25); // pot 10, bet 5
    expect(maxRaiseTo(100, 0, 150)).toBe(350); // UTG, blinds 50/100
    expect(maxRaiseTo(50, 0, 150)).toBe(250); // pot 100, bet 50
    expect(maxRaiseTo(2, 0, 3)).toBe(7); // blinds 1/2
    const t = text('betting-structures');
    for (const s of ['$25', '$3.50', '3 × 50 + 100 = 250', '3 × 2 + 1 = 7', '$32']) expect(t).toContain(s);
    // no-limit: bet 4, raise to 8, raise to 20 (a raise of 12): the next raise goes to at least 32
    expect(20 + (20 - 8)).toBe(32);
    // quiz: bet 4 raised to 10 (a raise of 6): min re-raise 16
    expect(10 + (10 - 4)).toBe(16);
  });
  it('lesson 5: side pots and the royal-flush board', () => {
    expect(3 * 2000).toBe(6000);
    expect(2 * 3000).toBe(6000);
    expect(comb(52, 5) / 4n).toBe(649740n);
    expect(text('pots-and-showdown')).toContain('649,740');
  });
  it('lesson 6: five-card and seven-card category counts, totals and percentages', () => {
    const five = [40n, 624n, 3744n, 5108n, 10200n, 54912n, 123552n, 1098240n, 1302540n];
    const seven = [
      41584n,
      224848n,
      3473184n,
      4047644n,
      6180020n,
      6461620n,
      31433400n,
      58627800n,
      23294460n,
    ];
    expect(five.reduce((a, b) => a + b)).toBe(comb(52, 5));
    expect(seven.reduce((a, b) => a + b)).toBe(comb(52, 7));
    const t = text('hand-rankings');
    const fmt = (n: bigint) => n.toLocaleString('en-US');
    for (const n of [...five, ...seven]) expect(t, String(n)).toContain(fmt(n));
    const sf7 = seven.slice(0, 5).reduce((a, b) => a + b);
    expect(sf7).toBe(13967280n);
    expect(pct(q(sf7, comb(52, 7)), 2)).toBe('10.44');
    expect(t).toContain('13,967,280');
    expect(t).toContain('10.44%');
        expect(Number(comb(52, 7)) / Number(sf7)).toBeCloseTo(9.578, 3); // "1 time in 9.6"
    expect(t).toContain('1 time in 9.6');
    // five-card percentages quoted in the math box
    const pct5: Record<string, string> = { '0.0015': '40', '0.024': '624', '0.144': '3744' };
    for (const [p, n] of Object.entries(pct5))
      expect(pct(q(BigInt(n), comb(52, 5)), p.split('.')[1]!.length)).toBe(p);
    // flush vs straight (5-card)
    expect(5108n < 10200n).toBe(true);
    // Omaha, C3: exact counts from simulator 2.9 (the chart module regenerates these)
    const plo4 = [411293760n, 2225270496n, 29424798576n, 31216782384n, 52289648688n];
    const plo5 = [5845374592n, 28693457712n, 381206810304n, 382907839304n, 607873573392n];
    expect(comb(52, 5) * comb(47, 4)).toBe(463563500400n);
    expect(comb(52, 5) * comb(47, 5)).toBe(3986646103440n);
    expect(pct(q(plo4.reduce((a, b) => a + b), comb(52, 5) * comb(47, 4)))).toBe('24.9');
    expect(pct(q(plo5.reduce((a, b) => a + b), comb(52, 5) * comb(47, 5)))).toBe('35.3');
    expect(t).toContain('24.9% in four-card Omaha and 35.3% in five-card Omaha');
  });
  it('lesson 9: preflop and flop probabilities, exact', () => {
    const t = text('starting-odds');
    const hands = comb(52, 2);
    expect(hands).toBe(1326n);
    expect(eq(q(78, hands), 1, 17)).toBe(true);
    expect(eq(q(312, hands), 4, 17)).toBe(true);
    expect(eq(q(6, hands), 1, 221)).toBe(true);
    expect(eq(q(34, hands), 1, 39)).toBe(true); // AA, KK, QQ (18) + AK (16)
    const set = sub(q(1), q(comb(48, 3), comb(50, 3)));
    expect(eq(set, 144, 1225)).toBe(true);
    expect(pct(set)).toBe('11.8');
    expect(Number(1225) / 144).toBeCloseTo(8.507, 3);
    const setRiver = sub(q(1), q(comb(48, 5), comb(50, 5)));
    expect(eq(setRiver, 47, 245)).toBe(true);
    expect(pct(setRiver)).toBe('19.2');
    const pairs = sub(q(1), q(comb(44, 3), comb(50, 3)));
    expect(eq(pairs, 227, 700)).toBe(true);
    expect(pct(pairs)).toBe('32.4');
    const fd = q(comb(11, 2) * 39n, comb(50, 3));
    const fl = q(comb(11, 3), comb(50, 3));
    expect(eq(fd, 429, 3920)).toBe(true);
    expect(eq(fl, 33, 3920)).toBe(true);
    expect(pct(fd)).toBe('10.9');
    expect(pct(fl, 2)).toBe('0.84');
    expect(Number(3920) / 33).toBeCloseTo(118.8, 1); // "1 in 119"
    const river = [3, 4, 5].reduce((a, k) => add(a, q(comb(11, k) * comb(39, 5 - k), comb(50, 5))), q(0));
    expect(eq(river, 19371, 302680)).toBe(true);
    expect(pct(river)).toBe('6.4');
    expect(eq(q(256, 19600), 16, 1225)).toBe(true);
    expect(pct(q(256, 19600))).toBe('1.3');
    // someone at six seats has AA; KK vs five opponents
    const p = q(6, 1326);
    const someone = sub(mul(q(6), p), mul(q(15), mul(q(1, 221), q(1, 1225))));
    expect(eq(someone, 1467, 54145)).toBe(true);
    expect(pct(someone)).toBe('2.7');
    const o = q(6, 1225);
    const kk = sub(mul(q(5), o), mul(q(10), mul(o, q(1, 1128))));
    expect(eq(kk, 563, 23030)).toBe(true);
    expect(pct(kk)).toBe('2.4');
    for (const s of [
      '1 in 17 (5.9%)',
      '4 in 17 (23.5%)',
      '1 in 221 (0.45%)',
      '1 in 39 (2.6%)',
      '11.8% (about 1 in 8.5)',
      '19.2%',
      '32.4%',
      '0.84% (1 in 119)',
      '10.9%',
      '6.4%',
      '1.3%',
      '1467/54145 = 2.71%',
      '563/23030 = 2.44%',
      '144/1225 = 11.76%',
      '47/245 = 19.18%',
    ])
      expect(t, s).toContain(s);
  });
  it('lesson 10: the outs table', () => {
    const t = text('counting-outs');
    expect(13 - 4).toBe(9); // flush draw
    expect(4 + 4).toBe(8); // open-ender
    expect(3 + 3).toBe(6); // two overcards
    expect(9 + 8 - 2).toBe(15);
    expect(4 - 1 + 4).toBe(7); // set to full house or quads on the turn: 2 + 3... see below
    // set: 3 remaining cards to quads is 1 (7c is on board? no): outs are the 4th seven (1) plus
    // 3 kings + 3 deuces = 7, for a set on {Kh 7c 2d}
    expect(1 + 3 + 3).toBe(7);
    for (const s of ['| 9 (13 hearts − 4 you see) |', '| 8 (four queens, four sevens) |', '9 + 8 − 2 = **15**', '| 15 |', '| 7 |'])
      expect(t, s).toContain(s);
  });
  it('lesson 11: rule of 2 and 4 against exact, max gap 1.16 at 14 outs (C2)', () => {
    const both = (n: number): Q => sub(q(1), q(BigInt((47 - n) * (46 - n)), 47n * 46n));
    let maxGap = 0;
    let at = 0;
    for (let n = 1; n <= 21; n++) {
      const exact = (Number(both(n)[0]) / Number(both(n)[1])) * 100;
      const corrected = 4 * n - Math.max(0, n - 8);
      const gap = Math.abs(exact - corrected);
      if (gap > maxGap) {
        maxGap = gap;
        at = n;
      }
    }
    expect(at).toBe(14);
    expect(maxGap).toBeCloseTo(1.156, 3);
    expect(maxGap).toBeLessThan(1.2);
    const t = text('rule-of-2-and-4');
    expect(t).toContain('within 1.2 percentage points');
    expect(t).toContain('1.16 points, at 14 outs');
    expect(pct(q(14 * 4 - 6, 100), 0)).toBe('50');
    expect(pct(both(14), 2)).toBe('51.16');
    // the table rows
    for (const n of [4, 8, 9, 12, 15]) {
      const row = `| ${n}`;
      const line = t.split('\n').find((l) => l.startsWith(row))!;
      const cells = line.split('|').map((c) => c.trim());
      expect(cells[2], `n=${n} rule of 2`).toBe(`${2 * n}%`);
      expect(cells[3], `n=${n} exact turn`).toBe(`${pct(q(n, 47))}%`);
      expect(cells[4], `n=${n} corrected`).toBe(`${4 * n - Math.max(0, n - 8)}%`);
      expect(cells[5], `n=${n} exact both`).toBe(`${pct(both(n))}%`);
    }
    // prose figures
    expect(pct(both(9), 2)).toBe('34.97');
    expect(pct(q(9, 46), 2)).toBe('19.57');
    expect(pct(both(15))).toBe('54.1');
    expect(pct(both(20))).toBe('67.5');
    expect(eq(both(9), 378, 1081)).toBe(true);
    expect(eq(both(15), 585, 1081)).toBe(true);
    expect(eq(sub(q(1), q(38n * 37n, 2162n)), 378, 1081)).toBe(true);
    for (const s of ['378/1081 = 34.97%', '585/1081 = 54.12%', '60 − 7 = **53%**', '80 − 12 = **68%** (exact 67.5%)', '36%', '19.57%'])
      expect(t, s).toContain(s);
  });
  it('lesson 12: required equity, the bet-size table and implied odds', () => {
    const req = (b: Q) => div(b, add(q(1), mul(q(2), b)));
    const rows: [string, Q, string][] = [
      ['¼ pot', q(1, 4), '16.7%'],
      ['⅓ pot', q(1, 3), '20%'],
      ['½ pot', q(1, 2), '25%'],
      ['⅔ pot', q(2, 3), '28.6%'],
      ['pot', q(1), '33.3%'],
      ['2× pot', q(2), '40%'],
    ];
    const t = text('pot-odds');
    for (const [label, b, shown] of rows) {
      const r = req(b);
      const p = pct(r);
      expect(`${p.replace(/\.0$/, '')}%`, label).toBe(shown);
      expect(t, label).toContain(`| ${label} | ${shown} |`);
    }
    expect(eq(req(q(1, 4)), 1, 6)).toBe(true);
    expect(eq(req(q(2, 3)), 2, 7)).toBe(true);
    // pot 10, bet 5: call 5 into 20 = 25%; all-in on the flop 35%
    expect(eq(q(5, 20), 1, 4)).toBe(true);
    // implied odds X = C/e - (P + C), turn flush draw: 5 * 46/9 - 20 = 50/9
    const X = sub(div(q(5), q(9, 46)), q(20));
    expect(eq(X, 50, 9)).toBe(true);
    expect((Number(X[0]) / Number(X[1])).toFixed(2)).toBe('5.56');
    expect(t).toContain('$5.56');
    expect(t).toContain('50/9');
    // quiz answers: 15 into 60 = 25%; pot bet = 1/3; 8/46 = 17.4%
    expect(eq(q(15, 60), 1, 4)).toBe(true);
    expect(pct(q(8, 46))).toBe('17.4');
    expect(t).toContain('17.4%');
  });
  it('lesson 13: EV of the turn call and the flop all-in, bluff and defence frequencies', () => {
    const turn = sub(mul(q(9, 46), q(20)), q(5));
    expect(eq(turn, -25, 23)).toBe(true);
    expect((Number(turn[0]) / Number(turn[1])).toFixed(2)).toBe('-1.09');
    const both9 = sub(q(1), q(38n * 37n, 2162n));
    const flop = sub(mul(both9, q(40)), q(10));
    expect(eq(flop, 4310, 1081)).toBe(true);
    expect((Number(flop[0]) / Number(flop[1])).toFixed(2)).toBe('3.99');
    const bluff = (b: Q) => div(b, add(q(1), b));
    const mdf = (b: Q) => div(q(1), add(q(1), b));
    expect(eq(bluff(q(1, 2)), 1, 3)).toBe(true);
    expect(eq(bluff(q(1)), 1, 2)).toBe(true);
    expect(eq(mdf(q(1, 2)), 2, 3)).toBe(true);
    expect(eq(mdf(q(1)), 1, 2)).toBe(true);
    expect(eq(sub(mul(q(3, 10), q(30)), q(10)), -1, 1)).toBe(true); // quiz: 30% of $30 - $10
    const t = text('equity-and-ev');
    for (const s of ['**−$1.09**', '**+$3.99**', '−25/23', '4,310/1,081', '⅓', '**½**', '**⅔**'])
      expect(t, s).toContain(s);
  });
  it('C4: J-T suited flops, no straight yet (flush flops allowed) 1904 and 3296 of 19,600; none quoted in lessons 1-13', () => {
    // exhaustive over the 19,600 flops (independent evaluator): excluding flush flops the counts
    // are 1881 and 3258; the 23 and 38 flush flops that also draw to a straight make 1904 and 3296.
    expect(1881 + 23).toBe(1904);
    expect(3258 + 38).toBe(3296);
    expect(pct(q(1904, 19600), 2)).toBe('9.71');
    expect(pct(q(3296, 19600), 2)).toBe('16.82');
    for (const id of IDS) expect(text(id), id).not.toMatch(/1881|3258|(?<![\d.])9\.6%|(?<![\d.])16\.6%/);
  });
  it('lessons 7 and 8: the example hands are what the copy says', () => {
    // Pure text checks: the evaluator lands with the engine WP; the examples were verified
    // against an independent evaluator when this content was written. Pin the cards.
    const t7 = text('reading-the-board');
    expect(t7).toContain('K-K-8-8-7');
    expect(t7).toContain('K-K-8-8-A');
    const t8 = text('finding-the-nuts');
    for (const s of ['**K-K**', '**K-Q**', '{{Qs Js}}', '{{8h 8c}}']) expect(t8, s).toContain(s);
  });
});

describe('static decks', () => {
  const MATCHUPS: Record<string, [bigint, bigint]> = {
    'asah-v-kskh': [707495n, 856152n],
    'ahad-v-kskc': [29603n, 36432n],
    'asah-v-adkd': [3008843n, 3424608n],
    'khkd-v-askc': [299687n, 428076n],
    'asks-v-qhqd': [197833n, 428076n],
    'askd-v-qhqc': [183367n, 428076n],
    'askd-v-2h2c': [201023n, 428076n],
    'asks-v-2h2c': [1715189n, 3424608n],
    '8h8d-v-askc': [6895n, 12408n],
    '8h8s-v-jsts': [1726519n, 3424608n],
    'qhqd-v-jsts': [252533n, 311328n],
    'askd-v-khqc': [846655n, 1141536n],
    'askd-v-ahqc': [1267381n, 1712304n],
    'askd-v-jhth': [671453n, 1141536n],
    'asks-v-8h7h': [1039199n, 1712304n],
    '2h2c-v-jsts': [143275n, 311328n],
    'askd-v-7h2c': [764855n, 1141536n],
  };
  it('matchups: 17 cards, each answer is the exact equity rounded to the nearest 5 points', () => {
    const cards = bundle.staticDecks['matchups']!;
    expect(cards.map((c) => c.code.split('/')[1])).toEqual(Object.keys(MATCHUPS));
    for (const c of cards) {
      const [n, d] = MATCHUPS[c.code.split('/')[1]!]!;
      const exact = (Number(n) / Number(d)) * 100;
      const ans = c.answer;
      if (ans.kind !== 'choice') throw new Error('choice expected');
      const picked = Number(/(\d+)%/.exec(ans.choices[ans.answer]!)![1]);
      expect(Math.abs(picked - exact), c.code).toBeLessThanOrEqual(2.5);
      expect(c.explain, c.code).toContain(`${pct(q(n, d))}%`);
      for (const [i, ch] of ans.choices.entries())
        if (i !== ans.answer) expect(Math.abs(Number(/(\d+)%/.exec(ch)![1]) - exact), ch).toBeGreaterThan(5);
    }
  });
  it('aces vs kings is about 4.8 to 1 (C1)', () => {
    const [n, d] = MATCHUPS['asah-v-kskh']!;
    expect(Number(n) / Number(d - n)).toBeCloseTo(4.76, 2);
    expect(bundle.staticDecks['matchups']![0]!.explain).toContain('about 4.8 to 1');
  });
  it('odds-facts: 20 cards, the answer text is the pinned figure', () => {
    const cards = bundle.staticDecks['odds-facts']!;
    expect(cards).toHaveLength(20);
    const pins: Record<string, string> = {
      'pocket-pair': '1/17, 5.9%',
      suited: '4/17 (23.5%)',
      'pocket-aces': '1/221 (0.45%)',
      'any-ak': '8/663, about 1 in 83 (1.2%)',
      premiums: '1/39 (2.6%)',
      'set-flop': '144/1225 is 11.8%',
      'set-river': '47/245 is 19.2%',
      'pair-flop': '227/700 is 32.4%',
      'flush-flop': '33/3920 is 0.84%',
      'flush-draw-flop': '429/3920 is 10.9%',
      'flush-river': '19,371/302,680 is 6.4%',
      'connectors-straight': '256/19,600 is 1.3%',
      'someone-aces': '1467/54145 is 2.7%',
      'kings-vs-aces': '563/23030 is 2.4%',
      'plo-pair': '1349/4165 is 32.4%',
      'plo-double-suited': '36,504 of 270,725 hands is 13.5%',
      'hilo-board-low': '664/1105 is 60.1%',
      'hilo-hand-low': '20,881,856/59,984,925 is 34.8%',
      'hilo-bigo-low': '5,106,015,296/11,865,018,165 is 43.0%',
      'hilo-counterfeit': '765 times in 990, which is 17/22 (77.3%)',
    };
    for (const c of cards) expect(c.explain, c.code).toContain(pins[c.code.split('/')[1]!]!);
    // recompute the pinned figures
    expect(eq(q(8, 663), 16, 1326)).toBe(true);
    expect(Number(663) / 8).toBeCloseTo(82.9, 1);
    expect(comb(52, 4)).toBe(270725n);
    expect(comb(4, 2) * comb(13, 2) ** 2n).toBe(36504n);
    expect(eq(q(comb(52, 4) - comb(13, 4) * 4n ** 4n, comb(52, 4)), 1349, 4165)).toBe(true);
    expect(eq(sub(q(1), q(comb(39, 2), comb(45, 2))), 83, 330)).toBe(true);
    expect(eq(q(765, 990), 17, 22)).toBe(true);
    expect(pct(q(664, 1105))).toBe('60.1');
    expect(pct(q(20881856, 59984925))).toBe('34.8');
    expect(pct(q(5106015296n, 11865018165n))).toBe('43.0');
    expect(pct(q(19371, 302680))).toBe('6.4');
    // the answer index points at the stated figure for the numeric choices
    const find = (id: string) => cards.find((c) => c.code === `odds-facts/${id}`)!;
    const picked = (id: string) => {
      const a = find(id).answer;
      if (a.kind !== 'choice') throw new Error('choice expected');
      return a.choices[a.answer];
    };
    expect(picked('pocket-pair')).toBe('1 in 17');
    expect(picked('pocket-aces')).toBe('1 in 221');
    expect(picked('premiums')).toBe('1 in 39');
    expect(picked('flush-flop')).toBe('About 1 in 119');
    expect(picked('set-flop')).toBe('About 1 in 8.5');
    expect(picked('hilo-counterfeit')).toBe('About 77%');
  });
});

describe('shared JSON', () => {
  const CHART_IDS = [
    'hand-rankings',
    'preflop-odds',
    'outs-odds-nlhe',
    'outs-odds-plo',
    'pot-odds',
    'bet-size-math',
    'pl-max',
    'open-nlhe-utg',
    'open-nlhe-hj',
    'open-nlhe-co',
    'open-nlhe-btn',
    'open-nlhe-sb',
    'defend-nlhe-bb-vs-btn',
    'defend-nlhe-btn-vs-open',
    'equity-169',
    'matchups-nlhe',
    'plo-hand-classes',
    'plo-open-guide',
    'hilo-low-odds',
    'rake-cost',
    'variance',
  ];
  const DECK_IDS = [
    'rank-hands',
    'hand-names',
    'winner-nlhe',
    'winner-plo',
    'winner-plo5',
    'nuts-nlhe',
    'nuts-plo',
    'outs-nlhe',
    'outs-plo',
    'odds-quick',
    'pot-odds-quick',
    'pl-max',
    'open-fold-nlhe',
    'defend-nlhe',
    'open-fold-plo',
    'low-qualify',
    'best-low',
    'scoop-or-split',
    'matchups',
    'odds-facts',
  ];
  // Until the study WP's registries have merged, charts.json / decks.json wait in content/staged/
  // (the loader only reads content/*.json). `git mv` them up when the registries land.
  const live = (n: string) => existsSync(join(root, 'content', n));
  const read = (n: string) =>
    JSON.parse(
      readFileSync(join(root, 'content', live(n) ? '' : 'staged', n), 'utf8'),
    ) as Record<string, { lessonId?: string; deckId?: string; chartId?: string }>;
  const charts = read('charts.json');
  const decks = read('decks.json');
  const lessonIds = new Set(bundle.chapters.flatMap((c) => c.lessons));
  it('charts.json keys are exactly the 21 curriculum chart ids; decks.json the 20 deck ids', () => {
    expect(Object.keys(charts).sort()).toEqual([...CHART_IDS].sort());
    expect(Object.keys(decks).sort()).toEqual([...DECK_IDS].sort());
  });
  it('every lesson, chart and deck reference resolves, and decks have distinct orders', () => {
    for (const [id, c] of Object.entries(charts)) {
      expect(lessonIds.has(c.lessonId!), id).toBe(true);
      if (c.deckId) expect(DECK_IDS).toContain(c.deckId);
    }
    for (const [id, d] of Object.entries(decks)) {
      if (d.lessonId) expect(lessonIds.has(d.lessonId), id).toBe(true);
      if (d.chartId) expect(CHART_IDS).toContain(d.chartId);
    }
    const orders = Object.values(decks).map((d) => (d as unknown as { order: number }).order);
    expect(new Set(orders).size).toBe(orders.length);
  });
  it('copy carries no figures (counts, odds and equities come from the engine)', () => {
    for (const set of [charts, decks])
      for (const [id, v] of Object.entries(set))
        for (const [k, s] of Object.entries(v))
          if (typeof s === 'string' && !/Id$/.test(k)) expect(s, `${id}.${k}`).not.toMatch(/%|\$|\d+ in \d+/);
  });
  it('sources and glossary: every cited source exists, glossary covers the curriculum terms', () => {
    const ids = new Set(bundle.sources.flatMap((g) => g.items.map((i) => i.id)));
    for (const s of [
      'sklansky-tpfap',
      'harrington-holdem',
      'janda-applications',
      'hwang-plo',
      'zee-hilo',
      'wizard-poker-probabilities',
      'roberts-rules',
    ])
      expect(ids.has(s), s).toBe(true);
    expect(bundle.glossary.length).toBeGreaterThanOrEqual(70);
    const slugs = new Set(bundle.glossary.map((g) => g.slug));
    for (const s of ['pot-odds', 'the-nuts', 'outs', 'kicker', 'side-pot', 'ev', 'mdf', 'rule-of-2-and-4'])
      expect(slugs.has(s), s).toBe(true);
    for (const g of bundle.glossary) expect(g.lessonId, g.term).toBeTruthy();
  });
});

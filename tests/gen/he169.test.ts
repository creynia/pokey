// GEN_TABLES=1 npm run gen:tables: regenerates src/sim/math/tables/he169.ts from scratch and checks
// it against the checked-in table (GEN_WRITE=1 also rewrites the file). Board-major algorithm
// (simulator.md 3.3): for each suit-canonical board (134,459, weighted by orbit size) evaluate all
// C(47,2) = 1081 two-card holdings once, sort, and derive each holding's win/tie/loss counts against
// every other non-overlapping holding by rank counting with a per-card correction. A couple of
// minutes of CPU, so it never runs in the default suite.
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { evalMasks } from '../../src/sim/engine/eval/high';
import { classIdOf, classSize } from '../../src/sim/math/combos';
import { HE169, HE169_N } from '../../src/sim/math/tables/he169';

const PERMS: number[][] = (() => {
  const out: number[][] = [];
  const rec = (cur: number[], rest: number[]) => {
    if (rest.length === 0) out.push(cur);
    else
      rest.forEach((x, i) =>
        rec(
          [...cur, x],
          rest.filter((_, j) => j !== i),
        ),
      );
  };
  rec([], [0, 1, 2, 3]);
  return out;
})();

/** Orbit size of a sorted board under suit permutations if it is the canonical (smallest) image, else 0. */
function orbitIfCanonical(board: number[]): number {
  const key = (b: number[]) => [...b].sort((x, y) => x - y).join(',');
  const mine = key(board);
  const images = new Set<string>();
  for (const p of PERMS) {
    const k = key(board.map((c) => (c & ~3) | p[c & 3]!));
    if (k < mine) return 0;
    images.add(k);
  }
  return images.size;
}

function generate(): { W: Float64Array; T: Float64Array; L: Float64Array } {
  const W = new Float64Array(169);
  const T = new Float64Array(169);
  const L = new Float64Array(169);
  const vals = new Int32Array(1081);
  const ha = new Uint8Array(1081);
  const hb = new Uint8Array(1081);
  const sorted = new Int32Array(1081);
  const perCard: Int32Array[] = Array.from({ length: 52 }, () => new Int32Array(46));
  const fill = new Uint8Array(52);
  const lower = (arr: Int32Array, n: number, x: number): number => {
    let lo = 0;
    let hi = n;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (arr[m]! < x) lo = m + 1;
      else hi = m;
    }
    return lo;
  };
  const upper = (arr: Int32Array, n: number, x: number): number => {
    let lo = 0;
    let hi = n;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (arr[m]! <= x) lo = m + 1;
      else hi = m;
    }
    return lo;
  };
  let weightSum = 0;
  const board = [0, 0, 0, 0, 0];
  for (let a = 0; a < 48; a++)
    for (let b = a + 1; b < 49; b++)
      for (let c = b + 1; c < 50; c++)
        for (let d = c + 1; d < 51; d++)
          for (let e = d + 1; e < 52; e++) {
            board[0] = a;
            board[1] = b;
            board[2] = c;
            board[3] = d;
            board[4] = e;
            const w = orbitIfCanonical(board);
            if (w === 0) continue;
            weightSum += w;
            const s = [0, 0, 0, 0];
            for (const x of board) s[x & 3]! |= 1 << (x >> 2);
            const onBoard = new Set(board);
            let n = 0;
            const free: number[] = [];
            for (let x = 0; x < 52; x++) if (!onBoard.has(x)) free.push(x);
            fill.fill(0);
            for (let i = 0; i < 47; i++)
              for (let j = i + 1; j < 47; j++) {
                const x = free[i]!;
                const y = free[j]!;
                const t = [s[0]!, s[1]!, s[2]!, s[3]!];
                t[x & 3]! |= 1 << (x >> 2);
                t[y & 3]! |= 1 << (y >> 2);
                vals[n] = evalMasks(t[0]!, t[1]!, t[2]!, t[3]!);
                ha[n] = x;
                hb[n] = y;
                n++;
              }
            sorted.set(vals);
            sorted.sort();
            // per-card sorted values
            for (let k = 0; k < n; k++) {
              for (const x of [ha[k]!, hb[k]!]) perCard[x]![fill[x]!++] = vals[k]!;
            }
            for (const x of free) perCard[x]!.subarray(0, 46).sort();
            for (let k = 0; k < n; k++) {
              const v = vals[k]!;
              const x = ha[k]!;
              const y = hb[k]!;
              const lessAll = lower(sorted, 1081, v);
              const eqAll = upper(sorted, 1081, v) - lessAll;
              const lessX = lower(perCard[x]!, 46, v);
              const eqX = upper(perCard[x]!, 46, v) - lessX;
              const lessY = lower(perCard[y]!, 46, v);
              const eqY = upper(perCard[y]!, 46, v) - lessY;
              const win = lessAll - lessX - lessY;
              const tie = eqAll - eqX - eqY + 1;
              const loss = 990 - win - tie;
              const id = classIdOf(x, y);
              W[id]! += w * win;
              T[id]! += w * tie;
              L[id]! += w * loss;
            }
          }
  expect(weightSum).toBe(2598960);
  return { W, T, L };
}

describe.skipIf(!process.env.GEN_TABLES)('he169 generator', () => {
  it('reproduces the checked-in table', { timeout: 3_600_000 }, () => {
    const { W, T, L } = generate();
    const rows: [number, number, number][] = [];
    for (let id = 0; id < 169; id++) {
      const size = classSize(id);
      for (const arr of [W, T, L]) expect(arr[id]! % size).toBe(0);
      rows.push([W[id]! / size, T[id]! / size, L[id]! / size]);
      expect(rows[id]![0] + rows[id]![1] + rows[id]![2]).toBe(HE169_N);
    }
    if (process.env.GEN_WRITE) {
      let out = `// GENERATED by tests/gen/he169.test.ts (GEN_TABLES=1 GEN_WRITE=1 npm run gen:tables). Do not edit.
// Each of the 169 Hold'em classes (grid order, see ../combos.ts) vs one random hand: exact
// [win, tie, loss] counts over all 2,097,572,400 (opponent combo, board) pairs of one specific
// hand of the class. Equity = (2W + T) / 2N.
export const HE169_N = ${HE169_N};
export const HE169: readonly (readonly [number, number, number])[] = [\n`;
      for (const r of rows) out += `  [${r.join(',')}],\n`;
      out += '];\n';
      writeFileSync(new URL('../../src/sim/math/tables/he169.ts', import.meta.url), out);
    }
    expect(rows).toEqual(HE169.map((r) => [...r]));
  });
});

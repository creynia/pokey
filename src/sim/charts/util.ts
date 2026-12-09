import { frac, toFixed, toNumber } from '../math/fraction';
import type { Fraction } from '../math/types';
import type { ChartCell } from './types';

export const choose = (n: number, k: number): bigint => {
  if (k < 0 || k > n) return 0n;
  let r = 1n;
  for (let i = 1; i <= k; i++) r = (r * BigInt(n - k + i)) / BigInt(i);
  return r;
};

export const F = (num: bigint | number, den: bigint | number = 1): Fraction => frac(num, den);

/** Percent text: 2 decimals from 1%, else 3 significant digits ("0.0311%"). */
export function pctText(f: Fraction): string {
  const p = toNumber(f) * 100;
  if (p === 0) return '0%';
  if (Math.abs(p) >= 1) return `${toFixed(frac(f.num * 100n, f.den), 2)}%`;
  const digits = Math.min(6, Math.max(2, 2 - Math.floor(Math.log10(Math.abs(p))) + 1));
  return `${toFixed(frac(f.num * 100n, f.den), digits)}%`;
}

/** "1 in 17" (rounded to whole numbers from 20, one decimal below). */
export function oneInText(f: Fraction): string {
  if (f.num === 0n) return 'never';
  const n = toNumber(frac(f.den, f.num));
  if (n >= 20) return `1 in ${Math.round(n).toLocaleString('en-US')}`;
  return `1 in ${n.toFixed(1).replace(/\.0$/, '')}`;
}

export const ratioText = (f: Fraction): string =>
  f.den === 1n ? f.num.toString() : `${f.num}/${f.den}`;

export const cell = (text: string, extra: Omit<ChartCell, 'text'> = {}): ChartCell => ({
  text,
  ...extra,
});
export const numCell = (n: number | bigint, extra: Omit<ChartCell, 'text'> = {}): ChartCell => ({
  text: n.toLocaleString('en-US'),
  value: Number(n),
  ...extra,
});
export const pctCell = (f: Fraction, extra: Omit<ChartCell, 'text'> = {}): ChartCell => ({
  text: pctText(f),
  value: toNumber(f) * 100,
  ...extra,
});

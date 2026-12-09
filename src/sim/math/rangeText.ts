// Range notation (simulator.md section 3.1): `22+, A2s+, KTs+, ATo+, KQo, A5s:0.5`.
// Pairs (`77`, `77+`, `22-99`), suited / offsuit (`AKs`, `A2s+`, `A6s-ATs`), both suits (`AK`),
// an optional `:weight` in [0, 1]. Later tokens override earlier ones on the same class.
import type { Card } from '../engine/types';
import {
  COMBO_CARDS,
  COMBO_CLASS,
  NUM_CLASSES,
  NUM_COMBOS,
  classId,
  classLabel,
  classSize,
} from './combos';

const RANKS = '23456789TJQKA';

function rankIndex(ch: string, token: string): number {
  const r = RANKS.indexOf(ch);
  if (r < 0) throw new Error(`Bad range token "${token}"`);
  return r;
}

type Kind = 's' | 'o' | 'b';

function setClass(w: Float64Array, hi: number, lo: number, kind: Kind, weight: number): void {
  if (hi === lo) {
    w[classId(hi, lo, false)] = weight;
    return;
  }
  if (kind !== 'o') w[classId(hi, lo, true)] = weight;
  if (kind !== 's') w[classId(hi, lo, false)] = weight;
}

/** 169 class weights (grid order, see combos.ts) from range text. Throws on malformed input. */
export function parseRange(text: string): Float64Array {
  const w = new Float64Array(NUM_CLASSES);
  const tokens = text
    .split(/[,;\s]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  for (const raw of tokens) {
    let body = raw;
    let weight = 1;
    const colon = raw.indexOf(':');
    if (colon >= 0) {
      body = raw.slice(0, colon);
      weight = Number(raw.slice(colon + 1));
      if (!Number.isFinite(weight) || weight < 0 || weight > 1) {
        throw new Error(`Bad range weight in "${raw}"`);
      }
    }
    const m = /^([2-9TJQKA])([2-9TJQKA])([so]?)(\+|-([2-9TJQKA])([2-9TJQKA])([so]?))?$/.exec(body);
    if (!m) throw new Error(`Bad range token "${raw}"`);
    const hi = rankIndex(m[1]!, raw);
    const lo = rankIndex(m[2]!, raw);
    const kind: Kind = (m[3] as Kind) || 'b';
    const span = m[4];
    if (hi === lo) {
      if (kind !== 'b') throw new Error(`Pair with suit marker in "${raw}"`);
      if (span === undefined) {
        setClass(w, hi, hi, 'b', weight);
      } else if (span === '+') {
        for (let r = hi; r <= 12; r++) setClass(w, r, r, 'b', weight);
      } else {
        const h2 = rankIndex(m[5]!, raw);
        const l2 = rankIndex(m[6]!, raw);
        if (h2 !== l2) throw new Error(`Bad pair span "${raw}"`);
        for (let r = Math.min(hi, h2); r <= Math.max(hi, h2); r++) setClass(w, r, r, 'b', weight);
      }
      continue;
    }
    if (hi < lo) throw new Error(`Write the higher card first in "${raw}"`);
    if (span === undefined) {
      setClass(w, hi, lo, kind, weight);
    } else if (span === '+') {
      for (let r = lo; r < hi; r++) setClass(w, hi, r, kind, weight);
    } else {
      const h2 = rankIndex(m[5]!, raw);
      const l2 = rankIndex(m[6]!, raw);
      const k2 = (m[7] as Kind) || 'b';
      if (h2 !== hi || k2 !== kind)
        throw new Error(`Span must keep the first card and suit in "${raw}"`);
      for (let r = Math.min(lo, l2); r <= Math.max(lo, l2); r++) {
        if (r < hi) setClass(w, hi, r, kind, weight);
      }
    }
  }
  return w;
}

/** 1326 combo weights from 169 class weights (every suit combo of a class gets its weight). */
export function classesToCombos(classes: Float64Array): Float64Array {
  const out = new Float64Array(NUM_COMBOS);
  for (let i = 0; i < NUM_COMBOS; i++) out[i] = classes[COMBO_CLASS[i]!]!;
  return out;
}

/** Range text -> 1326 combo weights. */
export function rangeToCombos(text: string): Float64Array {
  return classesToCombos(parseRange(text));
}

/** Weighted combo count of a class-weight array (6 / 4 / 12 per class), no card removal. */
export function comboCount(classes: Float64Array): number {
  let n = 0;
  for (let id = 0; id < NUM_CLASSES; id++) n += classes[id]! * classSize(id);
  return n;
}

/** Share of all 1326 starting hands. */
export function rangePercent(classes: Float64Array): number {
  return (100 * comboCount(classes)) / NUM_COMBOS;
}

/** Zeroes combos that touch any dead card (in place) and returns the array. */
export function removeCards(weights: Float64Array, dead: readonly Card[]): Float64Array {
  if (dead.length === 0) return weights;
  const mask = new Uint8Array(52);
  for (const c of dead) mask[c] = 1;
  for (let i = 0; i < NUM_COMBOS; i++) {
    const [a, b] = COMBO_CARDS[i]!;
    if (mask[a]! || mask[b]!) weights[i] = 0;
  }
  return weights;
}

/**
 * Canonical text of class weights: weight-1 classes grouped as pairs / suited / offsuit spans,
 * then partial weights as `AA:0.5`. Round-trips through `parseRange`.
 */
export function formatRange(classes: Float64Array): string {
  const parts: string[] = [];
  const at = (hi: number, lo: number, suited: boolean) => classes[classId(hi, lo, suited)]!;
  // pairs
  let r = 12;
  while (r >= 0) {
    if (at(r, r, false) !== 1) {
      r--;
      continue;
    }
    let s = r;
    while (s - 1 >= 0 && at(s - 1, s - 1, false) === 1) s--;
    const top = RANKS[r]!;
    const bot = RANKS[s]!;
    if (r === s) parts.push(top + top);
    else if (r === 12) parts.push(`${bot}${bot}+`);
    else parts.push(`${top}${top}-${bot}${bot}`);
    r = s - 1;
  }
  for (const suited of [true, false]) {
    for (let hi = 12; hi >= 1; hi--) {
      let lo = hi - 1;
      while (lo >= 0) {
        if (at(hi, lo, suited) !== 1) {
          lo--;
          continue;
        }
        let e = lo;
        while (e - 1 >= 0 && at(hi, e - 1, suited) === 1) e--;
        const sfx = suited ? 's' : 'o';
        const h = RANKS[hi]!;
        if (lo === e) parts.push(`${h}${RANKS[lo]}${sfx}`);
        else if (lo === hi - 1) parts.push(`${h}${RANKS[e]}${sfx}+`);
        else parts.push(`${h}${RANKS[lo]}${sfx}-${h}${RANKS[e]}${sfx}`);
        lo = e - 1;
      }
    }
  }
  for (let id = 0; id < NUM_CLASSES; id++) {
    const v = classes[id]!;
    if (v > 0 && v < 1) parts.push(`${classLabel(id)}:${v}`);
  }
  return parts.join(', ');
}

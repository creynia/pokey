// Range text for the teaching charts: the standard notation "22+, A2s+, K9o+, A6s-ATs".
// Class labels are 'AA', 'AKs', 'AKo' (higher rank first). Combos: pair 6, suited 4, offsuit 12.
// TODO(math): range text + parser live in src/sim/math (R15) once that WP lands; swap then.
export const RANK_ORDER = 'AKQJT98765432';

export type HandClass = string;

const idx = (r: string): number => RANK_ORDER.indexOf(r);

export function classCombos(label: HandClass): number {
  if (label.length === 2) return 6;
  return label.endsWith('s') ? 4 : 12;
}

/** Label for grid row r, column c (0 = ace): pairs on the diagonal, suited above, offsuit below. */
export function gridLabel(r: number, c: number): HandClass {
  const a = RANK_ORDER[r]!;
  const b = RANK_ORDER[c]!;
  if (r === c) return a + b;
  return r < c ? `${a}${b}s` : `${b}${a}o`;
}

export const ALL_CLASSES: readonly HandClass[] = Array.from({ length: 169 }, (_, i) =>
  gridLabel(Math.floor(i / 13), i % 13),
);

/** Expands range text into a set of class labels. Throws on text it does not understand. */
export function parseRange(text: string): Set<HandClass> {
  const out = new Set<HandClass>();
  for (const raw of text.split(',')) {
    const tok = raw.trim().replace(/[–—]/g, '-');
    if (!tok) continue;
    const m = /^([AKQJT2-9])([AKQJT2-9])([so]?)(\+|-([AKQJT2-9])([AKQJT2-9])([so]?))?$/.exec(tok);
    if (!m) throw new Error(`Bad range token "${tok}"`);
    const [, r1 = '', r2 = '', kind = '', tail = '', e1 = '', e2 = ''] = m;
    if (r1 === r2) {
      if (kind) throw new Error(`Bad pair token "${tok}"`);
      const lo = idx(r1);
      const [from, to] =
        tail === '+' ? [0, lo] : tail ? [idx(e1), lo].sort((x, y) => x - y) : [lo, lo];
      for (let i = from!; i <= to!; i++) out.add(RANK_ORDER[i]! + RANK_ORDER[i]!);
      continue;
    }
    if (!kind) throw new Error(`Missing s/o in "${tok}"`);
    const top = Math.min(idx(r1), idx(r2));
    const low = Math.max(idx(r1), idx(r2));
    const add = (l: number) => out.add(`${RANK_ORDER[top]}${RANK_ORDER[l]}${kind}`);
    if (tail === '+') {
      for (let l = low; l > top; l--) add(l);
    } else if (tail) {
      if (e1 !== RANK_ORDER[top]) throw new Error(`Span must share the top card: "${tok}"`);
      const [a, b] = [low, idx(e2)].sort((x, y) => x - y);
      for (let l = a!; l <= b!; l++) add(l);
    } else add(low);
  }
  return out;
}

export function rangeCombos(set: ReadonlySet<HandClass>): number {
  let n = 0;
  for (const c of set) n += classCombos(c);
  return n;
}

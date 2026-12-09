// Shared machinery for the generated decks (architecture 4.5, curriculum 7, decisions R18).
// A deck is a list of TEMPLATES (the Leitner unit); every review deals a fresh instance of one.
// Answers always come from the engine's evaluators or the math/charts modules, never by hand.
import { cardCode, parseCard } from '../../engine/cards';
import { nextU32, randBelow, seedRng } from '../../engine/rng';
import type { Card, GameId, RngState } from '../../engine/types';
import type { DeckGenerator, DeckId, FlashCard, FlashCode } from '../types';

export function hashStr(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** A small stateful wrapper over the engine's seeded rng. */
export class R {
  private s: RngState;
  constructor(seed: number) {
    this.s = seedRng(seed | 0);
  }
  int(n: number): number {
    const [v, s] = randBelow(this.s, n);
    this.s = s;
    return v;
  }
  /** inclusive range */
  range(lo: number, hi: number): number {
    return lo + this.int(hi - lo + 1);
  }
  chance(p: number): boolean {
    return this.int(1_000_000) < p * 1_000_000;
  }
  pick<T>(xs: readonly T[]): T {
    return xs[this.int(xs.length)]!;
  }
  shuffle<T>(xs: readonly T[]): T[] {
    const out = [...xs];
    for (let i = out.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      [out[i], out[j]] = [out[j]!, out[i]!];
    }
    return out;
  }
  u32(): number {
    const [v, s] = nextU32(this.s);
    this.s = s;
    return v;
  }
  /** `n` distinct cards not in `dead`. */
  deal(n: number, dead: readonly Card[] = []): Card[] {
    const taken = new Set(dead);
    const out: Card[] = [];
    while (out.length < n) {
      const c = this.int(52);
      if (!taken.has(c)) {
        taken.add(c);
        out.push(c);
      }
    }
    return out;
  }
}

export type Made = Omit<FlashCard, 'code' | 'deckId'>;
export interface Template {
  /** unique within the deck; may contain '/' (e.g. `BTN/offsuit-king`) */
  id: string;
  /** Builds one instance, or null to retry with the next random draw (rejection sampling). */
  make(r: R): Made | null;
}
export interface TemplateDeck extends DeckGenerator {
  /** Every template code in the order new ones are introduced. */
  templates: FlashCode[];
}

const MAX_TRIES = 4000;

export function makeDeck(id: DeckId, games: GameId[], templates: Template[]): TemplateDeck {
  const codes = templates.map((t) => `${id}/${t.id}`);
  const byCode = new Map(codes.map((c, i) => [c, templates[i]!]));
  return {
    id,
    games,
    templates: codes,
    sample(seed, n) {
      const r = new R(seed ^ hashStr(id));
      return r.shuffle(codes).slice(0, Math.max(0, Math.min(n, codes.length)));
    },
    card(code, instance = 0) {
      const t = byCode.get(code);
      if (!t) throw new Error(`Bad ${id} code "${code}"`);
      for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
        const r = new R(
          hashStr(code) ^ Math.imul(instance | 0, 0x9e3779b1) ^ Math.imul(attempt, 0x85ebca6b),
        );
        const made = t.make(r);
        if (made) return { code, deckId: id, ...made };
      }
      throw new Error(`Could not build a card for ${code}`);
    },
  };
}

// ---------- card text ----------
export const codesOf = (cards: readonly Card[]): string => cards.map(cardCode).join(' ');
/** `{{As Kd}}` inline-card token. */
export const tok = (cards: readonly Card[]): string => `{{${codesOf(cards)}}}`;
export { cardCode, parseCard };
export const rankOf = (c: Card): number => c >> 2;
export const suitOf = (c: Card): number => c & 3;
export const RANK_NAMES = [
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'jack',
  'queen',
  'king',
  'ace',
];
export const RANK_PLURAL = [
  'twos',
  'threes',
  'fours',
  'fives',
  'sixes',
  'sevens',
  'eights',
  'nines',
  'tens',
  'jacks',
  'queens',
  'kings',
  'aces',
];
export const rankChar = (r: number): string => '23456789TJQKA'[r]!;
export const makeCard = (rank: number, suit: number): Card => rank * 4 + suit;

/** A choice card: correct answer plus wrong ones, shuffled. */
export function choose(
  r: R,
  correct: string,
  wrong: readonly string[],
): { choices: string[]; answer: number } {
  const uniq = [...new Set(wrong)].filter((w) => w !== correct);
  const all = r.shuffle([correct, ...uniq]);
  return { choices: all, answer: all.indexOf(correct) };
}

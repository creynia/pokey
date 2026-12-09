// ===== src/sim/flash/types.ts — FROZEN (architecture.md §4.5; decisions.md R7, R18). =====
// Changes go through main. Deck ids come from curriculum.md.
import type { GameId } from '../engine/types';

export type DeckId = string;
/**
 * R7: the flashcard code type (the engine keeps `CardCode` for 'As'). R18: `<deck>/<template>` for
 * generated decks (scheduled per template, a fresh instance each review); a static deck's card
 * id is `<deck>/<id>`. Deterministic: `card(code, instance)` always yields the same card.
 */
export type FlashCode = string;

export type FlashPrompt = {
  /** plain text with {{As Kd}} inline-card tokens */
  text: string;
  game?: GameId;
  /** one or more hands, e.g. ['As Ks Qd 2c', 'Jh Th 9s 8s'] */
  hole?: string[];
  board?: string;
  /** preflop decks: 'UTG' | 'HJ' | 'CO' | 'BTN' | 'SB' | 'BB' */
  position?: string;
};
export type FlashAnswer =
  | { kind: 'choice'; choices: string[]; answer: number } // which hand wins, open or fold
  | { kind: 'multi'; choices: string[]; answers: number[] } // split pots: every winner
  | { kind: 'order'; items: string[]; order: number[] } // rank these hands
  | { kind: 'number'; answer: number; tolerance?: number; unit?: string } // count the outs
  | { kind: 'reveal'; back: string }; // self-graded (Again / Got it)
export interface FlashCard {
  code: FlashCode;
  deckId: DeckId;
  prompt: FlashPrompt;
  answer: FlashAnswer;
  /** shown after answering; inline cards allowed */
  explain: string;
}
export interface DeckGenerator {
  id: DeckId;
  games: GameId[];
  /** `n` fresh codes, deterministic for a seed; never repeats a code in one call. */
  sample(seed: number, n: number): FlashCode[];
  /**
   * Builds the card for a code. A template code yields a fresh instance per `instance` (a seed
   * the study screen draws per review); static decks ignore it. Throws on an invalid code.
   */
  card(code: FlashCode, instance?: number): FlashCard;
}

/** R18: Leitner, 5 boxes. Days until due after landing in box b (1-based) is INTERVALS[b - 1]. */
export type Box = 1 | 2 | 3 | 4 | 5;
export const SRS_INTERVALS_DAYS: readonly [0, 1, 3, 7, 21] = [0, 1, 3, 7, 21];
/** "Mastered" = box >= 4 (R18). */
export const MASTERED_BOX: Box = 4;

export interface SrsItem {
  box: Box;
  /** local day number (days since 1970-01-01 in the device's time zone) */
  due: number;
  seen: number;
  lapses: number;
  /** day number of the last answer */
  last: number;
}
export interface DeckState {
  /** part of "Study all due" */
  include: boolean;
  /** default 10 */
  newPerDay: number;
  items: Record<FlashCode, SrsItem>;
}
export interface FlashState {
  decks: Record<DeckId, DeckState>;
  today: { day: number; newShown: Record<DeckId, number>; reviewed: number };
  streak: { current: number; best: number; lastDay: number };
}

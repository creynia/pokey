// WP0 stubs with the real signatures (architecture.md §4.5); the study WP implements them.
import { todo } from '../engine/todo';
import type { DeckId, FlashCode, FlashState, SrsItem } from './types';

/** `today` is injected (a local day number) so tests never touch the clock. */
export function gradeItem(_item: SrsItem | undefined, _correct: boolean, _today: number): SrsItem {
  return todo('study', 'gradeItem');
}
export interface SessionPlan {
  cards: { deckId: DeckId; code: FlashCode; isNew: boolean }[];
}
export function buildSession(
  _state: FlashState,
  _today: number,
  _opts: { size: number; deck?: DeckId; seed: number },
): SessionPlan {
  return todo('study', 'buildSession');
}

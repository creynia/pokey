import { getDeckGenerator, DECK_GENERATORS } from './registry';
import type { TemplateDeck } from './decks/kit';
import type { DeckSource } from './srs';
import { isPlaceholderDeck, staticSource } from './srs';
import type { DeckId, FlashCard, FlashCode } from './types';

/** Every template of a generated deck, in the order new ones are introduced. */
export function templatesOf(id: DeckId): FlashCode[] {
  const g = getDeckGenerator(id);
  if (!g) return [];
  return 'templates' in g ? (g as TemplateDeck).templates : g.sample(0, 100_000);
}

/** The deck sources the scheduler needs: generated decks plus the compiled static decks. */
export function deckSources(staticDecks: Record<DeckId, readonly FlashCard[]> = {}): DeckSource[] {
  return [
    ...DECK_GENERATORS.map((g) => ({ id: g.id, codes: () => templatesOf(g.id) })),
    ...Object.entries(staticDecks).map(([id, cards]) => staticSource(id, cards)),
  ].filter((d) => !isPlaceholderDeck(d.id));
}

/**
 * The card for a scheduled code. Generated decks deal a fresh instance (`instance` is a seed the
 * screen draws per review); static decks look the card up by code.
 */
export function resolveCard(
  deckId: DeckId,
  code: FlashCode,
  instance: number,
  staticDecks: Record<DeckId, readonly FlashCard[]> = {},
): FlashCard | undefined {
  const gen = getDeckGenerator(deckId);
  if (gen) return gen.card(code, instance);
  return staticDecks[deckId]?.find((c) => c.code === code);
}

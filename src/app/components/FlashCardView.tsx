import type { FlashCard } from '../../sim/flash/types';

/** WP0 placeholder for the flashcard renderer (the study WP replaces it). */
export function FlashCardView({ card }: { card: FlashCard }) {
  return (
    <div class="flash-card card" data-testid="flash-card" data-code={card.code}>
      <p>{card.prompt.text}</p>
    </div>
  );
}

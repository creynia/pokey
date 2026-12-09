import type { DeckBlockData } from '../../content/types';
import { useContent } from '../context';
import { Link } from './Link';

/** A lesson's ```deck block: a "Practise" card linking to the study session (WP0: link only). */
export function DeckBlock({ deck }: { deck: DeckBlockData }) {
  const copy = useContent().decks[deck.id];
  return (
    <section class="card practise deck-block" aria-label="Practise" data-testid="deck-block">
      <h2>Practise</h2>
      <Link to={`/practice/cards/study?deck=${deck.id}`} class="practise-link">
        {copy?.title ?? deck.id}
      </Link>
    </section>
  );
}

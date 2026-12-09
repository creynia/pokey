import { GENERATED_DECK_IDS } from '../../sim/flash';
import { Link } from '../components/Link';
import { PracticeTabs } from '../components/PracticeTabs';

/** `#/practice/cards`: WP0 placeholder (the study WP lists decks with due and new counts). */
export function Cards() {
  return (
    <div class="page">
      <PracticeTabs active="cards" />
      <h1>Flashcards</h1>
      <p class="muted">Spaced-repetition decks are coming soon.</p>
      <Link to="/practice/cards/study" class="btn">
        Study all due
      </Link>
      <ul class="plain-list">
        {GENERATED_DECK_IDS.map((id) => (
          <li key={id}>
            <Link to={`/practice/cards/${id}`} class="card tile">
              {id}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

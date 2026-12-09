import { getDeckGenerator } from '../../sim/flash';
import { Link } from '../components/Link';
import { PracticeTabs } from '../components/PracticeTabs';
import { NotFound } from './NotFound';

/** `#/practice/cards/:deckId`: WP0 placeholder for the deck detail screen. */
export function DeckScreen({ id }: { id: string }) {
  if (!getDeckGenerator(id)) return <NotFound what="That deck" />;
  return (
    <div class="page">
      <PracticeTabs active="cards" />
      <h1>{id}</h1>
      <Link to={`/practice/cards/study?deck=${id}`} class="btn">
        Study now
      </Link>
    </div>
  );
}

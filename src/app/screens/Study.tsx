import { Link } from '../components/Link';

/**
 * `#/practice/cards/study` (`?deck=<id>` or all due): WP0 placeholder. The real session shows an
 * "End" button instead of the Practice sub-tabs and leaves the whole height to the card.
 */
export function Study({ query }: { query: URLSearchParams }) {
  return (
    <div class="page" data-deck={query.get('deck') ?? 'all'}>
      <h1>Study</h1>
      <Link to="/practice/cards" class="btn btn-ghost">
        {'✕'} End
      </Link>
    </div>
  );
}

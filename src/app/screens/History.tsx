import { Link } from '../components/Link';

/** `#/play/history`: WP0 placeholder for the last-50-hands list. */
export function History() {
  return (
    <div class="page">
      <Link to="/play" class="back">
        {'←'} Table
      </Link>
      <h1>Hand history</h1>
      <p class="muted">Your last 50 hands will appear here.</p>
    </div>
  );
}

import { Link } from '../components/Link';

/** `#/play/history/:handId` (`${seed}-${handNo}`, R10): WP0 placeholder for the replay. */
export function HandReplayScreen({ id }: { id: string }) {
  return (
    <div class="page" data-hand={id}>
      <Link to="/play/history" class="back">
        {'←'} Hand history
      </Link>
      <h1>Hand replay</h1>
    </div>
  );
}

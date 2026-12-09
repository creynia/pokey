import { HandReplay } from '../../sim';
import { useStore } from '../context';
import { Link } from '../components/Link';
import { getEvClient } from '../evClient';
import { appSimHost } from '../simHost';

/** `#/play/history/:handId` (`${seed}-${handNo}`, R10), also `#/play?hand=<id>`. */
export function HandReplayScreen({ id, back = '/play/history' }: { id: string; back?: string }) {
  const store = useStore();
  const item = appSimHost(store, undefined)
    .history()
    .find((h) => h.id === id);
  return (
    <div class="page page-wide" data-hand={id}>
      <Link to={back} class="back">
        {'←'} {back === '/play' ? 'Table' : 'Hand history'}
      </Link>
      <h1>Hand replay</h1>
      {item ? (
        <HandReplay
          record={item.record}
          ev={getEvClient()}
          fourColor={store.settings.fourColorDeck}
        />
      ) : (
        <p class="muted" data-testid="replay-missing">
          This hand is no longer stored. Only your last 50 hands are kept.
        </p>
      )}
    </div>
  );
}

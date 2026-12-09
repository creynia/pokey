import { useEffect, useState } from 'preact/hooks';
import type { ComponentType } from 'preact';
import { Link } from '../components/Link';

/**
 * `#/play`: a light shell that paints the table frame and the Deal button first. The simulator
 * (engine, bots, controller, worker host) loads right after that first paint, or at once on
 * Deal; nothing from storage (history, the saved table) is read until it has. `?hand=<id>` shows
 * the replay instead.
 */
type TableProps = { query: URLSearchParams; autoDeal?: boolean };
let loaded: ComponentType<TableProps> | undefined;
let loading: Promise<ComponentType<TableProps>> | undefined;
function loadTable(): Promise<ComponentType<TableProps>> {
  loading ??= import('./PlayTable').then(
    (m) => (loaded = m.PlayTable),
    (err: unknown) => {
      loading = undefined;
      throw err;
    },
  );
  return loading;
}

export function Play({ query }: { query: URLSearchParams }) {
  const hand = query.get('hand');
  const [Table, setTable] = useState<ComponentType<TableProps> | undefined>(() => loaded);
  const [dealt, setDealt] = useState(false);
  const [failed, setFailed] = useState(false);
  const [Replay, setReplay] = useState<ComponentType<{ id: string; back?: string }> | undefined>();

  useEffect(() => {
    if (hand) {
      void import('./HandReplayScreen').then((m) => setReplay(() => m.HandReplayScreen));
      return;
    }
    if (Table) return;
    // After the first paint: a timeout lets the shell render before the simulator chunk starts.
    const t = setTimeout(() => {
      loadTable().then(
        (c) => setTable(() => c),
        () => setFailed(true),
      );
    }, 0);
    return () => clearTimeout(t);
  }, [hand, Table]);

  if (hand) return Replay ? <Replay id={hand} back="/play" /> : <div class="page" />;
  return (
    <div class="page page-wide page-play">
      <h1 class="sr">Table</h1>
      {Table ? (
        <Table query={query} autoDeal={dealt} />
      ) : (
        <div class="play-shell" data-testid="play-shell">
          <p class="play-shell-status" role="status">
            {failed
              ? 'The table could not load. Check your connection and retry.'
              : 'Press Deal to start'}
          </p>
          <div class="play-shell-felt" aria-hidden="true" />
          <div class="play-shell-actions">
            <button
              type="button"
              class="play-shell-deal"
              disabled={failed}
              onClick={() => {
                setDealt(true);
                loadTable().then(
                  (c) => setTable(() => c),
                  () => setFailed(true),
                );
              }}
            >
              Deal
            </button>
            {failed ? (
              <button type="button" onClick={() => location.reload()}>
                Retry
              </button>
            ) : null}
          </div>
          <p class="play-shell-session">Session and bankroll</p>
          <p class="play-links">
            <Link to="/play/history">Hand history</Link>
          </p>
        </div>
      )}
    </div>
  );
}

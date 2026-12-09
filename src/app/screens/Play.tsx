import { Simulator } from '../../sim/ui/Simulator';
import { useStore } from '../context';
import { simSettings } from '../theme';

/**
 * `#/play`: WP0 placeholder. The integration WP wires the table: `?game= ?seed= ?stakes= ?bots=
 * ?hole= ?board= ?speed=` and `&hand=<id>` for a replay.
 */
export function Play({ query }: { query: URLSearchParams }) {
  const store = useStore();
  return (
    <div class="page page-wide page-play" data-query={query.toString()}>
      <h1 class="sr">Table</h1>
      <Simulator settings={simSettings(store.settings)} />
    </div>
  );
}

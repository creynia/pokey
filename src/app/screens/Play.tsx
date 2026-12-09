import { useMemo } from 'preact/hooks';
import { BOT_STYLES, GAMES, Simulator } from '../../sim';
import type { BotStyleId, GameId, SimOptions } from '../../sim';
import { useStore } from '../context';
import { appSimHost } from '../simHost';
import { simSettings } from '../theme';
import { HandReplayScreen } from './HandReplayScreen';
import { Link } from '../components/Link';

const SPEEDS = ['instant', 'fast', 'normal'] as const;

/** `?game= ?seed= ?bots= ?hole= ?board= ?speed=` deep links (a spot table, not saved); `?hand=<id>` replays. */
export function optionsFromQuery(q: URLSearchParams): SimOptions | undefined {
  const o: SimOptions = {};
  const game = q.get('game');
  if (game && game in GAMES) o.game = game as GameId;
  const seed = q.get('seed');
  if (seed && /^\d+$/.test(seed)) o.seed = Number(seed) >>> 0;
  const bots = (q.get('bots') ?? '').split(',').filter((b) => b in BOT_STYLES);
  if (bots.length) o.bots = bots as BotStyleId[];
  const hole = q.get('hole');
  if (hole) o.hole = hole.match(/.{2}/g) ?? [];
  const board = q.get('board');
  if (board) o.board = board.match(/.{2}/g) ?? [];
  const speed = q.get('speed');
  if (speed && (SPEEDS as readonly string[]).includes(speed))
    o.speed = speed as (typeof SPEEDS)[number];
  return Object.keys(o).length ? o : undefined;
}

export function Play({ query }: { query: URLSearchParams }) {
  const store = useStore();
  const host = useMemo(() => appSimHost(store), [store]);
  const hand = query.get('hand');
  if (hand) return <HandReplayScreen id={hand} back="/play" />;
  const options = optionsFromQuery(query);
  return (
    <div class="page page-wide page-play">
      <h1 class="sr">Table</h1>
      <Simulator settings={simSettings(store.settings)} host={host} options={options} />
      <p class="play-links">
        <Link to="/play/history">Hand history</Link>
      </p>
    </div>
  );
}

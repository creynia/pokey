import { useMemo } from 'preact/hooks';
import { HandHistory, exportText } from '../../sim';
import { useStore } from '../context';
import { Link } from '../components/Link';
import { navigate } from '../router';
import { appSimHost } from '../simHost';

/** `#/play/history`: the last 50 hands, newest first. */
export function History() {
  const store = useStore();
  const host = useMemo(() => appSimHost(store, undefined), [store]);
  const items = host.history();
  const entries = items.map((i) => ({
    id: i.id as `${number}-${number}`,
    handNo: i.record.handNo,
    game: i.record.config.game,
    hole: i.hole,
    net: i.net,
    worst: i.worst,
  }));
  const copyAll = () => {
    const text = items.map((i) => exportText(i.record)).join('\n\n');
    void navigator.clipboard?.writeText(text).catch(() => undefined);
  };
  return (
    <div class="page">
      <Link to="/play" class="back">
        {'←'} Table
      </Link>
      <h1>Hand history</h1>
      <HandHistory
        entries={entries}
        fourColor={store.settings.fourColorDeck}
        onOpen={(id) => navigate(`/play/history/${id}`)}
        onExportAll={items.length ? copyAll : undefined}
      />
    </div>
  );
}

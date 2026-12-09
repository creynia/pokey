// The app's side of the simulator host contract (R11): storage and bankroll over the Store, the
// shared worker client, the analytics counter.
import type { HistoryItem, SimHost } from '../sim/ui/host';
import { MAX_HISTORY } from '../sim/ui/host';
import { START_BANKROLL_CENTS, emptyPlayStats } from './storage';
import { trackEvent } from './analytics';
import { getEvClient } from './evClient';
import type { Store } from './store';

const isItem = (v: unknown): v is HistoryItem =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as { id?: unknown }).id === 'string' &&
  typeof (v as { record?: unknown }).record === 'object';

export function appSimHost(store: Store, ev: SimHost['ev'] = getEvClient()): SimHost {
  return {
    ev,
    bankroll: (g) => store.play.bankrollCents[g] ?? START_BANKROLL_CENTS,
    setBankroll: (g, c) =>
      store.setPlay({ ...store.play, bankrollCents: { ...store.play.bankrollCents, [g]: c } }),
    stats: (g) => store.play.stats[g] ?? emptyPlayStats(),
    setStats: (g, st) => store.setPlay({ ...store.play, stats: { ...store.play.stats, [g]: st } }),
    resetBankroll: (g) => store.resetBankroll(g),
    loadTable: () => store.readTable(),
    saveTable: (t) => store.writeTable(t),
    clearTable: () => store.clearTable(),
    history: () => store.readHistory().filter(isItem),
    pushHistory: (item) => {
      const rest = store.readHistory().filter((h) => !isItem(h) || h.id !== item.id);
      store.writeHistory([item, ...rest].slice(0, MAX_HISTORY));
    },
    track: (e) => trackEvent(e),
  };
}

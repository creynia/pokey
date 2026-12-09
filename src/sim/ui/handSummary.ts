// Pure bookkeeping at the end of a hand: lifetime counters (PlayStats) and the history entry.
import type { HandRecord, HandState, PlayStats, SeatIndex } from '../engine/types';
import type { DecisionTier } from '../math/types';
import { TIER_RANK, VERDICT_TIER } from './text';
import type { HistoryItem } from './host';

export interface HandOutcome {
  net: number;
  vpip: boolean;
  pfr: boolean;
  showdown: boolean;
  wonShowdown: boolean;
}

export function outcomeOf(hand: HandState, hero: SeatIndex): HandOutcome {
  const me = hand.players.find((p) => p.seat === hero)!;
  const net = hand.result?.net[hero] ?? 0;
  const pre = hand.actions.filter((a) => a.seat === hero && a.street === 'preflop');
  const vpip = pre.some((a) => a.type === 'call' || a.type === 'bet' || a.type === 'raise');
  const pfr = pre.some((a) => a.type === 'bet' || a.type === 'raise');
  const showdown = !!hand.result?.showdown && me.status !== 'folded';
  const wonShowdown =
    showdown && !!hand.result?.awards.some((a) => a.winners.includes(hero));
  return { net, vpip, pfr, showdown, wonShowdown };
}

export function updateStats(
  stats: PlayStats,
  o: HandOutcome,
  verdicts: HandRecord['verdicts'],
): PlayStats {
  const v = { ...stats.verdicts };
  let regret = stats.regretCbb;
  for (const x of verdicts ?? []) {
    v[x.tier]++;
    regret += x.regretCbb;
  }
  return {
    ...stats,
    hands: stats.hands + 1,
    netCents: stats.netCents + o.net,
    vpipHands: stats.vpipHands + (o.vpip ? 1 : 0),
    pfrHands: stats.pfrHands + (o.pfr ? 1 : 0),
    showdownHands: stats.showdownHands + (o.showdown ? 1 : 0),
    showdownWins: stats.showdownWins + (o.wonShowdown ? 1 : 0),
    netShowdownCents: stats.netShowdownCents + (o.showdown ? o.net : 0),
    netNoShowdownCents: stats.netNoShowdownCents + (o.showdown ? 0 : o.net),
    verdicts: v,
    regretCbb: regret,
  };
}

export function worstTier(verdicts: HandRecord['verdicts']): DecisionTier | undefined {
  let worst: DecisionTier | undefined;
  for (const x of verdicts ?? []) {
    const t = VERDICT_TIER[x.tier];
    if (!worst || TIER_RANK[t] > TIER_RANK[worst]) worst = t;
  }
  return worst;
}

export function historyItem(
  record: HandRecord,
  hand: HandState,
  hero: SeatIndex,
  ts = Date.now(),
): HistoryItem {
  const w = worstTier(record.verdicts);
  return {
    id: `${record.seed}-${record.handNo}`,
    record,
    net: hand.result?.net[hero] ?? 0,
    hole: [...(hand.players.find((p) => p.seat === hero)?.hole ?? [])],
    ...(w ? { worst: w } : {}),
    ts,
  };
}

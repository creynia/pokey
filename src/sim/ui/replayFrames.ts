// Turns a stored HandRecord into the frames of the replay view (pure; uses the real engine's replay).
import { cardCode, replaySteps } from '../engine';
import type { GameEvent, HandRecord, SeatIndex } from '../engine/types';
import { BOT_STYLE_NAMES } from '../bots';
import type { BotStyleId } from '../bots/types';
import { actionText } from './controller';
import { tableViewFromHand } from './fromEngine';
import type { SeatInfo } from './fromEngine';
import type { ReplayFrame } from './ReplayView';
import { VERDICT_TIER, TIER_LABEL } from './text';

export function seatInfoOf(record: HandRecord): Partial<Record<SeatIndex, SeatInfo>> {
  const out: Partial<Record<SeatIndex, SeatInfo>> = {};
  for (const s of record.config.seats)
    out[s.seat] = {
      name: s.name,
      ...(s.style ? { style: BOT_STYLE_NAMES[s.style as BotStyleId] ?? s.style } : {}),
    };
  return out;
}

export function heroOf(record: HandRecord): SeatIndex {
  return record.config.seats.find((s) => s.kind === 'hero')?.seat ?? 0;
}

function caption(
  events: readonly GameEvent[],
  first: boolean,
  name: (s: SeatIndex) => string,
): string {
  if (first) return 'Cards dealt, blinds posted.';
  const parts: string[] = [];
  for (const e of events) {
    if (e.type === 'action') {
      const who = e.record.seat === 0 ? 'You' : name(e.record.seat);
      parts.push(`${who}: ${actionText(e.record)}`);
    } else if (e.type === 'street')
      parts.push(
        `${e.street[0]!.toUpperCase()}${e.street.slice(1)}: ${e.cards.map(cardCode).join(' ')}`,
      );
    else if (e.type === 'uncalled') parts.push(`${name(e.seat)} gets ${e.amount / 100} back`);
    else if (e.type === 'hand-end')
      parts.push(e.result.showdown ? 'Showdown.' : 'Everyone else folded.');
  }
  return parts.join(' · ') || 'Next';
}

export function replayFrames(record: HandRecord): ReplayFrame[] {
  const hero = heroOf(record);
  const seats = seatInfoOf(record);
  const { states, events } = replaySteps(record);
  const name = (s: SeatIndex): string => seats[s]?.name ?? `Seat ${s + 1}`;
  const labels: Partial<Record<SeatIndex, string>> = {};
  const byIndex = new Map((record.verdicts ?? []).map((v) => [v.i, v]));
  return states.map((h, i) => {
    for (const e of events[i] ?? []) {
      if (e.type === 'action') labels[e.record.seat] = actionText(e.record);
      else if (e.type === 'street')
        for (const k of Object.keys(labels) as unknown as SeatIndex[])
          if (labels[k] !== 'Fold') delete labels[k];
    }
    const v = byIndex.get(i);
    const next = states[i + 1]?.actions[i];
    return {
      view: tableViewFromHand(h, { hero, seats, revealAll: true, actions: { ...labels } }),
      caption: caption(events[i] ?? [], i === 0, name),
      ...(v && next
        ? {
            verdict: {
              tier: VERDICT_TIER[v.tier],
              regretCbb: v.regretCbb,
              label: `Your ${actionText(next).toLowerCase()}: ${TIER_LABEL[VERDICT_TIER[v.tier]]}`,
            },
          }
        : {}),
    };
  });
}

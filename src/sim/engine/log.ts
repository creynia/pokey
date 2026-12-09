/** Hand record, compact action string, replay and text export (simulator.md 2.7). */
import { applyAction, playerAt } from './betting';
import { cardCode } from './cards';
import { describeHand } from './eval';
import { formatMoney } from './money';
import { dealHandState } from './table';
import type {
  Action,
  ActionType,
  Cents,
  ForcedDeal,
  GameEvent,
  HandRecord,
  HandState,
  SeatIndex,
  TableConfig,
  VerdictCode,
} from './types';
import { GAMES } from './games';

const STREET_ORDER = ['preflop', 'flop', 'turn', 'river'] as const;

/** 'r250 c f|x b300 c|...': f x c b<to> r<to>, streets separated by '|'. Blinds are implicit. */
export function encodeActions(hand: HandState): string {
  const per: string[][] = [[], [], [], []];
  for (const a of hand.actions) {
    const tok =
      a.type === 'bet'
        ? `b${a.to}`
        : a.type === 'raise'
          ? `r${a.to}`
          : a.type === 'call'
            ? 'c'
            : a.type === 'check'
              ? 'x'
              : 'f';
    per[STREET_ORDER.indexOf(a.street)]!.push(tok);
  }
  let last = 0;
  per.forEach((p, i) => {
    if (p.length) last = i;
  });
  return per
    .slice(0, last + 1)
    .map((p) => p.join(' '))
    .join('|');
}

const TOKEN_TYPE: Record<string, ActionType> = {
  f: 'fold',
  x: 'check',
  c: 'call',
  b: 'bet',
  r: 'raise',
};

/** Parses the token list (street bars ignored); each token is applied for whoever is to act. */
export function decodeActions(text: string): { type: ActionType; to?: Cents; street: number }[] {
  const out: { type: ActionType; to?: Cents; street: number }[] = [];
  for (const [street, seg] of text.split('|').entries())
    for (const tok of seg.split(/\s+/).filter(Boolean)) {
      const type = TOKEN_TYPE[tok.charAt(0)];
      if (!type) throw new Error(`Bad action token "${tok}"`);
      if (type === 'bet' || type === 'raise') {
        const to = Number(tok.slice(1));
        if (!Number.isInteger(to)) throw new Error(`Bad action token "${tok}"`);
        out.push({ type, to, street });
      } else if (tok.length !== 1) throw new Error(`Bad action token "${tok}"`);
      else out.push({ type, street });
    }
  return out;
}

/** The record of a completed (or in-progress) hand. */
export function handRecordOf(
  config: TableConfig,
  seed: number,
  hand: HandState,
  forced?: ForcedDeal,
  verdicts?: HandRecord['verdicts'],
): HandRecord {
  const startStacks: Partial<Record<SeatIndex, Cents>> = {};
  for (const p of hand.players) startStacks[p.seat] = p.startStack;
  return {
    v: 1,
    config,
    seed,
    handNo: hand.handNo,
    button: hand.button,
    startStacks,
    ...(forced ? { forced } : {}),
    actions: encodeActions(hand),
    ...(verdicts ? { verdicts } : {}),
  };
}

/** Every intermediate state of a record (index 0 = just dealt), with the events of each step. */
export function replaySteps(record: HandRecord): { states: HandState[]; events: GameEvent[][] } {
  const first = dealHandState(
    record.config,
    record.seed,
    record.handNo,
    record.button,
    record.startStacks,
    record.forced,
  );
  const states = [first.hand];
  const events = [first.events];
  let hand = first.hand;
  for (const tok of decodeActions(record.actions)) {
    const seat = hand.round.toAct;
    if (seat === null) throw new Error('Replay: action after the hand ended');
    if (STREET_ORDER.indexOf(hand.round.street) !== tok.street)
      throw new Error(`Replay: action on the wrong street (segment ${tok.street + 1})`);
    const action: Action = {
      seat,
      type: tok.type,
      ...(tok.to !== undefined ? { to: tok.to } : {}),
    };
    const r = applyAction(hand, action); // throws on an illegal action: replay is an oracle
    hand = r.hand;
    states.push(hand);
    events.push(r.events);
  }
  return { states, events };
}

export function replayHand(record: HandRecord): { hand: HandState; events: GameEvent[] } {
  const { states, events } = replaySteps(record);
  return { hand: states[states.length - 1]!, events: events.flat() };
}

export type { VerdictCode };

const rankName = (c: number): string => cardCode(c);

/** PokerStars-like text history for copy and share. */
export function exportText(record: HandRecord, names?: Partial<Record<SeatIndex, string>>): string {
  const { states, events } = replaySteps(record);
  const final = states[states.length - 1]!;
  const def = GAMES[record.config.game];
  const nm = (s: SeatIndex): string =>
    names?.[s] ?? record.config.seats.find((x) => x.seat === s)?.name ?? `Seat ${s}`;
  const $ = (c: Cents): string => formatMoney(c);
  const { sb, bb } = record.config.stakes;
  const lines: string[] = [];
  lines.push(`pokey Hand #${record.seed}-${record.handNo}: ${def.label} (${$(sb)}/${$(bb)})`);
  lines.push(`Table: 6-max, seat #${record.button + 1} is the button`);
  for (const p of final.players)
    lines.push(`Seat ${p.seat + 1}: ${nm(p.seat)} (${$(p.startStack)} in chips)`);
  for (const e of events[0]!)
    if (e.type === 'post')
      lines.push(
        `${nm(e.seat)}: posts the ${e.blind === 'sb' ? 'small' : 'big'} blind ${$(e.amount)}${e.allIn ? ' and is all-in' : ''}`,
      );
  lines.push('*** HOLE CARDS ***');
  for (const p of final.players)
    lines.push(`Dealt to ${nm(p.seat)} [${p.hole.map(rankName).join(' ')}]`);
  const verb = (r: {
    type: ActionType;
    to?: number;
    added: number;
    allIn: boolean;
    seat: SeatIndex;
  }): string => {
    const tail = r.allIn ? ' and is all-in' : '';
    switch (r.type) {
      case 'fold':
        return 'folds';
      case 'check':
        return 'checks';
      case 'call':
        return `calls ${$(r.added)}${tail}`;
      case 'bet':
        return `bets ${$(r.added)}${tail}`;
      default:
        return `raises to ${$(r.to!)}${tail}`;
    }
  };
  for (const evs of events.slice(1)) {
    for (const e of evs) {
      if (e.type === 'action') lines.push(`${nm(e.record.seat)}: ${verb(e.record)}`);
      else if (e.type === 'street') {
        const all = final.runout.slice(0, e.street === 'flop' ? 3 : e.street === 'turn' ? 4 : 5);
        lines.push(`*** ${e.street.toUpperCase()} *** [${all.map(rankName).join(' ')}]`);
      } else if (e.type === 'uncalled')
        lines.push(`Uncalled bet (${$(e.amount)}) returned to ${nm(e.seat)}`);
      else if (e.type === 'reveal')
        lines.push(
          `${nm(e.seat)}: shows [${(playerAt(final, e.seat)?.hole ?? []).map(rankName).join(' ')}] (${describeHand({ value: e.hand.hi })}${e.hand.lo !== null ? ', low' : ''})`,
        );
      else if (e.type === 'award') {
        for (let i = 0; i < e.award.winners.length; i++)
          lines.push(
            `${nm(e.award.winners[i]!)} collected ${$(e.award.shares[i]!)}${e.award.half === 'whole' ? '' : ` from the ${e.award.half} half`} of pot ${e.award.pot}`,
          );
      }
    }
  }
  lines.push('*** SUMMARY ***');
  if (final.result)
    for (const p of final.players)
      lines.push(`${nm(p.seat)}: ${formatMoney(final.result.net[p.seat] ?? 0, { sign: true })}`);
  return lines.join('\n') + '\n';
}

// Adapters from the engine's HandState / HandRecord to the presentational models. Pure; the
// container and the gallery both use them so the table shows exactly what the engine holds.
import {
  GAMES,
  cardName,
  describeHand,
  evaluateShowdown,
  potsOf,
  replaySteps,
  totalPot,
} from '../engine';
import type {
  ActionRecord,
  Card,
  Cents,
  HandRecord,
  HandState,
  SeatIndex,
  ShowdownHand,
} from '../engine/types';
import type { DecisionTier } from '../math/types';
import type { ReplayFrame } from './ReplayView';
import { VERDICT_TIER, lowText, money } from './text';
import type { SeatView, TableView } from './view';

export interface SeatInfo {
  name: string;
  /** Displayed style ('Rock'); absent for the hero. */
  style?: string;
}
export interface ViewOptions {
  hero: SeatIndex;
  seats: Readonly<Partial<Record<SeatIndex, SeatInfo>>>;
  /** Show every hand face up (scene reveal, replay setting). */
  revealAll?: boolean;
  /** Seat whose turn it is (defaults to `hand.round.toAct`). */
  acting?: SeatIndex | null;
  /** Last action text per seat ('Raise to $3.50'). */
  actions?: Readonly<Partial<Record<SeatIndex, string>>>;
  /** Cards the scene highlights. */
  highlight?: readonly number[];
}

/** The hero's (or any seat's) best hand right now, 'Two pair, kings and sevens', and the low in hi-lo games. */
export function currentHandNames(
  hand: Pick<HandState, 'game' | 'board'>,
  hole: readonly Card[],
): { hi?: string; lo?: string } {
  if (hand.board.length < 3 || hole.length !== GAMES[hand.game].holeCards) return {};
  const s = evaluateShowdown(hand.game, hole, hand.board);
  return {
    hi: describeHand({ value: s.hi }),
    ...(s.lo !== null ? { lo: `Low: ${lowText(s.lo)}` } : {}),
  };
}

interface Won {
  total: Cents;
  hi: boolean;
  lo: boolean;
  whole: boolean;
}

export function tableViewFromHand(hand: HandState, o: ViewOptions): TableView {
  const result = hand.result;
  const won: Partial<Record<SeatIndex, Won>> = {};
  for (const a of result?.awards ?? [])
    a.winners.forEach((w, i) => {
      const cur = (won[w] ??= { total: 0, hi: false, lo: false, whole: false });
      cur.total += a.shares[i] ?? 0;
      if (a.half === 'hi') cur.hi = true;
      else if (a.half === 'lo') cur.lo = true;
      else cur.whole = true;
    });
  const done = hand.phase === 'complete';
  const acting = o.acting === undefined ? hand.round.toAct : o.acting;
  const hiLo = GAMES[hand.game].hiLo;
  const winnerCards = new Set<Card>();

  const seats: SeatView[] = hand.players.map((p) => {
    const info = o.seats[p.seat] ?? { name: `Seat ${p.seat + 1}` };
    const shown: ShowdownHand | undefined = result?.hands[p.seat];
    const w = won[p.seat];
    const isHero = p.seat === o.hero;
    const face = isHero || o.revealAll || (!!shown && result?.showdown) ? p.hole : undefined;
    // The five cards that play: the half(s) a winner won, else the high hand.
    let plays: readonly Card[] | undefined = shown?.hiCards;
    if (shown && w && hiLo && (w.hi || w.lo) && !w.whole) {
      const set = new Set<Card>();
      if (w.hi) shown.hiCards.forEach((c) => set.add(c));
      if (w.lo) shown.loCards?.forEach((c) => set.add(c));
      plays = [...set];
    }
    if (w && plays) plays.forEach((c) => winnerCards.add(c));
    // Names: the hero's current hand on every street; others at showdown.
    let handName: string | undefined;
    let lowName: string | undefined;
    if (shown) {
      handName = describeHand({ value: shown.hi });
      if (shown.lo !== null) lowName = `Low: ${lowText(shown.lo)}`;
    } else if (isHero && p.status !== 'folded') {
      const n = currentHandNames(hand, p.hole);
      handName = n.hi;
      lowName = n.lo;
    }
    const suffix =
      !w || !hiLo || w.whole ? '' : w.hi && w.lo ? ' (both)' : w.hi ? ' (high)' : ' (low)';
    return {
      seat: p.seat,
      name: info.name,
      style: info.style,
      stack: p.stack,
      bet: done ? 0 : p.committedStreet,
      status: p.status,
      hero: isHero,
      button: p.seat === hand.button,
      acting: !done && acting === p.seat,
      cards: face,
      holeCount: p.hole.length,
      plays,
      action: o.actions?.[p.seat],
      won: w?.total,
      wonLabel: w ? `Won ${money(w.total)}${suffix}` : undefined,
      handName,
      lowName,
    };
  });
  // This street's bets are drawn in front of the seats, so the pots hold earlier streets only
  // (committedHand - committedStreet); a side pot exists only where an earlier all-in caps a level.
  const settled = hand.players.map((p) => ({
    ...p,
    committedHand: p.committedHand - p.committedStreet,
  }));
  const pots = potsOf(settled);
  const side = pots.slice(1).map((p) => p.amount);
  const pot = done ? 0 : side.length > 0 ? (pots[0]?.amount ?? 0) : totalPot(settled);
  return {
    game: hand.game,
    seats,
    board: hand.board,
    pot: done ? (result?.awards.reduce((s, a) => s + a.amount, 0) ?? 0) : pot,
    sidePots: done || side.length === 0 ? undefined : side,
    street:
      hand.phase === 'preflop' ||
      hand.phase === 'flop' ||
      hand.phase === 'turn' ||
      hand.phase === 'river'
        ? hand.phase
        : undefined,
    highlight: o.highlight,
    boardPlays:
      done && winnerCards.size > 0 ? hand.board.filter((c) => winnerCards.has(c)) : undefined,
  };
}

const THIRD: Record<ActionRecord['type'], string> = {
  fold: 'folds',
  check: 'checks',
  call: 'calls',
  bet: 'bets',
  raise: 'raises to',
};
const SECOND: Record<ActionRecord['type'], string> = {
  fold: 'fold',
  check: 'check',
  call: 'call',
  bet: 'bet',
  raise: 'raise to',
};
/** 'calls $5', 'raise to $12 (all-in)'. */
function actionPhrase(a: ActionRecord, second: boolean): string {
  const amt =
    a.to !== undefined
      ? ` ${money(a.to)}`
      : a.type === 'call' && a.added > 0
        ? ` ${money(a.added)}`
        : '';
  return `${(second ? SECOND : THIRD)[a.type]}${amt}${a.allIn ? ' (all-in)' : ''}`;
}

/**
 * Every frame of a recorded hand for the replay view: the state after each action (index 0 =
 * just dealt), all hands face up, and the hero's verdict on the frame where they decided.
 */
export function replayFramesFromRecord(record: HandRecord, o: ViewOptions): ReplayFrame[] {
  const { states } = replaySteps(record);
  const verdicts = new Map<number, { tier: DecisionTier; regretCbb: number }>();
  for (const v of record.verdicts ?? [])
    verdicts.set(v.i, { tier: VERDICT_TIER[v.tier], regretCbb: v.regretCbb });
  return states.map((st, i) => {
    const prev = states[i - 1];
    const act = i > 0 ? st.actions[st.actions.length - 1] : undefined;
    const nameOf = (s: SeatIndex) => o.seats[s]?.name ?? `Seat ${s + 1}`;
    let caption =
      i === 0
        ? 'Cards dealt and blinds posted'
        : act
          ? `${nameOf(act.seat)} ${actionPhrase(act, act.seat === o.hero)}`
          : '';
    if (prev && st.board.length > prev.board.length)
      caption += ` · ${st.board.length === 3 ? 'Flop' : st.board.length === 4 ? 'Turn' : 'River'}: ${st.board.slice(prev.board.length).map(cardName).join(', ')}`;
    if (st.phase === 'complete') caption += ' · Hand over';
    const next = states[i + 1]?.actions[i];
    const v = verdicts.get(i);
    return {
      view: tableViewFromHand(st, { ...o, revealAll: true, acting: null }),
      caption,
      ...(v && next && next.seat === o.hero
        ? {
            verdict: {
              tier: v.tier,
              regretCbb: v.regretCbb,
              label: `You chose to ${actionPhrase(next, true)}`,
            },
          }
        : {}),
    };
  });
}

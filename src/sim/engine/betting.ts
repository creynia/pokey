/**
 * Betting: legal actions, validation and the state transitions of one hand (simulator.md 2.3-2.5).
 * All functions are pure; the hand is never mutated.
 */
import { formatMoney } from './money';
import { potsOf, totalPot } from './pots';
import { awardPots, seatOrderFrom } from './showdown';
import { evaluateShowdown } from './eval';
import { GAMES } from './games';
import type {
  Action,
  ActionRecord,
  AggressiveOption,
  Cents,
  GameEvent,
  HandResult,
  HandState,
  LegalActions,
  PlayerState,
  PublicPlayerState,
  SeatIndex,
  ShowdownHand,
  Street,
  Validation,
} from './types';

const STREETS: readonly Street[] = ['preflop', 'flop', 'turn', 'river'];
const BOARD_SIZE: Record<Street, number> = { preflop: 0, flop: 3, turn: 4, river: 5 };

/**
 * What the read-only queries (legalActions, validateAction, presetTo, sizePresets) look at:
 * satisfied by both `HandState` and `PublicHandState`, and never touching `hole` or `runout`.
 */
export interface BettingView {
  game: HandState['game'];
  phase: HandState['phase'];
  round: HandState['round'];
  blindAmounts: HandState['blindAmounts'];
  chipUnit: Cents;
  players: readonly PublicPlayerState[];
}

const seatAfter = (s: SeatIndex): SeatIndex => ((s + 1) % 6) as SeatIndex;

export function playerAt<P extends PublicPlayerState>(
  hand: { players: readonly P[] },
  seat: SeatIndex,
): P | undefined {
  return hand.players.find((p) => p.seat === seat);
}

/** Does this player still have a decision to make on the current round? */
function needsAction(hand: BettingView, p: PublicPlayerState): boolean {
  if (p.status !== 'active') return false;
  const others = hand.players.filter((q) => q.status !== 'folded' && q.seat !== p.seat);
  if (!others.some((q) => q.status === 'active')) {
    // Nobody left to bet against: only matching the largest all-in still matters.
    return p.committedStreet < Math.max(0, ...others.map((q) => q.committedStreet));
  }
  return !p.acted || p.committedStreet < hand.round.currentBet;
}

/** First player after `from` (clockwise, exclusive) who still has to act, or null. */
function nextToAct(hand: BettingView, from: SeatIndex): SeatIndex | null {
  let s = from;
  for (let i = 0; i < 6; i++) {
    s = seatAfter(s);
    const p = playerAt(hand, s);
    if (p && needsAction(hand, p)) return s;
  }
  return null;
}

/** The smallest full bet or raise total, before the all-in cap. */
function rawMinTo(hand: BettingView): Cents {
  const { currentBet, lastFullRaise } = hand.round;
  const bb = hand.blindAmounts.bb;
  return currentBet < bb ? bb : currentBet + lastFullRaise;
}

export function legalActions(hand: BettingView, seat: SeatIndex): LegalActions {
  const none: LegalActions = {
    seat,
    toCall: 0,
    canFold: false,
    canCheck: false,
    call: 0,
    callIsAllIn: false,
    aggressive: null,
    potIfCall: 0,
  };
  const p = playerAt(hand, seat);
  if (!p || p.status !== 'active' || hand.phase === 'complete' || hand.phase === 'showdown')
    return none;
  const { currentBet } = hand.round;
  const toCall = Math.max(0, currentBet - p.committedStreet);
  const call = Math.min(toCall, p.stack);
  const pot = totalPot(hand.players);

  let aggressive: AggressiveOption | null = null;
  const othersWithChips = hand.players.some(
    (q) => q.seat !== seat && q.status === 'active' && q.stack > 0,
  );
  const open = !p.acted || currentBet - p.actedAt >= hand.round.lastFullRaise;
  if (p.stack > toCall && othersWithChips && open) {
    const allInTo = p.committedStreet + p.stack;
    const potTo = currentBet + pot + toCall;
    const structure = GAMES[hand.game].structure;
    const maxTo = structure === 'no-limit' ? allInTo : Math.min(potTo, allInTo);
    const minTo = Math.min(rawMinTo(hand), maxTo);
    aggressive = {
      type: currentBet === 0 ? 'bet' : 'raise',
      minTo,
      maxTo,
      allInTo,
      potTo,
    };
  }

  // Pot the player could win by calling: layer the pots with their call added.
  const after = hand.players.map((q) =>
    q.seat === seat ? { ...q, committedHand: q.committedHand + call } : q,
  );
  const potIfCall = potsOf(after)
    .filter((q) => q.eligible.includes(seat))
    .reduce((s, q) => s + q.amount, 0);

  return {
    seat,
    toCall,
    canFold: toCall > 0,
    canCheck: toCall === 0,
    call,
    callIsAllIn: toCall > 0 && call === p.stack,
    aggressive,
    potIfCall,
  };
}

const reject = (code: Exclude<Validation, { ok: true }>['code'], message: string): Validation => ({
  ok: false,
  code,
  message,
});

export function validateAction(hand: BettingView, action: Action): Validation {
  if (hand.phase === 'complete' || hand.phase === 'showdown' || hand.round.toAct === null)
    return reject('hand-complete', 'This hand is over.');
  if (hand.round.toAct !== action.seat) return reject('not-your-turn', 'It is not your turn.');
  if (!playerAt(hand, action.seat))
    return reject('unknown-seat', `Seat ${action.seat} is not in this hand.`);
  const legal = legalActions(hand, action.seat);
  switch (action.type) {
    case 'check':
      return legal.canCheck
        ? { ok: true }
        : reject('cannot-check', 'You cannot check: there is a bet to call.');
    case 'call':
      return legal.toCall > 0
        ? { ok: true }
        : reject('nothing-to-call', 'There is nothing to call: check instead.');
    case 'fold':
      return legal.toCall > 0
        ? { ok: true }
        : reject('cannot-fold-free', 'Checking is free, so there is no reason to fold.');
    case 'bet':
    case 'raise': {
      const facing = hand.round.currentBet > 0;
      if (action.type === 'bet' && facing)
        return reject('bet-when-facing-bet', 'There is already a bet: raise instead.');
      if (action.type === 'raise' && !facing)
        return reject('raise-without-bet', 'There is no bet to raise: bet instead.');
      const a = legal.aggressive;
      if (!a) return reject('betting-closed', 'You cannot bet or raise here: call or fold.');
      if (action.to === undefined) return reject('missing-amount', 'Choose an amount.');
      const to = action.to;
      if (to < a.minTo)
        return reject('below-minimum', `The minimum ${a.type} is to ${formatMoney(a.minTo)}.`);
      if (to > a.maxTo)
        return reject('above-maximum', `The maximum ${a.type} is to ${formatMoney(a.maxTo)}.`);
      if (to !== a.allInTo && (!Number.isInteger(to) || to % hand.chipUnit !== 0))
        return reject(
          'not-multiple-of-unit',
          `Amounts must be multiples of ${formatMoney(hand.chipUnit)}.`,
        );
      return { ok: true };
    }
  }
}

// ---------- size presets (R1, R3) ----------
export type SizePresetKey = 'min' | 'third' | 'half' | 'two-thirds' | 'pot' | 'all-in';
const FRACTIONS: Record<'third' | 'half' | 'two-thirds', [number, number]> = {
  third: [1, 3],
  half: [1, 2],
  'two-thirds': [2, 3],
};

/**
 * The total to bet or raise to for a preset, or null when the player cannot bet or raise. Pot
 * fractions mean "call, then raise by that fraction of the resulting pot" (so `pot` = `potTo`),
 * computed exactly, snapped down to the chip unit (R1) and clamped to [minTo, maxTo].
 */
export function presetTo(hand: BettingView, seat: SeatIndex, preset: SizePresetKey): Cents | null {
  const a = legalActions(hand, seat).aggressive;
  if (!a) return null;
  const clamp = (x: Cents): Cents => Math.min(a.maxTo, Math.max(a.minTo, x));
  if (preset === 'min') return a.minTo;
  if (preset === 'all-in') return a.allInTo;
  const p = playerAt(hand, seat)!;
  const toCall = Math.max(0, hand.round.currentBet - p.committedStreet);
  const base = totalPot(hand.players) + toCall;
  let exact: number;
  if (preset === 'pot') exact = a.potTo;
  else {
    const [n, d] = FRACTIONS[preset];
    exact = hand.round.currentBet + Math.floor((base * n) / d);
  }
  const snapped = Math.floor(exact / hand.chipUnit) * hand.chipUnit;
  return clamp(snapped);
}

/** Every preset with its (deduplicated) amount, for the sizing chips. */
export function sizePresets(
  hand: BettingView,
  seat: SeatIndex,
): { preset: SizePresetKey; to: Cents }[] {
  const out: { preset: SizePresetKey; to: Cents }[] = [];
  const order: SizePresetKey[] =
    GAMES[hand.game].structure === 'no-limit'
      ? ['min', 'third', 'half', 'two-thirds', 'pot', 'all-in']
      : ['min', 'half', 'pot'];
  for (const preset of order) {
    const to = presetTo(hand, seat, preset);
    if (to === null) continue;
    const dup = out.find((o) => o.to === to);
    if (!dup) out.push({ preset, to });
    else if (preset === 'all-in') dup.preset = 'all-in'; // keep "All-in" when min/pot equals the shove
  }
  return out;
}

// ---------- applying actions ----------

function withPlayer(hand: HandState, seat: SeatIndex, patch: Partial<PlayerState>): HandState {
  return {
    ...hand,
    players: hand.players.map((p) => (p.seat === seat ? { ...p, ...patch } : p)),
  };
}

/** Returns the unmatched part of the top bet on this street to its owner. */
function returnUncalled(hand: HandState): {
  hand: HandState;
  uncalled: { seat: SeatIndex; amount: Cents } | null;
} {
  const sorted = [...hand.players].sort((a, b) => b.committedStreet - a.committedStreet);
  const top = sorted[0];
  const second = sorted[1];
  if (!top || !second || top.committedStreet <= second.committedStreet)
    return { hand, uncalled: null };
  const amount = top.committedStreet - second.committedStreet;
  return {
    hand: withPlayer(hand, top.seat, {
      stack: top.stack + amount,
      committedStreet: top.committedStreet - amount,
      committedHand: top.committedHand - amount,
    }),
    uncalled: { seat: top.seat, amount },
  };
}

function endHand(
  hand: HandState,
  events: GameEvent[],
  uncalled: { seat: SeatIndex; amount: Cents } | null,
): HandState {
  const live = hand.players.filter((p) => p.status !== 'folded');
  const def = GAMES[hand.game];
  const showdown = live.length > 1;
  const board = showdown ? hand.runout : hand.board;
  const hands: Partial<Record<SeatIndex, ShowdownHand>> = {};
  if (showdown) for (const p of live) hands[p.seat] = evaluateShowdown(hand.game, p.hole, board);
  const awards = awardPots(hand.players, hands, def.hiLo, hand.button, hand.chipUnit);

  // Reveal order: the river's last aggressor first, else the first live seat left of the button.
  if (showdown) {
    const order = seatOrderFrom(
      hand.button,
      live.map((p) => p.seat),
    );
    const agg = hand.round.street === 'river' ? hand.round.lastAggressor : null;
    const first = agg !== null && order.includes(agg) ? agg : order[0]!;
    const i = order.indexOf(first);
    for (const seat of [...order.slice(i), ...order.slice(0, i)])
      events.push({ type: 'reveal', seat, hand: hands[seat]! });
  }
  const won = new Map<SeatIndex, Cents>();
  for (const a of awards) {
    a.winners.forEach((w, k) => won.set(w, (won.get(w) ?? 0) + a.shares[k]!));
    events.push({ type: 'award', award: a });
  }
  const players = hand.players.map((p) => ({ ...p, stack: p.stack + (won.get(p.seat) ?? 0) }));
  const net: Partial<Record<SeatIndex, Cents>> = {};
  for (const p of players) net[p.seat] = p.stack - p.startStack;
  const result: HandResult = { showdown, hands, awards, uncalled, net };
  events.push({ type: 'hand-end', result });
  return {
    ...hand,
    players,
    board,
    phase: 'complete',
    round: { ...hand.round, toAct: null },
    result,
  };
}

/**
 * After a state change on `from`'s turn (or after the blinds): find who acts next, or close the
 * round, deal the next street, run the board out, and finish the hand.
 */
export function advance(hand: HandState, from: SeatIndex, events: GameEvent[]): HandState {
  let h = hand;
  const live = h.players.filter((p) => p.status !== 'folded');
  if (live.length === 1) {
    const r = returnUncalled(h);
    if (r.uncalled) events.push({ type: 'uncalled', ...r.uncalled });
    return endHand(r.hand, events, r.uncalled);
  }
  const next = nextToAct(h, from);
  if (next !== null) return { ...h, round: { ...h.round, toAct: next } };

  // The round is closed.
  const r = returnUncalled(h);
  h = r.hand;
  if (r.uncalled) events.push({ type: 'uncalled', ...r.uncalled });
  const street = h.round.street;
  const activeCount = h.players.filter((p) => p.status === 'active').length;
  if (street === 'river') return endHand(h, events, r.uncalled);
  if (activeCount <= 1) {
    // Nobody left to bet against: deal the rest of the board and show down.
    let idx = STREETS.indexOf(street);
    while (idx < 3) {
      idx++;
      const s = STREETS[idx]!;
      const cards = h.runout.slice(h.board.length, BOARD_SIZE[s]);
      h = { ...h, board: h.runout.slice(0, BOARD_SIZE[s]) };
      events.push({ type: 'street', street: s as Exclude<Street, 'preflop'>, cards });
    }
    return endHand(h, events, r.uncalled);
  }
  const nextStreet = STREETS[STREETS.indexOf(street) + 1]!;
  const cards = h.runout.slice(h.board.length, BOARD_SIZE[nextStreet]);
  events.push({ type: 'street', street: nextStreet as Exclude<Street, 'preflop'>, cards });
  h = {
    ...h,
    phase: nextStreet,
    board: h.runout.slice(0, BOARD_SIZE[nextStreet]),
    players: h.players.map((p) => ({ ...p, committedStreet: 0, acted: false, actedAt: 0 })),
    round: {
      street: nextStreet,
      currentBet: 0,
      lastFullRaise: h.blindAmounts.bb,
      lastAggressor: null,
      toAct: null,
    },
  };
  const first = nextToAct(h, h.button);
  return { ...h, round: { ...h.round, toAct: first } };
}

export function applyAction(
  hand: HandState,
  action: Action,
): { hand: HandState; events: GameEvent[] } {
  const v = validateAction(hand, action);
  if (!v.ok) throw new Error(`Illegal action (${v.code}): ${v.message}`);
  const p = playerAt(hand, action.seat)!;
  const { currentBet } = hand.round;
  const toCall = currentBet - p.committedStreet;
  const events: GameEvent[] = [];
  let h = hand;
  let added = 0;
  let incomplete = false;
  let to: Cents | undefined;

  switch (action.type) {
    case 'fold':
      h = withPlayer(h, p.seat, { status: 'folded', acted: true });
      break;
    case 'check':
      h = withPlayer(h, p.seat, { acted: true, actedAt: p.committedStreet });
      break;
    case 'call': {
      added = Math.min(toCall, p.stack);
      h = withPlayer(h, p.seat, {
        stack: p.stack - added,
        committedStreet: p.committedStreet + added,
        committedHand: p.committedHand + added,
        status: p.stack - added === 0 ? 'all-in' : 'active',
        acted: true,
        actedAt: p.committedStreet + added,
      });
      break;
    }
    default: {
      to = action.to!;
      added = to - p.committedStreet;
      const full = to >= rawMinTo(hand);
      incomplete = !full;
      h = withPlayer(h, p.seat, {
        stack: p.stack - added,
        committedStreet: to,
        committedHand: p.committedHand + added,
        status: p.stack - added === 0 ? 'all-in' : 'active',
        acted: true,
        actedAt: to,
      });
      let lastFullRaise = hand.round.lastFullRaise;
      if (full) {
        lastFullRaise = Math.max(hand.blindAmounts.bb, to - currentBet);
        h = {
          ...h,
          players: h.players.map((q) => (q.seat === p.seat ? q : { ...q, acted: false })),
        };
      }
      h = { ...h, round: { ...h.round, currentBet: to, lastFullRaise, lastAggressor: p.seat } };
    }
  }
  const record: ActionRecord = {
    seat: p.seat,
    type: action.type,
    ...(to !== undefined ? { to } : {}),
    street: hand.round.street,
    added,
    allIn: action.type !== 'fold' && action.type !== 'check' && p.stack - added === 0,
    incomplete,
  };
  h = { ...h, actions: [...h.actions, record] };
  events.push({ type: 'action', record });
  h = advance(h, p.seat, events);
  return { hand: h, events };
}

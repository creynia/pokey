/** Table setup and hand start (simulator.md 2.3): blinds, button, deal, bot top-ups. */
import { advance } from './betting';
import { dealDeck } from './deck';
import { GAMES, buyInCents } from './games';
import { deriveSeed, seedRng } from './rng';
import type {
  Cents,
  ForcedDeal,
  GameEvent,
  HandState,
  PlayerState,
  PublicHandState,
  SeatIndex,
  TableConfig,
  TableState,
} from './types';

const SEAT_IDS: readonly SeatIndex[] = [0, 1, 2, 3, 4, 5];

export function createTable(config: TableConfig, seed: number): TableState {
  const seats = config.seats.map((s) => s.seat).sort((a, b) => a - b);
  if (seats.length < 2 || seats.length > 6 || new Set(seats).size !== seats.length)
    throw new Error('A table needs 2 to 6 distinct seats');
  const stacks: Partial<Record<SeatIndex, Cents>> = {};
  for (const s of seats) stacks[s] = buyInCents(config.stakes);
  // The "previous" button for hand 1 is drawn from its own stream; hand 1's button is the next seat.
  const r = seedRng(deriveSeed(seed, 0, 0xb77));
  const prev = seats[r.s[0] % seats.length]!;
  return { config, seed, handNo: 0, button: prev, stacks, hand: null };
}

/** Writes a completed hand's final stacks into the table (call between hands). */
export function settleTable(table: TableState, hand: HandState): TableState {
  const stacks: Partial<Record<SeatIndex, Cents>> = { ...table.stacks };
  for (const p of hand.players) stacks[p.seat] = p.stack;
  return { ...table, stacks, hand };
}

const nextAfter = (s: SeatIndex, seats: readonly SeatIndex[]): SeatIndex => {
  for (let i = 1; i <= 6; i++) {
    const c = ((s + i) % 6) as SeatIndex;
    if (seats.includes(c)) return c;
  }
  return s;
};

/**
 * Deals a hand from explicit inputs (shared by startHand and replay). `stacks` are the start
 * stacks of the players in the hand; the deck depends on (seed, handNo) only.
 */
export function dealHandState(
  config: TableConfig,
  seed: number,
  handNo: number,
  button: SeatIndex,
  stacks: Readonly<Partial<Record<SeatIndex, Cents>>>,
  forced?: ForcedDeal,
): { hand: HandState; events: GameEvent[] } {
  const seats = SEAT_IDS.filter((s) => (stacks[s] ?? 0) > 0);
  for (const s of seats)
    if (stacks[s]! % config.chipUnit !== 0)
      throw new Error(
        `Seat ${s} stack ${stacks[s]} is not a multiple of the ${config.chipUnit}c chip unit`,
      );
  if (seats.length < 2) throw new Error('Need at least two funded seats to deal');
  const headsUp = seats.length === 2;
  const sbSeat = headsUp ? button : nextAfter(button, seats);
  const bbSeat = nextAfter(sbSeat, seats);
  const sbPos = seats.indexOf(sbSeat);
  const dealOrder = [...seats.slice(sbPos), ...seats.slice(0, sbPos)];
  const holeCards = holeCount(config);
  const [dealt] = dealDeck(seedRng(deriveSeed(seed, handNo, 0xdec)), dealOrder, holeCards, forced);

  const { sb, bb } = config.stakes;
  const events: GameEvent[] = [{ type: 'hand-start', handNo, button }];
  const players: PlayerState[] = seats.map((seat) => {
    const startStack = stacks[seat]!;
    return {
      seat,
      hole: dealt.hole[seat]!,
      startStack,
      stack: startStack,
      committedStreet: 0,
      committedHand: 0,
      status: 'active',
      acted: false,
      actedAt: 0,
    };
  });
  const post = (seat: SeatIndex, blind: 'sb' | 'bb', amount: Cents): void => {
    const i = players.findIndex((p) => p.seat === seat);
    const p = players[i]!;
    const paid = Math.min(amount, p.stack);
    players[i] = {
      ...p,
      stack: p.stack - paid,
      committedStreet: paid,
      committedHand: paid,
      actedAt: paid,
      status: paid === p.stack ? 'all-in' : 'active',
    };
    events.push({ type: 'post', seat, blind, amount: paid, allIn: paid === p.stack });
  };
  post(sbSeat, 'sb', sb);
  post(bbSeat, 'bb', bb);
  for (const seat of dealOrder) events.push({ type: 'deal-hole', seat, count: holeCards });

  const hand: HandState = {
    handNo,
    game: config.game,
    blindAmounts: { sb, bb },
    chipUnit: config.chipUnit,
    button,
    sb: sbSeat,
    bb: bbSeat,
    players,
    board: [],
    runout: dealt.board,
    phase: 'preflop',
    round: {
      street: 'preflop',
      currentBet: bb,
      lastFullRaise: bb,
      lastAggressor: null,
      toAct: null,
    },
    actions: [],
    result: null,
  };
  return { hand: advance(hand, bbSeat, events), events };
}

function holeCount(config: TableConfig): number {
  return GAMES[config.game].holeCards;
}

/** Deals the next hand: moves the button, tops bots up, posts blinds. `forced` is for scenes and replays. */
export function startHand(
  table: TableState,
  opts?: { forced?: ForcedDeal },
): { table: TableState; events: GameEvent[] } {
  if (table.hand && table.hand.phase !== 'complete')
    throw new Error('startHand: the current hand is still in progress');
  const base = table.hand?.phase === 'complete' ? settleTable(table, table.hand) : table;
  const { config } = base;
  const stacks: Partial<Record<SeatIndex, Cents>> = { ...base.stacks };
  for (const s of config.seats) {
    const have = stacks[s.seat] ?? 0;
    if (s.kind === 'bot' && have < config.botTopUpTo) stacks[s.seat] = config.botTopUpTo;
  }
  const funded: SeatIndex[] = config.seats
    .map((s) => s.seat)
    .filter((s) => (stacks[s] ?? 0) > 0)
    .sort((a, b) => a - b);
  if (funded.length < 2) throw new Error('Need at least two funded seats to deal');
  const button = nextAfter(base.button, funded);
  const handNo = base.handNo + 1;
  const playing: Partial<Record<SeatIndex, Cents>> = {};
  for (const s of funded) playing[s] = stacks[s]!;
  const { hand, events } = dealHandState(config, base.seed, handNo, button, playing, opts?.forced);
  return { table: { ...base, handNo, button, stacks, hand }, events };
}

/** The only producer of `PublicHandState`: strips `runout` and every hole card but the viewer's. */
export function publicView(hand: HandState, viewer: SeatIndex): PublicHandState {
  const { runout: _runout, players, ...rest } = hand;
  void _runout;
  return {
    ...rest,
    players: players.map(({ hole: _hole, ...p }) => p),
    viewer,
    viewerHole: players.find((p) => p.seat === viewer)?.hole ?? [],
  };
}

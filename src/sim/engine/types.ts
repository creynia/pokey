// ===== src/sim/engine/types.ts — FROZEN. Changes go through main. =====
// Copied from simulator.md §2.2 with decisions.md §3 applied (R1, R5, R9, R10); see docs/design/wp0-notes.md.
export type Cents = number; // integer cents; $1 = 100
/** R1: every amount in the engine is a multiple of this many cents (5¢). */
export const CHIP_UNIT: Cents = 5;

// ---------- cards (identical to holdumb) ----------
/** 0..51 = rank * 4 + suit. */
export type Card = number;
/** 0 = deuce … 8 = ten, 9 = jack, 10 = queen, 11 = king, 12 = ace. */
export type Rank = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
/** 0 = spades, 1 = hearts, 2 = diamonds, 3 = clubs (the order of 'shdc'). */
export type Suit = 0 | 1 | 2 | 3;
/** 'As', 'Td', '7c'. */
export type CardCode = string;
export const RANK_CHARS = '23456789TJQKA';
export const SUIT_CHARS = 'shdc';

// ---------- games ----------
export type GameId = 'nlhe' | 'plo4' | 'plo5' | 'plo8' | 'plo5-8';
export const GAME_IDS: readonly GameId[] = ['nlhe', 'plo4', 'plo5', 'plo8', 'plo5-8'];
export type BettingStructure = 'no-limit' | 'pot-limit';
export interface GameDef {
  id: GameId;
  label: string;          // 'No-Limit Hold'em', 'Pot-Limit Omaha', 'PLO5', 'PLO Hi-Lo', 'Big O'
  short: string;          // 'NLHE', 'PLO', 'PLO5', 'PLO8', 'Big O'
  holeCards: 2 | 4 | 5;
  structure: BettingStructure;
  /** Omaha: exactly two hole cards + three board cards. Hold'em: best five of seven. */
  exactlyTwo: boolean;
  /** 8-or-better low splits the pot. */
  hiLo: boolean;
}

// ---------- hand values ----------
export type HandCategory =
  | 'high-card' | 'pair' | 'two-pair' | 'trips' | 'straight'
  | 'flush' | 'full-house' | 'quads' | 'straight-flush' | 'royal-flush';
export const HAND_CATEGORIES: readonly HandCategory[] = [
  'high-card', 'pair', 'two-pair', 'trips', 'straight',
  'flush', 'full-house', 'quads', 'straight-flush', 'royal-flush',
];
/** Packed: category << 20 | k1 << 16 | k2 << 12 | k3 << 8 | k4 << 4 | k5. Larger wins; equal ties. */
export type HandValue = number;
/**
 * 8-or-better low, packed so that SMALLER IS BETTER: the five distinct low ranks (ace = 1 … eight
 * = 8), highest first, one nibble each: 8-6-4-2-A = 0x86421, the wheel 5-4-3-2-A = 0x54321.
 * No qualifying low = null.
 */
export type LowValue = number;
export interface ShowdownHand {
  hi: HandValue;
  hiCategory: HandCategory;
  hiCards: readonly Card[];       // the five cards that make the high hand, display order
  lo: LowValue | null;            // only in hi-lo games
  loCards: readonly Card[] | null;
}

// ---------- table configuration ----------
export type SeatIndex = 0 | 1 | 2 | 3 | 4 | 5; // seat 0 is always the hero's chair at the bottom
export type StakesId = '0.5/1' | '1/2' | '2/5';
export interface Stakes { id: StakesId; sb: Cents; bb: Cents }
export interface TableConfig {
  game: GameId;
  stakes: Stakes;
  /** Smallest amount the engine accepts; every bet, pot and split is a multiple of it. Default CHIP_UNIT (5, R1). */
  chipUnit: Cents;
  /** 2..6 occupied seats; seats not listed are empty chairs. */
  seats: readonly SeatConfig[];
  /** Bots refill to this at hand start when below it (S4). Default 100 bb. */
  botTopUpTo: Cents;
}
export interface SeatConfig {
  seat: SeatIndex;
  name: string;                   // 'You', 'Rita (Rock)'
  kind: 'hero' | 'bot';
  /** Bot style id (bots/types.ts BotStyleId); null for the hero. */
  style: string | null;
}

// ---------- between-hands table state ----------
export interface TableState {
  config: TableConfig;
  seed: number;
  handNo: number;                 // hands started so far (the next hand is handNo + 1)
  button: SeatIndex;              // button of the LAST hand (the next hand moves it on)
  stacks: Readonly<Partial<Record<SeatIndex, Cents>>>;
  hand: HandState | null;         // the hand in progress or the last completed one
}

// ---------- in-hand state ----------
export type Street = 'preflop' | 'flop' | 'turn' | 'river';
export type Phase = Street | 'showdown' | 'complete';
export type PlayerStatus = 'active' | 'folded' | 'all-in';
export interface PlayerState {
  seat: SeatIndex;
  hole: readonly Card[];          // engine-private: UIs show only the hero's until reveal
  startStack: Cents;
  stack: Cents;                   // behind, not counting chips committed this hand
  committedStreet: Cents;         // in front of the player on this street
  committedHand: Cents;           // total put in this hand (for side pots)
  status: PlayerStatus;
  /** Acted voluntarily on this street (posting a blind is not acting). */
  acted: boolean;
  /** committedStreet right after this player's last action on this street (reopening rule §2.4). */
  actedAt: Cents;
}
export interface BettingRound {
  street: Street;
  currentBet: Cents;              // the amount to match (preflop at least the big blind)
  lastFullRaise: Cents;           // size of the last full bet/raise increment (>= bb)
  lastAggressor: SeatIndex | null;
  toAct: SeatIndex | null;        // null when the round is closed
}
export interface HandState {
  handNo: number;                 // 1-based
  game: GameId;
  /** Blind amounts and chip unit of this hand (legalActions / validateAction read them). */
  blindAmounts: { sb: Cents; bb: Cents };
  chipUnit: Cents;
  button: SeatIndex;
  sb: SeatIndex;
  bb: SeatIndex;
  players: readonly PlayerState[];  // occupied seats in seat order
  board: readonly Card[];         // 0, 3, 4 or 5 cards shown
  /** Engine-private full runout (5 cards); UIs read `board`. */
  runout: readonly Card[];
  phase: Phase;
  round: BettingRound;
  actions: readonly ActionRecord[]; // voluntary actions this hand, in order
  result: HandResult | null;      // set when phase becomes 'complete'
}

// ---------- actions ----------
export type ActionType = 'fold' | 'check' | 'call' | 'bet' | 'raise';
/** `to` = the player's total committed on this street after the action (bet and raise only). */
export interface Action { seat: SeatIndex; type: ActionType; to?: Cents }
export interface ActionRecord extends Action {
  street: Street;
  /** Chips actually added by this action. */
  added: Cents;
  allIn: boolean;
  /** A bet/raise all-in smaller than a full raise (does not reopen the betting). */
  incomplete: boolean;
}
export interface AggressiveOption {
  type: 'bet' | 'raise';
  minTo: Cents;                   // smallest legal total (or allInTo when it is smaller)
  maxTo: Cents;                   // NL: all-in; PL: min(pot-size total, all-in)
  allInTo: Cents;
  potTo: Cents;                   // pot-size total (PL max before the stack cap; NL "Pot" preset)
}
export interface LegalActions {
  seat: SeatIndex;
  toCall: Cents;                  // currentBet - committedStreet (before the stack cap)
  canFold: boolean;               // false when checking is free (fold is never offered then)
  canCheck: boolean;
  /** Chips a call adds (capped by the stack); 0 when no call is possible. */
  call: Cents;
  callIsAllIn: boolean;
  aggressive: AggressiveOption | null;  // null when betting is closed to this player
  /** Pot the player could win if they call now (main + side pots they are eligible for). */
  potIfCall: Cents;
}
export type RejectCode =
  | 'hand-complete' | 'not-your-turn' | 'unknown-seat'
  | 'cannot-check' | 'nothing-to-call' | 'cannot-fold-free'
  | 'betting-closed' | 'bet-when-facing-bet' | 'raise-without-bet'
  | 'below-minimum' | 'above-maximum' | 'not-multiple-of-unit' | 'missing-amount';
export type Validation = { ok: true } | { ok: false; code: RejectCode; message: string };

// ---------- pots and results ----------
export interface Pot {
  amount: Cents;
  eligible: readonly SeatIndex[];  // live players who contributed to every layer of this pot
}
export interface PotAward {
  pot: number;                     // 0 = main pot, 1.. side pots
  amount: Cents;
  half: 'whole' | 'hi' | 'lo';
  winners: readonly SeatIndex[];
  shares: readonly Cents[];        // same order as winners (odd chips already placed)
}
export interface HandResult {
  showdown: boolean;               // false when everyone else folded
  hands: Readonly<Partial<Record<SeatIndex, ShowdownHand>>>; // live hands at showdown
  awards: readonly PotAward[];
  uncalled: { seat: SeatIndex; amount: Cents } | null;
  net: Readonly<Partial<Record<SeatIndex, Cents>>>;           // final stack - start stack
}

// ---------- events (UI animation + scene conditions) ----------
export type GameEvent =
  | { type: 'hand-start'; handNo: number; button: SeatIndex }
  | { type: 'post'; seat: SeatIndex; blind: 'sb' | 'bb'; amount: Cents; allIn: boolean }
  | { type: 'deal-hole'; seat: SeatIndex; count: number }
  | { type: 'action'; record: ActionRecord }
  | { type: 'street'; street: Exclude<Street, 'preflop'>; cards: readonly Card[] }
  | { type: 'uncalled'; seat: SeatIndex; amount: Cents }
  | { type: 'reveal'; seat: SeatIndex; hand: ShowdownHand }
  | { type: 'award'; award: PotAward }
  | { type: 'hand-end'; result: HandResult };

// ---------- RNG and forced deals ----------
export interface RngState { s: readonly [number, number, number, number] }
/** Any subset; free slots are dealt from the seeded shuffle of the remaining cards. */
export interface ForcedDeal {
  hole?: Readonly<Partial<Record<SeatIndex, readonly CardCode[]>>>;
  board?: readonly CardCode[];     // 1..5 cards: flop, flop, flop, turn, river
}

// ---------- hand record (history, replay, export) ----------
export interface HandRecord {
  v: 1;
  config: TableConfig;
  seed: number;
  handNo: number;
  button: SeatIndex;
  startStacks: Readonly<Partial<Record<SeatIndex, Cents>>>;
  forced?: ForcedDeal;
  /** Compact action string, e.g. 'r250 c f c|x b300 c|x x|b800 f' (§2.7). */
  actions: string;
  /** Advice verdicts for the hero's decisions, in action order (stored when they were shown). */
  verdicts?: readonly { i: number; tier: VerdictCode; regretCbb: number }[];
}

// ---------- public view of a hand (R5) ----------
/**
 * What a bot or the advice may see (R5, option a: hidden by type). No `runout` (the future board is
 * unreachable) and no `hole` on any player: other players carry no hole cards at all, and the
 * viewer's own are in `viewerHole`. `board` is the cards shown so far. Showdown reveals belong in
 * the event log and the HandRecord, never here. `publicView` (engine) is the only producer.
 */
export type PublicPlayerState = Omit<PlayerState, 'hole'>;
export interface PublicHandState extends Omit<HandState, 'runout' | 'players'> {
  players: readonly PublicPlayerState[];
  viewer: SeatIndex;
  viewerHole: readonly Card[];
}

// ---------- hand history ids (R10) ----------
/** `${seed}-${handNo}`; `#/play?...&hand=<id>` opens that replay. */
export type HandRecordId = `${number}-${number}`;

// ---------- lifetime play statistics (R9; persisted per game under PersistedV1.play.stats) ----------
/** Verdict codes as in HandRecord.verdicts: best, close, small, costly (m), blunder (x). */
export type VerdictCode = 'b' | 'c' | 's' | 'm' | 'x';
export interface PlayStats {
  hands: number;
  /** Lifetime result in cents (hero stack at hand end minus at hand start, summed). */
  netCents: Cents;
  /** Manual rebuys (a rebuy is a 100 bb buy-in from the bankroll, R12). */
  rebuys: number;
  /** Bankroll resets after busting (R12). */
  resets: number;
  /** Hands where the hero voluntarily put chips in preflop / raised preflop. */
  vpipHands: number;
  pfrHands: number;
  /** Showdown counters and the split of the result by whether the hand reached showdown. */
  showdownHands: number;
  showdownWins: number;
  netShowdownCents: Cents;
  netNoShowdownCents: Cents;
  /** Hero decisions by verdict tier, and total regret in hundredths of a big blind. */
  verdicts: Record<VerdictCode, number>;
  regretCbb: number;
}

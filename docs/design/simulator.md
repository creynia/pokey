# pokey: Simulator Design

Design spike for the Play tab and the lesson scenes: a 2–6 seat cash-game simulator for **NLHE,
PLO4, PLO5, PLO8 and Big O** against rule-based bots, with an advice sheet (equity vs the bots'
likely ranges, pot odds, required equity, EV per option, a tiered verdict and a better alternative)
and hand-history replay.

Scope of this file: everything inside `src/sim/{engine,math,bots,scene,worker}` plus the table UI
in `src/sim/ui`. `architecture.md` owns the shell, storage, routes, the worker *transport* and the
repo layout; `curriculum.md` owns lesson prose, charts and decks. Where this doc and
`architecture.md` disagree inside `src/sim/{engine,math,bots,scene,ui}`, this doc wins
(architecture §10.2); `decisions.md` wins over both.

Every number here was checked by exact arithmetic or exhaustive enumeration. The scratch programs
are in `/tmp/claude-0/s/738522005153/scratchpad/simulator/` (`counts.c`, `omaha.c`, `hu.c`,
`omhu.c`, `nums.py`, `nums2.py`, `ranges.py`, `bench.mjs`). Monte Carlo figures are labelled
"simulated, n = …".

---

## 0. Decisions at a glance

| # | Topic | Decision (user answers in **bold**) |
|---|---|---|
| S1 | Game ids | **`nlhe`, `plo4`, `plo5`, `plo8` (4-card Omaha Hi-Lo 8-or-better), `plo5-8` (5-card Hi-Lo, shown as "Big O")**. All Omaha games are pot-limit; NLHE is no-limit. |
| S2 | Stakes | **$0.50/$1 (50/100 cents), buy-in 100 bb ($100)** by default. Presets `0.5/1` (default), `1/2`, `2/5`. With $0.50/$1, $1 = 1 bb, so dollar and bb figures match. Chip unit 10 cents. |
| S3 | Rake | **None in v1.** No rake field in the contract; rake is lesson-only. |
| S4 | Hero money | **Fixed bankroll, no auto top-up for the hero.** Start: bankroll $1,000 (10 buy-ins). Buy in for 100 bb from it; the stack carries over between hands. Between hands: **Top up** (to 100 bb, if the stack is below it) and **Rebuy** (when the stack is below 1 bb). **Busted** = stack < 1 bb and bankroll < 20 bb (the minimum buy-in): the sheet offers **Reset bankroll** (stats archived). Bots auto top up to 100 bb at the start of each hand. |
| S5 | Bots | **Five styles: `rock`, `station`, `tag`, `lag`, `maniac`. Default table `mixed` (seeded random style per seat), per-seat override.** Deterministic given the seed. |
| S6 | Pacing | **~600 ms per bot action (`normal`), 150 ms (`fast`), 0 (`instant`); tap to skip; OS reduced motion = instant.** |
| S7 | Confirm | **One tap acts. The advice sheet opens as a confirm step only for tiers covered by `confirmOn` (`all` / `costly` = costly+blunder (default) / `blunder` / `never`). Lessons override.** holdumb D39/D40. |
| S8 | History | **Last 50 hands in localStorage**, full replay, text export. |
| S9 | Layering | engine ← math ← bots ← scene ← ui (architecture §7.1). Advice needs the bot policy, but math must not import bots: math takes the policy as an injected function (`PolicyFn`, §3.4); the worker's `advice` job wires them. |
| S10 | One source of truth | Advice reads legal actions, call amounts, pot-limit maxima and pots from the engine (`legalActions`, `potsOf`), and the ranges it assumes are the bots' own policy (§4.5). No separate rules model. |
| S11 | Exact vs simulated | Exact when the enumeration fits a work budget (§3.2); otherwise seeded Monte Carlo with n and a 95% interval shown. |

---

## 1. What to reuse from holdumb

holdumb is the same owner, MIT, and already solved the plumbing. Reuse rule: **copy, then
rename**; never import across repos.

| holdumb file | pokey | Notes |
|---|---|---|
| `engine/cards.ts` (Card 0..51 = rank·4+suit, `parseCard`, `cardCode`, `cardName`, `FULL_DECK`) | **copy verbatim** → `engine/cards.ts` | Same encoding, same `'As'` codes. |
| `engine/rng.ts` (splitmix32 seeding, xoshiro128\*\*, `randBelow`, `shuffle`) + tests | **copy verbatim** | Add `deriveSeed(seed, ...ints)` (§2.8). WP0 already copies it (architecture §10.1). |
| `engine/deck.ts` (`dealHand`: forced slots, then Fisher–Yates of the rest) | **port** → `engine/deck.ts` | Generalise slots to `seats × holeCards + 5`; same "forced first, shuffle the rest" contract. |
| `engine/evaluator.ts` (`evalMasks`, packed `HandValue`, `categoryOf`, `evaluateN`, `describeHand`) + exhaustive tests (2,598,960 / 7,462 / 133,784,560) | **copy verbatim** → `engine/eval/high.ts` | Keeps `royal-flush` as category 9 (it orders correctly above other straight flushes). My C port of the same algorithm reproduces every category count (§2.9). |
| `engine/money.ts` (`formatMoney`, `formatPct`) | **copy** | |
| `engine/job.ts` (`Progress`, generator `Job`) | **copy verbatim** | |
| `math/fraction.ts` (bigint `Fraction`, ops, `toFixed`) + tests | **copy verbatim** | Exact pot odds, required equity, exact equities. |
| `math/tiers.ts` | **pattern only** | New thresholds in bb (§3.7). |
| `worker/{protocol,client,runner,host,jobs,ev.worker,transport-*}.ts` | **copy** (architecture WP0) | New `EvJobs` (§3.9). `runSliced`, latest-wins keys, LRU, in-thread fallback, `?worker&inline` IIFE for `file://` unchanged. |
| `scene/{runner,validate,gate}.ts` | **pattern** | Same runtime shape (step index, counters, `observe`, `isSatisfied`, `gateAction`), new conditions and matchers (§6). `validate.ts`'s strict unknown-key walker is reused as-is. |
| `scene/driver.ts` (`SimDriver`) | **pattern** | New `TableDriver` (§6.5): engine + bots + advice client + scene runner. |
| `ui/Card.tsx` (SVG suits as paths, 4-colour, `plays` dimming, a11y names) | **copy**, add `size: 'hero' \| 'board' \| 'mini'` presets | |
| `ui/{ActionBar,EvSheet,TierBadge,Toasts,StatusBar,StepPanel,HandHistory}.tsx`, `ui/evsheet/*`, `ui/animation.ts`, `ui/announcer.ts`, `ui/shortcuts.ts`, `ui/hooks/useEvSheet.ts` | **port** | Structure and a11y are right; content changes (poker options, sizing, ranges). |
| `ui/layouts/{portrait,landscape,index,types}.ts` | **pattern** | New 6-seat geometry (§5). |
| `math/enumerate.ts`, `math/preflop.ts`, `strategy/**`, `ui/{Felt,BetCircle,ChipRack,…}` | **drop** | UTH-specific. |

Write new: table state machine (blinds, button, NL/PL sizing, incomplete raises, side pots,
hi-lo splits), Omaha and low evaluators, ranges and equity vs ranges, the advice EV model, bots,
the 6-max felt, sizing controls, scene types.

---

## 2. Engine (`src/sim/engine/`, pure, no DOM)

### 2.1 Files

```
engine/
  types.ts            FROZEN contract (§2.2)
  cards.ts rng.ts money.ts job.ts         (holdumb copies)
  games.ts            GAMES registry (GameDef per GameId), STAKES presets
  deck.ts             dealDeck(rng, seats, holeCards, forced) -> DealtCards
  eval/high.ts        holdumb evaluator (5–7 cards)
  eval/omaha.ts       omahaHigh(hole, board), omahaPairTable(board, unseen)
  eval/low.ts         low8(cards5) / omahaLow(hole, board) / holdemLow (unused in v1 games)
  eval/index.ts       evaluateShowdown(game, hole, board) -> ShowdownHand
  table.ts            createTable, seatPlayers, startHand (blinds, button), topUps
  betting.ts          legalActions, validateAction, applyAction, round/street transitions
  pots.ts             potsOf(players) -> Pot[] (main + side), uncalled-bet return
  showdown.ts         awardPots (hi, hi-lo halves, odd chips), showOrder
  log.ts              HandRecord, encodeActions/decodeActions, replayHand, exportText
  index.ts            barrel
```

### 2.2 `types.ts` (FROZEN; WP0 copies it verbatim)

```ts
// ===== src/sim/engine/types.ts — FROZEN. Changes go through main. =====
export type Cents = number; // integer cents; $1 = 100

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
  /** Smallest amount the engine accepts; every bet, pot and split is a multiple of it. Default 10. */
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
  verdicts?: readonly { i: number; tier: 'b' | 'c' | 's' | 'm' | 'x'; regretCbb: number }[];
}
```

`DecisionTier` codes in `HandRecord.verdicts` are `b`est, `c`lose, `s`mall, costly (`m`istake),
blunder (`x`), as in holdumb's log; `regretCbb` is regret in hundredths of a big blind (integer).

### 2.3 Hand flow

1. `startHand(table)`: hand number `n = handNo + 1`. Bots below `botTopUpTo` are refilled
   (the hero never is; S4). The engine deals in any seat with chips (a short stack posts all-in);
   the driver, not the engine, blocks the hero below 1 bb and shows the Rebuy sheet first.
2. **Button** moves to the next occupied seat clockwise (hand 1: the seat given by the scene or
   seat drawn from the hand-1 RNG stream). Fixed seats, so no dead-button cases arise.
3. **Blinds**: SB = first occupied seat after the button, BB the next. **Heads-up** (2 seats): the
   button posts the SB, acts first preflop and last postflop. A short stack posts all-in for less;
   `currentBet` is still the full big blind and `lastFullRaise = bb`.
4. **Deal**: `deck.ts` deals `holeCards` to each seat one card at a time starting with the SB, then
   the five board cards (no burn cards; they change no probability). Forced cards are placed in
   their slots first (§2.8).
5. **Preflop** action starts at the first seat after the BB (heads-up: the button). **Postflop**
   action starts at the first live seat after the button. Players who are all-in are skipped.
6. A **round closes** when every `active` player has `acted` and `committedStreet === currentBet`
   (all-in players need not match). If at most one player is `active` and nobody faces a bet, no
   further betting happens: the remaining board is dealt (events in order) and the hand goes to
   showdown.
7. If all but one player fold, the last one wins every pot without showing (`showdown: false`).
8. **Uncalled bet**: at the end of a round, the part of the top bet no one matched returns to its
   owner (`uncalled` event) before pots are formed.
9. Showdown (§2.5); `hand-end` with `HandResult`; stacks written back to `TableState.stacks`.

### 2.4 Bet sizing and the reopening rule (`betting.ts`)

Notation for the player to act: `S` = stack behind, `c` = `committedStreet`, `B` = `currentBet`,
`toCall = B − c`, `P` = all chips already in the pot from earlier streets **plus** every player's
`committedStreet` on this street.

- **Check** iff `toCall = 0`. **Fold** is offered only when `toCall > 0` (folding for free is
  rejected with `cannot-fold-free`; the UI never shows it).
- **Call** adds `min(toCall, S)`; all-in if that is `S`.
- **Aggressive option exists** iff (a) `S > toCall` (chips left after calling), (b) at least one
  other `active` player has chips behind, and (c) the betting is open to this player:
  `!acted || B − actedAt ≥ lastFullRaise`. Rule (c) is the TDA "an all-in of less than a full raise
  does not reopen the betting for players who already acted", applied cumulatively: several short
  all-ins that together reach a full raise do reopen it.
- **No-limit**: `minTo = B === 0 ? bb : B + lastFullRaise` (postflop opening bet at least one big
  blind; a short all-in "bet" smaller than bb leaves `B < bb`, and then the minimum is `bb`, treated
  as a full bet). `maxTo = allInTo = c + S`. If `allInTo < minTo` the only aggressive amount is
  all-in (an incomplete raise).
- **Pot-limit**: `potTo = B + P + toCall` (call first, then raise by the whole pot), and
  `maxTo = min(potTo, c + S)`. `minTo` as in NL.
  Checks: UTG pot-open at 0.5/1 = **3.5 bb**; the button re-potting that = **12 bb**; a pot-size
  raise of a 5 bet into 10 = **25** (exact, `nums2.py`).
- A bet/raise to `to` with `to − B ≥ lastFullRaise` (or `B = 0` and `to ≥ bb`) is **full**: it sets
  `lastFullRaise = to − B` (for a bet, `to`), `lastAggressor`, and reopens the round for everyone.
  An all-in below that is **incomplete**: `B` rises, `lastFullRaise` is unchanged, players who
  already acted must call or fold unless rule (c) holds.
- Amounts must be multiples of `chipUnit` (all-in amounts are exempt: stacks can be any cents after
  odd-chip splits).
- `validateAction` returns the **first** failure in the order of `RejectCode` with a plain message
  ("The minimum raise is to $4.00."). Bots, the UI, scenes and the advice all call it.

Worked reopening example (pinned test): blinds 50/100, A bets 1000, B all-in 1500 (incomplete:
needs 2000), C all-in 2200 (incomplete over 1500), back to A: `B − actedAt = 2200 − 1000 = 1200 ≥
1000` so A may raise, minimum to 3200. If C had folded instead, A faces 500 < 1000: call or fold only.

### 2.5 Pots, showdown, splits, odd chips (`pots.ts`, `showdown.ts`)

- **Side pots** by layering `committedHand` of every player who put chips in (folded players'
  chips stay in the layers they reached but they are not eligible): sort the distinct all-in
  levels, each layer forms a pot whose eligible set is the live players who committed at least that
  level. Adjacent pots with identical eligible sets merge.
- **High** (`nlhe`, `plo4`, `plo5`): each pot goes to the best `hi` among its eligible players.
- **Hi-lo** (`plo8`, `plo5-8`): per pot, if any eligible player has a qualifying low, the pot splits
  into a hi half and a lo half; otherwise the whole pot goes high. A player can win both halves
  (scoop) or share either (quartering arises naturally).
- **Odd chips**, in units of `chipUnit` `u`: a pot of `k` units splits hi = ⌈k/2⌉, lo = ⌊k/2⌋
  (**the odd unit goes high**). A half (or whole pot) of `m` units shared by `w` winners gives each
  ⌊m/w⌋ units, and the remaining `m mod w` units go one each to the tied winners **in seat order
  starting left of the button**. A pot that is not a multiple of `u` (possible only through an
  all-in of odd cents) puts its sub-unit remainder on the first winner in that order.
- **Show order** (for the replay animation and copy): the last aggressor on the river shows first,
  else the first live player left of the button; then clockwise. pokey **reveals every live hand**
  at showdown (no mucking; it is a learning tool). Folded hands are revealed in the hand review
  (setting `showFoldedInReview`, default on).

### 2.6 Evaluators (`eval/*`)

- **High, 5–7 cards**: holdumb's bitmask `evalMasks` (no tables, no allocation). Hold'em = best 5 of
  the 7.
- **Omaha high** (`omahaHigh(hole, board)`): max over C(h,2) hole pairs × C(5,3) = 10 board triples
  of the 5-card value: **60** evaluations for 4 cards, **100** for 5. Hot path for enumeration:
  `omahaPairTable(board, unseen)` evaluates every unseen pair once (C(n,2) × 10) and a holding's
  value is then the max of its 6 (or 10) pair entries; a whole PLO4 river range (123,410 holdings)
  costs 15 ms in Node (`bench.mjs`; budget 5× on a phone).
- **Low 8-or-better** (`low8`): five cards of **distinct** ranks all ≤ 8 (ace low; straights and
  flushes don't count against a low). Omaha low (`omahaLow`): exactly two hole cards of distinct
  low ranks + three board cards of distinct low ranks, all five distinct; best (smallest
  `LowValue`) over all pairs × triples; done on rank masks, so it is cheap. A board can make a low
  for someone only if it has at least 3 distinct low ranks: **664/1105 ≈ 60.09%** of flops-to-river
  boards (1,561,728 of 2,598,960, exact).
- `evaluateShowdown(game, hole, board)` → `ShowdownHand` with the cards used (for the "plays"
  highlight and the copy "Ace-high flush using A♠ 9♠").

### 2.7 Event log, record, replay (`log.ts`)

- `applyAction(hand, action) → { hand, events }` is pure; `startHand` likewise. Bots and the UI
  never mutate state.
- **Compact action string**: per street, space-separated tokens, streets separated by `|`:
  `f` fold, `x` check, `c` call, `b<to>` bet, `r<to>` raise, `to` in cents. Blinds are implicit.
- `replayHand(record) → { states: HandState[]; events: GameEvent[][] }`: re-deals from
  `(seed, handNo, forced)`, re-applies each action through `validateAction` (a record that fails
  validation throws: replay is a test oracle), returns every intermediate state for the replay
  stepper. Determinism test: 2,000 random seeded hands with random legal actions replay to
  byte-identical `HandResult`s.
- `exportText(record)` writes a PokerStars-like text (header with game/stakes, seats and stacks,
  `*** HOLE CARDS ***`, actions in dollars, board, showdown, summary) for copy/share.

### 2.8 RNG streams and forced decks

- `deriveSeed(seed, ...k)` folds integers through splitmix32 (holdumb's mixer) into one u32.
- **Deck** of hand `n`: `seedRng(deriveSeed(seed, n, 0xDEC))`. The deck depends only on the table
  seed and hand number, **never on actions**: replaying a hand with different hero choices sees the
  same cards (needed for "what if" in the review and for fair style comparisons).
- **Bot decisions**: each bot draws from `seedRng(deriveSeed(seed, n, 0xB07, seat))`, advanced once
  per decision. Bot choices depend on the public state and their own cards only.
- **Advice** uses its own stream `deriveSeed(seed, n, 0xAD7, decisionIndex)` and **never** sees
  the deck or bot streams, so it cannot leak hidden cards or future bot choices.
- **Forced deals**: `ForcedDeal.hole[seat]` (exactly `holeCards` codes) and `board` (1–5 codes) fill
  their slots; the remaining cards are Fisher–Yates shuffled (exactly `52 − forced − 1` `randBelow`
  calls, as in holdumb) and fill the free slots in deal order. Duplicates or wrong counts throw.

### 2.9 Category counts the evaluator tests pin (exhaustive, `counts.c`, `omaha.c`)

Five and seven cards (hand categories, royal flush counted inside straight flush in this table;
royal: 4 five-card, 4,324 seven-card):

| Category | 5 cards (of 2,598,960) | 7 cards, best 5 (of 133,784,560) |
|---|---:|---:|
| Straight flush (incl. royal) | 40 | 41,584 |
| Four of a kind | 624 | 224,848 |
| Full house | 3,744 | 3,473,184 |
| Flush | 5,108 | 4,047,644 |
| Straight | 10,200 | 6,180,020 |
| Three of a kind | 54,912 | 6,461,620 |
| Two pair | 123,552 | 31,433,400 |
| One pair | 1,098,240 | 58,627,800 |
| High card | 1,302,540 | 23,294,460 |

Omaha (exactly two from hand), every (hole, five-card board) pair, computed by enumerating the
134,459 suit-canonical boards (weighted) and counting hole sets by the best category over their
pairs (independent-set counting on the 47 unseen cards; cross-checked by brute force on 45 spread
boards):

| Category | PLO4 (of 463,563,500,400 = C(52,5)·C(47,4)) | % | PLO5 (of 3,986,646,103,440 = C(52,5)·C(47,5)) | % |
|---|---:|---:|---:|---:|
| Straight flush | 411,293,760 | 0.0887 | 5,845,374,592 | 0.1466 |
| Four of a kind | 2,225,270,496 | 0.4800 | 28,693,457,712 | 0.7197 |
| Full house | 29,424,798,576 | 6.3475 | 381,206,810,304 | 9.5621 |
| Flush | 31,216,782,384 | 6.7341 | 382,907,839,304 | 9.6048 |
| Straight | 52,289,648,688 | 11.2799 | 607,873,573,392 | 15.2477 |
| Three of a kind | 40,712,657,408 | 8.7825 | 385,060,493,256 | 9.6588 |
| Two pair | 170,775,844,104 | 36.8398 | 1,499,524,587,864 | 37.6137 |
| One pair | 122,655,542,152 | 26.4593 | 664,484,779,176 | 16.6678 |
| High card | 13,851,662,832 | 2.9881 | 31,049,187,840 | 0.7788 |

Hi-lo: the hand + board makes a qualifying 8-or-better low (exactly two from hand) in
**161,374,983,168 / 463,563,500,400 = 20881856/59984925 ≈ 34.81%** (4 cards) and
**1,715,621,139,456 / 3,986,646,103,440 = 5106015296/11865018165 ≈ 43.03%** (5 cards).

The full Omaha tables are too slow for CI in JS; the tests pin them **per board** instead: for 50
fixed boards, the JS evaluator's exact counts over all C(47,4) holdings equal the C program's
(the C program prints them; they go into `eval/__fixtures__/omaha-boards.json`), plus a seeded MC
(n = 2,000,000) of the overall table within 4 standard errors per category.

---

## 3. Equity and advice (`src/sim/math/`, pure; heavy jobs in the worker)

### 3.1 Ranges

- **Hold'em**: `HoldemRange = Float64Array(1326)` of weights in [0,1], one per two-card combo
  (index = standard combo order of `c1 < c2`). Card removal: combos touching known cards get
  weight 0. Exact; small.
- **Omaha** (all four games): 270,725 (PLO4) or 2,598,960 (PLO5) holdings are too many to weight
  per decision on a phone, so a range is a **weighted particle set**: `M` holdings sampled
  uniformly from the cards the hero cannot see, each with a weight (the product of the bot's
  action probabilities, §4.5). `M = 2,000` per opponent. Particles are drawn once per opponent when
  the hand starts (advice stream), reweighted after every action of that opponent, and dropped
  (weight 0) when a board card collides. If the effective sample size
  `(Σw)²/Σw²` falls below 200 the range is **rejuvenated**: 4,000 fresh proposals are drawn and
  weighted through the whole action history (cost ≈ 4,000 × policy calls per past decision; fine in
  the worker). The UI labels Omaha ranges "sampled (n = 2,000)".
- **Range text** (`math/rangeText.ts`, shared with charts and bots): the standard notation
  `22+, A2s+, KTs+, ATo+, KQo, A5s:0.5` (pairs, suited, offsuit, `+` and `-` spans, optional
  weight). `parseRange` → 169-class weights → 1326-combo weights.

### 3.2 Equity (`equity.ts`)

**Definition.** The hero's **equity** is the expected share of the pot the hero would win if all
live players went to showdown with no more betting: average over the opponents' holdings (weighted
by their ranges, with card removal between them) and all remaining runouts of
`share = Σ over pot parts of (part fraction × 1/number of tied winners of that part)`.
- High games: one part (the whole pot).
- Hi-lo games: if any live player (in that deal) has a qualifying low, two parts of ½ each (hi and
  lo), else one part. Reported alongside: `hi` = expected share of the high half (or whole),
  `lo` = expected share of the low half when a low exists, `scoop` = P(hero's share is 1 and the
  pot was contested), `lowPossible` = P(some low qualifies).
- Equity ignores odd chips and side pots (the EV model applies the real pot structure, §3.5).

**Exact or Monte Carlo.** `plan(work)` with `work = (number of opponent holding tuples with
positive weight) × (number of runouts) × (evals per showdown)`. Exact if `work ≤ 4,000,000`
evaluator calls; otherwise Monte Carlo. Measured on Node (`bench.mjs`): Hold'em flop vs one full
range (1,070,190 showdowns, 2.1 M evaluations) took **134 ms**; a phone is 4–6× slower, so the
budget keeps exact jobs under ~1 s on a phone, and they run progressively (combos in
descending weight, partial results streamed).

| Spot | Method |
|---|---|
| Hold'em preflop, any number of opponents | MC (rule: work = 1326ⁿ × C(48,5)) |
| Hold'em flop/turn/river vs 1 range | **exact** (≤ 1081 × 990 runouts on the flop) |
| Hold'em turn/river vs 2 ranges | exact on the river (precompute each combo's value once, then pairs); MC on the turn |
| Hold'em 3+ opponents postflop | MC (river: exact when the combo product ≤ budget) |
| Omaha vs particles, river | **exact over the particle sets** (pair tables; 1 opponent: 2,000 lookups) |
| Omaha vs particles, turn, 1–2 opponents | exact over particles × 44 (or 43) rivers |
| Omaha preflop and flop, Omaha turn with 3+ opponents | MC |

"Exact over particles" is exact given the sampled range; the UI still says "sampled range".

**Monte Carlo.** Seeded (advice stream), sampling opponent holdings by weight (alias table) without
collisions and then the runout. Standard error per estimate `SE = sd/√n`; for a share in [0,1],
`SE ≤ 0.5/√n`. Worst-case 95% half-widths (`1.96 × 0.5/√n`): n = 1,000 → ±3.10 pp,
2,000 → ±2.19, 5,000 → ±1.39, 10,000 → ±0.98, 20,000 → ±0.69, 40,000 → ±0.49 (`nums2.py`).

**Phone budget** (a mid-range Android ≈ 5× slower than desktop Node):
- First estimate in **≤ 300 ms**: exact jobs that fit, or MC n = 2,000 (6-way Hold'em preflop:
  10,000 samples take 29 ms in Node, so 2,000 ≈ 30 ms on a phone). Omaha is ~60× the evaluator
  calls per player: an unoptimised 6-way PLO4 sample loop does 1,000 samples in 75 ms in Node
  (`bench2.mjs`), so the Omaha first estimate uses **n = 500** (95% ± 4.4 pp worst case).
- Refine progressively to n = 20,000 (Hold'em) / 5,000 (Omaha; PLO5 6-way about 3,000, ± 1.8 pp)
  or until 1.5 s, whichever is first;
  each update re-renders numbers ("≈ 38% ± 1.4, simulated, n = 5,000").
- Speculative start: as soon as the hero's turn is next (the bot before the hero acted), the worker
  starts the equity job, so it is usually ready when the action bar appears.

### 3.3 Precomputed tables and size budget

| Table | Contents | Size | Generator / check |
|---|---|---|---|
| `math/tables/he169.ts` | Each of the 169 Hold'em classes vs one random hand: exact win/tie/loss counts over all (opponent combo, board) pairs (2,097,572,400 per specific hand; class rows sum over its suit combos) | ≈ 6 kB | `tests/gen/he169.ts`, board-major algorithm: for each of the 2,598,960 boards evaluate all 1081 two-card holdings once, sort, derive each holding's W/T/L vs every other non-overlapping holding by rank counting with a per-card correction (≈ 2.8 × 10⁹ evaluations; minutes, not CI). CI pins rows. |
| `math/tables/ploPercentile.ts` | Per Omaha game, 201 quantiles (every 0.5%) of the bots' preflop score (§4.3) over all 270,725 (or 2,598,960) holdings, exact | ≈ 4 kB | `tests/gen/ploPercentile.ts` (seconds) |

Pinned exact values (C, `hu.c`; `equity = (2W + T) / 2N`):
- A♠A♥ vs random: W 1,781,508,418, T 11,402,312, L 304,661,670 of 2,097,572,400 →
  **893604787/1048786200 ≈ 85.2037%**.
- 7♥2♦ vs random: W 665,146,081, T 120,541,920, L 1,311,884,399 →
  **725417041/2097572400 ≈ 34.5836%**.

Head-to-head pins for the equity tests (all exact over C(48,5) = 1,712,304 boards):

| Matchup | W / T / L | Hero equity |
|---|---|---|
| A♠A♥ vs K♦K♣ | 1,388,072 / 6,538 / 317,694 | 29603/36432 ≈ 81.2555% |
| A♠K♠ vs Q♥Q♦ | 787,966 / 6,732 / 917,606 | 197833/428076 ≈ 46.2145% |
| A♠K♦ vs 2♥2♣ | 799,119 / 9,946 / 903,239 | 201023/428076 ≈ 46.9597% |
| K♠K♥ vs A♦K♣ | 1,191,993 / 13,510 / 506,801 | 299687/428076 ≈ 70.0079% |
| A♥K♥ vs J♣T♣ | 1,044,821 / 8,215 / 659,268 | 2097857/3424608 ≈ 61.2583% |
| 7♥2♦ vs A♠A♣ | 212,248 / 6,236 / 1,493,820 | 107683/856152 ≈ 12.5776% |

Omaha pins (exact over C(44,5) = 1,086,008 boards, `omhu.c`):
- PLO4 A♠A♥K♠K♥ vs J♦T♦9♣8♣: hero equity **166923/271502 ≈ 61.4813%** (wins 667,649, ties 86).
- PLO8 A♠2♠3♦K♦ vs A♣2♣Q♥J♥: hero share **2389621/4344032 ≈ 55.0093%**, scoops
  **5983/19393 ≈ 30.8513%** (335,048 boards). Exercises quartering: both hold A2.

**PLO preflop** has no equity table (16k+ suit classes per game is too large and not needed): the
advice uses MC vs ranges; charts of named PLO hand classes are the curriculum/charts spike's
labelled "simulated" tables. Total `math/tables` ≤ 16 kB, well inside architecture §6.4's 200 kB
for all generated tables.

### 3.4 What the advice is allowed to know (honesty)

The advice sees exactly what the hero sees: the hero's cards, the board, the public action history
and stacks, and each bot's **style** (shown on its seat plate). It does not see bot hole cards, the
deck, or bot RNG streams. The opponents' ranges are computed from **the bots' own policy code**
(§4.5): `math` declares

```ts
export type PolicyFn = (view: BotView, hole: readonly Card[]) => ActionDistribution;
```

(in `math/types.ts`, so math does not import bots) and the worker's `advice` job passes
`bots.policyFor(style)`. The range the advice assumes is the bot's actual behaviour, so the advice
is honest and, against these bots, correct up to the stated model limits.

### 3.5 Displayed metrics (exact definitions)

All money metrics are in **big blinds** (Fraction), shown with $ alongside (at $0.50/$1 they are
the same number). `P` = pot including every chip committed this street (the bet you face too);
`C` = chips a call adds (`LegalActions.call`); `Pw` = `LegalActions.potIfCall` (pot you can win
after calling, side pots you are not eligible for excluded).

- **Equity `E`**: §3.2, vs the live opponents' current ranges.
- **Pot odds**: `(Pw − C) : C`, shown as "3 : 1". **Required equity** `R = C / Pw`
  (= C / (P + C) when there are no side pots). Example: pot 10 bb, facing a 5 bb bet: P = 15,
  C = 5, R = 5/20 = **25%**.
- **EV of an option** = expected (final stack − current stack) in bb if the hero takes it now.
  So **EV(fold) = 0** by definition, and every other EV is relative to folding.
- **EV(call) when the call closes the action** (nobody can act after the hero on this street, or
  everyone else is all-in): `E × Pw − C`, assuming the rest of the hand is checked down.
  Example: E = 30% in the spot above: 0.3 × 20 − 5 = **+1 bb**. Exact when E is exact.
- **EV(check) when it closes the street**: `E × P`.
- **EV of everything else** (a bet, a raise, a check or call with players still to act):
  the **one-round model** (§3.6).
- **Model note shown under every EV**: "Assumes no betting after this round." Implied odds are not
  counted; when the hero is drawing (outs to a strong hand ≥ 4) and `E < R` the sheet adds an
  implied-odds hint: "You need to win about X bb more on later streets to make this call break
  even", from `E × (Pw + X) − C = 0`, i.e. **`X = C / E − Pw`** (exact from the same numbers).
  Example: Pw = 20, C = 5, E = 20%: X = 25 − 20 = 5 bb.

### 3.6 The one-round EV model (fold equity included)

For a candidate hero action `a` (from `legalActions`, at a size from the presets or the slider):

1. Apply `a` with the engine.
2. Each opponent still to act responds with the **distribution** `policy(view, holding)` for every
   holding in its range; the hero's own later responses in the same round follow the
   **responder**: facing a bet or raise of size `s`, call iff the call's closing EV
   (`E_s × Pw − C`, with `E_s` the equity against the raiser's range reweighted by its
   probability of making exactly that raise) is ≥ 0, else fold; the responder never re-raises.
   At most one bot raise after the hero's action is modelled; a further bot re-raise is treated as a
   call (stated in "Why?").
3. When the round closes, the hand is checked down: the hero gets `share × pot` per the engine's
   real pots.

**Heads-up (one opponent left)** this is computed **exactly over the range** (Hold'em combos or
Omaha particles), reusing the per-holding equities `E_h` from the equity job:

```
EV(bet to b) = Σ_h w_h [ f_h · P  +  k_h · (E_h · (P + b' + c') − b')  +  Σ_s ρ_{h,s} · X_s(h) ] / Σ_h w_h
```

where `P` = the pot before the hero's action, `b'` = chips the hero's bet adds, `c'` = chips the
opponent's call adds (capped by its stack, so all-in calls are exact), `f_h`, `k_h`, `ρ_{h,s}` = the policy's fold, call and raise-to-s
probabilities for holding `h`, and `X_s(h)` = the hero's result after the responder's choice for
size `s` (fold: `−b'`; call: `E_h · (pot after the call) − (b' + call)`), with the call-or-fold
choice made **once per s** from the aggregate over the range (the hero does not know `h`). Worked
check (no raises): pot 10, bet 7, fold 40%, call 60% with E = 35% vs the calling range:
0.4 × 10 + 0.6 × (0.35 × 24 − 7) = **+4.84 bb**.

**Multiway** (2+ opponents still live after `a`): Monte Carlo rollouts with common random numbers
across all candidate actions: sample a joint holding from the ranges, run the rest of the round
through the **real engine** with each bot's responses drawn from its policy distribution (advice
stream) and the responder for the hero, then check down with `R = 4` random runouts. n = 400
rollouts for the first estimate, up to 4,000 or 1.5 s. `SE` per option and per regret (paired) is
reported.

"Why?" shows the breakdown for bets and raises: P(everyone folds), P(called), P(raised), equity
when called, and the formula above with the numbers filled in.

### 3.7 Tiers and the better alternative (`tiers.ts`, `alternatives.ts`)

Candidate set = the engine's legal actions, with bet/raise sizes from the presets: NL
{min, ½ pot, ⅔ pot, pot, all-in}, PL {min, ½ pot, pot (max)}, plus the hero's slider size. The best
option is the highest EV; **regret** `r = EV(best) − EV(chosen)` in bb. With the paired standard
error `σ_r` (0 when exact):

| Tier | Code | Rule | Shown as |
|---|---|---|---|
| Best | `b` | r ≤ max(0.05 bb, 2σ_r) | "Best play" |
| Close | `c` | r ≤ 0.5 bb | "Close" |
| Small mistake | `s` | r ≤ 2 bb | "Small mistake" |
| Costly | `m` | r ≤ 6 bb | "Costly" + alternative card |
| Blunder | `x` | r > 6 bb | "Blunder" (red) + alternative card |

While the estimate is still refining, a tier that could change within 2σ is shown with "checking…"
and the confirm step waits for it (up to 1.5 s, then uses the current estimate). Text labels always
accompany colour.

**Better alternative** (tiers small and worse): the best option, phrased by type —
"Call is better by 2.4 bb: you need 25% and you have about 38%." If the best option has the same
action type and only the size differs, say so ("Bet ⅔ pot instead of all-in: +1.4 bb; your
action is right, the size isn't."). If the best is aggressive and a passive option is within
Close, mention both ("Raising is best; calling is close.").

Preflop with Hold'em also shows the **chart line** when the curriculum's chart covers the spot:
"Chart (TAG, CO): open". The TAG bot plays exactly those charts (§4.2), so the chart and the EV
agree in direction against TAG tables.

### 3.8 `math/types.ts` (FROZEN)

```ts
// ===== src/sim/math/types.ts — FROZEN. Changes go through main. =====
import type { ActionType, Card, Cents, GameId, HandState, SeatIndex, Action } from '../engine/types';

export interface Fraction { num: bigint; den: bigint }

// ----- ranges -----
export type HoldemRange = { kind: 'holdem'; weights: Float64Array };              // 1326 entries
export type ParticleRange = {
  kind: 'particles';
  holeCards: 4 | 5;
  cards: Uint8Array;       // M * holeCards card ids
  weights: Float64Array;   // M
};
export type Range = HoldemRange | ParticleRange;
export interface RangeSummary {
  seat: SeatIndex;
  combos: number;          // effective number of holdings (Σw for Hold'em, ESS for particles)
  pctOfHands: number;      // share of all starting hands, after card removal (display only)
  exact: boolean;          // false for particle ranges
  top: readonly { label: string; weight: number }[];  // e.g. 'AKs', 'sets', 'nut flush draw'
  grid?: Float64Array;     // Hold'em: 169 class weights for the 13×13 view
}

// ----- the bot policy as math sees it (bots implement it) -----
export interface BotView {
  game: GameId;
  hand: HandState;         // with every hole card except the acting bot's own REMOVED
  seat: SeatIndex;
  style: string;
}
export interface ActionDistribution {
  /** Probabilities sum to 1; amounts are legal totals from legalActions. */
  options: readonly { type: ActionType; to?: Cents; p: number }[];
}
export type PolicyFn = (view: BotView, hole: readonly Card[]) => ActionDistribution;

// ----- equity -----
export interface Estimate {
  value: number;           // in [0,1] (or bb for EVs)
  exact: Fraction | null;  // set when computed exactly
  se: number;              // 0 when exact
  n: number;               // samples (0 when exact)
}
export interface EquityRequest {
  game: GameId;
  hero: readonly Card[];
  board: readonly Card[];
  dead?: readonly Card[];
  opponents: readonly Range[];
  seed: number;
  maxMs?: number;
}
export interface EquityResult {
  equity: Estimate;        // pot share
  hi: Estimate;
  lo: Estimate | null;     // hi-lo games
  scoop: Estimate | null;
  lowPossible: Estimate | null;
  perHolding?: Float64Array; // heads-up: E_h per range entry (used by the EV model)
  method: 'exact' | 'exact-over-sample' | 'mc';
}

// ----- advice -----
export type DecisionTier = 'best' | 'close' | 'small' | 'costly' | 'blunder';
export interface OptionKey { type: ActionType; to?: Cents; preset?: 'min' | 'half' | 'two-thirds' | 'pot' | 'all-in' | 'custom' }
export interface OptionAdvice {
  option: OptionKey;
  ev: Estimate;            // bb, relative to folding now
  regret: Estimate;        // bb vs the best option (paired)
  tier: DecisionTier;
  provisional: boolean;    // tier could still change within 2σ
  foldEquity?: { allFold: number; called: number; raised: number; equityWhenCalled: number };
  model: 'closing-exact' | 'closing' | 'heads-up-exact' | 'rollout';
}
export interface AdviceRequest {
  hand: HandState;         // hero's view: opponents' hole cards REMOVED
  hero: SeatIndex;
  styles: Readonly<Partial<Record<SeatIndex, string>>>;
  candidates: readonly Action[];   // from legalActions + presets + the slider size
  seed: number;            // advice stream
  maxMs?: number;
}
export interface Advice {
  equity: EquityResult;
  potOdds: { pot: Cents; call: Cents; ratio: Fraction; required: Fraction } | null; // null when no bet faced
  options: readonly OptionAdvice[];
  best: OptionKey;
  ranges: readonly RangeSummary[];
  impliedOddsNeeded?: Fraction;    // bb to win later to break even on the call (§3.5)
  chartLine?: string;              // 'Chart (TAG, CO): open'
  done: boolean;                   // false for a progressive partial result
}
```

### 3.9 Worker jobs (`worker/protocol.ts`, FROZEN; transport per architecture §7)

```ts
export interface EvJobs {
  equity: { req: EquityRequest; res: EquityResult };     // charts' rare heavy cells, lessons
  advice: { req: AdviceRequest; res: Advice };           // the advice sheet (progressive)
  chart: { req: ChartRequest; res: ChartData };          // types from charts/types.ts (study WP)
  // simulate: { req: SimulateRequest; res: SimulateResult } is added by contract extension only
  // if the v1.1 autopilot chip (§7, chunk F) is built.
}
```

Progress messages carry partial `Advice` (`done: false`) so the sheet fills in progressively; the
client's latest-wins key is `advice:<handNo>:<actionIndex>`.

---

## 4. Bots (`src/sim/bots/`, pure, deterministic)

### 4.1 Shape

A bot is a **policy**: `policy(view, hole) → ActionDistribution` (a probability for each legal
option), plus a sampler that draws from it with the bot's RNG stream. Policies are pure functions
of the public state, the bot's own cards and its style parameters; that is what makes the ranges
(§4.5) exact Bayes posteriors and the whole table replayable.

```ts
// ===== src/sim/bots/types.ts — FROZEN =====
import type { ActionDistribution, BotView, PolicyFn } from '../math/types';
import type { Card, GameId, RngState, Action } from '../engine/types';

export type BotStyleId = 'rock' | 'station' | 'tag' | 'lag' | 'maniac';
export const BOT_STYLE_IDS: readonly BotStyleId[] = ['rock', 'station', 'tag', 'lag', 'maniac'];
export type TablePresetId = 'mixed' | 'tight' | 'loose' | 'custom';

export type Position = 'UTG' | 'HJ' | 'CO' | 'BTN' | 'SB' | 'BB'; // 6-max names; fewer seats drop from the front
export type MadeClass = 'nutted' | 'strong' | 'good' | 'marginal' | 'weak';
export type DrawClass = 'big' | 'normal' | 'small' | 'none';
export type LowClass = 'nut' | 'good' | 'weak' | 'none';          // hi-lo only

export interface PreflopTables {
  /** Hold'em: range text per position (math/rangeText notation). */
  open: Record<Position, string>;
  threeBet: string;   // vs a raise
  callOpen: string;   // flat a raise
  fourBet: string;    // vs a 3-bet
  callThreeBet: string;
  limp?: Record<Position, string>;   // stations only
  /** Omaha: score percentiles (0..100, higher is better) instead of range text. */
  ploOpenPct: Record<Position, number>;
  ploCallPct: number;
  ploReraisePct: number;
}
export interface PostflopParams {
  /** P(bet) when checked to, by class (made and draw take the max). */
  betWhenChecked: Record<MadeClass, number> & { drawBig: number; drawNormal: number; drawSmall: number };
  /** Facing a bet: raise prob by class; calls are decided by thresholds below. */
  raiseVsBet: Record<MadeClass, number> & { drawBig: number };
  /** Calls a bet when required equity R <= threshold (per made class). */
  callMaxR: Record<MadeClass, number>;
  /** Draws call when drawEquity * looseness >= R. */
  drawLooseness: number;
  /** Bluff frequency multiplier for weak hands with no draw. */
  bluff: number;
  /** Bet sizes as pot fractions (snapped to legal, PL capped at pot). */
  sizes: readonly number[];
}
export interface BotStyle {
  id: BotStyleId;
  name: string;            // 'Rock'
  blurb: string;           // one line for the seat sheet
  preflop: PreflopTables;
  postflop: PostflopParams;
}
export interface BotDecision { action: Action; dist: ActionDistribution; rng: RngState }

export interface BotsApi {
  styles: Readonly<Record<BotStyleId, BotStyle>>;
  policyFor(style: BotStyleId): PolicyFn;
  decide(view: BotView, hole: readonly Card[], rng: RngState): BotDecision;
  mixedTable(seed: number, seats: number): BotStyleId[];  // seeded 'mixed' preset
  classify(game: GameId, view: BotView, hole: readonly Card[]): { made: MadeClass; draw: DrawClass; low: LowClass };
}
```

### 4.2 Hold'em preflop tables (range text; combo counts exact, `ranges.py`)

| Style | Open UTG | Open BTN | 3-bet | Notes |
|---|---|---|---|---|
| TAG | `22+,A2s+,KTs+,QTs+,JTs,T9s,ATo+,KJo+` (226 combos, 17.0%) | `22+,A2s+,K2s+,Q5s+,J7s+,T7s+,96s+,86s+,75s+,65s,54s,A2o+,K8o+,Q9o+,J9o+,T9o` (538, 40.6%) | `TT+,AQs+,AKo,A5s,A4s` (58, 4.4%) | HJ 266 (20.1%), CO 346 (26.1%), SB raise-or-fold 370 (27.9%). Flat: `22-99,AJs-ATs,KQs,KJs,QJs,JTs,T9s,98s,AQo` (92). 4-bet: `QQ+,AKs,AKo` (34). |
| Rock | `66+,ATs+,KQs,AQo+` everywhere (98, 7.4%) | same | `QQ+,AKs,AKo` (34) | Folds to 3-bets without QQ+/AK. |
| LAG | `22+,A2s+,K8s+,Q9s+,J9s+,T8s+,97s+,87s,76s,65s,ATo+,KJo+,QJo` (278, 21.0%) | `22+,A2s+,K2s+,Q2s+,J4s+,T6s+,95s+,85s+,74s+,64s+,53s+,43s,A2o+,K5o+,Q7o+,J8o+,T8o+,98o,87o` (698, 52.6%) | TAG's + suited connectors as bluffs, weight 0.5 | |
| Station | limps/calls `22+,A2s+,K2s+,Q4s+,J6s+,T6s+,96s+,85s+,75s+,64s+,54s,A2o+,K7o+,Q8o+,J8o+,T8o+,98o` (618, 46.6%) | same | `QQ+,AK` only | Raises only the top 3%. |
| Maniac | opens 826 combos (62.3%) from any position | same | 3-bets 20% (wide) | Sizes: opens 3–4 bb, 3-bets 4×. |

Sizes: open 2.5 bb + 1 bb per limper; 3-bet 3× in position, 3.5× out of position; 4-bet 2.2×; if
the raise would commit ≥ 40% of the stack, shove instead. The **TAG tables are the curriculum's
NLHE preflop charts** (one source; decisions.md must make the charts spike reuse these strings or
hand its own to `bots/styles/tag.ts`).

### 4.3 Omaha preflop

A cheap **score** (0–100) per holding, then percentile thresholds per position from
`ploPercentile.ts` (exact over all holdings):
pairs (AA 30, KK 24, … 22 8, a second pair +6), suits (each suited ace +8, other suited pairs +4;
double-suited bonus +4; three or more of a suit −6), connectedness (for each rank gap of 0/1/2
inside a 4-rank window +5/+3/+1), high cards (+1 per T+), danglers (a card connected to nothing
−5); hi-lo adds A2 +20, A3 +12, 23 +6, each low card ≤ 5 +2, and a pair of high cards counts half.
PLO5 uses the same terms on the best four-card subset plus 1/4 of the fifth card's contribution.
Thresholds (open top x% by position): TAG 15/18/24/40/30, Rock 8 everywhere, LAG 22/26/32/50/40,
Station calls top 50%, Maniac opens 60%. Pot-limit sizes: open pot (3.5 bb), re-raise pot or ½ pot.
The score is a heuristic; its only job is to make bot ranges plausible and stable. It is not shown
as advice.

### 4.4 Postflop (all games)

**Board context** (`bots/context.ts`, once per street, shared by all bots and by the advice's
range updates): for every unseen two-card pair (Hold'em: hole pairs; Omaha: the pair table §2.6),
the best value with that pair; sorted. A holding's **beatFrac** = fraction of opponent two-card
holdings that would beat it (0 = the nuts). Classes:
`nutted` beatFrac = 0; `strong` ≤ 3%; `good` ≤ 15%; `marginal` ≤ 40%; `weak` otherwise.
**Draws**: `outs` = unseen cards after which the holding becomes `strong` or better on the next
board (precomputed next-board contexts: 45 or 46 boards × the pair table, once per street);
`drawEq = 1 − C(U − outs, k) / C(U, k)` with `U` unseen cards and `k` cards to come;
class `big` if outs/U ≥ 0.25, `normal` ≥ 0.15 (a flush draw 9/47 ≈ 0.19, an open-ender 8/47 ≈ 0.17),
`small` ≥ 0.07 (a gutshot 4/47 ≈ 0.085), else `none`. **Hi-lo**: the same over `LowValue` gives
`low` = `nut`/`good` (≤ 10% of lows beat it)/`weak`/`none`; the effective hi class is raised one
step for a `nut` low and one more for nut low + good high (scoop potential), and lowered one step
when the hand is high-only on a board where a low is possible.

**Policy** (TAG numbers; other styles scale them, clamped to [0, 0.95]):

| Class | Bet when checked to | Facing a bet: raise | Facing a bet: call if R ≤ |
|---|---|---|---|
| nutted | 0.75 (slow-plays 0.25) | 0.60 | 1 (always continues) |
| strong | 0.85 | 0.35 | 0.50 |
| good | 0.60 | 0.05 | 0.38 |
| marginal | 0.25 | 0 | 0.25 |
| weak | 0.10 × bluff | 0.03 × bluff | 0 |
| draws | big 0.60 / normal 0.40 / small 0.15 | big 0.25 | `drawEq × drawLooseness ≥ R` |

Calls are softened, not cliffs: P(call) = 0.9 when R ≤ threshold − 0.05, 0.5 within ±0.05, 0.1
above (so ranges keep some width). Style multipliers (aggression on bet/raise probabilities, looseness
on `callMaxR` and `drawLooseness`, bluff):

| Style | Aggression | Looseness | Bluff | Sizes (pot fractions) |
|---|---|---|---|---|
| rock | 0.7 | 0.8 | 0.2 | ½, ⅔ |
| station | 0.3 | 1.5 | 0 | ½ |
| tag | 1.0 | 1.0 | 1.0 | ⅓, ⅔, pot (by class: strong bigger) |
| lag | 1.3 | 1.15 | 2.5 | ½, ⅔, pot |
| maniac | 2.0 | 1.3 | 5.0 | pot; NL also 1.5× pot |

Pot-limit caps sizes at the pot; NL shoves when the bet would leave < ½ pot behind. Mixed table
weights (seeded per seat): tag 30%, station 25%, rock 20%, lag 15%, maniac 10%.

Testability: every policy output sums to 1 and only contains legal options (fuzzed over 10,000
seeded states per game); monotonicity (a stronger class never folds more often to the same bet);
golden decisions for 40 fixed spots per style; determinism (same seed → same table history).

### 4.5 Ranges from the policy (what the advice assumes)

For each opponent, the posterior over holdings is
`w(h) ∝ [h does not collide with known cards] × Π_t P_policy(observed action_t | view_t, h)`,
over every voluntary action that opponent took this hand (blinds carry no information). Hold'em:
exact over 1326 combos. Omaha: the particle set (§3.1). `RangeSummary` is what the "Ranges"
panel shows (13×13 heat grid for Hold'em; for Omaha the top labels, e.g. "sets 18%, nut flush
draws 12%, two pair 10%", from the same classifier). This is the single honest model: the bots
act from these probabilities, and the advice weighs holdings by the same probabilities.

---

## 5. Table UI (`src/sim/ui/`)

### 5.1 Approach

As in holdumb: an **SVG felt** (seats, cards, chips, pot, dealer button) laid out by data
(`layouts/portrait.ts`, `layouts/landscape.ts`), and **HTML** for the action bar, the sizing
controls, the advice sheet, the step panel, toasts and the history. Presentational components take
plain props; only the container (`Simulator.tsx`, integration) owns state.

### 5.2 Portrait (reference 360×640 CSS px; felt viewBox 0 0 360 440)

| Element | Geometry |
|---|---|
| Seats (plate 84×44: name, style chip, stack) | 0 hero (180, 404) · 1 (48, 318) · 2 (48, 128) · 3 (180, 40) · 4 (312, 128) · 5 (312, 318) (centres; clockwise = the order of play) |
| Opponent hole cards | backs as a small fan (2 to 5 cards, 18×26 each, 6 px offset) on the plate; at showdown 28×40 faces overlapping by 14 px (PLO5: 28 + 4×14 = 84 px wide) placed toward the centre |
| Bets in front of seats | chip stack + amount label on the line from the seat to (180, 210), 40% of the way |
| Dealer button | 20 px disc beside the button seat's plate |
| Board | 5 cards 52×72 at y 176, x = 42, 98, 154, 210, 266 (4 px gaps, centred: 5 × 52 + 4 × 4 = 276) |
| Pot | "Pot $12.50" above the board at y 160; side pots as separate pills "Side $40" |
| Hero cards (HTML row under the felt) | NLHE 2 × 72×100; PLO4 4 × 64×90 (gaps 6 → 274 px); PLO5 5 × 60×84 (gaps 4 → 316 px). Fits 360 with 16 px margins. Above them: the hand name ("Two pair, kings and sevens"; hi-lo adds "Low: 7-5-3-2-A"). |

Below: the **action bar** (HTML, 3 buttons, each ≥ 56 px high): `Fold` · `Check` / `Call $4` ·
`Bet $6` / `Raise to $12`. Under it, the **sizing row** when a bet/raise is possible: presets as
≥ 44 px chips (NL: Min · ½ · ⅔ · Pot · All-in; PL: Min · ½ · Pot) and a slider with − / + steppers
(≥ 44 px). Slider steps: 0.1 bb below 10 bb, 0.5 bb to 50 bb, 1 bb above; min, max and all-in are
always reachable. Height budget at 390×844: header 48 + status 40 + felt 440 + hero cards 120 +
action bar 64 + sizing 56 = 768 px. At 360×640 the felt scales by `meet` and the hero row shrinks
cards to 54×76 (PLO5) so the action bar stays visible without scrolling.

### 5.3 Landscape (844×390): felt viewBox 0 0 560 390 + right rail 284 px

Same six seats on a wider oval (hero at (280, 350), others at (70, 270), (70, 90), (280, 36),
(490, 90), (490, 270)); board 5 × 48×66 centred at y 150; hero cards on the felt below the board
(PLO5 5 × 44×62). The right rail holds the action buttons (stacked, ≥ 52 px), the sizing presets
and slider, then the compact advice (equity, pot odds, need, verdict badge for the current
slider choice) and the step panel in scenes. Deal / Next hand is always in the rail.

### 5.4 Interaction

1. **Bot turns**: the acting seat's plate pulses; after the pacing delay the action label appears
   ("Raise to $3.50"), chips slide to its bet spot. Tap anywhere to skip to the hero's turn.
2. **Hero turn**: the advice job is already running (speculative start). With `adviceMode:
   'before'` each button carries a tiny tier badge once known; the sizing chips show the EV of
   each preset in the rail (landscape) or in the sheet (portrait).
3. **One tap acts** unless `confirmOn` covers the chosen option's tier, in which case the
   **advice sheet** opens on it as the confirm step:
   - headline: "Call $5: about +1.0 bb · Best play" (tier badge with text);
   - facts: **Your equity 30% vs Rita (Rock) and Sam (TAG)** (± and "simulated, n = …" when MC;
     hi-lo: "hi 22% · lo 41% · scoop 9%"), **Pot odds 3 : 1 → you need 25%**;
   - option list: each legal option (presets for sizes) with EV, "−x bb vs best", tier;
     selecting one switches the headline in place;
   - the alternative card (tiers small and worse) with **Use this**;
   - **Why?**: ranges (13×13 grid or Omaha labels), fold-equity breakdown, the EV formula with
     numbers, the model note;
   - **Confirm** / **Cancel**; Costly/Blunder shows its warning and **Do it anyway**.
   `adviceMode: 'after'` shows a result card after the act; `'never'` hides numbers.
4. **Showdown**: cards flip in show order, winning five cards ring (`plays`), pot chips slide to
   winners per award (hi and lo halves separately, labelled), a toast summarises ("Your flush wins
   $48. Low split with Sam: +$6."), `aria-live` announces it.
5. **Between hands**: **Next hand** (primary), **Review hand**, **Top up** (if below 100 bb),
   **Rebuy** / **Busted** sheets (S4).

### 5.5 Hand history and replay

`HandHistory.tsx` lists the last 50 `HandRecord`s (newest first: hand number, game, hole cards,
net, worst tier badge). `HandReplay.tsx` replays a record via `replayHand`: a stepper (≤ ‹ › ≥ and
a scrubber, ≥ 44 px), the felt in the state after each action, all hole cards face up (folded ones
too, by setting), the hero's verdict at each of their decisions, and **"What if"**: from any hero
decision the user can re-open the advice sheet for that state (same advice stream, so the numbers
match what was shown). **Copy as text** uses `exportText`.

### 5.6 Accessibility and pacing

Seat plates are buttons ("Seat 3, Rita, Rock, $96.50, raised to $3.50") opening a seat sheet
(style blurb, stats this session, range summary when the advice is on). Cards are `role="img"` with
full names. The advice sheet is a focus-trapped dialog. Pacing: `normal` 600 ms per bot action
(deal 120 ms per card, flop 3 × 150 ms), `fast` 150 ms, `instant` 0; reduced motion forces instant
(S6). Only transforms and opacity animate. Tiers are never colour alone.

### 5.7 UI files (owner)

```
src/sim/ui/
  Simulator.tsx  HandReplay.tsx(container)  hooks/useTable.ts  persist.ts   [integration]
  Felt.tsx  Seat.tsx  Card.tsx  ChipStack.tsx  PotDisplay.tsx  HeroHand.tsx  [table-ui]
  ActionBar.tsx  SizingControls.tsx  AdviceSheet.tsx  advice/*  TierBadge.tsx  RangeGrid.tsx  [table-ui]
  HandHistory.tsx  ReplayView.tsx  SessionPanel.tsx  StatusBar.tsx  Toasts.tsx  StepPanel.tsx [table-ui]
  layouts/{portrait,landscape,index,types}.ts  animation.ts  text.ts  sim.css  [table-ui]
  gallery.tsx (dev only, driven by the REAL engine + in-thread EvClient)     [table-ui]
```

---

## 6. Scenes (`src/sim/scene/`)

### 6.1 `scene/types.ts` (FROZEN)

```ts
// ===== src/sim/scene/types.ts — FROZEN =====
import type { ActionRecord, ActionType, Cents, ForcedDeal, GameEvent, GameId, SeatIndex, StakesId, Street } from '../engine/types';
import type { DecisionTier } from '../math/types';
import type { BotStyleId } from '../bots/types';

export type AdviceMode = 'before' | 'after' | 'never';
export type ConfirmOn = 'all' | 'costly' | 'blunder' | 'never';
export type SizePreset = 'min' | 'half' | 'two-thirds' | 'pot' | 'all-in';

export interface ScriptedAction {
  seat: SeatIndex;
  street?: Street;                 // checked when given
  type: ActionType;
  /** Total on the street (bb units in YAML are NOT allowed: cents only), or a preset. */
  to?: Cents;
  size?: SizePreset;
}

export interface SceneSeat {
  seat: SeatIndex;
  name?: string;
  kind: 'hero' | 'bot';
  style?: BotStyleId;              // bots; default 'tag'
  stack?: Cents;                   // default 100 bb
}

export interface SceneConfig {
  id: string;                      // 'plo-05-pot-limit-sizing'
  version: 1;
  title?: string;
  game: GameId;
  stakes?: StakesId;               // default '0.5/1'
  seats: readonly SceneSeat[];     // 2..6, exactly one hero
  button?: SeatIndex;              // first hand's button
  seed?: number;                   // default 1
  /** One forced deal per hand, in order; after the queue: 'random' or 'block'. */
  deals?: readonly ForcedDeal[];
  onDealsExhausted?: 'random' | 'block';
  /** Actions applied instantly at the start of hand 1 (any seat, incl. the hero): a mid-hand start. */
  prelude?: readonly ScriptedAction[];
  /** Bot actions used instead of the policy, consumed in order per seat; the policy after that. */
  script?: readonly ScriptedAction[];
  adviceMode?: AdviceMode;         // default 'before'
  confirmOn?: ConfirmOn;           // default 'never' in scenes
  revealBots?: boolean;            // teaching: bot cards face up (advice still ignores them)
  ui?: {
    orientation?: 'auto' | 'portrait' | 'landscape';
    speed?: 'normal' | 'fast' | 'instant';
    showHistory?: boolean; showSession?: boolean; showRanges?: boolean;
    compact?: boolean;
  };
  steps?: readonly SceneStep[];
}

export interface SceneStep {
  id: string;
  text: string;                    // **bold**, _italic_, {{As Kd}} inline cards
  hint?: string;
  math?: string;                   // "Show the math" body
  deals?: readonly ForcedDeal[];   // replaces the queue at step start (put it ON the step that deals)
  script?: readonly ScriptedAction[];
  allowedActions?: readonly ActionType[];
  allowedSizes?: readonly SizePreset[];
  expect?: readonly ActionMatcher[];   // only matching hero actions are accepted
  highlight?: readonly ('fold' | 'check' | 'call' | 'bet' | 'raise' | 'pot' | 'board' | `seat-${SeatIndex}`)[];
  adviceMode?: AdviceMode;
  confirmOn?: ConfirmOn;
  openAdvice?: boolean;            // open the sheet when the hero's turn starts
  completeWhen: Condition;
  advance?: 'auto' | 'button';     // default 'auto'
}

export interface ActionMatcher {
  type: ActionType | ActionType[];
  size?: SizePreset;
  minTo?: Cents; maxTo?: Cents;
  street?: Street;
  /** The advice tier of the action must be at least this good (container supplies it). */
  tierAtLeast?: DecisionTier;
}

export type Condition =
  | { all: readonly Condition[] } | { any: readonly Condition[] }
  | { action: ActionMatcher; count?: number }          // hero actions since step start
  | { event: GameEvent['type']; count?: number }
  | { street: Street | 'showdown' | 'complete' }       // reached in the current hand
  | { hands: number }                                  // hands completed since step start
  | { handResult: { won?: boolean; split?: boolean; scoop?: boolean; minNet?: Cents } }
  | { adviceOpened: { whyOpened?: boolean } }
  | { goodDecisions: { count: number; tierAtLeast?: DecisionTier } }
  | { replayOpened: true }
  | { acknowledged: true };

export interface SceneRuntime {
  stepIndex: number; stepStartHand: number; counters: Record<string, number>;
  done: boolean;
}
export type SceneInput =
  | { kind: 'action'; action: ActionRecord; tier?: DecisionTier; events: GameEvent[] }
  | { kind: 'events'; events: GameEvent[] }           // bot actions, streets, showdown
  | { kind: 'advice-opened'; whyOpened: boolean }
  | { kind: 'replay-opened' }
  | { kind: 'acknowledged' };
```

### 6.2 Strict validation (`validateScene(json) → {ok, scene} | {ok:false, errors}`)

Rejects (each with a path, e.g. `steps[2].expect[0].size`): unknown keys anywhere (holdumb's
walker); unknown `game`, `stakes`, `style`, action types, condition kinds; seat count outside 2..6,
duplicate seats, not exactly one hero; malformed card codes, duplicates within a deal (hole +
board), wrong hole-card counts for the game, more than 5 board cards; money not a positive
integer multiple of the chip unit; a `prelude` or `script` action that is **illegal when replayed
through the engine** (the validator plays the prelude and every scripted action of hand 1 against
the forced deal; scripted actions on later streets are checked when the scene test reaches them);
a step whose `allowedActions` ∩ `expect` is empty; a `completeWhen` that is a plain
`{ action }` with an `expect` that can never match it; `tierAtLeast` with `adviceMode: 'never'`;
`size: 'two-thirds'` in a pot-limit game (PL presets are min/half/pot). The content build fails on
any error (architecture §5.2).

### 6.3 Example (YAML in a lesson)

```yaml
id: plo-04-pot-sized-raise
version: 1
game: plo4
seats:
  - { seat: 0, kind: hero }
  - { seat: 3, kind: bot, style: tag, name: Tara }
button: 0
deals:
  - hole: { 0: [As, Ah, Kd, Qd], 3: [Jc, Tc, 9h, 8h] }
    board: [Ad, 7c, 2h, 5s, Kh]
prelude:
  - { seat: 0, type: call }         # heads-up: the button (hero) completes the small blind
  - { seat: 3, type: check }
steps:
  - id: flop-bet
    text: "You flopped top set. Tara checks. Bet **pot**: the most pot-limit allows."
    script: [{ seat: 3, street: flop, type: check }]
    allowedActions: [check, bet]
    allowedSizes: [pot]
    expect: [{ type: bet, size: pot, street: flop }]
    completeWhen: { action: { type: bet, size: pot } }
  - id: finish
    text: "Play the hand out."
    completeWhen: { street: complete }
```

### 6.4 Every scene must complete (`tests/sim/lessons.test.ts`, integration)

For every scene in every lesson: validate; then drive a `TableDriver` with **instant** pacing and
the in-thread advice client: at each hero turn pick the first action that satisfies the current
step's `expect` (or, with no `expect`, the action that `completeWhen` needs, else the advice's best
option, else check/call); press `acknowledged` for `advance: 'button'` steps; open the advice or
the replay when a condition needs it. Assert every step completes within 50 hands and no scripted
action was rejected. The same harness runs over all scenes with three seeds to catch scenes that
only complete by luck (a scene without forced deals that needs a specific result is a validation
warning).

### 6.5 Driver (`scene/driver.ts`, pure-ish class, no DOM)

`TableDriver` = `TableState` + bot sampler + scripts + an injected `advise(req) → Promise<Advice>` +
the scene runtime. It exposes `view()`, `heroAct(action)` (gated by the step, validated by the
engine), `tick()` (one bot action; the UI calls it on its pacing timer), `nextHand()`, `topUp()`,
`rebuy()`, and emits `DriverEvent`s for the UI and sounds. Tests drive it without timers.

---

## 7. Session stats and auto-play (recommended scope)

**v1 (in scope, cheap):** a session panel computed from the stored records: hands, net ($ and bb),
**bb/100**, **winnings with and without showdown** (the classic red/blue lines, as a small SVG
chart), VPIP, PFR, went-to-showdown %, won-at-showdown %, and a **decision quality** line: count of
hero decisions per tier and the total regret in bb ("you gave up 14.2 bb in 3 costly calls"). Also
"luck" for all-ins: all-in EV adjusted net (pot × equity at the moment chips were all in), so the
user sees "Net −$40, all-in luck −$55".

**v1.1 chip (optional, `simulate` job):** "Autopilot": a chosen style plays the hero seat for
1,000–10,000 hands in the worker against the current table, reporting bb/100 with a 95% interval
per style (format: "TAG vs this table: +x.x bb/100 ± y.y, simulated, n = 10,000 hands"). Useful for a
"why tight-aggressive wins" lesson, but not needed for the core loop; build it only after the
integration WP is merged.

---

## 8. Test plan

**Oracles**
- Evaluator: exhaustive 5-card (2,598,960; 7,462 classes) and 7-card (133,784,560) category
  counts (holdumb's tests copied). Omaha: per-board exact counts vs C fixtures (§2.9), the
  `omahaPairTable` path equals the direct 60/100-combo path on 1,000 seeded (hole, board) pairs,
  and "exactly two" traps (four-flush in hand with one on board is not a flush; a board straight
  doesn't play; board quads + no pair). Low: all 56 eight-or-better rank sets ranked, A-2 with a
  paired board, counterfeiting, "no low" on 2 low board cards.
- Betting: a table-driven oracle of ≥ 60 hand scripts with expected legal sets after each action
  (NL and PL min/max, heads-up blinds, short blinds, incomplete raises and the cumulative
  reopening rule, everyone all-in, uncalled bet return).
- Pots: brute-force oracle for side pots/hi-lo/odd chips: for random commitments, award by
  splitting chip by chip in a naive reference implementation and compare.
- Equity: the exact pins in §3.3; exact = brute-force (no pair tables) on small cases; MC within
  4σ of exact on 200 seeded spots per game.
- Advice: closing-EV formulas against hand-computed Fractions; heads-up exact EV vs a rollout
  estimate (n = 200,000) within 4σ; tier boundaries; the advice never reads hidden cards (a test
  swaps bot hole cards and asserts identical advice).
- Bots: §4.4 fuzz, monotonicity, golden spots, determinism; the posterior range of a bot equals the
  empirical distribution of its holdings over 100,000 seeded hands that reached the same action
  sequence (χ² test at 1%).
- Replay: 2,000 random hands per game replay byte-identically; exported text snapshot tests.

**Performance** (`math/perf.test.ts`, Node, scaled thresholds): Hold'em flop vs one range ≤ 250 ms,
PLO4 river vs particles ≤ 30 ms, first advice estimate on 6-way preflop ≤ 80 ms. On the phone the
e2e measures time to first advice ≤ 300 ms on the CI emulated device (Pixel 7, CPU throttle 4×).

**Components** (happy-dom): ActionBar labels and disabled states from `LegalActions`; sizing
presets snap to legal totals (PL pot = engine `potTo`); AdviceSheet states (loading, provisional,
exact, MC label, warning, alternative "Use this"); RangeGrid; HandReplay stepper; seat plates.

**Playwright** (390×844, 844×390, 360×640, desktop): play a seeded NLHE hand to showdown; a PLO5
hand (five hero cards fully visible at 360 px, no horizontal scroll); a hi-lo split award; confirm
flow on a blunder; replay from history; rebuy and bust; reduced motion = instant; axe in light and
dark; all tap targets ≥ 44 px; landscape keeps Fold/Call/Raise and Next hand visible.

---

## 9. Implementation chunks and file ownership

Frozen contract files (WP0 copies verbatim; architecture §10.1): `src/sim/engine/types.ts` (§2.2),
`src/sim/math/types.ts` (§3.8), `src/sim/bots/types.ts` (§4.1), `src/sim/scene/types.ts` (§6.1),
`src/sim/worker/protocol.ts` (§3.9 + holdumb's message types).

| Chunk (= architecture WP) | Owns | Depends on | Delivers |
|---|---|---|---|
| **A engine** | `src/sim/engine/**` | WP0 | cards/rng/deck/money (copies), `games.ts`, evaluators (high copy, Omaha, low) + exhaustive tests and C-fixture tests, betting/pots/showdown, log/replay/export. **Push evaluators and `legalActions` first.** |
| **B math + worker** | `src/sim/math/**`, `src/sim/worker/**` (jobs), `tests/gen/{he169,ploPercentile}.ts` | A (evaluators early) | rangeText, ranges/particles, equity exact/MC with progress, pot odds, EV models (closing, heads-up exact, rollout with an injected policy), tiers, alternatives, tables + generators, perf tests |
| **C bots** | `src/sim/bots/**` | A; B's `rangeText` and types | styles (§4.2–4.4 tables as data), board context and classifier, policies for all five games, sampler, mixed table, posterior-matches-empirical test |
| **D table-ui** | `src/sim/ui/**` except the containers | contract types; real engine + in-thread client for the gallery | felt layouts, seats, cards, chips, hero hand row, ActionBar + SizingControls, AdviceSheet + RangeGrid, history list + replay view, session panel, animation, text, screenshots |
| **E integration** | `src/sim/scene/**`, `src/sim/ui/{Simulator,HandReplay}.tsx`, `ui/hooks/useTable.ts`, `ui/persist.ts`, Play/History/Replay screens, `tests/sim/**`, play e2e | all | TableDriver, strict `validateScene`, scene runner, bankroll/top-up/rebuy/bust, persistence (table snapshot + 50 records), every-scene-completes test, e2e + perf + axe |
| **F autopilot (optional, v1.1)** | `src/sim/bots/simulate.ts`, `ui/AutopilotPanel.tsx`, `simulate` job | B, C, E | §7 chip |

Order: A starts with WP0's stubs; B, C, D start against the contract (B and C merge A's branch as
soon as the evaluators land; C needs B's `rangeText` early, so B pushes it first); E integrates
last. Merge order A → B → C → D → E (architecture §10.2).

---

## 10. Notes for decisions.md (conflicts and open points)

1. **Stakes default**: architecture §4.6 says `1/2`; the user chose **$0.50/$1** (S2). Presets stay
   `0.5/1`, `1/2`, `2/5` with `0.5/1` the default.
2. **Bot style ids**: architecture §4.6 lists `nit`; this doc uses **`rock`** (the user's answer
   used "Rock"). Table presets `mixed`/`tight`/`loose`/`custom` kept.
3. **`confirmOn`**: the user's answer includes `all`; architecture §4.6 lists only
   costly/blunder/never. Add `all`. Default `costly` (= costly + blunder).
4. **Reduced motion**: architecture §4.6 keeps bot pacing under reduced motion; the user's answer
   (Q5a) says reduced motion = instant. This doc follows the user.
5. **Rebuy model** (S4) replaces any auto top-up for the hero; architecture's `play.rebuys` counter
   fits. Starting bankroll $1,000, minimum buy-in 20 bb, max 100 bb.
6. **TAG preflop ranges = the curriculum's NLHE charts** (§4.2). The charts spike should take
   these strings (or hand theirs to `bots/styles/tag.ts`), so the chart, the TAG bot and the chart
   line in the advice never disagree.
7. **Tier thresholds** (0.05 / 0.5 / 2 / 6 bb) should be checked against the curriculum's
   examples; constants live in `math/tiers.ts`.
8. **No rake** anywhere in the contract (S3). A later rake chip adds `TableConfig.rake`.

Open questions (none blocking): whether "Pause" between hands needs a visible sit-out state (default:
no; the table simply waits for **Next hand**); whether the v1.1 autopilot is wanted at all.

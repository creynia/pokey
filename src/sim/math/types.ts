// ===== src/sim/math/types.ts — FROZEN. Changes go through main. =====
// Copied from simulator.md §3.8 with decisions.md R3, R4, R5 applied; see docs/design/wp0-notes.md.
import type { Action, ActionType, Card, Cents, GameId, PublicHandState, SeatIndex } from '../engine/types';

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
  hand: PublicHandState;   // no runout; every hole card except the acting bot's own is [] (R5)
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
export interface OptionKey { type: ActionType; to?: Cents; preset?: 'min' | 'third' | 'half' | 'two-thirds' | 'pot' | 'all-in' | 'custom' }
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
  hand: PublicHandState;   // hero's view: no runout; opponents' hole is [] (R5)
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
  /** R4: the chart play preflop (NLHE charts / ploPoints guide) or the pot-odds play otherwise. */
  baseline?: { option: OptionKey; source: 'chart' | 'pot-odds' };
  done: boolean;                   // false for a progressive partial result
}

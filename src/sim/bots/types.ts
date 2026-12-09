// ===== src/sim/bots/types.ts — FROZEN =====
// Verbatim from simulator.md §4.1 except the R8 change (facingRaise); see docs/design/wp0-notes.md.
import type { ActionDistribution, BotView, PolicyFn } from '../math/types';
import type { Card, GameId, RngState, Action } from '../engine/types';

export type BotStyleId = 'rock' | 'station' | 'tag' | 'lag' | 'maniac';
export const BOT_STYLE_IDS: readonly BotStyleId[] = ['rock', 'station', 'tag', 'lag', 'maniac'];
export type TablePresetId = 'mixed' | 'tight' | 'loose' | 'custom';

export type Position = 'UTG' | 'HJ' | 'CO' | 'BTN' | 'SB' | 'BB'; // 6-max names; fewer seats drop from the front
export type MadeClass = 'nutted' | 'strong' | 'good' | 'marginal' | 'weak';
export type DrawClass = 'big' | 'normal' | 'small' | 'none';
export type LowClass = 'nut' | 'good' | 'weak' | 'none';          // hi-lo only

/** 'bb-vs-btn': big blind facing a button open. 'btn-vs-open': button facing an earlier open. */
export type FacingRaiseSpot = 'bb-vs-btn' | 'btn-vs-open';
export interface RaiseResponse { threeBet: string; call: string }
export interface PreflopTables {
  /** Hold'em: range text per position (math/rangeText notation). */
  open: Record<Position, string>;
  /** R8: facing-a-raise tables per spot (extensible); replaces threeBet / callOpen. */
  facingRaise: Record<FacingRaiseSpot, RaiseResponse> & Record<string, RaiseResponse>;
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

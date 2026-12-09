// ===== src/sim/scene/types.ts — FROZEN =====
// Copied from simulator.md §6.1 with decisions.md R3 applied; see docs/design/wp0-notes.md.
import type { ActionRecord, ActionType, Cents, ForcedDeal, GameEvent, GameId, SeatIndex, StakesId, Street } from '../engine/types';
import type { DecisionTier } from '../math/types';
import type { BotStyleId } from '../bots/types';

export type AdviceMode = 'before' | 'after' | 'never';
export type ConfirmOn = 'all' | 'costly' | 'blunder' | 'never';
export type SizePreset = 'min' | 'third' | 'half' | 'two-thirds' | 'pot' | 'all-in';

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

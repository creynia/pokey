// WP0 stubs with the real signatures (simulator.md §2); the engine WP replaces every body.
import { todo } from './todo';
import type {
  Action,
  Card,
  GameEvent,
  GameId,
  HandRecord,
  HandState,
  LegalActions,
  Pot,
  PlayerState,
  PublicHandState,
  SeatIndex,
  ShowdownHand,
  TableConfig,
  TableState,
  Validation,
} from './types';

export function createTable(_config: TableConfig, _seed: number): TableState {
  return todo('engine', 'createTable');
}
/** Deals the next hand (moves the button, posts blinds, tops bots up). */
export function startHand(_table: TableState): { table: TableState; events: GameEvent[] } {
  return todo('engine', 'startHand');
}
export function legalActions(_hand: HandState, _seat: SeatIndex): LegalActions {
  return todo('engine', 'legalActions');
}
export function validateAction(_hand: HandState, _action: Action): Validation {
  return todo('engine', 'validateAction');
}
export function applyAction(
  _hand: HandState,
  _action: Action,
): { hand: HandState; events: GameEvent[] } {
  return todo('engine', 'applyAction');
}
export function potsOf(_players: readonly PlayerState[]): Pot[] {
  return todo('engine', 'potsOf');
}
export function evaluateShowdown(
  _game: GameId,
  _hole: readonly Card[],
  _board: readonly Card[],
): ShowdownHand {
  return todo('engine', 'evaluateShowdown');
}
export function replayHand(_record: HandRecord): { hand: HandState; events: GameEvent[] } {
  return todo('engine', 'replayHand');
}

/** The only producer of `PublicHandState`: strips `runout` and every hole card but the viewer's. */
export function publicView(_hand: HandState, _viewer: SeatIndex): PublicHandState {
  return todo('engine', 'publicView');
}

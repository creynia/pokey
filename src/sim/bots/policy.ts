// The bot policy (simulator 4.1): a pure function of the public hand, the bot's own cards and its
// style, returning a probability for every option it might take. The advice's range model weighs
// holdings by exactly these probabilities (3.4, 4.5), so there is no other source of bot behaviour.
import { nextU32 } from '../engine/rng';
import { GAMES } from '../engine/games';
import type { Action, Card, GameId, RngState, SeatIndex } from '../engine/types';
import type { ActionDistribution, BotView } from '../math/types';
import { classifyFull } from './classify';
import { buildDistribution } from './dist';
import { holdemPreflop, omahaPreflop } from './preflop';
import { postflopIntent } from './postflop';
import { STYLES } from './styles/data';
import type { BotDecision, BotStyle, BotStyleId, BotsApi } from './types';
import { legalOf } from './view';

/** Unknown style strings (the engine's TableConfig.style is a plain string) play as the TAG. */
export const styleOf = (id: string): BotStyle =>
  Object.prototype.hasOwnProperty.call(STYLES, id) ? STYLES[id as BotStyleId] : STYLES.tag;

export function distributionFor(
  styleId: BotStyleId,
  view: BotView,
  hole: readonly Card[],
): ActionDistribution {
  const style = styleOf(styleId);
  const hand = view.hand;
  const seat: SeatIndex = view.seat;
  const game: GameId = view.game;
  const legal = legalOf(hand, seat);
  if (!legal.canCheck && !legal.canFold && legal.call === 0 && !legal.aggressive) {
    return { options: [{ type: 'check', p: 1 }] };
  }
  const intent =
    hand.phase === 'preflop'
      ? GAMES[game].holeCards === 2
        ? holdemPreflop(style, hand, seat, hole, legal)
        : omahaPreflop(style, game, hand, seat, hole, legal)
      : (() => {
          const c = classifyFull(game, hole, hand.board);
          return postflopIntent(style, game, hand, seat, legal, c, c.lowPossible);
        })();
  return buildDistribution(legal, intent, hand.chipUnit);
}

export const policyFor: BotsApi['policyFor'] = (styleId) => (view, hole) =>
  distributionFor(styleId, view, hole);

/** Uniform draw in [0,1) from the bot's stream. */
function uniform(rng: RngState): [number, RngState] {
  const [u, next] = nextU32(rng);
  return [u / 4294967296, next];
}

export const decide: BotsApi['decide'] = (view, hole, rng): BotDecision => {
  const dist = distributionFor(view.style as BotStyleId, view, hole);
  const [u, next] = uniform(rng);
  let acc = 0;
  let pick = dist.options[dist.options.length - 1]!;
  for (const o of dist.options) {
    acc += o.p;
    if (u < acc) {
      pick = o;
      break;
    }
  }
  const action: Action =
    pick.to === undefined
      ? { seat: view.seat, type: pick.type }
      : { seat: view.seat, type: pick.type, to: pick.to };
  return { action, dist, rng: next };
};

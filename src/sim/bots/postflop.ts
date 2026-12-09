// Postflop policy (simulator 4.4): the same rule table for every game; the style only scales it.
import { GAMES } from '../engine/games';
import type { Cents, GameId, LegalActions, PublicHandState, SeatIndex } from '../engine/types';
import type { Intent, RaiseChoice } from './dist';
import type { BotStyle, DrawClass, LowClass, MadeClass } from './types';
import { playerOf, potOf } from './view';

export interface HandClasses {
  made: MadeClass;
  draw: DrawClass;
  /** Probability of hitting the draw by the river (0 when none). */
  drawEq: number;
  low: LowClass;
}

const ORDER: readonly MadeClass[] = ['weak', 'marginal', 'good', 'strong', 'nutted'];
const step = (c: MadeClass, d: number): MadeClass =>
  ORDER[Math.max(0, Math.min(ORDER.length - 1, ORDER.indexOf(c) + d))]!;

/** Hi-lo: the effective high class moves with the low (simulator 4.4). */
export function effectiveMade(c: HandClasses, lowPossible: boolean): MadeClass {
  let m = c.made;
  if (c.low === 'nut') {
    m = step(m, 1);
    if (c.made === 'strong' || c.made === 'nutted' || c.made === 'good') m = step(m, 1);
  } else if (lowPossible && c.low === 'none') m = step(m, -1);
  return m;
}

const soft = (margin: number): number => (margin >= 0.05 ? 0.9 : margin >= -0.05 ? 0.5 : 0.1);

export function postflopIntent(
  style: BotStyle,
  game: GameId,
  hand: PublicHandState,
  seat: SeatIndex,
  legal: LegalActions,
  c: HandClasses,
  lowPossible: boolean,
): Intent {
  const p = style.postflop;
  const made = effectiveMade(c, lowPossible);
  const pot = potOf(hand);
  const me = playerOf(hand, seat);
  const a = legal.aggressive;
  const nl = GAMES[game].structure === 'no-limit';
  const maxClamp = (to: Cents): Cents => {
    if (!a) return to;
    // NL: a bet that leaves less than half a pot behind becomes a shove
    if (nl && me.stack - (to - me.committedStreet) < 0.5 * pot) return a.maxTo;
    return to;
  };

  const drawBet =
    c.draw === 'big' ? p.betWhenChecked.drawBig
    : c.draw === 'normal' ? p.betWhenChecked.drawNormal
    : c.draw === 'small' ? p.betWhenChecked.drawSmall
    : 0;

  if (legal.canCheck) {
    // betting (or opening the action) when nobody has bet
    const value = made === 'nutted' || made === 'strong' || made === 'good';
    const pb = Math.max(p.betWhenChecked[made], drawBet);
    const fr = style.id === 'maniac' && nl ? [...p.sizes, 1.5] : [...p.sizes];
    const n = fr.length;
    const weights = fr.map((_, i) => (value ? i + 1 : n - i));
    const wsum = weights.reduce((x, y) => x + y, 0);
    const raises: RaiseChoice[] = [];
    if (a) {
      const base = me.committedStreet; // 0 on a fresh street
      fr.forEach((f, i) => {
        raises.push({ to: maxClamp(base + Math.round(f * pot)), p: (pb * weights[i]!) / wsum });
      });
    }
    return { raises, passive: 1 - pb };
  }

  // facing a bet or raise
  const R = legal.call / (pot + legal.call);
  const thr = p.callMaxR[made];
  let pc = made === 'nutted' ? 1 : R <= thr - 0.05 ? 0.9 : R <= thr + 0.05 ? 0.5 : 0.1;
  if (thr <= 0) pc = R <= 0.05 ? 0.5 : 0.1;
  if (c.draw !== 'none') {
    const margin = (c.drawEq * p.drawLooseness - R) / Math.max(R, 0.05);
    pc = Math.max(pc, margin >= 0 ? 0.9 : margin >= -0.1 ? 0.5 : pc);
  }
  const rp = Math.max(p.raiseVsBet[made], c.draw === 'big' ? p.raiseVsBet.drawBig : 0);
  const raises: RaiseChoice[] = [];
  if (a && rp > 0) {
    const cur = hand.round.currentBet;
    const f = style.id === 'maniac' || style.id === 'lag' ? 1 : 0.7;
    raises.push({ to: maxClamp(Math.round(cur + f * (a.potTo - cur))), p: rp });
  }
  return { raises, passive: Math.min(pc, 1 - (raises.length ? rp : 0)) };
}

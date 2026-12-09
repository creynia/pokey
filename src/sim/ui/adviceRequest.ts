// Builds the advice job's request from a live hand (pure). The container runs it through the
// EvClient ('advice' job) as soon as the hero's turn starts.
import { legalActions, publicView, sizePresets } from '../engine';
import type { Action, Cents, HandState, SeatIndex } from '../engine/types';
import type { AdviceRequest } from '../math/types';

/**
 * Candidates: every legal action, the engine's size presets for a bet or raise, and the slider
 * size when it is none of those. `styles` maps each opponent seat to its bot style id.
 */
export function adviceRequestFor(
  hand: HandState,
  hero: SeatIndex,
  styles: Readonly<Partial<Record<SeatIndex, string>>>,
  seed: number,
  sliderTo?: Cents,
): AdviceRequest {
  const l = legalActions(hand, hero);
  const candidates: Action[] = [];
  if (l.canFold) candidates.push({ seat: hero, type: 'fold' });
  if (l.canCheck) candidates.push({ seat: hero, type: 'check' });
  else if (l.call > 0) candidates.push({ seat: hero, type: 'call' });
  if (l.aggressive) {
    const seen = new Set<Cents>();
    const add = (to: Cents) => {
      if (seen.has(to)) return;
      seen.add(to);
      candidates.push({ seat: hero, type: l.aggressive!.type, to });
    };
    for (const p of sizePresets(hand, hero)) add(p.to);
    if (sliderTo !== undefined && sliderTo >= l.aggressive.minTo && sliderTo <= l.aggressive.maxTo)
      add(sliderTo);
  }
  return { hand: publicView(hand, hero), hero, styles, candidates, seed };
}

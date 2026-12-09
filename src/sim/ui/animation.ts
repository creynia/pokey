// Pacing (decisions U13): bots act 600 ms apart (Normal), 150 ms (Fast) or at once (Instant).
// OS reduced motion and the app's reduce-motion setting force Instant. Only transforms and opacity animate.
import { useEffect, useState } from 'preact/hooks';
import type { Pacing } from './types';
import type { Speed } from './view';

export type { Speed };

export const BOT_DELAY_MS: Record<Speed, number> = { normal: 600, fast: 150, instant: 0 };

/** Reduced motion (OS or setting) wins over the chosen pacing. */
export function effectiveSpeed(pacing: Pacing, reduceMotion: boolean, osReduced = false): Speed {
  return reduceMotion || osReduced ? 'instant' : pacing;
}

export interface Timing {
  /** Pause before each bot action. */
  botMs: number;
  /** Per-card deal stagger and the animation length of one card. */
  dealMs: number;
  /** Flop cards come one after another. */
  flopMs: number;
  cardDurMs: number;
}
export function timingFor(speed: Speed): Timing {
  if (speed === 'instant') return { botMs: 0, dealMs: 0, flopMs: 0, cardDurMs: 0 };
  if (speed === 'fast') return { botMs: 150, dealMs: 40, flopMs: 50, cardDurMs: 120 };
  return { botMs: 600, dealMs: 120, flopMs: 150, cardDurMs: 240 };
}

/** The delay of board card `i` of a street that deals cards `from..` (a flop staggers, turn/river not). */
export function boardDelayMs(i: number, t: Timing): number {
  return i < 3 ? i * t.flopMs : 0;
}

/** Tracks `(prefers-reduced-motion: reduce)`. */
export function usePrefersReducedMotion(): boolean {
  const q =
    typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  const [v, setV] = useState(q?.matches ?? false);
  useEffect(() => {
    if (!q) return;
    const on = () => setV(q.matches);
    q.addEventListener?.('change', on);
    return () => q.removeEventListener?.('change', on);
  }, []);
  return v;
}

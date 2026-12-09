import { describe, expect, it } from 'vitest';
import { deriveSeed, legalActions } from '../../src/sim/engine';
import { adviceRequestFor as sceneRequest } from '../../src/sim/scene';
import { adviceRequestFor as uiRequest } from '../../src/sim/ui/adviceRequest';
import { sampleHand } from '../../src/sim/ui/sampleHand';

// Two builders exist (scene cannot import ui). They must never drift apart.
describe('adviceRequestFor parity', () => {
  const styles = { 1: 'rock', 2: 'tag', 3: 'maniac', 4: 'station', 5: 'lag' } as const;
  for (const game of ['nlhe', 'plo8'] as const)
    for (const street of ['preflop', 'flop'] as const)
      it(`${game} ${street}`, () => {
        const { hand, seed } = sampleHand(game, street, 5, true);
        const l = legalActions(hand, 0);
        const slider = l.aggressive ? l.aggressive.minTo + 15 : undefined;
        const a = sceneRequest(hand, 0, (s) => styles[s as 1] ?? null, seed, slider);
        const b = uiRequest(
          hand,
          0,
          styles,
          deriveSeed(seed, hand.handNo, 0xad7, hand.actions.length),
          slider,
        );
        expect(a).toEqual(b);
      });
});

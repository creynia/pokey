// Every scene in every lesson present is scripted to completion (simulator.md 6.4): validated,
// then played with the real engine and bots at instant pacing, under three seeds.
import { describe, expect, it } from 'vitest';
import { buildContent } from '../../src/content/load';
import { validateScene } from '../../src/sim/scene';
import type { SceneConfig } from '../../src/sim/scene';
import { playScene } from './scenePlayer';

const bundle = buildContent(process.cwd());
const scenes: { lesson: string; scene: SceneConfig }[] = bundle.lessons.flatMap((l) =>
  l.blocks.flatMap((b) => (b.kind === 'scene' ? [{ lesson: l.id, scene: b.scene }] : [])),
);

describe('lesson scenes', () => {
  it('finds scenes (the placeholder lessons carry one)', () => {
    expect(scenes.length).toBeGreaterThan(0);
  });
  for (const { lesson, scene } of scenes) {
    describe(`${lesson} / ${scene.id}`, () => {
      it('validates', () => {
        const r = validateScene(JSON.parse(JSON.stringify(scene)));
        expect(r.ok ? [] : r.errors).toEqual([]);
      });
      for (const seed of [scene.seed ?? 1, 2, 3]) {
        it(`completes (seed ${seed})`, () => {
          const r = playScene(scene, seed);
          expect(r.driver.scriptErrors).toEqual([]);
          expect(r.driver.runner!.runtime.done).toBe(true);
          expect(r.steps).toEqual((scene.steps ?? []).map((s) => s.id));
        });
      }
    });
  }
});

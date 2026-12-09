// Scripts a scene to completion with the real engine and bots, no timers (simulator.md 6.4).
import { sizePresets } from '../../src/sim/engine';
import type { Action, Cents } from '../../src/sim/engine/types';
import { TableDriver, matcherMatches, sceneTable } from '../../src/sim/scene';
import type { ActionMatcher, Condition, SceneConfig } from '../../src/sim/scene';

type Pick = { type: Action['type']; to?: Cents };

function actionMatchers(c: Condition, out: ActionMatcher[] = []): ActionMatcher[] {
  if ('all' in c) c.all.forEach((x) => actionMatchers(x, out));
  else if ('any' in c) c.any.forEach((x) => actionMatchers(x, out));
  else if ('action' in c) out.push(c.action);
  return out;
}
const mentions = (c: Condition, key: string): boolean =>
  'all' in c
    ? c.all.some((x) => mentions(x, key))
    : 'any' in c
      ? c.any.some((x) => mentions(x, key))
      : key in c;

export interface PlayResult {
  driver: TableDriver;
  hands: number;
  steps: string[];
}

/** The action the step needs (its `completeWhen`), else check / call, else anything the gate allows. */
function chooseHero(d: TableDriver): Pick | null {
  const legal = d.legal()!;
  const cands: Pick[] = [];
  if (legal.canCheck) cands.push({ type: 'check' });
  if (legal.call > 0) cands.push({ type: 'call' });
  if (legal.aggressive)
    for (const p of sizePresets(d.hand!, d.hero))
      cands.push({ type: legal.aggressive.type, to: p.to });
  if (legal.canFold) cands.push({ type: 'fold' });
  // The exact amounts a step names (the player would drag the slider there).
  if (legal.aggressive && d.step) {
    const ms = [...actionMatchers(d.step.completeWhen), ...(d.step.expect ?? [])];
    for (const m of ms)
      for (const to of [m.minTo, m.maxTo])
        if (
          to !== undefined &&
          to >= legal.aggressive.minTo &&
          to <= legal.aggressive.maxTo &&
          !cands.some((c) => c.to === to)
        )
          cands.push({ type: legal.aggressive.type, to });
  }
  const want = d.step ? actionMatchers(d.step.completeWhen) : [];
  const asLog = (a: Pick) => ({
    record: {
      seat: d.hero,
      type: a.type,
      ...(a.to !== undefined ? { to: a.to } : {}),
      street: d.hand!.phase as 'preflop',
      added: 0,
      allIn: false,
      incomplete: false,
    },
    tier: 'best' as const,
    sizes: d.sizesFor(a.to),
  });
  const ok = (a: Pick): boolean => d.gate(a, 'best').ok;
  return (
    cands.find((a) => ok(a) && want.some((m) => matcherMatches(m, asLog(a)))) ??
    cands.find(ok) ??
    null
  );
}

export function playScene(scene: SceneConfig, seed: number, maxHands = 50): PlayResult {
  const s = { ...scene, seed };
  const { config, stacks } = sceneTable(s);
  const d = new TableDriver({ config, seed, scene: s, stacks });
  const steps: string[] = [];
  const note = (evs: ReturnType<TableDriver['tick']>): void => {
    for (const e of evs ?? []) if (e.type === 'step-completed') steps.push(e.stepId);
  };
  note(d.start());
  let hands = 1;
  for (let i = 0; i < 5000; i++) {
    const r = d.runner!;
    if (r.runtime.done && !d.handInProgress) break;
    const step = d.step;
    if (step) {
      if (mentions(step.completeWhen, 'adviceOpened')) note(d.adviceOpened(true));
      if (mentions(step.completeWhen, 'replayOpened')) note(d.replayOpened());
      if (r.awaitingNext || mentions(step.completeWhen, 'acknowledged')) {
        note(d.acknowledge());
        continue;
      }
    }
    if (d.handInProgress) {
      const t = d.tick();
      if (t) {
        note(t);
        continue;
      }
      if (d.heroTurn) {
        const a = chooseHero(d);
        if (!a) throw new Error(`no allowed hero action at step ${step?.id} (${d.hand?.phase})`);
        const res = d.heroAct(a, { tier: 'best' });
        if (!res.ok) throw new Error(`hero action refused at step ${step?.id}: ${res.message}`);
        note(res.events);
        continue;
      }
      throw new Error('stuck: hand in progress and nobody can act');
    }
    if (hands >= maxHands) throw new Error(`step ${step?.id} not done within ${maxHands} hands`);
    note(d.nextHand());
    hands++;
  }
  return { driver: d, hands, steps };
}

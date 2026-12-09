// The scene runner (simulator.md 6.1, 6.5): which step is current, what the hero did since it
// began, and when `completeWhen` holds. It never touches the table; the driver feeds it inputs and
// a small view of the world.
import type { ActionRecord, GameEvent, HandResult, Phase, SeatIndex } from '../engine/types';
import type { DecisionTier } from '../math/types';
import type {
  ActionMatcher,
  Condition,
  SceneConfig,
  SceneInput,
  SceneRuntime,
  SceneStep,
  SizePreset,
} from './types';

const PHASE_ORDER: Record<Phase, number> = {
  preflop: 0,
  flop: 1,
  turn: 2,
  river: 3,
  showdown: 4,
  complete: 5,
};
const TIER_ORDER: Record<DecisionTier, number> = {
  best: 0,
  close: 1,
  small: 2,
  costly: 3,
  blunder: 4,
};

/** What the runner needs to know about the table right now. */
export interface SceneWorld {
  phase: Phase | null;
  /** True when the current hand ended in a showdown. */
  showdown: boolean;
  hero: SeatIndex;
}

interface HeroLog {
  record: ActionRecord;
  tier?: DecisionTier;
  /** The advice job failed, so the decision has no verdict: tier conditions count as passed. */
  adviceFailed?: boolean;
  /** Presets whose amount equals the action's `to` at the time. */
  sizes: readonly SizePreset[];
}
interface HandLog {
  result: HandResult;
}

export interface StepChange {
  completedStep?: string;
  sceneDone?: boolean;
  startedStep?: string;
}

export function matcherMatches(m: ActionMatcher, a: HeroLog): boolean {
  const types = Array.isArray(m.type) ? m.type : [m.type];
  if (!types.includes(a.record.type)) return false;
  if (m.street && a.record.street !== m.street) return false;
  if (m.size && !a.sizes.includes(m.size)) return false;
  const to = a.record.to;
  if (m.minTo !== undefined && (to === undefined || to < m.minTo)) return false;
  if (m.maxTo !== undefined && (to === undefined || to > m.maxTo)) return false;
  if (m.tierAtLeast) {
    if (a.adviceFailed) return true;
    if (!a.tier) return false;
    if (TIER_ORDER[a.tier] > TIER_ORDER[m.tierAtLeast]) return false;
  }
  return true;
}

export const hasAck = (c: Condition): boolean =>
  'acknowledged' in c
    ? true
    : 'all' in c
      ? c.all.some(hasAck)
      : 'any' in c
        ? c.any.some(hasAck)
        : false;

export class SceneRunner {
  runtime: SceneRuntime;
  private heroLog: HeroLog[] = [];
  private events: GameEvent[] = [];
  private hands: HandLog[] = [];
  private flags = { advice: false, why: false, replay: false, ack: false };
  /** The step's condition holds but `advance: 'button'` waits for the player. */
  private waiting = false;
  private handsDone = 0;

  /** Set by the driver: the table as it is right now (re-read after every step change). */
  world: () => SceneWorld = () => ({ phase: null, showdown: false, hero: 0 });
  /** Called when a step starts (the driver swaps scripts and deals there). */
  onStepStart?: (step: SceneStep) => void;

  constructor(readonly scene: SceneConfig) {
    this.runtime = { stepIndex: 0, stepStartHand: 0, counters: {}, done: !scene.steps?.length };
  }

  get steps(): readonly SceneStep[] {
    return this.scene.steps ?? [];
  }
  get step(): SceneStep | undefined {
    return this.runtime.done ? undefined : this.steps[this.runtime.stepIndex];
  }
  /** The step is satisfied and waits for the Next button. */
  get awaitingNext(): boolean {
    return this.waiting;
  }
  /** The step ends with a tap on Next (acknowledged or `advance: button`). */
  get needsNext(): boolean {
    const s = this.step;
    return !!s && (s.advance === 'button' || hasAck(s.completeWhen));
  }

  private resetStep(): void {
    this.heroLog = [];
    this.events = [];
    this.hands = [];
    this.flags = { advice: false, why: false, replay: false, ack: false };
    this.waiting = false;
    this.runtime.stepStartHand = this.handsDone;
  }

  private holds(c: Condition, w: SceneWorld): boolean {
    if ('all' in c) return c.all.every((x) => this.holds(x, w));
    if ('any' in c) return c.any.some((x) => this.holds(x, w));
    if ('action' in c)
      return this.heroLog.filter((a) => matcherMatches(c.action, a)).length >= (c.count ?? 1);
    if ('event' in c) return this.events.filter((e) => e.type === c.event).length >= (c.count ?? 1);
    if ('street' in c) {
      if (w.phase === null) return false;
      if (c.street === 'showdown') return w.showdown;
      return PHASE_ORDER[w.phase] >= PHASE_ORDER[c.street];
    }
    if ('hands' in c) return this.hands.length >= c.hands;
    if ('handResult' in c) {
      const want = c.handResult;
      return this.hands.some(({ result }) => {
        const net = result.net[w.hero] ?? 0;
        const mine = result.awards.filter((a) => a.winners.includes(w.hero));
        if (want.won !== undefined && net > 0 !== want.won) return false;
        if (want.split !== undefined && mine.some((a) => a.winners.length > 1) !== want.split)
          return false;
        if (want.scoop !== undefined) {
          const hi = result.awards.filter((a) => a.half !== 'lo');
          const lo = result.awards.filter((a) => a.half === 'lo');
          const scoop =
            mine.length > 0 &&
            result.awards.every((a) => a.winners.length === 1 && a.winners[0] === w.hero) &&
            (lo.length > 0 || hi.length > 0);
          if (scoop !== want.scoop) return false;
        }
        if (want.minNet !== undefined && net < want.minNet) return false;
        return true;
      });
    }
    if ('adviceOpened' in c)
      return c.adviceOpened.whyOpened ? this.flags.why : this.flags.advice || this.flags.why;
    if ('goodDecisions' in c) {
      const t = c.goodDecisions.tierAtLeast ?? 'close';
      return (
        this.heroLog.filter(
          (a) => a.adviceFailed || (a.tier && TIER_ORDER[a.tier] <= TIER_ORDER[t]),
        ).length >= c.goodDecisions.count
      );
    }
    if ('replayOpened' in c) return this.flags.replay;
    return this.flags.ack;
  }

  /** Whether the current step's condition holds now (does not advance). */
  satisfied(): boolean {
    const s = this.step;
    return !!s && this.holds(s.completeWhen, this.world());
  }

  /** Feeds one input, then advances through every step that is now complete. */
  observe(
    input: SceneInput,
    sizes: readonly SizePreset[] = [],
    adviceFailed = false,
  ): StepChange[] {
    if (this.runtime.done) return [];
    const nextPressed = input.kind === 'acknowledged';
    switch (input.kind) {
      case 'action': {
        this.heroLog.push({
          record: input.action,
          tier: input.tier,
          sizes,
          ...(adviceFailed ? { adviceFailed } : {}),
        });
        this.events.push(...input.events);
        this.noteHands(input.events);
        break;
      }
      case 'events':
        this.events.push(...input.events);
        this.noteHands(input.events);
        break;
      case 'advice-opened':
        this.flags.advice = true;
        if (input.whyOpened) this.flags.why = true;
        break;
      case 'replay-opened':
        this.flags.replay = true;
        break;
      case 'acknowledged':
        this.flags.ack = true;
        break;
    }
    return this.settle(nextPressed);
  }

  private noteHands(events: readonly GameEvent[]): void {
    for (const e of events)
      if (e.type === 'hand-end') {
        this.handsDone++;
        this.hands.push({ result: e.result });
      }
  }

  private settle(nextPressed: boolean): StepChange[] {
    const out: StepChange[] = [];
    for (let guard = 0; guard < 50 && !this.runtime.done; guard++) {
      const s = this.step!;
      if (this.waiting) {
        if (!nextPressed) break;
        nextPressed = false;
      } else if (!this.holds(s.completeWhen, this.world())) break;
      else if (s.advance === 'button' && !hasAck(s.completeWhen)) {
        this.waiting = true;
        break;
      }
      const change: StepChange = { completedStep: s.id };
      this.runtime.stepIndex++;
      if (this.runtime.stepIndex >= this.steps.length) {
        this.runtime.done = true;
        change.sceneDone = true;
      } else {
        this.resetStep();
        const next = this.steps[this.runtime.stepIndex]!;
        change.startedStep = next.id;
        this.onStepStart?.(next);
      }
      out.push(change);
    }
    return out;
  }

  /** Called by the driver right after it starts the scene (step 0 begins). */
  begin(): void {
    this.resetStep();
  }

  /** Re-evaluates conditions without new input (after the world changed, e.g. a new street). */
  recheck(): StepChange[] {
    return this.runtime.done ? [] : this.settle(false);
  }
}

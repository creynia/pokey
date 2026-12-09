// The table driver (simulator.md 6.5): engine state + bot sampler + scene scripts + the scene
// runtime. Pure-ish (no DOM, no timers, no network): the UI calls `tick()` on its pacing timer and
// asks `adviceRequest()` for the job it runs in the worker. Tests drive it without timers.
import { decide } from '../bots';
import { BOT_STYLE_NAMES } from '../bots';
import {
  CHIP_UNIT,
  applyAction,
  dealHandState,
  decodeActions,
  deriveSeed,
  handRecordOf,
  legalActions,
  presetTo,
  publicView,
  seedRng,
  settleTable,
  sizePresets,
  startHand,
  validateAction,
  buyInCents,
  STAKES,
} from '../engine';
import type {
  Action,
  ActionRecord,
  Cents,
  ForcedDeal,
  GameEvent,
  HandRecord,
  HandState,
  LegalActions,
  RngState,
  SeatConfig,
  SeatIndex,
  TableConfig,
  TableState,
} from '../engine/types';
import type { AdviceRequest, DecisionTier } from '../math/types';
import { SceneRunner } from './runner';
import type { SceneWorld } from './runner';
import type {
  ActionMatcher,
  Condition,
  SceneConfig,
  SceneStep,
  ScriptedAction,
  SizePreset,
} from './types';
import { matcherMatches } from './runner';

export type DriverEvent =
  | { type: 'game'; events: GameEvent[] }
  | { type: 'step-started'; stepId: string }
  | { type: 'step-completed'; stepId: string }
  | { type: 'scene-completed' }
  | { type: 'script-rejected'; message: string };

export const BOT_NAMES: readonly string[] = ['Rita', 'Sam', 'Tom', 'Uma', 'Vic', 'Wes'];

export interface DriverOptions {
  config: TableConfig;
  seed: number;
  scene?: SceneConfig;
  /** Starting stacks (cents); defaults to a 100 bb buy-in for everyone. */
  stacks?: Partial<Record<SeatIndex, Cents>>;
  /** A forced deal for the first hand of a free table (`?hole=` / `?board=`). */
  firstForced?: ForcedDeal;
  /** Resume a saved table (see `snapshotOf`). */
  resume?: DriverSnapshot;
}

/** Everything needed to rebuild a table exactly (the app stores it opaquely). */
export interface DriverSnapshot {
  handNo: number;
  button: SeatIndex;
  /** Table stacks between hands (settled when the last hand is complete). */
  stacks: Partial<Record<SeatIndex, Cents>>;
  /** The last hand: start stacks, forced deal and action string; absent before the first deal. */
  hand?: {
    startStacks: Partial<Record<SeatIndex, Cents>>;
    forced?: ForcedDeal;
    actions: string;
    verdicts?: HandRecord['verdicts'];
  };
}

export type ActionResult =
  { ok: true; events: DriverEvent[] } | { ok: false; message: string; events: DriverEvent[] };

/** Builds the table config of a scene (names, styles, stacks). */
export function sceneTable(scene: SceneConfig): {
  config: TableConfig;
  stacks: Partial<Record<SeatIndex, Cents>>;
} {
  const stakes = STAKES[scene.stakes ?? '0.5/1'];
  const stacks: Partial<Record<SeatIndex, Cents>> = {};
  let custom = false;
  const seats: SeatConfig[] = scene.seats.map((s) => {
    stacks[s.seat] = s.stack ?? buyInCents(stakes);
    if (s.stack !== undefined) custom = true;
    const style = s.kind === 'bot' ? (s.style ?? 'tag') : null;
    return {
      seat: s.seat,
      kind: s.kind,
      style,
      name: s.name ?? (s.kind === 'hero' ? 'You' : (BOT_NAMES[s.seat - 1] ?? `Seat ${s.seat + 1}`)),
    };
  });
  return {
    config: {
      game: scene.game,
      stakes,
      chipUnit: CHIP_UNIT,
      seats,
      botTopUpTo: custom ? 0 : buyInCents(stakes),
    },
    stacks,
  };
}

export const styleLabel = (style: string | null): string | undefined =>
  style ? (BOT_STYLE_NAMES[style as keyof typeof BOT_STYLE_NAMES] ?? style) : undefined;

export class TableDriver {
  table: TableState;
  readonly config: TableConfig;
  readonly seed: number;
  readonly scene?: SceneConfig;
  readonly runner?: SceneRunner;
  readonly hero: SeatIndex;
  /** Scripted actions the engine refused (the scene test asserts this stays empty). */
  scriptErrors: string[] = [];
  /** Advice verdicts of the hero's decisions in the current hand. */
  verdicts: { i: number; tier: 'b' | 'c' | 's' | 'm' | 'x'; regretCbb: number }[] = [];
  /** The forced deal the current hand started from, for its record. */
  forced?: ForcedDeal;
  private rng = new Map<SeatIndex, RngState>();
  private queues = new Map<SeatIndex, ScriptedAction[]>();
  private dealQueue: ForcedDeal[] = [];
  private firstForced?: ForcedDeal;
  private started = false;
  private blocked = false;
  private staleHandNo = 0;

  constructor(opts: DriverOptions) {
    this.config = opts.config;
    this.seed = opts.seed;
    this.scene = opts.scene;
    this.hero = opts.config.seats.find((s) => s.kind === 'hero')!.seat;
    const stakes = opts.config.stakes;
    const stacks: Partial<Record<SeatIndex, Cents>> = {};
    for (const s of opts.config.seats) stacks[s.seat] = opts.stacks?.[s.seat] ?? buyInCents(stakes);
    this.table = {
      config: opts.config,
      seed: opts.seed,
      handNo: 0,
      button: opts.config.seats[0]!.seat,
      stacks,
      hand: null,
    };
    this.firstForced = opts.firstForced;
    if (opts.scene) {
      this.runner = new SceneRunner(opts.scene);
      this.runner.world = () => this.world();
      this.runner.onStepStart = (s) => this.applyStepStart(s);
    }
    if (opts.resume) this.resume(opts.resume);
  }

  // ---------- reading ----------
  get hand(): HandState | null {
    return this.table.hand;
  }
  get handInProgress(): boolean {
    const h = this.table.hand;
    return !!h && h.phase !== 'complete';
  }
  get toAct(): SeatIndex | null {
    return this.handInProgress ? this.table.hand!.round.toAct : null;
  }
  get heroTurn(): boolean {
    return this.toAct === this.hero;
  }
  get heroStack(): Cents {
    const h = this.table.hand;
    const p = h?.players.find((x) => x.seat === this.hero);
    if (h && h.phase !== 'complete' && p) return p.stack;
    return this.table.stacks[this.hero] ?? 0;
  }
  /** Chips the hero holds at the table, in the pot included (for the saved snapshot). */
  get heroTotal(): Cents {
    const h = this.table.hand;
    const p = h?.players.find((x) => x.seat === this.hero);
    if (h && h.phase !== 'complete' && p) return p.stack + p.committedHand;
    return this.table.stacks[this.hero] ?? 0;
  }
  get step(): SceneStep | undefined {
    return this.runner?.step;
  }
  get sceneDone(): boolean {
    return !!this.runner?.runtime.done;
  }
  /** True when a scene refuses to deal another hand (deals exhausted with `block`). */
  get dealBlocked(): boolean {
    return this.blocked;
  }
  legal(): LegalActions | null {
    return this.heroTurn ? legalActions(this.table.hand!, this.hero) : null;
  }
  world(): SceneWorld {
    const h = this.table.hand;
    const stale = !!h && h.handNo === this.staleHandNo;
    return {
      phase: stale ? null : (h?.phase ?? null),
      showdown: !stale && !!h?.result?.showdown,
      hero: this.hero,
    };
  }
  styleOf(seat: SeatIndex): string | null {
    return this.config.seats.find((s) => s.seat === seat)?.style ?? null;
  }
  record(): HandRecord | null {
    const h = this.table.hand;
    return h
      ? handRecordOf(
          this.config,
          this.seed,
          h,
          this.forced,
          this.verdicts.length ? this.verdicts : undefined,
        )
      : null;
  }
  snapshot(): DriverSnapshot {
    const h = this.table.hand;
    return {
      handNo: this.table.handNo,
      button: this.table.button,
      stacks: { ...this.table.stacks },
      ...(h
        ? {
            hand: {
              startStacks: Object.fromEntries(h.players.map((p) => [p.seat, p.startStack])),
              ...(this.forced ? { forced: this.forced } : {}),
              actions: this.record()!.actions,
              ...(this.verdicts.length ? { verdicts: this.verdicts } : {}),
            },
          }
        : {}),
    };
  }

  // ---------- scene plumbing ----------
  private emit(out: DriverEvent[], events: GameEvent[]): void {
    if (events.length) out.push({ type: 'game', events });
  }

  private applyStepStart(step: SceneStep): void {
    if (step.script) this.setScript(step.script);
    if (step.deals) {
      this.dealQueue = [...step.deals];
      // The step wants a fresh hand: the one on the table (if over) is stale for its conditions.
      const h = this.table.hand;
      this.staleHandNo = h && h.phase === 'complete' ? h.handNo : 0;
    }
  }

  private setScript(script: readonly ScriptedAction[]): void {
    this.queues.clear();
    for (const a of script) {
      const q = this.queues.get(a.seat) ?? [];
      q.push(a);
      this.queues.set(a.seat, q);
    }
  }

  /** Feeds a runner input and handles the steps it completes. */
  private observe(
    out: DriverEvent[],
    input: Parameters<SceneRunner['observe']>[0],
    sizes: readonly SizePreset[] = [],
    adviceFailed = false,
  ): void {
    if (!this.runner) return;
    this.handleChanges(out, this.runner.observe(input, sizes, adviceFailed));
  }

  private handleChanges(out: DriverEvent[], changes: ReturnType<SceneRunner['observe']>): void {
    for (const c of changes) {
      if (c.completedStep) out.push({ type: 'step-completed', stepId: c.completedStep });
      if (c.startedStep) {
        out.push({ type: 'step-started', stepId: c.startedStep });
      }
      if (c.sceneDone) out.push({ type: 'scene-completed' });
    }
  }

  // ---------- dealing ----------
  /** Deals the first hand. A scene applies `steps[0].deals`, deals, then replays the prelude. */
  start(): DriverEvent[] {
    if (this.started) return [];
    this.started = true;
    const out: DriverEvent[] = [];
    const scene = this.scene;
    if (scene) {
      this.dealQueue = [...(scene.deals ?? [])];
      if (scene.script) this.setScript(scene.script);
      this.runner!.begin();
      const first = this.runner!.step;
      if (first) {
        out.push({ type: 'step-started', stepId: first.id });
        this.applyStepStart(first);
      }
    }
    const forced = scene ? this.dealQueue.shift() : this.firstForced;
    if (this.table.handNo > 0) return out;
    const events = this.deal(forced, scene?.button);
    this.emit(out, events);
    if (scene) {
      // The prelude replays against that deal (R20).
      for (const a of scene.prelude ?? []) {
        const h = this.table.hand!;
        if (h.phase === 'complete') break;
        const act = this.resolve(h, a);
        const r = this.applyAndNote(out, act);
        if (!r.ok) {
          this.scriptErrors.push(`prelude: ${r.message}`);
          break;
        }
      }
      this.observe(out, { kind: 'events', events });
    }
    return out;
  }

  private deal(forced: ForcedDeal | undefined, button?: SeatIndex): GameEvent[] {
    this.forced = forced;
    this.verdicts = [];
    let events: GameEvent[];
    if (this.table.handNo === 0 && button !== undefined) {
      const stacks = { ...this.table.stacks };
      const r = dealHandState(this.config, this.seed, 1, button, stacks, forced);
      this.table = { ...this.table, handNo: 1, button, hand: r.hand };
      events = r.events;
    } else {
      // The finished hand was settled into `stacks` already (settleIfDone); starting from a table
      // without it keeps top-ups and resumed tables from being settled again.
      const r = startHand({ ...this.table, hand: null }, forced ? { forced } : undefined);
      this.table = r.table;
      events = r.events;
    }
    this.rng.clear();
    for (const p of this.table.hand!.players)
      this.rng.set(p.seat, seedRng(deriveSeed(this.seed, this.table.handNo, 0xb07, p.seat)));
    this.settleIfDone();
    return events;
  }

  private settleIfDone(): void {
    const h = this.table.hand;
    if (h?.phase === 'complete') this.table = settleTable(this.table, h);
  }

  /** The next hand (R20: the button moves; a scene's forced deals come from its queue). */
  nextHand(): DriverEvent[] {
    const out: DriverEvent[] = [];
    if (this.handInProgress) return out;
    if (!this.started) return this.start();
    if (this.heroStack <= 0 || this.heroStack < 1) return out;
    let forced: ForcedDeal | undefined;
    if (this.scene) {
      forced = this.dealQueue.shift();
      if (!forced && this.scene.deals && this.scene.onDealsExhausted === 'block') {
        this.blocked = true;
        return out;
      }
    }
    const events = this.deal(forced);
    this.emit(out, events);
    this.observe(out, { kind: 'events', events });
    return out;
  }

  // ---------- acting ----------
  private resolve(h: HandState, a: ScriptedAction): Action {
    let to = a.to;
    if (to === undefined && a.size) to = presetTo(h, a.seat, a.size) ?? undefined;
    if (to === undefined && (a.type === 'bet' || a.type === 'raise'))
      to = legalActions(h, a.seat).aggressive?.minTo;
    return { seat: a.seat, type: a.type, ...(to !== undefined ? { to } : {}) };
  }

  private applyAndNote(
    out: DriverEvent[],
    action: Action,
  ): { ok: true; record: ActionRecord; events: GameEvent[] } | { ok: false; message: string } {
    const h = this.table.hand!;
    const v = validateAction(h, action);
    if (!v.ok) return { ok: false, message: v.message };
    const r = applyAction(h, action);
    this.table = { ...this.table, hand: r.hand };
    this.settleIfDone();
    const record = r.hand.actions[r.hand.actions.length - 1]!;
    this.emit(out, r.events);
    return { ok: true, record, events: r.events };
  }

  /** One bot action (scripted first, then the bot's policy). Null when it is not a bot's turn. */
  tick(): DriverEvent[] | null {
    const h = this.table.hand;
    if (!h || h.phase === 'complete') return null;
    const seat = h.round.toAct;
    if (seat === null || seat === this.hero) return null;
    const out: DriverEvent[] = [];
    let action: Action | null = null;
    const q = this.queues.get(seat);
    const head = q?.[0];
    if (head && (!head.street || head.street === h.phase)) {
      q.shift();
      const act = this.resolve(h, head);
      const v = validateAction(h, act);
      if (v.ok) action = act;
      else {
        const message = `scripted ${head.type} by seat ${seat} refused: ${v.message}`;
        this.scriptErrors.push(message);
        out.push({ type: 'script-rejected', message });
      }
    }
    if (!action) {
      const style = this.styleOf(seat) ?? 'tag';
      const rng = this.rng.get(seat) ?? seedRng(deriveSeed(this.seed, h.handNo, 0xb07, seat));
      const view = { game: h.game, hand: publicView(h, seat), seat, style };
      const hole = h.players.find((p) => p.seat === seat)!.hole;
      const d = decide(view, hole, rng);
      this.rng.set(seat, d.rng);
      action = d.action;
    }
    const r = this.applyAndNote(out, action);
    if (!r.ok) throw new Error(`Bot action refused: ${r.message}`);
    this.observe(out, { kind: 'events', events: r.events });
    return out;
  }

  /** Runs every bot action up to the hero's turn or the end of the hand (instant pacing). */
  runBots(limit = 200): DriverEvent[] {
    const out: DriverEvent[] = [];
    for (let i = 0; i < limit; i++) {
      const r = this.tick();
      if (!r) break;
      out.push(...r);
    }
    return out;
  }

  // ---------- the hero ----------
  /** Preset sizes whose amount equals `to` right now. */
  sizesFor(to: Cents | undefined, seat: SeatIndex = this.hero): SizePreset[] {
    const h = this.table.hand;
    if (!h || to === undefined) return [];
    const all: SizePreset[] = ['min', 'third', 'half', 'two-thirds', 'pot', 'all-in'];
    return all.filter((p) => presetTo(h, seat, p) === to);
  }

  /** Whether the current step lets the hero take this action (scenes only). */
  gate(
    a: { type: Action['type']; to?: Cents },
    tier?: DecisionTier,
    adviceFailed = false,
  ): { ok: true } | { ok: false; message: string } {
    const s = this.step;
    if (!s || !this.handInProgress) return { ok: true };
    const refuse = (): { ok: false; message: string } => ({
      ok: false,
      message: s.hint
        ? `Not that one. ${s.hint}`
        : 'This step asks for something else. Read the step on the right.',
    });
    if (s.allowedActions && !s.allowedActions.includes(a.type)) return refuse();
    const sizes = this.sizesFor(a.to);
    if ((a.type === 'bet' || a.type === 'raise') && s.allowedSizes) {
      if (!s.allowedSizes.some((z) => sizes.includes(z)))
        return {
          ok: false,
          message: `Pick one of the allowed sizes: ${s.allowedSizes.join(', ')}.`,
        };
    }
    if (s.expect) {
      const h = this.table.hand!;
      const rec: ActionRecord = {
        seat: this.hero,
        type: a.type,
        ...(a.to !== undefined ? { to: a.to } : {}),
        street: h.phase as ActionRecord['street'],
        added: 0,
        allIn: false,
        incomplete: false,
      };
      const ok = s.expect.some((m: ActionMatcher) => {
        const log = {
          record: rec,
          tier: tier ?? (m.tierAtLeast ? 'best' : undefined),
          sizes,
          adviceFailed,
        };
        return matcherMatches(m, log);
      });
      if (!ok) return refuse();
    }
    return { ok: true };
  }

  /** The hero acts. `meta.tier` and `regretCbb` come from the advice, when it was shown. */
  heroAct(
    a: { type: Action['type']; to?: Cents },
    meta: { tier?: DecisionTier; regretCbb?: number; adviceFailed?: boolean } = {},
  ): ActionResult {
    const out: DriverEvent[] = [];
    const h = this.table.hand;
    if (!h || h.phase === 'complete' || h.round.toAct !== this.hero)
      return { ok: false, message: 'It is not your turn.', events: out };
    const g = this.gate(a, meta.tier, meta.adviceFailed);
    if (!g.ok) return { ok: false, message: g.message, events: out };
    const action: Action = {
      seat: this.hero,
      type: a.type,
      ...(a.to !== undefined ? { to: a.to } : {}),
    };
    const sizes = this.sizesFor(a.to);
    const actionIndex = h.actions.length;
    const r = this.applyAndNote(out, action);
    if (!r.ok) return { ok: false, message: r.message, events: out };
    if (meta.tier)
      this.verdicts.push({
        i: actionIndex,
        tier: TIER_CODE[meta.tier],
        regretCbb: Math.max(0, Math.round(meta.regretCbb ?? 0)),
      });
    this.observe(
      out,
      { kind: 'action', action: r.record, tier: meta.tier, events: r.events },
      sizes,
      meta.adviceFailed === true,
    );
    return { ok: true, events: out };
  }

  // ---------- between hands ----------
  /** The current step judges the tier of the hero's action, so a tap must wait for the advice. */
  get needsTier(): boolean {
    const s = this.step;
    if (!s) return false;
    return (
      (s.expect ?? []).some((m) => m.tierAtLeast !== undefined) ||
      conditionNeedsTier(s.completeWhen)
    );
  }

  /** Chips the hero may add: capped to a buy-in. */
  topUp(to: Cents): boolean {
    if (this.handInProgress) return false;
    const unit = this.config.chipUnit;
    const target = Math.floor(to / unit) * unit;
    const cur = this.table.stacks[this.hero] ?? 0;
    if (target <= cur) return false;
    // Top-ups live in the table's stacks only: the finished hand stays pristine, and deal() never
    // settles it a second time (that would overwrite these stacks).
    this.table = { ...this.table, stacks: { ...this.table.stacks, [this.hero]: target } };
    return true;
  }

  // ---------- scene inputs ----------
  acknowledge(): DriverEvent[] {
    const out: DriverEvent[] = [];
    this.observe(out, { kind: 'acknowledged' });
    return out;
  }
  adviceOpened(why = false): DriverEvent[] {
    const out: DriverEvent[] = [];
    this.observe(out, { kind: 'advice-opened', whyOpened: why });
    return out;
  }
  replayOpened(): DriverEvent[] {
    const out: DriverEvent[] = [];
    this.observe(out, { kind: 'replay-opened' });
    return out;
  }

  // ---------- advice ----------
  /** The advice job for the hero's current decision (public information only, R5). */
  adviceRequest(extraTo?: Cents): AdviceRequest | null {
    const h = this.table.hand;
    if (!h || h.phase === 'complete' || h.round.toAct !== this.hero) return null;
    return adviceRequestFor(h, this.hero, (s) => this.styleOf(s), this.seed, extraTo);
  }

  // ---------- resume ----------
  private resume(s: DriverSnapshot): void {
    this.started = true;
    this.table = {
      ...this.table,
      handNo: s.handNo,
      button: s.button,
      stacks: { ...s.stacks },
      hand: null,
    };
    if (!s.hand) return;
    const r = dealHandState(
      this.config,
      this.seed,
      s.handNo,
      s.button,
      s.hand.startStacks,
      s.hand.forced,
    );
    let hand = r.hand;
    this.forced = s.hand.forced;
    this.rng.clear();
    for (const p of hand.players)
      this.rng.set(p.seat, seedRng(deriveSeed(this.seed, s.handNo, 0xb07, p.seat)));
    for (const tok of s.hand.actions ? decodeActions(s.hand.actions) : []) {
      const seat = hand.round.toAct;
      if (seat === null) break;
      const act: Action = { seat, type: tok.type, ...(tok.to !== undefined ? { to: tok.to } : {}) };
      if (seat !== this.hero) {
        // Burn the bot's RNG exactly as the live decision did (one draw per decision).
        const style = this.styleOf(seat) ?? 'tag';
        const view = { game: hand.game, hand: publicView(hand, seat), seat, style };
        const hole = hand.players.find((p) => p.seat === seat)!.hole;
        const d = decide(view, hole, this.rng.get(seat)!);
        this.rng.set(seat, d.rng);
      }
      hand = applyAction(hand, act).hand;
    }
    this.verdicts = [...(s.hand.verdicts ?? [])];
    // `s.stacks` are authoritative: settled when the saved hand was complete, start-of-hand stacks
    // otherwise (the hand settles itself when it finishes). Never settle again here.
    this.table = { ...this.table, hand };
  }
}

/** Does a condition judge the tier of the hero's action? (walks all/any trees) */
function conditionNeedsTier(c: Condition): boolean {
  if ('all' in c) return c.all.some(conditionNeedsTier);
  if ('any' in c) return c.any.some(conditionNeedsTier);
  if ('action' in c) return c.action.tierAtLeast !== undefined;
  return 'goodDecisions' in c;
}

const TIER_CODE = { best: 'b', close: 'c', small: 's', costly: 'm', blunder: 'x' } as const;

/** Builds the advice request for `hand` as the hero sees it (live play and the replay's "What if"). */
export function adviceRequestFor(
  h: HandState,
  hero: SeatIndex,
  styleOf: (seat: SeatIndex) => string | null,
  seed: number,
  extraTo?: Cents,
): AdviceRequest {
  const l = legalActions(h, hero);
  const cands: Action[] = [];
  if (l.canFold) cands.push({ seat: hero, type: 'fold' });
  if (l.canCheck) cands.push({ seat: hero, type: 'check' });
  else if (l.call > 0) cands.push({ seat: hero, type: 'call' });
  if (l.aggressive) {
    const agg = l.aggressive;
    const seen = new Set<Cents>();
    const add = (to: Cents): void => {
      if (seen.has(to) || to < agg.minTo || to > agg.maxTo) return;
      seen.add(to);
      cands.push({ seat: hero, type: agg.type, to });
    };
    for (const p of sizePresets(h, hero)) add(p.to);
    if (extraTo !== undefined) add(extraTo);
  }
  const styles: Partial<Record<SeatIndex, string>> = {};
  for (const p of h.players) if (p.seat !== hero) styles[p.seat] = styleOf(p.seat) ?? 'tag';
  return {
    hand: publicView(h, hero),
    hero,
    styles,
    candidates: cands,
    seed: deriveSeed(seed, h.handNo, 0xad7, h.actions.length),
  };
}

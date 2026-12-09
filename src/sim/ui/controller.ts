// The table controller: one object that owns the driver, the pacing timer, the advice job, the
// confirm flow (U14), persistence and bankroll (U12, R12). No JSX and no hooks: Simulator.tsx
// subscribes to it. Timers are injectable so tests can run it without waiting.
import { buyInCents, legalActions, totalPot } from '../engine';
import type {
  Action,
  Cents,
  GameEvent,
  GameId,
  HandRecord,
  HandState,
  PlayStats,
  SeatIndex,
} from '../engine/types';
import type { Advice, DecisionTier, OptionAdvice, OptionKey } from '../math/types';
import { BOT_STYLES, BOT_STYLE_NAMES } from '../bots';
import type { BotStyleId } from '../bots/types';
import { TableDriver, sceneTable } from '../scene/driver';
import type { DriverEvent } from '../scene/driver';
import type { AdviceMode, ConfirmOn, SceneConfig, SceneStep } from '../scene/types';
import type { EvClient } from '../worker/protocol';
import { createEvClient } from '../worker/client';
import { announce } from './announcer';
import { bestOption, findOption } from './advice/format';
import type { AdviceContext } from './advice/format';
import { needsConfirm } from './confirm';
import { tableViewFromHand } from './fromEngine';
import type { SeatInfo } from './fromEngine';
import { historyItem, outcomeOf, updateStats } from './handSummary';
import type { SimHost } from './host';
import { newSeed as randomSeed, freeConfig, parseTableSnapshot, stylesFor } from './persist';
import type { TableSnapshot } from './persist';
import { MIN_BUY_IN_BB } from '../engine/games';
import { money, optionLabel, TIER_LABEL, bbText, winnersText } from './text';
import type { ToastItem } from './Toasts';
import { BOT_DELAY_MS } from './animation';
import type { Speed, SeatView, TableView } from './view';
import type { SimSettings } from './types';

export interface SimOptions {
  seed?: number;
  /** Styles for seats 1..5. */
  bots?: readonly BotStyleId[];
  hole?: readonly string[];
  board?: readonly string[];
  game?: GameId;
  stakes?: SimSettings['stakes'];
  /** `?speed=instant` and friends. */
  speed?: Speed;
}

export interface ControllerInit {
  scene?: SceneConfig;
  settings: SimSettings;
  host: SimHost;
  options?: SimOptions;
  onEvent?: (
    e:
      | { type: 'step-completed'; sceneId: string; stepId: string }
      | { type: 'scene-completed'; sceneId: string },
  ) => void;
  /** Test hooks. */
  /** Source of table seeds (random by default); tests inject a seeded one. */
  newSeed?: () => number;
  timers?: { set(fn: () => void, ms: number): unknown; clear(h: unknown): void };
  now?: () => number;
}

let controllerSeq = 0;

export interface SheetState {
  option: OptionKey;
  mode: 'confirm' | 'inspect';
}
export interface AdviceState {
  key: string;
  advice: Advice | null;
  error: boolean;
}

const ADVICE_WAIT_MS = 1500;
let sharedEv: EvClient | null = null;
const defaultEv = (): EvClient => (sharedEv ??= createEvClient());

export function actionText(r: {
  type: Action['type'];
  to?: Cents;
  added: Cents;
  allIn: boolean;
}): string {
  const tail = r.allIn ? ' (all-in)' : '';
  switch (r.type) {
    case 'fold':
      return 'Fold';
    case 'check':
      return 'Check';
    case 'call':
      return `Call ${money(r.added)}${tail}`;
    case 'bet':
      return `Bet ${money(r.to ?? r.added)}${tail}`;
    default:
      return `Raise to ${money(r.to ?? r.added)}${tail}`;
  }
}

export class TableController {
  driver: TableDriver;
  readonly scene?: SceneConfig;
  readonly free: boolean;
  /** Spot tables (`?seed=`, `?hole=`...) are not saved and leave the bankroll alone. */
  readonly ephemeral: boolean;
  settings: SimSettings;
  host: SimHost;
  game: GameId;
  seed: number;
  styles: BotStyleId[];
  labels: Partial<Record<SeatIndex, string>> = {};
  toasts: ToastItem[] = [];
  advice: AdviceState | null = null;
  sheet: SheetState | null = null;
  raiseTo = 0;
  /** An action waiting for the advice to settle (U14: up to 1.5 s). */
  pending: { option: OptionKey; deadline: number } | null = null;
  reviewing = false;
  skipping = false;
  stats: PlayStats;
  bankroll: Cents;
  lastRecord: HandRecord | null = null;
  seatSheet: SeatIndex | null = null;
  /** Hero decisions this hand that were made before the advice was ready. */
  notReady = 0;
  private onChange: () => void = () => undefined;
  private timer: unknown = null;
  private adviceTimer: unknown = null;
  private finalized = 0;
  private decisionKey = '';
  /** The worker client keeps one latest-wins job per key: each table has its own. */
  private readonly jobKey = `advice-${++controllerSeq}`;
  private toastSeq = 0;
  private disposed = false;
  private botBatch: string[] = [];
  private tracked = false;
  private opts: SimOptions;
  private ev: EvClient | null = null;
  private init: ControllerInit;
  private newSeed(): number {
    return this.init.newSeed ? this.init.newSeed() : randomSeed();
  }

  constructor(init: ControllerInit) {
    this.init = init;
    this.scene = init.scene;
    this.settings = init.settings;
    this.host = init.host;
    this.opts = init.options ?? {};
    this.free = !init.scene;
    this.ephemeral =
      this.free &&
      (this.opts.seed !== undefined || !!this.opts.hole || !!this.opts.board || !!this.opts.bots);
    this.game = init.scene?.game ?? this.opts.game ?? init.settings.game;
    const made = this.makeDriver();
    this.driver = made.driver;
    this.seed = made.seed;
    this.styles = made.styles;
    this.stats = this.host.stats(this.game);
    this.bankroll = this.host.bankroll(this.game);
    // The buy-in was debited from the bankroll while making the driver: save the table now so a
    // visit without a Deal cannot burn it.
    this.persist();
  }

  // ---------- plumbing ----------
  subscribe(fn: () => void): () => void {
    this.onChange = fn;
    return () => {
      this.onChange = () => undefined;
    };
  }
  private notify(): void {
    if (!this.disposed) this.onChange();
  }
  private setTimer(fn: () => void, ms: number): unknown {
    return this.init.timers ? this.init.timers.set(fn, ms) : setTimeout(fn, ms);
  }
  private clearTimer(h: unknown): void {
    if (this.init.timers) this.init.timers.clear(h);
    else clearTimeout(h as ReturnType<typeof setTimeout>);
  }
  private now(): number {
    return this.init.now ? this.init.now() : Date.now();
  }
  private client(): EvClient {
    return (this.ev ??= this.host.ev ?? defaultEv());
  }
  dispose(): void {
    this.disposed = true;
    if (this.timer) this.clearTimer(this.timer);
    if (this.adviceTimer) this.clearTimer(this.adviceTimer);
    this.timer = null;
  }

  // ---------- table creation ----------
  private makeDriver(): { driver: TableDriver; seed: number; styles: BotStyleId[] } {
    const { scene, settings, host } = this.init;
    if (scene) {
      const { config, stacks } = sceneTable(scene);
      const seed = scene.seed ?? 1;
      return {
        driver: new TableDriver({ config, seed, scene, stacks }),
        seed,
        styles: [],
      };
    }
    const game = this.game;
    const stakes = this.opts.stakes ?? settings.stakes;
    if (this.ephemeral) {
      const seed = this.opts.seed ?? this.newSeed();
      const styles =
        this.opts.bots?.length === 5 ? [...this.opts.bots] : stylesFor('mixed', seed, []);
      const forced =
        this.opts.hole || this.opts.board
          ? {
              ...(this.opts.hole ? { hole: { 0: [...this.opts.hole] } } : {}),
              ...(this.opts.board ? { board: [...this.opts.board] } : {}),
            }
          : undefined;
      return {
        driver: new TableDriver({
          config: freeConfig(game, stakes, styles),
          seed,
          firstForced: forced,
        }),
        seed,
        styles,
      };
    }
    const snap = parseTableSnapshot(host.loadTable());
    if (snap && snap.game === game && snap.stakes === stakes) {
      return {
        driver: new TableDriver({
          config: freeConfig(game, stakes, snap.styles),
          seed: snap.seed,
          resume: snap.driver,
        }),
        seed: snap.seed,
        styles: snap.styles,
      };
    }
    if (snap) {
      // A table for another game or stakes: cash its chips back into that bankroll.
      host.clearTable();
      host.setBankroll(snap.game, host.bankroll(snap.game) + snap.hero);
    }
    const seed = this.newSeed();
    const preset = host.botPreset?.() ?? 'mixed';
    const styles = stylesFor(preset, seed, settings.bots);
    const config = freeConfig(game, stakes, styles);
    const bank = host.bankroll(game);
    const buyIn = buyInCents(config.stakes);
    const unit = config.chipUnit;
    const stack =
      bank >= MIN_BUY_IN_BB * config.stakes.bb
        ? Math.floor(Math.min(buyIn, bank) / unit) * unit
        : 0;
    host.setBankroll(game, bank - stack);
    return {
      driver: new TableDriver({ config, seed, stacks: { 0: stack } }),
      seed,
      styles,
    };
  }

  /** Starts the table: scenes deal at once (R20), free tables wait for Deal (or resume mid-hand). */
  start(): void {
    const d = this.driver;
    if (this.scene) {
      this.apply(d.start());
    } else if (d.hand) {
      this.finalized = d.hand.phase === 'complete' ? d.hand.handNo : 0;
      this.raiseTo = 0;
    }
    this.pump();
    this.notify();
  }

  // ---------- derived state ----------
  get speed(): Speed {
    const s = this.opts.speed ?? this.scene?.ui?.speed ?? this.settings.pacing;
    return this.settings.reduceMotion ? 'instant' : s;
  }
  get step(): SceneStep | undefined {
    return this.driver.step;
  }
  get adviceMode(): AdviceMode {
    return (
      this.step?.adviceMode ??
      this.scene?.adviceMode ??
      (this.scene ? 'before' : this.settings.adviceMode)
    );
  }
  get confirmOn(): ConfirmOn {
    return (
      this.step?.confirmOn ??
      this.scene?.confirmOn ??
      (this.scene ? 'never' : this.settings.confirmOn)
    );
  }
  get hand(): HandState | null {
    return this.driver.hand;
  }
  get bb(): Cents {
    return this.driver.config.stakes.bb;
  }
  get buyIn(): Cents {
    return buyInCents(this.driver.config.stakes);
  }
  get heroStack(): Cents {
    return this.driver.heroStack;
  }
  get handOver(): boolean {
    return !!this.hand && this.hand.phase === 'complete';
  }
  get needsRebuy(): boolean {
    return this.free && !this.driver.handInProgress && this.heroStack < this.bb;
  }
  get busted(): boolean {
    return this.needsRebuy && this.bankroll < MIN_BUY_IN_BB * this.bb;
  }
  get canTopUp(): boolean {
    return (
      this.free &&
      !this.driver.handInProgress &&
      this.heroStack >= this.bb &&
      this.heroStack < this.buyIn &&
      this.bankroll >= this.bb
    );
  }

  seatInfo(): Partial<Record<SeatIndex, SeatInfo>> {
    const out: Partial<Record<SeatIndex, SeatInfo>> = {};
    for (const s of this.driver.config.seats)
      out[s.seat] = {
        name: s.name,
        ...(s.style ? { style: BOT_STYLE_NAMES[s.style as BotStyleId] ?? s.style } : {}),
      };
    return out;
  }

  view(): TableView {
    const h = this.hand;
    const seats = this.seatInfo();
    if (h) {
      const v = tableViewFromHand(h, {
        hero: this.driver.hero,
        seats,
        actions: this.labels,
        revealAll: !!this.scene?.revealBots,
      });
      const hl = this.step?.highlight?.filter((x) => x.startsWith('seat-')) ?? [];
      const over = h.phase === 'complete';
      return {
        ...v,
        seats: v.seats.map((st) => {
          // After a top-up between hands the finished hand is untouched; show the real stack.
          const stack = over && st.hero ? this.driver.heroStack : st.stack;
          return hl.includes(`seat-${st.seat}`)
            ? { ...st, stack, highlighted: true }
            : stack !== st.stack
              ? { ...st, stack }
              : st;
        }),
      };
    }
    const views: SeatView[] = this.driver.config.seats.map((s) => ({
      seat: s.seat,
      name: s.name,
      style: seats[s.seat]?.style,
      stack: this.driver.table.stacks[s.seat] ?? 0,
      bet: 0,
      status: (this.driver.table.stacks[s.seat] ?? 0) > 0 ? 'active' : 'sitting-out',
      hero: s.seat === this.driver.hero,
      holeCount: 0,
    }));
    return { game: this.game, seats: views, board: [], pot: 0 };
  }

  adviceContext(): AdviceContext | null {
    const h = this.hand;
    if (!h) return null;
    const hero = this.driver.hero;
    const me = h.players.find((p) => p.seat === hero);
    if (!me) return null; // not dealt in (unfunded)
    const legal = legalActions(h, hero);
    const seats = this.seatInfo();
    return {
      game: h.game,
      bb: h.blindAmounts.bb,
      pot: totalPot(h.players),
      toCall: legal.call,
      heroCommitted: me.committedStreet,
      canCheck: legal.canCheck,
      opponents: h.players
        .filter((p) => p.seat !== hero && p.status !== 'folded')
        .map((p) => ({
          seat: p.seat,
          name: seats[p.seat]?.name ?? `Seat ${p.seat + 1}`,
          style: seats[p.seat]?.style,
        })),
    };
  }

  statusText(): string {
    const h = this.hand;
    if (!h) return this.needsRebuy ? 'You are out of chips' : 'Press Deal to start';
    if (h.phase === 'complete') return this.resultText(h);
    const seat = h.round.toAct;
    if (seat === this.driver.hero) return 'Your turn';
    const nm = this.seatInfo()[seat as SeatIndex]?.name;
    return nm ? `${nm} is thinking` : 'Dealing';
  }

  resultText(h: HandState): string {
    const r = h.result;
    if (!r) return 'Hand over';
    const seatsNow = this.view().seats;
    const who = winnersText(seatsNow);
    if (who) return who;
    const net = r.net[this.driver.hero] ?? 0;
    if (net > 0) return `You win ${money(net)}`;
    if (net < 0) return `You lose ${money(-net)}`;
    return 'You break even';
  }

  /** The current decision's option key for an action (the amount's preset when it matches one). */
  optionFor(type: Action['type'], to?: Cents): OptionKey {
    if (type !== 'bet' && type !== 'raise') return { type };
    const sizes = this.driver.sizesFor(to);
    const preset = sizes[0];
    return { type, ...(to !== undefined ? { to } : {}), preset: preset ?? 'custom' };
  }

  adviceFor(option: OptionKey): OptionAdvice | undefined {
    const a = this.advice?.advice;
    return a ? findOption(a, option) : undefined;
  }

  /** The tier of an action for the button badges (null when unknown or advice is hidden). */
  tierOf(type: Action['type'], to?: Cents): DecisionTier | undefined {
    if (this.adviceMode !== 'before') return undefined;
    const a = this.advice?.advice;
    if (!a) return undefined;
    const o = findOption(a, this.optionFor(type, to));
    return o && !o.provisional ? o.tier : undefined;
  }

  // ---------- events ----------
  private toast(text: string, tone: ToastItem['tone'] = 'info'): void {
    const id = `t${++this.toastSeq}`;
    this.toasts = [...this.toasts.slice(-2), { id, text, tone }];
    this.setTimer(() => this.dismissToast(id), 5000);
  }
  dismissToast(id: string): void {
    this.toasts = this.toasts.filter((t) => t.id !== id);
    this.notify();
  }

  private apply(events: DriverEvent[]): void {
    const seats = this.seatInfo();
    this.botBatch = [];
    for (const e of events) {
      if (e.type === 'game') {
        for (const g of e.events) this.applyGame(g, seats);
      } else if (e.type === 'step-completed') {
        if (this.scene)
          this.init.onEvent?.({ type: 'step-completed', sceneId: this.scene.id, stepId: e.stepId });
      } else if (e.type === 'scene-completed') {
        if (this.scene) this.init.onEvent?.({ type: 'scene-completed', sceneId: this.scene.id });
      } else if (e.type === 'script-rejected') {
        // A scripted bot action the engine refused: a content bug. Loud in dev, silent in production.
        if (import.meta.env.DEV) {
          console.warn(`scene script rejected: ${e.message}`);
          this.toast(`Scene script rejected: ${e.message}`);
        }
      }
    }
    if (this.botBatch.length) announce(this.botBatch.join(', '), { dedupeKey: 'bot-action' });
    this.botBatch = [];
  }

  private applyGame(g: GameEvent, seats: Partial<Record<SeatIndex, SeatInfo>>): void {
    if (g.type === 'hand-start') {
      this.labels = {};
      this.advice = null;
      this.sheet = null;
      this.pending = null;
      this.reviewing = false;
      this.toasts = [];
    } else if (g.type === 'action') {
      const r = g.record;
      const text = actionText(r);
      this.labels = { ...this.labels, [r.seat]: text };
      if (r.seat !== this.driver.hero) {
        const nm = seats[r.seat]?.name ?? `Seat ${r.seat + 1}`;
        this.botBatch.push(`${nm} ${text.charAt(0).toLowerCase()}${text.slice(1)}`);
      }
    } else if (g.type === 'street') {
      const keep: Partial<Record<SeatIndex, string>> = {};
      for (const [k, v] of Object.entries(this.labels))
        if (v === 'Fold') keep[Number(k) as SeatIndex] = v;
      this.labels = keep;
    }
  }

  // ---------- the loop ----------
  /** Advances whatever can advance: bot actions (paced), advice, end-of-hand bookkeeping. */
  pump(): void {
    if (this.disposed) return;
    const d = this.driver;
    if (d.handInProgress) {
      const seat = d.toAct;
      if (seat !== null && seat !== d.hero) {
        const ms = BOT_DELAY_MS[this.speed];
        if (ms === 0 || this.skipping) {
          this.apply(d.runBots());
          this.skipping = false;
          this.pump();
          return;
        }
        if (!this.timer)
          this.timer = this.setTimer(() => {
            this.timer = null;
            const r = d.tick();
            if (r) this.apply(r);
            this.pump();
            this.notify();
          }, ms);
        return;
      }
      if (d.heroTurn) this.heroTurnStarted();
      return;
    }
    if (this.handOver) this.finalize();
  }

  private heroTurnStarted(): void {
    const d = this.driver;
    const h = d.hand!;
    const key = `${h.handNo}:${h.actions.length}`;
    if (this.decisionKey !== key) {
      this.decisionKey = key;
      this.raiseTo = d.legal()?.aggressive?.minTo ?? 0;
    }
    if (this.adviceMode === 'never' && !this.needsTier()) return;
    if (this.advice?.key.startsWith(key)) return;
    this.runAdvice(key);
  }

  private needsTier(): boolean {
    const s = this.step;
    return !!s && JSON.stringify([s.expect, s.completeWhen]).includes('tierAtLeast');
  }

  private runAdvice(key: string, extraTo?: Cents): void {
    const req = this.driver.adviceRequest(extraTo);
    if (!req) return;
    const k = extraTo === undefined ? key : `${key}:${extraTo}`;
    const keep = this.advice?.key.startsWith(key) ? this.advice.advice : null;
    this.advice = { key: k, advice: extraTo === undefined ? null : keep, error: false };
    const mine = this.advice;
    this.client()
      .run('advice', req, {
        key: this.jobKey,
        onProgress: (_p, partial) => {
          if (this.advice !== mine || !partial) return;
          this.advice = { ...mine, advice: partial as Advice };
          this.afterAdvice();
        },
      })
      .then(
        (res) => {
          if (this.disposed || (this.advice?.key !== k && this.advice !== mine)) return;
          this.advice = { key: k, advice: res, error: false };
          this.afterAdvice();
        },
        (err: unknown) => {
          if (err instanceof Error && err.name === 'AbortError') return;
          if (this.advice?.key !== k) return;
          this.advice = { key: k, advice: null, error: true };
          this.afterAdvice();
        },
      );
  }

  private afterAdvice(): void {
    if (this.pending) this.resolvePending();
    this.notify();
  }

  // ---------- the hero ----------
  setRaiseTo(to: Cents): void {
    this.raiseTo = to;
    this.notify();
  }

  /** The hero taps Fold / Check / Call / Bet / Raise. */
  act(type: Action['type'], to?: Cents): void {
    const d = this.driver;
    if (!d.heroTurn || this.sheet || this.pending) return;
    const g = d.gate({ type, to });
    if (!g.ok) {
      this.toast(g.message);
      this.notify();
      return;
    }
    const option = this.optionFor(type, to);
    if (this.adviceMode === 'never' || this.advice?.error) {
      if (this.confirmOn === 'all') this.sheet = { option, mode: 'confirm' };
      else return this.commit(option);
      this.notify();
      return;
    }
    // A custom size the job has not priced yet: ask for it, then decide.
    const a = this.advice?.advice;
    if (a && (type === 'bet' || type === 'raise') && !findOption(a, option) && this.advice) {
      this.runAdvice(this.decisionKey, to);
    }
    this.pending = { option, deadline: this.now() + ADVICE_WAIT_MS };
    this.resolvePending();
    this.notify();
  }

  private resolvePending(): void {
    const p = this.pending;
    if (!p) return;
    const a = this.advice?.advice;
    const o = a ? findOption(a, p.option) : undefined;
    const settled = !!o && !o.provisional && !!a?.done;
    // A step that judges the tier waits for the advice without a deadline, unless the job failed.
    const expired = (this.now() >= p.deadline && !this.driver.needsTier) || !!this.advice?.error;
    if (!settled && !expired) {
      if (this.confirmOn === 'all' && !this.sheet)
        this.sheet = { option: p.option, mode: 'confirm' };
      if (!this.adviceTimer)
        this.adviceTimer = this.setTimer(() => {
          this.adviceTimer = null;
          this.resolvePending();
          this.notify();
        }, 100);
      return;
    }
    this.pending = null;
    if (needsConfirm(o?.tier ?? 'best', this.confirmOn, !!o?.provisional)) {
      this.sheet = { option: p.option, mode: 'confirm' };
      return;
    }
    this.commit(p.option);
  }

  /** Takes the action (after any confirm step). */
  commit(option: OptionKey): void {
    const d = this.driver;
    const o = this.adviceFor(option);
    const best = this.advice?.advice ? bestOption(this.advice.advice) : undefined;
    // A tap that committed before the estimate settled gets no verdict, now or later.
    const ready = !!o && !o.provisional && !!this.advice?.advice?.done;
    if (this.adviceMode !== 'never' && !ready) this.notReady += 1;
    const tier = this.adviceMode === 'never' || !ready ? undefined : o?.tier;
    const regret =
      ready && o ? (best ? Math.max(0, best.ev.value - o.ev.value) : o.regret.value) : 0;
    const advice = this.advice?.advice;
    // The advice job failed: a step that judges the tier cannot be failed by that (runner: passed).
    const adviceFailed = this.adviceMode !== 'never' && !!this.advice?.error;
    const skipTier = adviceFailed && d.needsTier;
    const r = d.heroAct(
      { type: option.type, to: option.to },
      { tier, regretCbb: Math.round(regret * 100), ...(skipTier ? { adviceFailed: true } : {}) },
    );
    if (r.ok && skipTier)
      this.toast(
        "Advice isn't available right now, so this step's quality check counts as passed.",
      );
    this.sheet = null;
    this.pending = null;
    if (!r.ok) {
      this.toast(r.message);
      this.notify();
      return;
    }
    this.advice = null;
    this.raiseTo = 0;
    this.apply(r.events);
    if (this.adviceMode === 'after' && ready && o && advice) {
      const b = best ? optionLabel(best.option, undefined, true) : '';
      this.toast(
        `${optionLabel(option, undefined, true)}: ${TIER_LABEL[o.tier]}${
          o.tier !== 'best' && best ? ` (${bbText(-regret)} vs ${b})` : ''
        }`,
      );
    }
    this.persist();
    this.pump();
    this.notify();
  }

  confirm(option: OptionKey): void {
    if (this.sheet?.mode !== 'confirm') return;
    this.commit(option);
  }
  cancel(): void {
    this.sheet = null;
    this.pending = null;
    this.notify();
  }
  selectOption(o: OptionKey): void {
    if (this.sheet) {
      this.sheet = { ...this.sheet, option: o };
      this.notify();
    }
  }
  openDetails(): void {
    const a = this.advice?.advice;
    const option = a ? (bestOption(a)?.option ?? a.best) : ({ type: 'call' } as OptionKey);
    this.sheet = { option, mode: 'inspect' };
    this.apply(this.driver.adviceOpened(false));
    this.notify();
  }
  /** Tap on the table while bots are acting skips to the hero's turn (U13). */
  skip(): void {
    if (this.driver.handInProgress && !this.driver.heroTurn && !this.skipping) {
      this.skipping = true;
      if (this.timer) {
        this.clearTimer(this.timer);
        this.timer = null;
      }
      this.pump();
      this.notify();
    }
  }

  // ---------- between hands ----------
  next(): void {
    const d = this.driver;
    if (d.handInProgress) return;
    if (this.needsRebuy) return;
    this.notReady = 0;
    this.reviewing = false;
    this.apply(d.nextHand());
    if (!this.tracked && this.free && !this.ephemeral) {
      this.tracked = true;
      this.host.track?.(`play-session/${this.game}`);
    }
    this.persist();
    this.pump();
    this.notify();
  }

  acknowledge(): void {
    this.apply(this.driver.acknowledge());
    this.pump();
    this.notify();
  }

  review(): void {
    this.reviewing = true;
    this.apply(this.driver.replayOpened());
    this.notify();
  }
  closeReview(): void {
    this.reviewing = false;
    this.notify();
  }

  topUp(): void {
    const room = this.buyIn - this.heroStack;
    const add = Math.min(room, Math.floor(this.bankroll / 5) * 5);
    if (add <= 0 || !this.canTopUp) return;
    this.moveChips(add);
  }
  rebuy(): void {
    if (!this.needsRebuy || this.busted) return;
    const add = Math.min(this.buyIn - this.heroStack, Math.floor(this.bankroll / 5) * 5);
    if (add < this.bb) return;
    this.moveChips(add);
    this.stats = { ...this.stats, rebuys: this.stats.rebuys + 1 };
    if (!this.ephemeral) this.host.setStats(this.game, this.stats);
  }
  private moveChips(add: Cents): void {
    this.driver.topUp(this.heroStack + add);
    this.bankroll -= add;
    if (!this.ephemeral) this.host.setBankroll(this.game, this.bankroll);
    this.persist();
    this.notify();
  }
  /** R12: reset the bankroll and sit down again with a new table. */
  resetBankroll(): void {
    this.host.resetBankroll(this.game);
    this.rebuild();
  }
  /** Restart (scenes) or re-create the table (after a reset). */
  rebuild(): void {
    this.dispose();
    this.disposed = false;
    const made = this.makeDriver();
    this.driver = made.driver;
    this.seed = made.seed;
    this.styles = made.styles;
    this.labels = {};
    this.toasts = [];
    this.advice = null;
    this.sheet = null;
    this.pending = null;
    this.finalized = 0;
    this.decisionKey = '';
    this.stats = this.host.stats(this.game);
    this.bankroll = this.host.bankroll(this.game);
    // makeDriver debited the buy-in: save the new table now (as the constructor does), or a reload
    // would find no table and debit a second buy-in.
    this.persist();
    this.start();
  }

  // ---------- end of hand and persistence ----------
  private finalize(): void {
    const h = this.hand!;
    if (this.finalized === h.handNo) return;
    this.finalized = h.handNo;
    // The result is announced once, by the status line (a live region); no toast or second announcement.
    this.lastRecord = this.driver.record();
    if (this.free) {
      const rec = this.lastRecord!;
      const o = outcomeOf(h, this.driver.hero);
      if (!this.ephemeral) {
        this.stats = updateStats(this.stats, o, rec.verdicts);
        this.host.setStats(this.game, this.stats);
      }
      if (!this.ephemeral) {
        this.host.pushHistory(historyItem(rec, h, this.driver.hero, this.now()));
        this.persist();
      }
    }
  }

  /** Writes the table snapshot (free tables only). */
  persist(): void {
    if (!this.free || this.ephemeral) return;
    const snap: TableSnapshot = {
      v: 1,
      game: this.game,
      stakes: this.driver.config.stakes.id,
      seed: this.seed,
      styles: this.styles,
      hero: this.driver.heroTotal,
      driver: this.driver.snapshot(),
    };
    this.host.saveTable(snap);
  }

  openSeat(seat: SeatIndex): void {
    this.seatSheet = seat;
    this.notify();
  }

  closeSeat(): void {
    this.seatSheet = null;
    this.notify();
  }

  seatStyleBlurb(seat: SeatIndex): { name: string; style: string; blurb: string } | null {
    const s = this.driver.config.seats.find((x) => x.seat === seat);
    if (!s || !s.style) return null;
    const st = BOT_STYLES[s.style as BotStyleId];
    return { name: s.name, style: st.name, blurb: st.blurb };
  }
}

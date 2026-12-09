// Strict scene validation (simulator.md 6.2): unknown keys anywhere, unknown ids and kinds, seat and
// card rules, money on the chip unit, a prelude or script that is illegal when replayed through the
// engine, steps that can never be completed. Errors carry a path like `steps[2].expect[0].size`.
import {
  GAMES,
  applyAction,
  dealHandState,
  legalActions,
  parseCard,
  presetTo,
  validateAction,
} from '../engine';
import { BOT_STYLE_IDS } from '../bots/types';
import { CHIP_UNIT, GAME_IDS } from '../engine/types';
import type {
  Action,
  ForcedDeal,
  GameId,
  HandState,
  SeatIndex,
  StakesId,
  TableConfig,
} from '../engine/types';
import { STAKES, buyInCents } from '../engine/games';
import type { SceneConfig, ScriptedAction } from './types';

export type SceneValidation = { ok: true; scene: SceneConfig } | { ok: false; errors: string[] };

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const ACTION_TYPES = ['fold', 'check', 'call', 'bet', 'raise'] as const;
const SIZES = ['min', 'third', 'half', 'two-thirds', 'pot', 'all-in'] as const;
const STREETS = ['preflop', 'flop', 'turn', 'river'] as const;
const TIERS = ['best', 'close', 'small', 'costly', 'blunder'] as const;
const ADVICE_MODES = ['before', 'after', 'never'] as const;
const CONFIRM_ON = ['all', 'costly', 'blunder', 'never'] as const;
const EVENTS = [
  'hand-start',
  'post',
  'deal-hole',
  'action',
  'street',
  'uncalled',
  'reveal',
  'award',
  'hand-end',
] as const;
const HIGHLIGHTS = ['fold', 'check', 'call', 'bet', 'raise', 'pot', 'board'] as const;
const PL_BAD_SIZES: readonly string[] = ['third', 'two-thirds', 'all-in'];

class Ctx {
  errors: string[] = [];
  err(path: string, msg: string): void {
    this.errors.push(`${path}: ${msg}`);
  }
}

function keys(c: Ctx, path: string, o: Record<string, unknown>, allowed: readonly string[]): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) c.err(`${path}.${k}`, 'unknown key');
}
const one = <T extends string>(c: Ctx, path: string, v: unknown, opts: readonly T[]): v is T => {
  if (typeof v === 'string' && (opts as readonly string[]).includes(v)) return true;
  c.err(path, `expected one of ${opts.join(', ')}`);
  return false;
};
function str(c: Ctx, path: string, v: unknown, nonEmpty = true): v is string {
  if (typeof v === 'string' && (!nonEmpty || v.trim() !== '')) return true;
  c.err(path, 'expected a non-empty string');
  return false;
}
function cents(c: Ctx, path: string, v: unknown): v is number {
  if (typeof v === 'number' && Number.isInteger(v) && v > 0 && v % CHIP_UNIT === 0) return true;
  c.err(path, `expected a positive whole number of cents that is a multiple of ${CHIP_UNIT}`);
  return false;
}
const seatNo = (c: Ctx, path: string, v: unknown): v is SeatIndex => {
  if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 5) return true;
  c.err(path, 'expected a seat 0..5');
  return false;
};
function list(c: Ctx, path: string, v: unknown): v is unknown[] {
  if (Array.isArray(v)) return true;
  c.err(path, 'expected a list');
  return false;
}

function checkDeal(
  c: Ctx,
  path: string,
  d: unknown,
  game: GameId | null,
  seats: Set<number>,
): void {
  if (!isObj(d)) return c.err(path, 'expected an object');
  keys(c, path, d, ['hole', 'board']);
  const seen = new Set<number>();
  const card = (p: string, v: unknown): void => {
    if (typeof v !== 'string') return c.err(p, 'expected a card code like As');
    try {
      const n = parseCard(v);
      if (seen.has(n)) c.err(p, `duplicate card ${v}`);
      seen.add(n);
    } catch {
      c.err(p, `malformed card code "${v}"`);
    }
  };
  if (d.hole !== undefined) {
    if (!isObj(d.hole)) c.err(`${path}.hole`, 'expected a map of seat to cards');
    else
      for (const [k, v] of Object.entries(d.hole)) {
        const p = `${path}.hole.${k}`;
        const s = Number(k);
        if (!Number.isInteger(s) || s < 0 || s > 5) {
          c.err(p, 'expected a seat 0..5');
          continue;
        }
        if (!seats.has(s)) c.err(p, `seat ${s} is not in the scene`);
        if (!list(c, p, v)) continue;
        if (game && v.length !== GAMES[game].holeCards)
          c.err(p, `${game} needs ${GAMES[game].holeCards} hole cards`);
        v.forEach((x, i) => card(`${p}[${i}]`, x));
      }
  }
  if (d.board !== undefined && list(c, `${path}.board`, d.board)) {
    if (d.board.length < 1 || d.board.length > 5) c.err(`${path}.board`, 'expected 1 to 5 cards');
    d.board.forEach((x, i) => card(`${path}.board[${i}]`, x));
  }
}

function checkMatcher(c: Ctx, path: string, m: unknown, pl: boolean, neverAdvice: boolean): void {
  if (!isObj(m)) return c.err(path, 'expected an object');
  keys(c, path, m, ['type', 'size', 'minTo', 'maxTo', 'street', 'tierAtLeast']);
  if (Array.isArray(m.type)) {
    if (m.type.length === 0) c.err(`${path}.type`, 'expected at least one action type');
    m.type.forEach((t, i) => one(c, `${path}.type[${i}]`, t, ACTION_TYPES));
  } else one(c, `${path}.type`, m.type, ACTION_TYPES);
  if (
    m.size !== undefined &&
    one(c, `${path}.size`, m.size, SIZES) &&
    pl &&
    PL_BAD_SIZES.includes(m.size)
  )
    c.err(`${path}.size`, `'${m.size}' is not a pot-limit size (use min, half or pot)`);
  if (m.minTo !== undefined) cents(c, `${path}.minTo`, m.minTo);
  if (m.maxTo !== undefined) cents(c, `${path}.maxTo`, m.maxTo);
  if (m.street !== undefined) one(c, `${path}.street`, m.street, STREETS);
  if (m.tierAtLeast !== undefined) {
    one(c, `${path}.tierAtLeast`, m.tierAtLeast, TIERS);
    if (neverAdvice) c.err(`${path}.tierAtLeast`, "needs advice, but adviceMode is 'never'");
  }
}

function checkCond(c: Ctx, path: string, cond: unknown, pl: boolean, never: boolean): void {
  if (!isObj(cond)) return c.err(path, 'expected an object');
  const ks = Object.keys(cond).filter((k) => k !== 'count');
  if (ks.length !== 1) return c.err(path, 'expected exactly one condition kind');
  const k = ks[0]!;
  const p = `${path}.${k}`;
  const v = cond[k];
  if (cond.count !== undefined) {
    if (k !== 'action' && k !== 'event')
      c.err(`${path}.count`, 'count only goes with action or event');
    else if (typeof cond.count !== 'number' || !Number.isInteger(cond.count) || cond.count < 1)
      c.err(`${path}.count`, 'expected a whole number >= 1');
  }
  switch (k) {
    case 'all':
    case 'any':
      if (list(c, p, v)) {
        if (v.length === 0) c.err(p, 'expected at least one condition');
        v.forEach((x, i) => checkCond(c, `${p}[${i}]`, x, pl, never));
      }
      break;
    case 'action':
      checkMatcher(c, p, v, pl, never);
      break;
    case 'event':
      one(c, p, v, EVENTS);
      break;
    case 'street':
      one(c, p, v, [...STREETS, 'showdown', 'complete'] as const);
      break;
    case 'hands':
      if (typeof v !== 'number' || !Number.isInteger(v) || v < 1)
        c.err(p, 'expected a whole number >= 1');
      break;
    case 'handResult':
      if (!isObj(v)) c.err(p, 'expected an object');
      else {
        keys(c, p, v, ['won', 'split', 'scoop', 'minNet']);
        for (const b of ['won', 'split', 'scoop'])
          if (v[b] !== undefined && typeof v[b] !== 'boolean')
            c.err(`${p}.${b}`, 'expected true or false');
        if (v.minNet !== undefined && (typeof v.minNet !== 'number' || !Number.isInteger(v.minNet)))
          c.err(`${p}.minNet`, 'expected whole cents');
      }
      break;
    case 'adviceOpened':
      if (!isObj(v)) c.err(p, 'expected an object');
      else {
        keys(c, p, v, ['whyOpened']);
        if (v.whyOpened !== undefined && typeof v.whyOpened !== 'boolean')
          c.err(`${p}.whyOpened`, 'expected true or false');
      }
      if (never) c.err(p, "needs advice, but adviceMode is 'never'");
      break;
    case 'goodDecisions':
      if (!isObj(v)) c.err(p, 'expected an object');
      else {
        keys(c, p, v, ['count', 'tierAtLeast']);
        if (typeof v.count !== 'number' || !Number.isInteger(v.count) || v.count < 1)
          c.err(`${p}.count`, 'expected a whole number >= 1');
        if (v.tierAtLeast !== undefined) one(c, `${p}.tierAtLeast`, v.tierAtLeast, TIERS);
      }
      if (never) c.err(p, "needs advice, but adviceMode is 'never'");
      break;
    case 'replayOpened':
    case 'acknowledged':
      if (v !== true) c.err(p, 'expected true');
      break;
    default:
      c.err(path, `unknown condition kind "${k}"`);
  }
}

function checkScripted(
  c: Ctx,
  path: string,
  a: unknown,
  pl: boolean,
  seats: Map<number, string>,
  botsOnly: boolean,
): void {
  if (!isObj(a)) return c.err(path, 'expected an object');
  keys(c, path, a, ['seat', 'street', 'type', 'to', 'size']);
  if (seatNo(c, `${path}.seat`, a.seat)) {
    if (!seats.has(a.seat)) c.err(`${path}.seat`, `seat ${a.seat} is not in the scene`);
    else if (botsOnly && seats.get(a.seat) === 'hero')
      c.err(`${path}.seat`, 'a script is for bots; the hero acts for themselves');
  }
  if (a.street !== undefined) one(c, `${path}.street`, a.street, STREETS);
  one(c, `${path}.type`, a.type, ACTION_TYPES);
  if (a.to !== undefined) cents(c, `${path}.to`, a.to);
  if (
    a.size !== undefined &&
    one(c, `${path}.size`, a.size, SIZES) &&
    pl &&
    PL_BAD_SIZES.includes(a.size)
  )
    c.err(`${path}.size`, `'${a.size}' is not a pot-limit size (use min, half or pot)`);
  if ((a.type === 'bet' || a.type === 'raise') && a.to !== undefined && a.size !== undefined)
    c.err(path, 'give either to or size, not both');
  if (
    (a.type === 'fold' || a.type === 'check' || a.type === 'call') &&
    (a.to !== undefined || a.size !== undefined)
  )
    c.err(path, `${String(a.type)} takes no amount`);
}

function matchersOverlap(cond: Record<string, unknown>, expect: unknown[]): boolean {
  const types = (m: unknown): string[] =>
    isObj(m) ? (Array.isArray(m.type) ? (m.type as string[]) : [m.type as string]) : [];
  const want = types(cond.action);
  return expect.some((e) => types(e).some((t) => want.includes(t)));
}

function checkStep(
  c: Ctx,
  path: string,
  s: unknown,
  pl: boolean,
  seats: Map<number, string>,
  sceneSeatSet: Set<number>,
  game: GameId | null,
  sceneAdvice: string,
): void {
  if (!isObj(s)) return c.err(path, 'expected an object');
  keys(c, path, s, [
    'id',
    'text',
    'hint',
    'math',
    'deals',
    'script',
    'allowedActions',
    'allowedSizes',
    'expect',
    'highlight',
    'adviceMode',
    'confirmOn',
    'openAdvice',
    'completeWhen',
    'advance',
  ]);
  str(c, `${path}.id`, s.id);
  str(c, `${path}.text`, s.text);
  if (s.hint !== undefined) str(c, `${path}.hint`, s.hint);
  if (s.math !== undefined) str(c, `${path}.math`, s.math);
  if (s.deals !== undefined && list(c, `${path}.deals`, s.deals))
    s.deals.forEach((d, i) => checkDeal(c, `${path}.deals[${i}]`, d, game, sceneSeatSet));
  if (s.script !== undefined && list(c, `${path}.script`, s.script))
    s.script.forEach((a, i) => checkScripted(c, `${path}.script[${i}]`, a, pl, seats, true));
  if (s.allowedActions !== undefined && list(c, `${path}.allowedActions`, s.allowedActions))
    s.allowedActions.forEach((t, i) => one(c, `${path}.allowedActions[${i}]`, t, ACTION_TYPES));
  if (s.allowedSizes !== undefined && list(c, `${path}.allowedSizes`, s.allowedSizes))
    s.allowedSizes.forEach((t, i) => {
      if (one(c, `${path}.allowedSizes[${i}]`, t, SIZES) && pl && PL_BAD_SIZES.includes(t))
        c.err(
          `${path}.allowedSizes[${i}]`,
          `'${t}' is not a pot-limit size (use min, half or pot)`,
        );
    });
  if (s.highlight !== undefined && list(c, `${path}.highlight`, s.highlight))
    s.highlight.forEach((h, i) => {
      if (typeof h === 'string' && /^seat-[0-5]$/.test(h)) {
        if (!sceneSeatSet.has(Number(h.slice(5))))
          c.err(`${path}.highlight[${i}]`, `${h} is not in the scene`);
      } else one(c, `${path}.highlight[${i}]`, h, HIGHLIGHTS);
    });
  const advice = typeof s.adviceMode === 'string' ? s.adviceMode : sceneAdvice;
  if (s.adviceMode !== undefined) one(c, `${path}.adviceMode`, s.adviceMode, ADVICE_MODES);
  if (s.confirmOn !== undefined) one(c, `${path}.confirmOn`, s.confirmOn, CONFIRM_ON);
  if (s.openAdvice !== undefined && typeof s.openAdvice !== 'boolean')
    c.err(`${path}.openAdvice`, 'expected true or false');
  if (s.openAdvice === true && advice === 'never')
    c.err(`${path}.openAdvice`, "needs advice, but adviceMode is 'never'");
  if (s.advance !== undefined) one(c, `${path}.advance`, s.advance, ['auto', 'button'] as const);
  const never = advice === 'never';
  let expect: unknown[] | null = null;
  if (s.expect !== undefined && list(c, `${path}.expect`, s.expect)) {
    expect = s.expect;
    if (s.expect.length === 0) c.err(`${path}.expect`, 'expected at least one matcher');
    s.expect.forEach((m, i) => checkMatcher(c, `${path}.expect[${i}]`, m, pl, never));
  }
  if (s.completeWhen === undefined) c.err(`${path}.completeWhen`, 'required');
  else checkCond(c, `${path}.completeWhen`, s.completeWhen, pl, never);
  // allowedActions and expect must leave the hero something to do.
  if (Array.isArray(s.allowedActions) && expect) {
    const allowed = s.allowedActions as string[];
    const ok = expect.some((m) => {
      const t = isObj(m) ? (Array.isArray(m.type) ? (m.type as string[]) : [m.type as string]) : [];
      return t.some((x) => allowed.includes(x));
    });
    if (!ok) c.err(`${path}.expect`, 'no expected action is in allowedActions');
  }
  if (
    isObj(s.completeWhen) &&
    s.completeWhen.action !== undefined &&
    expect &&
    !matchersOverlap(s.completeWhen, expect)
  )
    c.err(`${path}.completeWhen`, 'the expected actions can never satisfy this condition');
  if (
    isObj(s.completeWhen) &&
    isObj(s.completeWhen.action) &&
    Array.isArray(s.allowedActions) &&
    !matchersOverlap(
      s.completeWhen,
      (s.allowedActions as string[]).map((t) => ({ type: t })),
    )
  )
    c.err(`${path}.completeWhen`, 'no allowed action can satisfy this condition');
}

/** Plays prelude and the first scripted bot actions against the forced deal; reports illegal ones. */
function replayCheck(c: Ctx, scene: SceneConfig): void {
  const seatsDefs = scene.seats;
  const stakes = STAKES[scene.stakes ?? '0.5/1'];
  const config: TableConfig = {
    game: scene.game,
    stakes,
    chipUnit: CHIP_UNIT,
    botTopUpTo: 0,
    seats: seatsDefs.map((s) => ({
      seat: s.seat,
      name: s.name ?? `Seat ${s.seat}`,
      kind: s.kind,
      style: s.kind === 'bot' ? (s.style ?? 'tag') : null,
    })),
  };
  const stacks: Partial<Record<SeatIndex, number>> = {};
  for (const s of seatsDefs) stacks[s.seat] = s.stack ?? buyInCents(stakes);
  const seatNos = seatsDefs.map((s) => s.seat).sort((a, b) => a - b);
  const button = scene.button ?? seatNos[0]!;
  if (!seatNos.includes(button)) return c.err('button', `seat ${button} is not in the scene`);
  const forced: ForcedDeal | undefined = scene.steps?.[0]?.deals?.[0] ?? scene.deals?.[0];
  let hand: HandState;
  try {
    hand = dealHandState(config, scene.seed ?? 1, 1, button, stacks, forced).hand;
  } catch (e) {
    return c.err('deals', (e as Error).message);
  }
  const apply = (a: ScriptedAction, path: string, bot: boolean): boolean => {
    const toAct = hand.round.toAct;
    if (toAct === null) {
      c.err(path, 'the hand is already over');
      return false;
    }
    if (toAct !== a.seat) {
      c.err(path, `it is seat ${toAct}'s turn, not seat ${a.seat}'s`);
      return false;
    }
    if (a.street && hand.phase !== a.street) {
      c.err(path, `the hand is on the ${hand.phase}, not the ${a.street}`);
      return false;
    }
    let to = a.to;
    if (to === undefined && a.size !== undefined) to = presetTo(hand, a.seat, a.size) ?? undefined;
    if (to === undefined && (a.type === 'bet' || a.type === 'raise'))
      to = legalActions(hand, a.seat).aggressive?.minTo;
    const act: Action = { seat: a.seat, type: a.type, ...(to !== undefined ? { to } : {}) };
    const v = validateAction(hand, act);
    if (!v.ok) {
      c.err(path, `${bot ? 'scripted' : 'prelude'} action is illegal: ${v.message}`);
      return false;
    }
    hand = applyAction(hand, act).hand;
    return true;
  };
  for (let i = 0; i < (scene.prelude ?? []).length; i++)
    if (!apply(scene.prelude![i]!, `prelude[${i}]`, false)) return;
  // Hand 1's scripts: follow the first steps' queues until the hero's turn or a seat with no script.
  const hero = seatsDefs.find((s) => s.kind === 'hero')!.seat;
  const queues = new Map<SeatIndex, { a: ScriptedAction; path: string }[]>();
  const steps = scene.steps ?? [];
  const take = (arr: readonly ScriptedAction[] | undefined, base: string): void => {
    queues.clear();
    (arr ?? []).forEach((a, i) => {
      const q = queues.get(a.seat) ?? [];
      q.push({ a, path: `${base}[${i}]` });
      queues.set(a.seat, q);
    });
  };
  take(scene.script, 'script');
  if (steps[0])
    take(steps[0].script ?? scene.script, steps[0].script ? 'steps[0].script' : 'script');
  for (let guard = 0; guard < 60; guard++) {
    const seat = hand.round.toAct;
    if (seat === null || seat === hero) return;
    const head = queues.get(seat)?.[0];
    if (!head) return;
    queues.get(seat)!.shift();
    if (!apply(head.a, head.path, true)) return;
  }
}

export function validateScene(json: unknown): SceneValidation {
  const c = new Ctx();
  if (!isObj(json)) return { ok: false, errors: ['scene: expected an object'] };
  keys(c, 'scene', json, [
    'id',
    'version',
    'title',
    'game',
    'stakes',
    'seats',
    'button',
    'seed',
    'deals',
    'onDealsExhausted',
    'prelude',
    'script',
    'adviceMode',
    'confirmOn',
    'revealBots',
    'ui',
    'steps',
  ]);
  str(c, 'id', json.id);
  if (json.version !== 1) c.err('version', 'expected 1');
  const gameOk = one(c, 'game', json.game, GAME_IDS);
  const game = gameOk ? (json.game as GameId) : null;
  const pl = game !== null && GAMES[game].structure === 'pot-limit';
  if (json.title !== undefined) str(c, 'title', json.title);
  if (json.stakes !== undefined) one(c, 'stakes', json.stakes, Object.keys(STAKES) as StakesId[]);
  if (json.seed !== undefined && (typeof json.seed !== 'number' || !Number.isInteger(json.seed)))
    c.err('seed', 'expected a whole number');
  if (json.onDealsExhausted !== undefined)
    one(c, 'onDealsExhausted', json.onDealsExhausted, ['random', 'block'] as const);
  if (json.adviceMode !== undefined) one(c, 'adviceMode', json.adviceMode, ADVICE_MODES);
  if (json.confirmOn !== undefined) one(c, 'confirmOn', json.confirmOn, CONFIRM_ON);
  if (json.revealBots !== undefined && typeof json.revealBots !== 'boolean')
    c.err('revealBots', 'expected true or false');
  if (json.ui !== undefined) {
    if (!isObj(json.ui)) c.err('ui', 'expected an object');
    else {
      keys(c, 'ui', json.ui, [
        'orientation',
        'speed',
        'showHistory',
        'showSession',
        'showRanges',
        'compact',
      ]);
      if (json.ui.orientation !== undefined)
        one(c, 'ui.orientation', json.ui.orientation, ['auto', 'portrait', 'landscape'] as const);
      if (json.ui.speed !== undefined)
        one(c, 'ui.speed', json.ui.speed, ['normal', 'fast', 'instant'] as const);
      for (const b of ['showHistory', 'showSession', 'showRanges', 'compact'])
        if (json.ui[b] !== undefined && typeof json.ui[b] !== 'boolean')
          c.err(`ui.${b}`, 'expected true or false');
    }
  }

  // seats
  const seatMap = new Map<number, string>();
  if (list(c, 'seats', json.seats)) {
    if (json.seats.length < 2 || json.seats.length > 6) c.err('seats', 'expected 2 to 6 seats');
    let heroes = 0;
    json.seats.forEach((s, i) => {
      const p = `seats[${i}]`;
      if (!isObj(s)) return c.err(p, 'expected an object');
      keys(c, p, s, ['seat', 'name', 'kind', 'style', 'stack']);
      if (seatNo(c, `${p}.seat`, s.seat)) {
        if (seatMap.has(s.seat)) c.err(`${p}.seat`, `seat ${s.seat} is listed twice`);
        seatMap.set(s.seat, String(s.kind));
      }
      if (one(c, `${p}.kind`, s.kind, ['hero', 'bot'] as const) && s.kind === 'hero') heroes++;
      if (s.name !== undefined) str(c, `${p}.name`, s.name);
      if (s.style !== undefined) {
        one(c, `${p}.style`, s.style, BOT_STYLE_IDS);
        if (s.kind === 'hero') c.err(`${p}.style`, 'the hero has no bot style');
      }
      if (s.stack !== undefined) cents(c, `${p}.stack`, s.stack);
    });
    if (heroes !== 1) c.err('seats', 'expected exactly one hero');
  }
  const seatSet = new Set(seatMap.keys());
  if (json.button !== undefined && seatNo(c, 'button', json.button) && !seatSet.has(json.button))
    c.err('button', `seat ${json.button} is not in the scene`);
  if (json.deals !== undefined && list(c, 'deals', json.deals))
    json.deals.forEach((d, i) => checkDeal(c, `deals[${i}]`, d, game, seatSet));
  if (json.prelude !== undefined && list(c, 'prelude', json.prelude))
    json.prelude.forEach((a, i) => checkScripted(c, `prelude[${i}]`, a, pl, seatMap, false));
  if (json.script !== undefined && list(c, 'script', json.script))
    json.script.forEach((a, i) => checkScripted(c, `script[${i}]`, a, pl, seatMap, true));
  const sceneAdvice = typeof json.adviceMode === 'string' ? json.adviceMode : 'before';
  if (json.steps !== undefined && list(c, 'steps', json.steps)) {
    const ids = new Set<string>();
    json.steps.forEach((s, i) => {
      checkStep(c, `steps[${i}]`, s, pl, seatMap, seatSet, game, sceneAdvice);
      if (isObj(s) && typeof s.id === 'string') {
        if (ids.has(s.id)) c.err(`steps[${i}].id`, `duplicate step id "${s.id}"`);
        ids.add(s.id);
      }
    });
  }
  if (c.errors.length === 0) replayCheck(c, json as unknown as SceneConfig);
  return c.errors.length > 0
    ? { ok: false, errors: c.errors }
    : { ok: true, scene: json as unknown as SceneConfig };
}

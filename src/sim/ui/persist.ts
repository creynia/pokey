// The saved table (R11): a small JSON snapshot the host stores under `pokey:table:v1`. The app
// reads only `hero` (the chips the hero has at the table). Parsing never trusts the stored value.
import { BOT_STYLE_IDS, mixedTable } from '../bots';
import type { BotStyleId, TablePresetId } from '../bots/types';
import { BOT_NAMES } from '../scene/driver';
import type { DriverSnapshot } from '../scene/driver';
import { CHIP_UNIT, GAME_IDS } from '../engine/types';
import { STAKES, buyInCents } from '../engine/games';
import type { Cents, GameId, SeatIndex, StakesId, TableConfig } from '../engine/types';

export interface TableSnapshot {
  v: 1;
  game: GameId;
  stakes: StakesId;
  seed: number;
  styles: BotStyleId[];
  /** Chips the hero holds at the table (stack plus anything in the pot). */
  hero: Cents;
  driver: DriverSnapshot;
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isCents = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 1e9;

export function parseTableSnapshot(raw: unknown): TableSnapshot | null {
  if (!isObj(raw) || raw.v !== 1) return null;
  const { game, stakes, seed, styles, hero, driver } = raw;
  if (typeof game !== 'string' || !GAME_IDS.includes(game as GameId)) return null;
  if (typeof stakes !== 'string' || !(stakes in STAKES)) return null;
  if (typeof seed !== 'number' || !Number.isInteger(seed) || seed < 0) return null;
  if (
    !Array.isArray(styles) ||
    styles.length !== 5 ||
    !styles.every((s) => BOT_STYLE_IDS.includes(s as BotStyleId))
  )
    return null;
  if (!isCents(hero) || !isObj(driver)) return null;
  if (
    typeof driver.handNo !== 'number' ||
    typeof driver.button !== 'number' ||
    !isObj(driver.stacks)
  )
    return null;
  for (const v of Object.values(driver.stacks)) if (!isCents(v)) return null;
  const h = driver.hand;
  if (h !== undefined) {
    if (!isObj(h) || typeof h.actions !== 'string' || !isObj(h.startStacks)) return null;
    for (const v of Object.values(h.startStacks)) if (!isCents(v)) return null;
  }
  return raw as unknown as TableSnapshot;
}

export function stylesFor(
  preset: TablePresetId,
  seed: number,
  custom: readonly BotStyleId[],
): BotStyleId[] {
  switch (preset) {
    case 'tight':
      return ['rock', 'tag', 'rock', 'tag', 'station'];
    case 'loose':
      return ['station', 'lag', 'maniac', 'station', 'lag'];
    case 'custom':
      return custom.length === 5 ? [...custom] : mixedTable(seed, 5);
    default:
      return mixedTable(seed, 5);
  }
}

export function freeConfig(
  game: GameId,
  stakes: StakesId,
  styles: readonly BotStyleId[],
): TableConfig {
  const st = STAKES[stakes];
  return {
    game,
    stakes: st,
    chipUnit: CHIP_UNIT,
    botTopUpTo: buyInCents(st),
    seats: ([0, 1, 2, 3, 4, 5] as SeatIndex[]).map((seat) => ({
      seat,
      kind: seat === 0 ? ('hero' as const) : ('bot' as const),
      name: seat === 0 ? 'You' : (BOT_NAMES[seat - 1] ?? `Seat ${seat + 1}`),
      style: seat === 0 ? null : styles[seat - 1]!,
    })),
  };
}

/** A fresh seed: a whole number below 2^32. */
export const newSeed = (): number => (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;

// Pure helpers for the Home dashboard and Settings (no storage, no clock: `today` is injected).
import { GAMES, STAKES, buyInCents } from '../sim/engine/games';
import type { GameId, StakesId } from '../sim/engine/types';
import type { FlashState } from '../sim/flash/types';
import type { ContentBundle } from '../content/types';
import { START_BANKROLL_CENTS } from './storage';
import type { PersistedV1 } from './storage';

/** Default new cards per deck per day (architecture.md §4.5). */
export const DEFAULT_NEW_PER_DAY = 10;

/** Local day number (days since 1970-01-01 in the device's time zone). */
export function localDay(
  now = Date.now(),
  tzOffsetMin = new Date(now).getTimezoneOffset(),
): number {
  return Math.floor((now - tzOffsetMin * 60_000) / 86_400_000);
}

export const money = (cents: number): string => {
  const sign = cents < 0 ? '-' : '';
  const a = Math.abs(cents);
  const d = Math.floor(a / 100);
  const c = a % 100;
  return `${sign}$${d.toLocaleString('en-US')}${c ? `.${String(c).padStart(2, '0')}` : ''}`;
};

export interface DueSummary {
  due: number;
  fresh: number;
  streak: number;
}

/**
 * Cards due today and new cards still allowed today, from the stored state alone. New counts are
 * capped by a static deck's unseen cards; a generated deck has no fixed size, so it counts its
 * whole daily allowance. Decks the user switched off are skipped.
 */
// TODO(main): switch to flash.dueToday after study merges (this is an approximation).
export function dueSummary(
  flash: FlashState,
  content: ContentBundle | null,
  today: number,
): DueSummary {
  let due = 0;
  let fresh = 0;
  const ids = new Set([...Object.keys(flash.decks), ...Object.keys(content?.decks ?? {})]);
  const sameDay = flash.today.day === today;
  for (const id of ids) {
    const st = flash.decks[id];
    if (st && !st.include) continue;
    const items = st?.items ?? {};
    for (const it of Object.values(items)) if (it.due <= today) due++;
    const shown = sameDay ? (flash.today.newShown[id] ?? 0) : 0;
    const allowance = Math.max(0, (st?.newPerDay ?? DEFAULT_NEW_PER_DAY) - shown);
    const staticDeck = content?.staticDecks[id];
    fresh += staticDeck
      ? Math.min(allowance, staticDeck.filter((c) => !items[c.code]).length)
      : allowance;
  }
  // A streak that was not extended yesterday or today has lapsed.
  const s = flash.streak;
  const streak = s.lastDay >= today - 1 ? s.current : 0;
  return { due, fresh, streak };
}

export function bankrollCents(play: PersistedV1['play'], game: GameId): number {
  return play.bankrollCents[game] ?? START_BANKROLL_CENTS;
}

/**
 * Busted (R12): bankroll below 20 bb AND the table stack below one big blind. `stackCents` is the
 * hero's stack at the saved table; undefined (no table) counts as 0.
 */
export function isBusted(
  play: PersistedV1['play'],
  game: GameId,
  stakes: StakesId,
  stackCents?: number,
): boolean {
  const bb = STAKES[stakes].bb;
  return bankrollCents(play, game) < bb * 20 && (stackCents ?? 0) < bb;
}

export interface QuickPlayAction {
  label: string;
  to: string;
}

/**
 * Busted: reset the bankroll (in Settings). Rebuy only when the stack is known to be below the big
 * blind and the bankroll covers a buy-in. Otherwise just play.
 */
export function quickPlayAction(
  play: PersistedV1['play'],
  game: GameId,
  stakes: StakesId,
  stackCents?: number,
): QuickPlayAction {
  const s = STAKES[stakes];
  if (isBusted(play, game, stakes, stackCents))
    return { label: 'Busted: reset bankroll', to: '/settings' };
  // Not busted (above), so the bankroll still covers a minimum buy-in: the table offers the rebuy.
  if (stackCents !== undefined && stackCents < s.bb) return { label: 'Rebuy to play', to: '/play' };
  return { label: 'Play a hand', to: '/play' };
}

export function quickPlayLine(play: PersistedV1['play'], game: GameId, stakes: StakesId): string {
  const s = STAKES[stakes];
  const blinds = `${money(s.sb)}/${money(s.bb)}`;
  const bank = money(bankrollCents(play, game));
  return `${GAMES[game].short} · ${blinds} · bankroll ${bank} · buy-in ${money(buyInCents(s))}`;
}

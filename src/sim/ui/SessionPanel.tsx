import './sim.css';
// Bankroll, rebuy and reset (decisions U12, R12) with the lifetime counters.
import type { Cents, PlayStats } from '../engine/types';
import { TIER_LABEL, VERDICT_TIER, money } from './text';
import type { DecisionTier } from '../math/types';

/** R12: busted = bankroll below 20 bb and the stack below the big blind. */
export const BUST_BANKROLL_BB = 20;
export function isBusted(bankroll: Cents, stack: Cents, bb: Cents): boolean {
  return bankroll < BUST_BANKROLL_BB * bb && stack < bb;
}

export interface SessionPanelProps {
  bankroll: Cents;
  /** Hero's stack at the table. */
  stack: Cents;
  bb: Cents;
  /** 100 bb. */
  buyIn: Cents;
  /** What a reset restores (R12): the starting bankroll, 10 buy-ins by default. */
  startBankroll?: Cents;
  stats: PlayStats;
  onRebuy?: () => void;
  onTopUp?: () => void;
  onResetBankroll?: () => void;
}

const rate = (n: number, d: number) => (d > 0 ? `${Math.round((n / d) * 100)}%` : '–');

export function SessionPanel({
  bankroll,
  stack,
  bb,
  buyIn,
  startBankroll = buyIn * 10,
  stats,
  onRebuy,
  onTopUp,
  onResetBankroll,
}: SessionPanelProps) {
  const busted = isBusted(bankroll, stack, bb);
  const rebuy = Math.min(buyIn, bankroll);
  // Rebuy is for an empty stack (under one big blind); a short stack tops up instead.
  const canRebuy = !busted && bankroll >= BUST_BANKROLL_BB * bb && stack < bb;
  const regretPer100 = stats.hands > 0 ? stats.regretCbb / stats.hands : 0;
  const tiers = Object.entries(VERDICT_TIER) as ['b' | 'c' | 's' | 'm' | 'x', DecisionTier][];
  return (
    <section class="sim-session" aria-label="Bankroll and session" data-testid="session-panel">
      <dl class="sim-session-grid">
        <div>
          <dt>Bankroll</dt>
          <dd data-testid="bankroll">{money(bankroll)}</dd>
        </div>
        <div>
          <dt>At the table</dt>
          <dd>{money(stack)}</dd>
        </div>
        <div>
          <dt>Result</dt>
          <dd class={stats.netCents > 0 ? 'is-win' : stats.netCents < 0 ? 'is-loss' : ''}>
            {money(stats.netCents, true)}
          </dd>
        </div>
        <div>
          <dt>Hands</dt>
          <dd>{stats.hands}</dd>
        </div>
        <div>
          <dt>VPIP / PFR</dt>
          <dd>
            {rate(stats.vpipHands, stats.hands)} / {rate(stats.pfrHands, stats.hands)}
          </dd>
        </div>
        <div>
          <dt>Won at showdown</dt>
          <dd>{rate(stats.showdownWins, stats.showdownHands)}</dd>
        </div>
        <div>
          <dt>Rebuys / resets</dt>
          <dd>
            {stats.rebuys} / {stats.resets}
          </dd>
        </div>
        <div>
          <dt>Mistakes per 100 hands</dt>
          <dd>{((regretPer100 / 100) * 100).toFixed(1)} bb</dd>
        </div>
      </dl>
      <ul class="sim-session-tiers" aria-label="Decisions by verdict">
        {tiers.map(([code, tier]) => (
          <li key={code}>
            {TIER_LABEL[tier]}: <strong>{stats.verdicts[code]}</strong>
          </li>
        ))}
      </ul>
      {busted ? (
        <div class="sim-busted" role="alert" data-testid="busted">
          <strong>Busted.</strong> Your bankroll is below {BUST_BANKROLL_BB} big blinds. Reset it to{' '}
          {money(startBankroll)} and start over.
          <button type="button" class="sim-btn sim-btn-primary" onClick={onResetBankroll}>
            Reset bankroll
          </button>
        </div>
      ) : (
        <div class="sim-session-actions">
          {canRebuy ? (
            <button type="button" class="sim-btn sim-btn-primary" onClick={onRebuy}>
              Rebuy {money(rebuy)}
            </button>
          ) : null}
          {stack >= bb && stack < buyIn && bankroll >= BUST_BANKROLL_BB * bb ? (
            <button type="button" class="sim-btn" onClick={onTopUp}>
              Top up to {money(Math.min(buyIn, stack + bankroll))}
            </button>
          ) : null}
        </div>
      )}
    </section>
  );
}

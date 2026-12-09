import './sim.css';
// The last 50 hands, newest first (decisions O1). Opening one starts the replay (container).
import type { Card, Cents, GameId, HandRecordId } from '../engine/types';
import type { DecisionTier } from '../math/types';
import { GAMES } from '../engine';
import { MiniCards } from './MiniCards';
import { TierBadge } from './TierBadge';
import { money } from './text';

export interface HistoryEntry {
  id: HandRecordId;
  handNo: number;
  game: GameId;
  hole: readonly Card[];
  net: Cents;
  /** The worst verdict the hero got in the hand; absent when advice was off. */
  worst?: DecisionTier;
}

export interface HandHistoryProps {
  entries: readonly HistoryEntry[];
  fourColor?: boolean;
  onOpen?: (id: HandRecordId) => void;
  onExportAll?: () => void;
}

export function HandHistory({ entries, fourColor, onOpen, onExportAll }: HandHistoryProps) {
  if (entries.length === 0)
    return (
      <p class="sim-muted" data-testid="history-empty">
        No hands yet. Play one and it will show up here.
      </p>
    );
  return (
    <div class="sim-history">
      <ul class="sim-history-list" aria-label="Hand history, newest first">
        {entries.map((e) => (
          <li key={e.id}>
            <button
              type="button"
              class="sim-history-row"
              onClick={() => onOpen?.(e.id)}
              data-hand={e.id}
              aria-label={`Hand ${e.handNo}, ${GAMES[e.game].short}, ${e.net > 0 ? 'won' : e.net < 0 ? 'lost' : 'broke even'} ${money(Math.abs(e.net))}${e.worst ? `, worst decision ${e.worst}` : ''}. Open replay`}
            >
              <span class="sim-history-no">#{e.handNo}</span>
              <span class="sim-history-game">{GAMES[e.game].short}</span>
              <MiniCards cards={e.hole} w={e.hole.length > 4 ? 18 : 22} fourColor={fourColor} />
              <span class={`sim-history-net${e.net > 0 ? ' is-win' : e.net < 0 ? ' is-loss' : ''}`}>
                {money(e.net, true)}
              </span>
              {e.worst ? <TierBadge tier={e.worst} /> : <span />}
            </button>
          </li>
        ))}
      </ul>
      {onExportAll ? (
        <button type="button" class="sim-btn" onClick={onExportAll}>
          Copy all as text
        </button>
      ) : null}
    </div>
  );
}

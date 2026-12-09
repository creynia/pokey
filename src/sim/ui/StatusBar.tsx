import './sim.css';
import { GAMES } from '../engine';
import type { GameId, Street } from '../engine/types';

const STREET: Record<Street, string> = {
  preflop: 'Preflop',
  flop: 'Flop',
  turn: 'Turn',
  river: 'River',
};

export interface StatusBarProps {
  game: GameId;
  handNo?: number;
  street?: Street | 'showdown' | 'complete';
  /** 'Your turn', 'Rita is thinking', 'You win $48'. */
  text: string;
  /** '$0.50 / $1'. */
  stakes?: string;
}

export function StatusBar({ game, handNo, street, text, stakes }: StatusBarProps) {
  const st =
    street === 'showdown'
      ? 'Showdown'
      : street === 'complete'
        ? 'Hand over'
        : street
          ? STREET[street]
          : null;
  return (
    <div class="sim-status" role="status" data-testid="status">
      <span class="sim-status-meta">
        {GAMES[game].short}
        {stakes ? ` ${stakes}` : ''}
        {handNo ? ` · hand ${handNo}` : ''}
        {st ? ` · ${st}` : ''}
      </span>
      <span class="sim-status-text">{text}</span>
    </div>
  );
}

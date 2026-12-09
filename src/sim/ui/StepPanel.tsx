import './sim.css';
// The lesson step panel beside / under the table. Step text uses **bold**, _italic_ and {{As Kd}}.
import type { JSX } from 'preact';
import { parseCards } from '../engine';
import { MiniCards } from './MiniCards';

/** Renders the inline markup of a step into nodes (no HTML injection: text stays text). */
export function renderStepText(text: string, fourColor?: boolean): JSX.Element[] {
  const out: JSX.Element[] = [];
  const re = /\*\*(.+?)\*\*|_(.+?)_|\{\{(.+?)\}\}/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(<span key={k++}>{text.slice(last, m.index)}</span>);
    if (m[1] !== undefined) out.push(<strong key={k++}>{m[1]}</strong>);
    else if (m[2] !== undefined) out.push(<em key={k++}>{m[2]}</em>);
    else {
      try {
        out.push(<MiniCards key={k++} cards={parseCards(m[3]!)} w={20} fourColor={fourColor} />);
      } catch {
        out.push(<span key={k++}>{m[3]}</span>);
      }
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(<span key={k}>{text.slice(last)}</span>);
  return out;
}

export interface StepPanelProps {
  title?: string;
  text: string;
  hint?: string;
  math?: string;
  /** 1-based position. */
  index: number;
  total: number;
  /** The step is complete and waits for the button (`advance: 'button'`). */
  done?: boolean;
  nextLabel?: string;
  fourColor?: boolean;
  onNext?: () => void;
  onRestart?: () => void;
}

export function StepPanel(p: StepPanelProps) {
  return (
    <section class="sim-steps" aria-label="Lesson step" data-testid="step-panel">
      <p class="sim-steps-count">
        Step {p.index} of {p.total}
      </p>
      {p.title ? <h2 class="sim-steps-title">{p.title}</h2> : null}
      <p class="sim-steps-text">{renderStepText(p.text, p.fourColor)}</p>
      {p.hint ? (
        <details class="sim-steps-hint">
          <summary>Hint</summary>
          <p>{renderStepText(p.hint, p.fourColor)}</p>
        </details>
      ) : null}
      {p.math ? (
        <details class="sim-steps-hint">
          <summary>Show the math</summary>
          <p>{renderStepText(p.math, p.fourColor)}</p>
        </details>
      ) : null}
      <div class="sim-steps-actions">
        {p.done && p.onNext ? (
          <button type="button" class="sim-btn sim-btn-primary" onClick={p.onNext}>
            {p.nextLabel ?? 'Next'}
          </button>
        ) : null}
        {p.onRestart ? (
          <button type="button" class="sim-btn" onClick={p.onRestart}>
            Restart
          </button>
        ) : null}
      </div>
    </section>
  );
}

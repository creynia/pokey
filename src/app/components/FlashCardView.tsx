import '../styles/study.css';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { FlashCard } from '../../sim/flash/types';
import { Cards, InlineText } from './Cards';

export interface FlashCardViewProps {
  card: FlashCard;
  /** Called once with the grade as soon as the card is answered (omitted for ungraded embeds). */
  onGrade?: (correct: boolean) => void;
  /** Shows a full-width Next button under the explanation (study sessions). */
  onNext?: () => void;
  nextLabel?: string;
}

const eqSet = (a: number[], b: number[]) =>
  a.length === b.length && [...a].sort().join() === [...b].sort().join();

/** One flashcard: prompt, answer controls (touch and keyboard), then result and explanation. */
export function FlashCardView({ card, onGrade, onNext, nextLabel }: FlashCardViewProps) {
  const a = card.answer;
  const [result, setResult] = useState<null | { correct: boolean; picked?: number[] }>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [num, setNum] = useState<number>(0);
  const nextRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setResult(null);
    setPicked([]);
    setNum(0);
  }, [card]);

  const finish = (correct: boolean, p?: number[]) => {
    if (result) return;
    setResult({ correct, picked: p ?? picked });
    onGrade?.(correct);
  };

  const choices: string[] =
    a.kind === 'choice' || a.kind === 'multi' ? a.choices : a.kind === 'order' ? a.items : [];

  // Keyboard: 1-9 pick a choice (or toggle / number an item), Enter moves on or checks.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (result) {
        if ((e.key === 'Enter' || e.key === ' ') && onNext && t?.tagName !== 'BUTTON') {
          e.preventDefault();
          onNext();
        }
        return;
      }
      if (/^[1-9]$/.test(e.key)) {
        const i = Number(e.key) - 1;
        if (i < choices.length) {
          e.preventDefault();
          pick(i);
        }
      } else if (e.key === 'Enter' && t?.tagName !== 'BUTTON') {
        if (a.kind === 'reveal') setPicked([1]);
        else if (a.kind === 'number' || a.kind === 'multi') check();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    if (result) nextRef.current?.focus({ preventScroll: true });
  }, [result]);

  const pick = (i: number) => {
    if (result) return;
    if (a.kind === 'choice') finish(i === a.answer, [i]);
    else if (a.kind === 'multi')
      setPicked((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]));
    else if (a.kind === 'order')
      setPicked((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]));
  };
  const check = () => {
    if (a.kind === 'multi') finish(eqSet(picked, a.answers), picked);
    else if (a.kind === 'order') finish(picked.join() === a.order.join(), picked);
    else if (a.kind === 'number') finish(Math.abs(num - a.answer) <= (a.tolerance ?? 0));
  };

  const prompt = card.prompt;
  const boxed = useMemo(
    () => (
      <div class="fc-prompt">
        <p class="fc-text">
          <InlineText text={prompt.text} />
        </p>
        {prompt.hole?.map((h, i) => (
          <div key={i} class="fc-hand">
            {prompt.hole!.length > 1 && (
              <span class="fc-hand-label">{String.fromCharCode(65 + i)}</span>
            )}
            <Cards cards={h} />
          </div>
        ))}
        {prompt.board && (
          <div class="fc-hand">
            <span class="fc-hand-label">Board</span>
            <Cards cards={prompt.board} />
          </div>
        )}
        {prompt.position && <p class="fc-pos">Position: {prompt.position}</p>}
      </div>
    ),
    [card],
  );

  const correctIdx = (i: number): boolean =>
    a.kind === 'choice' ? i === a.answer : a.kind === 'multi' ? a.answers.includes(i) : false;

  return (
    <div class="flash-card card" data-testid="flash-card" data-code={card.code} data-kind={a.kind}>
      {boxed}
      <div class="fc-controls">
        {(a.kind === 'choice' || a.kind === 'multi') && (
          <div class="fc-choices" role={a.kind === 'multi' ? 'group' : undefined}>
            {a.kind === 'multi' && !result && (
              <p class="muted fc-hint">Select every winner, then check.</p>
            )}
            {choices.map((c, i) => {
              const on = picked.includes(i);
              const state = result
                ? correctIdx(i)
                  ? 'right'
                  : result.picked?.includes(i)
                    ? 'wrong'
                    : ''
                : '';
              return (
                <button
                  key={i}
                  type="button"
                  class={`btn fc-choice ${state ? `fc-${state}` : ''}`}
                  aria-pressed={a.kind === 'multi' ? on : undefined}
                  disabled={!!result}
                  onClick={() => pick(i)}
                >
                  <span class="fc-key" aria-hidden="true">
                    {i + 1}
                  </span>
                  <span class="fc-label">
                    <InlineText text={c} />
                  </span>
                  {state === 'right' && <span class="fc-mark"> {'✓'} correct</span>}
                  {state === 'wrong' && <span class="fc-mark"> {'✗'} your pick</span>}
                </button>
              );
            })}
            {a.kind === 'multi' && !result && (
              <button
                type="button"
                class="btn btn-big"
                disabled={picked.length === 0}
                onClick={check}
              >
                Check
              </button>
            )}
          </div>
        )}
        {a.kind === 'order' && (
          <div class="fc-choices">
            {!result && (
              <p class="muted fc-hint">
                Tap the hands from best to worst ({picked.length} of {a.items.length}).
              </p>
            )}
            {a.items.map((it, i) => {
              const pos = (result ? result.picked : picked)?.indexOf(i) ?? -1;
              const truePos = a.order.indexOf(i);
              const state = result ? (pos === truePos ? 'right' : 'wrong') : '';
              return (
                <button
                  key={i}
                  type="button"
                  class={`btn fc-choice ${state ? `fc-${state}` : ''}`}
                  disabled={!!result}
                  aria-pressed={pos >= 0}
                  onClick={() => pick(i)}
                >
                  <span class="fc-key" aria-hidden="true">
                    {pos >= 0 ? pos + 1 : i + 1}
                  </span>
                  <span class="fc-label">
                    <InlineText text={it} />
                  </span>
                  {result && <span class="fc-mark"> correct place: {truePos + 1}</span>}
                </button>
              );
            })}
            {!result && (
              <button
                type="button"
                class="btn btn-big"
                disabled={picked.length !== a.items.length}
                onClick={check}
              >
                Check order
              </button>
            )}
          </div>
        )}
        {a.kind === 'number' && (
          <div class="fc-number">
            <div class="fc-stepper">
              <button
                type="button"
                class="btn"
                aria-label="Minus one"
                disabled={!!result}
                onClick={() => setNum((n) => n - 1)}
              >
                {'−'}
              </button>
              <input
                class="fc-input"
                type="number"
                inputMode="numeric"
                aria-label={a.unit ? `Your answer in ${a.unit}` : 'Your answer'}
                value={num}
                disabled={!!result}
                onInput={(e) => setNum(Number((e.target as HTMLInputElement).value))}
              />
              <button
                type="button"
                class="btn"
                aria-label="Plus one"
                disabled={!!result}
                onClick={() => setNum((n) => n + 1)}
              >
                +
              </button>
              {a.unit && <span class="muted">{a.unit}</span>}
            </div>
            {!result && (
              <button type="button" class="btn btn-big" onClick={check}>
                Check
              </button>
            )}
          </div>
        )}
        {a.kind === 'reveal' && (
          <div class="fc-reveal">
            {!result && picked.length === 0 && (
              <button type="button" class="btn btn-big" onClick={() => setPicked([1])}>
                Show answer
              </button>
            )}
            {(picked.length > 0 || result) && (
              <>
                <p class="fc-back">
                  <InlineText text={a.back} />
                </p>
                {!result && (
                  <div class="fc-grade">
                    <button type="button" class="btn" onClick={() => finish(false)}>
                      Again
                    </button>
                    <button type="button" class="btn btn-big" onClick={() => finish(true)}>
                      Got it
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}
        <div class="fc-result" role="status" aria-live="polite" data-testid="fc-result">
          {result && (
            <>
              <p class={`fc-verdict ${result.correct ? 'fc-right' : 'fc-wrong'}`}>
                <strong>{result.correct ? '✓ Correct' : '✗ Not quite'}</strong>
                {a.kind === 'number' && !result.correct && (
                  <span>
                    {' '}
                    The answer is {a.answer}
                    {a.unit ? ` ${a.unit}` : ''}.
                  </span>
                )}
              </p>
              <p class="fc-explain">
                <InlineText text={card.explain} />
              </p>
            </>
          )}
        </div>
        {result && onNext && (
          <button ref={nextRef} type="button" class="btn btn-big fc-next" onClick={onNext}>
            {nextLabel ?? 'Next'}
          </button>
        )}
      </div>
    </div>
  );
}

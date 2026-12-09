import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ActionBar, HandEndBar } from './ActionBar';
import { AdviceSheet } from './AdviceSheet';
import { Card } from './Card';
import { Felt } from './Felt';
import { HandHistory } from './HandHistory';
import { HeroHand } from './HeroHand';
import { ReplayView } from './ReplayView';
import { SessionPanel, isBusted } from './SessionPanel';
import { SizingControls } from './SizingControls';
import { StepPanel, renderStepText } from './StepPanel';
import { TierBadge } from './TierBadge';
import { effectiveSpeed, timingFor } from './animation';
import {
  ADVICE_CTX,
  AGG_NL,
  LEGAL_FACING,
  LEGAL_FREE,
  STATS,
  adviceFixture,
  historyFixture,
  replayFixture,
  tableView,
} from './fixtures';
import { LANDSCAPE, PORTRAIT } from './layouts';
import { alternativeText, baselineLine } from './advice/format';
import { seatLabel } from './text';
import { parseCard } from '../engine';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Card', () => {
  it('is a named image and never uses emoji or presentation glyphs', () => {
    const { container } = render(
      <svg>
        <Card card={parseCard('Ah')} x={0} y={0} w={60} h={84} />
      </svg>,
    );
    expect(screen.getByRole('img', { name: 'Ace of hearts' })).toBeTruthy();
    expect(container.textContent).toMatch(/^A$/);
    expect(/[\u2660-\u2667]|\uFE0F|\u{1F000}/u.test(container.innerHTML)).toBe(false);
  });
  it('4-colour mode colours diamonds and clubs differently', () => {
    const { container } = render(
      <svg>
        <Card card={parseCard('Td')} x={0} y={0} w={60} h={84} fourColor />
      </svg>,
    );
    expect(container.querySelectorAll('.sim-suit-d.is-four').length).toBeGreaterThan(0);
  });
  it('marks cards that do not play', () => {
    render(
      <svg>
        <Card card={parseCard('2c')} x={0} y={0} w={60} h={84} plays={false} />
      </svg>,
    );
    expect(screen.getByRole('img', { name: /doesn't play/ })).toBeTruthy();
  });
});

describe('layouts', () => {
  it('keep every seat plate inside the felt viewBox', () => {
    for (const l of [PORTRAIT, LANDSCAPE])
      for (const s of Object.values(l.seats)) {
        expect(s.x - l.plate.w / 2).toBeGreaterThanOrEqual(0);
        expect(s.x + l.plate.w / 2).toBeLessThanOrEqual(l.w);
        expect(s.y + l.plate.h / 2).toBeLessThanOrEqual(l.h);
      }
    expect(PORTRAIT.seats[0]).toEqual({ x: 180, y: 404 });
    expect(LANDSCAPE.seats[0]).toEqual({ x: 280, y: 350 });
  });
});

describe('Felt', () => {
  it('draws six seats with names that carry stack, style and action', () => {
    const view = tableView({ game: 'plo5' });
    const onSeat = vi.fn();
    render(<Felt view={view} layout="portrait" onSeat={onSeat} />);
    const seats = screen.getAllByRole('button');
    expect(seats).toHaveLength(6);
    fireEvent.click(screen.getByRole('button', { name: /Vic, LAG/ }));
    expect(onSeat).toHaveBeenCalledOnce();
    expect(seatLabel(view.seats[5]!)).toContain('dealer button');
  });
  it('shows the board with empty slots, pot and side pots', () => {
    const { container } = render(<Felt view={tableView({ game: 'plo5' })} layout="landscape" />);
    expect(container.querySelectorAll('.sim-slot')).toHaveLength(2);
    expect(screen.getByRole('group', { name: /^Pot \$14\.50, side pots \$40/ })).toBeTruthy();
    expect(container.querySelectorAll('.sim-dealer')).toHaveLength(1);
  });
  it('instant pacing draws no animation', () => {
    const { container } = render(<Felt view={tableView()} layout="portrait" speed="instant" />);
    expect(container.querySelector('.sim-instant')).toBeTruthy();
    expect(container.querySelector('.is-anim')).toBeNull();
    cleanup();
    const n = render(<Felt view={tableView()} layout="portrait" speed="normal" />);
    expect(n.container.querySelector('.is-anim')).toBeTruthy();
  });
});

describe('pacing', () => {
  it('reduced motion forces Instant whatever the pacing', () => {
    expect(effectiveSpeed('normal', true)).toBe('instant');
    expect(effectiveSpeed('fast', false, true)).toBe('instant');
    expect(effectiveSpeed('normal', false)).toBe('normal');
    expect(timingFor('normal').botMs).toBe(600);
    expect(timingFor('fast').botMs).toBe(150);
    expect(timingFor('instant')).toEqual({ botMs: 0, dealMs: 0, flopMs: 0, cardDurMs: 0 });
  });
});

describe('HeroHand', () => {
  it('shows 2, 4 and 5 cards as named images', () => {
    for (const n of [2, 4, 5]) {
      const cards = [0, 5, 10, 15, 20].slice(0, n);
      const { container } = render(<HeroHand cards={cards} />);
      expect(container.querySelectorAll('svg.sim-hero-cards [role=img]')).toHaveLength(n);
      cleanup();
    }
  });
});

describe('ActionBar', () => {
  it('facing a bet: fold, call with the amount, raise to the slider size', () => {
    const onAct = vi.fn();
    render(<ActionBar legal={LEGAL_FACING} raiseTo={3000} onAct={onAct} />);
    expect(screen.getByRole('button', { name: 'Fold' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Call $10.50' }));
    fireEvent.click(screen.getByRole('button', { name: 'Raise to $30' }));
    expect(onAct).toHaveBeenNthCalledWith(1, 'call', undefined);
    expect(onAct).toHaveBeenNthCalledWith(2, 'raise', 3000);
  });
  it('never offers fold when checking is free', () => {
    render(<ActionBar legal={LEGAL_FREE} raiseTo={100} />);
    expect(screen.queryByRole('button', { name: 'Fold' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Check' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Bet $1' })).toBeTruthy();
  });
  it('is disabled out of turn and shows a tier word with a badge when advice is known', () => {
    const { rerender } = render(<ActionBar legal={null} />);
    expect(screen.getAllByRole('button').every((b) => (b as HTMLButtonElement).disabled)).toBe(
      true,
    );
    rerender(<ActionBar legal={LEGAL_FACING} tiers={{ passive: 'best', fold: 'blunder' }} />);
    expect(screen.getByText('Best')).toBeTruthy();
    expect(screen.getByText('Blunder')).toBeTruthy();
  });
  it('rail stacks the largest bet first', () => {
    render(<ActionBar legal={LEGAL_FACING} layout="rail" />);
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('data-slot'))).toEqual([
      'aggressive',
      'passive',
      'fold',
    ]);
  });
  it('hand end bar: next hand, review, top up', () => {
    const f = vi.fn();
    render(<HandEndBar canReview canTopUp onNext={f} />);
    fireEvent.click(screen.getByRole('button', { name: 'Next hand' }));
    expect(f).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Review hand' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Top up' })).toBeTruthy();
  });
});

describe('SizingControls', () => {
  it('preset chips set the amount; steppers move one stop; the slider is labelled', () => {
    const onChange = vi.fn();
    render(
      <SizingControls
        agg={AGG_NL}
        structure="no-limit"
        currentBet={0}
        bb={100}
        value={725}
        onChange={onChange}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Pot, \$14\.50/ }));
    expect(onChange).toHaveBeenCalledWith(1450);
    fireEvent.click(screen.getByRole('button', { name: 'Bigger bet' }));
    expect(onChange.mock.calls[1]![0]).toBeGreaterThan(725);
    expect(screen.getByRole('slider', { name: 'Bet amount' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /All-in, \$97\.50/ })).toBeTruthy();
  });
  it('pot-limit has no all-in chip and no third', () => {
    render(
      <SizingControls
        agg={{ ...AGG_NL, maxTo: 1450 }}
        structure="pot-limit"
        currentBet={0}
        bb={100}
        value={100}
        onChange={() => undefined}
      />,
    );
    expect(screen.queryByText('All-in')).toBeNull();
    expect(screen.queryByText('⅓')).toBeNull();
    expect(screen.getByText('½')).toBeTruthy();
  });
});

describe('TierBadge', () => {
  it('always carries a text label and a distinct shape', () => {
    const shapes = new Set<string>();
    for (const t of ['best', 'close', 'small', 'costly', 'blunder'] as const) {
      const { container } = render(<TierBadge tier={t} />);
      expect(container.textContent.length).toBeGreaterThan(3);
      shapes.add(container.querySelector('path')!.getAttribute('d')!);
      cleanup();
    }
    expect(shapes.size).toBe(5);
  });
});

describe('AdviceSheet', () => {
  const base = { context: ADVICE_CTX, selected: { type: 'call' } as const };
  it('shows equity vs the opponent, pot odds, required equity and the options', () => {
    render(<AdviceSheet {...base} advice={adviceFixture()} variant="inline" />);
    expect(screen.getByText(/Your equity .*38% vs Vic \(LAG\)/)).toBeTruthy();
    expect(screen.getByText(/you need 30%/)).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getAllByText('Best play').length).toBeGreaterThan(0);
  });
  it('shows the Baseline line only when it differs from the best play', () => {
    const { rerender } = render(
      <AdviceSheet {...base} advice={adviceFixture()} variant="inline" />,
    );
    expect(screen.getByTestId('baseline').textContent).toMatch(
      /Baseline \(chart\): Fold.*Against this LAG: Call/,
    );
    rerender(
      <AdviceSheet
        {...base}
        advice={adviceFixture({ baseline: { option: { type: 'call' }, source: 'pot-odds' } })}
        variant="inline"
      />,
    );
    expect(screen.queryByTestId('baseline')).toBeNull();
  });
  it('hi-lo games show hi, lo and scoop', () => {
    const a = adviceFixture();
    const hl = { ...a, equity: { ...a.equity, lo: a.equity.hi, scoop: a.equity.hi } };
    render(
      <AdviceSheet
        {...base}
        advice={hl}
        context={{ ...ADVICE_CTX, game: 'plo8' }}
        variant="inline"
      />,
    );
    expect(screen.getByText(/hi 38% · lo 38% · scoop 38%/)).toBeTruthy();
  });
  it('costly and blunder get a warning and "Do it anyway"; confirming passes the option', () => {
    const onConfirm = vi.fn();
    render(
      <AdviceSheet
        {...base}
        selected={{ type: 'fold' }}
        advice={adviceFixture({}, 'blunder')}
        onConfirm={onConfirm}
      />,
    );
    expect(screen.getByRole('alert').textContent).toMatch(/Blunder/);
    fireEvent.click(screen.getByRole('button', { name: /Do it anyway/ }));
    expect(onConfirm).toHaveBeenCalledWith({ type: 'fold' });
  });
  it('is a focus-managed dialog: title focused, Escape cancels', () => {
    const onCancel = vi.fn();
    render(<AdviceSheet {...base} advice={adviceFixture()} onCancel={onCancel} />);
    const dlg = screen.getByRole('dialog');
    expect(dlg.getAttribute('aria-modal')).toBe('true');
    expect(document.activeElement?.tagName).toBe('H2');
    fireEvent.keyDown(dlg, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalled();
  });
  it('selecting another option and "Use this" call onSelect', () => {
    const onSelect = vi.fn();
    render(
      <AdviceSheet
        {...base}
        selected={{ type: 'fold' }}
        advice={adviceFixture({}, 'blunder')}
        onSelect={onSelect}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /^Call/ }));
    expect(onSelect).toHaveBeenCalledWith({ type: 'call', to: undefined });
    fireEvent.click(
      within(screen.getByTestId('alternative')).getByRole('button', { name: 'Use this' }),
    );
    expect(onSelect).toHaveBeenCalledTimes(2);
  });
  it('waits for a provisional tier, then lets Confirm through after the wait', () => {
    vi.useFakeTimers();
    const a = adviceFixture({ done: false });
    a.options = a.options.map((o) => ({ ...o, provisional: true }));
    render(<AdviceSheet {...base} advice={a} confirmWaitMs={1500} />);
    const confirm = screen.getByTestId<HTMLButtonElement>('confirm');
    expect(confirm.disabled).toBe(true);
    expect(screen.getAllByText(/checking/).length).toBeGreaterThan(0);
    vi.advanceTimersByTime(1600);
    return Promise.resolve().then(() =>
      expect(screen.getByTestId<HTMLButtonElement>('confirm').disabled).toBe(false),
    );
  });
  it('states: loading, error and never mode hide the numbers but keep Confirm', () => {
    const { rerender } = render(<AdviceSheet {...base} advice={null} variant="inline" />);
    expect(screen.getByTestId('advice-loading')).toBeTruthy();
    rerender(<AdviceSheet {...base} advice={null} error variant="inline" />);
    expect(screen.getByTestId('advice-error')).toBeTruthy();
    rerender(
      <AdviceSheet {...base} advice={adviceFixture()} adviceMode="never" variant="inline" />,
    );
    expect(screen.queryByText(/Your equity/)).toBeNull();
    expect(screen.getByTestId('confirm')).toBeTruthy();
  });
  it('inspect mode (replay What if) has Close, not Confirm', () => {
    render(<AdviceSheet {...base} advice={adviceFixture()} mode="inspect" variant="inline" />);
    expect(screen.queryByTestId('confirm')).toBeNull();
    expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy();
  });
  it('Why? reveals the model note, fold-equity breakdown, formula and a range grid', () => {
    render(
      <AdviceSheet
        {...base}
        selected={{ type: 'raise', to: 3500, preset: 'half' }}
        advice={adviceFixture()}
        variant="inline"
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Why?' }));
    const why = screen.getByTestId('why');
    expect(why.textContent).toMatch(/Assumes no betting after this round/);
    expect(why.textContent).toMatch(/Everyone folds 40%/);
    expect(why.textContent).toMatch(/EV ≈ 40% × 24\.5/);
    expect(why.querySelectorAll('.sim-rg-cell')).toHaveLength(169);
  });
});

describe('advice copy', () => {
  it('names a same-type size fix, and folding when check is free', () => {
    const a = adviceFixture();
    const big = {
      ...a.options[2]!,
      option: { type: 'raise' as const, to: 9750, preset: 'all-in' as const },
      tier: 'small' as const,
      ev: { ...a.options[2]!.ev, value: 0.2 },
    };
    const alt = alternativeText(
      { ...a, best: a.options[2]!.option, options: [a.options[2]!, big] },
      big,
      ADVICE_CTX,
    );
    expect(alt!.body).toMatch(/your action is right, the size isn't/);
    const fold = alternativeText(
      a,
      { ...a.options[0]!, tier: 'blunder' },
      { ...ADVICE_CTX, canCheck: true },
    );
    expect(fold!.title).toMatch(/Check instead/);
    expect(alternativeText(a, a.options[1]!, ADVICE_CTX)).toBeNull();
  });
  it('baseline line is null without a baseline', () => {
    expect(baselineLine(adviceFixture({ baseline: undefined }), ADVICE_CTX.opponents)).toBeNull();
  });
});

describe('HandHistory, Replay, Session, Steps', () => {
  it('lists hands and opens one', () => {
    const onOpen = vi.fn();
    render(<HandHistory entries={historyFixture()} onOpen={onOpen} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    fireEvent.click(screen.getAllByRole('button')[0]!);
    expect(onOpen).toHaveBeenCalledWith('7-10');
  });
  it('empty history says so', () => {
    render(<HandHistory entries={[]} />);
    expect(screen.getByTestId('history-empty')).toBeTruthy();
  });
  it('replay steps, scrubs and offers What if only at decisions', () => {
    const onIndex = vi.fn();
    const onWhatIf = vi.fn();
    const frames = replayFixture();
    const { rerender } = render(
      <ReplayView
        title="Hand #10"
        frames={frames}
        index={0}
        onIndex={onIndex}
        onWhatIf={onWhatIf}
      />,
    );
    expect(screen.queryByRole('button', { name: 'What if' })).toBeNull();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Previous step' }).disabled).toBe(
      true,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Next step' }));
    expect(onIndex).toHaveBeenCalledWith(1);
    rerender(
      <ReplayView
        title="Hand #10"
        frames={frames}
        index={2}
        onIndex={onIndex}
        onWhatIf={onWhatIf}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'What if' }));
    expect(onWhatIf).toHaveBeenCalledWith(2);
    expect(screen.getByTestId('replay-verdict').textContent).toMatch(/Costly/);
  });
  it('busted = bankroll under 20 bb and stack under 1 bb, and offers Reset', () => {
    expect(isBusted(1999, 99, 100)).toBe(true);
    expect(isBusted(2000, 0, 100)).toBe(false);
    expect(isBusted(1500, 100, 100)).toBe(false);
    const reset = vi.fn();
    render(
      <SessionPanel
        bankroll={1500}
        stack={0}
        bb={100}
        buyIn={10000}
        stats={STATS}
        onResetBankroll={reset}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reset bankroll' }));
    expect(reset).toHaveBeenCalled();
  });
  it('offers a rebuy of a 100 bb buy-in when the stack is short and the bankroll allows', () => {
    const rebuy = vi.fn();
    render(
      <SessionPanel
        bankroll={42000}
        stack={50}
        bb={100}
        buyIn={10000}
        stats={STATS}
        onRebuy={rebuy}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Rebuy $100' }));
    expect(rebuy).toHaveBeenCalled();
    expect(screen.queryByTestId('busted')).toBeNull();
  });
  it('step text renders bold, italic and inline cards without injecting HTML', () => {
    const { container } = render(
      <p>{renderStepText('Pot **$14.50** _now_ {{Ah Kd}} <b>x</b>')}</p>,
    );
    expect(container.querySelector('strong')?.textContent).toBe('$14.50');
    expect(container.querySelector('em')?.textContent).toBe('now');
    expect(container.querySelectorAll('svg.sim-mini [role=img], svg.sim-mini')).toBeTruthy();
    expect(container.querySelector('b')).toBeNull();
    render(<StepPanel text="Go" index={1} total={3} done onNext={() => undefined} />);
    expect(screen.getByText('Step 1 of 3')).toBeTruthy();
  });
});

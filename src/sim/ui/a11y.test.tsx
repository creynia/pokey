import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdviceSheet } from './AdviceSheet';
import { Felt } from './Felt';
import { HandHistory } from './HandHistory';
import { RangeGrid } from './RangeGrid';
import { SessionPanel } from './SessionPanel';
import { Toasts } from './Toasts';
import { needsConfirm } from './confirm';
import { ADVICE_CTX, STATS, adviceFixture, historyFixture } from './fixtures';
import { tableViewFromHand } from './fromEngine';
import { LANDSCAPE } from './layouts';
import { SEAT_INFO, sampleHand } from './sampleHand';
import { seatLabel } from './text';

afterEach(cleanup);

/** color-contrast needs real layout and styles: it is checked in the browser run (e2e), not here. */
async function violations(container: Element) {
  const r = await axe.run(container, {
    rules: { 'color-contrast': { enabled: false } },
    resultTypes: ['violations'],
  });
  return r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
}

const view = (game: Parameters<typeof sampleHand>[0], target: Parameters<typeof sampleHand>[1]) =>
  tableViewFromHand(sampleHand(game, target).hand, { hero: 0, seats: SEAT_INFO });

describe('axe over the real states', () => {
  it('felt: every game, both layouts, mid-hand and showdown', async () => {
    for (const game of ['nlhe', 'plo4', 'plo5', 'plo8', 'plo5-8'] as const) {
      for (const target of ['flop', 'complete'] as const) {
        for (const layout of ['portrait', 'landscape'] as const) {
          const { container } = render(
            <Felt view={view(game, target)} layout={layout} onSeat={() => undefined} />,
          );
          expect(await violations(container), `${game} ${target} ${layout}`).toEqual([]);
          cleanup();
        }
      }
    }
  }, 60000);
  it('a highlighted seat is announced and has a non-colour outline', async () => {
    const v = view('plo5', 'flop');
    const seats = v.seats.map((s) => (s.seat === 2 ? { ...s, highlighted: true } : s));
    const { container } = render(
      <Felt view={{ ...v, seats }} layout="portrait" onSeat={() => undefined} />,
    );
    expect(container.querySelectorAll('.sim-seat-highlight rect')).toHaveLength(2);
    expect(
      container.querySelector('.sim-seat-2 [role=button]')!.getAttribute('aria-label'),
    ).toMatch(/, highlighted/);
    expect(await violations(container)).toEqual([]);
  }, 30000);
  it('advice sheet, history, range grid, session, toasts', async () => {
    const a = adviceFixture();
    const { container } = render(
      <div>
        <AdviceSheet advice={a} context={ADVICE_CTX} selected={{ type: 'call' }} variant="inline" />
        <HandHistory entries={historyFixture()} onOpen={() => undefined} />
        <RangeGrid grid={new Float64Array(169).fill(0.3)} label="Vic's range" />
        <SessionPanel bankroll={42000} stack={50} bb={100} buyIn={10000} stats={STATS} />
        <Toasts items={[{ id: 'a', text: 'Hand over', tone: 'win' }]} onDismiss={() => undefined} />
      </div>,
    );
    expect(await violations(container)).toEqual([]);
  }, 30000);
});

describe('visible text leads the accessible name (WCAG 2.5.3)', () => {
  it('seat buttons', () => {
    const v = view('plo5', 'complete');
    for (const s of v.seats) {
      const label = seatLabel(s);
      const visible = s.won ? (s.wonLabel ?? '') : (s.action ?? s.name);
      expect(label.startsWith(visible), `${label} / ${visible}`).toBe(true);
    }
  });
  it('history rows start with their visible text', () => {
    render(<HandHistory entries={historyFixture()} onOpen={() => undefined} />);
    for (const b of screen.getAllByRole('button')) {
      const first = (b.firstElementChild?.textContent ?? '').trim();
      expect(first.length).toBeGreaterThan(0);
      expect(
        (b.getAttribute('aria-label') ?? first).toLowerCase().startsWith(first.toLowerCase()),
      ).toBe(true);
    }
  });
});

describe('needsConfirm', () => {
  it('follows confirmOn', () => {
    const tiers = ['best', 'close', 'small', 'costly', 'blunder'] as const;
    expect(tiers.map((t) => needsConfirm(t, 'all'))).toEqual([true, true, true, true, true]);
    expect(tiers.map((t) => needsConfirm(t, 'costly'))).toEqual([false, false, false, true, true]);
    expect(tiers.map((t) => needsConfirm(t, 'blunder'))).toEqual([
      false,
      false,
      false,
      false,
      true,
    ]);
    expect(tiers.map((t) => needsConfirm(t, 'never', true))).toEqual([
      false,
      false,
      false,
      false,
      false,
    ]);
  });
  it('a provisional tier counts as possibly one worse', () => {
    expect(needsConfirm('small', 'costly', false)).toBe(false);
    expect(needsConfirm('small', 'costly', true)).toBe(true);
    expect(needsConfirm('close', 'costly', true)).toBe(false);
    expect(needsConfirm('costly', 'blunder', true)).toBe(true);
  });
});

describe('session rules (R12)', () => {
  const panel = (p: { bankroll: number; stack: number }) =>
    render(
      <SessionPanel
        {...p}
        bb={100}
        buyIn={10000}
        stats={STATS}
        onRebuy={vi.fn()}
        onTopUp={vi.fn()}
        onResetBankroll={vi.fn()}
      />,
    );
  it('Rebuy only when the stack is under 1 bb; Top up when short of a buy-in', () => {
    panel({ bankroll: 50000, stack: 4000 });
    expect(screen.queryByRole('button', { name: /^Rebuy/ })).toBeNull();
    expect(screen.getByRole('button', { name: /^Top up/ })).toBeTruthy();
    cleanup();
    panel({ bankroll: 50000, stack: 0 });
    expect(screen.getByRole('button', { name: /^Rebuy/ })).toBeTruthy();
  });
  it('busted copy says the reset restores the starting bankroll', () => {
    panel({ bankroll: 500, stack: 0 });
    expect(screen.getByTestId('busted').textContent).toMatch(/Reset it to \$1,000\b/);
  });
});

describe('landscape showdown layout', () => {
  it('lower side seats reveal above their plates, clear of the hero card row', () => {
    for (const i of [1, 5] as const) {
      expect(LANDSCAPE.reveal[i]).toBe('above');
      const seat = LANDSCAPE.seats[i];
      // five-card hands (PLO5, 40 px apart) centred on the hero row stay inside x 160..400
      const heroLeft = 160;
      const heroRight = 400;
      const revealHalf = 60;
      const clear = seat.x + revealHalf < heroLeft || seat.x - revealHalf > heroRight;
      expect(clear, `seat ${i}`).toBe(true);
    }
  });
  it('inline toasts live in the flow', () => {
    render(<Toasts inline items={[{ id: 'a', text: 'Hand over' }]} />);
    expect(screen.getByRole('status').className).toContain('is-inline');
    fireEvent.click(document.body);
  });
});

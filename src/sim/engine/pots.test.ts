import { describe, expect, it, vi } from 'vitest';

vi.setConfig({ testTimeout: 120_000 });
import { potsOf } from './pots';
import { awardPots, seatOrderFrom, splitAmount } from './showdown';
import { nextU32, seedRng } from './rng';
import type { Cents, PlayerState, RngState, SeatIndex, ShowdownHand } from './types';

const player = (seat: SeatIndex, committed: Cents, status: PlayerState['status']): PlayerState => ({
  seat,
  hole: [],
  startStack: committed,
  stack: 0,
  committedStreet: 0,
  committedHand: committed,
  status,
  acted: true,
  actedAt: 0,
});
const sh = (hi: number, lo: number | null): ShowdownHand => ({
  hi,
  hiCategory: 'pair',
  hiCards: [],
  lo,
  loCards: null,
});

describe('potsOf', () => {
  it('layers main and side pots; folded chips stay in the layers they reached', () => {
    const pots = potsOf([
      player(0, 100, 'all-in'),
      player(1, 300, 'all-in'),
      player(2, 500, 'active'),
      player(3, 200, 'folded'),
    ]);
    expect(pots.map((p) => p.amount)).toEqual([400, 500, 200]);
    expect(pots[0]!.eligible).toEqual([0, 1, 2]);
    expect(pots[1]!.eligible).toEqual([1, 2]);
    expect(pots[2]!.eligible).toEqual([2]);
    expect(pots.reduce((s, p) => s + p.amount, 0)).toBe(1100);
  });
  it('merges adjacent pots with the same eligible set', () => {
    const pots = potsOf([
      player(0, 200, 'active'),
      player(1, 200, 'active'),
      player(2, 100, 'folded'),
    ]);
    expect(pots).toEqual([{ amount: 500, eligible: [0, 1] }]);
  });
});

describe('odd chips (R2)', () => {
  it('splits units one at a time in seat order from left of the button', () => {
    expect(splitAmount(350, [4, 5, 0], 5)).toEqual([120, 115, 115]);
    expect(splitAmount(100, [2], 5)).toEqual([100]);
    expect(seatOrderFrom(3, [0, 3, 5, 4])).toEqual([4, 5, 0, 3]);
  });
  it('hi-lo: the odd unit goes to the high half; a 350 pot splits 175/175 and quarters per R2', () => {
    const players = [player(0, 175, 'active'), player(1, 175, 'active')];
    const awards = awardPots(players, { 0: sh(10, 0x54321), 1: sh(5, 0x65432) }, true, 5, 5);
    expect(awards.map((a) => [a.half, a.amount, a.winners])).toEqual([
      ['hi', 175, [0]],
      ['lo', 175, [0]],
    ]);
    // 35 units: hi 18, lo 17; both halves tied between two winners
    const odd = awardPots(
      [player(0, 175, 'active'), player(1, 175, 'active')],
      { 0: sh(10, 0x54321), 1: sh(10, 0x54321) },
      true,
      1,
      5,
    );
    expect(odd.map((a) => [a.half, a.amount, a.shares])).toEqual([
      ['hi', 175, [90, 85]],
      ['lo', 175, [90, 85]],
    ]);
    // seat order from the left of button 1: seat 0 comes first (after 1 -> 2..5 -> 0)
    expect(odd[0]!.winners).toEqual([0, 1]);
  });
  it('hi-lo per pot: the main pot splits, the lone side pot goes whole to its owner', () => {
    const a = awardPots(
      [player(0, 20, 'active'), player(1, 15, 'active')],
      { 0: sh(1, 0x54321), 1: sh(2, null) },
      true,
      0,
      5,
    );
    const main = a.filter((x) => x.pot === 0);
    expect(main.map((x) => [x.half, x.amount, x.winners])).toEqual([
      ['hi', 15, [1]],
      ['lo', 15, [0]],
    ]);
    expect(a.filter((x) => x.pot === 1).map((x) => [x.half, x.amount, x.winners])).toEqual([
      ['whole', 5, [0]],
    ]);
  });
});

// ---------- brute-force oracle ----------
function rng(): { next: (n: number) => number } {
  let r: RngState = seedRng(777);
  return {
    next(n) {
      const [u, nx] = nextU32(r);
      r = nx;
      return u % n;
    },
  };
}

describe('award oracle: chip by chip', () => {
  it('matches a naive reference on 5,000 random commitments, folds, ties and hi-lo hands', () => {
    const R = rng();
    for (let t = 0; t < 5000; t++) {
      const n = 2 + R.next(5);
      const seats = [0, 1, 2, 3, 4, 5].sort(() => R.next(3) - 1).slice(0, n) as SeatIndex[];
      const button = R.next(6) as SeatIndex;
      const hiLo = R.next(2) === 0;
      const u = 5;
      const commit = seats.map(() => (1 + R.next(30)) * u);
      const folded = seats.map(() => R.next(4) === 0);
      // At least one live player holding the maximum commitment.
      const max = Math.max(...commit);
      const liveIdx = folded.findIndex((f) => !f);
      if (liveIdx < 0) folded[0] = false;
      const li = folded.findIndex((f) => !f);
      commit[li] = max;
      const players = seats.map((s, i) =>
        player(s, commit[i]!, folded[i] ? 'folded' : i % 2 ? 'all-in' : 'active'),
      );
      const hands: Partial<Record<SeatIndex, ShowdownHand>> = {};
      seats.forEach((s, i) => {
        if (!folded[i])
          hands[s] = sh(
            R.next(4),
            hiLo && R.next(3) > 0 ? [0x54321, 0x65432, 0x76543][R.next(3)]! : null,
          );
      });
      const got = new Map<SeatIndex, Cents>();
      for (const a of awardPots(players, hands, hiLo, button, u))
        a.winners.forEach((w, k) => {
          if (a.shares[k]! > 0) got.set(w, (got.get(w) ?? 0) + a.shares[k]!);
        });

      // Reference: slice chip levels, group by eligible set, hand out chips one at a time.
      const want = new Map<SeatIndex, Cents>();
      const order = seatOrderFrom(button, seats);
      const pots = new Map<string, { chips: number; elig: SeatIndex[] }>();
      for (let k = 1; k <= max / u; k++) {
        let chips = 0;
        const elig: SeatIndex[] = [];
        seats.forEach((s, i) => {
          if (commit[i]! >= k * u) {
            chips++;
            if (!folded[i]) elig.push(s);
          }
        });
        const key = elig.join();
        const p = pots.get(key) ?? { chips: 0, elig };
        p.chips += chips;
        pots.set(key, p);
      }
      for (const { chips, elig } of pots.values()) {
        const pick = (key: (s: SeatIndex) => number | null, bigger: boolean): SeatIndex[] => {
          const cands = order.filter((s) => elig.includes(s) && key(s) !== null);
          if (cands.length === 0) return [];
          const best = cands
            .map((s) => key(s)!)
            .reduce((a, b) => (bigger ? Math.max(a, b) : Math.min(a, b)));
          return cands.filter((s) => key(s) === best);
        };
        const hiW = pick((s) => hands[s]!.hi, true);
        const loW = hiLo ? pick((s) => hands[s]!.lo, false) : [];
        const give = (winners: SeatIndex[], count: number): void => {
          for (let c = 0; c < count; c++) {
            const w = winners[c % winners.length]!;
            want.set(w, (want.get(w) ?? 0) + u);
          }
        };
        if (loW.length === 0) give(hiW, chips);
        else {
          give(hiW, Math.ceil(chips / 2));
          give(loW, Math.floor(chips / 2));
        }
      }
      expect([...got.entries()].sort()).toEqual([...want.entries()].sort());
      expect([...got.values()].reduce((a, b) => a + b, 0)).toBe(commit.reduce((a, b) => a + b, 0));
    }
  });
});

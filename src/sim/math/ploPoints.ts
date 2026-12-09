// PLO starting-hand guidance (curriculum 5.5, decisions R16). A teaching guide, not solver output.
// Points: suited ace +1; double-suited +1 (two suits with >= 2 cards each); a four-card rundown
// (four distinct ranks within a span of 4, ace may play low) +2, else ANY three distinct ranks
// within a span of 4 whose lowest is 8 or higher +1 (R16: the literal reading); AA +2, else a pair
// of kings or queens +1; four cards T or higher +1; three or more of one rank -2.
import type { Card } from '../engine/types';

export type PloGame = 'plo4' | 'plo5';
export type PloSeat = 'UTG' | 'HJ' | 'CO' | 'BTN' | 'SB';

export interface PointPart {
  key:
    | 'suited-ace'
    | 'double-suited'
    | 'rundown'
    | 'three-connected'
    | 'aces'
    | 'big-pair'
    | 'broadway'
    | 'trips';
  label: string;
  points: number;
}
export interface PloScore {
  total: number;
  parts: readonly PointPart[];
  suitedAce: boolean;
}

/** Score a four- or five-card Omaha hand (card ids 0..51). */
export function ploPoints(hole: readonly Card[]): PloScore {
  const rankCount = new Int8Array(13);
  const suitCount = new Int8Array(4);
  let aceSuitedMask = 0;
  for (const c of hole) {
    rankCount[c >> 2]!++;
    suitCount[c & 3]!++;
  }
  for (const c of hole) if (c >> 2 === 12 && suitCount[c & 3]! >= 2) aceSuitedMask = 1;
  const parts: PointPart[] = [];
  const suitedAce = aceSuitedMask === 1;
  if (suitedAce) parts.push({ key: 'suited-ace', label: 'suited ace', points: 1 });
  let suitsWithTwo = 0;
  for (let s = 0; s < 4; s++) if (suitCount[s]! >= 2) suitsWithTwo++;
  if (suitsWithTwo >= 2) parts.push({ key: 'double-suited', label: 'double-suited', points: 1 });

  // Distinct ranks, ace also as -1 (low), as a bitmask over 14 positions (bit 0 = ace low).
  let mask = 0;
  for (let r = 0; r < 13; r++) if (rankCount[r]! > 0) mask |= 1 << (r + 1);
  if (rankCount[12]! > 0) mask |= 1;
  let rundown = false;
  for (let lo = 0; lo <= 9 && !rundown; lo++) {
    // window of 5 positions lo..lo+4 holding at least four distinct ranks
    const w = (mask >> lo) & 31;
    if (popcount5(w) >= 4) rundown = true;
  }
  if (rundown) {
    parts.push({ key: 'rundown', label: 'four-card rundown', points: 2 });
  } else {
    let tri = false;
    // lowest rank >= 8 means rank index >= 6, bit position >= 7 (positions are rank + 1)
    for (let lo = 7; lo <= 13 && !tri; lo++) {
      if (!((mask >> lo) & 1)) continue;
      const w = (mask >> lo) & 31;
      if (popcount5(w) >= 3) tri = true;
    }
    if (tri)
      parts.push({
        key: 'three-connected',
        label: 'three connected cards, 8 or higher',
        points: 1,
      });
  }
  if (rankCount[12]! >= 2) parts.push({ key: 'aces', label: 'aces', points: 2 });
  else if (rankCount[11]! >= 2 || rankCount[10]! >= 2) {
    parts.push({ key: 'big-pair', label: 'kings or queens', points: 1 });
  }
  let big = 0;
  for (let r = 8; r < 13; r++) big += rankCount[r]!;
  if (big >= 4) parts.push({ key: 'broadway', label: 'four cards T or higher', points: 1 });
  let maxRank = 0;
  for (let r = 0; r < 13; r++) if (rankCount[r]! > maxRank) maxRank = rankCount[r]!;
  if (maxRank >= 3) parts.push({ key: 'trips', label: 'three of a kind', points: -2 });
  let total = 0;
  for (const p of parts) total += p.points;
  return { total, parts, suitedAce };
}

function popcount5(w: number): number {
  return (w & 1) + ((w >> 1) & 1) + ((w >> 2) & 1) + ((w >> 3) & 1) + ((w >> 4) & 1);
}

/** The thresholds by seat (curriculum 5.5): points needed, and the lower bar with a suited ace. */
export const PLO_OPEN_RULES: Readonly<
  Record<PloGame, Readonly<Record<PloSeat, { min: number; minSuitedAce: number }>>>
> = {
  plo4: {
    UTG: { min: 2, minSuitedAce: 2 },
    HJ: { min: 2, minSuitedAce: 2 },
    CO: { min: 2, minSuitedAce: 1 },
    SB: { min: 2, minSuitedAce: 1 },
    BTN: { min: 1, minSuitedAce: 1 },
  },
  plo5: {
    UTG: { min: 3, minSuitedAce: 3 },
    HJ: { min: 3, minSuitedAce: 3 },
    CO: { min: 3, minSuitedAce: 2 },
    SB: { min: 3, minSuitedAce: 2 },
    BTN: { min: 2, minSuitedAce: 2 },
  },
};

/** True when the guide says raise (pot) first in from `seat`. */
export function ploOpens(game: PloGame, seat: PloSeat, hole: readonly Card[]): boolean {
  return ploOpensScore(game, seat, ploPoints(hole));
}
export function ploOpensScore(game: PloGame, seat: PloSeat, score: PloScore): boolean {
  const rule = PLO_OPEN_RULES[game][seat];
  return score.total >= (score.suitedAce ? rule.minSuitedAce : rule.min);
}

/** Text of a score for the "Points breakdown" line: "suited ace +1, four-card rundown +2 = 3". */
export function ploBreakdown(score: PloScore): string {
  if (score.parts.length === 0) return 'no points = 0';
  const body = score.parts
    .map((p) => `${p.label} ${p.points > 0 ? '+' : '-'}${Math.abs(p.points)}`)
    .join(', ');
  return `${body} = ${score.total}`;
}

// Number decks: outs to odds, pot odds quick math, pot-limit maximum. Every answer comes from the
// exact calc modules the charts use.
import {
  bothCards,
  oneCard,
  rule2,
  rule4,
  rule4Corrected,
  unseenOnFlop,
} from '../../charts/calc/outs';
import { maxRaiseTo, requiredEquityMoney } from '../../charts/calc/potodds';
import { pctText, ratioText } from '../../charts/util';
import type { GameId } from '../../engine/types';
import { toNumber } from '../../math/fraction';
import { choose, makeDeck } from './kit';
import type { R, Template } from './kit';

const pct = (x: number) => `${x}%`;
const pctShort = (f: Parameters<typeof toNumber>[0]) => `${+(toNumber(f) * 100).toFixed(1)}%`;
/** Three wrong percentages at least 3 points from the right one and from each other. */
function wrongPcts(r: R, right: number, extra: number[]): string[] {
  const out: number[] = [];
  const cand = [
    ...extra,
    right - 6,
    right + 6,
    right - 10,
    right + 8,
    right * 2,
    right / 2,
    right + 14,
  ].map((x) => Math.round(x));
  for (const c of r.shuffle(cand)) {
    if (c < 1 || c > 99 || Math.abs(c - right) < 3 || out.some((o) => Math.abs(o - c) < 3))
      continue;
    out.push(c);
    if (out.length === 3) break;
  }
  // always three distractors: widen the net until three distinct, well-separated ones fit
  for (let d = 3; out.length < 3 && d < 100; d++)
    for (const c of r.shuffle([right + d, right - d])) {
      if (
        out.length < 3 &&
        c >= 1 &&
        c <= 99 &&
        out.every((o) => Math.abs(o - c) >= 3) &&
        Math.abs(c - right) >= 3
      )
        out.push(c);
    }
  return out.map(pct);
}

interface Q {
  id: string;
  label: string;
  outs: number;
  game: GameId;
  both: boolean;
}
const QUESTIONS: Q[] = [];
for (const [id, label, outs] of [
  ['gutshot', 'a gutshot straight draw', 4],
  ['two-overcards', 'two overcards', 6],
  ['pair-to-trips', 'a pocket pair hoping for a set', 2],
  ['open-ender', 'an open-ended straight draw', 8],
  ['flush-draw', 'a flush draw', 9],
  ['flush-and-gutshot', 'a flush draw plus a gutshot', 12],
  ['flush-and-open-ender', 'a flush draw plus an open-ender', 15],
] as const) {
  QUESTIONS.push({ id: `${id}-two-cards`, label, outs, game: 'nlhe', both: true });
  QUESTIONS.push({ id: `${id}-one-card`, label, outs, game: 'nlhe', both: false });
}
QUESTIONS.push({
  id: 'plo-wrap-two-cards',
  label: 'a 20-out wrap in Omaha',
  outs: 20,
  game: 'plo4',
  both: true,
});
QUESTIONS.push({
  id: 'plo-nut-flush-draw-two-cards',
  label: 'a nut flush draw in Omaha',
  outs: 9,
  game: 'plo4',
  both: true,
});

const oddsTemplates: Template[] = QUESTIONS.map((q) => ({
  id: q.id,
  make(r) {
    const u = unseenOnFlop(q.game);
    const exact = q.both ? bothCards(q.outs, u) : oneCard(q.outs, u);
    const right = Math.round(toNumber(exact) * 100);
    const rule = q.both ? rule4(q.outs) : rule2(q.outs);
    const { choices, answer } = choose(
      r,
      pct(right),
      wrongPcts(r, right, [rule, q.outs, q.both ? 2 * q.outs : q.outs * 4]),
    );
    const cards = q.both ? 'two cards to come (flop to river)' : 'one card to come';
    return {
      prompt: {
        text: `${q.outs} outs (${q.label}), ${cards}${q.game === 'nlhe' ? '' : ', Omaha'}. About how likely are you to hit?`,
        game: q.game,
      },
      answer: { kind: 'choice', choices, answer },
      explain: `${q.outs} outs with ${u}${q.both ? ` then ${u - 1}` : ''} cards unseen: exactly ${pctText(exact)} (${ratioText(exact)}). Rule of ${q.both ? '4' : '2'}: ${rule}%${q.both && q.outs > 8 ? `; corrected rule of 4: ${rule4Corrected(q.outs)}%` : ''}.`,
    };
  },
}));
export const oddsQuick = makeDeck('odds-quick', ['nlhe', 'plo4'], oddsTemplates);

const BETS: { id: string; n: number; d: number; label: string }[] = [
  { id: 'quarter-pot', n: 1, d: 4, label: 'a quarter of the pot' },
  { id: 'third-pot', n: 1, d: 3, label: 'a third of the pot' },
  { id: 'half-pot', n: 1, d: 2, label: 'half the pot' },
  { id: 'two-thirds-pot', n: 2, d: 3, label: 'two thirds of the pot' },
  { id: 'three-quarter-pot', n: 3, d: 4, label: 'three quarters of the pot' },
  { id: 'pot-bet', n: 1, d: 1, label: 'the pot' },
  { id: 'overbet', n: 3, d: 2, label: 'one and a half times the pot' },
];
export const potOddsQuick = makeDeck(
  'pot-odds-quick',
  ['nlhe'],
  BETS.map((b) => ({
    id: b.id,
    make(r) {
      const pot = 12 * r.range(2, 20); // dollars; divisible so every bet size is whole dollars
      const bet = (pot * b.n) / b.d;
      const need = requiredEquityMoney(pot, bet);
      const right = Math.round(toNumber(need) * 100);
      const naive = Math.round((bet / (pot + bet)) * 100); // forgets your own call
      const ratio = Math.round((bet / pot) * 100);
      const { choices, answer } = choose(
        r,
        pct(right),
        wrongPcts(r, right, [naive, ratio, right + 5]),
      );
      return {
        prompt: {
          text: `The pot is $${pot}. Your opponent bets $${bet} (${b.label}). What equity do you need to call?`,
        },
        answer: { kind: 'choice', choices, answer },
        explain: `You call $${bet} to win $${pot + bet}. After your call the pot is $${pot + 2 * bet}, and $${bet} is ${ratioText(need)} of it = ${pctShort(need)}.`,
      };
    },
  })),
);

interface PlSpot {
  id: string;
  make(r: R): { pot: number; bet: number; mine: number; text: string };
}
const PL_SPOTS: PlSpot[] = [
  {
    id: 'first-in',
    make(r) {
      const bb = r.pick([2, 4, 10]);
      return {
        pot: (bb * 3) / 2,
        bet: bb,
        mine: 0,
        text: `Blinds ${bb / 2}/${bb}. Everyone folds to you under the gun. What is the most you can raise to?`,
      };
    },
  },
  {
    id: 'facing-bet',
    make(r) {
      const pot = 20 * r.range(1, 10);
      const b = pot / r.pick([4, 2, 1]);
      return {
        pot: pot + b,
        bet: b,
        mine: 0,
        text: `The pot was ${pot} and your opponent bets ${b}. What is the most you can raise to?`,
      };
    },
  },
  {
    id: 'big-blind-limped',
    make(r) {
      const bb = r.pick([2, 4, 10]);
      return {
        pot: bb * 2 + bb / 2,
        bet: bb,
        mine: bb,
        text: `Blinds ${bb / 2}/${bb}. One player limps, the small blind folds and you are in the big blind. What is the most you can raise to?`,
      };
    },
  },
  {
    id: 'reraise',
    make(r) {
      const bb = r.pick([2, 4, 10]);
      const open = bb * 3;
      return {
        pot: bb / 2 + bb + open,
        bet: open,
        mine: bb / 2,
        text: `Blinds ${bb / 2}/${bb}. A player opens to ${open} and you are in the small blind. What is the most you can re-raise to?`,
      };
    },
  },
];
export const plMaxDeck = makeDeck(
  'pl-max',
  ['plo4'],
  PL_SPOTS.map((s) => ({
    id: s.id,
    make(r) {
      const x = s.make(r);
      const right = maxRaiseTo(x.pot, x.bet, x.mine);
      const toCall = x.bet - x.mine;
      const wrong = [
        x.pot + x.bet,
        x.pot + toCall,
        3 * x.bet,
        x.pot + 2 * x.bet + x.mine,
        right + x.bet,
        right - x.bet,
        right + 10,
        right - 10,
        right + 20,
      ].filter((w, i, a) => w !== right && w > 0 && a.indexOf(w) === i);
      const { choices, answer } = choose(
        r,
        String(right),
        r.shuffle(wrong).slice(0, 3).map(String),
      );
      return {
        prompt: { text: x.text, game: 'plo4' },
        answer: { kind: 'choice', choices, answer },
        explain: `Calling costs ${toCall}, so the pot would be ${x.pot + toCall}. The most you can raise to is the bet you face (${x.bet}) plus that pot: ${x.bet} + ${x.pot + toCall} = ${right}.`,
      };
    },
  })),
);

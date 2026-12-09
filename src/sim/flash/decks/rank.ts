import { evaluateN } from '../../engine/eval';
import type { HandCategory } from '../../engine/types';
import { CATEGORY_NAME, CATEGORY_ORDER, FIVE_CARD_COUNT, makeHand, nameOf } from './hands';
import { choose, makeDeck, tok } from './kit';
import type { Template } from './kit';

const rarer = (hi: HandCategory) =>
  `${CATEGORY_NAME[hi]} is rarer (${FIVE_CARD_COUNT[hi]!.toLocaleString('en-US')} of 2,598,960 five-card hands), so it ranks higher.`;

/** One template per winning category: that hand against a lower category. */
const beats: Template[] = CATEGORY_ORDER.slice(1).map((cat, i) => ({
  id: `${cat}-wins`,
  make(r) {
    const lower = CATEGORY_ORDER[r.int(i + 1)]!;
    const a = makeHand(r, cat);
    const b = makeHand(r, lower);
    if (!a || !b) return null;
    const va = evaluateN(a).value;
    const vb = evaluateN(b).value;
    if (va === vb) return null;
    const flip = r.chance(0.5);
    const first = flip ? b : a;
    const second = flip ? a : b;
    const win = flip ? 1 : 0;
    return {
      prompt: { text: `Which hand ranks higher? A ${tok(first)} or B ${tok(second)}` },
      answer: { kind: 'choice', choices: ['Hand A', 'Hand B'], answer: win },
      explain: `${nameOf(win === 0 ? first : second)} beats ${nameOf(win === 0 ? second : first)}. ${rarer(cat)}`,
    };
  },
}));

const orderThree: Template = {
  id: 'order-three',
  make(r) {
    const cats = r.shuffle(CATEGORY_ORDER).slice(0, 3);
    const hands = cats.map((c) => makeHand(r, c));
    if (hands.some((h) => !h)) return null;
    const items = hands.map((h) => tok(h!));
    const vals = hands.map((h) => evaluateN(h!).value);
    // order[k] = index of the item that ranks k-th, best first
    const order = [0, 1, 2].sort((x, y) => vals[y]! - vals[x]!);
    return {
      prompt: { text: 'Tap the three hands from best to worst.' },
      answer: { kind: 'order', items, order },
      explain: order.map((i) => nameOf(hands[i]!)).join(', then ') + '. Rarer hands rank higher.',
    };
  },
};

const kickerFight: Template = {
  id: 'same-category-kicker',
  make(r) {
    const cat = r.pick<HandCategory>(['pair', 'high-card', 'flush', 'trips']);
    const a = makeHand(r, cat);
    const b = makeHand(r, cat);
    if (!a || !b) return null;
    const va = evaluateN(a).value;
    const vb = evaluateN(b).value;
    if (va === vb) return null;
    return {
      prompt: {
        text: `Both are ${CATEGORY_NAME[cat]!.toLowerCase()}. Which hand ranks higher? A ${tok(a)} or B ${tok(b)}`,
      },
      answer: { kind: 'choice', choices: ['Hand A', 'Hand B'], answer: va > vb ? 0 : 1 },
      explain: `${nameOf(va > vb ? a : b)} beats ${nameOf(va > vb ? b : a)}: same category, so compare the biggest cards in order.`,
    };
  },
};

export const rankHands = makeDeck('rank-hands', ['nlhe'], [...beats, orderThree, kickerFight]);

const namesTemplates: Template[] = [...CATEGORY_ORDER, 'royal-flush' as HandCategory].map(
  (cat) => ({
    id: cat,
    make(r) {
      const h = makeHand(r, cat);
      if (!h) return null;
      const ev = evaluateN(h);
      const cats = [...CATEGORY_ORDER, 'royal-flush'] as HandCategory[];
      // neighbours in the ranking make the better distractors
      const idx = cats.indexOf(ev.category);
      const wrong = r
        .shuffle(cats.filter((c) => c !== ev.category && Math.abs(cats.indexOf(c) - idx) <= 3))
        .slice(0, 3)
        .map((c) => CATEGORY_NAME[c]!);
      const { choices, answer } = choose(r, CATEGORY_NAME[ev.category]!, wrong);
      return {
        prompt: { text: `What is this hand? ${tok(h)}` },
        answer: { kind: 'choice', choices, answer },
        explain: `${nameOf(h)}. ${
          ev.category === 'high-card'
            ? 'No pair, straight or flush: high card is the lowest hand.'
            : ev.category === 'royal-flush'
              ? 'Ace-high straight flush: the best hand in poker.'
              : `${FIVE_CARD_COUNT[ev.category]!.toLocaleString('en-US')} of 2,598,960 five-card hands are ${CATEGORY_NAME[ev.category]!.toLowerCase()}.`
        }`,
      };
    },
  }),
);
export const handNames = makeDeck('hand-names', ['nlhe'], namesTemplates);

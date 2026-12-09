// Fallback titles and summaries for the deck screens; content/decks.json (`DeckCopy`) wins when
// it has an entry. Ids per curriculum.md section 11.
import type { DeckId } from './types';

export interface DeckMeta {
  title: string;
  summary: string;
}
export const DECK_META: Record<DeckId, DeckMeta> = {
  'rank-hands': {
    title: 'Rank the hands',
    summary: 'Which poker hand is higher? Order two or three hands.',
  },
  'hand-names': {
    title: 'Name the hand',
    summary: 'Straight, flush, full house: what is it called?',
  },
  'winner-nlhe': {
    title: 'Which hand wins? (Hold’em)',
    summary: 'Two hands and a board: A, B or a split.',
  },
  'winner-plo': {
    title: 'Which hand wins? (Omaha)',
    summary: 'Exactly two from your hand, three from the board.',
  },
  'winner-plo5': {
    title: 'Which hand wins? (PLO5)',
    summary: 'Five hole cards, still exactly two.',
  },
  'nuts-nlhe': {
    title: 'Name the nuts (Hold’em)',
    summary: 'Which holding is the best possible hand?',
  },
  'nuts-plo': { title: 'Name the nuts (Omaha)', summary: 'The nuts using exactly two hole cards.' },
  'outs-nlhe': { title: 'Count the outs', summary: 'How many cards make your hand the best?' },
  'outs-plo': {
    title: 'Count the outs (Omaha)',
    summary: 'Wraps, flush draws and redraws in Omaha.',
  },
  'odds-quick': { title: 'Outs to odds', summary: 'Turn outs into a percentage, fast.' },
  'pot-odds-quick': {
    title: 'Pot odds quick math',
    summary: 'How much equity does this call need?',
  },
  'pl-max': { title: 'Pot-limit max raise', summary: 'Work out the biggest raise you may make.' },
  'open-fold-nlhe': { title: 'Open or fold?', summary: 'Raise first in, or fold, from each seat.' },
  'defend-nlhe': {
    title: '3-bet, call or fold?',
    summary: 'Facing a raise from the blinds and the button.',
  },
  'open-fold-plo': { title: 'PLO: open or fold?', summary: 'Score the hand, then raise or fold.' },
  'low-qualify': {
    title: 'Does a low qualify?',
    summary: 'Eight-or-better: is there a low, and whose?',
  },
  'best-low': { title: 'Best low', summary: 'Read the best low hand from the top.' },
  'scoop-or-split': {
    title: 'Scoop, split or quarter?',
    summary: 'Who wins high, who wins low, and how much.',
  },
  matchups: {
    title: 'Preflop matchups',
    summary: 'Pair against overcards and other classic races.',
  },
  'odds-facts': { title: 'Odds to remember', summary: 'The numbers worth knowing by heart.' },
  'sample-deck': { title: 'Sample deck', summary: 'A sample generated deck.' },
  'sample-static': { title: 'Sample static deck', summary: 'A sample fixed deck.' },
};

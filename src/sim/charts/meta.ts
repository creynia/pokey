// Fallback titles and one-line summaries for the chart screens. The content WP's charts.json
// (`ChartCopy`) wins when it has an entry; this keeps the screens readable without it.
import type { ChartGroup, ChartId } from './types';

export interface ChartMeta {
  title: string;
  summary: string;
}
export const CHART_META: Record<ChartId, ChartMeta> = {
  'hand-rankings': {
    title: 'Hand rankings',
    summary: 'The nine hands, best to worst, and how often each one happens.',
  },
  'preflop-odds': {
    title: 'How often you are dealt…',
    summary: 'Chances of pairs, suited cards, big hands and flops.',
  },
  'outs-odds-nlhe': {
    title: 'Outs to odds (Hold’em)',
    summary: 'From 1 to 21 outs: the chance to hit on the turn, river or both.',
  },
  'outs-odds-plo': {
    title: 'Outs to odds (Omaha)',
    summary: 'The same table for Omaha, where fewer cards are unseen.',
  },
  'pot-odds': {
    title: 'Pot odds to equity needed',
    summary: 'The equity a call needs against each bet size, and a calculator.',
  },
  'bet-size-math': {
    title: 'Bet sizes: bluffs and defence',
    summary: 'How often a bluff must work and how often you must defend.',
  },
  'pl-max': {
    title: 'Pot-limit maximum',
    summary: 'The biggest raise you can make, with worked examples and a calculator.',
  },
  'open-nlhe-utg': {
    title: 'Opening chart: UTG',
    summary: 'Which hands to raise first in from under the gun.',
  },
  'open-nlhe-hj': {
    title: 'Opening chart: hijack',
    summary: 'Which hands to raise first in from the hijack.',
  },
  'open-nlhe-co': {
    title: 'Opening chart: cutoff',
    summary: 'Which hands to raise first in from the cutoff.',
  },
  'open-nlhe-btn': {
    title: 'Opening chart: button',
    summary: 'Which hands to raise first in from the button.',
  },
  'open-nlhe-sb': {
    title: 'Opening chart: small blind',
    summary: 'Raise or fold from the small blind.',
  },
  'defend-nlhe-bb-vs-btn': {
    title: 'Big blind vs a button open',
    summary: '3-bet, call or fold in the big blind.',
  },
  'defend-nlhe-btn-vs-open': {
    title: 'Button vs an open',
    summary: '3-bet, call or fold on the button against an earlier open.',
  },
  'equity-169': {
    title: 'Equity against a random hand',
    summary: 'All 169 starting hands, exact heads-up equity.',
  },
  'matchups-nlhe': {
    title: 'Classic preflop matchups',
    summary: 'Coin flips, dominations and races, exact.',
  },
  'plo-hand-classes': {
    title: 'Omaha hand classes',
    summary: 'How Omaha hands match up, and why equities run closer.',
  },
  'plo-open-guide': {
    title: 'Omaha starting points',
    summary: 'A points guide to which Omaha hands to open.',
  },
  'hilo-low-odds': {
    title: 'Hi-Lo: how often a low',
    summary: 'When a low is possible and how often your hand makes one.',
  },
  'rake-cost': {
    title: 'What the rake costs',
    summary: 'Rake in bb per 100 hands and dollars an hour, with a calculator.',
  },
  variance: {
    title: 'Win rate and swings',
    summary: 'How uncertain a win rate is, and the risk of going broke.',
  },
  'sample-chart': { title: 'Sample chart', summary: 'A sample table.' },
};
export const CHART_GROUP_TITLES: Record<ChartGroup, string> = {
  odds: 'Odds and outs',
  preflop: 'Preflop',
  omaha: 'Omaha',
  hilo: 'Hi-Lo',
  rankings: 'Hands',
  bankroll: 'Bankroll',
};
export const CHART_GROUP_ORDER: readonly ChartGroup[] = [
  'rankings',
  'odds',
  'preflop',
  'omaha',
  'hilo',
  'bankroll',
];

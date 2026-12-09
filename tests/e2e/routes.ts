// APPEND-ONLY: one line per route, so parallel WPs add lines without conflicts.
// Every pre-registered route (architecture.md section 3.2), with ids that exist in the `_sample-*`
// placeholder content. Specs assert structure (an h1, no overflow), never placeholder text.
export const ROUTES = [
  '/',
  '/learn',
  '/practice/charts',
  '/practice/charts/sample-chart',
  '/practice/cards',
  '/practice/cards/sample-deck',
  '/practice/cards/study',
  '/play',
  '/play/history',
  '/play/history/42-1',
  '/glossary',
  '/settings',
  '/sources',
  '/about',
  '/more',
  '/learn/sample-cards',
  '/no-such-route',
] as const;

export const TABS = ['Home', 'Learn', 'Practice', 'Play', 'More'] as const;

export const VIEWPORTS = [
  { name: 'portrait', width: 390, height: 844 },
  { name: 'landscape', width: 844, height: 390 },
  { name: 'narrow', width: 360, height: 740 },
  { name: 'short-landscape', width: 667, height: 375 },
  { name: 'small-phone', width: 360, height: 640 },
] as const;
// study WP: real chart and deck ids
export const STUDY_ROUTES = [
  '/practice/charts/preflop-odds',
  '/practice/charts/equity-169',
  '/practice/charts/open-nlhe-btn',
  '/practice/charts/pot-odds',
  '/practice/cards/rank-hands',
  '/practice/cards/study?deck=rank-hands',
] as const;

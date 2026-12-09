// The in-app routes a lesson may link to from `:::practise` (R17). A plain data copy of the
// patterns in src/app/routes.tsx (content may not import the app); tests/app/routes.test.ts
// fails if the two ever differ.
export const PRACTISE_ROUTE_PATTERNS: readonly string[] = [
  '/practice/charts',
  '/practice/charts/:chartId',
  '/practice/cards',
  '/practice/cards/study',
  '/practice/cards/:deckId',
  '/play',
  '/learn',
  '/learn/:lessonId',
  '/glossary',
];

/** `'/practice/charts/outs-to-odds'` against `PRACTISE_ROUTE_PATTERNS`. */
export function matchesPractiseRoute(path: string): boolean {
  const a = path.split('/').filter(Boolean);
  return PRACTISE_ROUTE_PATTERNS.some((pattern) => {
    const p = pattern.split('/').filter(Boolean);
    return p.length === a.length && p.every((seg, i) => seg.startsWith(':') || seg === a[i]);
  });
}

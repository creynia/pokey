# content/

Lesson, chart and deck copy for pokey. Everything is plain text and checked at build time and by
`tests/content/`. The full guide is `docs/authoring.md`; the formats are in
`docs/design/architecture.md` §5.

- `lessons/NN-slug.md`: one lesson. Front matter `id` (equals the slug), `title`, `chapter`,
  `summary`, `minutes`, optional `game` (`nlhe`, `plo4`, `plo5`, `plo8`, `plo5-8`) and `sources`.
- `chapters.json`: ordered chapters `{ id, title, summary, game?, lessons: [lessonId] }`.
- `glossary.json`: `[{ term, slug?, definition, see?, seeAlso?: lessonId }]`.
- `sources.json`: `[{ group, items: [{ id, title, author?, url?, note? }] }]`.
- `charts.json`: copy per chart id (`title`, `summary`, `howToRead`, `lessonId?`, `deckId?`).
- `decks.json`: copy per deck id; `decks/<deckId>.yaml` holds the cards of a static deck.
  No numbers in these files: counts, odds and equities come from the engine, math and charts.
- `_sample-*`: placeholders used only for a file that is missing (and `_sample-*.md` lessons only
  while `chapters.json` is missing, `decks/_sample-*.yaml` only while `decks.json` is). Do not edit
  them to write real content; they stay for the compiler tests.

Body extras: `:::math Title` ... `:::`, `:::tip` ... `:::`, `:::practise` (a list of
`- [label](/route)` links), inline cards `{{As Kd}}` (also in quiz text, options and explanations),
and the fences ` ```scene ` (a simulator `SceneConfig`, money in cents), ` ```quiz ` (optional
`hand: { game, hole, board }`), ` ```chart ` (`id`, `game?`, `params?`, `highlight?`) and
` ```deck ` (`id`, `embed?`). **An invalid scene, quiz, chart, deck or card fails the build.**

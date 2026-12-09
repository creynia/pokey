# Authoring content

Lessons are Markdown files in `content/lessons/`, compiled at build time by
`src/content/compile.ts` (`marked` and `yaml` never ship to the phone). Run `npm run dev` to
preview with hot reload, and `npm test` (`tests/content/`) before pushing. **Any invalid scene,
quiz, chart, deck, card code, glossary link or container fails the build**, with the file name in
the message. The formats are specified in `docs/design/architecture.md` §5; the app WP keeps this
page in step with them.

## Files

| Path | Holds |
| --- | --- |
| `content/lessons/NN-slug.md` | One lesson. `NN-` orders the file; the slug must equal the front-matter `id`. |
| `content/chapters.json` | `[{ id, title, summary, game?, lessons: [lessonId] }]`. Every lesson is in exactly one chapter. |
| `content/glossary.json` | `[{ term, slug?, definition (md), see?: [slug], seeAlso?: lessonId }]` |
| `content/sources.json` | `[{ group, items: [{ id, title, author?, url?, note? }] }]` |
| `content/charts.json` | `{ [chartId]: { title, summary, howToRead (md), lessonId?, deckId? } }`; keys equal the chart registry |
| `content/decks.json` | `{ [deckId]: { title, summary, lessonId?, chartId?, order } }` |
| `content/decks/<deckId>.yaml` | A static deck: `[{ id, prompt, answer, explain, game?, hole?, board? }]` |
| `content/_sample-*` | Placeholders for a missing file. Leave them alone. |

Never put counts, odds, equities or chart cells in these files. They come from the engine, math and
chart registry. A figure quoted in prose is pinned by a test that recomputes it, or uses a
`{{num:id}}` token (registered in `src/content/numbers.ts`).

## A lesson

````markdown
---
id: pot-odds
title: Pot odds: is the call worth it?
chapter: holdem-basics
summary: Compare the price of a call with your chance to win.
minutes: 6
game: nlhe
---

You hold {{Ah Kh}} on {{Qh 7h 2c 9s}}. See [[Pot odds]].
````

`game` is optional: one of `nlhe`, `plo4`, `plo5`, `plo8`, `plo5-8`, or absent for a lesson that
covers several games. It is the default game of the lesson's scenes, charts and quizzes.

## Constructs

| Construct | Syntax | Notes |
| --- | --- | --- |
| Show the math | `:::math Title` ... `:::` | Collapsed by default. Title required. The lesson must read fine closed. |
| Tip | `:::tip` ... `:::` | Callout. |
| Practise | `:::practise` with `- [label](/route)` lines | 1 to 4 links; each route must be an app route; cards in a `/play` link must parse. |
| Inline cards | `{{As Kd}}` | Rank `23456789TJQKA`, suit `shdc`. Parsed with the engine's `parseCards`: bad or duplicate cards fail. Works in prose, tips, math boxes, quiz text, options, explanations and scene step text. |
| Glossary link | `[[term]]` or `[[term\|label]]` | The term (or slug) must exist in `glossary.json`. |
| Chart | ` ```chart ` YAML `{ id, game?, params?, highlight? }` | `id` is in the chart registry; `game` one of its games; `params` declared values only. |
| Deck | ` ```deck ` YAML `{ id, embed? }` | `id` is a generated or static deck; `embed` is 1 to 5 ungraded sample cards. |
| Scene | ` ```scene ` YAML | A `SceneConfig` (`docs/design/simulator.md` §6.1). Checked by `validateScene`. Money in cents, on the 5¢ chip unit. |
| Quiz | ` ```quiz ` YAML list | See below. |

Unknown directives (` ```math `, ` ```callout `, ` ```practise `, an unknown `:::name`) and unclosed
fences or containers are errors.

### Quizzes

```quiz
- id: optional-custom-id
  q: What do you have here?
  hand: { game: nlhe, hole: Ah 5c, board: Ad 9s 2c }
  options: ["A pair of aces", "Two pair", "Nothing"]
  answer: 0
  explain: "Your {{Ah}} matches the {{Ad}}."
```

- At least two distinct options; `answer` is a 0-based integer index; `explain` is required.
- The default id is `<lessonId>-q<n>` (1-based per lesson). Ids must be unique.
- `hand` draws the cards above the question. `hole` is optional (board-only questions); when
  given it has the game's hole-card count (2 for `nlhe`, 4 for `plo4` and `plo8`, 5 for `plo5` and
  `plo5-8`). `board` is three to five cards. No card may repeat. `game` defaults to the lesson's.
- Quote option strings that contain `:` or start with `{{`.

## How the app shows it

- **Chapters.** A chapter's optional `game` (`holdem`, `omaha`, `both`) drives the All / Hold'em /
  Omaha chips on Learn: a chapter with no `game`, or `both`, shows under every filter.
- **Deck blocks.** `embed: n` draws `n` sample cards that are not graded and not stored (a "Show
  answer" button reveals the answer); below them a "Practise: <deck> (n due)" link opens the study
  session for that deck. Without `embed` only the link shows.
- **Scenes** render in a lazy slot: the simulator loads when the scene scrolls near the screen,
  and the app saves step and scene completion from the simulator's events.
- **Charts** use the same renderer as `#/practice/charts/<id>`.

## Progress

All lessons are open. Completion, quiz results and scene progress are stored in `localStorage`
under `pokey:v1` and can be exported from Settings.

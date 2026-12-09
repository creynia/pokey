# WP0 notes: scaffold and contracts

What WP0 built, and every place it departs from the frozen text of simulator.md /
architecture.md beyond the decisions.md section 3 fixes (R1-R22) and import path fixes. Later
WPs read this before touching a contract.

## What exists

- A fork of holdumb's build, test, PWA and worker plumbing, renamed to pokey. Only cards, rng,
  money, job, fraction and the worker plumbing were copied into `src/sim/` (R22); everything
  UTH-specific was removed.
- Frozen contracts, with decisions.md section 3 applied: `src/sim/{engine,math,bots,charts,flash,scene,worker}/types.ts`,
  `src/sim/worker/protocol.ts`, `src/content/types.ts`, `src/app/settings.ts`, the `PersistedV1` shape in
  `src/app/storage.ts`.
- Stubs with the real signatures (bodies throw `TODO(<wp>)`), except where a real body was free:
  `games.ts` (GAMES, STAKES, buy-in, `snapToUnit`), `ids.ts` (hand record ids), the chart job, and a
  `sample-chart` / `sample-deck` pair in the registries.
- Every route of architecture 3.2 registered with a placeholder screen; tab bar
  Home / Learn / Practice (Charts | Flashcards) / Play / More.
- `_sample-*` placeholder content (chapters, glossary, sources, charts, decks, two lessons, one static
  deck). Specs and tests assert structure, never placeholder text.
- `docs/chips.md` (auto-play (v1.1), tournaments, rake setting, more).

## Deviations from the frozen text

| # | Where | Deviation | Why |
|---|---|---|---|
| 2 | `engine/types.ts` | Added `CHIP_UNIT = 5`, `PublicHandState = Omit<HandState, 'runout'>`, `HandRecordId`, `VerdictCode`, `PlayStats` (R1, R5, R9, R10). | Decisions. |
| 3 | `bots/types.ts` `PreflopTables.facingRaise` | Typed `Record<FacingRaiseSpot, RaiseResponse> & Record<string, RaiseResponse>` with `FacingRaiseSpot = 'bb-vs-btn' \| 'btn-vs-open'` and `RaiseResponse = { threeBet, call }`. `fourBet` and `callThreeBet` are kept. | R8 names the two spots; the index signature lets the bots WP add spots without a contract change. |
| 4 | `engine/job.ts` | `Progress` gains `partial?: unknown`; `worker/host.ts` forwards it and `EvClient.run` calls `onProgress(p, partial)`. | R6 (streamed partial `Advice`). |
| 5 | `scene/validate.ts` | A shape check only (id, version 1, game, 2..6 seats, one hero, steps is a list), not the strict walker of simulator 6.2. | The integration WP owns the walker; the compiler already calls `validateScene`, so the call site is final. |
| 6 | `content/compile.ts` | Scenes inherit the lesson's front-matter `game` when they declare none; quiz `hand.hole` is optional and game-aware (R21); `:::practise` is a container of `- [label](/route)` links checked against `PRACTISE_ROUTE_PATTERNS` (a plain copy of the app routes, kept equal by `tests/app/routes.test.ts`). | Curriculum.md syntax and R17. |
| 7 | `content/load.ts` | `_sample-*` files are used per file while the real one is missing; `_sample-*.md` lessons join only while `chapters.json` is missing, and `decks/_sample-*.yaml` only while `decks.json` is missing. | So the real content can land file by file without the build breaking. |
| 8 | `eslint.config.js` | Layers are generated per architecture 7.1 (engine, math, bots, charts, flash, scene, worker, ui, content, app, pwa). `src/sim/*/tables/**` is ignored (generated data). | Generated tables are large and not hand-written. |
| 9 | `src/pwa/sw.ts` | `cache.match(req, { ignoreSearch: true, ignoreVary: true })`. | Vite 8's preview server sends `Vary: Origin`; module scripts then missed the precache offline. |
| 10 | `scripts/finalize-single.mjs` | Single-file budgets are 800,000 B target and 1,100,000 B hard fail (architecture 6.4). | Spec. |
| 11 | `build/seo/site.ts` | `OTHER_APPS` (the "Know the Odds" cross-links) omits holdumb. | Left to the infra WP, which owns the sibling list and the og image. |
| 12 | Dropped from the fork | Visual (screenshot) CI job, workflow and config; `perf` spec; the update-toast and error-boundary e2e specs (the unit tests in `tests/app/screens.test.tsx` cover the boundary and toasts). | They were tied to the UTH table; the table does not exist yet. |
| 13 | `src/sim/ui/Simulator.tsx` | A placeholder section (`data-testid="simulator"`) that takes the frozen `SimulatorProps`. | The integration WP builds the table. |
| 14 | `app/test-hook.ts` | `window.__pokey.smoke()` runs a stub `equity` job (proves worker mode under `file://`). | The preview job is gone; the math WP keeps the hook and may swap the job. |
| 15 | `engine/types.ts` `PublicHandState` | Hidden **by type**, not by convention (R5, option a): `players: readonly Omit<PlayerState, 'hole'>[]`, plus `viewer: SeatIndex` and `viewerHole`; `runout` is omitted. `publicView(hand, viewer)` (engine stub) is the only producer. Showdown reveals live in the event log and `HandRecord`, never here. | A convention (`hole: []`) cannot be checked by the compiler. |
| 16 | `PersistedV1.play` / `PlayStats` | `play.rebuys` is folded into `PlayStats.rebuys`. | One place per counter (R9). |
| 17 | `Settings` | `animationSpeed` is `pacing` (normal / fast / instant); `bots` is `botPreset` + `bots[]` (R19). | Decisions. |
| 18 | `flash/types.ts` | `DeckGenerator.card(code, instance?)` and `SrsItem.box: Box` added. | Instanced cards and a typed box (R18). |
| 19 | `strip grep` | Narrowed in architecture 2.5 to `trips (bet\|side\|paytable\|pay)`, so `HandCategory` keeps `'trips'` byte-for-byte; `round-trips` no longer matters. | Review. |
| 20 | `bots/types.ts` | Verbatim from simulator 4.1 except R8: `facingRaise` replaces `threeBet` / `callOpen`; excluded from Prettier. | R8. |
| 21 | `engine/types.ts` `HandState` | Added `blindAmounts: { sb, bb }` and `chipUnit` (approved by main; `PublicHandState` inherits them). | `legalActions` needs the big blind and the unit from the hand alone. |
| 22 | `engine/betting.ts` | `legalActions`, `validateAction`, `presetTo`, `sizePresets` take a structural `BettingView` (satisfied by `HandState` and `PublicHandState`, never reads `hole` or `runout`). `potsOf` / `totalPot` take `PotPlayer`. | Bots and advice query the public view (R5). |
| 23 | `engine/table.ts` | `startHand(table, { forced? })` has an extra optional argument; it throws while a hand is in progress and syncs stacks from a completed `table.hand`; `dealHandState` rejects stacks off the 5¢ unit. | Scenes and replays need forced decks; R1. |
| 24 | `engine/betting.ts` `sizePresets` | Pot-limit offers `min / half / pot`; no-limit `min / third / half / two-thirds / pot / all-in`; an `all-in` label wins a dedup. | Spec 3.7 / 5.2, R3. |

## Branding

Name: pokey. Poker-felt purple theme colour `#3b1f4a` (manifest `theme_color` and `background_color`, SEO page `THEME`); the dark chrome (meta) and dark `--bg` are `#1a0f22`. Icons are a purple felt tile with the ace of spades and a 4-of-diamonds back card
(`scripts/gen-icons.mjs`, `assets/icon.svg`). Holdumb is navy and crappy is green, so the felt
colour keeps the apps distinct.

## Exit evidence

`npm run check`, `npm run build:all`, `PORT=4201 npm run test:e2e` and the strip grep are green at
the commit that adds this file.

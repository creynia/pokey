# pokey design decisions

**This file is authoritative.** Where it disagrees with `curriculum.md`, `simulator.md` or
`architecture.md`, this file wins. Those three docs are the design spikes; this file records the
user's answers, the orchestrator's calls, and how conflicts between the spikes were resolved.

## 1. User answers

| # | Topic | Decision |
|---|---|---|
| U1 | Name | **pokey**, repo `creynia/pokey`, served at https://creynia.com/pokey/ (Pages, source GitHub Actions; repo public). |
| U2 | Simulator | **6-max cash game vs bots**, No-Limit Hold'em and Pot-Limit Omaha. Equity vs the bots' likely ranges, pot odds, required equity and a tiered verdict are shown before you act. Hand-history replay. No tournaments in v1 (chip). |
| U3 | Games | `nlhe`, `plo4`, `plo5`, `plo8` (4-card Omaha Hi-Lo 8-or-better), `plo5-8` (5-card Hi-Lo, shown as "Big O"). All Omaha games pot-limit. |
| U4 | Merging | The orchestrator merges PRs (merge commit) after an Opus review and green CI on the latest head. |
| U5 | Lessons | Friendly, plain English, ~32 lessons (the curriculum has **35**, accepted) of 5–9 minutes, math in collapsible "Show the math" boxes. |
| U6 | Hi-Lo / PLO5 depth | One Hi-Lo chapter on 4-card Omaha-8 plus one Big O lesson; PLO5 gets its own short chapter. |
| U7 | Preflop charts | 6-max NLHE 100bb: an open-raise chart per position (UTG, HJ, CO, BTN, SB) plus facing-a-raise 3-bet / call / fold charts for BB and BTN. Labelled simplified teaching charts, not solver output. |
| U8 | Etiquette | One "Playing for real" lesson covering live card rooms and online play. |
| U9 | Stakes | **$0.50/$1 blinds, 100bb ($100) buy-in.** Wins over `architecture.md`'s `1/2`. |
| U10 | Rake | **None in v1.** Rake is explained in lessons only; no rake setting. |
| U11 | Bots | Five styles, ids **`rock`, `station`, `tag`, `lag`, `maniac`** (displayed Rock, Calling Station, TAG, LAG, Maniac). Default is a seeded mixed table; each seat can be set. `rock` wins over `architecture.md`'s `nit`. |
| U12 | Hero bankroll | **Fixed bankroll that can bust, manual rebuy.** The hero's stack carries over between hands (no auto top-up). Bots top up automatically. Bankroll is per game and persisted. |
| U13 | Pacing | Bots act ~600 ms apart; settings Normal 600 / Fast 150 / Instant 0 ms; tap to skip; **OS reduced motion forces Instant** (wins over `architecture.md`). |
| U14 | Advice confirm | Advice is always visible before you act. One tap acts; a second tap is required per `confirmOn`: **`all` / `costly` (costly+blunder, default) / `blunder` / `never`**. Lessons override. |
| U15 | Tabs | **Home · Learn · Practice · Play · More.** Practice has Charts and Flashcards sub-tabs. Home is a dashboard. |

## 2. Orchestrator calls

| # | Topic | Decision |
|---|---|---|
| O1 | Hand history | Last 50 hands in localStorage with replay and text export. |
| O2 | SEO, analytics, Lighthouse | As holdumb: build-time static pages + sitemap + llms.txt (infra WP, after content); cookieless GoatCounter only on creynia.com, never in the offline file; Lighthouse CI non-blocking at first. |
| O3 | Playwright | Pin **1.63.0** (matches the preinstalled chromium-1243; spinner pins the same). CI installs chromium per Playwright version as holdumb does; the `v1.63.0-noble` image is only for a future visual job. Playwright projects include a 360×640 phone. |
| O4 | TAG preflop | The `tag` bot's NLHE preflop ranges are exactly the curriculum's teaching charts (U7), so lessons and the table agree. Other styles are defined relative to them in `simulator.md`. |
| O5 | Autopilot | Multi-hand auto-play (simulator.md chunk F) is **not in v1**; chip. |
| O6 | Contracts | The five frozen contract files from `simulator.md` (`src/sim/engine/types.ts`, `src/sim/math/types.ts`, `src/sim/bots/types.ts`, `src/sim/scene/types.ts`, `src/sim/worker/protocol.ts`) are copied verbatim in WP0, with the fixes in §3. |

## 3. Conflicts resolved

Sources: the curriculum spike's open points, and the Opus design review (all numbers independently
re-derived; everything not listed below matched exactly).

### 3.1 Engine, money and contracts

| # | Topic | Decision |
|---|---|---|
| R1 | Chip unit | The chip unit is **5¢**. Every amount is a multiple of 5¢. Size presets (third, half, ⅔, pot …) are computed exactly and **snapped down** to the unit, never below the legal minimum and never above the legal maximum (then clamped to it). Scene amounts must be on the unit (the validator rejects others). |
| R2 | Odd chips | Hi-lo: the pot splits into halves; an odd unit goes to the **high** half. Within a half (or any split), odd units go one at a time to the winners in seat order starting left of the button. |
| R3 | `third` preset | Add `third` (⅓ pot) to `SizePreset`, `OptionKey.preset`, the NL advice candidates and the NL sizing chips. |
| R4 | Baseline line | `Advice` gains `baseline?: { option: OptionKey; source: 'chart' \| 'pot-odds' }`: the chart play preflop (NLHE charts / `ploPoints` guide) or the pot-odds play otherwise. The sheet shows "Baseline: X · Against this {style}: Y" only when they differ (lesson 32). |
| R5 | Public state | `BotView.hand` and `AdviceRequest.hand` use a **`PublicHandState`**: no `runout`, other players' `hole` is `[]` (hero's own hole cards visible to advice). The future board must not be reachable by type. |
| R6 | Worker protocol | Define `ChartRequest = { id: ChartId; game: GameId; params: Record<string, string> }`. Progress messages gain `partial?: unknown` for streamed advice. |
| R7 | Name clash | The flashcard code type is **`FlashCode`** (engine keeps `CardCode`). |
| R8 | Preflop tables | `PreflopTables` holds facing-a-raise tables **per spot** (`bb-vs-btn`, `btn-vs-open`, extensible), each with `threeBet` and `call` range strings. |
| R9 | Missing types | `PlayStats` (lifetime counters: hands, net, rebuys, bankroll resets), `Settings` and `HandRecordId` are defined in the frozen contracts by WP0 (simulator.md owns the shapes; architecture §4.6 the defaults). |
| R10 | Hand ids | A history id is `${seed}-${handNo}`; `#/play` accepts `&hand=<id>` to open a replay. |
| R11 | Persistence | `src/sim/**` never touches storage. Table and bankroll persistence lives in `src/app` (integration) through an injected storage. |
| R12 | Bankroll | Rebuy = a 100bb buy-in from the game's bankroll. **Busted** = bankroll below 20bb with the stack below the big blind; it offers **Reset bankroll**, which increments `PlayStats.resets`. |
| R13 | Rake | No rake line anywhere in v1 (remove "Rake paid" from curriculum §5.3). |

### 3.2 Strategy data

| # | Topic | Decision |
|---|---|---|
| R14 | Teaching charts = TAG | The **curriculum §5.4 range strings are canonical** and are the `tag` bot's NLHE tables (simulator §4.2's TAG row is superseded: UTG 238, HJ 322, CO 466, BTN 642, SB 502 combos; BB-vs-BTN 3-bet 78 / call 524; BTN-vs-open 3-bet 38 / call 112). Sizes: open 2.5bb (SB 3bb), 3-bet 3× in position, 4× out of position. TAG's PLO opens use `ploPoints`. Other styles derive from these as in simulator.md. |
| R15 | Chart data home | Range strings, `rangeText` and `ploPoints` live in **`src/sim/math/`** (pure data, readable by bots and charts). There is no `src/sim/strategy`. The 169-class equity is one table, `src/sim/math/tables/he169.ts`, which the `equity-169` chart reads. |
| R16 | PLO points rule | The "three connected" bonus applies to **any** connected triple in the hand (the literal reading). Shares are regenerated from code: PLO4 41,270 / 64,414 / 122,221 hands (15.24 / 23.79 / 45.15%), PLO5 471,284 / 703,452 / 1,108,960 (18.13 / 27.07 / 42.67%). The content WP re-pins these from the implemented `ploPoints`, not from the curriculum. |

### 3.3 App, routes and content

| # | Topic | Decision |
|---|---|---|
| R17 | Routes | `#/practice/charts/<chartId>`, `#/practice/cards/<deckId>`. Lessons link with architecture's `:::practise` container (the curriculum's fenced form is converted). Architecture examples and `lighthouserc` use the curriculum ids (`outs-odds-nlhe`, `outs-nlhe`). Keep the five `open-nlhe-*` chart ids (no `param.position`). `ChartDef.group` gains `bankroll` (for `rake-cost`, `variance`). |
| R18 | Flashcards | Leitner, 5 boxes, intervals **0/1/3/7/21 days**. Generated decks are scheduled per template (`FlashCode = <deck>/<template>`, a fresh instance each review). "Mastered" = box ≥ 4. Architecture §4.5 follows this. |
| R19 | Settings | Defaults: stakes `0.5/1`; bot ids per U11; `confirmOn` per U14 incl. `all`; reduced motion = Instant; bot seats are 1–5 (hero is seat 0); Home copy says $0.50/$1. |
| R20 | Scene semantics | A scene **deals hand 1 automatically** after applying `steps[0].deals` (no Deal action). `prelude` replays against that deal. A step's `script` replaces each seat's action queue. Steps that play to `complete` must allow call and fold. The button moves every hand, in scenes too; replaying a hand from another seat takes two scenes. |
| R21 | Lesson metadata | 35 lessons. Front-matter `game` is one `GameId` or absent (multi-game lessons omit it). Quiz `hand.hole` is optional (board-only questions). |
| R22 | WP0 copies | WP0 copies holdumb's `cards`, `rng`, `money`, `job` (plus fraction and worker plumbing per architecture). `deck.ts` and `log.ts` belong to the engine WP. |

### 3.4 Content corrections (content WPs apply these; curriculum.md is not edited)

| # | Where | Correction |
|---|---|---|
| C1 | curriculum ~2091, ~2105 | AA vs KK is **about 4.8 to 1** (82.64%), not 4.5 or 4 to 1. |
| C2 | curriculum ~221 | The corrected rule of 4 is within **1.2 points** (max gap 1.16 at 14 outs). Holds for Hold'em (47 unseen cards) only; with 45 (PLO4) or 44 (PLO5) unseen the error is larger, so Omaha copy and the outs chart state per-game bounds. |
| C3 | curriculum ~152–160, ~2582, ~2952, `hand-rankings` chart | Use simulator §2.9's **exact** Omaha frequencies, not the simulated ones. PLO4: straight 11.28, flush 6.73, trips 8.78, two pair 36.84, pair 26.46, high card 2.99 (%). PLO5: straight 15.25, trips 9.66, two pair 37.61, pair 16.67. |
| C4 | curriculum ~191, ~4002 | With "no straight yet" (flush flops **allowed**), JTs open-ender / gutshot counts are **1904/19600 (9.71%)** and **3296/19600 (16.82%)**; excluding flush flops gives 1881 and 3258. Lessons use 1904/3296 (pinned in `tests/content/lessons-a.test.ts`). *(Corrected: an earlier version of this row had the two pairs swapped.)* |
| C5 | l12-s1, §8 ~3868 | Ah 6h vs scripted Ks Qd has **12 outs**: 3/11 = 27.3%, EV(call) −1.00bb, tier `small` (not ~20% / −2.3bb costly). |
| C6 | l29-s1 | The 350¢ pot splits 175/175 at a 5¢ unit (R1); quarters per R2. Recompute the copy. |
| C7 | l10-s1, l18-s1, l21-s1, l03, l08, l18, l19, l28, l32 | Amounts off the 5¢ unit or relying on unsnapped presets are fixed to on-unit values; copy quotes the snapped amounts. |
| C8 | l01, l08, l19, l28 | Fix the scene dead ends (finish/river steps allow call and fold). Copy in l01, l07, l18, l28 must not assert unscripted bot actions; script them. |

### 3.5 Contract changes made during implementation (approved by main)

| # | Contract | Change | Why |
|---|---|---|---|
| K1 | `engine/types.ts` `HandState` | Adds `blindAmounts: { sb, bb }` and `chipUnit`; `PublicHandState` inherits them. | `legalActions` needs the big blind and unit from the hand alone. |
| K2 | `engine/betting.ts` | `legalActions`, `validateAction`, `presetTo`, `sizePresets` take a structural `BettingView` (`HandState` or `PublicHandState`; never reads `hole` or `runout`). `potsOf` / `totalPot` take `PotPlayer`. | Bots and advice query the public view (R5). |
| K3 | `engine/table.ts` `startHand(table, { forced? })` | Optional forced deck; throws mid-hand; settles a completed `table.hand` into stacks. Callers that change stacks between hands (top-up, rebuy) must start from a table without the settled hand. | Scenes and replays need forced decks (R1); top-ups must survive the next deal. |
| K4 | `engine/betting.ts` `sizePresets` | Pot-limit `min / half / pot`; no-limit `min / third / half / two-thirds / pot / all-in`. | §3.7 / §5.2, R3. |
| K5 | `math` `seatPosition(pub, seat)` | One position helper, used by bots (`positionsOf`) and the advice baseline. | Bots and advice must agree on positions. |
| K6 | `math` `EquityResult` | No compatible sample returns `se = Infinity, n = 0`: equity is unknown, options are provisional. | Never report a certain 0% from an empty sample. |
| K7 | `sim/ui` components | `SizingControls` takes `presets: PresetTarget[]`; `SeatView` adds `lowName`, `wonLabel`, `highlighted`; `TableFrame` adds `steps`; `Toasts` adds `inline`; `SessionPanel` adds `startBankroll`; helpers `needsConfirm`, `adviceRequestFor`, `winnersText`. | Table-UI review and integration. |
| K8 | `app/store.ts` | `readTable`, `writeTable`, `writeHistory`, `heroStackCents(game)`, `discardTable()` (credits the table's chips back before clearing). Bankroll is flushed before the table is saved. | A crash can lose chips but never duplicate them. |

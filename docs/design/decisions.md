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
| U5 | Lessons | Friendly, plain English, ~32 lessons of 5–9 minutes, math in collapsible "Show the math" boxes. |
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
| O3 | Playwright | Pin **1.63.0** (matches the preinstalled chromium-1243; spinner pins the same). CI image `mcr.microsoft.com/playwright:v1.63.0-noble`. |
| O4 | TAG preflop | The `tag` bot's NLHE preflop ranges are exactly the curriculum's teaching charts (U7), so lessons and the table agree. Other styles are defined relative to them in `simulator.md`. |
| O5 | Autopilot | Multi-hand auto-play (simulator.md chunk F) is **not in v1**; chip. |
| O6 | Contracts | The five frozen contract files from `simulator.md` (`src/sim/engine/types.ts`, `src/sim/math/types.ts`, `src/sim/bots/types.ts`, `src/sim/scene/types.ts`, `src/sim/worker/protocol.ts`) are copied verbatim in WP0, with the fixes in §3. |

## 3. Conflicts resolved

| # | Topic | Decision |
|---|---|---|
| R1 | NL size presets | No-limit bet sizing gets a **`third`** preset (1/3 pot) alongside the simulator's others; it is part of the frozen contract. The c-bet lesson uses it. |
| R2 | Baseline line | The advice sheet shows a second line, **"Baseline"**, computed against the `tag` range model for the same seat(s), next to "Against this player" (the seat's actual style). Same advice job, range model swapped; no extra UI elsewhere. Lesson 32 relies on it. |
| R3 | Scene start | A scene's first hand starts **already dealt** (blinds posted, hole cards shown); there is no Deal action in scenes. |
| R4 | Button movement | The button moves every hand, in scenes too. A lesson that replays a hand from another seat uses two scenes. |

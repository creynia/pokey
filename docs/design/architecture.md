# pokey: App & Repo Architecture

Status: design spike, ready for reconciliation into `decisions.md`.
Companion docs: `docs/design/curriculum.md` (lessons, charts copy, flashcard decks, exact numbers)
and `docs/design/simulator.md` (engine, equity, bots, table UI, `SceneConfig`, frozen types).

**What this doc owns:** the boundaries between modules, the app shell and its routes, the content
pipeline, the equity transport (the Web Worker plumbing, not the maths inside it), tooling, CI,
delivery, the fork plan from holdumb and the work-package plan. The simulator doc owns everything
inside `src/sim/{engine,math,bots,scene,ui}` (types, payloads, algorithms). The curriculum doc owns
what the lessons, charts and decks say. If this doc and simulator.md disagree about something
inside those directories, simulator.md wins. `decisions.md` beats both.

**The constraint behind most choices:** the user has only an Android phone. Nothing in the build,
deploy or use path may need a computer. The app must work fully offline, and the offline HTML file
must stay small enough to open quickly on a mid-range phone.

**Reference implementation:** holdumb (`/home/user/holdumb`, https://creynia.com/holdumb/, about
120 PRs, MIT, same owner). Unless a section says otherwise, a holdumb file is copied and renamed
(`holdumb` → `pokey`, `__holdumb` → `__pokey`, `holdumb:v1` → `pokey:v1`). §2 is the file-by-file
fork plan.

Scratch evidence: `/tmp/claude-0/s/738522005153/scratchpad/arch/hd`, an export of holdumb `HEAD`
(6735319) with `npm ci`, `build:all` and e2e runs (see §1.2 and §5.4).

---

## 1. Stack

### 1.1 Toolchain (holdumb's, with one change)

Versions are the ones `npm ci` resolved from holdumb's lockfile on 2026-12-09. WP0 copies holdumb's
`package.json` dependency block, changes only the Playwright pins (§1.2), and runs `npm install`
once to regenerate the lockfile under the new name.

| Concern | Choice | Version |
| --- | --- | --- |
| Runtime | Node 22 (`.nvmrc` = `22`, `engines.node >=22.12`) | 22.23.5 in this session |
| Bundler | Vite | `vite@^8.3.4` |
| UI | Preact and hooks. No router library, state library or CSS framework | `preact@^10.29.8`, **the only runtime dependency** |
| JSX plugin | `@preact/preset-vite` | `^2.10.6` |
| Single file | `vite-plugin-singlefile` | `^2.3.3` |
| Language | TypeScript, `strict`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, `noUnusedLocals/Parameters` | `typescript@~6.0.3` (typescript-eslint peer range) |
| Build-time content | `marked` + `yaml` (dev only, never shipped) | `^18.1.1`, `^2.9.1` |
| Unit tests | Vitest, two projects: `node` and `dom` (`happy-dom`) | `vitest@^5.0.4`, `happy-dom@^21.0.1` |
| Component tests | `@testing-library/preact` | `^3.2.4` |
| E2E | Playwright, Chromium only, **exact pin** | **`@playwright/test@1.63.0`** + `overrides.playwright-core: 1.63.0` |
| A11y | `@axe-core/playwright` | `^4.14.0` |
| Lint | ESLint 10 flat config + `typescript-eslint` `recommendedTypeChecked` + `eslint-config-prettier` + `globals` | `eslint@^10`, `typescript-eslint@^8.71.2`, `@eslint/js@^10` |
| Format | Prettier `{ "singleQuote": true, "printWidth": 100 }` | `prettier@^3` |
| Node types | `@types/node@^22` (tests and build scripts) | |

Nothing else is added: no router, state or chart library, no zod, no Workbox, no Comlink, no
tsx/ts-node. Charts are HTML tables and hand-drawn SVG.

### 1.2 Playwright pin: 1.63.0, not 1.56.1 (verified)

The playbook and holdumb pin Playwright 1.56.1, which expects `chromium-1194`. **This session's
`/opt/pw-browsers` holds `chromium-1243`**, and with 1.56.1 every e2e test fails to launch a browser.
I checked this in the scratch copy: holdumb's `smoke.spec.ts` failed 3 of 3 on 1.56.1. Then I read
`playwright-core@{1.63,1.64,1.65}/browsers.json` (revisions 1243, 1248, 1254), switched the copy to
1.63.0, and `smoke.spec.ts` and `single-file.spec.ts` passed with
`PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers`. spinner already pins 1.63.0.

So pokey pins **1.63.0** everywhere: `devDependencies`, `overrides`, the CI image
`mcr.microsoft.com/playwright:v1.63.0-noble` (if the visual job is ever added) and
`tests/build/playwright-pins.test.ts`, which checks that these places agree. Install with
`PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm ci`. Run with `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers`.
If a later session's browsers move again, one PR bumps all the pins together (holdumb's
CONTRIBUTING "Playwright version" section).

### 1.3 What changes from holdumb

| Area | holdumb | pokey | Why |
| --- | --- | --- | --- |
| Games | One (UTH) | Five variants: `nlhe`, `plo4`, `plo5`, `plo8`, `plo5-8` (placeholder ids; simulator.md owns `GameId`) | U3 |
| Sim layers | engine, math, strategy, scene, worker, ui | engine, math (equity), **bots**, **charts**, **flash**, scene, worker, ui | Bots, chart data and flashcard generators are pure and testable in node (§7.1) |
| Worker | One EV worker, `preview` + `simulate` jobs | Same client and transports. Jobs: `equity`, `advice`, `chart` (and `simulate` if simulator.md wants it) | Multiway equity against ranges is Monte Carlo heavy, especially PLO5 |
| Precomputed tables | One preflop table | `src/sim/math/tables/*` (simulator.md) and `src/sim/charts/tables/*` (preflop matchups, PLO class equities, labelled "simulated, n = …") | Charts must open instantly on a phone |
| Tabs | Learn · Play · Drill · More | **Home · Learn · Practice · Play · More** (user answer Q1); Practice = Charts \| Flashcards sub-tabs; Home is a dashboard | User choice |
| Drill + review | Drill trainer with answer-clock Leitner | **Flashcards** with day-based Leitner SRS (§4.5). Drill is dropped | Brief item 3 |
| Storage | `holdumb:v1` | `pokey:v1` (progress, settings, SRS) + `pokey:history:v1` (hand history ring buffer) | History is large and churns, so it gets its own key |
| Content | lessons, bets, hands, strategy, drill, skills, sources | lessons, glossary, sources, **charts.json** (copy per chart), **decks.json** (copy per deck) + `decks/*.yaml` static decks | §5 |
| Lesson blocks | math, tip, scene, quiz, chart, progressive, practise | math, tip, scene, quiz (with `hand.game`), **chart** (any chart id), **deck** (link or embed), practise | §5.2 |
| SEO pages | learn, strategy, house-edge, bets, glossary | learn, **charts** (each chart as a real HTML table), glossary | Charts are the best search landing pages |
| Theme colour | navy `#0b2e4a` | aubergine `#2e1a47` (table-ui may refine) | Tells the installed apps apart |
| Visual regression job | Yes (baselines in repo, 6 MB) | **Dropped in v1** (chip; add after the UI settles) | Saves churn while the UI is young |

---

## 2. Fork plan (holdumb → pokey)

**Rule:** WP0 forks holdumb, strips everything UTH-specific and leaves a tree that builds green with
pokey branding, placeholder screens and contract stubs. Every later WP starts from that tree.

How to fork (WP0, in its worktree):

```sh
git -C /home/user/holdumb archive HEAD | tar -x -C /tmp/.../hd   # clean export, no node_modules
# copy the files marked V and A below into the pokey worktree, then:
grep -rl holdumb . --exclude-dir=node_modules | xargs sed -i 's/holdumb/pokey/g'
```

Then fix every remaining "Ultimate", "UTH", "Ante", "Blind", "Trips", "Drill", "D4"/"I0xx"
reference that the grep in §2.5 finds.

Legend: **V** = copy verbatim (rename only), **A** = copy and adapt, **R** = reference only (the
named WP copies it as a starting point later, not WP0), **D** = drop.

### 2.1 Repo root and tooling

| Path | Plan | Notes |
| --- | --- | --- |
| `.editorconfig`, `.gitattributes`, `.nvmrc`, `LICENSE` | already in pokey | |
| `.prettierrc.json` | V | |
| `.prettierignore` | A | Ignore `src/sim/*/tables`, the frozen type files (§9.2), `content`, `docs` |
| `.gitignore` | already in pokey | Drop the `visual-report.json` line |
| `package.json` | A | name `pokey`. Scripts in §8.1 (drop `test:visual*`). Playwright 1.63.0 (§1.2) |
| `tsconfig.json`, `tsconfig.node.json` | A | Node project includes the pure sim layers + `build/**` + `src/content/**` |
| `tsconfig.app.json` | A | Same `paths` (`#ev-worker`, `#screens`, `#content`) |
| `vite.config.ts` | A | Same structure. Plugins `holdumb-*` → `pokey-*`. Keep the `sim-*` chunk naming |
| `vitest.config.ts` | V | Add `src/sim/ui/**` and `tests/app/**` to `domGlobs` (already there) |
| `playwright.config.ts` | A | Projects `mobile` 390×844, `phone-landscape` 844×390, `narrow` 360×740, `landscape-small` 667×375, `desktop`. Spec regexes renamed (`play|lessons|cards|charts|layout|tabs`) |
| `playwright.visual.config.ts` | D | Chip "visual baselines" |
| `eslint.config.js` | A | Same generator. `SIM_LAYERS`/`ALLOWED` per §7.1 |
| `lighthouserc.json` | A | URLs `#/`, `#/play`, `#/practice/charts/outs-to-odds`, `#/learn/<first lesson>` |
| `index.html` | A | Title `pokey`, description, theme colours, inline SVG favicon (two cards, aubergine) |
| `README.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md` | A (infra) | WP0 writes only a "work in progress" README line. Infra writes the real ones |

### 2.2 `build/`, `scripts/`, `public/`, `assets/`

| Path | Plan | Notes |
| --- | --- | --- |
| `build/vite-plugin-content.ts` | V | |
| `build/vite-plugin-sw.ts` | V | Excludes `pokey.html` and the SEO paths from the precache |
| `build/vite-plugin-seo.ts` | V | |
| `build/seo/site.ts` | A | `APP='pokey'`, `GAME="Texas Hold'em and Omaha"`, `THEME`, `OTHER_APPS` + holdumb, `STATIC_DIRS=['learn/','charts/','glossary/']` |
| `build/seo/pages.ts` | A (infra) | Keep the shell, lesson pages, glossary, sitemap, llms. Drop strategy, house-edge, bets. Add `charts/` and `charts/<id>/` rendered from the chart registry. WP0 trims it to lessons + glossary so it builds |
| `build/seo/numbers.ts` | D | UTH numbers. Infra may recreate it for `{{num:…}}` tokens if curriculum uses them |
| `scripts/finalize-single.mjs` | A | `pokey.html`, budgets from §6.4 |
| `scripts/gen-icons.mjs` | A | Same zero-dep PNG writer. Art: two fanned cards (an A and a 4 for "Hold'em and Omaha") on aubergine, gold ring. `assets/icon.svg` matches it |
| `scripts/indexnow.mjs` | V | Same key `a02c23620b24433ba3470d53547479ec` (the landing site hosts it) |
| `scripts/lhci-summary.mjs` | V | |
| `scripts/visual-summary.mjs` | D | |
| `public/manifest.webmanifest` | A | §6.2 |
| `public/icon.svg`, `assets/icon.svg` | A | New art |

### 2.3 `src/` (app, content, pwa)

| Path | Plan | Notes |
| --- | --- | --- |
| `src/main.tsx` | V | |
| `src/env.d.ts` | A | `window.__pokey` test hook type; `virtual:content`; `__SINGLE_FILE__`, `__APP_VERSION__`, `__BUILD_SHA__` |
| `src/pwa/{sw,register,install}.ts`, `UpdateToast.tsx` | V | `PREFIX = 'pokey-'` |
| `src/app/router.ts`, `lazy.tsx`, `theme.ts`, `update.ts`, `persist.ts`, `announcer.tsx`, `analytics.ts`, `content-eager.ts`, `content-none.ts` | V | |
| `src/app/context.tsx`, `App.tsx` | A | Same providers; route-name titles "Charts · pokey" |
| `src/app/routes.tsx` | A | Every route in §3, placeholders where the screen comes later |
| `src/app/screens-lazy.tsx`, `screens-static.ts` | A | Every screen in §3 registered in WP0 (placeholders), so later WPs never edit them |
| `src/app/store.ts` | A | Strip drill/showdown/outs actions; add flash and history slots (§4.4) |
| `src/app/storage.ts` | A | Keep `createStorage`, `MemoryStorage`, sanitizers, export/import. New `PersistedV1` (§4.4) |
| `src/app/settings.ts`, `settingValues.ts` | A | §4.6 |
| `src/app/evClient.ts`, `test-hook.ts` | A | `smoke()` runs one tiny `equity` job (river, heads-up) instead of a UTH preview |
| `src/app/review.ts` | R → study | Its Leitner functions are the model for `src/sim/flash/srs.ts`, rewritten on a day clock |
| `src/app/{bets,wagers,drillCategories,skills}.ts`, `screens/handLabels.ts` | D | UTH |
| `src/app/components/{Shell,Link,Html,ErrorBoundary,InstallButton,OfflineLink,ProgressRing,Quiz,SourceEntry,TierBadge,Cards,LessonScene,ChartBlock}.tsx` | V/A | Shell: tabs per §3.1. Quiz: `hand` gets `game`. ChartBlock renders any chart id |
| `src/app/components/{TableOptions,ProgressiveBlock}.tsx`, `progressive.css` | D | TableOptions comes back in table-ui as the advice/confirm quick row |
| `src/app/screens/{NotFound,Glossary,Sources,Lesson}.tsx` | V | |
| `src/app/screens/{Home,Learn,More,About,Settings,Play}.tsx` | A | Learn without "skills". Settings per §4.6. Play is a placeholder until integration |
| `src/app/screens/{Drill,DrillOuts,DrillRoute,DrillShowdown,Strategy,Bets,Hands}.tsx` | D | Hands becomes the `hand-rankings` chart |
| `src/app/styles/tokens.css` | A | Keep the light/dark structure and the suit and 4-colour tokens. Drop the wager tiers; keep the decision tiers (renamed by simulator.md). Felt → aubergine |
| `src/app/styles/app.css` | A | Keep the shell, tab bar, lesson, quiz, glossary, sources, toast, skip link, large-text and landscape rules. Drop the Drill, Strategy, Bets, Trips, Six Card and showdown sections (about 450 of 1,388 lines) |
| `src/content/{compile,load,cards,types}.ts` | A | §5. Drop progressive and UTH chart views; add `deck` and the new `chart` schema |
| `src/content/numbers.ts`, `progressive.ts` | A/D | Keep the `{{num:id}}` mechanism with an empty registry (content can pin exact numbers to the math later) |

### 2.4 `src/sim/**` (all UTH; dropped, some kept as reference)

WP0 deletes all of `src/sim/**` and writes the new layer stubs (§9.1). These holdumb files are good
starting points for the WP that owns the layer:

| holdumb file | Plan | For |
| --- | --- | --- |
| `engine/{cards,deck,rng,money,log,job}.ts` + tests | **A in WP0** | `parseCards`, card codes, seeded RNG, `Job`/`Progress`. The content compiler and URL parser need `parseCards` on day one |
| `engine/evaluator.ts` + `evaluator.test.ts` | R → engine | 7-card high evaluator with exhaustive category counts. Omaha "exactly two" and 8-or-better low are new |
| `math/fraction.ts` + test | R → math | bigint fractions |
| `worker/{protocol,client,runner,transport-*,ev.worker,host,index}.ts` + tests | **A in WP0** | Same transport trick (inline IIFE for `file://`). Job kinds per simulator.md |
| `ui/{Card,ChipStack,TierBadge,Toasts,announcer,animation,sound}.tsx/ts`, `ui/layouts/*`, `ui/evsheet/useSheetFocus.ts`, `ui/hooks/useShortcuts.ts` | R → table-ui | Card SVG, chips, focus handling, landscape rail |
| `ui/HandHistory.tsx`, `ui/MoveLog.tsx` | R → table-ui | Hand-history list UI |
| `scene/{runner,validate,gate,driver}.ts` | R → integration | Step runner and `completeWhen` |
| everything else | D | |

### 2.5 `tests/`, `.github/`, `docs/`

| Path | Plan | Notes |
| --- | --- | --- |
| `tests/app/{router,routes,storage,store,analytics,pwa,install,theme-color,theme-color-html,test-hook,persist}.test.ts*` | A | Drop drill, showdown, skills, review, settings-confirm (comes back with the new settings) |
| `tests/build/{case-clash,icons,layering,playwright-pins,seo,single-file,split,static-viewport,sw,bundle-size}.test.ts` | A | Layering test covers the new layers. Pins test expects 1.63.0 and no visual image. Budgets §6.4 |
| `tests/content/{compile,content}.test.ts` | A | |
| `tests/content/{lessons-a,b,c,edge-rounding,numbers}.test.ts` | D | Content WPs write new ones |
| `tests/fixtures/content/**` | A | `_sample-*` fixtures for the new formats |
| `tests/gen/**` | D | math/study add generators |
| `tests/sim/lessons.test.ts` | D | integration rewrites it |
| `tests/visual/**` | D | |
| `tests/e2e/{smoke,a11y,axe,tabs,skip-link,tap-targets,update-toast,offline,single-file,error-boundary,code-split,touch-behavior,layout}.spec.ts` | A | Assert structure, not text. Keep the ones that pass against placeholders in WP0; the rest move to integration |
| other `tests/e2e/*` | D | UTH table |
| `.github/workflows/{ci,pages,release}.yml` | A | §8.2. Drop the `visual` job |
| `.github/workflows/visual-baselines.yml` | D | |
| `.github/{dependabot.yml,pull_request_template.md,ISSUE_TEMPLATE/*}` | V | Issue template `lesson_idea` → "lesson or chart idea" |
| `docs/analytics.md` | A | §6.7 |
| `docs/authoring.md` | A (app) | New formats |
| `docs/chips.md` | new (orchestrator) | |
| `docs/design/*`, `docs/screenshots/*` | D | pokey's own |
| `content/**` | D | `_sample-*` placeholders only (§5.5) |

**WP0 strip check:** `grep -rniE "holdumb|ultimate|\buth\b|trips (bet|side|paytable|pay)|six.?card|\bante\b|\bblind paytable|drill" --exclude-dir={node_modules,dist,dist-single,.git} .`
returns nothing outside `docs/design/` and comments that credit holdumb.

---

## 3. Routes and screens

### 3.1 Tab bar (user answer Q1 = c)

**Home · Learn · Practice · Play · More**: a bottom bar on phones, a top nav at ≥ 768 px. Each tab
is 72 px wide at 360 px, with an icon and a label, so the 44 px rule holds. The brand ("pokey") in
the top bar also leads to Home.

| Tab | Icon (text glyph, `︎`) | Active for |
| --- | --- | --- |
| Home | ⌂ | `/` |
| Learn | ♠ | `/learn*` |
| Practice | ▦ | `/practice*` (charts and flashcards) |
| Play | ♣ | `/play*` |
| More | ≡ | `/more`, `/glossary`, `/settings`, `/sources`, `/about` |

**Practice** is a hub with two sub-tabs, **Charts | Flashcards**: a segmented control (two 44 px
buttons, `role="tablist"`) at the top of `#/practice/charts*` and `#/practice/cards*`. `#/practice`
redirects to whichever sub-tab was used last (stored in `settings.practiceTab`, default `cards`
when cards are due, else `charts`). Detail screens (one chart, a deck, a study session) keep the
segmented control so the user can switch, except the study session itself. It shows a "✕ End"
button instead and leaves the whole height to the card.

**Home is a dashboard** (top to bottom, one column, every item a 44 px+ card):
1. **Game picker**: a segmented row Hold'em · PLO · PLO5 · Hi-Lo (Hi-Lo opens a two-choice sheet,
   PLO8 or Big O). It writes `settings.game`, which drives Play, the default chart game and
   the deck filter. Learn stays unfiltered.
2. **Continue learning**: the next unfinished lesson, its chapter and minutes, a progress ring.
3. **Cards due today**: "12 due · 5 new" → `#/practice/cards/study`. Shows the streak. When nothing
   is due it says "All caught up" and offers a deck.
4. **Quick play**: "Play a hand: PLO · $1/$2 · bankroll $187.50" → `#/play`. If the hero has busted
   it reads "Rebuy to play".
5. **Charts shortcut**: the two most recently opened charts, then "All charts".
6. Footer: Install app, Download offline copy (when applicable), last hand result → history.

### 3.2 Routes (`src/app/routes.tsx`, hash based)

Card notation in URLs and content: rank `23456789TJQKA` + suit `shdc`, no spaces in URLs
(`AsKd`), spaces in content (`As Kd`). The engine's `parseCards` is the only parser.
`game` is a `GameId`.

| Hash | Screen | Owner | Contents |
| --- | --- | --- | --- |
| `#/` | Home | app | Dashboard (§3.1): game picker, continue lesson, cards due, quick play, recent charts |
| `#/practice` | Practice hub | study | Redirects to the last sub-tab (Charts or Flashcards) |
| `#/learn` | Lesson list | app | Chapters in order (curriculum.md). A game filter chip row (All · Hold'em · Omaha) when chapters carry `game`. Status: done / in progress / new. All lessons open |
| `#/learn/:lessonId` | Lesson | app | Prose, `:::math` (collapsible "Show the math"), `:::tip`, inline cards, scenes, charts, deck blocks, quizzes, Prev / Next, Mark complete |
| `#/practice/charts` | Chart index (Practice › Charts) | study | Charts grouped (Odds · Preflop · Omaha · Hi-Lo), each with a one-line summary and the games it covers. Query `?game=` filters |
| `#/practice/charts/:chartId` | Chart | study | Title, "How to read it" (from `charts.json`), the table or 13×13 grid, an "Exact" or "Simulated, n = …" badge on every table, game and parameter selectors (position for the per-position preflop charts, players), links to the lesson and the matching deck. `?game=`, `?highlight=AKs`, `?param.position=BTN` deep-link |
| `#/practice/cards` | Deck list (Practice › Flashcards) | study | "Study all due (n)", then decks grouped by game, each with due / new / learned counts and a progress ring. Per-deck switch to include it in "all due" |
| `#/practice/cards/:deckId` | Deck detail | study | Summary, Leitner box histogram (1–5), "Study now", new cards per day (0–50), reset deck, lesson link |
| `#/practice/cards/study` | Study session | study | `?deck=<id>` (one deck) or none (all due). One card at a time (§4.5). Session summary at the end |
| `#/play` | Table | integration (placeholder: app) | 6-max simulator. Query (tests and deep links): `?game=`, `?seed=`, `?stakes=`, `?bots=tag,lag,…`, `?hole=AsKd`, `?board=QhJh2c`, `?speed=instant`. If the hero's bankroll can't cover the minimum buy-in, the table shows a "Busted: Rebuy" sheet (manual, counted in `play.rebuys`) |
| `#/play/history` | Hand history list | integration | The last 50 hands (localStorage, user answer): game, position, hole cards, result in bb, "your biggest mistake" tier badge. "Export as text" for one hand or all 50: a plain-text history in the common "PokerStars-like" layout (copy button + `.txt` download) |
| `#/play/history/:handId` | Hand replay | integration | Step through streets and actions; at each of your decisions show the advice as it was then (equity, pot odds, required equity, verdict, better option); "Play this spot again" (→ `#/play?seed=…&hand=…`) |
| `#/glossary` | Glossary | app | Search, `?term=slug` anchors |
| `#/settings` | Settings | app | §4.6 |
| `#/sources` | Sources | app | From `content/sources.json` |
| `#/about` | About | app | Version, build sha, license, education-only disclaimer, help lines, "Know the Odds" links |
| `#/more` | More | app | Glossary, Hand history, Settings, Sources, About, Install, offline copy |
| anything else | Not found | app | Link home |

In `ROUTES`, `/practice/cards/study` goes before `/practice/cards/:deckId`, because the router
returns the first match.

There is no separate Hand-rankings screen: it is the `hand-rankings` chart, linked from the table
("Hand rankings" in the table menu) and from More.

### 3.3 Lesson ↔ simulator

As in holdumb: the scene runner lives in `src/sim/scene`. The app's `LessonScene` renders
`<Simulator scene onEvent settings>` lazily (IntersectionObserver) and saves progress from
`step-completed` / `scene-completed` events. Names follow simulator.md.

### 3.4 Lesson ↔ charts ↔ cards

A chart block in a lesson and the `#/practice/charts/:id` screen use the same `ChartView` component and
registry. A `deck` block shows a "Practise: <deck title> (n due)" card that opens
`#/practice/cards/study?deck=<id>`, or embeds `count` sample cards that are not graded and not stored.

---

## 4. App state

### 4.1 Store

holdumb's `Store` (one observable object, `useStore(selector)` hook, debounced save of 300 ms,
`persistent` flag driving the "progress won't be saved in this copy" banner) is copied. Watch for
holdumb's store bug where Preact skips re-rendering identical `children` (playbook §9): keep its
fixed version.

### 4.2 Keys

| Key | Holds | Size |
| --- | --- | --- |
| `pokey:v1` | `PersistedV1` (§4.4) | Usually < 100 kB |
| `pokey:history:v1` | `HandRecord[]`, newest first, max 50 (simulator.md owns `HandRecord`) | ≈ 1–2 kB per hand |
| `pokey:table:v1` | Opaque table snapshot owned by `sim/ui` (seats, stacks in cents, RNG state), so a reload resumes the session | small |

All three go through `createStorage()`: probe, then in-memory fallback. `load()` validates,
migrates by `version`, drops unknown keys and **never throws**.

### 4.3 Export / import

Settings → "Export progress" makes a base64 JSON code (prefix `pokey1:`) of `pokey:v1`, with
history included only if "Include hand history" is ticked. "Import" validates it through the same
sanitizer, shows a summary ("23 lessons, 410 cards, settings"), and replaces the data after a
confirm. "Reset everything" sits behind a confirm. A copy button and a file download (`.txt`) are
both offered, because the single file under `file://` can't always use the clipboard.

### 4.4 Persisted shape (stub in WP0, `src/app/storage.ts`)

```ts
export const STORAGE_KEY = 'pokey:v1';
export const EXPORT_PREFIX = 'pokey1:';

export interface PersistedV1 {
  version: 1;
  lessons: Record<LessonId, LessonProgress>; // holdumb's shape (quizzes incl. firstTry, scenes)
  settings: Settings;                        // §4.6
  flash: FlashState;                         // type from src/sim/flash/types.ts (§4.5)
  play: {
    /**
     * The hero's fixed bankroll per game, in cents (user answer: it can bust; rebuy is manual).
     * Chips at the table come out of it at buy-in and go back when the hero leaves. The default
     * start and the rebuy amount come from simulator.md. Persisted, and it survives reloads.
     */
    bankrollCents: Partial<Record<GameId, number>>;
    /** Manual rebuys per game (shown in stats, so a bust is never hidden). */
    rebuys: Partial<Record<GameId, number>>;
    /** Lifetime counters per game: hands, won/lost in cents, VPIP, PFR, verdict tier counts. */
    stats: Partial<Record<GameId, PlayStats>>; // PlayStats owned by simulator.md
  };
}
```

### 4.5 Flashcards: contract and SRS (study WP; types frozen in WP0)

**Cards are generated from codes.** A deck is either *generated* (a pure generator in
`src/sim/flash/decks/<id>.ts` turns a short code like `win:plo4:AsKsQd2c|...` into a card through
the engine and math) or *static* (`content/decks/<id>.yaml`, compiled at build time). Storage holds
only codes and Leitner state, so a deck can grow or be fixed without migrating data, and every
answer is computed by the same evaluator the table uses (playbook §7, one source of truth).

```ts
// src/sim/flash/types.ts (frozen after WP0; deck ids come from curriculum.md)
export type DeckId = string;
export type CardCode = string; // stable, deterministic; generator(code) always yields the same card

export type FlashPrompt = {
  text: string;                 // plain text with {{As Kd}} inline-card tokens
  game?: GameId;
  hole?: string[];              // one or more hands, e.g. ['As Ks Qd 2c', 'Jh Th 9s 8s']
  board?: string;
  position?: string;            // preflop decks: 'UTG' | 'HJ' | 'CO' | 'BTN' | 'SB' | 'BB'
};
export type FlashAnswer =
  | { kind: 'choice'; choices: string[]; answer: number }       // which hand wins, open or fold
  | { kind: 'multi'; choices: string[]; answers: number[] }     // split pots: every winner
  | { kind: 'order'; items: string[]; order: number[] }         // rank these hands
  | { kind: 'number'; answer: number; tolerance?: number; unit?: string } // count the outs
  | { kind: 'reveal'; back: string };                           // self-graded (Again / Good)
export interface FlashCard {
  code: CardCode;
  deckId: DeckId;
  prompt: FlashPrompt;
  answer: FlashAnswer;
  explain: string;              // shown after answering; inline cards allowed
}
export interface DeckGenerator {
  id: DeckId;
  games: GameId[];
  /** `n` fresh codes, deterministic for a seed; never repeats a code in one call. */
  sample(seed: number, n: number): CardCode[];
  card(code: CardCode): FlashCard; // throws on an invalid code
}

export interface SrsItem {
  box: 1 | 2 | 3 | 4 | 5;
  due: number;      // local day number (days since 1970-01-01 in the device's time zone)
  seen: number;
  lapses: number;
  last: number;     // day number of the last answer
}
export interface DeckState {
  include: boolean;             // part of "Study all due"
  newPerDay: number;            // default 10
  items: Record<CardCode, SrsItem>;
}
export interface FlashState {
  decks: Record<DeckId, DeckState>;
  today: { day: number; newShown: Record<DeckId, number>; reviewed: number };
  streak: { current: number; best: number; lastDay: number };
}
```

**Scheduler** (`src/sim/flash/srs.ts`, pure, `today` is injected so tests never touch the clock):

- Leitner boxes 1–5. Days until due after a correct answer from box b: `INTERVALS = [1, 3, 7, 16, 35]`
  for the new box. A wrong answer → box 1, due today, and the card comes back in this session after
  3 other cards (or at the end).
- A card in box 5 that is answered right stays in box 5 (due +35 days). It counts as "learned".
- Session building: every due card first (most overdue first, decks interleaved), then new cards up
  to each deck's `newPerDay` minus `today.newShown`. The session size cap is 20 (setting: 10 / 20 /
  50). New cards come from `generator.sample(seed, n)`, skipping codes already in `items`.
- A static deck's codes are its card ids. A generated deck's code space may be huge (count the outs).
  `items` keeps at most 400 codes per deck, and when full, drops the learned cards seen longest ago.
- Day number: `Math.floor((Date.now() - tzOffsetMs) / 86_400_000)`, computed in the app and passed
  in. A user who travels across time zones at worst sees a card a day early.
- Grading: `choice`/`multi`/`order`/`number` are graded automatically (a `number` card is right
  within `tolerance`, default 0). `reveal` cards show "Again" and "Got it". There is no "Easy":
  simple beats clever on a phone.

**Study screen layout (phone):** the prompt (cards drawn as SVG, large) in the top half; answer
controls in a fixed bottom block above the tab bar (choices as 44 px+ buttons in one column,
`order` as tap-to-number chips, `number` as a − / + stepper with large buttons and an input); after
answering: right/wrong with a text label (never colour alone), the explanation, the correct answer
highlighted, and a full-width "Next" button in the same place as the answer buttons. Landscape
844×390: prompt left, controls right, Next always visible without scrolling. Keyboard: 1–9 for
choices, Enter for Next.

### 4.6 Settings (`src/app/settings.ts`; simulator.md may extend the sim part)

| Setting | Values | Default |
| --- | --- | --- |
| `game` | `GameId`, also set from the Home game picker. Hi-Lo is pot-limit only | `nlhe` |
| `stakes` | stake preset id: `0.5/1`, `1/2`, `2/5` (blinds in cents; buy-in 100 bb; no rake in v1; simulator.md owns the presets) | `1/2` |
| `bots` | Per seat style for seats 2–6, or a table preset (`mixed`, `tight`, `loose`, `custom`); style ids from simulator.md (e.g. `nit`, `tag`, `lag`, `station`, `maniac`) | `mixed` |
| `adviceMode` | `before` / `after` / `never`: show equity, pot odds and the verdict before you act, after you act, or not at all (holdumb's `evMode`, D39/D40 semantics) | `before` |
| `confirmOn` | When the advice sheet asks you to confirm before acting: `costly` (Costly and Blunder tiers; user answer) / `blunder` / `never`. Tier names come from simulator.md. One tap acts otherwise (holdumb D40) | `costly` |
| `theme` | `system` / `light` / `dark` | `system` |
| `animationSpeed` | Bot pacing and dealing: `normal` (≈ 600 ms per bot action) / `fast` / `instant` (user answer). OS reduced motion turns off movement, not pacing: bots still act one at a time, with no sliding animation | `normal` |
| `reduceMotion` | boolean (app-level override) | false |
| `fourColorDeck` | boolean | false |
| `sounds` | boolean | false |
| `flashSessionSize` | 10 / 20 / 50 | 20 |
| `practiceTab` | `charts` / `cards`: the last Practice sub-tab | unset |
| `persistAsked` | holdumb's once-ever storage-persist request | `no` |

Settings screen groups: **Table** (game, stakes, bots, advice, confirm, bot pacing, bankroll + rebuy count, reset bankroll) · **Cards** (session size,
deck inclusion link) · **Display** (theme, motion, 4-colour deck, sounds) · **Your data** (export,
import, reset, storage line) · **About** (version, build sha, Check for updates). Settings flow into
the simulator as props; `src/sim/**` never reads storage.

---

## 5. Content format and validation

### 5.1 Files

```
content/
  chapters.json        [{ id, title, summary, game?: 'holdem'|'omaha'|'both', lessons: LessonId[] }]
  lessons/NN-slug.md   one lesson; NN = two-digit order prefix (three digits if > 99)
  glossary.json        [{ term, slug?, definition (md), see?, seeAlso? (lessonId) }]
  sources.json         [{ group, items: [{ id, title, author?, url?, note? }] }]
  charts.json          { [chartId]: { title, summary, howToRead (md), lessonId?, deckId? } }
  decks.json           { [deckId]: { title, summary, lessonId?, chartId?, order } }
  decks/<deckId>.yaml  static decks only: [{ id, prompt, answer, explain }]
  _sample-*.json, lessons/_sample-*.md, decks/_sample-*.yaml   placeholders (§5.5)
  README.md
```

**No numbers in JSON copy.** Counts, odds and equities come from the engine, math and chart
registry, so they can't drift from the code. Prose that quotes a number pins it in the content
WP's test, recomputed by the maths module (holdumb's `lessons-*.test.ts` pattern), or uses a
`{{num:id}}` token whose value the math registry supplies at build time.

### 5.2 Lesson constructs

````markdown
---
id: pot-odds
title: Pot odds: is the call worth it?
chapter: holdem-basics
summary: Compare the price of a call with your chance to win.
minutes: 6
game: nlhe            # optional; the default game for inline quizzes, scenes and charts
sources: [sklansky-tpfap]
---

You hold {{Ah Kh}} on {{Qh 7h 2c 9s}}: nine hearts make your flush…

:::math Where 19.6% comes from
9 outs of 46 unseen cards: 9/46 ≈ 19.6%.
:::

```chart
id: outs-to-odds
highlight: ['9']
```

```scene
# SceneConfig per simulator.md (money in cents, forced cards on the step that uses them)
```

```quiz
- q: The pot is $30 and the bet is $10. What equity do you need to call?
  options: ['20%', '25%', '33%']
  answer: 1
  explain: You call $10 to win $40, so you need 10/40 = 25%.
  hand: { game: nlhe, hole: Ah Kh, board: Qh 7h 2c 9s }
```

```deck
id: count-the-outs
embed: 3
```

:::practise
- [Open the outs chart](/practice/charts/outs-to-odds)
- [Play this spot](/play?game=nlhe&hole=AhKh&board=Qh7h2c9s)
:::
````

| Construct | Compiles to | Build fails when |
| --- | --- | --- |
| Front matter `id, title, chapter, summary, minutes, game?, sources?` | `Lesson` fields | id ≠ file slug, duplicate, not in exactly one chapter, chapter mismatch, unknown game, unknown source |
| `:::math Title … :::` | collapsible block | no title, container not closed |
| `:::tip … :::` | tip block | not closed |
| `:::practise` list of `[label](/route)` | link list | a route that doesn't match `ROUTES`, cards in a URL that don't parse |
| `[[term]]`, `[[term\|label]]` | glossary link | unknown term |
| `{{As Kd}}` inline cards (also in quiz text, options, explanations, and in deck YAML) | `<span class="cards" role="img" aria-label="Ace of spades, King of diamonds">` with suit glyphs + `︎` | a code doesn't parse, a duplicate card in one group |
| `[^n]` citations | footnote to `sources:` | n out of range |
| ` ```scene ` YAML | `{ kind: 'scene', scene }` | `validateScene` from `src/sim/scene` rejects it (unknown game, duplicate or too few forced cards, unknown bot style, no allowed action on a reachable street, unknown `completeWhen`) |
| ` ```quiz ` YAML list `{ id?, q, options, answer, explain, hand? }` | `{ kind: 'quiz' }` | < 2 options, duplicate options, answer out of range, duplicate ids (default `<lessonId>-q<n>`), `hand` cards invalid, overlapping, or the wrong count for the game (2 NLHE, 4 PLO4/PLO8, 5 PLO5/Big O `plo5-8`) |
| ` ```chart ` YAML `{ id, game?, params?, highlight? }` | `{ kind: 'chart' }` | unknown chart id; game not in the chart's `games`; unknown param or value; highlight cell not valid for the chart |
| ` ```deck ` YAML `{ id, embed? }` | `{ kind: 'deck' }` | unknown deck id; `embed` > 5 |

Unknown fences that look like directives (` ```math `, ` ```callout `) and unknown `:::`
containers are build errors, as in holdumb.

### 5.3 Static decks (`content/decks/<id>.yaml`)

```yaml
- id: rule-of-4            # unique in the deck; becomes the card code
  prompt: With 2 cards to come, roughly what is your chance with 8 outs?
  answer: { kind: choice, choices: ['16%', '32%', '45%'], answer: 1 }
  explain: Rule of 4: 8 × 4 = 32% (exact 31.5%).
  game: nlhe               # optional
  hole: Ah Kh              # optional; cards validated as for quizzes
```

Validation: ids unique, `answer` well formed for its kind, cards valid, the deck listed in
`decks.json`, and **every `decks.json` id is either a generator in the flash registry or has a
YAML file, never both**. Generated decks are validated by a test that draws 200 codes per deck
with a fixed seed and checks every card: it builds, round-trips through its code, and its answer
matches an independent check (study WP).

### 5.4 Pipeline

holdumb's, unchanged: `build/vite-plugin-content.ts` exposes `virtual:content`, built by
`buildContent(root)` in `src/content/load.ts` with the pure `compileLesson()` in
`src/content/compile.ts`. The same functions run in tests. HMR invalidates on `content/**`. The
bundle holds HTML strings and validated JSON, never `marked` or `yaml`. In the PWA build the
bundle is a lazy chunk (`content-none.ts` + `lazy.tsx`); in the single file it is inlined
(`content-eager.ts`).

```ts
// src/content/types.ts (stub complete in WP0; baton)
export interface ContentBundle {
  chapters: Chapter[];
  lessons: Lesson[];
  glossary: GlossaryEntry[];
  sources: SourceGroup[];
  charts: Record<ChartId, ChartCopy>;
  decks: Record<DeckId, DeckCopy>;
  staticDecks: Record<DeckId, FlashCard[]>;
}
```

### 5.5 Placeholders (`_sample-*`) so app and content agents never collide

- The app WP and study WP own **only** `content/_sample-*` files and `tests/fixtures/content/**`.
  The content WPs own every real file.
- `readSources()` falls back per file: a missing `chapters.json` → `_sample-chapters.json` and the
  `_sample-*.md` lessons join the bundle (`samplesActive`). The same goes for `glossary.json`,
  `sources.json`, `charts.json`, `decks.json` and `decks/_sample-*.yaml`.
- Once a real file exists, its sample is ignored. The samples stay in the repo for the compiler
  tests (`includeSamples`).
- App and e2e tests assert **structure** (an `h1`, a lesson list with ≥ 1 item, a quiz with
  radio buttons), never sample text, so they don't break when real content lands (playbook §9).
- Sample ids are prefixed `sample-` so a real id can never clash.

### 5.6 Content tests (Vitest, node)

- `tests/content/compile.test.ts` (app): every construct, good and bad inputs.
- `tests/content/content.test.ts` (app): chapters ↔ lessons both ways; every `lessonId`, `chartId`,
  `deckId`, `see` and source id resolves; `charts.json` keys equal the chart registry's ids;
  `decks.json` keys equal generators ∪ static YAML files.
- `tests/content/decks.test.ts` (study): every generated deck, 200 codes, independent check.
- `tests/content/lessons-{a,b,c}.test.ts` (content WPs): their files exist, banned wording, pinned
  numbers recomputed with the math module.
- `tests/sim/lessons.test.ts` (integration): **every scene in every lesson scripted to completion.**

`docs/authoring.md` (app WP) documents all of this for contributors.

---

## 6. Delivery

### 6.1 GitHub Pages

`https://creynia.com/pokey/` (the `creynia/creynia.github.io` user site has the `creynia.com` CNAME,
so a project site appears under `/pokey/` automatically). Built by `pages.yml` (§8.2). `base: './'`
and hash routing: the same build works under `/pokey/`, `file://` and `content://`.

### 6.2 PWA

- `public/manifest.webmanifest`: `name: "pokey: learn Texas Hold'em and Omaha"`,
  `short_name: "pokey"`, `start_url: "./"`, `scope: "./"`, `display: "standalone"`,
  `orientation: "any"`, `background_color` and `theme_color` `#2e1a47`, icons 192, 512,
  maskable 512, SVG.
- Service worker: holdumb's hand-written `src/pwa/sw.ts`, `PREFIX = 'pokey-'`. It precaches every
  built file except the SEO pages, `pokey.html` and maps; serves cache first; falls back to
  `index.html` for navigation; uses a versioned cache (sha256 of the SW source + every file) and
  deletes old caches on activate. **No automatic `skipWaiting`.**
- Update: the "Update available · Reload" toast (posts `SKIP_WAITING`, reloads on
  `controllerchange`), **Settings → Check for updates**, and the build sha in About.
- Registration only when `!__SINGLE_FILE__`, not in dev, and only on `http(s):`.
- The worker chunk lands in `dist/assets/` and is precached, so equity works offline
  (`offline.spec.ts`).

### 6.3 Single offline file `pokey.html`

- `npm run build:single` → `vite build --mode single` (singlefile plugin, no `public/`, no SW, no
  SEO, IIFE inline worker, static screens, inlined content) → `scripts/finalize-single.mjs`
  renames it to `dist-single/pokey.html` and fails on any external reference (`src`/`href` other
  than `data:` or `#`, except plain `<a href="https://…">` in prose), on a manifest, stylesheet or
  modulepreload link, on SW registration, and on the size budget.
- `build:all` copies it to `dist/pokey.html`. Home and More link to it ("Download offline copy").
- Opens in Chrome from Downloads (choose **Chrome**, not "HTML Viewer"). Storage may be missing
  under `file://`/`content://`: the in-memory banner and Export/Import cover that.
- No analytics, no SW, no SEO head in this build.

### 6.4 Size budgets

Baseline measured today in the scratch copy: holdumb's `holdumb.html` is **561,360 B raw /
180.7 kB gzip**. That is with its engine + math twice (main thread + inline worker), a preflop
table and 23 lessons. pokey has more content (two games, about 32 lessons, decks), Omaha and
low evaluators, bots and chart tables.

| Budget | Value | Enforced by |
| --- | --- | --- |
| `pokey.html` target | ≤ 800,000 B | warning in `finalize-single.mjs` |
| `pokey.html` hard fail | 1,100,000 B (`MAX_SINGLE_BYTES`) | `finalize-single.mjs` + `tests/build/single-file.test.ts` (prints the size for reviewers) |
| Generated tables, total (math + charts) | ≤ 200 kB raw | `tests/build/bundle-size.test.ts` |
| PWA first paint (entry + modulepreloads) | ≤ 200 kB raw / 80 kB gzip, no `sim-*` chunk | `bundle-size.test.ts`, `split.test.ts` (holdumb I095) |
| CSS | ≤ 50 kB raw | `bundle-size.test.ts` |
| Worker chunk | ≤ 120 kB raw | `bundle-size.test.ts` |

If the budget is tight, the first lever is to stop shipping the main-thread copy of the equity code
in the single file and rely on the worker (holdumb keeps both for the in-thread fallback).

### 6.5 Rolling release

`release.yml` keeps a `latest-build` prerelease with `pokey.html`, updated on every push to `main`
(force-moved tag, `gh release upload --clobber` + `edit`, else `create --prerelease`), and makes a
versioned release on `v*` tags. This is holdumb's file, renamed. The notes line: "Download
pokey.html and open it in Chrome; it works offline."

### 6.6 SEO static pages, sitemap, llms.txt (recommended for v1; question Q2)

holdumb's `build/vite-plugin-seo.ts` (hosted build only): it fills the SPA head (title,
description, canonical `https://creynia.com/pokey/`, Open Graph with
`https://creynia.com/assets/og/pokey.jpg`, JSON-LD `WebApplication` + `Course` joined to the
landing site's `#website` and `#creynia` ids) and a `<noscript>` block. It also emits JS-free pages:

- `learn/` and `learn/<lessonId>/`: scenes become "try it in the app" notes, charts become HTML
  tables, quizzes show their answers in `<details>`, deck blocks become a "practise in the app" link.
- `charts/` and `charts/<chartId>/`: every chart as a real `<table>` with the exact/simulated note.
  The values come from the same chart registry at build time. These are the best search pages
  ("PLO hand equity", "outs to odds chart", "preflop chart by position").
- `glossary/`.
- `sitemap.xml`, `llms.txt`, `llms-full.txt`.

The SW leaves these to the network; offline, a static page redirects to the same app screen.
`pages.yml` submits the sitemap URLs to IndexNow after each deploy. Tests:
`tests/build/seo.test.ts`. Infra owns this. If the user says "not in v1", infra ships only the SPA
head and `noscript`, and the static pages become a chip.

### 6.7 Analytics (recommended: on, like holdumb; question Q3)

GoatCounter, the shared `creynia` site, image beacon only (`src/app/analytics.ts` verbatim). No
script, cookie or identifier. Off unless served over https from `creynia.com`, so dev, preview,
tests, forks and the offline file never count. Also off with `navigator.webdriver`, Do Not Track or
Global Privacy Control. Static pages use the JS-free pixel. Page views: one per hash route, query
dropped. Events, sent as `pokey:<name>`:

| Event | When |
| --- | --- |
| `lesson-complete/<lessonId>` | Mark complete (not undo) |
| `study-session/<deckId or all>` | A study session reaches its summary |
| `play-session/<game>` | The first hand dealt after a table opens (once per visit per game, not per hand) |
| `chart/<chartId>` | Not needed: page views cover it |

`docs/analytics.md` is adapted (infra). README "Privacy" says the same.

### 6.8 Claude Artifact preview

The orchestrator may publish `dist-single/pokey.html` as an artifact for the first look. The file
has no external requests and a `<title>pokey</title>`, gives the body a background, and defines
tokens on `:root` with the dark guard. If the host blocks workers, the equity client's ping
fallback runs in-thread.

---

## 7. Equity transport (Web Worker)

holdumb §4, unchanged in shape: the maths is plain synchronous TS (long jobs are generators that
`yield` progress), and the UI talks to it only through `EvClient` (latest-wins per `key`, LRU memo
of 64, ping health check with an in-thread fallback after 1500 ms, one lazily created worker).
Fractions cross as `{ num: bigint, den: bigint }`. `protocol.ts` is frozen in WP0. **Job kinds and
payloads come from simulator.md**; the defaults until it lands are:

```ts
export interface EvJobs {
  equity: { req: EquityRequest; res: EquityResult }; // hands/ranges vs board, exact or MC (n reported)
  advice: { req: AdviceRequest; res: Advice };       // equity vs bots' likely ranges, pot odds, required equity, tier, better option
  chart:  { req: ChartRequest;  res: ChartData };    // heavy chart cells computed on demand (rare; most are tables)
}
```

Build wiring is copied (`#ev-worker` alias, `worker.format: single ? 'iife' : 'es'`, in-thread
alias in Vitest). holdumb measured it: only `?worker&inline` with `format: 'iife'` works under
`file://`. A worker pool like spinner's (`hardwareConcurrency − 1`) is **not** in v1. It is a chip,
in case simulator.md's PLO5 multiway budget can't be met on one worker. The client API wouldn't
change.

### 7.1 Layering (ESLint `no-restricted-imports` + `no-restricted-globals`, holdumb generator)

```
engine   ← nothing
math     ← engine                         (equity, pot odds, ranges, tiers)
bots     ← engine, math
charts   ← engine, math                   (chart registry + data; also used by build/seo)
flash    ← engine, math, charts           (deck generators + srs)
scene    ← engine, math, bots
worker   ← engine, math, bots, charts     (self/postMessage OK; no document/window/storage)
ui       ← every sim layer (worker through index/client/protocol only)
content  ← sim sub-barrels (types, parseCards, validateScene, chart and deck registries)
app      ← everything
pwa      ← nothing app specific
```

`src/sim/{engine,math,bots,charts,flash,scene}` are DOM-free and Preact-free. holdumb's lesson
applies: the rules list **relative** patterns per depth as well as globs.
`tests/build/layering.test.ts` lints a deliberate bad import in every layer and expects an error.
`src/sim/charts` and `src/sim/flash` are typechecked in `tsconfig.node.json` too, because
`build/seo` imports the chart registry.

---

## 8. Scripts and workflows

### 8.1 `package.json` scripts

```json
{
  "predev": "node scripts/gen-icons.mjs",
  "dev": "vite",
  "prebuild": "node scripts/gen-icons.mjs",
  "build": "tsc -b && vite build",
  "build:single": "vite build --mode single && node scripts/finalize-single.mjs",
  "build:all": "npm run build && npm run build:single && cp dist-single/pokey.html dist/pokey.html",
  "preview": "vite preview",
  "test": "vitest run",
  "test:watch": "vitest",
  "test:e2e": "playwright test",
  "gen:tables": "GEN_TABLES=1 vitest run --project node --passWithNoTests tests/gen",
  "lint": "eslint .",
  "typecheck": "tsc -b --noEmit",
  "format": "prettier --write .",
  "format:check": "prettier --check .",
  "check": "npm run lint && npm run typecheck && npm run format:check && npm test"
}
```

`gen:tables` exists from WP0 even while unused, so no later WP touches `package.json`. Generated
tables carry `// @generated by npm run gen:tables`, a sha256 and the sample size, and are listed in
`.prettierignore` and the ESLint ignores. CI never regenerates slow tables; it checks a fixed
sample of entries exactly (or by MC within a stated tolerance) against the shipped values (holdumb
D22).

Playwright: `PORT` env (default 4173), `reuseExistingServer: !process.env.CI`, `PREBUILT=1` serves
the CI build artifact instead of rebuilding. Projects as in §2.1. Reviewers and parallel agents use
their own `PORT`.

### 8.2 Workflows (holdumb's, renamed)

**`ci.yml`**: on push to `main`, `pull_request` and `workflow_dispatch`. Concurrency per ref with
cancel-in-progress; `permissions: contents: read`.
- `check` (20 min): checkout, setup-node (`.nvmrc`, npm cache), `npm ci`, lint, typecheck,
  format:check, `build:all`, `npm test` (after the build, so the single-file, SW and SEO tests see
  real output), upload `pokey-html` and `build` (dist + dist-single, 3 days).
- `e2e` (needs check): `npm ci`, download `build`, Chromium cached per Playwright version,
  `npm run test:e2e` with `PREBUILT=1`, upload `playwright-report` on failure.
- `lighthouse` (needs check; **non-blocking at first**, question Q4): `@lhci/cli@0.13.0`
  (Lighthouse 11 still has the PWA category), mobile emulation, 3 runs on Home, Play, a chart and a
  lesson. Budgets from holdumb: performance ≥ 0.85, accessibility ≥ 0.95, best practices ≥ 0.9,
  LCP ≤ 2.5 s (Home, Play, Chart), ≤ 4 s (lesson), TBT ≤ 300 ms, CLS ≤ 0.05 (warn), installable
  manifest. It becomes required after two green weeks.
- No `visual` job in v1.

**`pages.yml`**: `workflow_run` of CI (completed, `main`, deploys only after a successful `push`
run, checking out `workflow_run.head_sha`) + `workflow_dispatch`. Permissions `pages: write`,
`id-token: write`. Concurrency `pages`, never cancelled. `npm ci`, `build:all`,
`configure-pages@v5`, `upload-pages-artifact@v3` (`dist`), `deploy-pages@v4`; then an `indexnow`
job (best effort). Known GitHub flake: "updating_pages" timeouts, then "deployment in progress".
Re-run the failed job (CONTRIBUTING).

**`release.yml`**: §6.5.

**`dependabot.yml`**: holdumb's (weekly npm + actions, Playwright and axe ignored).

---

## 9. Repo layout and file ownership

`[X]` = the WP that owns the path (§10). **[B]** = baton file: owned by the orchestrator, edited only
under a grant.

```
pokey/
├── .github/workflows/{ci,pages,release}.yml        [infra]
├── .github/{dependabot.yml,pull_request_template.md,ISSUE_TEMPLATE/*}  [infra]
├── assets/icon.svg                                  [infra]
├── build/vite-plugin-content.ts                     [app]
├── build/vite-plugin-{sw,seo}.ts, build/seo/**      [infra]
├── content/
│   ├── chapters.json glossary.json sources.json charts.json decks.json   [content-a] [B]
│   ├── lessons/NN-slug.md                           [content-a | b | c by lesson range]
│   ├── decks/<id>.yaml                              [content-a (static decks)]
│   ├── _sample-*, lessons/_sample-*, decks/_sample-*  [app; study for charts/decks samples]
│   └── README.md                                    [app]
├── docs/
│   ├── design/{curriculum,simulator,architecture}.md  [spikes; frozen after PR #1]
│   ├── design/decisions.md, chips.md                [orchestrator] [B]
│   ├── authoring.md                                 [app]
│   ├── analytics.md                                 [infra]
│   └── screenshots/                                 [table-ui, integration, study]
├── public/manifest.webmanifest, public/icon.svg     [infra]
├── scripts/*.mjs                                    [infra]
├── src/
│   ├── main.tsx                                     [WP0 → app] [B]
│   ├── env.d.ts                                     [WP0] [B]
│   ├── sim/
│   │   ├── index.ts                                 [WP0] [B] public barrel, append-only
│   │   ├── engine/                                  [engine]  types.ts FROZEN [B]
│   │   ├── math/                                    [math]    types.ts FROZEN [B]; tables/ generated
│   │   ├── bots/                                    [bots]    types.ts FROZEN [B]
│   │   ├── worker/                                  [math]    protocol.ts FROZEN [B]
│   │   ├── charts/                                  [study]   types.ts FROZEN [B]; registry, defs/, tables/
│   │   ├── flash/                                   [study]   types.ts FROZEN [B]; srs.ts, decks/
│   │   ├── scene/                                   [integration] types.ts FROZEN [B]; validate.ts (WP0 stub)
│   │   └── ui/                                      [table-ui; Simulator.tsx + HandReplay container = integration]
│   ├── content/{compile,load,cards,numbers}.ts      [app]   types.ts [B]
│   ├── app/
│   │   ├── App.tsx context.tsx router.ts store.ts storage.ts settings.ts theme.ts analytics.ts …  [app]
│   │   ├── routes.tsx, screens-lazy.tsx, screens-static.ts   [WP0 → app] [B]
│   │   ├── screens/{Home,Learn,Lesson,Glossary,Sources,About,More,Settings,NotFound}.tsx  [app]
│   │   ├── screens/{Charts,ChartScreen,Cards,DeckScreen,Study}.tsx                       [study]
│   │   ├── screens/{Play,History,HandReplayScreen}.tsx                                   [integration]
│   │   ├── components/ (Shell, Quiz, LessonScene, Cards, ChartBlock, DeckBlock, …)       [app; ChartView/FlashCardView = study]
│   │   └── styles/tokens.css [B], app.css [app], study.css [study]
│   └── pwa/**                                       [infra]
├── tests/
│   ├── app/**                                       [app; tests/app/study-* = study]
│   ├── content/{compile,content}.test.ts            [app]; decks.test.ts [study]; lessons-{a,b,c}.test.ts [content-*]
│   ├── build/**                                     [infra]
│   ├── gen/**                                       [math (math tables), study (chart tables)]
│   ├── sim/lessons.test.ts                          [integration]
│   ├── fixtures/content/**                          [app]
│   └── e2e/                                         smoke [WP0]; offline, single-file [infra]; charts, cards [study]; rest [integration]
├── index.html, vite.config.ts, vitest.config.ts, playwright.config.ts  [WP0] [B]
├── tsconfig*.json, eslint.config.js, .prettierrc.json, .prettierignore  [WP0] [B]
├── package.json, package-lock.json                  [WP0] [B]
├── lighthouserc.json                                [infra]
└── README.md, CONTRIBUTING.md, CODE_OF_CONDUCT.md, LICENSE  [infra; LICENSE orchestrator]
```

Simulator unit tests sit next to their code (`src/sim/**/*.test.ts(x)`); everything else is under
`tests/**`.

### 9.1 Quality bars (every UI WP; enforced by e2e where possible)

| Bar | Check |
| --- | --- |
| Tap targets ≥ 44×44 px (tab bar, action bar, flashcard answers, chart cells that are links, stepper buttons) | `tap-targets.spec.ts` on every screen |
| OS reduced motion forces instant animation; `animationSpeed: 'instant'` too | `touch-behavior`/`play` spec with `reducedMotion: 'reduce'` |
| Light and dark tokens (`:root`, `@media (prefers-color-scheme: dark) { :root:not([data-theme=light]) }`, `:root[data-theme=dark]`); theme-color metas follow | `theme-color*.test.ts`, axe in both schemes |
| No horizontal scroll at 360 px (13×13 grids fit: 13 × 25 px + gaps; wide tables scroll **inside** their own container, never the page) | `layout.spec.ts` in `narrow` on every route |
| Landscape 844×390 (and 667×375): Play keeps the action bar (Fold / Check-Call / Bet-Raise + sizing) and Deal visible with no scroll; Study keeps the answer buttons and Next visible; side rail for advice and steps | `layout.spec.ts` in `phone-landscape` and `landscape-small` |
| axe: no serious or critical violations on Home, Learn, a lesson, Charts, a chart, Cards, Study, Play, History, Settings, in light and dark | `axe.spec.ts` |
| Colour is never the only signal (tiers, right/wrong, suits in 4-colour mode carry text or a glyph) | review + axe |
| Suit glyphs use `︎` so Android doesn't draw emoji | unit test on the card renderer |
| Money in integer cents; probabilities from the math module, labelled "simulated, n = …" when not exact | review, unit tests |

---

## 10. Work packages

### 10.1 WP0: scaffold and contracts (serial, one agent; Opus review before fan-out)

1. **Fork** holdumb per §2: tooling, configs, workflows (ci/pages/release, minus visual), PWA, SW,
   single file, content pipeline, store/storage, shell with the five tabs, router, analytics,
   tests. Strip all UTH code. Branding: name, title, theme colour, icons, manifest.
2. **All dependencies** at once (§1.1, Playwright 1.63.0). `npm install` with
   `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1`. Every script in §8.1. The ESLint layering for every layer in
   §7.1 (engine, math, bots, charts, flash, scene, worker, ui). `tsconfig` paths and Node types.
3. **Frozen contracts, copied verbatim from simulator.md** once it exists (fix only imports so they
   compile, as holdumb D28): `src/sim/engine/types.ts`, `math/types.ts`, `bots/types.ts`,
   `scene/types.ts`, `worker/protocol.ts`. From this doc: `charts/types.ts`, `flash/types.ts`
   (§4.5 and below), `src/content/types.ts`, `PersistedV1` and `Settings`. **Until simulator.md
   exists, the WP0 agent must not invent engine types: the orchestrator holds WP0 until
   decisions.md is reconciled.**
4. **Stubs** with real types and throwing bodies (`throw new Error('TODO(<wp>)')`):
   every `src/sim/<layer>/index.ts` with simulator.md's signatures and its small real data (game ids,
   stake presets, bot style ids, deck ids, chart ids, so the content tests can run). `parseCards`,
   `formatCard`, `rng` **implemented** (copied from holdumb, with tests). The worker plumbing
   **working end to end** with a trivial `equity` stub job (in-thread + worker + inline), so
   `single-file.spec.ts` proves `mode: 'worker'` under `file://`. `validateScene` does a shape check
   only. `Simulator.tsx` is a placeholder card. `ChartView` and `FlashCardView` are placeholders. The
   chart and deck registries each have one `_sample` entry.
5. **Every route and screen registered** (§3.2) with placeholders, so `routes.tsx` and the screens
   files rarely need a baton later.
6. **Tests:** one Vitest test per project; the protocol `structuredClone` round-trip; layering
   fixtures; `smoke.spec.ts` (visible `h1`, title contains `pokey`, the five tabs and both Practice sub-tabs navigate, no horizontal
   scroll at 360); `single-file.spec.ts`.
7. **Docs:** README "work in progress" line only.

**Exit:** on a clean clone, `npm ci && npm run check && npm run build:all && npm run test:e2e`
(`PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers`) are green; `dist-single/pokey.html` has no external
refs; the §2.5 strip grep is clean. An Opus review then checks: every dependency is there, test
files typecheck with Node types, a bad relative import fails lint in each layer, the baton list
matches the tree, and the frozen files match simulator.md byte for byte (apart from fixed imports).

```ts
// src/sim/charts/types.ts (frozen after WP0)
export type ChartId = string;
export type Exactness = { exact: true } | { exact: false; samples: number; method: 'mc' | 'enum-sampled' };
export interface ChartCell { text: string; value?: number; tone?: string; href?: string; label?: string /* a11y */ }
export type ChartData =
  | { kind: 'table'; columns: string[]; rows: ChartCell[][]; exactness: Exactness; note?: string }
  | { kind: 'grid13'; cells: Record<string, ChartCell>; legend: { tone: string; label: string }[]; exactness: Exactness; note?: string };
export interface ChartParam { id: string; label: string; values: { id: string; label: string }[]; default: string }
export interface ChartDef {
  id: ChartId;
  group: 'odds' | 'preflop' | 'omaha' | 'hilo' | 'rankings';
  games: GameId[];
  params?: ChartParam[];
  /** Pure and fast: reads tables or computes exactly; never Monte Carlo at runtime. */
  data(game: GameId, params: Record<string, string>): ChartData;
}
```

### 10.2 Parallel work packages

Each WP branches from merged WP0. simulator.md's chunk list wins on the internal split of
`src/sim/{engine,math,bots,scene,ui}`. Where the two docs disagree, simulator.md wins inside those
directories, and this table is the default otherwise.

| WP | Owns | Depends on | Delivers |
| --- | --- | --- | --- |
| **engine** | `src/sim/engine/**` | WP0 | Card codes, seeded shuffle, forced decks; hi evaluator (5/7 cards, exhaustive category counts), Omaha "exactly two from hand" for 4 and 5 hole cards, 8-or-better low; 6-max state machine (blinds, button, NL and PL bet sizing, min-raise, all-in, side pots, hi-lo split with quartering and the odd-chip rule); validation; event log; `HandRecord` + replay. **Pushes types and evaluators early.** |
| **math** | `src/sim/math/**`, `src/sim/worker/**`, `tests/gen/**` (math tables) | engine (merge early) | Exact equity by enumeration where feasible, seeded MC otherwise (n reported), ranges, pot odds, required equity, implied-odds note, verdict tiers, better alternative, "Why?" rows, worker jobs, perf budgets |
| **bots** | `src/sim/bots/**` | engine, math types | Styles (simulator.md ids), range model per style and position (also what math uses for the "likely range"), seeded decisions for NL and PL, all games |
| **table-ui** | `src/sim/ui/**` except containers | engine + math types | 6-max SVG felt (portrait + landscape), cards (SVG suits, 4-colour), chips, action bar with sizing (NL slider + presets, PL max), advice sheet (before/after/never, confirm), hand-history list and replay views, gallery from the **real** engine, screenshots |
| **app** | `src/app/**` except study/integration screens, `src/content/**`, `build/vite-plugin-content.ts`, `content/_sample-*` (lessons, chapters, glossary, sources), `content/README.md`, `tests/app/**`, `tests/content/{compile,content}.test.ts`, `tests/fixtures/**`, `docs/authoring.md` | WP0 | Shell, Home, Learn, Lesson, Glossary, Sources, About, More, Settings (§4.6), store/storage/export/import, content compiler with `chart`, `deck`, quiz `hand.game` |
| **study** | `src/sim/charts/**`, `src/sim/flash/**`, `tests/gen/charts*`, study screens and components, `study.css`, `content/_sample-{charts,decks}*`, `tests/content/decks.test.ts`, `tests/e2e/{charts,cards}.spec.ts` | WP0; engine evaluators for real generators (stubs first) | Chart registry + every chart in curriculum.md (exact, or precomputed and labelled), chart screens; deck generators for every generated deck, SRS, deck list, deck detail, study session |
| **infra** | `src/pwa/**`, `build/vite-plugin-{sw,seo}.ts`, `build/seo/**`, `scripts/**`, `public/**`, `assets/**`, `.github/**`, `tests/build/**`, `tests/e2e/{offline,single-file}.spec.ts`, `lighthouserc.json`, README, CONTRIBUTING, CoC, `docs/analytics.md` | WP0 (SEO charts pages after study) | SW + update + check-for-updates, manifest, icons, finalize-single + budgets, workflows, SEO pages incl. `charts/`, IndexNow, repo docs (README "Use it" first, disclaimer, help line) |
| **content-a** (lead) | `content/{chapters,glossary,sources,charts,decks}.json`, `content/decks/*.yaml`, lessons of the first chapters (basics, hand rankings, NLHE fundamentals), `tests/content/lessons-a.test.ts` | app (format), simulator ids | Per curriculum.md |
| **content-b** | NLHE strategy lessons, `lessons-b.test.ts` | content-a ids | |
| **content-c** | Omaha lessons (PLO4, PLO5, hi-lo), `lessons-c.test.ts` | content-a ids | |
| **integration** | `src/sim/scene/**`, `src/sim/ui/Simulator.tsx` (+ replay container), `src/app/screens/{Play,History,HandReplayScreen}.tsx`, `tests/sim/**`, `tests/e2e/**` except infra's and study's | engine, math, bots, table-ui, app | Scene runner with strict validation; Simulator container (engine + bots + EvClient + UI + scenes); table persistence and hand history storage; **a test that scripts every scene to completion**; e2e on all projects + axe + perf; screenshots it looks at itself |

**Order:** WP0 → { engine, table-ui, app, study, infra } start together → math and bots merge
engine's branch as soon as it pushes → integration starts once engine + math + bots + table-ui
have pushed (merges as the last code WP) → content WPs start right after WP0 (the pipeline already
exists) and merge when their tests pass against the real registries.
**Merge order:** engine → math → bots → table-ui → app → study → infra (any time after WP0) →
integration → content-a → content-b, content-c.

If the orchestrator wants fewer agents: study can fold into app (the brief's "app shell + charts +
flashcards"), at the cost of one long serial WP. I recommend keeping it separate: the two share no
files except the baton ones.

### 10.3 Baton list (orchestrator owns; `BATON REQUEST <path> <why>` → `BATON GRANTED` → `BATON RELEASE`)

| Path | Typical requester | Note |
| --- | --- | --- |
| `package.json`, `package-lock.json` | anyone | WP0 should make this unnecessary; the orchestrator adds deps one at a time |
| `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json` | math, study, infra | paths, node project includes |
| `eslint.config.js` | infra, any layer | layering blocks |
| `vite.config.ts` | infra, math | one line per plugin/alias |
| `vitest.config.ts`, `playwright.config.ts` | integration, study | projects, `testMatch` |
| `index.html` | infra | meta tags |
| `src/main.tsx` | app (owner after WP0), infra | infra asks app; never edited directly |
| `src/env.d.ts` | infra, math | new globals, test hook |
| `src/sim/index.ts` | every sim WP | append exports only |
| `src/sim/{engine,math,bots,scene}/types.ts`, `src/sim/worker/protocol.ts` | engine, math, bots, integration | **frozen**: changes go through main and are relayed to all |
| `src/sim/{charts,flash}/types.ts` | study | frozen likewise; app and content depend on them |
| `src/content/types.ts` | app, study, content | |
| `src/app/routes.tsx`, `screens-lazy.tsx`, `screens-static.ts` | study, integration | WP0 pre-registers everything; only renames or new routes |
| `src/app/storage.ts` (`PersistedV1` shape) | study, integration | app owns the code; shape changes are batons |
| `src/app/styles/tokens.css` | table-ui, study, app | felt, card, tier colours |
| `content/{chapters,glossary,sources,charts,decks}.json` | content-b, content-c, study | content-a owns; others request |
| `docs/design/decisions.md`, `docs/chips.md` | anyone | orchestrator writes |
| `.github/workflows/*` | integration, study | infra owns; others request |

---

## 11. Viewing it on the phone

**Right away (no setup):** ask the session to publish `pokey.html` as an artifact, then tap the link
in the Claude app.

**The web app (one-time maintainer steps, all from Chrome on Android):**
1. Merge the PR: open the PR link from the Claude app, **Merge pull request** → Confirm (GitHub app
   or Chrome).
2. `github.com/creynia/pokey` → **Settings** (if it's missing: Chrome ⋮ → **Desktop site**) →
   General → Danger Zone → **Change visibility → Public** (free Pages needs a public repo).
3. **Settings → Pages → Build and deployment → Source: GitHub Actions.** (The orchestrator can try
   `gh api -X POST repos/creynia/pokey/pages -f build_type=workflow` first; it needs admin rights.)
4. **Actions** → "Deploy to GitHub Pages" → **Run workflow** (or wait for the next merge). When it's
   green, open **https://creynia.com/pokey/**.
5. Chrome ⋮ → **Add to Home screen → Install**. It opens like an app and works offline after the
   first load.

**The offline file:** GitHub app → pokey → **Releases** → "Latest build" → tap **pokey.html** (or
on the site: Home → "Download offline copy"). Chrome ⋮ → **Downloads** → tap it → open with
**Chrome**, not "HTML Viewer". Progress in this copy is separate: use **Settings → Export /
Import** to move it.

**Updating:** every merge to `main` redeploys Pages and refreshes "Latest build". The installed app
shows "Update available · Reload". If it doesn't, use **Settings → Check for updates** and compare
the build code in **About** with the latest commit. Last resort: swipe the app away from Recents
and reopen, or Chrome ⋮ → Settings → Site settings → All sites → creynia.com → Delete & reset (this
wipes progress, so export first). If a deploy failed with "deployment in progress", re-run the
failed job.

**Adding pokey to the landing site (`creynia/creynia.github.io`, at launch).** The orchestrator
opens a PR there, per its README; the user merges it:
- `index.html`: a card `<a class="card" href="/pokey/" style="--felt-hi:…; --felt-lo:…; --accent:…">`
  with built-in SVG art (two hole cards over four Omaha cards) and an `<img src="assets/pokey.webp"
  … onerror="this.remove()">`, plus a fifth `ItemList` entry (`@id`
  `https://creynia.com/pokey/#app`, name "pokey: Texas Hold'em & Omaha Course, Odds Charts and
  Practice Table", url, image `https://creynia.com/assets/og/pokey.jpg`).
- `llms.txt`: a "pokey: Texas Hold'em and Omaha" section linking the app, `learn/`, `charts/`,
  `glossary/`, `llms.txt`, `llms-full.txt`.
- `robots.txt`: `Sitemap: https://creynia.com/pokey/sitemap.xml`.
- `assets/og/pokey.jpg` (1200 × 630, < 200 kB) and optionally `assets/pokey.webp` (1600 × 1000,
  < 250 kB). Prompt: "…two hole cards (ace of spades, king of spades) beside four Omaha cards fanned
  face-up, on deep aubergine poker felt (#2e1a47), a small stack of gold chips, a dealer button
  blurred in the background." Until the images exist the SVG art shows, and links have no preview.
- `about/index.html` and `404.html`: add the pokey line to the app lists and the footer.
- IndexNow: nothing to add. pokey reuses the landing site's key file `a02c23620b24433ba3470d53547479ec.txt`.
- Chip: add pokey to the siblings' `OTHER_APPS` (`build/seo/site.ts` in each app repo).

---

## 12. Questions sent to main (all answered)

| # | Question | Default |
| --- | --- | --- |
| # | Topic | Answer |
| --- | --- | --- |
| Q1 | Tab bar | **User: Home · Learn · Practice · Play · More.** Practice holds Charts and Flashcards as sub-tabs; Home is a dashboard (§3.1) |
| Q2 | SEO static pages in v1 | Orchestrator: **yes**, infra WP after content lands |
| Q3 | Analytics | Orchestrator: **GoatCounter, like holdumb** |
| Q4 | Lighthouse | Orchestrator: **non-blocking at first**, holdumb's budgets, required after two green weeks |

Also relayed and folded in: Playwright pinned to 1.63.0 (§1.2); no rake in v1; fixed hero
bankroll per game that can bust, with a persisted manual rebuy (§4.4); last 50 hands in
localStorage with replay and text export (§3.2); bot pacing ≈ 600 ms / Fast / Instant (§4.6); confirm
only on costly/blunder by default (§4.6); Hi-Lo ids `plo8` and `plo5-8` (Big O), pot-limit only;
about 32 lessons; per-position preflop charts.

## 13. Assumptions for decisions.md

- Game ids `nlhe`, `plo4`, `plo5`, `plo8`, `plo5-8` (orchestrator-confirmed for Hi-Lo); simulator.md owns `GameId`, stake
  presets, bot style ids, `HandRecord`, `PlayStats` and the job payloads.
- Chart ids, deck ids, lesson ids and chapter ids come from curriculum.md. This doc only fixes their
  contracts (§4.5, §10.1).
- Runtime chart data is never Monte Carlo: simulated charts ship as precomputed tables with their
  sample size and label.
- The single-file budget (§6.4) is provisional until engine + math + one content WP have landed;
  the orchestrator may tighten it in decisions.md.
- No tournament mode, no worker pool and no visual-regression job in v1 (chips).

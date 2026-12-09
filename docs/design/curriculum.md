# pokey: curriculum, odds charts and flashcards

Status: design spike (content), ready for reconciliation. Owner: curriculum spike.
This document is the **source of truth for all learner-facing text, all poker math shown to the
learner, the Charts section and the Flashcards decks** (authority order: `decisions.md` > this file
and the other design docs > holdumb). The lesson prose here is final copy and is meant to ship as
written.

Every number in this file was computed in this spike: by **exhaustive enumeration** in C with exact
integer counts, or with exact rationals in Python (`fractions`). Numbers that come from Monte Carlo
are marked **"≈ … (simulated, N = …)"** wherever they appear. The scratch code is in
`/tmp/claude-0/s/738522005153/scratchpad/curriculum/` (§12 lists every script and what it checks).

User answers that shape this file (relayed by main, to be recorded in `decisions.md`):

| # | Answer |
|---|---|
| C1 | Friendly plain-English tone, **35 lessons** of 5–9 minutes, math in collapsible boxes. |
| C2 | One Hi-Lo chapter on 4-card Omaha-8 plus **one Big O lesson**; PLO5 gets its own short chapter. |
| C3 | Preflop teaching charts: one **open-raise chart per position** (UTG/HJ/CO/BTN/SB) plus simple **facing-a-raise** (3-bet / call / fold) charts for **BB** and **BTN**. |
| C4 | Mostly table-neutral; one **"Playing for real"** lesson covers live and online etiquette. |

Contents

1. [Conventions](#1-conventions)
2. [Research: how poker is taught, and the math](#2-research-how-poker-is-taught-and-the-math)
3. [Course map](#3-course-map)
4. [Lessons](#4-lessons)
5. [Strategy: three lenses and the teaching charts](#5-strategy-three-lenses-and-the-teaching-charts)
6. [Charts section spec](#6-charts-section-spec)
7. [Flashcards spec](#7-flashcards-spec)
8. [Simulator advice: tiers and wording](#8-simulator-advice-tiers-and-wording)
9. [Glossary](#9-glossary)
10. [Exact values for unit tests](#10-exact-values-for-unit-tests)
11. [Ids at a glance](#11-ids-at-a-glance)
12. [Verification notes, sources, open points](#12-verification-notes-sources-open-points)

---

## 1. Conventions

### 1.1 Content markup (same as holdumb)

| Block | Syntax | Use |
|---|---|---|
| Show the math | `:::math Title` … `:::` | Collapsible, closed by default. Every lesson reads fine with all boxes closed. |
| Tip | `:::tip` … `:::` | Practical or etiquette advice. |
| Inline cards | `{{As Kd}}`; Omaha `{{As Ah Kd Qc}}` | Drawn inline with suit glyphs and an aria label ("ace of spades, king of diamonds"). Also in quizzes and flashcards. |
| Scene | ` ```scene ` YAML | An embedded simulator (1.2). Money in **cents**. |
| Chart | ` ```chart ` YAML `{ id, highlight? }` | Embeds a Charts-section chart (§6) by id, e.g. `{ id: open-nlhe-btn, highlight: ["A5s"] }`. Never typed by hand. |
| Quiz | ` ```quiz ` YAML list `{q, options, answer (0-based), explain, hand?}` | `hand: {game?, hole, board?}`; `game` defaults to the lesson's game. |
| Flashcard link | ` ```practise ` list `{label, to}` | Links to a deck (`#/cards/<deckId>`), a chart (`#/charts/<chartId>`) or a Play preset. |

Card codes: rank `23456789TJQKA` plus suit `shdc` (`As`, `Td`). Hold'em hand classes: `AKs`,
`AKo`, `77`. Omaha suit tags: `ds` (double-suited, two suits two cards each), `ss` (single-suited),
`r` (rainbow).

Number style in prose: percentages to one decimal unless the lesson is about precision; exact
fractions inside `:::math` boxes; simulated numbers always carry "≈" and "(simulated)".
Money: the simulator's default stakes are **$0.50/$1** (`sb: 50`, `bb: 100` cents), 100 bb stacks
(`10000` cents). Lessons talk in big blinds (**bb**) and dollars at those stakes, so $1 = 1 bb.

### 1.2 Scenes

Scenes are written in the simulator's frozen **`SceneConfig`** (`simulator.md` §6.1,
`src/sim/scene/types.ts`); this file defines no schema of its own. Conventions used here:

* **Seats.** Seat 0 is always the hero (bottom of the screen). Positions follow from `button`:
  the seat at offset 0 from the button is BTN, then SB (+1), BB (+2), UTG (+3), HJ (+4), CO (+5),
  wrapping round 0–5. So hero on the button → `button: 0`; hero in the BB → `button: 4`; hero UTG
  → `button: 3`; hero in the CO → `button: 1`; hero in the HJ → `button: 2`.
* **Short tables.** A scene that only needs BTN/SB/BB seats only those (3-handed). Any scene that
  teaches a 6-max position seats all six; seats not in the story are `rock` bots scripted to fold.
* **The button moves one seat per hand**, so in a multi-hand scene the hero goes BTN → CO → HJ →
  UTG → BB → SB. "The same hand in another seat" is therefore split into two scenes.
* **Forced cards go on the step that deals them** (`deals: [{ hole: {seat: [...]}, board: [...] }]`).
  `board` may be partial; the rest comes from the seeded shuffle.
* **Mid-hand starts** use the scene-level `prelude` (every action before the spot, hero's included,
  replayed instantly); `script` then forces bot actions, consumed per seat. Money is **cents**:
  `to` is the player's total on that street.
* **Sizes**: `allowedSizes` presets `min`, `half`, `two-thirds` (NL only), `pot`, `all-in`; a fixed
  size is enforced with `expect: [{ type, minTo, maxTo }]`. (Request to the simulator spike: a
  `third` preset for NL c-bets, see §12.)
* **No dead ends.** A decision step is followed, where the hand can continue, by a `finish` step
  allowing every action until `{ street: complete }`. Explain-only steps use
  `{ acknowledged: true }` with `advance: button`.
* `adviceMode: never` before lesson 10 (rules lessons), `before` from lesson 10 on.
* The table takes **no rake** (decisions U10), so pot arithmetic in scenes is exact.
* Every scene here was machine-checked for: valid, distinct cards per deal; hole-card counts per
  game; scripted bots never at seat 0; quiz answers in range. The simulator's validator
  (`simulator.md` §6.2) and the "every scene completes" test (§6.4) are the final check.

### 1.3 Ids

* Game ids (decisions U3): `nlhe`, `plo4`, `plo5`, `plo8` (Omaha Hi-Lo 8-or-better, 4 cards),
  `plo5-8` (5-card Omaha Hi-Lo, shown as "Big O"). Positions: `UTG`, `HJ`, `CO`, `BTN`, `SB`, `BB`.
* Chapter ids: `basics`, `hands`, `odds`, `holdem-preflop`, `holdem-postflop`, `plo`, `plo5`,
  `hilo`, `practical`. Lesson ids: §3. Chart ids: §6. Deck ids: §7. Advice tier ids: §8.
* Lesson files: `content/lessons/NN-<id>.md`, NN = 01–35.

---

## 2. Research: how poker is taught, and the math

### 2.1 How Hold'em and Omaha are taught well

Surveyed approaches (books, training sites, card-room beginner classes; §12 lists sources):

1. **Rules before strategy, but quickly.** Good beginner material gets a learner through one full
   hand (blinds → four betting rounds → showdown) in the first session, with hand rankings as a
   reference rather than a wall to memorise. We follow that: a hand is played in lesson 3.
2. **Position and starting-hand selection are the first strategic skills.** Nearly every course
   (from Sklansky–Malmuth's groupings to modern 6-max "range charts") teaches "play fewer hands,
   play them aggressively, play more hands in late position" before any postflop theory. Charts
   by position are standard; the honest courses say they are simplified.
3. **Counting outs → pot odds → equity → EV** is the canonical math spine. The rule of 2 and 4
   is universal; good courses also show where it breaks (many outs) and the correction.
4. **Postflop is taught by concepts, not hand-by-hand rules:** continuation bets, board texture,
   value vs bluff, semi-bluffs with draws, pot control. Minimum defence frequency (MDF) and
   bluff-to-value ratios are the modern "theory" layer; they are a baseline, not a rule, against
   players who do not bluff enough.
5. **Exploiting player types** (rock, calling station, maniac, TAG, LAG) is how most real winnings
   happen at low stakes. Popular modern advice: start from a sound baseline, then deviate when the
   opponent shows a clear leak.
6. **Omaha is taught as "Hold'em with traps".** The first lesson is always the
   **exactly-two-from-your-hand** rule with examples of what is *not* a flush or straight. Then:
   hands run close preflop, so the money is made postflop; play hands that make the **nuts**
   (nut flushes, top sets, nut wraps); avoid "danglers" and non-nut draws; pot-limit changes bet
   sizing.
7. **Hi-Lo is taught around scooping.** Reading the low (8-or-better, A plays low, straights and
   flushes do not hurt the low), then: half a pot is not enough, so play hands that can **scoop**;
   beware **quartering** and **counterfeiting**; A-2 is the best low start but needs protection.
8. **Bankroll and variance** come last but are emphasised by every serious course: bb/100 win
   rate, standard deviation, rake, and why short samples lie.
9. **Spaced repetition** is widely used for hand-reading speed (rank the hands, find the nuts,
   count the outs). Decks are short and generated.

Design consequences for pokey: a common core (chapters 1–3) for both games; Hold'em strategy next
(more players start there and the concepts transfer); then Omaha as "what changes"; Hi-Lo last
among games; practical play to finish. Every strategy statement is framed as **a baseline plus how
to adjust against the bot styles** the simulator offers.

### 2.2 Hand-category frequencies

**5-card hands** (all C(52,5) = 2,598,960) and **7-card Hold'em** (best five of seven, all
C(52,7) = 133,784,560): exact, by exhaustive enumeration with pokey's reference evaluator. **Omaha**
(best hand using **exactly two** of the hole cards and three of a full five-card board) is
**simulated**, N = 10,000,000 deals each (standard error ≤ 0.016 percentage points).

| Hand | 5-card combos | 5-card % | 7-card combos | 7-card % | PLO4 ≈ % (sim) | PLO5 ≈ % (sim) |
|---|---:|---:|---:|---:|---:|---:|
| Straight flush (incl. royal) | 40 | 0.0015% | 41,584 | 0.0311% | 0.09% | 0.15% |
| Four of a kind | 624 | 0.0240% | 224,848 | 0.1681% | 0.48% | 0.72% |
| Full house | 3,744 | 0.1441% | 3,473,184 | 2.5961% | 6.35% | 9.56% |
| Flush | 5,108 | 0.1965% | 4,047,644 | 3.0255% | 6.74% | 9.60% |
| Straight | 10,200 | 0.3925% | 6,180,020 | 4.6194% | 11.29% | 15.24% |
| Three of a kind | 54,912 | 2.1128% | 6,461,620 | 4.8299% | 8.77% | 9.67% |
| Two pair | 123,552 | 4.7539% | 31,433,400 | 23.4955% | 36.85% | 37.63% |
| One pair | 1,098,240 | 42.2569% | 58,627,800 | 43.8225% | 26.45% | 16.66% |
| High card | 1,302,540 | 50.1177% | 23,294,460 | 17.4119% | 2.98% | 0.78% |

Royal flush: 4 five-card hands (1 in 649,740) and 4,324 seven-card hands (1 in 30,940, 4324/133784560 = 1/30940).

Teaching points: the ranking order follows the **5-card** frequencies; in 7-card Hold'em one pair
and even two pair are more common than "nothing"; in Omaha everyone holds more combinations (60 in
PLO4 = 6 two-card pairs × 10 board triples; 100 in PLO5), so the **average winning hand is much
stronger**: two pair is the single most common final hand, and a straight or better happens
≈ 25% of the time per player in PLO4 and ≈ 35% in PLO5 (sim).

### 2.3 Preflop probabilities (exact)

Hold'em: C(52,2) = 1,326 two-card combos; 169 classes: 13 pairs × 6 combos, 78 suited × 4, 78
offsuit × 12.

| Event | Exact | % |
|---|---|---:|
| Dealt a pocket pair | 78/1326 = 1/17 | 5.88% |
| Dealt suited cards | 312/1326 = 4/17 | 23.53% |
| Dealt AA (any specific pair) | 6/1326 = 1/221 | 0.45% |
| Dealt AKs / AKo / any AK | 2/663 · 2/221 · 8/663 | 0.30% · 0.90% · 1.21% |
| Dealt AA, KK, QQ or AK | 34/1326 = 1/39 | 2.56% |
| At a 6-max table, at least one player has AA | 1467/54145 | 2.71% |
| You hold KK: at least one of 5 opponents has AA | 563/23030 | 2.44% |
| Pocket pair flops a set or better (≥ 1 of the 2 unseen cards of your rank) | 144/1225 | 11.76% |
| Pocket pair makes at least a set by the river | 47/245 | 19.18% |
| Unpaired hand: flop contains at least one of your ranks | 227/700 | 32.43% |
| Suited hand flops a flush | 33/3920 | 0.84% |
| Suited hand flops a flush draw (exactly 2 of your suit) | 429/3920 | 10.94% |
| Suited hand makes a flush by the river (≥ 3 of 11 in 5 cards) | 19371/302680 | 6.40% |
| JTs (or any of 54s–JTs) flops a straight (incl. straight flush) | 256/19600 = 16/1225 | 1.31% |
| JTs flops an 8-out straight draw (two completing ranks, no straight yet) | 1881/19600 | 9.60% |
| JTs flops a gutshot (one completing rank) | 3258/19600 | 16.62% |
| AK flops a straight (needs Q-J-T exactly) | 64/19600 = 4/1225 | 0.33% |

Omaha preflop structure (PLO4: C(52,4) = 270,725 hands; PLO5: C(52,5) = 2,598,960):

| PLO4 suit pattern | Combos | Exact | % |
|---|---:|---|---:|
| Double-suited (2-2) | 36,504 | 2808/20825 | 13.48% |
| Single-suited (2-1-1) | 158,184 | 12168/20825 | 58.43% |
| Rainbow (1-1-1-1) | 28,561 | 2197/20825 | 10.55% |
| Three of a suit (3-1) | 44,616 | 3432/20825 | 16.48% |
| Four of a suit | 2,860 | 44/4165 | 1.06% |

| Omaha event | Exact | % |
|---|---|---:|
| PLO4 hand holds at least two aces | 6961/270725 | 2.57% |
| PLO4 hand holds at least one pair | 1349/4165 | 32.39% |
| PLO5 hand holds at least two aces | 2257/54145 | 4.17% |
| PLO5 hand holds at least one pair | 2053/4165 | 49.29% |

### 2.4 Outs and the rule of 2 and 4 (exact)

After the flop you have seen 5 cards in Hold'em (2 + 3), so **47** are unseen; on the turn **46**.
In PLO4 the denominators are **45** and **44**; in PLO5 **44** and **43**. (Other players' cards
are unknown, so they count as unseen. This is the standard convention.)

* Hit on the turn: n/47. Hit on the river (from the turn): n/46.
* Hit by the river, seeing both cards (e.g. all-in on the flop): 1 − (47−n)(46−n)/(47·46).
* Rule of 4 (flop, both cards): 4n %. Rule of 2 (one card): 2n %.
* **Corrected rule of 4** (taught in lesson 11): for n > 8, use 4n − (n − 8). It is within
  1.1 percentage points of exact for every n from 1 to 21.

| Outs | Turn n/47 | River n/46 | Both (exact) | Both % | Rule of 4 | Corrected | Rule of 2 |
|---:|---|---|---|---:|---:|---:|---:|
| 1 | 1/47 | 1/46 | 2/47 | 4.26% | 4% | 4% | 2% |
| 2 | 2/47 | 1/23 | 91/1081 | 8.42% | 8% | 8% | 4% |
| 3 | 3/47 | 3/46 | 135/1081 | 12.49% | 12% | 12% | 6% |
| 4 | 4/47 | 2/23 | 178/1081 | 16.47% | 16% | 16% | 8% |
| 5 | 5/47 | 5/46 | 220/1081 | 20.35% | 20% | 20% | 10% |
| 6 | 6/47 | 3/23 | 261/1081 | 24.14% | 24% | 24% | 12% |
| 7 | 7/47 | 7/46 | 301/1081 | 27.84% | 28% | 28% | 14% |
| 8 | 8/47 | 4/23 | 340/1081 | 31.45% | 32% | 32% | 16% |
| 9 | 9/47 | 9/46 | 378/1081 | 34.97% | 36% | 35% | 18% |
| 10 | 10/47 | 5/23 | 415/1081 | 38.39% | 40% | 38% | 20% |
| 11 | 11/47 | 11/46 | 451/1081 | 41.72% | 44% | 41% | 22% |
| 12 | 12/47 | 6/23 | 486/1081 | 44.96% | 48% | 44% | 24% |
| 13 | 13/47 | 13/46 | 520/1081 | 48.10% | 52% | 47% | 26% |
| 14 | 14/47 | 7/23 | 553/1081 | 51.16% | 56% | 50% | 28% |
| 15 | 15/47 | 15/46 | 585/1081 | 54.12% | 60% | 53% | 30% |
| 16 | 16/47 | 8/23 | 616/1081 | 56.98% | 64% | 56% | 32% |
| 17 | 17/47 | 17/46 | 646/1081 | 59.76% | 68% | 59% | 34% |
| 18 | 18/47 | 9/23 | 675/1081 | 62.44% | 72% | 62% | 36% |
| 19 | 19/47 | 19/46 | 703/1081 | 65.03% | 76% | 65% | 38% |
| 20 | 20/47 | 10/23 | 730/1081 | 67.53% | 80% | 68% | 40% |
| 21 | 21/47 | 21/46 | 756/1081 | 69.94% | 84% | 71% | 42% |

Percentages of n/47 and n/46: 9/47 = 19.15%, 9/46 = 19.57%, 8/47 = 17.02%, 8/46 = 17.39%,
4/47 = 8.51%, 4/46 = 8.70%, 15/47 = 31.91%, 15/46 = 32.61%.

Omaha examples (PLO4, unseen 45/44): 20-out wrap by the river 1 − C(25,2)/C(45,2) = **23/33 =
69.70%**, on the turn 20/45 = 4/9 = 44.44%; 13 outs 247/495 = 49.90%; 9 outs 4/11 = 36.36%;
8 outs 18/55 = 32.73%. PLO5 (unseen 44/43): 20 outs 335/473 = 70.82%; 9 outs 351/946 = 37.10%.

Common out counts (Hold'em): flush draw 9; open-ended straight draw 8; gutshot 4; two overcards 6;
flush draw + open-ender 15 (9 + 8 − 2 shared); pair → trips or two pair with both hole cards 5;
set → full house or quads on the turn 7, on the river 10.

### 2.5 Pot odds, required equity, bluffs and MDF (exact)

Let the pot be **P** before the opponent's bet and the bet be **B = b·P**.

* **Caller's required equity** (no future betting): B / (P + 2B) = b / (1 + 2b).
* **Bluffer's break-even fold rate**: B / (P + B) = b / (1 + b).
* **Minimum defence frequency** (how often you must continue so a pure bluff can't profit):
  MDF = P / (P + B) = 1 / (1 + b).
* **Balanced river bluff share** (bettor's range, so the caller is indifferent): b / (1 + 2b), the
  same number as the caller's required equity.

| Bet (fraction of pot) | Pot odds | Caller needs | Bluff needs folds | MDF |
|---|---|---|---|---|
| 1/4 | 5 : 1 | 1/6 = 16.67% | 1/5 = 20% | 4/5 = 80% |
| 1/3 | 4 : 1 | 1/5 = 20% | 1/4 = 25% | 3/4 = 75% |
| 1/2 | 3 : 1 | 1/4 = 25% | 1/3 = 33.33% | 2/3 = 66.67% |
| 2/3 | 2.5 : 1 | 2/7 = 28.57% | 2/5 = 40% | 3/5 = 60% |
| 3/4 | 2.33 : 1 | 3/10 = 30% | 3/7 = 42.86% | 4/7 = 57.14% |
| pot | 2 : 1 | 1/3 = 33.33% | 1/2 = 50% | 1/2 = 50% |
| 1.5× pot | 1.67 : 1 | 3/8 = 37.5% | 3/5 = 60% | 2/5 = 40% |
| 2× pot | 1.5 : 1 | 2/5 = 40% | 2/3 = 66.67% | 1/3 = 33.33% |

"Pot odds" is the ratio (pot after the bet) : (amount to call) = (1 + b) : b.

**Implied odds.** With equity e, a call C and a pot P (including the bet), the extra money X you
must win on average when you hit to break even is X = C/e − (P + C). Example (lesson 12): turn,
pot $10, bet $5, flush draw 9/46: X = 5·46/9 − 20 = 50/9 ≈ **$5.56**.

**Preflop price examples.** BB facing a BTN open to 2.5 bb (SB folded): pot 1.5 + 2.5 = 4 bb, call
1.5 bb → needs 1.5/5.5 = **3/11 = 27.27%**. BTN open-raise to 2.5 bb risks 2.5 to win 1.5: an
immediate profit with any two cards needs the blinds to fold 2.5/4 = **5/8 = 62.5%**.

### 2.6 Pot-limit: the maximum bet and raise

**Rule.** The most you may raise *to* = the bet you face + (the pot after you call). With nothing
in yet this street: raise-to = 3 × (last bet) + (everything else in the pot), the common "three
times the bet plus the rest" shortcut. A pot-sized **bet** (nobody has bet) = the pot.

Verified examples (in bb; the engine works in cents):

| Spot | Calculation | Max raise to |
|---|---|---:|
| Blinds 0.5/1, UTG first in | call 1 → pot 2.5; 1 + 2.5 | **3.5 bb** ($3.50 at $0.50/$1) |
| Blinds 1/2 (chips), UTG first in | call 2 → pot 5; 2 + 5 | **7** |
| Pot 100, opponent bets 50 | call 50 → pot 200; 50 + 200 | **250** |
| Blinds 1/2, UTG limps, BB raises (has 2 in) | call 0 → pot 5; 2 + 5 | **7** |
| Blinds 1/2, UTG pot-raises to 7, SB (has 1 in) re-pots | call 6 → pot 16; 7 + 16 | **23** |

NL: minimum bet 1 bb; a raise must increase the bet by at least the size of the previous bet or
raise on this street; maximum = all-in. An all-in for less than a full raise does not reopen the
betting for players who have already acted (standard rule; the engine's decision).

### 2.7 Classic Hold'em preflop matchups (exact, all 1,712,304 boards; ties split)

| Matchup (exact cards) | Hand A equity | Exact | Lesson |
|---|---:|---|---|
| {{As Ah}} vs {{Ks Kh}} (suits shared) | 82.64% | 707495/856152 | 17 |
| {{Ah Ad}} vs {{Ks Kc}} (no shared suit) | 81.26% | 29603/36432 | 17 |
| {{As Ah}} vs {{Ad Kd}} | 87.86% | 3008843/3424608 | 17 |
| {{Kh Kd}} vs {{As Kc}} | 70.01% | 299687/428076 | 17 |
| {{As Ks}} vs {{Qh Qd}} | 46.21% | 197833/428076 | 17 |
| {{As Kd}} vs {{Qh Qc}} | 42.84% | 183367/428076 | 17 |
| {{As Kd}} vs {{2h 2c}} | 46.96% | 201023/428076 | 17 |
| {{As Ks}} vs {{2h 2c}} | 50.08% | 1715189/3424608 | 17 |
| {{8h 8d}} vs {{As Kc}} | 55.57% | 6895/12408 | 17 |
| {{8h 8s}} vs {{Js Ts}} | 50.42% | 1726519/3424608 | 17 |
| {{Qh Qd}} vs {{Js Ts}} | 81.11% | 252533/311328 | 17 |
| {{As Kd}} vs {{Kh Qc}} (domination) | 74.17% | 846655/1141536 | 17 |
| {{As Kd}} vs {{Ah Qc}} (domination) | 74.02% | 1267381/1712304 | 17 |
| {{As Kd}} vs {{Jh Th}} | 58.82% | 671453/1141536 | 17 |
| {{As Ks}} vs {{8h 7h}} | 60.69% | 1039199/1712304 | 17 |
| {{Js Ts}} vs {{2h 2c}} | 53.98% | 168053/311328 | 17 |
| {{As Kd}} vs {{7h 2c}} | 67.00% | 764855/1141536 | 17 |

**Versus one random hand** (exact, every opponent combo and every board; aggregated to classes;
all combos of a class have the same value):

| Hand | Equity | Exact |
|---|---:|---|
| AA | 85.20% | 893604787/1048786200 |
| KK | 82.40% | 864154519/1048786200 |
| QQ | 79.93% | 279414697/349595400 |
| AKs | 67.04% | 468769901/699190800 |
| AKo | 65.32% | 182684773/279676320 |
| AQo | 64.43% | 386144137/599306400 |
| A5s | 59.92% | 418975583/699190800 |
| K9o | 57.81% | 808431317/1398381600 |
| JTs | 57.53% | 1206688453/2097572400 |
| T9s | 54.03% | 323790437/599306400 |
| 22 | 50.33% | 263948123/524393100 |
| 76s | 45.37% | 1903411309/4195144800 |
| 72o | 34.58% | 725417041/2097572400 |
| 32o (the worst) | 32.30% | 271033439/839028960 |

The full 169-class table (`vsrand169.json`, exact fractions) is the data for chart `equity-169`.

Postflop examples used in lessons (exact, all remaining turn-river pairs, 990 boards):

* {{Jh Th}} (flush + open-ended draw) vs {{As Ad}} on {{9h 8c 2h}}: **557/990 = 56.26%** for the draw.
* {{Ah Kh}} (two overcards, backdoor flush) vs {{Qs Qc}} on {{9h 8c 2d}}: **280/990 = 28.28%**.
* {{7h 7d}} (set) vs {{As Ks}} (top pair) on {{Kh 7c 2d}}: **974/990 = 98.38%** for the set.

### 2.8 PLO hand-class equities, and why they run closer

Heads-up, exact (every board; PLO4: 1,086,008 boards; PLO5: 850,668):

| Matchup | A's equity | Exact |
|---|---:|---|
| {{As Ah Ks Kh}} (AAKK ds) vs {{Jd Tc 9d 8c}} (JT98 ds) | 61.55% | 668445/1086008 |
| {{As Ah Ks Kh}} vs {{Qd Qc Jd Jc}} | 63.38% | 344159/543004 |
| {{As Ah 7c 2d}} (AA + rags) vs {{Kd Kc Qd Jc}} (KKQJ ds) | **57.20%** | 44373/77572 |
| {{As Ah 7c 2d}} vs {{Kd Qc Jd Tc}} (KQJT ds) | 52.11% | 10106/19393 |
| {{As Ah 7c 2d}} vs {{9h 8h 7d 6d}} (9876 ds) | 50.85% | 481/946 |
| {{As Ah Kd Qc}} vs {{Jh Th 9c 8c}} | 53.47% | 580663/1086008 |
| {{Ah Ad 8c 3s}} vs {{Ks Kh Qs Jh}} | 57.29% | 622121/1086008 |
| {{As Ah Ks Kh}} vs {{7h 6h 5c 4c}} | 60.68% | 4279/7052 |
| PLO5 {{As Ah Ks Qh 9c}} vs {{Jd Td 9h 8c 7c}} | 55.10% | 312477/567112 |
| PLO5 {{As Ah 7c 4d 2s}} vs {{Kd Kc Qd Jc Th}} | 51.78% | 146827/283556 |

Versus one random hand (simulated):

| Hand | ≈ equity | N |
|---|---:|---:|
| {{As Ah Ks Kh}} AAKK ds | ≈ 70.6% | 2,000,000 |
| {{As Ah 8d 3c}} AA + rags | ≈ 61.6% | 2,000,000 |
| {{As Ah 7c 2d}} AA + rags (rainbow) | ≈ 61.2% | 2,000,000 |
| {{Kd Qc Jd Tc}} KQJT ds | ≈ 59.2% | 2,000,000 |
| {{Jh Th 9c 8c}} JT98 ds | ≈ 55.7% | 2,000,000 |
| {{Ah Ks 8d 3c}} unconnected, rainbow | ≈ 47.2% | 2,000,000 |
| {{7h 6h 5c 4c}} low rundown ds | ≈ 47.1% | 2,000,000 |
| {{9s 8h 4d 2c}} junk | ≈ 39.1% | 2,000,000 |

Compare Hold'em: AA vs KK 81–83%, AA vs a random hand 85.2%. In Omaha the best hand vs a random
hand is only ≈ 70.6%, and AA with rags vs a good KK hand is 57.2%. **Why equities run closer:** each
player makes 60 five-card hands (PLO5: 100) instead of 21, so the trailing hand has many more ways
to make a straight, flush or set; and the exactly-two rule makes a big pair only "one pair plus two
side cards", so side cards (suits, connectedness) carry most of the value.

Postflop PLO example: top set {{9s 9h 4c 3d}} vs the 20-out wrap {{Js Td 7c 6h}} on {{9d 8s 2c}}:
the set has **187/410 = 45.61%** (exact, 820 boards); the wrap is the favourite.

### 2.9 Hi-Lo (8-or-better): qualification, counterfeiting, scooping, quartering

A low needs five **different** ranks 8 or lower (A counts low), using **exactly two** hole cards and
three board cards; straights and flushes do not spoil a low. So the **board** must contain at least
three different ranks from A–8. Exact (rank-level enumeration with card multiplicities):

| Event | Exact | % |
|---|---|---:|
| A 5-card board allows a low (≥ 3 distinct ranks A–8) | 664/1105 | 60.09% |
| Flop has 3 distinct low ranks | 896/5525 | 16.22% |
| Flop has at least 2 distinct low ranks | 3472/5525 | 62.84% |
| Turn (4 cards) has at least 3 distinct low ranks | 15104/38675 | 39.05% |
| A random PLO8 (4-card) hand makes a low by the river | 20881856/59984925 | 34.81% |
| A random Big O (5-card) hand makes a low | 5106015296/11865018165 | 43.03% |
| A-2 + two high cards (e.g. {{As 2d Kc Kh}}) makes a low | 13028/35673 | 36.52% |
| A-2-3 + one high card makes a low | 11777/23782 | 49.52% |
| A-2-3-4 makes a low | 18937/35673 | 53.09% |
| Big O: A-2 + three high cards | 586304/1533939 | 38.22% |
| Big O: A-2-3 + two high cards | 71864/139449 | 51.53% |

(The A-2 hand needs three different low board ranks *other than A and 2*, which is why it makes a
low less often than the board allows one: an A or 2 on the board is "counterfeit" for it.)

**Counterfeiting** (exact, card level, 990 turn-river pairs): holding {{As 2d Kc Kh}} on a
{{3c 4h 8s}} flop you have the nut low now (8-4-3-2-A); by the river you still have the nut low
(including ties) on **765/990 = 17/22 = 77.27%** of run-outs. Holding {{As 2d 3c Kh}} on
{{4c 5h 8s}} you keep the nut low on **990/990 = 100%** (the 3 protects you). Chance an A or 2
arrives in two cards from the first spot: 1 − C(39,2)/C(45,2) = **83/330 = 25.15%**.

**Scoop and quarter.** The pot splits in half between the best high and the best qualifying low;
with no low, high takes all. Ties split that half. Example (money in cents): three players put in
4,000 each (pot 12,000). If you win high alone and tie the low with one player, you get 6,000 +
3,000 = **9,000**. If you only tie the low, you get **3,000** back: a **quarter**, a net loss of
1,000. Odd chips: when a pot can't split evenly, the odd chip of a hi-lo split goes to the **high**
half; within a half, to the first tied player left of the button (standard card-room rule; the
engine's decision, cents make it rare).

Hi-lo heads-up (exact, pot share including scoops and quarters):

| Matchup (PLO8) | A's pot share | A scoops | B scoops | Boards with a quarter |
|---|---:|---:|---:|---:|
| {{As 2s Kd Kc}} vs {{Qh Qd Jh Td}} | 65.63% (203641/310288) | 629,226 | 289,747 | 0 |
| {{As 2s 3d Kc}} vs {{Kh Kd Qh Qd}} | 51.41% (14501/28208) | 365,205 | 334,636 | 0 |
| {{Ah 2h 3s Ks}} vs {{9d 8d 7c 6c}} | 58.53% (2542513/4344032) | 439,966 | 254,779 | 243 |
| {{As 2s 3d Kc}} vs {{Ad 2d 7h 7c}} | 52.59% (285555/543004) | 365,082 | 271,562 | **279,810 (25.77%)** |

(of 1,086,008 boards each). Hi-lo vs a random hand (simulated, N = 2,000,000 each):
{{As 2s Kd Kc}} ≈ 64.9%, {{Ad 2d Qh Jh}} ≈ 60.4%, {{As 2s 3d Kc}} ≈ 60.1%, {{Ah 2h 3s 4s}}
≈ 57.3%, {{Kd Kc Qh Qd}} ≈ 52.6%, {{9d 8d 7c 6c}} ≈ 49.1%.

### 2.10 Bankroll, variance, rake (models; assumptions stated)

These are **models**, not exact facts about any site. The arithmetic under each stated assumption is
exact; the assumptions are teaching values.

* **Win rate** in bb/100 (big blinds won per 100 hands). **Standard deviation** σ in bb/100:
  typical reported values are 80–100 for 6-max NLHE and 140–180 for PLO (cited, not computed);
  pokey uses **σ = 100 (NLHE)** and **σ = 160 (PLO)** as teaching values.
* **95% interval** for a measured win rate after N hands: ± 1.96 σ / √(N/100). σ = 100: N = 1,000
  → ± 62.0; 10,000 → ± **19.6**; 30,000 → ± 11.3; 100,000 → ± 6.2 bb/100. σ = 160: 10,000 → ± 31.4;
  100,000 → ± 9.9.
* **Risk of ruin** (normal approximation, never refilling): RoR = exp(−2 · wr · B / σ²), wr and σ
  in bb/100, B in bb. wr = 5, σ = 100: B = 2,000 bb (20 buy-ins) → 13.5%; 3,000 → **4.98%**;
  4,000 → 1.83%. wr = 2, σ = 100, B = 3,000 → 30.1%. PLO wr = 5, σ = 160: 4,000 → 21.0%; 6,000 →
  9.60%. (exp is irrational: shown to 3 significant figures, not pinned as fractions.)
* **Rake model, online** ($0.50/$1 6-max, 75 hands/hour): the site takes 5% of pots that see a
  flop (cap $3, not reached), average raked pot $12, 55% of hands see a flop. Table rake per hand =
  0.05 × 1200¢ × 0.55 = **33¢**; your share (1 of 6) = **5.5¢ per hand = 5.5 bb/100 = $4.13 an
  hour** (412.5¢).
* **Rake model, live** ($1/$2 9-handed, 30 hands/hour): average rake 450¢ a hand. Your share =
  50¢ a hand = **25 bb/100 = $15 an hour**, plus tips.

Consequence taught in lesson 33: a player who would win 5 bb/100 before rake **loses** online under
this model; live, the rake is larger than most players' edge. Choose low-rake games, and avoid
calling small pots you can't win.

---

## 3. Course map

35 lessons, 9 chapters, ≈ 4 hours in total. All lessons are open (no gating); a ✔ marks a
checkpoint (quiz-only score). `chapters.json` (summary text is final):

| # | Chapter id | Title | Summary | Lessons |
|---|---|---|---|---|
| 1 | `basics` | Basics | The table, the blinds, one full hand, how betting works, and who wins the pot. | `welcome`, `table-and-positions`, `a-hand-of-holdem`, `betting-structures`, `pots-and-showdown` |
| 2 | `hands` | Hands and boards | Which hand beats which, how often each happens, and how to read any board. | `hand-rankings`, `reading-the-board`, `finding-the-nuts` |
| 3 | `odds` | Odds and outs | The numbers every decision rests on: outs, the rule of 2 and 4, pot odds and EV. | `starting-odds`, `counting-outs`, `rule-of-2-and-4`, `pot-odds`, `equity-and-ev` |
| 4 | `holdem-preflop` | Hold'em: before the flop | Position, which hands to open, and what to do when someone raises. | `position`, `opening-ranges`, `facing-a-raise`, `preflop-matchups` |
| 5 | `holdem-postflop` | Hold'em: after the flop | Continuation bets, value and bluffs, draws, and the turn and river. | `c-betting`, `value-and-bluffs`, `playing-draws`, `turn-and-river` |
| 6 | `plo` | Pot-Limit Omaha | Four cards, exactly two: the rules, the hands, and why the nuts matter. | `omaha-rules`, `plo-starting-hands`, `plo-postflop`, `plo-outs-and-wraps` |
| 7 | `plo5` | Five-card PLO | One more card: what changes, and what doesn't. | `plo5-basics`, `plo5-strategy` |
| 8 | `hilo` | Hi-Lo | Two pots in one: lows, scoops, quarters and the hands that win both ways. | `hilo-rules`, `scoop-and-quarter`, `hilo-starting-hands`, `big-o` |
| 9 | `practical` | Playing well | Player types, bankroll and rake, real-table manners, and the final exam. | `player-types`, `bankroll-and-rake`, `playing-for-real`, `final-exam` ✔ |

| NN | Lesson id | Title | Game | Min |
|---|---|---|---|---|
| 01 | `welcome` | Welcome: poker is played against people | — | 4 |
| 02 | `table-and-positions` | The table, the button and the blinds | nlhe | 6 |
| 03 | `a-hand-of-holdem` | One hand of Hold'em, start to finish | nlhe | 7 |
| 04 | `betting-structures` | No-limit and pot-limit | nlhe/plo4 | 8 |
| 05 | `pots-and-showdown` | Showdown, split pots and side pots | nlhe | 6 |
| 06 | `hand-rankings` | Hand rankings, and how rare each hand is | — | 6 |
| 07 | `reading-the-board` | Reading the board: best five of seven | nlhe | 7 |
| 08 | `finding-the-nuts` | Finding the nuts | nlhe | 7 |
| 09 | `starting-odds` | How often things happen | nlhe | 6 |
| 10 | `counting-outs` | Counting outs | nlhe | 7 |
| 11 | `rule-of-2-and-4` | The rule of 2 and 4 (and when it lies) | nlhe | 6 |
| 12 | `pot-odds` | Pot odds: what a call needs | nlhe | 8 |
| 13 | `equity-and-ev` | Equity, EV and folding equity | nlhe | 9 |
| 14 | `position` | Position: why the button prints money | nlhe | 6 |
| 15 | `opening-ranges` | Which hands to open, seat by seat | nlhe | 8 |
| 16 | `facing-a-raise` | Someone raised: 3-bet, call or fold | nlhe | 9 |
| 17 | `preflop-matchups` | Classic matchups: coin flips and domination | nlhe | 6 |
| 18 | `c-betting` | The continuation bet and board texture | nlhe | 8 |
| 19 | `value-and-bluffs` | Value bets, bluffs and bet sizes | nlhe | 9 |
| 20 | `playing-draws` | Playing draws: semi-bluffs and implied odds | nlhe | 8 |
| 21 | `turn-and-river` | The turn and the river | nlhe | 9 |
| 22 | `omaha-rules` | Omaha: four cards, exactly two | plo4 | 7 |
| 23 | `plo-starting-hands` | PLO starting hands | plo4 | 8 |
| 24 | `plo-postflop` | PLO after the flop: play the nuts | plo4 | 9 |
| 25 | `plo-outs-and-wraps` | Wraps, redraws and Omaha outs | plo4 | 7 |
| 26 | `plo5-basics` | Five-card PLO: what changes | plo5 | 6 |
| 27 | `plo5-strategy` | Five-card PLO strategy | plo5 | 7 |
| 28 | `hilo-rules` | Hi-Lo: reading the low | plo8 | 8 |
| 29 | `scoop-and-quarter` | Scoops, quarters and counterfeits | plo8 | 8 |
| 30 | `hilo-starting-hands` | Hi-Lo starting hands | plo8 | 7 |
| 31 | `big-o` | Big O: five-card Hi-Lo | plo5-8 | 5 |
| 32 | `player-types` | Reading the table: five player types | nlhe/plo4 | 9 |
| 33 | `bankroll-and-rake` | Win rate, swings, bankroll and rake | — | 9 |
| 34 | `playing-for-real` | Playing for real: live and online | — | 7 |
| 35 | `final-exam` ✔ | Final exam | all | 10 |

---

## 4. Lessons

Each lesson: front matter, objectives, final prose, scenes, quiz. `sources:` keys refer to
`content/sources.json` (§12).

### Lesson 1: `welcome`: Welcome: poker is played against people

**Front matter:** `chapter: basics` · `minutes: 4` · summary: "You play against the other players, not the house. Skill decides who wins over time."

**Objectives**

* Know that poker is played against other players, and the card room earns money from the **rake**.
* Know the four games in pokey: No-Limit Hold'em, Pot-Limit Omaha (4 and 5 cards), and Hi-Lo.
* Know how the app works: lessons, charts, flashcards and the table.

**Lesson**

Most casino games are you against the house, and the house edge is built into the rules. **Poker
is different.** You play against the other people at the table, and the chips you win come from
them. The card room doesn't care who wins: it takes a small cut of each pot, called the **rake**.

That changes everything about how to learn it. There is no "basic strategy" that beats a fixed
edge. Instead, the money flows from players who make more mistakes to players who make fewer. Your
goal in this course is to make fewer mistakes than the people you play against, and enough fewer to
pay the rake.

You'll learn four games that share one engine:

* **No-Limit Texas Hold'em (NLHE)**: two private cards each, five shared cards. The most played
  poker game in the world.
* **Pot-Limit Omaha (PLO)**: four private cards, and you must use **exactly two**. Bigger hands,
  bigger swings.
* **Five-card PLO (PLO5)**: the same with five cards.
* **Omaha Hi-Lo**: the pot is split between the best high hand and the best low hand.

How the app helps:

* **Learn**: short lessons like this one. Open **Show the math** boxes when you're curious; you can
  skip them and still follow every lesson.
* **Charts**: reference tables: hand frequencies, outs, pot odds, starting hands.
* **Flashcards**: quick drills that come back just before you'd forget them.
* **Play**: a six-seat table against bots with different styles. Before you act, it can show your
  chances, the price you're getting and a verdict on your choice.

:::tip
pokey uses play money only. It's for learning: no real-money gambling, ever. If gambling stops being
fun, stop, and talk to someone.
:::

**Simulator scene**

```scene
id: l01-s1
version: 1
title: "Watch a hand"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: rock}
  - {seat: 2, kind: bot, style: station}
  - {seat: 3, kind: bot, style: rock}
  - {seat: 4, kind: bot, style: rock}
  - {seat: 5, kind: bot, style: tag}
button: 0
adviceMode: never
steps:
  - id: deal
    text: "You're on the **button** with {{Ah Kd}}. The players before you are folding. Tap **Next** when it's your turn."
    deals: [{hole: {0: [Ah, Kd], 5: [9c, 8c], 2: [Qs, 6h]}, board: [Kh, 7s, 2d, Jc, 4h]}]
    script: [{seat: 3, type: fold}, {seat: 4, type: fold}, {seat: 5, type: fold}]
    allowedActions: []
    completeWhen: {acknowledged: true}
    advance: button
  - id: raise
    text: "Ace-king is a strong start. Tap **Raise** to $2.50."
    script: [{seat: 1, type: fold}, {seat: 2, type: call}]
    allowedActions: [raise]
    expect: [{type: raise, minTo: 250, maxTo: 250}]
    completeWhen: {action: {type: raise}}
  - id: finish
    text: "Keep playing. When it's your turn, **bet** or **check**: the station calls a lot."
    allowedActions: [check, bet]
    completeWhen: {street: complete}
  - id: wrap
    text: "Your pair of kings won the pot from the player in the big blind. Every chip you won came from another player. (Real card rooms also take a small rake; lesson 33.)"
    allowedActions: []
    completeWhen: {acknowledged: true}
    advance: button
```

```quiz
- q: Who do you play against in poker?
  options: ["The house", "The other players", "The dealer", "A paytable"]
  answer: 1
  explain: "The chips you win come from the other players. The card room takes the rake."
- q: How does a card room make money from a poker game?
  options: ["A house edge on every bet", "The rake: a small cut of each pot", "It wins the hands nobody claims", "It doesn't"]
  answer: 1
  explain: "The rake. It is why you need to be better than your opponents by enough to pay it."
- q: In Omaha, how many of your private cards must you use?
  options: ["Any number", "At least one", "Exactly two", "All four"]
  answer: 2
  explain: "Exactly two from your hand and exactly three from the board."
```

---

### Lesson 2: `table-and-positions`: The table, the button and the blinds

**Front matter:** `chapter: basics` · `minutes: 6` · summary: "Six seats, a moving button, two forced bets, and the order everyone acts in."

**Objectives**

* Name the six seats of a 6-max table: UTG, HJ, CO, BTN, SB, BB.
* Know what the blinds are and why they exist.
* Know the order of action before and after the flop.

**Lesson**

pokey's table has **six seats**, the most common online format ("6-max"). A white disc, the
**dealer button**, marks the seat that acts last after the flop. It moves one seat clockwise every
hand, so everyone takes turns in every seat.

The two seats to the left of the button post forced bets before the cards are dealt:

* **Small blind (SB)**: half a big blind. At pokey's default stakes that's **$0.50**.
* **Big blind (BB)**: **$1**. "Stakes $0.50/$1" means these two blinds.

Blinds exist so there is always something to win. Without them, everyone could wait for aces.

The other seats have names too, counting back from the button:

| Seat | Name | Acts before the flop |
|---|---|---|
| 3 left of the button | **UTG** ("under the gun") | first |
| 4 | **HJ** (hijack) | second |
| 5 | **CO** (cutoff) | third |
| button | **BTN** | fourth |
| 1 left of the button | **SB** | fifth |
| 2 left of the button | **BB** | last |

**Before the flop**, the action starts with UTG (the blinds have already "bet"), goes clockwise, and
the big blind acts last. **After the flop**, the action starts with the first player still in the
hand to the left of the button, so the **button acts last** on every later street. Acting last is a
big advantage: you see what everyone did before you decide. That's lesson 14.

We'll measure everything in **big blinds (bb)**. Each player starts with **100 bb** ($100).

:::tip
Your seat is always drawn at the bottom of the screen. The button disc moves; your chair doesn't.
:::

**Simulator scene**

```scene
id: l02-s1
version: 1
title: "Find the seats"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: lag}
  - {seat: 2, kind: bot, style: station}
  - {seat: 3, kind: bot, style: maniac}
  - {seat: 4, kind: bot, style: tag}
  - {seat: 5, kind: bot, style: rock}
button: 1
adviceMode: never
steps:
  - id: button
    text: "Find the **dealer button**: the white disc in front of one seat. Tap **Next** when you see it."
    advance: button
    completeWhen: {acknowledged: true}
  - id: bb
    text: "The highlighted player is in the **big blind**. Their $1 is already in front of them."
    advance: button
    highlight: [seat-3]
    completeWhen: {acknowledged: true}
  - id: utg
    text: "The highlighted player is **UTG**: first to act before the flop."
    advance: button
    highlight: [seat-4]
    completeWhen: {acknowledged: true}
  - id: you
    text: "You're in the **cutoff**, one seat before the button. Only the button and the blinds act after you before the flop."
    allowedActions: []
    completeWhen: {acknowledged: true}
    advance: button
```

```quiz
- q: Which seat acts last after the flop?
  options: ["Big blind", "Under the gun", "The button", "Small blind"]
  answer: 2
  explain: "After the flop the action starts left of the button, so the button acts last."
- q: At $0.50/$1, how much does the small blind post?
  options: ["$0.25", "$0.50", "$1", "Nothing"]
  answer: 1
  explain: "The small blind is half the big blind: $0.50."
- q: Who acts first before the flop at a 6-max table?
  options: ["Small blind", "Big blind", "UTG", "The button"]
  answer: 2
  explain: "UTG, the seat to the left of the big blind. The big blind acts last before the flop."
```

---

### Lesson 3: `a-hand-of-holdem`: One hand of Hold'em, start to finish

**Front matter:** `chapter: basics` · `minutes: 7` · summary: "Four betting rounds, five actions, one pot."

**Objectives**

* Know the four betting rounds: preflop, flop, turn, river.
* Use the five actions: fold, check, call, bet, raise.
* Know when a betting round ends.

**Lesson**

Every player gets **two cards** face down: your **hole cards**. Then there are up to four rounds of
betting, with shared **community cards** (the **board**) dealt between them:

1. **Preflop**: after the hole cards.
2. **Flop**: three board cards, then a round of betting.
3. **Turn**: a fourth card, then betting.
4. **River**: a fifth card, then the last round.

At the end, players still in the hand show down, and the best five-card hand from each player's two
cards plus the five on the board wins the **pot**.

On your turn you have up to five choices:

* **Fold**: give up the hand. You lose what you've put in, and nothing more.
* **Check**: pass without betting. Only possible if nobody has bet this round.
* **Bet**: put chips in when nobody has yet.
* **Call**: match the current bet.
* **Raise**: increase the current bet; others must call the new amount, raise again or fold.

A round ends when everyone still in has put in the same amount (or is all-in) and everyone has had
a chance to act. If everyone but one player folds, that player wins the pot immediately, with no
showdown and without showing their cards. **Most pots are won that way.**

**Simulator scene**

```scene
id: l03-s1
version: 1
title: "Play a full hand"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: tag}
  - {seat: 2, kind: bot, style: rock}
  - {seat: 3, kind: bot, style: station}
  - {seat: 4, kind: bot, style: rock}
  - {seat: 5, kind: bot, style: rock}
button: 1
adviceMode: never
steps:
  - id: preflop
    text: "Everyone before you folded. With {{Qs Qd}}, **raise** to $2.50."
    deals: [{hole: {0: [Qs, Qd], 3: [Jh, 9h]}, board: [Qh, 8c, 3s, 2d, Kc]}]
    script: [{seat: 4, type: fold}, {seat: 5, type: fold}]
    allowedActions: [raise]
    expect: [{type: raise, minTo: 250, maxTo: 250}]
    completeWhen: {action: {type: raise}}
  - id: flop
    text: "The button and small blind fold; the big blind calls. The flop gives you three queens. The big blind checks. **Bet** about half the pot."
    script: [{seat: 1, type: fold}, {seat: 2, type: fold}, {seat: 3, type: call}, {seat: 3, type: check}]
    allowedActions: [bet, check]
    allowedSizes: [half]
    expect: [{type: bet}]
    completeWhen: {action: {type: bet}}
  - id: finish
    text: "The big blind calls. Play the turn and river however you like."
    script: [{seat: 3, type: call}]
    allowedActions: [check, bet, call, raise, fold]
    completeWhen: {street: complete}
  - id: wrap
    text: "Four rounds: preflop, flop, turn, river. Each one ended when the bets were equal."
    allowedActions: []
    completeWhen: {acknowledged: true}
    advance: button
```

```quiz
- q: How many community cards are on the board by the river?
  options: ["3", "4", "5", "7"]
  answer: 2
  explain: "Three on the flop, one on the turn, one on the river."
- q: Someone has bet. Which action is NOT available to you?
  options: ["Call", "Raise", "Check", "Fold"]
  answer: 2
  explain: "You can only check when nobody has bet in this round."
- q: Everyone folds to your bet on the turn. What happens?
  options: ["The river is dealt anyway", "You win the pot without showing", "You must show your cards", "The pot is split"]
  answer: 1
  explain: "The last player left wins at once. You never have to show a hand that wasn't called."
```

---

### Lesson 4: `betting-structures`: No-limit and pot-limit

**Front matter:** `chapter: basics` · `minutes: 8` · summary: "How much you may bet: anything in no-limit, up to the pot in pot-limit."

**Objectives**

* Know the minimum bet and minimum raise in no-limit.
* Compute the largest legal raise in pot-limit.
* Know why Hold'em is usually no-limit and Omaha pot-limit.

**Lesson**

The game's **betting structure** sets how much you may bet.

**No-limit (NL)** is used for Hold'em in pokey.

* The smallest bet is **one big blind**.
* A raise must be at least as big as the last bet or raise in this round. If someone bets $4, you
  may raise to $8 or more. If someone then raises to $20 (a raise of $12 more), the next raise must
  go to at least $32.
* The largest bet is **everything you have**: you're **all-in**.

**Pot-limit (PL)** is used for Omaha. Small bets work the same way, but the most you may bet is the
size of the pot, and the most you may raise is worked out like this:

> **Call first, then raise by the size of the whole pot.**

Example: the pot is $10 and your opponent bets $5. First imagine you call: $5 more makes the pot
$20. Now you may raise by $20. So the most you can raise **to** is $5 + $20 = **$25**.

Before the flop, the blinds count as bets. At $0.50/$1, a pot-size raise from UTG is: call $1, pot
becomes $2.50, raise $2.50 more: **raise to $3.50**. The app has a **Pot** button that does this for you.

Why the difference? Omaha hands are close in strength and draws are huge, so with no limit the
game turns into all-in preflop gambling. Pot-limit keeps bets in proportion and rewards play on
later streets.

:::math Pot-limit maximum
Let *F* be the bet you face, *you* the amount you've already put in this round, and *P* everything in
the pot including all bets this round. Then

* to call: *c* = *F* − *you*
* max raise **to** = *F* + (*P* + *c*)

When you've put nothing in this round, that's **3 × F + (everything else)**. Examples: pot 100,
bet 50: 3 × 50 + 100 = 250. UTG at 1/2: 3 × 2 + 1 = 7. A pot-sized **bet** (nobody has bet) equals the
pot.
:::

:::tip
In a live card room you can say "**pot**" and let the dealer work it out. Saying a number and then
putting out a different amount is a **string bet**; make your bet in one motion.
:::

**Simulator scenes**

```scene
id: l04-s1
version: 1
title: "Minimum raise in no-limit"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: rock}
  - {seat: 2, kind: bot, style: rock}
  - {seat: 3, kind: bot, style: rock}
  - {seat: 4, kind: bot, style: rock}
  - {seat: 5, kind: bot, style: tag}
button: 0
adviceMode: never
steps:
  - id: minraise
    text: "The cutoff raised to $3, a raise of $2. What's the smallest re-raise? Tap **Raise** and pick **Min**."
    deals: [{hole: {0: [Ks, Kh], 5: [Ac, Jc]}}]
    script: [{seat: 3, type: fold}, {seat: 4, type: fold}, {seat: 5, type: raise, to: 300}]
    allowedActions: [raise]
    allowedSizes: [min]
    expect: [{type: raise, minTo: 500, maxTo: 500}]
    completeWhen: {action: {type: raise}}
  - id: wrap
    text: "The minimum is $5: the $3 bet plus another $2. (A bigger raise is usually better: lesson 16.)"
    allowedActions: []
    completeWhen: {acknowledged: true}
    advance: button
```

```scene
id: l04-s2
version: 1
title: "The pot button in PLO"
game: plo4
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: rock}
  - {seat: 2, kind: bot, style: rock}
  - {seat: 3, kind: bot, style: tag}
  - {seat: 4, kind: bot, style: rock}
  - {seat: 5, kind: bot, style: station}
button: 3
adviceMode: never
steps:
  - id: pot
    text: "Pot-limit Omaha. You're first to act with {{As Ah Ks Qh}}. Tap **Raise**, then **Pot**. How much is it?"
    deals: [{hole: {0: [As, Ah, Ks, Qh]}}]
    script: [{seat: 1, type: fold}, {seat: 2, type: fold}]
    allowedActions: [raise]
    allowedSizes: [pot]
    expect: [{type: raise, minTo: 350, maxTo: 350}]
    completeWhen: {action: {type: raise}}
  - id: wrap
    text: "$3.50: call $1 (the pot becomes $2.50), then raise $2.50."
    allowedActions: []
    completeWhen: {acknowledged: true}
    advance: button
```

```quiz
- q: "No-limit: blinds $0.50/$1. A player bets $4, another raises to $10. What is the smallest re-raise?"
  options: ["$14", "$16", "$20", "$11"]
  answer: 1
  explain: "The last raise was $6 ($4 → $10), so you must raise by at least $6: to $16."
- q: "Pot-limit: the pot is $100 and your opponent bets $50. What is the most you can raise to?"
  options: ["$150", "$200", "$250", "$300"]
  answer: 2
  explain: "Call $50 (pot $200), then raise $200: $50 + $200 = $250. Shortcut: 3 × 50 + 100."
- q: "Pot-limit, nobody has bet on the flop and the pot is $12. What is the biggest bet?"
  options: ["$6", "$12", "$24", "All-in"]
  answer: 1
  explain: "A pot-sized bet is the pot: $12."
```

---

### Lesson 5: `pots-and-showdown`: Showdown, split pots and side pots

**Front matter:** `chapter: basics` · `minutes: 6` · summary: "Who shows first, when the pot splits, and what happens when someone is all-in."

**Objectives**

* Know who shows first at showdown and that "the cards speak".
* Split a pot between tied hands.
* Build a side pot when a player is all-in for less.

**Lesson**

If two or more players are left after the river betting, there's a **showdown**. The last player who
bet or raised on the river shows first; if everyone checked, the first player left of the button
shows first. Others may then show or **muck** (throw away) a losing hand.

**The cards speak**: the best hand wins even if its owner misreads it. In pokey the table always
names each hand.

**Ties split the pot.** Suits never break ties. If the five best cards are the same rank, the pot is
shared. If a pot can't split evenly, the odd chip goes to the first tied player left of the button.

**Side pots.** You can never lose more than you have on the table, and you can only win from each
opponent what you put in against them. Suppose you have $20 and go all-in, and two players with $100
each call. The **main pot** is $60 ($20 from each of three); you can win only that. If those two keep
betting, their extra chips go into a **side pot** that only they can win.

**Rake.** In a real card room the house takes its cut from the pot before it's paid out. pokey's
table takes no rake, so you see the pure game; lesson 33 shows what a real rake costs.

:::math A side pot in cents
You: 2,000 all-in. A and B: 10,000 each, both call 2,000 and then bet 3,000 more each on later streets.
Main pot = 3 × 2,000 = **6,000** (you, A, B). Side pot = 2 × 3,000 = **6,000** (A and B only).
If you have the best hand you win 6,000; the side pot goes to the better of A and B.
:::

**Simulator scene**

```scene
id: l05-s1
version: 1
title: "A split pot"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 4, kind: bot, style: station}
  - {seat: 5, kind: bot, style: rock}
button: 4
adviceMode: never
steps:
  - id: check
    text: "The button limped, you're in the big blind with {{9c 4d}}. The board will be {{Ah Kh Qh Jh Th}}. **Check** all the way."
    deals: [{hole: {0: [9c, 4d], 4: [8s, 7s]}, board: [Ah, Kh, Qh, Jh, Th]}]
    script: [{seat: 4, type: call}, {seat: 5, type: fold}, {seat: 4, type: check}, {seat: 4, type: check}, {seat: 4, type: check}]
    allowedActions: [check]
    completeWhen: {street: complete}
  - id: wrap
    text: "A royal flush on the board: it's everyone's best hand, so the pot is split. (1 board in 649,740 does this.)"
    allowedActions: []
    completeWhen: {acknowledged: true}
    advance: button
```

```quiz
- q: Everyone checks the river. Who shows first?
  options: ["The button", "The first player left of the button", "The player with the best hand", "Whoever wants"]
  answer: 1
  explain: "With no river bet, the first active player to the left of the button shows first."
- q: You go all-in for $20; two players call with $100 each. What's the most you can win?
  options: ["$20", "$40", "$60", "Everything in the middle"]
  answer: 2
  explain: "$20 from each of three players: the $60 main pot. Bets above $20 go to a side pot."
- q: Two players hold {{As Kd}} and {{Ac Kh}} on {{Qs Jh 7c 4d 2s}}. Who wins?
  options: ["The ace of spades", "The king of hearts", "They split the pot", "The one who bet last"]
  answer: 2
  explain: "Same five cards by rank (A-K-Q-J-7). Suits never break ties."
```

---

### Lesson 6: `hand-rankings`: Hand rankings, and how rare each hand is

**Front matter:** `chapter: hands` · `minutes: 6` · summary: "Nine hands from straight flush to high card, ranked by how rare they are."

**Objectives**

* Rank the nine poker hands.
* Know that rarer hands rank higher, and roughly how rare each is.
* Break ties with kickers.

**Lesson**

Every poker game in pokey uses the same nine hands. Each is made of exactly **five cards**.

| Rank | Hand | Example |
|---|---|---|
| 1 | **Straight flush**: five in a row, same suit. The best is the **royal flush**, A-K-Q-J-T. | {{9h 8h 7h 6h 5h}} |
| 2 | **Four of a kind** (quads) | {{Qs Qh Qd Qc 4s}} |
| 3 | **Full house**: three of a kind plus a pair | {{8s 8h 8d Kc Ks}} |
| 4 | **Flush**: five of one suit | {{Ad Jd 9d 6d 2d}} |
| 5 | **Straight**: five in a row, mixed suits. The ace can be high (A-K-Q-J-T) or low (5-4-3-2-A). | {{Ts 9d 8c 7h 6s}} |
| 6 | **Three of a kind** (trips, or a **set** when you hold a pair) | {{7s 7h 7c Kd 2s}} |
| 7 | **Two pair** | {{Js Jd 4c 4h As}} |
| 8 | **One pair** | {{Ts Th Ac 8d 3s}} |
| 9 | **High card** | {{As Jd 8c 5h 3s}} |

The order isn't arbitrary: **the rarer the hand, the higher it ranks**, counted over every possible
five-card hand. A flush beats a straight because there are 5,108 flushes and 10,200 straights.

When two hands are the same type, compare the most important cards first: the rank of the quads,
trips or pairs, then the remaining cards, called **kickers**, from highest to lowest. {{As Ad Kc 7h 3s}}
beats {{Ah Ac Qd Jh Ts}}: both have a pair of aces, and the king kicker beats the queen. A straight
is named by its top card; 5-4-3-2-A is the smallest. **Suits never rank.**

With seven cards to choose from (Hold'em), strong hands come up more often: you'll finish with a
straight or better about 1 time in 9.6 (10.44%). In Omaha it's more like 1 time in 4 (lesson 22).

:::math How often each hand happens
Five cards dealt from a deck (C(52,5) = 2,598,960 hands) vs the best five of seven in Hold'em
(C(52,7) = 133,784,560): straight flush 40 (0.0015%) vs 41,584 (0.031%); quads 624 (0.024%) vs
224,848 (0.168%); full house 3,744 (0.144%) vs 3,473,184 (2.60%); flush 5,108 (0.197%) vs 4,047,644
(3.03%); straight 10,200 (0.39%) vs 6,180,020 (4.62%); trips 54,912 (2.11%) vs 6,461,620 (4.83%);
two pair 123,552 (4.75%) vs 31,433,400 (23.5%); one pair 1,098,240 (42.3%) vs 58,627,800 (43.8%);
high card 1,302,540 (50.1%) vs 23,294,460 (17.4%).

Straight or better from seven cards: 13,967,280 / 133,784,560 = 10.44%. Every count was produced by
checking all hands with pokey's evaluator.
:::

```chart
id: hand-rankings
```

```quiz
- q: Which hand is stronger?
  options: ["{{Ks Qs Js Ts 8s}} (flush)", "{{9d 8c 7h 6s 5d}} (straight)"]
  answer: 0
  explain: "A flush beats a straight: there are 5,108 flushes but 10,200 straights."
- q: Which hand wins?
  options: ["{{Qs Qh 9d 9c 2s}}", "{{Qd Qc 9s 9h Ah}}", "It's a split"]
  answer: 1
  explain: "Same two pair, queens and nines. The ace kicker beats the deuce."
- q: What is the lowest possible straight?
  options: ["2-3-4-5-6", "A-2-3-4-5", "There is no low straight", "T-J-Q-K-A"]
  answer: 1
  explain: "The ace can play low: 5-4-3-2-A, called the wheel."
```

```practise
- label: "Flashcards: rank the hands"
  to: "#/cards/rank-hands"
```

---

### Lesson 7: `reading-the-board`: Reading the board: best five of seven

**Front matter:** `chapter: hands` · `minutes: 7` · summary: "Use any five of your seven cards. Sometimes the board is your hand."

**Objectives**

* Find the best five-card hand from two hole cards and five board cards.
* Recognise when "the board plays".
* Spot kicker battles and counterfeited hands.

**Lesson**

In Hold'em your hand is the **best five cards out of seven**: your two plus the five on the board.
You may use both hole cards, one, or **none**.

* {{Ah 5c}} on {{Ad Kc 9s 7h 2d}}: a pair of aces, with K-9-7 kickers. Your 5 doesn't play.
* {{Qs Js}} on {{Ts 9h 8d 4s 2c}}: Q-J-T-9-8, a straight using both cards.
* {{6c 2d}} on {{As Ks Qs Js Ts}}: a royal flush on the board. **The board plays**: everyone ties.

**Kickers decide most close pots.** {{As Jd}} vs {{Ac 9h}} on {{Ah Kc 7s 4d 2h}}: both have a pair
of aces; the best fives are A-A-K-J-7 and A-A-K-9-7, so the jack wins. But a kicker only counts if it
makes the best five. On {{Ah Kc Qs Jd 9h}}, {{As 3d}} and {{Ac 2h}} both play A-A-K-Q-J: the board
supplies every kicker, and the pot is split. Count the five cards each time.

**Counterfeited.** A hand that was strong can be overtaken by the board. {{8s 7s}} on {{8d 7c 2h}}
is two pair. If the turn and river are {{Kd Kh}}, the best five is K-K-8-8-7: still two pair but now
**kings** and eights, and anyone with an ace beats your seven kicker. Your second pair got
**counterfeited**: the board pair made it irrelevant.

:::tip
Read the board first: is it paired (full houses possible)? Three of a suit (flushes)? Three cards
within five ranks (straights)? Then read your hand.
:::

**Simulator scene**

```scene
id: l07-s1
version: 1
title: "What do you have?"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: rock}
  - {seat: 2, kind: bot, style: station}
button: 0
adviceMode: never
steps:
  - id: s1
    text: "Check to the river and read your hand at showdown. What's your best five?"
    deals: [{hole: {0: [Qs, Js], 1: [2c, 3d], 2: [Ts, 3h]}, board: [Th, 9h, 8d, 4s, 4c]}]
    script: [{seat: 1, type: fold}]
    allowedActions: [check, call, fold]
    completeWhen: {street: complete}
  - id: wrap
    text: "You had Q-J-T-9-8, a straight, using both your cards. The big blind's two pair (tens and fours) lost to it."
    allowedActions: []
    completeWhen: {acknowledged: true}
    advance: button
```

```quiz
- q: Your best five?
  hand: { hole: Ah 5c, board: Ad Kc 9s 7h 2d }
  options: ["A-A-5-K-9", "A-A-K-9-7", "A-K-9-7-5", "A-A-K-9-5"]
  answer: 1
  explain: "Pair of aces with the three best other cards: K, 9, 7. The 5 doesn't play."
- q: Who wins?
  hand: { board: Ah Kc Qs Jd 9h }
  options: ["{{As 3d}}", "{{Ac 2h}}", "Split"]
  answer: 2
  explain: "Both play A-A-K-Q-J. Neither small card makes the best five, so the pot is split."
- q: "{{6c 2d}} on {{As Ks Qs Js Ts}}: what's your hand?"
  options: ["Nothing", "A royal flush, shared with everyone", "A straight", "A flush using your cards"]
  answer: 1
  explain: "The board is a royal flush. It plays for everyone, so the pot is split."
```

---

### Lesson 8: `finding-the-nuts`: Finding the nuts

**Front matter:** `chapter: hands` · `minutes: 7` · summary: "The nuts is the best hand possible on this board. Here's a four-question checklist to find it."

**Objectives**

* Define "the nuts".
* Find the nuts on any board with a four-question checklist.
* Know that the nut flush isn't always "the ace".

**Lesson**

**The nuts** is the best hand anyone could hold on the current board. If you have it, you can't lose
(at worst you tie). Finding it quickly is the most useful hand-reading skill in poker, and in Omaha
it's essential.

Ask four questions, in order:

1. **Straight flush?** Are three cards of one suit within five ranks of each other?
2. **Quads or a full house?** Is the board **paired**? If not, neither is possible.
3. **Flush?** Are there **three or more** cards of one suit?
4. **Straight?** Are three different ranks within a five-rank window (e.g. 9-7-6, or J-T-8)?

If all four answers are no, the nuts is the **top set** (a pocket pair matching the highest board
card).

Examples:

* {{Kh 9h 4c 2d 7s}}: not paired, only two hearts, and no three ranks fit inside five. The nuts is
  **K-K** (a set of kings).
* {{Jh Th 9c 4d 2s}}: J-T-9 is a straight window. The nuts is **K-Q** for K-Q-J-T-9. Q-8 makes a
  straight too, but a smaller one.
* {{As Ks 7s 4d 2c}}: three spades, so a flush is possible. The ace and king are on the board, so the
  nut flush is **{{Qs Js}}** (A-K-Q-J-7).
* {{8s 8d 5c 5h Kd}}: paired twice. The nuts is **{{8h 8c}}** for four eights.

As the turn and river come, the nuts changes. Re-ask the questions on every street.

```scene
id: l08-s1
version: 1
title: "Name the nuts"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: rock}
  - {seat: 2, kind: bot, style: station}
button: 0
adviceMode: never
prelude:
  - {seat: 0, type: raise, to: 250}
  - {seat: 1, type: fold}
  - {seat: 2, type: call}
steps:
  - id: flop
    text: "You hold the nuts on this flop. Which hand is it? Tap **Bet**: you can't be behind."
    deals: [{hole: {0: [Qs, Js], 1: [3h, 3d], 2: [Kc, 9d]}, board: [As, Ks, 7s, 4d, 2c]}]
    script: [{seat: 2, type: check}]
    allowedActions: [bet]
    allowedSizes: [half, two-thirds, pot]
    expect: [{type: bet}]
    completeWhen: {action: {type: bet}}
  - id: finish
    text: "Keep betting for value: a calling station pays off with a king."
    allowedActions: [bet, check]
    completeWhen: {street: complete}
```

```quiz
- q: What is the nuts?
  hand: { board: Jh Th 9c 4d 2s }
  options: ["{{Ah Ad}}", "{{Kc Qd}}", "{{Qs 8s}}", "{{Jd Js}}"]
  answer: 1
  explain: "K-Q makes K-Q-J-T-9, the highest straight. No flush or full house is possible."
- q: The board is not paired. Which hands are impossible?
  options: ["Flush and straight", "Full house and four of a kind", "Three of a kind", "Two pair"]
  answer: 1
  explain: "With two hole cards, quads and full houses need a pair on the board."
- q: What is the nut flush?
  hand: { board: As Ks 7s 4d 2c }
  options: ["{{Ah Qs}}", "{{Qs Js}}", "{{9s 8s}}", "{{Ad Ac}}"]
  answer: 1
  explain: "The ace and king of spades are on the board. Q-J of spades makes A-K-Q-J-7, the best flush. (A-A is only a set.)"
```

```practise
- label: "Flashcards: name the nuts (Hold'em)"
  to: "#/cards/nuts-nlhe"
```

---

### Lesson 9: `starting-odds`: How often things happen

**Front matter:** `chapter: odds` · `minutes: 6` · summary: "Aces once every 221 hands, a set one flop in 8.5, a flush draw about one flop in 9."

**Objectives**

* Know how often you're dealt pairs, suited hands and aces.
* Know the chance of flopping a set, a flush draw and a pair.
* Use these to keep expectations realistic.

**Lesson**

Some numbers worth carrying in your head:

| What | How often |
|---|---|
| Dealt a pocket pair | 1 in 17 (5.9%) |
| Dealt two suited cards | 4 in 17 (23.5%) |
| Dealt pocket aces | 1 in 221 (0.45%) |
| Dealt AA, KK, QQ or AK | 1 in 39 (2.6%) |
| A pocket pair flops a set or better | 11.8% (about 1 in 8.5) |
| ... makes a set or better by the river | 19.2% |
| Two unpaired cards: the flop pairs at least one | 32.4% (about 1 in 3) |
| Two suited cards flop a flush | 0.84% (1 in 119) |
| ... flop a flush draw | 10.9% |
| ... make a flush by the river | 6.4% |
| Two connected cards like J-T flop a straight | 1.3% |

Two lessons hide in this table. First, **premium hands are rare**: at about 75 hands an hour online
you'll see aces once every three hours. If you only play great hands, everyone learns to fold when
you bet. Second, **most of the time you miss the flop**: two unpaired cards miss about two flops in
three. Good players win pots they don't have the best hand in, and lose small when they miss.

At a 6-max table, how often does **someone** hold aces? About 2.7% of hands. And when you hold
kings, an opponent has aces only 2.4% of the time: don't fold kings before the flop.

:::math Where these come from
There are C(52,2) = 1,326 two-card hands: 78 pairs, 312 suited, 936 offsuit. P(AA) = 6/1326 = 1/221.

Set or better on the flop with a pair: 2 cards of your rank remain among 50. P(the flop has none of
them) = C(48,3)/C(50,3) = 17,296/19,600, so P(at least one) = **144/1225 = 11.76%**. By the river:
1 − C(48,5)/C(50,5) = **47/245 = 19.18%**.

Flush draw: 11 of your suit remain among 50. Exactly two on the flop: C(11,2)·39/C(50,3) =
2,145/19,600 = **429/3920 = 10.94%**; three: C(11,3)/C(50,3) = **33/3920 = 0.84%**.

Someone at six seats has AA: 6 · (1/221) − 15 · (1/221)(1/1225) = **1467/54145 = 2.71%**
(inclusion–exclusion: two players can both have AA only using all four aces).

You hold KK: each opponent has AA with probability C(4,2)/C(50,2) = 6/1225; at least one of five:
5 · 6/1225 − 10 · (6/1225)(1/1128) = **563/23030 = 2.44%**.
:::

```chart
id: preflop-odds
```

```quiz
- q: How often are you dealt a pocket pair?
  options: ["1 in 6", "1 in 17", "1 in 52", "1 in 221"]
  answer: 1
  explain: "78 of the 1,326 two-card hands are pairs: 1 in 17."
- q: You hold a pocket pair. Roughly how often do you flop a set or better?
  options: ["1 in 3", "1 in 8.5", "1 in 20", "1 in 50"]
  answer: 1
  explain: "144/1225 = 11.8%, about 1 in 8.5."
- q: You hold two unpaired cards. About how often does the flop pair at least one of them?
  options: ["1 in 10", "1 in 3", "1 in 2", "2 in 3"]
  answer: 1
  explain: "227/700 = 32.4%. Two flops in three, you miss."
```

---

### Lesson 10: `counting-outs`: Counting outs

**Front matter:** `chapter: odds` · `minutes: 7` · summary: "An out is a card that turns a losing hand into a winning one. Count them right."

**Objectives**

* Count outs for the common draws.
* Avoid counting a card twice.
* Discount "dirty" outs that also help your opponent.

**Lesson**

When you're behind with cards to come, an **out** is a card that should make you the best hand.
Common draws in Hold'em:

| Draw | Example | Outs |
|---|---|---|
| Flush draw | {{Ah 6h}} on {{Kh 9h 2c}} | 9 (13 hearts − 4 you see) |
| Open-ended straight draw | {{Jc Ts}} on {{9h 8d 2c}} | 8 (four queens, four sevens) |
| Gutshot | {{Jc Ts}} on {{8h 7d 2c}} | 4 (the nines) |
| Two overcards vs a pair | {{Ac Ks}} on {{9h 7d 2c}} | 6 (three aces, three kings) |
| Flush draw + open-ender | {{Jh Th}} on {{9h 8c 2h}} | 15 |
| Set → full house or quads (turn) | {{7h 7d}} on {{Kh 7c 2d}} | 7 |

**Don't count a card twice.** With {{Jh Th}} on {{9h 8c 2h}}: 9 hearts plus 8 straight cards, but
{{Qh}} and {{7h}} are in both lists: 9 + 8 − 2 = **15**.

**Clean and dirty outs.** An out is **dirty** if it also helps your opponent more. If you hold a
flush draw against a set, the heart that pairs the board gives them a full house: don't count it.
Overcards are often dirty too: against a better ace, your ace "out" isn't one. When unsure, count
dirty outs as half.

**Outs are a guess about your opponent's hand.** In pokey's simulator, the advice panel counts
equity against the bot's likely range, which takes care of this for you. Counting outs is how you
do it at a real table.

```scene
id: l10-s1
version: 1
title: "Count first"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 4, kind: bot, style: tag}
  - {seat: 5, kind: bot, style: rock}
button: 4
adviceMode: before
prelude:
  - {seat: 4, type: raise, to: 250}
  - {seat: 5, type: fold}
  - {seat: 0, type: call}
  - {seat: 0, type: check}
steps:
  - id: count
    text: "You called a raise with {{Jh Th}}. The flop is {{9h 8c 2h}}; you check and the button bets half the pot. Count your outs (answer below the table), then **call** or **raise**."
    hint: "Fifteen outs: 9 hearts + 4 queens + 4 sevens − 2 counted twice. Don't fold this."
    deals: [{hole: {0: [Jh, Th], 4: [As, Ad]}, board: [9h, 8c, 2h]}]
    script: [{seat: 4, type: bet, to: 275}]
    allowedActions: [fold, call, raise]
    expect: [{type: call}, {type: raise}]
    completeWhen: {action: {type: [call, raise]}}
  - id: finish
    text: "Against aces you have 15 outs and are actually a favourite: 56.3% (open the panel's **Why?**). Finish the hand."
    allowedActions: [fold, check, call, bet, raise]
    completeWhen: {street: complete}
```

```quiz
- q: How many outs?
  hand: { hole: Ah 6h, board: Kh 9h 2c }
  options: ["4", "8", "9", "13"]
  answer: 2
  explain: "13 hearts minus the 4 you can see: 9."
- q: You hold {{Jc Ts}} on {{9h 8d 2c}}. How many outs to a straight?
  options: ["4", "6", "8", "10"]
  answer: 2
  explain: "Any queen or seven: 4 + 4 = 8."
- q: Flush draw (9) plus open-ended straight draw (8). How many outs?
  options: ["17", "15", "13", "9"]
  answer: 1
  explain: "Two of the straight cards are also flush cards: 9 + 8 − 2 = 15."
- q: You have a flush draw against a set. Which flush card is NOT a clean out?
  options: ["Any heart", "The heart that pairs the board", "The ace of hearts", "None, all are clean"]
  answer: 1
  explain: "A paired board gives the set a full house, which beats your flush."
```

```practise
- label: "Flashcards: count the outs"
  to: "#/cards/outs-nlhe"
```

---

### Lesson 11: `rule-of-2-and-4`: The rule of 2 and 4 (and when it lies)

**Front matter:** `chapter: odds` · `minutes: 6` · summary: "Outs × 2 for one card, × 4 for two. Subtract the excess over 8 when you have lots of outs."

**Objectives**

* Turn outs into a percentage in your head.
* Know when to use ×2 and when ×4.
* Correct the rule of 4 for big draws.

**Lesson**

The **rule of 2 and 4** turns outs into a rough chance of hitting:

* **One card to come** (flop to turn, or turn to river): outs × **2** %.
* **Two cards to come** and you'll see both (you're all-in on the flop): outs × **4** %.

A flush draw on the flop: 9 × 4 = 36%. The exact answer is 34.97%. On the turn: 9 × 2 = 18%; exact
19.57%. Close enough to decide.

**Where it lies.** With lots of outs, × 4 overshoots: 15 outs → 60%, but the truth is 54.1%. Use
this correction: **for more than 8 outs, subtract the outs above 8**. 15 outs: 60 − 7 = **53%**.
20 outs: 80 − 12 = **68%** (exact 67.5%). The corrected rule is within about 1 point for any
Hold'em draw.

**Only use × 4 when you'll see both cards for this one price.** If your opponent can bet again on
the turn, you're paying for one card at a time: use × 2.

| Outs | One card (×2) | Exact turn | Two cards (×4, corrected) | Exact both |
|---|---|---|---|---|
| 4 (gutshot) | 8% | 8.5% | 16% | 16.5% |
| 8 (open-ender) | 16% | 17.0% | 32% | 31.5% |
| 9 (flush draw) | 18% | 19.1% | 35% | 35.0% |
| 12 | 24% | 25.5% | 44% | 45.0% |
| 15 (combo draw) | 30% | 31.9% | 53% | 54.1% |

:::math The exact formulas
On the flop 47 cards are unseen (52 − your 2 − 3 on the board). With *n* outs:

* turn: *n*/47; river (from the turn): *n*/46
* by the river (both cards): 1 − (47 − *n*)(46 − *n*) / (47 × 46)

Flush draw: 1 − 38 × 37 / 2,162 = 1 − 1,406/2,162 = **378/1081 = 34.97%**.
15 outs: 1 − 32 × 31 / 2,162 = **585/1081 = 54.12%**.

The other players' cards are unknown, so they count as unseen; that's why the denominators are 47
and 46 even at a full table.
:::

```chart
id: outs-odds-nlhe
```

```quiz
- q: Flush draw on the turn, one card to come. Rule-of-2 estimate?
  options: ["9%", "18%", "36%", "45%"]
  answer: 1
  explain: "9 outs × 2 = 18%. Exact: 9/46 = 19.6%."
- q: 15 outs, all-in on the flop. Best quick estimate?
  options: ["60%", "53%", "45%", "30%"]
  answer: 1
  explain: "15 × 4 = 60 overshoots; subtract 7 (the outs above 8): 53%. Exact 54.1%."
- q: You have an open-ender on the flop and your opponent bets. Can you use × 4?
  options: ["Yes, always on the flop", "Only if you'll see both cards for this call (e.g. they're all-in)", "Only in Omaha", "Never"]
  answer: 1
  explain: "If they can bet again on the turn, you're paying for one card: use × 2."
```

---

### Lesson 12: `pot-odds`: Pot odds: what a call needs

**Front matter:** `chapter: odds` · `minutes: 8` · summary: "Required equity = call ÷ (pot after you call). Compare it with your chance to win."

**Objectives**

* Compute the equity a call needs.
* Compare it with your outs.
* Understand implied odds.

**Lesson**

The pot is $10. Your opponent bets $5. To stay in, you must call $5, and if you win you'll collect
the $10 plus their $5 plus your own $5 back: a pot of **$20**. Your $5 is a quarter of that, so the
call breaks even if you win **25%** of the time.

> **Required equity = your call ÷ the pot after you call.**

Pot odds are the same thing as a ratio: $15 in the pot against your $5 call is **3 to 1**.

Now compare. On the turn you have a flush draw: 9 outs, 19.6% to hit. You need 25%. **Fold**, unless
you expect to win extra money when you hit (below).

Same pot on the flop, but your opponent is all-in for $5: you'll see both cards, 35%. **Call.**

Bet sizes in fractions of the pot are worth remembering:

| They bet | You need |
|---|---|
| ¼ pot | 16.7% |
| ⅓ pot | 20% |
| ½ pot | 25% |
| ⅔ pot | 28.6% |
| pot | 33.3% |
| 2× pot | 40% |

**Implied odds.** If you hit your flush, your opponent may pay you more on the river. With 19.6% and a
$5 call into $15, you need to win about **$5.56 more** on average when you hit. A calling station
might pay that; a rock won't. That's why pokey's advice shows "**needs about $X later**" when your
pot odds come up short.

:::math Required equity and implied odds
Call *C* into a pot *P* (including their bet): required equity = *C* / (*P* + *C*).
If they bet *b* × the pot: required = *b* / (1 + 2*b*). Half pot: 0.5/2 = 1/4. Pot: 1/3.

Implied odds: you break even if *e*(*P* + *X*) = (1 − *e*)*C*, so *X* = *C*/*e* − (*P* + *C*).
Turn flush draw, *e* = 9/46, *C* = 5, *P* = 15: *X* = 5 × 46/9 − 20 = **50/9 = $5.56**.
:::

```chart
id: pot-odds
```

```scene
id: l12-s1
version: 1
title: "Price check"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: rock}
  - {seat: 2, kind: bot, style: tag}
button: 0
adviceMode: before
prelude:
  - {seat: 0, type: raise, to: 250}
  - {seat: 1, type: fold}
  - {seat: 2, type: call}
  - {seat: 2, type: check}
  - {seat: 0, type: check}
steps:
  - id: turn
    text: "Turn. You have the nut flush draw with {{Ah 6h}}. The pot is $5.50 and the big blind bets **pot** ($5.50). You need 33%; you have about 20%. Find the right play."
    hint: "One card to come, 9 outs: about 19.6%. A pot-sized bet needs 33.3%. Fold."
    deals: [{hole: {0: [Ah, 6h], 2: [Ks, Qd]}, board: [Kh, 9h, 2c, 4s]}]
    script: [{seat: 2, type: bet, to: 550}]
    allowedActions: [fold, call, raise]
    expect: [{type: fold}]
    completeWhen: {action: {type: fold}}
  - id: wrap
    text: "Good fold. Against a small bet (⅓ pot needs 20%) this would be close; against a pot-sized bet it isn't."
    allowedActions: []
    completeWhen: {acknowledged: true}
    advance: button
```

```quiz
- q: The pot is $30 and your opponent bets $15. What equity do you need to call?
  options: ["15%", "25%", "33%", "50%"]
  answer: 1
  explain: "Call $15; the pot after you call is $60. 15 ÷ 60 = 25%."
- q: Your opponent bets the size of the pot. What do you need?
  options: ["25%", "33.3%", "50%", "66.7%"]
  answer: 1
  explain: "Call 1 to win a pot of 3: 1/3."
- q: Turn, open-ended straight draw (17.4%), facing a half-pot bet (needs 25%). The opponent is a calling station who pays off big hands. Best play?
  options: ["Always fold", "Call is reasonable: implied odds can cover the gap", "Raise all-in", "Call only with a pair"]
  answer: 1
  explain: "You're short on direct odds, but stations pay you when you hit. Against a rock, fold."
```

---

### Lesson 13: `equity-and-ev`: Equity, EV and folding equity

**Front matter:** `chapter: odds` · `minutes: 9` · summary: "EV is what a choice wins on average. Bets win two ways: when they're called and win, and when they make opponents fold."

**Objectives**

* Define equity and expected value (EV).
* Compute the EV of a call.
* Understand fold equity and minimum defence frequency (MDF).

**Lesson**

**Equity** is your share of the pot if the hand were played out many times from here with no more
betting. 56% equity means you'd win (or split) that share on average.

**Expected value (EV)** is what a decision wins or loses on average. Folding has EV **$0** from
now on: what's in the pot isn't yours any more. A call's EV is:

> **EV(call) = equity × (pot after you call) − your call**

Example: pot $15 after a $5 turn bet, flush draw 9/46. EV = 19.6% × $20 − $5 = **−$1.09**. Each call
like this loses about a dollar on average. All-in on the flop instead, pot $20 and $10 to call, flush
draw 35%: EV = 35% × $40 − $10 = **+$3.99**. Same draw, different price, opposite answer.

**Fold equity.** When you **bet**, you can win two ways: they fold now, or they call and you win
later. A bet of half the pot as a pure bluff needs them to fold **⅓** of the time to break even; a
pot-sized bluff needs **½**.

**Minimum defence frequency (MDF).** Turn that around. If you fold too often, any two cards can bluff
you. Against a half-pot bet, you'd need to continue with **⅔** of your range to stop that; against a
pot bet, **½**. MDF is a guide against players who bluff a lot. Against players who rarely bluff
(pokey's **rock**), fold more; against a **maniac**, defend more.

:::math The formulas
Pot *P* before the bet, bet *B* = *b*·*P*.

* EV(call) = *e*(*P* + 2*B*) − *B*; break-even *e* = *B*/(*P* + 2*B*) = *b*/(1 + 2*b*).
* Bluff break-even fold rate = *B*/(*P* + *B*) = *b*/(1 + *b*).
* MDF = *P*/(*P* + *B*) = 1/(1 + *b*).

Turn call: (9/46)(20) − 5 = 180/46 − 5 = **−25/23 ≈ −$1.09**. Flop all-in: (378/1081)(40) − 10 =
15,120/1,081 − 10 = **4,310/1,081 ≈ +$3.99**.
:::

```chart
id: bet-size-math
```

```scene
id: l13-s1
version: 1
title: "Read the advice panel"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 4, kind: bot, style: maniac}
  - {seat: 5, kind: bot, style: rock}
button: 4
adviceMode: before
prelude:
  - {seat: 4, type: raise, to: 250}
  - {seat: 5, type: fold}
  - {seat: 0, type: call}
  - {seat: 0, type: check}
  - {seat: 4, type: bet, to: 300}
  - {seat: 0, type: call}
  - {seat: 0, type: check}
  - {seat: 4, type: check}
  - {seat: 0, type: check}
steps:
  - id: river
    text: "River. The **maniac** bets pot into you. You hold {{Kc Jd}} on {{Kh 8s 4d 2c 3h}}: top pair. Look at the panel: equity vs the maniac's range, the price, and the verdict. Then decide."
    hint: "A pot bet needs 33.3%. Against a maniac's wide range, top pair has far more. Call."
    deals: [{hole: {0: [Kc, Jd], 4: [9c, 7c]}, board: [Kh, 8s, 4d, 2c, 3h]}]
    script: [{seat: 4, type: bet, to: 1150}]
    allowedActions: [fold, call, raise]
    expect: [{type: call}]
    completeWhen: {street: complete}
```

```quiz
- q: The pot is $10 and your opponent bets $10. You have 30% equity. What's the EV of calling?
  options: ["+$2", "−$1", "−$4", "+$1"]
  answer: 1
  explain: "Pot after your call is $30. 0.30 × 30 − 10 = −$1."
- q: You bluff the size of the pot. How often must they fold for it to break even?
  options: ["25%", "33%", "50%", "67%"]
  answer: 2
  explain: "You risk the pot to win the pot: half the time."
- q: Against a half-pot bet, what's the minimum defence frequency?
  options: ["33%", "50%", "67%", "75%"]
  answer: 2
  explain: "1/(1 + ½) = ⅔. Against players who rarely bluff, you can fold more than this."
```

---

### Lesson 14: `position`: Position: why the button prints money

**Front matter:** `chapter: holdem-preflop` · `minutes: 6` · summary: "Acting last is worth more than a better hand. Play more hands the later you sit."

**Objectives**

* Explain why acting last is an advantage.
* Know that opening ranges widen from UTG to the button.
* Understand a blind steal.

**Lesson**

After the flop, the button acts last on every street. That means you always know what everyone else
did before you decide: whether they checked (often weak), bet (often strong) or folded. You can
take free cards, bet when they show weakness, and keep pots small when they show strength.

**Out of position**, you act first and guess. Even a slightly better hand is harder to play from the
blinds than a slightly worse one on the button.

That's why good players **play more hands the later they sit**. From UTG, five players still act
after you, and any of them may wake up with a big hand. From the button, only the two blinds remain,
and they'll have to play out of position.

**The steal.** On the button you raise to $2.50 to win the $1.50 in the blinds. You risk $2.50 to win
$1.50, so you need both blinds to fold **62.5%** of the time to profit immediately, with any two
cards. Even when they call, you have position. That's why the button opens almost half its hands.

**Position also matters in the simulator's advice**: the same hand gets "Raise" on the button and
"Fold" from UTG.

```scene
id: l14-s1
version: 1
title: "Same hand, two seats"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: tag}
  - {seat: 2, kind: bot, style: lag}
  - {seat: 3, kind: bot, style: tag}
  - {seat: 4, kind: bot, style: rock}
  - {seat: 5, kind: bot, style: station}
button: 3
adviceMode: before
steps:
  - id: utg
    text: "UTG with {{Kc 8d}}. Five players act after you. Check the panel, then make your choice."
    hint: "K8 offsuit isn't in the UTG chart. Fold."
    deals: [{hole: {0: [Kc, 8d]}}]
    allowedActions: [fold, call, raise]
    expect: [{type: fold}]
    completeWhen: {action: {type: fold}}
```
```scene
id: l14-s2
version: 1
title: "Same hand, on the button"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: tag}
  - {seat: 2, kind: bot, style: lag}
  - {seat: 3, kind: bot, style: tag}
  - {seat: 4, kind: bot, style: rock}
  - {seat: 5, kind: bot, style: station}
button: 0
adviceMode: before
steps:
  - id: btn
    text: "Next hand you're on the **button** with the same {{Kc 8d}}. Everyone folds to you."
    hint: "On the button K8o is a standard open. Raise to $2.50."
    deals: [{hole: {0: [Kc, 8d]}}]
    script: [{seat: 3, type: fold}, {seat: 4, type: fold}, {seat: 5, type: fold}]
    allowedActions: [fold, call, raise]
    expect: [{type: raise, minTo: 250, maxTo: 250}]
    completeWhen: {action: {type: raise}}
  - id: finish
    text: "Play it out."
    allowedActions: [fold, check, call, bet, raise]
    completeWhen: {street: complete}
```

```quiz
- q: Which seat acts last on the flop, turn and river?
  options: ["UTG", "Big blind", "Button", "Small blind"]
  answer: 2
  explain: "The button, so it has the most information on every later street."
- q: You open to $2.50 on the button at $0.50/$1. How often must the blinds fold for a profit with any two cards?
  options: ["37.5%", "50%", "62.5%", "80%"]
  answer: 2
  explain: "Risk 2.5 to win 1.5: 2.5/(2.5 + 1.5) = 62.5%."
- q: Why open fewer hands from UTG?
  options: ["The blinds are bigger", "More players act after you and you'll often be out of position", "You must bet more", "The cards are worse"]
  answer: 1
  explain: "Five players can wake up with a big hand, and you'll often play the flop out of position."
```

---

### Lesson 15: `opening-ranges`: Which hands to open, seat by seat

**Front matter:** `chapter: holdem-preflop` · `minutes: 8` · summary: "A simple opening chart for each seat: 18% from UTG to 48% on the button. Raise, don't limp."

**Objectives**

* Read a 13 × 13 hand chart.
* Open the right hands from each seat when everyone before you folded.
* Use a standard open size and never limp.

**Lesson**

A **hand chart** puts all 169 starting hands in a grid: pairs on the diagonal, **suited** hands above
it and **offsuit** hands below. Coloured squares are hands to raise.

These are pokey's **teaching charts** for 6-max, 100 bb deep, no ante, when everyone before you
has folded. They're simplified on purpose: easy to remember, sound against bots and most
low-stakes players. They are **not** solver output; real experts vary them with the opponents.

| Seat | Open | Combos | Share of hands |
|---|---|---|---|
| UTG | 22+, A2s+, KTs+, QTs+, J9s+, T9s, 98s, 87s, ATo+, KJo+ | 238 | 17.9% |
| HJ | UTG + K8s, K9s, Q9s, T8s, 76s, 65s, A9o, KTo, QJo, QTo, JTo | 322 | 24.3% |
| CO | 22+, A2s+, K5s+, Q7s+, J7s+, T7s+, 97s+, 86s+, 75s+, 65s, 54s, A5o+, K9o+, Q9o+, J9o+, T9o | 466 | 35.1% |
| BTN | 22+, A2s+, K2s+, Q4s+, J6s+, T6s+, 96s+, 85s+, 74s+, 64s+, 53s+, 43s, A2o+, K7o+, Q8o+, J8o+, T8o+, 98o, 87o | 642 | 48.4% |
| SB | 22+, A2s+, K4s+, Q6s+, J7s+, T7s+, 96s+, 86s+, 75s+, 65s, 54s, A4o+, K8o+, Q9o+, J9o+, T9o | 502 | 37.9% |

Each chart contains the one before it (UTG ⊂ HJ ⊂ CO ⊂ BTN; CO ⊂ SB ⊂ BTN).

**How much:** raise to **2.5 bb** ($2.50) from every seat, **3 bb** from the small blind. If players
limped in before you, add 1 bb per limper, and tighten up.

**Never open-limp** (just call the big blind as the first player in). It gives the blinds a cheap
look and gives up your chance to win the pot right away. Raise or fold.

The small blind opens a little tighter than the button: it'll be out of position against the big
blind for the rest of the hand.

```chart
id: open-nlhe-utg
```

```chart
id: open-nlhe-btn
```

:::math Counting combos
Pairs have 6 combos, suited hands 4, offsuit hands 12; 1,326 in total. UTG: 13 pairs (78) + 22 suited
hands (88) + 6 offsuit hands, ATo–AKo, KJo, KQo (72) = **238**, so 238/1326 = 7/39 = **17.95%**. HJ 322 (161/663 =
24.28%), CO 466 (233/663 = 35.14%), BTN 642 (107/221 = 48.42%), SB 502 (251/663 = 37.86%).
:::

```scene
id: l15-s1
version: 1
title: "Open or fold"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: lag}
  - {seat: 2, kind: bot, style: rock}
  - {seat: 3, kind: bot, style: station}
  - {seat: 4, kind: bot, style: rock}
  - {seat: 5, kind: bot, style: rock}
button: 1
adviceMode: before
steps:
  - id: co
    text: "Cutoff, folded to you, {{Qd 7d}}. Open or fold?"
    hint: "Q7s is the last queen in the cutoff chart (Q7s+). Raise."
    deals: [{hole: {0: [Qd, 7d]}}]
    script: [{seat: 4, type: fold}, {seat: 5, type: fold}]
    allowedActions: [fold, call, raise]
    expect: [{type: raise, minTo: 250, maxTo: 250}]
    completeWhen: {action: {type: raise}}
  - id: co-finish
    text: "Play it out."
    allowedActions: [fold, check, call, bet, raise]
    completeWhen: {street: complete}
  - id: hj
    text: "Next hand you're in the hijack: {{Ah 9c}}, folded to you."
    hint: "A9o is in the hijack chart (A9o+). Raise to $2.50."
    deals: [{hole: {0: [Ah, 9c]}}]
    script: [{seat: 5, type: fold}]
    allowedActions: [fold, call, raise]
    expect: [{type: raise, minTo: 250, maxTo: 250}]
    completeWhen: {action: {type: raise}}
  - id: hj-finish
    text: "Play the hand out."
    allowedActions: [fold, check, call, bet, raise]
    completeWhen: {street: complete}
  - id: utg
    text: "Last: under the gun, {{Kh Td}}."
    hint: "KTo isn't in the UTG chart (KJo+). Fold."
    deals: [{hole: {0: [Kh, Td]}}]
    allowedActions: [fold, call, raise]
    expect: [{type: fold}]
    completeWhen: {action: {type: fold}}
```

```quiz
- q: Folded to you on the button with {{Kc 3d}}. Teaching chart?
  options: ["Raise", "Fold", "Limp"]
  answer: 1
  explain: "The button opens K7o+ offsuit. K3 offsuit folds. (K3 suited would raise.)"
- q: Folded to you UTG with {{7s 6s}}. Teaching chart?
  options: ["Raise", "Fold", "Limp"]
  answer: 1
  explain: "UTG's suited connectors stop at 87s. 76s starts in the hijack."
- q: What's wrong with open-limping?
  options: ["Nothing, it's cheap", "It gives up the chance to win now and lets the blinds in cheaply", "It's against the rules", "It costs more than raising"]
  answer: 1
  explain: "A raise can win the blinds immediately; a limp almost never does."
```

```practise
- label: "Flashcards: open or fold by seat"
  to: "#/cards/open-fold-nlhe"
```

---

### Lesson 16: `facing-a-raise`: Someone raised: 3-bet, call or fold

**Front matter:** `chapter: holdem-preflop` · `minutes: 9` · summary: "Against a raise, play tighter than when you open, prefer 3-bets to calls out of position, and defend your big blind."

**Objectives**

* Know the three options against a raise and when each is right.
* Use the teaching charts for the big blind against a button open, and for the button against an earlier open.
* Size 3-bets.

**Lesson**

When someone raised before you, your hand must be better than if you were opening: they've shown
strength. You have three choices:

* **3-bet** (re-raise): with your best hands for value, and a few hands that block their best
  hands (like A5s) as bluffs.
* **Call**: hands that play well after the flop, mostly **in position**.
* **Fold**: everything else. That's most hands.

**Sizes.** 3-bet to **3×** their raise when you're in position (on the button vs a $2.50 open: $7.50),
**4×** out of position (from the blinds: $10).

**On the button against an open** from UTG, HJ or CO:

* 3-bet: QQ+, AK, A5s (38 combos, 2.9% of hands)
* Call: 22–JJ, ATs–AQs, KJs, KQs, QJs, JTs, T9s, 98s, 87s, AQo (112 combos)
* Fold the rest. Against a cutoff open you may call a little wider.

**In the big blind against a button open** ($2.50): you already have $1 in, so you get a discount:
calling $1.50 to win $5.50 needs only **27.3%** equity. Defend wide:

* 3-bet: TT+, AJs+, KQs, A5s, A4s, AQo+ (78 combos, 5.9%)
* Call: 22–99, A2s–ATs (not A4s–A5s), K2s–KJs, Q5s+, J6s+, T6s+, 96s+, 85s+, 74s+, 64s+, 53s+, 43s,
  A2o–AJo, K8o+, Q9o+, J9o+, T8o+, 98o, 87o (524 combos, 39.5%)
* Fold the rest: you defend about **45%** of hands.

**Facing a 3-bet** after you opened (a quick rule): 4-bet QQ+ and AK, call with TT–JJ, AQs and
suited broadways in position, fold the rest.

:::math Why the big blind defends so wide
The pot is 0.5 (SB) + 1 (BB) + 2.5 (BTN) = 4 bb. You call 1.5 bb: required equity = 1.5/(4 + 1.5) =
**3/11 = 27.27%**. Most hands have that much against a button's wide range, though playing out of
position costs some of it back, so we fold the very worst hands.
:::

```chart
id: defend-nlhe-bb-vs-btn
```

```chart
id: defend-nlhe-btn-vs-open
```

```scene
id: l16-s1
version: 1
title: "Defend the big blind"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: rock}
  - {seat: 2, kind: bot, style: rock}
  - {seat: 3, kind: bot, style: rock}
  - {seat: 4, kind: bot, style: lag}
  - {seat: 5, kind: bot, style: rock}
button: 4
adviceMode: before
steps:
  - id: h1
    text: "The button opens to $2.50, the small blind folds. You have {{Jc 7c}}. Your price is 27%."
    hint: "J7s is in the big-blind calling range (J6s+). Call."
    deals: [{hole: {0: [Jc, 7c]}}]
    script: [{seat: 1, type: fold}, {seat: 2, type: fold}, {seat: 3, type: fold}, {seat: 4, type: raise, to: 250}, {seat: 5, type: fold}]
    allowedActions: [fold, call, raise]
    expect: [{type: call}]
    completeWhen: {action: {type: call}}
  - id: h1-finish
    text: "Play it out."
    allowedActions: [fold, check, call, bet, raise]
    completeWhen: {street: complete}
```
```scene
id: l16-s2
version: 1
title: "Defend the big blind"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: rock}
  - {seat: 2, kind: bot, style: rock}
  - {seat: 3, kind: bot, style: rock}
  - {seat: 4, kind: bot, style: lag}
  - {seat: 5, kind: bot, style: rock}
button: 4
adviceMode: before
steps:
  - id: h2
    text: "Same spot with {{Ah Qd}}."
    hint: "AQo is in the 3-bet range. Raise to $10 (4× out of position)."
    deals: [{hole: {0: [Ah, Qd]}}]
    script: [{seat: 1, type: fold}, {seat: 2, type: fold}, {seat: 3, type: fold}, {seat: 4, type: raise, to: 250}, {seat: 5, type: fold}]
    allowedActions: [fold, call, raise]
    expect: [{type: raise, minTo: 1000, maxTo: 1000}]
    completeWhen: {action: {type: raise}}
  - id: h2-finish
    text: "Play it out."
    allowedActions: [fold, check, call, bet, raise]
    completeWhen: {street: complete}
```

```quiz
- q: You're on the button. UTG opens to $2.50. You hold {{Ks Td}}. Teaching chart?
  options: ["3-bet", "Call", "Fold"]
  answer: 2
  explain: "KTo isn't in the button's flatting range against an early open. Fold."
- q: Big blind vs a button open to 2.5 bb. What equity does a call need?
  options: ["About 17%", "About 27%", "About 40%", "50%"]
  answer: 1
  explain: "Call 1.5 to win 4 + 1.5: 1.5/5.5 = 27.3%."
- q: You 3-bet from the big blind against a $2.50 button open. Teaching size?
  options: ["$5", "$7.50", "$10", "All-in"]
  answer: 2
  explain: "4× out of position: $10. In position it would be 3×, $7.50."
```

```practise
- label: "Flashcards: defend or fold (big blind)"
  to: "#/cards/defend-nlhe"
```

---

### Lesson 17: `preflop-matchups`: Classic matchups: coin flips and domination

**Front matter:** `chapter: holdem-preflop` · `minutes: 6` · summary: "Pair vs two overs is a coin flip; a big pair is about 4 to 1; a dominated hand is nearly 3 to 1 behind."

**Objectives**

* Know the classic all-in matchups and their equities.
* Recognise domination.
* Know how much one random hand is worth against another.

**Lesson**

When two hands are all-in before the flop, a handful of patterns cover most spots:

| Matchup | Example | Favourite |
|---|---|---|
| Big pair vs smaller pair | {{As Ah}} vs {{Ks Kh}} | 82.6% (about 4.5 to 1) |
| Pair vs two overcards ("coin flip") | {{8h 8d}} vs {{As Kc}} | 55.6% for the pair |
| Small pair vs two overs | {{2h 2c}} vs {{As Kd}} | 53.0% for the pair |
| Two overs vs smaller pair, suited | {{As Ks}} vs {{2h 2c}} | 50.1% for AK |
| Pair vs one over, one under | {{Kh Kd}} vs {{As Kc}} | 70.0% for KK |
| **Domination**: same card, better kicker | {{As Kd}} vs {{Ah Qc}} | 74.0% |
| Big pair vs suited connectors | {{Qh Qd}} vs {{Js Ts}} | 81.1% |
| Two high vs two lower | {{As Kd}} vs {{Jh Th}} | 58.8% |
| Pair vs suited connector | {{8h 8s}} vs {{Js Ts}} | 50.4% |

**Domination** is the trap behind "any ace is good". With {{Ah Qc}} against {{As Kd}}, if an ace comes
you both pair it, and the king still wins. You're winning only about 1 time in 4.

Suits matter a little: AA vs KK is 82.6% when the kings' suits match the aces' (a king-high flush
in those suits would lose to an ace-high one) and 81.3% when they share no suit.

Against one random hand, AA wins **85.2%**, AKs 67.0%, 22 just 50.3%, and the worst hand, 32
offsuit, still wins **32.3%**. Preflop, very few hands are big underdogs. That's why position and
skill after the flop matter so much.

:::math Exact, all 1,712,304 boards
Each line is an exhaustive count of all C(48,5) boards (ties split):
{{As Ah}} vs {{Ks Kh}} 707,495/856,152 = 82.64%; {{Ah Ad}} vs {{Ks Kc}} 29,603/36,432 = 81.26%;
{{8h 8d}} vs {{As Kc}} 6,895/12,408 = 55.57%; {{As Kd}} vs {{2h 2c}} 201,023/428,076 = 46.96%;
{{As Kd}} vs {{Ah Qc}} 1,267,381/1,712,304 = 74.02%; {{Kh Kd}} vs {{As Kc}} 299,687/428,076 =
70.01%. Against one random hand: AA 893,604,787/1,048,786,200 = 85.20% (every opponent hand ×
every board).
:::

```chart
id: matchups-nlhe
```

```quiz
- q: "{{Qh Qc}} all-in against {{As Kd}}. Who's the favourite?"
  options: ["AK, about 57%", "QQ, about 57%", "Exactly 50/50", "QQ, about 80%"]
  answer: 1
  explain: "Pair vs two overcards is the classic coin flip, slightly in favour of the pair: 57.2% for QQ here."
- q: "{{As Kd}} vs {{Ah Qc}}: how often does AQ win (roughly)?"
  options: ["1 in 2", "1 in 3", "1 in 4", "1 in 10"]
  answer: 2
  explain: "AQ is dominated: 26.0%. When an ace comes, the king still plays."
- q: How much equity does the worst hand, 32 offsuit, have against one random hand?
  options: ["About 5%", "About 15%", "About 32%", "About 45%"]
  answer: 2
  explain: "32.3%. Preflop equities are closer than they feel."
```

---

### Lesson 18: `c-betting`: The continuation bet and board texture

**Front matter:** `chapter: holdem-postflop` · `minutes: 8` · summary: "The preflop raiser bets the flop. Small on dry boards, bigger on wet ones, less against stations."

**Objectives**

* Define a continuation bet (c-bet).
* Classify a flop as dry or wet.
* Choose a c-bet size and adjust it to the opponent.

**Lesson**

If you raised before the flop and got called, you can often bet the flop whatever you hit. That's a
**continuation bet**: you continue the story your raise told. It works because your opponent misses
most flops too: two unpaired cards miss two flops in three.

**Board texture** decides how often and how much:

* **Dry** boards have few draws: {{Kh 7s 2d}}, {{Ad 8c 3h}}. They favour the preflop raiser, who has more
  big cards. Bet **small (⅓ pot)** and often: a ⅓-pot bluff needs only 25% folds.
* **Wet** boards are connected or suited: {{9h 8h 6c}}, {{Js Ts 7d}}. They hit the caller's range and
  give lots of draws. Bet **bigger (⅔ pot)** with strong hands and good draws; check more of your
  misses.
* **Paired** boards ({{8c 8d 3s}}) are usually dry: bet small.

**Against the bot styles:**

* **Rock** (tight-passive): folds when it misses. C-bet small almost always.
* **Calling station**: calls with any pair or draw. Don't bluff it; bet your made hands bigger.
* **Maniac**: raises a lot. Bet your good hands and be ready to call a raise; check-call more.
* **TAG / LAG**: competent; stick to the baseline above.

```scene
id: l18-s1
version: 1
title: "C-bet the dry flop"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: rock}
  - {seat: 2, kind: bot, style: rock}
  - {seat: 3, kind: bot, style: rock}
  - {seat: 4, kind: bot, style: rock}
  - {seat: 5, kind: bot, style: rock}
button: 1
adviceMode: before
prelude:
  - {seat: 4, type: fold}
  - {seat: 5, type: fold}
  - {seat: 0, type: raise, to: 250}
  - {seat: 1, type: fold}
  - {seat: 2, type: fold}
  - {seat: 3, type: call}
  - {seat: 3, type: check}
steps:
  - id: flop
    text: "You opened {{Ac Qd}} from the cutoff; the big blind (a rock) called. Flop {{Kh 7s 2d}}, checked to you. You missed. What now?"
    hint: "Dry, king-high flop, a rock who folds when he misses: bet small, ⅓ to ½ pot (use the slider or **Half**)."
    deals: [{hole: {0: [Ac, Qd], 3: [9s, 8s]}, board: [Kh, 7s, 2d]}]
    allowedActions: [check, bet]
    allowedSizes: [min, half, two-thirds, pot]
    expect: [{type: bet, maxTo: 275}]
    completeWhen: {action: {type: bet}}
  - id: finish
    text: "The rock folds. Over many hands, these small bets pick up a lot of pots."
    allowedActions: [fold, check, call, bet, raise]
    completeWhen: {street: complete}
```

```quiz
- q: Which flop is the driest?
  options: ["{{9h 8h 6c}}", "{{Js Ts 7d}}", "{{Kh 7s 2d}}", "{{6h 5h 4h}}"]
  answer: 2
  explain: "K-7-2 in three suits: no flush draw and hardly any straight draws."
- q: You c-bet ⅓ of the pot as a bluff. How often must your opponent fold?
  options: ["25%", "33%", "50%", "75%"]
  answer: 0
  explain: "Risk ⅓ to win 1: (⅓)/(1 + ⅓) = 25%."
- q: You missed the flop against a calling station. Best default?
  options: ["Bet big", "Bet small", "Check and give up unless you improve", "Go all-in"]
  answer: 2
  explain: "Stations don't fold pairs or draws. Save the bluffs for players who fold."
```

---

### Lesson 19: `value-and-bluffs`: Value bets, bluffs and bet sizes

**Front matter:** `chapter: holdem-postflop` · `minutes: 9` · summary: "Bet when worse hands call or better hands fold. On the river, a pot-sized bet wants about one bluff for every two value bets."

**Objectives**

* Tell a value bet from a bluff.
* Choose a size for each.
* Balance river bets with the bluff ratio, and know when to drop the balance.

**Lesson**

A bet has a reason. There are only two good ones:

* **Value**: worse hands will call. If you're called, you win more often than not.
* **Bluff**: better hands will fold. You'd lose a showdown, but they give up often enough.

If neither is true (a medium hand that only gets called by better and folds out worse), **check**.

**Sizing.** For value, bet the most a worse hand will call. Against a calling station that's a lot:
⅔ pot or more, even with top pair. Against a rock, smaller: it only calls with strong hands. For
bluffs, bet the least that will make them fold.

**The bluff ratio.** On the river, if you only bet strong hands, good players just fold. If you
bluff too much, they call everything. The balance point: your bluffs should be the same share of
your bets as the pot odds you're offering. A **pot-sized** river bet gives 2 to 1, so about **1 bluff
for every 2 value bets** (⅓ bluffs). A **half-pot** bet: 1 bluff for every 3 value bets (¼).

**Drop the balance against bad players.** Against a station, bluff **never** and value-bet thinner.
Against a rock, bluff **more** (it folds too much) and value-bet only strong hands. That's the
exploitative lens in lesson 32.

:::math Where the ratio comes from
Bet *B* into pot *P*. A bluff-catcher calling *B* wins *P* + *B* when you bluff and loses *B* when you
don't. It's indifferent when P(bluff) × (*P* + *B*) = (1 − P(bluff)) × *B*, i.e. P(bluff) =
*B* / (*P* + 2*B*). Pot bet: 1/3. Half pot: 1/4. Two-thirds: 2/7.
:::

```scene
id: l19-s1
version: 1
title: "Value-bet the station"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: rock}
  - {seat: 2, kind: bot, style: station}
button: 0
adviceMode: before
prelude:
  - {seat: 0, type: raise, to: 250}
  - {seat: 1, type: fold}
  - {seat: 2, type: call}
  - {seat: 2, type: check}
  - {seat: 0, type: bet, to: 200}
  - {seat: 2, type: call}
  - {seat: 2, type: check}
  - {seat: 0, type: bet, to: 600}
  - {seat: 2, type: call}
  - {seat: 2, type: check}
steps:
  - id: river
    text: "River. You hold {{Ad Jc}} on {{Jh 8s 4c 2d 9h}}: top pair, top kicker. The station checks to you. Your move."
    hint: "Stations call with any pair. Bet big for value: ⅔ pot."
    deals: [{hole: {0: [Ad, Jc], 2: [8h, 7h]}, board: [Jh, 8s, 4c, 2d, 9h]}]
    allowedActions: [check, bet]
    allowedSizes: [half, two-thirds, pot]
    expect: [{type: bet, size: two-thirds}, {type: bet, size: pot}]
    completeWhen: {street: complete}
```

```quiz
- q: River, you have a medium hand. Better hands will call and worse hands will fold. Best play?
  options: ["Bet for value", "Bluff", "Check", "Raise"]
  answer: 2
  explain: "No worse hand calls and no better hand folds: a bet only loses. Check."
- q: You bet the pot on the river. What share of your bets can be bluffs to stay balanced?
  options: ["1/2", "1/3", "1/4", "None"]
  answer: 1
  explain: "You offer 2:1, so one bluff for every two value bets: ⅓."
- q: Against a calling station, how should you adjust?
  options: ["Bluff more", "Bluff less, value-bet thinner and bigger", "Only check", "Bet small with everything"]
  answer: 1
  explain: "Stations call too much: bluffs lose, value bets win more."
```

---

### Lesson 20: `playing-draws`: Playing draws: semi-bluffs and implied odds

**Front matter:** `chapter: holdem-postflop` · `minutes: 8` · summary: "Big draws are often favourites: bet and raise them. Small draws need a good price or a station to pay you."

**Objectives**

* Know which draws to play aggressively.
* Understand the semi-bluff: two ways to win.
* Avoid weak draws that win small and lose big.

**Lesson**

A **semi-bluff** is a bet or raise with a hand that's probably behind now but has good chances to
improve. It wins two ways: they fold right away, or they call and you hit.

**Big draws are strong hands.** {{Jh Th}} on {{9h 8c 2h}} (flush draw + open-ender, 15 outs) is
**56.3%** against {{As Ad}}. If all the money goes in on the flop, you're the favourite. So raise:
any folds are a bonus.

**Medium draws** (a flush draw or an open-ender, 8–9 outs) are about 1 in 3 to hit by the river.
Bet or raise them in position when your opponent can fold; call when the price is right; fold to
big bets on the turn (one card to come, about 1 in 5).

**Weak draws** (gutshots, non-nut flush draws on paired boards) are mostly folds to a bet. Beware
**reverse implied odds**: with a low flush draw, when you hit you sometimes run into a higher flush and
lose a big pot.

**Implied odds** (lesson 12) favour draws against **stations** (they pay you when you hit) and against
deep stacks. They don't exist against **rocks**: they fold when the flush comes in.

:::math The combo-draw shove
Flop pot $10, opponent bets $5, you have $50 left and raise all-in; they call with {{As Ad}}.
The final pot is $110 (10 + 50 + 50) and your equity is 557/990 (exact, all 990 turn-river pairs).
EV when called = 557/990 × 110 − 50 = **1177/99 ≈ +$11.89**. Every fold adds the $15 in the middle.
:::

```scene
id: l20-s1
version: 1
title: "Raise the monster draw"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 4, kind: bot, style: tag}
  - {seat: 5, kind: bot, style: rock}
button: 4
adviceMode: before
prelude:
  - {seat: 4, type: raise, to: 250}
  - {seat: 5, type: fold}
  - {seat: 0, type: call}
  - {seat: 0, type: check}
steps:
  - id: flop
    text: "You defended {{Jh Th}}. Flop {{9h 8c 2h}}. You check, the button bets $3. Look at your equity in the panel."
    hint: "15 outs, about 54% to hit by the river: raise."
    deals: [{hole: {0: [Jh, Th], 4: [Ks, Kd]}, board: [9h, 8c, 2h]}]
    script: [{seat: 4, type: bet, to: 300}]
    allowedActions: [fold, call, raise]
    allowedSizes: [min, pot, all-in]
    expect: [{type: raise}]
    completeWhen: {action: {type: raise}}
  - id: finish
    text: "Finish the hand. Hit or miss, raising was right."
    allowedActions: [fold, check, call, bet, raise]
    completeWhen: {street: complete}
```

```quiz
- q: Why is a semi-bluff better than a pure bluff?
  options: ["It's cheaper", "It can win when they fold and when you hit", "It's always called", "It hides your cards"]
  answer: 1
  explain: "Two ways to win: fold equity now and your outs later."
- q: "{{Jh Th}} vs {{As Ad}} on {{9h 8c 2h}}, all-in. Who's the favourite?"
  options: ["Aces, about 70%", "Aces, about 55%", "The draw, about 56%", "Exactly even"]
  answer: 2
  explain: "15 outs with two cards to come: the draw wins 557 of 990 run-outs, 56.3%."
- q: You have a gutshot (4 outs) on the turn and face a pot-sized bet from a rock. Best play?
  options: ["Call", "Raise", "Fold", "Call and bet the river"]
  answer: 2
  explain: "8.7% to hit vs 33% needed, and a rock won't pay you off if you hit."
```

---

### Lesson 21: `turn-and-river`: The turn and the river

**Front matter:** `chapter: holdem-postflop` · `minutes: 9` · summary: "Pots grow fast. Keep medium hands small, bet strong hands, and call rivers by price and by player."

**Objectives**

* Use pot control with medium-strength hands.
* Decide river calls with pot odds and the opponent's style.
* Recognise when a bet means strength.

**Lesson**

Each street the bets get bigger because the pot is bigger. A half-pot bet on the flop, turn and
river turns a $5 pot into $40. So by the river, mistakes are expensive.

**Pot control.** With a **medium hand** (one pair, weak kicker), you usually want a small pot: you
beat bluffs and lose to strong hands. Check behind in position on the turn, or check-call out of
position, rather than betting and facing a raise.

**Big hands** (two pair or better, top pair top kicker against stations) want a big pot: bet the
turn and the river.

**River calls** come down to two questions:

1. **The price.** A half-pot bet needs 25%, pot needs 33%.
2. **The player.** Does this player bluff often enough? A **rock** betting big on the river is
   almost never bluffing: fold one pair. A **maniac** bluffs constantly: call with one pair, even
   with a weak kicker.

The **same cards** can be a clear call against one player and a clear fold against another. That's
the heart of practical poker.

**Danger cards.** A turn or river that completes a flush or straight (a third heart, a card that
fills an open-ended draw) shifts the strength towards the player who called. Slow down.

```scene
id: l21-s1
version: 1
title: "Same hand, two players"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: maniac}
  - {seat: 2, kind: bot, style: rock}
  - {seat: 3, kind: bot, style: rock}
  - {seat: 4, kind: bot, style: rock}
  - {seat: 5, kind: bot, style: rock}
button: 0
adviceMode: before
prelude:
  - {seat: 3, type: fold}
  - {seat: 4, type: fold}
  - {seat: 5, type: fold}
  - {seat: 0, type: raise, to: 250}
  - {seat: 1, type: fold}
  - {seat: 2, type: call}
  - {seat: 2, type: check}
  - {seat: 0, type: bet, to: 275}
  - {seat: 2, type: call}
  - {seat: 2, type: check}
  - {seat: 0, type: bet, to: 550}
  - {seat: 2, type: call}
steps:
  - id: rock
    text: "River. You have {{Ah Td}} on {{Ts 9c 4h 2d 6s}}. The **rock** in the big blind check-called twice and now bets the pot. Decide."
    hint: "A rock's river pot bet is almost always two pair or better. Fold top pair."
    deals: [{hole: {0: [Ah, Td], 2: [9s, 9d], 1: [3c, 2c]}, board: [Ts, 9c, 4h, 2d, 6s]}]
    script: [{seat: 2, type: bet, to: 2200}]
    allowedActions: [fold, call, raise]
    expect: [{type: fold}]
    completeWhen: {action: {type: fold}}
```
```scene
id: l21-s2
version: 1
title: "Same hand, two players"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: maniac}
  - {seat: 2, kind: bot, style: rock}
  - {seat: 3, kind: bot, style: rock}
  - {seat: 4, kind: bot, style: rock}
  - {seat: 5, kind: bot, style: rock}
button: 0
adviceMode: before
prelude:
  - {seat: 3, type: fold}
  - {seat: 4, type: fold}
  - {seat: 5, type: fold}
  - {seat: 0, type: raise, to: 250}
  - {seat: 1, type: call}
  - {seat: 2, type: fold}
  - {seat: 1, type: check}
  - {seat: 0, type: bet, to: 300}
  - {seat: 1, type: call}
  - {seat: 1, type: check}
  - {seat: 0, type: bet, to: 600}
  - {seat: 1, type: call}
steps:
  - id: maniac
    text: "Now the same cards against the **maniac**, who bets pot on the river."
    hint: "A maniac bets with nothing a lot of the time. A pot bet needs 33%: call."
    deals: [{hole: {0: [Ah, Td], 1: [Qd, Jd], 2: [3c, 2c]}, board: [Ts, 9c, 4h, 2d, 6s]}]
    script: [{seat: 1, type: bet, to: 2400}]
    allowedActions: [fold, call, raise]
    expect: [{type: call}]
    completeWhen: {street: complete}
  - id: wrap
    text: "The rock had 9-9, a set. The maniac had Q-J, a missed straight draw. Same cards, opposite answers: the price is the same, the player isn't."
    allowedActions: []
    completeWhen: {acknowledged: true}
    advance: button
```

```quiz
- q: You hold one pair with a weak kicker on the turn, in position, and your opponent checks. Usually best?
  options: ["Bet big", "Check behind (pot control)", "Go all-in", "Fold"]
  answer: 1
  explain: "Medium hands want small pots: you beat bluffs, lose to strong hands."
- q: A rock bets the pot on the river. You have top pair. Usually?
  options: ["Call: you need 33%", "Fold: rocks rarely bluff", "Raise", "It doesn't matter"]
  answer: 1
  explain: "The price says 33%, but a rock's range here is mostly better hands."
- q: A maniac bets half the pot on the river. How often must you win to call?
  options: ["20%", "25%", "33%", "50%"]
  answer: 1
  explain: "Half-pot: 0.5/(1 + 2 × 0.5) = 25%. Maniacs bluff more than that."
```

---

### Lesson 22: `omaha-rules`: Omaha: four cards, exactly two

**Front matter:** `chapter: plo` · `minutes: 7` · summary: "Four hole cards, exactly two of them plus exactly three from the board. It sounds simple; it fools everyone at first."

**Objectives**

* Apply the exactly-two rule to make the best Omaha hand.
* Spot the classic misreads: the one-card flush, the one-card straight, the board full house.
* Know that winning hands are much stronger in Omaha.

**Lesson**

Omaha plays like Hold'em (button, blinds, four betting rounds, pot-limit betting from lesson 4) with
one big change: you get **four** hole cards, and your hand must use **exactly two of them and exactly
three from the board**. Not one, not three.

The rule creates traps for Hold'em players:

* **One suited card is not a flush.** {{Ah Kd Qc Js}} on {{Th 9h 8h 7h 2c}}: you hold one heart, so
  no flush. Your best hand is the straight Q-J-T-9-8 (Q-J from your hand).
* **Four to a straight on the board isn't enough.** {{Ts As Kd Kc}} on {{9s 8d 7c 6h 2s}}: the ten
  would make a straight in Hold'em, but you must use two cards. T-A or T-K plus three from the board
  is no straight. Your best hand is a pair of kings: K-K-9-8-7.
* **Quads on the board.** On {{7s 7d 7h 7c Ks}}, you can use only three sevens. {{Ac Ad 4s 2h}}
  makes 7-7-7-A-A, a full house.
* **Three of a kind in your hand is weak**: you can use only two of them, and the third is a card
  your opponents can't have.

Because each player builds 60 different five-card hands (6 pairs from your hand × 10 sets of three
from the board), **winning hands are bigger**. In Hold'em you finish with a straight or better about
10% of the time; in Omaha it's about **25%** (simulated). Two pair often loses. Top set is good, but
the nuts is what wins big pots.

:::math How Omaha hands are counted
Your hand: C(4,2) = 6 ways to choose two hole cards. The board: C(5,3) = 10 ways to choose three. The
evaluator checks all 60 five-card hands and keeps the best. Final-hand frequencies for one player
(PLO4, best of 60, N = 10,000,000 simulated deals): straight flush ≈ 0.09%, quads ≈ 0.48%, full house ≈ 6.35%,
flush ≈ 6.74%, straight ≈ 11.29%, trips ≈ 8.77%, two pair ≈ 36.85%, one pair ≈ 26.45%, high card
≈ 2.98%.
:::

```scene
id: l22-s1
version: 1
title: "Not a flush"
game: plo4
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: rock}
  - {seat: 2, kind: bot, style: tag}
button: 0
adviceMode: before
prelude:
  - {seat: 0, type: raise, to: 350}
  - {seat: 1, type: fold}
  - {seat: 2, type: call}
  - {seat: 2, type: check}
  - {seat: 0, type: bet, to: 400}
  - {seat: 2, type: call}
  - {seat: 2, type: check}
  - {seat: 0, type: check}
steps:
  - id: river
    text: "River. Four hearts on the board, and you hold the {{Ah}}. The big blind bets the pot. Read your hand before you act."
    hint: "One heart in your hand is no flush in Omaha. Your best hand is Q-J-T-9-8, and any two hearts beat it. Fold."
    deals: [{hole: {0: [Ah, Kd, Qc, Js], 2: [5h, 4h, Ts, 3c]}, board: [Th, 9h, 8h, 7h, 2c]}]
    script: [{seat: 2, type: bet, to: 1550}]
    allowedActions: [fold, call, raise]
    expect: [{type: fold}]
    completeWhen: {action: {type: fold}}
  - id: wrap
    text: "The big blind had {{5h 4h}}: a flush using exactly two hearts."
    allowedActions: []
    completeWhen: {acknowledged: true}
    advance: button
```

```quiz
- q: What's your best hand?
  hand: { game: plo4, hole: Ah Kd Qc Js, board: Th 9h 8h 7h 2c }
  options: ["Ace-high flush", "Straight, Q-J-T-9-8", "Straight, J-T-9-8-7", "Pair of tens"]
  answer: 1
  explain: "One heart isn't a flush. Q-J from your hand with T-9-8 makes the queen-high straight."
- q: Do you have a straight?
  hand: { game: plo4, hole: Ts As Kd Kc, board: 9s 8d 7c 6h 2s }
  options: ["Yes, T-9-8-7-6", "No: you'd need two cards from your hand", "Yes, a flush too", "Only if the ten is suited"]
  answer: 1
  explain: "You must use exactly two hole cards. T plus any other card of yours doesn't make a straight."
- q: How many five-card hands does each player make in four-card Omaha?
  options: ["21", "60", "100", "126"]
  answer: 1
  explain: "6 pairs of hole cards × 10 sets of three board cards = 60."
```

```practise
- label: "Flashcards: which Omaha hand wins?"
  to: "#/cards/winner-plo"
```

---

### Lesson 23: `plo-starting-hands`: PLO starting hands

**Front matter:** `chapter: plo` · `minutes: 8` · summary: "Equities run close. Look for hands that make the nuts: suited aces, double suits, connected cards, big pairs."

**Objectives**

* Explain why PLO preflop equities are close.
* Score a hand with the four good things.
* Use a simple opening guide by position.

**Lesson**

In Hold'em, aces beat kings about 82% of the time. In Omaha, **{{As Ah 7c 2d}}** is only **57%**
against **{{Kd Kc Qd Jc}}**, and the best possible hand, {{As Ah Ks Kh}}, has only about **71%**
against a random hand (simulated). Preflop, nobody is far ahead; the money is won after the flop by the
player who makes **the nuts** and gets paid.

So judge a hand by how often it makes **nut** hands. Look for four good things:

1. **A suited ace**: an ace with another card of its suit. Your flushes are the nut flush.
2. **Double-suited**: two cards each of two suits. Two flush chances, and only 13.5% of hands have it.
3. **Connected cards**: four cards within a five-rank window (like J-T-9-8 or Q-J-9-8) make many
   straights. Three high connected cards count for less.
4. **Big pairs or big cards**: AA or KK, or four cards ten and higher.

And avoid:

* **Danglers**: one card that doesn't work with the others ({{Ks Qd Jc 3h}}: the 3 is dead weight).
* **Three of a kind** in your hand.
* **Low straights**: 5-4-3-2 tends to make the bottom end of straights that lose to higher ones.

**Teaching guide** (pokey's points, not solver output): score 1 point each for a suited ace,
double-suited, and four cards T+; 2 points for a four-card rundown (span ≤ 4) or AA; 1 point for KK or
QQ or for three connected cards eight and higher; −2 for three of a kind. Then raise (pot) when
folded to you with:

| Seat | Raise with | Share of hands |
|---|---|---|
| UTG, HJ | 2+ points | 15.0% |
| CO, SB | 2+ points, or 1 point if it's a suited ace | 23.5% |
| BTN | 1+ point | 43.6% |

Against a raise, continue with 2+ points in position and 3+ out of position (and 3-bet AA with a
suited ace or good side cards).

:::math Close equities, exact
All 1,086,008 boards each (exhaustive): {{As Ah 7c 2d}} vs {{Kd Kc Qd Jc}} **44373/77572 = 57.20%**;
vs {{Kd Qc Jd Tc}} **10106/19393 = 52.11%**; {{As Ah Ks Kh}} vs {{Jd Tc 9d 8c}} **668445/1086008 =
61.55%**. Compare Hold'em {{As Ah}} vs {{Ks Kh}} 82.64%.

Against one random hand (simulated, N = 2,000,000 each): AAKK ds ≈ 70.6%, AA + rags ≈ 61.2–61.6%,
KQJT ds ≈ 59.2%, JT98 ds ≈ 55.7%, 7654 ds ≈ 47.1%, 9-8-4-2 rainbow ≈ 39.1%.

Suit patterns (exact, of 270,725 hands): double-suited 2808/20825 = 13.48%; single-suited 58.43%;
rainbow 10.55%; three of one suit 16.48%; four of one suit 1.06%. Shares in the table above are
exact counts of all 270,725 hands under the point rules (40,474 / 63,730 / 117,933 hands).
:::

```chart
id: plo-hand-classes
```

```scene
id: l23-s1
version: 1
title: "Play it or fold it"
game: plo4
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: tag}
  - {seat: 2, kind: bot, style: lag}
  - {seat: 3, kind: bot, style: station}
  - {seat: 4, kind: bot, style: rock}
  - {seat: 5, kind: bot, style: tag}
button: 3
adviceMode: before
steps:
  - id: h1
    text: "UTG with {{Kd Qc Jd 3h}}. Count the good things."
    hint: "One king-high suit and three connected high cards (1 point), plus a dangling 3. Fold from UTG."
    deals: [{hole: {0: [Kd, Qc, Jd, 3h]}}]
    allowedActions: [fold, call, raise]
    expect: [{type: fold}]
    completeWhen: {action: {type: fold}}
```
```scene
id: l23-s2
version: 1
title: "Play it or fold it"
game: plo4
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: tag}
  - {seat: 2, kind: bot, style: lag}
  - {seat: 3, kind: bot, style: station}
  - {seat: 4, kind: bot, style: rock}
  - {seat: 5, kind: bot, style: tag}
button: 3
adviceMode: before
steps:
  - id: h2
    text: "UTG again: {{Jh Th 9s 8s}}."
    hint: "Double-suited (1) and a four-card rundown (2): 3 points. Raise pot."
    deals: [{hole: {0: [Jh, Th, 9s, 8s]}}]
    allowedActions: [fold, call, raise]
    allowedSizes: [pot]
    expect: [{type: raise}]
    completeWhen: {action: {type: raise}}
  - id: h2-finish
    text: "Play it out."
    allowedActions: [fold, check, call, bet, raise]
    completeWhen: {street: complete}
```

```quiz
- q: Which hand is stronger in PLO?
  options: ["{{As Ah 7c 2d}}", "{{As Ah Ks Kh}}"]
  answer: 1
  explain: "AAKK double-suited: big pairs plus two nut-flush chances. AA with two rags is just one pair."
- q: Roughly how often does AA-7-2 (rainbow) beat K-K-Q-J double-suited?
  options: ["82%", "70%", "57%", "45%"]
  answer: 2
  explain: "57.2% (exact). In Hold'em, AA vs KK is about 82%."
- q: What's a dangler?
  options: ["A suited ace", "A card that doesn't connect or suit with the other three", "A pair in your hand", "The fourth board card"]
  answer: 1
  explain: "Like the 3 in K-Q-J-3: it adds almost nothing to the hand."
```

```practise
- label: "Flashcards: PLO open or fold"
  to: "#/cards/open-fold-plo"
```

---

### Lesson 24: `plo-postflop`: PLO after the flop: play the nuts

**Front matter:** `chapter: plo` · `minutes: 9` · summary: "Bet the nuts and nut draws. Be careful with second-best hands and non-nut draws. Count the pot before you commit."

**Objectives**

* Prefer nut hands and nut draws.
* Recognise when a strong-looking hand is in danger.
* Use pot-limit bet sizes and stack-to-pot ratio (SPR).

**Lesson**

In Hold'em, top pair is often good enough. In Omaha, with everyone holding 60 combinations, the best
hand at showdown is usually strong, so ask: **is my hand the nuts, or drawing to the nuts?**

* **Nut hands and nut draws:** bet and raise. Top set, the nut straight, the nut flush draw, a big
  wrap (lesson 25). These win big pots.
* **Second-best hands:** the king-high flush draw, the low end of a straight, bottom set. They look
  strong and lose big pots. Play them carefully, mostly by calling or checking.
* **One pair and two pair:** usually not enough to stack off on a wet board.

**Top set isn't always a favourite.** On {{9d 8s 2c}}, {{9s 9h 4c 3d}} (top set) is only **45.6%**
against {{Js Td 7c 6h}}, which has 20 straight outs. Sets are strong against other made hands and
weak against huge draws.

**Pot-limit sizing.** You can't bet more than the pot, so stacks go in over several streets. The
**stack-to-pot ratio (SPR)** = your stack ÷ the pot on the flop. With a low SPR (under about 3), top
set or top two pair is a hand to get all-in with. With a high SPR (over 10), you want the nuts or a
nut draw to commit.

**Blockers.** If you hold the {{As}} on a three-spade board, nobody else has the nut flush. Holding
key cards like that makes your opponent's strongest hands less likely.

```scene
id: l24-s1
version: 1
title: "Second-best flush"
game: plo4
seats:
  - {seat: 0, kind: hero}
  - {seat: 4, kind: bot, style: tag}
  - {seat: 5, kind: bot, style: rock}
button: 4
adviceMode: before
prelude:
  - {seat: 4, type: raise, to: 350}
  - {seat: 5, type: fold}
  - {seat: 0, type: call}
  - {seat: 0, type: check}
  - {seat: 4, type: bet, to: 500}
  - {seat: 0, type: call}
  - {seat: 0, type: bet, to: 1200}
steps:
  - id: turn
    text: "Turn. You have a king-high flush with {{Ks Qs 8d 7c}} on {{Js 6s 2h 3s}}. The button raises the pot after your bet. Check the panel."
    hint: "Only the ace-high flush beats you, and a TAG raising the pot here usually has it. Fold (or call only if the price is very good)."
    deals: [{hole: {0: [Ks, Qs, 8d, 7c], 4: [As, 5s, 5d, 4h]}, board: [Js, 6s, 2h, 3s]}]
    script: [{seat: 4, type: raise, to: 5350}]
    allowedActions: [fold, call, raise]
    expect: [{type: fold}]
    completeWhen: {action: {type: fold}}
```

```quiz
- q: On a three-spade board you hold the {{Ks}} and {{Qs}}. What's your flush?
  options: ["The nuts", "Second-best: the ace-high flush beats it", "Third-best", "Not a flush"]
  answer: 1
  explain: "K-Q of spades makes a king-high flush. Any player with the ace of spades and another spade beats it."
- q: Top set vs a 20-out wrap on the flop. Who's the favourite?
  options: ["Top set, about 80%", "Top set, about 55%", "The wrap, about 54%", "Even"]
  answer: 2
  explain: "{{9s 9h 4c 3d}} vs {{Js Td 7c 6h}} on {{9d 8s 2c}}: the wrap wins 223 of 410 run-outs, 54.4%."
- q: What does a low stack-to-pot ratio (SPR) mean?
  options: ["You must fold", "Strong but not-nut hands like top set can get all-in", "You need the nuts", "The pot is small"]
  answer: 1
  explain: "With little behind relative to the pot, one-pair-plus hands are worth committing."
```

---

### Lesson 25: `plo-outs-and-wraps`: Wraps, redraws and Omaha outs

**Front matter:** `chapter: plo` · `minutes: 7` · summary: "Omaha draws can have 20 outs. Count them with 45 unseen cards, and correct the rule of 4."

**Objectives**

* Count straight outs for wraps.
* Convert outs to odds with Omaha's denominators.
* Know what a redraw is.

**Lesson**

With four hole cards, straight draws can surround the board. That's a **wrap**. {{Js Td 7c 6h}} on
{{9d 8s 2c}} makes a straight with any 5, 6, 7, T, J or Q: **20 outs** (you hold one 6, one 7, one T,
one J). A Hold'em open-ender has 8.

Common Omaha straight draws:

| Draw | Example | Outs |
|---|---|---|
| Open-ender | {{Kd Qc 5h 4s}} on {{Jh Ts 3c}} | 8 (any 9 or A) |
| Gutshot | {{Kd Qc 5h 4s}} on {{Jh 9s 3c}} | 4 (any T) |
| 13-out wrap | {{Js Td 8c 7h}} on {{9s 6d 2c}} | 13 (any 5, plus the 7s, 8s and Ts you don't hold) |
| 20-out wrap | {{Js Td 7c 6h}} on {{9h 8s 2d}} | 20 |

After the flop you've seen 7 cards (4 + 3), so **45** are unseen; on the turn, 44. The rule of 4
overshoots even more here: 20 × 4 = 80%, exact **69.7%**. Use the corrected rule: 80 − 12 = 68%.

A **redraw** is a draw to a better hand when you already have a good one: the nut straight plus a
flush draw, or a set that can become a full house. Redraws are why Omaha all-ins on the flop are often
close.

:::math Omaha out odds
Turn: *n*/45; river: *n*/44; both: 1 − C(45 − *n*, 2)/C(45, 2). 20 outs: 1 − 300/990 = **23/33 =
69.70%**; turn alone 20/45 = **4/9 = 44.4%**. 13 outs: 247/495 = 49.90%. 9 outs: 4/11 = 36.36%.
Five-card PLO: denominators 44 and 43 (20 outs → 335/473 = 70.82%).
:::

```chart
id: outs-odds-plo
```

```quiz
- q: How many straight outs?
  hand: { game: plo4, hole: Js Td 7c 6h, board: 9h 8s 2d }
  options: ["8", "13", "17", "20"]
  answer: 3
  explain: "Q, J, T, 7, 6, 5 all make a straight: 4 + 3 + 3 + 3 + 3 + 4 = 20."
- q: 20 outs on the flop in PLO, all-in. Closest chance to hit by the river?
  options: ["80%", "70%", "60%", "45%"]
  answer: 1
  explain: "Exact 23/33 = 69.7%. The plain rule of 4 says 80%; the corrected rule says 68%."
- q: What's a redraw?
  options: ["Drawing a new hand", "A draw to a better hand when you already have a good one", "A misdeal", "A second flop"]
  answer: 1
  explain: "Like the nut straight with a flush draw: you're ahead, and can improve."
```

---

### Lesson 26: `plo5-basics`: Five-card PLO: what changes

**Front matter:** `chapter: plo5` · `minutes: 6` · summary: "Still exactly two. A fifth card means 100 hand combinations, more nuts, and even closer equities."

**Objectives**

* Apply the exactly-two rule with five hole cards.
* Know how hand strength shifts in PLO5.
* Adjust the PLO starting guide.

**Lesson**

Five-card PLO (PLO5) is Omaha with five hole cards. **The rule doesn't change**: exactly two from
your hand, exactly three from the board. You now have C(5,2) = 10 pairs of hole cards, so **100**
five-card hands to choose from.

What that does:

* **Hands get stronger.** A straight or better shows up about **35%** of the time per player
  (simulated), against 25% in four-card PLO. Two pair is worth even less.
* **Pairs are everywhere**: 49% of PLO5 hands contain a pair, and 4.2% hold two aces.
* **The nuts is more common**, so second-best hands lose even more often.
* **Equities are even closer.** {{As Ah 7c 4d 2s}} vs {{Kd Kc Qd Jc Th}} is **51.8%**.

The fifth card should help the other four: a second suit, a connector, a high card. Five cards that
pull in different directions are still a fold.

:::math PLO5 numbers
Hands: C(52,5) = 2,598,960. At least two aces: 2257/54145 = 4.17%; at least one pair 2053/4165 =
49.29% (exact). Final hands (simulated, N = 10,000,000): straight ≈ 15.24%, flush ≈ 9.60%, full house ≈
9.56%, quads ≈ 0.72%, straight flush ≈ 0.15%, two pair ≈ 37.63%. Exhaustive (850,668 boards):
{{As Ah 7c 4d 2s}} vs {{Kd Kc Qd Jc Th}} = 146827/283556 = 51.78%; {{As Ah Ks Qh 9c}} vs
{{Jd Td 9h 8c 7c}} = 312477/567112 = 55.10%.
:::

```quiz
- q: In five-card PLO, how many hole cards must you use?
  options: ["Any number", "Exactly two", "Exactly three", "At least two"]
  answer: 1
  explain: "The Omaha rule doesn't change: exactly two from your hand, three from the board."
- q: How many five-card hands does each player make in PLO5?
  options: ["60", "100", "126", "252"]
  answer: 1
  explain: "C(5,2) = 10 pairs of hole cards × 10 sets of three board cards."
- q: Compared with four-card PLO, made hands at showdown in PLO5 are...
  options: ["Weaker", "About the same", "Stronger", "Always flushes"]
  answer: 2
  explain: "More combinations: straights or better about 35% of the time vs 25%."
```

---

### Lesson 27: `plo5-strategy`: Five-card PLO strategy

**Front matter:** `chapter: plo5` · `minutes: 7` · summary: "Play hands where all five cards work together, chase only nut draws, and expect bigger swings."

**Objectives**

* Use the PLO5 starting guide.
* Value nut draws even more.
* Know that variance is higher.

**Lesson**

Everything from the PLO chapter applies, turned up a notch.

**Starting hands.** Use the same four good things, but since every hand has more of them, raise the
bar by a point: open **3+ points** from UTG and HJ, **3+ or 2 with a suited ace** from the CO and SB,
and **2+** on the button. That's 17.0%, 26.2% and 39.5% of hands (exact counts of all
2,598,960; "double-suited" here means at least two cards in each of two suits). With five cards, look for hands where **every card works**: a double-suited
rundown with an ace ({{Ah Kh Qs Js Ts}}) is ideal; {{Ac Ad 9s 5h 2c}} is mostly one pair.

**After the flop.** Nut draws are common, so non-nut draws are worse than in PLO4: the third-best
straight draw is often drawing dead. Prefer:

* sets with a redraw,
* nut straights with a flush draw,
* nut flush draws with extra straight outs.

**Variance.** Pots are big and equities close: expect bigger swings than PLO4 and much bigger than
NLHE (lesson 33).

```scene
id: l27-s1
version: 1
title: "All five cards working"
game: plo5
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: lag}
  - {seat: 2, kind: bot, style: rock}
  - {seat: 3, kind: bot, style: station}
  - {seat: 4, kind: bot, style: rock}
  - {seat: 5, kind: bot, style: rock}
button: 1
adviceMode: before
steps:
  - id: h1
    text: "Folded to you in the cutoff with {{Ah Kh Qs Js Ts}}."
    hint: "Suited ace, double-suited, four big cards, a rundown: raise pot."
    deals: [{hole: {0: [Ah, Kh, Qs, Js, Ts]}}]
    script: [{seat: 4, type: fold}, {seat: 5, type: fold}]
    allowedActions: [fold, call, raise]
    allowedSizes: [pot]
    expect: [{type: raise}]
    completeWhen: {action: {type: raise}}
  - id: finish
    text: "Play it out."
    allowedActions: [fold, check, call, bet, raise]
    completeWhen: {street: complete}
```

```quiz
- q: Which PLO5 hand is better to open from UTG?
  options: ["{{Ac Ad 9s 5h 2c}}", "{{Ah Kh Qs Js Ts}}"]
  answer: 1
  explain: "Every card works: suited ace, second suit, five big connected cards. A-A with three unrelated cards is mostly one pair."
- q: Why are non-nut draws worse in PLO5 than in PLO4?
  options: ["They aren't", "Opponents hold more combinations, so the nut draw is more often out there", "The pot is smaller", "You can use three cards"]
  answer: 1
  explain: "With 100 hand combinations each, someone usually has the better draw."
```

---

### Lesson 28: `hilo-rules`: Hi-Lo: reading the low

**Front matter:** `chapter: hilo` · `minutes: 8` · summary: "Half the pot goes to the best low: five different cards, eight or lower. Read lows from the top card down."

**Objectives**

* Know when a low qualifies (8-or-better).
* Rank two lows.
* Build the high and the low hands separately, each with exactly two hole cards.

**Lesson**

In **Omaha Hi-Lo 8-or-better** (PLO8), the pot is split in two: half for the best **high** hand
(normal rankings) and half for the best **low** hand. If nobody makes a low, the high hand wins it
all.

**What counts as a low:**

* **Five different ranks, all 8 or lower.** The ace counts as low (1).
* **Straights and flushes don't matter** for low. 5-4-3-2-A (the **wheel**) is the best low and also a
  straight for high.
* Pairs ruin a low: you need five *different* ranks.
* As always in Omaha: **exactly two** cards from your hand and three from the board. You may use
  **different** pairs of hole cards for your high and your low.

**Ranking lows: read from the top card down.** The lower the highest card, the better. 7-5-4-3-2
beats 7-6-3-2-A (both start with 7; then 5 beats 6). 8-4-3-2-A loses to 7-6-5-4-3.

**The board decides if a low is possible.** It needs at least **three different ranks from A to 8**.
That happens on 60% of boards. If the flop has two or fewer low cards, keep an eye on the turn and
river.

Example: you hold {{As 2d Kc Qh}} and the board is {{3c 5h 8s Kd Jc}}.
* **Low:** A-2 from your hand with 8-5-3 from the board: **8-5-3-2-A**.
* **High:** K-Q from your hand with K-J-8: **pair of kings**, K-K-Q-J-8.

:::math How often a low is possible
Rank-level count with card multiplicities, all C(52,5) boards: the board has ≥ 3 distinct ranks
from A–8 on 1,561,728 of 2,598,960 boards = **664/1105 = 60.09%**. Flop: 3 distinct low ranks
896/5525 = 16.22%; at least 2: 3472/5525 = 62.84%. A random four-card hand ends with a qualifying low
**34.81%** of the time (20881856/59984925).
:::

```scene
id: l28-s1
version: 1
title: "Read both halves"
game: plo8
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: rock}
  - {seat: 2, kind: bot, style: station}
button: 0
adviceMode: before
prelude:
  - {seat: 0, type: raise, to: 350}
  - {seat: 1, type: fold}
  - {seat: 2, type: call}
  - {seat: 2, type: check}
  - {seat: 0, type: bet, to: 400}
  - {seat: 2, type: call}
  - {seat: 2, type: check}
  - {seat: 0, type: check}
  - {seat: 2, type: check}
steps:
  - id: river
    text: "River. You hold {{As 2d Kc Qh}} on {{3c 5h 8s Kd Jc}}. Before you act: what's your low? What's your high? The station checks."
    hint: "Low 8-5-3-2-A; high a pair of kings. Bet: you're likely to win at least the low half."
    deals: [{hole: {0: [As, 2d, Kc, Qh], 2: [Kh, Jd, 9c, 9s]}, board: [3c, 5h, 8s, Kd, Jc]}]
    allowedActions: [check, bet]
    allowedSizes: [half, pot]
    expect: [{type: bet}]
    completeWhen: {street: complete}
  - id: wrap
    text: "The station's K-J (two pair, kings and jacks) wins high; your 8-5-3-2-A wins low. A split."
    allowedActions: []
    completeWhen: {acknowledged: true}
    advance: button
```

```quiz
- q: Which low wins?
  options: ["7-5-4-3-2", "7-6-3-2-A", "They tie"]
  answer: 0
  explain: "Both start with 7. Next card: 5 beats 6."
- q: The board is {{Ks Qd 8h 4c 4d}}. Can anyone make a low?
  options: ["Yes", "No: only two different low ranks on the board"]
  answer: 1
  explain: "8 and 4 are the only low ranks (the 4 is paired). A low needs three different low ranks from the board."
- q: Can you use different hole cards for your high and your low?
  options: ["Yes, two for each", "No, the same two", "Only if they're suited"]
  answer: 0
  explain: "Each half is a separate hand: exactly two hole cards for high and exactly two (any two) for low."
```

```practise
- label: "Flashcards: does a low qualify?"
  to: "#/cards/low-qualify"
- label: "Flashcards: best low"
  to: "#/cards/best-low"
```

---

### Lesson 29: `scoop-and-quarter`: Scoops, quarters and counterfeits

**Front matter:** `chapter: hilo` · `minutes: 8` · summary: "Winning both halves (a scoop) is the goal. Tying a half can lose you money, and the board can steal your low."

**Objectives**

* Know why scooping matters.
* Work out a quartered pot in money.
* Recognise counterfeiting and protect against it.

**Lesson**

**Scoop**: win both halves, or win high when no low is possible. Scooping is where Hi-Lo profits
come from. Winning half a pot you helped build often barely gets your money back.

**Quartered**: two players tie for one half, so each gets a quarter of the pot. Say three players
each put in $40 (pot $120). You tie the low with one player and lose the high:

* High half, $60, goes to the high winner.
* Low half, $60, is split: **$30 each**.

You put in $40 and got $30 back: **you lost $10 by "winning"**. If instead you'd also won the high,
you'd have $60 + $30 = **$90**. Nut lows tie a lot (A-2 is everyone's favourite low hand), so
quartering is common: in {{As 2s 3d Kc}} vs {{Ad 2d 7h 7c}}, **one board in four** quarters someone.

**Counterfeiting.** In Omaha you must use two hole cards, so when the board pairs one of your low
cards, your low may get worse, while opponents use that board card instead. You hold
{{As 2d Kc Kh}} on {{3c 4h 8s}}: you have the nut low, 8-4-3-2-A. If an **ace or a deuce** comes, a
player holding 2-5 or A-5 now has 5-4-3-2-A. You keep the nut low on only **77%** of run-outs.
Hold a third low card and you're protected: {{As 2d 3c Kh}} on {{4c 5h 8s}} keeps the nut low on
**every** turn and river.

:::math Counted exactly
Pot share in cents: 3 × 4,000 = 12,000. High 6,000; low 6,000 split 3,000/3,000.

{{As 2d Kc Kh}} on {{3c 4h 8s}}: of the 990 turn-river pairs, you still hold the nut low (ties
included) on 765 = **17/22 = 77.27%**. P(an A or 2 arrives) = 1 − C(39,2)/C(45,2) = **83/330 = 25.15%**.
{{As 2d 3c Kh}} on {{4c 5h 8s}}: 990/990.

{{As 2s 3d Kc}} vs {{Ad 2d 7h 7c}}: 279,810 of 1,086,008 boards end with a quartered half (25.77%);
pot share for the first hand 285555/543004 = 52.59%.
:::

```scene
id: l29-s1
version: 1
title: "Quartered"
game: plo8
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: rock}
  - {seat: 2, kind: bot, style: rock}
  - {seat: 3, kind: bot, style: station}
  - {seat: 4, kind: bot, style: station}
  - {seat: 5, kind: bot, style: rock}
button: 4
adviceMode: never
steps:
  - id: watch
    text: "Three-way pot. You hold {{Ah 2c 9d 9s}}. Check it down and watch the split."
    deals: [{hole: {0: [Ah, 2c, 9d, 9s], 3: [Ad, 2s, Kh, Kd], 4: [Qs, Qc, Jd, Th]}, board: [3h, 5c, 7s, Kc, Js]}]
    script: [{seat: 1, type: fold}, {seat: 2, type: fold}, {seat: 3, type: call}, {seat: 4, type: call}, {seat: 5, type: fold}, {seat: 3, type: check}, {seat: 4, type: check}, {seat: 3, type: check}, {seat: 4, type: check},
  {seat: 3, type: check}, {seat: 4, type: check}]
    allowedActions: [check]
    completeWhen: {street: complete}
  - id: wrap
    text: "The cutoff's three kings won high. You and the cutoff both had 7-5-3-2-A: each got a quarter. The pot was $3.50, so each quarter is 87.5¢: you put in $1 and got back 87¢ or 88¢ (the odd cent goes to the first tied player left of the button)."
    allowedActions: []
    completeWhen: {acknowledged: true}
    advance: button
```

```quiz
- q: Three players put in $40 each. You tie for low and lose high. What do you get back?
  options: ["$60", "$40", "$30", "$20"]
  answer: 2
  explain: "Low half is $60, split two ways: $30. You lost $10."
- q: You hold {{As 2d Kc Kh}}, the board is {{3c 4h 8s}} and the turn is an ace. What happened to your low?
  options: ["Nothing", "It's counterfeited: A-5 or 2-5 now beats it", "You no longer have a low", "It became a wheel"]
  answer: 1
  explain: "You still have 8-4-3-2-A, but players with 2-5 or A-5 make 5-4-3-2-A using the board's ace."
- q: Which hand protects an A-2 low against counterfeiting best?
  options: ["{{As 2d Kc Kh}}", "{{As 2d 3c Kh}}", "{{As 2d 9c 9h}}", "They're the same"]
  answer: 1
  explain: "The 3 is a spare low card: if an A or 2 comes, you can use A-3 or 2-3 instead."
```

---

### Lesson 30: `hilo-starting-hands`: Hi-Lo starting hands

**Front matter:** `chapter: hilo` · `minutes: 7` · summary: "Play hands that can scoop: A-2 with protection or high cards, A-3, and big double-suited hands. Fold the middle."

**Objectives**

* Rank Hi-Lo starting hands by scooping potential.
* Avoid middle cards.
* Use a simple PLO8 starting guide.

**Lesson**

The best Hi-Lo hands can win **both** ways. In order of strength:

1. **A-2 plus more**: A-2 with a suited ace, a third low card (A-2-3, A-2-4) for protection, or two
   high cards ({{As 2s Kd Kc}}). A-2-K-K vs Q-Q-J-T wins **65.6%** of the pot.
2. **A-3 and 2-3 hands** with an ace or suits.
3. **Big double-suited hands**: four cards ten or higher ({{Kd Kc Qh Qd}}) scoop when no low is
   possible, which is 40% of boards.

**Avoid the middle.** 9-8-7-6 looks great in PLO. In Hi-Lo its straights often come with a low on the
board, so it plays for half the pot at best, and its lows are poor. {{Ah 2h 3s Ks}} wins **58.5%** of the
pot against {{9d 8d 7c 6c}}.

**A-2 isn't everything.** A-2 with two unrelated cards makes a low only 36.5% of the time by the
river: it needs three *other* low cards on the board. A-2-3 makes one 49.5% of the time, A-2-3-4 53.1%.

**Teaching guide** (simplified): from early seats play A-2 or A-3 with a suited ace or a third low
card, and big double-suited high hands; on the button add any A-2, A-3 or 2-3 with an ace, and
suited high hands. Fold hands without an ace whose low cards are 6–8. Raising preflop is less
important than in PLO: hands run close, so seeing flops cheaply with scooping hands is fine.

:::math Exact pot shares
All 1,086,008 boards, pot share including quarters: {{As 2s Kd Kc}} vs {{Qh Qd Jh Td}}
**203641/310288 = 65.63%**; {{Ah 2h 3s Ks}} vs {{9d 8d 7c 6c}} **2542513/4344032 = 58.53%**;
{{As 2s 3d Kc}} vs {{Kh Kd Qh Qd}} **14501/28208 = 51.41%**.

Low by the river (exact): A-2 + two high cards 13028/35673 = 36.52%; A-2-3 + one high 11777/23782 =
49.52%; A-2-3-4 18937/35673 = 53.09%; random hand 34.81%.

Against a random hand (simulated, N = 2,000,000 each): {{As 2s Kd Kc}} ≈ 64.9%, {{Ad 2d Qh Jh}} ≈
60.4%, {{As 2s 3d Kc}} ≈ 60.1%, {{Ah 2h 3s 4s}} ≈ 57.3%, {{Kd Kc Qh Qd}} ≈ 52.6%, {{9d 8d 7c 6c}} ≈ 49.1%.
:::

```chart
id: hilo-low-odds
```

```quiz
- q: Which is the best Hi-Lo starting hand?
  options: ["{{9d 8d 7c 6c}}", "{{As 2s Kd Kc}}", "{{Qh Jh Ts 9s}}", "{{Kd Kc 5h 4s}}"]
  answer: 1
  explain: "A-2 for the nut low, suited ace and kings for the high: it can scoop."
- q: Why are middle cards like 9-8-7-6 weak in Hi-Lo?
  options: ["They can't make straights", "They make high hands that often split with a low, and no good low", "They're illegal", "They're fine"]
  answer: 1
  explain: "At best half the pot: the low half goes to someone else."
- q: About how often does A-2 with two high cards make a low by the river?
  options: ["About 75%", "About 60%", "About 37%", "About 15%"]
  answer: 2
  explain: "36.5%: it needs three different low board cards other than an ace or deuce."
```

---

### Lesson 31: `big-o`: Big O: five-card Hi-Lo

**Front matter:** `chapter: hilo` · `minutes: 5` · summary: "Five cards, Hi-Lo, exactly two. Lows are more common, so you need the nut low."

**Objectives**

* Know Big O's rules.
* Know how often lows happen.
* Adjust Hi-Lo hand selection.

**Lesson**

**Big O** is five-card Omaha Hi-Lo: five hole cards, pot-limit, 8-or-better low, exactly two hole
cards for each half. Everything in lessons 28–30 applies.

What changes:

* **More lows.** A random five-card hand makes a low **43%** of the time (four-card: 35%). With
  several players, a low is almost always made when the board allows one.
* **More ties.** Many players hold A-2, so nut lows get quartered more often. A-2-3 is worth much more
  than A-2: it makes a low 51.5% of the time, against 38.2% for A-2 with three high cards.
* **Second-best lows lose.** Play for the nut low and a high hand; fold lows like 7-6 or 8-x.

:::math Big O lows (exact)
Random five-card hand: 5106015296/11865018165 = **43.03%**. A-2 + three high cards: 586304/1533939 =
38.22%. A-2-3 + two high cards: 71864/139449 = 51.53%.
:::

```quiz
- q: How many hole cards do you use for the low in Big O?
  options: ["Any number", "Exactly two", "Three", "All five"]
  answer: 1
  explain: "Same rule as every Omaha game: exactly two."
- q: Compared with four-card Hi-Lo, lows in Big O are...
  options: ["Rarer", "About the same", "More common, so second-best lows lose more", "Impossible"]
  answer: 2
  explain: "43% per hand vs 35%: play for the nut low."
```

---

### Lesson 32: `player-types`: Reading the table: five player types

**Front matter:** `chapter: practical` · `minutes: 9` · summary: "Rocks, calling stations, maniacs, TAGs and LAGs. Spot them by how often they play and raise, then adjust."

**Objectives**

* Classify players by two habits: how many hands they play, and how aggressively.
* Know the main exploit for each type.
* Use pokey's bots to practise each adjustment.

**Lesson**

Two numbers describe most players:

* **How many hands they play** (VPIP: "voluntarily put money in the pot"): tight players play few,
  loose players many.
* **How aggressive they are**: do they bet and raise, or check and call?

That gives the types pokey's bots are built on:

| Bot | Style | Plays | Typical habit | How to beat it |
|---|---|---|---|---|
| **Rock** | tight-passive | ~12% | Only plays big hands, rarely bluffs | Steal its blinds, c-bet when it checks, **fold** when it bets big |
| **Calling station** | loose-passive | ~45% | Calls with anything, rarely raises | **Never bluff**; value-bet thinner and bigger |
| **Maniac** | loose-aggressive (extreme) | ~60% | Bets and raises constantly | Tighten up, let it bluff, **call down** lighter with good hands |
| **TAG** | tight-aggressive | ~22% | Solid, raises its good hands | Play the baseline; avoid big pots without a big hand |
| **LAG** | loose-aggressive | ~32% | Raises often, applies pressure | 3-bet it more, call wider in position |

(The percentages are the bots' target preflop participation rates in the simulator; simulator spike
to confirm.)

**Start from the baseline** (charts, pot odds, MDF), and **deviate when you've seen a clear habit**.
The baseline protects you against strong players; the deviations are where the money is against weak
ones. The advice panel in Play tells you which lens it's using: "Baseline" or "Against this player".

:::tip
Most beginners' biggest leak is bluffing calling stations and calling rocks. Reverse both and you'll
win more than any chart can teach.
:::

```scene
id: l32-s1
version: 1
title: "Bluff the rock, not the station"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: station}
  - {seat: 2, kind: bot, style: rock}
  - {seat: 3, kind: bot, style: rock}
  - {seat: 4, kind: bot, style: rock}
  - {seat: 5, kind: bot, style: rock}
button: 0
adviceMode: before
prelude:
  - {seat: 3, type: fold}
  - {seat: 4, type: fold}
  - {seat: 5, type: fold}
  - {seat: 0, type: raise, to: 250}
  - {seat: 1, type: fold}
  - {seat: 2, type: call}
  - {seat: 2, type: check}
steps:
  - id: rock
    text: "Against the **rock**: you missed with {{Qc Jc}} on {{As 8d 3h}}. It checks. Bet or give up?"
    hint: "A rock folds whenever it misses an ace. A small c-bet profits."
    deals: [{hole: {0: [Qc, Jc], 2: [9s, 9h], 1: [4d, 2c]}, board: [As, 8d, 3h]}]
    allowedActions: [check, bet]
    allowedSizes: [half]
    expect: [{type: bet}]
    completeWhen: {action: {type: bet}}
  - id: rock-finish
    text: "Play it out."
    allowedActions: [fold, check, call, bet, raise]
    completeWhen: {street: complete}
```
```scene
id: l32-s2
version: 1
title: "Bluff the rock, not the station"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: station}
  - {seat: 2, kind: bot, style: rock}
  - {seat: 3, kind: bot, style: rock}
  - {seat: 4, kind: bot, style: rock}
  - {seat: 5, kind: bot, style: rock}
button: 0
adviceMode: before
prelude:
  - {seat: 3, type: fold}
  - {seat: 4, type: fold}
  - {seat: 5, type: fold}
  - {seat: 0, type: raise, to: 250}
  - {seat: 1, type: call}
  - {seat: 2, type: fold}
  - {seat: 1, type: check}
steps:
  - id: station
    text: "Same cards against the **calling station**."
    hint: "Stations call with any pair. Check and give up unless you improve."
    deals: [{hole: {0: [Qc, Jc], 1: [9s, 9h], 2: [4d, 2c]}, board: [As, 8d, 3h]}]
    allowedActions: [check, bet]
    expect: [{type: check}]
    completeWhen: {action: {type: check}}
  - id: station-finish
    text: "Play it out."
    allowedActions: [fold, check, call, bet, raise]
    completeWhen: {street: complete}
```

```quiz
- q: Which player should you almost never bluff?
  options: ["Rock", "Calling station", "TAG", "LAG"]
  answer: 1
  explain: "A station calls with any pair or draw, so bluffs just lose."
- q: A rock suddenly raises big on the river. You have one pair. Usually?
  options: ["Call", "Fold", "Re-raise", "It's a coin flip"]
  answer: 1
  explain: "Rocks rarely bluff. Their big bets mean big hands."
- q: A player plays 60% of hands and raises most of them. Type?
  options: ["Rock", "Station", "Maniac", "TAG"]
  answer: 2
  explain: "Very loose and very aggressive: a maniac. Tighten up and call down lighter."
```

---

### Lesson 33: `bankroll-and-rake`: Win rate, swings, bankroll and rake

**Front matter:** `chapter: practical` · `minutes: 9` · summary: "Win rate is measured in big blinds per 100 hands. Short samples lie, swings are huge, and the rake is a real opponent."

**Objectives**

* Use bb/100 and standard deviation.
* Understand how long it takes to know your win rate.
* Size a bankroll, and price the rake per hour.

**Lesson**

Poker results are measured in **big blinds per 100 hands (bb/100)**. A good online player might win
**5 bb/100**: $5 per 100 hands at $0.50/$1.

**Swings are enormous.** A typical **standard deviation** is about **100 bb/100** in 6-max Hold'em and
about **160 bb/100** in PLO. That means after **10,000 hands** (more than 100 hours online), your
measured result is only known to within about **±20 bb/100** (95% of the time). A real winner at
+5 can easily show −15 after 10,000 hands. After 100,000 hands it's about ±6.

**Bankroll.** Keep enough buy-ins that a bad run doesn't wipe you out. Under a standard model, a
5 bb/100 Hold'em winner with **30 buy-ins** (3,000 bb) has about a **5%** risk of going broke; with 20
buy-ins, about 13.5%. PLO swings more: 40 buy-ins at the same win rate still carry about a 21% risk.
Use 30+ buy-ins for NLHE and 50+ for PLO.

**Rake is a player at the table that never loses.** Under pokey's example model:

* **Online**, $0.50/$1 6-max: about **5.5 bb/100**, or **$4.13 an hour** at 75 hands an hour.
* **Live**, $1/$2: about **25 bb/100**, or **$15 an hour** at 30 hands an hour, plus tips.

So a player who wins 5 bb/100 before rake is **a loser after rake** online in this model. Choose games
with low rake, play more hands in position, and don't call small pots you can't win: the rake comes out
of every pot that sees a flop.

:::math The models
95% interval for a measured win rate after *N* hands: ± 1.96 σ / √(*N*/100). σ = 100, *N* = 10,000:
± 1.96 × 100 / 10 = **± 19.6 bb/100**. *N* = 100,000: ± 6.2.

Risk of ruin (normal approximation, no refills): exp(−2 · wr · *B* / σ²). wr = 5, σ = 100,
*B* = 3,000 bb: exp(−3) = **4.98%**; *B* = 2,000: exp(−2) = 13.5%. PLO σ = 160, *B* = 4,000: 21.0%.

Online rake model: 5% of pots that see a flop, average raked pot $12, 55% of hands see a flop:
0.05 × 1,200¢ × 0.55 = 33¢ per hand for the table; your share 33/6 = **5.5¢ = 5.5 bb/100**; × 75
hands = 412.5¢ = **$4.13/hour**. Live: 450¢ per hand ÷ 9 players = 50¢ = 0.25 bb/hand = **25
bb/100**; × 30 hands = **$15/hour**.

σ values of 100 and 160 bb/100 are typical reported figures (not computed here); the rake inputs are
teaching assumptions. Real games differ.
:::

```chart
id: rake-cost
```

```quiz
- q: You've won 20 bb/100 over 5,000 hands of NLHE. What can you conclude?
  options: ["You're a big winner", "Very little: the uncertainty is about ±28 bb/100", "You should move up", "You're unlucky"]
  answer: 1
  explain: "1.96 × 100 / √50 ≈ 27.7. Thousands of hands are a tiny sample."
- q: A 5 bb/100 winner before rake pays 5.5 bb/100 in rake. Result?
  options: ["Wins 10.5", "Wins 5", "Loses about 0.5 bb/100", "Breaks even exactly"]
  answer: 2
  explain: "5 − 5.5 = −0.5 bb/100. The rake turned a winner into a small loser."
- q: Why does PLO need a bigger bankroll than NLHE?
  options: ["Higher blinds", "Bigger swings (higher standard deviation)", "More players", "It doesn't"]
  answer: 1
  explain: "Close equities and big pots: σ around 160 bb/100 vs 100."
```

---

### Lesson 34: `playing-for-real`: Playing for real: live and online

**Front matter:** `chapter: practical` · `minutes: 7` · summary: "Act in turn, bet in one motion, protect your cards, and be kind. Plus the online habits that matter."

**Objectives**

* Know the core rules of etiquette at a live table.
* Know the common online features and habits.
* Know where to stop.

**Lesson**

**At a live table:**

* **Act in turn.** Acting early (folding or betting before it's your turn) gives information away and
  annoys everyone.
* **Bet in one motion**, or say your amount out loud first. Putting chips out in several trips is a
  **string bet**, and the dealer may count only the first part. Saying "raise" first is always safe.
* **One chip = a call.** A single oversized chip without saying "raise" is just a call.
* **Protect your cards**: keep a chip or your hand on them. If the dealer mucks them, they're dead.
* **The cards speak**, but turn your whole hand face up at showdown so the dealer can read it.
* **Don't talk about a hand you're not in**, and never show your cards to a player still in the hand.
* **Tipping**: in many card rooms winners tip the dealer a small amount per pot. Count it as part of the rake.
* **Ask the dealer** whenever you're unsure. Beginners are welcome; ask before you act.

**Online:**

* A **time bank** limits how long you can think: decide quickly, and use the extra time for big
  decisions.
* **Auto-actions** ("check/fold", "call any") are handy but easy to misclick.
* Start with **one table**. Multi-tabling multiplies hands and mistakes.
* Use the site's hand history to review hands, like pokey's replay.

**Know when to stop.** Set a loss limit and a time limit before you sit down. Tiredness and tilt
(playing worse after bad luck) cost more than any leak in this course. Real-money gambling is for adults,
with money you can afford to lose. If it stops being fun, stop.

```quiz
- q: You put out one $5 chip facing a $2 bet without saying anything. What is it?
  options: ["A raise to $5", "A call", "A string bet", "A fold"]
  answer: 1
  explain: "A single oversized chip without a verbal raise is a call."
- q: What's a string bet?
  options: ["A bet made with many chips", "Putting chips in over several motions without declaring", "A bet on the river", "Betting out of turn"]
  answer: 1
  explain: "Declare your raise or put it in with one motion."
- q: Why protect your cards?
  options: ["It's a tell", "If the dealer mucks them by mistake, your hand is dead", "To keep them warm", "It's required online"]
  answer: 1
  explain: "An unprotected hand can be swept into the muck, and it can't be recovered."
```

---

### Lesson 35: `final-exam` ✔: Final exam

**Front matter:** `chapter: practical` · `minutes: 10` · summary: "Twelve questions across both games. 9 out of 12 earns the badge."

**Objectives**

* Check your knowledge of everything in the course.

**Lesson**

Twelve questions, one from each big idea. You need **9 correct** for the badge; retake as often as you
like (the badge keeps your best score).

```quiz
- q: The pot is $40 and your opponent bets $20. What equity do you need to call?
  options: ["20%", "25%", "33%", "50%"]
  answer: 1
  explain: "Call 20 into a final pot of 80: 25%."
- q: Flush draw on the flop, all-in. Closest chance to hit by the river?
  options: ["18%", "26%", "35%", "45%"]
  answer: 2
  explain: "378/1081 = 34.97%."
- q: What's the nuts?
  hand: { board: Qs Js 9s 4d 4h }
  options: ["{{As Ks}}", "{{4c 4s}}", "{{Ks Ts}}", "{{Qd Qh}}"]
  answer: 2
  explain: "K-T of spades makes a king-high straight flush (K-Q-J-T-9). Quad fours lose to it."
- q: Folded to you UTG with {{Kd 9d}}. Teaching chart?
  options: ["Raise", "Fold"]
  answer: 1
  explain: "UTG suited kings start at KTs. K9s opens from the hijack."
- q: Big blind vs a button open, you hold {{8c 7c}}. Teaching chart?
  options: ["3-bet", "Call", "Fold"]
  answer: 1
  explain: "87s is in the big blind's calling range."
- q: "Pot-limit: the pot is $30 and the player before you bets $10. Max raise to?"
  options: ["$40", "$50", "$60", "$70"]
  answer: 2
  explain: "Call 10 (pot 50), raise 50: to $60. Shortcut: 3 × 10 + 30."
- q: What's your best hand?
  hand: { game: plo4, hole: As Kh Qh 2d, board: Jh 9h 5h 5c 3s }
  options: ["Ace-high flush", "King-high flush", "Pair of fives", "Straight"]
  answer: 1
  explain: "You must use two hole cards: K-Q of hearts with three board hearts. The A of spades isn't a heart."
- q: Which low is best?
  options: ["8-4-3-2-A", "7-6-5-4-3", "7-6-4-3-2", "8-7-3-2-A"]
  answer: 2
  explain: "Compare from the top: 7 beats 8; then 6 = 6; then 4 beats 5."
- q: Three players each put in $40. You tie the low with one player and lose high. Net result?
  options: ["+$20", "$0", "−$10", "−$40"]
  answer: 2
  explain: "You get a quarter of $120 = $30 back for your $40."
- q: Which bot should you stop bluffing?
  options: ["Rock", "Calling station", "TAG", "Maniac"]
  answer: 1
  explain: "Stations call with anything."
- q: After 10,000 hands at σ = 100 bb/100, how precise is your measured win rate (95%)?
  options: ["±2 bb/100", "±6 bb/100", "±20 bb/100", "±50 bb/100"]
  answer: 2
  explain: "1.96 × 100 / √100 = 19.6."
- q: "{{Kh Kd}} all-in against {{As Kc}} before the flop. Kings win about..."
  options: ["50%", "60%", "70%", "82%"]
  answer: 2
  explain: "70.0%: the A-K has only one live card, the ace."
```

---

## 5. Strategy: three lenses and the teaching charts

holdumb's three "perfect strategy" chapters (lowest edge / practical / fun per dollar) don't fit a
game played against people: there is no fixed optimum to compute, because the best play depends on
the opponents. pokey teaches strategy through **three lenses** instead, and every piece of strategy
copy (lessons, advice panel, flashcard explanations) says which lens it uses.

### 5.1 Lens A: the baseline (`baseline`)

*"What a sound player does when they know nothing about the opponent."*

* **Contents**: position-based opening charts (§5.4), facing-a-raise charts, pot odds and required
  equity, MDF as a defence guide, the bluff ratio for river bets, c-bet sizing by texture, nut
  awareness in Omaha, scoop-first hand selection in Hi-Lo.
* **Why**: it is hard to exploit and protects a beginner from the worst mistakes (calling too
  much, limping, bluffing at random). It matches the TAG bot, so a learner can watch it play.
* **Honesty rule**: every chart says "Simplified teaching chart: not solver output." MDF and the
  bluff ratio are called *guides*, never rules.
* **Where taught**: lessons 12–21, 23–25, 27, 30.

### 5.2 Lens B: against this player (`exploit`)

*"Where the money comes from: adjust to a clear habit."*

The simulator's bot styles are the five classic player types. Proposed profiles (the simulator spike
owns the numbers; these are what the curriculum copy assumes):

| Bot id | Name in UI | Preflop VPIP / raise | Postflop habit | The exploit (copy) |
|---|---|---|---|---|
| `rock` | Rock | ~12% / ~8% | Bets only strong hands, rarely bluffs, folds when it misses | "Steal more, c-bet small, fold to big bets." |
| `station` | Calling station | ~45% / ~5% | Calls with any pair or draw, rarely raises | "Never bluff. Value-bet thinner and bigger." |
| `maniac` | Maniac | ~60% / ~40% | Bets and raises most streets | "Tighten up, let it bluff, call down lighter." |
| `tag` | TAG | ~22% / ~18% | Plays the baseline | "Stick to the baseline; avoid big pots without a big hand." |
| `lag` | LAG | ~32% / ~26% | Aggressive with a wide range | "3-bet it more, defend wider in position." |

Advice-panel rule: the verdict is computed against the bot's **modelled range for its style**
(that's already exploitative). When the exploit choice differs from the baseline choice, the panel
says so: "**Baseline:** Call · **Against this rock:** Fold (rocks rarely bluff here)."

### 5.3 Lens C: the long run (`bankroll`)

*"Will this make money after rake and survive the swings?"*

bb/100, standard deviation, confidence intervals, risk of ruin, rake per hour (§2.10). The Play
screen's session panel uses this lens: "**+8.0 bb/100** over 412 hands (±97 at 95%): too few hands to
tell", and "**Rake paid**: $14.20 (5.4 bb/100)". Taught in lesson 33.

### 5.4 Teaching charts: 6-max NLHE, 100 bb, no ante

All charts are **simplified teaching charts, not solver output**. Range notation: `22+` all pairs,
`A2s+` A2s–AKs, `K9o+` K9o–KQo, `T6s+` T6s–T9s. Combo counts are exact.

**Open-raise (first in), raise to 2.5 bb (SB: 3 bb):**

| Chart id | Seat | Range | Combos | % |
|---|---|---|---:|---:|
| `open-nlhe-utg` | UTG | 22+, A2s+, KTs+, QTs+, J9s+, T9s, 98s, 87s, ATo+, KJo+ | 238 | 17.95 |
| `open-nlhe-hj` | HJ | 22+, A2s+, K8s+, Q9s+, J9s+, T8s+, 98s, 87s, 76s, 65s, A9o+, KTo+, QTo+, JTo | 322 | 24.28 |
| `open-nlhe-co` | CO | 22+, A2s+, K5s+, Q7s+, J7s+, T7s+, 97s+, 86s+, 75s+, 65s, 54s, A5o+, K9o+, Q9o+, J9o+, T9o | 466 | 35.14 |
| `open-nlhe-btn` | BTN | 22+, A2s+, K2s+, Q4s+, J6s+, T6s+, 96s+, 85s+, 74s+, 64s+, 53s+, 43s, A2o+, K7o+, Q8o+, J8o+, T8o+, 98o, 87o | 642 | 48.42 |
| `open-nlhe-sb` | SB (raise or fold) | 22+, A2s+, K4s+, Q6s+, J7s+, T7s+, 96s+, 86s+, 75s+, 65s, 54s, A4o+, K8o+, Q9o+, J9o+, T9o | 502 | 37.86 |

Nesting (checked): UTG ⊂ HJ ⊂ CO ⊂ SB ⊂ BTN.

**Facing a raise:**

| Chart id | Spot | 3-bet | Call | Fold |
|---|---|---|---|---|
| `defend-nlhe-bb-vs-btn` | BB vs BTN 2.5 bb open (SB folded) | TT+, AJs+, KQs, A5s, A4s, AQo+ (78 combos, 5.88%) — to 10 bb | 22–99, A6s–ATs, A3s, A2s, K2s–KJs, Q5s–QJs, J6s–JTs, T6s+, 96s+, 85s+, 74s+, 64s+, 53s+, 43s, A2o–AJo, K8o–KQo, Q9o–QJo, J9o–JTo, T8o+, 98o, 87o (524 combos, 39.52%) | rest (54.6%) |
| `defend-nlhe-btn-vs-open` | BTN vs a UTG/HJ/CO open | QQ+, AKs, AKo, A5s (38, 2.87%) — to 3× | 22–JJ, ATs–AQs, KJs, KQs, QJs, JTs, T9s, 98s, 87s, AQo (112, 8.45%) | rest |

Implementation: the ranges are data in `src/sim/strategy/charts.ts` (range strings parsed at build
time into 169-cell grids); the combo counts above are unit tests.

### 5.5 PLO starting-hand guidance (simplified)

Points (lesson 23): suited ace +1; double-suited +1 (PLO5: two suits with ≥ 2 cards each); four-card
rundown with span ≤ 4 (ace may play low) +2, else three connected cards with the lowest 8 or higher
+1; AA +2, else KK or QQ +1; four cards T or higher +1; three or more of one rank −2.

| Chart id `plo-open-guide` | PLO4 rule | PLO4 share (exact) | PLO5 rule | PLO5 share (exact) |
|---|---|---|---|---|
| UTG, HJ | ≥ 2 | 40,474 / 270,725 = 14.95% | ≥ 3 | 441,848 / 2,598,960 = 17.00% |
| CO, SB | ≥ 2, or 1 with a suited ace | 63,730 / 270,725 = 23.54% | ≥ 3, or 2 with a suited ace | 681,600 / 2,598,960 = 26.23% |
| BTN | ≥ 1 | 117,933 / 270,725 = 43.56% | ≥ 2 | 1,025,932 / 2,598,960 = 39.47% |

The point function is pure and lives in `src/sim/strategy/ploPoints.ts`; flashcards and the advice
panel use it. Hi-Lo guidance (lesson 30) is copy only: A-2/A-3 with protection or a suited ace,
big double-suited high hands; fold middle cards.

---

## 6. Charts section spec

Route `#/charts` lists charts grouped by game; `#/charts/<id>` opens one. Every chart has: title, a
one-line "what it's for", the table/grid, a "Where these numbers come from" footer (exact /
simulated with N / model with assumptions), and a link to the lesson that teaches it. Tables at
360px: at most 4 columns visible; extra columns behind a segmented toggle; first column sticky; no
horizontal page scroll (a table may scroll inside its own container only if unavoidable, with a
visible fade). Grids: 13 × 13 cells of 24 px plus 16 px labels = 328 px. Colour is never the only
signal: every grid cell also has a letter (R / C / 3 / ·) and tapping a cell shows a sheet with the
hand, combos and the action in words.

| Chart id | Title | Contents | Source of truth | 360px display |
|---|---|---|---|---|
| `hand-rankings` | Hand rankings | 9 categories with example cards; counts and % for 5-card (exact), Hold'em 7-card (exact), PLO4/PLO5 (simulated, N = 10⁷) | constants in `src/sim/math/handFreq.ts`, pinned by tests; 5-card count re-derived by an exhaustive test with the engine evaluator, 7-card in a slow test | Toggle 5-card / Hold'em / PLO4 / PLO5; columns: hand, example, count, % |
| `preflop-odds` | How often you're dealt… / flop… | §2.3 tables | exact fractions in `src/sim/math/preflop.ts` | Two cards stacked (Hold'em, Omaha); columns: event, "1 in N", % |
| `outs-odds-nlhe` | Outs to odds (Hold'em) | n = 1–21: turn n/47, river n/46, both 1 − (47−n)(46−n)/2162; rule of 2, rule of 4, corrected | formula in `src/sim/math/outs.ts` (exact rationals) | Columns: outs, one card, both cards; toggle "show the rules" swaps to rule-of-2/4 columns with the difference |
| `outs-odds-plo` | Outs to odds (Omaha) | same with 45/44 (PLO4) and 44/43 (PLO5), n = 1–25 | same module, parameterised by unseen count | Toggle PLO4 / PLO5 |
| `pot-odds` | Pot odds → equity needed | rows: ¼, ⅓, ½, ⅔, ¾, pot, 1.5×, 2× pot; columns: odds ratio, required equity; plus a calculator (pot, bet → required equity in cents) | `src/sim/math/potOdds.ts` | Calculator on top (two number fields), table below |
| `bet-size-math` | Bet sizes: bluffs and defence | same rows; columns: bluff break-even fold %, MDF, balanced bluff share | same | Toggle "as the bettor" / "as the defender" |
| `pl-max` | Pot-limit maximum | calculator: pot, bet faced, your chips in → max raise-to; worked examples from §2.6 | `maxRaiseTo` in the engine's action registry (same function the Pot button uses) | Calculator + 4 examples |
| `open-nlhe-utg`, `-hj`, `-co`, `-btn`, `-sb` | Opening chart by seat | §5.4 | `src/sim/strategy/charts.ts` | 13 × 13 grid; seat selector chips; footer: combos and % |
| `defend-nlhe-bb-vs-btn`, `defend-nlhe-btn-vs-open` | Facing a raise | §5.4 | same | 13 × 13 grid with 3-bet / call / fold letters |
| `equity-169` | Equity vs one random hand | all 169 classes, exact | precomputed JSON (`vsrand169.json`, exact fractions) checked in; spot-checked by a test (AA, 72o, 32o) | Grid heat map with % in each cell (font 9 px) and tap-for-detail; or sorted list toggle |
| `matchups-nlhe` | Classic preflop matchups | §2.7 table | constants, pinned by tests; the in-app exact enumerator (1.7 M boards) recomputes any matchup on demand in a Worker | List of cards: two hands, bar, % |
| `plo-hand-classes` | PLO hand classes | §2.8 tables (exact matchups; simulated vs-random with N) + suit-pattern frequencies | constants | Two sections; every simulated value has "≈" and N in the footer |
| `plo-open-guide` | PLO starting points | §5.5 point rules and thresholds | `ploPoints.ts` | Rules list + threshold table with PLO4/PLO5 toggle; a "score my hand" input |
| `hilo-low-odds` | Hi-Lo: how often a low | §2.9 table + counterfeit example | constants (exact) | Single table, "1 in N" and % |
| `rake-cost` | What the rake costs | calculator: stakes, rake %, cap, avg pot, % of hands to a flop, players, hands/hour → bb/100 and $/hour; defaults = §2.10 online model; second preset = live model | `src/sim/math/rake.ts` (cents, exact rationals) | Calculator with presets |
| `variance` | Win rate and swings | calculator: win rate, σ, hands → 95% interval; bankroll → risk of ruin | `src/sim/math/variance.ts` (floating point; labelled "model") | Calculator + small chart of the interval vs hands |

Equity computed live in the app (matchups, any user-entered hand) is **exact enumeration** for
Hold'em heads-up (≤ 1,712,304 boards, a Worker, about 1 s on a phone) and Monte Carlo for Omaha
vs random or multi-way, always shown as "≈ x% (simulated, N = …)". The simulator spike owns the
performance budget.

---

## 7. Flashcards spec

Route `#/cards` lists decks; `#/cards/<deckId>` runs a session of 10–20 cards. A card has a
**prompt** (cards drawn with `{{…}}`), **2–4 answer buttons** (or an ordering task), and after
answering: correct/incorrect, the answer, and a one- or two-line **explanation** generated from the
engine's result (e.g. "Q-J of hearts with three board hearts: king-high flush"). No free text input.

**Generated cards stay valid** because the generator never writes an answer by hand: it deals cards
from a seeded RNG, asks the engine's evaluator / outs counter / chart module for the answer, and
builds distractors that the evaluator confirms are wrong. Each generated card stores
`{deckId, templateId, seed}`, so it can be re-created exactly; a test generates 1,000 cards per deck
and re-checks every answer with an independent brute-force path (e.g. outs by trying all 46 river
cards).

| Deck id | Title | Game | Type | Prompt → answer | Explanation |
|---|---|---|---|---|---|
| `rank-hands` | Rank the hands | — | generator | Two (or three) 5-card hands of different categories → which ranks higher (or order them) | Category names + rarer-is-higher line with counts |
| `hand-names` | Name the hand | — | generator | One 5-card hand → its category (4 options) | "Three of a kind: three 7s, K and 2 kickers" |
| `winner-nlhe` | Which hand wins? (Hold'em) | nlhe | generator, biased to kicker/board-plays/counterfeit spots | Board + 2 hole pairs → A / B / split | Both best fives spelled out |
| `winner-plo` | Which hand wins? (Omaha) | plo4 | generator, biased to traps (one-card flush, 4-straight boards, board trips/quads, pair in hand + pair on board) | Board + two 4-card hands → A / B / split | "A has only one heart: no flush. B: Q-J + T-9-8 straight" |
| `winner-plo5` | Which hand wins? (PLO5) | plo5 | same, 5 cards | same | same |
| `nuts-nlhe` | Name the nuts (Hold'em) | nlhe | generator (flop, turn or river boards) | Board → which of 4 hole-card pairs is the nuts | Checklist line: "Paired board → quads possible: 8-8" |
| `nuts-plo` | Name the nuts (Omaha) | plo4 | generator | Board → which of 4 two-card holdings (ranks/suits) makes the nuts using exactly two | same |
| `outs-nlhe` | Count the outs | nlhe | generator: both hands face up on the flop or turn, hero behind | → number of outs (4 options) | List of out cards; ties shown separately ("plus 3 that split") |
| `outs-plo` | Count the outs (Omaha) | plo4 | generator, straight/flush draws incl. wraps | → number of outs | Out cards grouped by rank |
| `odds-quick` | Outs to odds | nlhe/plo4 | generator over n = 1–21 and street | "9 outs, one card to come" → % bucket (4 options) | Exact fraction + rule of 2/4 + correction |
| `pot-odds-quick` | Pot odds quick math | — | generator: pot and bet in round dollars | → equity needed (4 options) | "Call 15 into 60 → 25%" |
| `pl-max` | Pot-limit max raise | plo4 | generator: pot, bet, your chips in | → max raise-to (4 options) | "Call 10 (pot 50), raise 50 → 60" |
| `open-fold-nlhe` | Open or fold? | nlhe | generator: random seat (UTG–SB) + random hand, weighted to chart edges | → Raise / Fold | "K9s: hijack and later (UTG starts at KTs)" |
| `defend-nlhe` | 3-bet, call or fold? | nlhe | generator: BB vs BTN or BTN vs open + hand | → 3-bet / Call / Fold | Chart line + price (27.3% for the BB) |
| `open-fold-plo` | PLO: open or fold? | plo4/plo5 | generator: seat + hand | → Raise / Fold | Points breakdown: "suited ace +1, rundown +2 = 3" |
| `low-qualify` | Does a low qualify? | plo8 | generator: board, or hole + board | → Yes / No (and "whose?" variant) | "The board's low ranks are A, 4 and 7: a low is possible. Your 2-3 adds two more: 7-4-3-2-A." |
| `best-low` | Best low | plo8/plo5-8 | generator: hole + board → your low (4 options); or 3 lows → the best | Read-from-the-top explanation |
| `scoop-or-split` | Scoop, split or quarter? | plo8 | generator: board + 2–3 hands | → who wins high, who wins low, share in cents | Pot breakdown in cents |
| `matchups` | Preflop matchups | nlhe | fixed list (§2.7, 17 cards) | Two hands → equity bucket (≈50 / 55 / 70 / 80%) | Exact % and the pattern name |
| `odds-facts` | Odds to remember | nlhe/plo | fixed list (§2.3, §2.9: ~20 cards) | "How often do you flop a set with a pair?" → "1 in 8.5" | Exact fraction |

**Spaced repetition: Leitner, 5 boxes.** New cards start in box 1. Correct → move up one box;
wrong → back to box 1. Review intervals: box 1 every session, box 2 after 1 day, box 3 after 3 days,
box 4 after 7 days, box 5 after 21 days. A session takes due cards first (lowest box first), then new
ones, up to the session size. For **generated** decks the Leitner unit is the card's **template**
(e.g. `outs-nlhe/flush-draw`, `nuts-nlhe/paired-board`, `open-fold-nlhe/BTN/offsuit-king`), and each
review deals a fresh instance of that template, so learners master the concept, not one picture.
Fixed decks use the card id. Progress is stored in localStorage with the app's export/import.
Each deck shows "mastered" = templates in box 4 or 5.

---

## 8. Simulator advice: tiers and wording

Before you confirm an action, the panel shows (simulator spike owns the computation; this is the
copy contract):

1. **Your equity** vs the opponents' likely ranges: "**≈ 38%** vs the station's likely hands
   (simulated, 2,000 run-outs)". Exact when it can be enumerated cheaply (heads-up Hold'em river or
   turn vs a range); then no "≈".
2. **Pot odds**: "Pot $12.50 · to call $4.50 · **you need 26.5%**" (required equity = call ÷ pot after
   call).
3. **Verdict per available action** with a tier badge (text + icon + colour, never colour alone).
4. **Better alternative** when your selected action isn't the best tier.
5. A "Why?" expander with the range summary ("Rock 3-bet range: QQ+, AK") and the lens used.

**Tiers** are the simulator's (`simulator.md` §3.7, `DecisionTier`): regret *r* = EV(best) −
EV(choice) in big blinds, with the estimate's standard error σ_r.

| Tier id | Badge | Rule | Example used in lessons |
|---|---|---|---|
| `best` | "**Best play**" | *r* ≤ max(0.05 bb, 2σ_r) | call {{Kc Jd}} vs the maniac's river pot bet (l13) |
| `close` | "**Close**" | *r* ≤ 0.5 bb | call vs fold with a draw just short of odds against a station |
| `small` | "**Small mistake**" | *r* ≤ 2 bb | open-limping the button; c-betting pot instead of ⅓ on a dry board |
| `costly` | "**Costly**" + alternative card | *r* ≤ 6 bb | calling the turn pot bet with a flush draw against a made king (l12: about 2.3 bb) |
| `blunder` | "**Blunder**" + alternative card | *r* > 6 bb | folding when check is free in a big pot; calling the rock's river pot bet with one pair (l21) |

A second tap is required for the tiers in `confirmOn` (decisions U14: default `costly`, i.e. costly
and blunder). Curriculum rules on top of the EV: **folding when you could check** is always shown
with the copy below whatever its regret; preflop Hold'em spots also show the **chart line**
("Chart (CO): open") because the TAG bot plays the teaching charts (decisions O4).

**Copy templates** (variables in `{}`):

| Situation | Verdict line | Better-alternative line |
|---|---|---|
| Call with enough equity | "**Call** is right: you have {eq} and need {need}." | — |
| Call short of odds | "**Call** needs {need}; you have about {eq}." | "**Fold** instead: you're {gap} points short. (Implied odds would need about ${x} more when you hit.)" |
| Call short, but implied odds vs station | "Short on direct odds, but this player pays off." (tier `close`) | — |
| Fold with enough equity | "**Fold** gives up {eq} of a ${pot} pot; you only need {need}." | "**Call**: it wins about ${ev} on average." |
| Fold when check is free | "Folding when you can check costs you your share of the pot." | "**Check** instead: it's free." |
| Bluff into a station | "Stations call with any pair: this bluff works only {fold}% of the time." | "**Check** and give up unless you improve." |
| Thin value vs a rock | "Rocks only call with better hands here." | "**Check**: you beat its bluffs, and it rarely has any." |
| Missed value vs a station | "A station would call with worse hands." | "**Bet {size}**: worse pairs call." |
| Small c-bet vs rock on a dry board | "**Bet ⅓ pot**: a rock folds most misses (needs 25%)." | — |
| Non-nut Omaha draw facing pot | "Your {flush} draw isn't the nuts; {beats} beats it." | "**Fold**: drawing to second best in Omaha loses big pots." |
| One-card "flush" in Omaha | "You have one {suit}: in Omaha that's no flush." | "**Fold** / **Check**: your best hand is {hand}." |
| Hi-Lo: half-pot hand facing raise multi-way | "You're playing for half the pot at best; {n} players can quarter you." | "**Call** instead of raising" / "**Fold**". |
| Preflop open outside chart | "{hand} isn't in the {seat} chart." | "**Fold** from {seat}; it opens from {firstSeat}." |
| Open-limp | "Limping lets the blinds in cheaply and can't win the pot now." | "**Raise to {size}** or fold." |
| Exploit differs from baseline | "**Baseline:** {a} · **Against this {bot}:** {b} ({reason})." | — |

**Wording rules.** Say "about" and "on average"; never "you will win". Simulated equities always
carry "≈" and the sample size in the Why? expander. Show equities to whole percent in the badge and
one decimal in Why?. Money to the cent. Never call a losing-but-best action green "+": the badge says
"Best play" and the number keeps its sign. Never suggest a bot's cards are known.

---

## 9. Glossary

`glossary.json` entries (`{term, definition, seeAlso}`); definitions are final copy, one or two
sentences each. `seeAlso` is the lesson id.

| Term | Definition | Lesson |
|---|---|---|
| All-in | Betting all your chips. You can only win from each opponent what you put in. | `betting-structures` |
| Big blind (BB) | The larger forced bet, posted two seats left of the button; also the unit for stakes and win rates (bb). | `table-and-positions` |
| Small blind (SB) | The smaller forced bet, half the big blind, one seat left of the button. | `table-and-positions` |
| Button (BTN) | The dealer disc; the seat that acts last after the flop. | `table-and-positions` |
| UTG / HJ / CO | Under the gun, hijack, cutoff: the 6-max seats from first to act to just before the button. | `table-and-positions` |
| Position | Where you act relative to others; "in position" means acting after your opponent. | `position` |
| Preflop / flop / turn / river | The four betting rounds: before the board, after three cards, after the fourth, after the fifth. | `a-hand-of-holdem` |
| Board | The community cards everyone shares. | `a-hand-of-holdem` |
| Hole cards | Your private cards: two in Hold'em, four or five in Omaha. | `a-hand-of-holdem` |
| Check / bet / call / raise / fold | The five things you can do on your turn: pass, put chips in first, match a bet, increase it, or give up the hand. | `a-hand-of-holdem` |
| Limp | Calling the big blind preflop instead of raising. | `opening-ranges` |
| Open | The first raise of a hand. | `opening-ranges` |
| 3-bet / 4-bet | A re-raise of a raise; the re-raise of that. | `facing-a-raise` |
| Range | All the hands a player could have in a spot. | `opening-ranges` |
| Combo | One specific pair of cards; AK has 16 combos (4 suited, 12 offsuit). | `opening-ranges` |
| Suited / offsuit | Same suit / different suits. | `starting-odds` |
| No-limit (NL) | You may bet any amount up to all your chips. | `betting-structures` |
| Pot-limit (PL) | The biggest raise is: call, then raise the size of the pot. | `betting-structures` |
| Min-raise | The smallest legal raise: by at least the last bet or raise. | `betting-structures` |
| String bet | Putting chips in over several motions without declaring; not allowed. | `playing-for-real` |
| Showdown | Players still in after the river show their hands. | `pots-and-showdown` |
| Muck | Throw away your cards face down; also the discard pile. | `pots-and-showdown` |
| Side pot | A separate pot for chips an all-in player can't win. | `pots-and-showdown` |
| Split pot | A pot shared by tied hands (or by high and low in Hi-Lo). | `pots-and-showdown` |
| Rake | The card room's cut of each pot. | `bankroll-and-rake` |
| Kicker | A side card that breaks ties between equal hands. | `hand-rankings` |
| Set / trips | Three of a kind: a set uses a pocket pair, trips use a board pair. | `hand-rankings` |
| Wheel | 5-4-3-2-A: the lowest straight and the best low. | `hand-rankings` |
| Counterfeit | When a board card makes your hand worse or ties it away (two pair overtaken, A-2 low duplicated). | `scoop-and-quarter` |
| The nuts | The best possible hand on the current board. | `finding-the-nuts` |
| Outs | Cards that should turn your hand into the winner. | `counting-outs` |
| Dirty outs | Outs that also improve an opponent past you. | `counting-outs` |
| Draw | A hand that needs more cards: flush draw, straight draw. | `counting-outs` |
| Open-ended straight draw | Four in a row needing one of two ranks: 8 outs. | `counting-outs` |
| Gutshot | A straight draw needing one rank in the middle: 4 outs. | `counting-outs` |
| Rule of 2 and 4 | Outs × 2 ≈ % with one card to come; × 4 with two (seen for one price). | `rule-of-2-and-4` |
| Pot odds | The ratio of the pot to the price of a call. | `pot-odds` |
| Required equity | The share of the time a call must win to break even: call ÷ pot after calling. | `pot-odds` |
| Implied odds | Money you expect to win later when you hit, which can justify a call. | `pot-odds` |
| Reverse implied odds | Money you lose later when you hit a second-best hand. | `playing-draws` |
| Equity | Your share of the pot if all cards were dealt out with no more betting. | `equity-and-ev` |
| EV | Expected value: what a choice wins or loses on average. | `equity-and-ev` |
| Fold equity | The value of the chance your opponent folds to your bet. | `equity-and-ev` |
| MDF | Minimum defence frequency: how often you must continue so bluffs can't auto-profit: pot ÷ (pot + bet). | `equity-and-ev` |
| C-bet | A continuation bet on the flop by the preflop raiser. | `c-betting` |
| Board texture | How connected and suited a board is: dry or wet. | `c-betting` |
| Value bet | A bet that wants a call from a worse hand. | `value-and-bluffs` |
| Bluff | A bet that wants a better hand to fold. | `value-and-bluffs` |
| Semi-bluff | A bet with a draw: wins if they fold or if you hit. | `playing-draws` |
| Pot control | Keeping the pot small with a medium hand. | `turn-and-river` |
| Bluff-catcher | A hand that beats only bluffs. | `turn-and-river` |
| Exactly two | Omaha's rule: use exactly two hole cards and three board cards. | `omaha-rules` |
| Double-suited | An Omaha hand with two cards each of two suits. | `plo-starting-hands` |
| Rundown | Four connected cards in Omaha, like J-T-9-8. | `plo-starting-hands` |
| Dangler | An Omaha hole card that doesn't work with the other three. | `plo-starting-hands` |
| Wrap | An Omaha straight draw with more than 8 outs, up to 20. | `plo-outs-and-wraps` |
| Redraw | A draw to a better hand while already holding a good one. | `plo-outs-and-wraps` |
| SPR | Stack-to-pot ratio on the flop: how deep the remaining money is relative to the pot. | `plo-postflop` |
| Blocker | A card you hold that makes some opponent hands impossible. | `plo-postflop` |
| PLO / PLO5 | Pot-Limit Omaha with four / five hole cards. | `omaha-rules` |
| Hi-Lo (8-or-better) | Split-pot Omaha: half to the best high, half to the best low of five different cards 8 or lower. | `hilo-rules` |
| Qualify | A low qualifies if it has five different ranks 8 or lower. | `hilo-rules` |
| Scoop | Win the whole pot in Hi-Lo. | `scoop-and-quarter` |
| Quartered | Tie for one half of a Hi-Lo pot and get a quarter. | `scoop-and-quarter` |
| Big O | Five-card Omaha Hi-Lo, pot-limit. | `big-o` |
| VPIP | How often a player voluntarily puts money in preflop. | `player-types` |
| Rock / calling station / maniac / TAG / LAG | The five player types pokey's bots play. | `player-types` |
| bb/100 | Big blinds won per 100 hands: the standard win rate. | `bankroll-and-rake` |
| Standard deviation | How much results swing around the win rate, in bb/100. | `bankroll-and-rake` |
| Risk of ruin | The chance a bankroll goes to zero at a given win rate and swing size. | `bankroll-and-rake` |
| Tilt | Playing worse because of emotion, usually after losses. | `playing-for-real` |
| Time bank | Extra thinking time online. | `playing-for-real` |

---

## 10. Exact values for unit tests

Pin these in `tests/` (exact rationals as `[numerator, denominator]` bigint pairs, or integer counts).
"Ex" = exhaustive enumeration with the engine's evaluator, "F" = closed-form fraction.

| Group | Quantity | Exact value | How |
|---|---|---|---|
| evaluator | 5-card counts SF/quads/FH/flush/straight/trips/2P/1P/high | 40 / 624 / 3,744 / 5,108 / 10,200 / 54,912 / 123,552 / 1,098,240 / 1,302,540 (total 2,598,960) | Ex |
| evaluator | 7-card counts (same order) | 41,584 / 224,848 / 3,473,184 / 4,047,644 / 6,180,020 / 6,461,620 / 31,433,400 / 58,627,800 / 23,294,460 (total 133,784,560) | Ex (slow test) |
| evaluator | royal flush 5-card / 7-card | 4 / 4,324 | Ex |
| preflop | P(pair), P(suited), P(AA), P(AK) | 1/17, 4/17, 1/221, 8/663 | F |
| preflop | P(AA/KK/QQ/AK) | 1/39 | F |
| preflop | someone of 6 dealt AA | 1467/54145 | F (incl.–excl.) |
| preflop | KK, ≥ 1 of 5 opponents has AA | 563/23030 | F |
| flop | pair → set or better on flop / by river | 144/1225 / 47/245 | F |
| flop | suited: flush on flop / flush draw on flop / flush by river | 33/3920 / 429/3920 / 19371/302680 | F |
| flop | unpaired: flop has ≥ 1 of your ranks | 227/700 | F |
| flop | JTs flops a straight / 8-out draw / gutshot | 256/19600 / 1881/19600 / 3258/19600 | Ex (19,600 flops) |
| outs | 9 outs: turn / river / both (NLHE) | 9/47 / 9/46 / 378/1081 | F |
| outs | 8, 4, 15 outs both (NLHE) | 340/1081, 178/1081, 585/1081 | F |
| outs | 20 outs both (PLO4) / (PLO5) | 23/33 / 335/473 | F |
| pot odds | required equity for bet b: ¼, ⅓, ½, ⅔, ¾, 1, 1.5, 2 | 1/6, 1/5, 1/4, 2/7, 3/10, 1/3, 3/8, 2/5 | F |
| pot odds | MDF for the same b | 4/5, 3/4, 2/3, 3/5, 4/7, 1/2, 2/5, 1/3 | F |
| pot odds | bluff break-even fold rate | 1/5, 1/4, 1/3, 2/5, 3/7, 1/2, 3/5, 2/3 | F |
| pot odds | BB vs 2.5 bb open | 3/11 | F |
| EV | turn flush-draw call (pot 15, call 5) / flop all-in (pot 20, call 10) | −25/23 / 4310/1081 (dollars) | F |
| EV | implied odds X (lesson 12) | 50/9 dollars | F |
| EV | combo-draw shove when called (lesson 20) | 1177/99 dollars | Ex (990) |
| pot-limit | max raise-to: (blinds 50/100, UTG) / (pot 100 bet 50) / (1/2 UTG) / (SB re-pot vs 7) | 350 / 250 / 7 / 23 | engine |
| matchups | AsAh v KsKh / AhAd v KsKc / AsAh v AdKd | 707495/856152 / 29603/36432 / 3008843/3424608 | Ex (1,712,304) |
| matchups | AsKd v QhQc / AsKs v QhQd / AsKd v 2h2c / AsKs v 2h2c | 183367/428076 / 197833/428076 / 201023/428076 / 1715189/3424608 | Ex |
| matchups | 8h8d v AsKc / KhKd v AsKc / AsKd v AhQc / AsKd v KhQc | 6895/12408 / 299687/428076 / 1267381/1712304 / 846655/1141536 | Ex |
| matchups | QhQd v JsTs / 8h8s v JsTs / AsKd v JhTh / AsKs v 8h7h / JsTs v 2h2c / AsKd v 7h2c | 252533/311328 / 1726519/3424608 / 671453/1141536 / 1039199/1712304 / 168053/311328 / 764855/1141536 | Ex |
| vs random | AA / KK / 72o / 32o (class, exact) | 893604787/1048786200 / 864154519/1048786200 / 725417041/2097572400 / 271033439/839028960 | Ex (2.1·10⁹ per combo) |
| postflop | JhTh v AsAd on 9h8c2h / AhKh v QsQc on 9h8c2d / 7h7d v AsKs on Kh7c2d | 557/990 / 280/990 / 974/990 | Ex |
| charts | open combos UTG/HJ/CO/BTN/SB | 238 / 322 / 466 / 642 / 502 | count |
| charts | BB vs BTN: 3-bet / call; BTN vs open: 3-bet / call | 78 / 524; 38 / 112 | count |
| PLO | suit patterns ds/ss/rainbow/3-1/4-flush | 36,504 / 158,184 / 28,561 / 44,616 / 2,860 of 270,725 | F |
| PLO | ≥ 2 aces PLO4 / PLO5; ≥ 1 pair PLO4 / PLO5 | 6961/270725 / 2257/54145; 1349/4165 / 2053/4165 | F |
| PLO | AsAh7c2d v KdKcQdJc / v KdQcJdTc / v 9h8h7d6d | 44373/77572 / 10106/19393 / 481/946 | Ex (1,086,008) |
| PLO | AsAhKsKh v JdTc9d8c / v QdQcJdJc | 668445/1086008 / 344159/543004 | Ex |
| PLO | top set 9s9h4c3d v wrap JsTd7c6h on 9d8s2c | 187/410 | Ex (820) |
| PLO | outs: JsTd7c6h on 9h8s2d / JsTd8c7h on 9s6d2c | 20 / 13 | Ex |
| PLO points | PLO4 UTG / CO / BTN shares | 40474, 63730, 117933 of 270725 | count |
| PLO points | PLO5 UTG / CO / BTN shares | 441848, 681600, 1025932 of 2598960 | count |
| PLO5 | AsAhKsQh9c v JdTd9h8c7c / AsAh7c4d2s v KdKcQdJcTh | 312477/567112 / 146827/283556 | Ex (850,668) |
| Hi-Lo | board allows low (5 cards) / flop 3 distinct low / flop ≥ 2 / turn ≥ 3 | 664/1105 / 896/5525 / 3472/5525 / 15104/38675 | F (rank-level) |
| Hi-Lo | random PLO8 hand makes low / Big O | 20881856/59984925 / 5106015296/11865018165 | F |
| Hi-Lo | A-2+2 high / A-2-3+1 / A-2-3-4 / Big O A-2+3 / Big O A-2-3+2 | 13028/35673 / 11777/23782 / 18937/35673 / 586304/1533939 / 71864/139449 | F |
| Hi-Lo | nut low kept to the river: As2dKcKh on 3c4h8s / As2d3cKh on 4c5h8s | 17/22 / 1 | Ex (990) |
| Hi-Lo | A or 2 arrives in two cards (above spot) | 83/330 | F |
| Hi-Lo | pot share As2sKdKc v QhQdJhTd / Ah2h3sKs v 9d8d7c6c / As2s3dKc v KhKdQhQd / As2s3dKc v Ad2d7h7c | 203641/310288 / 2542513/4344032 / 14501/28208 / 285555/543004 | Ex |
| Hi-Lo | boards with a quartered half (As2s3dKc v Ad2d7h7c) | 279,810 of 1,086,008 | Ex |
| Hi-Lo | quartering example (cents) | pot 12,000 → hi 6,000, quarter 3,000, hi + ½ lo 9,000 | engine |
| rake | online model per player per hand / per hour (cents) | 11/2 / 825/2 | F |
| rake | live model per player per hand / per hour (cents) | 50 / 1,500 | F |

---

## 11. Ids at a glance

* **Chapters** (9): `basics`, `hands`, `odds`, `holdem-preflop`, `holdem-postflop`, `plo`, `plo5`,
  `hilo`, `practical`.
* **Lessons** (35): `welcome`, `table-and-positions`, `a-hand-of-holdem`, `betting-structures`,
  `pots-and-showdown`, `hand-rankings`, `reading-the-board`, `finding-the-nuts`, `starting-odds`,
  `counting-outs`, `rule-of-2-and-4`, `pot-odds`, `equity-and-ev`, `position`, `opening-ranges`,
  `facing-a-raise`, `preflop-matchups`, `c-betting`, `value-and-bluffs`, `playing-draws`,
  `turn-and-river`, `omaha-rules`, `plo-starting-hands`, `plo-postflop`, `plo-outs-and-wraps`,
  `plo5-basics`, `plo5-strategy`, `hilo-rules`, `scoop-and-quarter`, `hilo-starting-hands`, `big-o`,
  `player-types`, `bankroll-and-rake`, `playing-for-real`, `final-exam`.
* **Charts** (21): `hand-rankings`, `preflop-odds`, `outs-odds-nlhe`, `outs-odds-plo`, `pot-odds`,
  `bet-size-math`, `pl-max`, `open-nlhe-utg`, `open-nlhe-hj`, `open-nlhe-co`, `open-nlhe-btn`,
  `open-nlhe-sb`, `defend-nlhe-bb-vs-btn`, `defend-nlhe-btn-vs-open`, `equity-169`, `matchups-nlhe`,
  `plo-hand-classes`, `plo-open-guide`, `hilo-low-odds`, `rake-cost`, `variance`.
  (`open-nlhe-*` share one screen with a seat selector.)
* **Decks** (20): `rank-hands`, `hand-names`, `winner-nlhe`, `winner-plo`, `winner-plo5`, `nuts-nlhe`,
  `nuts-plo`, `outs-nlhe`, `outs-plo`, `odds-quick`, `pot-odds-quick`, `pl-max`, `open-fold-nlhe`,
  `defend-nlhe`, `open-fold-plo`, `low-qualify`, `best-low`, `scoop-or-split`, `matchups`, `odds-facts`.
* **Advice tiers** (simulator's): `best`, `close`, `small`, `costly`, `blunder`. **Lenses**:
  `baseline`, `exploit`, `bankroll`. **Bot styles**: `rock`, `station`, `maniac`, `tag`, `lag`.
* **Scenes** (30): `l01-s1`, `l02-s1`, `l03-s1`, `l04-s1`, `l04-s2`, `l05-s1`, `l07-s1`, `l08-s1`,
  `l10-s1`, `l12-s1`, `l13-s1`, `l14-s1`, `l14-s2`, `l15-s1`, `l16-s1`, `l16-s2`, `l18-s1`,
  `l19-s1`, `l20-s1`, `l21-s1`, `l21-s2`, `l22-s1`, `l23-s1`, `l23-s2`, `l24-s1`, `l27-s1`,
  `l28-s1`, `l29-s1`, `l32-s1`, `l32-s2`. Lessons 6, 9, 11, 17, 25, 26, 30, 31, 33, 34 and 35 embed
  charts or are quiz-only.

---

## 12. Verification notes, sources, open points

**Scripts** (`/tmp/claude-0/s/738522005153/scratchpad/curriculum/`):

* `ev.h`: reference evaluator (any 5–7 cards; 8-or-better low on 5 cards). Validated by `cats.c`,
  which reproduces all nine 5-card and 7-card category counts exactly (4.6 s).
* `vsrand.c`: exact equity of all 1,326 combos vs one random hand (every board × every opponent combo,
  sort-and-count per board; 85 s on 4 cores); `agg.py` aggregates to 169 classes and asserts every
  combo of a class has the same value → `vsrand169.json`.
* `hu.c`: exact heads-up equity for Hold'em, Omaha hi, and Omaha hi-lo (pot share in quarters,
  scoop and quarter counts), optional fixed board cards.
* `mc.c` / `mc2.c`: Monte Carlo for Omaha category frequencies and vs-random equities; `mc2` was
  checked against an exact `hu` result (61.50% sim vs 61.55% exact).
* `exact.py` (preflop, flop, outs, pot odds, suit patterns), `low.py` (rank-level exact low
  probabilities; cross-checked by Monte Carlo: 34.82% / 43.03% sim vs 34.81% / 43.03% exact),
  `nut.c` (nut-low retention), `outs.c` (outs counter), `flop.c` (flop draws), `charts.py` (range
  expansion, combo counts, nesting, pot-limit examples), `plopoints2.py`/`plo5co.py` (PLO point
  shares, exhaustive over all hands).

**Cited, not computed**: σ ≈ 80–100 bb/100 (NLHE 6-max) and 140–180 (PLO); typical online/live
rake structures; bot VPIP targets. All teaching charts are original simplifications.

**Sources for `sources.json`** (keys): `sklansky-tpfap` (Sklansky, *The Theory of Poker*),
`harrington-holdem` (Harrington & Robertie, *Harrington on Hold'em*), `janda-applications` (Janda,
*Applications of No-Limit Hold'em*), `hwang-plo` (Hwang, *Pot-Limit Omaha Poker*), `zee-hilo`
(Zee, *High-Low-Split Poker for Advanced Players*), `wizard-poker-probabilities` (Wizard of Odds
poker probability pages, for cross-checking hand frequencies), `roberts-rules` (Ciaffone, *Robert's
Rules of Poker*: string bets, odd chips, side pots). Sources inform approach and rules; every number
in pokey is computed here.

**Assumptions to record in `decisions.md`** (proposed):

1. Default stakes $0.50/$1, 100 bb stacks, 6-max; NLHE no ante; no rake in the simulator (U10);
   rake is taught with the §2.10 models only.
2. Outs denominators count opponents' cards as unseen (47/46, 45/44, 44/43).
3. Odd chip: hi-lo odd chip to high; within a split, first tied player left of the button.
4. Short all-in doesn't reopen betting (standard), engine to implement.
5. Teaching charts as §5.4/§5.5, labelled "simplified teaching chart, not solver output".
6. Advice tiers are the simulator's (`best/close/small/costly/blunder`); copy per §8.
7. Flashcards: Leitner 5 boxes (session, 1, 3, 7, 21 days), templates as the unit for generated decks.

**Open questions (sent to main or for reconciliation):**

* Q1–Q4 answered (C1–C4 at the top).
* For the simulator spike: (1) add a `third` size preset for NL (c-bet teaching; l18 currently uses
  `maxTo`); (2) the advice sheet's "Baseline vs Against this player" line (§5.2, lesson 32) and the
  chart line; (3) the first hand of a scene starts dealt (no Deal action), as l01 assumes.
* For the architecture spike: routes `#/charts/<id>` and `#/cards/<deckId>`; precomputed
  `vsrand169.json` (~6 KB) checked in; the slow 7-card evaluator test runs in CI only.
* Possible chips: tournament/ICM lessons (no tournament mode in v1), limit Hold'em, Stud,
  short-deck; per-position PLO charts as grids; solver-based charts.

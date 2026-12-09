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

### 1.2 Scenes (described as data; the simulator spike owns the exact `SceneConfig`)

Scenes below use the following shape. It is written to map 1:1 onto a JSON config with a forced deck
order; field names are proposals and the simulator spike's `SceneConfig` wins on spelling.

```yaml
id: l03-s1                 # lNN-sK, unique
version: 1
title: Short title
game: nlhe                 # nlhe | plo4 | plo5 | plo8 | bigo
stakes: { sb: 50, bb: 100 }        # cents
heroPosition: BTN          # UTG | HJ | CO | BTN | SB | BB (6-max; seats derive from the button)
players:                   # every other seat; omitted seats are empty (short-handed scenes)
  UTG: { style: rock, stack: 10000 }
  BB:  { style: station, stack: 10000 }
heroStack: 10000
showAdvice: true           # the pre-action advice panel (§8)
steps:
  - id: s1
    text: "Learner-facing instruction (Markdown, inline cards allowed)."
    hint: "Shown after a rejected action."
    deal: { hero: [As, Kd], UTG: [7c, 7d], BB: [Qh, Jh], board: [Kh, 7s, 2d, Jc, 4h] }
    script:                # forced bot actions, consumed in table order; then bots follow their style
      - { pos: UTG, act: raise, to: 250 }
      - { pos: BB, act: call }
    startAt: preflop       # or flop/turn/river with a `history` the engine replays
    allowedActions: [fold, call, raise]
    sizes: { raise: [min, pot, allin], bet: [third, half, twothirds, pot] }
    expect: [ { type: raise } ]          # anything else is rejected with `hint`
    completeWhen: { action: { type: raise } }   # or { street: flop } | { handOver: true } | { acknowledged: true } | { tapped: pot }
    advance: button        # only for explain-only steps
```

Rules (from holdumb's lessons learned, playbook §9):

* **Forced cards go on the step that deals them** (`deal`). The engine compiles `deal` into a forced
  deck prefix in its own deal order (one card at a time from the SB, then burn + board), then fills
  the rest from the seeded shuffle. `board` may be partial (`[Kh, 7s, 2d]`): the rest is random.
* **Bots are scripted until the script ends**, then play their style. A step that teaches one
  decision scripts every bot action before it, so the spot is reproducible.
* **No dead ends.** A step that waits for a decision locks Deal. After a decision step that can
  leave the hand running, a `finish` step allows every legal action until `{ handOver: true }`.
* Every scene must be auto-completable by a test script (choose `expect[0]` at every step).
* Bot style ids used here: `rock` (tight-passive), `station` (loose-passive calling station),
  `maniac` (loose, hyper-aggressive), `tag` (tight-aggressive), `lag` (loose-aggressive). See §5.2.

### 1.3 Ids

* Game ids: `nlhe`, `plo4`, `plo5`, `plo8` (Omaha Hi-Lo 8-or-better, 4 cards), `bigo` (5-card
  Omaha Hi-Lo 8-or-better). Positions: `UTG`, `HJ`, `CO`, `BTN`, `SB`, `BB`.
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
| 31 | `big-o` | Big O: five-card Hi-Lo | bigo | 5 |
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
title: Watch a hand
game: nlhe
stakes: { sb: 50, bb: 100 }
heroPosition: BTN
players:
  CO: { style: tag, stack: 10000 }
  SB: { style: rock, stack: 10000 }
  BB: { style: station, stack: 10000 }
heroStack: 10000
showAdvice: false
steps:
  - id: deal
    text: "You're on the **button**. Tap **Deal** and watch your two cards arrive."
    deal: { hero: [Ah, Kd], CO: [9c, 8c], BB: [Qs, 6h], board: [Kh, 7s, 2d, Jc, 4h] }
    script: [ { pos: CO, act: fold } ]
    allowedActions: [deal]
    completeWhen: { action: { type: deal } }
  - id: raise
    text: "Ace-king is a strong start. Tap **Raise** to $2.50."
    allowedActions: [raise]
    sizes: { raise: [250] }
    script: [ { pos: SB, act: fold }, { pos: BB, act: call } ]
    expect: [ { type: raise } ]
    completeWhen: { action: { type: raise } }
  - id: finish
    text: "Keep playing. When it's your turn, **bet** or **check**: the station calls a lot."
    allowedActions: [check, bet]
    completeWhen: { handOver: true }
  - id: wrap
    text: "Your pair of kings won the pot from the player in the big blind. Every chip you won came from another player, minus a little rake."
    allowedActions: []
    completeWhen: { acknowledged: true }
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
title: Find the seats
game: nlhe
stakes: { sb: 50, bb: 100 }
heroPosition: CO
players:
  UTG: { style: tag, stack: 10000 }
  HJ: { style: rock, stack: 10000 }
  BTN: { style: lag, stack: 10000 }
  SB: { style: station, stack: 10000 }
  BB: { style: maniac, stack: 10000 }
heroStack: 10000
showAdvice: false
steps:
  - id: button
    text: "Tap the **dealer button**."
    completeWhen: { tapped: button }
  - id: bb
    text: "Now tap the player in the **big blind**. Their $1 is already in front of them."
    completeWhen: { tapped: seat-BB }
  - id: utg
    text: "Who acts first before the flop? Tap **UTG**."
    completeWhen: { tapped: seat-UTG }
  - id: you
    text: "You're in the **cutoff**, one seat before the button. Only the button and the blinds act after you before the flop."
    allowedActions: []
    completeWhen: { acknowledged: true }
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
title: Play a full hand
game: nlhe
stakes: { sb: 50, bb: 100 }
heroPosition: CO
players:
  UTG: { style: rock, stack: 10000 }
  HJ: { style: rock, stack: 10000 }
  BTN: { style: tag, stack: 10000 }
  SB: { style: rock, stack: 10000 }
  BB: { style: station, stack: 10000 }
heroStack: 10000
showAdvice: false
steps:
  - id: preflop
    text: "Everyone before you folded. With {{Qs Qd}}, **raise** to $2.50."
    deal: { hero: [Qs, Qd], BB: [Jh, 9h], board: [Qh, 8c, 3s, 2d, Kc] }
    script: [ { pos: UTG, act: fold }, { pos: HJ, act: fold } ]
    allowedActions: [raise]
    sizes: { raise: [250] }
    expect: [ { type: raise } ]
    completeWhen: { action: { type: raise } }
  - id: flop
    text: "The button and small blind fold; the big blind calls. The flop gives you three queens. The big blind checks. **Bet** about half the pot."
    script: [ { pos: BTN, act: fold }, { pos: SB, act: fold }, { pos: BB, act: call }, { pos: BB, act: check } ]
    allowedActions: [bet, check]
    sizes: { bet: [half] }
    expect: [ { type: bet } ]
    completeWhen: { action: { type: bet } }
  - id: finish
    text: "The big blind calls. Play the turn and river however you like."
    script: [ { pos: BB, act: call } ]
    allowedActions: [check, bet, call, raise, fold]
    completeWhen: { handOver: true }
  - id: wrap
    text: "Four rounds: preflop, flop, turn, river. Each one ended when the bets were equal."
    allowedActions: []
    completeWhen: { acknowledged: true }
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
title: Minimum raise in no-limit
game: nlhe
stakes: { sb: 50, bb: 100 }
heroPosition: BTN
players:
  CO: { style: tag, stack: 10000 }
  SB: { style: rock, stack: 10000 }
  BB: { style: rock, stack: 10000 }
heroStack: 10000
showAdvice: false
steps:
  - id: minraise
    text: "The cutoff raised to $3, a raise of $2. What's the smallest re-raise? Tap **Raise** and pick **Min**."
    deal: { hero: [Ks, Kh], CO: [Ac, Jc] }
    script: [ { pos: CO, act: raise, to: 300 } ]
    allowedActions: [raise]
    sizes: { raise: [min] }
    expect: [ { type: raise, to: 500 } ]
    completeWhen: { action: { type: raise } }
  - id: wrap
    text: "The minimum is $5: the $3 bet plus another $2. (A bigger raise is usually better: lesson 16.)"
    allowedActions: []
    completeWhen: { acknowledged: true }
    advance: button
```

```scene
id: l04-s2
version: 1
title: The pot button in PLO
game: plo4
stakes: { sb: 50, bb: 100 }
heroPosition: UTG
players:
  BTN: { style: tag, stack: 10000 }
  SB: { style: rock, stack: 10000 }
  BB: { style: station, stack: 10000 }
heroStack: 10000
showAdvice: false
steps:
  - id: pot
    text: "Pot-limit Omaha. You're first to act with {{As Ah Ks Qh}}. Tap **Raise**, then **Pot**. How much is it?"
    deal: { hero: [As, Ah, Ks, Qh] }
    allowedActions: [raise]
    sizes: { raise: [pot] }
    expect: [ { type: raise, to: 350 } ]
    completeWhen: { action: { type: raise } }
  - id: wrap
    text: "$3.50: call $1 (the pot becomes $2.50), then raise $2.50."
    allowedActions: []
    completeWhen: { acknowledged: true }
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

**Rake.** The card room takes its cut from the pot before it's paid out. pokey's table rakes by
default (lesson 33 shows how much that costs); you can turn it off in Play settings.

:::math A side pot in cents
You: 2,000 all-in. A and B: 10,000 each, both call 2,000 and then bet 3,000 more each on later streets.
Main pot = 3 × 2,000 = **6,000** (you, A, B). Side pot = 2 × 3,000 = **6,000** (A and B only).
If you have the best hand you win 6,000; the side pot goes to the better of A and B.
:::

**Simulator scene**

```scene
id: l05-s1
version: 1
title: A split pot
game: nlhe
stakes: { sb: 50, bb: 100 }
heroPosition: BB
players:
  BTN: { style: station, stack: 10000 }
  SB: { style: rock, stack: 10000 }
heroStack: 10000
showAdvice: false
steps:
  - id: check
    text: "The button limped, you're in the big blind with {{9c 4d}}. The board will be {{Ah Kh Qh Jh Th}}. **Check** all the way."
    deal: { hero: [9c, 4d], BTN: [8s, 7s], board: [Ah, Kh, Qh, Jh, Th] }
    script: [ { pos: BTN, act: call }, { pos: SB, act: fold }, { pos: BTN, act: check }, { pos: BTN, act: check }, { pos: BTN, act: check } ]
    allowedActions: [check]
    completeWhen: { handOver: true }
  - id: wrap
    text: "A royal flush on the board: it's everyone's best hand, so the pot is split. (1 board in 649,740 does this.)"
    allowedActions: []
    completeWhen: { acknowledged: true }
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
title: What do you have?
game: nlhe
stakes: { sb: 50, bb: 100 }
heroPosition: BTN
players:
  SB: { style: rock, stack: 10000 }
  BB: { style: station, stack: 10000 }
heroStack: 10000
showAdvice: false
steps:
  - id: s1
    text: "Check to the river and read your hand at showdown. What's your best five?"
    deal: { hero: [Qs, Js], SB: [2c, 3d], BB: [Ts, 3h], board: [Th, 9h, 8d, 4s, 4c] }
    script: [ { pos: SB, act: fold } ]
    allowedActions: [check, call, fold]
    completeWhen: { handOver: true }
  - id: wrap
    text: "You had Q-J-T-9-8, a straight, using both your cards. The big blind's two pair (tens and fours) lost to it."
    allowedActions: []
    completeWhen: { acknowledged: true }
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

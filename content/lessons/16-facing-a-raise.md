---
id: facing-a-raise
title: "Someone raised: 3-bet, call or fold"
chapter: holdem-preflop
summary: "Against a raise, play tighter than when you open, prefer 3-bets to calls out of position, and defend your big blind."
minutes: 9
game: nlhe
sources: [janda-applications, harrington-holdem]
---

When someone has raised before you, your hand needs to be better than if you were opening: they have already shown some strength. You have three choices.

* **3-bet** (re-raise: the big blind counts as the first bet, the open as the second, so your re-raise is the third): with your best hands for value, plus a few hands that **block** their best hands, like A5s, as bluffs.
* **Call**: hands that play well after the flop, mostly when you are **in position**.
* **Fold**: everything else. That is most hands.

**Sizes.** 3-bet to **3×** their raise when you are in position (on the button against a $2.50 open: $7.50) and **4×** when you are out of position (from the blinds: $10). Out of position you want to charge more, because you will play the rest of the hand without the last say.[^1]

*These are baseline-lens charts: simplified teaching charts, not solver output. The TAG bot plays them.*[^2]

## On the button against an early open

Someone in UTG, the hijack or the cutoff opens to $2.50 and everyone folds to you:

* **3-bet:** QQ+, AKs, AKo, A5s (38 combos, 2.9% of hands)
* **Call:** 22–JJ, ATs–AQs, KJs, KQs, QJs, JTs, T9s, 98s, 87s, AQo (112 combos, 8.4%)
* **Fold** the rest. Against a cutoff open you may call a little wider.

## In the big blind against a button open

The button opens to $2.50 and the small blind folds. You already have $1 in, so you get a discount: calling $1.50 to win $5.50 needs only **27.3%** equity. Defend wide:

* **3-bet** (to $10): TT+, AJs+, KQs, A5s, A4s, AQo+ (78 combos, 5.9%)
* **Call:** 22–99, A2s–ATs (but A4s and A5s are 3-bets), K2s–KJs, Q5s–QJs, J6s–JTs, T6s+, 96s+, 85s+, 74s+, 64s+, 53s+, 43s, A2o–AJo, K8o–KQo, Q9o–QJo, J9o–JTo, T8o+, 98o, 87o (524 combos, 39.5%)
* **Fold** the rest: you defend about **45%** of your hands, and fold about 55%.

:::math Why the big blind defends so wide
The pot is 0.5 (small blind) + 1 (big blind) + 2.5 (button) = 4 bb. You call 1.5 bb to win 4 bb that is already there: you need 1.5 / (4 + 1.5) = **3/11 = 27.27%** equity.

Most hands hold that much against a button's wide range. Playing out of position costs some of it back, which is why the very worst hands still fold.
:::

## When you get 3-bet

A quick rule of thumb (not a chart): after you open and someone 3-bets, **4-bet** QQ+ and AK, **call** TT–JJ, AQs and the suited broadways when you are in position, and fold the rest.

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
    text: "The button opens to $2.50 and the small blind folds. You have {{Jc 7c}} in the big blind. Your price is 27%."
    hint: "J7 suited is in the big-blind calling range (J6s+). Call."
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
title: "3-bet from the big blind"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: rock}
  - {seat: 2, kind: bot, style: rock}
  - {seat: 3, kind: bot, style: rock}
  - {seat: 4, kind: bot, style: lag}
  - {seat: 5, kind: bot, style: rock}
button: 4
adviceMode: never
steps:
  - id: h2
    text: "Same spot, new hand: the button opens to $2.50, the small blind folds, and you hold {{Ah Qd}}."
    hint: "AQ offsuit is in the 3-bet range. Out of position make it about 3 to 4 times the open: $8 is the **Pot** chip, and anything from $6 to $10 counts. Pick the size first, then tap **Raise**."
    deals: [{hole: {0: [Ah, Qd]}}]
    script: [{seat: 1, type: fold}, {seat: 2, type: fold}, {seat: 3, type: fold}, {seat: 4, type: raise, to: 250}, {seat: 5, type: fold}]
    allowedActions: [fold, call, raise]
    expect: [{type: raise, minTo: 600, maxTo: 1000}]
    completeWhen: {action: {type: raise}}
  - id: h2-finish
    text: "Play it out."
    allowedActions: [fold, check, call, bet, raise]
    completeWhen: {street: complete}
```

```chart
id: defend-nlhe-bb-vs-btn
```

```chart
id: defend-nlhe-btn-vs-open
```

```quiz
- q: You are on the button. UTG opens to $2.50. You hold {{Ks Td}}. What does the teaching chart say?
  options: ["3-bet", "Call", "Fold"]
  answer: 2
  explain: "K-T offsuit is not in the button's calling range against an early open. Fold."
  hand: { hole: Ks Td }
- q: Big blind against a button open to 2.5 bb (small blind folded). What equity does a call need?
  options: ["About 17%", "About 27%", "About 40%", "50%"]
  answer: 1
  explain: "You call 1.5 to win 4 + 1.5: 1.5 / 5.5 = 27.3%."
- q: You 3-bet from the big blind against a $2.50 button open. What is the teaching size?
  options: ["$5", "$7.50", "$10", "All-in"]
  answer: 2
  explain: "4× out of position: $10. In position it would be 3×, $7.50."
- q: You are on the button, the cutoff opens, and you hold {{Ah Qd}}. What does the teaching chart say?
  options: ["3-bet", "Call", "Fold"]
  answer: 1
  explain: "On the button AQ offsuit is a call (it only 3-bets QQ+, AK and A5s). Out of position in the big blind against a button open, the same hand is a 3-bet."
  hand: { hole: Ah Qd }
```

:::practise
- [Flashcards: defend or fold (big blind)](/practice/cards/defend-nlhe)
- [Chart: big blind against a button open](/practice/charts/defend-nlhe-bb-vs-btn)
- [Chart: button against an open](/practice/charts/defend-nlhe-btn-vs-open)
:::

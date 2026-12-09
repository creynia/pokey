---
id: turn-and-river
title: "The turn and the river"
chapter: holdem-postflop
summary: "Pots grow fast. Keep medium hands small, bet strong hands, and call rivers by price and by player."
minutes: 9
game: nlhe
sources: [janda-applications, sklansky-tpfap]
---

Each street the bets get bigger, because the pot is bigger. A half-pot bet on the flop, the turn and the river, each called, turns a $5 pot into $40: $5 → $10 → $20 → $40. So by the river, mistakes are expensive.

## Pot control

With a **medium hand** (one pair with a weak kicker), you usually want a small pot: you beat bluffs and lose to strong hands. In position on the turn, check behind; out of position, check-call. That is better than betting and then facing a raise you cannot call.[^1]

**Big hands** (two pair or better, or top pair with the top kicker against a station) want a big pot: bet the turn and the river.

## River calls

A river call comes down to two questions.

1. **The price.** A half-pot bet needs 25% equity, a pot-sized bet needs 33%.
2. **The player.** Does this player bluff often enough?[^2] A **rock** betting big on the river is almost never bluffing: fold one pair. A **maniac** bluffs constantly: call with one pair, even with a weak kicker.

*Exploit lens. The price is baseline; the player is the exploit.*

The **same cards** can be a clear call against one player and a clear fold against another. That is the heart of practical poker.

## Danger cards

A turn or river that completes a flush or a straight (a third heart, or a card that fills an open-ended draw) shifts the strength toward the player who called. Slow down.

:::math What a river call needs
The caller risks *B* to win *P* + *B*, so the equity needed is *B* / (*P* + 2*B*).

| Bet | You need |
|---|---|
| ½ pot | 25% |
| ⅔ pot | 28.6% |
| pot | 33.3% |

Example from the scene below: the pot is $22 and the rock bets $22. You must call $22 to win $44 (the pot plus the bet): 22 / 66 = **1/3**. The price says "call with a third". But a rock's pot bet here is almost always two pair or better, so the real chance that top pair is good is far less than a third.
:::

```scene
id: l21-s1
version: 1
title: "Same hand, two players: the rock"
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
    text: "River. You have {{Ah Td}} on {{Ts 9c 4h 2d 6s}}. The **rock** in the big blind check-called twice and now bets the pot, $22. Decide."
    hint: "A rock's river pot bet is almost always two pair or better. Fold top pair."
    deals: [{hole: {0: [Ah, Td], 2: [9s, 9d], 1: [3c, 2c]}, board: [Ts, 9c, 4h, 2d, 6s]}]
    script: [{seat: 2, type: bet, to: 2200}]
    allowedActions: [fold, call, raise]
    expect: [{type: fold}]
    completeWhen: {action: {type: fold}}
  - id: rock-wrap
    text: "Had you called, the rock would have turned over {{9s 9d}}: a set of nines, and you lose. Now watch what changes when the same cards face a different player."
    allowedActions: []
    completeWhen: {acknowledged: true}
    advance: button
```

```scene
id: l21-s2
version: 1
title: "Same hand, two players: the maniac"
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
    text: "Now the same cards against the **maniac**, who bets the pot, $24, on the river."
    hint: "A maniac bets with nothing a lot of the time. A pot bet needs 33%, and you have far more: call. The panel rates a raise higher still, because a maniac pays off with worse hands, and calls it a blunder only by comparison."
    deals: [{hole: {0: [Ah, Td], 1: [Qd, Jd], 2: [3c, 2c]}, board: [Ts, 9c, 4h, 2d, 6s]}]
    script: [{seat: 1, type: bet, to: 2400}]
    allowedActions: [fold, call, raise]
    expect: [{type: [call, raise]}]
    completeWhen: {action: {type: [call, raise]}}
  - id: finish
    text: "Finish the hand."
    allowedActions: [fold, check, call, bet, raise]
    completeWhen: {street: complete}
  - id: wrap
    text: "In the first hand the rock held {{9s 9d}}, a set, so folding was right. This maniac held {{Qd Jd}}, a missed straight draw, so calling (or raising) was right. Same cards, opposite answers: the price was the same, the player was not."
    allowedActions: []
    completeWhen: {acknowledged: true}
    advance: button
```

```quiz
- q: You hold one pair with a weak kicker on the turn, in position, and your opponent checks. What is usually best?
  options: ["Bet big", "Check behind (pot control)", "Go all-in", "Fold"]
  answer: 1
  explain: "Medium hands want small pots: you beat bluffs and lose to strong hands."
- q: A rock bets the pot on the river. You have top pair. What is usually best?
  options: ["Call: you need 33%", "Fold: rocks rarely bluff", "Raise", "It doesn't matter"]
  answer: 1
  explain: "The price says 33%, but a rock's betting range here is mostly better hands."
  hand: { hole: Ah Td, board: Ts 9c 4h 2d 6s }
- q: A maniac bets half the pot on the river. How often must you win to call?
  options: ["20%", "25%", "33%", "50%"]
  answer: 1
  explain: "Half-pot: 0.5 / (1 + 2 × 0.5) = 25%. Maniacs bluff more than that."
```

:::practise
- [Chart: pot odds](/practice/charts/pot-odds)
- [Flashcards: pot odds](/practice/cards/pot-odds-quick)
:::

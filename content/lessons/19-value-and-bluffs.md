---
id: value-and-bluffs
title: "Value bets, bluffs and bet sizes"
chapter: holdem-postflop
summary: "Bet when worse hands call or better hands fold. On the river, a pot-sized bet wants about one bluff for every two value bets."
minutes: 9
game: nlhe
sources: [sklansky-tpfap, janda-applications]
---

A bet needs a reason. There are only two good ones.

* **Value**: worse hands will call. If you are called, you win more often than you lose.
* **Bluff**: better hands will fold. You would lose a showdown, but they give up often enough to pay for the bet.

If neither is true, **check**. A medium hand that only gets called by better hands and only folds out worse ones makes money in neither way: the bet just loses.[^1]

## Sizing

For **value**, bet the most a worse hand will still call. Against a calling station that is a lot: ⅔ pot or more, even with top pair. Against a rock it is less, because a rock only calls with strong hands.

For a **bluff**, bet the least that will make them fold. Bigger bluffs risk more for the same fold.

## The bluff ratio

*Baseline lens: this is what a sound player does against an opponent they know nothing about.*

On the river, if you only bet strong hands, good players simply fold to you. If you bluff too much, they call everything. The balance point: **the share of bluffs in your bets should equal the price you offer** your opponent.[^2] A **pot-sized** bet gives 2 to 1, so about **1 bluff for every 2 value bets** (one third of your bets are bluffs). A **half-pot** bet gives 3 to 1: 1 bluff for every 3 value bets (one quarter).

| River bet | Opponent's price | Bluffs in your betting range | Bluffs per value bet |
|---|---|---|---|
| ⅓ pot | 4 to 1 | 1/5 (20%) | 1 per 4 |
| ½ pot | 3 to 1 | 1/4 (25%) | 1 per 3 |
| ⅔ pot | 2.5 to 1 | 2/7 (28.6%) | 2 per 5 |
| pot | 2 to 1 | 1/3 (33.3%) | 1 per 2 |

Treat this as a **guide**, never a rule. It protects you against opponents who adapt. Most people at small stakes do not.

## Drop the balance against bad players

*Exploit lens: lesson 32 covers this in full.*

Against a station, bluff **never** and value-bet thinner. Against a rock, bluff **more**, because it folds too much, and value-bet only strong hands.

:::math Where the ratio comes from
You bet *B* into a pot of *P*. A bluff-catcher facing the bet pays *B* to call. If you were bluffing it wins *P* + *B*; if you had it, it loses *B*.

It is indifferent when p × (*P* + *B*) = (1 − p) × *B*, where p is the share of bluffs in your betting range. Solving, **p = *B* / (*P* + 2*B*)**.

* Pot bet (*B* = *P*): 1/3.
* Half pot: ½ / 2 = 1/4.
* Two-thirds pot: (⅔) / (7/3) = 2/7.
* One-third pot: (⅓) / (5/3) = 1/5.

This is the same number as the equity a call needs, *B* / (*P* + 2*B*). A related number is the **minimum defence frequency**: how often the caller must continue so that bluffs cannot profit. It is *P* / (*P* + *B*): 1/2 against a pot bet, 2/3 against half pot.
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
adviceMode: never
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
    text: "River. You hold {{Ad Jc}} on {{Jh 8s 4c 2d 9h}}: top pair with the top kicker. The pot is $21.50 and the calling station checks to you. Your move."
    hint: "Stations call with any pair. Bet big for value: ⅔ pot is $14.30, a full pot bet is $21.50. Pick a size chip first, then tap **Bet**."
    deals: [{hole: {0: [Ad, Jc], 2: [8h, 7h]}, board: [Jh, 8s, 4c, 2d, 9h]}]
    script: [{seat: 2, type: call}]
    allowedActions: [fold, check, call, bet, raise]
    allowedSizes: [half, two-thirds, pot]
    expect: [{type: bet, size: two-thirds}, {type: bet, size: pot}]
    completeWhen: {action: {type: bet}}
  - id: wrap
    text: "The station called with {{8h 7h}}, a pair of eights. A worse hand paid you off, which is what a value bet is for. A small bet would have won less."
    allowedActions: []
    completeWhen: {acknowledged: true}
    advance: button
```

```quiz
- q: River, you have a medium-strength hand. Better hands will call and worse hands will fold. What is the best play?
  options: ["Bet for value", "Bluff", "Check", "Raise"]
  answer: 2
  explain: "No worse hand calls and no better hand folds: a bet only loses. Check."
- q: You bet the pot on the river. What share of your bets can be bluffs to stay balanced?
  options: ["1/2", "1/3", "1/4", "None"]
  answer: 1
  explain: "You offer 2 to 1, so one bluff for every two value bets: one third."
- q: You bet half the pot on the river. What share of your bets can be bluffs to stay balanced?
  options: ["1/2", "1/3", "1/4", "1/5"]
  answer: 2
  explain: "You offer 3 to 1: one bluff for every three value bets, a quarter of your bets."
- q: Against a calling station, how should you adjust?
  options: ["Bluff more", "Bluff less, and value-bet thinner and bigger", "Only check", "Bet small with everything"]
  answer: 1
  explain: "Stations call too much: bluffs lose money and value bets win more."
```

:::practise
- [Chart: pot odds](/practice/charts/pot-odds)
- [Chart: bet size and break-even folds](/practice/charts/bet-size-math)
- [Flashcards: pot odds](/practice/cards/pot-odds-quick)
:::

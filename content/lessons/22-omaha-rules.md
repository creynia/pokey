---
id: omaha-rules
title: "Omaha: four cards, exactly two"
chapter: plo
summary: "Four hole cards, exactly two of them plus exactly three from the board. It sounds simple; it fools everyone at first."
minutes: 7
game: plo4
sources: [hwang-plo, wizard-poker-probabilities]
---

Omaha plays like Hold'em: a button, two blinds, four betting rounds, the same hand rankings. In
pokey every Omaha game is **pot-limit**: you may bet or raise up to the size of the pot, never more
(lesson 4). One rule is different, and it changes everything. You are dealt **four** hole cards, and
your hand must use **exactly two of them and exactly three cards from the board**. Not one, not
three, not all four.[^1]

That rule is called [[Exactly two]], and it sets traps for anyone who learned Hold'em first:

- **One suited card is not a flush.** {{Ah Kd Qc Js}} on {{Th 9h 8h 7h 2c}}: you hold only one
  heart, so there is no flush. Your best hand is the straight Q-J-T-9-8 (Q-J from your hand, T-9-8
  from the board).
- **Four to a straight on the board is not enough.** {{Ts As Kd Kc}} on {{9s 8d 7c 6h 2s}}: in
  Hold'em the ten would make T-9-8-7-6. Here you must use two cards from your hand, and a ten plus
  any other card of yours does not make a straight. Your best hand is a pair of kings, K-K-9-8-7.
- **Quads on the board.** On {{7s 7d 7h 7c Ks}} you can use only three of the sevens. {{Ac Ad 4s 2h}}
  makes 7-7-7-A-A, a full house, not four of a kind.
- **Three of a kind in your hand is weak.** You can use only two of the three, and the third card is
  wasted: it also removes one of your own outs from the deck (with three kings in your hand, only one king is left in the deck to improve you).

Here is an easy way to think about it. Pick two cards from your hand, pick three from the board, and
read the five. The best five you can build that way is your hand.

Because every player gets to try 60 different combinations, **winning hands are bigger** than in
Hold'em. About one Omaha hand in four ends as a straight or better, against roughly one in ten in
Hold'em.[^2] Two pair is the most common final hand, and it often loses. Top set is good, but the
**nuts** is what wins big pots, so you will spend this chapter learning to look for it.

:::math How Omaha hands are counted
Your hand: C(4,2) = 6 ways to choose two hole cards. The board: C(5,3) = 10 ways to choose three. The
evaluator checks all 6 × 10 = **60** five-card hands and keeps the best.

How often one player's best hand is each kind, counted exactly over all 463,563,500,400 deals of
four hole cards and a five-card board (C(52,5) × C(47,4)):

| Final hand | Share |
|---|---:|
| Straight flush | 0.09% |
| Four of a kind | 0.48% |
| Full house | 6.35% |
| Flush | 6.73% |
| Straight | 11.28% |
| Three of a kind | 8.78% |
| Two pair | 36.84% |
| One pair | 26.46% |
| High card | 2.99% |

A straight or better (the first five rows) happens in 115,567,793,904 of those deals, **24.93%**. In
seven-card Hold'em the same group is 13,967,280 of 133,784,560 hands, **10.44%**.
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
adviceMode: never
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
    text: "The big blind held {{5h 4h}}: exactly two hearts, plus three hearts from the board, make a flush."
    allowedActions: []
    completeWhen: {acknowledged: true}
    advance: button
```

```quiz
- q: What's your best hand?
  hand: { game: plo4, hole: Ah Kd Qc Js, board: Th 9h 8h 7h 2c }
  options: ["Ace-high flush", "Straight, Q-J-T-9-8", "Straight, J-T-9-8-7", "Pair of tens"]
  answer: 1
  explain: "One heart isn't a flush. Q-J from your hand with T-9-8 from the board makes the queen-high straight."
- q: Do you have a straight?
  hand: { game: plo4, hole: Ts As Kd Kc, board: 9s 8d 7c 6h 2s }
  options: ["Yes, T-9-8-7-6", "No: you'd need two cards from your hand", "Yes, and a flush too", "Only if the ten is suited"]
  answer: 1
  explain: "You must use exactly two hole cards. The ten plus any other card of yours doesn't make a straight with three board cards."
- q: How many five-card hands does each player make in four-card Omaha?
  options: ["21", "60", "100", "126"]
  answer: 1
  explain: "6 pairs of hole cards times 10 sets of three board cards is 60."
- q: What's your best hand?
  hand: { game: plo4, hole: Ac Ad 4s 2h, board: 7s 7d 7h 7c Ks }
  options: ["Four sevens", "Full house, sevens full of aces", "Two pair, aces and sevens", "Three of a kind"]
  answer: 1
  explain: "You can use only three board cards, so only three sevens. Add the two aces from your hand: 7-7-7-A-A."
```

:::practise
- [Flashcards: which Omaha hand wins?](/practice/cards/winner-plo)
- [Play a pot-limit Omaha table](/play?game=plo4)
:::

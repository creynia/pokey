---
id: hand-rankings
title: "Hand rankings, and how rare each hand is"
chapter: hands
summary: "Nine hands from straight flush to high card, ranked by how rare they are."
minutes: 6
sources: [wizard-poker-probabilities]
---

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
five-card hand. A flush beats a straight because there are 5,108 flushes and 10,200 straights.[^1]

When two hands are the same type, compare the most important cards first: the rank of the quads,
trips or pairs, then the remaining cards, called [[kicker|kickers]], from highest to lowest. {{As Ad Kc 7h 3s}}
beats {{Ah Ac Qd Jh Ts}}: both have a pair of aces, and the king kicker beats the queen. A straight
is named by its top card; 5-4-3-2-A (the [[wheel]]) is the smallest. **Suits never rank.**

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

In Omaha (exactly two hole cards plus three board cards) the average final hand is much stronger.
Straight or better: 24.9% in four-card Omaha and 35.3% in five-card Omaha, exact counts over every
hand and board.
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

:::practise
- [Hand rankings chart](/practice/charts/hand-rankings)
- [Flashcards: rank the hands](/practice/cards/rank-hands)
- [Flashcards: name the hand](/practice/cards/hand-names)
:::

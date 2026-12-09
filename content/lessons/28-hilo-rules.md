---
id: hilo-rules
title: "Hi-Lo: reading the low"
chapter: hilo
summary: "Half the pot goes to the best low: five different cards, eight or lower. Read lows from the top card down."
minutes: 8
game: plo8
sources: [zee-hilo, roberts-rules]
---

In **Omaha Hi-Lo, eight-or-better** (PLO8), the pot is split in two: half goes to the best **high**
hand (the normal rankings) and half to the best **low** hand. If nobody can make a low, the best
high hand takes the whole pot.[^1] Everything else is as in lessons 22 to 25: four hole cards,
pot-limit betting, exactly two from your hand and three from the board.

**What counts as a low** (see [[Hi-Lo (8-or-better)]]):

- **Five different ranks, all 8 or lower.** The ace counts as low, as a 1. This is the "eight or
  better" part, and a low that meets it [[Qualify|qualifies]].
- **Straights and flushes don't matter** for the low. 5-4-3-2-A, the [[Wheel]], is the best possible
  low and is also a straight for the high.
- **Pairs ruin a low.** You need five different ranks.
- As always in Omaha, you use **exactly two** cards from your hand and three from the board, and you
  may use **different** pairs of hole cards for your high hand and your low hand.

**Ranking lows: read from the top card down.** The lower the highest card, the better. 7-5-4-3-2
beats 7-6-3-2-A: both start with a 7, and then the 5 beats the 6. And 8-4-3-2-A loses to 7-6-5-4-3,
because 7 beats 8 before anything else is looked at.

**The board decides whether a low is possible at all.** Two hole cards plus three board cards means
the board needs at least **three different ranks from A to 8**. That happens on about 60% of
boards.[^2] When the flop has two or fewer low cards, keep watching the turn and the river.

Example: you hold {{As 2d Kc Qh}} and the board is {{3c 5h 8s Kd Jc}}.

- **Low:** A-2 from your hand with 8-5-3 from the board is **8-5-3-2-A**, and it is the best low
  anyone could have on this board (nobody can beat A-2 with these three low cards).
- **High:** A-K from your hand with K-J-8 is a **pair of kings**, K-K-A-J-8.

:::math How often a low is possible
Counting by rank with the right number of cards of each rank, over all 2,598,960 five-card boards:
the board has at least three different ranks from A to 8 on 1,561,728 boards, which is
**664/1105 = 60.09%**. So **441/1105 = 39.91%** of boards have no possible low at all.

Flop: three different low ranks 896/5525 = 16.22%; at least two different low ranks 3472/5525 =
62.84%. Turn (four board cards): at least three different low ranks 15104/38675 = 39.05%.

A random four-card hand finishes with a qualifying low **34.81%** of the time (20881856/59984925).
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
    text: "River. You hold {{As 2d Kc Qh}} on {{3c 5h 8s Kd Jc}}. Before you act: what's your low? What's your high? The big blind checks to you."
    hint: "Low 8-5-3-2-A, the best low this board allows; high a pair of kings. The low half is yours unless someone else holds A-2 too (then you share it, and if you also lose the high half you get only a quarter). The panel rates a pot bet best and half pot costly, so pick the **Pot** chip first, then tap **Bet**."
    deals: [{hole: {0: [As, 2d, Kc, Qh], 2: [Kh, Jd, 9c, 9s]}, board: [3c, 5h, 8s, Kd, Jc]}]
    script: [{seat: 2, type: call}]
    allowedActions: [fold, check, call, bet, raise]
    allowedSizes: [pot]
    expect: [{type: bet, size: pot}]
    completeWhen: {street: complete}
  - id: wrap
    text: "The big blind's {{Kh Jd}} makes two pair, kings and jacks, and wins the high half. Your 8-5-3-2-A wins the low half. A split pot: heads-up, winning half of a pot you put half of in just returns your chips, so a split earns nothing by itself. The money is in scooping both halves."
    allowedActions: []
    completeWhen: {acknowledged: true}
    advance: button
```

```quiz
- q: Which low wins?
  options: ["7-5-4-3-2", "7-6-3-2-A", "They tie"]
  answer: 0
  explain: "Both start with a 7. Next card: the 5 beats the 6."
- q: The board is {{Ks Qd 8h 4c 4d}}. Can anyone make a low?
  options: ["Yes", "No: only two different low ranks on the board"]
  answer: 1
  explain: "The 8 and the 4 are the only low ranks (and the 4 is paired). A low needs three different low ranks from the board."
- q: Can you use different hole cards for your high and your low?
  options: ["Yes, any two for each", "No, the same two", "Only if they're suited"]
  answer: 0
  explain: "Each half is a separate hand: exactly two hole cards for the high and exactly two (any two) for the low."
- q: Do you have a low?
  hand: { game: plo8, hole: As 2d Kc Qh, board: 9c 5h 6s Kd Jc }
  options: ["Yes, 9-6-5-2-A", "Yes, 6-5-2-A-K", "No: the board has only two different low ranks"]
  answer: 2
  explain: "A low needs five different ranks, all 8 or lower. The board offers only the 5 and the 6, and you must use three board cards."
```

:::practise
- [Flashcards: does a low qualify?](/practice/cards/low-qualify)
- [Flashcards: what's the best low?](/practice/cards/best-low)
:::

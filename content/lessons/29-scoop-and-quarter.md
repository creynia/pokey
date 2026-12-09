---
id: scoop-and-quarter
title: "Scoops, quarters and counterfeits"
chapter: hilo
summary: "Winning both halves (a scoop) is the goal. Tying a half can lose you money, and the board can steal your low."
minutes: 8
game: plo8
sources: [zee-hilo, roberts-rules]
---

A [[Scoop]] means winning both halves of the pot, or winning the high when no low is possible.
Scooping is where Hi-Lo profits come from. Winning half a pot that you helped build often barely
gets your money back.[^1]

**Quartered.** When two players tie for one half, each gets a [[Quartered|quarter]] of the whole
pot. Say three players each put in $40, so the pot is $120. You tie the low with one other player and
lose the high:

- The high half, $60, goes to the high winner.
- The low half, $60, is split: **$30 each**.

You put in $40 and got $30 back: **you lost $10 by "winning" half**. If you had also won the high,
you would have $60 + $30 = **$90**. Nut lows tie a lot, because A-2 is everyone's favourite low hand,
so quartering is common: in {{As 2s 3d Kc}} against {{Ad 2d 7h 7c}}, **one board in four** quarters
somebody.

**Odd chips.** A pot that does not split evenly is rare, because every amount is a multiple of 5¢,
but when it happens: the odd chip of a hi-lo split goes to the **high** half, and inside a half the
extra chips go one at a time to the tied winners, starting with the first one to the left of the
button.[^2]

**Counterfeiting.** In Omaha you must use two hole cards, so a board card that matches one of your
low cards stops helping you, and opponents can use it instead. You hold {{As 2d Kc Kh}} on
{{3c 4h 8s}}: you have the nut low, 8-4-3-2-A. If an **ace or a deuce** arrives, a player holding 2-5
or A-5 now makes 5-4-3-2-A using the board card, and your low is no longer the nut. A [[Counterfeit]]
can even leave you with no low at all. You keep the nut low, alone or tied, on only **77%** of
the run-outs. Hold a third low card and you are protected: {{As 2d 3c Kh}} on {{4c 5h 8s}} keeps the
nut low on **every** turn and river.

:::math Counted exactly
Pot split in cents: 3 × 4,000 = 12,000. High half 6,000. Low half 6,000, split 3,000 each. Win the high and tie the low:
6,000 + 3,000 = 9,000. Win both outright: 12,000.

{{As 2d Kc Kh}} on {{3c 4h 8s}}: of the C(45,2) = 990 turn-and-river pairs, you still hold the nut low
(ties included) on 765, which is **17/22 = 77.27%**. The chance that an ace or a deuce arrives is
1 − C(39,2)/C(45,2) = **83/330 = 25.15%**. The two figures differ because some run-outs bring an
ace or a deuce together with a card that keeps you safe (a 5 makes your own wheel).

{{As 2d 3c Kh}} on {{4c 5h 8s}}: you keep the nut low on all 990 pairs.

{{As 2s 3d Kc}} against {{Ad 2d 7h 7c}}, every board (1,086,008): a quartered half on 279,810 of
them, **25.77%**. The first hand's share of the pot is 285555/543004 = **52.59%**.

In the first scene below, the 350¢ pot is 70 chips of 5¢. High half 35 chips, low half 35 chips. The low is
shared by two players: 17 chips each plus 1 odd chip, which goes to the tied player nearest the
left of the button.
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
    text: "Three-way pot, and you are in the big blind with {{Ah 2c 9d 9s}}. Check it down and watch the split."
    deals: [{hole: {0: [Ah, 2c, 9d, 9s], 3: [Ad, 2s, Kh, Kd], 4: [Qs, Qc, Jd, Th]}, board: [3h, 5c, 7s, Kc, Js]}]
    script: [{seat: 1, type: fold}, {seat: 2, type: fold}, {seat: 3, type: call}, {seat: 4, type: call}, {seat: 5, type: fold}, {seat: 3, type: check}, {seat: 3, type: check}, {seat: 3, type: check}, {seat: 4, type: check}, {seat: 4, type: check}, {seat: 4, type: check}]
    allowedActions: [fold, check, call, bet, raise]
    expect: [{type: check}]
    completeWhen: {street: complete}
  - id: wrap
    text: "The cutoff's three kings win the high half, $1.75. You and the cutoff both have 7-5-3-2-A, so you split the low half, $1.75. That is 87.5¢ each, and the odd 5¢ goes to the tied player nearest the left of the button: you. So you get back 90¢ for the $1 you put in, and the cutoff takes 85¢ plus the high."
    allowedActions: []
    completeWhen: {acknowledged: true}
    advance: button
```

```scene
id: l29-s2
version: 1
title: "The ace that cost you half"
game: plo8
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: tag}
button: 0
adviceMode: never
steps:
  - id: watch
    text: "Heads-up, and you hold {{As 2d Kc Kh}}. The flop will come {{3c 4h 8s}}: you will have the nut low, 8-4-3-2-A. Check it down and see what an ace on the turn does."
    deals: [{hole: {0: [As, 2d, Kc, Kh], 1: [2c, 6s, Qd, Jd]}, board: [3c, 4h, 8s, Ad, 9h]}]
    script: [{seat: 1, type: check}, {seat: 1, type: check}, {seat: 1, type: check}, {seat: 1, type: check}]
    allowedActions: [fold, check, call, bet, raise]
    expect: [{type: [call, check]}]
    completeWhen: {street: complete}
  - id: wrap
    text: "The ace on the turn gave your opponent's {{2c 6s}} the best low, 6-4-3-2-A, using the board's ace. You won the high half with a pair of aces and got your money back. Without that ace the low would have been yours too: you would have scooped."
    allowedActions: []
    completeWhen: {acknowledged: true}
    advance: button
```

```quiz
- q: Three players put in $40 each. You tie for low and lose high. What do you get back?
  options: ["$60", "$40", "$30", "$20"]
  answer: 2
  explain: "The low half is $60, split two ways: $30. You lost $10."
- q: You hold {{As 2d Kc Kh}}, the board is {{3c 4h 8s}} and the turn is an ace. What happened to your low?
  options: ["Nothing", "It's counterfeited: A-5 or 2-5 now beats it", "You no longer have a low", "It became a wheel"]
  answer: 1
  explain: "You still have 8-4-3-2-A, but players with 2-5 or A-5 now make 5-4-3-2-A using the board's ace."
- q: Which hand protects an A-2 low against counterfeiting best?
  options: ["{{As 2d Kc Kh}}", "{{As 2d 3c Kh}}", "{{As 2d 9c 9h}}", "They're the same"]
  answer: 1
  explain: "The 3 is a spare low card: if an ace or a deuce comes, you can still use A-3 or 2-3."
- q: What is a scoop?
  options: ["Tying the low", "Winning both halves of the pot", "Winning the high with the nuts", "Folding to a bet"]
  answer: 1
  explain: "You win the high half and the low half. That is where Hi-Lo profits come from."
```

:::practise
- [Flashcards: scoop, split or quarter?](/practice/cards/scoop-or-split)
- [Flashcards: does a low qualify?](/practice/cards/low-qualify)
:::

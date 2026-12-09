---
id: reading-the-board
title: "Reading the board: best five of seven"
chapter: hands
summary: "Use any five of your seven cards. Sometimes the board is your hand."
minutes: 7
game: nlhe
---

In Hold'em your hand is the **best five cards out of seven**: your two plus the five on the board.
You may use both hole cards, one, or **none**.

- {{Ah 5c}} on {{Ad Kc 9s 7h 2d}}: a pair of aces, with K-9-7 kickers. Your 5 doesn't play.
- {{Qs Js}} on {{Ts 9h 8d 4s 2c}}: Q-J-T-9-8, a straight using both cards.
- {{6c 2d}} on {{As Ks Qs Js Ts}}: a royal flush on the board. **The board plays**: everyone ties.

**Kickers decide most close pots.** {{As Jd}} vs {{Ac 9h}} on {{Ah Kc 7s 4d 2h}}: both have a pair
of aces; the best fives are A-A-K-J-7 and A-A-K-9-7, so the jack wins. But a kicker only counts if it
makes the best five. On {{Ah Kc Qs Jd 9h}}, {{As 3d}} and {{Ac 2h}} both play A-A-K-Q-J: the board
supplies every kicker, and the pot is split. Count the five cards each time.

**Counterfeited.** A hand that was strong can be overtaken by the board. {{8s 7s}} on {{8d 7c 2h}}
is two pair, eights and sevens. If the turn and river are {{Kd Kh}}, the best five is K-K-8-8-7:
still two pair, but now **kings** and eights. Your sevens no longer matter except as a kicker, so a
pocket pair of nines beats you, and so does an 8 with an ace ({{Ah 8c}} plays K-K-8-8-A). Your
second pair got [[counterfeit|counterfeited]]: the board pair made it irrelevant.

:::tip
Read the board first: is it paired (full houses possible)? Three of a suit (flushes)? Three cards
within five ranks (straights)? Then read your hand.
:::

Play this hand through to showdown and read your best five.

```scene
id: l07-s1
version: 1
title: "What do you have?"
game: nlhe
seats:
  - { seat: 0, kind: hero }
  - { seat: 1, kind: bot, style: rock }
  - { seat: 2, kind: bot, style: station }
button: 0
adviceMode: never
steps:
  - id: s1
    text: "You're on the button with {{Qs Js}}. **Call** the big blind, then **check** down to the showdown and read your best five."
    deals: [{ hole: { 0: [Qs, Js], 1: [2c, 3d], 2: [Ts, 3h] }, board: [Th, 9h, 8d, 4s, 4c] }]
    script: [{ seat: 1, type: fold }, { seat: 2, type: check }, { seat: 2, type: check }, { seat: 2, type: check }, { seat: 2, type: check }]
    allowedActions: [check, call, fold]
    completeWhen: { street: complete }
  - id: wrap
    text: "Your best five was Q-J-T-9-8, a straight that uses both your cards. The board paired the fours, and the {{Ts}} in the other hand paired the ten on the board, but two pair is still no match for a straight."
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

:::practise
- [Flashcards: which hand wins?](/practice/cards/winner-nlhe)
:::

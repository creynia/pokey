---
id: finding-the-nuts
title: "Finding the nuts"
chapter: hands
summary: "The nuts is the best hand possible on this board. Here's a four-question checklist to find it."
minutes: 7
game: nlhe
---

[[the-nuts|The nuts]] is the best hand anyone could hold on the current board. If you have it, you can't lose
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

- {{Kh 9h 4c 2d 7s}}: not paired, only two hearts, and no three ranks fit inside five. The nuts is
  **K-K** (a set of kings).
- {{Jh Th 9c 4d 2s}}: J-T-9 is a straight window. The nuts is **K-Q** for K-Q-J-T-9. Q-8 makes a
  straight too, but a smaller one.
- {{As Ks 7s 4d 2c}}: three spades, so a flush is possible. The ace and king are on the board, so the
  nut flush is **{{Qs Js}}** (A-K-Q-J-7).
- {{8s 8d 5c 5h Kd}}: paired twice. The nuts is **{{8h 8c}}** for four eights.

As the turn and river come, the nuts changes. Re-ask the questions on every street.

You hold the nuts on this flop. Bet it, and keep betting for value.

```scene
id: l08-s1
version: 1
title: "Name the nuts"
game: nlhe
seats:
  - { seat: 0, kind: hero }
  - { seat: 1, kind: bot, style: rock }
  - { seat: 2, kind: bot, style: station }
button: 0
adviceMode: never
prelude:
  - { seat: 0, type: raise, to: 250 }
  - { seat: 1, type: fold }
  - { seat: 2, type: call }
steps:
  - id: flop
    text: "You hold {{Qs Js}} on {{As Ks 7s}}: the nut flush, the best hand possible here. Tap **Bet**: you can't be behind."
    deals: [{ hole: { 0: [Qs, Js], 1: [3h, 3d], 2: [Kc, 9d] }, board: [As, Ks, 7s, 4d, 2c] }]
    script: [{ seat: 2, type: check }]
    allowedActions: [bet]
    allowedSizes: [half, two-thirds, pot]
    expect: [{ type: bet }]
    completeWhen: { action: { type: bet } }
  - id: finish
    text: "Keep betting for value on later streets: a hand this strong wants to be paid. If someone raises, you can still call."
    allowedActions: [check, bet, call, raise, fold]
    completeWhen: { street: complete }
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

:::practise
- [Flashcards: name the nuts (Hold'em)](/practice/cards/nuts-nlhe)
:::

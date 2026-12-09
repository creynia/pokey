---
id: counting-outs
title: "Counting outs"
chapter: odds
summary: "An out is a card that turns a losing hand into a winning one. Count them right."
minutes: 7
game: nlhe
---

When you're behind with cards to come, an **out** is a card that should make you the best hand.
Common draws in Hold'em:

| Draw | Example | Outs |
|---|---|---|
| Flush draw | {{Ah 6h}} on {{Kh 9h 2c}} | 9 (13 hearts − 4 you see) |
| Open-ended straight draw | {{Jc Ts}} on {{9h 8d 2c}} | 8 (four queens, four sevens) |
| Gutshot | {{Jc Ts}} on {{8h 7d 2c}} | 4 (the nines) |
| Two overcards vs a pair | {{Ac Ks}} on {{9h 7d 2c}} | 6 (three aces, three kings) |
| Flush draw + open-ender | {{Jh Th}} on {{9h 8c 2h}} | 15 |
| Set → full house or quads (turn) | {{7h 7d}} on {{Kh 7c 2d}} | 7 |

**Don't count a card twice.** With {{Jh Th}} on {{9h 8c 2h}}: 9 hearts plus 8 straight cards, but
{{Qh}} and {{7h}} are in both lists: 9 + 8 − 2 = **15**.

**Clean and dirty outs.** An out is **dirty** if it also helps your opponent more. If you hold a
flush draw against a set, the heart that pairs the board gives them a full house: don't count it.
Overcards are often dirty too: against a better ace, your ace "out" isn't one. When unsure, count
dirty outs as half.

**Outs are a guess about your opponent's hand.** In pokey's simulator, the advice panel counts
**equity** (your chance to win the pot) against the bot's likely hands, which takes care of this for you. Counting outs is how you
do it at a real table.

```scene
id: l10-s1
version: 1
title: "Count first"
game: nlhe
seats:
  - { seat: 0, kind: hero }
  - { seat: 4, kind: bot, style: tag }
  - { seat: 5, kind: bot, style: rock }
button: 4
adviceMode: before
prelude:
  - { seat: 4, type: raise, to: 250 }
  - { seat: 5, type: fold }
  - { seat: 0, type: call }
  - { seat: 0, type: check }
steps:
  - id: count
    text: "You called a raise from the big blind with {{Jh Th}}. The flop is {{9h 8c 2h}}; you check and the button bets half the pot ($2.75). Count your outs, then **call** or **raise**."
    hint: "Fifteen outs: 9 hearts + 4 queens + 4 sevens − 2 counted twice. Don't fold this. Calling is fine for this lesson, but the panel rates a raise higher and a plain call a costly mistake: a 15-out draw is a favourite, so you want more money in (lesson 20)."
    deals: [{ hole: { 0: [Jh, Th], 4: [As, Ad] }, board: [9h, 8c, 2h] }]
    script: [{ seat: 4, type: bet, to: 275 }]
    allowedActions: [fold, call, raise]
    expect: [{ type: [call, raise] }]
    completeWhen: { action: { type: [call, raise] } }
  - id: finish
    text: "The button held {{As Ad}}, and even against aces your 15 outs make you a favourite: 56.3% to win. (The panel's **Why?** shows its own figure, against the bot's likely hands.) Finish the hand."
    allowedActions: [fold, check, call, bet, raise]
    completeWhen: { street: complete }
```

```quiz
- q: How many outs?
  hand: { hole: Ah 6h, board: Kh 9h 2c }
  options: ["4", "8", "9", "13"]
  answer: 2
  explain: "13 hearts minus the 4 you can see: 9."
- q: You hold {{Jc Ts}} on {{9h 8d 2c}}. How many outs to a straight?
  options: ["4", "6", "8", "10"]
  answer: 2
  explain: "Any queen or seven: 4 + 4 = 8."
- q: Flush draw (9) plus open-ended straight draw (8). How many outs?
  options: ["17", "15", "13", "9"]
  answer: 1
  explain: "Two of the straight cards are also flush cards: 9 + 8 − 2 = 15."
- q: You have a flush draw against a set. Which flush card is NOT a clean out?
  options: ["Any heart", "The heart that pairs the board", "The ace of hearts", "None, all are clean"]
  answer: 1
  explain: "A paired board gives the set a full house, which beats your flush."
```

:::practise
- [Flashcards: count the outs](/practice/cards/outs-nlhe)
- [Outs to odds chart](/practice/charts/outs-odds-nlhe)
:::

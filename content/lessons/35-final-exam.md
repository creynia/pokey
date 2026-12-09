---
id: final-exam
title: "Final exam"
chapter: practical
summary: "Twelve questions across both games. 9 out of 12 earns the badge."
minutes: 10
sources: [sklansky-tpfap, hwang-plo, zee-hilo]
---

Twelve questions, one from each of the big ideas in the course: pot odds and outs[^1], Hold'em
preflop, Omaha's exactly-two rule[^2], lows and quarters[^3], and how to think about opponents and
bankroll. You need **9 correct** for the badge. Retake it as often as you like; the badge keeps your
best score. Every explanation tells you where to look again.

```quiz
- q: The pot is $40 and your opponent bets $20. What equity do you need to call?
  options: ["20%", "25%", "33%", "50%"]
  answer: 1
  explain: "You call $20 to win a final pot of $80, so you need 20/80 = 25%. (Lesson 12.)"
- q: You flop a flush draw and get all in. Closest chance to hit by the river?
  options: ["18%", "26%", "35%", "45%"]
  answer: 2
  explain: "Nine outs, two cards to come: 378/1081 = 34.97%. (Lessons 10 and 11.)"
- q: What's the nuts?
  hand: { board: Qs Js 9s 4d 4h }
  options: ["{{As Ks}}", "{{4c 4s}}", "{{Ks Ts}}", "{{Qd Qh}}"]
  answer: 2
  explain: "K-T of spades makes a king-high straight flush, K-Q-J-T-9. Quad fours lose to it. (Lesson 8.)"
- q: Folded to you UTG with {{Kd 9d}}. What does the teaching chart say?
  options: ["Raise", "Fold"]
  answer: 1
  explain: "UTG suited kings start at KTs. K9s opens from the hijack. (Lesson 15.)"
- q: Big blind against a button open, you hold {{8c 7c}}. What does the teaching chart say?
  options: ["3-bet", "Call", "Fold"]
  answer: 1
  explain: "87s is in the big blind's calling range. (Lesson 16.)"
- q: "Pot-limit: the pot is $30 and the player before you bets $10. What is the most you can raise to?"
  options: ["$40", "$50", "$60", "$70"]
  answer: 2
  explain: "Call $10 and the pot is $50; raise by $50, so you are raising to $60. The shortcut: 3 × 10 + 30. (Lesson 4.)"
- q: What's your best hand?
  hand: { game: plo4, hole: As Kh Qh 2d, board: Jh 9h 5h 5c 3s }
  options: ["Ace-high flush", "King-high flush", "Pair of fives", "Straight"]
  answer: 1
  explain: "You must use exactly two hole cards: K-Q of hearts with three board hearts. The {{As}} is a spade, so there is no ace-high flush. (Lesson 22.)"
- q: Which low is best?
  options: ["8-4-3-2-A", "7-6-5-4-3", "7-6-4-3-2", "8-7-3-2-A"]
  answer: 2
  explain: "Compare from the top: both sevens beat the eights, then 6 = 6, then 4 beats 5, so 7-6-4-3-2 wins. (Lesson 28.)"
- q: Three players each put in $40. You tie the low with one player and lose the high. What is your result?
  options: ["+$20", "$0", "−$10", "−$40"]
  answer: 2
  explain: "The low half of $120 is $60, shared by two: you get $30 back for your $40. (Lesson 29.)"
- q: Which bot should you stop bluffing?
  options: ["Rock", "Calling station", "TAG", "Maniac"]
  answer: 1
  explain: "Stations call with almost anything, so a bluff only pays them. (Lesson 32.)"
- q: After 10,000 hands at a standard deviation of 100 bb/100, how precisely do you know your win rate (95%)?
  options: ["±2 bb/100", "±6 bb/100", "±20 bb/100", "±50 bb/100"]
  answer: 2
  explain: "1.96 × 100 / √100 = 19.6. (Lesson 33.)"
- q: "{{Kh Kd}} all in before the flop against {{As Kc}}. The kings win about..."
  options: ["50%", "60%", "70%", "82%"]
  answer: 2
  explain: "70.0%. One king is already in the ace-king's hand, so it is short of outs; it needs an ace, or help from straights and flushes. (Lesson 17.)"
```

:::practise
- [Review with flashcards](/practice/cards)
- [Back to the lessons](/learn)
:::

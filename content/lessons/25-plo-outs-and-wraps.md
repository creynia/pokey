---
id: plo-outs-and-wraps
title: "Wraps, redraws and Omaha outs"
chapter: plo
summary: "Omaha draws can have 20 outs. Count them with 45 unseen cards, and correct the rule of 4."
minutes: 7
game: plo4
sources: [hwang-plo]
---

With four hole cards, a straight draw can surround the board. That is a [[Wrap]]. You hold
{{Js Td 7c 6h}} on {{9d 8s 2c}}. Any 5, 6, 7, T, J or Q makes a straight: **20 outs**. (You already
hold one 6, one 7, one T and one J, so three of each remain; the fives and queens have all four.) A
Hold'em open-ended draw has 8.[^1]

Some common Omaha straight draws:

| Draw | Example | Outs |
|---|---|---:|
| Open-ender | {{Kd Qc 5h 4s}} on {{Jh Ts 3c}} | 8 (any 9 or A) |
| Gutshot | {{Kd Qc 5h 4s}} on {{Jh 9s 3c}} | 4 (any T) |
| 13-out wrap | {{Js Td 8c 7h}} on {{9s 6d 2c}} | 13 (any 5, plus the 7s, 8s and Ts you don't hold) |
| 20-out wrap | {{Js Td 7c 6h}} on {{9h 8s 2d}} | 20 |

**Counting with the right deck.** After the flop you can see seven cards (your four and three on the
board), so **45** are unseen. On the turn it is 44. In Hold'em the numbers are 47 and 46, so every
out is worth a little more in Omaha.

The rule of 4 from lesson 11 needs care with big draws. With 20 outs, 20 × 4 is 80%, but the real
chance to hit by the river is **69.7%**. The corrected rule (80 minus 12 for the extra outs) gives
68%. That correction was built for Hold'em's 47 cards, so in Omaha it runs a touch low, by one to
three points. For small draws the plain rule of 4 is slightly low as well. When the draw is big and
the decision is close, use the exact number from the chart.

Not every out is clean. Some cards that complete your straight also give an opponent a flush or a
full house. Count the outs first, then take a few off if the board is wet. These are your
[[Dirty outs]].

A [[Redraw]] is a draw to an even better hand when you already have a good one: the nut straight
with a flush draw, or a set that can become a full house. Redraws are why Omaha all-ins on the flop
are so often close, and why a hand that is "ahead" can still be nowhere near safe.

:::math Omaha out odds, exactly
With *n* outs and 45 unseen cards on the flop: the turn alone is *n*/45, the river alone (after a
miss) is *n*/44, and by the river it is 1 − C(45 − *n*, 2) / C(45, 2).

- 20 outs: 1 − C(25,2)/C(45,2) = 1 − 300/990 = **23/33 = 69.70%**. Turn alone: 20/45 = **4/9 =
  44.44%**.
- 13 outs: 1 − 496/990 = 494/990 = **247/495 = 49.90%**.
- 9 outs: 1 − 630/990 = 360/990 = **4/11 = 36.36%**.
- 8 outs (open-ender): 1 − 666/990 = 324/990 = **18/55 = 32.73%**.

How the shortcuts do against the exact number (45 unseen): the plain rule of 4 is low by 0.4 to 1.2
points for 1 to 8 outs. The corrected rule (4 × outs, minus (outs − 8) once you have more than 8) is
low by 1.4 to 3.1 points from 9 to 20 outs, the most at 15 outs (56.06% exact against 53%).

In five-card PLO there are 44 and 43 cards unseen: 20 outs are 1 − C(24,2)/C(44,2) = 1 − 276/946 =
**335/473 = 70.82%**.
:::

```chart
id: outs-odds-plo
```

```quiz
- q: How many straight outs?
  hand: { game: plo4, hole: Js Td 7c 6h, board: 9h 8s 2d }
  options: ["8", "13", "17", "20"]
  answer: 3
  explain: "Q, J, T, 7, 6 and 5 all make a straight: 4 + 3 + 3 + 3 + 3 + 4 = 20."
- q: You flop 20 outs in PLO and get all in. Closest chance to hit by the river?
  options: ["80%", "70%", "60%", "45%"]
  answer: 1
  explain: "Exactly 23/33 = 69.7%. The plain rule of 4 says 80%; the corrected rule says 68%."
- q: A flush draw (9 outs) on the flop in PLO. About how often does it arrive by the river?
  options: ["About 19%", "About 36%", "About 54%", "About 70%"]
  answer: 1
  explain: "4/11 = 36.4%. That is the same draw as in Hold'em, a touch better because only 45 cards are unseen."
- q: What's a redraw?
  options: ["Drawing a new hand", "A draw to a better hand when you already have a good one", "A misdeal", "A second flop"]
  answer: 1
  explain: "Like the nut straight with a flush draw: you're ahead now, and can improve."
```

:::practise
- [Chart: Omaha outs to odds](/practice/charts/outs-odds-plo)
- [Flashcards: count the Omaha outs](/practice/cards/outs-plo)
:::

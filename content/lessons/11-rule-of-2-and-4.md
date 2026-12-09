---
id: rule-of-2-and-4
title: "The rule of 2 and 4 (and when it lies)"
chapter: odds
summary: "Outs × 2 for one card, × 4 for two. Subtract the excess over 8 when you have lots of outs."
minutes: 6
game: nlhe
---

The **rule of 2 and 4** turns outs into a rough chance of hitting:

- **One card to come** (flop to turn, or turn to river): outs × **2** %.
- **Two cards to come** and you'll see both (you're all-in on the flop): outs × **4** %.

A flush draw on the flop: 9 × 4 = 36%. The exact answer is 34.97%. On the turn: 9 × 2 = 18%; exact
19.57%. Close enough to decide.

**Where it lies.** With lots of outs, × 4 overshoots: 15 outs → 60%, but the truth is 54.1%. Use
this correction: **for more than 8 outs, subtract the outs above 8**. 15 outs: 60 − 7 = **53%**.
20 outs: 80 − 12 = **68%** (exact 67.5%). The corrected rule is within 1.2 percentage points of the
exact answer for every Hold'em draw from 1 to 21 outs.

**Only use × 4 when you'll see both cards for this one price.** If your opponent can bet again on
the turn, you're paying for one card at a time: use × 2.

| Outs | One card (×2) | Exact, flop to turn | Two cards (×4, corrected) | Exact, both cards |
|---|---|---|---|---|
| 4 (gutshot) | 8% | 8.5% | 16% | 16.5% |
| 8 (open-ender) | 16% | 17.0% | 32% | 31.5% |
| 9 (flush draw) | 18% | 19.1% | 35% | 35.0% |
| 12 | 24% | 25.5% | 44% | 45.0% |
| 15 (combo draw) | 30% | 31.9% | 53% | 54.1% |

(From the turn, one card to come is *n*/46 instead of *n*/47, a little higher: 9 outs is 19.6%.)

:::math The exact formulas
On the flop 47 cards are unseen (52 − your 2 − 3 on the board). With *n* outs:

- turn: *n*/47; river (from the turn): *n*/46
- by the river (both cards): 1 − (47 − *n*)(46 − *n*) / (47 × 46)

Flush draw: 1 − 38 × 37 / 2,162 = 1 − 1,406/2,162 = **378/1081 = 34.97%**.
15 outs: 1 − 32 × 31 / 2,162 = **585/1081 = 54.12%**.

The other players' cards are unknown, so they count as unseen; that's why the denominators are 47
and 46 even at a full table.

The largest gap between the corrected rule and the exact value is 1.16 points, at 14 outs
(50% against 51.16%).
:::

```chart
id: outs-odds-nlhe
```

```quiz
- q: Flush draw on the turn, one card to come. Rule-of-2 estimate?
  options: ["9%", "18%", "36%", "45%"]
  answer: 1
  explain: "9 outs × 2 = 18%. Exact: 9/46 = 19.6%."
- q: 15 outs, all-in on the flop. Best quick estimate?
  options: ["60%", "53%", "45%", "30%"]
  answer: 1
  explain: "15 × 4 = 60 overshoots; subtract 7 (the outs above 8): 53%. Exact 54.1%."
- q: You have an open-ender on the flop and your opponent bets. Can you use × 4?
  options: ["Yes, always on the flop", "Only if you'll see both cards for this call (e.g. they're all-in)", "Only in Omaha", "Never"]
  answer: 1
  explain: "If they can bet again on the turn, you're paying for one card: use × 2."
```

:::practise
- [Outs to odds chart](/practice/charts/outs-odds-nlhe)
- [Flashcards: outs to odds](/practice/cards/odds-quick)
:::

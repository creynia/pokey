---
id: playing-draws
title: "Playing draws: semi-bluffs and implied odds"
chapter: holdem-postflop
summary: "Big draws are often favourites: bet and raise them. Small draws need a good price or a station to pay you."
minutes: 8
game: nlhe
sources: [sklansky-tpfap, janda-applications]
---

A **semi-bluff** is a bet or raise with a hand that is probably behind right now but has good chances to improve. It wins two ways: they fold right away, or they call and you hit.[^1]

## Big draws are strong hands

{{Jh Th}} on {{9h 8c 2h}} has a flush draw and an open-ended straight draw at once: **15 outs**. Against a pair of aces, {{As Ad}}, it is **56.3%** to win. That is a favourite. If all the money goes in on the flop, you are happy. So **raise**: any folds are a bonus.

## Medium draws

A flush draw (9 outs) or an open-ender (8 outs) hits by the river about 1 time in 3. Bet or raise them in position when the opponent can fold; call when the price is right.[^2] On the turn, with one card to come, they hit only about 1 time in 5 or 6, so fold to big bets there.

| Draw | Outs | By the river from the flop | Turn → river (one card) |
|---|---|---|---|
| Gutshot | 4 | 16.5% | 8.7% |
| Open-ended straight draw | 8 | 31.5% | 17.4% |
| Flush draw | 9 | 35.0% | 19.6% |
| Flush draw + open-ender | 15 | 54.1% | 32.6% |

## Weak draws

Gutshots and non-nut flush draws are mostly folds to a bet. Watch out for **reverse implied odds**: with a low flush draw, when you hit you sometimes run into a higher flush and lose a big pot.

## Implied odds

**Implied odds** (lesson 12) are the extra money you win when you hit. They favour draws against **stations** (who pay you when you hit) and deep stacks. They do not exist against **rocks**, who fold when the flush card comes.

*Exploit lens: the baseline says "price your draw"; who you are playing says how much extra it is worth.*

:::math The combo-draw shove
Suppose the flop pot is $10, the opponent bets $5, and you raise all-in with $50 left. The opponent calls with {{As Ad}}.

The final pot is $110 (10 + 50 + 50). Your equity is 557/990 = 56.3% (an exact count over all 990 turn-and-river pairs).

EV when called = 557/990 × 110 − 50 = **107/9 ≈ +$11.89**.

And whenever they fold instead, you win the $15 already in the middle. Either way, the raise makes money.
:::

```scene
id: l20-s1
version: 1
title: "Raise the monster draw"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 4, kind: bot, style: tag}
  - {seat: 5, kind: bot, style: rock}
button: 4
adviceMode: before
prelude:
  - {seat: 4, type: raise, to: 250}
  - {seat: 5, type: fold}
  - {seat: 0, type: call}
  - {seat: 0, type: check}
steps:
  - id: flop
    text: "You defended the big blind with {{Jh Th}}. The flop is {{9h 8c 2h}}. You check and the button bets $3 into a pot of $5.50. Look at your equity in the panel."
    hint: "15 outs: about 54% to hit by the river. Raise. The panel rates the all-in best (a favourite wants the money in) and the smaller raises, a pot-sized $14.50 included, as costly because they leave money on the table. Pick a size chip first, then tap **Raise**."
    deals: [{hole: {0: [Jh, Th], 4: [As, Ad]}, board: [9h, 8c, 2h]}]
    script: [{seat: 4, type: bet, to: 300}, {seat: 4, type: call}]
    allowedActions: [fold, call, raise]
    allowedSizes: [min, pot, all-in]
    expect: [{type: raise}]
    completeWhen: {action: {type: raise}}
  - id: finish
    text: "The button called with {{As Ad}}. Finish the hand. Hit or miss, the raise was right: you were the favourite."
    allowedActions: [fold, check, call, bet, raise]
    completeWhen: {street: complete}
```

```quiz
- q: Why is a semi-bluff better than a pure bluff?
  options: ["It's cheaper", "It can win when they fold and when you hit", "It's always called", "It hides your cards"]
  answer: 1
  explain: "Two ways to win: fold equity now and your outs later."
- q: "{{Jh Th}} vs {{As Ad}} on {{9h 8c 2h}}, all-in. Who is the favourite?"
  options: ["Aces, about 70%", "Aces, about 55%", "The draw, about 56%", "Exactly even"]
  answer: 2
  explain: "15 outs with two cards to come: the draw wins 557 of 990 run-outs, 56.3%."
  hand: { hole: Jh Th, board: 9h 8c 2h }
- q: You have a gutshot (4 outs) on the turn and face a pot-sized bet from a rock. Best play?
  options: ["Call", "Raise", "Fold", "Call and bet the river"]
  answer: 2
  explain: "You hit 8.7% of the time and need 33%, and a rock will not pay you off when you do."
```

:::practise
- [Chart: outs to odds](/practice/charts/outs-odds-nlhe)
- [Chart: pot odds](/practice/charts/pot-odds)
- [Flashcards: count the outs](/practice/cards/outs-nlhe)
:::

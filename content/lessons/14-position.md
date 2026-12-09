---
id: position
title: "Position: why the button prints money"
chapter: holdem-preflop
summary: "Acting last is worth more than a better hand. Play more hands the later you sit."
minutes: 6
game: nlhe
sources: [harrington-holdem, sklansky-tpfap]
---

After the flop, the [[button]] acts last on every street. That is the whole secret of **position**: you always know what everyone else did before you decide. Did they check (often weak)? Bet (often strong)? Fold? You can take a free card, bet when they show weakness, and keep the pot small when they show strength.[^1]

**Out of position**, you act first and guess. A slightly better hand is often harder to play from the blinds than a slightly worse one on the button.

That is why good players **play more hands the later they sit**.[^2] From under the gun (UTG), five players still act after you, and any of them may wake up with a big hand. From the button, only the two blinds remain, and they will have to play the rest of the hand out of position against you.

*This is the baseline lens: what a sound player does when they know nothing about the table.*

## The steal

When everyone folds to you on the button, you can raise to $2.50 to win the $1.50 in the blinds. You risk $2.50 to win $1.50, so the blinds must fold **62.5%** of the time for the raise to show an immediate profit, even with a hand that never improves. When they do call, you still have position. That is why the button opens almost half of all hands (the chart in the next lesson says 48.4%).

:::math The steal arithmetic
You put in 2.5 bb. If both blinds fold, you win the 1.5 bb already in the pot. Let *f* be how often both fold. Ignoring everything that happens when you are called, the raise breaks even when

*f* × 1.5 − (1 − *f*) × 2.5 = 0, so *f* = 2.5 / (2.5 + 1.5) = 5/8 = **62.5%**.

It is a floor, not the whole story: when you are called you still have position and a real chance to win, so the true break-even fold rate is lower. At $0.50/$1 one big blind is $1, so "bb" and "dollars" are the same number in these lessons.
:::

The simulator's advice follows the same idea: the same hand can be a raise on the button and a fold from UTG, and the panel's chart line tells you which.

```scene
id: l14-s1
version: 1
title: "Same hand, two seats"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: tag}
  - {seat: 2, kind: bot, style: lag}
  - {seat: 3, kind: bot, style: tag}
  - {seat: 4, kind: bot, style: rock}
  - {seat: 5, kind: bot, style: station}
button: 3
adviceMode: before
steps:
  - id: utg
    text: "You are **under the gun** with {{Kc 8d}}. Five players act after you. Check the advice panel, then make your choice."
    hint: "K8 offsuit is not in the UTG chart: fold. The panel agrees it is close (folding is a close call by its numbers, a marginal hand rather than a clear one)."
    deals: [{hole: {0: [Kc, 8d]}}]
    allowedActions: [fold, call, raise]
    expect: [{type: fold}]
    completeWhen: {action: {type: fold}}
```

```scene
id: l14-s2
version: 1
title: "Same hand, on the button"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: tag}
  - {seat: 2, kind: bot, style: lag}
  - {seat: 3, kind: bot, style: tag}
  - {seat: 4, kind: bot, style: rock}
  - {seat: 5, kind: bot, style: station}
button: 0
adviceMode: before
steps:
  - id: btn
    text: "Now you are on the **button** with the very same {{Kc 8d}}. Everyone folds to you."
    hint: "On the button K8 offsuit is a standard open. Raise: $2.50 is usual and anything from $2 to $3 counts (pick a size chip or drag the slider first, then tap **Raise**; the default is $2)."
    deals: [{hole: {0: [Kc, 8d]}}]
    script: [{seat: 3, type: fold}, {seat: 4, type: fold}, {seat: 5, type: fold}]
    allowedActions: [fold, call, raise]
    expect: [{type: raise, minTo: 200, maxTo: 300}]
    completeWhen: {action: {type: raise}}
  - id: finish
    text: "Play it out."
    allowedActions: [fold, check, call, bet, raise]
    completeWhen: {street: complete}
```

```quiz
- q: Which seat acts last on the flop, turn and river?
  options: ["UTG", "Big blind", "Button", "Small blind"]
  answer: 2
  explain: "The button, so it has the most information on every later street."
- q: You open to $2.50 on the button at $0.50/$1. How often must the blinds fold for an immediate profit, with a hand that never improves?
  options: ["37.5%", "50%", "62.5%", "80%"]
  answer: 2
  explain: "You risk 2.5 to win 1.5: 2.5 / (2.5 + 1.5) = 62.5%."
- q: Why open fewer hands from UTG?
  options: ["The blinds are bigger", "More players act after you, and you will often be out of position", "You must bet more", "The cards are worse"]
  answer: 1
  explain: "Five players can wake up with a big hand, and you will often play the flop out of position."
```

:::practise
- [Flashcards: open or fold by seat](/practice/cards/open-fold-nlhe)
:::

---
id: opening-ranges
title: "Which hands to open, seat by seat"
chapter: holdem-preflop
summary: "A simple opening chart for each seat: 18% from UTG to 48% on the button. Raise, don't limp."
minutes: 8
game: nlhe
sources: [harrington-holdem, janda-applications]
---

A **hand chart** puts all 169 starting hands in one grid: pairs on the diagonal, **suited** hands above it and **offsuit** hands below. Coloured squares are hands to raise.

These are pokey's **teaching charts** for 6-max, 100 bb deep, no ante, when everyone before you has folded.[^1] They are simplified on purpose: easy to remember, sound against bots and most low-stakes players. They are **not** solver output, and real experts shift them to suit the opponents. The TAG bot at the simulator table plays exactly these charts, so you can watch them in action.

*This is the baseline lens: what a sound player does when they know nothing about the table.*

| Seat | Open | Combos | Share of hands |
|---|---|---|---|
| UTG | 22+, A2s+, KTs+, QTs+, J9s+, T9s, 98s, 87s, ATo+, KJo+ | 238 | 17.9% |
| HJ | 22+, A2s+, K8s+, Q9s+, J9s+, T8s+, 98s, 87s, 76s, 65s, A9o+, KTo+, QTo+, JTo | 322 | 24.3% |
| CO | 22+, A2s+, K5s+, Q7s+, J7s+, T7s+, 97s+, 86s+, 75s+, 65s, 54s, A5o+, K9o+, Q9o+, J9o+, T9o | 466 | 35.1% |
| BTN | 22+, A2s+, K2s+, Q4s+, J6s+, T6s+, 96s+, 85s+, 74s+, 64s+, 53s+, 43s, A2o+, K7o+, Q8o+, J8o+, T8o+, 98o, 87o | 642 | 48.4% |
| SB | 22+, A2s+, K4s+, Q6s+, J7s+, T7s+, 96s+, 86s+, 75s+, 65s, 54s, A4o+, K8o+, Q9o+, J9o+, T9o | 502 | 37.9% |

The notation: `22+` is every pair from deuces up, `A2s+` is A2s through AKs, `ATo+` is ATo through AKo. Each chart contains the one before it: UTG ⊂ HJ ⊂ CO ⊂ SB ⊂ BTN. As you move toward the button, the chart grows.

**How much:** raise to **2.5 bb** ($2.50) from every seat, and to **3 bb** ($3) from the small blind. If players limped in before you, add 1 bb per limper, and tighten up a little.[^2]

**Never open-limp**, which means just calling the big blind as the first player into the pot. A limp gives the blinds a cheap look at the flop and gives up your best chance to win the pot right now. Raise or fold.

The small blind opens a little tighter than the button, and never limps: it will be out of position against the big blind for the rest of the hand, so it is **raise or fold**.

:::math Counting combos
A pair has 6 combos, a suited hand 4, an offsuit hand 12; 1,326 hands in total.

UTG: 13 pairs (78) + 22 suited hands (88) + 6 offsuit hands, ATo through AKo, KJo and KQo (72) = **238**, so 238/1326 = 7/39 = **17.95%**.

The other seats work the same way: HJ 322 (161/663 = 24.28%), CO 466 (233/663 = 35.14%), BTN 642 (107/221 = 48.42%), SB 502 (251/663 = 37.86%).
:::

```scene
id: l15-s1
version: 1
title: "Open or fold"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: lag}
  - {seat: 2, kind: bot, style: rock}
  - {seat: 3, kind: bot, style: station}
  - {seat: 4, kind: bot, style: rock}
  - {seat: 5, kind: bot, style: rock}
button: 1
adviceMode: before
steps:
  - id: co
    text: "Cutoff, folded to you, {{Qd 7d}}. Open or fold?"
    hint: "Q7s is the last queen in the cutoff chart (Q7s+). Raise: $2.50 is usual, anything from $2 to $3 counts (pick a size chip or drag the slider first, then tap **Raise**)."
    deals: [{hole: {0: [Qd, 7d]}}]
    script: [{seat: 4, type: fold}, {seat: 5, type: fold}]
    allowedActions: [fold, call, raise]
    expect: [{type: raise, minTo: 200, maxTo: 300}]
    completeWhen: {action: {type: raise}}
  - id: co-finish
    text: "Play it out."
    allowedActions: [fold, check, call, bet, raise]
    completeWhen: {street: complete}
  - id: hj
    text: "Next hand you are in the hijack with {{Ah 9c}}, folded to you."
    hint: "A9 offsuit is in the hijack chart (A9o+). Raise: $2.50 is usual, anything from $2 to $3 counts."
    deals: [{hole: {0: [Ah, 9c]}}]
    script: [{seat: 5, type: fold}]
    allowedActions: [fold, call, raise]
    expect: [{type: raise, minTo: 200, maxTo: 300}]
    completeWhen: {action: {type: raise}}
  - id: hj-finish
    text: "Play the hand out."
    allowedActions: [fold, check, call, bet, raise]
    completeWhen: {street: complete}
  - id: utg
    text: "Last one: under the gun with {{Kh Td}}."
    hint: "K-T offsuit is not in the UTG chart (KJo+): fold. The panel, which knows how these bots play, likes a min-raise a little better and rates the fold a small mistake: the hand is just outside the chart, and the chart is a safe starting point, not the last word."
    deals: [{hole: {0: [Kh, Td]}}]
    allowedActions: [fold, call, raise]
    expect: [{type: fold}]
    completeWhen: {action: {type: fold}}
```

```chart
id: open-nlhe-utg
```

```chart
id: open-nlhe-btn
```

```quiz
- q: Folded to you on the button with {{Kc 3d}}. What does the teaching chart say?
  options: ["Raise", "Fold", "Limp"]
  answer: 1
  explain: "The button opens K7o and better offsuit. K3 offsuit folds. (K3 suited would raise.)"
  hand: { hole: Kc 3d }
- q: Folded to you UTG with {{7s 6s}}. What does the teaching chart say?
  options: ["Raise", "Fold", "Limp"]
  answer: 1
  explain: "UTG's suited connectors stop at 87s. 76s starts in the hijack."
  hand: { hole: 7s 6s }
- q: What is wrong with open-limping?
  options: ["Nothing, it's cheap", "It gives up the chance to win the pot now and lets the blinds in cheaply", "It's against the rules", "It costs more than raising"]
  answer: 1
  explain: "A raise can win the blinds immediately; a limp almost never does."
- q: Which seat has the widest opening chart?
  options: ["UTG", "Cutoff", "Button", "Small blind"]
  answer: 2
  explain: "The button opens about 48% of hands. Only the two blinds act after it, and they play out of position."
```

:::practise
- [Flashcards: open or fold by seat](/practice/cards/open-fold-nlhe)
- [Open-raise chart: UTG](/practice/charts/open-nlhe-utg)
- [Open-raise chart: button](/practice/charts/open-nlhe-btn)
:::

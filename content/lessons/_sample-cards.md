---
id: sample-cards
title: Cards and charts (sample)
chapter: sample-chapter
summary: Placeholder lesson showing every content feature.
minutes: 3
game: nlhe
---

You hold {{As Kd}} before the flop. Your [[Hole cards]] are the only ones you see.

:::tip
Tips render in a callout, with cards too: {{Qh Qc}}.
:::

:::math Counting the starting hands
There are 52 x 51 / 2 = 1,326 two-card hands, which fall into 169 classes.
:::

```chart
id: sample-chart
```

```deck
id: sample-deck
embed: 2
```

```scene
id: sample-scene
version: 1
title: Look at the table
game: nlhe
seats:
  - { seat: 0, kind: hero }
  - { seat: 3, kind: bot, style: tag }
steps:
  - id: look
    text: "Placeholder step with cards {{As Kd}}."
    completeWhen: { acknowledged: true }
    advance: button
```

:::practise
- [Open the sample chart](/practice/charts/sample-chart)
- [Study the sample deck](/practice/cards/study?deck=sample-deck)
:::

```quiz
- q: Which hand class is {{As Kd}}?
  options: ["AKs", "AKo", "AA"]
  answer: 1
  explain: "Different suits, so it is offsuit: {{As Kd}} is AKo."
```

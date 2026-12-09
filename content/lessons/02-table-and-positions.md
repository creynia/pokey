---
id: table-and-positions
title: "The table, the button and the blinds"
chapter: basics
summary: "Six seats, a moving button, two forced bets, and the order everyone acts in."
minutes: 6
game: nlhe
---

pokey's table has **six seats**, the most common online format ("6-max"). A white disc, the
**dealer button**, marks the seat that acts last after the flop. It moves one seat clockwise every
hand, so everyone takes turns in every seat.

The two seats to the left of the button post forced bets before the cards are dealt:

- **Small blind (SB)**: half a big blind. At pokey's default stakes that's **$0.50**.
- **Big blind (BB)**: **$1**. "Stakes $0.50/$1" means these two blinds.

Blinds exist so there is always something to win. Without them, everyone could wait for aces.

The other seats have names too, counting from the button:

| Seat | Name | Acts before the flop |
|---|---|---|
| 3 left of the button | **UTG** ("under the gun") | first |
| 4 left | **HJ** (hijack) | second |
| 5 left | **CO** (cutoff) | third |
| the button | **BTN** | fourth |
| 1 left of the button | **SB** | fifth |
| 2 left of the button | **BB** | last |

**Before the flop**, the action starts with UTG (the blinds have already "bet"), goes clockwise, and
the big blind acts last. **After the flop**, the action starts with the first player still in the
hand to the left of the button, so the **button acts last** on every later street. Acting last is a
big advantage: you see what everyone did before you decide. That's lesson 14.

We'll measure everything in **big blinds (bb)**. Each player starts with **100 bb** ($100).

:::tip
Your seat is always drawn at the bottom of the screen. The button disc moves; your chair doesn't.
:::

```scene
id: l02-s1
version: 1
title: "Find the seats"
game: nlhe
seats:
  - { seat: 0, kind: hero }
  - { seat: 1, kind: bot, style: lag }
  - { seat: 2, kind: bot, style: station }
  - { seat: 3, kind: bot, style: maniac }
  - { seat: 4, kind: bot, style: tag }
  - { seat: 5, kind: bot, style: rock }
button: 1
adviceMode: never
steps:
  - id: button
    text: "Find the **dealer button**: the white disc in front of one seat. Tap **Next** when you see it."
    highlight: [seat-1]
    allowedActions: []
    completeWhen: { acknowledged: true }
    advance: button
  - id: bb
    text: "The highlighted player is in the **big blind**. Their $1 is already in front of them."
    highlight: [seat-3]
    allowedActions: []
    completeWhen: { acknowledged: true }
    advance: button
  - id: utg
    text: "The highlighted player is **UTG**: first to act before the flop."
    highlight: [seat-4]
    allowedActions: []
    completeWhen: { acknowledged: true }
    advance: button
  - id: you
    text: "You're in the **cutoff**, one seat before the button. Only the button and the blinds act after you before the flop."
    allowedActions: []
    completeWhen: { acknowledged: true }
    advance: button
```

```quiz
- q: Which seat acts last after the flop?
  options: ["Big blind", "Under the gun", "The button", "Small blind"]
  answer: 2
  explain: "After the flop the action starts left of the button, so the button acts last."
- q: At $0.50/$1, how much does the small blind post?
  options: ["$0.25", "$0.50", "$1", "Nothing"]
  answer: 1
  explain: "The small blind is half the big blind: $0.50."
- q: Who acts first before the flop at a 6-max table?
  options: ["Small blind", "Big blind", "UTG", "The button"]
  answer: 2
  explain: "UTG, the seat to the left of the big blind. The big blind acts last before the flop."
```

:::practise
- [Open the glossary](/glossary)
:::

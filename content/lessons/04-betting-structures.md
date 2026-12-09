---
id: betting-structures
title: "No-limit and pot-limit"
chapter: basics
summary: "How much you may bet: anything in no-limit, up to the pot in pot-limit."
minutes: 8
---

The game's **betting structure** sets how much you may bet.

**No-limit (NL)** is used for Hold'em in pokey.

- The smallest bet is **one big blind**.
- A raise must be at least as big as the last bet or raise in this round. If someone bets $4, you
  may raise to $8 or more. If someone then raises to $20 (a raise of $12 on top of $8), the next
  raise must go to at least $32.
- The largest bet is **everything you have**: you're [[all-in]].

**Pot-limit (PL)** is used for Omaha. Small bets work the same way, but the most you may bet is the
size of the pot, and the most you may raise is worked out like this:

> **Call first, then raise by the size of the whole pot.**

Example: the pot is $10 and your opponent bets $5. First imagine you call: $5 more makes the pot
$20. Now you may raise by $20. So the most you can raise **to** is $5 + $20 = **$25**.

Before the flop, the blinds count as bets. At $0.50/$1, a pot-size raise from UTG is: call $1, pot
becomes $2.50, raise $2.50 more: **raise to $3.50**. The app has a **Pot** button that does this for you.

Why the difference? Omaha hands are close in strength and draws are huge, so with no limit the
game turns into all-in preflop gambling. Pot-limit keeps bets in proportion and rewards play on
later streets.

:::math Pot-limit maximum
Let *F* be the bet you face, *you* the amount you've already put in this round, and *P* everything in
the pot including all bets this round. Then

- to call: *c* = *F* − *you*
- max raise **to** = *F* + (*P* + *c*)

When you've put nothing in this round, that's **3 × F + (everything else)**. Examples: pot 100,
bet 50: 3 × 50 + 100 = 250. UTG at blinds 1/2: 3 × 2 + 1 = 7. A pot-sized **bet** (nobody has bet) equals the
pot.
:::

:::tip
In a live card room you can say "**pot**" and let the dealer work it out. Putting chips out in
several motions without first saying the amount is a **string bet**; say the amount first, or push the
chips out in one motion. What you say out loud is binding.
:::

First a no-limit minimum re-raise, then the **Pot** button in Omaha.

```scene
id: l04-s1
version: 1
title: "Minimum raise in no-limit"
game: nlhe
seats:
  - { seat: 0, kind: hero }
  - { seat: 1, kind: bot, style: rock }
  - { seat: 2, kind: bot, style: rock }
  - { seat: 3, kind: bot, style: rock }
  - { seat: 4, kind: bot, style: rock }
  - { seat: 5, kind: bot, style: tag }
button: 0
adviceMode: never
steps:
  - id: minraise
    text: "The cutoff raised to $3, a raise of $2. What's the smallest re-raise? Pick **Min**, then tap **Raise**."
    deals: [{ hole: { 0: [Ks, Kh], 5: [Ac, Jc] } }]
    script: [{ seat: 3, type: fold }, { seat: 4, type: fold }, { seat: 5, type: raise, to: 300 }]
    allowedActions: [raise]
    allowedSizes: [min]
    expect: [{ type: raise, minTo: 500, maxTo: 500 }]
    completeWhen: { action: { type: raise } }
  - id: wrap
    text: "The minimum is $5: the $3 bet plus another $2. (A bigger raise is usually better: lesson 16.)"
    allowedActions: []
    completeWhen: { acknowledged: true }
    advance: button
```

```scene
id: l04-s2
version: 1
title: "The pot button in PLO"
game: plo4
seats:
  - { seat: 0, kind: hero }
  - { seat: 1, kind: bot, style: rock }
  - { seat: 2, kind: bot, style: rock }
  - { seat: 3, kind: bot, style: tag }
  - { seat: 4, kind: bot, style: rock }
  - { seat: 5, kind: bot, style: station }
button: 3
adviceMode: never
steps:
  - id: pot
    text: "Pot-limit Omaha. You're first to act with {{As Ah Ks Qh}}. Pick **Pot**, then tap **Raise**. How much is it?"
    deals: [{ hole: { 0: [As, Ah, Ks, Qh] } }]
    allowedActions: [raise]
    allowedSizes: [pot]
    expect: [{ type: raise, minTo: 350, maxTo: 350 }]
    completeWhen: { action: { type: raise } }
  - id: wrap
    text: "$3.50: call $1 (the pot becomes $2.50), then raise $2.50."
    allowedActions: []
    completeWhen: { acknowledged: true }
    advance: button
```

```quiz
- q: "No-limit: blinds $0.50/$1. A player bets $4, another raises to $10. What is the smallest re-raise?"
  options: ["$14", "$16", "$20", "$11"]
  answer: 1
  explain: "The last raise was $6 ($4 → $10), so you must raise by at least $6: to $16."
- q: "Pot-limit: the pot is $100 and your opponent bets $50. What is the most you can raise to?"
  options: ["$150", "$200", "$250", "$300"]
  answer: 2
  explain: "Call $50 (pot $200), then raise $200: $50 + $200 = $250. Shortcut: 3 × 50 + 100."
- q: "Pot-limit, nobody has bet on the flop and the pot is $12. What is the biggest bet?"
  options: ["$6", "$12", "$24", "All-in"]
  answer: 1
  explain: "A pot-sized bet is the pot: $12."
```

:::practise
- [Pot-limit max raise: practise](/practice/cards/pl-max)
- [Pot-limit calculator](/practice/charts/pl-max)
:::

---
id: equity-and-ev
title: "Equity, EV and folding equity"
chapter: odds
summary: "EV is what a choice wins on average. Bets win two ways: when they're called and win, and when they make opponents fold."
minutes: 9
game: nlhe
sources: [sklansky-tpfap]
---

**[[equity|Equity]]** is your share of the pot if the hand were played out many times from here with no more
betting. 56% equity means you'd win (or split) that share on average.

**[[ev|Expected value (EV)]]** is what a decision wins or loses on average. Folding has EV **$0** from
now on: what's in the pot isn't yours any more. A call's EV is:

> **EV(call) = equity × (pot after you call) − your call**

Example: pot $15 after a $5 turn bet, flush draw 9/46. EV = 19.6% × $20 − $5 = **−$1.09**. Each call
like this loses about a dollar on average. All-in on the flop instead, pot $20 and $10 to call, flush
draw 35%: EV = 35% × $40 − $10 = **+$3.99**. Same draw, different price, opposite answer.

**Fold equity.** When you **bet**, you can win two ways: they fold now, or they call and you win
later.[^1] A bet of half the pot as a pure bluff needs them to fold **⅓** of the time to break even; a
pot-sized bluff needs **½**.

**Minimum defence frequency ([[mdf|MDF]]).** Turn that around. If you fold too often, any two cards can bluff
you. Against a half-pot bet, you'd need to continue with **⅔** of your range to stop that; against a
pot bet, **½**. MDF is a guide against players who bluff a lot. Against players who rarely bluff
(pokey's **rock**), fold more; against a **maniac**, defend more.

:::math The formulas
Pot *P* before the bet, bet *B* = *b*·*P*.

- EV(call) = *e*(*P* + 2*B*) − *B*; break-even *e* = *B*/(*P* + 2*B*) = *b*/(1 + 2*b*).
- Bluff break-even fold rate = *B*/(*P* + *B*) = *b*/(1 + *b*).
- MDF = *P*/(*P* + *B*) = 1/(1 + *b*).

Turn call: (9/46)(20) − 5 = 180/46 − 5 = **−25/23 ≈ −$1.09**. Flop all-in: (378/1081)(40) − 10 =
15,120/1,081 − 10 = **4,310/1,081 ≈ +$3.99**.
:::

```chart
id: bet-size-math
```

Now read the advice panel on a river decision.

```scene
id: l13-s1
version: 1
title: "Read the advice panel"
game: nlhe
seats:
  - { seat: 0, kind: hero }
  - { seat: 4, kind: bot, style: maniac }
  - { seat: 5, kind: bot, style: rock }
button: 4
adviceMode: before
prelude:
  - { seat: 4, type: raise, to: 250 }
  - { seat: 5, type: fold }
  - { seat: 0, type: call }
  - { seat: 0, type: check }
  - { seat: 4, type: bet, to: 300 }
  - { seat: 0, type: call }
  - { seat: 0, type: check }
  - { seat: 4, type: check }
  - { seat: 0, type: check }
steps:
  - id: river
    text: "River. The **maniac** bets pot into you ($11.50). You hold {{Kc Jd}} on {{Kh 8s 4d 2c 3h}}: top pair. Look at the panel: equity vs the maniac's range, the price, and the verdict. Then decide."
    hint: "A pot bet needs 33.3%. Against a maniac's wide range, top pair has about 95%. Both call and raise are profitable; the panel ranks the all-in best because a maniac pays off with worse, and rates the call a blunder only by comparison with that. (Tiers measure the gap to the best option, not whether a play makes money.)"
    deals: [{ hole: { 0: [Kc, Jd], 4: [9c, 7c] }, board: [Kh, 8s, 4d, 2c, 3h] }]
    script: [{ seat: 4, type: bet, to: 1150 }]
    allowedActions: [fold, call, raise]
    expect: [{ type: [call, raise] }]
    completeWhen: { street: complete }
```

```quiz
- q: The pot is $10 and your opponent bets $10. You have 30% equity. What's the EV of calling?
  options: ["+$2", "−$1", "−$4", "+$1"]
  answer: 1
  explain: "Pot after your call is $30. 0.30 × 30 − 10 = −$1."
- q: You bluff the size of the pot. How often must they fold for it to break even?
  options: ["25%", "33%", "50%", "67%"]
  answer: 2
  explain: "You risk the pot to win the pot: half the time."
- q: Against a half-pot bet, what's the minimum defence frequency?
  options: ["33%", "50%", "67%", "75%"]
  answer: 2
  explain: "1/(1 + ½) = ⅔. Against players who rarely bluff, you can fold more than this."
```

:::practise
- [Bet sizes: bluffs and defence](/practice/charts/bet-size-math)
- [Flashcards: pot odds quick math](/practice/cards/pot-odds-quick)
:::

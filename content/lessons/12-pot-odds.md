---
id: pot-odds
title: "Pot odds: what a call needs"
chapter: odds
summary: "Required equity = call ÷ (pot after you call). Compare it with your chance to win."
minutes: 8
game: nlhe
---

The pot is $10. Your opponent bets $5. To stay in, you must call $5, and if you win you'll collect
the $10 plus their $5 plus your own $5 back: a pot of **$20**. Your $5 is a quarter of that, so the
call breaks even if you win **25%** of the time. Your chance of winning the pot is your
**equity**, and a call needs enough of it.

> **Required equity = your call ÷ the pot after you call.**

[[pot-odds|Pot odds]] are the same thing as a ratio: $15 in the pot against your $5 call is **3 to 1**.

Now compare. On the turn you have a flush draw: 9 outs, 19.6% to hit. You need 25%. **Fold**, unless
you expect to win extra money when you hit (below).

Same pot on the flop, but your opponent is all-in for $5: you'll see both cards, 35%. **Call.**

Bet sizes in fractions of the pot are worth remembering:

| They bet | You need |
|---|---|
| ¼ pot | 16.7% |
| ⅓ pot | 20% |
| ½ pot | 25% |
| ⅔ pot | 28.6% |
| pot | 33.3% |
| 2× pot | 40% |

**Implied odds.** If you hit your flush, your opponent may pay you more on the river. With 19.6% and a
$5 call into $15, you need to win about **$5.56 more** on average when you hit. A calling station
might pay that; a rock won't. That's why pokey's advice shows "**needs about $X later**" when your
pot odds come up short.

:::math Required equity and implied odds
Call *C* into a pot *P* (including their bet): required equity = *C* / (*P* + *C*).
If they bet *b* × the pot: required = *b* / (1 + 2*b*). Half pot: 0.5/2 = 1/4. Pot: 1/3.

Implied odds: you break even if *e*(*P* + *X*) = (1 − *e*)*C*, so *X* = *C*/*e* − (*P* + *C*).
Turn flush draw, *e* = 9/46, *C* = 5, *P* = 15: *X* = 5 × 46/9 − 20 = **50/9 = $5.56**.
:::

```chart
id: pot-odds
```

Now a real price check. You have the nut flush draw, and someone bets the pot.

```scene
id: l12-s1
version: 1
title: "Price check"
game: nlhe
seats:
  - { seat: 0, kind: hero }
  - { seat: 1, kind: bot, style: rock }
  - { seat: 2, kind: bot, style: tag }
button: 0
adviceMode: before
prelude:
  - { seat: 0, type: raise, to: 250 }
  - { seat: 1, type: fold }
  - { seat: 2, type: call }
  - { seat: 2, type: check }
  - { seat: 0, type: check }
steps:
  - id: turn
    text: "Turn. You hold {{Ah 6h}} on {{Kh 9h 2c 4s}}: the nut flush draw. The pot is $5.50 and the big blind bets **pot** ($5.50), so you need 33%. Count your outs: 9 hearts, plus the three other aces (an ace would pair you above a king). That's 12 of 46 cards, about 26%. Compare that with the price, then decide."
    hint: "12 outs is about 26% against the 33.3% a pot-sized bet needs, so by the count the play is fold. The panel is kinder: it shows about 36% equity against the bot's likely hands (a pot bet includes bluffs and weak pairs) and rates a call slightly positive. Fold is a small mistake by the panel, so this is a close one."
    deals: [{ hole: { 0: [Ah, 6h], 2: [Ks, Qd] }, board: [Kh, 9h, 2c, 4s] }]
    script: [{ seat: 2, type: bet, to: 550 }]
    allowedActions: [fold, call, raise]
    expect: [{ type: fold }]
    completeWhen: { action: { type: fold } }
  - id: wrap
    text: "By the count, folding was right: calling loses about $1.00 each time on average (on this deal the bot holds {{Ks Qd}}, so 12 of the 44 cards left win, 3/11 = 27%; 3/11 of the $16.50 pot is $4.50, minus the $5.50 call, is −$1.00). The panel's own equity is higher because it does not know the bot's hand, and it counts the bluffs a tight-aggressive player mixes in. When your count and the panel disagree, that gap is the guess about the bot. Against a smaller bet it changes: a ⅓-pot bet needs only 20%, and you'd call."
    allowedActions: []
    completeWhen: { acknowledged: true }
    advance: button
```

```quiz
- q: The pot is $30 and your opponent bets $15. What equity do you need to call?
  options: ["15%", "25%", "33%", "50%"]
  answer: 1
  explain: "Call $15; the pot after you call is $60. 15 ÷ 60 = 25%."
- q: Your opponent bets the size of the pot. What do you need?
  options: ["25%", "33.3%", "50%", "66.7%"]
  answer: 1
  explain: "Call 1 to win a pot of 3: 1/3."
- q: Turn, open-ended straight draw (17.4%), facing a half-pot bet (needs 25%). The opponent is a calling station who pays off big hands. Best play?
  options: ["Always fold", "Call is reasonable: implied odds can cover the gap", "Raise all-in", "Call only with a pair"]
  answer: 1
  explain: "You're short on direct odds, but stations pay you when you hit. Against a rock, fold."
```

:::practise
- [Pot odds chart](/practice/charts/pot-odds)
- [Flashcards: pot odds quick math](/practice/cards/pot-odds-quick)
:::

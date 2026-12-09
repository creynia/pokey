---
id: c-betting
title: "The continuation bet and board texture"
chapter: holdem-postflop
summary: "The preflop raiser bets the flop. Small on dry boards, bigger on wet ones, less against stations."
minutes: 8
game: nlhe
sources: [janda-applications, sklansky-tpfap]
---

If you raised before the flop and someone called, you can often bet the flop whatever you hold. That is a **continuation bet** (a [[c-bet]]): you continue the story your raise told. It works because your opponent misses most flops too. A hand with two unpaired cards pairs up with the flop on only about one flop in three, so about two flops in three leave it without a pair (it may still have a draw).[^1]

## Board texture

**Board texture** decides how often and how much to bet.[^2]

* **Dry** boards have few draws: {{Kh 7s 2d}}, {{Ad 8c 3h}}. They favour the preflop raiser, who holds more big cards. Bet **small, about ⅓ of the pot**, and often. A ⅓-pot bluff only needs the opponent to fold 25% of the time.
* **Wet** boards are connected or suited: {{9h 8h 6c}}, {{Js Ts 7d}}. They hit the caller's **range** (all the hands they could hold) and hand out lots of draws. Bet **bigger, about ⅔ of the pot**, with strong hands and good draws, and check more of your misses.
* **Paired** boards ({{8c 8d 3s}}) are usually dry. Bet small.

*Baseline lens: this is what a sound player does against an unknown opponent.*

## Against the bot styles

*Exploit lens: change the baseline when an opponent has a clear habit.*

* **Rock** (tight, passive): tends to fold when it misses. C-bet small, almost always.
* **Calling station**: calls with any pair or draw. Do not bluff it; bet your made hands bigger.
* **Maniac**: bets and raises a lot. Bet your good hands and be ready to call a raise; check-call more.
* **TAG / LAG**: competent. Stick to the baseline above.

:::math What a bluff needs
You bet *B* into a pot of *P*, and the opponent folds with probability *f*. The bet breaks even when *f* × *P* = (1 − *f*) × *B*, so *f* = *B* / (*P* + *B*).

| Bet | Fold needed |
|---|---|
| ⅓ pot | 25% |
| ½ pot | 33.3% |
| ⅔ pot | 40% |
| pot | 50% |

That is why small bets are such good bluffs on dry boards: they only need a fold one time in four.

How often does a hand with two unpaired cards fail to pair up on the flop? Of the 19,600 possible flops, 6,356 (227/700 = 32.4%) contain at least one of your two ranks, so **473/700 = 67.6%** contain neither: C(44,3) / C(50,3) = 13,244 / 19,600. (This counts pairs only; it ignores draws.)
:::

At $0.50/$1 the pot after a raise to $2.50 and one call (counting the small blind's dead 50¢) is $5.50. A ⅓-pot bet is then **$1.80** (the exact third is $1.83, and every bet is rounded down to the 5¢ chip), half the pot is **$2.75** and ⅔ is **$3.65**.

```scene
id: l18-s1
version: 1
title: "C-bet the dry flop"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: rock}
  - {seat: 2, kind: bot, style: rock}
  - {seat: 3, kind: bot, style: rock}
  - {seat: 4, kind: bot, style: rock}
  - {seat: 5, kind: bot, style: rock}
button: 1
adviceMode: before
prelude:
  - {seat: 4, type: fold}
  - {seat: 5, type: fold}
  - {seat: 0, type: raise, to: 250}
  - {seat: 1, type: fold}
  - {seat: 2, type: fold}
  - {seat: 3, type: call}
  - {seat: 3, type: check}
steps:
  - id: flop
    text: "You opened {{Ac Qd}} from the cutoff and the big blind (a rock) called. The flop is {{Kh 7s 2d}} and it checks to you. You missed. What now? The pot is $5.50."
    hint: "A dry, king-high flop against a player who tends to fold when it misses: a small bet works, about ⅓ pot ($1.80). The panel rates ⅔ ($3.65) best against this rock, with ⅓ and ½ small mistakes, so anything from ⅓ to ⅔ is fine here. Pick a size chip first, then tap **Bet**."
    deals: [{hole: {0: [Ac, Qd], 3: [9s, 8s]}, board: [Kh, 7s, 2d]}]
    script: [{seat: 3, type: fold}]
    allowedActions: [check, bet]
    allowedSizes: [third, half, two-thirds]
    expect: [{type: bet, maxTo: 365}]
    completeWhen: {action: {type: bet}}
  - id: wrap
    text: "The rock folded {{9s 8s}}, a hand with no pair and only a backdoor draw (a draw that needs both the turn and the river). Bets like this one pick up a lot of pots over time."
    allowedActions: []
    completeWhen: {acknowledged: true}
    advance: button
```

```quiz
- q: Which flop is the driest?
  options: ["{{9h 8h 6c}}", "{{Js Ts 7d}}", "{{Kh 7s 2d}}", "{{6h 5h 4h}}"]
  answer: 2
  explain: "K-7-2 in three suits: no flush draw and hardly any straight draws."
- q: You c-bet ⅓ of the pot as a pure bluff. How often must your opponent fold for the bet to break even?
  options: ["25%", "33%", "50%", "75%"]
  answer: 0
  explain: "You risk ⅓ to win 1: (⅓) / (1 + ⅓) = 25%."
- q: You missed the flop against a calling station. What is the best default?
  options: ["Bet big", "Bet small", "Check, and give up unless you improve", "Go all-in"]
  answer: 2
  explain: "Stations don't fold pairs or draws. Save the bluffs for players who fold."
  hand: { hole: Ac Qd, board: Kh 7s 2d }
```

:::practise
- [Chart: bet size and break-even folds](/practice/charts/bet-size-math)
- [Chart: pot odds](/practice/charts/pot-odds)
:::

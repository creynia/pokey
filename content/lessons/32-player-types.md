---
id: player-types
title: "Reading the table: five player types"
chapter: practical
summary: "Rocks, calling stations, maniacs, TAGs and LAGs. Spot them by how often they play and raise, then adjust."
minutes: 9
sources: [sklansky-tpfap, harrington-holdem, janda-applications]
---

Poker is played against people, and most people have habits. Two numbers describe most of them:

- **How many hands they play.** [[VPIP]] stands for "voluntarily put money in the pot", the share of
  hands a player enters before the flop. Tight players play few hands, loose players play many.
- **How aggressive they are.** Do they bet and raise, or check and call?

Put the two together and you get the five types pokey's bots are built on:[^1]

| Bot | Style | Plays roughly | Typical habit | How to beat it |
|---|---|---|---|---|
| **Rock** | tight-passive | under 1 hand in 10 | Only plays big hands, rarely bluffs | Steal its blinds, c-bet when it checks, **fold** when it bets big |
| **Calling station** | loose-passive | nearly half | Calls with anything, rarely raises | **Never bluff**; value-bet thinner and bigger |
| **Maniac** | loose-aggressive (extreme) | more than half | Bets and raises constantly | Tighten up, let it bluff, **call down** lighter with good hands |
| **TAG** | tight-aggressive | about 18% early, nearly half on the button | Solid, raises its good hands | Play the baseline; avoid big pots without a big hand |
| **LAG** | loose-aggressive | about a fifth early, over half on the button | Raises often, applies pressure | 3-bet it more, call wider in position |

(The rates are roughly the starting-hand ranges pokey's Hold'em bots are built with, and they shift
with seat; the Omaha bots use a points score instead. Real people drift around these types, so treat them as
labels for habits, not boxes.)

**Start from the baseline** (the charts, pot odds and minimum defence from earlier lessons) and
**deviate when you have seen a clear habit.**[^2][^3] The baseline protects you against strong players.
The deviations are where the money is against weak ones. The advice panel in Play shows both when
they differ: "Baseline: Call. Against this rock: Fold."

:::tip
The most common beginner leaks are bluffing calling stations and calling rocks' big bets. Reverse
both and you will win more than any chart can teach you.
:::

:::math How many hands before you can trust a label?
A player's measured VPIP after *N* hands is only an estimate. If the true rate is *p*, the 95%
margin is about ± 1.96 × √(*p*(1 − *p*)/*N*). For a player whose true rate is 25%: after 20 hands the
margin is ± 19.0 points, after 100 hands ± 8.5 points, and after 400 hands ± 4.2 points.

So after one orbit a "calling station" may just have been dealt cards. Give a label a hundred hands
or so, and keep an eye out for the habit itself (does it fold to a bet? does it ever raise?) as
well as the number.
:::

```scene
id: l32-s1
version: 1
title: "Against the rock"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: station}
  - {seat: 2, kind: bot, style: rock}
  - {seat: 3, kind: bot, style: rock}
  - {seat: 4, kind: bot, style: rock}
  - {seat: 5, kind: bot, style: rock}
button: 0
adviceMode: before
prelude:
  - {seat: 3, type: fold}
  - {seat: 4, type: fold}
  - {seat: 5, type: fold}
  - {seat: 0, type: raise, to: 250}
  - {seat: 1, type: fold}
  - {seat: 2, type: call}
  - {seat: 2, type: check}
steps:
  - id: rock
    text: "Against the **rock**. You raised from the button and the rock called in the big blind. You missed with {{Qc Jc}} on {{As 8d 3h}}, and it checks. The rock has {{Kh Qh}}, which missed too. Bet or give up?"
    hint: "Rocks only keep going with a real hand, so a bet usually takes the pot. The panel rates ⅔ ($3.65) best, ⅓ ($1.80) a small mistake and ½ a costly one: pick a size chip first, then tap **Bet**."
    deals: [{hole: {0: [Qc, Jc], 1: [4d, 2c], 2: [Kh, Qh]}, board: [As, 8d, 3h]}]
    script: [{seat: 2, type: fold}]
    allowedActions: [check, bet]
    allowedSizes: [two-thirds, third, pot]
    expect: [{type: bet}]
    completeWhen: {action: {type: bet}}
  - id: rock-finish
    text: "Play it out."
    script: [{seat: 2, type: fold}]
    allowedActions: [fold, check, call, bet, raise]
    completeWhen: {street: complete}
  - id: rock-wrap
    text: "The rock folds. It had nothing, and rocks do not pay to find out. Now the same hand against a calling station."
    allowedActions: []
    completeWhen: {acknowledged: true}
    advance: button
```

```scene
id: l32-s2
version: 1
title: "Against the calling station"
game: nlhe
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: station}
  - {seat: 2, kind: bot, style: rock}
  - {seat: 3, kind: bot, style: rock}
  - {seat: 4, kind: bot, style: rock}
  - {seat: 5, kind: bot, style: rock}
button: 0
adviceMode: before
prelude:
  - {seat: 3, type: fold}
  - {seat: 4, type: fold}
  - {seat: 5, type: fold}
  - {seat: 0, type: raise, to: 250}
  - {seat: 1, type: call}
  - {seat: 2, type: fold}
  - {seat: 1, type: check}
steps:
  - id: station
    text: "Same cards, now against the **calling station**. It called your raise from the small blind and checked. It holds {{9s 9h}}, a pair below the ace."
    hint: "A station calls with any pair, so a bluff just loses chips. Check, and give up unless you improve."
    deals: [{hole: {0: [Qc, Jc], 1: [9s, 9h], 2: [4d, 2c]}, board: [As, 8d, 3h]}]
    allowedActions: [check, bet]
    expect: [{type: check}]
    completeWhen: {action: {type: check}}
  - id: station-finish
    text: "Play it out."
    allowedActions: [fold, check, call, bet, raise]
    completeWhen: {street: complete}
```

```quiz
- q: Which player should you almost never bluff?
  options: ["Rock", "Calling station", "TAG", "LAG"]
  answer: 1
  explain: "A station calls with any pair or draw, so bluffs just lose."
- q: A rock suddenly raises big on the river. You have one pair. Usually?
  options: ["Call", "Fold", "Re-raise", "It's a coin flip"]
  answer: 1
  explain: "Rocks rarely bluff. Their big bets mean big hands."
- q: A player plays most hands and raises most of them. Which type?
  options: ["Rock", "Station", "Maniac", "TAG"]
  answer: 2
  explain: "Very loose and very aggressive: a maniac. Tighten up and call down lighter."
- q: 'The advice panel says "Baseline: Fold. Against this maniac: Call." What is it telling you?'
  options: ["The panel is broken", "Against a typical player folding is right, but this opponent bluffs often enough to call", "Always call maniacs", "Baseline means the best possible play"]
  answer: 1
  explain: "The baseline is what a sound player does knowing nothing about the opponent. The second line adjusts for the habit it has seen."
```

:::practise
- [Play a mixed table and watch the types](/play)
- [Chart: pot odds](/practice/charts/pot-odds)
:::

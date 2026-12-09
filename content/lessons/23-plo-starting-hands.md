---
id: plo-starting-hands
title: "PLO starting hands"
chapter: plo
summary: "Equities run close. Look for hands that make the nuts: suited aces, double suits, connected cards, big pairs."
minutes: 8
game: plo4
sources: [hwang-plo]
---

In Hold'em, aces beat kings about 82% of the time. In Omaha, {{As Ah 7c 2d}} is only **57%**
against {{Kd Kc Qd Jc}}, and the best starting hand there is, {{As Ah Ks Kh}}, wins only about
**71%** against a random hand (that one is simulated). Before the flop nobody is far ahead. The money
is won after the flop, by the player who makes **the nuts** and gets paid.[^1]

So judge a hand by how often it makes nut hands. Look for four good things:

1. **A suited ace.** An ace with another card of its suit gives you the nut flush when that suit
   comes.
2. **Double-suited.** Two cards of one suit and two of another: two flush chances. Only 13.5% of
   hands have this, so it is worth noticing.
3. **Connected cards.** Four cards within a five-rank window (J-T-9-8, or J-T-9-7) make many
   straights. This is called a [[Rundown]]. Three connected cards high up count for a little.
4. **Big pairs and big cards.** Aces first, then kings and queens, or four cards ten and higher.

And avoid:

- **Danglers.** One card that does nothing with the other three, like the 3 in {{Ks Qd Jc 3h}}. A
  [[Dangler]] is dead weight.
- **Three of a kind** in your hand. You can only use two of them.
- **Low straights.** 5-4-3-2 makes the bottom end of straights, the ones that lose to higher ones.

**pokey's points** (a teaching guide, not solver output). Add up:

| Feature | Points |
|---|---:|
| Suited ace | +1 |
| Double-suited | +1 |
| Four-card rundown (four ranks inside a five-rank window; the ace plays high or low) | +2 |
| Otherwise, three connected ranks (inside a five-rank window) with the lowest an 8 or higher | +1 |
| Pair of aces | +2 |
| Otherwise, a pair of kings or queens | +1 |
| Four cards ten or higher | +1 |
| Three of a kind | −2 |

Then raise (pot-sized) when it is folded to you with:

| Seat | Raise with | Share of hands |
|---|---|---:|
| UTG, HJ | 2 or more points | 15.2% |
| CO, SB | 2 or more points, or 1 point if it is a suited ace | 23.8% |
| BTN | 1 or more points | 45.1% |

Against a raise, continue with 2 or more points in position and 3 or more out of position. Fold
everything else, and be happy to. Folding is how you wait for hands that make the nuts.

:::math Close equities, exact
Every board counted (1,086,008 boards each): {{As Ah 7c 2d}} vs {{Kd Kc Qd Jc}} is
**44373/77572 = 57.20%**; vs {{Kd Qc Jd Tc}} **10106/19393 = 52.11%**; {{As Ah Ks Kh}} vs
{{Jd Tc 9d 8c}} **668445/1086008 = 61.55%**. Compare Hold'em {{As Ah}} vs {{Ks Kh}}, 82.64%.

Against one random hand (simulated, 2,000,000 deals each): AAKK double-suited ≈ 70.6%, AA with rags
≈ 61.2% to 61.6%, KQJT double-suited ≈ 59.2%.

Suit patterns, exact, of all 270,725 four-card hands: double-suited 36,504 (13.48%), one suit twice
and two singles 158,184 (58.43%), rainbow 28,561 (10.55%), three of one suit 44,616 (16.48%), four of
one suit 2,860 (1.06%).

The share of hands each rule raises, counted over all 270,725 hands: 41,270 (15.24%) at 2 or more
points; 64,414 (23.79%) at 2 or more, or 1 with a suited ace; 122,221 (45.15%) at 1 or more.
:::

```scene
id: l23-s1
version: 1
title: "Play it or fold it: under the gun"
game: plo4
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: tag}
  - {seat: 2, kind: bot, style: lag}
  - {seat: 3, kind: bot, style: station}
  - {seat: 4, kind: bot, style: rock}
  - {seat: 5, kind: bot, style: tag}
button: 3
adviceMode: before
steps:
  - id: h1
    text: "UTG with {{Kd Qc Jd 3h}}. Count the good things."
    hint: "Three connected high cards (1 point) and a dangling 3. One point is not enough from UTG. Fold."
    deals: [{hole: {0: [Kd, Qc, Jd, 3h]}}]
    allowedActions: [fold, call, raise]
    expect: [{type: fold}]
    completeWhen: {action: {type: fold}}
```

```scene
id: l23-s2
version: 1
title: "Play it or fold it: a rundown"
game: plo4
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: tag}
  - {seat: 2, kind: bot, style: lag}
  - {seat: 3, kind: bot, style: station}
  - {seat: 4, kind: bot, style: rock}
  - {seat: 5, kind: bot, style: tag}
button: 3
adviceMode: before
steps:
  - id: h2
    text: "UTG again, with {{Jh Th 9s 8s}}."
    hint: "Double-suited (1) and a four-card rundown (2): 3 points. Raise the pot."
    deals: [{hole: {0: [Jh, Th, 9s, 8s]}}]
    allowedActions: [fold, call, raise]
    allowedSizes: [pot]
    expect: [{type: raise}]
    completeWhen: {action: {type: raise}}
  - id: h2-finish
    text: "Play it out."
    allowedActions: [fold, check, call, bet, raise]
    completeWhen: {street: complete}
```

```scene
id: l23-s3
version: 1
title: "The same hand is better on the button"
game: plo4
seats:
  - {seat: 0, kind: hero}
  - {seat: 1, kind: bot, style: tag}
  - {seat: 2, kind: bot, style: lag}
  - {seat: 3, kind: bot, style: rock}
  - {seat: 4, kind: bot, style: rock}
  - {seat: 5, kind: bot, style: rock}
button: 0
adviceMode: before
steps:
  - id: h3
    text: "You are on the button and it is folded to you, with {{As 8s 5d 2h}}. A suited ace is worth 1 point: not enough under the gun, but enough here."
    hint: "One point is the bar on the button. Raise the pot."
    deals: [{hole: {0: [As, 8s, 5d, 2h]}}]
    script: [{seat: 3, type: fold}, {seat: 4, type: fold}, {seat: 5, type: fold}]
    allowedActions: [fold, call, raise]
    allowedSizes: [pot]
    expect: [{type: raise}]
    completeWhen: {action: {type: raise}}
  - id: h3-finish
    text: "Play it out."
    allowedActions: [fold, check, call, bet, raise]
    completeWhen: {street: complete}
```

```chart
id: plo-hand-classes
```

```quiz
- q: Which hand is stronger in PLO?
  options: ["{{As Ah 7c 2d}}", "{{As Ah Ks Kh}}"]
  answer: 1
  explain: "AAKK double-suited has big pairs plus two nut-flush chances. AA with two rags is just one pair."
- q: Roughly how often does AA-7-2 (rainbow) beat K-K-Q-J double-suited?
  options: ["82%", "70%", "57%", "45%"]
  answer: 2
  explain: "57.2%, counted exactly over every board. In Hold'em, aces against kings are about 82%."
- q: What's a dangler?
  options: ["A suited ace", "A card that doesn't connect or suit with the other three", "A pair in your hand", "The fourth board card"]
  answer: 1
  explain: "Like the 3 in K-Q-J-3: it adds almost nothing to the hand."
- q: How many points does {{Jh Th 9s 8s}} score?
  options: ["1", "2", "3", "4"]
  answer: 2
  explain: "Double-suited is 1 and the four-card rundown is 2. Nothing else applies."
```

:::practise
- [Flashcards: PLO open or fold](/practice/cards/open-fold-plo)
- [Chart: PLO hand classes](/practice/charts/plo-hand-classes)
:::

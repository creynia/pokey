---
id: plo5-strategy
title: "Five-card PLO strategy"
chapter: plo5
summary: "Play hands where all five cards work together, chase only nut draws, and expect bigger swings."
minutes: 7
game: plo5
sources: [hwang-plo]
---

Everything from the PLO chapter applies, turned up a notch.[^1]

**Starting hands.** Use the same points as in lesson 23, with two small changes. "Double-suited"
means at least two suits that each have two or more of your cards (so 3 + 2 counts), and a
four-card rundown means any four of your five cards. Every hand has more of these features, so the
bar goes up by one point:

| Seat | Raise with | Share of hands |
|---|---|---:|
| UTG, HJ | 3 or more points | 18.1% |
| CO, SB | 3 or more points, or 2 if it is a suited ace | 27.1% |
| BTN | 2 or more points | 42.7% |

The thing to look for is a hand where **every card works**. {{Ah Kh Qs Js Ts}} is ideal: a suited
ace, two suits, five connected high cards (5 points). {{Ac Ad 9s 5h 2c}} scrapes in with 3 points
(a suited ace and the aces), but the guide cannot see that the 9, 5 and 2 do nothing for it: it is
mostly one pair.

**After the flop.** Nut draws are common, and so are the people holding them. A non-nut draw is
worse here than in four-card PLO, because with 100 hand combinations each, an opponent is more
often already holding, or drawing to, the better version of your draw. Prefer:

- sets with a redraw (a pair on the board you could fill up on),
- nut straights with a flush draw,
- nut flush draws with extra straight outs.

**Variance.** Pots are big and equities are close, so expect bigger swings than in four-card PLO and
much bigger than in Hold'em. Lesson 33 puts numbers on that.

:::math Where the shares come from
Counted over all 2,598,960 five-card hands with the points from lesson 23: 471,284 hands (18.13%)
score 3 or more; 703,452 (27.07%) score 3 or more, or 2 or more with a suited ace; 1,108,960
(42.67%) score 2 or more.

Check on the examples: {{Ah Kh Qs Js Ts}}: suited ace 1, double-suited (hearts 2, spades 3) 1,
rundown 2, four cards ten or higher 1 = **5**. {{Ac Ad 9s 5h 2c}}: suited ace 1, pair of aces 2 =
**3**. {{Kd Qd Jc Th 4s}}: rundown 2, four cards ten or higher 1 = **3**.
:::

```scene
id: l27-s1
version: 1
title: "All five cards working"
game: plo5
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
  - id: h1
    text: "Folded to you in the cutoff with {{Ah Kh Qs Js Ts}}."
    hint: "Suited ace, double-suited, a five-card rundown and four big cards: 5 points. Raise the pot."
    deals: [{hole: {0: [Ah, Kh, Qs, Js, Ts]}}]
    script: [{seat: 4, type: fold}, {seat: 5, type: fold}]
    allowedActions: [fold, call, raise]
    allowedSizes: [pot]
    expect: [{type: raise}]
    completeWhen: {action: {type: raise}}
  - id: finish
    text: "Play it out."
    allowedActions: [fold, check, call, bet, raise]
    completeWhen: {street: complete}
```

```quiz
- q: Which PLO5 hand is better to open from UTG?
  options: ["{{Ac Ad 9s 5h 2c}}", "{{Ah Kh Qs Js Ts}}"]
  answer: 1
  explain: "Every card works: a suited ace, a second suit, five big connected cards. A-A with three unrelated cards is mostly one pair."
- q: Why are non-nut draws worse in PLO5 than in PLO4?
  options: ["They aren't", "Opponents hold more combinations, so the nut draw is more often out there", "The pot is smaller", "You can use three cards"]
  answer: 1
  explain: "With 100 hand combinations each, someone is more often already holding the better draw."
- q: You are in the hijack, folded to you, with {{Kd Qd Jc Th 4s}}. What does the guide say?
  options: ["Fold: it has only 1 point", "Raise: 3 points is enough", "Limp", "Fold: the 4 is a dangler"]
  answer: 1
  explain: "The rundown (K-Q-J-T) is 2 points and four cards ten or higher is 1: 3 points, the bar for PLO5 from the hijack."
```

:::practise
- [Flashcards: PLO open or fold](/practice/cards/open-fold-plo)
- [Play a five-card PLO table](/play?game=plo5)
:::

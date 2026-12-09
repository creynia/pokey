---
id: preflop-matchups
title: "Classic matchups: coin flips and domination"
chapter: holdem-preflop
summary: "Pair vs two overs is a coin flip; aces beat kings about 4.8 to 1; a dominated hand is nearly 3 to 1 behind."
minutes: 6
game: nlhe
sources: [harrington-holdem]
---

When two hands are all-in before the flop, a handful of patterns cover most spots. Every figure below was counted exactly: all 1,712,304 possible boards, ties split.

| Matchup | Example | Favourite's equity |
|---|---|---|
| Big pair vs smaller pair | {{As Ah}} vs {{Ks Kh}} | 82.6% (about 4.8 to 1) |
| Pair vs two overcards, the classic "coin flip" | {{8h 8d}} vs {{As Kc}} | 55.6% for the pair |
| Small pair vs two overcards | {{2h 2c}} vs {{As Kd}} | 53.0% for the pair |
| Two overcards vs a smaller pair, suited | {{As Ks}} vs {{2h 2c}} | 50.1% for ace-king |
| Pair vs a hand that shares one of its cards | {{Kh Kd}} vs {{As Kc}} | 70.0% for the kings |
| **Domination**: same card, better kicker | {{As Kd}} vs {{Ah Qc}} | 74.0% |
| Big pair vs suited connectors | {{Qh Qd}} vs {{Js Ts}} | 81.1% |
| Two high cards vs two lower ones | {{As Kd}} vs {{Jh Th}} | 58.8% |
| Pair vs suited connectors | {{8h 8s}} vs {{Js Ts}} | 50.4% for the pair |

A "coin flip" is not exactly 50/50: the pair is a small favourite, from 53% (deuces) up to 57% (queens) against ace-king.

**Domination** is the trap behind "any ace is good". With {{Ah Qc}} against {{As Kd}}, when an ace comes you both pair it and the king still wins. Your hand has only about 26%, roughly 1 time in 4. The way to avoid it is the chart discipline of the last three lessons: do not play weak aces and kings, especially out of position.[^1]

Suits matter a little. Aces against kings is 82.6% when the kings' suits match the aces' (so a flush in those suits would belong to the aces) and 81.3% when they share no suit. Either way the aces are between 4.3 and 4.8 to 1 favourites, which is why people say "aces hold up about four times out of five".

Against one *random* hand, aces have **85.2%** equity, ace-king suited 67.0%, deuces just 50.3%, and the worst hand in poker, 3-2 offsuit, still has **32.3%**. Preflop, very few hands are big underdogs. That is why position and skill after the flop matter so much.

*Matchups, not charts: this lesson is for knowing what a call or shove is worth. It uses no opponent model at all.*

:::math Exact, all 1,712,304 boards
Each line is an exhaustive count of all C(48,5) = 1,712,304 boards (ties split):

* {{As Ah}} vs {{Ks Kh}}: 707,495 / 856,152 = 82.64%. Odds: 82.64 / 17.36 = 4.76 to 1.
* {{Ah Ad}} vs {{Ks Kc}}: 29,603 / 36,432 = 81.26%.
* {{8h 8d}} vs {{As Kc}}: 6,895 / 12,408 = 55.57%.
* {{2h 2c}} vs {{As Kd}}: 1 − 201,023/428,076 = 53.04%.
* {{As Kd}} vs {{Ah Qc}}: 1,267,381 / 1,712,304 = 74.02%, so the queens-and-ace hand has 25.98%.
* {{Kh Kd}} vs {{As Kc}}: 299,687 / 428,076 = 70.01%.

Against one random hand (every opponent hand and every board): AA 85.20%, AKs 67.04%, 22 50.33%, 32o 32.30%.
:::

```chart
id: matchups-nlhe
```

```quiz
- q: "{{Qh Qc}} all-in against {{As Kd}}. Who is the favourite?"
  options: ["AK, about 57%", "QQ, about 57%", "Exactly 50/50", "QQ, about 80%"]
  answer: 1
  explain: "Pair vs two overcards is the classic coin flip, slightly in favour of the pair: 57.2% for QQ here."
  hand: { hole: Qh Qc }
- q: "{{As Kd}} vs {{Ah Qc}}: how often does the queen hand win (roughly)?"
  options: ["1 in 2", "1 in 3", "1 in 4", "1 in 10"]
  answer: 2
  explain: "It is dominated: 26.0%. When an ace comes, the king still plays and has the better kicker."
  hand: { hole: Ah Qc }
- q: How much equity does the worst hand, 3-2 offsuit, have against one random hand?
  options: ["About 5%", "About 15%", "About 32%", "About 45%"]
  answer: 2
  explain: "32.3%. Preflop equities are closer than they feel."
  hand: { hole: 3h 2c }
- q: "{{As Ah}} vs {{Ks Kh}}, all-in before the flop. About what odds are the aces?"
  options: ["2 to 1", "3 to 1", "About 4.8 to 1", "10 to 1"]
  answer: 2
  explain: "82.6% to 17.4% is about 4.8 to 1. Roughly one time in six, the kings win."
```

:::practise
- [Chart: classic matchups](/practice/charts/matchups-nlhe)
- [Chart: equity of all 169 hands](/practice/charts/equity-169)
- [Flashcards: matchups](/practice/cards/matchups)
:::

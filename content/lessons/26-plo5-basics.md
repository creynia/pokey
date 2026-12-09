---
id: plo5-basics
title: "Five-card PLO: what changes"
chapter: plo5
summary: "Still exactly two. A fifth card means 100 hand combinations, more nuts, and even closer equities."
minutes: 6
game: plo5
sources: [hwang-plo]
---

Five-card PLO (PLO5) is Omaha with five hole cards. **The rule doesn't
change**: exactly two from your hand and exactly three from the board. With five cards you now have
C(5,2) = 10 different pairs of hole cards, so you can build **100** five-card hands instead of
60.[^1]

Here is what that does to the game:

- **Hands get stronger.** A straight or better is the final hand about **35%** of the time, against
  about 25% in four-card PLO. Two pair is worth even less than before.
- **Pairs are everywhere.** About 49% of five-card hands contain a pair, and about 4.2% hold two or
  more aces.
- **The nuts are easier to make**, so second-best hands lose even more often.
- **Equities are even closer.** {{As Ah 7c 4d 2s}} against {{Kd Kc Qd Jc Th}} is only **51.8%**.

Here is a reminder of what "exactly two" means with five cards. You hold {{Ah Kh Qh Jd 4c}} on
{{Th 9h 2h 7s 3c}}. Three of your cards are hearts, but you may use only two of them, so your hand
is the ace-high flush A-K-T-9-2. The third heart does nothing extra.

The fifth card should help the other four: a second suit, a connector, a high card. Five cards that
pull in different directions are still a fold. The next lesson turns this into a starting guide.

:::math PLO5 numbers
There are C(52,5) = 2,598,960 five-card hands. At least one pair: 1 − C(13,5) × 4⁵ / 2,598,960 =
2053/4165 = **49.29%**. At least two aces: 2257/54145 = **4.17%**.

Final hands for one player (counted exactly over all C(52,5) × C(47,5) = 3,986,646,103,440 deals):

| Final hand | Share |
|---|---:|
| Straight flush | 0.15% |
| Four of a kind | 0.72% |
| Full house | 9.56% |
| Flush | 9.60% |
| Straight | 15.25% |
| Three of a kind | 9.66% |
| Two pair | 37.61% |
| One pair | 16.67% |
| High card | 0.78% |

A straight or better (the first five rows) is 8372184853/23730036330 = **35.28%**. In four-card PLO
it is 24.93%.

Head to head, every board counted (850,668 boards each): {{As Ah 7c 4d 2s}} against
{{Kd Kc Qd Jc Th}} is 146827/283556 = **51.78%**; {{As Ah Ks Qh 9c}} against {{Jd Td 9h 8c 7c}} is
312477/567112 = **55.10%**.
:::

```quiz
- q: In five-card PLO, how many hole cards must you use?
  options: ["Any number", "Exactly two", "Exactly three", "At least two"]
  answer: 1
  explain: "The Omaha rule doesn't change: exactly two from your hand and three from the board."
- q: How many five-card hands does each player make in PLO5?
  options: ["60", "100", "126", "252"]
  answer: 1
  explain: "C(5,2) = 10 pairs of hole cards, times 10 sets of three board cards."
- q: Compared with four-card PLO, made hands at showdown in PLO5 are...
  options: ["Weaker", "About the same", "Stronger", "Always flushes"]
  answer: 2
  explain: "More combinations: a straight or better about 35% of the time against about 25%."
- q: What's your best hand?
  hand: { game: plo5, hole: Ah Kh Qh Jd 4c, board: Th 9h 2h 7s 3c }
  options: ["Ace-high flush", "Straight", "Pair of aces", "Straight flush"]
  answer: 0
  explain: "You use exactly two hearts from your hand (A-K) and three from the board: A-K-T-9-2. The third heart adds nothing."
```

:::practise
- [Flashcards: which PLO5 hand wins?](/practice/cards/winner-plo5)
- [Chart: PLO hand classes](/practice/charts/plo-hand-classes)
:::

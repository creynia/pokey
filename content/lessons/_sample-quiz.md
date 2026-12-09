---
id: sample-quiz
title: Quiz with a hand (sample)
chapter: sample-chapter
summary: Placeholder lesson with a drawn hand and quizzes for two games.
minutes: 2
sources: [sample-source]
---

Quizzes can draw the hand above the question.[^1]

```quiz
- id: sample-quiz-pair
  q: What do you have on this flop?
  hand: { game: nlhe, hole: Ah 5c, board: Ad 9s 2c }
  options: ["A pair of aces", "Two pair", "Nothing"]
  answer: 0
  explain: "Your {{Ah}} matches the {{Ad}} on the board."
- id: sample-quiz-omaha
  q: In Omaha you must use exactly two hole cards. Which is the best hand here?
  hand: { game: plo4, hole: As Ks 7d 2c, board: Qs Js 9h }
  options: ["A flush draw", "Already a straight", "Nothing"]
  answer: 0
  explain: "{{As Ks}} with two spades on the board is a flush draw."
- q: Which is stronger?
  options: ["{{9s 9d}}", "{{As 2d}}"]
  answer: 0
  explain: "A pair beats ace high."
```

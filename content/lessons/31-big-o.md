---
id: big-o
title: "Big O: five-card Hi-Lo"
chapter: hilo
summary: "Five cards, Hi-Lo, exactly two. Lows are more common, so you need the nut low."
minutes: 5
game: plo5-8
sources: [zee-hilo]
---

[[Big O]] is five-card Omaha Hi-Lo: five hole cards, pot-limit betting, an eight-or-better low, and
**exactly two** hole cards for each half. Everything in lessons 28 to 30 still applies, and so does
the five-card idea from lesson 26: you can pick any two of your five cards for the high and any two
for the low.[^1]

What changes:

- **More lows.** A random five-card hand makes a qualifying low **43%** of the time, against 35% with
  four cards. When the board allows a low in a multiway pot, somebody almost always has one.
- **More ties.** Many more players hold an ace and a deuce: one hand in ten in Big O, against about
  one in sixteen in four-card Hi-Lo. Nut lows get quartered a lot, so A-2 is worth much less on its
  own. **A-2-3 is worth much more than A-2**: it makes a low 51.5% of the time, against 38.2% for A-2
  with three high cards.
- **Second-best lows lose.** Play for the nut low together with a high hand that can win, and fold
  lows like 7-6 or 8-x. A low that is not the nut is mostly a way to lose half a pot slowly.

The high half also gets harder: five-card hands make bigger hands (lesson 26), so a hand that wins
the high half in four-card Hi-Lo is often second best here.

:::math Big O lows (exact)
A random five-card hand makes a qualifying low on 5106015296/11865018165 = **43.03%** of deals
(four-card: 20881856/59984925 = 34.81%). A-2 with three high cards: 586304/1533939 = **38.22%**.
A-2-3 with two high cards: 71864/139449 = **51.53%**.

A hand holding at least one ace and at least one deuce: 1 − 2 × C(48,5)/C(52,5) + C(44,5)/C(52,5) =
6509/64974 = **10.02%**. With four cards: 1332/20825 = **6.40%**.
:::

```quiz
- q: How many hole cards do you use for the low in Big O?
  options: ["Any number", "Exactly two", "Three", "All five"]
  answer: 1
  explain: "Same rule as every Omaha game: exactly two."
- q: Compared with four-card Hi-Lo, lows in Big O are...
  options: ["Rarer", "About the same", "More common, so second-best lows lose more", "Impossible"]
  answer: 2
  explain: "43% of hands against 35%: play for the nut low."
- q: Which Big O hand makes a low more often?
  options: ["A-2 with three high cards", "A-2-3 with two high cards"]
  answer: 1
  explain: "51.5% against 38.2%. The third low card is a spare in case an ace or a deuce comes on the board."
```

:::practise
- [Play a Big O table](/play?game=plo5-8)
- [Flashcards: does a low qualify?](/practice/cards/low-qualify)
:::

---
id: welcome
title: "Welcome: poker is played against people"
chapter: basics
summary: "You play against the other players, not the house. Skill decides who wins over time."
minutes: 4
---

Most casino games are you against the house, and the house edge is built into the rules. **Poker
is different.** You play against the other people at the table, and the chips you win come from
them. The card room doesn't care who wins: it takes a small cut of each pot, called the **rake**.

That changes everything about how to learn it. There is no "basic strategy" that beats a fixed
edge. Instead, the money flows from players who make more mistakes to players who make fewer. Your
goal in this course is to make fewer mistakes than the people you play against, and enough fewer to
pay the rake.

You'll learn four games that share one engine:

- **No-Limit Texas Hold'em (NLHE)**: two private cards each, five shared cards. The most played
  poker game in the world.
- **Pot-Limit Omaha (PLO)**: four private cards, and you must use **exactly two**. Bigger hands,
  bigger swings.
- **Five-card PLO (PLO5)**: the same with five cards.
- **Omaha Hi-Lo**: the pot is split between the best high hand and the best low hand.

How the app helps:

- **Learn**: short lessons like this one. Open **Show the math** boxes when you're curious; you can
  skip them and still follow every lesson.
- **Practice**: reference charts (hand frequencies, outs, pot odds, starting hands) and flashcard
  drills that come back just before you'd forget them.
- **Play**: a six-seat table against bots with different styles. Before you act, it can show your
  chances, the price you're getting and a verdict on your choice.

:::tip
pokey uses play money only. It's for learning: no real-money gambling, ever. If gambling stops being
fun, stop, and talk to someone.
:::

Below is a short hand to watch. You're on the **button**, the best seat at the table.

```scene
id: l01-s1
version: 1
title: "Watch a hand"
game: nlhe
seats:
  - { seat: 0, kind: hero }
  - { seat: 1, kind: bot, style: rock }
  - { seat: 2, kind: bot, style: station }
  - { seat: 3, kind: bot, style: rock }
  - { seat: 4, kind: bot, style: rock }
  - { seat: 5, kind: bot, style: tag }
button: 0
adviceMode: never
steps:
  - id: deal
    text: "You're on the **button** with {{Ah Kd}}. The players before you are folding. Tap **Next** when it's your turn."
    deals: [{ hole: { 0: [Ah, Kd], 5: [9c, 8c], 2: [Qs, 6h] }, board: [Kh, 7s, 2d, Jc, 4h] }]
    script: [{ seat: 3, type: fold }, { seat: 4, type: fold }, { seat: 5, type: fold }]
    allowedActions: []
    completeWhen: { acknowledged: true }
    advance: button
  - id: raise
    text: "Ace-king is a strong start. **Raise**: $2.50 is the usual size, and anything from $2 to $3 counts. (Pick a size chip or drag the slider first, then tap **Raise**; the default is $2.)"
    allowedActions: [raise]
    expect: [{ type: raise, minTo: 200, maxTo: 300 }]
    completeWhen: { action: { type: raise } }
  - id: finish
    text: "The small blind folded and the big blind called. Play the hand out: **bet** or **check** when it's your turn, and **call** or **fold** if someone bets."
    script: [{ seat: 1, type: fold }, { seat: 2, type: call }]
    allowedActions: [check, bet, call, raise, fold]
    completeWhen: { street: complete }
  - id: wrap
    text: "Pots are won two ways: the best hand at showdown, or everyone else folding. Either way, the chips you win come from the other players. (Real card rooms also take a small rake: lesson 33.)"
    allowedActions: []
    completeWhen: { acknowledged: true }
    advance: button
```

```quiz
- q: Who do you play against in poker?
  options: ["The house", "The other players", "The dealer", "A paytable"]
  answer: 1
  explain: "The chips you win come from the other players. The card room takes the rake."
- q: How does a card room make money from a poker game?
  options: ["A house edge on every bet", "The rake: a small cut of each pot", "It wins the hands nobody claims", "It doesn't"]
  answer: 1
  explain: "The rake. It is why you need to be better than your opponents by enough to pay it."
- q: In Omaha, how many of your private cards must you use?
  options: ["Any number", "At least one", "Exactly two", "All four"]
  answer: 2
  explain: "Exactly two from your hand and exactly three from the board."
```

:::practise
- [Browse the charts](/practice/charts)
- [Try the flashcards](/practice/cards)
:::

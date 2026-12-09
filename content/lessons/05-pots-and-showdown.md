---
id: pots-and-showdown
title: "Showdown, split pots and side pots"
chapter: basics
summary: "Who shows first, when the pot splits, and what happens when someone is all-in."
minutes: 6
game: nlhe
sources: [roberts-rules]
---

If two or more players are left after the river betting, there's a [[showdown]]. The last player who
bet or raised on the river shows first; if everyone checked, the first player left of the button
shows first. Others may then show or **muck** (throw away) a losing hand.[^1]

**The cards speak**: the best hand wins even if its owner misreads it. In pokey the table always
names each hand.

**Ties split the pot.** Suits never break ties. If the five best cards are the same rank, the pot is
shared. If a pot can't split evenly, the odd chip goes to the first tied player left of the button.

**Side pots.** You can never lose more than you have on the table, and you can only win from each
opponent what you put in against them. Suppose you have $20 and go all-in, and two players with $100
each call. The **main pot** is $60 ($20 from each of three); you can win only that. If those two keep
betting, their extra chips go into a [[side-pot|side pot]] that only they can win.

**Rake.** In a real card room the house takes its cut from the pot before it's paid out. pokey's
table takes no rake, so you see the pure game; lesson 33 shows what a real rake costs.

:::math A side pot in cents
You: 2,000 all-in. A and B: 10,000 each, both call 2,000 and then bet 3,000 more each on later streets.
Main pot = 3 × 2,000 = **6,000** (you, A, B). Side pot = 2 × 3,000 = **6,000** (A and B only).
If you have the best hand you win 6,000; the side pot goes to the better of A and B.
:::

```scene
id: l05-s1
version: 1
title: "A split pot"
game: nlhe
seats:
  - { seat: 0, kind: hero }
  - { seat: 4, kind: bot, style: station }
  - { seat: 5, kind: bot, style: rock }
button: 4
adviceMode: never
steps:
  - id: check
    text: "The button limped and you're in the big blind with {{9c 4d}}. The board will be {{Ah Kh Qh Jh Th}}. **Check** all the way."
    deals: [{ hole: { 0: [9c, 4d], 4: [8s, 7s] }, board: [Ah, Kh, Qh, Jh, Th] }]
    script: [{ seat: 4, type: call }, { seat: 5, type: fold }, { seat: 4, type: check }, { seat: 4, type: check }, { seat: 4, type: check }]
    allowedActions: [check, call, fold]
    completeWhen: { street: complete }
  - id: wrap
    text: "A royal flush on the board is everyone's best hand, so the pot is split. (About 1 five-card board in 649,740 does this.)"
    allowedActions: []
    completeWhen: { acknowledged: true }
    advance: button
```

```quiz
- q: Everyone checks the river. Who shows first?
  options: ["The button", "The first player left of the button", "The player with the best hand", "Whoever wants"]
  answer: 1
  explain: "With no river bet, the first active player to the left of the button shows first."
- q: You go all-in for $20; two players call with $100 each. What's the most you can win?
  options: ["$20", "$40", "$60", "Everything in the middle"]
  answer: 2
  explain: "$20 from each of three players: the $60 main pot. Bets above $20 go to a side pot."
- q: Two players hold {{As Kd}} and {{Ac Kh}} on {{Qs Jh 7c 4d 2s}}. Who wins?
  options: ["The ace of spades", "The king of hearts", "They split the pot", "The one who bet last"]
  answer: 2
  explain: "Same five cards by rank (A-K-Q-J-7). Suits never break ties."
```

:::practise
- [Rank the hands](/practice/cards/rank-hands)
:::

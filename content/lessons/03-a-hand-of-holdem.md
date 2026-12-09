---
id: a-hand-of-holdem
title: "One hand of Hold'em, start to finish"
chapter: basics
summary: "Four betting rounds, five actions, one pot."
minutes: 7
game: nlhe
---

Every player gets **two cards** face down: your [[hole-cards|hole cards]]. Then there are up to four rounds of
betting, with shared **community cards** (the [[board]]) dealt between them:

1. **Preflop**: after the hole cards.
2. **Flop**: three board cards, then a round of betting.
3. **Turn**: a fourth card, then betting.
4. **River**: a fifth card, then the last round.

At the end, players still in the hand show down, and the best five-card hand from each player's two
cards plus the five on the board wins the **pot**.

On your turn you have up to five choices:

- **Fold**: give up the hand. You lose what you've put in, and nothing more.
- **Check**: pass without betting. Only possible if nobody has bet this round.
- **Bet**: put chips in when nobody has yet.
- **Call**: match the current bet.
- **Raise**: increase the current bet; others must call the new amount, raise again or fold.

A round ends when everyone still in has put in the same amount (or is all-in) and everyone has had
a chance to act. If everyone but one player folds, that player wins the pot immediately, with no
showdown and without showing their cards. **Most pots are won that way.**

Try a full hand. You're in the cutoff with a strong pair.

```scene
id: l03-s1
version: 1
title: "Play a full hand"
game: nlhe
seats:
  - { seat: 0, kind: hero }
  - { seat: 1, kind: bot, style: tag }
  - { seat: 2, kind: bot, style: rock }
  - { seat: 3, kind: bot, style: station }
  - { seat: 4, kind: bot, style: rock }
  - { seat: 5, kind: bot, style: rock }
button: 1
adviceMode: never
steps:
  - id: preflop
    text: "Everyone before you folded. With {{Qs Qd}}, **raise**: $2.50 is the usual size, and anything from $2 to $3 counts. (Pick a size chip or drag the slider first, then tap **Raise**; the default is $2.)"
    deals: [{ hole: { 0: [Qs, Qd], 3: [Jh, 9h] }, board: [Qh, 8c, 3s, 2d, Kc] }]
    script: [{ seat: 4, type: fold }, { seat: 5, type: fold }]
    allowedActions: [raise]
    expect: [{ type: raise, minTo: 200, maxTo: 300 }]
    completeWhen: { action: { type: raise } }
  - id: flop
    text: "The button and small blind fold; the big blind calls. The flop gives you three queens, and the big blind checks. **Bet** half the pot: pick the **½** chip first (it shows the amount), then tap **Bet**."
    script: [{ seat: 1, type: fold }, { seat: 2, type: fold }, { seat: 3, type: call }, { seat: 3, type: check }]
    allowedActions: [bet]
    allowedSizes: [half]
    expect: [{ type: bet, size: half }]
    completeWhen: { action: { type: bet } }
  - id: finish
    text: "The big blind calls. Play the turn and river however you like."
    script: [{ seat: 3, type: call }]
    allowedActions: [check, bet, call, raise, fold]
    completeWhen: { street: complete }
  - id: wrap
    text: "Four rounds: preflop, flop, turn, river. Each one ended when the bets were equal."
    allowedActions: []
    completeWhen: { acknowledged: true }
    advance: button
```

```quiz
- q: How many community cards are on the board by the river?
  options: ["3", "4", "5", "7"]
  answer: 2
  explain: "Three on the flop, one on the turn, one on the river."
- q: Someone has bet. Which action is NOT available to you?
  options: ["Call", "Raise", "Check", "Fold"]
  answer: 2
  explain: "You can only check when nobody has bet in this round."
- q: Everyone folds to your bet on the turn. What happens?
  options: ["The river is dealt anyway", "You win the pot without showing", "You must show your cards", "The pot is split"]
  answer: 1
  explain: "The last player left wins at once. You never have to show a hand that wasn't called."
```

:::practise
- [See hand rankings](/learn/hand-rankings)
:::

---
id: plo-postflop
title: "PLO after the flop: play the nuts"
chapter: plo
summary: "Bet the nuts and nut draws. Be careful with second-best hands and non-nut draws. Count the pot before you commit."
minutes: 9
game: plo4
sources: [hwang-plo]
---

In Hold'em, top pair is often good enough to win. In Omaha every player holds 60 combinations, so the
best hand at showdown is usually strong. The question to ask on every street is:
**is my hand the nuts, or is it drawing to the nuts?**[^1]

- **Nut hands and nut draws: bet and raise.** Top set, the nut straight, the nut flush draw, a big
  wrap (next lesson). These are the hands that win big pots.
- **Second-best hands: be careful.** The king-high flush, the low end of a straight, bottom set. They
  look strong and lose the biggest pots. Mostly call or check with them.
- **One pair and two pair: usually not enough** to put all your chips in on a wet board.

**Top set isn't always a favourite.** On {{9d 8s 2c}}, {{9s 9h 4c 3d}} has top set, but against
{{Js Td 7c 6h}}, which has 20 straight outs, it is the **underdog**: the set wins only **45.6%**.
Sets are strong against other made hands and weak against huge draws.

**Pot-limit sizing.** You can never bet more than the pot, so stacks go in over several streets. The
[[SPR]] (stack-to-pot ratio) is your stack divided by the pot on the flop. As a rule of thumb: with a
low SPR (under about 3), top set or top two pair is a hand to get all in with. With a high SPR
(over about 10), you want the nuts or a nut draw before you commit. These are guides, not laws.

For example, you open to 3.5 bb, the small blind folds and the big blind calls: the pot is 7.5 bb
and each player has 96.5 bb behind, an SPR of about 12.9, so one pair is nowhere near enough to go
broke with. If instead the
pot was raised and re-raised before the flop, the SPR can drop to about 3.5, and a set is a fine
hand to stack off with.

**Blockers.** If you hold the {{As}} on a board with three spades, nobody else can hold the nut
flush. A [[Blocker]] like that makes your opponent's strongest hands less likely, which matters when
you are deciding whether to bluff or call.

:::math Top set against a wrap, counted
{{9s 9h 4c 3d}} against {{Js Td 7c 6h}} on {{9d 8s 2c}}: 11 cards are visible, so 41 are unseen, and
there are C(41,2) = 820 turn-and-river pairs. The set wins 374 of them and the wrap wins 446, with
no ties: set **374/820 = 187/410 = 45.61%**, wrap **223/410 = 54.39%**.

SPR examples (blinds 0.5/1, stacks 100): button opens to 3.5, big blind calls (small blind folded):
pot 3.5 + 3.5 + 0.5 = 7.5, stacks 96.5, SPR = 96.5/7.5 = **12.87**. A pot-sized re-raise to 12 that is
called: pot 12 + 12 + 0.5 + 1 = 25.5, stacks 88, SPR = 88/25.5 = **3.45**.
:::

```scene
id: l24-s1
version: 1
title: "Second-best flush"
game: plo4
seats:
  - {seat: 0, kind: hero}
  - {seat: 4, kind: bot, style: tag}
  - {seat: 5, kind: bot, style: rock}
button: 4
adviceMode: never
prelude:
  - {seat: 4, type: raise, to: 350}
  - {seat: 5, type: fold}
  - {seat: 0, type: call}
  - {seat: 0, type: check}
  - {seat: 4, type: bet, to: 500}
  - {seat: 0, type: call}
  - {seat: 0, type: bet, to: 1200}
steps:
  - id: turn
    text: "Turn. You have a king-high flush: {{Ks Qs 8d 7c}} on {{Js 6s 2h 3s}}. You bet $12 and the button raises the pot to $53.50. It costs $41.50 to call into $83, so you need to win about a third of the time. Decide."
    hint: "Only the ace-high flush beats you, and a pot-sized raise onto a three-spade board is a strong story. Fold."
    deals: [{hole: {0: [Ks, Qs, 8d, 7c], 4: [As, 5s, 5d, 4h]}, board: [Js, 6s, 2h, 3s]}]
    script: [{seat: 4, type: raise, to: 5350}]
    allowedActions: [fold, call, raise]
    expect: [{type: fold}]
    completeWhen: {action: {type: fold}}
  - id: wrap
    text: "The button held {{As 5s}}: the ace-high flush, the one hand that beats yours. A king-high flush is a second-best hand."
    allowedActions: []
    completeWhen: {acknowledged: true}
    advance: button
```

```quiz
- q: On a three-spade board you hold the {{Ks}} and {{Qs}}. What's your flush?
  options: ["The nuts", "Second-best: the ace-high flush beats it", "Third-best", "Not a flush"]
  answer: 1
  explain: "K-Q of spades makes a king-high flush. Any player holding the ace of spades and another spade beats it."
- q: Top set against a 20-out wrap on the flop. Who's the favourite?
  options: ["Top set, about 80%", "Top set, about 55%", "The wrap, about 54%", "Even"]
  answer: 2
  explain: "{{9s 9h 4c 3d}} against {{Js Td 7c 6h}} on {{9d 8s 2c}}: the wrap wins 54.4% of run-outs and the set 45.6%."
- q: What does a low stack-to-pot ratio (SPR) mean?
  options: ["You must fold", "Strong but not-nut hands like top set can get all in", "You need the nuts", "The pot is small"]
  answer: 1
  explain: "With little behind relative to the pot, a set or top two pair is worth committing."
- q: The board is {{Ks 7s 2s}} and you hold {{As 9d 8c 3h}}. What does your {{As}} do for you?
  hand: { game: plo4, hole: As 9d 8c 3h, board: Ks 7s 2s }
  options: ["It makes a flush", "It blocks the nut flush: nobody else can hold it", "Nothing at all", "It makes your hand worse"]
  answer: 1
  explain: "You need two spades for a flush, so you don't have one. But holding the ace means no opponent has the nut flush."
```

:::practise
- [Flashcards: what's the nut hand?](/practice/cards/nuts-plo)
- [Play a pot-limit Omaha table](/play?game=plo4)
:::

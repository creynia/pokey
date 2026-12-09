---
id: hilo-starting-hands
title: "Hi-Lo starting hands"
chapter: hilo
summary: "Play hands that can scoop: A-2 with protection or high cards, A-3, and big double-suited hands. Fold the middle."
minutes: 7
game: plo8
sources: [zee-hilo]
---

The best Hi-Lo hands can win **both ways**. In rough order of strength:[^1]

1. **A-2 plus more.** A-2 with a suited ace, a third low card (A-2-3, A-2-4) for protection, or two
   high cards such as {{As 2s Kd Kc}}. That hand wins **65.6%** of the pot against {{Qh Qd Jh Td}}.
2. **A-3 hands** that also have a suited ace or a third low card.
3. **Big double-suited hands.** Four cards ten or higher, like {{Kd Kc Qd Qc}}, scoop when no low is
   possible, which is about 40% of boards.

**Avoid the middle.** {{9d 8d 7c 6c}} looks great in PLO. In Hi-Lo it has no ace and no deuce, so it
can win the high half at best, and the lows it can make are weak ones that usually lose.
{{Ah 2h 3s Ks}} wins **58.5%** of the pot against it.

**A-2 isn't everything.** A-2 with two unrelated cards ends up with a low only **36.5%** of the time,
because it needs three *other* low cards on the board. A-2-3 does it 49.5% of the time and A-2-3-4
53.1%. A random hand gets there 34.8% of the time. The third low card matters because it keeps you
safe from counterfeits (lesson 29).

**A teaching guide** (simplified, not solver output). From early seats, play A-2 or A-3 hands that
also have a suited ace or a third low card, and big double-suited high hands. On the button, add any
A-2 or A-3 hand, and suited high hands. Fold hands without an ace whose low cards are 6, 7 or 8.
Raising before the flop matters less than in PLO, because hands run close, so seeing a flop cheaply
with a hand that can scoop is fine.

:::math Exact pot shares
Over all 1,086,008 boards, pot share including quarters: {{As 2s Kd Kc}} against {{Qh Qd Jh Td}} is
**203641/310288 = 65.63%**; {{Ah 2h 3s Ks}} against {{9d 8d 7c 6c}} is **2542513/4344032 = 58.53%**;
{{As 2s 3d Kc}} against {{Kh Kd Qh Qd}} is **14501/28208 = 51.41%**.

Making a low by the river (exact, counting every flop, turn and river): A-2 with two high cards
13028/35673 = 36.52%; A-2-3 with one high card 11777/23782 = 49.52%; A-2-3-4 18937/35673 = 53.08%;
a random hand 20881856/59984925 = 34.81%.

No low possible on the board at all: 441/1105 = 39.91% of five-card boards.

Against one random hand (simulated, 2,000,000 deals each): {{As 2s Kd Kc}} ≈ 64.9%, {{Ad 2d Qh Jh}}
≈ 60.4%, {{As 2s 3d Kc}} ≈ 60.1%, {{Ah 2h 3s 4s}} ≈ 57.3%.
:::

```chart
id: hilo-low-odds
```

```quiz
- q: Which is the best Hi-Lo starting hand?
  options: ["{{9d 8d 7c 6c}}", "{{As 2s Kd Kc}}", "{{Qh Jh Ts 9s}}", "{{Kd Kc 5h 4s}}"]
  answer: 1
  explain: "A-2 for the nut low, a suited ace and kings for the high: it can scoop."
- q: Why are middle cards like 9-8-7-6 weak in Hi-Lo?
  options: ["They can't make straights", "They can win at best the high half, and their lows are weak", "They're illegal", "They're fine"]
  answer: 1
  explain: "With no ace or deuce, the low half usually goes to someone else, so you are playing for half the pot at best."
- q: About how often does A-2 with two high cards make a low by the river?
  options: ["About 75%", "About 60%", "About 37%", "About 15%"]
  answer: 2
  explain: "36.5%. It needs three different low board cards other than an ace or a deuce."
- q: About how often is no low possible on the board at all?
  options: ["About 10%", "About 25%", "About 40%", "About 60%"]
  answer: 2
  explain: "A low needs three different ranks from A to 8 on the board. That is missing on 441 of every 1,105 boards, 39.9%."
```

:::practise
- [Chart: Hi-Lo low odds](/practice/charts/hilo-low-odds)
- [Flashcards: scoop, split or quarter?](/practice/cards/scoop-or-split)
:::

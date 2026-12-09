---
id: starting-odds
title: "How often things happen"
chapter: odds
summary: "Aces once every 221 hands, a set one flop in 8.5, a flush draw about one flop in 9."
minutes: 6
game: nlhe
---

Some numbers worth carrying in your head:

| What | How often |
|---|---|
| Dealt a pocket pair | 1 in 17 (5.9%) |
| Dealt two suited cards | 4 in 17 (23.5%) |
| Dealt pocket aces | 1 in 221 (0.45%) |
| Dealt AA, KK, QQ or AK | 1 in 39 (2.6%) |
| A pocket pair flops a set or better | 11.8% (about 1 in 8.5) |
| ... makes a set or better by the river | 19.2% |
| Two unpaired cards: the flop pairs at least one | 32.4% (about 1 in 3) |
| Two suited cards flop a flush | 0.84% (1 in 119) |
| ... flop a flush draw | 10.9% |
| ... make a flush by the river | 6.4% |
| Two connected cards like J-T flop a straight | 1.3% |

Two lessons hide in this table. First, **premium hands are rare**: at about 75 hands an hour online
you'll see aces once every three hours. If you only play great hands, everyone learns to fold when
you bet. Second, **most of the time you miss the flop**: two unpaired cards miss about two flops in
three. Good players win pots they don't have the best hand in, and lose small when they miss.

At a 6-max table, how often does **someone** hold aces? About 2.7% of hands. And when you hold
kings, an opponent has aces only 2.4% of the time: don't fold kings before the flop.

:::math Where these come from
There are C(52,2) = 1,326 two-card hands: 78 pairs, 312 suited, 936 offsuit. P(AA) = 6/1326 = 1/221.

Set or better on the flop with a pair: 2 cards of your rank remain among 50. P(the flop has none of
them) = C(48,3)/C(50,3) = 17,296/19,600, so P(at least one) = **144/1225 = 11.76%**. By the river:
1 − C(48,5)/C(50,5) = **47/245 = 19.18%**.

Flush draw: 11 of your suit remain among 50. Exactly two on the flop: C(11,2)·39/C(50,3) =
2,145/19,600 = **429/3920 = 10.94%**; three: C(11,3)/C(50,3) = **33/3920 = 0.84%**.

Someone at six seats has AA: 6 · (1/221) − 15 · (1/221)(1/1225) = **1467/54145 = 2.71%**
(inclusion–exclusion: two players can both have AA only using all four aces).

You hold KK: each opponent has AA with probability C(4,2)/C(50,2) = 6/1225; at least one of five:
5 · 6/1225 − 10 · (6/1225)(1/1128) = **563/23030 = 2.44%**.
:::

```chart
id: preflop-odds
```

```quiz
- q: How often are you dealt a pocket pair?
  options: ["1 in 6", "1 in 17", "1 in 52", "1 in 221"]
  answer: 1
  explain: "78 of the 1,326 two-card hands are pairs: 1 in 17."
- q: You hold a pocket pair. Roughly how often do you flop a set or better?
  options: ["1 in 3", "1 in 8.5", "1 in 20", "1 in 50"]
  answer: 1
  explain: "144/1225 = 11.8%, about 1 in 8.5."
- q: You hold two unpaired cards. About how often does the flop pair at least one of them?
  options: ["1 in 10", "1 in 3", "1 in 2", "2 in 3"]
  answer: 1
  explain: "227/700 = 32.4%. Two flops in three, you miss."
```

:::practise
- [Chart: how often you're dealt what](/practice/charts/preflop-odds)
- [Flashcards: odds to remember](/practice/cards/odds-facts)
:::

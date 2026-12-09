---
id: bankroll-and-rake
title: "Win rate, swings, bankroll and rake"
chapter: practical
summary: "Win rate is measured in big blinds per 100 hands. Short samples lie, swings are huge, and the rake is a real opponent."
minutes: 9
sources:
  - { title: "Risk of ruin under a normal (Brownian-motion) model of poker results", note: "The standard approximation used for bankroll planning. pokey's figures are computed from the formula in the math box, with stated teaching assumptions." }
---

Poker results are measured in **big blinds per 100 hands** ([[bb/100]]). A good online player might
win **5 bb/100**: at $0.50/$1 blinds that is $5 for every 100 hands.

**Swings are enormous.** A typical [[Standard deviation|standard deviation]] is about **100 bb/100**
in 6-max Hold'em and about **160 bb/100** in PLO. (Those are typical reported figures, used here as
teaching values, not measurements.) That means after **10,000 hands**, which is more than 100 hours
online, your measured win rate is only known to within about **±20 bb/100**, 95% of the time. A true
5 bb/100 winner can show anything from about −15 to +25 after 10,000 hands, and that range holds
95% of the time. After 100,000 hands the margin is
about ±6.[^1]

**Bankroll.** Keep enough buy-ins that a bad run cannot wipe you out. Under a standard model, a
5 bb/100 Hold'em winner with **30 buy-ins** (3,000 bb) has about a **5%** chance of going broke, and
with 20 buy-ins about 13.5%. PLO swings more: 40 buy-ins at the same win rate still carries about a
21% [[Risk of ruin|risk of ruin]]. A common guide is 30 or more buy-ins for Hold'em and 50 or more
for PLO. In pokey's Play tab the bankroll is real in the same way: it is fixed, it can run out, and
you rebuy by hand, which is exactly the situation a real player is in.

**Rake is a player at the table who never loses.** The [[Rake]] is the cut the house takes from
pots. pokey's simulator does not charge any, so your results there are only skill and luck. A real
game is different. Under pokey's example model:

- **Online**, $0.50/$1 6-max: about **5.5 bb/100**, or **$4.13 an hour** at 75 hands an hour.
- **Live**, $1/$2 nine-handed: about **25 bb/100**, or **$15 an hour** at 30 hands an hour, plus tips.

So a player who wins 5 bb/100 before rake is **a small loser after rake** online in this model. Choose
games with lower rake, play more hands in position, and do not call small pots you cannot win: the
rake comes out of every pot that sees a flop.

:::math The models
**Confidence interval.** After *N* hands the 95% margin on a measured win rate is
± 1.96 × σ / √(*N*/100). With σ = 100 and *N* = 10,000: ± 1.96 × 100 / 10 = **± 19.6 bb/100**.
*N* = 1,000: ± 62.0. *N* = 30,000: ± 11.3. *N* = 100,000: ± 6.2. With σ = 160: *N* = 10,000 gives
± 31.4 and *N* = 100,000 gives ± 9.9.

A true 5 bb/100 winner after 10,000 hands is expected to be at +500 bb, give or take 1.96 × 100 ×
√100 = 1,960 bb. So the 95% range is from −1,460 bb to +2,460 bb, which is −14.6 to +24.6 bb/100.

**Risk of ruin** (normal approximation, never refilling): exp(−2 × win rate × *B* / σ²), with the win
rate and σ in bb/100 and the bankroll *B* in bb. Win rate 5, σ = 100: *B* = 3,000 bb gives
exp(−3) = **4.98%**; *B* = 2,000 gives exp(−2) = **13.5%**; *B* = 4,000 gives 1.83%. Win rate 2,
σ = 100, *B* = 3,000: 30.1%. PLO, win rate 5, σ = 160: *B* = 4,000 gives **21.0%**; *B* = 6,000 gives
9.60%.

**Online rake model.** The site takes 5% of pots that see a flop, the average raked pot is $12, and
55% of hands see a flop: 0.05 × 1,200¢ × 0.55 = 33¢ per hand for the whole table. Your share of six is
5.5¢, which is **5.5 bb/100**. At 75 hands an hour that is 412.5¢, about **$4.13** an hour.

**Live rake model.** Average rake of 450¢ a hand among 9 players is 50¢ each, which is 0.25 of a
$2 big blind: **25 bb/100**. At 30 hands an hour: 1,500¢, **$15** an hour.

The σ values are typical reported figures; the rake inputs are teaching assumptions. Real games
differ, so check the real rake before you sit down.
:::

```chart
id: rake-cost
```

```quiz
- q: You've won 20 bb/100 over 5,000 hands of Hold'em. What can you conclude?
  options: ["You're a big winner", "Very little: the uncertainty is about ±28 bb/100", "You should move up in stakes", "You're unlucky"]
  answer: 1
  explain: "1.96 × 100 / √50 ≈ 27.7. Thousands of hands are a tiny sample."
- q: A 5 bb/100 winner before rake pays 5.5 bb/100 in rake. Result?
  options: ["Wins 10.5", "Wins 5", "Loses about 0.5 bb/100", "Breaks even exactly"]
  answer: 2
  explain: "5 minus 5.5 is −0.5 bb/100. The rake turned a winner into a small loser."
- q: Why does PLO need a bigger bankroll than Hold'em?
  options: ["Higher blinds", "Bigger swings (higher standard deviation)", "More players", "It doesn't"]
  answer: 1
  explain: "Close equities and big pots: a standard deviation around 160 bb/100 against about 100."
- q: Roughly how many buy-ins keep a 5 bb/100 Hold'em winner's risk of ruin near 5%?
  options: ["10", "20", "30", "100"]
  answer: 2
  explain: "30 buy-ins is 3,000 bb, and exp(−3) is 4.98%."
```

:::practise
- [Chart: what the rake costs](/practice/charts/rake-cost)
- [Chart: variance](/practice/charts/variance)
:::

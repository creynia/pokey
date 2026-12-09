# Chips (deferred ideas and open items)

Self-contained ideas nobody is building yet. Open an issue or PR and link it here when you start one.

## Table and simulator

- **auto-play (v1.1).** Multi-hand autopilot: the hero follows a chosen strategy (chart, pot-odds, or
  the advisor's best play) for N hands and reports the result and the cost of the mistakes. Needs a
  `simulate` worker job added to the frozen protocol by contract extension (decisions O5,
  simulator.md chunk F).
- **tournaments.** Blind levels, rising antes, bust-out and payout structures. v1 is cash game only.
- **rake setting.** An optional rake (percentage and cap per pot, 0 by default) so lessons on
  bankroll and rake can be played, not just calculated. v1 takes no rake, so pot arithmetic in
  scenes is exact (decisions U10).
- More stakes presets and a configurable buy-in.
- Straddles, run-it-twice and bomb pots.
- Seat the hero anywhere, and tables of 2 to 9 players.
- Sound effects beyond the card tick.

## Study

- A chart for equity versus a range the learner paints themselves.
- Flashcard decks written by lesson authors (the static deck format already exists).
- Share a hand: a link that replays one recorded hand.

## Infrastructure

- Port the service-worker precache fix (`new Request(u, { cache: 'reload' })`) to any sibling app
  that still lacks it.
- Money values should never wrap at the minus sign (integration applies `nowrap`).
- Re-add screenshot baselines (a visual job) once the screens settle; they were dropped at the fork.

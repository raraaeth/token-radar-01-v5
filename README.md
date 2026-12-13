# token-radar-01-v5

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/raraaeth/token-radar-01-v5/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/raraaeth/token-radar-01-v5/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar (edition v5, model radar-3) that prices every pre-token protocol in the snapshot off the market multiples of its own category's traded peers — median market-cap/TVL, shrunk toward the market median when a category has few peers — then adjusts for 7-day TVL growth and for how long the protocol has run with no token. What v5 adds is the evidence layer, on the first screen with no click: a verification strip that recomputes watchlist coverage (40/40), ranks, ordering and every row's decomposition in the page; the top protocol's value decomposed factor by factor (TVL × peer multiple × growth × maturity) with its shrinkage split, evidence grade and sensitivity pair (value at the market median vs at the raw category median); and its farm plan priced at three budgets with total cash (capital plus estimated gas) and duration. Every board row carries its peer evidence (multiple used, category median, peer count, grade) and its three farm budgets; wrapped, staked and bridged products of tokens that already trade are set aside unranked, and the traded protocols are shown apart as the peer evidence.

## Run it

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts --input /path/to/snapshot.json
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=ainur-irawan&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>

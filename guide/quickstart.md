---
title: Quickstart
description: Create a strategy in the dashboard and run a paper replay from a terminal.
order: 2
---

# Quickstart

Allow about five minutes for a first run once dependencies or containers are
ready. A cold build takes additional time.

```sh
git clone --depth 1 https://github.com/glitch-trading/glitch-core.git
cd glitch
```

## Dashboard

Use the [Compose deployment](operations/compose-deploy.md#deploy-through-a-private-https-proxy)
with an existing private HTTPS proxy and the **strategy-runner** service. The standalone feeds dashboard can display data.

1. Open **Strategies**, enter a name under **New strategy**, choose the **Hourly
   momentum** template, and click **Create strategy**. The builder opens on the
   new strategy.
2. Read the three-line source in **Code**, then go back to the strategy. The
   [first strategy](strategies/first-strategy.md) page changes it and saves a second version.

Backtests are marked **Coming soon** in this version of the dashboard. The
**Backtests** tab and the **Backtest** button in the builder are disabled, so the
dashboard cannot run a paper backtest yet. The terminal replay below runs one.

## Terminal

With Python 3.12–3.14, `uv`, and the repository's [pinned Rust toolchain](contributing/rust.md),
run this offline replay over four synthetic hourly candles. It uses a fixed signal
vector so the entry, exit, and fees can be checked by hand.

```sh
uv run --locked --no-dev --package glitch python - <<'PY'
import json
from decimal import Decimal
from glitch.engine import replay_hourly

hour = 3_600_000
candles = [(i * hour, "100", "101", "99", "100") for i in range(4)]
result = json.loads(replay_hourly(
    candles, [], [0, 1, 0, 0],
    initial_cash="100", exposure="0.25", min_notional="10",
    size_decimals=2, fee_bps="10", slippage_bps="0", credit_funding=True,
))
for fill in result["fills"]:
    print(fill["time_ms"] // hour, Decimal(fill["fee"]).normalize())
print(Decimal(result["equity"][-1]).normalize(), result["live_eligible"])
PY
```

```text
2 0.024
3 0.024
99.952 False
```

The long signal from the second candle takes effect at the next open, hour 2.
The flat signal closes the position at hour 3. Prices stay at 100 at both
opens, so two fees of 0.024 account for the difference between 100 and 99.952.
This terminal example uses its own in-memory inputs and creates no dashboard
trial.

The replay is a paper replay. They provide no evidence of real-world
profitability or live eligibility.

[Change one strategy input next](strategies/first-strategy.md).

See [compound positions and order legs](strategies/index.md#compound-positions-and-order-legs) for the current
strategy and runner roles and the planned paper workflow.

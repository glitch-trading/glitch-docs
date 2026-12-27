---
title: "Python golden fixtures"
description: "The committed golden fixtures and how to check them."
order: 213
---

The committed vectors give a Rust port concrete inputs and expected results
from Python. The archived exporter ran offline with 28-digit half-even
rounding by default. Verify the committed fixtures from the repository root:

```sh
python3 -m tools.golden.export verify --base origin/main
```

The allowlist in [record.py](https://github.com/glitch-trading/glitch-core/blob/python-final/tools/golden/record.py) wraps calls from the
existing pytest tests and runs additional fixed boundary vectors. Each call
records the pytest node ID or generated edge name, the call ordinal, the Python
function, and bound inputs including defaults. Successful cases contain
`expected`, where JSON null represents a Python `None` return. A rejected
case carries an exception class code and the observed message. Decimals,
including invalid Decimal inputs such as NaN, retain their exact string form.
JSON arrays represent tuples and frozensets, and timestamps use ISO 8601.
Invalid nonfinite float inputs use a tagged object such as
`{"nonfinite_float":"nan"}`. JSON itself contains no nonfinite numbers.

The two bulky tick-schema cases for oversized UTF-8 frames and oversized trade
batches were covered by the archived Python suite. Their raw inputs are deferred to the on-demand
vector set in #167. Experiment fixtures package the five existing result files
with their original content and file digests. The experiment manifest source
hash identifies the packaging checkout. The embedded results retain their
original provenance and were not replayed.

Each snapshot has a sequential filename with its SHA-256. The manifest records
the checkout commit and a source hash over the canonical map of source path to
individual file SHA-256. Pytest verifies canonical encoding, file digests, and the 5 MB cap. Run
`verify --base origin/main` in a full checkout to additionally verify the prior
manifest prefix. The archive retains the reference fixture generators.

The rounding inventory ran the former `quant` suite with `Inexact` trapped
during each test call. It groups directly raised and explicitly chained
`Inexact` failures by the innermost production source line. A test can
contribute only its first escaping trap, and independently constructed decimal
contexts retain their own trap settings. A failure unrelated to `Inexact`
aborts the export. The current count is stored in
[rounding-sites.json](https://github.com/glitch-trading/glitch-core/blob/main/golden/rounding-sites.json). The initial snapshot measured 197 failures, and the snapshot refreshed against
the Rust workspace and binding changes measured 201. The issue's earlier
scratch count of 199 remains unverified.

## Rust hourly replay

From a repository checkout run `cargo run --locked -p glitch-lab -- golden
check`. The command prints SHA-256 digests for generated inputs and replay
outputs and exits with an error on any mismatch. An optional final argument
selects a golden archive directory. CI runs this check through the Rust tests
and independently verifies the full archive against the base commit's manifest.

The hourly fixture specifies its generator seed, signal schedule and costs.
Its six Monday-aligned weeks of candles and hourly funding are entirely
synthetic. The input digest covers the generated bars, funding and signals as
canonical JSON. The result digest covers all hourly replay fields, including
the equity path, fills, signed funding, skipped entries and closed PnL. Decimal
values are JSON strings. The summary uses fractional return and drawdown
rounded half-even to 12 decimal places. The fixture evaluates accounting
behavior only. The history supplies no evidence of profitability or live eligibility.

Hourly manifest entries record the SHA-256 of the Rust accounting source used
when capturing a result. A fixture may also declare `margin` (`mode`,
`max_leverage` for one tier, and `liquidation_fee_bps`), `exit_limits`
(`stop_loss_pct` and `take_profit_pct`), `impact` (`coefficient`,
`daily_volatility` and `daily_volume`) or `volatility_target` (`target`,
`seed_variance`, `annual_excess_return` and an optional `lambda`). Its
declarations select the engine:

| Declarations | Engine |
| --- | --- |
| None | `hourly-paper-v1` |
| `impact`, `volatility_target` or both | `hourly-paper-v2` |
| `margin` | `hourly-paper-v3` |
| `exit_limits`, with or without `impact` or `volatility_target` | `hourly-paper-v4` |
| `margin` with `impact`, `volatility_target` or both | `hourly-paper-v5` |

The check rejects a fixture whose `engine_id` differs from the selected engine,
and a fixture that declares both margin and exit limits. The `weekly_long_short_shocks_v1` pipeline adds fixed
wick and gap shocks to the weekly walk, so the leveraged fixtures liquidate in
cross and isolated mode and the limits fixture reaches stops and targets. See
[stops and targets](../strategies/hourly-replay.md#stop-and-target-golden-fixture).
`hourly-paper-v1` and `hourly-paper-v3` fixtures are also replayed through
their candle adapter. When an engine's behavior changes, preserve the
historical snapshot and its versioned engine or pipeline and append a new
fixture with a reason.

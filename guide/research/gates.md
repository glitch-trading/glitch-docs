---
title: Paper validation gates
description: Read the eight checks, their thresholds, the limitations of a passing verdict, and the informational diagnostics beside them.
order: 2
---

These checks apply to the [current Lab gate](lab-cli.md#paper-validation-gates). Archived experiments keep their original thresholds. The gate uses one unit of exposure per signal and a fixed capital denominator. A signal at the bar close enters at the next open and exits one open later. Replay checks the archived trades against opens, fees and slippage.

| Gate | Required result | Why |
| --- | --- | --- |
| One-bar delay | Shift signals one more bar and pass the six checks from sample size through deflated Sharpe below. | Test sensitivity to acting later. Signal generation still needs a causal review. |
| Sample size | At least 100 completed round trips in development. | Prevent a handful of trades from advancing. |
| Costs | Development net return strictly above zero at twice the declared fees and slippage. | Test the effect of worse simulated execution costs. |
| Unseen data | Per-bar Sharpe of at least 0.5 on the final 30% of bars, rounded up. | Evaluate the frozen rule on a separate chronological window. |
| Walk-forward | Strictly positive net returns in at least five of six development test windows. | Check that the outcome extends across time. |
| Significance | Development t-statistic strictly above 3. | Screen for a mean return large relative to its estimated noise. |
| Deflated Sharpe | Development deflated Sharpe of at least 0.95 using the shared ledger count. | Raise the benchmark for a strategy selected from many attempts. |
| Baseline ladder | Total net P&L across the six development test windows exceeds the best single baseline's total by more than the frozen nonnegative margin. | Require improvement over simple rules under the same windows and costs. |

The ladder contains always-long, 2/8 and 4/16 moving averages, four-bar momentum, eight-bar mean reversion and breakout, and fixed-seed random direction. The delayed replay excludes the ladder. Sharpe and t-statistic inputs include flat periods. The t-statistic and the deflation benchmark use independent, identically distributed (IID) reference assumptions, which serially dependent returns may violate.

The gate supports fixed-size, one-bar trades with explicit fees and slippage. If funding, multi-bar inventory, variable sizing or venue-specific fills are material, record the unsupported mechanics and block approval. A `PASS` is a paper validation result. `FAIL` and `CONTAMINATED` are recorded verdicts and can return a successful process exit. Read the verdict and reasons before advancing.

## Diagnostics

Version 3 verdicts add a `diagnostics` object next to `gates`. It reports exposure to a reference series and the tails of the net results. Diagnostics are informational only: they are not in `gates`, they never change a gate status or threshold, and `live_eligible` stays `false`. The Lab funnel report and the viewer show them in a table headed "Exposure and tails · information only, not a gate".

### Declare diagnostics

Add an optional `[gate.diagnostics]` table to the gate declaration described in [the Lab CLI](lab-cli.md#paper-validation-gates).

```toml
[gate.diagnostics]
reference = "declared_archive"         # or "traded_instrument"
expected_shortfall_level = "0.05"
regression_units = "returns"           # optional: "price_moves" (default) or "returns"

[gate.diagnostics.archive]             # required with declared_archive, forbidden otherwise
source = "stable-reference-identity"
development_sha256 = "<lowercase SHA-256 of reference-development.json>"
holdout_sha256 = "<lowercase SHA-256 of reference-holdout.json>"
```

| Field | Rule |
| --- | --- |
| `reference` | `traded_instrument` uses the gate archive's own open-to-open move, held long with no costs. `declared_archive` uses a separate reference archive, such as a broad crypto benchmark for a strategy on another perpetual. |
| `expected_shortfall_level` | Required. A decimal string strictly between 0 and 1. |
| `regression_units` | `price_moves` or `returns`. Absent means `price_moves`, the behavior of earlier diagnostics. Other values, including `Returns` and `""`, are rejected when the TOML is parsed. |
| `archive.source` | Non-empty, without surrounding whitespace, and different from the gate's `source`. |
| `archive.development_sha256`, `archive.holdout_sha256` | Lowercase 64-character hex digests of the two reference files. |

Unknown fields in either table are rejected. Parsing or `gate freeze` rejects an invalid table with a declaration error, including a missing level, an `archive` table under `traded_instrument` and a `declared_archive` without one. The table, `archive` and `regression_units` are serialized only when present, so archived declarations keep their canonical JSON and SHA-256. Their verdicts report `{"status": "UNDECLARED", "informational_only": true}`.

Each field is part of the declaration digest. To add diagnostics to an existing study or change its units, declare a new study ID and rerun it. Archived declarations and ledgers are never edited.

### Reference archive

A `declared_archive` reference needs one JSON file for each split. Each file is an array with one row per declared bar of that split. Rows reject unknown fields.

```json
[{"open_ms": 1764547200000, "open": "96500.5"}, {"open_ms": 1764547260000, "open": "96510.0"}]
```

Each `open_ms` must equal the declared bar clock, `first_open_ms + i * bar_ms`, where `i` counts from the first development bar. The holdout file starts at the first holdout bar. Each `open` must be a positive decimal string. Pass both files after the gate archives.

```sh
glitch-lab gate study.toml registry.sqlite3 artifacts/ development.json holdout.json reference-development.json reference-holdout.json
```

The two reference paths must match the declaration. Paths without an archive table, or an archive table without paths, fail with a declaration error before a trial is reserved, so the holdout is not consumed. A reference split is read only after the matching gate split loads. Each read is logged in the inspection ledger as a `ReadDevelopment` (exploratory) read of the reference source's window. A reference window that is sealed, or overlaps a consumed holdout read, is denied, and a window that has been read cannot be sealed later.

### Verdict fields

A declared table produces this shape. The values are illustrative.

```json
{
  "status": "REPORTED",
  "informational_only": true,
  "reference": "declared_archive",
  "reference_archive": {"source": "stable-reference-identity", "development_sha256": "<hex>", "holdout_sha256": "<hex>"},
  "expected_shortfall_level": "0.05",
  "regression_units": "returns",
  "development": {
    "periods": 278,
    "net": "0.05037",
    "regression": {"observations": 278, "beta": 0.98, "alpha": -0.00002, "beta_t": 41.2, "alpha_t": -0.6},
    "tails": {
      "max_drawdown": {"depth": "0.0012", "peak_bar": 40, "trough_bar": 52, "underwater_bars": 30, "recovered": true},
      "longest_underwater_bars": 30,
      "worst_month": {"month": "2025-12", "net": "-0.0004"},
      "expected_shortfall_level": "0.05",
      "expected_shortfall_bars": 14,
      "expected_shortfall": "-0.000210714285714286"
    }
  },
  "holdout": "<same shape as development>",
  "walk_forward_windows": [
    {"start_ms": 1764553200000, "net": "0.0081", "regression": {"observations": 39, "beta": 1.01, "alpha": -0.00002, "beta_t": 15.3, "alpha_t": -0.2}},
    "<five more windows>"
  ]
}
```

- `reference_archive` repeats the declared `archive` table and is null for `traded_instrument`. `regression_units` is always present and shows `price_moves` when the field was not declared.
- `development` and `holdout` each cover one sample. `periods` counts the one-bar periods and `net` is their exact total.
- `regression` is an ordinary least-squares fit of the strategy's per-period net result on the reference move over the same period. It reports `observations`, `beta`, `alpha` and their classical IID t-statistics `beta_t` and `alpha_t`. A t-statistic is null when the fit is exact to floating-point precision or the value is not finite. A flat strategy gives a beta and alpha of zero.
- `tails.max_drawdown` measures cumulative net from zero at the sample start. `peak_bar` and `trough_bar` count periods from 1, so a peak of 0 is the sample start. `underwater_bars` counts the periods spent below that peak, up to the end of the sample when `recovered` is false. `longest_underwater_bars` is the longest such run across all drawdowns.
- `tails.worst_month` is the UTC calendar month with the lowest total net, assigning each period to the month of its closing open. Partial months at the sample edges count as observed.
- `tails.expected_shortfall` is the mean of the worst `expected_shortfall_bars` = ⌈level × periods⌉ period results, rounded down to 18 decimal places. A loss is negative.
- `walk_forward_windows` holds the six development test windows of the walk-forward gate, each with its `start_ms`, `net` and `regression`. It is null when the development sample, its reference or the windows are unavailable.

Period `i` enters at open `i + 1` and exits at open `i + 2`. The reference move uses the same two opens. With `price_moves`, both series are price differences in their own units. Beta against an external reference is then in strategy units per reference price unit and changes with the reference's price level. The t-statistics and the sign do not. With `returns`, each strategy result is divided by the traded open `i + 1` and each reference move by the reference open `i + 1`, which makes beta scale-free. These are returns per unit of position at the fill open, not returns on account equity, and they exclude leverage and sizing. Units apply to the development, holdout and walk-forward regressions. `net` and all tail metrics stay in exact price units.

```js # check
// Mock periods: net results and the gate archive opens.
const net = [1, -2]
const opens = [10, 4, 5, 3]
const returns = net.map((value, i) => value / opens[i + 1])
assert.equal(mock, true)
assert.deepEqual(returns, [0.25, -0.4])
const level = 0.5
const worst = [...net].sort((a, b) => a - b).slice(0, Math.ceil(level * net.length))
assert.equal(worst.reduce((sum, value) => sum + value, 0) / worst.length, -2)
```

This mock reproduces the `returns` division for two periods and an expected shortfall at level 0.5. It says nothing about any market.

### Unavailable values

When a part cannot be computed, it is replaced by `{"unavailable_reason": "<reason>"}`. A sample is unavailable when its gate split or reference split did not load.

| Reason | Cause |
| --- | --- |
| `development_access_denied`, `holdout_access_denied` | The inspection ledger denied the gate split. |
| `development_unavailable` | The holdout was not read because the development split failed. |
| `archive_unavailable`, `archive_hash_mismatch`, `invalid_archive_json`, `invalid_archive_length`, `invalid_archive_accounting` | The gate archive could not be read or checked. |
| `reference_access_denied` | The reference source's window is sealed, or overlaps a consumed holdout read. |
| `invalid_reference_window` | The reference window could not be built from the declared bar clock. |
| `reference_archive_unavailable`, `reference_archive_hash_mismatch` | The reference file is missing or does not match its digest. |
| `invalid_reference_archive_json`, `invalid_reference_archive_length` | The reference file is malformed or has the wrong number of rows. |
| `misaligned_reference_archive` | An `open_ms` differs from the declared bar clock. |
| `invalid_reference_archive_price` | An `open` is not a positive decimal. |
| `invalid_reference` | Reference moves could not be computed exactly. |
| `undefined_regression` | Fewer than three observations, a reference with no variance, or a non-finite value, including a non-finite return. |
| `undefined_tails` | Tail metrics could not be computed for the sample. |

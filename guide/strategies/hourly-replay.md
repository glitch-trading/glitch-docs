---
title: "Reproduce two hourly batch techniques"
description: "Replay Python batch signals with the Rust hourly engine."
order: 248
---

The study declaration freezes 22 cells across 11 intended
markets and two techniques. Each available cell evaluates the full window and
five chronological blocks under base and stress costs. Each block starts with
fresh capital. The experiment reuses inspected history and keeps live execution
eligibility false.

| Technique ID | Inputs at the decision | Rule |
| --- | --- | --- |
| `breakout_24_12` | Current close and earlier highs and lows | Enter beyond the preceding 24-bar channel. Exit beyond the opposite side of the preceding 12-bar channel. |
| `funding_carry_24` | Funding timestamps strictly before the candle end | After 24 consecutive hourly observations, go against the sign of mean funding when its magnitude exceeds 0.00001. Funding at the next open is excluded. |

Both implementations are registered in `glitch.techniques.TECHNIQUES`. They
take validated hourly history through read-only Decimal field protocols and
return one signed byte per completed candle. Values `-1`, `0`, and `1`
mean short, flat, and long target directions for the next open.

## Replay Python signals with Rust

The public wheel exposes `glitch.engine.replay_hourly` for direct offline
replay. From the checkout root, run the same synthetic example CI uses against
both the editable install and the built wheel.

```sh
uv sync --locked
uv run --offline --locked pytest -v python/tests/hourly_replay_test.py
```

The [fixture](https://github.com/glitch-trading/glitch-core/blob/main/python/tests/hourly_replay_test.py) calls each registered
technique with a `Batch` and passes its signed directions to the Rust replay.
The replay takes a list of candle rows `(start_ms, open, high, low, close)`,
a list of funding rows `(time_ms, rate)`, and a list of directions. All prices,
rates, and money inputs are decimal strings. Pass initial cash, exposure,
minimum notional, lot precision, fee and slippage in basis points, and the
funding credit policy explicitly as keyword arguments.

Without `margin_json` or `paper_models_json`, the returned JSON names the
engine `hourly-paper-v1` and sets `live_eligible` to false. It includes fills
with fees, initial cash followed by one marked equity value per candle, net
funding debits, and skipped entries. Money values are decimal strings. Invalid
replay inputs raise an exception. Paper models alone report `hourly-paper-v2`
for a volatility target or impact, or `hourly-paper-v4` when they declare exit
limits.

The replay rounds decimal products to 24 fractional places with half-even
rounding. It rounds the entry budget down, unit cost up, and the final order
size down to the declared lot precision. Funding at the open applies to the
position carried into that open, including the terminal exit. Intrabar funding
uses the candle open as a mark proxy. The replay rejects insolvent paths.

## Declare leverage and margin

Without a margin declaration, `exposure` cannot exceed 1. To replay a
leveraged perpetual, pass the venue's margin rules as a JSON string in the
`margin_json` keyword. The declaration rejects unknown fields.

```json
{
  "mode": "cross",
  "tiers": [
    {"lower_bound": "0", "max_leverage": 40},
    {"lower_bound": "150000000", "max_leverage": 20}
  ],
  "liquidation_fee_bps": "50"
}
```

| Field | Rule |
| --- | --- |
| `mode` | `cross` uses account cash as collateral. `isolated` uses the margin posted at entry, which is the entry notional divided by the larger of 1 and the exposure used for that entry. A volatility target can lower that exposure below `exposure`. |
| `tiers` | At least one tier. The first `lower_bound` is `"0"`. Each later tier has a higher decimal-string `lower_bound` in notional and a lower positive integer `max_leverage`. Maintenance margin in each tier is half of its initial margin, `1 / (2 * max_leverage)`. |
| `liquidation_fee_bps` | Decimal string, at least 0 and below 10000, charged on the liquidated notional. |

The first tier's `max_leverage` is the venue maximum. An `exposure` above it
raises `exposure <value> exceeds the venue maximum leverage <max>`. Exactly
the maximum is accepted. An entry whose notional exceeds the leverage
allowed by its tier is not opened and counts toward `margin_rejections`.

At each open and at each bar's adverse extreme (the low for longs, the high
for shorts), the replay checks the liquidation price. If the extreme reaches
it, the position closes at the liquidation price, or at the open when the bar
gaps through it. The liquidation fee is charged and the run continues with the
remaining equity. The replay still raises `insolvent paper account` whenever
equity falls below zero, for example after a gap or when `liquidation_fee_bps`
exceeds the maintenance rate.

With a declaration the engine is `hourly-paper-v3`, or `hourly-paper-v5` when
`paper_models_json` is also passed, and `live_eligible` stays false. Each fill
carries a `liquidation` flag. The result adds `margin_rejections` and a
`liquidations` list. Each entry holds `time_ms`, `trigger`, `price`, `at_open`,
`gap_loss` (the extra loss from filling at the open instead of the trigger) and
`shortfall` (the loss beyond the collateral). At an `exposure` of 1, a
declaration can still liquidate a position that the replay without one keeps
carrying. A 1x long has no liquidation price while its collateral covers its
cost. Funding debits reduce collateral, in both modes, and once collateral
falls below the cost the long gets one at about
`(cost - collateral) / (quantity * (1 - 1 / (2 * max_leverage)))`. In cross
mode a declared impact model has the same effect without funding, because the
entry's impact cost leaves cash below the position's cost. Isolated mode is
unaffected. A fully invested 1x short always has a liquidation price, at about
`2 * entry / (1 + 1 / (2 * max_leverage))`. Both formulas use the first tier's
`max_leverage`, so they hold while the position's notional at the liquidation
price, about twice the entry notional for a short, is below the second tier's
`lower_bound`.

`margin_json` cannot be combined with exit limits in `paper_models_json`.
Passing both raises `exit limits cannot be combined with a margin declaration`.
Every other malformed declaration raises an error that starts with
`invalid margin declaration:`. A bad decimal names its field, for example
`invalid margin declaration: tiers[1].lower_bound: InvalidSyntax`.

## Stops and targets

The hourly paper engine can close a position inside a bar when price reaches a
declared stop-loss or take-profit level. These exits run under engine
`hourly-paper-v4`. Runs without exit limits keep their earlier engine IDs and
ledgers. Every replay sets `live_eligible` to false.

### Declare the limits

In a strategy, write `risk("stop_loss", 2.5)` or `risk("take_profit", 4)`
directly after `trigger`. The [Python API](python-api.md#risk-limits) lists the
accepted values. A sandbox backtest passes the levels the strategy declares to
the engine as exit limits. Declaring `exit_limits` in the paper models of the
same backtest raises `Declare stop_loss and take_profit in the strategy, not in paper models`.

For a [direct replay](#replay-python-signals-with-rust), pass
the limits in `paper_models_json`. Each value is a decimal string percent.

```json
{"exit_limits": {"stop_loss_pct": "2", "take_profit_pct": "3"}}
```

Declare at least one of the two fields. Unknown fields are rejected. Exit
limits can be combined with `volatility_target` and `impact` in the same
declaration. The engine ID is still `hourly-paper-v4`.

### Levels

The reference is the open of the bar where the position was entered, before
slippage. A percent `p` sets the level at `reference × (1 − p/100)` below the
reference or `reference × (1 + p/100)` above it.

| Position | Stop level | Target level |
| --- | --- | --- |
| Long | Below the reference | Above the reference |
| Short | Above the reference | Below the reference |

A 100% stop on a long, or a 100% target on a short, sits at zero and can never
be reached by a positive price.

### Order inside a bar

Each bar runs these steps in order:

1. A liquidation at the open, for leveraged runs.
2. Funding stamped at the open.
3. The entry or exit that the previous decision requested, filled at the open.
4. Stop and target checks, including on the bar of a new entry.
5. A liquidation inside the bar, for leveraged runs, then funding inside the
   bar, then a second liquidation check inside the bar.
6. Equity marked at the close.

### Fill rules

The engine checks the open first, then the bar's extremes. The adverse extreme
is the low for a long and the high for a short.

| Bar | Exit | Fill level |
| --- | --- | --- |
| The open is at or beyond the stop (gap) | Stop | The open |
| The open is at or beyond the target (gap) | Target | The open |
| The adverse extreme reaches the stop (wick) | Stop | The stop level |
| The favorable extreme reaches the target (wick) | Target | The target level |
| A bar that opens between the levels reaches both | Stop | The stop level |

A bar that opens between the levels and reaches both is resolved against the
position, because hourly candles do not record which extreme came first. Each
such bar adds one to `stop_and_target_bars`. A bar that opens at or beyond
either level fills at the open and is not counted. With a reference of 100, a
2% stop and a 3% target, a long bar that opens at 104 with a low of 97 exits as
a target at 104.

The fill level is the mark. Like a signal exit, the fill then pays the declared
slippage, the fee and any declared impact cost. With a 5 bps slippage, a long
stopped at 98 fills at 97.951.

The engine tests use a long entered at an open of 100 with no slippage. The gap
stop exits on the bar after an entry bar of 100, 101, 99. The other exits happen
on the entry bar itself:

| Limits | Exit bar (open, high, low) | Exit |
| --- | --- | --- |
| 2% stop | Entry bar: 100, 100.5, 95 | Stop at 98 |
| 2% stop | Next bar: 97, 98.5, 96 (gap) | Stop at 97 |
| 2% stop, 3% target | Entry bar: 100, 104, 97 | Stop at 98. `stop_and_target_bars` is 1 |
| 2% stop, 3% target | Entry bar: 100, 104, 99 | Target at 103 |

### After an exit

The exit sets the target to flat. The direction that was closed stays flat until
the strategy's own signal changes from it. For example, a long stopped out in
hour 1 stays flat while the signal is still long. It can reopen only after the
signal moves to flat or short and then back to long.

### Output

The replay JSON for `hourly-paper-v4` adds:

- `exit` on each fill: `"stop_loss"`, `"take_profit"`, or `null` for a fill the
  signal requested.
- `stop_and_target_bars`: the number of bars that opened between the levels and
  reached both.
- `statistics.stop_and_target_bars` when statistics are requested.

When neither level is reached, the fills, equity path and closed PnL equal the
replay without exit limits.

### Errors

Missing or out-of-range limits raise an error that names the field:

| Declaration | Message |
| --- | --- |
| Neither field | `exit limits declare neither stop_loss_pct nor take_profit_pct` |
| `stop_loss_pct` of 0 or less, or above 100 | `exit limit stop_loss_pct must be in (0, 100]` |
| `take_profit_pct` of 0 or less, or above 100 | `exit limit take_profit_pct must be in (0, 100]` |

Exactly 100 is accepted.

### Leverage and exit limits

Exit limits cannot yet be combined with a margin declaration. `replay_hourly`
raises `exit limits cannot be combined with a margin declaration`. The engine
also refuses the pair for any other caller with `invalid hourly replay inputs`.

The engine already contains the ordering rule for when the pair is allowed. A
stop fires inside a bar only when it is strictly nearer the open than the
liquidation trigger. On a tie, or when the stop is beyond the trigger, the
position is liquidated. A target reached inside the bar also yields to the
liquidation, but a bar that opens at or beyond the target fills there before
any liquidation. No public path reaches this rule today.

### Candle contract fills

The engine result contract has a `limit_exit` fill source for stop and target
fills. Such a fill is a taker fill. Its source time equals its effective time,
which must be the start of a covered candle bar. Any other timing fails with
`limit-exit fill is outside a covered bar`. The candle adapters label a fill
with an exit as `limit_exit` at its bar, not as a fill at the next open. They
pass no exit limits today, so no current candle engine emits this source.

### Stop and target golden fixture

The [hourly golden check](../contributing/golden-fixtures.md#rust-hourly-replay)
includes `btc-hourly-limits-v1`. It replays the `weekly_long_short_shocks_v1`
pipeline at 0.5x with a 2% stop and a 3% target. The pipeline adds fixed wick
and gap shocks to the synthetic walk. The fixture has 5 limit exits, including a
wick stop, a gap stop, a wick target, a gap target, and 1 bar that reaches both
levels. It has no candle adapter check.

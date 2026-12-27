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

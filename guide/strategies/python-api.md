---
title: Python strategy API
description: Write a script that records a target on each matching event.
order: 20
---

# Python strategy API

Start with exactly one `trigger(kind, setting)`. An optional third argument gives the number of prior matching events needed before evaluating. Follow it with optional risk declarations and the trading rules. Assign `target` an integer on every path. The engine collects decisions.

```python
trigger("candle", "1h", 1)
risk("stop_loss", 2.5)
target = int(event.price > history[i - 1].price)
```

| Value | Paper target |
| --- | --- |
| `-1` | Short |
| `0` | Flat |
| `1` | Long |

The decision for a completed candle normally takes effect at the next open. An unchanged target does not trigger a new entry. Replay closes exposure at the final open and cannot open a new position there.

## Event inputs

The paper worker compiles a strategy once per request. `event` is the current observation. `history` includes matching observations through index `i`. `candle` and `candles` are aliases for those inputs. `long` and `short` start false each time. `position` is the last paper target, initially zero. Store values across matches in `state`. The next request starts fresh. `params` is a JSON object or `None`.

Use `glitch.sandbox.evaluate_events(source, rows, params, market=(asset, venue), cancel=cancel)` with the sandbox runner. Each row has a `kind` and a nonnegative integer `time_ns` in UTC, plus exactly the fields below. Supply decimal amounts as positive strings. Rows must be chronological. Equal timestamps preserve input order.

| Trigger kind | Setting | Input row |
| --- | --- | --- |
| `candle` | `1s`, `1m`, `5m`, `15m`, `1h`, `4h`, `1d` | `candle` with `frame`, `open`, `high`, `low`, `price` (close). Timestamp at close. |
| `cron` | Five UTC fields, e.g. `0 9 * * 1-5` | `clock` with `price` at a scheduled minute. Sunday is 0. |
| `interval` | Milliseconds as a string, from `"1"` to `"86400000"` | `clock` with `price` at a multiple of the interval since the Unix epoch. |
| `order` | `any`, `accepted`, `partial`, `filled`, `cancelled`, `rejected` | `order` with `order_id`, `status`, `price` (reference). |
| `trade` | `any`, `buy`, `sell` | `trade` with `side`, `size`, `price`. |
| `quote` | `any` | `quote` with `bid` and `ask`. |

`event.detail` holds the frame, status or side when available. `event.price` is the quote midpoint or supplied price. For point observations all four price fields equal that value. `event.time_ns` preserves the input timestamp. The output has one entry per input. `None` means skipped, including warmup and duplicate clock ticks. A zero means exit to flat.

The host can generate scheduled timestamps with `glitch.sandbox.clock_ticks(schedule, start_ns, end_ns)`, where `schedule` comes from `glitch.sandbox.trigger("cron", "0 9 * * 1-5")` or an interval. The end is exclusive. Supply a price known at each timestamp. Hourly archives support one-hour candle closes and clocks on whole-hour boundaries only. They carry the last target between evaluations.

This is bounded paper replay. It provides no live order gateway, continuous state across requests or latency guarantee.

## Input fields

<!-- BEGIN GENERATED API -->

### `Batch`

| Member | Type |
| --- | --- |
| `candles` | `Sequence[Bar]` |
| `funding` | `Sequence[FundingEvent]` |
| `asset` | `str \| None` |
| `venue` | `str \| None` |
| `validate_closes()` | `None` |

### `Candle`

| Member | Type |
| --- | --- |
| `start_ms` | `int` |
| `end_ms` | `int` |
| `open` | `Decimal` |
| `high` | `Decimal` |
| `low` | `Decimal` |
| `close` | `Decimal` |

### `Funding`

| Member | Type |
| --- | --- |
| `time_ms` | `int` |
| `rate` | `Decimal` |

<!-- END GENERATED API -->

The hourly archive runner supplies the instrument and venue in `batch.asset` and `batch.venue`. Both default to `None` for batches without market information.

The worker supplies frozen event records. Candle bounds and funding timestamps use UTC milliseconds. A candle covers `[start_ms, end_ms)`. Only funding observations strictly before the decision are visible. Rates are fractions, so `0.0001` means 0.01%.

Candle prices are open, high, low and close. Funding events are ordered by timestamp. `validate_closes()` raises `ValueError` on any nonpositive or nonfinite close. The `Bar` and `FundingEvent` annotations on `Batch` refer to protocols satisfied by the runner records in the table.

## Strategy context

The worker supplies the following names before it evaluates a strategy. Use them directly. Python import statements are disabled, including imports inside functions and branches.

| Name | What it provides |
| --- | --- |
| `array` | Create typed arrays for local calculations. |
| `Decimal` | Compare exact prices and rates. |
| `deque` | Keep a rolling window with `deque(maxlen=24)`. |
| `math` | Use `ceil`, `floor`, `sqrt`, `exp`, `log`, `log10`, `isfinite`, `isclose`, `fabs`, `fsum`, `pi` and `e`. |
| `Batch`, `Candle`, `Funding` | Work with the Glitch inputs above. `Mapping` and `FundingEvent` are available for annotations. |

Use plain classes and functions, loops, conditionals and comprehensions. The worker restricts built-ins and attribute access. File access, dynamic code evaluation, private attributes, class inheritance, decorators and asynchronous code are unavailable. The worker checks the whole strategy before running it.

Use only the supplied inputs, explicit parameters and stable iteration order. Avoid clocks, randomness, environment-dependent values and hash-dependent ordering. Each evaluation gets a fresh worker. The [prefix check](sandbox.md) catches differences at sampled cutoffs.

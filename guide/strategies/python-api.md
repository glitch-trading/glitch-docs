---
title: Python strategy API
description: Write a script that records a target on each matching event.
order: 20
---

Start with exactly one `trigger(kind, setting)`. An optional third argument gives the number of prior matching events needed before evaluating, from 0 to 10000. Follow it with optional risk declarations and the trading rules. Assign `target` an integer on every path. The engine collects decisions.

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

### Risk limits

`risk(key, value)` declares an exit rule that the engine applies to the paper position. Write each call on its own line directly after `trigger`, with a literal key and a literal number.

| Key | Value | Exit when |
| --- | --- | --- |
| `stop_loss` | Percent from 0.01 to 100, at most 2 decimals | The position has lost that percent of its entry reference. |
| `take_profit` | Percent from 0.01 to 100, at most 2 decimals | The position has gained that percent. |
| `max_hold` | Whole hours from 1 to 10000 | The position has been open that long. |

Use each key at most once. A repeated or unknown key, a value outside its range or type, a `risk` call after any other statement, or a second `trigger` raises an error before the strategy runs. A reached limit sets the target to flat. The same direction can reopen only after the strategy's own target has changed from it. Limits are checked on matching events only. In an hourly backtest the engine fills `stop_loss` and `take_profit` inside the bar; see [stops and targets](hourly-replay.md#stops-and-targets).

The decision for a completed candle normally takes effect at the next open. An unchanged target does not trigger a new entry. Replay closes exposure at the final open and cannot open a new position there.

## Event inputs

The paper worker compiles a strategy once per request. `event` is the current observation. `history` includes matching observations through index `i`. `candle` is the same object as `event`, and `candles` is the same view as `history`. `history`, `candles` and `batch.funding` are read-only sequences. Reading, iterating and indexing work, and a slice returns a plain list. `append`, `clear` and item assignment raise an error at run time. For a non-candle trigger, `candle` is still the current event. `long` and `short` start false each time. `position` is the last paper target, initially zero. Store values across matches in `state`. The next request starts fresh. `params` is a JSON object or `None`.

Use `glitch.sandbox.evaluate_events(source, rows, params, market=(asset, venue), cancel=cancel)` with the sandbox runner. Each row has a `kind` and a nonnegative integer `time_ns` in UTC, plus exactly the fields below. Supply decimal amounts as positive strings. Rows must be chronological. Equal timestamps preserve input order.

| Trigger kind | Setting | Input row |
| --- | --- | --- |
| `candle` | `1s`, `1m`, `5m`, `15m`, `1h`, `4h`, `1d` | `candle` with `frame`, `open`, `high`, `low`, `price` (close). Timestamp at close. |
| `cron` | Five UTC fields, e.g. `0 9 * * 1-5` | `clock` with `price` at a scheduled minute. Sunday is 0, and a weekday of 7 is rejected. When day of month and weekday are both restricted, a match on either one counts, as in Vixie cron. |
| `interval` | Milliseconds as a string, from `"1"` to `"86400000"` | `clock` with `price` at a multiple of the interval since the Unix epoch. |
| `order` | `any`, `accepted`, `partial`, `filled`, `cancelled`, `rejected` | `order` with `order_id`, `status`, `price` (reference). |
| `trade` | `any`, `buy`, `sell` | `trade` with `side`, `size`, `price`. |
| `quote` | `any` | `quote` with `bid` and `ask`. |

`event.detail` holds the frame, status or side when available. `event.price` is the quote midpoint or supplied price. For point observations all four price fields equal that value. `event.time_ns` preserves the input timestamp. The output has one entry per input. `None` means skipped, including warmup and duplicate clock ticks. A zero means exit to flat.

For `cron` and `interval` triggers the host builds the `clock` rows itself, one per scheduled timestamp, each with a `time_ns` and a `price` known at that time. `glitch.sandbox.trigger("cron", "0 9 * * 1-5")` builds a schedule object that applies the same rules. The strategy evaluates only the rows that match, and several `clock` rows at the same timestamp count once. Hourly archives support one-hour candle closes and clocks on whole-hour boundaries only. On an archive, an hour without a matching event keeps the last target, and warmup hours stay flat.

This is bounded paper replay. It provides no live order gateway, continuous state across requests or latency guarantee.

## Input fields

<!-- BEGIN GENERATED API -->

### `Batch`

| Member | Type |
| --- | --- |
| `candles` | `Sequence[Bar]` |
| `funding` | `Sequence[FundingEvent]` |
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

`Batch` also has `asset` and `venue`, each a `str` or `None`. The hourly archive runner supplies the instrument and venue in `batch.asset` and `batch.venue`. Both default to `None` for batches without market information. The archive runner reports `binance` for a Binance spot kline archive and `hyperliquid` for a Hyperliquid archive, and rejects any other venue with `Hourly archive venue does not match its source`. A spot archive reports its exchange symbol as `batch.asset`, such as `BTCUSDT`, and a Hyperliquid archive reports the base asset, such as `BTC`, so a source restricted to `BTC` does not match a spot archive. `evaluate_events` takes the pair from its `market=(asset, venue)` argument, so event replay can match any venue the host names.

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

Use plain classes and functions, loops, conditionals, comprehensions and `try`. The worker checks the whole strategy before running it and rejects anything outside these lists.

- **Syntax:** imports, `with`, `del`, `global`, `nonlocal`, `yield`, `await`, `async`, decorators, class inheritance and type parameters are rejected. So is assigning to an attribute, such as `candle.close = 1`.
- **Built-ins:** `abs`, `all`, `any`, `bool`, `dict`, `enumerate`, `filter`, `float`, `int`, `isinstance`, `iter`, `len`, `list`, `map`, `max`, `min`, `next`, `object`, `range`, `reversed`, `round`, `set`, `sorted`, `str`, `sum`, `tuple`, `type`, `zip`, and the exceptions `ArithmeticError`, `AssertionError`, `Exception`, `IndexError`, `KeyError`, `TypeError`, `ValueError` and `ZeroDivisionError`. `StopIteration` and `BaseException` are rejected. `type` accepts only parameter and price values. Other built-ins, such as `open`, `print`, `getattr` and `eval`, are unavailable.
- **Attributes:** only names on an allowlist can be read, so `"x".upper()`, `.join`, `.split` and `.format` fail. An attribute that starts with an underscore always fails, and so does any variable or function name that starts with two underscores. Methods you define on your own classes are allowed. The list is the `math` functions above; the event, batch and funding fields (`time_ns`, `kind`, `detail`, `price`, `size`, `bid`, `ask`, `order_id`, `open`, `high`, `low`, `close`, `start_ms`, `end_ms`, `time_ms`, `rate`, `asset`, `venue`, `candles`, `funding`, `validate_closes`); the list and `deque` methods `append`, `appendleft`, `extend`, `extendleft`, `pop`, `popleft`, `clear`, `copy`, `count`, `index`, `reverse`, `sort`, `add`, `discard` and `remove`; the dictionary methods `get`, `items`, `keys`, `values`, `update` and `setdefault`; and the `Decimal` methods `is_finite`, `is_nan`, `sqrt`, `quantize` and `to_integral_value`.

Use only the supplied inputs, explicit parameters and stable iteration order. Avoid clocks, randomness, environment-dependent values and hash-dependent ordering. Each evaluation gets a fresh worker.

Both event replay and the hourly backtest rerun the strategy on [prefixes](sandbox.md) of their input and compare decisions. This catches differences only at the sampled cutoffs.

See [compound positions and order legs](index.md#migration) for scalar
targets, legacy directives and the planned group API.

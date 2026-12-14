---
title: Strategy cookbook
description: Paste three small Python strategies into the editor and try them on hourly data.
order: 80
---

# Strategy cookbook

The runner provides `array` and the other [strategy helpers](python-api.md#strategy-context). Paste one example at a time into an editable strategy and save a new version.

## Flat baseline

```python
trigger("candle", "1h")
target = 0
```

Every hourly close produces a flat paper target.

## Three-hour channel breakout

```python
trigger("candle", "1h", 3)
previous = candles[i - 3:i]
long = candle.close > max(bar.high for bar in previous)
short = candle.close < min(bar.low for bar in previous)
target = 1 if long else -1 if short else 0
```

The first three closes build history. With prior highs 101, 103 and 102, a close of 104 gives `1`. A close of 103 gives no long signal.

## Funding-rate direction

```python
trigger("candle", "1h")
target = 0
if batch.funding:
    rate = batch.funding[-1].rate
    target = (rate < 0) - (rate > 0)
```

A positive rate just before 02:00 gives a short target at 02:00. An event stamped exactly 02:00 first affects the next decision. The last observed rate persists until another event arrives. This example has directional exposure.

## Scheduled decisions and event filters

Replace the first line with `trigger("cron", "0 9 * * 1-5")` for weekday decisions at 09:00 UTC. For an order report stream, `trigger("order", "filled")` evaluates only fills. See [event inputs](python-api.md#event-inputs) for the required data.

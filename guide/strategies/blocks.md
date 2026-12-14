---
title: Block editor
description: Build a signal from connected blocks and convert it to and from strategy Python.
order: 45
---

# Block editor

**Blocks** and **Code** edit the same strategy. **Split View** shows both. Select **Nodes** beside **Trading rules** to open the palette in Split View. Hover over a node to preview its code or select it to keep the code highlighted.

Double-click a function or class to open its diagram. You can open a method inside a class the same way. Select a parent in the path above the diagram to go back. Changes inside a diagram update the full script.

Expand **Advanced Nodes** to add statements to the event handler. Statements run in insertion order after the trading rules calculate `long` and `short` and before the strategy records the signal. Arrows show data dependencies. Programming nodes use the same [restricted context](python-api.md#strategy-context) as the [Python editor](editor.md).

Every trading graph requires one **Source**, one **Trigger** and one **Action**. Select a card in **Required** to edit it. You can move these cards. You cannot delete or duplicate them.

**Trigger** selects when the strategy evaluates. Use candle close for a bar duration, cron for a UTC calendar schedule or fixed interval for a period in milliseconds. Order updates can filter by status. Trade ticks can filter by side. Quote updates use the midpoint of the best bid and ask. The [event API](python-api.md#event-inputs) describes the data each trigger needs.

Choosing a trigger does not start a live subscription. The paper worker needs a matching input stream.

Source accepts a comma-separated list of asset IDs such as `BTC, ETH` and venue IDs such as `hyperliquid`. A blank list accepts any value. Each run uses one matching feed. A restricted source rejects missing or mismatched market data. The hourly archive runner reports `binance` for a Binance spot kline archive and `hyperliquid` for a Hyperliquid archive, so a source restricted to any other venue fails there. A spot archive reports its exchange symbol as the asset, such as `BTCUSDT`, and a Hyperliquid archive reports the base asset, such as `BTC`. A source restricted to `BTC` does not match a spot archive. Event replay matches the asset and venue its host passes in `market`.

Action maps the final signals to a target independent of the venue. Choose both directions, positive only, negative only or stay flat. The output is a signed target. It places no orders.

| Block | Output | What it reads |
| --- | --- | --- |
| Source | Market data | Asset and venue filters. |
| Trigger | Matching events | Duration, schedule, order status or trade side. |
| Price | Number | A price field now or N matching events ago. |
| Indicator | Number | Highest, lowest, simple mean, weighted mean, population standard deviation, RSI or percent change. |
| Number | Number | A decimal constant such as `0.02`. |
| Compare | Condition | Input `a` against input `b` with `>`, `<`, `>=` or `<=`. |
| All / Any | Condition | Two or more conditions joined with `and` / `or`. |
| Not | Condition | The opposite of one condition. |
| Long / Short | Signal | A condition on the trigger input. |
| Action | Signed target | The final signals and direction setting. |

Rolling statistics use earlier matching events. The weighted average gives weights 1 through N from oldest to newest. RSI uses N changes from N + 1 completed prices and returns 50 for a flat window. Percent change compares the current price to the price N events earlier.

The builder has a node palette on the left, the canvas in the middle and a side panel on the right. Select a block in the palette to add it. Drag from a block's right handle to another block's left handle to connect them. An input that takes one connection keeps the newest. Select a block to edit it under **Trading rules**. Press Delete or select **Delete block** to remove it. Select **Code** or **Split View** to see the strategy code.

Moving a card changes its position only.

With both directions enabled, each decision gets `1` when only the long trigger is true, `-1` when only the short trigger is true, and `0` otherwise, including when both are true. A missing Long or Short block never triggers. A 24-event window starts deciding on the 25th matching event.

## Risk controls

Add **Stop loss**, **Take profit** or **Max holding time** from the palette. Each block connects to Action automatically. Select it to change its limit. You can combine one of each.

The percentage blocks compare the event price with the entry reference. Candle strategies use the next candle open for entry. Other strategies use the price at the entry decision. Percentage moves reverse sign for shorts. Holding time measures elapsed hours from the decision. Limits are checked only at matching events. When any limit is reached, the target goes flat. The same direction can trigger again only after its signal clears.

These are paper targets. Candle triggers do not observe intrabar prices. Other triggers do not guarantee a fill at the observed price.

## Problems

The engine handles event iteration and output collection. You can add helper classes in **Advanced Nodes**. Hover over ⚠️ or select the block to read the error.

Finish wiring the trading rules and correct any invalid statements before saving. Each trading block must feed a signal. The editor flags cycles, incompatible inputs and imports. Advanced nodes use Python variables and can stand alone.

## Converting Python to blocks

The editor recognizes trading rules and statements in the generated event handler. For custom Python outside that structure, Blocks displays the general programming diagram. Fix syntax errors in Python to restore the diagram.

Block positions are not saved. Reopening a strategy, or editing the Python, lays the blocks out again.

See [compound positions and order legs](index.md#what-you-can-run-today)
for the current authoring workflow and planned group controls.

---
title: Strategies
description: Write an event-driven Python strategy and read its paper results. Backtests are coming soon.
order: 10
---

# Strategies

1. Read the [signal contract and Python API](python-api.md).
2. Paste a [cookbook example](cookbook.md) into the [strategy editor](editor.md) and save a version.
3. See the inputs of an hourly [backtest](backtests.md). Backtests are marked **Coming soon** in the dashboard.
4. [Read and compare results](results.md) using the [radar metric definitions](radar.md).

The dashboard models paper fills. Live eligibility is false for every dashboard trial.

## Compound positions and order legs

### What you can run today

Use [Code](editor.md) or [Blocks](blocks.md) to author a strategy with one signed
target per matching event. Start with the dashboard's **Hourly momentum**
template. In **Split View**, inspect **Source**, **Trigger**, and **Action** beside
the generated Python. The Action's direction setting changes how the signals
map to the Python `target`. See [the Python API](python-api.md#event-inputs) for
the inputs and skipped-event behavior.

The current Source can filter by asset and venue. Each run consumes one
matching feed. **Order** in the Trigger menu means an order update supplied as
input by the host. A source price, an order update and a target each describe a
different thing. The target records a decision. A fill changes inventory only
when the paper engine records the executed quantity.

#### Migration

| Existing strategy | What to use today | Planned compound equivalent |
| --- | --- | --- |
| Scalar `target = 1` or `target = -1` | Keep the event strategy's long or short target. | Request a target for a named leg with an instrument and quantity unit. |
| Scalar `target = 0` | Keep flat as the explicit exit on the current paper position. A skipped event leaves the last decision in place. | Use an explicit close action for the intended leg or group. |
| Legacy order directives | Preserve the saved version for reference. Review its instrument, direction and sizing separately. Use the scalar API if a single signed paper target captures the logic. | Versioned migration and preservation of historical behavior are tracked in [legacy migration](https://github.com/glitch-trading/glitch-core/issues/874). |

### Strategy and runner authority

The strategy reads the supplied events and declares a target. The runner
validates that output and controls the evaluation. The paper engine owns
simulated fills and accounting. Python has no exchange connection or signing
authority. See the [runner boundary](../architecture/strategy-sandbox.md).

For the planned group workflow, the saved strategy would declare the input
feeds, allowed instruments and desired leg quantities. The runner would check
the selected saved version, paper capital, account aliases, risk limits,
current market data and venue capability before translating any intent into
paper orders. Instrument changes would require editing the strategy and
saving a new version.

### Four-leg example

The numbers, instruments and venues below are illustrative. This is a worked
example of the planned model. The current Python runner and Blocks editor
cannot submit this group.

**Illustrative flow from signal to paper adapter**

```flow
Independent input feeds
Strategy decision at signal close
Group with four named legs
Runner validation and sizing
Per-venue paper adapters
```

In this example, a separate signal feed closes above its previous close and
prompts one group decision. The signal feed has no order leg. Each execution
instrument needs its own fresh observation by the decision time. Its price
and timestamp come from its own feed. Wait for a complete eligible snapshot
before evaluating a group. Later observations cannot revise an earlier
decision.

| Leg | Venue | Product | Price (quote per unit) | Target (native units) | Gross value (quote) |
| --- | --- | --- | ---: | --- | ---: |
| A | Venue A | Asset X spot | 50 | Buy 4 base units | 200 |
| B | Venue B | Asset X perpetual | 50 | Short 3 contracts | 150 |
| C | Venue A | Asset Y spot | 20 | Buy 5 base units | 100 |
| D | Venue C | Outcome shares | 0.50 | Buy 100 shares | 50 |

Assume one base unit per perpetual contract and a shared quote unit. With a
600 quote-unit gross allocation, the legs use 500 and leave 100 unassigned.
The short counts toward gross allocation by its absolute value. Gross value
does not measure margin or cash reserved. Size rounding, fees, spread,
slippage and perpetual funding affect the paper result. The table excludes
these costs. Outcome shares require a specific outcome and a resolution
source. An unresolved outcome has no final payout to book.

### Preview and recovery

This walkthrough describes the planned paper flow. Use a current snapshot
with synthetic timestamps to check freshness without archives. Compare each
input timestamp with the decision time and the configured maximum age. For
example, at 10:00:00 UTC with a 10-second limit, 09:59:54 is fresh and 09:59:48
is stale. These times and the limit are illustrative.

1. Preview the saved version. If leg D has a stale quote, block start and
   identify D. Refresh its input and preview the same saved version again.
   A public quote alone does not establish paper execution support. A venue
   capability check must cover the product and operation, and a disabled
   adapter blocks that leg.
2. Suppose A, C and D fill in paper and B fills 2 of its 3 short contracts.
   The confirmed position for B is short 2, with 1 contract still pending.
3. Suppose the remaining order for B is cancelled. Confirm the cancellation
   and check inventory before explicitly rebalancing B to short 3. The next
   order is for 1 contract if the snapshot still shows short 2 and no pending
   quantity. Check its simulated fill before recording short 3.
4. Close C. Once its sale of 5 base units is confirmed, check that C is flat
   and A, B and D still have their confirmed quantities.
5. Request a group close. Reconcile all four leg balances and outstanding
   orders after the close attempts. A complete exit has zero inventory and
   zero working orders. If any leg remains open, record the exposure and
   reconcile again before placing another order.

**Illustrative recovery for leg B**

```flow
B targets short 3
Paper fill confirms short 2
Confirm cancellation of the unfilled contract
Rebalance requests 1 more short contract
Check the fill and reconcile inventory
```

Fills can arrive at different times. Each adapter reports its own results.
The group has no atomic cross-venue fill or guaranteed hedge. The dashboard's
current strategy results concern paper simulation. Compound previews,
rebalance, leg closes and group closes are planned. Archive backtesting is
outside this walkthrough.

### Implementation references

The current [core event declarations](https://github.com/glitch-trading/glitch-core/blob/f63048a99e5c558431ba2e73e12ae229ba2c25a9/python/src/glitch/sandbox/_events.py),
[example strategy](https://github.com/glitch-trading/glitch-strategy/blob/24c9f71280fe4b8939f25d4f41d9ce7faba82e77/strategies/momentum.py)
and [Blocks cards](https://github.com/glitch-trading/glitch-web/blob/6df663293bac7929cd163dd6733c93c97797b261/src/lib/trading-card.ts)
show the scalar workflow. The four-leg fixture and matching compiler output
are pending upstream. The worked example has no provider-specific verification.

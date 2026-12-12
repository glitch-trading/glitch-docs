---
title: "Paper sizing and impact"
description: "Volatility-target sizing and impact for offline paper callers."
order: 232
---


`glitch_risk::paper` provides sizing and impact calculations for offline
callers. Use them only after a strategy passes its research gates. Supply a
pre-sample per-period variance, equally spaced completed returns in chronological
order, a periods-per-year declaration, and an annual excess-return estimate
available at the decision timestamp. The EWMA uses squared returns about zero.
Its decay defaults to 0.94 and can be declared explicitly.

The long-only weight is the smallest of target volatility divided by forecast
annual volatility, annual excess return divided by four times annual variance,
and the declared strategy cap. Nonpositive expected excess return gives zero
weight. A zero variance forecast is rejected. At 24% annual volatility and 6%
annual excess return, the quarter-Kelly cap is 0.260416… (about 0.26).

For a planned order's quote notional, the impact model returns the per-side
impact fraction, its quote-currency cost, and the model capacity at a declared
impact budget. The model uses a declared coefficient and pre-decision daily
volatility and quote volume. It rounds impact upward and size bounds downward
at a decimal quantum of 1e-24. Capacity is a model estimate. It does not show
available liquidity or imply that a simulated order would fill. Impact is
separate from fees and funding and must be charged on each modeled fill when a
backtest adopts the calculator.

This API carries no order permissions. Paper callers continue to have no live
eligibility. Backtest integration and operator-managed portfolio limits are
tracked by #429.

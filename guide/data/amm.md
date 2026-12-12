---
title: "Public automated market makers"
description: "Read public pool prices as size-dependent swap quotes."
order: 150
---

# Public automated market makers

An automated market maker (AMM) quotes swaps from pool state and a pricing
rule. A quote ladder displays average swap price at each sampled base size.
Depth shows marginal price against cumulative base size where the pricing
rule and available state define that curve.

When the operator loads a [captured pool](markets.md#captured-pool-reserves),
ETH-USDC Markets includes a [constant-product pool](constant-product.md).
ETH represents wrapped ETH in the pool calls. Its quote ladder includes the
pool fee. The depth curve excludes fees. A supported pool window can limit quotes
or depth even when the underlying pool has other liquidity.

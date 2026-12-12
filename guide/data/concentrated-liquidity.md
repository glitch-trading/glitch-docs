---
title: "Concentrated-liquidity pools"
description: "Read quotes that cross price boundaries."
order: 170
---

# Concentrated-liquidity pools

Liquidity is active over specified price ranges. A quote starts with the
current price and active liquidity, then updates liquidity at initialized
ticks as it crosses them. Per-step input and fees round up, and output
rounds down.

Markets has no concentrated-liquidity venue. The
[configured EVM quoters](evm-quoters.md) can sample a v3 pool's Swap events
alongside quoter results.

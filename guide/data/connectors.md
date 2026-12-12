---
title: "Connectors"
description: "See which datasets the Add feed catalog can create."
order: 40
---

# Connectors

Use **Add feed** for managed backfills. The catalog describes supported
instruments, intervals and start bounds. The managed registry holds up to 16
active feeds.

| Connector | Data |
| --- | --- |
| [Coinbase Exchange](coinbase.md) | BTC-USD and ETH-USD spot candles at 1m or 1h |
| [Binance Spot](binance.md) | Bulk spot trade candles |
| [Binance USD-M trade candles](binance.md) | Bulk BTCUSDT, ETHUSDT and SOLUSDT futures trade candles |
| [Binance USD-M mark-price candles](binance.md) | Mark-price bars for those futures symbols |
| [Binance USD-M funding](binance.md) | Monthly funding units for those futures symbols |
| [Hyperliquid perpetual candles](feeds-hyperliquid.md#managed-feeds) | Candles for the declared perpetual markets at 1m, 5m, 15m, 1h, 4h or 1d |
| [Hyperliquid perpetual funding](feeds-hyperliquid.md#managed-feeds) | Hourly funding rates for the same markets |
| [Uniswap v3 pool days](feeds-uniswap.md) | Daily token0 price OHLC and USD volume for one pool, read from a subgraph you name |

Generic REST candles have no dashboard connector. Use the operator CLI in
[Feeds](feeds.md#test-a-public-rest-endpoint) to test an endpoint or collect a
window.

Market quote routes, the EVM sampler, and standalone collectors have
separate interfaces. See [Feeds](feeds.md) for how data reaches each view
and [Source terms](terms.md) before creating a Binance feed.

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

Generic REST candles have no dashboard connector. Use the operator CLI in
[Feeds](feeds.md#test-a-public-rest-endpoint) to test an endpoint or collect a
window.

Market quote routes, the EVM sampler, and standalone collectors have
separate interfaces. See [Feeds](feeds.md) for how data reaches each view
and [Source terms](terms.md) before creating a Binance feed.

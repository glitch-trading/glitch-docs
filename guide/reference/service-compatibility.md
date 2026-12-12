---
title: Service compatibility
description: What a replacement endpoint must implement for each service glitch Feeds depends on.
order: 5
---

# Service compatibility

The Services window lists every upstream service glitch Feeds uses. An editable
service can point at your own endpoint instead of the default: a relay, a
self-hosted node or a paid provider. This page says what that endpoint must
implement. Each section heading is the service ID that `GET /api/services`
returns in `spec`.

## Rules for every replacement

- **Schemes.** WebSocket services take `wss://`. RPC and REST services take
  `https://`. Plain `ws://` and `http://` are refused.
- **Hosts.** The host must be a public DNS name or a public IP address.
  Loopback, private, link-local, carrier-NAT, documentation ranges,
  single-label names and names under reserved local suffixes (mDNS, loopback,
  internal, tailnet and home-network domains) are refused when saving. Every connection resolves the
  name again and refuses it if any answer is a private address, so a DNS
  change cannot redirect it.
- **URL parts.** No user name or password in the URL and no fragment. Only RPC
  endpoints may carry a query string, because many providers put the key there.
  Other services append their own path or query to the base you give.
- **Length.** At most 2,048 printable ASCII characters.
- **Secrets.** Treat a saved endpoint as a secret. It is stored in
  `<archive root>/services.json` with mode 0600, the API returns only scheme,
  host and port (`https://eth.example.com/…`), and nothing logs it.
- **No redirects and no proxies.** HTTP clients do not follow redirects and do
  not read proxy settings. A 3xx response is a failure.
- **Test before saving.** `POST /api/services/<id>/check` runs the probe
  described in each section against a candidate without saving it. The
  Services window requires a passing test before saving a WebSocket or RPC
  endpoint, or an explicit "Save anyway".

Every WebSocket stream reconnects when 45 s pass without a book, or when a
heartbeat gets no frame back within 5 s. Connects time out after 5 s.

Services marked "live" switch without a restart: a running stream or poller
notices the change within a second (three for Ethereum), records a disconnect
gap and reconnects to the new endpoint. Services marked "restart" are read at
startup.

## `hyperliquid-ws`

Hyperliquid public WebSocket. Default `wss://api.hyperliquid.xyz/ws`. Applies
live. Parser: [`recordings/hyperliquid.rs`](https://github.com/glitch-trading/glitch-core/blob/main/crates/glitch-feeds/src/markets/recordings/hyperliquid.rs).

The endpoint is used as given. After connecting, the recorder sends three
text frames per instrument (`coin` is the configured instrument, such as `BTC`
or `xyz:GOLD`):

```json
{"method":"subscribe","subscription":{"type":"l2Book","coin":"BTC"}}
{"method":"subscribe","subscription":{"type":"trades","coin":"BTC"}}
{"method":"subscribe","subscription":{"type":"activeAssetCtx","coin":"BTC"}}
```

Every 30 s it sends `{"method":"ping"}`. Any frame within 5 s counts as the
reply.

It parses text frames tagged by `channel`:

| `channel` | `data` | Notes |
| --- | --- | --- |
| `l2Book` | `{"coin", "time", "levels": [bids, asks]}`, each level `{"px", "sz", "n"}` | Every frame is a full snapshot. Prices and sizes are positive decimal strings; bids descend, asks ascend |
| `trades` | array of `{"coin", "time", "tid", "side": "B" or "A", "px", "sz"}` | `side` is the aggressor |
| `activeAssetCtx` | `{"coin", "ctx": {"markPx", "funding"}}` | |
| `subscriptionResponse`, `pong` | anything | Ignored |

A frame for another `coin`, an unknown `channel` or a venue `time` that moves
backwards ends the session with a `malformed` gap.

## `binance-spot-ws`

Binance spot combined streams. Default `wss://stream.binance.com:9443/stream`.
Applies live. Parsers: [`recordings/binance.rs`](https://github.com/glitch-trading/glitch-core/blob/main/crates/glitch-feeds/src/markets/recordings/binance.rs)
and [`glitch-collect/src/binance/depth.rs`](https://github.com/glitch-trading/glitch-core/blob/main/crates/glitch-collect/src/binance/depth.rs).

Give the base URL without a query. The recorder connects to
`<base>?streams=<symbol>@depth@100ms/<symbol>@trade` with the lowercase symbol
and sends no subscribe frame. Every frame must be the combined-stream envelope
`{"stream": "<name>", "data": {…}}`.

- `@depth@100ms` data: `{"e": "depthUpdate", "E", "s", "U", "u", "b", "a"}`,
  with `b` and `a` as `[price, size]` string pairs. The first diff after
  connecting triggers a REST snapshot from [`binance-spot-rest`](#binance-spot-rest).
  The snapshot's `lastUpdateId` must be at least the first diff's `U`. Diffs
  with `u` at or below `lastUpdateId` are skipped, and each applied diff needs
  `U` at most the last applied `u + 1`.
- `@trade` data: `{"e": "trade", "s", "t", "p", "q", "T", "m"}`. Trade IDs
  `t` and times `T` must increase.

## `binance-spot-rest`

Binance spot depth snapshot. Default `https://api.binance.com`. Applies live.

The recorder sends `GET <base>/api/v3/depth?symbol=<SYMBOL>&limit=5000` once
per connection. A 200 response must be at most 1 MiB of
`{"lastUpdateId": u64, "bids": [[price, size], …], "asks": […]}`. HTTP 418, 429
and 451 stop the stream until restart; other statuses reconnect. Timeout 10 s.

## `binance-usdm-ws`

Binance USDⓈ-M futures combined streams. Default
`wss://fstream.binance.com/stream`. Applies live. Same parsers as
[`binance-spot-ws`](#binance-spot-ws).

The recorder connects to `<base>?streams=<symbol>@depth@100ms/<symbol>@aggTrade`.
Depth data also carries `pu`, the previous update's `u`. The first applied
diff needs `U` at most the snapshot's `lastUpdateId`; after it, each diff's `pu`
must equal the last applied `u`. Trade data is
`{"e": "aggTrade", "s", "a", "p", "q", "T", "m"}` with increasing `a`.

## `binance-usdm-rest`

Binance USDⓈ-M depth snapshot. Default `https://fapi.binance.com`. Applies
live. `GET <base>/fapi/v1/depth?symbol=<SYMBOL>&limit=1000`, with the same
response shape, size limit and status handling as
[`binance-spot-rest`](#binance-spot-rest).

## `coinbase-ws`

Coinbase Exchange public feed. Default `wss://ws-feed.exchange.coinbase.com`.
Applies live. Parser: [`recordings/coinbase.rs`](https://github.com/glitch-trading/glitch-core/blob/main/crates/glitch-feeds/src/markets/recordings/coinbase.rs).

After connecting the recorder sends one frame per product:

```json
{"type":"subscribe","product_ids":["BTC-USD"],"channels":["level2_batch","matches"]}
```

It parses frames tagged by `type`, each with `product_id` equal to the
subscribed product:

| `type` | Fields read | Rule |
| --- | --- | --- |
| `snapshot` | `bids`, `asks` as `[price, size]` | Exactly one, first, per connection |
| `l2update` | `time` (RFC 3339), `changes` as `[side, price, size]` | Size `"0"` removes the level |
| `last_match` | `trade_id` | Optional baseline for trade IDs |
| `match` | `time`, `trade_id`, `side`, `price`, `size` | `trade_id` is the previous one plus 1. `side` is the maker side |
| `error` | | Ends the session |
| other types | | Ignored |

A frame may be up to 2 MiB, because the BTC-USD snapshot exceeds 1 MB.

## `bitget-ws`

Bitget v3 public WebSocket. Default `wss://ws.bitget.com/v3/ws/public`.
Applies live. Parser: [`recordings/bitget.rs`](https://github.com/glitch-trading/glitch-core/blob/main/crates/glitch-feeds/src/markets/recordings/bitget.rs).

The recorder sends one frame per instrument. `instType` is `spot`, or
`usdt-futures` for an instrument configured with a `-PERP` suffix:

```json
{"op":"subscribe","args":[{"instType":"spot","topic":"books","symbol":"BTCUSDT"},{"instType":"spot","topic":"publicTrade","symbol":"BTCUSDT"}]}
```

Every 30 s it sends the text `ping` and accepts `pong`. Messages are
`{"arg": {"instType", "topic", "symbol"}, "action", "event", "data"}`:

- A subscribe acknowledgement has `event: "subscribe"` and no `data`.
- `books` with `action` `snapshot` or `update`: `data` is one object
  `{"seq", "pseq", "ts", "b", "a"}`. One snapshot per connection; each update's
  `pseq` links to the previous `seq`. Levels arrive best first, and size `"0"`
  deletes a level.
- `publicTrade` with `action: "update"`: `data` is 1 to 512 fills
  `{"i", "T", "S", "p", "v"}`.

Integers may be JSON numbers or decimal strings. Frames are at most 256 KiB.

## `ethereum-rpc`

Ethereum mainnet JSON-RPC over HTTPS POST. The default is `rpc` in
`[venues.ethereum]` of the live sources file. Applies live. Callers:
[`evm_quotes/pools.rs`](https://github.com/glitch-trading/glitch-core/blob/main/crates/glitch-feeds/src/evm_quotes/pools.rs)
through the allowlisted transport in
[`evm_quotes/rpc.rs`](https://github.com/glitch-trading/glitch-core/blob/main/crates/glitch-feeds/src/evm_quotes/rpc.rs).

Each request is one JSON-RPC 2.0 object with `"id": 1`; no batches. The
endpoint must answer with `{"jsonrpc": "2.0", "id": 1, "result": …}` and status
200. The methods and block selectors used are:

| Method | Params |
| --- | --- |
| `eth_chainId` | `[]`. The result must be `0x1` |
| `eth_blockNumber` | `[]` |
| `eth_getBlockByNumber` | `[<hex number>, false]`. Never the `latest` tag |
| `eth_call` | `[{"to", "data"}, {"blockHash": <hash>, "requireCanonical": true}]` (EIP-1898) or a hex number |
| `eth_getLogs` | `[{"address", "blockHash", "topics": [<event topic>]}]` |

Calls go only to the configured pool contracts and the Uniswap QuoterV2 at
`0x61ffe014ba17989e743c5f6cb21bf9697530b21e`. The endpoint must serve recent
blocks by hash and support EIP-1898; it does not need archive state.

Limits: 5 s per request, one request at a time with 250 ms between requests
across the process, 1 MiB per response. HTTP 429 stops the transport until
the next reconnect; other non-200 statuses count as unreachable. After a
failure the poller backs off from 12 s up to 5 minutes. A wrong chain ID
blocks the poller until the endpoint is replaced.

Probe: `eth_chainId` must return `0x1`, and `eth_blockNumber` a positive
quantity.

## `hyperliquid-info`

Hyperliquid info API, `https://api.hyperliquid.xyz/info`. Read-only. Archive
sync jobs fetch candles from it, and each archive records this URL as its
source. An archive fetched from another host would fail its identity check, so
the endpoint cannot be replaced here.

## `coinbase-rest`

Coinbase Exchange REST, `https://api.exchange.coinbase.com`. Read-only, for the
same reason as [`hyperliquid-info`](#hyperliquid-info): backfill jobs and
Coinbase spot stats.

## `binance-vision`

Binance public data archive, `https://data.binance.vision`. Read-only, for the
same reason as [`hyperliquid-info`](#hyperliquid-info): monthly and daily
archive files.

## `news`

The crypto news poller. Read-only here: each feed has its own URL, set in the
[news source configuration](news-sources.md) and edited one feed at a time in
Data › Feeds. Feeds are RSS or Atom over HTTPS on port 443, at most 512 KiB a
response.

## `feeds-api`

This server's own API under `/api`. Read-only; it is listed so the dependency
is visible.

## `execution`

The execution engine. Off by default. Applies after a restart. The value is
an absolute Unix socket path of at most 103 bytes, or an `https://` URL on a
public host.

Feeds stores and validates the value only; nothing forwards to it yet. As
tracked in
[issue #797](https://github.com/glitch-trading/glitch-core/issues/797), an
execution engine:

- serves `/api/exec/*` over HTTP/1.1 on the socket, and glitch Feeds forwards
  every `/api/exec/*` request to it unchanged;
- is the only process that holds keys, the order journal or a submit route;
- requires a session with MFA on every write route and checks every hard limit
  (notional per order and per day, symbol allowlist, leverage, price band, open
  orders, kill switch) before it writes an intent;
- persists each intent before sending, records a timeout as unknown, and
  reconciles by client order ID instead of resending;
- serves `/api/exec/portfolio` with per-account and aggregate equity,
  exposure, PnL, open orders and risk status.

Probe: a socket path must exist and be a Unix socket. An `https://` URL passes
the form check only, since this build has no client for the executor
contract.

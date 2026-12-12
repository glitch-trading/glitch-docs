---
title: "Uniswap v3 pool days"
description: "Backfill daily pool OHLC and USD volume from a Uniswap v3 subgraph."
order: 244
---

The `uniswap_v3` connector reads `poolDayDatas` from a
[Uniswap v3 subgraph](https://github.com/Uniswap/v3-subgraph/blob/main/src/v3/schema.graphql)
for one pool. Each row gives `open`, `high`, `low` and `close` of the token0
price and `volumeUSD` for one UTC day. The interval is fixed at 1440 minutes and
the earliest start is 2021-05-05.

## Create a feed

Send the pool address in lowercase hex as `instrument` and the subgraph URL as
`endpoint`:

```json
{"id":"user-usdc-weth","connector":"uniswap_v3","instrument":"0x88e6a0c2ddd26feeb64f039a2c41296fcb3f5640",
 "interval_minutes":1440,"start":"2026-11-01","endpoint":"https://subgraph.example.org/uniswap-v3"}
```

The endpoint must be `https://` on port 443 with a public DNS name. User info,
an explicit port, a query string, a fragment, IP literals, single-label names
and reserved private suffixes are rejected with HTTP 400. Requests use
the guarded publisher transport: it resolves only to public IPv4 addresses,
follows no redirects, sends no credentials and reads at most 512 KiB.

The connector sends no API key. The Graph gateway that hosts Uniswap's own
mainnet subgraph rejects keyless requests with
`auth error: missing authorization header`, and the sync fails with that
message. Use an endpoint that serves the schema without a key, such as a
public Goldsky deployment, and check that it is current before you rely on it.

## Change the endpoint

`PATCH /api/feeds/{id}` with `{"endpoint":"https://..."}` changes the endpoint
of a Uniswap v3 feed that has never synced. After the first sync the endpoint is
part of the evidence and the route returns HTTP 409. Create a new feed ID to
read from another subgraph.

## Sync

A sync covers completed UTC days, up to 31 per request. The query asks for
`_meta { block { number timestamp } }` together with the pool days. The job is
quarantined when the subgraph reports no indexed block timestamp or has not
indexed past the end of the window, because a partly indexed day would look
complete. It is also quarantined on any GraphQL error, an unknown field, a row
for another pool, a misaligned or repeated date, a value that is not a plain
non-negative decimal, a low price of zero or an open or close outside the
day's range. A GraphQL error with code `RATE_LIMITED` fails the job without
quarantine and stalls the feed, like HTTP 429.

The subgraph writes a pool day only when the pool had an event that day, so a
quiet day stays a gap in coverage. The request, response and manifest are kept
under `ARCHIVE_ROOT/feeds/uniswap/{feed_id}/{job_id}/{start_ms}-{end_ms}/`,
including quarantined responses.

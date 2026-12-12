---
title: "Hyperliquid perpetual history"
description: "Smoke sync, keep-fresh and frames for Hyperliquid perpetual history."
order: 243
---

This research collector reads the [public mainnet info endpoint](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/info-endpoint) with `candleSnapshot` and [market fundingHistory](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/info-endpoint/perpetuals#retrieve-historical-funding-rates). The declared markets are BTC, ETH, SOL, HYPE, `xyz:GOLD`, `xyz:CL`, `xyz:XYZ100` and `xyz:NVDA`, matching the repository's [tick census](tick-recordings.md). Intervals are 1m, 5m, 15m, 1h, 4h and 1d. Funding settles hourly.

- Review Hyperliquid's [published interface terms](https://app.hyperliquid.xyz/terms) and the [public API documentation](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api) before operating. Use only the documented read endpoint for local paper and offline research. Collection has no signing, accounts, or paid data. Live eligibility is false.
- The [published REST limit](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/rate-limits-and-user-limits) is 1200 weight/minute per IP. The existing shared `public-info-rate-limit` protocol reserves 104 per candle request and 120 per funding request, within 240 weight per rolling minute and with 100 ms minimum spacing. A 429 stops the run and records the existing shared cooldown. Any other non-success status, including 451 or another access block, also stops the run. There are no redirects, retries, or proxy or location changes.
- Only the most recent 5000 candles are served. The retention estimate includes the currently forming candle and marks the older requested prefix `retention-limited`. A wholly expired request spends no HTTP attempt. Windows use half-open UTC timestamps with closed bars only. If retention advances while a request waits, or the venue otherwise returns missing bars within the fetchable window, the page fails validation rather than claiming coverage.
- Funding requests are split into at most 499 hourly slots per page, below the documented 500-element range limit. Original settlement timestamps and signed rates are preserved. Missing, duplicate, or out-of-order slots fail validation.

## Managed feeds

**Add feed** offers two Hyperliquid connectors. `hyperliquid_candles` takes one
declared market and an interval of 1, 5, 15, 60, 240 or 1440 minutes.
`hyperliquid_funding` takes one declared market at 60 minutes and writes a
separate funding dataset. Neither accepts an endpoint. Both read
`https://api.hyperliquid.xyz/info` through the shared pacer above.

A sync covers closed buckets only. The job window ends at the last bucket
boundary before the request, so the forming candle or funding hour is never
requested. Candle pages hold up to 5000 rows and funding pages up to 499 hourly
slots. A 31-day funding range takes two requests. Each job may spend 8.

The venue serves only the most recent 5000 candles. A sync whose range starts
earlier returns HTTP 409 and names the first UTC day that fits, for example
`choose a range starting on or after 2026-12-09` for 1m candles. Sync a date
range (`{"period":"2026-12-09..2026-12-12"}`) instead of a month for 1m and 5m
feeds. Funding history has no such limit.

Each page is staged and then moved to
`ARCHIVE_ROOT/feeds/hyperliquid/{feed_id}/{job_id}/{start_ms}-{end_ms}/` with
`request.json`, `response.json`, `manifest.json` and, for candles,
`series.json`. Coverage is recorded only after a page validates. A page with a
missing, extra, misaligned or malformed row fails the job as quarantined,
keeps the raw response with a `quarantined` manifest and adds no coverage. HTTP
429 fails the job without quarantine, cancels the feed's queued jobs and marks
the feed stalled.

## Smoke sync

```sh
cargo run --locked -p glitch-collect --bin sync-hyperliquid-history -- datasets/hyperliquid-smoke
```

Use a new output directory for each run. The command fetches the latest 24 hours of completed BTC 1m candles and seven completed UTC days' worth of hourly BTC funding ending at the current UTC hour. It writes the exact request and response bytes, SHA-256 digests, receipt timestamps, page coverage and validation outcome. Candles also produce a [version 1 series archive](series-quality.md) with close price and base volume. The archive uses receipt time for research availability. Funding receives its own signed-rate validation because the series quality gate requires a positive price. Rejected pages retain the raw response and reason.

## Keep-fresh

Register each market/interval and each market's funding feed independently in the #442 runner. The collector exposes a cadence and an overlapping recent window for each feed, beginning with 15 minutes for 1m candles. Persist immutable pages across invocations and deduplicate by instrument, interval and venue timestamp when indexing. Preserve the receipt time and original page digest for every archived vintage. Backfill can only request data still served by the venue. Runner registration, persistent coverage indexing and dashboard rendering depend on #442.

Feed plans declare `live: poll`, cadence and a five-second offset after the bucket closes.
Poll windows honor that offset before including a newly closed candle or funding bucket.
Every fetched page records `retrieved_at_ms` in UTC and `round_trip_ms` from a monotonic
clock, measured after shared pacing admission through receipt of the complete body.
Validated pages retain the exact latest venue candle close or funding timestamp in the
manifest. These fields let #442 calculate follow state and ingest latency for #444.
The polling capability describes data collection, with `live_eligible: false` for trading.

## WebSocket frame reference

[Hyperliquid WebSocket subscriptions](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/websocket/subscriptions) documents the public book snapshots, trades and asset context used by the offline recorder import.

---
title: "Polymarket cost grid"
description: "Offline cost grid and archive-backed cost ledgers for Polymarket."
order: 225
---

## Offline cost grid

The Rust `CostGrid` declares one market, one caller-supplied regime identifier, a set of
remaining-expiry points in milliseconds, one role, a half-spread and a buffer. Each expiry
has one ledger row per interior market tick. The report retains the market and declared
charges, and every row carries its coordinates even if its calculation returns an error.
The caller supplies the identifier from dated regime evidence. The grid alone does
not verify that evidence. The same charges apply across this declaration's expiry
axis. Use separate declarations for different charges or regimes.

On the [official fee schedule](https://docs.polymarket.com/trading/fees), fees at exponent
one are shares × fee rate × price × (1 − price). The grid uses the declared market
exponent through `fee_for`, with the existing conservative rounding up to 0.00001
collateral units for a single share. At 0.95 this yields break-even probabilities of
0.95333, 0.95238 and 0.95048 before buffer for the three rates above. With a one-unit
winning payout and a zero losing payout, expected collateral per share is probability
minus all-in cost. A positive edge is impossible when all-in cost reaches one.

The grid's price is an execution price. For a taker grid, fee plus declared half-spread
is the minimum calibration edge relative to the midpoint before buffer and depth.
The half-spread is not added again to break-even. Maker rows are labelled `assumption`
and add the explicitly declared fee per share and conditional markout loss to
break-even, with no rebate. These inputs are accounting scenarios.

For a real book input, `net_buy_edge` takes the conservative probability for the chosen
side and subtracts the depth-weighted, fee-inclusive cost from `estimate_buy` per
share, plus the explicit buffer. The five-share paper entry uses the same edge
calculation with zero buffer and retains its separate tranche policy. All financial
values are decimal. The grid and fixtures are offline accounting evidence only.

### Archive-backed cost ledgers

Use `glitch_data::pm_archive::cost_ledger::CostStudy` for serialized research
evidence. Load the local archive with the study's pinned manifest SHA-256,
then call `CostStudy::from_json` with the exact declaration bytes and their
independently recorded SHA-256. A version 1 declaration has this shape
(the hash, condition ID, and regime below are placeholders):

```json
{
  "schema_version": 1,
  "archive_manifest_sha256": "<pinned archive manifest SHA-256>",
  "condition_id": "<archived condition ID>",
  "regime": "<documented regime ID for that condition>",
  "expiries_ms": [1000, 300000],
  "half_spread": "0.01",
  "buffer": "0",
  "role": {"kind": "taker"}
}
```

The archive validator checks the regime's dates and its fee, oracle and tie
rules against the condition. Each ledger selects exactly one condition and
its matching regime, including when the archive covers multiple regimes.
For a maker scenario, specify
`{"kind":"maker_assumption","fee_per_share":"0","adverse_selection":"0.02"}`.
This archive-backed format supports documented zero maker fees. The markout
charge remains a declared assumption, and the ledger uses no rebate.

Serialize the result of `evaluate()` with Serde and retain it alongside the
pinned declaration and archive manifest. Each row gives the expiry, tick,
and either calculated metrics or a failure reason. `verify_report()`
checks the strict report schema and replays every row against the pinned
inputs, rejecting missing, extra, reordered, or altered rows. Financial
values are decimal strings throughout the wire format. The ledger records
deterministic accounting and always has `live_eligible: false`.

For a price-band view, run the offline Lab command with the same pinned inputs:

```sh
glitch-lab polymarket-costs payload.json manifest.json "$manifest_sha256" declaration.json "$declaration_sha256" > summary.json
```

The version 1 summary emits ten lower-inclusive, upper-exclusive price deciles
per declared expiry, in ascending expiry and price order. Each band counts all
grid ticks, failed calculations, and calculated ticks where a strictly positive
edge is impossible even at probability one. Break-even and minimum calibration
edge ranges use exact decimal extrema over calculated ticks. An empty band or
one with only failed calculations has null ranges. Retain the full ledger for
individual tick results and failure reasons. `CostStudy::verify_summary()`
replays the summary against the pinned archive and declaration.

### Register a full cost ledger

To register a cost grid in the shared append-only Lab registry, use the same
five pinned inputs and supply a local SQLite path and an existing artifact
directory:

```sh
glitch-lab polymarket-costs publish payload.json manifest.json "$manifest_sha256" declaration.json "$declaration_sha256" registry.sqlite3 artifacts
```

The command stores the original declaration bytes and full tick ledger by
SHA-256, then appends their references to the registry's `artifacts` table.
The version 1 `polymarket_cost_ledger` record contains the engine, regime, and
archive manifest hash. The same engine and exact declaration identify a
publication, so retries return the same record. A conflicting record for
that identity fails. If the registry write fails after the artifact writes,
a retry can reuse the already stored blobs.

Keep the original pinned archive manifest and payload for replay. Read both
published blobs through `ArtifactStore::get` to verify their hashes, then
replay with `CostStudy::verify_report`. The publication includes all ticks
and their outcomes. The summary command still provides the decile view.

---
title: Rust core and Python strategies
description: Rust owns validation and paper accounting. Python provides strategy and research tools.
order: 2
---

Rust centralizes exact decimal accounting, explicit rounding, validation, and evidence storage so replay and bindings use the same rules. Python lets researchers write signals, test techniques, and work in notebooks without reimplementing fills or costs.

```text
Offline Python -> glitch-py (PyO3) ----------> Rust paper replay
Dashboard draft -> sandbox -> signal vector -> Rust paper replay
```

The PyO3 path is for trusted research code. Dashboard-authored Python goes through the [strategy sandbox](strategy-sandbox.md).

| Crates | Responsibility |
| --- | --- |
| `glitch-num`, `glitch-canon` | Exact decimals and rounding, canonical JSON and hashes |
| `glitch-data`, `glitch-collect` | Market schemas and validation, bounded public collection |
| `glitch-engine`, `glitch-polymarket` | Deterministic replay and accounting, binary contract depth and fee rules |
| `glitch-risk`, `glitch-stats` | Risk validation and research statistics |
| `glitch-store`, `glitch-lab` | Registry and artifacts, study runner and read-only viewer |
| `glitch-feeds`, `glitch-web` | Feed jobs and dashboard API, shared web serving and bind policy |
| `glitch-cli`, `glitch-py` | Operator commands and native Python bindings |
| `glitch-journal`, `glitch-exec-hl`, `glitch-exec-pm` | Intent and reconciliation records, venue-specific response parsing and replay or offline order preparation |
| `glitch-parity` | Fixture diagnostics outside the main Cargo workspace |

See the [Rust design](../contributing/rust.md), [workspace manifest](https://github.com/glitch-trading/glitch-core/blob/main/Cargo.toml), and [Python package](https://github.com/glitch-trading/glitch-core/blob/main/python/pyproject.toml).

## Hyperliquid WebSocket session frames

`glitch-exec-hl::websocket::Session` registers normal-speed, full-precision
books and three-minute candles for verified native perpetuals. Market frames
require a matching acknowledgment. Book acknowledgments can include omitted or
null precision fields and omitted or false `fast`. Heartbeat replies accept
missing, null, or empty-object data.

Books require source age from zero through 5,000 milliseconds and one to
20 levels per side, or one to five when the frame marks itself fast. Candle
frames carry one to 5,000 rows. Each row has an aligned 180,000-millisecond
interval with an inclusive end and at least one trade. Candle updates can
include the forming bar. Consumers must check freshness again before use.
The wire schemas reject unknown and duplicate keys and use exact decimal
validation for market numbers.

Account state, frontend open orders, and client-ID order lookups use
correlated WebSocket info posts. Replies must match an outstanding request ID
and info type. Reply bodies retain their original JSON and still require
account-level identity, freshness, and schema validation before reconciliation.

A session permits eight outstanding posts and unacknowledged subscriptions
combined, 32 registered subscriptions, and 100 sent frames across any
60-second window, including pings. The serialized outbound frame limit is
8,192 bytes. A disconnect or response timeout invalidates the session and
drops pending requests. Protocol errors and breached limits remain latched
even if the transport later disconnects. There is no HTTP fallback.

The session is exercised with local fixtures. A live driver still needs to
bind each socket to a fresh session, schedule heartbeats and bounded reconnect
timing, discard market caches, and require journal reconciliation before
entries can resume. Uncertain submissions require a durable halt and must be
resolved by client ID without resubmitting.

## Position plans

Core stores V2 plans with saved source revisions. A plan describes intent. The dashboard's scalar strategy flow still uses a signed target. Saving a plan does not start a compound session.

[Core PR #898](https://github.com/glitch-trading/glitch-core/pull/898) proposes the legacy directive migration and compound journal described below. [Web PR #22](https://github.com/glitch-trading/glitch-web/pull/22) proposes version checks in the editor. Both are drafts. The journal examples exercise the storage API in tests. The runner does not call it.

### Format 2

The Core fixture at `crates/glitch-engine/fixtures/position-plan-v2/corpus.json` defines the wire contract. Valid cases include the expected canonical JSON and executable hash. Invalid cases apply a JSON Pointer replacement to a named base case.

Encode UTF-8 JSON using RFC 8785 canonicalization. Preserve array order. Sort a copy for display. Omit display names before hashing. Reject duplicate object members, unknown fields and versions other than 2. Use positive decimal strings for multipliers and normalize redundant zeros. Use integer basis points for allocations. A plan allows 65,536 bytes, up to 32 subscriptions, 8 groups and 8 legs per group.

A subscription names an instrument and event stream. Each group references a subscription as its trigger. The synthetic `basket` fixture observes BTC/USD on `venue_c`. It opens a BTC perpetual short and an ETH perpetual long, then buys SOL and ETH spot. The [worked example](../strategies/index.md#four-leg-example) uses different instruments. Each instrument includes venue, network, native ID, quote unit, settlement unit, multiplier and product. Futures require expiry in Unix milliseconds. Binary outcomes require a condition ID and outcome token. A catalog must verify their relationship before execution.

The group reports absolute entry notional in its valuation currency. Allocations can total up to 10,000 bps. Unallocated cash remains idle. Spot and outcome legs buy inventory. Perpetuals and futures can open long or short.

| Action | Effect |
| --- | --- |
| Open | Apply initial weights to a fresh instance. |
| Reduce | Reduce confirmed quantity by the requested fraction in basis points. |
| Rebalance | Specify every leg weight, including explicit zeroes to close legs. |
| Close leg | Target zero. Sell owned inventory or cover a short. Leave released cash idle. |
| Close group | Set every target to zero. |

Targets are paper instructions. They do not reserve capital or send orders.

### Saved strategies

List and detail responses expose `plan_metadata` with `format_version`, `readiness`, `warnings` and `legs`. Source-only revisions report `requires_binding`. A verified V2 revision reports `requires_compound_runner`. Detail includes the saved `position_plan` or null. The `sha256` in V2 metadata covers canonical JSON including display names. The executable hash omits display names. The strategy version hashes the original source bytes.

### Proposed legacy migration

Core #898 writes fixed-direction declarations to the existing `strategy_position_plans` table. It preserves source bytes, existing plans and pinned runs. Missing source rows and mismatched source digests leave the strategy visible with `invalid` readiness. If a legacy `runner_settings` table exists, the list response includes a `runner_review` warning for unreadable profiles or legacy coin and exchange settings. Migration starts no session.

Only Hyperliquid BTC, ETH and SOL perpetuals on mainnet or testnet qualify. A Polymarket pair requires mainnet and a fixed direction. Migrated fixed-direction plans report `requires_compound_runner`. Follow and paired directives report `requires_binding`. Follow can switch direction. A pair needs an exact outcome token. The signed targets appear in `plan_metadata.targets` for these unbound directives.

The migration fixtures live in `crates/glitch-feeds/src/strategies/legacy.json`. Read target rows in signal order −1, 0, +1.

| Original line 2 after `# orders: ` | Derived targets | Binding |
| --- | --- | --- |
| `hyperliquid mainnet BTC follow` | −1, 0, +1 | BTC perpetual, 10,000 bps |
| `hyperliquid mainnet BTC short \| polymarket YES 35 eth-up` | (0, 0), (0, 0), (−1, +1) | BTC short 6,500 bps and YES 3,500 bps. Resolve the exact token first. |

Fixed long opens on +1. Fixed short also opens on +1. Both flatten on 0 and −1. A placeholder, ambiguous directive or invalid split leaves `readiness` at `requires_binding` with empty `legs` and a code in `warnings`.

Use `expected_version` for optimistic concurrency. Editing a revision with a saved plan requires both `expected_version` and `position_plan`. Core #898 extends this protection to paired directives, including placeholders. The archive endpoint accepts no version. Pairs and multi-leg plans cannot be archived yet. Read the [editor conflict guide](../strategies/editor.md#version-conflicts) before retrying an edit.

### Proposed journal identity and recovery

Use one journal per venue, network and account alias. A run, strategy version, group key and instance number pin one executable plan hash. A different hash for that instance fails. The caller supplies the hash and a fresh instance number when reopening a group. The journal checks hash consistency within the instance. It cannot verify the hash against the plan itself. Within an instance, decisions identify each leg and its attempt number.

The journal compares the full intent on retry, including canonical decimal price and quantity, side, units, decision time and causal reference. Changing a field under the same client ID fails before the attempt is written. Legacy and compound attempts share one client ID namespace. Reusing an ID across the two returns `Duplicate`. An unresolved order blocks new attempts, including linked replacements, cancellations and compensation. A causal link requires a terminal parent on the same leg. Use the next attempt number and a decision number and timestamp at least as recent as the parent's.

The journal stores schema 1 attempts and appends events in arrival order. The caller supplies a separate sequence starting at 1 for each order. Source, receipt and effective times are Unix milliseconds. A venue execution ID and revision identify one fill per binding. Duplicate delivery keeps the first receipt. A correction increments the revision and replaces the previous economic contribution. Cash and quantity are unsigned amounts with a separate side. Fees remain grouped by unit.

| Trace | Result |
| --- | --- |
| Pending → accepted → partial → filled | Each execution contributes once. An overfill rolls back. |
| Pending → rejected | Terminal. Use a new attempt for another order. |
| Pending → unknown → restart → accepted → canceled | The late acknowledgement belongs to the original client ID. A late partial or full fill can still arrive after cancellation. |
| Instance 2 opens before a late fill for instance 1 | Only instance 1 changes. A duplicate of the same trade leaves quantity and cash unchanged. |
| Event 2 arrives without event 1 | Status remains unknown until the missing evidence arrives and passes replay. |

Pending and unknown orders can receive direct venue evidence. Accepted and partial orders can become unknown or canceled. A filled order accepts only a correction. These records grant no submission permission.

Check status before using totals. An unknown order can already include observed fills. Those totals are incomplete. Supply missing events through `observe` with their original sequence numbers. The journal checks transitions and fill sizes as the gap closes. Legacy `recover` refuses unresolved compound orders. An unfilled gap blocks new attempts. Automated venue reconciliation is unavailable.

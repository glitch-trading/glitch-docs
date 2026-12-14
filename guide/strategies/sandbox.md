---
title: Sandbox and look-ahead
description: Read evaluation limits and locate the first signal changed by a shorter history.
order: 30
---

# Sandbox and look-ahead

| Limit | Budget |
| --- | --- |
| Evaluation | 12 seconds wall time after the runner connects, with a separate 13-second connection deadline |
| Worker CPU | 2 CPU seconds |
| Memory | 128 MiB worker virtual address space and 128 MiB runner cgroup, with no swap |
| Input | 4 MiB serialized, 1–10,000 input events or 2–10,000 hourly candles with up to 10,000 funding events and 65,536 source characters |
| Worker output | One protocol byte plus one byte per input. Event replay reserves 2 for skipped inputs. Extra standard output can invalidate the result. |
| Supervisor | 130 seconds for archive reads, full-window and prefix evaluations, and paper replay of an hourly backtest |
| Stored replay result | 512 KiB before the enclosing report |

The worker runs without network access or writable storage. Treat errors as failed trials. Use the dashboard run error and log for diagnostics. See the [sandbox design](../architecture/sandbox-operations.md) for deployment details.

Both event replay and hourly backtests check prefixes. For an hourly backtest, the supervisor compares the full result with fresh evaluations on prefixes. For an event replay, the host-side `glitch.sandbox.evaluate_events` call makes the same comparison. For `n` inputs, events in a replay or candles in a backtest, the check uses the distinct lengths `max(1, n // 4)`, `n // 2`, `3 * n // 4`, and `n - 1`. Each prefix is its own runner lifetime, so one run takes up to 5 evaluations. A backtest prefix drops funding at or after the last included candle's end. The check stops at the first differing decision.

An event replay run through `evaluate_events` has no overall supervisor deadline. Each of its up to 5 evaluations gets 13 seconds to connect and 12 seconds to respond, and none is retried.

**Lookahead check failed at bar 3 on replay of 6 bars** means the fourth signal differed on a replay using the first six candles. An event replay reports the same message and counts events. Inspect the inputs used to calculate the fourth signal. A full-window average, the final candle, or funding from after the decision can change an earlier signal. A mismatch can also come from nondeterminism. Agreement covers only the cutoffs sampled.

---
title: Backups, restore and rollback
description: Keep the archive and research evidence together and validate recovery before switching the viewer or feeds service.
order: 40
---

| Volume | Recovery scope |
| --- | --- |
| `feeds-data` | Keep the archive, jobs database and research registry together. Feeds default to `registry.sqlite3` beside `jobs.sqlite3`. |
| `lab-data` | Preserve the settled viewer snapshot and sibling `artifacts/` together. |
| `terminal-tls` | If the terminal is enabled, protect this backup as private key material. |
| `strategy-socket` | Runtime socket. Recreate it as part of service startup. |

For a whole-volume backup, stop writers and keep a dated copy of the complete
volume, preserving ownership and permissions. Record the source revision, mode
and project name with the backup. Store the copy separately from the service's
disk. For a live registry-only snapshot use the documented
[Lab export procedure](../architecture/research-evidence.md). The export
verifies the registry and copies only its database. Retain the referenced
artifacts separately.

Restore into fresh volumes first. Check that UID 10001 can access the files,
that the registry and artifacts load, and that expected paper jobs and evidence
are present. Keep the original volumes until the restore has been checked.
Deploy updated images from a reviewed revision after backing up. Keep the prior
revision and image set available. If validation fails, stop the affected services
and use the previous reviewed image set with compatible data. If it needs older
data, restore the corresponding backup to fresh volumes before switching.

## Portfolio incident recovery

Use this runbook to decide whether there is enough evidence to proceed after an interruption. The drill uses fictional cash and inventory and needs no exchange credentials.

Dashboard source checked at [revision `6df663293bac7929cd163dd6733c93c97797b261`](https://github.com/glitch-trading/glitch-web/tree/6df663293bac7929cd163dd6733c93c97797b261). The portfolio route and emergency controls are pending [dashboard delivery](https://github.com/glitch-trading/glitch-web/issues/15). The state names and action labels below describe the paper workflow. Dashboard control behavior and the multi-venue rehearsal remain unverified. Last offline paper rehearsal: 2026-12-14.

### Decide from the evidence

Read from portfolio to custody account, strategy version, group instance, leg, order and fill. Match scope, snapshot revision and as-of time at every step. A stale overview can retain the last confirmed quantity. Use its timestamp and mark newer activity unknown until the evidence catches up.

| State | Observable symptom | Scope | Safe next action | Expected evidence | Escalate when |
| --- | --- | --- | --- | --- | --- |
| Healthy | Fresh inputs, complete projection, consistent revisions | Selected account and group | Inspect inventory and outstanding actions | Journal checkpoint and leg totals agree | Revisions or quantities disagree |
| Stale | Input age exceeds its limit or connection drops | Affected feed, conversion or snapshot | Hold new risk and retain last confirmed values | Fresh inputs and matching revisions after reconnect | Freshness stays outside its limit or scope is unclear |
| Blocked | Preflight or policy denies an operation | Request and applicable limit or permission | Record the denial and keep current exposure visible | Rejected request ID, reason and unchanged state | An authorized operator must resolve the policy or data failure |
| Pending | Request acknowledged, or submission outcome unknown | Order and its unfilled quantity | Keep the reservation and reconcile by ID before any retry | Confirmed fills plus terminal order evidence, or explicit unresolved status | The reconciliation window expires without a terminal result |
| Partially filled | Confirmed fill is smaller than the order | Leg and group, including imbalance | Pause new risk and account for the remainder | Unique fills, remaining size and settlement status | Pending fills can invalidate the reduction bound or imbalance exceeds the allowed window |
| Halted | Risk halt is latched | Named strategy, group or shared account | Keep halt in force and inspect existing inventory | Halt reason, scope and confirmed residual | Reset authority or safe reduction quantity is unclear |
| Intervention required | Conflicting fills, journal gap or inaccessible provider | Affected order through its account projection | Preserve evidence and wait for an authorized reviewer | A coherent revision with confirmed orders, fills and settlement | Immediately if identity, side or remaining exposure cannot be established |
| Closed | Confirmed inventory is zero and orders are terminal | Named group and all its legs | Check settlement, fees and residual dust before signing off | Final quantities, balances and terminal order evidence | Settlement, dust or a late fill contradicts closure |

Use this evidence path after an interruption. At each step, a gap leads to the stopping point in the table.

```text
Last confirmed checkpoint
        ↓ Match scope and revision
Orders, unique fills and settlement
        ↓ Confirm pending remainder
Residual inventory and safe action bound
```

Stop at the last confirmed checkpoint when evidence runs out. **Unknown** means silence, a timeout or inconsistent evidence. Keep the outstanding size in risk calculations. **Rejected** requires an explicit denial for the request. **Canceled** requires terminal evidence for the order remainder. Fills that landed before cancel confirmation still count.

### Read the balances

- Use the persisted opening equity at the UTC day boundary and the same cutoff, scope and reporting currency throughout. Separate deposits and withdrawals from performance. A restart or timezone change does not create a new baseline.
- Gross exposure adds absolute exposures. Net exposure sums signed exposures only within a compatible instrument and scope. Long 60 USD and short 40 USD of comparable exposure give 100 USD gross and +20 USD net. Distinct instruments and custody accounts retain their own exposure and collateral.
- Available cash is usable under the current policy. Reserved cash is committed to outstanding orders. Count each reservation once and retain worst-case open-order exposure until the remainder is terminal. Margin is collateral committed to positions or orders. Keep unsettled amounts separate until posting or delivery is confirmed.
- Realized P&L comes from closed quantity and its cost basis. Unrealized P&L uses the remaining quantity and current mark. Track fees and signed funding in their native currencies and check which amounts are posted. When a displayed total already includes fees or funding, avoid applying them again.
- Missing or stale FX leaves native balances visible and converted totals incomplete. Record the FX source and as-of time. A local strategy may use different attribution, marks, fees or cutoffs from an account total. The account can also include other strategies, external flows, funding, collateral and unsettled amounts.

### Recover a partial entry

1. Read the last confirmed snapshot and note mode, revision, account alias, group and order IDs. Inspecting evidence is read-only. Closing the browser or stopping the worker does not close inventory or cancel orders.
2. **Pause new risk** at the affected scope and verify the acknowledged pause in the journal. **Cancel outstanding** requests cancellation of a named remainder. Keep its reservation until terminal evidence arrives. Record each command request ID and wait for its outcome before issuing another command.
3. **Reconcile** compares persisted order and fill evidence at the same scope. Refreshing a view is read-only. A reconcile command may advance the recovery record from confirmed evidence. Match order identities and deduplicate identical fills by durable identity. If a replay through the last confirmed checkpoint omits a confirmed fill or reports conflicting quantities for a fill ID, stop at the last coherent checkpoint, keep outstanding reservations and escalate for manual review. Resume after an authorized reviewer can account for every confirmed fill and resolve any conflicting reports at the same scope. Recheck the revision and compute inventory from confirmed fills.
4. **Reduce** requests a bounded decrease in confirmed inventory. Verify side, quantity and pending exposure first. The maximum is the amount that reduces the position without crossing zero under any remaining possible fill. If that cannot be established, wait. **Flatten** requests closure of the named scope and may leave residual inventory. Require the projected residual and explicit confirmation before either action. An acknowledgement means the request was received. Verify fills and settlement before recording closure.

| Evidence gap | Stop and resume condition |
| --- | --- |
| Missing FX | Hold new risk that depends on the converted total. Resume after a fresh rate is attributable to the same snapshot. |
| Unresolved settlement | Keep proceeds unavailable. Wait for posting or escalate an overdue amount with the settlement reference. |
| Inaccessible provider | Keep the order outcome unknown and retain the reservation. Wait for terminal order and fill evidence. |
| Operator permission denied | Stop at the recorded rejection. Route the request to an authorized operator and preserve the original outcome. |
| Degraded journal | Stop commands and preserve the last coherent checkpoint. Resume review after replay or resync accounts for the gap without duplicate fills. |

### Paper recovery drill

Use a mock paper account `paper-a`, group `group-01` and spot order `order-01` for 5 units at 100 USD each. Opening cash is 1,000 USD, inventory is zero and the order reserves 500 USD. Fees, funding and FX changes are zero. Cash settlement is immediate in this fixture.

Start at 08:59 UTC and compute each row before checking the totals. A confirmed buy reduces cash by the fill value and releases the same amount from the order reservation. A confirmed cancellation releases the unfilled reservation. Available cash is cash minus the reservation.

| UTC | Event and decision | Cash (USD) | Reserved (USD) | Available (USD) | Units |
| --- | --- | ---: | ---: | ---: | ---: |
| 08:59 | Record the opening checkpoint with the 5-unit order outstanding. | 1,000 | 500 | 500 | 0 |
| 09:00 | Confirm `fill-01` for 2 units. Connection drops with 3 units unresolved. Pause new risk. | 800 | 300 | 500 | 2 |
| 09:01 | Local preflight rejects mock reduction `request-01` because the provider is unavailable. The entry remainder is still unknown. | 800 | 300 | 500 | 2 |
| 09:02 | Confirm late `fill-02` for 1 unit and ignore its duplicate notification. | 700 | 200 | 500 | 3 |
| 09:03 | Restart and replay unique fills. Stop with the 2-unit remainder pending until terminal evidence arrives. | 700 | 200 | 500 | 3 |
| 09:04 | Confirm cancellation of the 2-unit remainder and release the reservation. | 700 | 0 | 700 | 3 |
| 09:05 | Mock reduction `request-02` confirms and settles 3 units at 100 USD each. | 1,000 | 0 | 1,000 | 0 |

Use **Copy example** to save the fixture as `paper-recovery.mjs`, then run `node paper-recovery.mjs`. It prints one line per checkpoint with the UTC time, cash, reserved cash, available cash and inventory in table order. Stop the rehearsal if any checkpoint differs. Share the first mismatched row and its preceding event.

After the restart, the fixture rejects a replay that omits `fill-02`, reports it as 2 units instead of 1, or reports both quantities for the same ID. Each rejection leaves the order remainder unresolved and the last coherent checkpoint at 700 USD cash, 200 USD reserved, 500 USD available and 3 units. In an incident, share the replay and the last coherent checkpoint with an authorized reviewer before accepting a new checkpoint.

```js # check
import { strict as check } from "node:assert"

const price = 100
const orderUnits = 5
let fills = new Map()
const entryUnits = () => [...fills.values()].reduce((sum, units) => sum + units, 0)
let pending = orderUnits
let reduced = 0

function reconcile(notifications) {
  const confirmed = new Map()
  for (const [id, units] of notifications) {
    if (confirmed.has(id) && confirmed.get(id) !== units) return `conflicting fill ${id}`
    confirmed.set(id, units)
  }
  for (const [id, units] of fills) {
    if (!confirmed.has(id)) return `missing confirmed fill ${id}`
    if (confirmed.get(id) !== units) return `conflicting fill ${id}`
  }
  fills = confirmed
  pending = orderUnits - entryUnits()
  return "confirmed"
}

function ledger() {
  const units = entryUnits() - reduced
  const cash = 1000 - units * price
  const reserved = pending * price
  return [cash, reserved, cash - reserved, units]
}

function checkpoint(time) {
  console.log([time, ...ledger()].join(","))
}

function reduce(units, evidence) {
  if (!evidence.authorized) return "permission denied"
  if (!evidence.journalComplete) return "journal gap"
  if (!evidence.providerAvailable) return "provider unavailable"
  if (!evidence.fxComplete) return "missing FX"
  if (!evidence.settled) return "unresolved settlement"
  if (pending) return "order unresolved"
  if (units <= 0 || units > entryUnits() - reduced) return "outside reduction bound"
  reduced += units
  return "confirmed"
}

const complete = {
  authorized: true,
  journalComplete: true,
  providerAvailable: true,
  fxComplete: true,
  settled: true,
}

checkpoint("08:59")
const initial = [["fill-01", 2]]
check.equal(reconcile(initial), "confirmed")
checkpoint("09:00")
const beforeDisconnect = ledger()
check.equal(reduce(2, { ...complete, providerAvailable: false }), "provider unavailable")
check.deepEqual(ledger(), beforeDisconnect)
checkpoint("09:01")

const notifications = [...initial, ["fill-02", 1], ["fill-02", 1]]
check.equal(reconcile(notifications), "confirmed")
checkpoint("09:02")

check.equal(reconcile(notifications), "confirmed")
const beforeCancellation = ledger()
check.equal(reconcile([...notifications, ["fill-02", 2]]), "conflicting fill fill-02")
check.deepEqual(ledger(), beforeCancellation)
check.equal(reconcile(initial), "missing confirmed fill fill-02")
check.deepEqual(ledger(), beforeCancellation)
check.equal(reconcile([...initial, ["fill-02", 2]]), "conflicting fill fill-02")
check.deepEqual(ledger(), beforeCancellation)
check.equal(reduce(3, complete), "order unresolved")
check.deepEqual(ledger(), beforeCancellation)
checkpoint("09:03")

pending = 0
checkpoint("09:04")
const beforeReduction = ledger()
for (const [flag, reason] of [
  ["authorized", "permission denied"],
  ["journalComplete", "journal gap"],
  ["fxComplete", "missing FX"],
  ["settled", "unresolved settlement"],
]) {
  check.equal(reduce(3, { ...complete, [flag]: false }), reason)
  check.deepEqual(ledger(), beforeReduction)
}
check.equal(reduce(4, complete), "outside reduction bound")
check.deepEqual(ledger(), beforeReduction)
check.equal(reduce(3, complete), "confirmed")
check.deepEqual(ledger(), [1000, 0, 1000, 0])
checkpoint("09:05")
```

### Share evidence safely

Keep UTC timestamps, mode, tested revision, source ages, state transitions and rejection reasons. Substitute consistent aliases for accounts, orders, groups and fills. Replace quantities and balances with mock figures. Crop or redact credentials, authorization headers, session IDs, wallet addresses, private endpoints, personal data and private paths. Check the URL bar and background panels before sharing a screenshot.

Treat dashboard state as a projection and command acknowledgement as a receipt. The command service must verify operator permission and current scope. Stop at a denial or evidence gap and retain the request outcome. The drill exercises these decisions in memory.

## Intent log torn-record repair

The [intent log](https://github.com/glitch-trading/glitch-core/blob/main/crates/glitch-journal/src/intent_log.rs)
in `glitch-journal` is a preallocated file of 256-byte slots. Each slot carries a CRC-32 checksum.
If a power loss or crash interrupts an append, the final record can be left torn. `IntentLog::open`
then returns `TornRecord` and refuses to open the log. That failure is closed: nothing replays
and no new intent is admitted. This section explains how to roll the log forward.

The order send path is not yet wired to the intent log
([glitch-core#1006](https://github.com/glitch-trading/glitch-core/issues/1006)). Until it is, this
procedure applies to test logs and rehearsals only.

### Why a torn slot never produced a permit

`Journal::record_logged_intent` issues a `SendPermit` only after `IntentLog::append` has
returned. `append` writes the slot and returns success only after `sync_data` completes. A crash
before that point ends the process before any permit exists, so this process never sent the
torn intent. Appends are sequential. After an append fails, the log returns `LogUncertain` to
every later append until it is reopened and rescanned. Each earlier record was therefore durable
before the next one started, and only the final used slot can be torn by a crash.

The reverse does not hold. A record can be complete on disk even though its append reported an
I/O error and issued no permit. That record reopens as a valid intent, and projection records it
as pending. It then needs reconciliation by client ID like any other unknown send. Do not remove
it.

### Slot layout

| Slot | Contents |
| --- | --- |
| 0 (header) | `GJIL`, version (u32 LE), capacity (u64 LE), 16-byte log ID, market code, network, account, zero padding, CRC-32 (LE) of the first 252 bytes |
| `k + 1` (record `k`) | `GJIR`, record index `k` (u64 LE), side, reduce-only flag, client ID, instrument, price, quantity, zero padding, CRC-32 (LE) of the first 252 bytes |
| Unused | 256 zero bytes |

Text fields are a one-byte length followed by UTF-8 bytes. The file size is always
`(capacity + 1) × 256` bytes. Record `k` starts at byte offset `(k + 1) × 256`.

### Roll forward

1. Stop the process that owns the log. An open log holds an exclusive file lock, and a second
   open returns `Locked`. Do not delete the file or create a replacement. A new log gets a new log
   ID, and the journal refuses it with `Binding`.
2. Copy the log aside with a UTC timestamp in its name and keep the copy as incident evidence.
3. Run the inspector below against the copy. It only reads the file. Continue only if it prints
   `roll-forward candidate`. For any other result, stop and escalate to an authorized reviewer
   without editing the file. A damaged header, a size mismatch, a record with a valid checksum but
   the wrong index, an empty slot before a used record, or a torn record that is not the final
   used record means corruption, not a torn append. `open` refuses a wrong-index record with
   `Format`, not `TornRecord`.
4. Before editing, confirm with the venue that it has no order or fill for the bound account under
   the printed client ID. That ID is taken from unverified bytes, so it may be garbled. In that
   case, reconcile every open order and fill on the account against the journal instead. If the
   venue shows the torn intent, stop and escalate, because that contradicts the permit ordering
   above.
5. Zero exactly the reported slot in the live file, with `INDEX` set to the reported record index:

   ```sh
   dd if=/dev/zero of=intent.log bs=256 seek=$((INDEX + 1)) count=1 conv=notrunc,fsync
   ```

   Never truncate or shorten the file, because `open` checks the size against the capacity. Never
   rewrite a checksum to make the torn record pass.
6. Run the inspector on the live file again. It must print `no torn record`, and the used count
   must have dropped by one.
7. Restart the process. `open` replays the remaining records. Project the log into the journal
   with `Journal::project` before admitting new intents. Projection records every replayed intent
   that the journal did not already hold as pending. `record_logged_intent` returns `Unresolved`
   while any of these holds:

   - the log has not been projected since it was opened or last appended to;
   - an intent's latest state is pending, accepted, unknown or open;
   - a position attempt's latest state is pending, accepted, partial or unknown, it has no events
     yet, or its event sequence has a gap.

   Reconcile every client ID listed by `Journal::unresolved` with the venue before new intents go
   through. Issue new intents under fresh client IDs, not the torn one.

```python
import sys, zlib

SLOT = 256


def valid(slot, magic):
    return slot[:4] == magic and zlib.crc32(slot[:252]) == int.from_bytes(slot[252:], "little")


data = open(sys.argv[1], "rb").read()
header = data[:SLOT]
if not valid(header, b"GJIL"):
    sys.exit("header invalid: escalate, do not edit")
capacity = int.from_bytes(header[8:16], "little")
if len(data) != (capacity + 1) * SLOT:
    sys.exit("file size does not match capacity: escalate, do not edit")
kinds = []
for index in range(capacity):
    slot = data[(index + 1) * SLOT : (index + 2) * SLOT]
    if not any(slot):
        kinds.append("empty")
    elif not valid(slot, b"GJIR"):
        kinds.append("torn")
    elif int.from_bytes(slot[4:12], "little") != index:
        kinds.append("wrong index")
    else:
        kinds.append("valid")
used = [i for i, kind in enumerate(kinds) if kind != "empty"]
torn = [i for i, kind in enumerate(kinds) if kind == "torn"]
wrong = [i for i, kind in enumerate(kinds) if kind == "wrong index"]
print(f"capacity {capacity}, used {len(used)}, torn {torn}, wrong index {wrong}")
if wrong:
    sys.exit(f"record {wrong[0]} has a valid checksum but the wrong index: Format corruption, escalate, do not edit")
if used != list(range(len(used))):
    sys.exit("empty slot before a used record: corruption, escalate, do not edit")
if not torn:
    print("no torn record: do not edit")
elif torn == [used[-1]]:
    index = torn[0]
    slot = data[(index + 1) * SLOT : (index + 2) * SLOT]
    hint = slot[15 : 15 + slot[14]].decode("ascii", "replace")
    print(f"roll-forward candidate: record {index} at byte offset {(index + 1) * SLOT}")
    print(f"unverified client ID bytes: {hint!r}")
else:
    sys.exit("torn record is not the final used record: escalate, do not edit")
```

Save it as `inspect_intent_log.py` and run `python3 -I inspect_intent_log.py <copy>`. It exits
non-zero when the file must not be edited.

### Evidence

The core tests `torn_final_record_is_refused_not_replayed` and
`zeroing_a_torn_final_slot_rolls_forward` in
[`intent_log.rs`](https://github.com/glitch-trading/glitch-core/blob/main/crates/glitch-journal/tests/intent_log.rs)
cover refusal and roll-forward. On 2026-12-24 the procedure above was rehearsed against a
capacity-8 log written by `glitch-journal` at revision
[`b28bea06`](https://github.com/glitch-trading/glitch-core/tree/b28bea065586d98cfa722476f5bb0157435666d2)
with two records:

| Case | Inspector | `IntentLog::open` after the step |
| --- | --- | --- |
| Checksum of record 1 zeroed | `roll-forward candidate: record 1 at byte offset 512` | `TornRecord` |
| Slot 2 zeroed with the `dd` command | `no torn record`, used 1 | Opens with `client-1`; appending `client-3` succeeds |
| One byte of record 0 flipped, record 1 intact | `torn record is not the final used record`, exit 1 | `TornRecord`; zeroing slot 1 anyway gives `Format` |
| Header capacity byte flipped | `header invalid`, exit 1 | Not run |
| File cut to 2048 bytes | `file size does not match capacity`, exit 1 | Not run |

On 2026-12-25 the inspector and step 7 were checked again against `glitch-journal` at revision
[`448bd935`](https://github.com/glitch-trading/glitch-core/tree/448bd93561c4cd6dcbcccf270cb77fef38907dbc).
The core test `structural_damage_is_refused` covers the wrong-index case.

| Case | Inspector | `IntentLog::open` |
| --- | --- | --- |
| Record 0 copied over record 1 | `record 1 has a valid checksum but the wrong index`, exit 1 | `Format` |
| Three records, slot of record 1 zeroed | `empty slot before a used record`, exit 1 | `Format` |

A log with one appended but unprojected intent was reopened, and `record_logged_intent` was
called for a new client ID after each step. It returned `Unresolved` before projection, then with
the replayed intent pending, accepted, unknown and open. It succeeded once that intent was
reconciled as canceled. The next call returned `Unresolved` again, because the log had not been
projected since that append. Position attempts were not exercised; their conditions come from the
journal's unresolved-order index.

The rehearsal used a local file on one filesystem. It does not show that a given disk or
filesystem honours `fsync` through a power loss.

## Fill watch clock halts

`FillWatch` in
[`glitch-exec-hl`](https://github.com/glitch-trading/glitch-core/blob/main/crates/glitch-exec-hl/src/fill_watch.rs)
compares the account stream with the venue fill list up to a watermark saved in the journal. Only
the venue account time (`ExchangeTime`) moves the watermark. Each check subtracts the grace period
from venue time to get the cutoff. If the cutoff is more than `max_jump_ms` past the watermark, or
the watermark is more than `max_jump_ms` past venue time, the check halts the account and returns
`ClockJump` ("venue time and fill watermark differ past the jump bound"). A fill disagreement
returns `Mismatch` instead. Without this bound, a mis-scaled time would save a far-future
watermark, and every later fill would be counted as an unverified replay and never checked.

No operator command opens the fill watch yet
([glitch-core#1007](https://github.com/glitch-trading/glitch-core/issues/1007)). This section
applies to callers of the library and to rehearsals.

### Opening values

- `start_ms` is a venue time in milliseconds. It applies only when the journal has no saved
  watermark. After that, the saved watermark wins.
- A `start_ms` of 0 halts at the first real check with `venue time jumped past the allowed skew`.
- A microsecond value (the venue time × 1000) halts at the first check with
  `fill watermark is ahead of venue time past the allowed skew`. No watermark is saved.
- `max_jump_ms` must be positive. `FillWatch::open` rejects 0 with `InvalidWindow`.

Recover from a bad `start_ms` by fixing the caller, releasing the halt and opening the watch again
with the venue time of the moment it should start checking.

### Outage longer than the bound

A real outage longer than `max_jump_ms` halts with `venue time jumped past the allowed skew`.
Releasing the halt alone does not recover. The watermark has not moved, so the next check halts for
the same reason.

1. Review the outage: when the process stopped and which venue fills fall between the saved
   watermark and the current venue time.
2. Release the halt with the confirmed halt reason.
3. Open a new `FillWatch` with a `max_jump_ms` that covers the outage. Keep the usual `start_ms`;
   the saved watermark is used.
4. Record the subscription replay with `FillWatch::record` before the first check. Every fill
   made during the outage must come back as `Pending`.
5. Run the check with the venue fills from the watermark to the current venue time. This check still
   compares the whole outage window. A venue fill that the replay did not deliver halts with
   `venue fill is missing from the account stream`. Treat that as a fill mismatch, not a clock
   problem.
6. After the check passes and the watermark advances, open the watch again with the usual
   `max_jump_ms`, so a later jump halts again.

### Evidence

The core tests `a_microsecond_start_halts_at_the_first_check`,
`a_zero_start_halts_at_the_first_real_venue_time`, `a_zero_jump_bound_is_rejected` and
`an_outage_past_the_bound_recovers_only_by_reopening_with_a_larger_bound` in
[`fill_watch.rs`](https://github.com/glitch-trading/glitch-core/blob/main/crates/glitch-exec-hl/tests/fill_watch.rs)
cover these cases. On 2027-01-02 the steps above were rehearsed against `glitch-exec-hl` at revision
[`10330ff3`](https://github.com/glitch-trading/glitch-core/tree/10330ff3d2bdcb12eb02cf434862ec928748e2ed).
The rehearsal used venue times near 1,767,000,000,000 ms, a 5-second grace period, a 10-minute bound
and a one-hour outage with one fill:

| Step | Result |
| --- | --- |
| Open with `max_jump_ms` 0 | `InvalidWindow` |
| Microsecond `start_ms`, first check | `ClockJump`, `fill watermark is ahead of venue time past the allowed skew`, no watermark saved |
| `start_ms` 0, first check | `ClockJump`, `venue time jumped past the allowed skew` |
| Venue-ms `start_ms`, first check | Passes |
| Check after the one-hour outage | `ClockJump`, `venue time jumped past the allowed skew` |
| Release only, same check again | `ClockJump`, same reason |
| Reopen with a two-hour bound, no replay | `Mismatch`, `venue fill is missing from the account stream` |
| Release, reopen with a two-hour bound, replay, check | Passes; watermark moves to venue time minus grace |
| Reopen with the 10-minute bound, check a minute later | Passes |
| Next check 20 minutes later | `ClockJump` |

---
title: "Dashboard strategy sandbox"
description: "Sandbox job lifecycle, threat model and operations."
order: 236
---

The [feeds Compose deployment](../operations/compose-deploy.md) starts a separate strategy
runner. A draft is a script, not a class. It starts with one `trigger(kind, setting)`
line, optionally followed by `risk(...)` limits, and assigns `target` to −1, 0 or 1 each
time the trigger matches. The [Python strategy API](../strategies/python-api.md) lists
the inputs and limits. The runner returns one decision per input. Classes and functions
can hold helper code. A draft with no leading trigger, such as the earlier class with
`signal(batch, params)` returning an `array('b')`, is rejected. Prices and funding use `Decimal`.

## Job lifecycle

The trusted feeds supervisor reads the archive and sends only the selected
hourly rows, parameters and draft source. The channel is a Unix stream socket
in a dedicated named volume. Feeds creates a listener for each evaluation
and unlinks it immediately after accepting the runner. The runner mounts the
volume read-only and has no Docker API, archive, ledger, job database or
secret mounts. The project supports one feeds instance and one runner.

Docker starts the runner with networking disabled. Each lifetime accepts one
evaluation, either an event replay or an hourly backtest, run on the full input or on one
of its prefixes, and then exits. Docker
restarts it with fresh process and network namespaces and fresh container
mounts. No evaluation shares a procfs mount with its predecessor. The trusted
runner waits until it has been up for at least 10.1 seconds to avoid Docker's
restart backoff. Each listener allows up to 13 seconds for each runner to
connect and 12 seconds for each evaluation to respond, and fails the run if any
runner is unavailable. For an hourly backtest the listener is the feeds
supervisor. The Rust service gives the full backtest supervisor 130 seconds,
including archive reads and native replay, so backtests can take longer than
a single evaluation. An event replay runs host-side through
`glitch.sandbox.evaluate_events`, which listens itself and has no overall
supervisor deadline.

The runner sends each evaluation to a disposable process over pipes. That
process inherits only those pipes and a null stderr, and starts with an empty
environment. The supervisor is PID 1 and disables dumpability before
accepting data. The worker shares its UID 10001, so the protection of PID 1
uses the kernel's non-dumpable process checks even when Yama is permissive.
There is no init wrapper or healthcheck process in the runner. Do not exec
other processes into a runner that can accept strategies. An allowlist
seccomp filter denies sockets, process creation and IPC before authored code
runs. Only read-only descriptor queries are allowed through `fcntl`, which
prevents the worker from using inherited pipes to direct asynchronous signals
at PID 1. Each worker requires Landlock ABI 3 or later and installs a
filesystem policy before loading the draft. It permits reads of the Python
runtime, system libraries and `/app`. The worker cannot open files or list
directories under `/proc`, `/sys` or `/etc` and cannot write to the filesystem.
The runner has no writable scratch, checks that `/tmp` is read-only, and masks
`/dev/mqueue` with a read-only mount. A closed socket cancels active work.
The runner has a 12-second job budget, and each worker has a two CPU second
limit. The Compose cgroup limits memory to 128 MiB with no swap, CPU to one
core, and PID count to 16. Per-worker limits also cap virtual address space,
file size and descriptors. Before accepting a job, the supervisor checks
the actual cgroup v2 memory, swap, CPU and PID limits, verifies loopback is
the only interface, and rejects a writable message-queue mount.

Inputs are limited to 4 MiB and 65,536 source characters. An hourly backtest takes
2 to 10,000 hourly candles and up to 10,000 funding events. An event replay takes
1 to 10,000 events of any trigger kind and no funding, and it returns decisions
without fills or metrics. For an hourly backtest, Feeds accepts only exact-length
signal vectors. For an event replay, `evaluate_events` accepts only an exact-length
decision vector, with a separate marker for a skipped event. Both then replay the draft
on prefixes at roughly 25%, 50%, 75% and one input before the end, deduplicating short
inputs, counting events or candles. A backtest prefix also excludes funding from its
last candle's end onward. Each prefix is its own runner lifetime, so one run takes up
to five evaluations. Feeds reports the first mismatch of a backtest and aborts, and
`evaluate_events` raises a look-ahead error at the first mismatch of an event replay.
Agreement applies only to sampled cutoffs. For a backtest, the trusted
feeds supervisor compares the vectors and computes native paper fills and
metrics from the validated signals, caps its report, and leaves results in the
existing journal with `live_eligible: false`. An event replay returns its decisions
to the caller and no feeds endpoint serves it.

## Threat model and operations

Treat authored Python as hostile and the image, feeds supervisor, Docker
daemon, Linux kernel and host operator as trusted. Socket access is scoped
to the two services via the named volume. Keep the runner's default Docker
seccomp and host LSM profile enabled. A kernel-level escape could expose other
containers, including feeds archives, ledgers and the jobs database, as well
as host files, credentials or the Docker daemon. Containerization
does not provide a separate kernel. Landlock restricts file content and directory
enumeration. A metadata lookup can instantiate a procfs inode even without
write access. Each evaluation gets its own container mounts, and workers
cannot read shared cgroup counters. They can still observe clocks, their own
latency, and some metadata. The sampled comparison cannot establish causality
or rule out timing channels through the shared kernel or host. Use a dedicated
host or VM to limit the scope of a kernel escape.

From the same Compose project, `docker compose stop strategy-runner` disables
backtest execution while leaving feeds available. Restart it with
`docker compose up -d strategy-runner`. During each evaluation, the feeds
supervisor, or the host process running an event replay, holds an exclusive lock
on `/var/lib/glitch/strategy-runner.lock` in the feeds data volume. Keep this lock file in place while feeds runs.
The runner cannot access it, even though read-only mounts permit file
locking on the shared socket volume. If the supervisor dies before accepting
the runner connection, the kernel releases the lock and the next evaluation
removes the orphaned socket. A busy lock, an unavailable lock file or an
unexpected file at the listener path fails the trial. Keep the socket volume
dedicated to these two services, with feeds as its sole writer. Keep the archive
volume on rollback.

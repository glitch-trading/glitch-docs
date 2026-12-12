---
title: "Python core archive"
description: "Where the frozen Python core lives and how its provenance is checked."
order: 229
---

Freeze commit: `73216fdd75689333687c485496b00b00ea130e8a`

The former Python engine, venue integrations, operator CLI, tests, and locked
SDK dependencies lived under `legacy/` after the Rust migration. The published
`python-final` tag contains the last active Python core and its original
tooling and dependency lock.

```sh
git fetch origin tag python-final
git show python-final:quant/execution.py
git worktree add ../glitch-python python-final
```

The [final manifest](https://github.com/glitch-trading/glitch-core/blob/main/provenance/python-final.sha256) retains the SHA-256
hashes and original paths at the freeze. Earlier studies can refer to different source bytes.

The [initial manifest](https://github.com/glitch-trading/glitch-core/blob/main/provenance/python-initial.sha256) records the earlier
snapshot at `c707bbf76ceeef3ef63773a4710e65250b799619`. The initial manifest
bytes are part of the existing run identities. The archived study reports and
their provenance files are preserved at
[commit fc8d8cb](https://github.com/glitch-trading/glitch-core/tree/fc8d8cb10dad45334707401ee9241c6a9ea6d1a1/docs/experiments).

The [pre-removal checkout][pre-removal] also preserves the later regression
harnesses for the archived core. To run a historical recipe from the
hardening ledger, use a separate checkout with the
original dependency lock and the harnesses from that revision.

```sh
git worktree add ../glitch-archive 79b7b70a3bdc2ae1b57cc28b471e43eaa20df864
```

[pre-removal]: https://github.com/glitch-trading/glitch-core/tree/79b7b70a3bdc2ae1b57cc28b471e43eaa20df864

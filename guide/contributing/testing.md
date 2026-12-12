---
title: Testing changes
description: Choose checks for reproducibility, rejection behavior, provider responses, and container integration.
order: 4
---

# Testing changes

Run the [pre-push check](https://github.com/glitch-trading/glitch-core/blob/main/justfile) and check the golden archive against
the base branch from the repository root.

```sh
just verify
python3 -m tools.golden.export verify --base origin/main
```

| Check | What it exercises |
| --- | --- |
| Golden fixtures | Compare fixed inputs and exact expected outputs, including rejection cases. The archive check verifies digests and the unchanged manifest prefix. Follow the [fixture procedure](golden-fixtures.md) when appending a version. |
| Property tests | Generate inputs and check an invariant across them. The impact-model tests check that estimated cost is monotone and inferred capacity respects the cost budget. |
| Provider fixtures | Substitute recorded responses at network edges in tests. Run the normal parsing and archive paths. Fixtures stay in tests and never reach a running service. |
| Container checks | CI does not build the feeds, Lab or strategy runner images. Run `just check-feeds-container` and `bash deploy/check-recordings-container.sh` locally with Docker before changing deploy files, the sandbox or container wiring; set `GLITCH_WEB_DIR` if glitch-web is not at `../glitch-web`. The feeds check builds the images, starts them with an empty archive and a Lab registry made by `glitch-lab init`, and blocks outbound traffic. It checks container hardening, strategy sandbox isolation, proxy token, Host and Origin rejections, and that every read API returns empty live state with no mock fields. A sync must fail with a network error. `just check-feeds-container --network` allows outbound traffic and instead backfills three days of Binance spot BTCUSDT hourly candles and checks all 72 buckets are covered. The [workflow](https://github.com/glitch-trading/glitch-core/blob/main/.github/workflows/ci.yml) still checks the container terminal. |

Add rejection and accounting regressions before changing financial behavior.
For an example, run the [paper-sizing tests](https://github.com/glitch-trading/glitch-core/blob/main/crates/glitch-risk/tests/paper_sizing.rs).

```sh
cargo test --locked --offline -p glitch-risk --test paper_sizing
```

One fixed test expects a modeled impact rate of 0.002 on a notional of 10,000,
so the modeled cost is 20. This checks arithmetic on synthetic inputs. It
provides no evidence of real fills, profitability, or live eligibility.

---
title: "EVM quote sampling"
description: "Sample EVM quotes and swap logs at one pinned block."
order: 242
---

The operator command `glitch-feeds evm-pamm-sample` (see
[sampler settings](feeds-backend.md#collect-a-configured-pamm-snapshot))
samples configured quoters. ETH means WETH in the EVM calls.

A comparison reads the chain ID and block once, uses the block timestamp as
source time, and pins each simulation to the resolved header hash with EIP-1898
`requireCanonical: true`. Swap logs use that same hash. A missing or malformed
hash stops sampling. Providers that reject the hash selector produce a failed
sample.

The first supported shape is
[`IQuoterV2.quoteExactInputSingle`](https://github.com/Uniswap/v3-periphery/blob/main/contracts/interfaces/IQuoterV2.sol).
The ABI shape is a calling convention for the configured contract. It
provides no evidence that the underlying venue uses a Uniswap curve.
A quote returns the simulated token output and quoter-reported gas units as
hex quantities. The input is a decimal string in raw token units. Configured
fee pips (millionths) label the ABI parameter. They are not independent
evidence of the fee charged, and the sampler does not deduct them again.
When the header includes `baseFeePerGas`, the sampler multiplies the quoter's
gas estimate by the block base fee and reports the result in wei. This is the
base-fee component only. Priority fees, router overhead, and chain-specific
charges are unavailable. If the header omits the base fee, the estimate is
unavailable.

A failed sample has a reason and no amount. JSON-RPC error code 3 on a call
is classified as a revert. Other well-formed error codes remain RPC errors.
A transport rate-limit signal stops the ladder and marks its remaining
samples unavailable. These exact-input observations cover only the requested
sizes and do not imply an interpolated curve, executable bid/ask at a
common base size or cumulative depth.

The report also includes one `swap_logs` observation per venue. A venue
without a configured event source reports `not_supported`. The event
source binds an emitter and token order independently of the quoter. The
allowlisted event layout is the
[Uniswap v3 Swap event ABI](https://github.com/Uniswap/v3-core/blob/main/contracts/interfaces/pool/IUniswapV3PoolEvents.sol).
Sharing this event ABI says nothing about the venue's pricing mechanism.

The log request filters by the pinned header hash, emitter and event topic.
Returned logs must match the block and emitter, be non-removed and have
unique log indices. Observations are sorted by log index. Amounts are positive
decimal strings in raw token units, with direction derived from signed pool
balance deltas. A successful empty block returns an empty list. Malformed or
oversized batches are unavailable. Quote results survive log failures. A rate
limit stops subsequent reads, including logs when it occurred during quoting.
This is one-block coverage. The logs do not establish execution costs
or confirm the simulated quotes. Receipts and separately itemized swap fees
are unavailable from the allowlisted event layout.

Further work includes exact on-chain v2 reserves and pricing, bounded HTTPS
transport, operator configuration, live swap logs, gas costs and shared
market API and dashboard integration. Hooks and other curves are outside
this scope. Solana would need its own read transport, slot and commitment
semantics, program-specific account and simulation decoders, and separate
fee accounting.

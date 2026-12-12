---
title: "Adaptive replay and trial census"
description: "Adaptive replay, prequential scores and trial census for estimator callers."
order: 206
---

## Replay available to estimator callers

[`adaptive_replay::replay`](https://github.com/glitch-trading/glitch-core/blob/main/crates/glitch-stats/src/adaptive_replay.rs)
takes chronological decisions with point-in-time features and optional
labels stamped with their actual availability. It predicts before
applying labels that become available at the same millisecond. Earlier
releases update the learner in release order, with ties following input
row order. A label with unknown availability stays unresolved. The
caller owns feature provenance and should use observed label availability
when it differs from scheduled settlement.

The generic replay performs no monetary conversion or floating-point
arithmetic. It returns predictions in decision order for a caller to
score against the corresponding outcomes. Estimator formulas,
learner-specific handling of simultaneous updates, and study declaration
and ledger integration remain separate review items.

## Synthetic prequential scores

[`adaptive_scoring::evaluate`](https://github.com/glitch-trading/glitch-core/blob/main/crates/glitch-stats/src/adaptive_scoring.rs)
runs the existing replay with a binary probability learner and scores each
saved prediction against the label from the same decision row. Declare an
exclusive cutoff. Every decision must precede it, and only outcomes released
before it enter the scoring cohort. A label can therefore score its saved
forecast even when it arrived too late to train any subsequent prediction.
The report counts unresolved rows and releases at or after the cutoff
separately. An empty scoring cohort returns an error.

Label provenance is fixed to synthetic and the fixture release time serves
as the scorer's settlement timestamp. The configured base rate must have
been available by the first scored forecast. The probability inputs and
score diagnostics use binary64. Timestamps, counts and bin indices are
integers. This slice contains no financial amounts or financial conversions.

## Archived label timing

`adaptive_scoring::evaluate_archived` keeps the declared settlement boundary
separate from observed outcome availability. Settlement must follow the
decision, and a known outcome must arrive at or after settlement. Only
availability controls training and cutoff membership. Unresolved outcomes
stay unresolved even after settlement.

The caller supplies independently verified archive provenance for each row.
A scoring cohort carries one explicit label source. Hyperliquid proxy labels
retain the proxy marker in the report. Polymarket settlement rows require
midpoint and ask probabilities known by the decision timestamp. The adapter
checks timestamps and probability ranges. Contract identity, exact payoff
rules, and timestamp evidence belong to the archive importer.

The adapter uses binary64 for probabilities and score diagnostics. Timestamps
and counts are integers. No financial amounts cross this interface. The
regression fixtures exercise archived row shapes with invented timestamps
and outcomes. Market archive ingestion and study ledger integration remain
open.

## Synthetic trial census

[`adaptive_trials::run_synthetic`](https://github.com/glitch-trading/glitch-core/blob/main/crates/glitch-stats/src/adaptive_trials.rs)
takes an ordered declaration of named variants with typed parameters and
one scoring configuration. Validate trial IDs before initializing any
learner. Each declared variant receives the same synthetic rows and gets
one result in declaration order. Initialization errors and replay or
scoring errors stay in the report alongside completed scores. The report
includes the original declaration, including the parameters of failed
variants. Use a strict parameter type with `serde(deny_unknown_fields)`.

This in-memory report is a synthetic fixture for trial accounting. A
market study still needs the durable Lab declaration and ledger, data and
code provenance, and independently verified label timing. Score metrics
and probabilities use binary64. Timestamps and counts are integers.
Parameter types define their own representation. No monetary inputs cross
this interface.

## Archived trial census

`adaptive_trials::run_archived` adds a declared label source to the same
ordered trial census. Each initialized learner is scored against the same
archive and cutoff. Scoring failures, including a mismatch between the
declared source and archived rows, retain their trial slots. The report
keeps the declared source even when every trial fails.

This is an in-memory report. An independently verified archive importer
and the durable Lab ledger remain prerequisites for market studies.
The regression fixtures use invented data. Probabilities and score
diagnostics use binary64. Timestamps and counts are integers. No
monetary amounts cross the interface.

## Durable synthetic trial ledger

[`adaptive_study::run_synthetic`](https://github.com/glitch-trading/glitch-core/blob/main/crates/glitch-lab/src/adaptive_study.rs)
freezes the full ordered trial list in a new Lab registry before initializing
a learner. Every cell records its parameters, scoring settings, dataset and
provenance digests. The caller supplies the evaluator digest covering the
implementation and learner factory. The runner verifies the local files
before replay. Decisions and observed label releases must lie inside the
declared half-open coverage range. The exclusive scoring cutoff may coincide
with the end of coverage.

Scored cells store the existing strict scoring report under
`synthetic_adaptive_v1`. Rejected inputs and trials retain their ledger slots
and failure reasons. Probabilities and score diagnostics use binary64.
Timestamps and counts are integers. The fixture contains no financial
amounts, and this entry point is for synthetic research.

## Durable archived trial ledger

`adaptive_study::run_archived` freezes the full variant list with an
explicit label source, cutoff, evaluator digest, and archive and provenance
digests. The same verified local bytes are evaluated for each cell. The
half-open coverage interval includes decisions, scheduled settlement and
known releases. The cutoff may equal the coverage end. A settlement after
the cutoff can still appear in the archive and its unresolved outcome remains
unscored. The scorer uses label availability for training and scoring.

Completed cells store the scoring report under `archived_adaptive_v1`.
Input, initialization and scoring failures retain their declared cells with
the recorded reason. A proxy report carries the Hyperliquid proxy source.
The fixtures use invented archive rows. The caller must independently verify
the source, payoff identity and timestamps before running a market study.
Reused market history is exploratory.

Probabilities and score diagnostics use binary64. Timestamps and counts are
integers. This interface takes no monetary amounts.

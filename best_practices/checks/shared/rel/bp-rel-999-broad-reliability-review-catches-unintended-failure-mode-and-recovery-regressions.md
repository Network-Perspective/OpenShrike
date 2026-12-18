---
id: bp-rel-999
title: Broad reliability review catches unintended failure-mode and recovery regressions
domain: rel
language: shared
app-type: [any]
status: active
sources:
  - type: article
    title: Google Engineering Practices - Code Review Developer Guide
  - type: book
    title: Looks Good to Me: Constructive Code Reviews
  - type: article
    title: Modern Code Review Research - Google & Microsoft Studies
  - type: book
    title: Release It!
  - type: article
    title: AWS Builders' Library
  - type: book
    title: Site Reliability Engineering
  - type: book
    title: "The Site Reliability Workbook: Practical Ways to Implement SRE"
  - type: book
    title: Designing Data-Intensive Applications
  - type: book
    title: Java Concurrency in Practice
---

# bp-rel-999: Broad reliability review catches unintended failure-mode and recovery regressions

## Intent
Catch reliability regressions that appear when a change updates the main path but leaves adjacent failure, recovery, lifecycle, or concurrency behavior inconsistent. This is the broad final sweep for domain-specific interaction bugs that narrower timeout, retry, cleanup, cancellation, overload, or startup rules do not fully cover on their own.

## Applicability
Applies when the diff changes request handling, background work, concurrency, dependency calls, state transitions, recovery behavior, scheduling, shutdown, or other code that can affect whether work completes safely under failure or stress. Review it broadly within the affected reliability surface, including new paths, newly important old paths, and companion code that shares the same ownership or invariant. Return `unknown` only when the repository does not reveal whether the changed path has reliability obligations or what surrounding components participate in them.

## What to inspect
- Changed logic plus nearby callers, workers, queues, executors, schedulers, shutdown hooks, retry wrappers, and error-mapping code that share the same work lifecycle.
- Companion files for the same operation: request entry points, downstream clients, transaction boundaries, state stores, deduplication or locking helpers, readiness or health checks, and config that bounds concurrency, batching, or recovery behavior.
- How the change behaves across success, timeout, cancellation, partial failure, duplicate delivery, restart, retry, overload, and mixed-version or concurrent access paths, including lazy initialization or access to shared in-process state that must stay synchronized under concurrent request load, not just the happy path named in the diff.
- Whether fallback, compensation, cleanup, or recovery logic preserves the same invariants as the primary path, or instead shifts load, leaks work, drops state, or leaves side effects half-applied.

## Pass criteria
The wider change context shows a deliberate reliability story, not a one-path fix. Work remains bounded, owned, cancelable or drainable as appropriate, and failure signaling, cleanup, commit boundaries, and recovery behavior stay internally consistent across related paths. New or changed asynchronous, concurrent, or fallback behavior fits the repository's existing safety model, and companion code is updated where the change alters timing, ordering, retries, shutdown, or state-consistency assumptions.

## Fail criteria
- The diff fixes or hardens one path but leaves a sibling path, entry-state-dependent setup path, or feature-flag-gated variant, including cleanup or listener code still guarded by an older flag or version, with materially weaker initialization, timeout, cancellation, cleanup, deduplication, shutdown, or overload behavior that now governs the same operation or can leave orphaned state behind.
- Availability, scheduling, or overlap logic updates one side of an interval check but derives the other bound from the wrong endpoint or stale timestamp, leaving related paths to enforce materially weaker time-window invariants.
- A new async, scheduled, retried, or fallback path can outlive its owner, race with related state changes, repeat unsafe side effects, bypass commit or fencing guarantees, or continue after the result no longer matters.
- The change alters ordering, concurrency, or dependency usage without matching updates to nearby guards such as admission limits, readiness, rollback or compensation, state preservation, failure classification, or graceful handling of newly introduced async dependency-load rejection where surrounding APIs previously fell back cleanly.
- Recovery logic is one-sided: it masks errors, shifts pressure to a more critical dependency, drops important failure signals, or leaves partial state or orphaned work that the surrounding code treats as completed.

## Do not flag
Do not flag style-only edits, mechanical refactors, test-only scaffolding, or isolated local changes with no visible effect on work lifetime, failure handling, boundedness, or state consistency. Do not flag a broad "what if" risk when the repository already shows the changed path is intentionally detached, best-effort, externally bounded, or otherwise safely owned elsewhere. Do not fail on missing operational evidence that is clearly outside the repository, and return `unknown` when the relevant lifecycle or dependency context cannot be established from nearby code and config.

## Confidence guidance
`HIGH` when the diff and nearby context directly show an inconsistent or partial reliability change across related paths. `MEDIUM` when the likely regression depends on one inferred companion path, hidden helper, or shared configuration layer. `LOW` when the concern is plausible but the work owner, failure model, or consistency boundary is not visible enough to judge from repository evidence.

## Remediation
Finish the reliability change as a full lifecycle update, not just a happy-path patch. Align companion paths on ownership, boundedness, cancellation, cleanup, commit or deduplication boundaries, failure signaling, and shutdown or recovery behavior, and add or update repository-visible guards where the new timing or dependency pattern needs them.

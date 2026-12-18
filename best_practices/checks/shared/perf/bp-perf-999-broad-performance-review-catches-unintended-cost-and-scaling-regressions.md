---
id: bp-perf-999
title: Broad performance review catches unintended cost and scaling regressions
domain: perf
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
    title: Use The Index, Luke
  - type: book
    title: Systems Performance
  - type: article
    title: Reflections on software performance
  - type: article
    title: Performance Excuses Debunked
  - type: article
    title: Vlad Mihalcea's blog + EF Core performance docs
---

# bp-perf-999: Broad performance review catches unintended cost and scaling regressions

## Intent
Catch performance regressions that survive narrower checks because the cost is spread across the wider change: more work per request, per job, per interaction, or per deployment step; cost shifted into background paths, caches, writes, retries, or payload shaping; or scale assumptions that no longer hold. The goal is to judge whether the changed design still has a coherent, bounded, observable cost model for the affected performance-sensitive domain path.

## Applicability
Applies when the diff changes a hot path or any nearby code that can materially change its cost, scale behavior, or resource profile: request handlers, interactive flows, query or serialization code, caches, batching, precomputation, background jobs, retries, logging, pagination, indexing, config defaults, or measurement and benchmark logic. It also applies when a locally small change can amplify cost indirectly through larger payloads, more roundtrips, broader scans, more contention, or more fan-out under normal data volume or concurrency. Return `unknown` only when the repository does not reveal whether the path is performance-sensitive or does not expose enough surrounding context to judge the change's likely cost shape.

## What to inspect
- Changed hot-path code together with its callers, sibling entry points, fallback paths, worker paths, and any nearby code that handles the same data or operation at different scales.
- Companion files that control total work rather than one line of code: queries, serializers, DTOs, cache and invalidation logic, background workers, retry policies, feature flags, config defaults, and schema or index changes.
- Whether the change adds hidden work amplification such as repeated I/O, extra lookups, broader materialization, larger payloads, more logging, duplicated object construction on helper paths, or immediately discarded builder, encoder, computation, or allocation results, write-side precomputation, cache rebuilds, or background churn.
- Evidence that cost remains bounded and intentional across realistic input size, data volume, concurrency, and cardinality, including nearby tests, benchmarks, perf assertions, metrics, or comments that make the trade-off explicit.

## Pass criteria
Repository and diff evidence show a deliberate, internally consistent performance story across the affected context. Work on the changed path remains appropriately bounded for its apparent hot-path role, and any trade-off that moves cost to caching, batching, writes, startup, or background processing is accompanied by visible limits, invalidation or sizing discipline, and enough measurement or observability to show the new shape is intentional. Equivalent paths, fallback behavior, and normalization of equivalent inputs before cache or membership checks remain aligned so the system does not keep one fast path while leaving a sibling path, default branch, or recovery branch with an obvious scaling cliff or duplicate the same work under mixed representations.

## Fail criteria
- The diff adds or widens hidden work on a performance-sensitive path, such as more roundtrips, broader scans, larger materialization, more serialization, more contention, or more per-item work, without repository evidence that the path is intentionally bounded or low-volume.
- The change optimizes one visible cost but shifts substantial work into writes, startup, cache fill, invalidation, background processing, retries, or maintenance paths without showing that the shifted cost is safe, bounded, and observable.
- The diff hardens or optimizes one path while leaving an equivalent entry point, fallback path, pagination mode, query shape, or companion workflow with the old expensive behavior, creating an inconsistent scaling story for the same operation.
- A default, config, or behavior change quietly increases payload size, retained data, logging volume, query breadth, refresh frequency, concurrency, or fan-out in a way that will predictably raise latency or resource burn under normal growth.
- Performance-sensitive code loses the measurement, bounds, or nearby evidence needed to tell whether the new design is acceptable, especially when the new cost depends on input size, data growth, or concurrency rather than a fixed small constant.

## Do not flag
- Pure formatting, renaming, comment-only edits, or clearly behavior-preserving refactors with no visible change to work performed, data volume, or resource use.
- Low-frequency admin tasks, one-off backfills, exports, diagnostics, or tiny fixed-size datasets when repository evidence makes the bounded scope clear.
- Existing performance debt that is untouched by the changed surface, or narrower issues already fully handled by a more specific check unless the diff creates a broader cross-path regression around them.
- Speculation based only on generic performance advice when the repository does not show a hot path, meaningful scale signal, or affected companion paths; use `unknown` instead of `fail` when the evidence is too weak.

## Confidence guidance
Use `HIGH` when the diff and nearby context directly show extra work, fan-out, payload growth, removed bounds, inconsistent companion handling, or a cost-shifting optimization on a visible hot or high-volume path. Use `MEDIUM` when the regression is strongly suggested by surrounding repository patterns but some of the real workload shape or shared protection lives in helpers, config, or unchanged files. Use `LOW` when performance sensitivity, expected scale, or effective safeguards are only weakly inferable from repository evidence. Return `unknown` rather than `fail` when the changed path may matter for performance but the repo does not show enough about workload, cardinality, or surrounding enforcement to judge it.

## Remediation
Make the cost model explicit and consistent across the affected path and its companions. Remove hidden amplification, bound work by input and cardinality, and if cost is intentionally shifted to caching, batching, precomputation, or background work, add the companion invalidation, sizing, limits, and observability needed to keep that trade-off safe. Restore or add repository-visible evidence such as targeted perf tests, benchmark shape, metrics, or comments that explain why the changed cost is acceptable for the path's expected scale.

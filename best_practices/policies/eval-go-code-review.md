---
id: eval-go-code-review
title: Go Code Review Benchmark Eval Policy
kind: foundation
check-count: 36
---

# Policy: Go Code Review Benchmark Eval Policy

Benchmark-tuned cross-language policy for `withmartian/code-review-benchmark`. It selects a narrower subset of `shared-foundation`, adds the generic `review-001` check, and includes every shared broad-review `bp-*-999` sweep so benchmark runs stay focused on high-signal, PR-introduced defects instead of the full OpenShrike governance surface. Use it when you want tighter precision for comment-oriented evals or a shared fallback narrower than `baseline-shared-foundation`.

## Checks

### Language
- [rel-go-001](../checks/go/rel-go-001-context-flows-per-call-and-detached-work-lifetime.md) — Context flows per call and detached work gets its own lifetime.
- [rel-go-002](../checks/go/rel-go-002-goroutine-coordination-and-shared-state.md) — Goroutine coordination and shared state are synchronized explicitly.
- [go-999](../checks/go/go-999-broad-go-review-catches-unintended-concurrency-context-and-api-regressions.md) — Broad Go review catches unintended value-semantics, interface, and lifecycle regressions

### Security
- [sec-006](../checks/shared/sec/sec-006-boundary-auth-and-principal-scoping.md) — Protected operations enforce authentication, authorization, and principal scoping at the boundary.
- [bp-sec-001](../checks/shared/sec/bp-sec-001-boundary-input-validation.md) — External input is validated at trust boundaries.
- [sec-001](../checks/shared/sec/sec-001-untrusted-input-shell-process-execution.md) — Untrusted input does not reach shell or process execution unsafely.
- [sec-002](../checks/shared/sec/sec-002-untrusted-data-not-dynamically-executed-or-unsafely-deserialized.md) — Untrusted data is not dynamically executed or unsafely deserialized.
- [bp-sec-999](../checks/shared/sec/bp-sec-999-broad-security-review-catches-unintended-trust-and-abuse-path-regressions.md) — Broad security review catches unintended trust and abuse-path regressions.

### Reliability
- [bp-rel-001](../checks/shared/rel/bp-rel-001-outbound-dependencies-have-explicit-time-budgets.md) — Outbound dependencies have explicit time budgets.
- [bp-rel-002](../checks/shared/rel/bp-rel-002-retries-are-bounded-deliberate-and-safe.md) — Retries are bounded, deliberate, and safe for the operation.
- [rel-006](../checks/shared/rel/rel-006-retried-or-redelivered-work-is-idempotent-or-deduplicated.md) — Retried or redelivered work is idempotent or deduplicated.
- [rel-017](../checks/shared/rel/rel-017-side-effects-run-after-durable-commit.md) — Side effects and downstream jobs run only after durable commit.
- [rel-018](../extended/rel/rel-018-bounded-caches-and-recomputable-session-state.md) — In-process caches and session state are bounded or recomputable.
- [rel-008](../checks/shared/rel/rel-008-overload-work-and-resource-consumption-are-bounded.md) — Overload-triggering work and resource consumption are bounded.
- [rel-001](../checks/shared/rel/rel-001-transient-resources-are-released-on-every-path.md) — Transient resources are released on every path.
- [rel-021](../checks/shared/rel/rel-021-security-sensitive-multi-step-operations-fail-closed-on-partial-failure.md) — Security-sensitive multi-step operations fail closed on partial failure.
- [bp-rel-999](../checks/shared/rel/bp-rel-999-broad-reliability-review-catches-unintended-failure-mode-and-recovery-regressions.md) — Broad reliability review catches unintended failure-mode and recovery regressions.

### Architecture Core
- [bp-arch-001](../checks/shared/arch-core/bp-arch-001-modules-depend-through-explicit-reviewable-seams.md) — Modules depend through explicit, reviewable seams.
- [bp-arch-002](../checks/shared/arch-core/bp-arch-002-dependency-direction-follows-the-architecture-instead-of-bypassing-it.md) — Dependency direction follows the architecture instead of bypassing it.
- [arch-004](../checks/shared/arch-core/arch-004-runtime-work-starts-from-explicit-entrypoints.md) — Runtime work starts from explicit entrypoints instead of import/load side effects.
- [bp-arch-999](../checks/shared/arch-core/bp-arch-999-broad-architecture-review-catches-unintended-boundary-and-design-regressions.md) — Broad architecture review catches unintended boundary and design regressions.

### Testing
- [bp-test-001](../checks/shared/test/bp-test-001-behavior-changes-covered.md) — Behavior changes are protected by automated tests.
- [test-010](../checks/shared/test/test-010-explicit-simple-oracles.md) — Tests verify outcomes with explicit, simple oracles.
- [bp-test-999](../checks/shared/test/bp-test-999-broad-test-review-catches-unintended-coverage-gaps-and-false-confidence.md) — Broad test review catches unintended coverage gaps and false confidence.

### Application Programming Interface
- [api-go-002](../checks/go/api-go-002-explicit-error-signals-no-error-text-branching.md) — Go APIs expose explicit error signals and callers do not branch on error text.
- [bp-api-999](../checks/shared/api/bp-api-999-broad-api-review-catches-unintended-contract-and-caller-impact-regressions.md) — Broad API review catches unintended contract and caller-impact regressions.

### Data
- [data-go-014](../checks/go/data-go-014-mutable-slices-and-maps-boundaries.md) — Mutable slices and maps do not cross ownership or lock boundaries by alias.
- [bp-data-999](../checks/shared/data/bp-data-999-broad-data-review-catches-unintended-integrity-evolution-and-privacy-regressions.md) — Broad data review catches unintended integrity, evolution, and privacy regressions.

### Operations
- [ops-017](../checks/shared/ops/ops-017-per-unit-production-telemetry-is-structured-and-complete.md) — Per-unit production telemetry is structured and complete.
- [ops-018](../checks/shared/ops/ops-018-cross-boundary-work-preserves-correlation-and-dependency-attribution.md) — Cross-boundary work preserves correlation and dependency attribution.
- [bp-ops-999](../checks/shared/ops/bp-ops-999-broad-operations-review-catches-unintended-deployability-and-observability-regressions.md) — Broad operations review catches unintended deployability and observability regressions.

### Performance
- [perf-003](../checks/shared/perf/perf-003-fetch-and-serialize-only-the-data-a-latency-sensitive-path-needs.md) — Fetch and serialize only the data a latency-sensitive path needs.
- [perf-004](../checks/shared/perf/perf-004-async-hot-paths-do-not-block-runtime-threads.md) — Async hot paths do not block runtime threads.
- [bp-perf-999](../checks/shared/perf/bp-perf-999-broad-performance-review-catches-unintended-cost-and-scaling-regressions.md) — Broad performance review catches unintended cost and scaling regressions.

### Documentation
- [doc-002](../checks/shared/doc/doc-002-docs-stay-in-sync-with-behavior-changes.md) — Public and operator-facing docs stay in sync with behavior changes.
- [bp-doc-999](../checks/shared/doc/bp-doc-999-broad-documentation-review-catches-missing-decision-usage-and-change-context.md) — Broad documentation review catches missing decision, usage, and change context.

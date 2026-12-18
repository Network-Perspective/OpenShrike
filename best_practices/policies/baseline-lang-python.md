---
id: baseline-lang-python
title: Baseline Python Language Policy
kind: language
includes: [baseline-shared-foundation]
check-count: 33
---

# Policy: Baseline Python Language Policy

Minimal Python starter policy. It includes `baseline-shared-foundation` and adds one high-signal Python-specific check. Use it when you want low-noise onboarding coverage before moving up to `lang-python`.

## Language-Specific Checks

### Any app type
- [rel-python-006](../extended/python/rel-python-006-one-shot-iterators-are-not-reused-as-multi-pass-inputs.md) — One-shot iterators are not reused as multi-pass inputs.
- [python-999](../checks/python/python-999-broad-python-review-catches-unintended-runtime-async-and-boundary-regressions.md) — Broad Python review catches unintended runtime-model, mutability, protocol, and async-semantics regressions

## Shared Foundation Checks


### Security
- [sec-006](../checks/shared/sec/sec-006-boundary-auth-and-principal-scoping.md) — Protected operations enforce authentication, authorization, and principal scoping at the boundary.
- [bp-sec-001](../checks/shared/sec/bp-sec-001-boundary-input-validation.md) — External input is validated at trust boundaries.
- [bp-sec-004](../checks/shared/sec/bp-sec-004-sensitive-data-not-emitted-to-logs-or-traces.md) — Sensitive data is not emitted to logs or traces.
- [sec-008](../checks/shared/sec/sec-008-public-responses-do-not-leak-secrets-or-internals.md) — Client-facing errors, URLs, and public responses do not leak secrets or internals.
- [sec-009](../extended/sec/sec-009-approved-crypto-tls-verification.md) — Cryptography and transport use approved primitives, CSPRNGs, and full TLS verification

### Reliability
- [bp-rel-001](../checks/shared/rel/bp-rel-001-outbound-dependencies-have-explicit-time-budgets.md) — Outbound dependencies have explicit time budgets.
- [bp-rel-002](../checks/shared/rel/bp-rel-002-retries-are-bounded-deliberate-and-safe.md) — Retries are bounded, deliberate, and safe for the operation.
- [rel-006](../checks/shared/rel/rel-006-retried-or-redelivered-work-is-idempotent-or-deduplicated.md) — Retried or redelivered work is idempotent or deduplicated.
- [rel-017](../checks/shared/rel/rel-017-side-effects-run-after-durable-commit.md) — Side effects and downstream jobs run only after durable commit.
- [rel-008](../checks/shared/rel/rel-008-overload-work-and-resource-consumption-are-bounded.md) — Overload-triggering work and resource consumption are bounded.
- [rel-001](../checks/shared/rel/rel-001-transient-resources-are-released-on-every-path.md) — Transient resources are released on every path.
- [rel-021](../checks/shared/rel/rel-021-security-sensitive-multi-step-operations-fail-closed-on-partial-failure.md) — Security-sensitive multi-step operations fail closed on partial failure.

### Architecture Core
- [bp-arch-001](../checks/shared/arch-core/bp-arch-001-modules-depend-through-explicit-reviewable-seams.md) — Modules depend through explicit, reviewable seams.
- [bp-arch-002](../checks/shared/arch-core/bp-arch-002-dependency-direction-follows-the-architecture-instead-of-bypassing-it.md) — Dependency direction follows the architecture instead of bypassing it.
- [bp-arch-999](../checks/shared/arch-core/bp-arch-999-broad-architecture-review-catches-unintended-boundary-and-design-regressions.md) — Broad architecture review catches unintended boundary and design regressions

### Application Programming Interface
- [api-004](../checks/shared/api/api-004-retried-mutating-operations-idempotent-end-to-end.md) — Retried mutating operations are idempotent end-to-end.
- [api-009](../checks/shared/api/api-009-published-api-contracts-backward-compatible.md) — Published API contracts remain backward compatible within a version.
- [bp-api-001](../checks/shared/api/bp-api-001-machine-readable-error-contracts.md) — External APIs return machine-readable error contracts.

### Data
- [data-011](../checks/shared/data/data-011-durable-state-mutations-are-atomic-rollback-safe-and-concurrency-correct.md) — Durable-state mutations are atomic, rollback-safe, and concurrency-correct.
- [data-010](../checks/shared/data/data-010-versionable-formats-and-mixed-version-safe-evolution.md) — Durable or cross-process data uses versionable formats and mixed-version-safe evolution.
- [data-027](../checks/shared/data/data-027-compute-derived-values-from-source-fields-instead-of-hand-maintaining-them.md) — Compute derived values from source fields instead of hand-maintaining them.
- [bp-data-999](../checks/shared/data/bp-data-999-broad-data-review-catches-unintended-integrity-evolution-and-privacy-regressions.md) — Broad data review catches unintended integrity, evolution, and privacy regressions.
- [data-004](../extended/data/data-004-keep-missing-values-distinguishable-from-real-values.md) — Keep missing values distinguishable from real values.

### Operations
- [ops-022](../checks/shared/ops/ops-022-configuration-is-semantically-validated-before-apply.md) — Configuration is semantically validated before it is applied.
- [bp-ops-001](../checks/shared/ops/bp-ops-001-meaningful-health-signals.md) — Services expose meaningful health signals.
- [ops-017](../checks/shared/ops/ops-017-per-unit-production-telemetry-is-structured-and-complete.md) — Per-unit production telemetry is structured and complete.
- [ops-018](../checks/shared/ops/ops-018-cross-boundary-work-preserves-correlation-and-dependency-attribution.md) — Cross-boundary work preserves correlation and dependency attribution.

### Testing
- [bp-test-002](../checks/shared/test/bp-test-002-deterministic-tests.md) — Critical paths must have deterministic tests
- [bp-test-999](../checks/shared/test/bp-test-999-broad-test-review-catches-unintended-coverage-gaps-and-false-confidence.md) — Broad test review catches unintended coverage gaps and false confidence

### Performance
- [perf-003](../checks/shared/perf/perf-003-fetch-and-serialize-only-the-data-a-latency-sensitive-path-needs.md) — Fetch and serialize only the data a latency-sensitive path needs

### Documentation
- [doc-002](../checks/shared/doc/doc-002-docs-stay-in-sync-with-behavior-changes.md) — Public and operator-facing docs stay in sync with behavior changes

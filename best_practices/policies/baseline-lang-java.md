---
id: baseline-lang-java
title: Baseline Java Language Policy
kind: language
includes: [baseline-shared-foundation]
check-count: 36
---

# Policy: Baseline Java Language Policy

Minimal Java starter policy. It includes `baseline-shared-foundation` and adds Java-specific starter coverage plus broader shared review checks that are especially useful for Java repositories. Use it when you want low-noise onboarding coverage before moving up to `lang-java`.

## Language-Specific Checks

### Any app type
- [java-rel-002](../checks/java/java-rel-002-thread-interrupts-are-not-swallowed.md) — Thread interrupts are not swallowed.
- [java-999](../checks/java/java-999-broad-java-review-catches-unintended-concurrency-lifecycle-and-framework-regressions.md) — Broad Java review catches unintended object-model, concurrency, lifecycle, and proxy regressions.

## Shared Foundation Checks

### Security
- [sec-006](../checks/shared/sec/sec-006-boundary-auth-and-principal-scoping.md) — Protected operations enforce authentication, authorization, and principal scoping at the boundary.
- [bp-sec-001](../checks/shared/sec/bp-sec-001-boundary-input-validation.md) — External input is validated at trust boundaries.
- [sec-004](../checks/shared/sec/sec-004-browser-output-encodes-or-sanitizes-untrusted-content.md) — Browser output encodes or sanitizes untrusted content in the correct context.
- [sec-007](../checks/shared/sec/sec-007-password-storage-and-account-recovery.md) — Password storage and account recovery resist offline cracking and account takeover.
- [bp-sec-004](../checks/shared/sec/bp-sec-004-sensitive-data-not-emitted-to-logs-or-traces.md) — Sensitive data is not emitted to logs or traces.
- [sec-008](../checks/shared/sec/sec-008-public-responses-do-not-leak-secrets-or-internals.md) — Client-facing errors, URLs, and public responses do not leak secrets or internals.
- [bp-sec-999](../checks/shared/sec/bp-sec-999-broad-security-review-catches-unintended-trust-and-abuse-path-regressions.md) — Broad security review catches unintended trust and abuse-path regressions.
- [sec-009](../extended/sec/sec-009-approved-crypto-tls-verification.md) — Cryptography and transport use approved primitives, CSPRNGs, and full TLS verification.

### Reliability
- [bp-rel-001](../checks/shared/rel/bp-rel-001-outbound-dependencies-have-explicit-time-budgets.md) — Outbound dependencies have explicit time budgets.
- [bp-rel-002](../checks/shared/rel/bp-rel-002-retries-are-bounded-deliberate-and-safe.md) — Retries are bounded, deliberate, and safe for the operation.
- [rel-006](../checks/shared/rel/rel-006-retried-or-redelivered-work-is-idempotent-or-deduplicated.md) — Retried or redelivered work is idempotent or deduplicated.
- [rel-017](../checks/shared/rel/rel-017-side-effects-run-after-durable-commit.md) — Side effects and downstream jobs run only after durable commit.
- [rel-008](../checks/shared/rel/rel-008-overload-work-and-resource-consumption-are-bounded.md) — Overload-triggering work and resource consumption are bounded.
- [bp-rel-999](../checks/shared/rel/bp-rel-999-broad-reliability-review-catches-unintended-failure-mode-and-recovery-regressions.md) — Broad reliability review catches unintended failure-mode and recovery regressions.

### Architecture Core
- [bp-arch-001](../checks/shared/arch-core/bp-arch-001-modules-depend-through-explicit-reviewable-seams.md) — Modules depend through explicit, reviewable seams.
- [bp-arch-002](../checks/shared/arch-core/bp-arch-002-dependency-direction-follows-the-architecture-instead-of-bypassing-it.md) — Dependency direction follows the architecture instead of bypassing it.
- [arch-004](../checks/shared/arch-core/arch-004-runtime-work-starts-from-explicit-entrypoints.md) — Runtime work starts from explicit entrypoints instead of import/load side effects.

### Testing
- [test-010](../checks/shared/test/test-010-explicit-simple-oracles.md) — Tests verify outcomes with explicit, simple oracles.
- [bp-test-002](../checks/shared/test/bp-test-002-deterministic-tests.md) — Critical paths must have deterministic tests.
- [test-003](../checks/shared/test/test-003-isolate-mutable-state-and-clean-up-resources.md) — Tests isolate mutable state and clean up created resources.

### Application Programming Interface
- [api-002](../extended/api/api-002-stable-public-resource-identifiers.md) — Public resource identifiers remain stable and independent of mutable business fields.
- [api-004](../checks/shared/api/api-004-retried-mutating-operations-idempotent-end-to-end.md) — Retried mutating operations are idempotent end-to-end.
- [api-009](../checks/shared/api/api-009-published-api-contracts-backward-compatible.md) — Published API contracts remain backward compatible within a version.
- [bp-api-001](../checks/shared/api/bp-api-001-machine-readable-error-contracts.md) — External APIs return machine-readable error contracts.
- [bp-api-999](../checks/shared/api/bp-api-999-broad-api-review-catches-unintended-contract-and-caller-impact-regressions.md) — Broad API review catches unintended contract and caller-impact regressions.

### Data
- [data-011](../checks/shared/data/data-011-durable-state-mutations-are-atomic-rollback-safe-and-concurrency-correct.md) — Durable-state mutations are atomic, rollback-safe, and concurrency-correct.
- [bp-data-999](../checks/shared/data/bp-data-999-broad-data-review-catches-unintended-integrity-evolution-and-privacy-regressions.md) — Broad data review catches unintended integrity, evolution, and privacy regressions.
- [data-007](../extended/data/data-007-validate-external-data-at-the-boundary.md) — External data is validated at the boundary before downstream use.

### Operations
- [ops-022](../checks/shared/ops/ops-022-configuration-is-semantically-validated-before-apply.md) — Configuration is semantically validated before it is applied.
- [bp-ops-001](../checks/shared/ops/bp-ops-001-meaningful-health-signals.md) — Services expose meaningful health signals.
- [ops-017](../checks/shared/ops/ops-017-per-unit-production-telemetry-is-structured-and-complete.md) — Per-unit production telemetry is structured and complete.
- [ops-018](../checks/shared/ops/ops-018-cross-boundary-work-preserves-correlation-and-dependency-attribution.md) — Cross-boundary work preserves correlation and dependency attribution.

### Performance
- [bp-perf-999](../checks/shared/perf/bp-perf-999-broad-performance-review-catches-unintended-cost-and-scaling-regressions.md) — Broad performance review catches unintended cost and scaling regressions.

### Documentation
- [doc-002](../checks/shared/doc/doc-002-docs-stay-in-sync-with-behavior-changes.md) — Public and operator-facing docs stay in sync with behavior changes.

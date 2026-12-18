---
id: baseline-lang-ruby
title: Baseline Ruby Language Policy
kind: language
includes: [baseline-shared-foundation]
check-count: 31
---

# Policy: Baseline Ruby Language Policy

Minimal Ruby starter policy. It includes `baseline-shared-foundation` and adds one high-signal Ruby-specific check. Use it when you want low-noise onboarding coverage before moving up to `lang-ruby`.

## Language-Specific Checks

### Any app type
- [data-ruby-012](../checks/ruby/data-ruby-012-rails-business-invariants-enforced-in-database-and-model.md) — Rails business invariants are enforced in the database as well as the model.
- [ruby-999](../checks/ruby/ruby-999-broad-ruby-review-catches-unintended-rails-job-and-data-regressions.md) — Broad Ruby review catches unintended dynamic-runtime, Rails-lifecycle, and nil-semantics regressions.

## Shared Foundation Checks

### Security
- [sec-006](../checks/shared/sec/sec-006-boundary-auth-and-principal-scoping.md) — Protected operations enforce authentication, authorization, and principal scoping at the boundary.
- [bp-sec-001](../checks/shared/sec/bp-sec-001-boundary-input-validation.md) — External input is validated at trust boundaries.
- [bp-sec-004](../checks/shared/sec/bp-sec-004-sensitive-data-not-emitted-to-logs-or-traces.md) — Sensitive data is not emitted to logs or traces.
- [sec-008](../checks/shared/sec/sec-008-public-responses-do-not-leak-secrets-or-internals.md) — Client-facing errors, URLs, and public responses do not leak secrets or internals.
- [bp-sec-999](../checks/shared/sec/bp-sec-999-broad-security-review-catches-unintended-trust-and-abuse-path-regressions.md) — Broad security review catches unintended trust and abuse-path regressions.

### Reliability
- [bp-rel-001](../checks/shared/rel/bp-rel-001-outbound-dependencies-have-explicit-time-budgets.md) — Outbound dependencies have explicit time budgets.
- [bp-rel-002](../checks/shared/rel/bp-rel-002-retries-are-bounded-deliberate-and-safe.md) — Retries are bounded, deliberate, and safe for the operation.
- [rel-006](../checks/shared/rel/rel-006-retried-or-redelivered-work-is-idempotent-or-deduplicated.md) — Retried or redelivered work is idempotent or deduplicated.
- [rel-017](../checks/shared/rel/rel-017-side-effects-run-after-durable-commit.md) — Side effects and downstream jobs run only after durable commit.
- [rel-008](../checks/shared/rel/rel-008-overload-work-and-resource-consumption-are-bounded.md) — Overload-triggering work and resource consumption are bounded.
- [rel-020](../extended/rel/rel-020-no-ambient-host-tools.md) — Runtime code does not depend on ambient host tools.
- [bp-rel-999](../checks/shared/rel/bp-rel-999-broad-reliability-review-catches-unintended-failure-mode-and-recovery-regressions.md) — Broad reliability review catches unintended failure-mode and recovery regressions.

### Architecture Core
- [bp-arch-001](../checks/shared/arch-core/bp-arch-001-modules-depend-through-explicit-reviewable-seams.md) — Modules depend through explicit, reviewable seams.
- [bp-arch-002](../checks/shared/arch-core/bp-arch-002-dependency-direction-follows-the-architecture-instead-of-bypassing-it.md) — Dependency direction follows the architecture instead of bypassing it.
- [bp-arch-999](../checks/shared/arch-core/bp-arch-999-broad-architecture-review-catches-unintended-boundary-and-design-regressions.md) — Broad architecture review catches unintended boundary and design regressions.

### Application Programming Interface
- [api-004](../checks/shared/api/api-004-retried-mutating-operations-idempotent-end-to-end.md) — Retried mutating operations are idempotent end-to-end.
- [api-001](../checks/shared/api/api-001-parse-translate-and-reject-input-at-boundary.md) — External API input is parsed, translated, and rejected at the boundary before side effects.
- [api-009](../checks/shared/api/api-009-published-api-contracts-backward-compatible.md) — Published API contracts remain backward compatible within a version.
- [bp-api-002](../checks/shared/api/bp-api-002-bounded-collection-reads.md) — Collection reads are bounded.
- [bp-api-001](../checks/shared/api/bp-api-001-machine-readable-error-contracts.md) — External APIs return machine-readable error contracts.
- [bp-api-999](../checks/shared/api/bp-api-999-broad-api-review-catches-unintended-contract-and-caller-impact-regressions.md) — Broad API review catches unintended contract and caller-impact regressions.

### Data
- [data-011](../checks/shared/data/data-011-durable-state-mutations-are-atomic-rollback-safe-and-concurrency-correct.md) — Durable-state mutations are atomic, rollback-safe, and concurrency-correct.
- [data-009](../checks/shared/data/data-009-forward-only-additive-schema-evolution.md) — Evolve deployed schemas with forward-only, additive-first compatibility changes.

### Testing
- [test-001](../checks/shared/test/test-001-boundary-and-compatibility-changes-have-executable-contract-coverage.md) — Boundary and compatibility changes have executable contract coverage.

### Operations
- [ops-022](../checks/shared/ops/ops-022-configuration-is-semantically-validated-before-apply.md) — Configuration is semantically validated before it is applied.
- [bp-ops-001](../checks/shared/ops/bp-ops-001-meaningful-health-signals.md) — Services expose meaningful health signals.
- [ops-017](../checks/shared/ops/ops-017-per-unit-production-telemetry-is-structured-and-complete.md) — Per-unit production telemetry is structured and complete.
- [ops-018](../checks/shared/ops/ops-018-cross-boundary-work-preserves-correlation-and-dependency-attribution.md) — Cross-boundary work preserves correlation and dependency attribution.

### Performance
- [bp-perf-999](../checks/shared/perf/bp-perf-999-broad-performance-review-catches-unintended-cost-and-scaling-regressions.md) — Broad performance review catches unintended cost and scaling regressions.

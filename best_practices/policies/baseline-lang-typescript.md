---
id: baseline-lang-typescript
title: Baseline TypeScript Language Policy
kind: language
check-count: 21
---

# Policy: Baseline TypeScript Language Policy

TypeScript baseline policy.

## Language-Specific Checks

### Any app type
- [sec-typescript-001](../extended/typescript/sec-typescript-001-parse-boundary-data-before-trusting-types.md) — Parse external TypeScript boundary data before trusting its type.
- [data-typescript-007](../extended/typescript/data-typescript-007-parse-unknown-data-before-use.md) — TypeScript boundaries parse unknown data before use.
- [javascript-999](../checks/javascript/javascript-999-broad-javascript-review-catches-unintended-event-loop-runtime-and-platform-regressions.md) — Broad JavaScript review catches unintended runtime-model, event-loop, and value-semantics regressions.
- [typescript-999](../checks/typescript/typescript-999-broad-typescript-review-catches-unintended-type-boundary-and-runtime-regressions.md) — Broad TypeScript review catches dishonest static types, runtime-model drift, and type-boundary regressions.

### Security
- [bp-sec-001](../checks/shared/sec/bp-sec-001-boundary-input-validation.md) — External input is validated at trust boundaries.
- [bp-sec-999](../checks/shared/sec/bp-sec-999-broad-security-review-catches-unintended-trust-and-abuse-path-regressions.md) — Broad security review catches unintended trust and abuse-path regressions.
- [sec-006](../checks/shared/sec/sec-006-boundary-auth-and-principal-scoping.md) — Protected operations enforce authentication, authorization, and principal scoping at the boundary.
- [sec-007](../checks/shared/sec/sec-007-password-storage-and-account-recovery.md) — Password storage and account recovery resist offline cracking and account takeover.

### Reliability
- [bp-rel-999](../checks/shared/rel/bp-rel-999-broad-reliability-review-catches-unintended-failure-mode-and-recovery-regressions.md) — Broad reliability review catches unintended failure-mode and recovery regressions.
- [rel-020](../extended/rel/rel-020-no-ambient-host-tools.md) — Runtime code does not depend on ambient host tools.

### Architecture Core
- [arch-002](../checks/shared/arch-core/arch-002-foreign-models-and-third-party-apis-are-translated-at-the-boundary.md) — Foreign models and third-party APIs are translated at the boundary.

### Testing
- [bp-test-001](../checks/shared/test/bp-test-001-behavior-changes-covered.md) — Behavior changes are protected by automated tests.

### Application Programming Interface
- [api-001](../checks/shared/api/api-001-parse-translate-and-reject-input-at-boundary.md) — External API input is parsed, translated, and rejected at the boundary before side effects.
- [bp-api-999](../checks/shared/api/bp-api-999-broad-api-review-catches-unintended-contract-and-caller-impact-regressions.md) — Broad API review catches unintended contract and caller-impact regressions.

### Data
- [bp-data-999](../checks/shared/data/bp-data-999-broad-data-review-catches-unintended-integrity-evolution-and-privacy-regressions.md) — Broad data review catches unintended integrity, evolution, and privacy regressions.
- [data-004](../extended/data/data-004-keep-missing-values-distinguishable-from-real-values.md) — Keep missing values distinguishable from real values.
- [data-007](../extended/data/data-007-validate-external-data-at-the-boundary.md) — External data is validated at the boundary before downstream use.
- [data-011](../checks/shared/data/data-011-durable-state-mutations-are-atomic-rollback-safe-and-concurrency-correct.md) — Durable-state mutations are atomic, rollback-safe, and concurrency-correct.
- [data-027](../checks/shared/data/data-027-compute-derived-values-from-source-fields-instead-of-hand-maintaining-them.md) — Compute derived values from source fields instead of hand-maintaining them.

### Operations
- [bp-ops-999](../checks/shared/ops/bp-ops-999-broad-operations-review-catches-unintended-deployability-and-observability-regressions.md) — Broad operations review catches unintended deployability and observability regressions.
- [ops-027](../extended/ops/ops-027-security-denials-and-anomalies-logged-with-context.md) — Security-relevant denials and anomalies are logged with investigation context.

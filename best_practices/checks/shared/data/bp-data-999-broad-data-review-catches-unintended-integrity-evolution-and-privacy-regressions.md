---
id: bp-data-999
title: Broad data review catches unintended integrity, evolution, and privacy regressions
domain: data
language: shared
app-type: [any]
status: active
sources:
  - type: article
    title: Google Engineering Practices - Code Review Developer Guide
  - type: book
    title: "Looks Good to Me: Constructive Code Reviews"
  - type: book
    title: "Refactoring Databases: Evolutionary Database Design"
  - type: book
    title: SQL Antipatterns
  - type: standard
    title: Strong Migrations README
  - type: book
    title: Designing Data-Intensive Applications
    author: Martin Kleppmann
    chapter: Chapter 4 "Encoding and Evolution"
  - type: standard
    title: NIST Privacy Framework + NIST SP 800-122 (PII protection)
  - type: book
    title: "Data Privacy: A Runbook for Engineers"
---

# bp-data-999: Broad data review catches unintended integrity, evolution, and privacy regressions

## Intent
Catch data-domain regressions that appear only when the whole change is considered: integrity drift, one-sided schema evolution, mixed-version breakage, locale or resource-bundle content mismatches, derived-data divergence, and privacy harm introduced by new collection, retention, logging, export, or secondary storage behavior. This is the final data sweep after narrower checks, focused on whether the repository still tells one coherent story about what the data means, where it lives, who can see it, and how it changes safely.

## Applicability
Applies when the diff changes stored data shapes, persistence logic, migrations, serializers, readers or writers, locale-specific resource bundles or other durable content assets, caches, indexes, exports, imports, deletion or retention behavior, consent or disclosure handling, or any code that creates durable or cross-boundary data copies. It also applies to ordinary feature work when it changes defaults, backfills, derived fields, background jobs, or operational paths that can alter data meaning, integrity, or exposure. Return `unknown` only when the repository does not show whether the changed path owns durable or shared data, or when the relevant companion wiring is genuinely outside visible repo evidence.

## What to inspect
- Changed schemas, models, migrations, serializers, validation code, query code, backfills, constraints, and the nearby readers and writers that must agree on the same data contract.
- Companion paths for the same data: batch jobs, workers, admin tools, imports, exports, sync jobs, caches, denormalized tables, search indexes, analytics feeds, and other secondary copies or materializations.
- Defaults, null handling, uniqueness, ordering, ownership or tenant scoping, transaction boundaries, merge or upsert logic, and any rollback or mixed-version behavior that could preserve the happy path while weakening invariants.
- Privacy-relevant companions such as logs, audit paths, retention or deletion code, disclosure records, consent checks, redaction, encryption, and storage or transport config for newly collected or copied sensitive data.
- Nearby tests, fixtures, and established repo patterns to see whether the change updates all equivalent paths, preserves one authoritative source of truth, and keeps locale/resource-bundle content correct for the target locale, including translated-string script mismatches.

## Pass criteria
- Repository evidence shows a deliberate end-to-end data change: schema, code, migrations, readers, writers, and secondary representations stay internally consistent for the affected data.
- Invariants remain enforceable across the wider context, including compatibility during rollout, correct handling of nulls and defaults, safe concurrency or update semantics, and no new drift between canonical and derived stores.
- Sensitive or user-scoped data remains intentionally bounded: the change does not quietly widen collection, retention, logging, disclosure, or cross-system linkability, and any new data copy has visible lifecycle and access handling that matches the repo's existing pattern.

## Fail criteria
- The diff changes a model, schema, field meaning, storage format, or write path in one place but leaves companion migrations, serializers, readers, backfills, deletion logic, exports, audits, derived-data updaters, or write-maintained metadata fields such as `updatedAt` or freshness timestamps on the old contract, including mutually exclusive persisted-field conventions used by feature-flagged or staged-publish flows that can drift into both-fields-set or neither-field-set states.
- The happy path still works, but nearby repository context shows weakened data guarantees such as lost uniqueness, broken ordering assumptions, order-sensitive joins between lookup keys and returned mapping values that can mispair records when some lookups are missing, silent null or default conflation, unsafe read-modify-write behavior, missing tenant or ownership scoping, retry or cleanup predicates that widen deletes or updates beyond the intended record subset, or partial updates across related records.
- A new cache, denormalized field, export, analytics sink, search index, or other secondary store copies canonical data without a visible plan to keep it synchronized, version-compatible, deletable, and appropriately minimized for sensitive fields.
- One path is updated while equivalent jobs, admin flows, imports, retries, recovery scripts, sibling immediate-vs-deferred cancel or delete branches, or legacy access paths handling the same data remain inconsistent, creating a one-sided fix or a bypass around the intended invariant, including when local durable state and external scheduler cleanup drift apart.
- A default change, backfill, debug aid, log statement, retention setting, or convenience payload quietly increases data exposure, keeps data longer, or changes user-visible meaning without corresponding companion safeguards.

## Do not flag
- Pure formatting, renaming, comments, generated churn, or clearly behavior-preserving refactors that do not change stored meaning, persistence behavior, derived data, or sensitive-data handling.
- Greenfield or obviously ephemeral data paths with no durable storage, shared readers, secondary copies, or user-impacting privacy surface.
- Missing ideal cleanup in unchanged legacy code when the diff does not widen the data risk or create a new inconsistency around it.
- Cases where the decisive migration, storage policy, shared serializer, or privacy control is plausibly external to the repository and cannot be confirmed here; use `unknown` instead of `fail` when the data effect is not repo-visible.

## Confidence guidance
- `HIGH` when the diff and nearby files directly show a split data contract, missing companion change, broken invariant, unsynchronized secondary copy, or widened sensitive-data handling.
- `MEDIUM` when the regression is strongly suggested by surrounding repo patterns but part of the lifecycle or enforcement may live in helpers, config, or unchanged files only partly visible.
- `LOW` when the change is probably data-relevant but the repository does not expose enough about ownership, rollout, storage guarantees, or privacy wiring to judge safely; prefer `unknown` over `fail` in that case.

## Remediation
Finish the data change as a whole instead of fixing one file at a time: update the companion schema, migration, reader, writer, derived store, deletion path, audit or disclosure record, and privacy guard that share the same contract. Restore one authoritative source of truth, stage incompatible evolution so mixed versions remain safe, and make sensitive-data collection, copying, retention, and exposure explicit and minimal across every affected path.

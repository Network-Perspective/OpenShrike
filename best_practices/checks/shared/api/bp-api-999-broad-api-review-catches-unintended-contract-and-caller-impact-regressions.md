---
id: bp-api-999
title: Broad API review catches unintended contract and caller-impact regressions
domain: api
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
  - type: standard
    title: Google API Improvement Proposals (AIPs, google.aip.dev)
  - type: standard
    title: Microsoft REST API Guidelines + Zalando RESTful API Guidelines
  - type: book
    title: Design and Build Great Web APIs
  - type: book
    title: API Design Patterns
  - type: article
    title: Hyrum's Law + Software Engineering at Google deprecation/compat chapters
---

# bp-api-999: Broad API review catches unintended contract and caller-impact regressions

## Intent
Catch the broad class of API regressions that slip past narrower schema, error, pagination, or idempotency checks: caller-visible surprises caused by partial, inconsistent, or one-sided interface changes. This is the senior review sweep for whether the repository still tells one coherent contract story after the diff.

## Applicability
Applies when the diff adds or changes a published or shared API surface, or changes code and artifacts that define, serialize, validate, document, test, or consume that surface, including shared in-repo interfaces, internal helper APIs whose outputs are consumed by sibling code paths, and adapter implementations that must move together as contract companions, especially when helpers accept format-sensitive arguments and companion implementations expect different input forms. Inspect HTTP, RPC, event, webhook, SDK, and similar repository-visible contracts together when they represent the same caller-facing interface. Return `unknown` only when the repository does not show whether the changed surface is shared with callers, or when the surrounding contract and consumer evidence is genuinely absent.

## What to inspect
- Changed routes, RPCs, handlers, request parsers, validators, serializers, status and error mapping, defaults, and output ordering or nullability.
- Nearby contract artifacts, examples, generated clients, fixtures, changelog or migration docs, and tests that pin caller-visible behavior.
- Equivalent or neighboring paths for the same capability: sibling endpoints, alternate versions, batch and single-item forms, async and sync variants, read and write paths, and in-repo callers or consumers.
- New fields, options, enum values, states, filters, status codes, and deprecation markers for whether parsing, storage, serialization, docs, and consumer handling all changed together.

## Pass criteria
- The change is deliberate and internally consistent across implementation, contract artifacts, examples, tests, and visible callers for the affected API surface.
- Existing caller expectations remain intact, or the diff provides a clear compatibility boundary such as additive behavior, preserved defaults, aliasing, deprecation, or a new versioned path.
- New states, options, errors, and response variants are handled consistently across equivalent endpoints and visible consumers, so callers can branch safely without guessing.
- Any compatibility or migration concern made visible by the diff is carried through end to end rather than left as a partial fix.

## Fail criteria
- The diff changes caller-visible behavior in place, such as defaults, field meaning, nullability, ordering, status or error semantics, completion model, or accepted input shape, including caller-supplied format changes like geometry versus percentage strings, with no visible compatibility path for existing callers.
- One side of the contract changes but its companions do not: implementation, contract files, examples, tests, serializers, validators, generated clients, or in-repo consumers now disagree about what the API does.
- Equivalent API paths drift apart after the change, such as only one endpoint, version, transport, batch form, or response variant receiving the new behavior while related paths still expose the old contract.
- A new option, field, state, or error path is introduced without the companion handling needed for safe callers, leaving ambiguous branching, missing fallback behavior, or partially updated consumer logic.
- The diff shows a deprecation, retirement, or migration-sensitive change, but the repository evidence still leaves the old path abruptly broken, weakens prior compatibility coverage, or omits the transition behavior the surrounding code now requires.

## Do not flag
- Purely internal refactors, mechanical churn, generated-file refreshes, or style-only edits with no observable API contract change.
- Clearly additive optional changes whose surrounding implementation, contract artifacts, examples, tests, and visible callers remain consistent.
- Deliberate new versions, preview namespaces, or explicit opt-in behavior that preserve the existing contract for current callers.
- Cases where the authoritative contract or affected consumers clearly live outside the repository and the available evidence cannot show an actual mismatch or caller-impact regression.

## Confidence guidance
Use `HIGH` when the diff and nearby repository context directly show caller-visible inconsistency, drift, or a partial API change. Use `MEDIUM` when the public surface is clear but some companion behavior may live behind shared helpers or generated layers. Use `LOW` when the repository does not clearly show whether the surface is shared, or when the likely caller impact depends on missing surrounding artifacts.

## Remediation
Finish the API change end to end: update the contract artifacts, parser and serializer paths, sibling interfaces, examples, and in-repo callers together. Preserve current caller behavior with additive fields, defaults, aliases, compatibility shims, or a new version instead of changing semantics in place. Add or restore contract and compatibility tests, and include migration or retirement handling when the diff shows consumers need a transition path.

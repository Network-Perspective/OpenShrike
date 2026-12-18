---
id: go-999
title: Broad Go review catches unintended value-semantics, interface, and lifecycle regressions
domain: go
language: go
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
    title: Effective Go + Go Code Review Comments
  - type: standard
    title: Google Go Style Guide
  - type: standard
    title: Uber Go Style Guide
  - type: book
    title: 100 Go Mistakes and How to Avoid Them
  - type: article
    title: Dave Cheney - Practical Go and Real World Advice
  - type: article
    title: Go official blog - "Context and structs" + "Pipelines and cancellation" + "Never start a goroutine without knowing how it will stop"
---

# go-999: Broad Go review catches unintended value-semantics, interface, and lifecycle regressions

## Intent
- Catch Go changes that still look idiomatic locally but quietly change semantics through copying, aliasing, interface behavior, package initialization, or goroutine and channel ownership.
- This is the final Go-specific sweep after narrower checks: focus on how the language's value model, standard library contracts, and runtime conventions interact across the wider change.

## Applicability
- Applies when a change alters Go types, method receivers, interfaces, goroutines, channels, package-level behavior, exported signatures, variadic call sites, or stdlib-facing code whose correctness depends on Go defaults rather than a framework rule.
- Inspect the changed lines together with nearby methods, callers, tests, and companion files in the same package or boundary path. Return `unknown` only when the relevant ownership, lifetime, or dynamic type behavior is genuinely hidden outside repository evidence.

## What to inspect
- Value and type semantics: receiver choice, copying of structs that carry mutexes, pointers, slices, maps, or other shared state, typed-nil interfaces, zero-value assumptions, and type assertions or interface conversions whose dynamic type may differ from the static one.
- Concurrency and lifetime semantics: goroutine start and stop paths, channel close authority, send and receive ordering, `WaitGroup` sequencing, shared collection access, and whether request-scoped versus detached work stays consistent on retries, cleanup, and error exits.
- Package and boundary semantics: `init()` and package globals, blank-import side effects, exported API or helper refactors that alter Go caller expectations around errors, partial writes, closers, `rows.Err()`, or `errors.Is` and `errors.As`, plus adjacent code that still assumes the old behavior.

## Pass criteria
- The change uses Go's value model deliberately: mutable or synchronized state is not accidentally copied or aliased, receiver and signature choices match the intended ownership model, and interface and nil behavior is explicit rather than incidental.
- Concurrency and cancellation behavior is internally consistent across the whole affected flow: the same owner controls goroutine lifetime, channel closure, waiting, and context scope on success, failure, retry, and shutdown paths.
- Package and API behavior remains explicit and unsurprising for Go callers: import-time effects are controlled, exported surfaces preserve structured error and cleanup semantics, and neighboring callers or tests move with any language-level semantic change.

## Fail criteria
- The diff changes Go value or type semantics in a way the surrounding code does not fully absorb, such as adding value receivers to mutable or synchronized types, copying shared state that used to be single-owner, introducing typed-nil or zero-value ambiguity, regressing nil-input handling into a panic or nil-pointer dereference where sibling paths still guard it, or relying on single-value assertions where the dynamic type is not guaranteed.
- The diff fixes one concurrency or context path but leaves sibling Go primitives on contradictory rules, such as only some goroutines observing cancellation, mixed ownership over channel close or shared collections, `WaitGroup` accounting on the wrong side of goroutine launch, or detached work still inheriting request lifetime.
- The diff hides semantic drift behind familiar Go surfaces, such as new import-time side effects, globals that change package behavior across callers, changed I/O or database loops that now ignore partial-result contracts or violate variadic call shapes at compile time, or error wrapping and matching changes that break caller-visible semantics without an accompanying update to nearby use sites.

## Do not flag
- Style-only issues, naming, formatting, import grouping, or other linter-grade concerns with no evidence of changed Go semantics.
- Generic security, performance, testing, or architecture concerns unless the repository evidence shows the root cause is a Go mechanism such as copying, aliasing, interface nil behavior, package initialization, channel ownership, or context lifetime.
- Intentional process-lifetime workers, immutable value objects, or compatibility wrappers required by standard-library or third-party contracts when the surrounding code clearly preserves the semantic contract.
- Cases where the needed dynamic type, ownership, or shutdown evidence is missing from the repository; use `unknown` instead of inferring a Go bug from naming alone.

## Confidence guidance
- `HIGH` when the changed code directly shows a Go semantic hazard and nearby files confirm the expected contract, such as copied synchronized state, typed-nil branching, unsafe assertion, mixed channel close ownership, import-time side effects, or broken error and cleanup semantics.
- `MEDIUM` when part of the contract is inferred from nearby callers, tests, or unchanged package APIs, but the relevant Go mechanism is still concrete.
- `LOW` when the conclusion depends mostly on external runtime wiring, generated code, or unseen implementations rather than repository-visible Go behavior.

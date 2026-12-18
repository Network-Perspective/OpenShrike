---
id: swift-999
title: Broad Swift review catches unintended state, isolation, value-semantics, and API-shape regressions
domain: swift
language: swift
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
    title: Swift API Design Guidelines
  - type: book
    title: Thinking in SwiftUI
  - type: standard
    title: SwiftLint rule documentation
---

# swift-999: Broad Swift review catches unintended state, isolation, value-semantics, and API-shape regressions

## Intent
This is the final Swift-specific sweep after narrower checks. It looks for regressions caused by Swift's own semantics: value versus reference behavior, optionals and type erasure, actor and `@MainActor` isolation, SwiftUI observation and property-wrapper ownership, overload and default-argument dispatch, and closure capture or lifetime rules. The goal is to catch changes that still compile and look Swifty locally but no longer match the wider repository's runtime model.

## Applicability
Apply this when a PR changes Swift production code that defines or consumes structs, classes, actors, protocols or extensions, property wrappers, SwiftUI views or observable models, async tasks or callbacks, optionals or casts, or public Swift-facing APIs. Inspect the changed lines together with nearby callers, sibling views, conformances, previews, tests, and companion boundary code so the Swift contract is judged across the affected feature rather than one declaration at a time. Return `unknown` only when the relevant ownership, isolation, or dispatch behavior is genuinely hidden outside repository evidence.

## What to inspect
- State and identity semantics across the surrounding change: whether a type now behaves as a copied value, shared reference, or actor-owned object; whether `@State`, `@StateObject`, `@ObservedObject`, `@Binding`, `@EnvironmentObject`, or `ObservableObject` usage still gives one coherent source of truth; and whether sibling views or models were updated with the same ownership model.
- Isolation and lifetime semantics: `@MainActor` and actor annotations, `Task` versus `Task.detached`, escaping closures, capture lists, callback hops, cancellation and cleanup paths, and whether equivalent UI and non-UI code paths now run under the same executor and lifetime rules.
- Type and dispatch semantics: optional handling, `as?` or `as!`, implicitly unwrapped optionals, `Any` or existential use, overload sets, default arguments, protocol-extension defaults, and whether the code that actually dispatches or unwraps still matches what nearby callers appear to assume.
- Boundary and companion files that can reveal silent Swift drift, especially initializers, public signatures, extensions in other files, `Equatable` or `Hashable` or `Identifiable` behavior, Codable or bridging code, and tests that still encode the old Swift contract.

## Pass criteria
- The wider change preserves one deliberate Swift ownership model for the affected feature: UI-driving state has a clear owner and observation path, copied values are not treated like shared references, and shared mutable state has an explicit isolation boundary.
- Optionality, casts, erased types, overloads, and defaulted APIs stay honest for visible callers, so call sites do not depend on ambiguous dispatch, hidden force-unwrapping assumptions, or wrapper behavior that changed in only one place.
- Async, callback, and SwiftUI paths remain internally consistent: actor hops are explicit where needed, capture and cancellation behavior matches nearby paths, and companion callers or tests move with any Swift-semantic change.

## Fail criteria
- The diff makes a one-sided SwiftUI or observation change, such as moving state into a new owner, wrapper, or model on one path while sibling views, bindings, environment reads, or observable properties still assume the old ownership, publication, or render-time behavior.
- The change alters actor or task semantics without updating the wider feature, such as isolating one path to `@MainActor`, introducing actor-owned state, or spawning detached work while neighboring callbacks, helpers, or UI updates still read and write the same state under contradictory isolation rules.
- The diff changes Swift value, reference, or type semantics in a way the repository does not absorb, such as switching a model's mutation or identity behavior, broadening optional or cast-based failure modes, or introducing erased or implicitly unwrapped values that keep the code compiling while nearby callers still rely on stronger guarantees.
- A Swift API or dispatch refactor compiles but changes which implementation or lifetime model actually applies, for example through overload reshaping, default arguments, protocol-extension behavior, property-wrapper refactors, or public initializer changes, while neighboring call sites, conformances, or tests still encode the previous semantics.
- The PR fixes one visible Swift semantic hazard but leaves adjacent constructors, sibling view models, companion extensions, or alternate call paths on the old contradictory semantics.

## Do not flag
- Style-only issues, naming preferences, formatting churn, or linter-grade concerns with no observable Swift semantic effect.
- Generic security, performance, API, data, ops, or testing issues unless the repository evidence shows the root cause depends on Swift behavior such as observation ownership, actor isolation, optional semantics, dispatch, or value versus reference rules.
- A single isolated issue already fully covered by a narrower Swift check unless nearby files also show a broader inconsistent Swift contract.
- Intentional compatibility shims, Foundation or Objective-C bridges, or explicit fail-fast wrappers when the Swift-side contract is visible and consistent.
- Cases where the repository does not expose enough nearby context to establish ownership, isolation, or dispatch behavior; use `unknown` instead.

## Confidence guidance
`HIGH` when the diff and nearby Swift files show concrete semantic drift across multiple paths, especially inconsistent state ownership, actor isolation, value-versus-reference behavior, or dispatch and optionality assumptions. `MEDIUM` when the Swift mechanism is clear but one part of the ownership or boundary story is hidden behind helpers, wrappers, or framework wiring. `LOW` when the conclusion depends on generated code, opaque framework behavior, or external runtime context that the repository does not show clearly enough; prefer `unknown` in that case.

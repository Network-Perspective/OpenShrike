---
id: rust-999
title: Broad Rust review catches unintended ownership, async, and unsafe regressions
domain: rust
language: rust
app-type: [any]
status: active
sources:
  - type: article
    title: Google Engineering Practices — Code Review Developer Guide
  - type: book
    title: Looks Good to Me: Constructive Code Reviews
  - type: book
    title: The Rust Programming Language
  - type: standard
    title: Rust API Guidelines
  - type: standard
    title: Clippy lint documentation
  - type: book
    title: The Rustonomicon
  - type: article
    title: Tokio documentation + Alice Ryhl's blog ("What is blocking?", ryhl.io)
---

# rust-999: Broad Rust review catches unintended ownership, async, and unsafe regressions

## Intent
- Catch Rust changes that compile but quietly change ownership, borrowing, task, panic, trait, or soundness semantics across the wider component.
- This is the final Rust-specific sweep for interaction effects: aliasing that became broader than intended, async paths that now own or drop work differently, and safe-looking APIs whose invariants moved into comments, callers, or `unsafe` code.
- Judge the change as a language-semantics change, not as a generic security, performance, or architecture concern.

## Applicability
- Applies to Rust changes that touch ownership-bearing types, borrowed or shared state, `async` code, trait impls, public or reusable APIs, `Drop`, `unsafe`, FFI, serialization-facing types, or conversions whose behavior depends on Rust's move, lifetime, auto-trait, and panic model.
- Inspect the broader Rust context when the diff changes one path but neighboring constructors, impls, task boundaries, or caller expectations may still encode the old semantics.
- Return `unknown` only when the language signal is genuinely hidden, such as generated code, macro expansion, or off-repo invariants that the repository does not expose.

## What to inspect
- Changed structs, enums, lifetimes, smart-pointer choices, `Clone` or `Copy` behavior, interior mutability, and whether companion constructors, trait impls, `Drop`, and callers still enforce the same ownership and aliasing story.
- Async call chains, spawned tasks, cancellation and shutdown paths, held borrows or guards, `Send` and `'static` requirements, and nearby synchronous helpers that may still impose different task-ownership or drop semantics.
- `Result`, `Option`, panic paths, error conversions, `unwrap` or `expect`, and equivalent branches in sibling functions so caller-visible failure behavior stays consistent across the same abstraction.
- `unsafe` blocks, raw pointers, manual `Send` or `Sync`, FFI or layout-sensitive types, `repr` and serialization assumptions, plus surrounding comments and helper code that must still prove the soundness contract after the change.
- Nearby modules, re-exports, feature-gated code, tests that encode invariants, and companion files that show whether one changed use of a Rust feature left adjacent paths on contradictory semantics.

## Pass criteria
- The change preserves one coherent Rust semantics story across the affected area: ownership transfer versus borrowing is deliberate, shared mutation is explicit, async task lifetime and cancellation behavior are consistent, and caller-visible failures use one predictable contract.
- Trait impls, conversions, visibility, and smart-pointer or interior-mutable wrappers do not silently broaden aliasing, copying, thread-sharing, or mutation rights beyond what adjacent code and docs already promise.
- Any `unsafe`, FFI, or layout-sensitive change keeps its local invariant explicit and remains matched by the surrounding safe API, `Drop` behavior, and thread-safety assumptions.
- When the diff updates one side of a language feature transition, nearby constructors, impls, and equivalent paths are updated too, so the repository does not carry mixed old and new Rust semantics for the same concept.

## Fail criteria
- The diff changes ownership, borrowing, or mutability semantics in one place but leaves adjacent constructors, trait impls, destructors, task handoff code, or callers on the old model, so aliasing, lifetime, or resource-scope assumptions now disagree across equivalent paths.
- Async changes remove one blocking or cancellation hazard but still leave neighboring paths with Rust-specific task-model regressions such as dropped futures, `!Send` captures where spawned work must be `Send`, guards or borrows that outlive suspension, or shutdown paths that now depend on accidental drop timing.
- Equivalent Rust APIs now tell contradictory failure stories, such as one path returning `Result` or preserving source context while another panics, unwraps, erases `Option` or `Err` meaning, or lets panic behavior escape a thread, destructor, or FFI boundary.
- A trait, generic, conversion, visibility, or wrapper change compiles cleanly but quietly changes dispatch or auto-trait behavior, broadens copying or sharing, or exposes invariants that downstream code must now infer from implementation details rather than types.
- An `unsafe`, FFI, raw-storage, or serialization-sensitive change preserves local behavior but weakens the surrounding Rust soundness contract by widening lifetimes, layout assumptions, pointer validity assumptions, manual `Send` or `Sync`, or other invariants without updating the nearby proof.
- The change is a partial fix: one branch, impl, feature-gated module, or call path was migrated to the new Rust semantics, but sibling paths still encode contradictory ownership, panic, async, or soundness behavior.

## Do not flag
- Style-only or idiom-only preferences, naming, formatter churn, or lints with no visible semantic risk.
- Generic security, reliability, performance, API, data, or architecture issues whose failure does not hinge on Rust semantics such as ownership, borrowing, auto-traits, panic behavior, `Drop`, or `unsafe` contracts.
- Isolated single-site issues already fully and precisely covered by a narrower Rust check when the diff shows no wider semantic drift around them.
- Cases where the repository does not expose enough evidence to judge the invariant, such as macro-generated internals, opaque external crates, or off-repo contracts.

## Confidence guidance
- `HIGH` when the diff and nearby Rust context directly show conflicting ownership, async, panic, trait, or unsafe semantics across multiple related paths.
- `MEDIUM` when the local change strongly suggests a broader Rust-model regression but part of the invariant sits in nearby helpers, macro output, or unchanged companion code.
- `LOW` when the concern depends on hidden expansion, external crate behavior, or assumptions that the repository does not make inspectable.

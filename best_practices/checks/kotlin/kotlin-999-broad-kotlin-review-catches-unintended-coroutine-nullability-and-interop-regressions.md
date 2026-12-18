---
id: kotlin-999
title: Broad Kotlin review catches unintended coroutine, nullability, and interop regressions
domain: kotlin
language: kotlin
app-type: [any]
status: active
sources:
  - type: article
    title: Google Engineering Practices - Code Review Developer Guide
  - type: book
    title: Looks Good to Me: Constructive Code Reviews
  - type: article
    title: Modern Code Review Research - Google & Microsoft Studies
  - type: book
    title: Effective Kotlin
  - type: standard
    title: Kotlin Coding Conventions + Kotlin docs on coroutines
  - type: book
    title: Java Concurrency in Practice
---

# kotlin-999: Broad Kotlin review catches unintended coroutine, nullability, and interop regressions

## Intent
Catch Kotlin changes that look locally tidy but quietly change the language-level contract: coroutine ownership and cancellation, nullability and platform-type honesty, value-versus-reference behavior, sealed or defaulted APIs that no longer tell the whole story, and Java or framework interop that reintroduces JVM semantics Kotlin code was relying on.

## Applicability
Applies when a PR changes Kotlin production code that uses or exposes coroutines, nullable or inferred types, collections or data/value objects, extension or sealed modeling, delegated or defaulted APIs, or Kotlin code that wraps Java, Android, Spring, JDBC, or other JVM-authored libraries. Review it as a broad final Kotlin sweep even when narrower checks already matched; return `unknown` only when the surrounding ownership, interop boundary, or affected Kotlin semantics are genuinely not visible from the repository.

## What to inspect
- The changed declarations plus nearby callers, overrides, companion objects, factories, and tests for whether Kotlin's visible contract still matches runtime behavior.
- Coroutine launch sites, scope owners, cancellation and exception paths, and any conversion between suspending code, callbacks, futures, blocking APIs, or framework lifecycle hooks.
- Nullability annotations, inferred or platform types, `as`/unchecked casts, default arguments, extension functions, sealed or enum branches, data-class fields, collection exposure, and Java-facing declarations that may change mutability, equality, initialization, or overload behavior.
- Companion files at the same boundary, especially Java classes, framework adapters, serializers, mappers, repository code, and config or module wiring that can shift semantics outside the changed line.

## Pass criteria
- Kotlin-facing APIs make nullability, mutability, ownership, and lifecycle expectations explicit, especially at Java or framework boundaries, so equivalent call paths do not depend on hidden platform assumptions.
- Coroutine work remains owned by an appropriate scope, cooperates with cancellation, and preserves intended failure semantics across nearby call paths instead of mixing structured and unstructured behavior.
- The wider change keeps Kotlin modeling internally consistent: sealed or enum handling is exhaustive where the model is closed, defaults and extensions do not hide contradictory behavior, and value objects or collections still behave the same way the surrounding code assumes.
- Interop code normalizes JVM behavior early enough that Kotlin callers are not asked to guess about nulls, threading, exceptions, initialization order, or mutability.

## Fail criteria
- The diff introduces one-sided coroutine changes such as launching work in a broader or detached scope, switching to blocking or fire-and-forget behavior, or changing supervisor/cancellation handling in one path while neighboring paths still assume structured concurrency and shared failure rules.
- Kotlin code starts trusting weaker JVM semantics: platform types, inferred public types, unchecked casts, `!!`, or Java-origin collections cross a boundary without an explicit Kotlin decision, so some paths appear null-safe or immutable while equivalent paths are not.
- The change alters Kotlin value or dispatch semantics without updating the surrounding model, such as a data class or collection becoming mutation-sensitive, an extension/default parameter now competing with member or overload behavior, or a sealed/enum hierarchy gaining a new variant while nearby `when`, mapping, or persistence code still encodes the old closed set.
- Wrapper code around Java or framework APIs hides the real runtime contract, for example by masking blocking calls inside suspending code, swallowing interruption or cancellation, translating checked behavior into inconsistent exceptions, or relying on framework lifecycle or initialization defaults that nearby Kotlin code no longer matches.
- The PR fixes one visible Kotlin-semantic hazard in the changed line but leaves adjacent constructors, overloads, mappers, or sibling call sites on the previous contradictory semantics.

## Do not flag
- Pure style, naming, formatting, or idiom preferences when repository evidence does not show a semantic risk.
- Generic performance, security, testing, architecture, or API concerns unless the failure depends on Kotlin or JVM language behavior such as platform types, coroutine semantics, default dispatch, or mutability contracts.
- Intentional boundary shims that fail fast or preserve a framework contract when the code makes the Kotlin-side decision explicit and nearby usage stays consistent.
- Cases where only one local line is visible and the owning scope, nullability source, or interop contract cannot be established from nearby files; use `unknown` instead.

## Confidence guidance
`HIGH` when the repository shows Kotlin-specific semantic drift across the changed code and its nearby context, especially inconsistent coroutine ownership, platform-type leakage, sealed-model drift, or interop that reintroduces JVM behavior Kotlin callers are not handling. `MEDIUM` when the risk is strongly suggested but one part of the ownership or boundary story is hidden behind helpers or framework wiring. `LOW` when the concern depends on runtime or cross-language behavior that the repository does not expose clearly enough to distinguish a real Kotlin regression from a safe wrapper.

---
id: java-999
title: Broad Java review catches unintended object-model, concurrency, lifecycle, and proxy regressions
domain: java
language: java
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
    title: Effective Java
  - type: book
    title: Java Concurrency in Practice
  - type: documentation
    title: Spring Boot official docs
  - type: documentation
    title: Error Prone bug patterns documentation
  - type: article
    title: Baeldung - selected deep-dive articles
---

# java-999: Broad Java review catches unintended object-model, concurrency, lifecycle, and proxy regressions

## Intent
- Catch Java changes that still compile and look locally reasonable but quietly change semantics through mutability, publication, inheritance, lifecycle hooks, proxy dispatch, reflection, or standard-library defaults.
- This is the final Java-specific sweep after narrower checks: focus on object contracts, thread visibility, initialization and cleanup, and framework-visible method semantics that can drift across nearby code paths.

## Applicability
- Applies when a change touches Java classes, records, enums, builders, shared state, executors, futures, exception flow, serialization or binding models, annotations, reflection, or overridden and overloaded methods whose correctness depends on Java and JVM behavior rather than only business rules.
- Inspect the changed lines with nearby callers, sibling methods, supertypes, configuration classes, tests, and companion files that use the same type or lifecycle. Return `unknown` only when the decisive publication, ownership, proxy, or binding behavior is genuinely hidden outside repository evidence.

## What to inspect
- Value and object semantics: `equals` and `hashCode`, nullable versus empty returns, unchecked `Optional` unwrapping, raw versus parameterized types including raw collection deserialization, mutable fields, defensive copies for arrays and collections, constructor validation that checks the intended parameter and field, and whether neighboring constructors, builders, mappers, serializers, or callers still assume the old contract.
- Concurrency and visibility semantics: shared fields, static state, lazy initialization, reused DTOs or builders, `volatile` versus atomicity, lock scope, future ownership, executor lifetime, interruption, and whether success, failure, retry, and shutdown paths all follow the same Java concurrency rules.
- Lifecycle and dispatch semantics: constructors, `readObject`, `clone`, `close`, callbacks, overloaded and overridden methods, reflection-based instantiation, and framework annotations whose effect depends on Java method visibility, finality, proxying, or same-class invocation.
- Companion files that should move with the same semantic change, especially equivalent handlers, service methods, configuration binders, transaction boundaries, listener paths, and tests that reveal whether the repository now carries contradictory Java assumptions.

## Pass criteria
- The change uses Java's object model deliberately: equality, mutability, null and empty semantics, generic typing, and representation exposure stay internally consistent across the affected type and its nearby callers.
- Shared mutable state has a clear Java-level safety story across the whole flow: it is immutable after construction, safely published, thread-confined, or guarded by synchronization, atomic types, concurrent collections, or another repository-established ownership pattern.
- Initialization, cleanup, and dispatch align with Java semantics: partially constructed objects are not exposed, resource and executor ownership is explicit, exceptions and interrupts preserve the intended control flow, and annotation-driven behavior is placed on methods and invocation paths that the framework can actually intercept.
- Equivalent paths are updated together, so one overload, builder, transaction path, listener, or binder does not move to new Java semantics while adjacent paths still rely on the old ones.

## Fail criteria
- The diff changes a Java object contract on one side only, such as equality and hashing, null versus empty return behavior, an overriding method weakening a documented non-null contract by returning `null` on a fallback path, unchecked `Optional.get()` on paths that may still be empty, mutability, defensive copying, generic type honesty including raw collection deserialization, mismatched constructor or setter validation that checks the wrong parameter and leaves the intended field unvalidated, or a helper or method signature, including changed nullability assumptions in login or authenticator entry paths where one flow still relies on null-user behavior, while nearby builders, accessors, serializers, binders, or callers still rely on contradictory semantics.
- The diff introduces or reshapes shared mutable state without a matching Java visibility or ownership guarantee, such as unsafe publication from constructors, reused mutable collections or arrays across threads, non-atomic compound updates, lock-protected code that now calls outward, or sibling paths that still mutate the same state under different rules.
- The change relies on Java lifecycle behavior that the surrounding code does not fully absorb, such as calling overridable or external code during construction or deserialization, adding cleanup work without deterministic `close` or shutdown ownership, abandoning futures or executors on only some exits, or preserving one cleanup path while another still leaks the old resource model.
- The diff depends on Java dispatch, reflection, or proxy mechanics that quietly change behavior, such as overload or erasure drift, unchecked casts that move failure to runtime, reflective construction that changes exception and constructor semantics, or annotation-based framework behavior placed on `private`, `final`, or self-invoked methods while nearby code still assumes interception.
- The fix is partial or one-sided: one code path now preserves interruption, rollback, return-value usage, charset, enum representation, or binding semantics, but equivalent neighboring Java paths still follow older contradictory defaults.

## Do not flag
- Style-only issues, naming, formatting, annotation preference, or linter-grade concerns with no evidence of changed Java semantics.
- Generic security, performance, data, API, testing, or architecture concerns unless the repository evidence shows the root cause is a Java mechanism such as publication, mutability, dispatch, erasure, lifecycle entry points, proxying, or standard-library defaults.
- Generated code, isolated tests, compatibility shims, or framework-required signatures when the repository clearly preserves the intended runtime contract.
- Cases where the decisive thread ownership, proxy mode, serializer or binder configuration, or lifecycle owner is not visible enough to judge from the repository; use `unknown` instead.

## Confidence guidance
- Use `HIGH` when the diff and nearby repository files directly show the conflicting Java contract on both sides of the change, such as mismatched equality behavior, exposed mutable state, unsafe publication, partial cleanup, or proxy-dispatch assumptions contradicted by the actual invocation path.
- Use `MEDIUM` when the Java mechanism is clear but one caller, lifecycle owner, or framework path must be inferred from adjacent code.
- Use `LOW` or `unknown` when the conclusion depends mostly on external runtime wiring, generated code, deployment-only framework settings, or unseen consumers rather than repository-visible Java behavior.

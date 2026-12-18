---
id: csharp-999
title: Broad C# review catches unintended async, lifetime, deferred-execution, and binding-default regressions
domain: csharp
language: csharp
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
    title: Framework Design Guidelines
  - type: article
    title: David Fowler - ASP.NET Core Diagnostic Scenarios
  - type: book
    title: Concurrency in C# Cookbook
  - type: article
    title: Andrew Lock - .NET Escapades blog
  - type: standard
    title: Microsoft .NET runtime configuration & IOptions validation docs
---

# csharp-999: Broad C# review catches unintended async, lifetime, deferred-execution, and binding-default regressions

## Intent
Catch C# and .NET changes that compile cleanly but quietly change how work completes, how objects outlive their owner, or how framework-managed data is materialized. This is the final language-level sweep for Task semantics, DI and scope ownership, deferred execution, nullability and required-member expectations, and options or serializer defaults that can drift across adjacent code paths.

## Applicability
Applies when the diff changes C# code that uses `async` or `Task`, DI scopes or options, `IEnumerable` or `IAsyncEnumerable`, EF or LINQ query materialization, ASP.NET Core request or background lifecycles, or DTO and options types consumed by binding or serialization. Keep it broad across applications, libraries, workers, and web code whenever the change depends on .NET runtime ownership, materialization, or dispatch behavior rather than only domain rules. Return `unknown` only when the relevant lifetime, registration, serializer, or caller context is genuinely not visible from the repository.

## What to inspect
- Changed method signatures, return types, awaits, fire-and-forget calls, catch blocks, `using` or `await using` sites, and the nearby callers, overloads, interface implementations, and alternate handlers for the same flow.
- DI registrations, hosted services, controller or middleware code, background queues, `CreateScope()` or `CreateAsyncScope()` usage, and any `HttpContext`, `DbContext`, options abstraction, or other scoped object that may escape its owning scope.
- LINQ queries, iterator blocks, `IEnumerable<T>`, `IAsyncEnumerable<T>`, tracked EF entities, and whether evaluation now happens later, in a different scope, or after disposal compared with nearby equivalent paths.
- DTOs, records, options classes, model binders, JSON settings, validators, and mappers for changes to nullability, `required`, `init`, constructor shape, enum or property-name handling, and named versus unnamed options behavior.
- Companion files that should move with the same semantic change, especially equivalent endpoints, queue consumers, background workers, extension methods, and tests that reveal whether the repo still carries contradictory runtime assumptions.

## Pass criteria
- The changed call chain is internally consistent about completion, failure, cancellation, and disposal: returned tasks are observed, async work stays awaitable where it matters, and resource ownership is explicit.
- Service and object lifetimes match .NET semantics across the wider flow: scoped values stay scoped, background work owns a fresh scope when needed, and deferred sequences are materialized or consumed while their backing context is alive.
- Bound or serialized types make the intended C# and .NET defaults explicit enough that nullability, required members, option names, and materialization behavior are consistent across producers and consumers.
- Equivalent paths are updated together, so the repository does not keep one handler, overload, worker, or mapper on older contradictory language or framework semantics.

## Fail criteria
- One side of the change adopts safer async semantics but nearby paths still block on `.Result`, `.Wait()`, or `GetAwaiter().GetResult()`, use `async void`, discard a returned `Task` or `ValueTask`, swallow `OperationCanceledException`, or rely on `Task.Run` or timeout-token behavior as if it changed the underlying cancellation model.
- A request-scoped, disposable, or lazily evaluated value escapes the lifetime that owns it, such as capturing `HttpContext`, `DbContext`, or `IOptionsSnapshot<T>`, returning deferred queries or tracked entities past scope disposal, or starting background work that closes over request-bound services instead of creating its own scope.
- Registration and consumption disagree about DI or options semantics, for example a singleton now pulls scoped state, a configurator or post-config path mutates the wrong named instance, or a startup-critical consumer still assumes unchecked default binding even though the options shape or constraints changed.
- The diff changes nullable annotations, `required` members, record or constructor shape, serializer or binder naming, enum handling, or exception behavior in one boundary type or entry path, but nearby mappers, validators, tests, or sibling consumers still assume the older C# or .NET materialization semantics.
- The fix is partial or one-sided: one controller, worker, mapper, or overload was updated for the new lifetime, binding, or async rule, while neighboring repository paths that should share the same runtime contract still follow the old semantics.

## Do not flag
- Style-only naming, formatting, or abstraction-preference issues that do not change runtime semantics, ownership, materialization, or observable behavior.
- Pure security, performance, API-contract, or architecture concerns unless the failure is directly rooted in a C# or .NET mechanism such as task completion, scope lifetime, deferred execution, nullability, or binding defaults.
- Clearly isolated test code, one-off tooling, or explicit synchronous process-entry shims when the repository shows they are not part of the affected async, request, or background lifetime model.
- Deliberate compatibility layers or staged migrations when both old and new semantics are intentionally preserved and the repository evidence makes that split explicit.
- Cases where serializer settings, DI lifetime, external framework requirements, or true consumer context are not visible enough to judge; use `unknown` instead.

## Confidence guidance
Use `HIGH` when the diff and nearby repository files directly show the conflicting async, lifetime, deferred-execution, or binding behavior on both sides of the change. Use `MEDIUM` when the mechanism is clear but one caller, registration, or consumer path must be inferred from adjacent code. Use `LOW` or `unknown` when the decisive serializer, DI, hosting, or execution context lives outside the visible repository evidence.

---
id: javascript-999
title: Broad JavaScript review catches unintended runtime-model, event-loop, and value-semantics regressions
domain: javascript
language: javascript
app-type: [any]
status: active
sources:
  - type: article
    title: Google Engineering Practices - Code Review Developer Guide
  - type: book
    title: Looks Good to Me: Constructive Code Reviews
  - type: article
    title: Modern Code Review Research - Google & Microsoft Studies
  - type: article
    title: goldbergyoni/nodebestpractices (GitHub repo)
  - type: standard
    title: OWASP NodeGoat + OWASP Node.js Security Cheat Sheet
  - type: article
    title: Matteo Collina's blog & talks
  - type: article
    title: Lydia Hallie / "JavaScript Visualized" series + Jake Archibald - "Tasks, microtasks, queues and schedules"
---

# javascript-999: Broad JavaScript review catches unintended runtime-model, event-loop, and value-semantics regressions

## Intent
Catch JavaScript changes that look locally reasonable but quietly change how the language actually runs: promise timing, callback completion, shared-object mutation, coercion, module evaluation, and platform-specific runtime behavior. This is the final language-level sweep for unintended consequences that narrow HTTP, security, data, or async checks do not fully cover.

## Applicability
Applies when changed JavaScript or TypeScript relies on promises, callbacks, timers, events, module top-level code, object or array mutation, dynamic property access, serialization, or Node/browser runtime APIs. Inspect surrounding callers, sibling handlers, shared helpers, and entrypoints because JavaScript regressions often appear one hop away from the edited line. Return `unknown` only when the diff is effectively docs, types, build metadata, or generated output with no meaningful JavaScript runtime behavior visible in the repository.

## What to inspect
- Promise, callback, timer, and event flows in the changed path and neighboring paths: dropped `await` or `return`, fire-and-forget work, route or setup hooks that expose controller or view state before required async data is ready, render-before-data-ready races from ignored promises, async cleanup or cancellation helpers called inside `forEach`, `map`, or similar loops without awaiting or returning their promises, missing cleanup, mixed sync throw versus rejected promise behavior, and task-versus-microtask ordering assumptions.
- Object, array, and primitive handling around the change: shared references created by spread or destructuring, mutation of imported singletons, truthy or loose-coercive checks including always-truthy object checks that make branches unreachable, nullish versus missing state, misspelled or inconsistently named properties consumed across controller/template or similar view-model boundaries, and conversions through JSON, `Date`, numbers, strings, or platform APIs.
- Module and runtime boundaries: top-level work, import order, CJS versus ESM interop, environment detection, globals, React list reconciliation on mapped children including missing stable `key` props, `postMessage` or iframe handshakes that require `targetOrigin` to be the canonical origin (`scheme://host:port`) rather than a full URL, and whether the code assumes Node, browser, worker, stream, or emitter behavior that nearby code handles differently.
- Companion files such as callers, wrappers, adapters, tests, and config-backed bootstrap paths to see whether the change updated one use of a JavaScript feature while leaving equivalent paths on older contradictory semantics.

## Pass criteria
- Async and event-driven code uses one consistent completion model across the wider flow: work is awaited, returned, supervised, or intentionally detached with visible reasoning, and timing assumptions match JavaScript event-loop semantics.
- Values keep one honest meaning across related paths: mutation and aliasing are deliberate, nullish and absent cases are handled consistently, and coercion or serialization does not silently change behavior between sibling callers.
- Module and platform behavior is explicit: imports do not hide surprising state changes, top-level state is controlled, and environment-specific APIs are guarded or abstracted where the surrounding repo needs that distinction.
- Related callers, wrappers, and error or cleanup paths move together so the repository shows one coherent JavaScript runtime model rather than mixed old and new semantics.

## Fail criteria
- The diff changes one async path but leaves sibling paths on contradictory JavaScript semantics, such as one branch awaiting, returning, canceling, or cleaning up work while another silently drops the promise, loses `finally` behavior, or relies on timer ordering that JavaScript does not guarantee.
- The change introduces value-model dishonesty: truthiness or loose coercion replaces explicit shape or nullish checks, shared objects or arrays are mutated through aliases, or spread, defaults, destructuring, and JSON conversion now blur missing, `undefined`, empty, and zero into different meanings on nearby paths.
- The diff changes module or runtime behavior in ways callers cannot infer from the visible API, such as mutable top-level singletons, import-order dependence, CJS or ESM default-versus-named interop mistakes, or Node/browser global assumptions that would shift behavior across environments.
- The code now mixes incompatible JavaScript completion or error contracts, such as callback completion beside returned promises, sync throw on one path and rejection on another, or emitter, timer, and promise interactions that make failure or completion observable on only some paths.
- A partial fix updates the changed function but not neighboring wrappers, adapters, tests, or call sites, leaving two incompatible JavaScript semantics active in the same flow.

## Do not flag
- Style-only or linter-only issues such as formatting, naming, semicolons, arrow-versus-function preference, or other choices that do not change JavaScript semantics.
- Generic security, performance, API, data, ops, or testing concerns unless the repository evidence shows the root cause is a JavaScript language default, runtime rule, or platform quirk named above.
- Intentional compatibility shims, framework-required patterns, or deliberate environment branches when the repository clearly documents the contract and surrounding code handles it consistently.
- Cases where the decisive runtime behavior lives in generated code, external infrastructure, or hidden framework internals, so repository evidence cannot show whether the JavaScript semantics are actually unsafe.

## Confidence guidance
`HIGH` when the changed code and nearby context directly show a JavaScript semantic mismatch or contradictory runtime assumption. `MEDIUM` when part of the promise, value, or module flow is inferred from adjacent helpers or tests but the language mechanism is still visible. `LOW` when the risk depends on framework internals, external runtime configuration, or unseen generated code; use `unknown` when the JavaScript signal itself is not available.

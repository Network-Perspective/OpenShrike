---
id: typescript-999
title: Broad TypeScript review catches dishonest static types, runtime-model drift, and type-boundary regressions
domain: typescript
language: typescript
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
    title: Effective TypeScript
  - type: standard
    title: TypeScript Handbook + "Do's and Don'ts" page
  - type: standard
    title: Zod / Valibot documentation - runtime validation at boundaries
  - type: article
    title: Parse, Don't Validate
---

# typescript-999: Broad TypeScript review catches dishonest static types, runtime-model drift, and type-boundary regressions

## Intent
Catch TypeScript changes where the types look cleaner or stricter, but the real JavaScript behavior, runtime shape, initialization order, or async contract has become less honest. This is the final language-level sweep for places where structural typing, assertions, nullability, overloads, unions, module evaluation, and promise semantics can preserve compilation while quietly changing behavior.

## Applicability
Applies when a change materially depends on TypeScript or JavaScript runtime semantics expressed through TypeScript: assertions, `unknown` or `any`, unions, overloads, optional or nullable fields, generics, exported types, promise-based APIs, schema or normalization helpers, or module/import behavior. Review the wider change context, not just the touched line, because these regressions usually appear where a type declaration, parser, caller, serializer, and runtime code drift apart. Return `unknown` only when the relevant declarations, runtime adapters, or entrypoint behavior are genuinely outside the repository or hidden strongly enough that the type-to-runtime relationship cannot be established.

## What to inspect
- Changed TypeScript declarations together with nearby constructors, validators, schema helpers, serializers, reducers, and call sites that create or consume the same values.
- Places where `as`, `any`, postfix `!`, truthiness, optional properties, enum or literal choices, overload order, generic defaults, or mapped utility types may change what callers can safely assume, including `===` or `!==` on wrapped value objects such as `Date`, `Dayjs`, or `URL` when semantic equality is intended.
- Async and evented paths around the change for mixed sync or async completion, dropped `await` or `return`, promise ownership, rejection propagation, and queue or microtask ordering.
- Import, export, and module bootstrap code for import-time side effects, circular initialization, environment-sensitive globals, and declaration or runtime mismatches between what is exported and what really exists.
- Neighboring old paths and companion files to see whether one use of a type, parser, normalization rule, or async contract was updated while equivalent paths still follow older contradictory semantics.

## Pass criteria
- The static types, runtime parsing or normalization, and actual object or serialized shapes all tell the same story across the touched code paths.
- Union, overload, nullable, and generic changes make invalid states or impossible combinations harder to express, and companion callers and helpers are updated consistently.
- Promise-based APIs keep one timing and error model across fast and slow branches, with clear ownership of started work and no hidden branch-dependent scheduling surprises.
- Module and export changes keep initialization, side effects, and runtime requirements explicit enough that callers are not misled by a simpler-looking type surface.
- Any necessary escape hatch such as a cast or assertion is tightly local, backed by visible proof, and does not leak a dishonest trusted type into wider application code.

## Fail criteria
- The diff narrows or prettifies a type on one path, but sibling paths still cast, widen, or trust equivalent runtime values differently, leaving the repository with contradictory semantics for the same supposed contract.
- A parser or schema helper returns an envelope or validation result such as a `safeParse` object where callers reasonably treat it as normalized domain data, and sibling call sites handle that runtime shape inconsistently enough to persist, serialize, or branch on the wrong object.
- A change to unions, overloads, enums, optional fields, nullable or optional collections, generic relationships, or exported types still compiles but changes runtime shape, nullability, comparison, dispatch, or serialized expectations without matching updates to guards, constructors, serializers, or callers, including array destructuring or first-element access that can still produce `undefined` at runtime, one-sided nullable-prop migrations where an enabled UI action still depends on an older sibling prop to render its follow-through, or identifier and lookup migrations where sibling paths still use stale keys or impossible self-matching predicates.
- Code relies on structural assignability, `as`, `any`, postfix `!`, or truthiness to stand in for missing runtime proof, so the type checker now claims a guarantee the repository no longer visibly enforces.
- An async refactor fixes one branch but leaves nearby paths with different completion timing, lost `await` or `return`, swallowed rejection behavior, or orphaned work whose lifecycle is no longer owned consistently.
- Import, export, or initialization changes introduce order-sensitive side effects, circularly initialized values, or declaration-versus-runtime mismatches that are visible in repository code even though the public TypeScript surface still appears valid.

## Do not flag
- Style-only type rewrites, naming changes, or equivalent refactors where repository evidence shows the same runtime shape, initialization, and async behavior still hold.
- Generic security, API, data, performance, or architecture concerns when the observed risk does not depend on a TypeScript or JavaScript language mechanism.
- Deliberate interop shims, declaration files, or boundary adapters when the unsafe edge is visibly quarantined, justified, and not re-exported as a broadly trusted application type.
- Missing docs, tests, or process metadata by themselves; this check is about language semantics, not review workflow.
- Cases where the key parser, declaration, bootstrap path, or runtime helper is not present in repository evidence strongly enough to judge a real type-to-runtime mismatch.

## Confidence guidance
- `HIGH` when the diff and nearby files directly show a mismatch between the declared TypeScript contract and the runtime behavior, shape, initialization order, or promise semantics.
- `MEDIUM` when the problem depends on one or two local helpers or companion files, but the surrounding repository evidence still points to contradictory TypeScript semantics.
- `LOW` when the suspected mismatch depends on generated code, external declarations, framework internals, or runtime wiring that is not visible enough in the repository to confirm.

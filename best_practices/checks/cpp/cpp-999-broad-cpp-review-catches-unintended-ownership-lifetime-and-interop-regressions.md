---
id: cpp-999
title: Broad C++ review catches unintended ownership, value-category, lifetime, and interop regressions
domain: cpp
language: cpp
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
    title: C++ Core Guidelines
  - type: book
    title: Effective Modern C++
    author: Scott Meyers
    year: 2014
  - type: standard
    title: Google C++ Style Guide
  - type: book
    title: A Tour of C++
    author: Bjarne Stroustrup
    year: 2018
---

# cpp-999: Broad C++ review catches unintended ownership, value-category, lifetime, and interop regressions

## Intent
Catch C++ changes that still compile yet quietly change the program's ownership, borrowing, dispatch, initialization, or object-model semantics. This is the final language-level sweep for interaction bugs that narrow RAII, concurrency, or API checks may miss when the real failure comes from C++ value categories, storage duration, or low-level interop behavior across nearby code.

## Applicability
Applies when the diff changes C++ types, declarations, or control paths whose meaning depends on value vs reference semantics, copy or move behavior, object lifetime, virtual dispatch, templates or overload resolution, storage duration, or C/C++ buffer and handle boundaries. Inspect it even when the user-visible feature is security, data, API, or performance related if the risky part is really a C++ semantic shift. Return `unknown` only when the changed code is generated or the ownership, lifetime, or dispatch contract is hidden behind macros, binaries, or external headers with no usable in-repo evidence.

## What to inspect
- Read the changed declaration and implementation together with nearby callers, factories, container storage sites, tests, and companion headers or translation units.
- Trace where objects changed from value ownership to references, raw pointers, smart pointers, spans, `string_view`, iterators, callbacks, or other non-owning views, and whether those borrows can outlive the owner or survive reallocation, move, or destruction.
- Check copy, move, forwarding, capture, and return paths for moved-from reuse, accidental copies, object slicing, wrong overload selection, template-deduction drift, or dispatch behavior that changed because qualifiers or types changed.
- Inspect static, `thread_local`, and boundary code around buffers, `c_str()`, handles, serialization, and C interop for initialization-order, destruction-order, constness, signed-size, and lifetime assumptions.
- Compare nearby unchanged paths after any modernization or refactor so one constructor, helper, overload, or callback is not still operating under older contradictory semantics.

## Pass criteria
- The change keeps ownership and borrowing rules internally consistent across declarations, implementations, storage sites, and callers, and non-owning views are provably shorter-lived than the objects they observe.
- Copy, move, reference, and polymorphic behavior remain deliberate: moved-from objects are not reused as valid state, polymorphic objects are not silently sliced, and overload or template changes still route calls to the intended semantics.
- Static-duration objects, `thread_local` state, and interop wrappers preserve clear initialization, destruction, size, and constness guarantees instead of relying on incidental behavior.
- Related code paths, helpers, and tests are updated together so the repository shows one coherent C++ object-model story rather than a partial migration split between old and new semantics.

## Fail criteria
- The diff returns, stores, or captures a reference, raw pointer, iterator, `span`, `string_view`, `c_str()` result, or similar view to data whose owner is local, temporary, moved-from, container-backed, or otherwise not guaranteed to outlive that use.
- A change from value to reference, copyable to move-only, owning to borrowed, or concrete to polymorphic semantics leaves nearby callers, members, lambdas, or cleanup paths still assuming the old copy, lifetime, or mutability behavior.
- The change introduces language-driven runtime drift such as object slicing, post-move use as meaningful state, accidental overload changes, forwarding mistakes, or virtual dispatch behavior that no longer matches the surrounding class contract.
- Low-level boundary code weakens C++ guarantees by exposing borrowed buffers or handles past their lifetime, by mixing incompatible constness or size semantics, or by handing C/C++ interop code ownership the callee cannot actually honor.
- One path is updated to a safer C++ mechanism but adjacent constructors, factories, callbacks, container uses, or companion overloads remain on contradictory semantics, leaving the repository with a one-sided fix.

## Do not flag
- Style-only choices such as `auto`, brace form, naming, or whether one modern type would be prettier when no semantic risk is visible.
- Pure performance opinions that do not change ownership, lifetime, dispatch, or object validity.
- ABI-constrained adapters that must use raw pointers or pointer-plus-size signatures when the adapter immediately re-establishes explicit lifetime and ownership rules before project code uses the data.
- Local references, spans, iterators, or views that are clearly consumed within the owner's stable lifetime and do not escape.
- Generic security, API, or reliability concerns when the repository evidence does not show a C++ semantic mechanism behind the risk, or when macros, templates, or external libraries hide too much of the contract to judge reliably.

## Confidence guidance
- `HIGH` when the repo shows both the owning object and the escaping or mismatched use, or when nearby callers and storage sites clearly still assume older C++ value or lifetime semantics.
- `MEDIUM` when the regression is inferred from companion headers, visible callers, tests, or template use, but one part of the contract is indirect.
- `LOW` when macro expansion, external ABI documentation, or unseen template instantiations determine the real semantics; use `unknown` if repository evidence cannot show who owns, borrows, dispatches, or outlives whom.

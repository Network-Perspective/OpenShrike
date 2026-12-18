---
id: python-999
title: Broad Python review catches unintended runtime-model, mutability, protocol, and async-semantics regressions
domain: python
language: python
app-type: [any]
status: active
sources:
  - type: article
    title: Google Engineering Practices - Code Review Developer Guide
  - type: book
    title: Looks Good to Me: Constructive Code Reviews
  - type: book
    title: Effective Python
  - type: book
    title: Fluent Python
  - type: article
    title: The Hitchhiker's Guide to Python + Google Python Style Guide
  - type: article
    title: Python asyncio docs + Lynn Root - asyncio: We Did It Wrong
  - type: standard
    title: Python Packaging User Guide
---

# python-999: Broad Python review catches unintended runtime-model, mutability, protocol, and async-semantics regressions

## Intent
This check is the final Python-specific sweep after narrower rules. It looks for regressions caused by Python's own runtime model: import-time execution, shared mutability, truthiness and sentinel behavior, iterator and context-manager lifetimes, protocol and dunder dispatch, and sync/async boundary semantics. The goal is to catch changes that are locally plausible but become incorrect when Python's defaults interact with nearby callers, wrappers, or module state.

## Applicability
Apply this when a change alters Python functions, classes, module top level, decorators, descriptors, context managers, iterables, exceptions, async code, or text/bytes and serialization boundaries. Inspect the changed code together with nearby callers, sibling helpers, tests, package exports, and entry points so the Python contract is judged across the touched area, not one line at a time. Return `unknown` only when the relevant Python behavior is hidden behind generated code, C extensions, or wrappers whose ownership and semantics are not visible in repository evidence.

## What to inspect
- Changed functions, methods, classes, `__init__.py` files, module-scope code, decorators, descriptors, context managers, and async entry points, plus nearby callers and tests that reveal the intended Python contract.
- Whether the value model stays honest: truthiness versus explicit `None` checks, exception versus sentinel returns, mutable aliasing versus defensive copies, late-bound closures, repeated nested mutables, and iterable versus sequence assumptions.
- Whether runtime behavior stays deliberate: top-level side effects, shared module globals, import-cycle pressure, decorator or descriptor setup work, dataclass defaults evaluated once at import time for per-instance metadata such as timestamps, `super()` and MRO use, dunder or protocol changes, and metadata-preserving wrappers.
- Whether lifetime and scheduling semantics remain consistent across related paths: context-manager cleanup, generator teardown, resource ownership, awaiting and task ownership, cancellation behavior, and sync work crossing into async code.
- Whether Python boundary semantics are updated together: `str` versus `bytes`, encoding and decoding, mapping and attribute protocols, type-specific handling for non-numeric ordering keys such as `datetime`, framework-backed collection semantics such as ORM/queryset slicing bounds the backend supports, packaging or import-surface changes, version-gated stdlib APIs across the supported Python matrix, and exception propagation across equivalent code paths.

## Pass criteria
- The change uses Python features deliberately and consistently across the touched area, with one clear contract for absence and failure, one visible ownership model for mutable state and resources, and one coherent sync/async model for equivalent paths.
- Nearby callers, wrappers, decorators, descriptors, context managers, and exported module surfaces are updated when the change alters how values are compared, iterated, awaited, encoded, mutated, or initialized.
- Python sharp edges that remain are made explicit by the code and surrounding evidence: shared state is intentionally owned, import-time objects are lightweight, cleanup is guaranteed, protocol behavior is compatible with visible callers, and boundary conversions are explicit instead of accidental.

## Fail criteria
- The diff updates one use of a Python feature but leaves adjacent paths on contradictory semantics, such as one caller now expecting exceptions while siblings still rely on falsey sentinels, one path copying caller-owned mutables while related paths still alias them, or one helper materializing iterables while another still reuses one-shot iterators.
- Python runtime behavior becomes implicit or misleading: import-time code performs real work, decorator or descriptor setup captures external or shared mutable state unexpectedly, `assert` or broad exception handling replaces required runtime control flow, subclasses of abstract base classes or registry-resolved handlers still omit required abstract methods and only fail when instantiated, or dunder, comparison, truthiness, or attribute-access changes alter dispatch in ways visible callers are not updated to match.
- Async or resource semantics drift within the same feature: some paths await, offload, own tasks, and preserve cancellation or cleanup correctly while sibling paths still drop coroutine objects, depend on implicit loop behavior, leak task ownership, or leave context-manager, generator, or closeable-resource cleanup on the happy path only.
- A Python boundary fix is one-sided: one `str` or `bytes`, encoding, serialization, subprocess, HTTP, import, packaging, ORM/queryset slicing, or supported-version stdlib API path is corrected, but nearby helpers or exports still expose the old Python contract, leaving inconsistent types, exceptions, blocking behavior, import semantics, backend-supported slice behavior, or interpreter-version compatibility for equivalent inputs.

## Do not flag
- Style-only edits, naming changes, import ordering, formatter churn, or linter-level issues with no observable Python semantic effect.
- Generic security, performance, API, data, ops, or architecture concerns whose risk does not depend on Python behavior itself.
- A single narrow issue already fully covered by a more specific check unless the repository evidence also shows a broader inconsistent Python contract across neighboring code.
- Test-only, generated, or obviously one-off code when the broader Python runtime or caller contract is not shipped, or when the repository does not expose enough context to judge ownership, protocol, or semantic consistency.

## Confidence guidance
- `HIGH` when the diff and nearby Python code show a concrete semantic mismatch across multiple touched paths, such as conflicting return and exception contracts, shared-versus-copied mutability, import-time side effects, protocol drift, or inconsistent async ownership.
- `MEDIUM` when the Python mechanism is clear but part of the contract lives in a helper, decorator, wrapper, or framework hook that must be inferred from nearby repository evidence.
- `LOW` when the judgment depends on hidden runtime machinery, external packaging behavior, or code outside the repository-visible Python contract; prefer `unknown` in that case.

---
id: bp-arch-999
title: Broad architecture review catches unintended boundary and design regressions
domain: arch
language: shared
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
    title: Fundamentals of Software Architecture
  - type: book
    title: Building Evolutionary Architectures
  - type: book
    title: "Clean Architecture: A Craftsman's Guide to Software Structure and Design"
    author: Robert C. Martin
  - type: book
    title: Get Your Hands Dirty on Clean Architecture
    author: Tom Hombergs
  - type: book
    title: A Philosophy of Software Design
    author: John Ousterhout
  - type: book
    title: Refactoring
    author: Martin Fowler
---

# bp-arch-999: Broad architecture review catches unintended boundary and design regressions

## Intent
Catch architecture regressions that still look locally correct but weaken ownership, boundary integrity, change isolation, or design coherence across the surrounding system. This is the broad final sweep for changes that technically work while leaving behavior in the wrong place, preserving competing designs, widening coupling, or changing structural assumptions without the companion updates that keep the repo's architecture understandable.

## Applicability
Applies when the diff changes code organization, responsibility placement, cross-module collaboration, dependency edges, abstraction boundaries, shared utilities, orchestration flow, persistence or integration ownership, or other architecture-significant structure anywhere in the repo. Review the wider affected area, not only the touched lines. Return `unknown` only when the repository does not reveal meaningful architectural ownership, boundaries, or surrounding context strongly enough to judge the change.

## What to inspect
- Changed files together with nearby callers, callees, sibling implementations, replaced paths, and the module or layer that previously owned the same concern.
- Imports, project references, package or directory placement, DI wiring, factories, mediators, adapters, shared modules, and other files that show how the changed code now fits into the larger structure.
- Whether the diff leaves both old and new architectural paths alive, updates only one entry point while peers still follow a different design, or spreads one concern across multiple layers, modules, or representations.
- New helpers, base classes, interfaces, ports, configuration switches, extension points, and common modules, plus their actual in-repo callers and whether they solve a current boundary or duplication problem.
- Adjacent tests, architecture tests, docs, ADRs, and examples when the change appears to alter an ownership rule, dependency rule, migration path, or expected collaboration pattern.

## Pass criteria
- The changed behavior lives in the layer, module, or component that now clearly owns it, or the change deliberately reassigns ownership and updates related callers, boundaries, and support files to match.
- The surrounding change tells one coherent architecture story: dependency direction remains understandable, boundary translation stays at the edge, and parallel old-vs-new implementations are either removed or kept behind a clear temporary compatibility boundary.
- New abstractions or shared code address a visible present need, such as isolating a real boundary or serving multiple concrete callers, without turning a local concern into a wider dependency magnet.
- Companion tests, docs, ADRs, migration scaffolding, or architecture rules are updated when the repo normally relies on them to explain, enforce, or safely transition structural changes.
- The resulting design reduces or at least does not increase future change amplification across unrelated modules, entry points, or call paths.

## Fail criteria
- The diff puts behavior in a convenient but wrong layer, module, controller, adapter, shared helper, or infrastructure package even though the repo already shows a more appropriate owner.
- A partial refactor or migration leaves competing paths, duplicated policy, mismatched boundary translation, pass-through structure, shared view or layout refactors that update only the primary path while fallback, alternate, or noscript entry points still rely on an incompatible design or layout model, or sibling flows on different designs without a clear bounded transition strategy.
- The change introduces a new helper, abstraction, extension point, generic service, base class, or common module that broadens coupling, adds speculative indirection, or forces unrelated code to know about a concern that was previously local.
- The diff silently changes dependency direction, ownership, lifecycle, transaction or orchestration assumptions, or module interaction patterns, but companion wiring, tests, docs, ADRs, or peer modules remain on the old assumption.
- Similar paths in the affected area now handle the same concern inconsistently, such as one path using the intended seam while peers bypass it, one module translating at the boundary while another leaks foreign or persistence details inward, a shared stylesheet or theme-token migration leaving paired desktop/mobile or sibling selectors on mismatched theme logic or changing the established light-theme value instead of keeping it anchored while only adding the dark-theme complement, or code branching on the wrong contextual object or adapter when a later scoped path can execute against a different downstream dataset or representation.

## Do not flag
- Purely local cleanup, extraction, renaming, file movement, or dead-code removal that does not materially change ownership, coupling, or boundary shape.
- Deliberate transitional code when repository evidence shows an intentional migration or compatibility phase with bounded scope, explicit bridging, and companion updates that keep the mixed state understandable.
- Small composition-root, factory, or adapter wiring changes whose job is only to connect existing boundaries rather than redefine them.
- Style-only, formatting-only, generated, vendored, or other mechanical churn with no structural effect.
- Cases where the repo does not show a stable architecture convention, ownership model, or expected companion artifact strongly enough to judge the change from repository evidence.

## Confidence guidance
Use `high` confidence when the repo already shows a clear owner, boundary, or structural convention and the diff leaves conflicting architecture across nearby code or companion files. Use `medium` confidence when the surrounding pattern strongly suggests design drift but some intent must be inferred from naming, layout, or repeated conventions. Use `low` confidence when the change may be architectural yet the repository does not show enough stable context to distinguish a real regression from a different but still coherent design.

## Remediation
Move the changed behavior back to the owning layer or module, or finish the ownership move so related callers and peers all follow the same boundary. Remove duplicated old-vs-new paths unless a visible compatibility bridge is intentionally required, and narrow any new abstraction or shared helper to the smallest real boundary that justifies it. Add the missing companion tests, docs, ADR, migration steps, or architecture rules that make the structural change reviewable and maintainable.

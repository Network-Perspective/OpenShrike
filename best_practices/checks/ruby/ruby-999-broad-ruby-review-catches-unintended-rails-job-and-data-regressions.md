---
id: ruby-999
title: Broad Ruby review catches unintended dynamic-runtime, Rails-lifecycle, and nil-semantics regressions
domain: ruby
language: ruby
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
    title: Rails Security Guide
  - type: standard
    title: Brakeman warning documentation
  - type: book
    title: Sustainable Web Development with Ruby on Rails
  - type: wiki
    title: Sidekiq best practices wiki
  - type: standard
    title: RuboCop + rubocop-rails / rubocop-performance rule docs
---

# ruby-999: Broad Ruby review catches unintended dynamic-runtime, Rails-lifecycle, and nil-semantics regressions

## Intent
- This is the final Ruby-specific sweep after narrower checks. It looks for regressions caused by Ruby and Rails themselves: open classes and dynamic dispatch, `nil` and truthiness semantics, implicit callback and scope behavior, autoload and initializer side effects, and Sidekiq or Active Record lifecycle assumptions.
- The goal is to catch changes that look locally reasonable but become wrong because Ruby hides control flow, widens dispatch, or changes meaning through framework defaults rather than explicit code at the call site.

## Applicability
- Apply this when the diff changes Ruby classes, modules, concerns, Rails models, controllers, mailers, jobs, callbacks, scopes, transactions, initializers, serializers, ERB or Rails view templates, or metaprogramming paths such as `send`, `public_send`, `constantize`, delegation, or class reopening.
- Inspect surrounding callers, sibling entry points, base classes, concerns, jobs, and tests because Ruby regressions often appear where a nearby path still relies on the old runtime contract.
- Return `unknown` only when the decisive Ruby or Rails behavior lives in gem internals, generated DSL code, or framework wiring that the repository does not expose well enough to judge.

## What to inspect
- Changed methods, callbacks, scopes, concerns, initializers, and inheritance from `Application*` base classes, plus nearby callers, routes, jobs, and tests that show the intended Ruby contract.
- Whether absence and failure semantics stay honest across related paths: `nil` versus `false`, `blank?` and `present?`, safe navigation, `try`, bang versus non-bang methods, dereferencing `find_by` or similar lookup results without a nil guard, optional string inputs in model helpers that are appended or concatenated without nil-safe handling, `rescue nil`, symbol versus string keys, and controller params that are still raw strings on one path but coerced on another.
- Whether Rails lifecycle behavior remains deliberate: `before_validation`, `before_save`, `after_commit`, `default_scope`, validation-skipping writes, transaction blocks, `deliver_later`, and job enqueue points that can move side effects to a different time or retry model.
- Whether dynamic runtime features stay bounded: `send`, `constantize`, metaprogramming, monkey patches, reopened classes, concerns, delegated methods, ERB template syntax, and initializers that can widen behavior, fail at render time, or create load-order dependence outside the changed file.
- Whether serialization, identity, and time semantics stay consistent: Sidekiq argument shapes, Active Record reload assumptions, stale model snapshots, canonicalizing equivalent scalar identifiers such as `String` versus `Symbol` before cache keys or membership checks, timezone-aware helpers, serializer `include_*?` predicate conventions and helper naming, destructive string concatenation in serializer helpers, and rescued exceptions or cleanup paths that differ between sibling request, job, and persistence flows.

## Pass criteria
- The change keeps one clear Ruby contract for absence, failure, and mutation across the touched area: callers can tell when code returns `nil`, returns `false`, raises, mutates in place, or reloads durable state.
- Rails magic stays explicit and internally consistent: callbacks, scopes, concerns, transactions, and base classes line up with the surrounding code, and side effects happen at one deliberate lifecycle point rather than being split across controller, model, and job paths.
- Dynamic dispatch, metaprogramming, and serialization remain reviewable from repository evidence: targets are visibly bounded, Sidekiq and Active Record boundaries use Ruby-safe representations, serializer predicates and helper methods follow surrounding Rails conventions, and time or initialization behavior matches nearby paths using the same feature.

## Fail criteria
- The diff fixes or refactors one Ruby path but leaves sibling code on contradictory semantics, such as one controller or job now coercing params, reloading records, or using `after_commit` while another still passes raw hashes, stale model state, or in-transaction side effects.
- The change alters `nil` or truthiness behavior without updating equivalent paths, including replacing explicit checks with `present?`, `blank?`, safe navigation, `try`, broad rescue, or mixed bang and non-bang calls in ways that change how `false`, empty values, missing keys, or exceptions are treated.
- Rails lifecycle magic now hides behavior changes: a new callback, `default_scope`, concern, base-class bypass, validation-skipping write, or model-level side effect changes query, persistence, or execution order semantics that nearby callers, transactions, or retries are not updated to match.
- Dynamic Ruby features widen behavior beyond what the visible API suggests, such as input-driven `send` or `constantize`, reopened classes, initializer or monkey-patch changes, or delegated methods that broaden dispatch or load-order dependence without a visible bounded contract.
- Boundary handling is one-sided: one path uses JSON-safe job arguments, timezone-aware time helpers, explicit exception handling, non-mutating string construction in serializer helpers, or cleanup on failure, while neighboring Ruby paths still depend on Ruby-only objects, symbol-key hashes, `Time.now`, silent rescue, destructive concatenation, or other older semantics for the same workflow.

## Do not flag
- Style-only RuboCop issues, naming, route taste, service-object preference by itself, or other cleanup that does not change Ruby or Rails semantics.
- Generic security, data, performance, ops, testing, or architecture concerns unless the repository evidence shows the root cause is a Ruby or Rails feature, default, or quirk named above.
- A single narrow issue already covered by a more specific Ruby check unless the surrounding evidence also shows a broader contradictory runtime contract across nearby files.
- Cases where the decisive behavior lives in hidden framework internals, external services, or generated code; return `unknown` instead of guessing.

## Confidence guidance
- `HIGH` when the diff and nearby Ruby code show a concrete semantic mismatch across multiple touched paths, such as contradictory `nil` handling, callback timing, dynamic dispatch widening, or request versus job lifecycle drift.
- `MEDIUM` when the Ruby mechanism is clear but part of the contract is spread across concerns, initializers, wrappers, or framework hooks that must be inferred from nearby repository evidence.
- `LOW` when the suspected problem depends on gem internals, deployment wiring, or runtime behavior the repository does not expose clearly enough to prove a Ruby-specific regression; prefer `unknown` in that case.

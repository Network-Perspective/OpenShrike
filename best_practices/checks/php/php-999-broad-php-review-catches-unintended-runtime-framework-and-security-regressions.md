---
id: php-999
title: Broad PHP review catches unintended type-juggling, lifecycle, and magic-runtime regressions
domain: php
language: php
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
    title: PHP The Right Way
  - type: standard
    title: PSR standards (php-fig.org)
  - type: article
    title: Survive The Deep End: PHP Security
  - type: standard
    title: Laravel official docs - security, validation, authentication, authorization, and queue sections
  - type: standard
    title: PHPStan / Psalm rule documentation
---

# php-999: Broad PHP review catches unintended type-juggling, lifecycle, and magic-runtime regressions

## Intent
- Catch PHP changes that still "work" but quietly change meaning because the language treats arrays, scalars, null, `false`, and magic runtime hooks more loosely than the code suggests.
- Focus the final sweep on PHP-specific semantics: coercion, truthiness, falsable APIs, dynamic access, autoload/bootstrap side effects, and serialization or hydration behavior across requests, queues, sessions, and framework boundaries.
- Hold the broader change to one internally consistent PHP runtime model instead of letting one path become stricter or safer while neighboring paths still rely on older loose behavior.

## Applicability
- Applies when the diff changes PHP code that consumes loose arrays or decoded data, branches on truthy or falsy values, uses nullable or false-returning APIs, introduces magic methods or dynamic access, alters bootstrap or service-provider wiring, or changes serialization, hydration, queue, or model lifecycle behavior.
- Inspect plain PHP, Laravel, and other PHP frameworks when the risk comes from PHP semantics or framework magic built on top of them, not from a generic web, security, or architecture concern alone.
- Return `unknown` only when the relevant runtime contract is hidden behind vendor code, deployment-only configuration, or unseen framework wiring so the PHP behavior cannot be judged from repository evidence.

## What to inspect
- Changed comparisons, guards, casts, `empty()`, `isset()`, null coalescing, `in_array()`, array-offset reads, and uses of functions or framework helpers that can return `false`, `null`, `0`, `''`, or missing keys; compare them with nearby callers and sibling entry points that handle the same value family.
- Changed constructors, promoted or typed properties, DTOs, models, accessors, mutators, casts, magic methods, and any code that serializes, queues, caches, stores in session, or rehydrates objects or arrays; inspect companion job classes, models, resources, and consumers.
- Bootstrap files, service providers, config, autoloaded helpers, static state, traits, global helpers, and event or model hooks that can add side effects or hidden control flow outside the changed method body.
- Neighboring controllers, commands, listeners, templates, policies, form requests, and config files to see whether the same PHP feature now has contradictory semantics on adjacent paths.

## Pass criteria
- The change makes PHP's value model explicit where it matters: code distinguishes missing, `null`, `false`, `0`, and empty strings deliberately, narrows loose arrays or mixed values before semantic use, and handles falsable or nullable APIs before dereference or branching.
- Object and array lifecycles stay coherent across construction, hydration, serialization, queueing, and rendering: typed properties, casts, and magic hooks preserve the invariants the rest of the change assumes.
- Hidden runtime behavior is still reviewable from the repo: bootstrap or framework conventions that affect authorization, validation, serialization, escaping, or dispatch remain explicit and consistently applied across equivalent entry points.
- When the change tightens semantics on one path, companion paths using the same PHP feature are updated too or are clearly proven to rely on a different contract.

## Fail criteria
- The diff relies on PHP coercion or truthiness in a way that changes behavior for `0`, `'0'`, `false`, `null`, empty arrays, or absent keys, or it tightens one path to strict handling while sibling paths still use loose comparisons, `empty()`, raw offsets, or non-strict membership checks for the same data.
- Changed code treats a nullable, mixed, or false-returning value as if it were a guaranteed object, array, string, or success result, so the surrounding flow silently widens behavior instead of making failure or absence explicit.
- The change introduces or modifies magic runtime behavior such as accessors, mutators, casts, `__get` or `__call`, service-provider registration, global helpers, static boot logic, or other framework hooks, but only updates one side of the contract so callers, serializers, jobs, or templates now observe different semantics than the public surface suggests.
- Serialization, queue, cache, session, include, or hydration behavior now depends on PHP object or array quirks that drop invariants, revive different state, or bypass neighboring guards, including partial hardening where one entry point normalizes or constrains the value model but equivalent PHP paths still pass the older looser shape onward.

## Do not flag
- Do not flag PSR formatting, naming, docblock style, or analyzer-only complaints unless the diff also shows a concrete PHP semantic risk.
- Do not flag generic security, performance, testing, or architecture concerns that are already covered by dedicated checks and do not depend on PHP's value model, runtime hooks, or default behavior.
- Do not flag deliberate framework conventions that are visible and consistent in the repo, such as explicit validated DTOs or form requests, explicit casts, or clearly documented queue or serialization choices.
- Do not fail when the decisive lifecycle wiring lives outside repository evidence; return `unknown` instead of guessing.

## Confidence guidance
- `HIGH` when changed code and nearby context directly show PHP-specific semantic drift such as loose comparison changes, unchecked falsable returns, hidden bootstrap side effects, or inconsistent magic lifecycle handling across equivalent paths.
- `MEDIUM` when the likely bug depends on framework magic, model casting, autoloaded helpers, or serialization behavior that is partly visible but spread across companion files.
- `LOW` when the suspected issue depends on vendor internals, runtime configuration, or hidden entry-point wiring that the repository does not expose clearly enough to prove a PHP-specific regression.

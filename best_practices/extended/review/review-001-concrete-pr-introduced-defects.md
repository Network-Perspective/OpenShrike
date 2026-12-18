---
id: review-001
title: Changed code does not introduce concrete, review-worthy defects
domain: review
language: shared
app-type: [any]
status: active
sources:
  - type: article
    title: Google Engineering Practices
    section: "What to look for in a code review: Functionality"
---

# review-001: Changed code does not introduce concrete, review-worthy defects

## Intent

Catch a behavior regression introduced by the change that a maintainer can act on before merging.

## Applicability

Use for changes to executable code, configuration or data contracts. For a diff, compare the changed behavior with the previous implementation.

## What to inspect

Trace a changed path from a reachable input or state through the affected operation to its observable result. Check callers, boundary values, error paths and tests where relevant.

## Pass criteria

No concrete regression is demonstrated by the available evidence.

## Fail criteria

A specific supported input, state or event sequence now causes an incorrect result, failure, lost data or broken contract. Cite the changed line responsible and explain the trigger, expected behavior and actual consequence.

## Do not flag

Pre-existing issues, speculative risks without a reachable trigger, stylistic preferences, missing tests alone or intentional behavior changes consistent with the new contract.

## Confidence guidance

Use high confidence for a reproducible failure or an unambiguous execution trace. If essential context is unavailable, report unknown rather than inventing a defect.

## Remediation

Recommend the smallest correction and a regression test covering the failing scenario.

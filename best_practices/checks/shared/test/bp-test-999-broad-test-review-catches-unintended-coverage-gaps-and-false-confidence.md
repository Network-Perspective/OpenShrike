---
id: bp-test-999
title: Broad test review catches unintended coverage gaps and false confidence
domain: test
language: shared
app-type: [any]
status: active
sources:
  - type: article
    title: Google Engineering Practices - Code Review Developer Guide
  - type: book
    title: Looks Good to Me: Constructive Code Reviews
    author: Adrienne Braganza
  - type: article
    title: Code Review Research & Blog
    author: Michaela Greiler
  - type: article
    title: Modern Code Review Research - Google & Microsoft Studies
  - type: book
    title: Unit Testing: Principles, Practices, and Patterns
    author: Vladimir Khorikov
  - type: book
    title: xUnit Test Patterns: Refactoring Test Code
    author: Gerard Meszaros
  - type: book
    title: Growing Object-Oriented Software, Guided by Tests
    author: Steve Freeman & Nat Pryce
  - type: article
    title: Google Testing Blog
  - type: article
    title: Where Do Our Flaky Tests Come From?
    author: Jeff Listfield
  - type: article
    title: Flaky Tests at Google and How We Mitigate Them
    author: John Micco
---

# bp-test-999: Broad test review catches unintended coverage gaps and false confidence

## Intent
Catch the testing-domain gaps that narrower checks miss: changes that technically add or update tests, yet still leave the risky behavior under-defended, over-mocked, narrowly exercised, or easy to misread as safe. This is the senior-reviewer sweep for whether the repository still has trustworthy automated evidence for the real behavior and failure modes introduced or shifted by the diff.

## Applicability
Applies when the diff changes shipped behavior, test code, shared test helpers, fixtures, fake services, snapshots or golden files, test data, or merge-time test selection in an area with visible automated-test conventions. Review the testing story across the changed behavior and its nearby context, not just whether one new assertion exists. Return `unknown` only when repository evidence does not reveal the relevant behavior, nearby test seams, or surrounding test conventions well enough to judge whether the changed evidence is meaningful.

## What to inspect
Inspect the changed production behavior together with nearby unit, integration, contract, acceptance, and regression tests for the same subsystem. Read companion files that control what is actually exercised: shared builders, fixtures, canned payloads, snapshots, golden files, fake servers, mocks, stubs, clocks, seeds, retry helpers, skip or quarantine metadata, suite manifests, and CI or path-filter rules. Compare the changed coverage with sibling entry points, boundary crossings, alternate configuration paths, compatibility paths, negative cases, rollback or cleanup paths, and any other nearby path that shares the same invariant. Check whether test names, case labels, docstrings, comments, fixture names, and setup accurately describe the exercised behavior or input shape, without obvious naming, spelling, or setup-to-scenario mismatches that reduce readability, discoverability, or confidence in what is actually covered, and whether the assertions would catch wrong outputs, wrong rejection behavior, wrong protocol or payload shape, missing side effects, missing cleanup, or broken error handling, or whether the diff mainly updates indirect test machinery so the implementation and the test now move together.

## Pass criteria
The wider change shows a deliberate, internally consistent testing story for the risk it introduces. Changed tests, or clearly relevant nearby tests that remain in force, cover the behavior and failure modes that the diff makes dangerous at seams able to detect the likely regression. The evidence is not confined to a cosmetically updated fixture, snapshot, or helper; it includes assertions or contract checks that would fail for wrong behavior, wrong acceptance or rejection, wrong payload shape, missing side effects, stale compatibility handling, or broken cleanup. Any changed builders, fakes, defaults, datasets, quarantines, or gating rules preserve or improve the suite's ability to detect the risky path, and related paths left untouched by the diff are either visibly unaffected or still defended by nearby repository evidence.

## Fail criteria
Fail when repository evidence shows the testing story became partial, one-sided, or misleading for the changed behavior even though tests were touched. This includes diffs where tests were refreshed only through snapshot, golden-file, canned-payload, fixture, or helper updates while the real new risk remains unexercised; where a bug fix or hardening change covers one expected path but leaves nearby negative, boundary, compatibility, cleanup, rollback, concurrency, timing, or alternate-entry paths exposed; where mocks, stubs, fakes, or builder defaults now bypass the real contract or boundary semantics that production depends on; where assertions were weakened to reachability, call choreography, or broad shape checks that would miss the actual regression; or where skips, quarantines, retries, path filters, suite routing, or other test-selection changes quietly reduce which risky paths are still enforced. Also fail when the repository shows a better test seam for the changed interaction, but the diff relies only on a seam so narrow, synthetic, or indirect that it would not catch the likely breakage.

## Do not flag
Do not flag style-only or structural test cleanup that leaves the exercised behavior and oracle strength materially unchanged. Do not flag focused additive tests merely because they do not restate every unaffected sibling scenario when nearby repository evidence already shows those paths remain covered and the diff does not disturb that coverage. Do not flag snapshot, fixture, or golden updates when the same area also has strong semantic or contract assertions that would catch a wrong implementation. Do not flag intentionally narrow tests for behavior that is truly local and does not depend on a broader boundary or matrix. Do not flag process-only concerns that are not visible in repository evidence. When the repository does not make the reachable risk, shared paths, or existing coverage clear enough to judge, return `unknown` instead.

## Confidence guidance
`HIGH` when the changed behavior is clear and the visible test evidence is obviously shallow, weakened, one-sided, helper-driven, or disconnected from the real risk. `MEDIUM` when the gap is likely but some protection may still exist in nearby unchanged tests, helpers, or suites. `LOW` when the repository does not clearly expose the relevant test seams, shared paths, enforcement rules, or oracle strength.

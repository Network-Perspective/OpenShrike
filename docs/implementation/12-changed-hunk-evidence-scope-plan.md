# 12 Changed-Hunk Evidence Scope Plan

## Problem

`shrike scan` currently treats non-full scopes as file-scoped. The scope resolver
captures a file allowlist, and the evaluator only checks that evidence paths come
from that file list. That lets the agent cite untouched lines inside a changed
file, which is broader than the intended "current changes" review surface.

## Goal

Tighten scan evidence validation so scoped scans stay anchored to the changed
hunks that defined the scope, while keeping the implementation pragmatic:

- modified tracked files should accept evidence only from changed hunks
  plus a small nearby-line buffer
- brand-new untracked files should continue to allow whole-file evidence
- old saved scans should still load without migration work
- edge cases without usable line anchors should fall back to existing file-level
  behavior instead of breaking scans

## Non-Goals

- no repository sandboxing or file-read jail for the model
- no attempt to forbid every possible mention of surrounding code
- no hard failure for historical saved scopes that only know about files

## Implementation

1. Extend scope metadata with per-file evidence coverage.
   - Add an additive `fileCoverage` field to `ScanScopeContext` and
     `SavedScanScope`.
   - Each entry records a repo-relative file path plus either:
     - exact changed line ranges for tracked diffs, or
     - `wholeFile=true` for new/untracked files.

2. Derive file coverage from captured git diffs.
   - Parse hunk headers from the same diff output already collected for prompt
     evidence.
   - Store current-file line ranges from the `+` side of each hunk.
   - For deletion-only hunks, store a nearby surviving-line anchor so evidence
     can still point at the deletion site.

3. Keep prompt guidance aligned with validator behavior.
   - Continue listing scoped files.
   - Add an "allowed evidence anchors" section when line coverage exists.
   - Tell the agent that evidence in modified tracked files must intersect the
     listed anchors, with a small nearby-line buffer.
   - Keep the current fallback for oversized inline diff capture.

4. Make evaluator validation line-aware.
   - Use parsed evidence locations instead of path-only splitting.
   - Reject evidence that is in the right file but outside the allowed changed
     ranges for that file.
   - Use a small buffer around changed hunks to avoid brittle failures when the
     agent anchors on an adjacent line for context.
   - If a file has no usable line coverage metadata, keep the existing file-level
     allowlist behavior.

5. Preserve the new metadata across saved-state and fix flows.
   - Save and load `fileCoverage` in `last-scan.json`.
   - Pass it through scan-session restore and docker fix request parsing so
     rechecks keep the tighter scope.

## Buffer Policy

Use a small fixed buffer of nearby lines around each changed hunk. The target is
to catch clearly unrelated evidence, not to punish harmless anchoring drift.

Initial policy:

- allow evidence that intersects a changed hunk directly
- also allow evidence within `+/- 3` lines of that hunk

This is intentionally looser than "exact changed lines only" because the agent
often anchors on the nearest stable line after a small edit.

## Tests

- extend scope tests to assert file coverage for tracked and untracked files
- add evaluator coverage for "same file, wrong line" evidence rejection
- update prompt tests and prompt goldens to reflect the new anchor section
- verify saved last-scan state round-trips the new scope metadata

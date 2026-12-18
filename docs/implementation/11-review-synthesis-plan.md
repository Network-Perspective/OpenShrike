# Review Synthesis Implementation Plan

Date: 2026-06-25

Status: phase 1 implemented

## Goal

Add a second OpenCode pass after a headless `shrike scan` so Shrike can turn
the raw saved scan snapshot into:

- `.openshrike/review.md` for a PR-level review comment
- `.openshrike/review.json` for inline annotations and other machine consumers

The review pass must merge duplicate findings that point to the same evidence,
filter out noise, and keep the original scan result as the source of truth.

## Phase 1 scope

Implemented in this phase:

- headless `shrike scan` runs, including explicit `--no-ui`
- fresh scans and `shrike scan --last-scan` in the headless path
- persisted artifacts under `.openshrike/`
- markdown stdout appending in headless mode

Explicitly out of scope in this phase:

- Ink TUI scan output
- `shrike fix`
- VS Code-triggered scans
- automatic publication to GitHub/GitLab review APIs

Those flows can reuse the same review module later, but phase 1 keeps the new
token cost and console contract limited to the headless CLI path.

## User-facing behavior

After a headless scan:

- Shrike still writes `.openshrike/last-scan.json` and `.openshrike/last-scan.md`.
- Shrike also writes `.openshrike/review.json` and `.openshrike/review.md`.
- In `--output markdown`, stdout becomes:
  - the normal scan report
  - then a blank line
  - then the rendered `review.md`
- In `--output json`, stdout stays the raw scan report JSON only.
  `review.json` and `review.md` are written to disk but are not appended to
  stdout so machine consumers keep a stable contract.

If the scan has no failing checks, Shrike skips the extra OpenCode synthesis
call and writes a deterministic no-op review artifact locally.

If review synthesis fails, Shrike warns on stderr and falls back to a
deterministic review derived from the raw scan report instead of failing the
whole scan.

## Decision record

- Keep `last-scan.json` as the authoritative scan result.
- Treat `review.json` and `review.md` as derived artifacts.
- Run review synthesis only after the saved last-scan snapshot exists.
- Feed the review pass from `last-scan.md`, not from the in-memory report.
- Preserve JSON stdout compatibility by appending review markdown only in
  headless markdown mode.
- Skip the extra model call when there are zero failing checks.
- Make review synthesis best-effort; it must not convert a successful scan into
  exit code `1`.

## Artifact shape

### `review.md`

A rendered PR-style markdown comment with:

- a short overview line
- an optional synthesized summary paragraph
- a numbered list of actionable findings
- merged check ids and evidence per finding
- remediation suggestions per finding

### `review.json`

A structured payload with:

- repository metadata
- counts for source failed checks, consolidated findings, and inline comments
- `findings[]`
  - title
  - severity
  - summary
  - merged `check_ids`
  - merged `evidence`
  - merged `remediation`
  - `comments[]` with `path`, `line`, `body`
- flattened top-level `comments[]` for annotation consumers, each carrying the
  parent finding remediation suggestions

This keeps one grouped representation for PR review text and one flat
representation for line-level annotations.

## Design

### 1. Add a dedicated review prompt

Add `prompts/review-system.md` and a review prompt builder that:

- takes the rendered `last-scan.md`
- tells OpenCode to merge overlapping findings
- tells OpenCode to drop noisy or non-actionable items
- returns raw JSON only

Unlike the scan prompt, this prompt does not inspect the repository. It only
rewrites an existing saved report into reviewer-friendly findings.

### 2. Introduce a review artifact module

Add `src/lib/review.ts` to own:

- review prompt construction
- OpenCode execution for synthesis
- JSON validation and normalization
- duplicate merging by shared inline location or evidence
- deterministic fallback rendering
- `.openshrike/review.json` / `.openshrike/review.md` path resolution

This keeps the scan command wiring small and makes later reuse in fix or VS
Code straightforward.

### 3. Keep synthesis conservative

The review module validates model output and normalizes it before writing
artifacts:

- comment locations are deduplicated
- findings that collapse to the same path/line set are merged
- evidence is normalized to repo-relative `path:line` strings
- severity is kept in a small fixed enum

If the model output is malformed or the runtime fails, Shrike falls back to a
deterministic review built from failing checks grouped by identical evidence.

### 4. Limit headless console changes

Only `src/commands/scan.ts` changes stdout behavior:

- UI scans remain unchanged in phase 1
- headless markdown appends the review comment
- headless JSON remains unchanged

This avoids breaking automation that already parses scan JSON from stdout.

## Primary files changed in phase 1

- `prompts/review-system.md`
- `src/lib/constants.ts`
- `src/lib/system-prompts.ts`
- `src/lib/types.ts`
- `src/lib/review.ts`
- `src/commands/scan.ts`
- `src/lib/init/write.ts`
- `tests/review.test.ts`
- `tests/scan-command.test.ts`
- `tests/config.test.ts`
- `tests/e2e/scan.e2e.test.ts`
- `tests/e2e/support/test-env.ts`
- `tests/e2e/support/fake-opencode-cli.js`

## Follow-up phases

### Phase 2

Reuse the same review module for:

- TUI-backed `shrike scan`
- `shrike fix` final output
- VS Code scans after a completed run

### Phase 3

Publish `review.json` directly into provider-specific review APIs:

- GitHub review comments
- GitLab discussions
- CI artifacts for downstream automation

That rollout should happen after the phase 1 artifact schema proves stable.

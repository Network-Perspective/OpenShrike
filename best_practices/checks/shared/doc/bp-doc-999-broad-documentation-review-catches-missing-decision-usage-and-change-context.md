---
id: bp-doc-999
title: Broad documentation review catches missing decision, usage, and change context
domain: doc
language: shared
app-type: [any]
status: active
sources:
  - type: article
    title: Google Engineering Practices - Code Review Developer Guide
  - type: book
    title: "Looks Good to Me: Constructive Code Reviews"
    author: Adrienne Braganza
  - type: article
    title: Architecture Decision Records
  - type: article
    title: Diataxis framework
  - type: article
    title: Write the Docs guides
  - type: standard
    title: Keep a Changelog
---

# bp-doc-999: Broad documentation review catches missing decision, usage, and change context

## Intent
Catch changes that leave the repository technically updated but knowledge-poor: future users, operators, and maintainers should not need tacit author context to understand what changed, why it changed, how to use it, and what else must change with it. This is the documentation-domain final sweep for missing rationale, stale companion docs, silent default changes, and undocumented consequences that narrower checks may miss.

## Applicability
Applies when a diff changes behavior, workflow, architecture, configuration meaning, operating assumptions, or other domain-relevant context that a future reader would reasonably need preserved in repository documentation, examples, changelogs, ADRs, comments, or runbooks. Return `unknown` only when the surrounding audience or documentation surface is genuinely not visible in repository evidence, or when the change is so local and self-evident that no durable documentation obligation can be inferred.

## What to inspect
- Changed code, config, schema, scripts, and tests, plus nearby `README*`, docs pages, examples, runbooks, ADRs, changelogs, migration notes, and inline comments that explain the affected behavior.
- Companion documentation for each affected audience: reference material for contracts and options, task docs for workflows, explanation or ADRs for non-obvious decisions, and release or migration notes for user-impacting change.
- Related paths that can drift separately, such as paired commands, mirrored config examples, sample payloads, screenshots, environment-variable docs, onboarding steps, rollback instructions, and deprecation guidance.
- Whether the diff makes a constraint, default, algorithm, policy, or dependency choice more important while leaving that knowledge recoverable only from code archaeology.

## Pass criteria
- The wider change context remains deliberately documented for the affected audience, with accurate usage, decision, constraint, and change-impact information in the repo artifacts that already serve that purpose.
- Documentation updates are internally consistent across companion surfaces the repository relies on, so examples, reference text, workflows, changelog notes, and decision records do not contradict each other.
- Significant new rationale, changed defaults, migration implications, or newly important invariants are preserved where a later reviewer or maintainer would realistically look for them.
- If no documentation file changes, repository evidence still shows that existing docs remain accurate and the diff does not create a new hidden knowledge dependency.

## Fail criteria
- The diff changes real usage, setup, operation, compatibility, or architectural intent, but the repository stays silent about the rationale, required steps, affected consumers, changed defaults, or important consequences.
- Only one side of the documentation moves: one guide, example, or note is updated while paired references, operator docs, migration guidance, release notes, ADRs, or inline explanations stay stale or contradictory.
- A non-obvious constraint, policy, decision, or caveat becomes important to safe use or maintenance, but the diff leaves it implicit in code or spread across inconsistent fragments.
- The change documents only the happy path while omitting companion impacts such as deprecation, removal, upgrade, rollback, prerequisites, alternate flows, or other repository-visible obligations introduced by the diff.

## Do not flag
- Style, tone, formatting, file placement, or wording preferences when the repository still preserves materially accurate and discoverable documentation.
- Purely internal refactors, mechanical churn, or self-evident local changes that do not alter what users, operators, or future maintainers need to know.
- Process-only gaps such as missing PR descriptions, review notes, approvals, or external release communications that are not repository artifacts.
- Cases where the authoritative documentation clearly lives outside the repository or the relevant audience cannot be determined from repository evidence; prefer `unknown` instead.

## Confidence guidance
- `HIGH`: the diff clearly changes behavior, workflow, or design context and nearby repository docs, examples, ADRs, or notes are absent, stale, or inconsistent.
- `MEDIUM`: the documentation obligation is strong but the exact audience or authoritative file must be inferred from repository structure and adjacent artifacts.
- `LOW`: the need for durable documentation depends on external context not visible in the repo; prefer `unknown` over guessing.

## Remediation
- Add or update the right repository artifacts for the affected audience, such as reference docs, how-to guidance, README sections, runbooks, ADRs, changelog entries, migration notes, examples, or inline explanations.
- Record the missing rationale, changed behavior, defaults, constraints, and downstream effects, not just the new surface name or command.
- Align companion docs in the same change and remove or rewrite stale guidance so future readers do not have to reconcile conflicting repository narratives.

---
id: bp-ops-999
title: Broad operations review catches unintended deployability and observability regressions
domain: ops
language: shared
app-type: [any]
status: active
sources:
  - type: article
    title: Google Engineering Practices - Code Review Developer Guide
  - type: book
    title: "Looks Good to Me: Constructive Code Reviews"
  - type: article
    title: Modern Code Review Research - Google & Microsoft Studies
  - type: book
    title: Production-Ready Microservices
  - type: book
    title: Observability Engineering
  - type: book
    title: Continuous Delivery
---

# bp-ops-999: Broad operations review catches unintended deployability and observability regressions

## Intent
Catch operationally incomplete changes that look correct in isolation but become unsafe to deploy, hard to observe, hard to diagnose, or hard to reverse once they run in real environments. This is the reviewer's broad final sweep for missing operational companion changes across code, config, rollout, telemetry, and recovery paths.

## Applicability
Applies when the diff changes deployable software, runtime behavior, infrastructure or deployment automation, production configuration, health signaling, telemetry, rollout controls, or operator-facing runtime assumptions. Return `unknown` only when the repository evidence does not show whether the change affects a real deploy/runtime path or hides the relevant operational surface outside the repo.

## What to inspect
- Changed application code together with deployment manifests, CI or release workflows, startup scripts, config loaders, env templates, and infrastructure definitions that must support the new runtime behavior.
- Failure paths, readiness and smoke checks, rollback or switchback logic, and whether the change adds new operational dependencies, flags, secrets, resources, or environment assumptions without a matching safe path to start, validate, and recover.
- Structured telemetry, alerting or SLO config, trace or correlation propagation, rollout identity, and whether operators could still isolate the affected build, cohort, dependency, request, or job after this change.
- Nearby services, workers, consumers, scheduled jobs, runbooks-in-repo, and sibling code paths to see whether the operational handling is consistent across related entrypoints rather than fixed on only one happy path.

## Pass criteria
The wider change stays operationally coherent: new or changed runtime behavior is backed by the necessary checked-in config, validation, rollout wiring, health or verification signals, and diagnostic telemetry for the paths it affects. Failure, rollback, and degraded-mode behavior remain at least as operable as before, and related code paths or deploy units are updated consistently enough that operators can deploy, observe, and reverse the change without hidden manual knowledge.

## Fail criteria
- The diff introduces runtime requirements or rollout assumptions that the same change does not support in repo-visible config or automation, such as missing companion updates for flags, secrets, dependencies, resources, startup ordering, or environment wiring.
- A changed request, worker, dependency hop, deployment, or recovery path loses meaningful diagnosability or traffic safety: health checks, smoke validation, correlation, structured telemetry, rollout identity, or failure attribution are missing, weakened, or updated on only one side of the path.
- The change is one-sided or partial across related operational surfaces, for example code changes without matching deployment or config updates, new failure handling without observability, new rollout behavior without rollback or verification, or hardening in one environment or entrypoint but not comparable ones nearby.
- Container, workflow, or release changes make production state less reproducible, less reversible, or more dependent on manual intervention, mutable runtime patching, or hidden operator steps, even if the feature logic itself appears correct.

## Do not flag
- Purely local, test-only, docs-only, comment-only, or mechanical refactors with no visible effect on deployability, runtime behavior, or production observability.
- Narrow issues already fully handled by an unchanged shared platform layer, reusable deployment primitive, or central telemetry middleware that the repository clearly shows still applies to the changed path.
- Missing external dashboards, pager routes, cluster policy, or secret-store contents when the repo only contains references and does not provide enough evidence to judge whether the operational control is actually absent.
- Preference disputes about tooling or style when the repository evidence does not show a concrete deployability, diagnosability, reversibility, or runtime-safety regression.

## Confidence guidance
Use `HIGH` when the diff and nearby repo context show a concrete operational mismatch, missing companion change, or weakened runtime safeguard. Use `MEDIUM` when the risk is strong but part of the deploy or observability story may be supplied by shared wrappers or platform config elsewhere in the repo. Use `LOW` when operational ownership is mostly external or the changed path's production role is only weakly evidenced.

## Remediation
Complete the operational change set, not just the feature code: add the missing config, rollout wiring, verification, telemetry, recovery path, or related-path updates needed to make the change deployable and diagnosable in practice. If the repo relies on shared operational abstractions, route the new behavior through them or extend them so the handling stays consistent across comparable paths.

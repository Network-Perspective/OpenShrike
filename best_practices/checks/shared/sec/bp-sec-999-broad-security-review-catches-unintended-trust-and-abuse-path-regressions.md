---
id: bp-sec-999
title: Broad security review catches unintended trust and abuse-path regressions
domain: sec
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
    title: Modern Code Review Research - Google & Microsoft Studies
  - type: standard
    title: OWASP ASVS 5.0
  - type: standard
    title: OWASP Cheat Sheet Series
  - type: standard
    title: CWE Top 25 Most Dangerous Software Weaknesses
  - type: standard
    title: OWASP Proactive Controls
  - type: book
    title: Secure by Design
    author: Dan Bergh Johnsson, Daniel Deogun, Daniel Sawano
  - type: book
    title: Designing Secure Software
    author: Loren Kohnfelder
    year: 2021
---

# bp-sec-999: Broad security review catches unintended trust and abuse-path regressions

## Intent
Catch security-relevant regressions that arise from changed trust relationships, widened attack surface, weakened defaults, or inconsistent companion paths across the wider change, even when no single line is already captured by a narrower injection, auth, crypto, or logging rule.

## Applicability
Applies when the diff changes any security-relevant surface or any surrounding code that can alter one indirectly: authentication or authorization flow, session or token handling, request or message boundaries, file or network access, secrets handling, client-visible state, logging or error emission, config defaults, admin or debug behavior, recovery flows, background jobs, runtime permissions, or server-side calls to other systems. It also applies when an apparently ordinary feature change affects who can trigger an action, what data can be seen, what resources can be reached, what defaults now apply, or which fallback path runs under failure. Return `unknown` only when the repository evidence does not show whether the changed area touches a trust boundary, privilege boundary, exposed surface, or externally triggerable path.

## What to inspect
- Changed entrypoints and nearby equivalent paths for the same capability, including alternate routes, admin actions, batch jobs, webhooks, recovery flows, exports, imports, and debug or maintenance paths.
- Companion middleware, policy checks, validators, serializers, templates, logging helpers, token or session helpers, feature flags, and shared wrappers used by sibling code handling the same data or operation.
- Config, environment templates, infrastructure manifests, IAM or RBAC files, cookie or header settings, framing protections such as `X-Frame-Options` or `frame-ancestors`, secret-loading code, and outbound client configuration when the diff changes exposure, permissions, or trusted destinations.
- Default branches, exception and fallback behavior, temporary bypasses, migration or backfill code, and any newly added shortcut path that could weaken the normal security posture or bypass the stack's standard security mechanism.
- Nearby tests, fixtures, and established repo patterns to see whether equivalent operations still receive the same validation, scoping, integrity protection, redaction, verification, throttling, or safe defaults.

## Pass criteria
Repository and diff evidence show that the change is deliberate and internally consistent across the wider security context. Trust boundaries remain explicit, access remains deny-by-default and least-privileged, sensitive data and security-relevant state keep appropriate confidentiality and integrity protections, and any newly exposed capability or data path is clearly bounded by matching companion controls. The change continues to rely on the repository's established security mechanisms rather than introducing a weaker side path. When the diff hardens, opens, or refactors one path, equivalent paths and surrounding helpers remain aligned so there is no weaker bypass through another route, fallback, recovery flow, background path, or operational default.

## Fail criteria
- The change broadens who can act, what they can reach, what data can be returned, or what downstream targets, files, or resources can be touched, without equally visible intent and compensating controls.
- The diff hardens one entrypoint or code path but leaves an equivalent route, secondary sink, batch job, admin path, legacy endpoint, export, recovery flow, or direct object access path weaker in a way that creates a bypass or inconsistent policy.
- The diff replaces or sidesteps an established framework or shared security control with ad hoc logic on one affected path, leaving equivalent behavior governed by weaker or inconsistent rules.
- A new default, fallback, feature flag, error path, debug or demo mode, operational shortcut, wildcard scope, or permissive exception weakens verification, authorization, redaction, integrity checking, destination control, rate limiting, or other established protection.
- Related paths become inconsistent about validation, trust conversion, auth, principal scoping, secret handling, response shaping, logging, crypto use, or secure transport so the repository no longer enforces the same security expectation for the same class of action.
- Client-visible or cross-component state is newly trusted without integrity protection, or security decisions are derived from client-controlled request metadata such as `request.referer`, or companion response, cache, serialization, or telemetry paths now expose sensitive material because the surrounding controls were not updated with the change.
- The changed code appears locally safe but, when read with nearby repository behavior, creates a new abuse path through interaction effects such as combining user-controlled selectors, broader privileges, secondary sinks, inconsistent object-level authorization lookup identifiers that miss specific policy and fall back to broader permissions, or weaker recovery or fallback logic.

## Do not flag
- Pure formatting, renaming, comment-only, or obviously behavior-preserving refactors that do not change trust, privilege, exposure, defaults, or externally reachable behavior.
- Test-only exploit fixtures, intentionally vulnerable samples, or local-development-only settings that are clearly isolated from production paths.
- Missing ideal hardening that is unrelated to the changed security surface, or cases where the repository already shows an unchanged shared control covering the path and the diff does not bypass or weaken it.
- Speculative concerns that depend on external gateways, identity providers, WAF rules, cloud policy, or deployment wiring that are not represented in repository evidence.
- Mere absence of proof about a hidden helper or platform control; use `unknown` instead of `fail` when the surrounding evidence is too weak to show an actual widened trust or abuse path.

## Confidence guidance
- `HIGH` when the diff or nearby repository context directly shows widened access or exposure, a weaker default, a skipped companion control, or an inconsistency against parallel paths handling the same capability.
- `MEDIUM` when the regression is strongly suggested by surrounding patterns but part of the enforcement may live in shared helpers or config that is only partly visible.
- `LOW` when the security relevance of the surface is plausible but the trust boundary, effective policy wiring, or production configuration is mostly outside the visible repository.
- Return `unknown` rather than `fail` when domain signal exists only weakly and the repository context cannot show whether the changed path is actually protected elsewhere.

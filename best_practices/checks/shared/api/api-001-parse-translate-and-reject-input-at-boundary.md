---
id: api-001
title: External API input is parsed, translated, and rejected at the boundary before side effects
domain: api
language: shared
app-type: [any]
status: active
sources:
  - type: book
    title: Modern Software Engineering
  - type: book
    title: Secure by Design
    author: Dan Bergh Johnsson; Daniel Deogun; Daniel Sawano
  - type: book
    title: Implementing Domain-Driven Design
    author: Vaughn Vernon
  - type: standard
    title: Microsoft REST API Guidelines; Zalando RESTful API Guidelines
  - type: standard
    title: OWASP Top 10 (2021, and the 2025 update cycle); OWASP API Security Top 10 (2023)
---

# api-001: External API input is parsed, translated, and rejected at the boundary before side effects

## Intent
Prevent malformed, unsupported, or over-posted request data from leaking into business logic, persistence, or authorization decisions.

## Applicability
Applies to HTTP, RPC, webhook, queue, and serverless entrypoints that accept external input. Return `unknown` when a visible boundary delegates immediately to a shared validator or anti-corruption layer outside scope.

## What to inspect
Changed request models, binders, validation schemas, endpoint filters, DTO-to-domain mapping, unknown-field handling, and writable-property allowlists.

## Pass criteria
External input is parsed or validated into an internal shape before side effects begin, equivalent user-entered forms are canonicalized at the boundary when needed, including case-normalizing external hostnames or URLs before case-insensitive lookup when applicable, semantically invalid or unaccepted entries, including collection-level invariants such as per-request uniqueness when relevant, are filtered out there, unsupported fields are rejected on closed contracts, and only the accepted internal shape reaches domain logic and downstream side effects.

## Fail criteria
Raw request data is trusted directly, validation happens after state changes begin, boundary handling fails to canonicalize equivalent textual forms when required for correct validation or lookup, such as case-normalizing external hostnames or URLs before case-insensitive matching, later logic or side effects consume the original payload instead of the accepted subset, unknown fields are silently ignored on a typed contract, or binders can write properties the handler did not intend to expose.

## Do not flag
Framework-enforced primitives, explicit extension bags like `metadata`, or visible shared validation layers that own the boundary contract.

## Confidence guidance
`HIGH` when unparsed input flows directly into persistence or business logic. `MEDIUM` when helpers may own validation out of scope. `LOW` when only part of the boundary is visible.

## Remediation
Validate and translate the boundary payload first, canonicalize equivalent textual forms where applicable, filter out rejected or already-accepted-existing entries as part of that translation when needed, reject unsupported input, and pass only the accepted internal shape downstream.

## Pass example
```typescript
const parsed = CreateOrderSchema.parse(req.body);
const cmd = toCreateOrder(parsed);
await service.create(cmd);
```

## Fail example
```typescript
await service.create(req.body);
```

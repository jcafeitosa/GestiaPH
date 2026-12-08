---
title: Ingeniería — GestiaPH Sign (M36 nativo)
status: accepted
locale: en
module_id: M36
adr: ADR-005
---

# Native electronic signature stack (M36)

Bounded context: `apps/api/src/signatures/` (orchestration + PDF pipeline).

## Functional scope (ZapSign / DocuSign parity — **built in-house**)

| Area | Implementation notes |
| --- | --- |
| Workflow engine | States: draft → in_signing → completed / declined / expired |
| Signers | Ordered, parallel, hybrid blocks; roles from RBAC + board roster |
| PDF | Upload or generate from template; field placement coordinates |
| Capture | Canvas signature, typed name, image upload |
| Auth signer | Magic link + session; OTP email/SMS |
| Seal | Merkle/evidence bundle + optional PDF digital signature (platform or tenant cert) |
| Storage | S3-compatible / volume per env; keys scoped `coproperty_id` |
| Notifications | Email, push, M6 (Baileys when opted-in) |
| Audit | All events → `compliance` / M34 |

## Libraries (adopt latest stable per [stack-catalog.md](stack-catalog.md) before pin)

| Concern | Candidate |
| --- | --- |
| PDF read/write | `pdf-lib` or equivalent maintained |
| Hashing | Web Crypto / Bun `crypto` |
| Image | Sharp or Bun-native resize for signature stamps |
| OTP | Internal + email provider; SMS via future SMS adapter |

**Not used:** ZapSign SDK, DocuSign API, generic `ElectronicSignatureProvider` third-party.

## API surface (draft)

- `POST /v1/sign/envelopes`
- `POST /v1/sign/envelopes/:id/send`
- `POST /v1/sign/envelopes/:id/sign` (authenticated or token)
- `GET /v1/sign/envelopes/:id/evidence-package`

OpenAPI via `@elysiajs/openapi` when E0.2 lands.

## Security

- Tokens one-time with TTL; IP + user-agent in evidence (disclose in privacy policy).
- No store raw OTP beyond verification window.
- Board flows: `BOARD_*` policies enforced before state transition.

## Legal

Gate **G-LEGAL-ESIGN** before GA marketing of qualified-signature claims.
---
title: Integración Google Workspace (Gmail, Calendar, Drive)
status: draft
locale_engineering: en
related_product: modulo-google-workspace-conjunto.md
---

# Google Workspace integration (M38)

GestiaPH integrates with **Google Gmail API**, **Google Calendar API**, and **Google Drive API** for:

- **L1** — `management_company_id` (administradora): `/director/google/*`
- **L2** — `coproperty_id` (conjunto): `/admin/google/*`

Each scope has its **own OAuth connection**, token store, and CRUD matrix (product M38 modes A–D).

**Before implementation:** verify latest API versions and OAuth scopes in [Google Workspace API docs](https://developers.google.com/workspace) and register stack in [stack-catalog.md](stack-catalog.md).

## Auth models

| Model | When | Notes |
| --- | --- | --- |
| **Per-tenant OAuth 2.0** | Coproperty or Workspace admin connects Google | Refresh tokens encrypted at rest; `state` binds `coproperty_id` |
| **Domain-wide delegation** | L1 manages many coproperties on one Workspace | Service account + admin console; strict folder prefix per `coproperty_id` |
| **Hybrid** | Mail on coproperty domain; shared Drive L1 | Document in M38 matrix model C |

Decision: [ADR-006](../architecture/adr/ADR-006-google-workspace-delegation.md).

## Minimum OAuth scopes (review at integrate time)

| API | Scopes (indicative — confirm official doc) |
| --- | --- |
| Gmail | `gmail.readonly`, `gmail.send`, `gmail.modify`, `gmail.labels` (subset per CRUD matrix) |
| Calendar | `calendar`, `calendar.events` |
| Drive | `drive.file` and/or `drive.metadata.readonly` + folder-restricted SA |

**Principle of least privilege:** map product CRUD rows to scope bundles per role template.

## API boundaries (GestiaPH API, future code)

| Route prefix | Responsibility |
| --- | --- |
| `POST /v1/tenants/{id}/google/connect` | Start OAuth consent |
| `GET /v1/tenants/{id}/google/status` | Connection health |
| `CRUD /v1/tenants/{id}/google/permissions` | Matrix M38 → Google delegation rules |
| `GET /v1/tenants/{id}/google/mail/threads` | Delegated inbox (RLS) |
| `CRUD /v1/tenants/{id}/google/calendar/events` | Official agenda |
| `CRUD /v1/tenants/{id}/google/drive/files` | Official docs metadata + proxy upload |

All mutations emit `audit_log` (M34) + `dashboard.*` / integration events (M37).

## Idempotency and webhooks

- **Calendar push notifications** and **Gmail Pub/Sub** (if enabled): verify tokens; idempotent handlers keyed by `message_id` / `event_id`.
- Rate limits: exponential backoff per Google quotas; surface degraded mode in M37 health widget.

## Security

- No store Gmail passwords.
- Encrypt refresh tokens (KMS or app-level key per ADR-001 tenant model).
- Support **disconnect** on M31 transfer: revoke tokens; export checklist Drive folders.

## Local dev

- Google Cloud project with OAuth client (test users only).
- Do not commit `client_secret.json`; use env vars per `.env.example` pattern when added.

## Verification checklist (pre-GA)

- [ ] Scopes documented per role template
- [ ] CRUD matrix E2E test with two roles
- [ ] Audit log on permission change and `/Oficial` delete attempt
- [ ] 1581 copy in connect flow (es-CO)
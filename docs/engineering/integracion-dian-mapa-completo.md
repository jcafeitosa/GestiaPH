---
title: Mapa completo — integraciones DIAN (módulo fiscal M13)
status: accepted
locale_engineering: en
parent: docs/product/modulo-fiscal-completo-dian.md
adr: ADR-003
namespace: INT-DIAN
---

# DIAN integration map (GestiaPH fiscal module)

Product umbrella: [modulo-fiscal-completo-dian.md](../product/modulo-fiscal-completo-dian.md). Strategy: [ADR-003](../architecture/adr/ADR-003-dian-strategy.md) — **partner PT** for transmission; GestiaPH owns **UBL build**, **signing**, **ledger linkage**, **retention**, **exógena export**.

> **Verify latest:** [DIAN factura electrónica](https://www.dian.gov.co/impuestos/factura-electronica), technical annexes, and PT API docs before implementation. Update [stack-catalog.md](stack-catalog.md) `last_verified` on first ship.

---

## 1. Architecture roles

| Role | Owner | Responsibility |
| --- | --- | --- |
| **Tax obligor (NIT)** | Customer | Habilitación, legal issuer, exógena filing, professional sign-off |
| **Technology Provider (PT)** | Third party (RFP) | Certified transmission, contingency channel, optional RADIAN events API |
| **GestiaPH** | Platform | Multi-tenant product data → UBL, vault signing, idempotent dispatch, audit, NIIF |
| **Accountant (P-CON)** | Human | Chart policies, period close, approve supplier invoices, exógena review |

**Default issuer NIT:** `coproperty_id` legal entity ([acta G-FISC](../archive/2026-12/programa/acta-milestone-g-fisc-ejecucion-ceo.md)); override per tenant with MSA evidence.

**Wompi vs DIAN:** payment receipt ≠ electronic invoice ([debate CFO](../archive/2026-12/programa/debates/debate-cfo.md) rodada 2).

---

## 2. DIAN touchpoint catalog

### 2.1 Onboarding & master data (no XML yet)

| ID | Touchpoint | GestiaPH artifact | PT / DIAN |
| --- | --- | --- | --- |
| ON-1 | RUT / tax profile per NIT | `fiscal_profile` per `coproperty_id` | Customer updates RUT; app stores copy |
| ON-2 | **Habilitación** as electronic invoicer | Checklist UI + status enum | DIAN pruebas → producción via PT-assisted flow |
| ON-3 | **Resolución de facturación** | `dian_resolution` (prefix, from, to, valid_to, doc_types) | Must match DIAN-issued resolution |
| ON-4 | Software / PT association | `electronic_invoice_provider_config` | PT credentials per NIT (secrets vault) |
| ON-5 | Digital certificate (signing) | `signing_certificate_ref` in vault | XAdES per DIAN annex; never in git |
| ON-6 | Test set completion | `habilitation_test_run` logs | Official DIAN test cases via PT |

### 2.2 Outbound electronic documents (emisión)

| ID | Document (DIAN family) | PH use case | Priority | GestiaPH |
| --- | --- | --- | --- | --- |
| OUT-1 | **Factura electrónica de venta** | Cuota administración, otros ingresos PH | **P0 v1** | `invoice_builder` → sign → `dispatch` |
| OUT-2 | **Nota crédito** | Reverso cartera / devolución | **P0 v1** | Linked to OUT-1 CUFE |
| OUT-3 | **Nota débito** | Ajustes de cargo | P1 | Same pipeline |
| OUT-4 | **Documento soporte en adquisiciones** | Compras PH sin FE proveedor obligado | P1 (C2b) | When accountant requires; ADR legal |
| OUT-5 | **Nómina electrónica** | Staff PH | **Out v1** | M39 PILA export only; separate project |
| OUT-6 | **POS / equivalent** | Conjunto retail CC | P3 | Only if P-OTR retail scope |

**Pipeline (all OUT-\*):**

```text
billing/charge_lines (M8)
  → accounting/invoice_builder (UBL 2.1 + DIAN extensions per annex version)
  → accounting/signer (vault)
  → integrations/dian/dispatch (PT API, idempotency key: coproperty_id + resolution + number)
  → dian_invoice (status, cufe, xml_hash, pdf_url)
  → event invoice.dian.accepted | .rejected
```

| ID | Integration step | Implementation |
| --- | --- | --- |
| OUT-A | Atomic numbering | DB transaction per `dian_resolution_id`; no duplicate under retry |
| OUT-B | CUFE/CUDE generation | Algorithm per official spec / PT library |
| OUT-C | Status sync | PT webhook `DocumentStatus` + poll backoff |
| OUT-D | Contingency mode | PT switches channel; GestiaPH queues `contingency_pending` |
| OUT-E | PDF + QR representation | Store immutable blob; resident download M8 |

### 2.3 Inbound / acquisitions (RADIAN ecosystem)

| ID | Touchpoint | GestiaPH | PT |
| --- | --- | --- | --- |
| IN-1 | Receive supplier XML | `supplier_invoice_ingest` (email, upload, PT pull) | Optional mailbox API |
| IN-2 | CUFE validation | Structural + query state via PT | DIAN validation |
| IN-3 | Match PO / M24 / M32 | Rules engine | — |
| IN-4 | Accountant approve | UI `/contador/facturas-proveedor` | — |
| IN-5 | **RADIAN events** (acuse, accept, reject, receipt) | `radian_event_log` outbox | PT transmits event |
| IN-6 | Post to CxP + journal | M13 auto-draft entry | — |

Detail: [dian-radian-recepcion-fe.md](dian-radian-recepcion-fe.md).

**OCR / photo invoice (SIPHO parity):** pre-RADIAN capture → human confirm → IN-1; not a DIAN API ([U28](../product/cobertura-100-concorrentes.md) spike C6).

### 2.4 Informational / periodic (exógena) — export, not PT transmit

| ID | Obligation | GestiaPH output | Notes |
| --- | --- | --- | --- |
| EX-1 | **Información exógena** annual | Versioned exporters per tax year | Formats target: **1001, 1003, 1005–1012, 2275, 2276** (align SIPHO parity); DIAN changes yearly |
| EX-2 | Withholding at source | Ledger + `withholding_line` | Feeds EX-1 concepts |
| EX-3 | IVA / ReteICA / retefuente reports | Trial balances + mag media | Matrices CO preconfigured |
| EX-4 | Calendar reminders | `fiscal_calendar_event` | UI only; filing is human |

GestiaPH **does not** auto-submit exógena to DIAN without explicit future scope and legal review.

### 2.5 Non-DIAN fiscal (same module, boundaries)

| Item | Module | DIAN? |
| --- | --- | --- |
| NIIF close & statements | M13 | No |
| Bank reconciliation | M35 | No |
| PILA / payroll export | M39 | Ministry of Labour / not FE nómina v1 |
| GestiaPH Sign on assembly pack | M36 | Not DIAN qualified signature unless legal process |

---

## 3. Code layout (`apps/api`)

| Path | Responsibility |
| --- | --- |
| `integrations/dian/provider.ts` | `ElectronicInvoiceProvider` interface (PT-A primary, PT-B stub) |
| `integrations/dian/pt_http.ts` | REST client, auth, retry, webhook HMAC |
| `accounting/fiscal_profile.ts` | ON-1…ON-6 |
| `accounting/dian/resolution.ts` | ON-3 |
| `accounting/dian/invoice_builder.ts` | OUT-* UBL |
| `accounting/dian/signer.ts` | Certificate use |
| `accounting/dian/dispatch.ts` | OUT-A…E |
| `accounting/dian/status_poll.ts` | OUT-C |
| `accounting/supplier_invoice/` | IN-1…IN-6 |
| `accounting/exogena/export_{year}.ts` | EX-1 |
| `accounting/tax/withholding.ts` | EX-2, EX-3 |

**Events:** see [blueprint](../architecture/blueprint-desenvolvimento.md) — `invoice.dian.*`, `dian.supplier_invoice.*`, `dian.radian.event.*`.

**RLS:** all fiscal tables scoped by `coproperty_id`; accountant multi-property via membership, never cross-tenant numbering.

---

## 4. PT contract requirements (RFP R1–R7)

Mapped to [template-rfp-pt-dian.md](../archive/2026-12/programa/template-rfp-pt-dian.md):

| GestiaPH need | PT must provide |
| --- | --- |
| Sandbox + production endpoints | R2 |
| Issue, void/credit note, status | R1 |
| Webhooks or low-latency polling | R4 |
| Contingency | R3 |
| Per-NIT numbering isolation | R5 |
| RADIAN event API (phase C5b) | RFP addendum §2b |
| DPA / subprocessors | RFP §5 |

Store in tenant config: `pt_base_url`, `pt_client_id`, `webhook_secret` (vault).

---

## 5. Security & retention

| Rule | Implementation |
| --- | --- |
| XML/PDF immutability | Write-once object storage; `sha256` on `dian_invoice` |
| Retention ≥ 10 years | Lifecycle policy + legal hold flag |
| Certificate rotation | Alert 30d before expiry; block OUT-* if expired |
| Audit | M34 log on: emit, reject, NC, RADIAN event, exógena export |
| Secrets | Vault/HSM; no `.env` production certs in repo |

---

## 6. Testing strategy

| Layer | Test |
| --- | --- |
| Unit | Numbering, UBL snapshot fixtures, CUFE vector (official or PT-provided) |
| Contract | PT sandbox mock (WireMock) from recorded fixtures |
| Habilitación | DIAN official test set per NIT pilot |
| E2E pilot | One month: M8 causación → OUT-1 → M9 payment → M35 reconcile → NIIF draft ([debate CFO](../archive/2026-12/programa/debates/debate-cfo.md) GA threshold) |

CI: **no** production DIAN calls; sandbox credentials in staging only.

---

## 7. Phased delivery vs DIAN IDs

| Product phase | DIAN catalog IDs |
| --- | --- |
| C2 | ON-1…6, OUT-1…2, OUT-A…E |
| C2b | OUT-4 |
| C5a | IN-1, IN-2, IN-6 |
| C5b | IN-5 |
| C5 | EX-1…EX-4 |

---

## 8. Open engineering gaps (track in G-FISC)

| Gap | Description |
| --- | --- |
| **GAP-DIAN-01** | Annex version pin + upgrade playbook |
| **GAP-DIAN-02** | Document soporte legal scope per copropiedad tipo |
| **GAP-DIAN-03** | RADIAN event matrix signed off by fiscal advisor |
| **GAP-DIAN-04** | Exógena exporter golden files per tax year |
| **GAP-DIAN-05** | PT-A/B selection + contract (human RFP) |

---

## 9. References

- [dian-facturacion-electronica.md](dian-facturacion-electronica.md)
- [dian-radian-recepcion-fe.md](dian-radian-recepcion-fe.md)
- [integracion-wompi.md](integracion-wompi.md)
- [ADR-002 Wompi](../architecture/adr/ADR-002-wompi-payment-flow.md)
- [debate-cfo.md](../archive/2026-12/programa/debates/debate-cfo.md)
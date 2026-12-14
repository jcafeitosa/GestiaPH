---
title: ADR-005 — Firma electrónica nativa GestiaPH (M36)
status: accepted
ceo_accepted: 2026-12-08
ceo_amend: 2026-12-08
locale: pt-BR
decision_date: 2026-12-08
---

# ADR-005: Módulo propio de firma electrónica (sin integración ZapSign / DocuSign)

## Contexto

El owner pidió **desarrollar en la plataforma** un módulo completo para GestiaPH y sus clientes con **paridad funcional** respecto a productos tipo ZapSign / DocuSign — **no** contratar esos proveedores como adapters.

**M36** orquesta aprobaciones colegiadas (doble / triple / pleno consejo) y la **experiencia de firma** de extremo a extremo dentro de `apps/api` + web/app firmante.

Marco Colombia: **Ley 527 de 1999**; copy y clasificación de niveles de firma validados por abogado (**G-LEGAL-ESIGN**). GestiaPH no es notaría.

## Decisión

1. **Producto propio `GestiaPH Sign`** (contexto `signatures/`): flujos, bandejas, plantillas, notificaciones y custodia del paquete de evidencia — **sin** `ElectronicSignatureProvider` hacia terceros.
2. **Paridad funcional objetivo** (referencia competitiva, no integración):

   | Capacidad | En plataforma |
   | --- | --- |
   | Múltiples firmantes, orden secuencial / paralelo / híbrido | Sí |
   | Campos en PDF (firma, iniciales, texto, fecha) | Sí |
   | Firma dibujada, tipeada, imagen | Sí |
   | OTP email / SMS (SMS vía proveedor mensajería) | Sí |
   | Plantillas reutilizables por L1/L2 | Sí |
   | Recordatorios y vencimiento | Sí |
   | PDF sellado + hash + audit trail **M34** | Sí |
   | API `/v1/sign/*` para automatización | Sí |
   | Invitado externo (abogado, proveedor) sin cuenta plena | Sí (enlace seguro de un uso) |

3. **Sello criptográfico:** documento final con cadena de integridad (hash SHA-256, registro inmutable M34); firma PDF opcional con certificado **de plataforma** o **cargado por tenant** (no sustituye firma cualificada DIAN sin proceso legal propio).
4. **Almacenamiento:** objetos en storage tenant-scoped (`coproperty_id` / `management_company_id`); sin PII de OTP ni claves en texto plano.
5. **Eventos internos** (`document.signing.completed`, `document.signing.declined`, …) con patrón outbox (ADR-002) — no webhooks de proveedor externo.

## Consecuencias

| Positivo | Negativo |
| --- | --- |
| Marca y margen en firma; datos en nuestro perímetro | Responsabilidad legal y operativa total |
| UX white-label es-CO unificada | Mayor esfuerzo E4/E5 vs adapter |
| Sin costo por documento a ZapSign | Dictamen + posible TSA/PKI enterprise más adelante |

## Gates

- **G-LEGAL-ESIGN:** clasificación niveles firma CO, retención 1581, disclaimers UI.
- Marketing: se permite «experiencia tipo firma electrónica en la nube»; **prohibido** afirmar equivalencia notarial sin dictamen.

## Estado implementación

Auth gated E0; núcleo M36 en **E4/E5 ext.** (ver [catalogo-modulos](../../archive/2026-12/programa/catalogo-modulos.md)). Envelope de firma implementado el 2026-12-14 (migration 0135): `sign_envelope`, `sign_signer` y `sign_evidence`, rutas `/v1/sign/envelopes` con OTP en hash (TTL, uso único) y paquete de evidencia sellado. Pendiente: entrega real del OTP (D-5), pipeline de PDF sellado y validez jurídica (G-LEGAL-ESIGN).

## Referencias

- [M36 producto](../../product/modulo-workflows-aprobacion-firma-electronica.md)
- [ingeniería firma nativa](../../engineering/modulo-firma-electronica-nativa.md)
- [integracion actas M10/M32](../../product/integracion-firma-actas-rendicion-m10-m32.md)

## Emenda de 2026-12-14: nome físico do fluxo de aprovação (M36 §5)

Registrada na revisão do PR #865. A spec M36 §5 chama a tabela do fluxo de `approval_flow`; a tabela física entregue chama-se `approval` (migration 0017) e continua com esse nome.

- **Decisão:** `approval` é a tabela do fluxo da spec. `approval_record` guarda a decisão e `approval_vote` os votos (migration 0126).
- **Motivo:** `approval` é consultada no código entregue por M16/M51 (documentos), M23 (patrimônio), M26 (seguros), M53 (fraude) e M36 (governança), e as tabelas de consumo por ato (`document_approval_use`, `asset_decommission_approval_use`, `insurance_approval_use`, `fraud_council_consumption`, `approval_consumption`) guardam `approval_id`. Renomear exigiria mudar todos esses módulos e seus testes no mesmo movimento, sem ganho funcional.
- **Não é o caso do portal de fornecedores:** as funções do M43 usam `bid_opening_approvals`, tabela própria; elas não referenciam `approval`.
- **Consequência:** quem ler `approval_flow` na spec deve ler `approval` no banco. Uma tabela separada `approval_flow` não existe; não criar outra para "cumprir" o nome da spec.
- **O que não muda:** o modelo de dados da spec M36 §5 segue sendo a fonte; só o nome físico diverge.
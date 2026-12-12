---
title: Acta — ejecución G-FISC (CEO, fase piloto DIAN)
status: accepted
locale: pt-BR
decision_date: 2026-12-08
gate: G-FISC
parent: acta-milestone-g-fisc.md
authority: Judge D2 + ADR-003
---

# Resolución DIAN piloto — sin contrato PT aún

## 1. Objetivo

Destravar **planeamento e desenvolvimento E4** (interfaces, sandbox, UBL interno) mantendo **NO-GO GA** emissão FE produção até habilitação NIT real.

## 2. Checklist humano (acta base)

| # | Ítem | Estado | Evidencia |
| --- | --- | --- | --- |
| H1 | D1 Wompi cerrado | ✅ | [judge](judge-avaliacao-decisoes.md) |
| H2 | D2 shortlist PT cerrado | ✅ | Judge D2 opção A |
| H3 | Emisor FE default | ✅ | **NIT copropiedad** por tenant; administradora solo si MSA+contador (parametrizable) |
| H4 | Shortlist evaluada | ✅ doc | Criterios [template RFP](template-rfp-pt-dian.md) §4; invitados ver §3 abaixo |
| H5 | Modo piloto | ✅ | **Sandbox habilitación** por `coproperty_id` piloto; sin contrato marco 12m hasta RFP |
| H6 | Riesgos CEO | ✅ | Dependencia PT, costo variable, numeración por NIT; aceptado fase C2 ADR-003 |

## 3. Shortlist PT (RFP — invitar en ≤30 días cal.)

| Candidato | Rol en RFP | Nota |
| --- | --- | --- |
| **Proveedor PT-A** | Invitado 1 | PT certificado DIAN CO; API REST documentada (rellenar nombre legal en hoja RFP) |
| **Proveedor PT-B** | Invitado 2 | Idem; debe ser distinto de PT-A |
| *Reserva* | pt_secondary stub | Segundo shortlist queda implementación `ElectronicInvoiceProvider` secundaria |

**CEO:** completar nombres legales/NIT en hoja RFP fuera del repo al enviar invitaciones. No commitear cotizaciones.

## 4. Piloto técnico (permite código post gate 4)

| Ambiente | Alcance |
| --- | --- |
| `sandbox_dian` | 1–2 `coproperty_id` designados; FE de prueba; sin clientes pagadores masivos |
| Producción FE | Bloqueada hasta: contrato PT + habilitación DIAN NIT emisor + G-FISC `cumplido` |

## 5. Consequências

1. [ADR-003](../../../architecture/adr/ADR-003-dian-strategy.md) status → **accepted** (alineado Judge).
2. [template-rfp-pt-dian.md](template-rfp-pt-dian.md) desbloqueado para completar §6 (fechas, PT-A/B).
3. Gate **G-FISC:** `en progreso` (piloto/doc); **GA E4** sigue NO-GO hasta contrato + habilitación.

## 6. Firmas

| Rol | OK | Data |
| --- | --- | --- |
| CEO | ✅ | 2026-12-08 |
| CFO programa | ✅ doc | 2026-12-08 |
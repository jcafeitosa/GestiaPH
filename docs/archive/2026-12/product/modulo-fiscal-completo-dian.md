---
title: Módulo fiscal completo — Colombia (DIAN + NIIF)
status: accepted
locale_producto: es-CO
module_id: M13
aliases: [M13, DPT-04, módulo contable]
extends: modulo-contabilidad-dian-niif.md
owner: CFO + CTO
gate: G-FISC
last_updated: 2026-12-08
---

# Módulo fiscal completo GestiaPH

**M13** es el **módulo fiscal y contable núcleo** por `coproperty_id`: libro PUC/NIIF, impuestos, **ecosistema DIAN** (emisión, recepción, exógena), cierre y paquete asamblea. No es solo «facturar»: es **trazabilidad fiscal extremo a extremo** desde operación (cartera, CxP, nómina export) hasta obligaciones del **NIT emisor**.

**Mapa técnico DIAN (ingeniería):** [integracion-dian-mapa-completo.md](../../../engineering/integracion-dian-mapa-completo.md).

**Spec contable detallada (existente):** [modulo-contabilidad-dian-niif.md](modulo-contabilidad-dian-niif.md) — este archivo la **engloba** y añade alcance fiscal DIAN completo.

> GestiaPH es **software**; emisión, presentación exógena y firmas de estados son actos del **responsable del NIT** (administración, conjunto, administradora, contador). Ver [debate CFO](../../../archive/2026-12/programa/debates/debate-cfo.md).

---

## 1. Perímetro del módulo

| Incluido | Módulo / INT | Notas |
| --- | --- | --- |
| Libro, PUC, comprobantes, terceros | M13 | Base |
| Cartera causación ↔ factura cuota | M8 → M13 | [Wompi](modulo-pagos-residente.md) ≠ FE |
| CxP, órdenes proveedor | M24 → M13 | Match RADIAN |
| Tesorería y **conciliación** banco ↔ recaudo ↔ libro | **M35** | Gate **G-FIN-RECON** |
| Impuestos: IVA, retención, ReteICA (matrices CO) | M13 | Calendario fiscal por NIT |
| **Emisión FE** y notas (venta/servicios PH) | M13 + **INT-DIAN** | ADR-003, PT aliado |
| **Recepción FE** proveedores + eventos **RADIAN** | M13 C5 | [dian-radian](../../../engineering/dian-radian-recepcion-fe.md) |
| **Información exógena** (archivos por año gravable) | M13 C5 | Export; no presentación DIAN desde app |
| NIIF, cierre, paquete asamblea firmado | M13 + **M36** | G-LEGAL-ESIGN |
| Consolidado operativo administradora | M14 + M1 | ≠ NIIF grupo salvo [consolidado](modulo-consolidado-financiero-grupo-administradora.md) |
| Auditoría cambios fiscales | **M34** | Inmutable XML/CUFE |

| Fuera v1 (roadmap explícito) | Motivo |
| --- | --- |
| **Nómina electrónica DIAN** | M39 export PILA/nómina; régimen aparte — no bloquear PH core |
| GestiaPH como **PT certificado** | ADR-003 fase C4+ reevaluación |
| Presentación automática portal DIAN (exógena/impuesto) | Solo export + checklist humano |
| Todos los tipos documento DIAN día 1 | Prioridad §3 mapa ingeniería |

---

## 2. Actor y emisor (parametrización)

| Campo | Valor por defecto (CEO G-FISC) | Alternativa |
| --- | --- | --- |
| **NIT emisor FE cuotas PH** | **NIT copropiedad** (`coproperty_id`) | NIT administradora (MSA + dictamen contador) |
| **Responsable exógena** | Mismo NIT que obligado tributario del conjunto | Por tercero clasificado |
| **Certificado firma XML** | Vault por NIT emisor | Rotación auditada M34 |
| **Proveedor tecnológico (PT)** | Contrato comercial PT-A/B ([RFP](../../../archive/2026-12/programa/template-rfp-pt-dian.md)) | GestiaPH no afirma «somos PT» en marketing |

Datos maestros por tenant (es-CO UI `/admin/fiscal` + `/contador`):

- Régimen tributario, responsabilidades RUT, actividad económica (CIIU).
- Resoluciones DIAN (prefijo, rango, vigencia, tipo documento).
- Calendario: cierre mensual, exógena, grandes contribuyentes.

---

## 3. Capas funcionales (vista producto)

```mermaid
flowchart TB
  subgraph operacion[Operación GestiaPH]
    M8[M8 Cartera]
    M9[M9 Wompi]
    M24[M24 Proveedores]
    M39[M39 Nómina export]
  end
  subgraph fiscal[M13 Fiscal completo]
    LED[Libro PUC / comprobantes]
    TAX[Impuestos y retenciones]
    NIIF[NIIF cierre]
  end
  subgraph dian[Ecosistema DIAN]
    FE[Emisión FE / notas]
    RAD[RADIAN recepción]
    EXO[Export exógena]
  end
  M8 --> LED
  M9 --> LED
  M24 --> LED
  M24 --> RAD
  LED --> FE
  LED --> TAX
  LED --> NIIF
  FE --> PT[PT aliado INT-DIAN]
  RAD --> PT
  TAX --> EXO
  NIIF --> PKG[Paquete asamblea M36]
```

---

## 4. Integraciones DIAN — resumen (detalle en ingeniería)

| # | Integración | Tipo | Fase | Gate |
| --- | --- | --- | --- | --- |
| D1 | Habilitación facturador (pruebas + prod) | Proceso DIAN + PT | C2 | G-FISC |
| D2 | Resolución numeración por NIT | Maestro M13 | C2 | G-FISC |
| D3 | Emisión factura electrónica venta (UBL 2.1) | API PT + firma vault | C2 | G-FISC |
| D4 | Nota crédito / débito electrónica | API PT | C2 | G-FISC |
| D5 | Consulta estado / CUFE | API PT polling/webhook | C2 | G-FISC |
| D6 | Contingencia DIAN | Delegada PT (ADR-003) | C2 | G-FISC |
| D7 | Documento soporte en adquisiciones (si aplica PH) | API PT | C2b | G-FISC |
| D8 | Ingesta XML proveedor (email/API) | M13 ingest + PT | C5a | G-FISC |
| D9 | Eventos RADIAN (acuse, aceptación, rechazo) | API PT | C5b | G-FISC |
| D10 | Validación CUFE/CUDE estructura | Local + PT | C5 | G-FISC |
| D11 | Generación archivos **información exógena** | Export M13 | C5 | G-FISC + Legal |
| D12 | Retención en la fuente → exógena | Motor M13 | C3–C5 | G-FISC |
| D13 | Conservación XML/PDF 10 años | Object storage + hash | C2 | M34 |

**No son API DIAN directa en v1:** GestiaPH habla con **PT certificado** (REST/webhooks); UBL y reglas de negocio en `apps/api` (`INT-DIAN`).

---

## 5. Relación con otros módulos (contratos)

| Origen | Evento / dato | Fiscal |
| --- | --- | --- |
| **M8** | Causación cuota periodo | Dispara borrador FE (política emisor) |
| **M9** | `payment.settled` | Comprobante caja; **no** segunda FE |
| **M24** | OC / factura esperada | Match RADIAN líneas |
| **M32** | Adjudicación licitación | Tercero y monto en CxP |
| **M35** | Conciliación cerrada | Periodo contable bloqueado |
| **M36** | Firma paquete asamblea | PDF balance + acta |
| **M10** | Acta asamblea aprobada | Publicación versión fiscal aprobada |
| **U32** | Migración Siigo | Import maestro; corte FE post-habilitación |

---

## 6. Superficies UI (es-CO)

| Ruta | Perfil | Funciones |
| --- | --- | --- |
| `/contador` | P-CON | Libro, DIAN, NIIF, exógena, recepción proveedor |
| `/admin/fiscal` | P-COP, P-ADM | Resoluciones, calendario, estado habilitación |
| `/director/fiscal` | P-ADM | Portfolio: habilitación por conjunto, KPI mora/recaudo |
| App Residente | P-RES | PDF FE cuota, estado cuenta (**sin** editar fiscal) |

---

## 7. Fases de entrega (ampliado)

| Fase | Entregable fiscal | DIAN |
| --- | --- | --- |
| **C1** | Libro + cartera sin FE | — |
| **C2** | FE cuota administración sandbox → prod piloto | D1–D6 |
| **C2b** | Documento soporte compras PH (si contador exige) | D7 |
| **C3** | Cierre NIIF pantalla + impuestos periodo | — |
| **C4** | Paquete asamblea + balance firmado | — |
| **C5** | Exógena + RADIAN + consolidado operativo L1 | D8–D12 |
| **C6** | Optimización OCR proveedor (paridad SIPHO) | Spike U28 |

---

## 8. Gates y riesgos

| Gate | Criterio |
| --- | --- |
| **G-FISC** | Piloto PT + habilitación NIT + mes cerrado contador externo ([debate CFO](../../../archive/2026-12/programa/debates/debate-cfo.md) GA fiscal) |
| **G-FIN-RECON** | Conciliación L2 antes de cierre fiscal definitivo |
| **G-PAY** | Wompi estable antes de masificar FE+cobro |
| **G-LEGAL-ESIGN** | Disclaimers firma paquete asamblea |

**Riesgos:** cambio anexo técnico DIAN; emisor mal configurado; mezcla tenants en numeración; prometer «DIAN nativo» sin PT/habilitación.

---

## 9. Referencias

- [Mapa integración DIAN](../../../engineering/integracion-dian-mapa-completo.md)
- [ADR-003](../../../architecture/adr/ADR-003-dian-strategy.md) · [Facturación DIAN eng](../../../engineering/dian-facturacion-electronica.md) · [RADIAN](../../../engineering/dian-radian-recepcion-fe.md)
- [Departamento financiero](../../../product/departamento-financiero-contabilidad.md) · [M35 conciliación](modulo-finanzas-conciliacion-multicapa.md)
- [Acta G-FISC](../../../archive/2026-12/programa/acta-milestone-g-fisc-ejecucion-ceo.md) · [RFP PT](../../../archive/2026-12/programa/template-rfp-pt-dian.md)
- [Catálogo M13](../../../archive/2026-12/programa/catalogo-modulos.md)
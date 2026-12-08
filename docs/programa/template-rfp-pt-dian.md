# Plantilla — RFP / brief de selección PT (facturación electrónica DIAN)

> **Estado:** **Borrador desbloqueado** — completar §6 (PT-A/B, fechas) tras [acta-milestone-g-fisc-ejecucion-ceo.md](acta-milestone-g-fisc-ejecucion-ceo.md) H3–H6 ✅.
> **No** incluir API keys, contraseñas ni PDFs con datos personales en el repositorio.

**Referencias:** [ADR-003](../architecture/adr/ADR-003-dian-strategy.md), [debate CFO](debates/debate-cfo.md), [M13 contabilidad / DIAN](../product/modulo-contabilidad-dian-niif.md).

---

## 1. Contexto GestiaPH

- SaaS multi-tenant **propiedad horizontal** (Colombia); UI es-CO.
- FE vía **partner PT** certificado DIAN; producto almacena **referencia** (CUFE, PDF, estado), no reemplaza al PT como emisor técnico salvo decisión explícita futura.
- Emisor de negocio: parametrizable (**NIT copropiedad** vs **NIT administradora**) según acta G-FISC.

---

## 2. Alcance solicitado al PT

| # | Requisito | Obligatorio | Notas |
| --- | --- | --- | --- |
| R1 | API REST/documentada para emisión, consulta estado, anulación según norma | Sí | |
| R2 | Ambiente **habilitación** + **producción** | Sí | |
| R3 | Contingencia DIAN (delegada al PT según ADR-003) | Sí | |
| R4 | Webhooks o polling para estado de documento | Sí | |
| R5 | Soporte numeración por **NIT emisor** (sin pool ilegítimo entre tenants) | Sí | |
| R6 | SLA y ventanas de mantenimiento | Sí | |
| R7 | Modelo de precios (por documento / plan / NIT) | Sí | CFO completa |
| R8 | API eventos **RADIAN** (acuse, aceptación, rechazo) | Sí fase C5 | Ver [integracion-dian-mapa-completo.md](../engineering/integracion-dian-mapa-completo.md) IN-5 |
| R9 | Documento soporte adquisiciones (si PT ofrece) | Deseable | OUT-4 C2b |

---

## 3. Integración GestiaPH (futura, post gate 4)

- Origen de datos: causación **M8**, líneas facturables **M13**, terceros **M24**, parametrización fiscal tenant; pagos **M9** no generan segunda FE.
- Idempotencia y correlación `coproperty_id` / `tenant_id`.
- Logs auditables; sin PII innecesaria en logs.

---

## 4. Criterios de evaluación (shortlist)

| Criterio | Peso sugerido |
| --- | --- |
| Costo total 12 meses (piloto + producción) | 25% |
| Calidad API y documentación | 20% |
| Contingencia y cumplimiento DIAN | 20% |
| Tiempo habilitación | 15% |
| Soporte y referencias PH / PYME | 10% |
| Términos legales (DP, subprocesador) | 10% |

_Completar puntuación en hoja aparte; resumen en acta G-FISC §3._

---

## 5. Entregables esperados del PT (propuesta)

1. Propuesta económica y técnica.
2. URL documentación API + contacto técnico.
3. Matriz de responsabilidades emisor vs PT.
4. Borrador DPA / anexo tratamiento datos.

---

## 6. Placeholders (rellenar post-acta)

| Campo | Valor |
| --- | --- |
| Fecha emisión RFP | |
| PT invitados (lista) | |
| PT seleccionado | Ver acta G-FISC |
| Fecha límite respuestas | |
| Owner interno (CEO/CFO) | |

---

## 7. Control de versión

| Versión | Fecha | Cambio |
| --- | --- | --- |
| 0.1 | 2026-12-08 | Estructura inicial; bloqueado hasta acta G-FISC |

---

# Plantilla — RFP / brief de selección PT (facturación electrónica DIAN)

> **Estado:** **Borrador estructural** — completar **solo después** de cerrar [acta-milestone-g-fisc.md](acta-milestone-g-fisc.md) (decisión humana y evidencias H3–H6).
> **No** incluir API keys, contraseñas ni PDFs con datos personales en el repositorio.

**Referencias:** [ADR-003](../architecture/adr/ADR-003-dian-strategy.md), [debate CFO](debates/debate-cfo.md), [M13 contabilidad / DIAN](../product/modulo-contabilidad-dian-niif.md).

---

## 1. Contexto GestiaPH

- SaaS multi-tenant **propiedad horizontal** (Colombia); UI es-CO.
- FE vía **partner PT** certificado DIAN; producto almacena **referencia** (CUFE, PDF, estado), no reemplaza al PT como emisor técnico salvo decisión explícita futura.
- Emisor de negocio: parametrizable (**NIT copropiedad** vs **NIT administradora**) según acta G-FISC.

---

## 2. Alcance solicitado al PT

| # | Requisito | Obligatorio | Notas |
| --- | --- | --- | --- |
| R1 | API REST/documentada para emisión, consulta estado, anulación según norma | Sí | |
| R2 | Ambiente **habilitación** + **producción** | Sí | |
| R3 | Contingencia DIAN (delegada al PT según ADR-003) | Sí | |
| R4 | Webhooks o polling para estado de documento | Sí | |
| R5 | Soporte numeración por **NIT emisor** (sin pool ilegítimo entre tenants) | Sí | |
| R6 | SLA y ventanas de mantenimiento | Sí | |
| R7 | Modelo de precios (por documento / plan / NIT) | Sí | CFO completa |

---

## 3. Integración GestiaPH (futura, post gate 4)

- Origen de datos: cargos M5/M6, recaudos M4, parametrización tenant.
- Idempotencia y correlación `coproperty_id` / `tenant_id`.
- Logs auditables; sin PII innecesaria en logs.

---

## 4. Criterios de evaluación (shortlist)

| Criterio | Peso sugerido |
| --- | --- |
| Costo total 12 meses (piloto + producción) | 25% |
| Calidad API y documentación | 20% |
| Contingencia y cumplimiento DIAN | 20% |
| Tiempo habilitación | 15% |
| Soporte y referencias PH / PYME | 10% |
| Términos legales (DP, subprocesador) | 10% |

_Completar puntuación en hoja aparte; resumen en acta G-FISC §3._

---

## 5. Entregables esperados del PT (propuesta)

1. Propuesta económica y técnica.
2. URL documentación API + contacto técnico.
3. Matriz de responsabilidades emisor vs PT.
4. Borrador DPA / anexo tratamiento datos.

---

## 6. Placeholders (rellenar post-acta)

| Campo | Valor |
| --- | --- |
| Fecha emisión RFP | |
| PT invitados (lista) | |
| PT seleccionado | Ver acta G-FISC |
| Fecha límite respuestas | |
| Owner interno (CEO/CFO) | |

---

## 7. Control de versión

| Versión | Fecha | Cambio |
| --- | --- | --- |
| 0.1 | 2026-12-08 | Estructura inicial; bloqueado hasta acta G-FISC |
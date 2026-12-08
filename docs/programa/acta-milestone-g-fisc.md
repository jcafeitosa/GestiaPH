# Acta — milestone humano G-FISC

> **Estado:** **Plantilla** — no cerrada. Completa fechas, firmas y evidencias tras decisión **humana** (CEO / owner + finanzas + asesor fiscal si aplica).
> **Gate:** **G-FISC** — fila en [critico-consolidado.md](critico-consolidado.md).
> **Relacionado:** [ADR-003](../architecture/adr/ADR-003-dian-strategy.md) (propuesto), [debate CFO](debates/debate-cfo.md), [decisões pendentes](decisoes-pendentes-integracoes.md), [judge D1/D2](judge-avaliacao-decisoes.md).

---

## 1. Objeto

Registrar el cierre documental del milestone **G-FISC** antes de:

- Publicar o adjuntar contrato/RFP firmado con **proveedor tecnológico (PT)** DIAN, y/o
- Habilitar **piloto** de facturación electrónica (FE) en entorno no productivo o productivo acotado.

**Implementación:** interfaces sandbox E4 permitidas post gate 4; producción FE según §4 [acta ejecución](acta-milestone-g-fisc-ejecucion-ceo.md).

---

## 2. Prerrequisitos (checklist humano)

| # | Ítem | Hecho | Evidencia (ruta o enlace) |
| --- | --- | --- | --- |
| H1 | **D1** (Wompi vs PayU) cerrado en programa | Sí (2026-12-08) | [decisoes-pendentes-integracoes.md](decisoes-pendentes-integracoes.md) |
| H2 | **D2** (SIIGO roadmap / integración) cerrado en programa | Sí (2026-12-08) | Idem |
| H3 | Definición de **emisor FE** por tenant (NIT conjunto vs administradora) alineada con ADR-003 | Sí | [acta-milestone-g-fisc-ejecucion-ceo.md](acta-milestone-g-fisc-ejecucion-ceo.md) |
| H4 | Shortlist PT (≥2 opciones) evaluada: costo, API, contingencia, soporte | Sí doc | Idem + [template-rfp-pt-dian.md](template-rfp-pt-dian.md) |
| H5 | Decisión **humana**: PT elegido **o** piloto explícito sin contrato largo | Sí piloto | Idem — sandbox sin contrato 12m |
| H6 | Riesgos residuales aceptados por CEO (costo variable, numeración, SLA) | Sí | Idem |

---

## 3. Decisión registrada

| Campo | Valor |
| --- | --- |
| **Fecha cierre milestone** | _YYYY-MM-DD_ |
| **Modo** | ☐ Shortlist + contrato/RFP firmado · ☐ Solo piloto habilitación DIAN |
| **PT elegido (nombre legal / NIT)** | _Pendiente_ |
| **Emisor FE por defecto (producto)** | ☐ NIT copropiedad · ☐ NIT administradora (parametrizable por tenant) |
| **Ámbito piloto** | _tenant(s) / conjunto(s) o N/A_ |
| **Referencia documento contractual** | _Adjuntar PDF en almacén acordado; no commitear secretos en repo_ |

---

## 4. Consecuencias en programa (tras firmar esta acta)

1. CFO puede completar [template RFP PT](template-rfp-pt-dian.md) con datos del **ítem 3** (si aplica RFP).
2. Crítico — revisión **G-FISC** en [critico-consolidado.md](critico-consolidado.md) (solo dispatch CEO).
3. CTO — checklist integración PT en blueprint (post gate 4).
4. No reabrir votación **D1–D5**.

---

## 5. Firmas / aprobación

| Rol | Nombre | Fecha | OK |
| --- | --- | --- | --- |
| CEO / owner producto | | | ☐ |
| CFO programa (doc) | | | ☐ |
| Asesoría fiscal (opcional) | | | ☐ |

---

## 6. Historial

| Fecha | Evento |
| --- | --- |
| 2026-12-08 | Plantilla creada; milestone humano pendiente ([CFO idle](ceo-orquestracao.md#registro-workers--cfo-2026-12-08)). |
| 2026-12-08 | CFO `task_70f7a1778efa`: worktree alineado a main; RFP permanece borrador hasta §3–5 cerrados. |

---

# Acta — milestone humano G-FISC

> **Estado:** **Plantilla** — no cerrada. Completa fechas, firmas y evidencias tras decisión **humana** (CEO / owner + finanzas + asesor fiscal si aplica).
> **Gate:** **G-FISC** — fila en [critico-consolidado.md](critico-consolidado.md).
> **Relacionado:** [ADR-003](../architecture/adr/ADR-003-dian-strategy.md) (propuesto), [debate CFO](debates/debate-cfo.md), [decisões pendentes](decisoes-pendentes-integracoes.md), [judge D1/D2](judge-avaliacao-decisoes.md).

---

## 1. Objeto

Registrar el cierre documental del milestone **G-FISC** antes de:

- Publicar o adjuntar contrato/RFP firmado con **proveedor tecnológico (PT)** DIAN, y/o
- Habilitar **piloto** de facturación electrónica (FE) en entorno no productivo o productivo acotado.

**Fuera de alcance de esta acta:** implementación en `apps/`, migrations o E0 (bloqueados hasta **gate ítem 4** del [programa CEO](ceo-orquestracao.md)).

---

## 2. Prerrequisitos (checklist humano)

| # | Ítem | Hecho | Evidencia (ruta o enlace) |
| --- | --- | --- | --- |
| H1 | **D1** (Wompi vs PayU) cerrado en programa | Sí (2026-12-08) | [decisoes-pendentes-integracoes.md](decisoes-pendentes-integracoes.md) |
| H2 | **D2** (SIIGO roadmap / integración) cerrado en programa | Sí (2026-12-08) | Idem |
| H3 | Definición de **emisor FE** por tenant (NIT conjunto vs administradora) alineada con ADR-003 | ☐ | |
| H4 | Shortlist PT (≥2 opciones) evaluada: costo, API, contingencia, soporte | ☐ | |
| H5 | Decisión **humana**: PT elegido **o** piloto explícito sin contrato largo | ☐ | |
| H6 | Riesgos residuales aceptados por CEO (costo variable, numeración, SLA) | ☐ | |

---

## 3. Decisión registrada

| Campo | Valor |
| --- | --- |
| **Fecha cierre milestone** | _YYYY-MM-DD_ |
| **Modo** | ☐ Shortlist + contrato/RFP firmado · ☐ Solo piloto habilitación DIAN |
| **PT elegido (nombre legal / NIT)** | _Pendiente_ |
| **Emisor FE por defecto (producto)** | ☐ NIT copropiedad · ☐ NIT administradora (parametrizable por tenant) |
| **Ámbito piloto** | _tenant(s) / conjunto(s) o N/A_ |
| **Referencia documento contractual** | _Adjuntar PDF en almacén acordado; no commitear secretos en repo_ |

---

## 4. Consecuencias en programa (tras firmar esta acta)

1. CFO puede completar [template RFP PT](template-rfp-pt-dian.md) con datos del **ítem 3** (si aplica RFP).
2. Crítico — revisión **G-FISC** en [critico-consolidado.md](critico-consolidado.md) (solo dispatch CEO).
3. CTO — checklist integración PT en blueprint (post gate 4).
4. No reabrir votación **D1–D5**.

---

## 5. Firmas / aprobación

| Rol | Nombre | Fecha | OK |
| --- | --- | --- | --- |
| CEO / owner producto | | | ☐ |
| CFO programa (doc) | | | ☐ |
| Asesoría fiscal (opcional) | | | ☐ |

---

## 6. Historial

| Fecha | Evento |
| --- | --- |
| 2026-12-08 | Plantilla creada; milestone humano pendiente ([CFO idle](ceo-orquestracao.md#registro-workers--cfo-2026-12-08)). |
---
title: Debate legal producto — Colombia (PH)
status: accepted
locale: es-CO
audience: producto, ingeniería, go-to-market
last_updated: 2026-12-07
---

# Debate legal — GestiaPH (Colombia)

## Aviso obligatorio

Este documento es **diseño de producto y análisis de riesgos para priorización**. **No constituye opinión legal, asesoría jurídica ni recomendación de cumplimiento normativo.** Toda afirmación sobre plazos, validez de actos, tratamiento de datos o obligaciones de la administración debe **validarse con un abogado licenciado en Colombia** antes de copy de marketing, contratos o SLA comerciales. El equipo de producto actúa como **asesor de producto**, no como abogado del repositorio.

**Marco de referencia (no exhaustivo):** Ley 675 de 2001; Ley 1581 de 2012 y normas reglamentarias (protección de datos); régimen de peticiones y PQRS (incl. Ley 1755 de 2015 y práctica sectorial PH); normativa y jurisprudencia sobre **asambleas virtuales** (p. ej. medidas excepcionales y desarrollos posteriores — **Decretos 398/579** y normas conexas, su vigencia y alcance **sujetos a revisión legal**).

**Lecturas de producto:** [mercado-inicial-colombia.md](../../product/mercado-inicial-colombia.md), [glossario-es-co.md](../../product/glossario-es-co.md).  
**Riesgos competitivos:** [competencia-ph-colombia.md](../../product/competencia-ph-colombia.md) — usar con cautela promesas de “cumplimiento Ley 675” que competidores (PH Fácil, Propi, ComunidadFeliz Colombia, etc.) muestran en marketing — **diferenciar por trazabilidad e IoT, no por certificar legalidad**.

---

## Formato del debate

Cada rodada incluye:

| Voz | Rol |
| --- | --- |
| **Producto** | Valor para administrador/copropietario y prioridad de roadmap. |
| **Compliance (producto)** | Límites de lo que el software puede soportar sin asesoría externa. |
| **Abogado del diablo** | Escenarios donde el producto **induce** incumplimiento, demanda o daño reputacional. |
| **Salida** | Hipótesis de diseño + ítems explícitos **“consultar abogado”**. |

---

## Rodada 1 — PQRS y trazabilidad

### Tesis de producto

PQRS con **radicado único**, historial inmutable, asignación, estados y exportación (PDF/CSV) resuelve el dolor operativo del administrador y da transparencia al copropietario. Alineación con [mercado-inicial-colombia.md](../../product/mercado-inicial-colombia.md): plazos y trazabilidad “alineados a norma” como **objetivo de diseño**, no como garantía legal.

### Debate

**Producto:** Sin plazos visibles y alertas, el administrador pierde control; la copropiedad parece “opaca”. Competencia vende “PQRS Ley 675” en landing.

**Compliance (producto):** El sistema puede **registrar** fecha/hora de radicado, respuestas, prórrogas documentadas y responsable. Los **plazos legales aplicables** dependen del tipo de petición (queja vs reclamo vs sugerencia), reglamento interno, y normas de peticiones — **no hay un solo temporizador universal** que el SaaS pueda fijar sin parametrización jurídica.

**Abogado del diablo:** Si el copy dice “cumple los plazos de la Ley 675” y un reclamo por mora o daños exige otro tratamiento, el cliente demanda a GestiaPH por **mala orientación**. Si las alertas son solo “15 días” por defecto, el administrador **confía ciegamente** y deja vencer términos reales. La trazabilidad **no sustituye** respuesta de fondo ni notificación válida fuera de la app.

### Qué **NO** prometer sin abogado

| Promesa de marketing / UI | Riesgo |
| --- | --- |
| “Cumplimiento automático Ley 675” | Sobrepromesa; mezcla PQRS con obligaciones diversas del régimen PH. |
| “Plazo legal garantizado” | Plazos parametrizables ≠ plazos correctos para cada caso. |
| “Prueba judicial” / “válido ante autoridad” | Requiere criterio sobre medios probatorios, conservación y cadena de custodia. |
| “Sustituye radicación ante entes externos” | PQRS interna ≠ procedimientos ante Superintendencia, Procuraduría, etc. |
| SLA del SaaS = SLA legal de la administración | Contrato SaaS no traspasa responsabilidad del administrador frente a copropietarios. |

### Salida de rodada 1

- **Sí diseñar:** radicado, auditoría de eventos, exportación, plantillas de respuesta, **plazos configurables** por tipo con texto “verificar con asesor legal”.
- **Copy seguro (borrador):** “Ayudamos a **organizar** y **documentar** PQRS con trazabilidad; la administración define plazos y contenidos conforme a su asesoría.”
- **Consultar abogado:** matriz tipo de PQRS → plazo sugerido (no vinculante) → consecuencias de no respuesta.

---

## Rodada 2 — Biometría y datos de visitantes (Habeas Data)

### Tesis de producto

Portería digital: registro de visitante, foto/documento, opcional biometría o integración con control de acceso IoT (MQTT). Mejora seguridad y reduce cuadernos en papel.

### Debate

**Producto:** La administración ya pide cédula en portería; digitalizar es continuidad. Biometría reduce suplantación.

**Compliance (producto):** Ley 1581: **autorización**, finalidad, minimización, conservación limitada, derechos ARCO/POL, registro RNBD si aplica, política de tratamiento, medidas de seguridad. Visitantes son **titulares**; datos sensibles (biometría) elevan el estándar. El SaaS debe ser **encargado del tratamiento** con contrato y subencargados claros.

**Abogado del diablo:** Biometría sin base legal sólida y aviso en portería = sanción Superintendencia de Industria y Comercio (SIC) y revocatoria de confianza del conjunto. Retención indefinida de fotos “por si acaso” contradice minimización. Integrar reconocimiento facial de terceros sin DPIA interno exporta riesgo a GestiaPH. Filtración de visitantes (nombres, placas, horarios) es vector de **acoso y delito**.

### Qué **NO** prometer sin abogado

| Promesa | Riesgo |
| --- | --- |
| “Biometría lista para usar sin trámite” | Autorización, avisos y registro pueden ser obligatorios según alcance. |
| “Igual que el cuaderno de portería” | Papel no escala ni prueba compliance digital; analogía engañosa. |
| “Conservamos todo por seguridad” | Plazos de retención deben ser jurídicamente justificados. |
| “Compartimos con cualquier proveedor IoT” | Transferencias y subencargados requieren cláusulas y evaluación. |

### Salida de rodada 2

- **Sí diseñar:** modo **solo registro manual** sin biometría (MVP); política de retención configurable; borrado programado; logs de acceso; rol portería con mínimo privilegio; DPA/anexo encargo en contrato SaaS.
- **Biometría:** feature flag **off** por defecto; checklist legal antes de activar por tenant.
- **Consultar abogado:** texto de autorización en portería (físico + digital), tratamiento de menores, placas y CCTV, si aplica registro RNBD.

---

## Rodada 3 — Asambleas virtuales (398 / 579) — marco y disclaimers

### Tesis de producto

Módulo futuro: convocatoria, quórum, votación, acta — valor alto según mercado ([asambleas en roadmap](../../product/mercado-inicial-colombia.md)). Expectativa creada por Decretos **398** y **579** durante régimen excepcional y práctica extendida de asambleas a distancia.

### Debate

**Producto:** Administradores quieren menos salón social lleno y más participación. Votación en app aumenta quórum.

**Compliance (producto):** Validez de convocatoria, orden del día, mayorías, quórum, identificación del copropietario y **forma del acta** dependen de estatutos, reglamento de PH y normativa **vigente** — no solo del botón “iniciar asamblea”. Lo permitido en emergencia **no siempre** se transfiere igual al día a día sin revisión normativa actualizada.

**Abogado del diablo:** Una votación sin verificación de identidad ni coeficiente de copropiedad produce acta impugnable y conflictos de junta directiva. Pantalla “asamblea legal” genera **falsa seguridad**. Competidor que vende “asambleas 100% virtuales legales” no cubre a GestiaPH si nosotros replicamos el claim. Grabación sin consentimiento de todos los asistentes choca con Habeas Data y buena fe.

### Disclaimers de producto (borrador, no legal)

1. GestiaPH **facilita** convocatoria, registro de asistencia/votos y borrador de acta; **no certifica** validez de la asamblea.
2. La administración debe seguir **estatutos, reglamento y asesoría jurídica** sobre modalidad (presencial, mixta, virtual) y mayorías.
3. Identificación del votante (usuario de app, poder, representación) es responsabilidad del conjunto; el software implementa reglas **configuradas**, no las infiere del derecho sustantivo.
4. Cualquier referencia a Decretos 398/579 es **contexto histórico/normativo** — vigencia y alcance: **solo abogado**.

### Salida de rodada 3

- **Sí diseñar:** flujo con pasos explícitos (convocatoria publicada, verificación manual de quórum, acta editable por administrador con export PDF).
- **No diseñar en v1:** sello “asamblea aprobada legalmente”; integración notarial sin requisito de producto claro.
- **Consultar abogado:** checklist por tipo de decisión (ordinary vs extraordinary), grabación, votación por coeficiente, archivado del acta.

---

## Rodada 4 — Contratos SaaS con administradora de PH

### Tesis de producto

Multi-tenant: una cuenta puede administrar **varias copropiedades**. Contrato con persona jurídica o natural que actúa como administrador PH.

### Debate

**Producto:** Ciclo de venta B2B simple: plan por conjunto, facturación electrónica CO después.

**Compliance (producto):** Delimitar: licencia de software, soporte, SLAs técnicos, **encargo de tratamiento de datos** (Habeas Data), límites de responsabilidad, ley aplicable y jurisdicción, propiedad de datos del tenant, exportación al terminar, subprocesadores (hosting, email, WhatsApp).

**Abogado del diablo:** Si el contrato dice que GestiaPH “garantiza cumplimiento Ley 675”, se convierte en seguro legal inexistente. Silencio sobre **quién responde ante copropietarios** por filtración en portería deja al SaaS como demandado solidario en narrativa judicial. Renuncia total a daños punitivos puede ser ineficaz pero genera mala fe comercial. Mezclar datos de varios conjuntos en analytics sin base contractual viola confidencialidad entre administraciones.

### Cláusulas que requieren abogado (lista de trabajo)

| Tema | Pregunta para jurídico |
| --- | --- |
| Encargo del tratamiento | Anexo Ley 1581: finalidades, subencargados, instructivos de borrado. |
| Responsabilidad | Techo por fallas técnicas vs exclusiones por mal uso del administrador. |
| PQRS y contenido | Usuario genera respuestas; SaaS no es autor de obligaciones legales. |
| Asambleas | Salida de acta es borrador; no certificación notarial salvo integración futura explícita. |
| Terminación | Portabilidad de PQRS y datos de visitantes; plazo de borrado. |
| Administrador multi-conjunto | Separación técnica y contractual por `coproperty_id`. |

### Salida de rodada 4

- **Plantilla comercial:** solo tras revisión legal; hasta entonces **MSA placeholder interno** sin enviar a clientes.
- **Consultar abogado:** versión es-CO del contrato y anexo de datos personales antes del primer cliente pagador.

---

## Rodada 5 — Checklist “consultar abogado antes de marketing”

### Objetivo

Evitar que landing, demos, App Store o ventas repitan claims de competencia no validados (véase riesgo de sobrepromesa en mercado PH Colombia).

### Checklist (gate de publicación)

| # | Pregunta | Si la respuesta es “sí” o “no sé” → **detener** hasta abogado |
| --- | --- | --- |
| 1 | ¿Mencionamos “cumplimiento”, “legal”, “Ley 675”, “habeas data certificado” o “aprobado por”? | |
| 2 | ¿Fijamos un número de días como “plazo legal” por defecto en PQRS? | |
| 3 | ¿Prometemos validez de actas o asambleas virtuales? | |
| 4 | ¿Mostramos biometría como función principal sin política de tratamiento publicada? | |
| 5 | ¿Comparamos con competidor implicando que ellos incumplen y nosotros no? | |
| 6 | ¿El SLA comercial menciona obligaciones del administrador frente a copropietarios? | |
| 7 | ¿Hay capturas con datos personales reales sin autorización de titulares? | |
| 8 | ¿Incluimos logos de copropiedades o administradoras sin permiso escrito? | |
| 9 | ¿Decimos “sustituye asesoría legal/contable”? | |
| 10 | ¿Lanzamos módulo asambleas sin disclaimers visibles en flujo y contrato? | |

### Copy alternativo aprobado por producto (pendiente legal)

- “**Organiza** la operación de tu copropiedad: portería, PQRS con radicado, comunicaciones.”
- “Trazabilidad y reportes para que tu **equipo jurídico** revise plazos y respuestas.”
- “Configuración flexible; tu administración define reglas con su abogado.”

### Abogado del diablo (cierre global)

El mayor riesgo no es la falta de features, sino **una oración en la homepage** que convierta a GestiaPH en co-responsable de una asamblea anulada o de una sanción de datos. Priorizar **honestidad operativa** sobre paridad de checklist con Propi/PH Fácil. El diferencial IoT y multi-tenant no requiere prometer legalidad.

### Salida de rodada 5

- Proceso: ningún texto público es-CO sobre normativa sin revisión legal + registro en changelog interno.
- Usar [competencia-ph-colombia.md](../../product/competencia-ph-colombia.md) en revisión de copy frente a claims del mercado.

---

## Síntesis para roadmap

```mermaid
flowchart TD
  A[Feature propuesta] --> B{¿Toca PQRS, datos visitante, asamblea o copy legal?}
  B -->|No| C[Seguir flujo estándar producto]
  B -->|Sí| D[Revisar este debate + checklist rodada 5]
  D --> E{¿Claim de cumplimiento o plazo legal?}
  E -->|Sí| F[Bloqueado hasta abogado CO]
  E -->|No| G[Diseñar trazabilidad + disclaimers + parametrización]
  G --> H[Abogado antes de GA marketing]
```

| Módulo | Postura producto actual | Gate legal |
| --- | --- | --- |
| PQRS | Trazabilidad y plazos **configurables** | Matriz de plazos; copy sin “garantía” |
| Portería / visitantes | Registro manual MVP; biometría off | DPA + avisos + retención |
| Asambleas | Fase posterior; acta borrador | Modalidad y quórum según asesor |
| Contrato SaaS | Anexo datos + límites claros | MSA antes de ventas |
| Marketing | Checklist rodada 5 | Revisión por frase normativa |
| Gestión jurídica **M22** | Expedientes y plazos configurables; sin demanda automática | **G-LEGAL-OPS** |
| Convivencia **M25** | Comparendos trazables; multas a cartera solo con acta | **G-LEGAL-OPS** |
| Seguros **M26** | Sin interpretar coberturas en UI | Copy reclamación plantilla |
| Medios indoor **M20** | Cartelería editorial; slots comerciales vía M29 | **G-MEDIA** |
| Marketplace **M27–M28** | Opt-in vitrine; directorio administradoras sin certificación falsa | **G-MARKETPLACE** |
| Publicidad / parceiros **M29–M30** | Contenido patrocinado; aprobación conjunto; sin remarketing cross-tenant | **G-ADS** + **G-MARKETPLACE** |
| Traspaso administradora **M31** | Triple consentimiento documentado; acta conjunto; sin garantía de validez contractual externa | **G-MIGRATION-ADMIN** + **G-LEGAL-OPS** |

---

## Referencias internas

- [Módulo gestión jurídica](../../product/modulo-gestion-juridica.md)
- [Convivencia y sanciones](../../product/modulo-convivencia-sanciones.md)
- [Índice áreas gestión conjunto](../../product/indice-modulos-gestion-conjunto.md)
- [Mercado inicial — Colombia](../../product/mercado-inicial-colombia.md)
- [Glosario es-CO](../../product/glossario-es-co.md)
- [Competencia PH — Colombia](../../product/competencia-ph-colombia.md)
- [Brief revisión asesor legal CO](brief-revision-asesor-legal-co.md)

---

*Mantenimiento:* actualizar tras cada revisión con abogado externo; incrementar `last_updated` y no borrar el aviso obligatorio superior.

**CEO (2026-12-08):** debate **accepted** para programa doc — gates **G-LEGAL-\*** siguen abiertos hasta dictamen externo ([paquete-revision-legal-externa.md](../paquete-revision-legal-externa.md)).

---

---
title: Debate legal producto — Colombia (PH)
status: draft_internal
legal_review: pending_external_counsel
locale: es-CO
audience: producto, ingeniería, go-to-market
last_updated: 2026-12-07
---

# Debate legal — GestiaPH (Colombia)

## Aviso obligatorio

Este documento es **diseño de producto y análisis de riesgos para priorización**. **No constituye opinión legal, asesoría jurídica ni recomendación de cumplimiento normativo.** Toda afirmación sobre plazos, validez de actos, tratamiento de datos o obligaciones de la administración debe **validarse con un abogado licenciado en Colombia** antes de copy de marketing, contratos o SLA comerciales. El equipo de producto actúa como **asesor de producto**, no como abogado del repositorio.

**Marco de referencia (no exhaustivo):** Ley 675 de 2001; Ley 1581 de 2012 y normas reglamentarias (protección de datos); régimen de peticiones y PQRS (incl. Ley 1755 de 2015 y práctica sectorial PH); normativa y jurisprudencia sobre **asambleas virtuales** (p. ej. medidas excepcionales y desarrollos posteriores — **Decretos 398/579** y normas conexas, su vigencia y alcance **sujetos a revisión legal**).

**Lecturas de producto:** [mercado-inicial-colombia.md](../../product/mercado-inicial-colombia.md), [glossario-es-co.md](../../product/glossario-es-co.md).  
**Riesgos competitivos:** [competencia-ph-colombia.md](../../product/competencia-ph-colombia.md) — usar con cautela promesas de “cumplimiento Ley 675” que competidores (PH Fácil, Propi, ComunidadFeliz Colombia, etc.) muestran en marketing — **diferenciar por trazabilidad e IoT, no por certificar legalidad**.

---

## Formato del debate

Cada rodada incluye:

| Voz | Rol |
| --- | --- |
| **Producto** | Valor para administrador/copropietario y prioridad de roadmap. |
| **Compliance (producto)** | Límites de lo que el software puede soportar sin asesoría externa. |
| **Abogado del diablo** | Escenarios donde el producto **induce** incumplimiento, demanda o daño reputacional. |
| **Salida** | Hipótesis de diseño + ítems explícitos **“consultar abogado”**. |

---

## Rodada 1 — PQRS y trazabilidad

### Tesis de producto

PQRS con **radicado único**, historial inmutable, asignación, estados y exportación (PDF/CSV) resuelve el dolor operativo del administrador y da transparencia al copropietario. Alineación con [mercado-inicial-colombia.md](../../product/mercado-inicial-colombia.md): plazos y trazabilidad “alineados a norma” como **objetivo de diseño**, no como garantía legal.

### Debate

**Producto:** Sin plazos visibles y alertas, el administrador pierde control; la copropiedad parece “opaca”. Competencia vende “PQRS Ley 675” en landing.

**Compliance (producto):** El sistema puede **registrar** fecha/hora de radicado, respuestas, prórrogas documentadas y responsable. Los **plazos legales aplicables** dependen del tipo de petición (queja vs reclamo vs sugerencia), reglamento interno, y normas de peticiones — **no hay un solo temporizador universal** que el SaaS pueda fijar sin parametrización jurídica.

**Abogado del diablo:** Si el copy dice “cumple los plazos de la Ley 675” y un reclamo por mora o daños exige otro tratamiento, el cliente demanda a GestiaPH por **mala orientación**. Si las alertas son solo “15 días” por defecto, el administrador **confía ciegamente** y deja vencer términos reales. La trazabilidad **no sustituye** respuesta de fondo ni notificación válida fuera de la app.

### Qué **NO** prometer sin abogado

| Promesa de marketing / UI | Riesgo |
| --- | --- |
| “Cumplimiento automático Ley 675” | Sobrepromesa; mezcla PQRS con obligaciones diversas del régimen PH. |
| “Plazo legal garantizado” | Plazos parametrizables ≠ plazos correctos para cada caso. |
| “Prueba judicial” / “válido ante autoridad” | Requiere criterio sobre medios probatorios, conservación y cadena de custodia. |
| “Sustituye radicación ante entes externos” | PQRS interna ≠ procedimientos ante Superintendencia, Procuraduría, etc. |
| SLA del SaaS = SLA legal de la administración | Contrato SaaS no traspasa responsabilidad del administrador frente a copropietarios. |

### Salida de rodada 1

- **Sí diseñar:** radicado, auditoría de eventos, exportación, plantillas de respuesta, **plazos configurables** por tipo con texto “verificar con asesor legal”.
- **Copy seguro (borrador):** “Ayudamos a **organizar** y **documentar** PQRS con trazabilidad; la administración define plazos y contenidos conforme a su asesoría.”
- **Consultar abogado:** matriz tipo de PQRS → plazo sugerido (no vinculante) → consecuencias de no respuesta.

---

## Rodada 2 — Biometría y datos de visitantes (Habeas Data)

### Tesis de producto

Portería digital: registro de visitante, foto/documento, opcional biometría o integración con control de acceso IoT (MQTT). Mejora seguridad y reduce cuadernos en papel.

### Debate

**Producto:** La administración ya pide cédula en portería; digitalizar es continuidad. Biometría reduce suplantación.

**Compliance (producto):** Ley 1581: **autorización**, finalidad, minimización, conservación limitada, derechos ARCO/POL, registro RNBD si aplica, política de tratamiento, medidas de seguridad. Visitantes son **titulares**; datos sensibles (biometría) elevan el estándar. El SaaS debe ser **encargado del tratamiento** con contrato y subencargados claros.

**Abogado del diablo:** Biometría sin base legal sólida y aviso en portería = sanción Superintendencia de Industria y Comercio (SIC) y revocatoria de confianza del conjunto. Retención indefinida de fotos “por si acaso” contradice minimización. Integrar reconocimiento facial de terceros sin DPIA interno exporta riesgo a GestiaPH. Filtración de visitantes (nombres, placas, horarios) es vector de **acoso y delito**.

### Qué **NO** prometer sin abogado

| Promesa | Riesgo |
| --- | --- |
| “Biometría lista para usar sin trámite” | Autorización, avisos y registro pueden ser obligatorios según alcance. |
| “Igual que el cuaderno de portería” | Papel no escala ni prueba compliance digital; analogía engañosa. |
| “Conservamos todo por seguridad” | Plazos de retención deben ser jurídicamente justificados. |
| “Compartimos con cualquier proveedor IoT” | Transferencias y subencargados requieren cláusulas y evaluación. |

### Salida de rodada 2

- **Sí diseñar:** modo **solo registro manual** sin biometría (MVP); política de retención configurable; borrado programado; logs de acceso; rol portería con mínimo privilegio; DPA/anexo encargo en contrato SaaS.
- **Biometría:** feature flag **off** por defecto; checklist legal antes de activar por tenant.
- **Consultar abogado:** texto de autorización en portería (físico + digital), tratamiento de menores, placas y CCTV, si aplica registro RNBD.

---

## Rodada 3 — Asambleas virtuales (398 / 579) — marco y disclaimers

### Tesis de producto

Módulo futuro: convocatoria, quórum, votación, acta — valor alto según mercado ([asambleas en roadmap](../../product/mercado-inicial-colombia.md)). Expectativa creada por Decretos **398** y **579** durante régimen excepcional y práctica extendida de asambleas a distancia.

### Debate

**Producto:** Administradores quieren menos salón social lleno y más participación. Votación en app aumenta quórum.

**Compliance (producto):** Validez de convocatoria, orden del día, mayorías, quórum, identificación del copropietario y **forma del acta** dependen de estatutos, reglamento de PH y normativa **vigente** — no solo del botón “iniciar asamblea”. Lo permitido en emergencia **no siempre** se transfiere igual al día a día sin revisión normativa actualizada.

**Abogado del diablo:** Una votación sin verificación de identidad ni coeficiente de copropiedad produce acta impugnable y conflictos de junta directiva. Pantalla “asamblea legal” genera **falsa seguridad**. Competidor que vende “asambleas 100% virtuales legales” no cubre a GestiaPH si nosotros replicamos el claim. Grabación sin consentimiento de todos los asistentes choca con Habeas Data y buena fe.

### Disclaimers de producto (borrador, no legal)

1. GestiaPH **facilita** convocatoria, registro de asistencia/votos y borrador de acta; **no certifica** validez de la asamblea.
2. La administración debe seguir **estatutos, reglamento y asesoría jurídica** sobre modalidad (presencial, mixta, virtual) y mayorías.
3. Identificación del votante (usuario de app, poder, representación) es responsabilidad del conjunto; el software implementa reglas **configuradas**, no las infiere del derecho sustantivo.
4. Cualquier referencia a Decretos 398/579 es **contexto histórico/normativo** — vigencia y alcance: **solo abogado**.

### Salida de rodada 3

- **Sí diseñar:** flujo con pasos explícitos (convocatoria publicada, verificación manual de quórum, acta editable por administrador con export PDF).
- **No diseñar en v1:** sello “asamblea aprobada legalmente”; integración notarial sin requisito de producto claro.
- **Consultar abogado:** checklist por tipo de decisión (ordinary vs extraordinary), grabación, votación por coeficiente, archivado del acta.

---

## Rodada 4 — Contratos SaaS con administradora de PH

### Tesis de producto

Multi-tenant: una cuenta puede administrar **varias copropiedades**. Contrato con persona jurídica o natural que actúa como administrador PH.

### Debate

**Producto:** Ciclo de venta B2B simple: plan por conjunto, facturación electrónica CO después.

**Compliance (producto):** Delimitar: licencia de software, soporte, SLAs técnicos, **encargo de tratamiento de datos** (Habeas Data), límites de responsabilidad, ley aplicable y jurisdicción, propiedad de datos del tenant, exportación al terminar, subprocesadores (hosting, email, WhatsApp).

**Abogado del diablo:** Si el contrato dice que GestiaPH “garantiza cumplimiento Ley 675”, se convierte en seguro legal inexistente. Silencio sobre **quién responde ante copropietarios** por filtración en portería deja al SaaS como demandado solidario en narrativa judicial. Renuncia total a daños punitivos puede ser ineficaz pero genera mala fe comercial. Mezclar datos de varios conjuntos en analytics sin base contractual viola confidencialidad entre administraciones.

### Cláusulas que requieren abogado (lista de trabajo)

| Tema | Pregunta para jurídico |
| --- | --- |
| Encargo del tratamiento | Anexo Ley 1581: finalidades, subencargados, instructivos de borrado. |
| Responsabilidad | Techo por fallas técnicas vs exclusiones por mal uso del administrador. |
| PQRS y contenido | Usuario genera respuestas; SaaS no es autor de obligaciones legales. |
| Asambleas | Salida de acta es borrador; no certificación notarial salvo integración futura explícita. |
| Terminación | Portabilidad de PQRS y datos de visitantes; plazo de borrado. |
| Administrador multi-conjunto | Separación técnica y contractual por `coproperty_id`. |

### Salida de rodada 4

- **Plantilla comercial:** solo tras revisión legal; hasta entonces **MSA placeholder interno** sin enviar a clientes.
- **Consultar abogado:** versión es-CO del contrato y anexo de datos personales antes del primer cliente pagador.

---

## Rodada 5 — Checklist “consultar abogado antes de marketing”

### Objetivo

Evitar que landing, demos, App Store o ventas repitan claims de competencia no validados (véase riesgo de sobrepromesa en mercado PH Colombia).

### Checklist (gate de publicación)

| # | Pregunta | Si la respuesta es “sí” o “no sé” → **detener** hasta abogado |
| --- | --- | --- |
| 1 | ¿Mencionamos “cumplimiento”, “legal”, “Ley 675”, “habeas data certificado” o “aprobado por”? | |
| 2 | ¿Fijamos un número de días como “plazo legal” por defecto en PQRS? | |
| 3 | ¿Prometemos validez de actas o asambleas virtuales? | |
| 4 | ¿Mostramos biometría como función principal sin política de tratamiento publicada? | |
| 5 | ¿Comparamos con competidor implicando que ellos incumplen y nosotros no? | |
| 6 | ¿El SLA comercial menciona obligaciones del administrador frente a copropietarios? | |
| 7 | ¿Hay capturas con datos personales reales sin autorización de titulares? | |
| 8 | ¿Incluimos logos de copropiedades o administradoras sin permiso escrito? | |
| 9 | ¿Decimos “sustituye asesoría legal/contable”? | |
| 10 | ¿Lanzamos módulo asambleas sin disclaimers visibles en flujo y contrato? | |

### Copy alternativo aprobado por producto (pendiente legal)

- “**Organiza** la operación de tu copropiedad: portería, PQRS con radicado, comunicaciones.”
- “Trazabilidad y reportes para que tu **equipo jurídico** revise plazos y respuestas.”
- “Configuración flexible; tu administración define reglas con su abogado.”

### Abogado del diablo (cierre global)

El mayor riesgo no es la falta de features, sino **una oración en la homepage** que convierta a GestiaPH en co-responsable de una asamblea anulada o de una sanción de datos. Priorizar **honestidad operativa** sobre paridad de checklist con Propi/PH Fácil. El diferencial IoT y multi-tenant no requiere prometer legalidad.

### Salida de rodada 5

- Proceso: ningún texto público es-CO sobre normativa sin revisión legal + registro en changelog interno.
- Usar [competencia-ph-colombia.md](../../product/competencia-ph-colombia.md) en revisión de copy frente a claims del mercado.

---

## Síntesis para roadmap

```mermaid
flowchart TD
  A[Feature propuesta] --> B{¿Toca PQRS, datos visitante, asamblea o copy legal?}
  B -->|No| C[Seguir flujo estándar producto]
  B -->|Sí| D[Revisar este debate + checklist rodada 5]
  D --> E{¿Claim de cumplimiento o plazo legal?}
  E -->|Sí| F[Bloqueado hasta abogado CO]
  E -->|No| G[Diseñar trazabilidad + disclaimers + parametrización]
  G --> H[Abogado antes de GA marketing]
```

| Módulo | Postura producto actual | Gate legal |
| --- | --- | --- |
| PQRS | Trazabilidad y plazos **configurables** | Matriz de plazos; copy sin “garantía” |
| Portería / visitantes | Registro manual MVP; biometría off | DPA + avisos + retención |
| Asambleas | Fase posterior; acta borrador | Modalidad y quórum según asesor |
| Contrato SaaS | Anexo datos + límites claros | MSA antes de ventas |
| Marketing | Checklist rodada 5 | Revisión por frase normativa |

---

## Referencias internas

- [Mercado inicial — Colombia](../../product/mercado-inicial-colombia.md)
- [Glosario es-CO](../../product/glossario-es-co.md)
- [Competencia PH — Colombia](../../product/competencia-ph-colombia.md)
- [Brief revisión asesor legal CO](brief-revision-asesor-legal-co.md)

---

*Mantenimiento:* actualizar tras cada revisión con abogado externo; incrementar `last_updated` y no borrar el aviso obligatorio superior.

---

---
title: Debate legal producto — Colombia (PH)
status: draft_internal
legal_review: pending_external_counsel
locale: es-CO
audience: producto, ingeniería, go-to-market
last_updated: 2026-12-07
---

# Debate legal — GestiaPH (Colombia)

## Aviso obligatorio

Este documento es **diseño de producto y análisis de riesgos para priorización**. **No constituye opinión legal, asesoría jurídica ni recomendación de cumplimiento normativo.** Toda afirmación sobre plazos, validez de actos, tratamiento de datos o obligaciones de la administración debe **validarse con un abogado licenciado en Colombia** antes de copy de marketing, contratos o SLA comerciales. El equipo de producto actúa como **asesor de producto**, no como abogado del repositorio.

**Marco de referencia (no exhaustivo):** Ley 675 de 2001; Ley 1581 de 2012 y normas reglamentarias (protección de datos); régimen de peticiones y PQRS (incl. Ley 1755 de 2015 y práctica sectorial PH); normativa y jurisprudencia sobre **asambleas virtuales** (p. ej. medidas excepcionales y desarrollos posteriores — **Decretos 398/579** y normas conexas, su vigencia y alcance **sujetos a revisión legal**).

**Lecturas de producto:** [mercado-inicial-colombia.md](../../product/mercado-inicial-colombia.md), [glossario-es-co.md](../../product/glossario-es-co.md).  
**Riesgos competitivos:** [competencia-ph-colombia.md](../../product/competencia-ph-colombia.md) — usar con cautela promesas de “cumplimiento Ley 675” que competidores (PH Fácil, Propi, ComunidadFeliz Colombia, etc.) muestran en marketing — **diferenciar por trazabilidad e IoT, no por certificar legalidad**.

---

## Formato del debate

Cada rodada incluye:

| Voz | Rol |
| --- | --- |
| **Producto** | Valor para administrador/copropietario y prioridad de roadmap. |
| **Compliance (producto)** | Límites de lo que el software puede soportar sin asesoría externa. |
| **Abogado del diablo** | Escenarios donde el producto **induce** incumplimiento, demanda o daño reputacional. |
| **Salida** | Hipótesis de diseño + ítems explícitos **“consultar abogado”**. |

---

## Rodada 1 — PQRS y trazabilidad

### Tesis de producto

PQRS con **radicado único**, historial inmutable, asignación, estados y exportación (PDF/CSV) resuelve el dolor operativo del administrador y da transparencia al copropietario. Alineación con [mercado-inicial-colombia.md](../../product/mercado-inicial-colombia.md): plazos y trazabilidad “alineados a norma” como **objetivo de diseño**, no como garantía legal.

### Debate

**Producto:** Sin plazos visibles y alertas, el administrador pierde control; la copropiedad parece “opaca”. Competencia vende “PQRS Ley 675” en landing.

**Compliance (producto):** El sistema puede **registrar** fecha/hora de radicado, respuestas, prórrogas documentadas y responsable. Los **plazos legales aplicables** dependen del tipo de petición (queja vs reclamo vs sugerencia), reglamento interno, y normas de peticiones — **no hay un solo temporizador universal** que el SaaS pueda fijar sin parametrización jurídica.

**Abogado del diablo:** Si el copy dice “cumple los plazos de la Ley 675” y un reclamo por mora o daños exige otro tratamiento, el cliente demanda a GestiaPH por **mala orientación**. Si las alertas son solo “15 días” por defecto, el administrador **confía ciegamente** y deja vencer términos reales. La trazabilidad **no sustituye** respuesta de fondo ni notificación válida fuera de la app.

### Qué **NO** prometer sin abogado

| Promesa de marketing / UI | Riesgo |
| --- | --- |
| “Cumplimiento automático Ley 675” | Sobrepromesa; mezcla PQRS con obligaciones diversas del régimen PH. |
| “Plazo legal garantizado” | Plazos parametrizables ≠ plazos correctos para cada caso. |
| “Prueba judicial” / “válido ante autoridad” | Requiere criterio sobre medios probatorios, conservación y cadena de custodia. |
| “Sustituye radicación ante entes externos” | PQRS interna ≠ procedimientos ante Superintendencia, Procuraduría, etc. |
| SLA del SaaS = SLA legal de la administración | Contrato SaaS no traspasa responsabilidad del administrador frente a copropietarios. |

### Salida de rodada 1

- **Sí diseñar:** radicado, auditoría de eventos, exportación, plantillas de respuesta, **plazos configurables** por tipo con texto “verificar con asesor legal”.
- **Copy seguro (borrador):** “Ayudamos a **organizar** y **documentar** PQRS con trazabilidad; la administración define plazos y contenidos conforme a su asesoría.”
- **Consultar abogado:** matriz tipo de PQRS → plazo sugerido (no vinculante) → consecuencias de no respuesta.

---

## Rodada 2 — Biometría y datos de visitantes (Habeas Data)

### Tesis de producto

Portería digital: registro de visitante, foto/documento, opcional biometría o integración con control de acceso IoT (MQTT). Mejora seguridad y reduce cuadernos en papel.

### Debate

**Producto:** La administración ya pide cédula en portería; digitalizar es continuidad. Biometría reduce suplantación.

**Compliance (producto):** Ley 1581: **autorización**, finalidad, minimización, conservación limitada, derechos ARCO/POL, registro RNBD si aplica, política de tratamiento, medidas de seguridad. Visitantes son **titulares**; datos sensibles (biometría) elevan el estándar. El SaaS debe ser **encargado del tratamiento** con contrato y subencargados claros.

**Abogado del diablo:** Biometría sin base legal sólida y aviso en portería = sanción Superintendencia de Industria y Comercio (SIC) y revocatoria de confianza del conjunto. Retención indefinida de fotos “por si acaso” contradice minimización. Integrar reconocimiento facial de terceros sin DPIA interno exporta riesgo a GestiaPH. Filtración de visitantes (nombres, placas, horarios) es vector de **acoso y delito**.

### Qué **NO** prometer sin abogado

| Promesa | Riesgo |
| --- | --- |
| “Biometría lista para usar sin trámite” | Autorización, avisos y registro pueden ser obligatorios según alcance. |
| “Igual que el cuaderno de portería” | Papel no escala ni prueba compliance digital; analogía engañosa. |
| “Conservamos todo por seguridad” | Plazos de retención deben ser jurídicamente justificados. |
| “Compartimos con cualquier proveedor IoT” | Transferencias y subencargados requieren cláusulas y evaluación. |

### Salida de rodada 2

- **Sí diseñar:** modo **solo registro manual** sin biometría (MVP); política de retención configurable; borrado programado; logs de acceso; rol portería con mínimo privilegio; DPA/anexo encargo en contrato SaaS.
- **Biometría:** feature flag **off** por defecto; checklist legal antes de activar por tenant.
- **Consultar abogado:** texto de autorización en portería (físico + digital), tratamiento de menores, placas y CCTV, si aplica registro RNBD.

---

## Rodada 3 — Asambleas virtuales (398 / 579) — marco y disclaimers

### Tesis de producto

Módulo futuro: convocatoria, quórum, votación, acta — valor alto según mercado ([asambleas en roadmap](../../product/mercado-inicial-colombia.md)). Expectativa creada por Decretos **398** y **579** durante régimen excepcional y práctica extendida de asambleas a distancia.

### Debate

**Producto:** Administradores quieren menos salón social lleno y más participación. Votación en app aumenta quórum.

**Compliance (producto):** Validez de convocatoria, orden del día, mayorías, quórum, identificación del copropietario y **forma del acta** dependen de estatutos, reglamento de PH y normativa **vigente** — no solo del botón “iniciar asamblea”. Lo permitido en emergencia **no siempre** se transfiere igual al día a día sin revisión normativa actualizada.

**Abogado del diablo:** Una votación sin verificación de identidad ni coeficiente de copropiedad produce acta impugnable y conflictos de junta directiva. Pantalla “asamblea legal” genera **falsa seguridad**. Competidor que vende “asambleas 100% virtuales legales” no cubre a GestiaPH si nosotros replicamos el claim. Grabación sin consentimiento de todos los asistentes choca con Habeas Data y buena fe.

### Disclaimers de producto (borrador, no legal)

1. GestiaPH **facilita** convocatoria, registro de asistencia/votos y borrador de acta; **no certifica** validez de la asamblea.
2. La administración debe seguir **estatutos, reglamento y asesoría jurídica** sobre modalidad (presencial, mixta, virtual) y mayorías.
3. Identificación del votante (usuario de app, poder, representación) es responsabilidad del conjunto; el software implementa reglas **configuradas**, no las infiere del derecho sustantivo.
4. Cualquier referencia a Decretos 398/579 es **contexto histórico/normativo** — vigencia y alcance: **solo abogado**.

### Salida de rodada 3

- **Sí diseñar:** flujo con pasos explícitos (convocatoria publicada, verificación manual de quórum, acta editable por administrador con export PDF).
- **No diseñar en v1:** sello “asamblea aprobada legalmente”; integración notarial sin requisito de producto claro.
- **Consultar abogado:** checklist por tipo de decisión (ordinary vs extraordinary), grabación, votación por coeficiente, archivado del acta.

---

## Rodada 4 — Contratos SaaS con administradora de PH

### Tesis de producto

Multi-tenant: una cuenta puede administrar **varias copropiedades**. Contrato con persona jurídica o natural que actúa como administrador PH.

### Debate

**Producto:** Ciclo de venta B2B simple: plan por conjunto, facturación electrónica CO después.

**Compliance (producto):** Delimitar: licencia de software, soporte, SLAs técnicos, **encargo de tratamiento de datos** (Habeas Data), límites de responsabilidad, ley aplicable y jurisdicción, propiedad de datos del tenant, exportación al terminar, subprocesadores (hosting, email, WhatsApp).

**Abogado del diablo:** Si el contrato dice que GestiaPH “garantiza cumplimiento Ley 675”, se convierte en seguro legal inexistente. Silencio sobre **quién responde ante copropietarios** por filtración en portería deja al SaaS como demandado solidario en narrativa judicial. Renuncia total a daños punitivos puede ser ineficaz pero genera mala fe comercial. Mezclar datos de varios conjuntos en analytics sin base contractual viola confidencialidad entre administraciones.

### Cláusulas que requieren abogado (lista de trabajo)

| Tema | Pregunta para jurídico |
| --- | --- |
| Encargo del tratamiento | Anexo Ley 1581: finalidades, subencargados, instructivos de borrado. |
| Responsabilidad | Techo por fallas técnicas vs exclusiones por mal uso del administrador. |
| PQRS y contenido | Usuario genera respuestas; SaaS no es autor de obligaciones legales. |
| Asambleas | Salida de acta es borrador; no certificación notarial salvo integración futura explícita. |
| Terminación | Portabilidad de PQRS y datos de visitantes; plazo de borrado. |
| Administrador multi-conjunto | Separación técnica y contractual por `coproperty_id`. |

### Salida de rodada 4

- **Plantilla comercial:** solo tras revisión legal; hasta entonces **MSA placeholder interno** sin enviar a clientes.
- **Consultar abogado:** versión es-CO del contrato y anexo de datos personales antes del primer cliente pagador.

---

## Rodada 5 — Checklist “consultar abogado antes de marketing”

### Objetivo

Evitar que landing, demos, App Store o ventas repitan claims de competencia no validados (véase riesgo de sobrepromesa en mercado PH Colombia).

### Checklist (gate de publicación)

| # | Pregunta | Si la respuesta es “sí” o “no sé” → **detener** hasta abogado |
| --- | --- | --- |
| 1 | ¿Mencionamos “cumplimiento”, “legal”, “Ley 675”, “habeas data certificado” o “aprobado por”? | |
| 2 | ¿Fijamos un número de días como “plazo legal” por defecto en PQRS? | |
| 3 | ¿Prometemos validez de actas o asambleas virtuales? | |
| 4 | ¿Mostramos biometría como función principal sin política de tratamiento publicada? | |
| 5 | ¿Comparamos con competidor implicando que ellos incumplen y nosotros no? | |
| 6 | ¿El SLA comercial menciona obligaciones del administrador frente a copropietarios? | |
| 7 | ¿Hay capturas con datos personales reales sin autorización de titulares? | |
| 8 | ¿Incluimos logos de copropiedades o administradoras sin permiso escrito? | |
| 9 | ¿Decimos “sustituye asesoría legal/contable”? | |
| 10 | ¿Lanzamos módulo asambleas sin disclaimers visibles en flujo y contrato? | |

### Copy alternativo aprobado por producto (pendiente legal)

- “**Organiza** la operación de tu copropiedad: portería, PQRS con radicado, comunicaciones.”
- “Trazabilidad y reportes para que tu **equipo jurídico** revise plazos y respuestas.”
- “Configuración flexible; tu administración define reglas con su abogado.”

### Abogado del diablo (cierre global)

El mayor riesgo no es la falta de features, sino **una oración en la homepage** que convierta a GestiaPH en co-responsable de una asamblea anulada o de una sanción de datos. Priorizar **honestidad operativa** sobre paridad de checklist con Propi/PH Fácil. El diferencial IoT y multi-tenant no requiere prometer legalidad.

### Salida de rodada 5

- Proceso: ningún texto público es-CO sobre normativa sin revisión legal + registro en changelog interno.
- Usar [competencia-ph-colombia.md](../../product/competencia-ph-colombia.md) en revisión de copy frente a claims del mercado.

---

## Síntesis para roadmap

```mermaid
flowchart TD
  A[Feature propuesta] --> B{¿Toca PQRS, datos visitante, asamblea o copy legal?}
  B -->|No| C[Seguir flujo estándar producto]
  B -->|Sí| D[Revisar este debate + checklist rodada 5]
  D --> E{¿Claim de cumplimiento o plazo legal?}
  E -->|Sí| F[Bloqueado hasta abogado CO]
  E -->|No| G[Diseñar trazabilidad + disclaimers + parametrización]
  G --> H[Abogado antes de GA marketing]
```

| Módulo | Postura producto actual | Gate legal |
| --- | --- | --- |
| PQRS | Trazabilidad y plazos **configurables** | Matriz de plazos; copy sin “garantía” |
| Portería / visitantes | Registro manual MVP; biometría off | DPA + avisos + retención |
| Asambleas | Fase posterior; acta borrador | Modalidad y quórum según asesor |
| Contrato SaaS | Anexo datos + límites claros | MSA antes de ventas |
| Marketing | Checklist rodada 5 | Revisión por frase normativa |

---

## Referencias internas

- [Mercado inicial — Colombia](../../product/mercado-inicial-colombia.md)
- [Glosario es-CO](../../product/glossario-es-co.md)
- [Competencia PH — Colombia](../../product/competencia-ph-colombia.md)
- [Brief revisión asesor legal CO](brief-revision-asesor-legal-co.md)

---

*Mantenimiento:* actualizar tras cada revisión con abogado externo; incrementar `last_updated` y no borrar el aviso obligatorio superior.

---

---
title: Debate legal producto — Colombia (PH)
status: draft
locale: es-CO
audience: producto, ingeniería, go-to-market
last_updated: 2026-12-07
---

# Debate legal — GestiaPH (Colombia)

## Aviso obligatorio

Este documento es **diseño de producto y análisis de riesgos para priorización**. **No constituye opinión legal, asesoría jurídica ni recomendación de cumplimiento normativo.** Toda afirmación sobre plazos, validez de actos, tratamiento de datos o obligaciones de la administración debe **validarse con un abogado licenciado en Colombia** antes de copy de marketing, contratos o SLA comerciales. El equipo de producto actúa como **asesor de producto**, no como abogado del repositorio.

**Marco de referencia (no exhaustivo):** Ley 675 de 2001; Ley 1581 de 2012 y normas reglamentarias (protección de datos); régimen de peticiones y PQRS (incl. Ley 1755 de 2015 y práctica sectorial PH); normativa y jurisprudencia sobre **asambleas virtuales** (p. ej. medidas excepcionales y desarrollos posteriores — **Decretos 398/579** y normas conexas, su vigencia y alcance **sujetos a revisión legal**).

**Lecturas de producto:** [mercado-inicial-colombia.md](../../product/mercado-inicial-colombia.md), [glossario-es-co.md](../../product/glossario-es-co.md).  
**Riesgos competitivos:** [competencia-ph-colombia.md](../../product/competencia-ph-colombia.md) — usar con cautela promesas de “cumplimiento Ley 675” que competidores (PH Fácil, Propi, ComunidadFeliz Colombia, etc.) muestran en marketing — **diferenciar por trazabilidad e IoT, no por certificar legalidad**.

---

## Formato del debate

Cada rodada incluye:

| Voz | Rol |
| --- | --- |
| **Producto** | Valor para administrador/copropietario y prioridad de roadmap. |
| **Compliance (producto)** | Límites de lo que el software puede soportar sin asesoría externa. |
| **Abogado del diablo** | Escenarios donde el producto **induce** incumplimiento, demanda o daño reputacional. |
| **Salida** | Hipótesis de diseño + ítems explícitos **“consultar abogado”**. |

---

## Rodada 1 — PQRS y trazabilidad

### Tesis de producto

PQRS con **radicado único**, historial inmutable, asignación, estados y exportación (PDF/CSV) resuelve el dolor operativo del administrador y da transparencia al copropietario. Alineación con [mercado-inicial-colombia.md](../../product/mercado-inicial-colombia.md): plazos y trazabilidad “alineados a norma” como **objetivo de diseño**, no como garantía legal.

### Debate

**Producto:** Sin plazos visibles y alertas, el administrador pierde control; la copropiedad parece “opaca”. Competencia vende “PQRS Ley 675” en landing.

**Compliance (producto):** El sistema puede **registrar** fecha/hora de radicado, respuestas, prórrogas documentadas y responsable. Los **plazos legales aplicables** dependen del tipo de petición (queja vs reclamo vs sugerencia), reglamento interno, y normas de peticiones — **no hay un solo temporizador universal** que el SaaS pueda fijar sin parametrización jurídica.

**Abogado del diablo:** Si el copy dice “cumple los plazos de la Ley 675” y un reclamo por mora o daños exige otro tratamiento, el cliente demanda a GestiaPH por **mala orientación**. Si las alertas son solo “15 días” por defecto, el administrador **confía ciegamente** y deja vencer términos reales. La trazabilidad **no sustituye** respuesta de fondo ni notificación válida fuera de la app.

### Qué **NO** prometer sin abogado

| Promesa de marketing / UI | Riesgo |
| --- | --- |
| “Cumplimiento automático Ley 675” | Sobrepromesa; mezcla PQRS con obligaciones diversas del régimen PH. |
| “Plazo legal garantizado” | Plazos parametrizables ≠ plazos correctos para cada caso. |
| “Prueba judicial” / “válido ante autoridad” | Requiere criterio sobre medios probatorios, conservación y cadena de custodia. |
| “Sustituye radicación ante entes externos” | PQRS interna ≠ procedimientos ante Superintendencia, Procuraduría, etc. |
| SLA del SaaS = SLA legal de la administración | Contrato SaaS no traspasa responsabilidad del administrador frente a copropietarios. |

### Salida de rodada 1

- **Sí diseñar:** radicado, auditoría de eventos, exportación, plantillas de respuesta, **plazos configurables** por tipo con texto “verificar con asesor legal”.
- **Copy seguro (borrador):** “Ayudamos a **organizar** y **documentar** PQRS con trazabilidad; la administración define plazos y contenidos conforme a su asesoría.”
- **Consultar abogado:** matriz tipo de PQRS → plazo sugerido (no vinculante) → consecuencias de no respuesta.

---

## Rodada 2 — Biometría y datos de visitantes (Habeas Data)

### Tesis de producto

Portería digital: registro de visitante, foto/documento, opcional biometría o integración con control de acceso IoT (MQTT). Mejora seguridad y reduce cuadernos en papel.

### Debate

**Producto:** La administración ya pide cédula en portería; digitalizar es continuidad. Biometría reduce suplantación.

**Compliance (producto):** Ley 1581: **autorización**, finalidad, minimización, conservación limitada, derechos ARCO/POL, registro RNBD si aplica, política de tratamiento, medidas de seguridad. Visitantes son **titulares**; datos sensibles (biometría) elevan el estándar. El SaaS debe ser **encargado del tratamiento** con contrato y subencargados claros.

**Abogado del diablo:** Biometría sin base legal sólida y aviso en portería = sanción Superintendencia de Industria y Comercio (SIC) y revocatoria de confianza del conjunto. Retención indefinida de fotos “por si acaso” contradice minimización. Integrar reconocimiento facial de terceros sin DPIA interno exporta riesgo a GestiaPH. Filtración de visitantes (nombres, placas, horarios) es vector de **acoso y delito**.

### Qué **NO** prometer sin abogado

| Promesa | Riesgo |
| --- | --- |
| “Biometría lista para usar sin trámite” | Autorización, avisos y registro pueden ser obligatorios según alcance. |
| “Igual que el cuaderno de portería” | Papel no escala ni prueba compliance digital; analogía engañosa. |
| “Conservamos todo por seguridad” | Plazos de retención deben ser jurídicamente justificados. |
| “Compartimos con cualquier proveedor IoT” | Transferencias y subencargados requieren cláusulas y evaluación. |

### Salida de rodada 2

- **Sí diseñar:** modo **solo registro manual** sin biometría (MVP); política de retención configurable; borrado programado; logs de acceso; rol portería con mínimo privilegio; DPA/anexo encargo en contrato SaaS.
- **Biometría:** feature flag **off** por defecto; checklist legal antes de activar por tenant.
- **Consultar abogado:** texto de autorización en portería (físico + digital), tratamiento de menores, placas y CCTV, si aplica registro RNBD.

---

## Rodada 3 — Asambleas virtuales (398 / 579) — marco y disclaimers

### Tesis de producto

Módulo futuro: convocatoria, quórum, votación, acta — valor alto según mercado ([asambleas en roadmap](../../product/mercado-inicial-colombia.md)). Expectativa creada por Decretos **398** y **579** durante régimen excepcional y práctica extendida de asambleas a distancia.

### Debate

**Producto:** Administradores quieren menos salón social lleno y más participación. Votación en app aumenta quórum.

**Compliance (producto):** Validez de convocatoria, orden del día, mayorías, quórum, identificación del copropietario y **forma del acta** dependen de estatutos, reglamento de PH y normativa **vigente** — no solo del botón “iniciar asamblea”. Lo permitido en emergencia **no siempre** se transfiere igual al día a día sin revisión normativa actualizada.

**Abogado del diablo:** Una votación sin verificación de identidad ni coeficiente de copropiedad produce acta impugnable y conflictos de junta directiva. Pantalla “asamblea legal” genera **falsa seguridad**. Competidor que vende “asambleas 100% virtuales legales” no cubre a GestiaPH si nosotros replicamos el claim. Grabación sin consentimiento de todos los asistentes choca con Habeas Data y buena fe.

### Disclaimers de producto (borrador, no legal)

1. GestiaPH **facilita** convocatoria, registro de asistencia/votos y borrador de acta; **no certifica** validez de la asamblea.
2. La administración debe seguir **estatutos, reglamento y asesoría jurídica** sobre modalidad (presencial, mixta, virtual) y mayorías.
3. Identificación del votante (usuario de app, poder, representación) es responsabilidad del conjunto; el software implementa reglas **configuradas**, no las infiere del derecho sustantivo.
4. Cualquier referencia a Decretos 398/579 es **contexto histórico/normativo** — vigencia y alcance: **solo abogado**.

### Salida de rodada 3

- **Sí diseñar:** flujo con pasos explícitos (convocatoria publicada, verificación manual de quórum, acta editable por administrador con export PDF).
- **No diseñar en v1:** sello “asamblea aprobada legalmente”; integración notarial sin requisito de producto claro.
- **Consultar abogado:** checklist por tipo de decisión (ordinary vs extraordinary), grabación, votación por coeficiente, archivado del acta.

---

## Rodada 4 — Contratos SaaS con administradora de PH

### Tesis de producto

Multi-tenant: una cuenta puede administrar **varias copropiedades**. Contrato con persona jurídica o natural que actúa como administrador PH.

### Debate

**Producto:** Ciclo de venta B2B simple: plan por conjunto, facturación electrónica CO después.

**Compliance (producto):** Delimitar: licencia de software, soporte, SLAs técnicos, **encargo de tratamiento de datos** (Habeas Data), límites de responsabilidad, ley aplicable y jurisdicción, propiedad de datos del tenant, exportación al terminar, subprocesadores (hosting, email, WhatsApp).

**Abogado del diablo:** Si el contrato dice que GestiaPH “garantiza cumplimiento Ley 675”, se convierte en seguro legal inexistente. Silencio sobre **quién responde ante copropietarios** por filtración en portería deja al SaaS como demandado solidario en narrativa judicial. Renuncia total a daños punitivos puede ser ineficaz pero genera mala fe comercial. Mezclar datos de varios conjuntos en analytics sin base contractual viola confidencialidad entre administraciones.

### Cláusulas que requieren abogado (lista de trabajo)

| Tema | Pregunta para jurídico |
| --- | --- |
| Encargo del tratamiento | Anexo Ley 1581: finalidades, subencargados, instructivos de borrado. |
| Responsabilidad | Techo por fallas técnicas vs exclusiones por mal uso del administrador. |
| PQRS y contenido | Usuario genera respuestas; SaaS no es autor de obligaciones legales. |
| Asambleas | Salida de acta es borrador; no certificación notarial salvo integración futura explícita. |
| Terminación | Portabilidad de PQRS y datos de visitantes; plazo de borrado. |
| Administrador multi-conjunto | Separación técnica y contractual por `coproperty_id`. |

### Salida de rodada 4

- **Plantilla comercial:** solo tras revisión legal; hasta entonces **MSA placeholder interno** sin enviar a clientes.
- **Consultar abogado:** versión es-CO del contrato y anexo de datos personales antes del primer cliente pagador.

---

## Rodada 5 — Checklist “consultar abogado antes de marketing”

### Objetivo

Evitar que landing, demos, App Store o ventas repitan claims de competencia no validados (véase riesgo de sobrepromesa en mercado PH Colombia).

### Checklist (gate de publicación)

| # | Pregunta | Si la respuesta es “sí” o “no sé” → **detener** hasta abogado |
| --- | --- | --- |
| 1 | ¿Mencionamos “cumplimiento”, “legal”, “Ley 675”, “habeas data certificado” o “aprobado por”? | |
| 2 | ¿Fijamos un número de días como “plazo legal” por defecto en PQRS? | |
| 3 | ¿Prometemos validez de actas o asambleas virtuales? | |
| 4 | ¿Mostramos biometría como función principal sin política de tratamiento publicada? | |
| 5 | ¿Comparamos con competidor implicando que ellos incumplen y nosotros no? | |
| 6 | ¿El SLA comercial menciona obligaciones del administrador frente a copropietarios? | |
| 7 | ¿Hay capturas con datos personales reales sin autorización de titulares? | |
| 8 | ¿Incluimos logos de copropiedades o administradoras sin permiso escrito? | |
| 9 | ¿Decimos “sustituye asesoría legal/contable”? | |
| 10 | ¿Lanzamos módulo asambleas sin disclaimers visibles en flujo y contrato? | |

### Copy alternativo aprobado por producto (pendiente legal)

- “**Organiza** la operación de tu copropiedad: portería, PQRS con radicado, comunicaciones.”
- “Trazabilidad y reportes para que tu **equipo jurídico** revise plazos y respuestas.”
- “Configuración flexible; tu administración define reglas con su abogado.”

### Abogado del diablo (cierre global)

El mayor riesgo no es la falta de features, sino **una oración en la homepage** que convierta a GestiaPH en co-responsable de una asamblea anulada o de una sanción de datos. Priorizar **honestidad operativa** sobre paridad de checklist con Propi/PH Fácil. El diferencial IoT y multi-tenant no requiere prometer legalidad.

### Salida de rodada 5

- Proceso: ningún texto público es-CO sobre normativa sin revisión legal + registro en changelog interno.
- Usar [competencia-ph-colombia.md](../../product/competencia-ph-colombia.md) en revisión de copy frente a claims del mercado.

---

## Síntesis para roadmap

```mermaid
flowchart TD
  A[Feature propuesta] --> B{¿Toca PQRS, datos visitante, asamblea o copy legal?}
  B -->|No| C[Seguir flujo estándar producto]
  B -->|Sí| D[Revisar este debate + checklist rodada 5]
  D --> E{¿Claim de cumplimiento o plazo legal?}
  E -->|Sí| F[Bloqueado hasta abogado CO]
  E -->|No| G[Diseñar trazabilidad + disclaimers + parametrización]
  G --> H[Abogado antes de GA marketing]
```

| Módulo | Postura producto actual | Gate legal |
| --- | --- | --- |
| PQRS | Trazabilidad y plazos **configurables** | Matriz de plazos; copy sin “garantía” |
| Portería / visitantes | Registro manual MVP; biometría off | DPA + avisos + retención |
| Asambleas | Fase posterior; acta borrador | Modalidad y quórum según asesor |
| Contrato SaaS | Anexo datos + límites claros | MSA antes de ventas |
| Marketing | Checklist rodada 5 | Revisión por frase normativa |

---

## Referencias internas

- [Mercado inicial — Colombia](../../product/mercado-inicial-colombia.md)
- [Glosario es-CO](../../product/glossario-es-co.md)
- [Competencia PH — Colombia](../../product/competencia-ph-colombia.md)

---

*Mantenimiento:* actualizar tras cada revisión con abogado externo; incrementar `last_updated` y no borrar el aviso obligatorio superior.
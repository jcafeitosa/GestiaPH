---
title: Brief — revisión asesor legal Colombia
status: engagement_authorized
locale: es-CO
prepared_at: 2026-12-07
---

# Brief para asesoría jurídica externa (Colombia)

## Aviso

Paquete de **handoff** para abogado licenciado en Colombia. El [debate-legal.md](debate-legal.md) es análisis interno de producto; **esta revisión externa sigue pendiente** hasta dictamen firmado.

El estado canónico `engagement_authorized` del frontmatter refleja únicamente la autorización interna del alcance vigente de la acta E1/E2; no acredita contrato firmado, envío efectuado ni inclusión vigente de M52. La inclusión futura de la política L1 aprobada en e2749 permanece pendiente de formalización, como se indica abajo.

**Cliente del contrato futuro:** la sociedad que opere GestiaPH (definir razón social).  
**Encargado interno:** producto / operaciones (completar antes de envío).

---

## Objetivo de la consulta

Validar o corregir, con dictamen escrito:

1. Copy público es-CO (web, emails, app stores).
2. Contrato SaaS + anexo tratamiento datos personales (Ley 1581).
3. Parametrización PQRS (sin prometer plazos incorrectos).
4. Portería / visitantes (biometría opcional off por defecto).
5. Módulo asambleas (disclaimers, no certificación de validez).
6. Comparación con claims de [competencia-ph-colombia.md](../../../../product/competencia-ph-colombia.md) y [precios públicos](../../../../product/competencia-precios-publicos.md) — solo riesgo legal del **nuestro** copy, no informe sobre terceros.

---

## Alcance futuro — política de autoridad L1 en M52 (e2302)

La decisión e2749 aprobó incluir la política jurídica de autoridad L1 como alcance futuro. Esta ampliación **no forma parte del encargo actual E1/E2**, no consta como change order firmado y no autoriza contratación ni envío; ambos siguen pendientes. No incluir M52 en el envío actual.

Cuando se formalice el alcance, solicitar al asesor concepto sobre estas preguntas, sin completar valores por defecto:

- **Prueba empresarial:** ¿Qué fuentes y criterios jurídicos son suficientes para acreditar autoridad para nombramiento inicial, transferencia o recuperación, y cómo tratar evidencia ausente o contradictoria? No se presupone un tipo documental.
- **Revalidación:** ¿Qué eventos y criterios exigen revalidar la autoridad y qué efecto jurídico tiene dejar esa comprobación pendiente? No se presume intervalo por calendario.
- **Retención y descarte:** ¿Qué finalidad, base y categorías deben documentarse, y qué reglas de conservación, descarte o suspensión resultan aplicables? No se propone duración fija ni retención indefinida.

El contexto técnico está en [M52 alta copropiedad catálogo](../../../../specs/modulos/M1-anexo-alta-copropiedad-catalogo.md): la configuración debe quedar vinculada a empresa, alcance y versión exactos; esta consulta no define valores de política, no valida evidencia de un caso ni habilita operación.

**Gates separados:** e2266 conserva la aprobación operacional de Compliance delegado solo para nombramiento inicial y recuperación; esta consulta no designa al delegante ni satisface grant, delegación, MFA o segregación. ADR-036 B-prime es un gate técnico independiente; un dictamen jurídico no lo cierra.

---

## Entregables esperados del asesor

| # | Entregable | Prioridad |
| --- | --- | --- |
| A | Lista de frases **prohibidas** y **sustitutos aprobados** (es-CO) | Alta |
| B | Matriz sugerida tipo PQRS → plazo orientativo (**no vinculante** salvo que el asesor indique base normativa) | Alta |
| C | Textos borrador: autorización visitante/portería; retención; subencargados | Alta |
| D | Cláusulas mínimas MSA + DPA (encargo tratamiento) | Alta |
| E | Dictamen breve: asambleas virtuales post Decretos 398/579 — qué puede decir el producto hoy | Media |
| F | Checklist firmado de [rodada 5](debate-legal.md) adaptado a dictamen | Media |

---

## Preguntas por tema (extraídas del debate)

### PQRS (Ley 675 / peticiones)

- ¿Qué tipos de PQRS debe distinguir el software para no fijar un solo temporizador legal?
- ¿La trazabilidad digital (radicado, historial exportable) es prueba útil en reclamaciones ante copropietario — y qué disclaimer falta?
- ¿Puede el SLA del SaaS mencionarse sin confundirse con obligación de la administración?

### Habeas Data (visitantes, portería, biometría)

- ¿Autorización en portería física + digital: texto mínimo?
- ¿Biometría facial / huella exige tratamiento como dato sensible — requisitos RNBD, política, autorización?
- Plazos de conservación de fotos, placas, logs de acceso.

### Asambleas virtuales

- Alcance vigente de normativa citada en debate (398, 579 y desarrollos) para modalidad virtual ordinaria/extraordinaria.
- Identificación del votante en app: límites de validez del acta generada por software.
- Grabación de sesión: consentimiento y aviso.

### Contrato SaaS con administrador PH

- Límite de responsabilidad por contenido generado por el usuario (respuestas PQRS).
- Multi-copropiedad en una cuenta: separación contractual y de encargo de datos.
- Terminación: exportación y borrado.

### Marketing

- Revisión de checklist rodada 5 del debate-legal frente a landing futura GestiaPH.
- Uso de “Ley 675”, “PQRS”, “habeas data” sin implicar certificación.

---

## Materiales adjuntos (repo)

| Documento | Ruta |
| --- | --- |
| Debate legal (5 rodadas) | `docs/programa/debates/debate-legal.md` |
| Competencia y claims | `docs/product/competencia-ph-colombia.md` |
| Precios públicos (anexo) | `docs/product/competencia-precios-publicos.md` |
| Mercado CO | `docs/product/mercado-inicial-colombia.md` |
| Glosario es-CO | `docs/product/glossario-es-co.md` |

---

## Registro de revisión (completar con abogado)

| Campo | Valor |
| --- | --- |
| Firma / firma electrónica | _Pendiente_ |
| Nombre abogado | _Pendiente_ |
| Tarjeta profesional | _Pendiente_ |
| Fecha dictamen | _Pendiente_ |
| Versión debate revisada (`last_updated`) | 2026-12-07 |
| Alcance excluido | Litigio, registro SIC marca, due diligence competidores |

**Tras dictamen:** actualizar `status` de [debate-legal.md](debate-legal.md) a `reviewed_counsel`, anexar PDF en almacenamiento acordado (no commitear datos personales del asesor sin consentimiento), y registrar cambios de copy en changelog interno.

---

## Estado

| Ítem | Estado |
| --- | --- |
| Brief preparado | Hecho |
| Envío a firma externa | **Pendiente** (acción humana CEO/legal) |
| Precios competencia documentados | [competencia-precios-publicos.md](../../../../product/competencia-precios-publicos.md) |
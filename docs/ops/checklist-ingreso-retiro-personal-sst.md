---
title: Checklist de ingreso y retiro de personal (SG-SST)
status: draft
locale: es-CO
owner: FDE Colombia (realidad del cliente) + SST
refs: "#422 (RF-150)"
---

# Checklist de ingreso y retiro de personal (SG-SST)

Borrador para revisión de un profesional de SST y del asesor jurídico. No es asesoría legal y no reemplaza la matriz de peligros de la copropiedad. GestiaPH hoy no tiene módulo SST: ver la sección 5.

## 1. Alcance

- **Personal directo** de la copropiedad, cuando ella es la empleadora: porteros, operarios de aseo y demás contratados por ella.
- **Contratistas** (vigilancia, aseo, mantenimiento, fachadas): sección 4.

## 2. Ingreso de personal directo

| # | Paso | Base normativa | Quién | Evidencia en el expediente |
|---|---|---|---|---|
| 1 | Afiliación a salud, pensión, caja y ARL. La ARL es desde el primer día de trabajo | Decreto 1072 de 2015, art. 2.2.4.2.5.2 | Empleadora | Certificados de afiliación |
| 2 | Examen médico de preingreso antes de la vinculación. El costo lo asume la empleadora | Resolución 1843 de 2025, arts. 5 a) y 8 a) | Empleadora | Concepto de aptitud por escrito (art. 5 i) |
| 3 | Entregar el perfil del cargo al médico que evalúa | Resolución 1843 de 2025, art. 5 d) | Empleadora | Constancia de envío |
| 4 | No exigir prueba de embarazo como requisito de ingreso | Código Sustantivo del Trabajo, art. 241A (Ley 2114 de 2021), citado en la Resolución 1843 de 2025 | Empleadora | Constancia en el examen |
| 5 | Inducción en SST: riesgos del puesto, emergencias y reglamento | Decreto 1072 de 2015; Resolución 0312 de 2019 | Administración con SST | Acta firmada |
| 6 | Entrega de EPP y dotación. Fechas 30 de abril, 30 de agosto y 30 de diciembre, para quien gana hasta 2 SMMLV [verificar fechas y condiciones en el texto vigente] | Código Sustantivo del Trabajo, art. 230 | Administración | Acta de entrega firmada |
| 7 | Autorización de tratamiento de datos personales | Ley 1581 de 2012 | Administración | Autorización firmada |
| 8 | Crear el usuario en GestiaPH con el rol mínimo que necesita | Roles del producto | Administración | Rol asignado |

**Nota para los pasos 7 y 8:** en producción, el alta real de colaboradores en GestiaPH (`POST /v1/workforce/staff`) está bloqueada hasta el parecer jurídico (#421). Hasta entonces, el expediente se lleva fuera del sistema.

## 3. Retiro de personal directo

| # | Paso | Base normativa | Quién | Evidencia |
|---|---|---|---|---|
| 1 | Examen médico de egreso | Resolución 1843 de 2025, art. 8 c) | Empleadora | Concepto por escrito |
| 2 | Devolver EPP, llaves, tarjetas y códigos de portería | Política interna | Administración | Acta de devolución |
| 3 | Novedad de retiro en PILA y liquidación de prestaciones | Código Sustantivo del Trabajo; PILA | Nómina externa | Fuera de GestiaPH (ADR-007) |
| 4 | Desactivar usuario y roles en GestiaPH y revocar accesos de portería | Roles del producto | Administración | Registro de auditoría |
| 5 | Guardar el expediente SST. La historia clínica ocupacional es reservada: la copropiedad solo recibe el concepto | Resolución 1843 de 2025, arts. 3 h) y 4 i) | SST | Concepto y constancia |
| 6 | Paz y salvo de elementos y accesos | Política interna | Administración | Acta firmada |

## 4. Contratistas (vigilancia, aseo, mantenimiento)

**Ingreso**
- Certificado de afiliación a salud, pensión y ARL de cada persona que ingresa.
- Programa SG-SST del contratista y evidencia de capacitación.
- EPP y certificado de trabajo en alturas si aplica (Resolución 4272 de 2021).
- Obligación de la copropiedad como contratante: Decreto 1072 de 2015, art. 2.2.4.6.28 [verificar].

**Retiro**
- Cerrar accesos el mismo día (llaves, tarjetas, código de portería).
- Acta de devolución firmada.

## 5. Lo que GestiaPH no cubre hoy

| Tema | Estado | Referencia |
|---|---|---|
| Matriz de peligros, plan anual, comité y exámenes del SG-SST | Sin módulo ni dueño | RF-150 / #422 |
| PILA y liquidación de nómina | Externo al producto | ADR-007 |
| Alta real de colaboradores en producción | Bloqueada hasta parecer | #421 |
| Alcance de producto del módulo de personal (archivado 2026-12-12) | Expediente con afiliaciones, exámenes, certificados y dotación; sin PILA ni nómina | `docs/archive/2026-12/product/modulo-personal-colaboradores.md` |
| Plazo de conservación de datos de personal | Pendiente del asesor jurídico | #421, `docs/seguranca/retencao-politica-unica.md` |
| Régimen de jornada (Ley 2101 de 2021) | Pendiente de revisión jurídica | #418 |

## 6. Antes de dar este checklist por vigente

- [ ] Revisión por un profesional de SST.
- [ ] Parecer del asesor jurídico sobre dotación, datos personales y retención.
- [ ] Confirmar las fechas de dotación en el texto vigente.
- [ ] Confirmar la base del contratista (sección 4).

---
title: Anexo — Tratamiento biométrico colaborador (G-DPA-BIO-STAFF)
status: draft
locale_producto: es-CO
jurisdiction: Colombia
disclaimer: Borrador para política del empleador y revisión abogado 1581. No sustituye registro RNBD ni contrato laboral.
gate: G-DPA-BIO-STAFF
related: modulo-control-asistencia-ponto-colombia.md, debate-legal.md
---

# Política tipo — Huella / facial en reloj checador (empleados del conjunto)

**Responsable del tratamiento (típico):** copropiedad (`employer_nit` directo) o empresa administradora — según `employment_type` en GestiaPH.

**Encargado:** GestiaPH S.A.S. (procesamiento en plataforma según MSA).

---

## 1. Finalidad

Registro de **marcación** (entrada, salida, pausas) mediante dispositivos biométricos integrados (**M39** / **M12**).

**No** se usa para vigilancia de residentes ni visitantes (dominios **M3** / **G-DPA-BIO** separados).

---

## 2. Datos tratados

| Dato | Almacenamiento |
| --- | --- |
| Identificador colaborador en dispositivo | `device_user_id` ↔ `staff_id` |
| Plantilla biométrica | Preferencia: **solo en dispositivo**; si en nube, cifrado y política de retención documentada |
| Eventos marcación | `TimeEntry` — sin imagen raw en logs aplicación |
| Metadatos | fecha/hora, equipo, modo verificación |

---

## 3. Derechos del colaborador

- Conocer la finalidad y conservación
- Acceder a sus marcaciones en App Campo / expediente
- Revocación: alternativa **QR portería** u otro medio no biométrico acordado (sin represalia automática en nómina — política empleador)

---

## 4. Retención sugerida (configurable por conjunto)

| Artefacto | Plazo ref. |
| --- | --- |
| `TimeEntry` | Mínimo exigido laboral / 5 años archivo empleador (validar Legal) |
| Logs de enrolamiento | Hasta baja + 1 año |
| Plantilla en dispositivo | Borrado al retiro del colaborador |

---

## 5. Copy UI obligatorio (es-CO)

**Enrolamiento:** «Al registrar su huella/rostro usted autoriza su uso **únicamente** para marcación laboral según la política de «NOMBRE_EMPLEADOR». Puede solicitar medio alternativo al área de talento humano.»

**Desactivación biométrica tenant:** default **off** hasta admin PH active M39-B + este anexo firmado.

---

## 6. Checklist G-DPA-BIO-STAFF

| # | Ítem | Estado |
| --- | --- | --- |
| B1 | Abogado CO aprueba texto es-CO | ⬜ |
| B2 | Inclusión en anexo 1581 MSA cliente | ⬜ |
| B3 | Distinguir visitante (M3) vs colaborador (M39) en portería | ⬜ |
| B4 | Facial staff **no** GA hasta B1–B3 | ⬜ |

---

## Referencias

- [integracion-reloj-biometrico-asistencia.md](../engineering/integracion-reloj-biometrico-asistencia.md)
- [critico-consolidado.md](../archive/2026-12/programa/critico-consolidado.md)
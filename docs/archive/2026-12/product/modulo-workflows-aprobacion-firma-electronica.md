---
title: Módulo — Aprobaciones colegiadas y firma electrónica
status: accepted
locale_producto: es-CO
module_id: M36
department_ids: DPT-12, DPT-06, DPT-19
capa: B-C
prioridad_demo: P2
profiles: P-ADM, P-COP, P-AUTO, P-CON, P-RES
integrations: M10, M16, M22, M32, M13
owner_decision: CEO 2026-12-08
---

# Flujos de aprobación (doble, triple, pleno) y firma electrónica

Motor transversal **M36** / **GestiaPH Sign** para **decisiones del consejo de administración** y documentos que exigen **varias firmas**, con **paridad funcional** respecto a productos tipo DocuSign / ZapSign — **módulo propio de la plataforma** para GestiaPH y clientes (sin integración a esos proveedores).

> **Marco legal CO:** validez de firma electrónica según **Ley 527 de 1999** y reglamentación; GestiaPH es **plataforma de flujo, captura y custodia de evidencia**, no notaría. Textos validados por abogado (**G-LEGAL-ESIGN**).

## Tipos de flujo de aprobación

| Modo ID | Nombre (es-CO) | Comportamiento |
| --- | --- | --- |
| `SINGLE` | Una firma | Un firmante autorizado |
| `DUAL` | **Doble autorización** | Dos firmantes en orden o paralelo (configurable) |
| `TRIPLE` | **Triple autorización** | Tres firmantes; quorum configurable |
| `BOARD_ALL` | **Todo el consejo** | Todos los miembros activos deben aprobar; un rechazo detiene |
| `BOARD_MAJORITY` | Mayoría consejo | % configurable (50%+1, 2/3) |
| `BOARD_QUORUM` | Quorum asamblea/consejo | Enlaza reglas **M10** (quórum legal) |

### Orden de firmas

| Política | Uso |
| --- | --- |
| `sequential` | Presidente → tesorero → contador |
| `parallel` | Cualquier orden hasta completar N |
| `hybrid` | Bloque 1 secuencial + bloque 2 paralelo |

## Objetos que usan M36 (catálogo)

| Objeto | Ejemplo | Flujo típico |
| --- | --- | --- |
| Contrato proveedor **M24** | Mantenimiento ascensor | TRIPLE: admin + presidente consejo + contador |
| Licitación adjudicación **M32** | Sobre cerrado | BOARD_MAJORITY |
| Acta consejo **M16** | Sesión ordinaria | BOARD_ALL lectura + president firmante acta |
| Asamblea **M10** | Votación con acta | Firma acta post-quórum |
| Paquete NIIF **M13** | Balance asamblea | DUAL contador + revisor fiscal |
| Orden de pago > umbral | Egreso banco | DUAL o TRIPLE según reglamento |
| Expediente **M22** | Autorizar demanda | BOARD_MAJORITY + acta |
| Traspaso admin **M31** | Triple consentimiento | ya definido; M36 ejecuta firmas |

## Flujo usuario (es-CO)

1. **Crear solicitud** — adjunta PDF o genera desde plantilla GestiaPH.
2. **Definir firmantes** — roles P-* / miembros consejo; orden y plazo.
3. **Notificación** — email + push; recordatorios SLA.
4. **Firma** — enlace seguro (web o app GestiaPH); dibujo, texto, imagen; OTP SMS/email; certificado digital **cargado por usuario** si el reglamento lo exige.
5. **Cierre** — PDF sellado en **nuestra custodia** + **paquete evidencia** (hash, IP, timestamp, cadena audit M34).
6. **Publicación** — versión «aprobada» en portal M32 / M16 según política.

```mermaid
stateDiagram-v2
  [*] --> borrador
  borrador --> en_firma: enviar
  en_firma --> completado: todas firmas OK
  en_firma --> rechazado: un rechazo
  en_firma --> vencido: timeout
  completado --> [*]
  rechazado --> borrador: reintentar
```

## GestiaPH Sign — capacidades (paridad funcional, producto propio)

| Capacidad | GestiaPH Sign | Notas |
| --- | --- | --- |
| Múltiples firmantes | Sí | Motor M36 |
| Orden de firmantes | Sí | sequential / parallel / hybrid |
| Campos en PDF | Sí | firma, iniciales, texto, fecha |
| Recordatorios | Sí | email, push, M6 (WhatsApp Baileys opt-in) |
| OTP | Sí | email / SMS; sin almacenar OTP en claro |
| Certificado usuario | Opcional upload | Solo custodia cifrada transitoria si Legal lo aprueba |
| API | Sí | `/v1/sign/*`; eventos dominio idempotentes (outbox) |
| White-label | Sí | UI es-CO 100 % GestiaPH |
| Plantillas reutilizables | Sí | por conjunto y L1 |

Ingeniería: [modulo-firma-electronica-nativa.md](../../../engineering/modulo-firma-electronica-nativa.md) · ADR: [ADR-005](../../../architecture/adr/ADR-005-firma-electronica-esign.md).

## Vínculo M10 / DB-D

- Votación en asamblea **no sustituye** firma en documento: acta generada pasa a **M36** para firmas requeridas.
- Consejo (**DB-D**): bandeja «Pendiente su firma» y «Pendiente su voto».
- Secuencias M10/M32/rendición: [integracion-firma-actas-rendicion-m10-m32.md](../../../product/integracion-firma-actas-rendicion-m10-m32.md) (GAP-13).

## Permisos

| Rol | Acción |
| --- | --- |
| `admin_ph` | Crear solicitud, no firmar por consejo |
| `board_member` | Firmar / rechazar asignados |
| `president_board` | Iniciar flujos BOARD_* |
| `accountant` | Firmar bloques contables |
| `legal_external` | Firmar solo expedientes asignados M22 |

## Gates

| Gate | Criterio |
| --- | --- |
| **G-LEGAL-ESIGN** | Copy validez firma CO; retención documentos 1581; niveles de firma documentados |
| **G-LEGAL-ASM** | Actas asamblea + flujos alineados Ley 675 |
| **G-LEGAL-OPS** | Autorización judicial vía BOARD_MAJORITY trazable |

## Exclusiones

- Emisión de certificados **CSD** por GestiaPH como autoridad certificadora (usuario puede **cargar** certificado propio cuando aplique).
- Sustituir notificaciones judiciales oficiales.

## Referencias

- [ADR-005 firma electrónica](../../../architecture/adr/ADR-005-firma-electronica-esign.md)
- [Wireframes M36](../../../archive/2026-12/programa/wireframes-texto-m36-aprobaciones-firma.md)
- [debate-legal](../../../archive/2026-12/programa/debates/debate-legal.md)
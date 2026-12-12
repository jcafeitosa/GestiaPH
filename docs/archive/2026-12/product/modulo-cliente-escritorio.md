---
title: Módulo — Cliente de escritorio (GestiaPH Escritorio)
status: accepted
locale_producto: es-CO
module_id: M40
department_ids: DPT-01, DPT-03
capa: B
prioridad_demo: P2
profiles: P-ADM, P-COP
integrations: M14, M19, M42, M2
owner_decision: CEO 2026-12-08
adr: ADR-014
---

# M40 — Aplicación de escritorio para administración PH

Cliente **Windows, macOS y Linux** (**DB-A** / **DB-B**). **Dos vías** (misma API):

| Vía | Descripción |
| --- | --- |
| **A — Escritorio GestiaPH** | App nativa `apps/desktop/` (ADR-014) → GAOS |
| **B — OpenBot + plugin** | Admin instala [OpenBot](https://github.com/nightly-labs/openbot) y el **plugin oficial GestiaPH** ([ADR-015](../../../architecture/adr/ADR-015-integracao-openbot-plugin.md)) |

Negocio siempre en `apps/api`. Sin fork OpenBot en el monorepo.

**Nombre comercial (es-CO):** **GestiaPH Escritorio**.

## No confundir

| Superficie | Rol |
| --- | --- |
| **M40 Escritorio** | Admin / director en PC |
| **Apps nativas** Móvil Residente + Campo | L3 / portería móvil — [modulo-apps-moviles-nativas.md](modulo-apps-moviles-nativas.md) |
| **apps/web** | Sigue siendo canónico; escritorio complementa |

## Capacidades v1 (GA objetivo)

| ID | Capacidad | es-CO |
| --- | --- | --- |
| DSK-01 | Inicio de sesión seguro (misma cuenta que web) | «Iniciar sesión» |
| DSK-02 | Acceso rápido a portafolio / conjunto activo | «Mis copropiedades» |
| DSK-03 | Notificaciones de escritorio (PQRS, visitas, aprobaciones M36) | «Alertas» |
| DSK-04 | Panel **Asistente PH** (M19) lateral | «Asistente» |
| DSK-05 | Abrir vista web embebida para módulos aún no nativos | «Abrir en Escritorio» |

## Capacidades v2 (post-MVP)

| Área | Uso GestiaPH |
| --- | --- |
| Cola GAOS | Tareas IA / informes en segundo plano |
| WebView módulos | Dominios allowlist `*.gestiaph` + portal |
| Atalhos OS | Apertura rápida PQRS / aprobaciones |
| Notificaciones OS | DSK-03 |
| Web client opcional | P-ADM sin instalar (fase posterior) |

## Fuera de alcance v1

- **Remote desktop** (build `gestiaph`).
- **Computer Use** no ejecuta en el cliente: corre en el servidor, en el contenedor del fork OpenBot (ADR-021; regla en ADR-023).
- Cuenta cloud OpenBot / billing upstream en instalador cliente.
- Agentes CLI third-party (Codex, Claude Code, …) en GA P-ADM — solo Asistente PH (M19).
- Sustituir app **GestiaPH Campo** en tableta portería.

## Requisitos no funcionales

- UI **es-CO**; identificadores API en inglés.
- Actualizaciones firmadas; política de canal documentada en ops.
- Sin almacenar secretos Wompi/DIAN locales salvo tokens de sesión estándar.

## Gates

| Gate | Criterio |
| --- | --- |
| **G-DESKTOP-CLIENT** | Firma código, pentest ligero, política auto-update, Legal copy |
| **G-IA** | Asistente con sugerencias solo; sin acciones fiscales autónomas |

## Referencias

- [debate viabilidad nightly](../../../archive/2026-12/programa/debates/debate-cto-m40-nightly-viabilidad.md)
- [plano viabilidad](../../../engineering/desktop-nightly-openbot-viabilidad.md)
- [rebrand + corte (crítico)](../../../engineering/desktop-nightly-rebrand-corte-plan.md)
- [M19 IA](modulo-ia-canales-multicanal.md)
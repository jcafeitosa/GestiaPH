---
title: Módulo — Google Workspace (administradora y conjunto)
status: accepted
locale_producto: es-CO
module_id: M38
department_ids: DPT-17, DPT-06, DPT-01
capa: B-C
prioridad_demo: P2
profiles: P-ADM, P-COP, P-AUTO, P-CON
dashboard_routes:
  l1: /director/google
  l2: /admin/google
integrations: M6, M10, M16, M22, M34, M37
owner_decision: CEO 2026-12-08
---

# Gmail, agenda y documentos oficiales — administradora **o** conjunto

GestiaPH **no reemplaza** Google: orquesta **una o dos** cuentas Workspace según quién sea titular del correo y los archivos:

| Ámbito | Titular típico | `tenant_key` | Shell |
| --- | --- | --- | --- |
| **L1 — Administradora** | Empresa que administra conjuntos | `management_company_id` | **DB-A** `/director/google` |
| **L2 — Conjunto (copropiedad)** | Copropiedad autogestionada o PH bajo admin | `coproperty_id` | **DB-B** `/admin/google` |

Cada ámbito tiene **conexión OAuth propia**, **taxonomía Drive**, **agendas** y **matriz CRUD** independientes. Roles administrativos de la plataforma solo actúan dentro del ámbito donde tienen permiso RLS.

> Onboarding: [integracion Google](../../../engineering/integracion-google-workspace.md). Titularidad legal del dominio Google es siempre del **cliente** (administradora o conjunto), no de GestiaPH.

## Modos de operación (como centro jurídico)

| Modo | Google L1 | Google L2 | Uso |
| --- | --- | --- | --- |
| **A — Solo conjunto** | — | Conectado | Conjunto autogestionado (P-COP / P-AUTO): todo correo y actas en tenant L2 |
| **B — Solo administradora** | Conectado | — | Admin centraliza correo corporativo (`cobranza@empresaadmin.com`); **sin** buzón conjunto en Google |
| **C — Dual (habitual bajo contrato)** | Empresa admin | Por cada conjunto | L1: portfolio, RFP, RRHH empresa; L2: `administracion@conjunto`, actas, reglamento, portería |
| **D — Híbrido documental** | Drive portfolio | Gmail/calendario L2 | Contrato explícito; carpetas L1 solo agregados sin PII residente |

**Default comercial:** modo **C** para administradoras con varios conjuntos; modo **A** para autogestionados.

## Recursos gestionados (por ámbito)

| Servicio | L1 administradora (ejemplos) | L2 conjunto (ejemplos) |
| --- | --- | --- |
| **Gmail** | `directorio@`, licitaciones portfolio, RRHH empresa | `administracion@`, `consejo@`, `porteria@`; DIAN, proveedores |
| **Calendar** | Reuniones equipo, visitas portfolio | Asambleas M10, mantenimiento M7, revisor fiscal |
| **Drive** | Plantillas contrato L1, políticas grupo, MSA | Reglamento, actas M36, pólizas M26, rendición M32 |

## Rutas y pestañas (es-CO)

| Shell | Ruta base | Pestañas |
| --- | --- | --- |
| **DB-A** | `/director/google` | Correo · Agenda · Documentos · Permisos · Conexión |
| **DB-B** | `/admin/google` | Correo · Agenda · Documentos oficiales · Permisos · Conexión |

Deep-link: `?tab=correo|agenda|documentos|permisos`.

## Taxonomía Drive

### L2 — plantilla conjunto (`coproperty_id`)

| Carpeta | Visibilidad | CRUD típico |
| --- | --- | --- |
| `/Oficial/Actas` | Consejo R; residente aprobada | Admin C; Presidente U |
| `/Oficial/Contratos` | Admin + contador | Admin CRUD; Consejo R |
| `/Operativo/Porteria` | Portería | Admin C; Vigilante RU |
| `/Financiero/NIIF` | Contador + RF | Contador CRUD |
| `/Juridico/M22` | Expediente | Admin + abogado invitado |

### L1 — plantilla administradora (`management_company_id`)

| Carpeta | Uso |
| --- | --- |
| `/Empresa/Politicas` | Manuales internos, compliance grupo |
| `/Portfolio/Plantillas` | Contratos tipo L1→L2, rendición |
| `/PorConjunto/{slug}/` | Modo C: espejo operativo **solo** si política portfolio; RLS por `coproperty_id` |

Usuario L1 **no** ve carpetas L2 de otro conjunto salvo permiso portfolio explícito.

## Matriz CRUD (plataforma)

Quién configura:

| Ámbito | Quién edita matriz | Ruta |
| --- | --- | --- |
| **L1** | Director / admin empresa (`P-ADM` L1) | `/director/google/permisos` |
| **L2** | Administrador del conjunto (`admin_ph`) | `/admin/google/permisos` |

| Recurso | Operaciones asignables a rol P-* |
| --- | --- |
| Gmail | Leer / Redactar / Enviar / Etiquetas / Delegar buzón |
| Calendar | Ver / Crear / Modificar / Cancelar / Compartir externo |
| Drive | Ver / Crear / Subir / Mover / Eliminar / Compartir enlace (por carpeta) |

**Reglas duras (ambos ámbitos):**

- Borrar en `/Oficial/*` (L2) o `/Empresa/*` crítico (L1) → **M36 DUAL** salvo `legal_owner`.
- Enlace público Drive: off por defecto.
- Matriz GestiaPH ⊆ scopes OAuth del `tenant_key` correspondiente.
- Usuario con rol solo L2 **no** edita permisos L1 y viceversa.

## Flujos integrados

| Módulo | L1 | L2 |
| --- | --- | --- |
| **M6** | Avisos equipo portfolio | Avisos residentes / consejo |
| **M10** | — | Convocatoria + Calendar + orden del día Drive |
| **M16/M36** | Contratos marco L1 | Actas firmadas |
| **M31 traspaso** | Revocar token L1 si aplica | Export checklist Drive + revocar L2 |
| **M37** | Audit uso DB-A Google | Audit uso DB-B Google |

```mermaid
flowchart TB
  subgraph l1 [L1 Administradora]
    G1[Google Workspace empresa]
    D1["/director/google"]
  end
  subgraph l2 [L2 Conjunto]
    G2[Google Workspace copropiedad]
    D2["/admin/google"]
  end
  M38[GestiaPH M38]
  G1 <--> M38
  G2 <--> M38
  D1 --> M38
  D2 --> M38
  M38 --> M34[M34 audit]
```

## Multi-tenant técnico

| Enlace | Campo |
| --- | --- |
| Conexión Google L1 | `google_connection.management_company_id` |
| Conexión Google L2 | `google_connection.coproperty_id` |
| Modo A–D | `google_workspace_mode` en M2 settings |

## Cumplimiento 1581 / seguridad

- Tokens por `tenant_key`; cifrado; revocación en offboarding y M31.
- Correo residente indexado solo con base legal documentada.
- DPA Google + anexo GestiaPH (**G-GOOGLE-WORKSPACE**).

## Gates

| Gate | Criterio |
| --- | --- |
| **G-GOOGLE-WORKSPACE** | Copy titularidad L1 vs L2; scopes mínimos; modos A–D en onboarding |
| **G-LEGAL-OPS** | Retención actas/correo oficial Ley 675 |
| **G-COMPLIANCE-AUDIT** | Cambios permisos y borrados sensibles en audit log |

## Exclusiones v1

- Un solo OAuth mezclando cuentas L1 y L2.
- IMAP masivo histórico.
- Google Vault sustituto.

## Referencias

- [Integración técnica](../../../engineering/integracion-google-workspace.md)
- [ADR-006](../../../architecture/adr/ADR-006-google-workspace-delegation.md)
- [Wireframes M38](../../../archive/2026-12/programa/wireframes-texto-m38-google-workspace.md)
- Paridad rutas: [centro jurídico](modulo-dashboard-asesoria-juridica-cobranza.md)
---
title: Módulo — Documentos, contratos y archivo digital (L2/L3)
status: draft
locale_producto: es-CO
module_id: M16
mercado: Colombia
canonical_path: docs/product/modulo-documentos-contratos.md
last_updated: 2026-12-08
references:
  - modulo-google-workspace-conjunto.md
  - modulo-workflows-aprobacion-firma-electronica.md
---

# M16 — Repositorio documental y contratos del conjunto

Paridad **U34** (VecinoAI, Edifia documentos). Centraliza **actas, contratos, reglamentos, pólizas, comunicados oficiales** con control de acceso por rol y trazabilidad **M34**.

**Distinción:** **M38** Google = correo/agenda/drive operativo día a día; **M16** = **archivo institucional** versionado del PH (fuente de verdad contractual y gobierno).

## Alcance

| Incluido | Fuera |
| --- | --- |
| Carpetas por categoría (gobierno, legal, financiero, SST, proveedores) | DMS enterprise externo obligatorio |
| Versiones y «documento vigente» | Firma notarial remota |
| Visor residente documentos publicados (reglamento, actas aprobadas) | Almacenamiento ilimitado sin política |
| Enlace actas **M10** / expedientes **M22** | Sustituto Google Drive completo |
| Export paquete asamblea **M13** | OCR masivo competidor Copropio — roadmap |

## Taxonomía (carpetas es-CO)

| Código | Nombre UI | Perfil escritura | Residente lee |
| --- | --- | --- | --- |
| `GOV` | Gobierno y asambleas | Admin PH, consejo | Actas publicadas |
| `REG` | Reglamento y reformas | Admin PH | Sí |
| `LEG` | Contratos y minutas legales | Admin PH, abogado invitado | No (salvo publicados) |
| `FIN` | Informes financieros | Contador, admin | Resumen M32 portal |
| `SST` | Seguridad y salud en el trabajo | Coordinador SST | No |
| `PRV` | Contratos proveedores | M24 + admin | No |
| `INS` | Pólizas seguros | M26 | Resumen renovación |

## Personas y permisos

| Rol | Acceso típico |
| --- | --- |
| Administrador PH | CRUD + publicar a residentes |
| Consejo **DB-D** | Lectura GOV/FIN; upload acta borrador |
| Residente | `REG` + actas marcadas `published_to_residents` |
| Abogado externo | Carpeta LEG expediente puntual (**M22**) |
| Administradora L1 | Plantillas portfolio; no ver LEG salvo delegación |

RLS: `coproperty_id` en cada `DocumentAsset`.

## Ciclo de vida documento

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> in_review: enviar consejo
  in_review --> approved: M36 firma
  approved --> published: publicar residente
  published --> superseded: nueva versión
  superseded --> archived
```

Metadatos: título, categoría, vigencia desde/hasta, `retention_years`, hash SHA-256, `storage_ref` (S3-compatible / Drive bridge opcional).

## Integraciones

| Módulo | Enlace |
| --- | --- |
| **M10** | Acta asamblea PDF firmada → GOV |
| **M22** | Expediente demanda → LEG |
| **M31** | Paquete traspaso incluye export M16 |
| **M32** | Rendición adjunta referencia `document_id` |
| **M36** | Firma electrónica → estado `approved` |
| **M38** | Modo híbrido: adjunto importante «registrado» en M16 desde enlace Drive (metadata only) |

## Experiencia residente

- Pestaña **«Documentos del conjunto»** en App Residente: reglamento, última asamblea publicada, paz y salvo modelo (si política).
- Descarga PDF; sin edición.

## Retención y Habeas

Política por categoría (defaults documentales):

| Categoría | Retención ref. |
| --- | --- |
| GOV actas | Permanente + mínimo legal Ley 675 |
| FIN | 10 años contable |
| LEG litigio | Hasta archivo + 5 años |
| SST | 20 años referencial SST |

Job purge con audit **M34**; soft-delete 30 días.

## Modelo datos (borrador)

```
DocumentFolder (coproperty_id, code, name_es)
DocumentAsset (asset_id, folder_id, title, version, status, storage_ref, hash)
DocumentPublication (asset_id, audience residents|board|public_web)
DocumentAccessLog (who, when, action)  # M34 subscriber
```

## Fases

| Fase | Entregable |
| --- | --- |
| Doc | Spec + [wireframes J18](../../../archive/2026-12/programa/wireframes-texto-j17-j18-citofonia-documentos.md#j18--publicar-documento-al-residente-m16) |
| P1 | Upload + carpetas + permisos RBAC |
| P2 | Publicación residente + versiones |
| P3 | Bridge M38 + firmas M36 |

## Gates

| Gate | Nota |
| --- | --- |
| G-LEGAL-ASM | Actas asamblea disclaimers |
| G-LEGAL-ESIGN | Contratos firmados |
| G-GOOGLE-WORKSPACE | No duplicar titularidad sin matriz |

## Referencias

- [M31 traspaso](../../../archive/2026-12/programa/acta-tipo-traspaso-administradora.md) § paquete documentos
- [Compliance M34](modulo-compliance-auditoria-control.md) ROPA
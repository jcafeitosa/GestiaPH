# M16 Documentos y contratos: spec técnica
Status: `spec-only`. No hay repositorio documental, upload, publicación, versiones ni firma en `apps/api` ni `apps/web`. El documento de producto está en draft.

Gates:
- G-LEGAL-ASM: `en progreso` (`docs/programa/critico-consolidado.md:29`). Asamblea; GA E5. Bloquea actas adjuntas.
- G-LEGAL-ESIGN: `abierto` (L50). Firma electrónica M36; Ley 527; custodia de datos 1581. Bloquea GA de actas y contratos.
- G-GOOGLE-WORKSPACE: `abierto` (L55). Scopes mínimos, DPA Google, titularidad. Bloquea puente M38.

Fuentes:
- [../../product/modulo-documentos-contratos.md](../../product/modulo-documentos-contratos.md) (draft)
- [../../product/modulo-workflows-aprobacion-firma-electronica.md](../../product/modulo-workflows-aprobacion-firma-electronica.md)
- [../../architecture/adr/ADR-005-firma-electronica-esign.md](../../architecture/adr/ADR-005-firma-electronica-esign.md)
- [../../architecture/adr/ADR-018-google-titularidad-cuenta-y-dominio.md](../../architecture/adr/ADR-018-google-titularidad-cuenta-y-dominio.md)
- [../../programa/catalogo-modulos.md](../../programa/catalogo-modulos.md) (M16, E6 ext., G-LEGAL-ASM)

## Escopo
Entra: repositorio de documentos por copropiedad con taxonomía `GOV`, `REG`, `LEG`, `FIN`, `SST`, `PRV`, `INS`; publicación a residentes; versiones; retención; soft-delete de 30 días.
Fases: P1 upload + RBAC; P2 publicación + versiones; P3 puente M38 + firmas M36.
Fuera: notaría, firma con notario, custodia fuera de GestiaPH.
Público: admin PH, director L1, residente (lectura publicada), contador (documentos FIN).

## Atores y permisos
- Planeado: admin PH (escritura), consejo (aprobación), residente (lectura publicada).
- Real: no hay controles de documentos. Roles existentes en `apps/api/src/auth/roles.ts:6-19`.
- Copy de firma en es-CO: "Requiere firma del consejo" (`apps/web/src/locales/es-CO.ts:56`). Texto de UI, sin repositorio.

## Capacidades
1. Subir documento a una carpeta por taxonomía (P1, planeado).
2. Aplicar RBAC de lectura por documento y carpeta (P1, planeado).
3. Ciclo de estado `draft` → `in_review` → `approved` → `published` → `superseded` → `archived` (P2, planeado).
4. Versionar documentos; la versión anterior queda `superseded` (P2, planeado).
5. Registrar cada acceso en `DocumentAccessLog` (P2, planeado).
6. Retención: GOV permanente, FIN 10 años, LEG hasta archivo + 5 años, SST 20 años referencial (planeado; plazos sin validación legal).
7. Borrado lógico con 30 días antes de borrado físico (planeado).
8. Firma de acta o contrato vía M36 (P3, planeado; G-LEGAL-ESIGN).

## Modelo de datos
Sin tabla. Planeado en `modulo-documentos-contratos.md`: `DocumentFolder`, `DocumentAsset`, `DocumentPublication`, `DocumentAccessLog`. `apps/api/src/db/schema.ts` no tiene ninguna. Sin tabla: no implementado.

## API y contratos
- No implementado. Ninguna ruta `/v1/documents/*` en `apps/api/src/app.ts`.
- `packages/contracts/src/` sin esquema documental.
- Aprobación: `ApprovalRecord` fixture (`apps/api/src/modules/domain/dev-fixtures.ts:7-18`), sin relación con documentos.

## Integraciones y eventos
- M36 (firma y aprobación): `ApprovalRecord` en fixture, no persistido. Workflows de firma en `modulo-workflows-aprobacion-firma-electronica.md`; sin código.
- M38 (Google Drive/Gmail): puente P3, bloqueado por G-GOOGLE-WORKSPACE.
- M22 (jurídico): adjuntos de expediente.
- Evento planejado: `document.published` (sin emisión).

## Estado real en el repo (evidencia)
- Búsqueda de `document`, `contrato`, `firma` en `apps/api/src/modules`: solo `dev-fixtures.ts`, sin repositorio.
- `apps/web/src/locales/es-CO.ts:56`: texto "Requiere firma del consejo" (copy de UI).
- `apps/web/src/main.tsx:14`: `document.getElementById` del DOM, no módulo de documentos.
- Catálogo: M16 aparece como "Proveedores y compras" en `docs/programa/catalogo-modulos.md:268` (bloque M15–M17) y como "Documentos y contratos" en la tabla maestra (L53). Divergencia.

## Criterios de aceptación para desarrollo
- Test: subida de archivo de copropiedad A no es visible para B.
- Test: documento en estado `draft` no es visible para residente.
- Test: publicar una nueva versión marca la anterior como `superseded`.
- Test: borrado lógico se hace físico a los 30 días y no antes.
- Test: cada descarga por residente crea un `DocumentAccessLog`.
- Ningún documento se firma sin registro en M36.

## Riesgos y dependencias (máx 5)
1. Firma electrónica: G-LEGAL-ESIGN abierto; no vender firma como notaría.
2. Retención: plazos de la taxonomía son referenciales; requieren revisión legal antes de implementarse.
3. Google Workspace (M38): titularidad y DPA sin cerrar.
4. Documento draft: alcance P2/P3 aún cambia.
5. Sin RLS real (G-TENANT).

## Fuera de escopo en esta fase
Notaría, firma con notario, custodia de documentos fuera de GestiaPH, OCR, búsqueda full-text.

## Backlog (IDs `<ID>-<n>`)
- M16-1: esquema `document_folder` y `document_asset` con RLS. Épica E6 ext. Depende de G-TENANT.
- M16-2: upload con RBAC y taxonomía. Épica E6 ext. Depende de M16-1.
- M16-3: ciclo de estados y publicación. Épica E6 ext. Depende de G-LEGAL-ASM.
- M16-4: versionado y `DocumentAccessLog`. Épica E6 ext. Depende de M16-3.
- M16-5: retención y borrado lógico 30 días. Épica E6 ext. Depende de revisión legal de retención.
- M16-6: firma vía M36. Épica E6 ext. Depende de G-LEGAL-ESIGN.
- M16-7: puente M38 Drive. Épica E6 ext. Depende de G-GOOGLE-WORKSPACE.

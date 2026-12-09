# M13 Fiscal completo: contabilidad, DIAN, NIIF: spec técnica
Status: `spec-only`. Não há libro PUC, factura electrónica, RADIAN, exógena ni NIIF en código. La única evidencia real es el endpoint `GET /v1/finance/month-close`, que devuelve un snapshot de fixture (`apps/api/src/modules/finance/handlers.ts:31-48`). Ver `fixture en memoria, sin tabla` en M35.

Gates:
- G-FISC: `en progreso` (`docs/programa/critico-consolidado.md:31`). Falta RFP enviado, piloto y NIT. Bloquea GA E4 (mapa L152: E4 = GO debate / NO-GO G-FISC).
- G-LEGAL-*: no aplica directamente; los textos de facturación requieren revisión legal antes de GA.

Fuentes:
- [../../product/modulo-fiscal-completo-dian.md](../../product/modulo-fiscal-completo-dian.md)
- [../../product/modulo-contabilidad-dian-niif.md](../../product/modulo-contabilidad-dian-niif.md)
- [../../engineering/dian-facturacion-electronica.md](../../engineering/dian-facturacion-electronica.md)
- [../../architecture/adr/ADR-003-dian-strategy.md](../../architecture/adr/ADR-003-dian-strategy.md)
- [../../programa/catalogo-modulos.md](../../programa/catalogo-modulos.md) (M13 aparece dos veces: L50 "Fiscal completo" y L87 "Contabilidad, DIAN, NIIF"; ambos con épica E4)

## Escopo
Entra (perímetro del producto): libro PUC, cartera contable, CxP, impuestos, factura electrónica y notas, recepción RADIAN (C5), exógena (C5), NIIF/paquete de asamblea (con M36), UI `/contador`, `/admin/fiscal`, `/director/fiscal`.
Fases: C1 libro sin FE; C2 FE sandbox→producción (D1–D6); C2b; C3; C4; C5 RADIAN y exógena; C6.
No entra en v1: nómina electrónica, PT certificado, presentación automática a DIAN.
Público: contador, admin PH, director L1, revisor fiscal.

## Atores y permisos
- `accountant` y `revisor_fiscal`: `apps/api/src/auth/roles.ts:15` y `FISCAL_OVERSIGHT_ROLES` en `roles.ts:32-35`. Uso real solo en `handleMonthClose` (`apps/api/src/modules/finance/handlers.ts:17-22`).
- `admin_ph` y `director`: lectura en month-close (`handlers.ts:20-21`).
- RBAC de escritura fiscal: no implementado.

## Capacidades
1. Libro PUC por copropiedad con asientos de partida doble (planejado C1).
2. Cierre de periodo que bloquea asientos (planejado C1; hoy el cierre es fixture `ledger_closed`).
3. Emisión de factura electrónica con numeración atómica y hash SHA-256 de XML/PDF inmutable (planejado C2).
4. Rechazo DIAN deja la cartera sin marcar como facturada (planejado C2).
5. Recepción RADIAN (planejado C5).
6. Exógena anual (planejado C5).
7. Paquete NIIF para asamblea vía M36 (planejado C4).

## Modelo de datos
Sin tabla. `apps/api/src/db/schema.ts` solo tiene `managementCompanies`, `coproperties`, `memberships`. Planeado en `modulo-contabilidad-dian-niif.md`: `journal_*`, `dian_invoice_*`, `financial_statement_run_*` con RLS. Sin tabla: no implementado.

## API y contratos
- `GET /v1/finance/month-close?period=YYYY-MM`: real, `apps/api/src/app.ts:136-138`, handler `apps/api/src/modules/finance/handlers.ts:11-49`. Lee snapshot de fixture (`apps/api/src/modules/domain/dev-fixtures.ts:164-171`, `getMonthClose` en L351-360). Fixture en memoria, sin tabla.
- Contrato: `packages/contracts/src/finance.ts:3-9` (`monthCloseSchema`). Único contrato fiscal.
- Rutas de factura, RADIAN, exógena, libro: no implementado.
- Componentes DIAN planeados (`dian-facturacion-electronica.md`): `dian/resolution`, `dian/invoice_builder`, `dian/signer`, `dian/dispatch`, `dian/status_poll`. Sin código en `apps/api/src`.

## Integraciones y eventos
- DIAN: sandbox y producción planeados (ADR-003). Sin cliente en el repo. Habilitación por `coproperty_id` pendiente (G-FISC).
- Evento planejado: `invoice.accepted`, `invoice.rejected` (sin emisión real).
- Dependencias: M9 (recibos), M8 (cartera), M35 (conciliación), M36 (asamblea).

## Estado real en el repo (evidencia)
- `apps/api/src/modules/finance/handlers.ts:14-48`: month-close con 3 booleanos fixture.
- `apps/web/src/pages/ConsejoFinanzasPage.tsx:7-12`: página de consejo que consume el mismo endpoint.
- `apps/api/src/modules/domain/dev-fixtures.ts:184-190`: obligación "Informe exógena DIAN" (área DIAN) como fixture de calendario, no como módulo de exógena.
- Búsqueda de `dian`, `invoice`, `PUC`, `journal` en `apps/api/src`, `apps/web/src`, `packages/contracts/src`: sin implementación fiscal.

## Criterios de aceptación para desarrollo
- Test: asiento desbalanceado (débito ≠ crédito) es rechazado.
- Test: periodo cerrado no admite nuevos asientos.
- Test: numeración de factura es atómica bajo concurrencia (dos emisiones simultáneas no repiten número).
- Test: XML/PDF guardado tiene hash SHA-256 y no puede modificarse.
- Test: rechazo DIAN no cambia el estado de cartera a facturada.
- Test de tenant: contador de copropiedad A no lee libro de copropiedad B.

## Riesgos y dependencias (máx 5)
1. G-FISC sin RFP ni piloto: la fase C2 no puede empezar.
2. Sin tabla contable: todo el perímetro depende de C1.
3. Duplicidad del catálogo (M13 en L50 y L87): riesgo de dos especificaciones divergentes.
4. Exógena (C5) y RADIAN dependen de habilitación DIAN.
5. Sin RLS real (G-TENANT).

## Fuera de escopo en esta fase
Nómina electrónica, PT certificado, presentación automática a DIAN, cualquier asesoría tributaria automática.

## Backlog (IDs `<ID>-<n>`)
- M13-1: esquema `journal_entry` y `journal_line` con RLS y constraint de partida doble. Épica E4. Depende de G-TENANT.
- M13-2: cierre de periodo. Épica E4. Depende de M13-1.
- M13-3: numeración atómica de facturas (C2, D1–D2). Épica E4. Depende de G-FISC.
- M13-4: builder/firma/envío DIAN sandbox. Épica E4. Depende de G-FISC (RFP, habilitación).
- M13-5: estado de polling y rechazos. Épica E4. Depende de M13-4.
- M13-6: RADIAN y exógena (C5). Épica E4 ext. Depende de G-FISC.
- M13-7: paquete NIIF para asamblea con M36. Épica E4. Depende de M13-1.

# M22 Gestión jurídica: spec técnica
Status: `spec-only`. No hay expedientes, centro jurídico, plazos, contratos ni exportación probatoria en código. La única referencia es el enum `area: "LEGAL"` y fixtures de obligaciones (`apps/api/src/modules/domain/dev-fixtures.ts:37`, L168–190).

Gates:
- G-LEGAL-OPS: `abierto` (`docs/programa/critico-consolidado.md:43`). Tipos de expediente, comparendos, plantillas sin sobrepromesa. Bloquea GA M22 y M25.
- G-LEGAL-COBRANZA: `en progreso` (L44). Modos L1/L2, honorarios con tope, judicial con acta, sin "recuperación garantizada". Bloquea GA centro jurídico (M22/M8).
- G-LEGAL-MSA: `abierto` (L28). Contrato de servicios; anexo 1581 antes del primer pagador. Bloquea ventas B2B.

Fuentes:
- [../../product/modulo-gestion-juridica.md](../../product/modulo-gestion-juridica.md)
- [../../product/modulo-dashboard-asesoria-juridica-cobranza.md](../../product/modulo-dashboard-asesoria-juridica-cobranza.md)
- [../../product/plantilla-contrato-servicios-juridico-cobranza-l1-l2.md](../../product/plantilla-contrato-servicios-juridico-cobranza-l1-l2.md)
- [../../programa/catalogo-modulos.md](../../programa/catalogo-modulos.md) (M22, capa B-C, P2)

## Escopo
Entra: expedientes por tipo (consulta asesoría, cobro de cartera judicial, daños en zonas comunes, laboral, proveedor, convivencia, regulatorio, otro); número de radicado interno; calendario de plazos; contratos con alertas a 90/60/30 días; exportación ZIP probatoria con disclaimer; centro jurídico en `/director/centro-juridico` (DB-A) y `/admin/centro-juridico` (DB-B), modos A (administradora proveedora), B (conjunto directo) y C (híbrido).
Fuera: asesoría jurídica automatizada, embargo simulado, cobro automático, scoring externo.
Público: admin PH, director L1, administradora proveedora de servicio jurídico.

## Atores y permisos
- Planeado: admin PH (DB-B), director L1 (DB-A), abogado externo (modo A).
- Real: no hay role jurídico en `apps/api/src/auth/roles.ts:6-19`. Ningún control de acceso a expedientes.
- Copy obligatoria planeada: "Orientación de gestión. No constituye opinión legal vinculante…" (`modulo-dashboard-asesoria-juridica-cobranza.md`). Texto no encontrado en código.

## Capacidades
1. Crear expediente con tipo, unidad, copropiedad y radicado interno (planeado).
2. Adjuntar documentos al expediente (depende de M16, planeado).
3. Registrar plazos y generar alertas a 90/60/30 días (planeado).
4. Registrar contrato de servicio con `service_legal_enabled`, `service_collections_enabled`, `pricing_model`, `fee_legal_monthly`, `percent_recovered_cap`, `acceptance_record` (planeado; campos de `modulo-dashboard-asesoria-juridica-cobranza.md`).
5. Pasar expediente por estados de cobranza `al_dia` → `mora` → `acuerdo` → `prejuridico` → `judicial` (planeado).
6. Exportar ZIP probatorio con disclaimer (planeado).
7. Pasar a judicial solo con acta de consejo (G-LEGAL-COBRANZA; planeado).

## Modelo de datos
Sin tabla. `apps/api/src/db/schema.ts` no tiene expedientes. Planeado: `LegalCase`, `LegalDeadline`, `ServiceContract`. Sin tabla: no implementado.

## API y contratos
- No implementado. Ninguna ruta `/v1/legal/*` en `apps/api/src/app.ts`.
- `packages/contracts/src/` sin esquema jurídico.
- Obligación fixture: `apps/api/src/modules/domain/dev-fixtures.ts:37` (`area: "LEGAL"`) y `apps/api/src/modules/domain/dev-fixtures.ts:164-190` (obligaciones de seguro y DIAN). Fixture en memoria, sin tabla.

## Integraciones y eventos
- M16 (documentos): adjuntos de expediente (planeado).
- M8 (cartera): estados de cobranza (planeado).
- M25 (convivencia): comité de convivencia no es consejo (R46, G-LEGAL-OPS).
- Evento planejado: `legal.deadline.approaching` (sin emisión).

## Estado real en el repo (evidencia)
- `apps/api/src/modules/domain/dev-fixtures.ts:37`: enum `LEGAL` sin expediente.
- `apps/api/src/modules/domain/dev-fixtures.ts:34-38`: `ObligationRecord` como fixture.
- `apps/api/src/integrations/openbot/tools.ts`: sin herramienta jurídica real.
- Búsqueda de `expediente|radicad|legal_case` en `apps/api`, `apps/web`, `packages/contracts`: sin implementación.

## Criterios de aceptación para desarrollo
- Test: expediente de tipo `judicial` sin acta de consejo asociada no puede crearse.
- Test: alerta de plazo se genera a 90, 60 y 30 días y no duplica.
- Test: honorario de modo L1 nunca supera `percent_recovered_cap` (validación de contrato).
- Test: export ZIP incluye el disclaimer en cada documento.
- Test de tenant: admin de copropiedad A no lee expedientes de B.
- Test de copy: ningún texto de la UI dice "garantizada" o "recuperación garantizada".

## Riesgos y dependencias (máx 5)
1. Responsabilidad profesional: disclaimer no sustituye revisión de abogado.
2. Copy sin aprobación legal (G-LEGAL-COBRANZA, G-LEGAL-OPS).
3. Sin RLS (G-TENANT).
4. Dependencia de M16 para adjuntos.
5. Ley 2300: texto citado en producto; no traducirlo a regla de código sin revisión legal.

## Fuera de escopo en esta fase
Asesoría automatizada, embargo simulado, cobro automático, scoring externo, presentación en juzgados.

## Backlog (IDs `<ID>-<n>`)
- M22-1: modelo `legal_case` y `legal_deadline` con RLS. Épica E5 ext. Depende de G-TENANT.
- M22-2: tipos de expediente con plantillas aprobadas. Épica E5 ext. Depende de G-LEGAL-OPS.
- M22-3: alertas de plazo 90/60/30. Épica E5 ext. Depende de M22-1.
- M22-4: contrato de servicio con modos A/B/C. Épica E5 ext. Depende de G-LEGAL-COBRANZA y G-LEGAL-MSA.
- M22-5: export ZIP probatorio con disclaimer. Épica E5 ext. Depende de M16.
- M22-6: flujo judicial con acta. Épica E5 ext. Depende de M10 y G-LEGAL-COBRANZA.

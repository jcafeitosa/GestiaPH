# M18 Mudanzas y censos: spec técnica
Status: `spec-only` — sin código: no hay rutas de mudanza, censo de mascotas, censo de vehículos ni censo de ocupación. Búsqueda `mudanza|censo|pet|vehicle` en `apps/api/src` sin implementación.

Gates:
- G-LEGAL-OPS: `abierto`, bloquea GA M22 y M25 (`docs/programa/critico-consolidado.md:43`; catálogo fila M18 línea 55 indica G-LEGAL-OPS). Requiere plantillas sin sobrepromesa y acta para multas.
- G-TENANT: `en progreso` (`critico-consolidado.md:25`), bloquea GA E1–E6.
- G-DPA-BIO: no aplica a censo salvo datos sensibles de mascotas/vehículos; revisar en Riesgos.

Fontes:
- [modulo-mudanzas-censos.md](../../product/modulo-mudanzas-censos.md) (`status: draft`, `module_id: M18`).
- [catalogo-modulos.md](../../programa/catalogo-modulos.md) fila M18 (línea 55): P2, épica E1 ext., Web + Residente + Campo.
- [modulo-control-acceso-hardware.md](../../product/modulo-control-acceso-hardware.md) (QR de ingreso de camión vía M3).

## Escopo
- Dentro: solicitud de mudanza de entrada y salida con fecha/horario; aprobación por administrador; QR para portería; censo de mascotas, vehículos y ocupación (propietario/arrendatario); checklist de paz y salvo M8 para salida.
- Fuera: comparendos por mascota ruidosa (M25, sólo enlace), firma de autorización (M36, opcional), paz y salvo automático (P3).
- Público: residente (solicita), administrador PH (aprueba), portería (valida QR), consejo (sólo lectura de cupos).

## Atores y permisos
- Residente: crear solicitud (planeado).
- Administrador PH: aprobar/rechazar y definir cupos (planeado).
- Portería: validar QR (planeado; rol `porteria` existe en `apps/api/src/auth/roles.ts:16`).
- Consejo: lectura de política de cupos (roles `presidente_consejo`, `consejero` existen en `roles.ts:11-12`).
- RBAC real para mudanzas: no implementado.

## Capacidades
1. Solicitar mudanza de entrada con fecha y ventana horaria. No implementado.
2. Aprobar o rechazar solicitud con comentario; cupo diario por copropiedad. No implementado.
3. Generar QR de ingreso y validarlo en portería (M3). No implementado.
4. Solicitar mudanza de salida con checklist de paz y salvo (M8) según política. No implementado.
5. Censo de mascotas: raza opcional, referencia de vacunas, unidad. No implementado.
6. Censo de vehículos: placa, tipo, parqueadero asignado (M7). No implementado.
7. Censo de ocupación: arrendatario vs propietario, enlace M1. No implementado.
8. Reglas configurables de cupos y antelación (tabla de política del doc). No implementado.

## Modelo de dados
- Sin tabla. Entidades previstas: `MoveRequest`, `PetRecord`, `VehicleRecord`, `OccupancyRecord`, `MovePolicy`.
- `apps/api/src/db/schema.ts` sólo tiene `managementCompanies`, `coproperties`, `memberships` (`schema.ts:11,29,50`).
- Datos sensibles (vacunas, placas, ocupación) requieren RLS por `coproperty_id` (G-TENANT; ADR-001).

## API e contratos
- No implementado. Ninguna ruta `mudanza`, `censo`, `moves`, `pets` o `vehicles` en `apps/api/src/app.ts`.
- Contratos: no implementado en `packages/contracts/src/`.

## Integraciones e eventos
- M1 (`unit_id`, coeficiente), M3 (QR de ingreso), M7 (parqueadero), M8 (morosidad para salida), M16 (adjunto PDF firmado M36 opcional), M25 (comparendo por mascota, enlace de expediente).
- Eventos previstos: `MoveApproved`, `MoveRejected`, `CensusUpdated` (no implementados).

## Estado real no repo (evidência)
- Ninguna tabla, ruta, contrato ni componente web para mudanzas o censos.
- `apps/web/src/locales/es-CO.ts` no contiene copy de mudanzas (búsqueda `mudanza` sin resultados).
- Status del doc: `draft`.

## Critérios de aceite para desenvolvimento
1. Solicitud de mudanza fuera del cupo diario responde 409 y no crea registro (test).
2. Aprobación genera QR válido sólo dentro de la ventana y lo invalida al usar (test de dos usos).
3. Mudanza de salida con morosidad M8 sólo se bloquea si la política lo exige (test de la política).
4. Censo de vehículo con placa duplicada en la misma unidad responde 409.
5. Lectura de censo por consejo devuelve sólo política de cupos, sin datos personales (test de RBAC).
6. Ningún dato de censo es visible desde otra copropiedad (test de fuga, G-TENANT).

## Riscos e dependências
1. G-LEGAL-OPS abierto: plantillas de aviso y reglas de multa no aprobadas.
2. Datos de mascotas (vacunas) y ocupación pueden requerir política de Habeas Data; revisar con G-DPA-BIO.
3. Depende de M3 para QR y de M8 para morosidad (ambos sin implementar en el alcance).
4. Política de cupos y antelación no definida en repo: no inventar valores.
5. Enlace con M25 para comparendos sin expediente implementado.

## Fora de escopo nesta fase
- Paz y salvo automático (P3).
- Firma electrónica de autorización (M36).
- Multas automáticas: sólo con acta (G-LEGAL-OPS).

## Backlog (IDs `<ID>-<n>`)
- M18-1: `MoveRequest` con solicitud, aprobación y cupo diario, con RLS (E1 ext.; depende G-TENANT).
- M18-2: QR de mudanza validado en portería vía M3-2 (E1 ext.; depende M3-2).
- M18-3: mudanza de salida con checklist M8 (E1 ext.; depende M8 lectura, G-LEGAL-OPS).
- M18-4: censo de vehículos y mascotas (E2 ext.; depende M7 parqueadero, G-DPA-BIO).
- M18-5: censo de ocupación enlazado a M1 (E2 ext.; depende M1).
- M18-6: enlace a comparendo M25 (E6 ext.; depende G-LEGAL-OPS).

# M39 Control de asistencia y marcación (Colombia): spec técnica
Status: `spec-only` (sem implementação em API nem em web)

Gates:
- G-RH-TIME-ENGINE: en progreso (`docs/programa/critico-consolidado.md:61`); exige pack CST + Ley 2101 aprobado por Legal; bloqueia GA de M39-C (export de novedades).
- G-RH-LABORAL: abierto (`critico-consolidado.md:57`, `:119`); copy y exports sin prometer nómina ni PILA sustituta; bloqueia GA DPT-05.
- G-RH-PAYROLL-EXPORT: abierto (`critico-consolidado.md:59`); bloqueia GA de integración con nómina (P4).
- G-DPA-GEO: abierto (`critico-consolidado.md:60`); opt-in del colaborador y default off; bloqueia GA de geofence (M39-D).
- G-DPA-BIO-STAFF: en progreso (`critico-consolidado.md:62`); bloqueia GA de huella/facial de staff.
- G-HW-OEM: en progreso (`critico-consolidado.md:34`) / abierto (`:89`); bloqueia GA de integración ZKTeco/Hik (M39-B).

Fontes:
- [modulo-control-asistencia-ponto-colombia.md](../../product/modulo-control-asistencia-ponto-colombia.md): `status: draft`, `module_id: M39`, `last_updated 2026-12-08`.
- [catalogo-modulos.md](../../programa/catalogo-modulos.md) Tabla maestra, M39 (linha 76): DB-A + DB-B + Campo; P1 slice / P2 GA; E5 ext.
- [wireframes-texto-m39-asistencia.md](../../programa/wireframes-texto-m39-asistencia.md) (rutas planejadas).
- [disclaimers-m39-asistencia-laboral-ui.md](../../product/disclaimers-m39-asistencia-laboral-ui.md) (borrador).
- [anexo-biometria-colaborador-habeas.md](../../product/anexo-biometria-colaborador-habeas.md) (borrador).
- [ADR-007-colombian-labor-time-engine.md](../../architecture/adr/ADR-007-colombian-labor-time-engine.md).
- [integracion-reloj-biometrico-asistencia.md](../../engineering/integracion-reloj-biometrico-asistencia.md).
- [benchmark-asistencia-geovictoria-buk.md](../../product/benchmark-asistencia-geovictoria-buk.md) (paridad).
- [debate-chro-m39-asistencia.md](../../programa/debates/debate-chro-m39-asistencia.md) e [departamento-rh-recursos-humanos.md](../../product/departamento-rh-recursos-humanos.md).

## Escopo
Entra (spec): marcación por QR y app de campo; turnos; excepciones; reloj checador (ZKTeco, Hik, Dahua); motor de tiempo laboral CST + Ley 2101 en modo referencial; export CSV de novedades; libro de tiempo; horas extra con preaprobación.

Não entra nesta fase:
- Liquidación de nómina y PILA (prohibido por G-RH-LABORAL).
- Geofence sin opt-in (G-DPA-GEO).
- Biometría de staff sin política (G-DPA-BIO-STAFF).
- Conectores Buk y Siigo (M39-E).

Público: colaboradores de la copropiedad y administración de RH.
Shell: DB-A y DB-B (catálogo); Campo para marcación.

## Atores e permissões
- Real: nenhum. Não há rotas de asistencia em `apps/api/src/app.ts`.
- Planejado (wireframes): colaborador marca en `app://campo/marcacion`; admin gestiona excepciones en `/admin/asistencia/excepciones`, períodos en `/admin/asistencia/periodos`, dispositivos en `/admin/asistencia/dispositivos`; director en `/director/asistencia`.
- RBAC planejado: no definido en código; el doc exige aislamiento por colaborador.

## Capacidades (lista numerada, cada uma testável)
1. Planejado (M39-A): marcación entrada/salida por QR y por app, con timestamp del servidor.
2. Planejado (M39-A): turno asignado por colaborador; marcación fuera de turno genera excepción.
3. Planejado (M39-B): ingesta de marcaciones de ZKTeco y Hik con idempotencia por evento de dispositivo.
4. Planejado (M39-C): motor CST con recargos referenciales (RN 35%, HED 25%, HEN 75%, DFD 75%, DFN 110%, según doc; "% ref. pack default"); requiere pack aprobado por Legal (G-RH-TIME-ENGINE).
5. Planejado (M39-C): export CSV de novedades por período; sin liquidación.
6. Planejado (M39-C): libro de tiempo con snapshot por período (`TimeLedgerSnapshot`).
7. Planejado (M39-D): horas extra con preaprobación (`OvertimePreApproval`).
8. Planejado (M39-D): geofence solo con opt-in y solo en turno activo; default off por tenant (G-DPA-GEO).
9. Planejado (M39-E): conectores Buk y Siigo.

## Modelo de dados
- Real: sem tabela de asistencia. `apps/api/src/db/schema.ts` só tem `managementCompanies`, `coproperties`, `memberships` e auth.
- Fixture: nenhuma.
- Planejado (doc, borrador): `AttendancePolicy`, `TimeEntry`, `AttendanceException`, `OvertimePreApproval`, `AttendancePeriod`, `TimeLedgerSnapshot`, `NoveltyExportBatch`, `DeviceStaffMapping`. Sem schema.

## API e contratos
- Não implementado. Nenhuma rota de asistencia en `apps/api/src/app.ts`.
- Contratos: não existe `packages/contracts/src/attendance.ts`.
- Doc: `packages/contracts/src/workforce.ts` cobre tareas (M11), não marcación.

## Integrações e eventos
- Planejado: reloj biométrico (`integracion-reloj-biometrico-asistencia.md`); motor de tiempo (ADR-007); export a nómina externa (G-RH-PAYROLL-EXPORT); M36 para HE; M11 para turnos de staff.
- Sin implementación.

## Estado real no repo (evidência)
- `apps/api/src/app.ts`: ausencia de rotas de asistencia (grep sin resultado para "asistencia|attendance|marcacion|zkteco|timeclock").
- `apps/web/src`: sem telas de asistencia (grep sin resultado).
- `apps/api/src/modules/operations/handlers.ts` e `packages/contracts/src/workforce.ts`: tratan tareas (M11), no asistencia.
- Docs de engenharia e ADR existem; não há código.

## Critérios de aceite para desenvolvimento
1. Teste (M39-A): marcación fuera de turno crea `AttendanceException`, no `TimeEntry` válido.
2. Teste (M39-B): mismo evento de dispositivo enviado dos veces crea un único `TimeEntry` (idempotencia).
3. Teste (M39-C): cálculo de recargos coincide con el pack aprobado por Legal; con pack no aprobado, el export queda bloqueado.
4. Teste (M39-C): export CSV no contiene campo de liquidación ni PILA.
5. Teste (M39-D): geofence no evalúa ubicación si el colaborador no tiene opt-in ni turno activo.
6. Teste (M39-B): dispositivo no mapeado a colaborador (`DeviceStaffMapping`) rechaza la marcación.
7. Teste: ningún endpoint devuelve datos biométricos (plantilla) al cliente.

## Riscos e dependências
1. Cálculo legal sin dictamen (G-RH-TIME-ENGINE): riesgo de promesa de nómina.
2. Biometría sin política de empleador (G-DPA-BIO-STAFF).
3. Geofence y ubicación del colaborador (G-DPA-GEO).
4. Hardware sin OEM certificado (G-HW-OEM).
5. Dependência de M11 y de DPT-05; sin código de base.

## Fuera de escopo nesta fase
- Liquidación de nómina, PILA, nómina certificada, biometría sin política, geofence sin opt-in, conectores Buk/Siigo (M39-E).

## Backlog (IDs `<ID>-<n>`, entregable, épica E0–E6, dependência de gate)
- M39-1: tablas `time_entries`, `attendance_policies`, `attendance_exceptions` con RLS. Épica E5. Depende de G-TENANT.
- M39-2: marcación QR y app Campo (M39-A). Épica E5. Depende de M39-1 y M11-6.
- M39-3: ingesta ZKTeco/Hik idempotente (M39-B). Épica E6. Depende de G-HW-OEM y G-DPA-BIO-STAFF.
- M39-4: motor CST y export CSV (M39-C). Épica E5. Depende de G-RH-TIME-ENGINE y G-RH-PAYROLL-EXPORT.
- M39-5: horas extra y geofence opt-in (M39-D). Épica E5. Depende de G-DPA-GEO.
- M39-6: conectores Buk y Siigo (M39-E). Épica E5. Depende de G-RH-PAYROLL-EXPORT.
- M39-7: revisión de copy y disclaimers con Legal. Épica E0. Depende de G-RH-LABORAL.

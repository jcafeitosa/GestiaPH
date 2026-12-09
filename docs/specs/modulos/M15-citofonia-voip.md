# M15 Citofonía y VoIP: spec técnica
Status: `spec-only` — sin código: no hay rutas, tablas, adaptadores CPaaS, WebRTC ni push VoIP. Búsqueda `citofon|voip|intercom` en `apps/api/src` y `packages/contracts/src` sin resultados de implementación.

Nota de ID: `docs/product/modulo-patrimonio-activos.md` declara `module_id: M15` (línea 129); el catálogo canónico asigna M15 a citofonía (`docs/programa/catalogo-modulos.md:52`) y M23 a patrimonio (línea 60). Esta spec usa M15 = citofonía. La sección "Operación extendida (M15–M17)" del catálogo (línea ~267) repite M15 = patrimonio y se considera legado.

Gates:
- G-MOBILE-STORE: `abierto`, bloquea GA E3/E5 móvil (modo A) (`docs/programa/critico-consolidado.md:56`).
- G-HW-OEM: `en progreso` (modo B, partner videportero) (`critico-consolidado.md:34`).
- G-LEGAL-MKT: `en progreso`, bloquea marketing público; no prometer validez de Ley 675 (`critico-consolidado.md:27`).
- G-DPA-REC: referenciado en `modulo-citofonia-voip.md:77` (grabación), pero no aparece en `critico-consolidado.md` (0 coincidencias): gate sin registro.
- G-TENANT: `en progreso` (`critico-consolidado.md:25`).
- Épica del catálogo: E6 ext. (línea 52). Capa C parcial, prioridad P2.

Fontes:
- [modulo-citofonia-voip.md](../../product/modulo-citofonia-voip.md) (`status: draft`).
- [wireframes-texto-j17-j18-citofonia-documentos.md](../../programa/wireframes-texto-j17-j18-citofonia-documentos.md) (J17 llamada portería–residente).
- [catalogo-modulos.md](../../programa/catalogo-modulos.md) fila M15 (línea 52).

## Escopo
- Dentro: llamada de voz portería → unidad, notificación push "portería le llama", bitácora de intento en timeline M3, modo D (sólo notificación) como fallback, configuración de horarios y tono fuera de horario.
- Fuera: central PBX completa, grabación masiva, citofonía a proveedores sin política, reemplazo de PSTN del conjunto, IA voz sustituta de humano (M19 opcional).
- Público: P-CAM (portería), P-RES (residente), administrador PH, empresa administradora (plantilla multi-conjunto).

## Atores y permisos
- Planeado: portería marca unidad; residente recibe/cuelga/videollamada; administrador configura proveedor y horarios.
- RBAC real: sin rutas de citofonía. Roles disponibles: `porteria`, `staff`, `residente` (`apps/api/src/auth/roles.ts:16-18`).
- Grabación: off por defecto; si se activa requiere consentimiento explícito (producto).

## Capacidades
1. Iniciar llamada portería → unidad (modo A o C). No implementado.
2. Notificar "portería le llama" con push. No implementado.
3. Modo D: notificación "autorice ingreso" sin audio, con respuesta del residente. No implementado.
4. Registrar intento de llamada y resultado (contestada / no contestada) en timeline M3. No implementado.
5. Horarios y tono fuera de horario configurables por copropiedad. No implementado.
6. Apertura remota post-aceptación vía M12 con motivo obligatorio. No implementado (depende M12).
7. Fallback WhatsApp/SMS si no contesta, según política del conjunto (M6, INT-WA). No implementado.
8. Métricas KPI-CT-B01 (contestadas <60 s) y KPI-CT-B02 (apertura tras llamada): metas de producto, sin medición.

## Modelo de dados
- Sin tabla. Entidades previstas: `CallAttempt` (inicio, fin, unidad, `staff_id`), `CallPolicy` (horarios, proveedor). El producto fija retención de metadatos de 12–24 meses configurable (`modulo-citofonia-voip.md`, "Datos y privacidad"); no hay implementación.
- `apps/api/src/db/schema.ts` no contiene entidades de llamada.

## API e contratos
- No implementado. Rutas previstas no existen en `apps/api/src/app.ts`.
- Contratos: no implementado en `packages/contracts/src/`.

## Integraciones e eventos
- M3 (visitante activo), M12 (apertura remota), M6 (fallback), M19 (stub "Portero IA", no sustituye M15 sin G-IA), M11 (caller ID `staff_id` + turno), M34 (audit).
- Proveedor CPaaS / WebRTC: no elegido en repo.

## Estado real no repo (evidência)
- `grep -rn -i "citofon\|voip\|intercom" apps/api/src packages/contracts/src` sin implementación.
- La UI de portería (`apps/web/src/pages/PorteriaPage.tsx`) no tiene discador ni llamada.
- Status del doc: `draft`.

## Critérios de aceite para desenvolvimento
1. Llamada en modo D crea registro de intento y notificación; test verifica que no se genera audio ni grabación.
2. Grabación queda deshabilitada por defecto; test de configuración por defecto.
3. Intento de llamada a unidad de otra copropiedad responde 403 (test G-TENANT).
4. Fuera de horario configurado, el sistema responde con mensaje de tono fuera de horario y no conecta.
5. Metadatos de llamada se exponen sin número telefónico completo del residente.

## Riscos e dependências
1. G-MOBILE-STORE abierto: modo A depende de apps nativas sin binarios.
2. Modo B depende de G-HW-OEM y de partner videportero.
3. Modo C implica costo por minuto; sin definición de CFO en repo.
4. Gate G-DPA-REC no registrado en la tabla canónica: grabación sin gate formal.
5. Conflicto de ID M15 (patrimonio legado) puede llevar a asignar tickets a módulo equivocado.

## Fora de escopo nesta fase
- PBX del conjunto y reemplazo de línea PSTN.
- Grabación masiva y IA de voz sustituta.
- Copy de marketing con afirmaciones legales (G-LEGAL-MKT).

## Backlog (IDs `<ID>-<n>`)
- M15-1: modo D (notificación sin audio) y registro de intento en timeline M3 (E6 ext.; depende M3-2, M6).
- M15-2: política de horarios y tono fuera de horario (E6 ext.; depende M15-1).
- M15-3: selección de proveedor CPaaS y costo por minuto aprobado por CFO (E6 ext.; depende decisión CFO).
- M15-4: modo A WebRTC en App Residente (E6 ext.; depende G-MOBILE-STORE).
- M15-5: apertura remota post-llamada (E6 ext.; depende M12-6).
- M15-6: registrar G-DPA-REC en `critico-consolidado.md` antes de habilitar grabación (dependencia de gate).

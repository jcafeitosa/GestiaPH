# M20 Medios indoor: spec técnica
Status: `spec-only` — sin código: no hay pantallas, listas de reproducción, player ni CMS. Búsqueda `indoor|signage|cartel|playlist|player` en `apps/api/src`, `packages/contracts/src` y `apps/web/src` sin implementación. Sólo existe el reporte de salud previsto en MQTT (`docs/engineering/integracion-hardware-acceso.md`, tópico `indoor/{player_id}/health`, ver M12).

Gates:
- G-MEDIA: `abierto`, bloquea GA M20 y la venta «ingresos por pantallas» (`docs/programa/critico-consolidado.md:42`; tabla de estado 2026-12-09). Requiere piloto de 2 semanas de playlist editorial, anexo de hardware con prohibición de RTB, consejo informado y límite v1 de 1 slot por 10 piezas.
- G-ADS: `abierto`, bloquea GA M29–M30 y cualquier slot patrocinado (capa C) (`critico-consolidado.md:68`).
- G-LEGAL-MKT: `en progreso` (`critico-consolidado.md:27`); copy público no aprobado.
- G-HW-OEM: `en progreso` para hardware partner (capa B) (`critico-consolidado.md:34`).

Fontes:
- [modulo-medios-indoor.md](../../product/modulo-medios-indoor.md) (prohibición programática, capas A/B/C, es-CO).
- [catalogo-modulos.md](../../programa/catalogo-modulos.md) fila M20 (línea 57): P2 (1 pantalla demo), E2 ext. y E6 ext., UX-D9.
- [modulo-plataforma-publicidad-ads.md](../../product/modulo-plataforma-publicidad-ads.md) (G-ADS).

## Escopo
- Dentro: inventario de pantallas, listas de reproducción whitelist (avisos del conjunto, normativa, piezas cargadas por admin o campañas gestionadas), programación por horario de emisión, aprobación directa o por consejo, reproductor con heartbeat, widgets de datos sin PII.
- Fuera de v1: SSP/DSP, RTB/OpenRTB, píxeles de remarketing, red programática (sólo con acta CEO + G-MEDIA + G-ADS + opinión legal).
- Público: administrador PH, consejo (aprobación de contenido sensible), director de empresa administradora (portfolio, sólo lectura), soporte GestiaPH.
- Capa de negocio: B (hardware partner + playlist editorial); capa C (slots directos, máx. 1 cada 10 piezas editoriales en v1); capa A (demo sandbox sin hardware).

## Atores y permisos
- Administrador PH: CRUD de pantallas, listas, contenido y programación (planeado).
- Consejo (rol configurable): aprobar contenido sensible; sólo lectura operativa (planeado).
- Director de administradora: vista portfolio de pantallas offline (planeado).
- Soporte: diagnóstico remoto sin editar contenido sin ticket (planeado).
- RBAC real: no implementado. El rol `admin_ph` existe (`apps/api/src/auth/roles.ts:9`) pero no hay ruta de pantallas.

## Capacidades
1. Registrar pantalla (ubicación, zona, estado). No implementado.
2. Crear lista de reproducción con tipos Aviso, Plantilla, Imagen/PDF, Video, Widget datos (sin PII). No implementado.
3. Publicar aviso desde M6 con checkbox «Mostrar en cartelería». No implementado.
4. Programar por horario de emisión. No implementado.
5. Flujo de aprobación: directo (≤ 60 s objetivo de propagación) o consejo (borrador → pendiente → aprobado/rechazado con comentario). No implementado.
6. Reproductor con manifiesto, heartbeat y comando «refrescar manifiesto» vía M12. No implementado.
7. Apagado lógico remoto. No implementado.
8. Bloqueo de cualquier conexión a SSP/DSP/RTB (regla de producto). Sin código que la imponga; debe ser test de configuración.

## Modelo de dados
- Sin tabla. Entidades previstas: `Screen`, `Playlist`, `Slide`, `Schedule`, `ApprovalRequest`, `PlayerHeartbeat`.
- `apps/api/src/db/schema.ts` no define ninguna de ellas.

## API e contratos
- No implementado. Ninguna ruta de pantallas en `apps/api/src/app.ts`.
- Contratos: no implementado en `packages/contracts/src/`.
- Copy es-CO de producto (`modulo-medios-indoor.md`, sección "Copy seguro"): propuesta. `docs/product/copy-marketing-interino-es-co.md` está vencido y no se usa como fuente aprobada.

## Integraciones e eventos
- M6 (avisos sincronizados), M12 (MQTT health, comando refrescar, apagado lógico), M7 y M8 (widgets sin PII), M2 (roles y feature flag por plan).
- Ninguna implementada.

## Estado real no repo (evidência)
- Sin código de pantallas, listas, player ni CMS.
- Estado del doc: sin estado declarado en la cabecera; tratar como borrador de producto.
- Catálogo: prioridad P2 con "1 pantalla demo" (`catalogo-modulos.md:57`).

## Critérios de aceite para desenvolvimento
1. Test de configuración: ninguna pantalla puede asociarse a red programática; cualquier intento responde 403 sin acta registrada.
2. Lista de reproducción acepta sólo fuentes de la whitelist; pieza fuera de whitelist se rechaza.
3. Widget de datos no expone nombre, unidad ni documento (test de contenido).
4. Límite v1: un slot patrocinado por cada 10 piezas editoriales; la pieza 11 con slot es rechazada (test).
5. Aprobación por consejo: pieza en "pendiente" no se publica al reproductor hasta aprobación (test de estado).
6. Pantalla sin heartbeat durante la ventana configurada aparece como offline en portfolio (test).

## Riscos e dependências
1. G-MEDIA abierto: venta de ingresos por pantallas bloqueada hasta gate y piloto.
2. Riesgo de imagen por "sin subastas de anuncios": texto contractual propuesto, no aprobado (G-MEDIA, revisión legal pendiente).
3. Hardware partner (capa B) depende de G-HW-OEM y de matriz de firmware.
4. Dependencia de G-ADS para slots patrocinados.
5. El reproductor requiere canal MQTT con ACL (M12-3).

## Fora de escopo nesta fase
- Red programática, RTB, remarketing.
- Venta de publicidad masiva de terceros.
- Player nativo en tienda (G-MOBILE-STORE).

## Backlog (IDs `<ID>-<n>`)
- M20-1: capa A, demo de playlist en sandbox sin hardware (E2 ext.; depende G-MEDIA para publicidad, no para demo).
- M20-2: modelo `screens`, `playlists`, `slides`, `schedules` con RLS (E2 ext.; depende G-TENANT).
- M20-3: aprobación directa y por consejo (E6 ext.; depende M2, M6).
- M20-4: player con heartbeat y manifiesto vía MQTT (E2 ext.; depende M12-3).
- M20-5: whitelist y test de bloqueo programático (E2 ext.; depende G-MEDIA).
- M20-6: capa C slots patrocinados (E6 ext.; depende G-MEDIA, G-ADS, acta CEO).

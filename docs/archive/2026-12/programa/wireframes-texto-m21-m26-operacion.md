---
title: Wireframes textuales — M21–M26 operación (es-CO)
status: accepted
locale_producto: es-CO
owner_decision: CEO 2026-12-08
modules: M21, M22, M23, M24, M25, M26
gates: G-LEGAL-OPS, G-MEDIA
profiles: P-ADM, P-COP, P-AUTO, P-CON, P-RES, P-CAM
shells: DB-A, DB-B, DB-C, DB-E, DB-F
---

# Wireframes en texto — operación ampliada (sin Figma)

Pantallas mínimas para **M21–M26**. **UI es-CO**; código inglés. Sin `apps/` hasta gate item 4.

Especificaciones: [M21 seguridad](../../../product/modulo-seguridad-conjunto.md) · [M22 jurídico](../../../product/modulo-gestion-juridica.md) · [M23 patrimonio](../../../product/modulo-patrimonio-activos.md) · [M24 proveedores](../../../product/modulo-proveedores-contratos.md) · [M25 convivencia](../../../product/modulo-convivencia-sanciones.md) · [M26 seguros](../../../product/modulo-seguros-riesgos.md).

---

## M21 — Seguridad del conjunto

### W-S21-1 — Web DB-B — Panel seguridad

- Header: copropiedad activa; breadcrumb **Operación › Seguridad**.
- KPI chips: incidentes abiertos, rondas pendientes hoy, alertas CCTV (7 días).
- Tabs: **Bitácora** | **Incidentes** | **Rondas** | **CCTV** | **Planes emergencia**.
- CTA primario: **Registrar novedad**.

### W-S21-2 — Web DB-B — Lista incidentes

- Filtros: estado, severidad, fecha, zona, responsable.
- Tabla: radicado, tipo, severidad, estado, responsable, SLA interno, origen (manual / M3 / M12).
- Fila: CTA **Abrir** → detalle.
- Bulk (rol coordinador): asignar responsable.

### W-S21-3 — Web DB-B — Detalle incidente

- Bloques: resumen, cronología inmutable, personas, evidencias (fotos), vínculos PQRS M5 · orden M11 · expediente M22 · siniestro M26.
- Acciones: cambiar estado (dropdown es-CO), **Exportar PDF consejo**, **Exportar paquete aseguradora** (sin interpretar cobertura).
- Disclaimer: «GestiaPH documenta; no sustituye autoridad ni central de alarmas».

### W-S21-4 — App DB-F — Bitácora rápida (portería)

- Formulario corto: tipo (novedad / incidente / entrega turno), lugar (selector zona), descripción, foto opcional.
- CTA **Guardar**; offline queue con sync.
- Enlace **Visitante sospechoso** → prellenar M3.

### W-S21-5 — App DB-F — Botón pánico

- Pantalla dedicada (PIN staff): botón grande **Alerta emergencia**.
- Confirmación 3 s con cancelar; dispara push coordinador + incidente automático severidad alta.
- Texto anti-abuso: registro auditado; «No garantiza despacho policial».

### W-S21-6 — App DB-F — Ronda activa

- Ruta asignada; lista checkpoints (QR/NFC o manual «Llegué»).
- Mapa/lista zonas; timer ronda; CTA **Reportar novedad en punto**.
- Cierre: resumen incumplimientos → alerta supervisor.

### W-S21-7 — Web DB-A — Portfolio incidentes críticos (P-ADM)

- Tabla agregada N copropiedades (solo metadatos permitidos por RLS): conjunto, abiertos críticos, ageing.
- CTA fila: **Ir a conjunto** (switch `coproperty_id`).

### W-S21-8 — App DB-E — Reporte residente (opcional)

- Entrada **Seguridad** en menú (si conjunto habilita): tipo novedad, descripción, foto.
- Enrutamiento config: PQRS M5 vs incidente M21; confirmación radicado.

---

## M22 — Gestión jurídica

### W-J22-1 — Web DB-B — Expedientes (lista)

- Filtros: tipo, estado, abogado externo, rango fechas.
- Tabla: radicado interno, tipo, parte, cuantía estimada, próximo hito, criticidad.
- CTA **Nuevo expediente**.

### W-J22-2 — Web DB-B — Expediente detalle

- Tabs: **Resumen** | **Documentos** | **Plazos** | **Relacionados** | **Auditoría**.
- Relacionados: PQRS M5, comparendo M25, contrato M24, acta M10.
- CTA **Escalar desde PQRS** (si permiso); **Generar paquete probatorio** (ZIP + disclaimer).

### W-J22-3 — Web DB-B — Calendario plazos

- Vista mes/semana; hitos color por vencimiento.
- Tooltip: «Verificar con asesor jurídico» en cada alerta.
- CTA evento: abrir expediente.

### W-J22-4 — Web DB-B — Contratos legales (lista)

- Filtro vigencia (vence en 90/60/30); tipo contrato.
- Fila: proveedor M24, vigencia, alertas, enlace expediente si disputa.
- CTA **Adjuntar anexo** · **Renovar** (tarea interna).

### W-J22-5 — Web DB-D — Consejo lectura expediente crítico

- Solo lectura + comentario aprobación sensibles (fase 2).
- Sin cartera ni datos residentes innecesarios.

### W-J22-6 — Invitado abogado externo

- Magic link; scope un expediente; subir documento, comentario.
- Banner: «Acceso temporal auditado».

### W-J22-7 — Web DB-A — Portfolio expedientes (director)

- Heatmap conjuntos con expedientes abiertos tipo cobro / litigio.
- Drill-down a DB-B con contexto copropiedad.

---

## M23 — Patrimonio y activos

### W-P23-1 — Web DB-B — Inventario activos

- Filtros: categoría, torre/zona, estado operativo.
- Tabla: código, nombre, ubicación, estado, próximo mantenimiento, proveedor M24.
- CTA **Nuevo activo** · **Imprimir etiquetas QR**.

### W-P23-2 — Web DB-B — Ficha activo

- Campos: adquisición, garantía, vida útil, valor; documentos (manual, contrato).
- Sub-tabs: **Historial servicio** (M11) · **Sensores M12** · **Pólizas M26**.
- CTA **Crear orden preventiva** · **Sugerir alta contable** → M13 (flag, no auto-post).

### W-P23-3 — Web DB-C — Depreciación sugerida (contador)

- Lista activos con flag «Registrar en libro»; vista PUC sugerida.
- Acción: **Aprobar asiento** / rechazar con motivo (gate G-FISC).

### W-P23-4 — App DB-F — Escanear QR activo

- Cámara → ficha resumida + **Abrir orden** + **Registrar novedad** (enlace M21).

### W-P23-5 — Web DB-D — Reporte patrimonial consejo

- Valor agregado, activos fuera de servicio, riesgos (cruce M26 matriz).

---

## M24 — Proveedores

### W-V24-1 — Web DB-B — Directorio proveedores

- Filtros: categoría, estado (activo/suspendido/bloqueado).
- Tabla: NIT, razón social, categoría, rating agregado, póliza M26 vigente sí/no.
- CTA **Nuevo proveedor**.

### W-V24-2 — Web DB-B — Ficha proveedor

- Tabs: **Datos** | **Contratos** | **Órdenes** | **Facturas** | **Evaluaciones** | **Vitrine M27**.
- Documentos: RUT, cámara, certificados; estado suspensión auditado.
- Bloque M27: toggle **Solicitar opt-in vitrine** (ver wireframes M27).

### W-V24-3 — Web DB-B — Nueva orden de servicio

- Proveedor, monto, descripción, activo M23 opcional, aprobación por umbral (admin vs consejo).
- Estado: borrador → enviada → recibida → cerrada.

### W-V24-4 — Web DB-B / DB-C — Factura proveedor entrante

- Adjunto PDF; estado *Borrador causación · Enviado a contador · Pagado*.
- CTA contador: **Enviar a M13** (sin duplicar libro).

### W-V24-5 — Web DB-B — Evaluación post-servicio

- Modal 1–5 + comentario; visible en renovación contrato.

### W-V24-6 — App DB-F — Proveedor autorizado en portería

- Badge visitante tipo **Proveedor** M3; ventana horaria; enlace orden abierta.

---

## M25 — Convivencia y sanciones

### W-CV25-1 — Web DB-B — Manual de convivencia

- Editor versionado (solo roles autorizados); vista previa residente.
- Historial versiones vinculado acta M10 aprobatoria.
- CTA **Publicar versión** (workflow aprobación).

### W-CV25-2 — App DB-E — Manual residente

- Secciones navegables (ruido, mascotas, zonas, mudanzas M18).
- Banner versión vigente y fecha acta.

### W-CV25-3 — Web DB-B — Comparendos (lista)

- Estados flujo: reporte → notificación → descargos → decisión → sanción → cierre.
- Filtros: unidad, tipo infracción, estado.

### W-CV25-4 — Web DB-B — Detalle comparendo

- Timeline; adjuntos; descargos residente (portal/app).
- Decisión consejo: tipo sanción (amonestación / multa / restricción).
- Multa a cartera M8: sub-flujo **Requiere aprobación** + acta; no automático.

### W-CV25-5 — App DB-E — Notificación comparendo

- Push + detalle; CTA **Presentar descargos** (texto + adjuntos); plazo configurable.
- Disclaimer sin «plazo legal» fijo.

### W-CV25-6 — Web DB-B — Métricas convivencia

- Gráficos tipos incidente; export insumo asamblea M10.

---

## M26 — Seguros y riesgos

### W-R26-1 — Web DB-B — Pólizas (lista)

- Filtro vencimiento 90/60/30; aseguradora; cobertura.
- Tabla: número, vigencia, prima, activos M23 vinculados.
- CTA **Nueva póliza**.

### W-R26-2 — Web DB-B — Ficha póliza

- Cobertura resumida, deducible, documentos PDF; alertas renovación.
- CTA **Iniciar siniestro** · **Tarea renovación** → M11.

### W-R26-3 — Web DB-B — Siniestro detalle

- Origen incidente M21; estados con aseguradora; adjuntos reclamación/peritaje.
- CTA **Exportar a contador** M13 (indemnización); enlace M22 si disputa.
- Disclaimer G-LEGAL-OPS: no interpretar exclusiones en UI.

### W-R26-4 — Web DB-B — Matriz de riesgos

- Grid probabilidad × impacto; planes mitigación; fecha última revisión consejo.

### W-R26-5 — Web DB-A — Vencimientos pólizas portfolio

- Lista agregada conjuntos con pólizas por vencer; drill-down DB-B.

### W-R26-6 — Web DB-C — Primas y provisiones

- Vista contador: primas causadas sugeridas M13; sin asiento automático sin aprobación.

---

## Convenciones transversales (M21–M26)

| Elemento | Regla |
| --- | --- |
| Legal / seguros | Copy configurable; disclaimers «verificar con asesor» (G-LEGAL-OPS) |
| PII | Sanciones y expedientes: notificación solo al afectado; sin nombre en comunicados masivos M6 |
| Medios | Clips CCTV / evidencia: retención según política conjunto + Habeas Data (G-MEDIA) |
| Contabilidad | Sugerencias M13 siempre con aprobación contador (G-FISC) |
| Campo vs web | DB-F para bitácora, pánico, rondas, QR activo; DB-B operación completa |
| Portfolio | DB-A agrega solo KPIs permitidos; sin filtrar PII cross-tenant |

## Matriz pantalla ↔ módulo

| ID | Módulo | Superficie principal |
| --- | --- | --- |
| W-S21-1–3, W-S21-7 | M21 | Web DB-B, DB-A |
| W-S21-4–6 | M21 | App DB-F |
| W-S21-8 | M21 | App DB-E |
| W-J22-1–4 | M22 | Web DB-B |
| W-J22-5 | M22 | Web DB-D |
| W-J22-6 | M22 | Invitado |
| W-J22-7 | M22 | Web DB-A |
| W-P23-1–2, W-P23-5 | M23 | Web DB-B, DB-D |
| W-P23-3 | M23 | Web DB-C |
| W-P23-4 | M23 | App DB-F |
| W-V24-1–5 | M24 | Web DB-B, DB-C |
| W-V24-6 | M24 | App DB-F |
| W-CV25-1, W-CV25-3–4, W-CV25-6 | M25 | Web DB-B |
| W-CV25-2, W-CV25-5 | M25 | App DB-E |
| W-R26-1–4 | M26 | Web DB-B |
| W-R26-5 | M26 | Web DB-A |
| W-R26-6 | M26 | Web DB-C |

## Referencias

- [Catálogo M1–M31](catalogo-modulos.md) · [Modelo dashboards](modelo-clientes-dashboards-integrados.md)
- [Wireframes M27–M30](wireframes-texto-m27-m30-marketplace.md) · [Wireframes M31](wireframes-texto-m31-traspaso-administradora.md)
- [Departamentos por perfil](../../../product/modelo-departamentos-perfil-cliente.md)
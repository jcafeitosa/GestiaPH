# M11 Mantenimiento (tablero de tareas y órdenes de trabajo): spec técnica

Status: `fixture` (evidência) · Preparação: `bloqueado` (G-TENANT para E5; G-OPS e G-HW-OEM para MQTT/GA) · Jurisdição: CO (fase atual) · Épica: E5 · Catálogo: [catalogo-modulos.md](../../programa/catalogo-modulos.md) (fila `M11`, App Campo / PWA Campo, UX-D6)

Convenção: "fixture" = rota e persistência existem só em memória (`apps/api/src/modules/domain/dev-fixtures.ts`). Tabelas, rotas `POST`, eventos e regras marcadas como **planejado** não existem no código. Valores sem fonte citada aparecem como `[PENDENTE-ASESOR]` ou D-n/Q-n.

---

## 1. Escopo

**Entra (existe em fixture):**
- Listar tareas de mantenimiento del conjunto (`GET /v1/workforce/tasks`).
- Actualizar estado de una tarea (`PATCH /v1/workforce/tasks/:id`).
- Roteamiento de PQRS de mantenimiento a M11 (`routed_to = "M11"`), sin crear tarea (ver D-3).

**Entra (planejado, depende de D-1 y D-2):**
- Órdenes de trabajo (OT) con `asset_id` nullable, proveedor y contrato opcionales.
- Historial de actividad (`task_activity`) de cada cambio de estado.
- Tarea generada desde PQRS de manutenimiento (`source_type = pqrs`).

**No entra:** MQTT/hardware de portería y cerraduras (M12, G-HW-OEM); App Campo nativa (ver [modulo-apps-moviles-nativas.md](../../product/modulo-apps-moviles-nativas.md)); costo, compras y facturas (M24/M16); patrimonio (M15 o M23, ver D-4); cita de calendario preventivo (M7 bloqueo por OT, ver [submodulo-enrutamiento-novedades-m5-m21-m11.md](../../product/submodulo-enrutamiento-novedades-m5-m21-m11.md)).

Fuente de alcance: [modulo-personal-colaboradores.md](../../product/modulo-personal-colaboradores.md) (WorkTask, TaskActivity, fases P1–P2) y [submodulo-enrutamiento-novedades-m5-m21-m11.md](../../product/submodulo-enrutamiento-novedades-m5-m21-m11.md) (origen PQRS → M11; kanban).

---

## 2. Bloqueos

| ID | Bloqueo | Efecto en M11 | Fuente | Estado |
|----|---------|---------------|--------|--------|
| G-TENANT | RLS real por `coproperty_id` aún no verificado en tablas de dominio | Bloquea GA de E5 (staff y mantenimiento) | [critico-consolidado.md](../../programa/critico-consolidado.md) (`:25`, `:153`); [debate-critic.md](../../programa/debates/debate-critic.md) (`:329`, E5 "GO condicionado G-TENANT") | en progreso |
| G-OPS | Reglas de operación (debounce MQTT, SLA de emergencia) | Bloquea rutas MQTT → OT y SLA | [critico-consolidado.md](../../programa/critico-consolidado.md) (`:33`, `:88`, `:186` R48) | en progreso |
| G-HW-OEM | Integración de hardware (eventos MQTT de sensores/equipos) | Bloquea origen `mqtt` en GA | [critico-consolidado.md](../../programa/critico-consolidado.md) (`:34`, `:89`) | abierto |
| D-1 a D-8 | Decisiones de producto y operación (sección 11) | Bloquean modelo de estados, OT y PQRS → tarea | Sección 11 | pendente CEO / asesor |

---

## 3. Atores y permisos

Matriz según código actual (`apps/api/src/modules/operations/handlers.ts:216-278`) y planeado.

| Actor (rol en `apps/api/src/auth/roles.ts:6-20`) | Listar tareas | Cambiar estado | Crear PQRS | Crear OT (planeado) | Fuente |
|---|---|---|---|---|---|
| `admin_ph` | Sí | Sí | Sí | Sí (planeado) | handlers.ts:216-278 |
| `staff` | Sí | Sí | No | Sí (planeado, D-1) | handlers.ts:216-278 |
| `porteria` | Sí (solo lectura) | No | No | No | handlers.ts:216-228 |
| `residente` / `copropietario` | No | No | Sí | No | handlers.ts:46-108 |
| `accountant`, `presidente_consejo`, `consejero`, `tesorero_consejo`, `secretario_consejo`, `revisor_fiscal` | No | No | No | No | Sin acceso por omisión en handlers (no hay regla explícita; [INFERENCE]) |
| Proveedor / vendor (`employment: vendor`) | No | No | No | Planeado, D-8 | [modulo-personal-colaboradores.md](../../product/modulo-personal-colaboradores.md) (`:47`, `:52-53`) |

---
title: Wireframes texto — Centro jurídico y cobranza
status: accepted
locale_producto: es-CO
routes: /director/centro-juridico, /admin/centro-juridico
---

# Wireframes texto — DB-A / DB-B

## 1. DB-B `/admin/centro-juridico` — home

```
+------------------------------------------------------------------+
| Copropiedad activa: Torres del Parque    [Centro jurídico ▼]     |
| Badge: Asesoría: Administradora ABC · Cobranza: Copropiedad      |
+------------------------------------------------------------------+
| [ Asesoría jurídica ]  [ Cobranza ]                              |
+------------------------------------------------------------------+
| KPI row: Consultas abiertas 3 | SLA vencido 1 | Mora >30d 12 uds |
+------------------------------------------------------------------+
| W-B10a Paquete asesoría: 4/10 horas (vence 2026-03-01)           |
| [ Nueva consulta jurídica ]                                      |
+------------------------------------------------------------------+
| Tabla consultas recientes (radicado, tema, estado, responsable)  |
+------------------------------------------------------------------+
| Footer disclaimer asesoría (AJ copy legal)                       |
+------------------------------------------------------------------+
```

## 2. DB-B — pestaña Cobranza

```
+------------------------------------------------------------------+
| Embudo: [Al día 142] [Mora 28] [Prejurídico 7] [Judicial 2]      |
+------------------------------------------------------------------+
| Filtros: torre, etapa, solo acuerdos incumplidos                 |
| Tabla: Unidad | Saldo | Días mora | Etapa | Último contacto | ... |
| Acciones fila: [Acuerdo] [Notificar] [Expediente judicial]       |
+------------------------------------------------------------------+
| Panel lateral: plantilla comunicación mora (preview es-CO)       |
+------------------------------------------------------------------+
```

## 3. DB-A `/director/centro-juridico` — Modo A

```
+------------------------------------------------------------------+
| Portfolio · Administradora ABC — Centro jurídico                 |
+------------------------------------------------------------------+
| [ Asesoría jurídica ]  [ Cobranza ]  [ Contratos servicio ]     |
+------------------------------------------------------------------+
| W-A7a: 18/22 conjuntos con servicio activo · 4 pendiente firma   |
| W-A7c: Mora portfolio $ 1.2B · Recaudo cobranza mes 8.2 %        |
| W-A7d: Honorarios facturados mes $ 45M                           |
+------------------------------------------------------------------+
| Tabla por sede: mora %, consultas SLA, expedientes judiciales    |
| Clic fila → drill-down /admin/centro-juridico?coproperty_id=     |
+------------------------------------------------------------------+
```

## 4. Configuración L1 — Contrato servicio a conjunto

```
+------------------------------------------------------------------+
| Conjunto: Edificio X — Servicios jurídicos                      |
| [x] Asesoría jurídica  [x] Cobranza                             |
| Modelo precio: [ Paquete mensual + fee por caso ▼ ]             |
| Fee mensual COP: [ 850000 ]  Fee caso: [ 120000 ]              |
| Estado: Pendiente aceptación admin PH del conjunto               |
| [ Enviar para aceptación ]  Historial aceptaciones             |
+------------------------------------------------------------------+
```

## 5. Modo B (conjunto directo)

- Sin tab «Contratos servicio» en DB-A.
- DB-B igual pestañas; badge «Proveedor: Copropiedad».
- Menú «Invitar abogado externo» en Asesoría.
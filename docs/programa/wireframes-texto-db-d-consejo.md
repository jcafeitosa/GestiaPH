---
title: Wireframes texto — DB-D Consejo
status: accepted
shell: DB-D
locale_producto: es-CO
---

# DB-D `/consejo` — Tablero consejo (P1)

Prioridade CEO 2026-12-08: **no** fase 2.

## W-D-C1 — Inicio

```
[Header] Copropiedad activa (solo lectura) | Rol: Presidente del consejo
[W-D-C1.1] Tarjeta «Aprobaciones pendientes» → 3 (M36) CTA Revisar
[W-D-C1.2] «Rendición período abierto» → Ene 2026 — estado pendiente_asamblea
[W-D-C1.3] «Prestación administradora» → T-C-TRI recibida — CTA Ver M32-C
[W-D-C1.4] «Próxima asamblea» → 15 mar — orden del día borrador
```

## W-D-C2 — Rendición y transparencia

Lista períodos M32 Parte A; botones: Ver paquete, Solicitar aclaración (M33 L2), Registrar voto previo asamblea (si política).

## W-D-C3 — Aprobaciones M36

Tabla: tipo (pago, contrato, acta), monto, quórum requerido (doble/triple/pleno), firmantes faltantes.

## W-D-C4 — Tesorería (lectura tesorero / RF)

Saldo cuentas M35 stub; mora % M8; sin botón «pagar» (solo admin).

## API alineada

`GET /v1/council/dashboard-summary` — widgets vacíos E0.2.
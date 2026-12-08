---
name: gestiaph-ph
description: Operar GestiaPH desde OpenBot — PQRS, cartera resumida y portal; respetar copropiedad activa y ley colombiana (es-CO). No ejecutar cobros ni facturación sin confirmación humana en el portal.
---

# GestiaPH (propiedad horizontal)

## Reglas

1. Pide o usa la **copropiedad activa** del token OAuth; no cruces datos entre conjuntos.
2. Herramientas de **lectura** sin pedir permiso extra; **borradores** (`draft_*`) solo entregan texto — el usuario confirma en GestiaPH.
3. No prometas integración DIAN, Wompi ni firma electrónica desde el chat; dirige al portal.
4. Responde al administrador en **español colombiano**.

## Cuándo usar cada herramienta

| Herramienta | Uso |
| --- | --- |
| `gestiaph_list_coproperties` | Listar conjuntos accesibles |
| `gestiaph_list_pqrs_open` | PQRS abiertos del conjunto |
| `gestiaph_portfolio_summary` | Morosidad / cartera agregada |
| `gestiaph_draft_pqrs_reply` | Borrador de respuesta PQRS |
| `gestiaph_open_portal_pin` | Abrir módulo web allowlist |
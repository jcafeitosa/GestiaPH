---
title: Checklist demo — GAP-C10 (OCR, Golden Pass, HW)
status: accepted
locale: pt-BR
parent: auditoria-recompetencia-2026-12-08.md
---

# GAP-C10 — Validación login (fintech / hardware copy)

Capacidades citadas en research antigo o landings; **PROF** hasta marcar **D** en [matriz-demo-profundidade-vendors.md](matriz-demo-profundidade-vendors.md).

## Copropio (#16) — OCR facturas

| # | Pregunta / acción | GestiaPH si «sí» | Registro |
| --- | --- | --- | --- |
| 1 | ¿OCR en app residente al subir factura de proveedor? | **U47** ingestión docs; M24 contratos | |
| 2 | ¿Campos extraídos (NIT, CUFE, total) o solo imagen? | M13 recepción FE [dian-radian](../engineering/dian-radian-recepcion-fe.md) | |
| 3 | ¿Aprobación admin antes de contabilizar? | Workflow M13 + M34 | |
| 4 | Precisión y idioma es-CO en piloto | No prometer OCR GA sin spike | |

**Prioridad demo:** P2 (junto Homyco / SMB).

## iHabitar (#12) — Golden Pass / paywall residente

| # | Pregunta / acción | GestiaPH | Registro |
| --- | --- | --- | --- |
| 1 | ¿Residente paga suscripción propia (**Golden Pass**) vs B2B conjunto? | **D10** app incluida en plan administradora | |
| 2 | ¿Qué módulos quedan fuera del free tier? | Mapear vs Capa A/B/C [posicionamento-soma](posicionamento-soma-competidores.md) | |
| 3 | Citofonía / comunicados: ¿límite por plan? | M15 + M6 | |
| 4 | Modelo multi-app Residente/Staff/Contable: ¿SSO único? | Better Auth + roles ADR-001 | |

**Prioridad demo:** P2.

## Propiedata / Conjunto Cerrado — citofonía y HW (bonus P1)

| Vendor | Eje | Pregunta |
| --- | --- | --- |
| Propiedata #9 | P | ¿Citofonía en producto o solo cartera/IA? |
| Conjunto Cerrado #4 | H | ¿Integración **Hikvision** nativa o partner? |

## Cierre GAP-C10 doc

| Estado | Criterio |
| --- | --- |
| **Abierto PROF** | Ningún ítem arriba con **D** en matriz |
| **Cerrado doc** | Al menos Copropio OCR + iHabitar Golden Pass con nota en [plantilla-registro-demo-vendor.md](plantilla-registro-demo-vendor.md) |

Moat GestiaPH: **multi-OEM MQTT** (M12) + sin paywall residente B2B (**D10**).
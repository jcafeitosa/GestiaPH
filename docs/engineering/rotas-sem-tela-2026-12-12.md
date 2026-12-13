---
status: accepted
owner: frente C (System Designer)
atualizado_em: 2026-12-12
---

# Rotas com backend pronto sem tela (inventário frente C, 2026-12-12)

Método: paths de `docs/api/openapi.json` (196 paths na main `eb0b14fd`)
cruzados com chamadas literais em `apps/web/src` (sem testes). Shells de
plataforma observabilidad/marketplace/sistema seguem sem backend
equivalente (B1.2) e não entram nesta lista.

## Backend pronto, sem tela (fila de UI)

| Rota(s) | Módulo | Estado | Próxima fatia |
|---|---|---|---|
| `/v1/move-requests*`, `/v1/move-policy` | M18 mudanzas | **tela nesta entrega** (`/mudanzas`) + `GET /v1/move-requests/units` | QR/check-in portería (M18-2) |
| `/v1/fraud/holds*`, `/v1/fraud/assessments` | M53 anti-fraude | **tela entregue** (`/consejo/retenciones`, frente C): lista com avaliação, release com voto do consejo e reject com motivo | seed de holds (lote 12.1, `seed/index.ts` com donos #729/#760) e enforcement ligado |
| `/v1/communications/announcements` GET/POST | M6 comunicaciones | **tela entregue** (`/comunicaciones`, frente C): leitura de todos os membros, publicação admin/presidente, crisis só admin com justificativa, audiência conjunto/torre/unidad | entrega por canal (M74) e recibo de leitura; conversa segue no SAC (D21) |
| `/v1/push/subscriptions`, `/v1/push/vapid-public-key` | M74 notificaciones | sem opt-in na web | opt-in push no app (D19: leitura QR/NFC só app) |
| `/v1/access/doors/{id}/unlock` | M3 portería | sem tela (ação física) | só com hardware/checkpoint, nunca web solta |
| `/v1/seguridad/video/pairing/claim` | M21 seguridad | sem tela | pareamento CCTV com G-HW |
| `/v1/payments/wompi/*`, `/v1/webhooks/wompi` | M9 pagos | webhook/assinatura, sem tela por desenho | tela de pago é do fluxo de cartera (D20) |

## Não é tela (por desenho)

`.well-known/*`, `/health`, `/v1/agents/*`, `/v1/integrations/openbot/*`,
`/v1/edge/announce*`, `/v1/internal/*`, `/v1/livekit/webhook`,
`/v1/tenant/ping`: máquina-a-máquina, agente ou infraestrutura.

## Regra

Tela nova nasce com dono frente C, matriz da spec, testes, seed es-CO
existente ou no mesmo PR e docs no mesmo PR. Um dono por arquivo vs
frentes A/B; migration só no turno da fila viva.

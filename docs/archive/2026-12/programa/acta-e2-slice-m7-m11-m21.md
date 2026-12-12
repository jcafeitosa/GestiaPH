---
title: Acta — slice E2 M7/M11/M21 + enrutamiento novedades
status: accepted
locale: pt-BR
decision_date: 2026-12-08
owner: CEO
---

# Decisão

Fechar lacuna da análise **reservas / taskboard / problemas / segurança** com:

1. Doc canónico [submodulo-enrutamiento-novedades-m5-m21-m11.md](../../../product/submodulo-enrutamiento-novedades-m5-m21-m11.md)
2. API fixtures + rotas E2 (M7, M11, M21, PQRS tipificado)
3. UI es-CO mínima (`/admin/reservas`, `/admin/tareas`, `/porteria` incidentes)

## Fora deste slice

- Kanban drag-drop, calendário visual, MQTT → OT automático
- Persistência PostgreSQL / App Campo nativa
- Gates G-HW-OEM, G-LEGAL-PQRS dictamen humano

## Verificación

`npm run test:api`, `npm run test:contracts`, `npm run build:web`.
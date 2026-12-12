---
title: RADIUS / Wi-Fi NAS — operación
status: accepted
locale_engineering: es
---

# RADIUS / Wi-Fi NAS — estado real: ✅ real

## Evidencia en código

- Handlers y credenciales de eventos: `apps/api/src/modules/wifi/`.
- Contrato compartido: `packages/contracts/src/wifi-nas.ts`.
- Servicio `radius` en el compose de despliegue.

## Variables

Secreto del NAS vía `RADIUS_NAS_SECRET_KEY` (ver módulo wifi). Cada NAS se
autentica con su secreto; un secreto filtrado se rota por NAS, no global.

## Nota de frontera

Esto es Wi-Fi/RADIUS. **MQTT/IoT no está conectado** (broker en compose,
health `mqtt: "not_configured"`, sin cliente MQTT en la API): no confundir
"hay broker en el compose" con "la API publica/consume MQTT".
Ver [índice de integraciones](README.md).

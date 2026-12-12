---
title: DIAN — índice y estado real de la integración fiscal
status: accepted
locale_engineering: es
---

# DIAN — índice (la documentación fiscal tenía 10 documentos; este es el mapa)

## Estado real en código: ⚠️ parcial — provider manual, sin API

- Provider único `manual-dian` (portal gratuito de la DIAN, **sin integración
  electrónica**): `apps/api/src/modules/fiscal/providers/`
  (`manual-dian.ts`, `registry.ts`, `queue.ts`, `habilitacion.ts`).
- **Ninguna llamada externa** a la DIAN y **ninguna ruta fiscal** en el
  OpenAPI. No prometer facturación electrónica automática en piloto.
- Decisión de estrategia: [ADR-003](../architecture/adr/ADR-003-dian-strategy.md)
  (PT aliado para transmisión es la dirección registrada; no está conectado).

## Fuente única por tema

| Tema | Fuente | Nota |
| --- | --- | --- |
| Diseño del provider `manual-dian` (facturador gratuito) | [docs/fiscal/dian-facturador-gratuito.md](../fiscal/dian-facturador-gratuito.md) | Es la fuente citada por el código fiscal; status jurídico provisorio, revisión pendiente |
| Mapa completo de integraciones DIAN (M13) | [integracion-dian-mapa-completo.md](../engineering/integracion-dian-mapa-completo.md) | Estudio aceptado; describe el destino, no lo conectado |
| Notas de facturación electrónica | [dian-facturacion-electronica.md](../engineering/dian-facturacion-electronica.md) | Fuentes oficiales; habilitación en ambiente de pruebas pendiente |
| RADIAN / recepción de FE | [dian-radian-recepcion-fe.md](../engineering/dian-radian-recepcion-fe.md) | `status: draft`, gate G-FISC |
| Producto fiscal | [modulo-fiscal-completo-dian.md](../product/modulo-fiscal-completo-dian.md) | Umbrella de producto M13 |

Los demás documentos DIAN en `docs/programa/` y `docs/revisao/` (debates,
templates RFP de PT, pareceres) son **histórico de decisión**, no operación:
se consultan para saber por qué, no para operar.

## Antes de conectar un PT o software propio

1. Decisión legal/comercial: ¿GestiaPH como software propio del facturador o
   vía PT aliado? (registrada como pendiente en las notas de ingeniería).
2. Habilitación en ambiente de pruebas DIAN.
3. Actualizar este archivo y el [índice de integraciones](README.md) el día
   que exista la primera llamada externa — hasta entonces el estado es
   "manual, sin API".

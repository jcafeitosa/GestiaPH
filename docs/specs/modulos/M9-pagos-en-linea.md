# M9 Pagos en línea: spec técnica
Status: `parcial`. Existem rotas reais de configuração de merchant Wompi, assinatura de checkout e verificação de checksum de webhook. Não há persistência de `PaymentIntent`, `PaymentSettlement` nem ledger. A configuração depende só de variáveis de ambiente, sem credenciais por copropiedade.

Gates:
- G-PAY: `en progreso` (`docs/programa/critico-consolidado.md:32`). Bloqueia GA de pagos E4/E6. Falta contrato/KYC piloto Wompi e NIT titular (Judge D1).
- G-FISC: `en progreso` (`critico-consolidado.md:31`). Recibo ≠ factura electrónica. Bloqueia GA E4.
- G-TENANT: `en progreso`/`abierto` (L25, L80, L109). Bloqueia GA E3 (mapa L151: E3 M8, M9 = GO mock / NO-GO).

Fontes:
- [../../product/modulo-pagos-residente.md](../../product/modulo-pagos-residente.md)
- [../../engineering/integracion-wompi.md](../../engineering/integracion-wompi.md)
- [../../architecture/adr/ADR-002-wompi-payment-flow.md](../../architecture/adr/ADR-002-wompi-payment-flow.md)
- [../../programa/catalogo-modulos.md](../../programa/catalogo-modulos.md) (M9, épica E3; duplicado "App nativa" L43 e "PWA" L46)

## Escopo
Entra: pagos de cuotas por residente vía Wompi (tarjeta, PSE, Apple Pay, Google Pay), checkout firmado, recepción de webhooks con checksum, conciliación de estado de transacción.
Não entra nesta fase: Nequi/Bancolombia (P2), pagos parciales y acuerdos (P2), salida de dinero (pagos salientes v1 excluidos por G-BANK-MCP), factura electrónica (M13).
Público: residente (App nativa o PWA, duplicado no catálogo), admin PH, contador.

## Atores e permissões
- Residente: inicia pago contra su propia cuota (planejado).
- Sistema (Wompi): envía eventos a `POST /v1/webhooks/wompi`. Autenticado por checksum, não por sesión.
- RBAC real: `POST /v1/payments/wompi/checkout-signature` e `GET /v1/payments/wompi/merchant-config` não têm `requireTenantContext` (`apps/api/src/app.ts:179-183`). Não implementado para residente.
- Roles planejados: residente, admin PH, contador (reversos con motivo), administradora (vista consolidada).

## Capacidades
1. Obter aceptación de merchant (`acceptanceToken`, `personalAuthToken`) desde Wompi (real, `apps/api/src/payments/wompi-routes.ts:22-42`).
2. Firmar checkout de integridad SHA-256 (`reference + amountInCents + currency + integritySecret`) (real, `apps/api/src/payments/wompi-routes.ts:44-78`).
3. Validar checksum de evento con `X-Event-Checksum` o `signature.checksum`, respondiendo 403 si falla (real, `apps/api/src/payments/wompi-routes.ts:98-106`).
4. Persistir `PaymentIntent` desde evento aprobado (planejado; `TODO(cartera)` en L108).
5. Idempotencia por `transaction.id` (planejado).
6. Recibo/comprobante de pago al residente (planejado).
7. Estados APPROVED / DECLINED / VOIDED / ERROR mapeados a `PaymentIntent` (planejado).

## Modelo de dados
Sem tabela. `apps/api/src/db/schema.ts` não tem tabelas de pago. Planejado: `PaymentIntent`, `PaymentSettlement`, `LedgerAllocation`, `coproperty_wompi_credentials` (`integracion-wompi.md`). Sem tabela: não implementado.

## API y contratos
- `GET /v1/payments/wompi/merchant-config`: real (`apps/api/src/app.ts:179-181`). Devuelve 503 `wompi_not_configured` si faltan variables (`apps/api/src/payments/wompi-routes.ts:12-20`).
- `POST /v1/payments/wompi/checkout-signature`: real (`apps/api/src/app.ts:182-184`). Valida `reference` y `amountInCents` (enteros positivos) (`wompi-routes.ts:55-64`).
- `POST /v1/webhooks/wompi`: real en validación, no en persistencia (`apps/api/src/app.ts:185-187`; `wompi-routes.ts:80-116`). Responde `{ received, event, status }` sin escribir en base.
- Contratos: `packages/contracts/src/` sin esquema de pago. Não implementado.
- Config: `apps/api/src/wompi/config.ts:18-38` lê `WOMPI_PUBLIC_KEY`, `WOMPI_PRIVATE_KEY`, `WOMPI_INTEGRITY_SECRET`, `WOMPI_EVENTS_SECRET`, `WOMPI_ENV` (default sandbox). Não há credenciais por copropiedad: planejado (`integracion-wompi.md`).
- Cliente: `apps/api/src/wompi/client.ts:36-66` (`getMerchantAcceptance`, `createTransaction` vía POST `/transactions`). `createTransaction` não é chamado por nenhuma rota.

## Integraciones y eventos
- Wompi sandbox `https://sandbox.wompi.co/v1` y producción `https://production.wompi.co/v1` (`config.ts:12-16`).
- Evento de entrada: `transaction.updated`. Checksum: SHA-256 de `properties` concatenadas + `timestamp` + `eventsSecret` (`apps/api/src/wompi/webhook.ts:29-42`).
- Evento de salida planejado: `payment.intent.approved` hacia M8 y M35 (sin emisión real).
- `wompi_matched` de month-close es fixture (`apps/api/src/modules/domain/dev-fixtures.ts:164-171`), não conciliação real.

## Estado real en el repo (evidencia)
- `apps/api/src/app.ts:98-101`: discovery lista las 3 rutas.
- `apps/api/src/wompi/webhook.ts:44-59`: `verifyWompiEventChecksum`.
- `apps/api/src/wompi/webhook.test.ts:1-48`: test con ejemplo de docs Wompi (checksum y rechazo de firma inválida).
- `apps/api/src/wompi/integrity.test.ts:1-20`: determinismo de la firma.
- `apps/api/src/payments/wompi-routes.ts:108`: `TODO(cartera)`. Webhook no persiste.
- `apps/api/src/payments/`: sin test de rutas HTTP de pago.
- Tabla de sandbox sin evidencia de transacción real en CI.

## Criterios de aceptación para desarrollo
- Test: evento con checksum inválido devuelve 403 y no cambia estado (ya existe la validación; falta el test de no persistencia).
- Test: el mismo `transaction.id` recibido dos veces produce un único `PaymentIntent` (idempotencia).
- Test: evento APPROVED actualiza `PaymentIntent` a `approved` y crea `LedgerAllocation` correspondiente.
- Test: `checkout-signature` rechaza `amountInCents` no entero o cero (ya existe: validar cobertura).
- Test de tenant: residente de copropiedad A no puede iniciar pago sobre cuota de copropiedad B (depende de G-TENANT).
- Ningún webhook de Wompi se acepta sin `WOMPI_EVENTS_SECRET` configurado (ya existe: 503).

## Riesgos y dependencias (máx 5)
1. Webhook sin persistencia: pago aprobado en Wompi no se refleja en cartera (M8).
2. Credenciales globales por env: no hay separación por copropiedad (G-PAY, Judge D1).
3. G-PAY: contrato Wompi y KYC piloto pendientes.
4. Recibo ≠ FE: si el comprobante se confunde con factura, bloquea G-FISC.
5. Sin RLS real (G-TENANT).

## Fuera de escopo en esta fase
Nequi, Bancolombia, pagos parciales y acuerdos (P2), Bre-B (R49 sin evidencia de API Wompi), pagos salientes, reembolsos automáticos.

## Backlog (IDs `<ID>-<n>`)
- M9-1: tabla `payment_intent` con RLS y unique por `wompi_transaction_id`. Épica E3. Depende de G-TENANT.
- M9-2: persistencia idempotente de eventos `transaction.updated`. Épica E3. Depende de G-PAY (sandbox ok).
- M9-3: credenciales Wompi por `coproperty_id` (`coproperty_wompi_credentials`). Épica E3. Depende de G-PAY (D1 NIT titular).
- M9-4: llamada `createTransaction` desde flujo residente con `acceptance_token` actual. Épica E3. Depende de G-PAY.
- M9-5: comprobante de pago (no FE). Épica E4. Depende de G-FISC (límite recibo/FE).
- M9-6: tests de tenant y de idempotencia en CI. Épica E3. Depende de G-TENANT.

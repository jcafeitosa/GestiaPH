---
modulo: M9
estado: parcial
completude: 40
dono: SD
prioridade: P0
---

# M9 Pagos en línea: spec técnica

> **Estado auditado (2026-12-12):** `parcial` · 40% · P0 · dono SD, ver [índice único de módulos](../../modulos/README.md). Wompi merchant/checkout/webhook, `payment_intents` (migración 0100) y liquidación M8 del webhook (#293); sin ruta para crear intent por API ni credencial por copropiedad. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Estado de preparación: `bloqueado` por asesor legal (Q-4, Q-5, Q-10, RN-9, RN-10 y la variante administradora de D-2). Decisiones del CEO (2026-12-10): `D-5`, `D-9`, `D-11`, `D-14`. Decisiones de Carlos (2026-12-16, autoridad delegada por Julio en producto, técnica y documentación): `D-1`, `D-2` (modelo NIT de la copropiedad), `D-3`, `D-4`, `D-6`, `D-7`, `D-8`, `D-10`, `D-12`, `D-13` (parte de producto), `Q-1`, `Q-2`, `Q-3`, `Q-6`, `Q-7`, `Q-8`, `Q-9`; `D-15` aceita; ver sección 11.
Estado de evidencia: `parcial`. Existen rutas reales de configuración de merchant Wompi, firma de checkout y verificación de checksum de webhook. `payment_intents` persiste y el webhook ya liquida en el ledger M8 de forma idempotente (`apps/api/src/payments/settlement.ts`, #293). Falta crear intent por API desde cargos y credencial por copropiedad.

Gates:
- G-PAY: `abierto` (docs/archive/2026-12/programa/decisoes-do-dono-2026-12-09.md:32-34; `en progreso` em docs/archive/2026-12/programa/critico-consolidado.md:28 sem os 3 critérios de GO; decisão Carlos 16/12, D-8). Bloquea GA de pagos E4/E6. Falta contrato/KYC piloto Wompi y titular NIT (Judge D1). Criterios de cierre (D-8, Carlos 16/12): (1) contrato Wompi firmado por el titular correcto de la copropiedad piloto; (2) tipo SAQ definido (Q-10, asesor + CSO); (3) UI y PDF dicen «comprobante, no factura electrónica» (RN-9). El gate sigue abierto hasta tener evidencia de los tres.
- G-TENANT: `cumplido` (`docs/archive/2026-12/programa/critico-consolidado.md:21`). Bloquea GA E3 (mapa `docs/archive/2026-12/programa/critico-consolidado.md:102`: E3 M8, M9 = GO mock / NO-GO cobro real).
- G-FISC: `en progreso` (`docs/archive/2026-12/programa/critico-consolidado.md:27`). Recibo ≠ factura electrónica. Bloquea GA E4.
- G-LEGAL-MKT: `en progreso` (`docs/archive/2026-12/programa/critico-consolidado.md:23`). Copy de pagos, recibo y límites de comisión.

Fuentes:
- [../../product/modulo-pagos-residente.md](../../product/modulo-pagos-residente.md)
- [../../engineering/integracion-wompi.md](../../engineering/integracion-wompi.md)
- [../../architecture/adr/ADR-002-wompi-payment-flow.md](../../architecture/adr/ADR-002-wompi-payment-flow.md)
- [../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md)
- [../../integrations/checklist-onboarding-wompi-coproperty.md](../../integrations/checklist-onboarding-wompi-coproperty.md)
- [../../programa/catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md) (M9, épica E3; duplicado en L43 "App nativa" y L46 "PWA"; ID M21 colisiona, ver sección 11)
- Referencia externa: [Wompi, Eventos](https://docs.wompi.co/docs/colombia/eventos/) (cuerpo del evento, reintentos, checksum).

## 1. Escopo

Entra (planeado):
- Pago de cuotas por la unidad propia del residente vía Wompi (tarjeta, PSE; Apple Pay y Google Pay según D-6).
- Creación de `payment_intents` con monto y referencia generados en API desde cargos de M8 (RN-1).
- Recepción de webhooks `transaction.updated` con checksum, persistencia idempotente y `200` solo después del commit (RN-4, RN-5).
- Settlement de transacciones `APPROVED` y evento de salida hacia cartera (M8) y finanzas (M35).
- Comprobante de pago al residente (no factura electrónica, RN-9).
- Métodos Nequi y Bancolombia (D-10).
- Pago parcial de cargos, con monto menor o igual al saldo (D-11).

No entra (módulo dueño o §14): factura electrónica (M13); conciliación bancaria (M35); acuerdos de pago y cartera (M8); comisiones y marketplace (M27–M30).

> **Fronteira D20 (Julio, 2026-12-12):** solo los pagos del condominio ocurren
> en la app. Un servicio de tercero (trabajador por unidad M72, profesional o
> proveedor clase residente M27) **nunca** se paga por la app ni por este
> módulo: la app solo guarda los datos de pago del tercero
> (Nequi/Daviplata/Bre-B/cuenta/QR), el residente paga por fuera, registra el
> comprobante y el tercero confirma. Ningún `payment_intent` de M9 puede tener
> como beneficiario a un tercero por servicio al residente.

Público: residente (App nativa o PWA, D-6), admin PH, contador, administradora (vista consolidada de solo lectura, planeado).

Jurisdicción: `CO` (implementación actual). Brasil (`BR`) fuera del sistema (D-O1). Expansión LatAm: ver sección 8, "Jurisdicción (CO) y reutilización".

Épica: E3 (intents, webhook, settlement); E4 (comprobante fiscal-consciente).

## 2. Bloqueios

| Gate / ADR | Estado | Qué bloquea | Fuente |
| --- | --- | --- | --- |
| G-PAY | `abierto` (docs/archive/2026-12/programa/decisoes-do-dono-2026-12-09.md:32-34; `en progreso` em critico-consolidado.md:28 sem os 3 critérios de GO) | GA de pagos E4/E6; contrato Wompi, KYC piloto, titular NIT, SAQ y rótulo de comprobante (D-8) | `docs/archive/2026-12/programa/critico-consolidado.md:28` |
| G-TENANT | `cumplido` | Cualquier cobro real E3 (RLS de dominio no existe) | `docs/archive/2026-12/programa/critico-consolidado.md:21` |
| G-FISC | `en progreso` | Comprobante y reversos en E4 | `docs/archive/2026-12/programa/critico-consolidado.md:27` |
| G-LEGAL-MKT | `en progreso` | Copy de pagos, límites y comisiones | `docs/archive/2026-12/programa/critico-consolidado.md:23` |
| ADR-002 | `accepted` | Flujo de pago: webhook persistente antes de 200, idempotencia en dos capas | `docs/architecture/adr/ADR-002-wompi-payment-flow.md:36-38` |
| ADR-001 | `accepted` | RLS por tenant en tablas nuevas | `docs/architecture/adr/ADR-001-multi-tenant-rls.md` |
| Judge D1 | aceptada por Judge, pendiente CEO | Titular NIT de la copropiedad | `docs/programa/judge-avaliacao-decisoes.md:38-62` |

## 3. Atores, permissões e matriz de partes

Matriz planeada. `✔` = permitido, `✖` = no permitido, `✔ propia unidad` = solo unidades del propio residente. Columna "Hoy" = estado real en el repo.

| Acción | Residente | Admin PH | Contador | Administradora | Sistema (webhook Wompi) | Hoy |
| --- | --- | --- | --- | --- | --- | --- |
| Ver merchant-config (`GET /v1/payments/wompi/merchant-config`) | ✔ | ✔ | ✖ | ✖ | ✖ | Sin RBAC (`apps/api/src/app.ts:179-181`) |
| Crear intent de pago (`POST /v1/payments/intents`) | ✔ propia unidad | ✖ | ✖ | ✖ | ✖ | No existe |
| Ver estado de su intent (`GET /v1/payments/intents/:id`) | ✔ propia unidad | ✔ coproperty | ✔ coproperty | ✔ consolidado sin detalle PII | ✖ | No existe |
| Firmar checkout (`POST /v1/payments/wompi/checkout-signature`) | ✖ (solo vía intent, D-7) | ✖ | ✖ | ✖ | ✖ | Exige sesión y tenant (`requireTenantContext`); monto y moneda del intent; 422 si el cuerpo no coincide; solo intent `pending` (`apps/api/src/payments/wompi-routes.ts:108-150`) |
| Recibir evento (`POST /v1/webhooks/wompi`) | ✖ | ✖ | ✖ | ✖ | ✔ con checksum | Valida checksum; persiste idempotente y liquida el ledger M8 (`apps/api/src/payments/wompi-routes.ts`, `settlement.ts`); referencia con copropiedad embebida |
| Reverso con motivo | ✖ | ✖ | ✔ con motivo y auditoría | ✖ | ✖ | No existe; `[PENDENTE-ASESOR]` (RN-10) |
| Configurar credenciales por copropiedad | ✖ | ✔ (solo cuenta NIT del conjunto) | ✖ | ✖ | ✖ | No existe (`coproperty_wompi_credentials` planeado) |

Roles existentes: `TESORERO_CONSEJO` (`apps/api/src/auth/roles.ts:13`), `ACCOUNTANT` = `accountant` (`apps/api/src/auth/roles.ts:10`). Sin mapeo verificado a la matriz anterior: `[PENDENTE-ASESOR]` si el rol de tesorero del consejo puede iniciar reversos.

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario | pagar a cota sem ir ao banco | intent só da própria unidad, estado do próprio intent | monto vem do cargo M8 (RN-1), não do cliente | próprio intent | iniciar pagamento do condomínio | cota do condomínio no app (D20) | SAC sobre cargo não baixado |
| Admin_ph | receber na conta do conjunto | configurar credencial só na conta NIT do conjunto | nunca conta pessoal/administradora para cota | intents do conjunto | credencial Wompi do conjunto | — | — |
| Contador | settlement conciliável | reverso com motivo e auditoria (RN-10) | `[PENDENTE-ASESOR]` no reverso | intents e settlement | reverso | — | apontar webhook divergente |
| Administradora | consolidado de arrecadação | consolidado sem detalhe PII | não reter cota (D20: cota nunca ao L0/administradora) | consolidado | — | assinatura própria (M60) | via SAC/contrato |
| Wompi (pasarela) | processar tarjeta/PSE | webhook com checksum | settlement íntegro, idempotência | transação | aprovar/recusar no meio de pago | repassa ao conjunto | — |
| Banco do residente | debitar autorizado | — | — | débito autorizado | — | — | chargeback pelo residente |
| Trabalhador/fornecedor terceiro | receber pelo serviço | campo de dados de pago (Nequi/Daviplata/Bre-B/conta/QR) | confirmar recebimento fora do app | comprovante registrado | confirma | — nunca pelo app (D20) | via SAC |
| Plataforma (GestiaPH) | webhook idempotente, 200 após commit | — | checksum e persistência antes de responder (RN-4/RN-5) | métricas de intent | — | custo da operação | — |

## 4. Historias y reglas de negocio

- **US-1** Como residente quiero pagar la cuota de mi unidad en línea para no ir a la oficina. (Aceptación: solo sobre cargos propios.)
- **US-2** Como residente quiero ver si mi pago quedó aprobado, rechazado o pendiente para saber si debo reintentar.
- **US-3** Como admin PH quiero que cada pago aprobado aparezca en la cartera sin doble aplicación para no reconciliar a mano.
- **US-4** Como contador quiero rastrear cada transición de estado de un pago con motivo para cerrar el mes.

Reglas:
- **RN-1** Monto y referencia se generan en la API a partir de cargos de M8, nunca desde el cliente. Fuente: `docs/engineering/integracion-wompi.md:71` ("Monto y referencia siempre generados en API"). Hoy la firma toma monto y moneda del intent y responde 422 ante divergencia (`apps/api/src/payments/wompi-routes.ts:108-150`). Falta la ruta que crea el intent desde cargos (`POST /v1/payments/intents`, no existe en `origin/main`): **brecha**, ver C-7 y M9-3.
- **RN-2** Estados internos: `pending`, `approved`, `declined`, `voided`, `error` (minúsculas, D-4, Carlos 16/12). El estado crudo de Wompi (`APPROVED`, `DECLINED`, `VOIDED`, `ERROR`, y `PENDING` en ADR-002) se guarda en `wompi_webhook_events`, no en una columna nueva de `payment_intents`.
- **RN-3** El webhook no escribe cartera por fuera del ledger. Desde #293 el consumidor idempotente corre en la misma transacción del evento verificado: `payment_settlement.wompi_transaction_id` es único, así que una reentrega aplica una sola vez, y `finance.payment.confirmed.v1` se publica por el event store/outbox para los consumidores posteriores. Desviación registrada del diseño asíncrono original (`payment_webhook_events` + relay): el consumidor síncrono elimina la ventana de evento aceptado sin aplicar; el relay sigue siendo la alternativa si se exige desacoplar (`docs/architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md:19-21`; `docs/programa/debates/debate-sd.md:34-36`).
- **RN-4** Checksum inválido: `403 invalid_checksum` sin cambios en base (`apps/api/src/payments/wompi-routes.ts`). Se persiste el evento y se responde `200` solo después del commit; si falla la persistencia, la respuesta no es `200` para que Wompi reintente (`docs/architecture/adr/ADR-002-wompi-payment-flow.md:38`; Wompi reintenta si la respuesta no es `200`, máximo 3 veces en 24 horas, [Wompi, Eventos](https://docs.wompi.co/docs/colombia/eventos/)). Hoy persiste idempotente antes de responder (LF-41 `2392002`; `apps/api/src/payments/wompi-routes.ts:238-256`); el fallo de persistencia responde `500 persist_failed` (`:250-251`). El mapeo a intent y ledger M8 lo hace el consumidor de #293 (`:257-268`); C-1 resuelto en código.
- **RN-5** Idempotencia en dos capas (ADR-002:36-37):
  - Capa de evento: `payment_webhook_events` con unicidad por `(provider, dedupe_key)`. El cuerpo de Wompi no trae un identificador de evento (cuerpo: `event`, `data`, `environment`, `signature`, `timestamp`, `sent_at`). `dedupe_key` = `event` + `data.transaction.id` + `data.transaction.status` + `timestamp`. Decidido (Q-8, Carlos 16/12); implementado en `apps/api/src/payments/wompi-routes.ts:220-231`.
  - Capa de liquidación: una sola `payment_settlement` por `wompi_transaction_id` con `APPROVED` (ADR-002:37).
- **RN-6** Solo `APPROVED` genera settlement y asignación a cartera. `DECLINED`, `VOIDED` y `ERROR` actualizan `payment_intents.status` y no tocan cartera.
- **RN-7** `WOMPI_ENV` obligatorio. El código ya no usa default: `getWompiConfig` lanza error si falta o no es `sandbox` o `production` (`apps/api/src/wompi/config.ts:40-41`). Cubierto a nivel unitario (`config.test.ts:16-23`); falta prueba de arranque en producción (T-7).
- **RN-8** Titular del cobro (específico CO): NIT de la copropiedad en producción v1 (Judge D1, `docs/programa/judge-avaliacao-decisoes.md:38-62`), GestiaPH como plataforma técnica y no como agregador de fondos. Decidido (D-2, Carlos 16/12): modelo (a), NIT de la copropiedad, credenciales por `coproperty_id`; GestiaPH no retiene fondos. Variante con la administradora como titular: `[PENDENTE-ASESOR]`.
- **RN-9** El comprobante de pago Wompi no es factura electrónica. Reversos con factura DIAN emitida requieren nota crédito (ADR-002:24; `docs/programa/debates/debate-cfo.md:66-73`). Tratamiento fiscal: `[PENDENTE-ASESOR]` y CFO.
- **RN-10** Retención de registros de pagos, reversos y reembolsos: `[PENDENTE-ASESOR]` (Q-4). Responsabilidad por chargeback y reembolso: `[PENDENTE-ASESOR]` (Q-5).
- **RN-11** Orden de aplicación de abonos a cargos: una sola regla, la D-1 de M8 (`docs/specs/modulos/M8-cartera.md`): solo el cargo indicado explícitamente (`charge_id`), sin imputación automática por antigüedad ni prioridad ([DECIDIDO-CEO 2026-12-11, revogável]); la parte contable/legal sigue pendiente del contador. `docs/product/modulo-pagos-residente.md:82` (mora → vigente → extraordinaria) queda como propuesta no adoptada.
- **RN-12** Frescura del evento: tolerancia de `timestamp` de ±300 s (Q-8, Carlos 16/12; `apps/api/src/wompi/webhook.ts:73` `WOMPI_EVENT_MAX_SKEW_SECONDS`, aplicada por `isWompiEventFresh` en `apps/api/src/payments/wompi-routes.ts:200`). Un evento fuera de la ventana se rechaza antes de tocar la base.

## 5. Modelo de datos

Estado por tabla (verificado en `origin/main` ff72feced):
- `payment_intents`: implementada en `apps/api/db/migrations/0100_payment_intents.sql` con RLS `FORCE`. Las columnas difieren del modelo de abajo (`amount_in_cents` en vez de `amount_minor`; `created_by_user_id` en vez de `payer_user_id`; sin `unit_id`). Alinear en M9-1.
- `payment_allocation` y `payment_settlement`: implementadas en `apps/api/db/migrations/0135_dinheiro_convencao_e_ledger.sql` (nombre singular canónico, D-1).
- `payment_webhook_events` y `coproperty_wompi_credentials`: siguen planeadas. La deduplicación real usa `wompi_webhook_events` (`apps/api/src/db/schema.ts:862`).

`payment_intents` (implementada en 0100; columnas a alinear con el código)
| Columna | Tipo | Nulo | PII | Notas |
| --- | --- | --- | --- | --- |
| id | uuid | no | no | PK |
| coproperty_id | uuid | no | no | clave de tenant; RLS (ADR-001) |
| country_code | char(2) | no | no | ISO 3166-1 alpha-2; regla de jurisdicción |
| unit_id | uuid | no | no | unidad del residente |
| payer_user_id | uuid | no | no | referencia a usuario; el correo es PII en otra tabla |
| reference | text | no | no | `UNIQUE`; referencia enviada a Wompi (RN-1) |
| amount_minor | bigint | no | no | `> 0`; unidad menor de la moneda (centavos) |
| currency | char(3) | no | no | ISO 4217; dato de jurisdicción (CO = `COP`) |
| status | text | no | no | `pending`, `approved`, `declined`, `voided`, `error` (D-4) |
| wompi_status | text | sí | no | valor crudo de Wompi |
| wompi_transaction_id | text | sí | no | `UNIQUE` cuando no es nulo |
| payment_method_type | text | sí | no | p. ej. `CARD`, `PSE` |
| created_at, updated_at | timestamptz | no | no | presentación en zona horaria de la copropiedad (CO = `America/Bogota`) |

Índices: `(coproperty_id, unit_id, status)`; `UNIQUE(reference)`; `UNIQUE(wompi_transaction_id) WHERE wompi_transaction_id IS NOT NULL`.

`payment_webhook_events` (planeado)
| Columna | Tipo | Nulo | PII | Notas |
| --- | --- | --- | --- | --- |
| id | uuid | no | no | PK |
| coproperty_id | uuid | sí | no | nulo hasta resolver tenant por `reference` |
| country_code | char(2) | sí | no | nulo hasta resolver tenant por `reference` |
| provider | text | no | no | `wompi` |
| dedupe_key | text | no | no | `UNIQUE(provider, dedupe_key)` (RN-5) |
| event | text | no | no | `transaction.updated` |
| environment | text | no | no | `test` / `prod` (cuerpo del evento) |
| payload_sha256 | text | no | no | hash del cuerpo; no se guarda el cuerpo completo (contiene `customer_email`) |
| status | text | no | no | `received`, `applied`, `ignored`, `failed` |
| received_at, processed_at | timestamptz | sí | no | |

`payment_settlement` (implementada en `0135_dinheiro_convencao_e_ledger.sql`; nombre singular canónico, D-1/Q-1)
| Columna | Tipo | Nulo | PII | Notas |
| --- | --- | --- | --- | --- |
| id | uuid | no | no | PK |
| coproperty_id | uuid | no | no | RLS |
| country_code | char(2) | no | no | ISO 3166-1 alpha-2; regla de jurisdicción |
| payment_intent_id | uuid | no | no | FK a `payment_intents` |
| wompi_transaction_id | text | no | no | `UNIQUE` (RN-5 capa 2) |
| amount_minor | bigint | no | no | `> 0` |
| currency | char(3) | no | no | ISO 4217; dato de jurisdicción (CO = `COP`) |
| bank_reference | text | sí | no | referencia bancaria (`docs/product/modulo-pagos-residente.md:81`) |
| settled_at | timestamptz | no | no | |

`coproperty_wompi_credentials` (planeado; ver `docs/integrations/checklist-onboarding-wompi-coproperty.md` §C)
| Columna | Tipo | Nulo | PII | Notas |
| --- | --- | --- | --- | --- |
| coproperty_id | uuid | no | no | PK y FK; una fila por copropiedad |
| country_code | char(2) | no | no | ISO 3166-1 alpha-2; regla de jurisdicción |
| merchant_mode | text | no | no | `direct_nit` o `platform_sandbox` |
| wompi_env | text | no | no | `sandbox` o `production`, sin default |
| secret_ref | text | no | no | referencia al almacén cifrado; nunca el valor |
| updated_at | timestamptz | no | no | |

Asignación de abono a cargo: propiedad de M8 (nombre canónico pendiente, Q-1). M9 solo produce el settlement.

Restricciones y tenant: todas las tablas con `coproperty_id` y `country_code`, RLS con `SET LOCAL` por transacción (`docs/programa/debates/debate-sd.md:32`). `payment_webhook_events.coproperty_id` y `country_code` se resuelven por `reference` (`docs/engineering/integracion-wompi.md:71`).

## 6. API

Existente (real):
| Método | Ruta | Rol | Entrada | Respuesta | Errores | Idempotency-Key |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/v1/payments/wompi/merchant-config` | público hoy (sin RBAC) | — | `acceptanceToken`, `personalAuthToken`, llave pública | 503 `wompi_not_configured` (`wompi-routes.ts:12-20`) | no aplica |
| POST | `/v1/payments/wompi/checkout-signature` | público hoy (sin RBAC) | `reference`, `amountInCents`, `currency` | firma de integridad | 400 `invalid_input` (`wompi-routes.ts:67-80`); 503 (`:59`) | no aplica (ver C-7) |
| POST | `/v1/webhooks/wompi` | Wompi (checksum) | envelope Wompi | `{ received, event, status }` | 400 `invalid_json` (`wompi-routes.ts:96`); 400 `invalid_event_shape` (`:108`); 403 `invalid_checksum` (`:112`); 503 `wompi_not_configured` | no aplica (usa `dedupe_key`) |

Planeado:
| Método | Ruta | Rol | Entrada | Respuesta | Errores | Idempotency-Key |
| --- | --- | --- | --- | --- | --- | --- |
| POST | `/v1/payments/intents` | residente propia unidad | `unit_charge_ids[]` (sin monto) | 201 `{ id, reference, amount_minor, integrity_signature }` | 400 `invalid_input`; 403 `forbidden`; 404 `charge_not_found`; 409 `charge_not_payable`; 503 `wompi_not_configured` | **Sí, obligatorio** |
| GET | `/v1/payments/intents/:id` | residente propia unidad; admin PH | — | estado del intent | 403 `forbidden`; 404 `not_found` | no aplica |
| POST | `/v1/payments/intents/:id/cancel` | sistema (expiración) | — | 200 | 409 `invalid_state` | no aplica |

Notas:
- `checkout-signature` se restringe a emitir firma solo para un `payment_intents` existente (D-7). Migración limpia: el endpoint no vuelve a aceptar monto del cliente.
- Rutas nuevas: nombres propuestos, no existen en el repo.
- Errores nuevos (`charge_not_payable`, `invalid_state`) son propuesta; el código de error definitivo sigue el catálogo de errores del repo (pendiente de confirmar por CTO).

## 7. Eventos

| Evento | Estado | Productor | Consumidores | Payload mínimo | Entrega |
| --- | --- | --- | --- | --- | --- |
| `payment.settled` | planeado (D-9, `[DECIDIDO-CEO 2026-12-10, revogável]`: se mantiene el nombre del ADR-002; renombrarlo exige enmienda del ADR, no decisión del módulo) | M9 | M8 (aplica abono), M35 (conciliación; M13 recibe el asiento solo vía el puente C5 de M35, nunca directo desde M9) | `intent_id`, `settlement_id`, `coproperty_id`, `unit_id`, `wompi_transaction_id`, `amount_minor`, `currency`, `occurred_at` | outbox (ADR-020:19-21) |
| `payment.intent.approved` | nombre anterior, sustituido por `payment.settled` (D-9); no publicar | — | — | — | — |
| `billing.allocation.created` | planeado en M8 | M8 | M13 | — | outbox (M8) |

Reglas de entrega:
- Solo outbox (ADR-020). No MQTT para eventos de pago (`docs/programa/debates/debate-sd.md:34-36`).
- Publicación después del commit de `payment_settlement`; consumidor idempotente con `processed_event` (`docs/programa/debates/debate-cto.md:91`). Nombre de tabla de idempotencia de consumidor: `wompi_webhook_events` se mantiene para la deduplicación del PSP (D-5, `[DECIDIDO-CEO 2026-12-10, revogável]`); el nombre de la tabla de idempotencia del consumidor queda para la fatia M8.
- Poison queue con operador asignado (crítico SD, `debate-sd.md:34`).

Integraciones de pago (tabla única, #457):

| De → Hacia | Contrato | Consumidor y efecto |
| --- | --- | --- |
| M9 → M8 | evento `payment.settled` (outbox, ADR-020) | M8 aplica el abono únicamente al `charge_id` indicado explícitamente, de forma idempotente en `ledger_allocations`; no hay imputación automática por antigüedad ni por prioridad (RN-11, D-1 de M8) |
| M9 → M35 | evento `payment.settled` + `wompi_transaction_id` | M35 concilia cobro Wompi contra extrato bancario y contra el libro (puente C5); el asiento en M13 solo entra tras esa conciliación |
| M9 → M13 | vía M35 (puente C5), nunca directo | M13 registra el asiento contable a partir de datos conciliados; un recibo Wompi no es factura electrónica (M13 RN-10) |
| M9/M60 → M13 | FE de la mensalidad SaaS emitida por GestiaPH como emisora (ADR-003), fuera de M9 | M60 registra el pago de la suscripción en `platform_payment` (solo `provider_ref`); la cuenta Wompi de producción de GestiaPH sigue `[PENDENTE-CEO]` (sin contrato, ver `docs/decisoes/406`), así que hoy no hay cobro SaaS productivo que imputar. La FE SaaS↔tenant es del flujo M60/M13, separada de las cuotas de residentes (titular NIT de la copropiedad, RN-8) |

Estado del contrato de `payment.settled`: sin código. `packages/contracts/src/events.ts` no lo registra, y su nombre de dos segmentos no cumple la regex del catálogo (`^[a-z][a-z_]*\.[a-z][a-z_]*\.[a-z][a-z_]*\.v[1-9][0-9]*$`: tres segmentos y `vN`). Registrarlo exige enmienda de ADR-002 (D-9) o un nombre de tres segmentos, decisión del CEO; ADR-034 sigue `proposed`. Implementación bloqueada: M9 está `bloqueado` y solo `pronto` se desarrolla por agentes (`docs/specs/modulos/README.md`).

Fuera de la tabla: M24 no emite ni consume evento de pago; los pagos salientes y la conciliación quedan fuera de M24 (M24 D-9, `pendente CEO` + CFO).

## 8. Requisitos no funcionales

- Auditoría: cada transición de `payment_intents.status` y cada evento aceptado con `actor`, `at`, `payload_sha256`, motivo en reversos. Retención: `[PENDENTE-ASESOR]` (Q-4).
- Secretos: nunca en logs, respuestas ni fixtures. Solo `secret_ref`. Llaves y secretos en variables de entorno no se repiten en docs (`apps/api/src/wompi/config.ts:18-38`).
- PCI: sin PAN en servidor; tokenización en el widget de Wompi. Tipo de cuestionario SAQ: `[PENDENTE-ASESOR]` / CSO (`docs/product/modulo-pagos-residente.md:115`).
- Habeas Data (CO): `docs/product/modulo-pagos-residente.md:117`; tratamiento de correo del pagador `[PENDENTE-ASESOR]`.
- Fuso horario: dato de jurisdicción (CO = `America/Bogota`), aplicado por copropiedad. Fechas almacenadas en `timestamptz`.
- Locale: dato de jurisdicción (CO = `es-CO`) para toda cadena visible al usuario ("Pagar cuota", estados, comprobante).
- Latencia y límite de tasa (Q-9, Carlos 16/12; meta inicial, revisable tras medición): `POST /v1/payments/intents` p95 ≤ 500 ms sin contar a Wompi y 10 pedidos/min por usuario (429 por encima); webhook p95 ≤ 1 s hasta la respuesta, sin límite por IP, con firma validada antes de tocar la base. Sin fuente externa.
- Disponibilidad del webhook: no se acepta pérdida; reintentos de Wompi cubren fallas temporales solo si la respuesta no es `200` (RN-4).

### Jurisdicción (CO) y reutilización
- Jurisdicción aplicable: `CO`, implementación actual. Expansión LatAm (excepto Brasil, fora do sistema D-O1) requiere ADR propia y revisión de gates legales por país.
- Específico de Colombia (no reutilizar sin adaptación): Wompi en COP; titular NIT de copropiedad (RN-8); métodos PSE y CARD; DIAN, nota crédito y frontera recibo/FE (RN-9); régimen de Habeas Data (`[PENDENTE-ASESOR]`); `America/Bogota` y `es-CO` como valores por defecto de la jurisdicción CO; cuestionario PCI bajo consulta CSO.
- Reutilizable en otro país: modelo con `country_code`; máquina de estados de intent; idempotencia en dos capas (RN-5); outbox (RN-3); contrato de adaptador de PSP (`PaymentProvider`, D-5 `[DECIDIDO-CEO 2026-12-10, revogável]`; Wompi es el primer adaptador); RBAC y RLS; verificación de firma del webhook dentro del adaptador; plantilla de comprobante parametrizada por jurisdicción.
- Por país nuevo: PSP y adaptador, moneda ISO 4217, documento fiscal, autoridad de protección de datos, residencia de datos y transferencia internacional (`[PENDENTE-ASESOR]` por país).
- Código propuesto sin constantes de país: toda variación entra por configuración o tabla de reglas por `country_code`.

## 9. Estado real en el repo

Evidencia (`real` o `parcial` con path:line):
- `apps/api/src/app.ts:98-101`: discovery lista las 3 rutas de pagos.
- `apps/api/src/app.ts:179-181`: `GET /v1/payments/wompi/merchant-config` (parcial; sin RBAC).
- `apps/api/src/app.ts:1267-1268`: `POST /v1/payments/wompi/checkout-signature` (sesión y tenant; monto del intent).
- `apps/api/src/app.ts:1273-1274`: `POST /v1/webhooks/wompi` (valida, persiste idempotente y liquida con `settleWompiTransaction`, #293).
- `apps/api/src/payments/wompi-routes.ts`: `wompi_not_configured` 503.
- `apps/api/src/payments/wompi-routes.ts`: merchant-config.
- `apps/api/src/payments/wompi-routes.ts`: checkout-signature; 503 `wompi_not_configured` en `:59`; `:67-80` valida JSON, `reference`, `amountInCents` entero positivo y `currency`.
- `apps/api/src/payments/wompi-routes.ts`: webhook (`handleWompiWebhook`).
- `apps/api/src/payments/wompi-routes.ts`: `invalid_json`; `:108`: `invalid_event_shape`.
- `apps/api/src/payments/wompi-routes.ts`: header `X-Event-Checksum` y verificación.
- `apps/api/src/payments/wompi-routes.ts`: `403 invalid_checksum`.
- `apps/api/src/payments/wompi-routes.ts`: fallo de persistencia de `wompi_webhook_events` → `500 persist_failed` (`:250-251`).
- `apps/api/src/payments/wompi-routes.ts:257-268` y `apps/api/src/payments/settlement.ts`: liquidación en el ledger M8, idempotente por `wompi_transaction_id`.
- `apps/api/src/wompi/webhook.ts:4-13`: `readPath` (propiedades variables del evento).
- `apps/api/src/wompi/webhook.ts:29-42`: checksum SHA-256 de propiedades + `timestamp` + secreto de eventos.
- `apps/api/src/wompi/webhook.ts:44-59`: `verifyWompiEventChecksum`; acepta `signature.checksum` o el header.
- `apps/api/src/wompi/webhook.ts:61-68`: comparación en tiempo constante.
- `apps/api/src/wompi/integrity.ts:4-13`: firma de integridad SHA-256 de `reference + amount + currency + integritySecret`.
- `apps/api/src/wompi/config.ts:12-16`: URLs sandbox y producción.
- `apps/api/src/wompi/config.ts:40-41`: `WOMPI_ENV` obligatorio; lanza error si falta o no es `sandbox` o `production`.
- `apps/api/src/wompi/client.ts`: clase `WompiClient` (solo `getMerchantAcceptance`); `createTransaction` eliminado; ninguna ruta lo llama.
- `apps/api/src/wompi/webhook.test.ts:5-48`: checksum con ejemplo de docs Wompi y rechazo de firma inválida.
- `apps/api/src/wompi/integrity.test.ts`: determinismo de la firma.
- `apps/api/src/payments/`: tests de rutas en `wompi-routes.test.ts` y `wompi-webhook.test.ts`. No hay test de `POST /v1/payments/intents` porque la ruta no existe.
- `apps/api/src/db/schema.ts:862`: `wompi_webhook_events` guarda eventos; `paymentIntents` y el ledger M8 (`payment_allocation`, `payment_settlement`) están en el esquema.
- `apps/api/db/migrations`: `0000`–`0154`; `0100_payment_intents.sql` crea `payment_intents` y `0135_dinheiro_convencao_e_ledger.sql` crea `payment_allocation` y `payment_settlement`.
- `packages/contracts/src/finance.ts:3`: solo `monthCloseSchema`; sin contrato de pagos.
- `apps/api/src/modules/finance/handlers.ts`: `handleMonthClose` responde 200 com checklist real do período (#402): `wompi_matched` derivado de `payment_intents`; `bank_reconciled`/`ledger_closed` falsos até persistir essas fontes; período inválido 422. Testes: `month-close.test.ts` (puro) e `month-close-db.test.ts` (Postgres).
- Conciliación Wompi (`wompi_matched`): sin implementación; no hay fixture en `apps/api/src/modules/domain/dev-fixtures.ts`.
- `apps/api/src/integrations/openbot/tools.ts:33-37`: **stub** `delinquent_units: 0`.

## 10. Testes

| ID | Cubre | Qué falla si hay defecto plausible |
| --- | --- | --- |
| T-1 | RN-4 | evento con checksum inválido cambia estado o responde 200 |
| T-2 | RN-4 | respuesta 200 antes del commit; falla de base devuelve 200 (pérdida silenciosa) |
| T-3 | RN-5 | mismo `dedupe_key` dos veces produce dos filas o dos settlements |
| T-4 | RN-5 capa 2 | dos transacciones APPROVED distintas para mismo intent: un único settlement por `wompi_transaction_id` |
| T-5 | RN-1 | (planeado) un intent de pago ignorará el monto del cliente y usará la suma de cargos; la ruta de creación no existe. Hoy `checkout-signature` toma el monto del intent y responde 422 ante divergencia (`wompi-routes.ts:108-150`) |
| T-6 | RN-6 | `DECLINED`, `VOIDED`, `ERROR` no crean settlement ni tocan cartera |
| T-7 | RN-7 | arranque en producción sin `WOMPI_ENV` debe fallar (unitario cubierto en `config.test.ts`; prueba de arranque pendiente) |
| T-8 | US-1, ADR-001 | residente de copropiedad A no crea intent sobre unidad de B (requiere G-TENANT) |
| T-9 | RN-3 | evento APPROVED publica `payment.settled` una sola vez por outbox (D-9, `[DECIDIDO-CEO 2026-12-10, revogável]`) |
| T-10 | RN-5 | propiedades variables del checksum se leen del evento, no de una lista fija (`webhook.ts:4-13`) |
| T-11 | Q-9, M9-3 | (planeado, sin ruta: `POST /v1/payments/intents` no existe; no se implementa antes de spec pronto) el 11.º pedido en un minuto del mismo usuario recibe 429; otro usuario de la misma copropiedad no queda bloqueado por ese contador |

Todos los tests de idempotencia y de fallo de base corren en CI (`M9-6`). Se usa Postgres real para T-2 a T-4 y T-8.

## 11. Debate y decisiones

Debate simulado con la equipo completa. Debate no es decisión del CEO.

| Papel | Posición | Objeción / condición |
| --- | --- | --- |
| CEO | Sin decisión propia. Lleva a D-1, D-2, D-3, D-6, D-10 a D-14 y Q-3 | Autoridad de decisión queda pendiente |
| CTO | Webhook persistente antes de 200 (ADR-002:38); `Idempotency-Key` en escrituras; `WOMPI_ENV` sin fallback; sin PAN | Bloquea GA hasta RN-4, RN-5, RN-7 y T-2 a T-4 (`docs/programa/debates/debate-cto.md:91,159,175`) |
| SD | Contexto `payments` upstream de `cobranza`; consistencia eventual por outbox; webhook ack rápido + worker | Webhook + ledger en la misma request HTTP es rechazado (`docs/programa/debates/debate-sd.md:34-36`) |
| SA | Pago Wompi residente como solution flow; M8 y M9 no confunden billing L0↔L1 con cobranza L2↔L3 | Bloque "Pagos Wompi" requiere precondiciones legales antes de v1 (`docs/programa/debates/debate-sa.md:40,56`) |
| DP | Adapter `WompiAdapter` detrás de `PaymentProvider` (D-5, `[DECIDIDO-CEO 2026-12-10, revogável]`; mismo nombre que M8 y multi-país §1); Command para aplicación; transactional outbox | Sin acoplamiento de dominio a Wompi (`docs/programa/debates/debate-dp.md:31-32`) |
| CPO | P1: PSE, tarjeta, estado de cuenta, comprobante; Apple/Google Pay en P1 de producto; demo sin pasarela real | Conflicto de prioridad: ver D-6 (`docs/product/modulo-pagos-residente.md:124-125`; `debate-cpo.md:180`) |
| CFO | Recibo Wompi ≠ factura DIAN; reversos con nota crédito si FE emitida; titular D1 depende de revisión contable | Sin D1 aceptado, no hay liquidación (`docs/programa/debates/debate-cfo.md:17,66-73`) |
| COO | Runbook "aprobado en Wompi, no en GestiaPH"; operación de reintentos y conciliación diaria | Sin runbook de pagos fallidos no hay GA (`docs/integrations/checklist-onboarding-wompi-coproperty.md` §4.5) |
| CMO | Copy de pagos y recibo; no prometer conciliación cerrada | Textos de límites y comisiones bajo G-LEGAL-MKT (`docs/programa/debates/debate-cmo.md:137`) |
| CHRO | Sin impacto directo en M9 | Motivo: el cobro de cuotas no toca nómina; el offline de portería es otro flujo (`debate-chro.md:167`) |
| CCO | Sin impacto directo en M9; comisiones y marketplace fuera de este módulo | Revenue share mezclado con recaudo Wompi necesita contabilidad separada (`docs/programa/debates/debate-cco.md:129`) |
| CCS | Residente pregunta por pago vía SAC (M33) sin alterar cartera; Wompi siempre por `coproperty_id` | No prometer cartera/Wompi en 90 días sin E3/E4 (`docs/programa/debates/debate-ccs.md:132`) |
| CSO | PCI: sin PAN; segredos fuera de logs; Habeas Data para pagador | Tipo SAQ y tratamiento de datos `[PENDENTE-ASESOR]` (`docs/product/modulo-pagos-residente.md:115,117`) |
| Legal | Sin parecer en este documento. Retención, reembolso, chargeback, titularidad y reversos | `[PENDENTE-ASESOR]` (Q-4, Q-5) |
| Crítico | C-1 a C-7 abajo; sin GA hasta cerrar C-1 a C-5 | Ver tabla de objeciones |

Decisiones (`D-n`):

| ID | Decisión / conflicto | Fuente | Estado | Dueño |
| --- | --- | --- | --- | --- |
| D-1 | Entidad de entrada de M8: `payment_intents` o `payment_settlement` | `schema.ts:3995` (`paymentIntents`), `schema.ts:4083` (`paymentSettlements`); `payments/settlement.ts:1-12` | `decidida Carlos 16/12`: (c) `payment_intents` guarda el estado del checkout; `payment_settlement` (singular) es la única entrada que M8 aplica. Es lo que ya hace el código | Carlos (delegado por Julio) |
| D-2 | Titular Wompi en L1: NIT de copropiedad o conta administradora | `judge-avaliacao-decisoes.md:38-62`; `docs/product/modulo-cambio-administradora.md:306` | `decidida Carlos 16/12`: (a) NIT de la copropiedad, credenciales por `coproperty_id`; GestiaPH no es agregador (c). Contrato `titularKindSchema` (`coproperty`, `management_company`): a criar após spec pronto; código congelado em `frozen/m9-titular-kind` (sem PR, fora do main). Variante administradora como titular: `[PENDENTE-ASESOR]` | Carlos (delegado); asesor para la variante |
| D-3 | Persistencia del webhook antes de 200 y `WOMPI_ENV` sin default | `ADR-002-wompi-payment-flow.md:38`; `apps/api/src/payments/wompi-routes.ts:238-256`; `apps/api/src/wompi/config.ts:40-41` | `aceptada`, ya implementada. C-1 y RN-7 resueltos; C-2 queda solo como verificación de la variable en despliegues | Carlos (delegado) |
| D-4 | Casing de `status` y campo `reference` | `ADR-002`; `schema.ts:4026-4028`; `payments/settlement.ts` (`intentStatusFor`); `schema.ts:4003,4015` | `decidida Carlos 16/12`: minúsculas internas (`pending`, `approved`, `declined`, `voided`, `error`); estado crudo de Wompi en `wompi_webhook_events`, sin columna nueva; `reference` ya existe. Nota agregada en ADR-002 | Carlos (delegado) |
| D-5 | Nombre de interfaz (`PaymentGateway` / `payment_provider` / `WompiAdapter`) y de tabla de idempotencia de consumidor (`processed_event`, `payment_webhook_events`) | `debate-dp.md:31`; `debate-cto.md:91`; `critico-consolidado` | `[DECIDIDO-CEO 2026-12-10, revogável]`: interfaz `PaymentProvider` (Wompi primer adaptador); la deduplicación PSP mantiene la tabla existente `wompi_webhook_events`; el nombre de la tabla de idempotencia del consumidor queda para la fatia M8 (registro canônico `decisoes-ceo-2026-12-10.tsv`) | CTO |
| D-6 | Fase de Apple Pay / Google Pay | `modulo-pagos-residente.md:124`; `debate-cto.md:159`; `debate-critic.md:179` | `decidida Carlos 16/12`: (b) condicionado a certificación del PSP. Fuera del alcance inicial de M9; backlog E2, liberado solo con evidencia de soporte certificado por Wompi en el checkout alojado. Sin integración directa con wallets | Carlos (delegado) |
| D-7 | `checkout-signature` acepta monto del cliente | `apps/api/src/payments/wompi-routes.ts:108-150`; `integracion-wompi.md:71` | `aceptada`, ya implementada: firma solo intents `pending` existentes en la base, con el monto del intent; el monto del cliente es solo una pista y da 422 `amount_mismatch` si diverge. C-7 y riesgo 2 cerrados en código; cierre formal lo registra el Crítico | Carlos (delegado) |
| D-8 | Estado canónico de G-PAY | `docs/archive/2026-12/programa/critico-consolidado.md:28`; `ADR-002:3` | `decidida Carlos 16/12`: un solo gate G-PAY con 3 criterios: (1) contrato Wompi firmado por el titular correcto de la copropiedad piloto; (2) tipo SAQ definido (Q-10); (3) UI y PDF dicen «comprobante, no factura electrónica». Estado `abierto` hasta evidencia de los tres. La parte técnica no cierra el gate | Carlos + CFO (delegado) |
| D-9 | Nombre del evento de salida: `payment.intent.approved` (M9 previo) vs `payment.settled` (ADR-002) | `ADR-002`; M9 previo; `debate-critic` | `[DECIDIDO-CEO 2026-12-10, revogável]`: se mantiene `payment.settled` del ADR-002; renombrar el evento exige enmienda del ADR, no decisión del módulo (registro canônico `decisoes-ceo-2026-12-10.tsv`) | CEO + CTO |
| D-10 | Métodos Nequi y Bancolombia dentro de M9 | `modulo-pagos-residente.md:124-125` | `decidida Carlos 16/12`: (a) dentro de M9 solo como métodos del checkout alojado de Wompi, habilitados en la cuenta del titular; sin integración directa con Nequi ni Bancolombia. Disponibilidad a confirmar en `integracion-wompi.md` con fuente de Wompi | Carlos (delegado) |
| D-11 | Pago parcial de cargos en M9 (monto ≤ saldo; aplicación en M8, D-3 de M8). | `modulo-pagos-residente.md:125`; `M8-cartera.md` D-3 | `[DECIDIDO-CEO 2026-12-10, revogável]`: M9 acepta pago parcial entero >0 y ≤ saldo; la imputación entre cargos depende de M8 D-1 (contador) (registro canônico `decisoes-ceo-2026-12-10.tsv`) | CEO + CTO |
| D-12 | Pagos salientes fuera del sistema (G-BANK-MCP) | M9 §1 ("excluidos por G-BANK-MCP") | `decidida Carlos 16/12`: fuera de M9, ya es el escopo escrito | Carlos (delegado) |
| D-13 | Reembolsos automáticos fuera del sistema; responsabilidad en RN-10 | M9 §1; RN-10 | Parte de producto `decidida Carlos 16/12`: M9 no hace reembolso automático. El reembolso es manual en el panel Wompi por el titular; M9 registra `voided`; M8 hace el reverso con motivo y auditoría. Responsabilidad y plazos: `[PENDENTE-ASESOR]` | Carlos (producto); asesor (responsabilidad) |
| D-14 | Bre-B fora de escopo até haver evidência de API Wompi. | `docs/archive/2026-12/programa/critico-consolidado.md:138` (R49) | `[DECIDIDO-CEO 2026-12-10, revogável]`: Bre-B fuera de alcance hasta que exista API documentada en Wompi o bancos; reevaluar con evidencia en `integracion-wompi.md` (registro canônico `decisoes-ceo-2026-12-10.tsv`) | CEO + CTO |
| D-15 | Brasil (`BR`) fora do sistema (D-O1); nenhum acesso, rota ou canal brasileiro. | `docs/specs/modulos/README.md`, seção Jurisdição | `aceita` (decisão do dono D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`) | CEO |

Pendiente asesor legal (sin decisión en este documento): retención de pagos, reembolsos y chargebacks, responsabilidad, Habeas Data del pagador, tipo de cuestionario PCI, tratamiento de reversos con DIAN (ver Q-4, Q-5, Q-10).

Objeciones del Crítico (`C-n`):
- C-1 Resuelto en código (Carlos 16/12): persistencia antes de 200 (LF-41; `apps/api/src/payments/wompi-routes.ts:238-256`) y mapeo a ledger M8 por #293 (`:257-268`). Pendiente solo la cobertura de fallo de base (T-2).
- C-2 Resuelto en código: `WOMPI_ENV` sin default (`apps/api/src/wompi/config.ts:40-41`). Pendiente de operación: verificar que cada despliegue define la variable (T-7).
- C-3 Colisión de ID: `docs/programa/catalogo-modulos.md:251` asigna "M21 — Wompi titular" a `M21-seguridad-conjunto.md` (seguridad OPS); `debate-cso.md:17` pide renumeración. Este módulo usa M9.
- C-4 Titular D1 vs conta administradora (`modulo-cambio-administradora.md:306`). Ver D-2.
- C-5 G-PAY con 3 criterios y 2 estados en el cluster. Ver D-8.
- C-6 Checklist Wompi duplicado: `docs/programa/checklist-onboarding-wompi-copropiedad.md` y `docs/integrations/checklist-onboarding-wompi-coproperty.md` (misma pauta). Consolidación pendiente (FIN-23).
- C-7 `checkout-signature` aceptaba `amountInCents` y `reference` del cliente (`wompi-routes.ts:67-80` en la versión anterior). Estado en `origin/main` ff72feced: la firma toma monto y moneda del intent (`wompi-routes.ts:108-150`). Cierre formal de la objeción lo decide el Crítico; la ruta de creación de intent sigue pendiente (M9-3). **Actualizado (Carlos 16/12):** resuelto en código y decidido (D-7). El cierre formal lo registra el Crítico.

## 12. Perguntas abertas

- Q-1 (CEO + CTO): ¿cuál es la entidad de entrada de M8 y el nombre canónico (`payment_intents` vs `payment_settlements`, `PaymentIntent` vs `payment_intent`)? Ver D-1. **Respuesta (Carlos, 16/12):** `payment_intents` = estado del checkout; `payment_settlement` (singular) = única entrada que M8 aplica (D-1).
- Q-2 (CEO + CFO): ¿el titular Wompi en L1 es el NIT de la copropiedad (D1) o la conta de la administradora (M31)? Ver D-2. **Respuesta (Carlos, 16/12):** NIT de la copropiedad (modelo a). La variante administradora queda `[PENDENTE-ASESOR]` (D-2).
- Q-3 (CEO): ¿autoriza corregir en E0 la persistencia del webhook antes de responder 200? Ver D-3. **Respuesta (Carlos, 16/12):** ya implementado: persistencia antes de 200 y `WOMPI_ENV` sin default (D-3).
- Q-4 (asesor legal): ¿cuál es el plazo de retención de registros de pagos, reversos y reembolsos? `[PENDENTE-ASESOR]`.
- Q-5 (asesor legal + CFO): ¿quién responde por reembolso o chargeback y en qué términos?
- Q-6 (CEO + CFO): ¿cuál es el estado canónico de G-PAY? Ver D-8. **Respuesta (Carlos, 16/12):** un gate G-PAY con 3 criterios, estado `abierto` (D-8).
- Q-7 (CTO): ¿se acepta casing interno minúsculo y campo `reference` en `payment_intents`? Ver D-4. **Respuesta (Carlos, 16/12):** sí, minúsculas internas; `reference` ya existe (D-4).
- Q-8 (CTO): el cuerpo de evento de Wompi no trae id; ¿se acepta `dedupe_key` compuesto y qué tolerancia de `timestamp` aplica? `[PENDENTE-ASESOR]` si requiere fuente legal; técnica en CTO. **Respuesta (Carlos, 16/12):** sí, `dedupe_key` compuesto y tolerancia ±300 s (`webhook.ts:73`). Decisión técnica, sin fuente legal.
- Q-9 (CTO): ¿cuáles son los límites numéricos de latencia y tasa para `POST /v1/payments/intents` y el webhook? Sin fuente hoy. **Respuesta (Carlos, 16/12):** `POST /v1/payments/intents` p95 ≤ 500 ms y 10/min por usuario; webhook p95 ≤ 1 s. Meta inicial, revisable con medición.
- Q-10 (asesor legal + CSO): ¿qué cuestionario PCI aplica (SAQ A o A-EP) y qué tratamiento de datos del pagador exige Habeas Data? `[PENDENTE-ASESOR]`.

## 13. Riscos e dependências (máx 5)

1. Liquidación a cartera conectada (#293, `settlement.ts`). Persistencia antes de 200 ya en código (D-3, aceptada). Riesgo residual: cobertura de fallo de base (T-2).
2. Monto y referencia: la firma usa el monto del intent (D-7, aceptada; `apps/api/src/payments/wompi-routes.ts:108-150`). Riesgo residual: la ruta de creación de intent aún no existe (M9-3).
3. Credenciales globales por entorno (`config.ts:12-16`, `:18-38`) y `WOMPI_ENV` obligatorio (`config.ts:40-41`): sin separación por copropiedad (G-PAY, D1).
4. Sin RLS real ni RBAC en rutas de pago (G-TENANT; `app.ts:179-184`).
5. Recibo confundido con factura DIAN (G-FISC) y evento sin id en el cuerpo de Wompi que exige dedupe compuesto (RN-5).

## 14. Fora de escopo

- Pagos salientes (G-BANK-MCP): dueño CEO. Estado: `pendente CEO` (D-12).
- Reembolsos automáticos: dueño CEO + asesor legal. Estado: `pendente CEO` (D-13; Q-4, Q-5).
- Bre-B (R49, sin evidencia de API Wompi en `docs/archive/2026-12/programa/critico-consolidado.md:138`): dueño CEO. Estado: fuera de alcance `[DECIDIDO-CEO 2026-12-10, revogável]` (D-14).
- Brasil (`BR`) fuera del sistema (D-O1). Dueño: CEO. Estado: `aceita` (D-15).

## 15. Backlog

- M9-1: migración de `payment_intents`, `payment_webhook_events`, `payment_settlement` con `coproperty_id`, RLS y restricciones de unicidad (RN-5). Épica E3. Depende de G-TENANT, ADR-001.
- M9-2: persistencia del webhook antes de 200, con outbox y reintento de Wompi si falla (RN-4, T-2). Épica E3. Depende de D-3 y G-PAY.
- M9-3: `POST /v1/payments/intents` con monto desde cargos de M8 y `Idempotency-Key` (RN-1, T-5). Épica E3. Depende de M8; D-7 ya decidida. Incluye el límite de 10/min por usuario (Q-9); prueba T-11. Estado: pendiente, la ruta no existe en `origin/main` ff72feced.
- M9-4: `coproperty_wompi_credentials` por `coproperty_id` y `WOMPI_ENV` obligatorio (RN-7, D-2). Épica E3. Depende de G-PAY (D1). `titular_kind` (D-2): contrato Zod a criar após spec pronto (código congelado em `frozen/m9-titular-kind`); la tabla sigue pendiente de G-PAY.
- M9-5: `createTransaction` desde el flujo de intent con `acceptance_token` vigente. No existe en `apps/api/src/wompi/client.ts` (solo `getMerchantAcceptance`). Épica E3. Depende de G-PAY.
- M9-6: tests T-1 a T-10 en CI con Postgres real. Épica E3. Depende de G-TENANT.
- M9-7: outbox `payment.settled` (D-9 `[DECIDIDO-CEO 2026-12-10, revogável]`; RN-3). Épica E3.
- M9-8: comprobante de pago no FE (RN-9). Épica E4. Depende de G-FISC y revisión asesor.

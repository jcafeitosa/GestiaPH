---
title: Módulo — Pagos del residente (app)
status: draft
locale_producto: es-CO
---

# Pagos de la cuota de administración en la app del residente

Los **copropietarios y residentes** deben poder **pagar la cuota de administración** (y cargos autorizados) desde la **app GestiaPH Residentes**, con trazabilidad hasta la **cartera** del conjunto y la **conciliación** de la administradora.

No usar “condominio” ni “taxa” en UI — ver [glossario es-CO](glossario-es-co.md).

## Alcance de pago in-app

| Concepto | ¿Pagable en app? |
| --- | --- |
| Cuota de administración (periodo vigente) | Sí |
| Cuotas extraordinarias aprobadas | Sí |
| Saldo en mora / capital acordado (acuerdo de pago) | Sí (según reglas) |
| Intereses y sanciones | Sí si están en estado de cuenta |
| Reservas zonas comunes (depósito) | Opcional fase 2 (pasarela misma) |
| Servicios terceros (multas tránsito, etc.) | No en v1 salvo integración explícita |

## Flujo residente (es-CO)

1. **Estado de cuenta** — saldo, detalle cargos, periodos, PDF descargable.
2. **Pagar** — monto total o parcial si la administradora lo permite.
3. **Medio de pago** — **Apple Pay** / **Google Pay** (app móvil), **PSE** u otros de la pasarela CO (ver abajo).
4. **Confirmación** — comprobante in-app + email; estado *En proceso* → *Aplicado* cuando concilie.
5. **Paz y salvo** — disponible cuando reglas de cartera lo indiquen (sin adeudos según política).

## Medios de pago (Colombia)

**Pasarela adoptada:** [Wompi](https://wompi.co/) (Colombia). Implementación: [integracion-wompi.md](../engineering/integracion-wompi.md). La abstracción interna `PaymentGateway` puede quedarse como interfaz; el adapter de producción es **Wompi**.

| Medio | Uso en GestiaPH |
| --- | --- |
| **Apple Pay** | **App iOS** — pago en un toque; tarjeta tokenizada vía pasarela (sin PAN en GestiaPH) |
| **Google Pay** | **App Android** — idem |
| **PSE** | Siempre visible — débito desde banco; muchos residentes sin wallet configurada |
| **Nequi / Bancolombia** | Fase 2 si la pasarela los expone como método aparte |
| Tarjeta (formulario hosted) | Fallback web o cuando wallet no disponible |
| Transferencia manual | Fuera de pasarela; contador concilia con soporte |

### Apple Pay y Google Pay (diseño)

**Principio:** las wallets son la **opción principal en móvil** cuando el dispositivo y el comercio (NIT/cuenta del conjunto en la pasarela) lo permitan; **PSE** queda como alternativa explícita (“Pagar con mi banco”).

| Capa | Responsabilidad |
| --- | --- |
| **App residente** | Botones nativos Apple Pay / Google Pay; monto y `PaymentIntent` vienen del **API** (servidor) |
| **Wompi** | Tokenización, 3DS si aplica, settlement, webhook `transaction.updated` |
| **API GestiaPH** | Crear `PaymentIntent`, validar saldo pagable, registrar `PaymentSettlement`, aplicar cartera |
| **GestiaPH** | **Nunca** almacenar PAN, CVV ni claves wallet; solo ids de pasarela y metadatos de auditoría |

**Plataforma:**

| Superficie | Apple Pay | Google Pay |
| --- | --- | --- |
| **App nativa Swift / Kotlin** (**canónico** CEO 2026-12-08) | PassKit + SDK pasarela | Google Pay API + SDK pasarela |
| PWA / navegador | Solo demo Capa A; no promesa GA pagos | Idem |

**Copy UI (es-CO):** mantener marcas **Apple Pay** / **Google Pay** según guías de marca; subtítulo “Pago seguro con tu banco o tarjeta guardada”.

**Disponibilidad:** depende del **contrato pasarela + banco adquirente** del conjunto **[O]** — en onboarding administradora, validar que el método wallet esté habilitado antes de mostrar el botón (feature flag por `coproperty_id`).

**Split de fondos:** el dinero debe entrar a la **cuenta bancaria del conjunto** (o recaudo designado por administradora), no a GestiaPH — salvo comisión SaaS facturada aparte al administrador.

## Flujo técnico (backend)

```text
Residente app (Apple/Google Pay o PSE)
  → API: POST /payments/intents (monto servidor, unit_id, idempotency-key)
  → Pasarela: client_secret / URL PSE / wallet token
  → Usuario autoriza en wallet o banco
  → Webhook pasarela → PaymentSettlement
  → LedgerAllocation → cartera → comprobante → **comprobante contable** (libro)
```

Entidades sugeridas:

- `BillingCharge` — cargo a unidad (periodo, concepto, monto).
- `AccountStatement` — vista agregada por unidad/periodo.
- `PaymentIntent` — idempotency key, monto, gateway, `payment_method` (`apple_pay` \| `google_pay` \| `pse` \| `card`), estado.
- `PaymentSettlement` — webhook confirmado, referencia banco.
- `LedgerAllocation` — aplicación a cargos (orden: mora → vigente → extraordinaria).

Reglas críticas:

- **Idempotencia** en webhooks (duplicados pasarela).
- **No confiar** en el cliente por monto: servidor calcula saldo pagable.
- **Auditoría** de reversos (solo rol contador, motivo obligatorio).

## Roles y permisos

| Actor | Acción |
| --- | --- |
| Residente / copropietario | Pagar unidades vinculadas a su cuenta |
| Administrador PH | Configurar conceptos, periodos, bloqueos, acuerdos |
| Contador | Conciliar, reversar, cerrar periodo, export |
| Empresa administradora | Vista consolidada mora/recaudo; no pagar “por” residente sin trazabilidad |

## Experiencia móvil (mínimo viable)

- Pantalla **Pagar**: botones **Apple Pay** (iOS) y **Google Pay** (Android) arriba; enlace **Pagar con PSE**.
- Push: “Tienes saldo pendiente de administración”.
- Deep link a estado de cuenta.
- Historial de pagos y comprobantes (incluye método: Apple Pay, Google Pay, PSE).
- Modo offline: **solo consulta**; pago requiere red.

## Relación contable y DIAN

- Cada `PaymentSettlement` (Wompi aprobado) dispara **comprobante de recaudo** en el libro de la copropiedad ([modulo-contabilidad-dian-niif.md](modulo-contabilidad-dian-niif.md)).
- La **factura electrónica DIAN** de la cuota de administración se emite en el ciclo de causación/facturación (puede ser antes del pago); el comprobante Wompi **no sustituye** la factura DIAN.
- El residente ve en app: estado de cuenta, **PDF factura DIAN** (si aplica), comprobante de pago Wompi.

## Seguridad y cumplimiento

- PCI: no almacenar PAN; tokenización pasarela; wallets reducen alcance PCI (SAQ A EP típico con hosted fields — confirmar con pasarela y QSA).
- Cumplir [Human Interface Guidelines Apple Pay](https://developer.apple.com/apple-pay/) y branding Google Pay al mostrar botones.
- Habeas Data: minimizar datos en logs de pago.
- Fraude: límites por transacción, velocity por unidad, alertas mora inusual.

## Fases

| Fase | Alcance |
| --- | --- |
| **P1** | Estado de cuenta + **Apple Pay + Google Pay** (app) + **PSE** + webhooks + cartera + comprobante |
| **P2** | Nequi/Bancolombia, pagos parciales, acuerdos de pago, tarjeta hosted en web |
| **P3** | Paz y salvo automático, recordatorios WhatsApp, conciliación bancaria contable |

**P1** es requisito junto con [módulo empresa administradora](modulo-empresa-administradora.md) fase B.

## Referencias

- [Contabilidad DIAN + NIIF](modulo-contabilidad-dian-niif.md)
- [Empresa administradora](modulo-empresa-administradora.md)
- [Mercado inicial Colombia](mercado-inicial-colombia.md)
- [Competencia PH Colombia](competencia-ph-colombia.md)

---

---
title: Módulo — Pagos del residente (app)
status: draft
locale_producto: es-CO
---

# Pagos de la cuota de administración en la app del residente

Los **copropietarios y residentes** deben poder **pagar la cuota de administración** (y cargos autorizados) desde la **app GestiaPH Residentes**, con trazabilidad hasta la **cartera** del conjunto y la **conciliación** de la administradora.

No usar “condominio” ni “taxa” en UI — ver [glossario es-CO](glossario-es-co.md).

## Alcance de pago in-app

| Concepto | ¿Pagable en app? |
| --- | --- |
| Cuota de administración (periodo vigente) | Sí |
| Cuotas extraordinarias aprobadas | Sí |
| Saldo en mora / capital acordado (acuerdo de pago) | Sí (según reglas) |
| Intereses y sanciones | Sí si están en estado de cuenta |
| Reservas zonas comunes (depósito) | Opcional fase 2 (pasarela misma) |
| Servicios terceros (multas tránsito, etc.) | No en v1 salvo integración explícita |

## Flujo residente (es-CO)

1. **Estado de cuenta** — saldo, detalle cargos, periodos, PDF descargable.
2. **Pagar** — monto total o parcial si la administradora lo permite.
3. **Medio de pago** — **Apple Pay** / **Google Pay** (app móvil), **PSE** u otros de la pasarela CO (ver abajo).
4. **Confirmación** — comprobante in-app + email; estado *En proceso* → *Aplicado* cuando concilie.
5. **Paz y salvo** — disponible cuando reglas de cartera lo indiquen (sin adeudos según política).

## Medios de pago (Colombia)

**Pasarela adoptada:** [Wompi](https://wompi.co/) (Colombia). Implementación: [integracion-wompi.md](../engineering/integracion-wompi.md). La abstracción interna `PaymentGateway` puede quedarse como interfaz; el adapter de producción es **Wompi**.

| Medio | Uso en GestiaPH |
| --- | --- |
| **Apple Pay** | **App iOS** — pago en un toque; tarjeta tokenizada vía pasarela (sin PAN en GestiaPH) |
| **Google Pay** | **App Android** — idem |
| **PSE** | Siempre visible — débito desde banco; muchos residentes sin wallet configurada |
| **Nequi / Bancolombia** | Fase 2 si la pasarela los expone como método aparte |
| Tarjeta (formulario hosted) | Fallback web o cuando wallet no disponible |
| Transferencia manual | Fuera de pasarela; contador concilia con soporte |

### Apple Pay y Google Pay (diseño)

**Principio:** las wallets son la **opción principal en móvil** cuando el dispositivo y el comercio (NIT/cuenta del conjunto en la pasarela) lo permitan; **PSE** queda como alternativa explícita (“Pagar con mi banco”).

| Capa | Responsabilidad |
| --- | --- |
| **App residente** | Botones nativos Apple Pay / Google Pay; monto y `PaymentIntent` vienen del **API** (servidor) |
| **Wompi** | Tokenización, 3DS si aplica, settlement, webhook `transaction.updated` |
| **API GestiaPH** | Crear `PaymentIntent`, validar saldo pagable, registrar `PaymentSettlement`, aplicar cartera |
| **GestiaPH** | **Nunca** almacenar PAN, CVV ni claves wallet; solo ids de pasarela y metadatos de auditoría |

**Plataforma:**

| Superficie | Apple Pay | Google Pay |
| --- | --- | --- |
| App nativa / wrapper (recomendado) | PassKit + SDK pasarela | Google Pay API + SDK pasarela |
| PWA / navegador | Safari: Payment Request API si pasarela soporta; no depender solo de web en v1 | Chrome Android: Payment Request / botón G Pay |

**Copy UI (es-CO):** mantener marcas **Apple Pay** / **Google Pay** según guías de marca; subtítulo “Pago seguro con tu banco o tarjeta guardada”.

**Disponibilidad:** depende del **contrato pasarela + banco adquirente** del conjunto **[O]** — en onboarding administradora, validar que el método wallet esté habilitado antes de mostrar el botón (feature flag por `coproperty_id`).

**Split de fondos:** el dinero debe entrar a la **cuenta bancaria del conjunto** (o recaudo designado por administradora), no a GestiaPH — salvo comisión SaaS facturada aparte al administrador.

## Flujo técnico (backend)

```text
Residente app (Apple/Google Pay o PSE)
  → API: POST /payments/intents (monto servidor, unit_id, idempotency-key)
  → Pasarela: client_secret / URL PSE / wallet token
  → Usuario autoriza en wallet o banco
  → Webhook pasarela → PaymentSettlement
  → LedgerAllocation → cartera → comprobante → **comprobante contable** (libro)
```

Entidades sugeridas:

- `BillingCharge` — cargo a unidad (periodo, concepto, monto).
- `AccountStatement` — vista agregada por unidad/periodo.
- `PaymentIntent` — idempotency key, monto, gateway, `payment_method` (`apple_pay` \| `google_pay` \| `pse` \| `card`), estado.
- `PaymentSettlement` — webhook confirmado, referencia banco.
- `LedgerAllocation` — aplicación a cargos (orden: mora → vigente → extraordinaria).

Reglas críticas:

- **Idempotencia** en webhooks (duplicados pasarela).
- **No confiar** en el cliente por monto: servidor calcula saldo pagable.
- **Auditoría** de reversos (solo rol contador, motivo obligatorio).

## Roles y permisos

| Actor | Acción |
| --- | --- |
| Residente / copropietario | Pagar unidades vinculadas a su cuenta |
| Administrador PH | Configurar conceptos, periodos, bloqueos, acuerdos |
| Contador | Conciliar, reversar, cerrar periodo, export |
| Empresa administradora | Vista consolidada mora/recaudo; no pagar “por” residente sin trazabilidad |

## Experiencia móvil (mínimo viable)

- Pantalla **Pagar**: botones **Apple Pay** (iOS) y **Google Pay** (Android) arriba; enlace **Pagar con PSE**.
- Push: “Tienes saldo pendiente de administración”.
- Deep link a estado de cuenta.
- Historial de pagos y comprobantes (incluye método: Apple Pay, Google Pay, PSE).
- Modo offline: **solo consulta**; pago requiere red.

## Relación contable y DIAN

- Cada `PaymentSettlement` (Wompi aprobado) dispara **comprobante de recaudo** en el libro de la copropiedad ([modulo-contabilidad-dian-niif.md](modulo-contabilidad-dian-niif.md)).
- La **factura electrónica DIAN** de la cuota de administración se emite en el ciclo de causación/facturación (puede ser antes del pago); el comprobante Wompi **no sustituye** la factura DIAN.
- El residente ve en app: estado de cuenta, **PDF factura DIAN** (si aplica), comprobante de pago Wompi.

## Seguridad y cumplimiento

- PCI: no almacenar PAN; tokenización pasarela; wallets reducen alcance PCI (SAQ A EP típico con hosted fields — confirmar con pasarela y QSA).
- Cumplir [Human Interface Guidelines Apple Pay](https://developer.apple.com/apple-pay/) y branding Google Pay al mostrar botones.
- Habeas Data: minimizar datos en logs de pago.
- Fraude: límites por transacción, velocity por unidad, alertas mora inusual.

## Fases

| Fase | Alcance |
| --- | --- |
| **P1** | Estado de cuenta + **Apple Pay + Google Pay** (app) + **PSE** + webhooks + cartera + comprobante |
| **P2** | Nequi/Bancolombia, pagos parciales, acuerdos de pago, tarjeta hosted en web |
| **P3** | Paz y salvo automático, recordatorios WhatsApp, conciliación bancaria contable |

**P1** es requisito junto con [módulo empresa administradora](modulo-empresa-administradora.md) fase B.

## Referencias

- [Contabilidad DIAN + NIIF](modulo-contabilidad-dian-niif.md)
- [Empresa administradora](modulo-empresa-administradora.md)
- [Mercado inicial Colombia](mercado-inicial-colombia.md)
- [Competencia PH Colombia](competencia-ph-colombia.md)

---

---
title: Módulo — Pagos del residente (app)
status: draft
locale_producto: es-CO
---

# Pagos de la cuota de administración en la app del residente

Los **copropietarios y residentes** deben poder **pagar la cuota de administración** (y cargos autorizados) desde la **app GestiaPH Residentes**, con trazabilidad hasta la **cartera** del conjunto y la **conciliación** de la administradora.

No usar “condominio” ni “taxa” en UI — ver [glossario es-CO](glossario-es-co.md).

## Alcance de pago in-app

| Concepto | ¿Pagable en app? |
| --- | --- |
| Cuota de administración (periodo vigente) | Sí |
| Cuotas extraordinarias aprobadas | Sí |
| Saldo en mora / capital acordado (acuerdo de pago) | Sí (según reglas) |
| Intereses y sanciones | Sí si están en estado de cuenta |
| Reservas zonas comunes (depósito) | Opcional fase 2 (pasarela misma) |
| Servicios terceros (multas tránsito, etc.) | No en v1 salvo integración explícita |

## Flujo residente (es-CO)

1. **Estado de cuenta** — saldo, detalle cargos, periodos, PDF descargable.
2. **Pagar** — monto total o parcial si la administradora lo permite.
3. **Medio de pago** — **Apple Pay** / **Google Pay** (app móvil), **PSE** u otros de la pasarela CO (ver abajo).
4. **Confirmación** — comprobante in-app + email; estado *En proceso* → *Aplicado* cuando concilie.
5. **Paz y salvo** — disponible cuando reglas de cartera lo indiquen (sin adeudos según política).

## Medios de pago (Colombia)

**Pasarela adoptada:** [Wompi](https://wompi.co/) (Colombia). Implementación: [integracion-wompi.md](../engineering/integracion-wompi.md). La abstracción interna `PaymentGateway` puede quedarse como interfaz; el adapter de producción es **Wompi**.

| Medio | Uso en GestiaPH |
| --- | --- |
| **Apple Pay** | **App iOS** — pago en un toque; tarjeta tokenizada vía pasarela (sin PAN en GestiaPH) |
| **Google Pay** | **App Android** — idem |
| **PSE** | Siempre visible — débito desde banco; muchos residentes sin wallet configurada |
| **Nequi / Bancolombia** | Fase 2 si la pasarela los expone como método aparte |
| Tarjeta (formulario hosted) | Fallback web o cuando wallet no disponible |
| Transferencia manual | Fuera de pasarela; contador concilia con soporte |

### Apple Pay y Google Pay (diseño)

**Principio:** las wallets son la **opción principal en móvil** cuando el dispositivo y el comercio (NIT/cuenta del conjunto en la pasarela) lo permitan; **PSE** queda como alternativa explícita (“Pagar con mi banco”).

| Capa | Responsabilidad |
| --- | --- |
| **App residente** | Botones nativos Apple Pay / Google Pay; monto y `PaymentIntent` vienen del **API** (servidor) |
| **Wompi** | Tokenización, 3DS si aplica, settlement, webhook `transaction.updated` |
| **API GestiaPH** | Crear `PaymentIntent`, validar saldo pagable, registrar `PaymentSettlement`, aplicar cartera |
| **GestiaPH** | **Nunca** almacenar PAN, CVV ni claves wallet; solo ids de pasarela y metadatos de auditoría |

**Plataforma:**

| Superficie | Apple Pay | Google Pay |
| --- | --- | --- |
| App nativa / wrapper (recomendado) | PassKit + SDK pasarela | Google Pay API + SDK pasarela |
| PWA / navegador | Safari: Payment Request API si pasarela soporta; no depender solo de web en v1 | Chrome Android: Payment Request / botón G Pay |

**Copy UI (es-CO):** mantener marcas **Apple Pay** / **Google Pay** según guías de marca; subtítulo “Pago seguro con tu banco o tarjeta guardada”.

**Disponibilidad:** depende del **contrato pasarela + banco adquirente** del conjunto **[O]** — en onboarding administradora, validar que el método wallet esté habilitado antes de mostrar el botón (feature flag por `coproperty_id`).

**Split de fondos:** el dinero debe entrar a la **cuenta bancaria del conjunto** (o recaudo designado por administradora), no a GestiaPH — salvo comisión SaaS facturada aparte al administrador.

## Flujo técnico (backend)

```text
Residente app (Apple/Google Pay o PSE)
  → API: POST /payments/intents (monto servidor, unit_id, idempotency-key)
  → Pasarela: client_secret / URL PSE / wallet token
  → Usuario autoriza en wallet o banco
  → Webhook pasarela → PaymentSettlement
  → LedgerAllocation → cartera → comprobante → **comprobante contable** (libro)
```

Entidades sugeridas:

- `BillingCharge` — cargo a unidad (periodo, concepto, monto).
- `AccountStatement` — vista agregada por unidad/periodo.
- `PaymentIntent` — idempotency key, monto, gateway, `payment_method` (`apple_pay` \| `google_pay` \| `pse` \| `card`), estado.
- `PaymentSettlement` — webhook confirmado, referencia banco.
- `LedgerAllocation` — aplicación a cargos (orden: mora → vigente → extraordinaria).

Reglas críticas:

- **Idempotencia** en webhooks (duplicados pasarela).
- **No confiar** en el cliente por monto: servidor calcula saldo pagable.
- **Auditoría** de reversos (solo rol contador, motivo obligatorio).

## Roles y permisos

| Actor | Acción |
| --- | --- |
| Residente / copropietario | Pagar unidades vinculadas a su cuenta |
| Administrador PH | Configurar conceptos, periodos, bloqueos, acuerdos |
| Contador | Conciliar, reversar, cerrar periodo, export |
| Empresa administradora | Vista consolidada mora/recaudo; no pagar “por” residente sin trazabilidad |

## Experiencia móvil (mínimo viable)

- Pantalla **Pagar**: botones **Apple Pay** (iOS) y **Google Pay** (Android) arriba; enlace **Pagar con PSE**.
- Push: “Tienes saldo pendiente de administración”.
- Deep link a estado de cuenta.
- Historial de pagos y comprobantes (incluye método: Apple Pay, Google Pay, PSE).
- Modo offline: **solo consulta**; pago requiere red.

## Relación contable y DIAN

- Cada `PaymentSettlement` (Wompi aprobado) dispara **comprobante de recaudo** en el libro de la copropiedad ([modulo-contabilidad-dian-niif.md](modulo-contabilidad-dian-niif.md)).
- La **factura electrónica DIAN** de la cuota de administración se emite en el ciclo de causación/facturación (puede ser antes del pago); el comprobante Wompi **no sustituye** la factura DIAN.
- El residente ve en app: estado de cuenta, **PDF factura DIAN** (si aplica), comprobante de pago Wompi.

## Seguridad y cumplimiento

- PCI: no almacenar PAN; tokenización pasarela; wallets reducen alcance PCI (SAQ A EP típico con hosted fields — confirmar con pasarela y QSA).
- Cumplir [Human Interface Guidelines Apple Pay](https://developer.apple.com/apple-pay/) y branding Google Pay al mostrar botones.
- Habeas Data: minimizar datos en logs de pago.
- Fraude: límites por transacción, velocity por unidad, alertas mora inusual.

## Fases

| Fase | Alcance |
| --- | --- |
| **P1** | Estado de cuenta + **Apple Pay + Google Pay** (app) + **PSE** + webhooks + cartera + comprobante |
| **P2** | Nequi/Bancolombia, pagos parciales, acuerdos de pago, tarjeta hosted en web |
| **P3** | Paz y salvo automático, recordatorios WhatsApp, conciliación bancaria contable |

**P1** es requisito junto con [módulo empresa administradora](modulo-empresa-administradora.md) fase B.

## Referencias

- [Contabilidad DIAN + NIIF](modulo-contabilidad-dian-niif.md)
- [Empresa administradora](modulo-empresa-administradora.md)
- [Mercado inicial Colombia](mercado-inicial-colombia.md)
- [Competencia PH Colombia](competencia-ph-colombia.md)
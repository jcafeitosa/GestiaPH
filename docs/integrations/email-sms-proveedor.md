---
title: Email y SMS: decisión de proveedor (G-COMMS-EMAIL-SMS)
status: proposed
locale_engineering: es
locale_ui_examples: es-CO
---

# Email y SMS: decisión de proveedor para Colombia

**Recomendación única: Twilio para SMS**, con tres condiciones que deben cumplirse antes de habilitar el canal (sección 5). Este documento no elige proveedor de email: ese punto queda abierto y se trata en una tarjeta aparte (sección 4).

Estado: `proposed`. La aceptación la dan CTO y CFO, según el gate G-COMMS-EMAIL-SMS de [ADR-020](../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md).

## 1. Qué decide este documento

- **Gate:** G-COMMS-EMAIL-SMS (ADR-020, tabla de gates). Dueños: CTO y CFO.
- **Bloquea:** SMS para OTP (M36 D-5), SMS de urgencia (M6 D-4) y email de canal (M19 D-6). Hoy el OTP sale solo por email y el email de verificación usa SMTP de Gmail (ver [email.md](email.md)).
- **Regla de ADR-020, ítem 5:** antes de cualquier código, el proveedor necesita línea en el catálogo, documentación oficial y versión latest estable.

## 2. Criterios

| Criterio | Qué se pidió comprobar |
| --- | --- |
| Precio en Colombia | Tarifa publicada por el proveedor para destino Colombia, con moneda |
| Soporte SMS en Colombia | Remitente permitido, ruta a operadores, requisitos de registro |
| DPA y Ley 1581 | DPA vigente y mecanismo de transferencia internacional (artículo 26) |
| SDK | Paquete oficial en npm y versión latest estable |

## 3. Comparación

| Criterio | Twilio | Infobip | Amazon SNS (SMS) y SES (email) |
| --- | --- | --- | --- |
| **Precio SMS Colombia** | Publicado: 0,0525 a 0,0592 por segmento. La moneda no está confirmada en la fuente (se asume USD) | No publicado para Colombia. Solo calculadora global; requiere cotización | No publicado para Colombia en las fuentes consultadas |
| **Precio email** | No comparado (SendGrid no evaluado en este documento) | No comparado | SES: 0,16 (Essentials), 0,22 (Pro) y 0,23 (Enterprise) USD por 1.000 emails; Pro y Enterprise tienen cuota mensual por cuenta y región |
| **SMS en Colombia** | Remitente alfanumérico **no soportado** en Colombia. Requiere short code (4 a 10 semanas, consentimiento expreso) o número internacional. Para OTP, Twilio recomienda Verify | Declara conexión directa con los operadores móviles de Colombia (incluye Claro) y oficina local en Bogotá. Es afirmación del proveedor, no verificada de forma independiente | No verificado |
| **DPA y transferencia** | DPA con Data Privacy Framework, BCR y SCC de la UE, según orden de precedencia de la DPA. Proveedor con sede en EE. UU. | DPA online: datos en UE/EEE por defecto; transferencias fuera del área requieren instrucción del cliente y cláusulas contractuales (DTA/SCC según el caso) | AWS DPA aplicable de forma global (AWS Service Terms) |
| **SDK (npm, versión latest)** | `twilio` 6.4.1 | `@infobip-api/sdk` 0.3.2. Falta confirmar que es el SDK oficial de Infobip | `@aws-sdk/client-sns` 3.1191.0 y `@aws-sdk/client-sesv2` 3.1191.0 |

Lectura: solo Twilio tiene tarifa de SMS para Colombia y reglas de remitente documentadas por el propio proveedor. Infobip es la alternativa con mejor alcance operativo declarado en Colombia, pero sin precio público. AWS SNS no tiene tarifa de Colombia verificada.

## 4. Recomendación

**Twilio para SMS.** Motivos:

- Es el único de los tres con tarifa publicada para Colombia, que permite calcular costo por mensaje y presentarlo al CFO.
- Documenta las reglas de remitente y de consentimiento de Colombia en su guía oficial.
- Tiene producto de verificación (Verify) para OTP, que es el caso de uso más urgente.

Contrapartidas que aceptamos:

- **Sin remitente alfanumérico:** el SMS saldrá desde un short code. Solicitud, plazo de 4 a 10 semanas y congelamiento de operadores de diciembre a mediados de enero.
- **Costo del short code:** setup de 1.200 y mensual de 2.300 a 8.200. La fuente no indica la moneda ni la unidad.
- **Dato contradictorio:** la página de remitente por defecto de Twilio menciona "Hoot Hoot" para Colombia. Otra página de Twilio marca Colombia como "No" para remitente alfanumérico. Confirmar con soporte de Twilio antes de usar cualquiera de las dos afirmaciones.

**Cuándo reabrir la decisión:** si Infobip cotiza Colombia por debajo de Twilio y confirma remitente alfanumérico o short code con plazo menor, se compara de nuevo con la misma tabla.

**Email: no decidido aquí.** Como referencia de precio, SES cuesta entre 0,10 y 0,23 USD por 1.000 emails. Falta elegir proveedor de email con la misma tabla, incluido SendGrid, antes de que el canal salga de OTP.

## 5. Condiciones antes de habilitar SMS

1. **Base legal de la transferencia (Ley 1581, artículo 26).** Los tres proveedores procesan fuera de Colombia. La búsqueda no confirmó si un contrato basta o si hace falta una excepción del artículo 26 o una declaración de conformidad de la SIC. Pasar por `privacy-habeas-data` y `legal-co` antes de activar.
2. **Remitente:** iniciar la solicitud de short code y, mientras tanto, usar Verify solo para OTP. El precio de Verify en Colombia no fue verificado.
3. **Costo aprobado por el CFO en COP.** Las tarifas de Twilio están en USD (moneda asumida). Falta tipo de cambio y costo mensual estimado con volumen real.
4. **Consentimiento y horario:** respetar consentimiento expreso y el horario de G-LEGAL-COMMS-HORARIO antes de cualquier envío comercial.

## 6. Qué no está verificado

- Tarifa de SMS para Colombia de Infobip y de Amazon SNS (no publicada en las fuentes consultadas).
- Moneda de la tarifa de Twilio y precio de Verify en Colombia.
- Que `@infobip-api/sdk` sea el SDK oficial de Infobip.
- Requisitos de Node mínimo de cada SDK (no revisado en este documento).
- Listado vigente de países con nivel adecuado de la SIC. La fuente encontrada es la Circular 005 de 2017.
- Cobertura de Infobip en Colombia: solo afirmaciones del proveedor.

## 7. Fuentes

- Twilio, tarifas SMS Colombia: https://www.twilio.com/en-us/sms/pricing/co
- Twilio, archivo de tarifas (CSV): https://www.twilio.com/content/dam/twilio-com/pricing-data/en/csv/PMded94a0dae30eaaec0f115f22859bd38_SMSPricing.csv
- Twilio, guía SMS Colombia: https://www.twilio.com/en-us/guidelines/co/sms
- Twilio, guía short code Colombia: https://www.twilio.com/en-us/guidelines/co/short-code
- Twilio, costo de short code: https://help.twilio.com/articles/226460288-How-much-does-a-Short-Code-cost-
- Twilio, remitente alfanumérico internacional: https://help.twilio.com/articles/223133767-International-support-for-Alphanumeric-Sender-ID
- Twilio, DPA: https://www.twilio.com/en-us/legal/data-protection-addendum
- Twilio, evaluación de impacto de transferencias: https://support.twilio.com/hc/en-us/articles/4407117654555-Transfer-Impact-Assessment-Twilio-s-Onward-Data-Transfers
- Infobip, DPA: https://www.infobip.com/data-processing-agreement
- Infobip, conexión directa con Claro Colombia: https://www.infobip.com/news/direct-connection-to-claro-colombia-established
- Infobip, SMS de dos vías en Colombia: https://www.infobip.com/news/colombia-portugal-and-bahrain-covered-with-2-way-sms
- Infobip, oficina en Bogotá: https://www.infobip.com/offices/colombia-bogota
- Infobip, precios SMS (calculadora global): https://www.infobip.com/sms/pricing
- Amazon SNS, precios SMS: https://aws.amazon.com/sns/sms-pricing/
- AWS, facturación SMS: https://docs.aws.amazon.com/sms-voice/latest/userguide/sms-billing.html
- Amazon SES, precios: https://aws.amazon.com/ses/pricing/
- AWS, DPA: https://docs.aws.amazon.com/whitepapers/latest/navigating-gdpr-compliance/aws-data-processing-addendum-dpa.html
- SIC, Circular 005 de 2017 (copia del normograma): https://normograma.dian.gov.co/dian/compilacion/docs/circular_superindustria_0005_2017.htm
- npm: [twilio](https://www.npmjs.com/package/twilio), [@infobip-api/sdk](https://www.npmjs.com/package/@infobip-api/sdk), [@aws-sdk/client-sns](https://www.npmjs.com/package/@aws-sdk/client-sns), [@aws-sdk/client-sesv2](https://www.npmjs.com/package/@aws-sdk/client-sesv2)

Las fuentes de Twilio y Infobip son documentación del proveedor y pueden cambiar. Revisarlas antes de la aceptación.

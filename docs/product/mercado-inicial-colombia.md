---
title: Mercado inicial — Colombia
status: accepted
locale_producto: es-CO
---

# Mercado inicial: Colombia

**Marca:** **GestiaPH** ([marca-gestiaph.md](marca-gestiaph.md)). **Mercado:** Colombia primeiro; arquitetura multi-tenant preparada para outros países depois.

## Segmento

- **Propiedad horizontal (PH)** y **copropiedades** (conjuntos residenciales cerrados, edificios).
- Comprador principal: **administrador de propiedad horizontal** (a menudo varias copropiedades en una cuenta).
- Usuarios: **copropietarios**, **residentes**, **portería**, empleados del conjunto.

Marco de referencia: **Ley 675 de 2001** (régimen de PH); plazos y trazabilidad en **PQRS** alineados a norma — validar con asesor jurídico antes de prometer cumplimiento.

## Lenguaje de producto (obligatorio)

| Usar (es-CO) | No usar en UI/copy CO |
| --- | --- |
| Propiedad horizontal, PH, copropiedad, conjunto | Condomínio, síndico (BR) |
| Cuota de administración | Taxa de condomínio |
| PQRS (peticiones, quejas, reclamos, sugerencias) | SAC, ticket genérico sin radicado |
| Portería | Portaria |
| Copropietario / residente | Morador (BR) |
| Asamblea de copropietarios | Assembleia |
| Paz y salvo | Quitação (BR) |

**Idioma:** textos voltados ao usuário em **español (Colombia)** (`es-CO`). Documentação interna de engenharia pode permanecer em PT-BR até haver política única.

**Moneda y zona horaria por defecto:** COP, `America/Bogota`.

## Módulos prioritários (ordem de valor no mercado)

1. **Portería y control de acceso** — visitantes, QR, correspondencia, integración IoT (MQTT).
2. **PQRS** — radicado, plazos, asignación y historial; **calificación opcional** del servicio por el residente al cierre (1–5, paridad [SIPHO](auditoria-sipho-sitio-completo-vs-gestiaph.md) PQRS/paquetería/reservas; agregado en dashboard M14; no sustituye encuesta M17).
3. **Comunicaciones** — avisos al conjunto (WhatsApp/correo cuando exista integración).
4. **Reservas** — zonas comunes.
5. **Asambleas** — convocatoria, quórum, votación, acta (fase posterior).
6. **Cartera** — cuotas, estados de cuenta (fase posterior; integración contable tipo **Siigo Nube** es expectativa del mercado).

## Referencia competitiva (no copiar marcas)

PH Fácil, Propi, Conjunto Cerrado App, ComunidadFeliz Colombia, Admina — usar só para entender expectativa de módulos y precios; diferenciar por IoT, neutralidade da marca y arquitetura multi-tenant.

## Implicações técnicas

- Tenant = **copropiedad** (conjunto); isolamento estricto entre conjuntos.
- Identificadores de dominio en código: preferir inglés (`coproperty_id`, `unit_id`); etiquetas UI en `es-CO`.
- Facturación electrónica y medios de pago locales: planificar como integraciones CO, no hardcode en el núcleo.

## Agentes

Antes de features de producto, leer este documento y [glossario es-CO](../product/glossario-es-co.md). Nuevas pantallas o APIs expuestas al usuario deben usar terminología CO.
---
title: Mercado inicial — Colombia
status: accepted
locale_producto: es-CO
---

# Mercado inicial: Colombia

> **Visão de mercado, não estado do produto (2026-12-14).** Este documento descreve o mercado que queremos atender e a direção do produto. O que existe hoje está na [matriz spec × código](../archive/2026-12/programa/matriz-spec-codigo-2026-12-10.md) e no [índice de módulos](../modulos/README.md). Pagamentos, DIAN e NIIF são **visão** até fechar os gates G-PAY e G-FISC; não são promessa do site nem da proposta comercial.

**Marca:** **GestiaPH** ([marca-gestiaph.md](marca-gestiaph.md)). **Mercado:** **Colombia exclusivo en producto** (software **100 % colombiano**: contabilidad, **DIAN**, **NIIF**, PH, operación y pagos locales). Arquitectura multi-tenant preparada para otros países **solo después** de dominar CO.

## Segmento

- **Propiedad horizontal (PH)** y **copropiedades** (conjuntos residenciales cerrados, edificios).
- **Comprador principal:** **empresa administradora de propiedad horizontal** (gestiona **varios conjuntos** en una sola operación). El administrador de un solo conjunto sigue siendo usuario clave, pero el producto se diseña **administradora-first**.
- Usuarios: **copropietarios**, **residentes** (con **pago de la cuota de administración en la app**), **portería**, empleados del conjunto, contadores de la administradora.

Documentación: [empresa administradora](modulo-empresa-administradora.md) · [pagos residente](modulo-pagos-residente.md) · [contabilidad DIAN + NIIF](modulo-contabilidad-dian-niif.md).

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

## Módulos prioritários (visão de mercado; estado real por módulo no [índice](../modulos/README.md))

1. **Portería y control de acceso** — visitantes, QR, correspondencia; **hardware ZKTeco, Hikvision, Dahua, HID Global y Suprema** + bus MQTT ([modulo-control-acceso-hardware.md](modulo-control-acceso-hardware.md)).
2. **PQRS** — radicado, plazos, asignación y historial; **calificación opcional** del servicio por el residente al cierre (1–5, paridad [SIPHO](auditoria-sipho-sitio-completo-vs-gestiaph.md) PQRS/paquetería/reservas; agregado en dashboard M14; no sustituye encuesta M17).
3. **Comunicaciones** — avisos al conjunto (WhatsApp/correo cuando exista integración).
4. **Reservas** — zonas comunes.
5. **Asambleas** — convocatoria, quórum, votación, acta (fase posterior).
6. **Cartera y recaudo** — cuotas, estados de cuenta, **pagos en app** ([modulo-pagos-residente.md](modulo-pagos-residente.md) + Wompi); conciliación y **paz y salvo**; causación al libro contable.
7. **Contabilidad + DIAN + NIIF** — facturación electrónica, estados financieros y **paquete de asamblea en un clic** ([modulo-contabilidad-dian-niif.md](modulo-contabilidad-dian-niif.md)).
8. **Empresa administradora** — multi-conjunto, consolidado ([modulo-empresa-administradora.md](modulo-empresa-administradora.md)).
9. **Personal del conjunto** — app Staff ([modulo-personal-colaboradores.md](modulo-personal-colaboradores.md)).

## Referencia competitiva (no copiar marcas)

Estrategia competitiva: **soma** das capacidades dos líderes CO + moat próprio — [posicionamento-soma-competidores.md](posicionamento-soma-competidores.md). Referencia: PH Fácil, SIPHO, Helisa, Edifia, SmartPH, Vecindapp, Portea.

## Implicações técnicas

- **Cliente SaaS:** `management_company_id` (empresa administradora). **Aislamiento de datos:** `coproperty_id` (cada conjunto); RLS obligatorio.
- Identificadores de dominio en código: preferir inglés (`management_company_id`, `coproperty_id`, `unit_id`); etiquetas UI en `es-CO`.
- **Pagos:** Wompi + webhooks → cartera → libro contable; ver [integracion-wompi.md](../engineering/integracion-wompi.md).
- **Contabilidad y DIAN** son visión de mercado: [modulo-contabilidad-dian-niif.md](modulo-contabilidad-dian-niif.md); export opcional solo para migración legado. Estado real en el índice de módulos.

## Agentes

Antes de features de producto, leer este documento y [glossario es-CO](../product/glossario-es-co.md). Nuevas pantallas o APIs expuestas al usuario deben usar terminología CO.
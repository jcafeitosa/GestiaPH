---
title: Índice — áreas de gestión del conjunto
status: accepted
locale_producto: es-CO
owner_decision: CEO 2026-12-08
---

# Áreas de gestión en propiedad horizontal — mapa GestiaPH

Mapa de **todas las áreas** que una **copropiedad** y su **empresa administradora** deben operar, más allá de portería y cartera. Cada fila apunta al módulo de producto (**M#**) y spec.

## Matriz área → módulo

| Área (es-CO) | Qué se gestiona | Módulo | Spec |
| --- | --- | --- | --- |
| **Seguridad física y operativa** | Incidentes, rondas, pánico, CCTV, planes de emergencia | **M21** | [modulo-seguridad-conjunto.md](modulo-seguridad-conjunto.md) |
| **Jurídico y compliance interno** | Expedientes, plazos, contratos, asesoría externa | **M22** | [modulo-gestion-juridica.md](modulo-gestion-juridica.md) |
| **Patrimonio / bienes comunes** | Activos, ubicación, vida útil, responsable | **M23** | [modulo-patrimonio-activos.md](modulo-patrimonio-activos.md) |
| **Proveedores y contratación** | Terceros, órdenes, CxP operativa | **M24** | [modulo-proveedores-contratos.md](modulo-proveedores-contratos.md) |
| **Convivencia y sanciones** | Manual, comparendos, multas configurables | **M25** | [modulo-convivencia-sanciones.md](modulo-convivencia-sanciones.md) |
| **Seguros y riesgos** | Pólizas, siniestros, renovaciones | **M26** | [modulo-seguros-riesgos.md](modulo-seguros-riesgos.md) |
| **Vitrine de profissionais** | Prestadores agregados por área (opt-in M24) | **M27** | [modulo-vitrine-profissionais.md](modulo-vitrine-profissionais.md) |
| **Administradoras licenciadas** | Directorio B2B para conjuntos | **M28** | [modulo-directorio-administradoras-licenciadas.md](modulo-directorio-administradoras-licenciadas.md) |
| **Publicidad (Ads)** | Campañas, inventario app y conjunto | **M29** | [modulo-plataforma-publicidad-ads.md](modulo-plataforma-publicidad-ads.md) |
| **Parceiros en app residente** | Ofertas patrocinadas; gestión conjunto | **M30** | [modulo-catalogo-parceiros-app.md](modulo-catalogo-parceiros-app.md) |
| **Rendición de cuentas** | Prestación consejo/asamblea, conciliación, transparencia | **M32** | [modulo-rendicion-cuentas-licitaciones.md](modulo-rendicion-cuentas-licitaciones.md) |
| **Compras competitivas** | Licitaciones, cotizaciones, matriz | **M32** (Parte B) | idem |
| **Servicio al cliente (SAC)** | Mesas L0/L1/L2 | **M33** | [modulo-atencion-sac-multinivel.md](modulo-atencion-sac-multinivel.md) |
| **Control interno / auditoría** | Checklists, audit log, 1581 | **M34** | [modulo-compliance-auditoria-control.md](modulo-compliance-auditoria-control.md) |
| Portería y acceso | Visitantes, QR, hardware | **M3**, **M12** | [modulo-control-acceso-hardware.md](modulo-control-acceso-hardware.md) |
| PQRS | Peticiones radicadas | **M5** | [mercado-inicial-colombia.md](mercado-inicial-colombia.md) |
| Personal del conjunto | Turnos, tareas, evaluación | **M11** | [modulo-personal-colaboradores.md](modulo-personal-colaboradores.md) |
| Mantenimiento | Órdenes de trabajo | **M11** | idem |
| Documentos y actas | Repositorio | **M16** | catálogo [M16](../archive/2026-12/programa/catalogo-modulos.md) |
| Contabilidad / NIIF | Libro, DIAN, activos contables | **M13** | [modulo-contabilidad-dian-niif.md](modulo-contabilidad-dian-niif.md) |
| Gobierno corporativo | Asambleas | **M10** | [modulo-asambleas-copropiedad.md](modulo-asambleas-copropiedad.md) |
| Comunicación | Avisos, cartelería | **M6**, **M20** | [modulo-medios-indoor.md](modulo-medios-indoor.md) |
| Apps móviles tienda | Residente + Campo nativas | cross-cutting | [modulo-apps-moviles-nativas.md](modulo-apps-moviles-nativas.md) |

## Estado documental (CEO 2026-12-08)

| Doc | Antes | Ahora |
| --- | --- | --- |
| Seguridad (módulo dedicado) | Disperso en M3/M12; pánico U27 sin spec | **M21** completo |
| Jurídico operativo (no solo debate) | Solo [debate-legal](../archive/2026-12/programa/debates/debate-legal.md) | **M22** + enlace debate |
| Patrimonio / activos fijos zonas comunes | Una línea en contabilidad | **M23** |
| Proveedores | CxP en M13; sin flujo operativo | **M24** |
| Convivencia / sanciones | Ausente | **M25** |
| Seguros / pólizas | Ausente | **M26** |
| [empresa-administradora.md](modulo-empresa-administradora.md) | Lista genérica “proveedores” | Ampliado con M21–M26 |
| Marketplace / ads (hub) | Ausente | **M27–M30**, [ecossistema-marketplace](modulo-ecossistema-marketplace.md) |
| [catalogo-modulos.md](../archive/2026-12/programa/catalogo-modulos.md) | — | **M1–M30** |

**Sigue pendiente humano:** dictamen [brief asesor legal](../archive/2026-12/programa/debates/brief-revision-asesor-legal-co.md); Figma J1–J6; acta lab H1 medida.

## Capa comercial

| Módulos | Capa típica | Prioridad demo |
| --- | --- | --- |
| M21 (incidentes + pánico básico) | **B** | P1 slice |
| M22–M26 | **B–C** | P2 |
| M27–M30 | **B–C** (M29 pleno **C**) | P2; gates G-MARKETPLACE, G-ADS |
| Integración M13 depreciación activos | **C** | P2 post-NIIF |

## Departamentos (vista alternativa)

Matriz **DPT-01–DPT-16** por perfil administradora / conjunto / otros: [modelo-departamentos-perfil-cliente.md](modelo-departamentos-perfil-cliente.md).

## Referencias

- [Matriz completitud documentación](../archive/2026-12/programa/matriz-completude-documentacao.md)
- [Catálogo M1–M30](../archive/2026-12/programa/catalogo-modulos.md)
- [Hub marketplace M27–M30](modulo-ecossistema-marketplace.md)
- [Cobertura C/U](../product/cobertura-100-concorrentes.md)
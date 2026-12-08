---
title: Matriz de completitud — documentação GestiaPH
status: active
locale: pt-BR
last_updated: 2026-12-08
full_design_review: docs/architecture/desenho-projeto-completo.md
owner: CEO
---

# Auditoria de documentação — lacunas fechadas e pendentes reais

## Legenda

| Estado | Significado |
| --- | --- |
| **Completo** | Spec de produto ou debate com escopo, personas, límites y trazabilidad M# |
| **Parcial** | Existe mas faltam artefatos não-texto (Figma, lab, dictamen externo) |
| **Bloqueado externo** | Depende de abogado, DIAN piloto, lab hardware |

## Produto por módulo (M1–M39)

| M# | Nome | Doc spec | Estado |
| --- | --- | --- | --- |
| M1 | Directorio | empresa-administradora | Completo |
| M2 | Acceso | empresa-administradora + ADR-001 | Completo |
| M3 | Portería | control-acceso-hardware | Completo |
| M4 | Paquetería | modulo-paqueteria-correspondencia | **Completo (2026-12-08)** |
| M5 | PQRS | mercado + debate-legal R1 | Completo |
| M6 | Comunicaciones | modulo-comunicaciones-conjunto | **Completo (2026-12-08)** |
| M7 | Reservas | modulo-reservas-zonas-comunes | **Completo (2026-12-08)** |
| M8–M9 | Cartera / pagos | pagos-residente + wompi | Completo |
| M10 | Asambleas | modulo-asambleas-copropiedad | **Completo (2026-12-08)** — dictamen Legal plantillas |
| M11 | Mantenimiento / staff | personal-colaboradores | Completo |
| M12 | IoT | hardware + ADR-004 | Parcial (acta lab H1) |
| M13 | Contabilidad | modulo-contabilidad | Completo |
| M14 | Dashboards | dashboards-personas + dashboard-plataforma-saas + mapa-dashboards-completo + modelo-clientes-dashboards | Completo (DB-0–F 2026-12-08) |
| **M15** | Citofonía VoIP | modulo-citofonia-voip | **Completo (2026-12-08)** |
| **M16** | Documentos y contratos | modulo-documentos-contratos | **Completo (2026-12-08)** |
| **M17** | Encuestas | modulo-encuestas-votacion-ligera | **Completo (2026-12-08)** |
| **M18** | Mudanzas y censos | modulo-mudanzas-censos | **Completo (2026-12-08)** |
| **M19** | IA y canales | modulo-ia-canales-multicanal + ADR-008 proposed | **Completo (2026-12-08)** |
| M20 | Medios indoor | modulo-medios-indoor | Completo |
| — | Apps iOS/Android | modulo-apps-moviles-nativas + engineering | Completo (2026-12-08) |
| — | Departamentos DPT-01–DPT-20 | modelo-departamentos + hubs `departamento-*` | **Completo (2026-12-08)** |
| **M21** | Seguridad | modulo-seguridad-conjunto | **Completo (2026-12-08)** |
| **M22** | Jurídico + centro asesoría/cobranza | modulo-gestion-juridica + modulo-dashboard-asesoria-juridica-cobranza | **Completo (2026-12-08)** |
| **M23** | Patrimonio | modulo-patrimonio-activos | **Completo (2026-12-08)** |
| **M24** | Proveedores | modulo-proveedores-contratos | **Completo (2026-12-08)** |
| **M25** | Convivencia | modulo-convivencia-sanciones | **Completo (2026-12-08)** |
| **M26** | Seguros | modulo-seguros-riesgos | **Completo (2026-12-08)** |
| **M27** | Vitrine profissionais | modulo-vitrine-profissionais | **Completo (2026-12-08)** |
| **M28** | Administradoras licenciadas | modulo-directorio-administradoras-licenciadas | **Completo (2026-12-08)** |
| **M29** | Publicidad (Ads) | modulo-plataforma-publicidad-ads | **Completo (2026-12-08)** |
| **M30** | Catálogo parceiros | modulo-catalogo-parceiros-app | **Completo (2026-12-08)** |
| — | Hub marketplace DPT-16 | modulo-ecossistema-marketplace | **Completo (2026-12-08)** |
| **M31** | Cambio administradora | modulo-cambio-administradora | **Completo (2026-12-08)** |
| **M32** | Rendición y licitaciones | modulo-rendicion-cuentas-licitaciones | **Completo (2026-12-08)** |
| **M33** | SAC multinivel | modulo-atencion-sac-multinivel | **Completo (2026-12-08)** |
| **M34** | Compliance y auditoría | modulo-compliance-auditoria-control | **Completo (2026-12-08)** |
| **M35** | Finanzas conciliación L0–L2 | modulo-finanzas-conciliacion-multicapa | **Completo (2026-12-08)** |
| **M36** | Aprobaciones + e-sign | modulo-workflows-aprobacion-firma-electronica | **Completo (2026-12-08)** |
| **M37** | Auditoría + observabilidad dashboards | modulo-auditoria-observabilidad-dashboards | **Completo (2026-12-08)** |
| **M38** | Google Workspace (Gmail/Calendar/Drive) | modulo-google-workspace-conjunto + integracion-google-workspace | **Completo (2026-12-08)** |
| **M39** | Control asistencia Colombia | modulo-control-asistencia-ponto-colombia + benchmark + reloj + ADR-007 | **Completo (2026-12-08)** — disclaimers/anexo Legal **Parcial** |
| **M40** | Cliente escritorio | modulo-cliente-escritorio + debate nightly-viabilidad + desktop-nightly-openbot-viabilidad + ADR-012 | **Completo (2026-12-08)** — spike S1–S5 pendiente |
| — | Análise lacunas governança | analise-lacunas-areas-governanca | **Completo (2026-12-08)** |
| **M43** | Portal proveedor | modulo-portal-proveedor-cotizaciones | **Completo (2026-12-08)** |
| **M44** | Calendario obligaciones | modulo-calendario-obligaciones-regulatorias | **Completo (2026-12-08)** |
| — | Personas consejo RBAC | personas-consejo-roles-rbac + wireframes DB-D | **Completo (2026-12-08)** |

## Programa e engenharia

| Documento | Estado | Nota |
| --- | --- | --- |
| debate-legal | Completo | Não substitui M22; M22 operacionaliza |
| brief asesor legal | Bloqueado externo | [brief-revision-asesor-legal-co.md](debates/brief-revision-asesor-legal-co.md) listo; dictamen humano; gates **G-LEGAL-*** en [critico-consolidado.md](critico-consolidado.md) |
| ADR-001–004 | Completo | |
| integracion-whatsapp | Completo (doc) | D3 Judge; impl. pós BSP + gate 4 |
| blueprint | Completo | `accepted`; ver [desenho-projeto-completo.md](../architecture/desenho-projeto-completo.md) |
| SD / SA / DP (debates + mapas) | Completo | mapa-contextos-nfr, vistas-solucao-l0-l3, catalogo-padroes |
| desenho-projeto-completo | Completo | **Índice mestre** revisão + mermaid integral CEO 2026-12-08 |
| Wireframes texto J1–J6 | Completo | [wireframes-texto-j1-j6.md](wireframes-texto-j1-j6.md) |
| Wireframes **J17–J18** M15/M16 | Completo | [wireframes-texto-j17-j18-citofonia-documentos.md](wireframes-texto-j17-j18-citofonia-documentos.md) |
| Acta G-SCOPE | Completo | [acta-g-scope-ceo.md](acta-g-scope-ceo.md) |
| Wireframes texto M27–M30 | Completo | [wireframes-texto-m27-m30-marketplace.md](wireframes-texto-m27-m30-marketplace.md) |
| Wireframes texto M31 / J16 | Completo | [wireframes-texto-m31-traspaso-administradora.md](wireframes-texto-m31-traspaso-administradora.md) |
| Wireframes texto M32–M34 | Completo | [wireframes-texto-m32-m34-governanca.md](wireframes-texto-m32-m34-governanca.md) |
| Wireframes **M35** conciliación | Completo | [wireframes-texto-m35-conciliacion-multicapa.md](wireframes-texto-m35-conciliacion-multicapa.md) |
| Wireframes M36 firma | Completo | [wireframes-texto-m36-aprobaciones-firma.md](wireframes-texto-m36-aprobaciones-firma.md) |
| Wireframes **M37** observabilidad | Completo | [wireframes-texto-m37-observabilidad-dashboards.md](wireframes-texto-m37-observabilidad-dashboards.md) |
| Wireframes M38 Google | Completo | [wireframes-texto-m38-google-workspace.md](wireframes-texto-m38-google-workspace.md) |
| Debates M32–M39 onda governança/finanzas/plataforma | Completo | debate-cpo-m32-m34, debate-cfo-m35-m36, debate-cto-m37-m38, debate-chro-m39 |
| Matriz plano-debate-aprovacao | Completo | [matriz-plano-debate-aprovacao.md](matriz-plano-debate-aprovacao.md) |
| Acta **G-PROGRAM-DOC** | Completo | [acta-aprovacao-programa-documental-ceo.md](acta-aprovacao-programa-documental-ceo.md) |
| Wireframes OPS-WF01–06 | Completo | [wireframes-texto-ops-wf.md](wireframes-texto-ops-wf.md) (G0-1; sustituye wireframes M21–M26 ops) |
| Portfolio ops multi-sede (M14 ext.) | Completo | [modulo-operacion-multi-sede.md](../product/modulo-operacion-multi-sede.md) |
| debate-coo detalle es-CO | Completo | [debate-coo-detalle-es-co.md](debates/debate-coo-detalle-es-co.md) |
| Figma J1–J6 | Parcial | Opcional / backlog CPO |
| Gates **G-MARKETPLACE**, **G-ADS** | Bloqueado externo | Legal + CPO antes de GA M27–M30 |
| Acta **G0-1** numeración | Completo | [acta-g0-1-renumeracion-catalogo.md](acta-g0-1-renumeracion-catalogo.md) |
| Acta tipo **G-MIGRATION-ADMIN** | Parcial | [acta-tipo-traspaso-administradora.md](acta-tipo-traspaso-administradora.md) — dictamen Legal |
| Wireframes **M39** | Completo | [wireframes-texto-m39-asistencia.md](wireframes-texto-m39-asistencia.md) |
| **G-RH-TIME-ENGINE** / **G-DPA-BIO-STAFF** | Parcial | disclaimers + anexo borrador; falta abogado |

## Decisão CEO — documentação E0

**G-PROGRAM-DOC cumplido:** [acta-aprovacao-programa-documental-ceo.md](acta-aprovacao-programa-documental-ceo.md) (2026-12-08). **G-DOC-E0:** [acta-documentacion-lista-desarrollo-e0.md](acta-documentacion-lista-desarrollo-e0.md).

Backlog pós-doc (não bloqueia plano; bloqueia GA / código):

1. Espelhar ADRs em `brain/` (`npm run brain:bootstrap` local).
2. Dictámenes Legal/CFO/Ops (gates GA).
3. Figma opcional CPO.
4. Crítico re-review tras dictámenes firmados.

## Referências

- [Índice áreas conjunto](../product/indice-modulos-gestion-conjunto.md)
- [Catálogo módulos](catalogo-modulos.md)

---

---
title: Matriz completud — documentación programa
status: active
last_updated: 2026-12-08
owner: COO
wave: C
---

# Matriz completud documentación

Leyenda: **Completo** | **Parcial** | **Ausente**

## Módulos operación (COO)

| ID | Documento | Estado |
| --- | --- | --- |
| M3 | product/modulo-control-acceso-hardware.md | Completo |
| M4 | product/modulo-paqueteria.md | **Completo** (`source_of_truth: main`) |
| M6 | product/modulo-comunicaciones.md | **Completo** (`source_of_truth: main`) |
| M7 | product/modulo-reservas.md | **Completo** (`source_of_truth: main`) |
| M11 | product/modulo-personal-colaboradores.md | **Completo** (OT M11 + personal; CHRO profundiza RH en debate paralelo) |
| M15 | product/modulo-patrimonio-activos.md | **Completo** (ex-renumeración G0-1) |
| M16 | product/modulo-proveedores-contratos.md | **Completo** |
| M17 | product/modulo-operacion-multi-sede.md | **Completo** |

## Programa / departamentos

| Artefacto | Estado |
| --- | --- |
| programa/debates/debate-coo.md | **Completo** — Crítico 3 bullets/rodada |
| product/departamento-administrativo-operaciones.md | Completo |
| product/modelo-departamentos-perfil-cliente.md | Completo |
| programa/modelo-clientes-dashboards-integrados.md | Completo |
| programa/wireframes-texto-ops-wf.md | Completo |
| programa/wireframes-texto-j1-j6.md | Completo |
| programa/catalogo-modulos.md | Sync main M1–M31 + M15–M17 |

## Colisión G0-1 resuelta (doc)

| Antes (erróneo) | Después |
| --- | --- |
| M23 patrimonio / M24 proveedores / M18 multi-sede | **M15 / M16 / M17** |
| wireframes M21–M26 ops | **OPS-WF01–06** |
| M21 handoff CSO | **OPS-WF01** (M21 main = Wompi) |

## Handoff

| Tema | Estado |
| --- | --- |
| CSO OPS-WF01 + debate-cso.md | Parcial |
| Gate código CEO | Bloqueado |

---

---
title: Matriz completud — documentación programa
status: active
last_updated: 2026-12-08
owner: COO
wave: C
---

# Matriz completud documentación

Leyenda: **Completo** | **Parcial** | **Ausente**

## Módulos operación (COO)

| ID | Documento | Estado |
| --- | --- | --- |
| M3 | product/modulo-control-acceso-hardware.md | Completo |
| M4 | product/modulo-paqueteria.md | **Completo** (`source_of_truth: main`) |
| M6 | product/modulo-comunicaciones.md | **Completo** (`source_of_truth: main`) |
| M7 | product/modulo-reservas.md | **Completo** (`source_of_truth: main`) |
| M11 | product/modulo-personal-colaboradores.md | Parcial (OT en OPS-WF05 + departamento) |
| M15 | product/modulo-patrimonio-activos.md | **Completo** (ex-renumeración G0-1) |
| M16 | product/modulo-proveedores-contratos.md | **Completo** |
| M17 | product/modulo-operacion-multi-sede.md | **Completo** |

## Programa / departamentos

| Artefacto | Estado |
| --- | --- |
| programa/debates/debate-coo.md | **Completo** — Crítico 3 bullets/rodada |
| product/departamento-administrativo-operaciones.md | Completo |
| product/modelo-departamentos-perfil-cliente.md | Completo |
| programa/modelo-clientes-dashboards-integrados.md | Completo |
| programa/wireframes-texto-ops-wf.md | Completo |
| programa/wireframes-texto-j1-j6.md | Completo |
| programa/catalogo-modulos.md | Sync main M1–M31 + M15–M17 |

## Colisión G0-1 resuelta (doc)

| Antes (erróneo) | Después |
| --- | --- |
| M23 patrimonio / M24 proveedores / M18 multi-sede | **M15 / M16 / M17** |
| wireframes M21–M26 ops | **OPS-WF01–06** |
| M21 handoff CSO | **OPS-WF01** (M21 main = Wompi) |

## Handoff

| Tema | Estado |
| --- | --- |
| CSO OPS-WF01 + debate-cso.md | Parcial |
| Gate código CEO | Bloqueado |
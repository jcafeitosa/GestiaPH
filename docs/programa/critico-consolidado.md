---
title: Crítico consolidado — gates red team GestiaPH
status: accepted
locale: es-CO
last_updated: 2026-12-08
owner_role: critic
references:
  - docs/programa/debates/debate-critic.md
  - docs/programa/debates/debate-cto.md
  - docs/programa/debates/debate-legal.md
  - docs/programa/critico-revisao-onda-2-m37-m38.md
  - docs/programa/debates/debate-coo.md
  - docs/programa/debates/debate-cso.md
  - docs/programa/debates/debate-chro.md
  - docs/programa/debates/debate-cco.md
  - docs/programa/debates/debate-ccs.md
---

# Consolidado red team — tabla de gates

Vista única para CEO/programa: **gates** que bloquean GO comercial o GA de épica. El Crítico actualiza esta tabla tras debates transversales; responsable de cierre es el rol indicado (no el Crítico).

**Leyenda estado:** `abierto` | `en progreso` | `cumplido` | `waived` (solo con registro CEO + riesgo aceptado)

---

## Tabla de gates (actualizada 2026-12-09)

| Gate | Dimensión | Criterio GO (resumen) | Estado | Evidencia / puntero (snapshot) | Épicas bloqueadas | Owner |
| --- | --- | --- | --- | --- | --- | --- |
| **G-TENANT** | Seguridad multi-tenant | RLS en dominio; test fuga CI merge blocker; prefijo tenant Redis/MQTT | `en progreso` | [ADR-001](../architecture/adr/ADR-001-multi-tenant-rls.md); `tenant-guard.test.ts` + job **API tests** em CI; **falta** RLS Postgres integrado + Redis/MQTT prefix | GA E1–E6 | CTO |
| **G-STAGING** | Infra | Staging Compose espelho antes día 45 | `abierto` | [blueprint](../architecture/blueprint-desenvolvimento.md) E0; **falta** ambiente nomeado | Prod MQTT/auth | CTO / Ops |
| **G-LEGAL-MKT** | Legal / marketing | Checklist [debate-legal](debates/debate-legal.md) R5; sin claims Ley 675/DIAN | `en progreso` | [copy interino](../product/copy-marketing-interino-es-co.md); [engagement](acta-engagement-asesor-legal-co.md); **falta** dictamen firmado | Marketing público | CMO + Legal ext. |
| **G-LEGAL-MSA** | Contratos | MSA es-CO + anexo 1581 antes 1.er pagador | `abierto` | [debate-legal](debates/debate-legal.md); **falta** MSA revisado | Ventas B2B | Legal ext. + CFO |
| **G-LEGAL-ASM** | Asambleas | Disclaimers acta/modalidad; checklist abogado | `en progreso` | [modulo-asambleas-copropiedad.md](../product/modulo-asambleas-copropiedad.md) + [GAP-13 firma](../product/integracion-firma-actas-rendicion-m10-m32.md); **falta** dictamen | GA E5 | Legal + CPO |
| **G-LEGAL-PQRS** | PQRS | Plazos configurables; matriz tipos→plazo firmada | `en progreso` | [matriz-pqrs-tipos-plazos.md](../product/matriz-pqrs-tipos-plazos.md); validación asesor pendiente | GA E2 | Legal + CPO |
| **G-FISC** | DIAN / NIIF | ADR FE; habilitación sandbox por `coproperty_id` | `en progreso` | [ADR-003](../architecture/adr/ADR-003-dian-strategy.md) accepted; [acta G-FISC ejecución](acta-milestone-g-fisc-ejecucion-ceo.md); **falta** RFP enviado + habilitación NIT | GA E4 | CFO + CTO |
| **G-PAY** | Pagos / wallets | PSP CO; tokenización; recibo ≠ FE | `en progreso` | [ADR-002](../architecture/adr/ADR-002-wompi-payment-flow.md); Judge **D1** NIT copropiedad titular — **falta** contrato/KYC piloto | GA E4/E6 pagos | CFO + CTO |
| **G-OPS** | Soporte | Runbook P1 portería/MQTT; export/offboarding; status page + crisis | `en progreso` | [acta runbooks CEO](../ops/acta-ops-runbooks-aceptacion-ceo.md); runbooks Ops; drill **2026-02-15**; dominio status pendiente | E1 GA SLA | CMO / Ops |
| **G-HW-OEM** | Hardware | 1 OEM ref certificado; mTLS; firmware cerrado | `en progreso` | [plan lab H1](acta-lab-h1-plan-ejecucion-ceo.md); sesión **Ene/2026**; [acta-lab-h1-hardware.md](acta-lab-h1-hardware.md) | GA E6 | Integrações + CTO |
| **G-IA** | IA | Grounded; human-in-the-loop; ADR proveedor | `en progreso` | [ADR-008](../architecture/adr/ADR-008-ia-assistants.md); [M19](../product/modulo-ia-canales-multicanal.md); [ADR-013](../architecture/adr/ADR-013-agent-os-platform-runtime.md) | GA IA-02+ | CPO + CTO |
| **G-AGENT-OS** | M42 GAOS | Cola/jobs audit `AiRun`; tools RLS; sin shell cliente; límites plan | `abierto` | [modulo-agent-os-plataforma.md](../product/modulo-agent-os-plataforma.md), [debate](debates/debate-cto-agent-os-plataforma.md) | GAOS G1–G2 antes M40 IA GA | CTO + CSO |
| **G-OPENBOT-PLUGIN** | Integración OpenBot | OAuth/PAT; tools allowlist; marketplace draft; copy es-CO | `abierto` | [ADR-015](../architecture/adr/ADR-015-integracao-openbot-plugin.md), [guía](../engineering/integracion-openbot-plugin.md) | Spike S-OPENBOT-1 + Legal | CTO + Legal |
| **G-SCOPE** | Producto | Capas A/B/C + exclusions; acta CEO | `cumplido` | [acta-g-scope-ceo.md](acta-g-scope-ceo.md); [posicionamento §4.1](../product/posicionamento-soma-competidores.md); Judge 2026-12-08 | RFP «soma» | CPO + CEO |
| **G-COVERAGE** | Producto / competencia | **27** vendors; C-001–C-091; GAP-C08 guía + scrape; GAP-C10 checklist; runbook P0 | `cumplido` doc | [auditoria](../product/auditoria-recompetencia-2026-12-08.md) · [plano](plano-acao-gaps-competencia.md) · [runbook](runbook-demos-competencia-p0-p1.md) | Ejecutar demos P0 (humano) | CMO + CFO |
| **G-DOC-E0** | Documentación | Spec M1–M39; GAP-10–24; wireframes J1–J18; debates accepted | `cumplido` | [acta-documentacion-lista-desarrollo-e0.md](acta-documentacion-lista-desarrollo-e0.md) CEO 2026-12-08 | Iniciar E0 (doc) | CEO |
| **G-PROGRAM-DOC** | Programa integral | Plano + debate + CEO em cada fatia (M, DPT, ADR, competitors) | `cumplido` | [acta-aprovacao-programa-documental-ceo.md](acta-aprovacao-programa-documental-ceo.md) + [matriz-plano-debate-aprovacao.md](matriz-plano-debate-aprovacao.md) | Gate 4 código | CEO |
| **G-MEDIA** | Medios indoor | Pantalla piloto; **2 semanas** playlist editorial; anexo hardware **prohibición RTB**; consejo informado; límite v1 1 slot / 10 piezas | `abierto` | [modulo-medios-indoor.md](../product/modulo-medios-indoor.md); [debate-cco-detalle-es-co](debates/debate-cco-detalle-es-co.md) anexo G-MEDIA — revisión legal copy pendiente | Alta (venta «ingresos por pantallas») | **CCO** + Legal + CPO |
| **G-LEGAL-OPS** | Jurídico operativo / convivencia | Tipos expediente, comparendos, plantillas sin sobrepromesa; multas a cartera solo con acta | `abierto` | [modulo-gestion-juridica.md](../product/modulo-gestion-juridica.md), [modulo-convivencia-sanciones.md](../product/modulo-convivencia-sanciones.md); **falta** revisión abogado | GA M22, M25 | Legal + CPO |
| **G-LEGAL-COBRANZA** | Asesoría / cobranza dashboards | Modos L1 proveedor vs L2 directo; honorarios y % con tope; judicial con acta; sin «recuperación garantizada» | `en progreso` | [plantilla-contrato-servicios-juridico-cobranza-l1-l2.md](../product/plantilla-contrato-servicios-juridico-cobranza-l1-l2.md) borrador **R35** | GA centro jurídico M22/M8 | Legal + CFO + CPO |
| **G-FIN-RECON** | Conciliación multicapa | Libros L0/L1/L2; match Wompi↔banco↔M13; CSV/OFX C1 + **MCP bancos C2** | `doc cumplido` | [modulo-finanzas-conciliacion-multicapa.md](../product/modulo-finanzas-conciliacion-multicapa.md); [ADR-017](../architecture/adr/ADR-017-external-services-mcp-adapters.md) | GA M35 tras piloto banco | CFO + CTO |
| **G-BANK-MCP** | Adapters MCP bancos CO | Top 3: BCOL, DAV, BBOG lectura; vault; sin pagos salientes v1 | `doc cumplido` | [integracion-bancos-colombia-top3-mcp.md](../engineering/integracion-bancos-colombia-top3-mcp.md); [checklist piloto](../integrations/checklist-piloto-bancos-mcp.md) | I2–I3 sandbox→prod | CFO + CTO |
| **G-COUNCIL-SHELL** | Shell DB-D / personas consejo | RBAC + wireframes + API summary E0 | `doc cumplido` | [personas RBAC](../product/personas-consejo-roles-rbac.md); [acta personas](acta-personas-consejo-e-m43-m44-ceo.md) | GA UI `/consejo` | CPO + Legal |
| **G-VENDOR-PORTAL** | Portal proveedor M43 | Token + sobre cerrado + M32-B | `doc cumplido` | [M43](../product/modulo-portal-proveedor-cotizaciones.md) | GA extranet E4 | Legal + CFO |
| **G-OBLIGATIONS-CAL** | Calendario M44 | Vencimientos unificados | `doc cumplido` | [M44](../product/modulo-calendario-obligaciones-regulatorias.md) | GA jobs E5 | Legal + Ops |
| **G-LEGAL-ESIGN** | Firma electrónica M36 nativa | Ley 527 copy; niveles firma; retención 1581 custodia GestiaPH; no notaría | `abierto` | [ADR-005](../architecture/adr/ADR-005-firma-electronica-esign.md), [M36](../product/modulo-workflows-aprobacion-firma-electronica.md) | GA actas/contratos | Legal + CPO |
| **G-LEGAL-WHATSAPP** | WhatsApp Baileys | ToS Meta; Habeas opt-in; runbook QR/sesión | `abierto` | [ADR-010](../architecture/adr/ADR-010-whatsapp-baileys.md), [integracion-comunicaciones-whatsapp](../engineering/integracion-comunicaciones-whatsapp.md) | GA «WhatsApp incluido» MSA | Legal + CTO |
| **G-DESKTOP-CLIENT** | M40 GestiaPH Escritorio | Fork **nightly-labs** perfil `gestiaph`; Better Auth; sin Computer Use GA; firma builds | `abierto` | [ADR-012](../architecture/adr/ADR-012-desktop-nightly-openbot.md), [viabilidad](../engineering/desktop-nightly-openbot-viabilidad.md) | Spike S1–S5 + GA Win/Mac/Linux | CSO + CTO |
| **G-DESKTOP-NIGHTLY-SYNC** | M40 mantenimiento fork | Política subtree/cherry-pick; tests sandbox IPC verde en CI GestiaPH | `abierto` | [ADR-012](../architecture/adr/ADR-012-desktop-nightly-openbot.md) | Acta sync 60d | CTO |
| **G-OBS-DASHBOARD** | Auditoría + observabilidad M37 | Retención uso; mascaramiento PII; sin SIEM prometido v1 | `abierto` | [modulo-auditoria-observabilidad-dashboards.md](../product/modulo-auditoria-observabilidad-dashboards.md); [critico-revisao-onda-2-m37-m38.md](critico-revisao-onda-2-m37-m38.md) — **PII em log dashboard** bloqueia GA; política retención + **falta** ADR OTel export | GA shells M14 / M37 | CTO + Crítico |
| **G-GOOGLE-WORKSPACE** | Google Gmail/Calendar/Drive M38 | Scopes mínimos; CRUD matriz; DPA Google; titularidad cliente; tabla T1/T2/T3 y dominio ([ADR-018](../architecture/adr/ADR-018-google-titularidad-cuenta-y-dominio.md)) | `abierto` | [M38](../product/modulo-google-workspace-conjunto.md), [ADR-006](../architecture/adr/ADR-006-google-workspace-delegation.md); onda 2 — indexação Gmail **1581**, DPA Google, modos **A–D** em [playbook-onboarding-cliente.md](playbook-onboarding-cliente.md) / [debate-ccs](debates/debate-ccs.md) R1 | GA correo/agenda/docs | Legal + CTO |
| **G-MOBILE-STORE** | Apps tienda | Privacy es-CO; cuenta demo review; 2 apps/OS; wallets según G-PAY | `abierto` | [modulo-apps-moviles-nativas.md](../product/modulo-apps-moviles-nativas.md); **falta** binaries | GA E3/E5 móvil | CPO + CTO |
| **G-RH-LABORAL** | Talento humano | Copy UI y exportes sin prometer nómina/PILA sustituta | `abierto` | [departamento-rh-recursos-humanos.md](../product/departamento-rh-recursos-humanos.md); [debate-chro](debates/debate-chro.md) R5 — «export para sistema de nómina»; gate Legal revisa | GA DPT-05 | Legal + CPO |
| **G-RH-EVAL** | Evaluación desempeño | Sin copy comercial «evaluación» hasta P3 documentado | `abierto` | [debate-chro-detalle-es-co](debates/debate-chro-detalle-es-co.md) R2; [modulo-personal-colaboradores.md](../product/modulo-personal-colaboradores.md) | GA evaluación formal | CPO + Legal |
| **G-RH-PAYROLL-EXPORT** | Export nómina partner | Integración/off hasta partner CO; export no «nómina certificada» | `abierto` | [debate-chro-detalle-es-co](debates/debate-chro-detalle-es-co.md) R5; KPI-RH-F01–F07 en DPT-05 | GA P4 integración | CFO + Legal + CPO |
| **G-DPA-GEO** | Marcación laboral / geofence | Opt-in colaborador; solo turno activo; default off tenant | `abierto` | [debate-chro-detalle-es-co](debates/debate-chro-detalle-es-co.md) R6; DPT-05 GPS; [M39](../product/modulo-control-asistencia-ponto-colombia.md) | GA geofence RH / M39-D | Legal + CPO |
| **G-RH-TIME-ENGINE** | Motor tiempo laboral M39 | Pack CST + Ley 2101 aprobado Legal; disclaimers «referencial»; sin liquidación PILA | `en progreso` | [ADR-007](../architecture/adr/ADR-007-colombian-labor-time-engine.md); [disclaimers M39](../product/disclaimers-m39-asistencia-laboral-ui.md) borrador — **falta** T1 abogado | GA M39-C export novedades | Legal + CHRO + CPO |
| **G-DPA-BIO-STAFF** | Biometría colaborador (reloj) | Política empleador + finalidad marcación; enrolamiento; retención plantilla | `en progreso` | [anexo Habeas](../product/anexo-biometria-colaborador-habeas.md) borrador — **falta** B1–B3 Legal | GA huella/facial staff | Legal + CPO |
| **G-PLATFORM-ADMIN** | Console DB-0 `/platform` | Roles L0 separados de L1/L2; sesión soporte auditada; PII enmascarada; API `platform/*` | `abierto` | [dashboard-plataforma-saas.md](dashboard-plataforma-saas.md) | GA console interno | CTO + Crítico |
| **G-ARCH-CONTEXT** | Arquitectura SD | Mapa contextos ↔ M#; NFR baseline; regras consistência publicadas | `cumplido` doc | [mapa-contextos-nfr.md](../architecture/mapa-contextos-nfr.md); [debate-sd](debates/debate-sd.md) CEO 2026-12-08 | E1 módulos fora de contexto | SD + CTO |
| **G-SOLUTION-VIEWS** | Arquitectura SA | Vistas L0–L3 + capas A/B/C + blocos integração sem promessa sem gate | `cumplido` doc | [vistas-solucao-l0-l3.md](../architecture/vistas-solucao-l0-l3.md); [debate-sa](debates/debate-sa.md) | RFP «soma» mal empacada | SA + CPO |
| **G-PATTERN-CATALOG** | Engenharia DP | Catálogo padrões/anti-padrões; checklist PR antes E1 amplo | `en progreso` | [catalogo-padroes-gestiaph.md](../engineering/catalogo-padroes-gestiaph.md); **falta** lint/import CI | Débito estrutural E1+ | DP + CTO |
| **G-MARKETPLACE** | Vitrine / directorio admin | Opt-in Habeas Data; no certificación falsa; patrocinio etiquetado | `abierto` | [modulo-ecossistema-marketplace.md](../product/modulo-ecossistema-marketplace.md); [debate-cco](debates/debate-cco.md) R2–R3 — badge «registrado en conjunto»; M28 patrocinio **declarado** | GA M27–M28 | Legal + CPO |
| **G-ADS** | Publicidad y parceiros | Contenido patrocinado; aprobación conjunto; restricciones sectoriales | `abierto` | [modulo-plataforma-publicidad-ads.md](../product/modulo-plataforma-publicidad-ads.md); [debate-cco](debates/debate-cco.md) R4 — checklist campaña + sectores restringidos (finance predatory, menores) | GA M29–M30 | Legal + CMO + CPO |
| **G-MIGRATION-ADMIN** | Traspaso administradora | Triple consentimiento; acta adjunta; corte contable; playbook soporte | `en progreso` | [modulo-cambio-administradora.md](../product/modulo-cambio-administradora.md); [acta tipo](acta-tipo-traspaso-administradora.md) borrador — **falta** dictamen abogado L1–L4 | GA M31 | Legal + CTO + CFO |
| **G-CAMBIO-VINCULOS** | Cambio de contador y abogado | Inventario, ownership por entidad, revocación ≤1 h, decisión por expediente jurídico | `propuesto` | [modulo-cambio-contador-abogado.md](../product/modulo-cambio-contador-abogado.md); decisiones D1–D5 abiertas | Spec antes de E1 | Legal + CFO + CTO |
| **G-DPA-BIO** | Datos visitantes | Bio off default; retención; avisos portería | `abierto` | [debate-legal](debates/debate-legal.md); [debate-coo](debates/debate-coo.md) R2 (foto paquete); [debate-cso](debates/debate-cso.md) R4–R5 — **falta** avisos aprobados | GA biometría / portería | Legal + CPO |
| **G-ACCOUNTABILITY** | Rendición / licitación | Plantillas rendición; umbrales compra; portales L3 + prestación L1→L2 | `doc cumplido` | [acta cierre doc](acta-cierre-doc-g-accountability-ceo.md); matrices + [plantillas](../product/plantillas-rendicion-m32.md); **R32** cerrado doc; dictamen Legal solo GA | GA M32 | Legal + CFO + CPO |
| **G-SAC-TIER** | SAC multinivel | Colas L0/L1/L2 aisladas; escalamiento; PII enmascarada L0 | `en progreso` | [runbook-sac-l0.md](../ops/runbook-sac-l0.md); [roster](../ops/acta-ops-sac-l0-roster.md) v1 fechas; drill **2026-02-15**; O1 nombres due 2026-01-25 | GA M33 (sin waiver) | CPO + CTO |
| **G-AGENT-OPS** | Operación por agentes (ADR-019) | Mandato por agente, `ApprovalRequest`, kill switch por módulo/tenant, declaración por funcionalidad en M19 y specs | `en progreso` | [ADR-019](../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md); base legal Ley 2300 arts. 1–5 verificada (secretariasenado) | Antes de GA de cobranza y PQRS | CTO + Legal |
| **G-COMMS-PLATFORM** | Plataforma de comunicaciones, notificaciones y eventos (ADR-020) | Outbox + envelope versionado + consumidores idempotentes + preferencias y horário aplicados antes de cualquier envío | `propuesto` | [ADR-020](../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md); [especificación](../engineering/plataforma-comunicaciones-notificaciones-eventos.md) | CM-0 a CM-3; cualquier canal nuevo | CTO + Legal |
| **G-COMMS-EMAIL-SMS** | Provedor de e-mail y SMS | Escolha com doc oficial, versão latest estável e linha no stack-catalog antes de código | `abierto` | [especificación §13](../engineering/plataforma-comunicaciones-notificaciones-eventos.md) | CM-5 | CTO + CFO |
| **G-LEGAL-COMMS-HORARIO** | Horário de contacto fuera de cobranza (Ley 2300) | Dictamen sobre extensión de franjas y excepción `crisis` | `abierto` | [especificación §7](../engineering/plataforma-comunicaciones-notificaciones-eventos.md) | Avisos de crisis M6 | Legal |
| **G-COMMS-RETENCION** | Retención de eventos, entregas y logs | Prazo verificado con fonte legal | `abierto` | [especificación §13](../engineering/plataforma-comunicaciones-notificaciones-eventos.md) | GA CM-2 | Legal + CTO |
| **G-COMPLIANCE-AUDIT** | Control interno | Checklists sin certificación ISO; audit append-only; retención 1581 | `en progreso` | [disclaimers-compliance-m34-ui.md](../product/disclaimers-compliance-m34-ui.md) borrador **R34** | GA M34 | Legal + CTO |

---

## Mapa gate → veredicto épica (snapshot)

Fuente detallada: [debate-critic.md](debates/debate-critic.md) rodada 10.

| Épica | Veredicto Crítico | Gates hard |
| --- | --- | --- |
| E0 | GO condicionado (doc **G-DOC-E0** cumplido; gate 4 ✅) | G-TENANT (pool RLS real), G-STAGING |
| E1 | GO condicionado | G-TENANT, G-OPS (borrador) |
| E2 | NO-GO GA / dev interno OK | G-LEGAL-PQRS, G-LEGAL-MKT, G-LEGAL-MSA |
| E3 | GO condicionado | G-TENANT |
| E4 | NO-GO | G-FISC, G-PAY, G-TENANT |
| E5 | NO-GO | G-LEGAL-ASM, G-LEGAL-MKT |
| E6 | NO-GO | G-HW-OEM, G-IA, G-PAY |

---

## Hallazgos alta — backlog transversal

| ID | Tema | Mitigación corta | Gate |
| --- | --- | --- | --- |
| R1-H1 | Scope «soma» vs capacidad | Capas A/B/C en doc posicionamiento | G-SCOPE |
| R2-H1 | FE DIAN como UI | ADR + partner + sandbox | G-FISC |
| R3-H1 | Copy Ley 675 | Checklist marketing | G-LEGAL-MKT |
| R6-H1 | IA sin grounding | RAG por tenant + bloqueos | G-IA |
| R7-H1 | Ship sin RLS | Merge blocker CI | G-TENANT |
| R8-H1 | TTM irreal | Roadmap público honesto | G-SCOPE |
| R9-H2 | SLA portería | Runbook P1 | G-OPS |
| R5-H2 | MQTT ACL | mTLS + pentest | G-HW-OEM |
| **R32** | Portal rendición M32 | Matriz publicación + copy legal portal | G-ACCOUNTABILITY |
| **R33** | SAC-L0 | Runbook + mascaramento PII + escalamiento | G-SAC-TIER |
| **R34** | Checklists M34 | Disclaimers «no certificación» + retenção log | G-COMPLIANCE-AUDIT |
| **R35** | Centro jurídico L1→L2 | Contrato tipo honorarios revisado abogado | G-LEGAL-COBRANZA |
| **R36** | Marketing 5 OEM acceso | Capa B = 1 OEM cert; resto roadmap ADR-004 | G-HW-OEM |
| **R37** | PII en log / dashboard M37 | Mascaramiento + retención; ADR OTel | G-OBS-DASHBOARD |
| **R38** | Gmail indexación 1581 M38 | DPA Google + scopes mínimos CRUD matriz | G-GOOGLE-WORKSPACE |
| **R39** | Traspaso M31 sin dictamen Legal | Acta tipo borrador + triple consent + corte M35 | G-MIGRATION-ADMIN |
| **R40** | Ads sectoriales / menores | Checklist campanha + aprobación conjunto | G-ADS |
| **R41** | Motor HE/recargos M39 como «nómina» | Disclaimers referenciales; rule pack Legal; export only | G-RH-TIME-ENGINE, G-RH-LABORAL |
| **R42** | DB-D sin personas RBAC explícitas | [personas-consejo-roles-rbac.md](../product/personas-consejo-roles-rbac.md) + API E0 council summary | G-COUNCIL-SHELL |
| **R43** | Licitación sin portal proveedor | Spec **M43** + wireframes | G-VENDOR-PORTAL |
| **R44** | Vencimientos dispersos M34/SST | Spec **M44** calendario | G-OBLIGATIONS-CAL |
| **R45** | DPT-03 sin M35 en menú departamental | DPT-03 actualizado + J24 | G-FIN-RECON |
| **R46** | Comité convivencia ≠ consejo | Ext. M25 workflow doc | G-LEGAL-OPS |
| **R47** | Comité convivencia roles | `miembro_comite_convivencia` en M25 ext. | G-LEGAL-OPS |
| **R48** | Reservas/taskboard/seguridad só doc | Slice E2 dev M7/M11/M21 + [enrutamiento](../product/submodulo-enrutamiento-novedades-m5-m21-m11.md); NO-GO GA calendário nativo/MQTT OT | G-OPS, G-HW-OEM |
| **R49** | Bre-B: sin evidencia de API en Wompi/bancos; cero menciones en docs | Verificar API y registrar en `integracion-wompi.md` ([reanálisis §5](../product/reanalisis-competencia-gaps-oportunidades-2026-12.md)) | G-PAY |
| **R50** | Ley 2300 (cobranza) sin spec en M22 | Spec de límites de contacto y evidencia de ejecución; sin código hasta dictamen | G-LEGAL-COBRANZA |
| **R51** | Competidores nuevos sin ficha (Homyco, TREBET, Cuotafy, Condia, HolaJuntos, Hoomee, DomoNow) | Agregar como C-092+ en `cobertura-100-concorrentes.md` | — |
| **R52** | SLA/calificación M33, quórum por coeficiente M10, export CSV contador M13 sin confirmar | Verificar en specs y completar | — |
| **R53** | Parqueadero por tiempo (N1) sin spec | Extensión M3 + M8; P3 | G-PAY, G-OPS |
| **R54** | Score de morosidad explicable (N3) | Spec post-piloto (requiere historial) | G-OBS-DASHBOARD |
| **R55** | Redacción asistida de actas (N4) | Spec con revisión humana obligatoria; post-piloto | G-IA, G-LEGAL-ASM |
| **R56** | gestorph.com y miconjunto.app sin verificar; fichas GAP-C07/C08 | Reverificar dominios y corregir fichas | — |
| **R57** | Operación por agentes (ADR-019): cobranza sujeta a franjas Ley 2300 art. 3 por defecto; kill switch y ApprovalRequest sin diseñar | Diseñar `ApprovalRequest`/kill switch; calendario festivos CO; declarar operación por agente en M19/M22/M5/M25 | G-AGENT-OPS |
| **R58** | Plataforma de comunicaciones sem contrato de evento, preferências nem horário; risco de envio duplicado e de contacto fora de franja | Outbox, envelope versionado, `processed_event`, `contact_preference` e horário antes de qualquer canal | G-COMMS-PLATFORM |

---

## Flujo de decisión (gate)

```mermaid
flowchart TD
  P[Propuesta GA épica o campaña] --> Q{¿Gate aplicable cumplido?}
  Q -->|No| N[NO-GO — registrar en esta tabla]
  Q -->|Sí| W{¿Severidad alta residual?}
  W -->|Sí| C[GO condicionado + fecha re-review]
  W -->|No| G[GO — actualizar estado gate]
  N --> R[Escalar CEO / owner gate]
```

---

## Historial de cambios

| Fecha | Cambio |
| --- | --- |
| 2026-12-07 | Creación inicial; 13 gates; veredictos E0–E6 desde debate-critic |
| 2026-12-08 | G-SCOPE: capas A/B/C en posicionamento §4.1; CEO R9–R10 en ceo-orquestracao |
| 2026-12-09 | Crítico: columna evidencia/puntero; E2 gates alineados a catálogo; debate-critic R1-H2 mitigado doc |
| 2026-12-08 | Worker critic confirma idle: docs alinhados (R9–R10, G-\*, E0–E6); CEO reply `msg_0f5be531a107`; gate item 4 pendente usuário |
| 2026-12-08 | **Judge:** D1–D5 decididos; G-SCOPE cumplido doc; G-PAY/G-FISC/G-HW-OEM → en progreso — [judge-avaliacao-decisoes.md](judge-avaliacao-decisoes.md) |
| 2026-12-08 | Revisão M32–M34; backlog **R32–R34**; [critico-revisao-m32-m34.md](critico-revisao-m32-m34.md) |
| 2026-12-08 | **G-LEGAL-COBRANZA** — dashboards asesoría/cobranza L1 proveedor vs L2 directo |
| 2026-12-08 | Borradores **R32–R35** en main; gates G-ACCOUNTABILITY, G-SAC-TIER, G-COMPLIANCE-AUDIT, G-LEGAL-COBRANZA → `en progreso` |
| 2026-12-08 | **R33:** roster P0 explícito en runbook-sac-l0; GA bloqueado hasta acta Ops + Legal (sin waiver) |
| 2026-12-08 | **ADR-018** aceito (CEO): T3 `administracion@` add-on pago; scope `drive.file` para M32 — gates G-GOOGLE-WORKSPACE, G-LEGAL-MSA |
| 2026-12-08 | **Onda 2:** debates COO–CCS + M37/M38 — notas em gates G-OPS, G-HW-OEM, G-RH-LABORAL, G-MEDIA, G-MARKETPLACE, G-GOOGLE-WORKSPACE; backlog **R36–R40** — [critico-revisao-onda-2-m37-m38.md](critico-revisao-onda-2-m37-m38.md) |
| 2026-12-08 | **G-ACCOUNTABILITY** `doc cumplido`: M32 Parte C, matrices L3/L2, plantillas, J19–J20, C-092 — [acta-cierre-doc-g-accountability-ceo.md](acta-cierre-doc-g-accountability-ceo.md); **R32** cerrado doc |
| 2026-12-08 | **ADR-017** + **G-BANK-MCP** / **G-FIN-RECON** doc: MCP adapters bancos top 3 CO (Bancolombia, Davivienda, Banco de Bogotá) |
| 2026-12-08 | **Personas consejo:** M43/M44, DB-D P1, **R42–R47**, **G-COUNCIL-SHELL**, **G-VENDOR-PORTAL**, **G-OBLIGATIONS-CAL** — [acta-personas-consejo-e-m43-m44-ceo.md](acta-personas-consejo-e-m43-m44-ceo.md); API `GET /v1/council/dashboard-summary` |
| 2026-12-08 | **Merge CHRO wave C:** [debate-chro-detalle-es-co.md](debates/debate-chro-detalle-es-co.md); DPT-05 matriz P-ADM/P-COP/P-CAM + KPI-RH-B01–B10 / F01–F07 + **G-DPA-GEO**; gates **G-RH-EVAL**, **G-RH-PAYROLL-EXPORT** |
| 2026-12-08 | **Pilares externos CEO:** [acta-resolucion-pilares-externos-ceo.md](acta-resolucion-pilares-externos-ceo.md); G-LEGAL-MKT/PQRS, G-FISC, G-HW-OEM, G-OPS, G-SAC-TIER evidencia actualizada |
| 2026-12-08 | **CEO M39** asistencia Colombia + GeoVictoria/Buk benchmark — gates **G-RH-TIME-ENGINE**, **G-DPA-BIO-STAFF**; **R41**; C-087–C-091 |
| 2026-12-08 | **Acta G0-1** + acta tipo **G-MIGRATION-ADMIN** borrador; disclaimers/anexo M39 — gates M31 y M39 → `en progreso` doc |

---

*Próxima revisión:* cerrar gates **G-*** com owners (CTO: RLS/CI, Legal: MSA, CFO: piloto DIAN; Integrações: lab OEM). Base doc: [posicionamento-soma](../product/posicionamento-soma-competidores.md), 7 debates Orca, [debate-critic](debates/debate-critic.md). **G-SCOPE:** [acta-g-scope-ceo.md](acta-g-scope-ceo.md).

---

## Mandato CEO (pt-BR) — código

**Gate 4 ✅ (2026-12-08):** código **permitido** só **Épica E0** (ADR-001) em `apps/api` — [acta-gate-4-e0-codigo.md](acta-gate-4-e0-codigo.md). **NO-GO GA** e épocas E1–E6 até gates G-* cumplidos. Documentação programa **G-PROGRAM-DOC** cerrada.

Template de rodada (obrigatório nos debates):

```markdown
## Crítico (rodada N)
- **Riscos:**
- **Evidência em falta:**
- **Decisões:**
- **Veredicto:** seguir | pausar | reduzir escopo
```

---

---
title: Crítico consolidado — gates red team GestiaPH
status: draft
locale: es-CO
last_updated: 2026-12-08
owner_role: critic
references:
  - docs/programa/debates/debate-critic.md
  - docs/programa/debates/debate-cco.md
  - docs/programa/debates/debate-legal.md
---

# Consolidado red team — tabla de gates

Vista única para CEO/programa. Gates **G-MARKETPLACE**, **G-ADS**, **G-MEDIA** definidos en [debate-cco.md](debates/debate-cco.md) (rodada 5 + anexo gates).

**Leyenda estado:** `abierto` | `en progreso` | `cumplido` | `waived` (solo con registro CEO + riesgo aceptado)

---

## Tabla de gates (actualizada 2026-12-08)

| Gate | Dimensión | Criterio GO (resumen) | Estado | Hitos bloqueados | Severidad máx. | Owner |
| --- | --- | --- | --- | --- | --- | --- |
| **G-TENANT** | Seguridad multi-tenant | RLS; test fuga cross-tenant CI merge blocker; prefijo tenant Redis/MQTT | `abierto` | GA E1–E6; primer cliente pagado | Alta | CTO |
| **G-STAGING** | Infra | Staging Compose operativo | `abierto` | Prod MQTT/auth | Media | CTO / Ops |
| **G-LEGAL-MKT** | Legal / marketing | Checklist debate-legal rodada 5 | `abierto` | Marketing público | Alta | CMO + Legal ext. |
| **G-LEGAL-MSA** | Contratos | MSA es-CO + anexo 1581 | `abierto` | Ventas B2B | Alta | Legal ext. + CFO |
| **G-LEGAL-ASM** | Asambleas | Disclaimers acta/modalidad | `abierto` | GA E5 | Alta | Legal ext. + CPO |
| **G-LEGAL-PQRS** | PQRS | Plazos configurables; sin garantía en copy | `abierto` | GA E2 PQRS | Alta | Legal ext. + CPO |
| **G-FISC** | DIAN / NIIF | ADR FE; habilitación sandbox; cert por `coproperty_id` | `abierto` | GA E4 | Alta | CFO + CTO |
| **G-PAY** | Pagos | PSP CO; API agnóstica; tokenización | `abierto` | GA E4 pagos | Alta | CFO + CTO |
| **G-OPS** | Soporte | Runbook P1; SLA; export | `en progreso` | SLA portería E1 | Alta | CMO / Ops |
| **G-HW-OEM** | Hardware | 1 OEM ref; mTLS sin wildcards | `abierto` | GA E6; «5 OEM» | Alta | Integrações + CTO |
| **G-IA** | IA | Grounded; human-in-the-loop PQRS | `abierto` | GA IA | Alta | CPO + CTO |
| **G-SCOPE** | Producto | Posicionamiento capas A/B/C + acta CEO | `abierto` | RFP «soma» | Alta | CPO + CEO |
| **G-DPA-BIO** | Datos visitantes | Biometría off default; retención | `abierto` | GA biometría | Alta | Legal + CPO |
| **G-MARKETPLACE** | Marketplace B2B2C | M24 Capa B piloto; moderador PH; política datos; adopción residente ≥40 %; **G-TENANT** + **G-LEGAL-MSA** | `abierto` | GA comercial **M27** + **M30** listados | Alta | **CCO** + Legal |
| **G-ADS** | Publicidad | **G-MARKETPLACE** + **G-LEGAL-MKT** ampliado (patrocinio, menores); DPT-16; sin ad server prod v1 | `abierto` | **M29**; patrocinio pagado M6/M28/M30 | Alta | **CCO** + CMO + Legal |
| **G-MEDIA** | Medios indoor | Pantalla piloto; playlist editorial 2 semanas; contrato **sin RTB**; consejo informado | `abierto` | **M20** prod; venta «ingresos por pantallas» | Alta | **CCO** + Integrações |

### Co-requisitos gates CCO

```mermaid
flowchart TD
  GT[G-TENANT + G-LEGAL-MSA] --> GM[G-MARKETPLACE]
  GM --> GA[G-ADS]
  GM --> GI[G-MEDIA]
  GLM[G-LEGAL-MKT ampliado] --> GA
```

---

## Hallazgos alta — marketplace (debate CCO)

| ID | Tema | Mitigación | Gate |
| --- | --- | --- | --- |
| R-CCO-1 | Patrocinio en M6 mezclado con mora/PQRS | Templates separadas; toggle off default | G-ADS |
| R-CCO-2 | Programática M20 por defecto | Prohibición contractual + spec M20 | G-MEDIA |
| R-CCO-3 | M28 «recomendación» implícita | Disclaimers + solo «Patrocinio» etiquetado | G-ADS |
| R-CCO-4 | Marketplace sin moderación | Moderador nombrado; SLA 5 días hábiles | G-MARKETPLACE |

---

## Historial de cambios

| Fecha | Cambio |
| --- | --- |
| 2026-12-07 | Base 13 gates (copia programa) |
| 2026-12-08 | **G-MARKETPLACE**, **G-ADS**, **G-MEDIA** — fuente [debate-cco.md](debates/debate-cco.md) wave C CEO |

---

*Solo documentación. Crítico simulado por rodada/gate en debate-cco (anexo gates).*

---

---
title: Crítico consolidado — gates red team GestiaPH
status: draft
locale: es-CO
last_updated: 2026-12-08
owner_role: critic
references:
  - docs/programa/debates/debate-critic.md
  - docs/programa/debates/debate-cco.md
  - docs/programa/debates/debate-legal.md
---

# Consolidado red team — tabla de gates

Vista única para CEO/programa. Gates **G-MARKETPLACE**, **G-ADS**, **G-MEDIA** definidos en [debate-cco.md](debates/debate-cco.md) (rodada 5 + anexo gates).

**Leyenda estado:** `abierto` | `en progreso` | `cumplido` | `waived` (solo con registro CEO + riesgo aceptado)

---

## Tabla de gates (actualizada 2026-12-08)

| Gate | Dimensión | Criterio GO (resumen) | Estado | Hitos bloqueados | Severidad máx. | Owner |
| --- | --- | --- | --- | --- | --- | --- |
| **G-TENANT** | Seguridad multi-tenant | RLS; test fuga cross-tenant CI merge blocker; prefijo tenant Redis/MQTT | `abierto` | GA E1–E6; primer cliente pagado | Alta | CTO |
| **G-STAGING** | Infra | Staging Compose operativo | `abierto` | Prod MQTT/auth | Media | CTO / Ops |
| **G-LEGAL-MKT** | Legal / marketing | Checklist debate-legal rodada 5 | `abierto` | Marketing público | Alta | CMO + Legal ext. |
| **G-LEGAL-MSA** | Contratos | MSA es-CO + anexo 1581 | `abierto` | Ventas B2B | Alta | Legal ext. + CFO |
| **G-LEGAL-ASM** | Asambleas | Disclaimers acta/modalidad | `abierto` | GA E5 | Alta | Legal ext. + CPO |
| **G-LEGAL-PQRS** | PQRS | Plazos configurables; sin garantía en copy | `abierto` | GA E2 PQRS | Alta | Legal ext. + CPO |
| **G-FISC** | DIAN / NIIF | ADR FE; habilitación sandbox; cert por `coproperty_id` | `abierto` | GA E4 | Alta | CFO + CTO |
| **G-PAY** | Pagos | PSP CO; API agnóstica; tokenización | `abierto` | GA E4 pagos | Alta | CFO + CTO |
| **G-OPS** | Soporte | Runbook P1; SLA; export | `en progreso` | SLA portería E1 | Alta | CMO / Ops |
| **G-HW-OEM** | Hardware | 1 OEM ref; mTLS sin wildcards | `abierto` | GA E6; «5 OEM» | Alta | Integrações + CTO |
| **G-IA** | IA | Grounded; human-in-the-loop PQRS | `abierto` | GA IA | Alta | CPO + CTO |
| **G-SCOPE** | Producto | Posicionamiento capas A/B/C + acta CEO | `abierto` | RFP «soma» | Alta | CPO + CEO |
| **G-DPA-BIO** | Datos visitantes | Biometría off default; retención | `abierto` | GA biometría | Alta | Legal + CPO |
| **G-MARKETPLACE** | Marketplace B2B2C | M24 Capa B piloto; moderador PH; política datos; adopción residente ≥40 %; **G-TENANT** + **G-LEGAL-MSA** | `abierto` | GA comercial **M27** + **M30** listados | Alta | **CCO** + Legal |
| **G-ADS** | Publicidad | **G-MARKETPLACE** + **G-LEGAL-MKT** ampliado (patrocinio, menores); DPT-16; sin ad server prod v1 | `abierto` | **M29**; patrocinio pagado M6/M28/M30 | Alta | **CCO** + CMO + Legal |
| **G-MEDIA** | Medios indoor | Pantalla piloto; playlist editorial 2 semanas; contrato **sin RTB**; consejo informado | `abierto` | **M20** prod; venta «ingresos por pantallas» | Alta | **CCO** + Integrações |

### Co-requisitos gates CCO

```mermaid
flowchart TD
  GT[G-TENANT + G-LEGAL-MSA] --> GM[G-MARKETPLACE]
  GM --> GA[G-ADS]
  GM --> GI[G-MEDIA]
  GLM[G-LEGAL-MKT ampliado] --> GA
```

---

## Hallazgos alta — marketplace (debate CCO)

| ID | Tema | Mitigación | Gate |
| --- | --- | --- | --- |
| R-CCO-1 | Patrocinio en M6 mezclado con mora/PQRS | Templates separadas; toggle off default | G-ADS |
| R-CCO-2 | Programática M20 por defecto | Prohibición contractual + spec M20 | G-MEDIA |
| R-CCO-3 | M28 «recomendación» implícita | Disclaimers + solo «Patrocinio» etiquetado | G-ADS |
| R-CCO-4 | Marketplace sin moderación | Moderador nombrado; SLA 5 días hábiles | G-MARKETPLACE |

---

## Historial de cambios

| Fecha | Cambio |
| --- | --- |
| 2026-12-07 | Base 13 gates (copia programa) |
| 2026-12-08 | **G-MARKETPLACE**, **G-ADS**, **G-MEDIA** — fuente [debate-cco.md](debates/debate-cco.md) wave C CEO |

---

*Solo documentación. Crítico simulado por rodada/gate en debate-cco (anexo gates).*

---

---
title: Crítico consolidado — gates red team GestiaPH
status: draft
locale: es-CO
last_updated: 2026-12-08
owner_role: critic
references:
  - docs/programa/debates/debate-critic.md
  - docs/programa/debates/debate-cto.md
  - docs/programa/debates/debate-legal.md
---

# Consolidado red team — tabla de gates

Vista única para CEO/programa: **gates** que bloquean GO comercial o GA de épica. El Crítico actualiza esta tabla tras debates transversales; responsable de cierre es el rol indicado (no el Crítico).

**Leyenda estado:** `abierto` | `en progreso` | `cumplido` | `waived` (solo con registro CEO + riesgo aceptado)

---

## Tabla de gates (actualizada 2026-12-09)

| Gate | Dimensión | Criterio GO (resumen) | Estado | Evidencia / puntero (snapshot) | Épicas bloqueadas | Owner |
| --- | --- | --- | --- | --- | --- | --- |
| **G-TENANT** | Seguridad multi-tenant | RLS en dominio; test fuga CI merge blocker; prefijo tenant Redis/MQTT | `abierto` | [ADR-001](../architecture/adr/ADR-001-multi-tenant-rls.md); **falta** job CI en repo | GA E1–E6 | CTO |
| **G-STAGING** | Infra | Staging Compose espelho antes día 45 | `abierto` | [blueprint](../architecture/blueprint-desenvolvimento.md) E0; **falta** ambiente nomeado | Prod MQTT/auth | CTO / Ops |
| **G-LEGAL-MKT** | Legal / marketing | Checklist [debate-legal](debates/debate-legal.md) R5; sin claims Ley 675/DIAN | `abierto` | Checklist em draft; [brief asesor](debates/brief-revision-asesor-legal-co.md) listo; **falta** dictamen abogado | Marketing público | CMO + Legal ext. |
| **G-LEGAL-MSA** | Contratos | MSA es-CO + anexo 1581 antes 1.er pagador | `abierto` | [debate-legal](debates/debate-legal.md); **falta** MSA revisado | Ventas B2B | Legal ext. + CFO |
| **G-LEGAL-ASM** | Asambleas | Disclaimers acta/modalidad; checklist abogado | `abierto` | Copy draft en debate-legal; **falta** acta tipo | GA E5 | Legal + CPO |
| **G-LEGAL-PQRS** | PQRS | Plazos configurables; matriz tipos→plazo firmada | `abierto` | [debate-legal](debates/debate-legal.md) + M5 catálogo; **falta** matriz firmada | GA E2 | Legal + CPO |
| **G-FISC** | DIAN / NIIF | ADR FE; habilitación sandbox por `coproperty_id` | `en progreso` | [ADR-003](../architecture/adr/ADR-003-dian-strategy.md); Judge **D2** shortlist 2 PT + SLA — **falta** RFP assinado + piloto | GA E4 | CFO + CTO |
| **G-PAY** | Pagos / wallets | PSP CO; tokenización; recibo ≠ FE | `en progreso` | [ADR-002](../architecture/adr/ADR-002-wompi-payment-flow.md); Judge **D1** NIT copropiedad titular — **falta** contrato/KYC piloto | GA E4/E6 pagos | CFO + CTO |
| **G-OPS** | Soporte | Runbook P1 portería/MQTT; export/offboarding | `en progreso` | [debate-critic](debates/debate-critic.md) R9; runbook **borrador** — ver R9-H2 | E1 GA SLA | CMO / Ops |
| **G-HW-OEM** | Hardware | 1 OEM ref certificado; mTLS; firmware cerrado | `en progreso` | [ADR-004](../architecture/adr/ADR-004-access-oem-adapters.md); Judge **D4/D5** edge + MQTT — **falta** acta lab medida | GA E6 | Integrações + CTO |
| **G-IA** | IA | Grounded; human-in-the-loop; ADR proveedor | `abierto` | [debate-critic](debates/debate-critic.md) R6; **falta** ADR IA | GA IA | CPO + CTO |
| **G-SCOPE** | Producto | Capas A/B/C + exclusions; acta CEO | `cumplido` | [acta-g-scope-ceo.md](acta-g-scope-ceo.md); [posicionamento §4.1](../product/posicionamento-soma-competidores.md); Judge 2026-12-08 | RFP «soma» | CPO + CEO |
| **G-COVERAGE** | Producto / competencia | 26 vendors CO + patrones LATAM mapeados a M1–M34 y U1–U68; matriz C-001–C-082; moats **D15–D18** | `cumplido` | [cobertura-100-concorrentes.md](../product/cobertura-100-concorrentes.md) 2026-12-08 | Narrativa «gap» vs competidor | CPO + CEO |
| **G-MEDIA** | Medios indoor | Avisos legales cartelería; sin ads programáticos por defecto; acta si slots comerciales | `abierto` | [modulo-medios-indoor.md](../product/modulo-medios-indoor.md); **falta** revisión legal copy | GA M20 / slots comerciales | Legal + CPO |
| **G-LEGAL-OPS** | Jurídico operativo / convivencia | Tipos expediente, comparendos, plantillas sin sobrepromesa; multas a cartera solo con acta | `abierto` | [modulo-gestion-juridica.md](../product/modulo-gestion-juridica.md), [modulo-convivencia-sanciones.md](../product/modulo-convivencia-sanciones.md); **falta** revisión abogado | GA M22, M25 | Legal + CPO |
| **G-LEGAL-COBRANZA** | Asesoría / cobranza dashboards | Modos L1 proveedor vs L2 directo; honorarios y % con tope; judicial con acta; sin «recuperación garantizada» | `en progreso` | [plantilla-contrato-servicios-juridico-cobranza-l1-l2.md](../product/plantilla-contrato-servicios-juridico-cobranza-l1-l2.md) borrador **R35** | GA centro jurídico M22/M8 | Legal + CFO + CPO |
| **G-MOBILE-STORE** | Apps tienda | Privacy es-CO; cuenta demo review; 2 apps/OS; wallets según G-PAY | `abierto` | [modulo-apps-moviles-nativas.md](../product/modulo-apps-moviles-nativas.md); **falta** binaries | GA E3/E5 móvil | CPO + CTO |
| **G-RH-LABORAL** | Talento humano | Copy UI y exportes sin prometer nómina/PILA sustituta | `abierto` | [departamento-rh-recursos-humanos.md](../product/departamento-rh-recursos-humanos.md) | GA DPT-05 | Legal + CPO |
| **G-PLATFORM-ADMIN** | Console DB-0 `/platform` | Roles L0 separados de L1/L2; sesión soporte auditada; PII enmascarada; API `platform/*` | `abierto` | [dashboard-plataforma-saas.md](dashboard-plataforma-saas.md) | GA console interno | CTO + Crítico |
| **G-MARKETPLACE** | Vitrine / directorio admin | Opt-in Habeas Data; no certificación falsa; patrocinio etiquetado | `abierto` | [modulo-ecossistema-marketplace.md](../product/modulo-ecossistema-marketplace.md) | GA M27–M28 | Legal + CPO |
| **G-ADS** | Publicidad y parceiros | Contenido patrocinado; aprobación conjunto; restricciones sectoriales | `abierto` | [modulo-plataforma-publicidad-ads.md](../product/modulo-plataforma-publicidad-ads.md) | GA M29–M30 | Legal + CMO + CPO |
| **G-MIGRATION-ADMIN** | Traspaso administradora | Triple consentimiento; acta adjunta; corte contable; playbook soporte | `abierto` | [modulo-cambio-administradora.md](../product/modulo-cambio-administradora.md) | GA M31 | Legal + CTO + CFO |
| **G-DPA-BIO** | Datos visitantes | Bio off default; retención; avisos portería | `abierto` | [debate-legal](debates/debate-legal.md); **falta** avisos aprobados | GA biometría | Legal + CPO |
| **G-ACCOUNTABILITY** | Rendición / licitación | Plantillas rendición; umbrales compra sin sobrepromesa; portal transparencia | `en progreso` | [matriz-portal-transparencia-m32.md](../product/matriz-portal-transparencia-m32.md) borrador **R32**; falta dictamen Legal | GA M32 | Legal + CFO + CPO |
| **G-SAC-TIER** | SAC multinivel | Colas L0/L1/L2 aisladas; escalamiento; PII enmascarada L0 | `en progreso` | [runbook-sac-l0.md](../ops/runbook-sac-l0.md) **R33** roster P0 explícito; falta acta Ops nombres | GA M33 (sin waiver) | CPO + CTO |
| **G-COMPLIANCE-AUDIT** | Control interno | Checklists sin certificación ISO; audit append-only; retención 1581 | `en progreso` | [disclaimers-compliance-m34-ui.md](../product/disclaimers-compliance-m34-ui.md) borrador **R34** | GA M34 | Legal + CTO |

---

## Mapa gate → veredicto épica (snapshot)

Fuente detallada: [debate-critic.md](debates/debate-critic.md) rodada 10.

| Épica | Veredicto Crítico | Gates hard |
| --- | --- | --- |
| E0 | GO condicionado | G-TENANT, G-STAGING |
| E1 | GO condicionado | G-TENANT, G-OPS (borrador) |
| E2 | NO-GO GA / dev interno OK | G-LEGAL-PQRS, G-LEGAL-MKT, G-LEGAL-MSA |
| E3 | GO condicionado | G-TENANT |
| E4 | NO-GO | G-FISC, G-PAY, G-TENANT |
| E5 | NO-GO | G-LEGAL-ASM, G-LEGAL-MKT |
| E6 | NO-GO | G-HW-OEM, G-IA, G-PAY |

---

## Hallazgos alta — backlog transversal

| ID | Tema | Mitigación corta | Gate |
| --- | --- | --- | --- |
| R1-H1 | Scope «soma» vs capacidad | Capas A/B/C en doc posicionamiento | G-SCOPE |
| R2-H1 | FE DIAN como UI | ADR + partner + sandbox | G-FISC |
| R3-H1 | Copy Ley 675 | Checklist marketing | G-LEGAL-MKT |
| R6-H1 | IA sin grounding | RAG por tenant + bloqueos | G-IA |
| R7-H1 | Ship sin RLS | Merge blocker CI | G-TENANT |
| R8-H1 | TTM irreal | Roadmap público honesto | G-SCOPE |
| R9-H2 | SLA portería | Runbook P1 | G-OPS |
| R5-H2 | MQTT ACL | mTLS + pentest | G-HW-OEM |
| **R32** | Portal rendición M32 | Matriz publicación + copy legal portal | G-ACCOUNTABILITY |
| **R33** | SAC-L0 | Runbook + mascaramento PII + escalamiento | G-SAC-TIER |
| **R34** | Checklists M34 | Disclaimers «no certificación» + retenção log | G-COMPLIANCE-AUDIT |
| **R35** | Centro jurídico L1→L2 | Contrato tipo honorarios revisado abogado | G-LEGAL-COBRANZA |

---

## Flujo de decisión (gate)

```mermaid
flowchart TD
  P[Propuesta GA épica o campaña] --> Q{¿Gate aplicable cumplido?}
  Q -->|No| N[NO-GO — registrar en esta tabla]
  Q -->|Sí| W{¿Severidad alta residual?}
  W -->|Sí| C[GO condicionado + fecha re-review]
  W -->|No| G[GO — actualizar estado gate]
  N --> R[Escalar CEO / owner gate]
```

---

## Historial de cambios

| Fecha | Cambio |
| --- | --- |
| 2026-12-07 | Creación inicial; 13 gates; veredictos E0–E6 desde debate-critic |
| 2026-12-08 | G-SCOPE: capas A/B/C en posicionamento §4.1; CEO R9–R10 en ceo-orquestracao |
| 2026-12-09 | Crítico: columna evidencia/puntero; E2 gates alineados a catálogo; debate-critic R1-H2 mitigado doc |
| 2026-12-08 | Worker critic confirma idle: docs alinhados (R9–R10, G-\*, E0–E6); CEO reply `msg_0f5be531a107`; gate item 4 pendente usuário |
| 2026-12-08 | **Judge:** D1–D5 decididos; G-SCOPE cumplido doc; G-PAY/G-FISC/G-HW-OEM → en progreso — [judge-avaliacao-decisoes.md](judge-avaliacao-decisoes.md) |
| 2026-12-08 | Revisão M32–M34; backlog **R32–R34**; [critico-revisao-m32-m34.md](critico-revisao-m32-m34.md) |
| 2026-12-08 | **G-LEGAL-COBRANZA** — dashboards asesoría/cobranza L1 proveedor vs L2 directo |
| 2026-12-08 | Borradores **R32–R35** en main; gates G-ACCOUNTABILITY, G-SAC-TIER, G-COMPLIANCE-AUDIT, G-LEGAL-COBRANZA → `en progreso` |
| 2026-12-08 | **R33:** roster P0 explícito en runbook-sac-l0; GA bloqueado hasta acta Ops + Legal (sin waiver) |

---

*Próxima revisión:* cerrar gates **G-*** com owners (CTO: RLS/CI, Legal: MSA, CFO: piloto DIAN; Integrações: lab OEM). Base doc: [posicionamento-soma](../product/posicionamento-soma-competidores.md), 7 debates Orca, [debate-critic](debates/debate-critic.md). **G-SCOPE:** [acta-g-scope-ceo.md](acta-g-scope-ceo.md).

---

## Mandato CEO (pt-BR) — sem código

**NO-GO implementação** até ordem explícita do usuário: apenas planejamento, debates e documentação. Veredictos E0–E6 acima aplicam-se a **GA comercial / código futuro**, não a trabalho doc atual.

Template de rodada (obrigatório nos debates):

```markdown
## Crítico (rodada N)
- **Riscos:**
- **Evidência em falta:**
- **Decisões:**
- **Veredicto:** seguir | pausar | reduzir escopo
```

---

---
title: Crítico consolidado — gates red team GestiaPH
status: draft
locale: es-CO
last_updated: 2026-12-09
owner_role: critic
references:
  - docs/programa/debates/debate-critic.md
  - docs/programa/ceo-orquestracao.md
  - docs/programa/catalogo-modulos.md
  - docs/product/posicionamento-soma-competidores.md
---

# Consolidado red team — tabla de gates

Vista única para CEO/programa: **gates** que bloquean GO comercial o GA de épica. El Crítico registra **evidencia documental** (debates, ADRs, producto); el **owner** cierra con prueba operativa (legal firmado, CI verde, sandbox DIAN, etc.).

**Leyenda estado:** `abierto` | `en progreso` | `cumplido` | `waived` (solo CEO + riesgo aceptado)

**Mandato CEO:** sin código en `apps/`; gates **G-TENANT** / **G-STAGING** en `cumplido` exigen implementación — permanecen abiertos hasta autorización de desarrollo.

---

## Tabla de gates (actualizada 2026-12-09)

| Gate | Dimensión | Criterio GO (resumen) | Estado | Evidencia documental (2026-12-09) | Falta para cumplido | Owner |
| --- | --- | --- | --- | --- | --- | --- |
| **G-SCOPE** | Producto | Soma acotada por ondas; ventas alineada | `en progreso` | [posicionamento-soma-competidores.md](../product/posicionamento-soma-competidores.md) U/D + ondas; [catalogo-modulos.md](catalogo-modulos.md) exclusiones | Acta CEO congelando RFP vs onda | CPO + CEO |
| **G-TENANT** | Multi-tenant | RLS + test fuga CI merge blocker | `abierto` | [debate-cto.md](debates/debate-cto.md) R1, blueprint ADR-001 | Código + CI | CTO |
| **G-STAGING** | Infra | Staging Compose día 45 | `abierto` | debate-cto R8 | Entorno operativo | CTO |
| **G-LEGAL-MKT** | Marketing | Checklist sin claims normativos | `en progreso` | [debate-legal.md](debates/debate-legal.md) rodada 5 | Revisión abogado CO por pieza pública | CMO + Legal ext. |
| **G-LEGAL-MSA** | Contratos | MSA + anexo 1581 | `abierto` | debate-legal rodada 4 lista cláusulas | Plantilla firmada | Legal + CFO |
| **G-LEGAL-PQRS** | PQRS | Plazos configurables; sin garantía | `en progreso` | debate-legal R1; debate-critic R3 | Matriz tipos→plazo abogado | Legal + CPO |
| **G-LEGAL-ASM** | Asambleas | Disclaimers acta/modalidad | `en progreso` | debate-legal R3 disclaimers | Checklist extraordinarias | Legal + CPO |
| **G-DPA-BIO** | Visitantes | Biometría off; retención | `en progreso` | debate-legal R2; catálogo exclusiones | Avisos portería aprobados | Legal + CPO |
| **G-FISC** | DIAN / NIIF | ADR + sandbox + aislamiento NIT | `en progreso` | [debate-cfo.md](debates/debate-cfo.md); ADR-003 proposed; modulo-contabilidad (cpo tree) | PT aliado + habilitación | CFO + CTO |
| **G-PAY** | Pagos | PSP CO; API agnóstica | `en progreso` | debate-cfo flujo Wompi≠factura; debate-critic R4 | Contrato Wompi + diseño PCI | CFO + CTO |
| **G-OPS** | Soporte | Runbook P1 portería; export offboard | `en progreso` | debate-critic R9; debate-legal R4 portabilidad | Runbook operativo + SLA horario CO | CMO / Ops |
| **G-HW-OEM** | Hardware | 1 OEM ref; mTLS; catálogo firmware | `en progreso` | [debate-integracoes.md](debates/debate-integracoes.md); integracion-hardware 5 marcas (doc) | Piloto 1 OEM en campo | Integrações + CTO |
| **G-IA** | IA | RAG tenant; HITL PQRS; ADR proveedor | `en progreso` | posicionamento D7; debate-critic R6; debate-cpo | ADR IA + eval offline | CPO + CTO |

---

## Mapa gate → veredicto épica (catálogo canónico)

Fuente: [debate-critic.md](debates/debate-critic.md) rodada 10 + [catalogo-modulos.md](catalogo-modulos.md).

| Épica | Módulos | Veredicto doc (ahora) | Veredicto código (futuro) | Gates hard |
| --- | --- | --- | --- | --- |
| E0 | M1, M2 | GO | GO condicionado | G-TENANT, G-STAGING |
| E1 | M3–M6 | GO | GO condicionado | G-TENANT, G-LEGAL-PQRS, G-OPS |
| E2 | M12, M7 | GO diseño | NO-GO GA OEM | G-HW-OEM |
| E3 | M8, M9 | GO mock | NO-GO | G-FISC, G-PAY, G-TENANT |
| E4 | M13 | GO debate | NO-GO | G-FISC |
| E5 | M11 | GO journeys | GO condicionado | G-TENANT |
| E6 | M10 | GO disclaimers | NO-GO GA | G-LEGAL-ASM |

---

## Rodadas CEO R9–R10 (registro Crítico)

| Rodada | Entrada | Salida Crítico | Siguiente paso owner |
| --- | --- | --- | --- |
| **R9** | Debates 7 roles + posicionamiento | Top 10 riesgos en debate-critic § CEO R9 | CEO: PT DIAN shortlist; piloto OEM |
| **R10** | Mandato sin código | **GO** doc E0; **NO-GO** código E1+ | Usuario autoriza dev; luego cerrar G-TENANT en CI |

Template obligatorio (debates): ver [ceo-orquestracao.md](ceo-orquestracao.md).

---

## Hallazgos alta — backlog transversal

| ID | Tema | Gate | Evidencia |
| --- | --- | --- | --- |
| R1-H1 | Soma vs capacidad | G-SCOPE | posicionamento §4 ondas |
| R2-H1 | FE DIAN como UI | G-FISC | debate-cfo, ADR-003 |
| R3-H1 | Copy Ley 675 | G-LEGAL-MKT | debate-legal |
| R5-H2 | MQTT ACL | G-HW-OEM | debate-cto R4, debate-integracoes |
| R6-H1 | IA sin grounding | G-IA | debate-critic R6 |
| R7-H1 | Ship sin RLS | G-TENANT | debate-cto |
| R9-H2 | SLA portería | G-OPS | debate-critic R9 |

**Mitigados doc:** R1-H2 (posicionamento versionado); R8-H3 (ondas land-and-expand).

---

## Flujo de decisión (gate)

```mermaid
flowchart TD
  P[Propuesta GA épica o campaña] --> Q{¿Gate aplicable cumplido?}
  Q -->|No| N[NO-GO — actualizar tabla]
  Q -->|Sí| W{¿Mandato código CEO/usuario?}
  W -->|No| D[GO solo documentación]
  W -->|Sí| G[GO implementación si CI/legal OK]
  N --> R[Owner gate + evidencia]
```

---

## Historial de cambios

| Fecha | Cambio |
| --- | --- |
| 2026-12-07 | Creación; 13 gates; veredictos E0–E6 |
| 2026-12-08 | G-SCOPE: posicionamento versionado |
| 2026-12-09 | Columna evidencia; épica↔M alineado catálogo; R9–R10 CEO; gates doc `en progreso` con pointers |

---

## Mandato CEO (pt-BR) — sem código

**NO-GO implementação** até ordem explícita do usuário. Estados `en progreso` aqui **não** autorizam merge em `apps/`.

```markdown
## Crítico (rodada N)
- **Riscos:**
- **Evidência em falta:**
- **Decisões:**
- **Veredicto:** seguir | pausar | reduzir escopo
```
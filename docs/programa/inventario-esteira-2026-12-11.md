# Inventário de módulos e prioridade da esteira (2026-12-11)

Status: levantamento do CPO a partir de `docs/specs/modulos/` (52 specs, sem M41), `docs/specs/propostas/` (10 propostas) e `docs/programa/catalogo-modulos.md`. Estado de evidência confere com o cabeçalho de cada spec; a revisão `qa-spec` confirma `path:line` em cada módulo.

Resumo: **0 módulos `pronto`**. Todos os módulos de `docs/specs/modulos/` estão `bloqueado` ou `parcial` em preparação; as propostas M54–M75 estão `documentado`, para debate. Cinco módulos têm código (`real` ou `parcial`): M1, M2, M3, M5, M6, M7, M11, M12, M33, M36, M43, M44, M65 (parcial) e M14 (fixture).

## Ondas de prioridade

- **Onda A – fundação e código existente (P0/P1):** fechar as specs dos módulos que já têm código e os P0 de demo. Ordem sugerida: M2 → M1 → M3 → M5 → M6 → M14 (slice) → M7 → M12 → M65 → M44 → M36 → M43 → M11 → M33.
- **Onda B – P1 sem código:** M4, M8, M21, M39, M42, M54, M55, M64 (depende de M42).
- **Onda C – P2:** demais módulos com preparação `bloqueado` e catálogo P2.
- **Onda D – escopo pendente CEO:** M49–M53 não têm prioridade no catálogo; o CEO decide se entram no programa. A esteira não avança neles até a decisão.

Regra de ordem: Onda A começa por G-TENANT, porque quase todos os módulos bloqueiam nele. O CTO e o SRE fecham G-TENANT em paralelo; a esteira não espera por ele para escrever spec, só para marcar liberação.

## Tabela

Legenda de evidência: `real` (código e teste no repo), `parcial`, `fixture` (só dado de fixture), `spec-only` (sem código). Frente sugerida é proposta; o CEO confirma.

| ID | Módulo | Evidência | Preparação | P (catálogo) | Onda | Bloqueios principais | Frente sugerida |
| --- | --- | --- | --- | --- | --- | --- | --- |
| M1 | Directorio y onboarding | parcial | bloqueado | P0 | A | G-TENANT, G-STAGING | F2 |
| M2 | Acceso y roles | parcial | bloqueado | P0 | A | G-TENANT, G-STAGING | F2 |
| M3 | Portería y acceso | parcial | bloqueado | P0 | A | G-TENANT, G-OPS, hardware | F2 |
| M4 | Paquetería | spec-only | bloqueado | P1 | B | D-1, D-2, D-3, D-8, D-9 | F2 |
| M5 | PQRS | parcial | bloqueado | P0 | A | G-LEGAL-PQRS, G-TENANT | F2 |
| M6 | Comunicaciones | parcial | bloqueado | P0 | A | decisões CEO pendentes | F6 |
| M7 | Reservas | parcial | bloqueado | P1 | A | G-TENANT, G-HW-OEM | F8 |
| M8 | Cartera | spec-only | bloqueado | P1 (lectura) | B | D-1 pendente | F3 |
| M9 | Pagos en línea | spec-only | bloqueado | P2 | C | D-1 a D-14, G-PAY, G-TENANT | F3 |
| M10 | Asambleas | spec-only | bloqueado | P2 | C | G-LEGAL-ASM, M1, M16 | F4 |
| M11 | Mantenimiento | parcial | bloqueado | P2 (slice demo) | A | G-TENANT, G-OPS | F8 |
| M12 | IoT / MQTT | parcial | bloqueado | demo story | A | G-HW-OEM, G-TENANT, G-STAGING | F6 |
| M13 | Fiscal completo | spec-only | bloqueado | P2 | C | G-FISC, D-1, D-2, D-5 | F3 |
| M14 | Dashboards ejecutivos | fixture | bloqueado | P0 (slice) | A | G-OBS-DASHBOARD | F7 |
| M15 | Citofonía y VoIP | spec-only | bloqueado | P2 | C | D-1 a D-3 | F6 |
| M16 | Documentos y contratos | spec-only | bloqueado | P2 | C | G-LEGAL-ESIGN, G-LEGAL-* | F7 |
| M17 | Encuestas | spec-only | bloqueado | P2 | C | G-LEGAL-ASM, G-TENANT | F4 |
| M18 | Mudanzas y censos | spec-only | bloqueado | P2 | C | D-1 a D-6, G-LEGAL-OPS | F2 |
| M19 | IA y canales | spec-only | bloqueado | P2 (stub) | C | G-IA, G-LEGAL-WHATS | F6 |
| M20 | Medios indoor | spec-only | bloqueado | P2 | C | G-MEDIA, G-ADS, G-LEGAL-M | F6 |
| M21 | Seguridad del conjunto | spec-only | bloqueado | P1 (slice) | B | D-1 a D-11, D-16 a D-18, G-TENANT, G-HW-OEM | F6 |
| M22 | Gestión jurídica | spec-only | bloqueado | P2 | C | G-LEGAL-OPS, G-LEGAL-* | F7 |
| M23 | Patrimonio | spec-only | bloqueado | P2 | C | D-2 a D-12, G-TENANT | F7 |
| M24 | Proveedores | spec-only | bloqueado | P2 | C | D-2 a D-15 | F5 |
| M25 | Convivencia | spec-only | bloqueado | P2 | C | G-LEGAL-OPS, G-TENANT | F2 |
| M26 | Seguros | spec-only | bloqueado | P2 | C | D-1 a D-11 | F5 |
| M27 | Vitrine | spec-only | bloqueado | P2 | C | D-2 a D-8, D-10, G-MARKETPLACE | F5 |
| M28 | Directorio de administradoras | spec-only | bloqueado | P2 | C | G-MARKETPLACE, G-LEGAL-MS | F5 |
| M29 | Ads | spec-only | bloqueado | P2 | C | G-ADS, G-MARKETPLACE, G-LEGAL | F5 |
| M30 | Parceiros | spec-only | bloqueado | P2 | C | D-1, D-2 | F5 |
| M31 | Cambio de administradora | spec-only | bloqueado | P2 | C | G-MIGRATION-ADMIN, D-1 a D-15 | F2 |
| M32 | Rendición y licitaciones | fixture | bloqueado | P2 | C | D-1 a D-7 | F4 |
| M33 | SAC | parcial | bloqueado | P2 | C | G-SAC-TIER, G-TENANT | F6 |
| M34 | Compliance | spec-only | bloqueado | transversal | C | G-COMPLIANCE-AUDIT | F7 |
| M35 | Finanzas y conciliación | fixture | bloqueado | P2 | C | G-FISC, G-PAY | F3 |
| M36 | Firma y aprobaciones | parcial | bloqueado | P2 | C | G-LEGAL-ESIGN | F4 |
| M37 | Observabilidad | spec-only | bloqueado | P2 | C | G-OBS-DASHBOARD | F7 |
| M38 | Google Workspace | spec-only | bloqueado | P2 | C | G-GOOGLE-WORKSPACE | F7 |
| M39 | Asistencia | spec-only | bloqueado | P1 (slice) | B | G-RH-TIME-ENGINE | F8 |
| M40 | Escritorio | spec-only | bloqueado | P2 | C | G-DESKTOP-CLIENT | F8 |
| M42 | Agent OS | spec-only | bloqueado | P1 | B | G-AGENT-OS, G-IA | F6 |
| M43 | Portal proveedor | real | bloqueado | P2 | A | G-TENANT, G-LEGAL-ESIGN | F5 |
| M44 | Calendario de obligaciones | parcial | bloqueado | P2 | A | G-TENANT, G-LEGAL-COMMS-H | F4 |
| M45 | Tesorería y consejo | spec-only | bloqueado | P2 | C | D-1 a D-6, D-R1, D-R2 | F4 |
| M46 | Secretaría de asamblea | spec-only | bloqueado | P2 | C | G-LEGAL-ASM | F4 |
| M47 | ERP Siigo / Helisa | spec-only | bloqueado | P2 | C | G-FISC (en progreso) | F3 |
| M48 | OCR de facturas | spec-only | bloqueado | P2 | C | GAP-C10, G-FISC | F3 |
| M49 | Concesiones y autoservicio | spec-only | bloqueado | pendente CEO | D | D-1 a D-13, G-TENANT | F5 |
| M50 | Infraestructura, energía y telecom | spec-only | bloqueado | pendente CEO | D | G-TENANT | F6 |
| M51 | Locación de espacios ociosos | spec-only | bloqueado | pendente CEO | D | G-TENANT, G-PAY | F3 |
| M52 | Equipo operativo | spec-only | bloqueado | pendente CEO | D | G-RH-LABORAL, G-RH-* | F8 |
| M53 | Anti-fraude | spec-only | bloqueado | pendente CEO | D | G-AGENT-OPS, G-TENANT | F7 |
| M54 | Cobranza Ley 2300 (proposta) | documentado | proposta, decisões CEO fechadas | P1 | B | pendente asesor | F3 |
| M55 | BRE-B, pagos y conciliación (proposta) | documentado | proposta, decisões CEO fechadas | P1 | B | G-PAY | F3 |
| M56 | Parqueadero tarifado (proposta) | documentado (rascunho) | debate de 15 papéis pendente | P2 | C | debate pendente | F8 |
| M57 | Actas asistidas por IA (proposta) | documentado (rascunho) | debate pendente | P2 | C | G-IA, G-LEGAL-ASM | F4 |
| M58 | Score de morosidad (proposta) | documentado (rascunho) | debate pendente | P2 | C | G-LEGAL, G-IA | F3 |
| M65 | Comunicación en tiempo real (LiveKit) | parcial | parcial (ADR-028 proposto) | parcial | A | G-TENANT, MQTT TLS | F6 |
| M66 | Señales del entorno (sensores del celular) | documentado (rascunho) | debate pendente; PR #138 draft | P2 | C | G-APP-STORE, consentimento | F6 |
| M67 | Tipologías de copropiedad | documentado (rascunho) | debate pendente | — | C | D-n pendentes | F2 |
| M68 | Catálogo de sensores fijos | documentado (rascunho) | debate pendente | — | C | G-HW-OEM | F6 |
| M69 | Intranet del residente | documentado (proposta) | mergeada via PR #153 | P2 | C | debate 15 papéis | F6 |
| M70 | Wi-Fi en áreas comunes | documentado (proposta) | debate pendente | P2 | C | G-HW-OEM, FreeRADIUS | F6 |
| M71 | Seguridad de video (Frigate/MediaMTX) | documentado (proposta) | debate pendente | — | C | G-HW-OEM, iot-cctv-security | F6 |
| M75 | Visión 360 / analytics | documentado (catálogo de métricas + visión 360) | debate pendente | — | C | G-OBS-DASHBOARD | F7 |

## Lacunas da esteira

- **M72** (control de trabajadores), **M73** (eventos) e **M74** (notificaciones): mencionados nas decisões, sem spec no repo. Entram na Onda B/C depois de o CTO fechar a ADR de eventos.
- **M64** (barramento de agentes) tem spec, mas depende de M42.
- Propostas M54–M71 ainda não passaram pelo debate de 15 papéis; ficam `documentado`, não `pronto`.
- Próximo ID livre: **M76** (confirmar no catálogo antes de usar).

## Próximo passo

1. Esta semana: o `product-manager` e o `spec-writer-tecnico` fecham o PRD e a seção 11 (debate de 15 papéis) de M2, M1 e M3 (Onda A, frente F2), em PRs de docs pequenos.
2. Em paralelo, o `qa-spec` revisa M2 e M1 para validar a esteira.
3. O CEO confirma a ordem da Onda A e as frentes sugeridas. Até lá, o CPO só avança no que já está nessa ordem.

## Atualização 2026-12-11 (decisão CEO e cruzamento com PRs mergeados)

Decisão do CEO [DECIDIDO-CEO 2026-12-11, revogável]: M49–M53 entram no programa; o inventário cobre todos os IDs até M75. Esta seção prevalece sobre as células de evidência da tabela acima quando divergirem.

Evidência atualizada pelos PRs mergeados (REST, `pulls?state=closed`, filtro `merged_at`):

| ID | Evidência atualizada | PRs de referência |
| --- | --- | --- |
| M6 | parcial (PR 1, avisos sobre o event store) | #242 |
| M7 | parcial (política de reservas e ciclo de vida) | #205 |
| M10 | parcial (núcleos de domínio F4 e relay do outbox) | #197 |
| M12 | parcial (ACL MQTT por papel, contrato de desbloqueio) | #245 |
| M17 | parcial (backend de encuestas) | #223 |
| M34 | parcial (núcleo de domínio F4, M34-1) | #197 |
| M36 | parcial (consumo único de aprovação na transação) | #505, #62 |
| M39 | parcial (regras de time-entry e contrato de capacidade 1) | #492 |
| M43 | real (vendor portal completo) | #216 |
| M44 | parcial (núcleo F4 e listagem) | #197 |
| M65 | parcial (muitos slices: tokens, CCTV, push, walkie, assembleia) | #128, #169, #174, #181, #182 |
| M69 | parcial (intranet, slices 1 e 4) | #281, #471, #154 |
| M70 | parcial (credenciais Wi-Fi, RADIUS, banner do portal) | #179, #188, #189, #284 |
| M71 | parcial (ADR-031 e emparelhamento zero-touch, slice 2) | #183, #251 |
| M75 | spec-only (spec e catálogo de métricas mergeados) | #253 |
| M8, M9, M13, M24, M35, M45 | domínio puro (sem spec de módulo em estado `pronto`) | #195 |

Plataforma sem arquivo de spec em `docs/specs/modulos/`, mas com código L0 mergeado:

| ID | Nome | Evidência | PRs |
| --- | --- | --- | --- |
| M61 | CRM de vendas L0 (leads, pipeline, handoff) | real | #158, #240, #185 |
| M62 | Onboarding de cliente L0 (runs, gate de pronto) | real | #161 |
| M63 | Operações L0 (saúde, incidentes, flags, retry) | real | #165 |

Lacunas de ID: M59 e M60 não aparecem em nenhum arquivo do repo. M72 (controle de trabalhadores) e M73, M74 (eventos e notificações) têm decisão mas nenhum arquivo de spec. Próximo ID livre: **M76**.

Propostas sem `pronto` (em `docs/specs/propostas/`): M54–M58, M66–M71, M75 (dois arquivos).

### Pronto retroativo (prioridade do CEO)

Para não parar as frentes que já desenvolvem, o CEO pediu o cálculo retroativo de `pronto` para: M18, M19, M11, M52, M39, M16, M53, M44, M34, M10, M46, M32. Cada módulo passa pelo Definition of Ready de [esteira-pre-desarrollo.md](esteira-pre-desarrollo.md). O resultado (PRONTO ou lacunas) vai para `docs/revisao/2026-12-11-dor-<ID>.md`. Status por módulo é registrado nesse arquivo, não nesta tabela.

### Ordem de execução

1. Pronto retroativo dos 12 módulos acima, em paralelo, com workers.
2. Onda A (M2, M1, M3, M5, M6, M14, M7, M12, M65, M44, M36, M43, M11, M33).
3. Demais ondas.

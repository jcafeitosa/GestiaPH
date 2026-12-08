---
title: Debates do programa GestiaPH
status: accepted
locale: pt-BR
last_updated: 2026-12-08
---

# Debates

Documentos de decisão **sem código**: cada arquivo registra proposta → crítica → decisão.

| Documento | Conteúdo | Status debate | Código |
| --- | --- | --- | --- |
| [debate-cto.md](debate-cto.md) | 8 rodadas técnicas (auth/RLS, monólito, eventos, MQTT, SPA, mobile, observabilidade, roadmap 90d) | `accepted` (CEO) | **bloqueado** até gate em [ceo-orquestracao.md](../ceo-orquestracao.md) |
| [debate-cmo.md](debate-cmo.md) | GTM es-CO, segmentos, mensagem (7 rodadas) | `accepted` | — → [gtm-es-co.md](../gtm-es-co.md) merge CEO 2026-12-08 |
| [debate-cpo.md](debate-cpo.md) | Módulos, dashboards, jornadas | `accepted` | — |
| [debate-cfo.md](debate-cfo.md) | DIAN, NIIF, cartera | `accepted` | — |
| [debate-critic.md](debate-critic.md) | Gates G-* e veredictos E0–E6 | `accepted` | **NO-GO** implementação (ver [critico-consolidado.md](../critico-consolidado.md)) |
| [debate-legal.md](debate-legal.md) | Habeas Data, contratos, biometria | `accepted` (CEO) | dictamen externo pendiente |
| Handoff asesor legal CO | [brief-revision-asesor-legal-co.md](brief-revision-asesor-legal-co.md) | Brief listo; **dictamen externo pendiente** | — |
| [debate-integracoes.md](debate-integracoes.md) | Wompi, OEM, MQTT, WhatsApp | `accepted` (CEO) | D1–D5 en [judge-avaliacao-decisoes.md](../judge-avaliacao-decisoes.md) |
| [debate-coo.md](debate-coo.md) | Operaciones conjunto M3–M4, M7, M11, M23–M24 | `accepted` (CEO) | [detalle es-CO](debate-coo-detalle-es-co.md); merge COO wave C 2026-12-09 |
| [debate-cso.md](debate-cso.md) | Seguridad M21, IoT M12, OEM | `accepted` (CEO) | [detalle es-CO](debate-cso-detalle-es-co.md); merge main 2026-12-08 |
| [debate-chro.md](debate-chro.md) | RH DPT-05, app Campo | `accepted` (CEO) | [detalle es-CO](debate-chro-detalle-es-co.md); merge main 2026-12-08 |
| [debate-cco.md](debate-cco.md) | M20, M27–M30 marketplace/ads | `accepted` (CEO) | [detalle es-CO](debate-cco-detalle-es-co.md); merge main 2026-12-08 |
| [debate-ccs.md](debate-ccs.md) | Onboarding, M31, SAC | `accepted` (CEO) | [detalle es-CO](debate-ccs-detalle-es-co.md); merge CEO 2026-12-08 |
| [debate-chro-m39-asistencia.md](debate-chro-m39-asistencia.md) | M39 asistencia + hardware + CST | `accepted` (CEO) | 2026-12-08; disclaimers Legal pendientes |
| [debate-cfo-m35-m36-finanzas-aprobaciones.md](debate-cfo-m35-m36-finanzas-aprobaciones.md) | M35 conciliación + M36 firma | `accepted` (CEO) | 2026-12-08 |
| [debate-cpo-m32-m34-governanca-ph.md](debate-cpo-m32-m34-governanca-ph.md) | M32 rendición/licitación, M33 SAC, M34 compliance | `accepted` (CEO) | 2026-12-08 |
| [debate-cto-m37-m38-plataforma.md](debate-cto-m37-m38-plataforma.md) | M37 observabilidad + M38 Google | `accepted` (CEO) | 2026-12-08 |
| [debate-stacks-fullstack.md](debate-stacks-fullstack.md) | Backend completo, **Astro** público, SaaS **React/Vite** | `accepted` (CEO) | 2026-12-08 → ADR-009 |
| [debate-sd.md](debate-sd.md) | **System Designer** — contextos, NFR, observabilidade | `accepted` (CEO) | [mapa-contextos-nfr](../../architecture/mapa-contextos-nfr.md) |
| [debate-sa.md](debate-sa.md) | **Arquiteto de soluções** — vistas L0–L3, capas A/B/C | `accepted` (CEO) | [vistas-solucao-l0-l3](../../architecture/vistas-solucao-l0-l3.md) |
| [debate-dp.md](debate-dp.md) | **Design patterns** — catálogo e anti-padrões | `accepted` (CEO) | [catalogo-padroes-gestiaph](../../engineering/catalogo-padroes-gestiaph.md) |
| [debate-cto-m40-nightly-viabilidad.md](debate-cto-m40-nightly-viabilidad.md) | **M40** viabilizar nightly-labs/openbot | `accepted` (CEO) | [ADR-012](../../architecture/adr/ADR-012-desktop-nightly-openbot.md) |
| [debate-cto-m40-orca-vs-nightly.md](debate-cto-m40-orca-vs-nightly.md) | Orca stablyai vs nightly M40 | `accepted` (CEO) | M40 **nightly**; agentes **Orca** interno |
| [debate-cto-agent-os-plataforma.md](debate-cto-agent-os-plataforma.md) | SO agentes **dentro** plataforma (GAOS) | `accepted` (CEO) | **ADR-013**; M40/M19 = clientes |
| [debate-ceo-sem-orca-sem-openbot.md](debate-ceo-sem-orca-sem-openbot.md) | Sem Orca / sem fork OpenBot | `accepted` (CEO) | **ADR-014** |
| [debate-cto-openbot-plugin-estrategia.md](debate-cto-openbot-plugin-estrategia.md) | OpenBot host + plugin GestiaPH | `accepted` (CEO) | **ADR-015** |
| [debate-cto-openbot-cerebro-plataforma.md](debate-cto-openbot-cerebro-plataforma.md) | OCC nightly | `withdrawn` | Ver ADR-014 |
| [debate-cto-copilotkit-openbot-reanalise-2026.md](debate-cto-copilotkit-openbot-reanalise-2026.md) | CopilotKit/OpenBot reanálise pós-GAOS | `accepted` (CEO) | UI+AG-UI sim; server OpenBot não |
| [debate-cto-m40-desktop-openbot.md](debate-cto-m40-desktop-openbot.md) | M40 — fork CopilotKit (histórico) | `superseded` | ADR-011 |
| [debate-cto-m40-comparacao-openbot-upstreams.md](debate-cto-m40-comparacao-openbot-upstreams.md) | CopilotKit vs nightly-labs | `accepted` + enmienda CEO | **nightly** upstream M40 |

## Convenções

- Identificadores de domínio e APIs em **inglês**; exemplos de UI em **es-CO**.
- Decisões que exigem ADR devem existir em [docs/architecture/adr/](../../architecture/adr/) — nome canônico: `ADR-001-multi-tenant-rls.md` (não duplicar arquivo com outro slug).
- Detalhe operacional e pesquisa longa podem espelhar em OpenKnowledge (`brain/`, local): ver [SOP OpenKnowledge](../../sop/openknowledge-graphify.md).
- Debates con impacto normativo: **disclaimer** diseño de producto, no opinión legal.
- Claims de competencia y copy es-CO: [competencia-ph-colombia.md](../../product/competencia-ph-colombia.md) + [debate-legal.md](debate-legal.md) rodada 5.
- Mandato fase (sin `apps/`): [programa README](../README.md).

## Fase documental

**G-PROGRAM-DOC cumplido** — [acta-aprovacao-programa-documental-ceo.md](../acta-aprovacao-programa-documental-ceo.md) + [matriz-plano-debate-aprovacao.md](../matriz-plano-debate-aprovacao.md). Excepción CEO 2026-12-08: trío **SD / SA / DP** (arquitectura ejecutable pre-E1). Demais debates novos só com mudança de scope.

Pendiente humano (no debate): precios ComunidadFeliz/Admina — [precios públicos](../../product/competencia-precios-publicos.md).

---

---
title: Debates del programa
status: active
---

# Debates — GestiaPH

Simulaciones de decisión por rol. Cada archivo incluye posturas, decisiones y sección **Crítico** (objeciones reales).

| Rodada programa | Rol | Archivo | Estado |
| --- | --- | --- | --- |
| 8–9 | CMO | [debate-cmo.md](debate-cmo.md) | draft |

## Uso

1. Leer el debate del rol antes de redactar copy, pricing o materiales de venta.
2. Cruzar con [gtm-es-co.md](../gtm-es-co.md) y [posicionamento-soma-competidores.md](../../product/posicionamento-soma-competidores.md).
3. Validar claims legales (Ley 675, facturación DIAN) con asesor antes de publicación externa.

## Próximos debates (plan)

Roles sugeridos para rodadas siguientes: CEO (priorización mercado), CTO (diferenciación técnica IoT/multi-tenant), CFO (unit economics). **Documentación únicamente** hasta mandato contrario.
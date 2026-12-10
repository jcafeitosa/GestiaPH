# Registro de decisões autônomas de estado canônico (gates)

Status: **estados canônicos aprovados pelo CEO** (aprovação do usuário em 2026-12-09, escopo: a tabela "Canonização" abaixo). Itens com "CEO" que pedem decisão além do estado (ADR, contagens, staging, credencial, destino do código fora de E0, operação) continuam abertos. Não substitui `docs/programa/critico-consolidado.md` nem as linhas históricas.

Data de referência: 2026-12-09. Fonte: blocos "Decisão" dos dossiês em `docs/programa/gates/cluster-*.md`. Os debates são simulados por papel e não são decisão do CEO.

## Regra aplicada

- `abierto`: sem implementação ativa nem artefato documental concluído para o gate.
- `en progreso`: artefato documental ou implementação parcial com evidência `path:line`, mas sem critério GO cumprido.
- `propuesto` / `proposed`: decisão de arquitetura ou de produto pendente de aceite formal.
- `doc cumplido`: critério documental cumprido. **Não é GO de GA.**
- `cumplido`: reservado a critério GO cumprido com prova operativa. Nenhum gate atende isso hoje.

## Canonização

| Gate | Estado adotado | Evidência principal | Motivo | CEO |
|---|---|---|---|---|
| G-TENANT | `en progreso` | `apps/api/db/migrations/0001_tenant_rls.sql`; job `tenant-rls` em `.github/workflows/ci.yml:63` | RLS e `SET LOCAL` existem; RLS ativo em 21 de 21 tabelas com `coproperty_id`; job `tenant-rls` exigido pela proteção de `main` e verde. Falta: TLS e teste cross-tenant ao vivo no MQTT, teste A→B em M1/M2/`event_store`, padrão único de transação por request. Redis não é usado pelo código. Evidência completa: [pedido-reavaliacao-g-tenant-2026-12-10.md](../pedido-reavaliacao-g-tenant-2026-12-10.md) | sim (decidido pelo CEO em 2026-12-10: `en progreso`) |
| G-SCOPE | `abierto` | `cluster-produto-escopo.md` (Rodada 1) | Escopo documentado; fechamento de vendas com a onda não existe | sim (checkbox `debate-cpo.md` L378) |
| G-COVERAGE | `doc cumplido` com ressalva | `cluster-produto-escopo.md` (Rodada 3) | Documento completo; demos P0 humanas pendentes | sim (dono e matriz oficial de 27 vs 26 vendors) |
| G-PAY | `en progreso` | `apps/api/src/payments/wompi-routes.ts:100-156` (valida checksum; persiste idempotente em `wompi_webhook_events`, LF-41 `2392002`) | Mapeo a PaymentIntent/ledger pendiente; GO exige webhook persistente com idempotência, `WOMPI_ENV` obrigatório e PT nomeada | sim (titular Wompi: D1 NIT da copropiedade) |
| G-FISC | `en progreso` | `cluster-financeiro-fiscal-pagos.md` (Rodada 1) | Template RFP e PT em seleção; sem sandbox DIAN | sim (nomes PT-A/PT-B) |
| G-FIN-RECON | `en progreso` | `cluster-hardware-movel-integraciones.md` L235 | Webhook não persiste; `doc cumplido` anterior confundia documento com gate operativo | sim |
| G-MIGRATION-ADMIN | `en progreso` | `cluster-financeiro-fiscal-pagos.md` (Rodada 4) | Sem tabela de consentimento nem parecer externo | não (já proposto pelo Crítico) |
| G-CAMBIO-VINCULOS | `propuesto` | `cluster-financeiro-fiscal-pagos.md` | D1–D5 sem parecer externo | sim (status de `modulo-cambio-contador-abogado.md`) |
| G-ACCOUNTABILITY | `doc cumplido` (sem GO de GA) | `cluster-financeiro-fiscal-pagos.md` L231 | Documentação aceita; GA depende de dictamen | sim (nome do estado) |
| G-RH-TIME-ENGINE | `abierto` | `cluster-rh-talento.md` L197, L229 | Motor de tempo só após T1 com asesor | sim |
| G-RH-LABORAL / G-RH-EVAL / G-RH-PAYROLL-EXPORT | sem mudança de estado; critérios GO pendentes | `cluster-rh-talento.md` | Critérios ampliados dependem de CEO | sim |
| G-COMMS-PLATFORM | `decidido` (aceite do ADR-020, 2026-12-10, por delegação; ver seção "Decisões de gate 2026-12-10") | `cluster-plataforma.md` L162; ADR-020 | Gate de GA continua nos slices CM-0 a CM-5 (código) | não (tarefa de código) |
| G-COMMS-EMAIL-SMS | `abierto` | `cluster-plataforma.md` L162 | Sem provedor no stack-catalog nem cliente no código | sim (orçamento) |
| G-STAGING | `decidido` (definição, 2026-12-10, por delegação do dono ao coordenador) | `cluster-plataforma.md` L18 e seção G-STAGING | Definição: ambiente `staging` nomeado, isolado de dev, com dev auth desligada (`GESTIAPH_E0_DEV_AUTH=0` com teste de boot), tags fixadas, segredos fora do repo, dados sintéticos. Provedor e custo: CTO/Ops e CFO. Provisionamento vira tarefa PLAT-7 a PLAT-10, sem bloquear documentação | não (tarefa de infra) |
| G-PLATFORM-ADMIN | `abierto` (modelo de roles e TTL decididos em 2026-12-10, PLAT-14) | `cluster-plataforma.md` L20 | Fecha com código PLAT-15 a PLAT-17 e G-TENANT em tabelas de plataforma | não (tarefa de código) |
| G-HW-OEM | `abierto` | `cluster-hardware-movel-integraciones.md` L308 | Lab H1-P1 datado antes da aprovação | sim (reemitir datas) |
| G-BANK-MCP | `abierto` | `cluster-hardware-movel-integraciones.md` L262 | Sem sandbox bancário | sim |
| G-GOOGLE-WORKSPACE, G-MOBILE-STORE | `abierto` | `cluster-hardware-movel-integraciones.md` L308 | Sem DWD nem dono | sim |
| G-IA | `abierto` | `cluster-agentes-integracoes.md` L154 | Sem ADR de provedor; ADR-008 `proposed` | sim |
| G-AGENT-OS | `abierto` | `cluster-agentes-integracoes.md` L99 | Pré-requisito de GA de M40 IA e M42 | sim |
| G-AGENT-OPS | `abierto` | `cluster-agentes-integracoes.md` L128 | Parte documental concluída; parecer Ley 2300 externo | não |
| G-OPENBOT-PLUGIN | `en progreso` | `cluster-agentes-integracoes.md` L99 | Plugin existe com 501 em `handlers.ts:144` e `app.ts:202–218` | sim (credencial bearer vs PAT) |
| G-DESKTOP-CLIENT | `abierto` | `cluster-agentes-integracoes.md` L141 | ADR-014 sem stack decidida | sim (Tauri vs Electron) |
| G-DESKTOP-NIGHTLY-SYNC | `abierto` | `cluster-agentes-integracoes.md` L304 | ADR-014 vs ADR-021 | sim |
| G-LEGAL-ASM, G-LEGAL-PQRS, G-LEGAL-COBRANZA, G-DPA-BIO-STAFF | `abierto` | `cluster-juridico-privacidade.md` L36 | Sem envio ao asesor | sim |
| G-LEGAL-MKT | `en progreso` | `cluster-juridico-privacidade.md` L36 | Decisão CEO interina vigente | sim (copy `valid_until` 2026-03-31 vencido) |
| G-OPS, G-SAC-TIER | `en progreso` | `cluster-operacao-soporte.md` L168 | Acta Ops humana e drill P0 | sim (nomes e telefones da operação) |
| G-COMPLIANCE-AUDIT (operacional) | `en progreso` (OPS-07 e OPS-08 decididos em 2026-12-10; OPS-09 é código) | `cluster-operacao-soporte.md` L168 | Auditor canônico M34; retenção conforme PA-31 | não (teste de fuga, código) |
| ADR-006 / ADR-008 / ADR-020 / ADR-021 / ADR-007 | manter status do arquivo (`proposed`) até decisão | `cluster-*` | Frontmatter e corpo divergem | sim |

## Itens que não foram decididos aqui

- Legal: sem asesor no momento. Resoluções provisórias em [resolucoes-juridicas-provisorias-2026-12-10.md](../resolucoes-juridicas-provisorias-2026-12-10.md) (PA-01 a PA-144), marcadas [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] para revisão futura do Julio.
- Domínio de código fora de E0 (`apps/api/src` com council, finance, operations, `/v1/obligations`, Wompi, SAC): aceitar, isolar ou remover é decisão CEO.
- Modelo de credencial do agente (PAT `gpt_*` vs OAuth PKCE vs ambos).
- Hospedagem de staging, orçamento de e-mail/SMS, sandbox Bancolombia e DIAN.
- Contagens oficiais (27 vs 26 vendors; C-091 vs C-092; U1–U62 vs U69; M1–M48 com duplicatas M3–M11).
- Datas vencidas no gate de operação (O1 2026-01-25; roster fev/2026; drill 2026-02-15) sem evidência de execução.

## Segurança (ação de operador, fora deste registro)

- Um segredo `prod_events_…` aparece via `refs/pull/*` e caches do GitHub. Remoção só por suporte do GitHub.
- Chave Wompi exige rotação. Valores não são repetidos neste documento.

## Decisões de gate 2026-12-10

Decisões tomadas pelo coordenador por delegação do dono, com a recomendação de cada spec. Gate com código pendente continua no estado de origem. A decisão só fecha o item de decisão.

| Gate | Decisão | Base | Pendente (código ou humano) |
| --- | --- | --- | --- |
| G-PLATFORM-ADMIN | Roles L0 separados (`platform_operator`, `platform_support`, `platform_finance`, `platform_compliance`). Nenhum herda L1/L2. Sessão de suporte com `support_session_id`, motivo, TTL ≤ 4 h e log imutável (PLAT-14). | `dashboard-plataforma-saas.md:40-48` | PLAT-15 a PLAT-17; G-TENANT nas tabelas de plataforma |
| G-OBS-DASHBOARD | Retenção: logs de acesso e autenticação 12 meses; auditoria de segurança pelo prazo de prescrição, provisório 5 anos (PA-31); dados de uso 24 meses e métricas 90 dias, como na spec. Exportador OTel, backend pela CTO (PLAT-18, PLAT-19). | PA-31; `cluster-plataforma.md` Rodada 4 | Confirmação jurídica da retenção; PLAT-20 a PLAT-22 (código) |
| G-COMPLIANCE-AUDIT (operacional) | Auditor canônico da sessão de suporte: M34. Break-glass só para vazamento P0, registrado em M34. Estado `en progreso`, corrigindo o `abierto` de `ceo-orquestracao.md:273` (OPS-07, OPS-08). | `cluster-operacao-soporte.md` Rodada 2 e 5 | OPS-09, teste de fuga na exportação (código) |
| G-COMMS-PLATFORM | Aceitar ADR-020 (status `accepted`) e marcar o gate como `decidido`. A canonização `propuesto` sai desta data. | `cluster-plataforma.md` Rodada 2 e 5 | Slices CM-0 a CM-5 (código) |
| G-LEGAL-ESIGN | Firma eletrônica com aceite registrado (identidade, hora, hash) para atas, contratos e poderes. Firma digital só quando a lei exigir. | PA-05, PA-119 (Ley 527/1999) | Revisão jurídica futura |
| G-LEGAL-COMMS-HORARIO | Contato de cobrança e avisos: seg–sex 7–19 h, sábado 8–15 h, sem domingos nem festivos, no máximo um contato por dia. | PA-73, PA-74 (Ley 2300 art. 3) | Enforcement no envio (código, outra thread) |

## Prontidão da onda 1 (recalculada 2026-12-10)

Módulo é `pronto` quando todos os gates e decisões estão fechados. Nenhum dos cinco está pronto.

| Módulo | Bloqueios restantes |
| --- | --- |
| M43 | G-TENANT; G-COMPLIANCE-AUDIT; D-1 e D-3 pendentes. G-LEGAL-ESIGN decidido provisório. G-VENDOR-PII fechado por teste de regressão, a confirmar no branch de integração. |
| M2 | G-TENANT; G-PLATFORM-ADMIN e G-OBS-DASHBOARD (código PLAT-15 a PLAT-22); G-COMPLIANCE-AUDIT. |
| M44 | G-TENANT; G-OBS-DASHBOARD; G-COMPLIANCE-AUDIT; G-LEGAL-COMMS-HORARIO (enforcement de código); D-1 e Q-1 pendentes. |
| M1 | G-TENANT; G-LEGAL-OPS (abierto; PA-23 e PA-29 cobrem prazos de PQRS, não expedientes). |
| M7 | G-TENANT; G-HW-OEM; G-OPS; G-PAY; G-FISC; G-LEGAL-MKT; G-COMMS-PLATFORM (código CM-0 a CM-5); G-LEGAL-COMMS-HORARIO. |

G-TENANT é o bloqueio comum. Ele está na thread "Fechar o gate de isolamento entre clientes". Nenhum módulo da onda 1 pode virar `pronto` antes dele.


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
| G-TENANT | `cumplido` | `apps/api/db/migrations/0001_tenant_rls.sql`; job `tenant-rls` em `.github/workflows/ci.yml:63` | RLS e `SET LOCAL` existem; RLS ativo em 21 de 21 tabelas com `coproperty_id`; job `tenant-rls` exigido pela proteção de `main` e verde. Falta: TLS e teste cross-tenant ao vivo no MQTT, teste A→B em M1/M2/`event_store`, padrão único de transação por request. Redis não é usado pelo código. Evidência completa: [pedido-reavaliacao-g-tenant-2026-12-10.md](../pedido-reavaliacao-g-tenant-2026-12-10.md) | sim (CEO 2026-12-10: `en progreso`; cumprido em 2026-12-11 por [ADR-036](../../architecture/adr/ADR-036-modelo-confianca-guc-tenant.md), `[DECIDIDO-CEO 2026-12-11, revogável]`, assinatura do CISO sobre `8d9152ed`) |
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
| G-COMMS-PLATFORM | `propuesto` | `cluster-plataforma.md` L162; ADR-020 frontmatter `proposed` | ADR-020 com 9 itens não decididos | sim (status do ADR-020) |
| G-COMMS-EMAIL-SMS | `abierto` | `cluster-plataforma.md` L162 | Sem provedor no stack-catalog nem cliente no código | sim (orçamento) |
| G-STAGING | `decidido` (definição, 2026-12-10, por delegação do dono ao coordenador) | `cluster-plataforma.md` L18 e seção G-STAGING | Definição: ambiente `staging` nomeado, isolado de dev, com dev auth desligada (`GESTIAPH_E0_DEV_AUTH=0` com teste de boot), tags fixadas, segredos fora do repo, dados sintéticos. Provedor e custo: CTO/Ops e CFO. Provisionamento vira tarefa PLAT-7 a PLAT-10, sem bloquear documentação | não (tarefa de infra) |
| G-PLATFORM-ADMIN | `abierto` | `cluster-plataforma.md` L20 | Depende de G-TENANT em tabelas de plataforma | não |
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
| G-OPS, G-SAC-TIER, G-COMPLIANCE-AUDIT | `en progreso` | `cluster-operacao-soporte.md` L168 | Plantão do conjunto decidido em 2026-12-10 (configuração do tenant, M52-14). Drill P0 e acta do SAC-L0 de plataforma seguem abertos; `ceo-orquestracao.md:273` diz `abierto` | sim (drill P0 e equipe de plataforma) |
| ADR-006 / ADR-008 / ADR-020 / ADR-021 / ADR-007 | manter status do arquivo (`proposed`) até decisão | `cluster-*` | Frontmatter e corpo divergem | sim |

## Itens que não foram decididos aqui

- Legal: sem asesor no momento. Resoluções provisórias em [resolucoes-juridicas-provisorias-2026-12-10.md](../resolucoes-juridicas-provisorias-2026-12-10.md), marcadas [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] para revisão futura do Julio.
- Domínio de código fora de E0 (`apps/api/src` com council, finance, operations, `/v1/obligations`, Wompi, SAC): aceitar, isolar ou remover é decisão CEO.
- Modelo de credencial do agente (PAT `gpt_*` vs OAuth PKCE vs ambos).
- Hospedagem de staging, orçamento de e-mail/SMS, sandbox Bancolombia e DIAN.
- Contagens oficiais (27 vs 26 vendors; C-091 vs C-092; U1–U62 vs U69; M1–M48 com duplicatas M3–M11).
- Datas vencidas no gate de operação (O1 2026-01-25; roster fev/2026; drill 2026-02-15) sem evidência de execução.

## Segurança (ação de operador, fora deste registro)

- Um segredo `prod_events_…` aparece via `refs/pull/*` e caches do GitHub. Remoção só por suporte do GitHub.
- Chave Wompi exige rotação. Valores não são repetidos neste documento.

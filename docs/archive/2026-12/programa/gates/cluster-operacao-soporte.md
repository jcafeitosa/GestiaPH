# Cluster Operação e Suporte: dossiê e debate

**Gates:** G-OPS (completo), G-SAC-TIER (completo), G-COMPLIANCE-AUDIT (somente parte operacional: sessão de suporte, break-glass, postmortem, retenção de log de operação), G-ACCOUNTABILITY (somente parte SAC/runbook: consultas de rendición e publicação de portal). Legal, financeiro e checklists normativos ficam fora deste cluster.

**Data de referência:** 2026-12-08 (data do último commit de `/tmp/wt-gates`). As datas da tabela `critico-consolidado.md` dizem 2026-12-09; ver conflitos.

**Decisão de plantão (2026-12-10):** os contatos de plantão são configurados por cada copropiedade, como configuração do tenant (nome, telefone, horário e escalonamento). Especificação em M52-14. Para incidentes da própria plataforma, Julio é o plantão provisório até existir equipe. Nenhum telefone fica no repositório. Isto substitui a exigência de nomes e telefones numa acta humana para o SAC do conjunto. O SAC-L0 de plataforma segue com a acta pendente.

**Natureza:** dossiê documental e debate simulado por papel. Não é decisão do CEO. Nenhum código em `apps/` foi criado ou alterado. Mandato CEO: código só na Épica E0 (ADR-001, `apps/api`); sem GA de E1–E6 até os gates fecharem.

---

## Escopo e gates

| Gate | Dimensão | Estado canônico proposto | Estado na tabela fonte (conflitos) | Dono | Dependência externa |
| --- | --- | --- | --- | --- | --- |
| G-OPS | Runbooks P1 portería/MQTT, export/offboarding, status page, comunicação de crise | `en progreso` | `en progreso` em `critico-consolidado.md:33, :88, :114, :136, :335` (consistente). Conflito de dono: `CMO / Ops` (:33) vs `COO + CTO` (frontmatter de `runbook-porteria-mqtt.md`) vs `COO + CPO` (frontmatter de `playbook-comunicacion-crisis-ph.md`). Sem pessoa nomeada para "Ops" no repo. | Ops (a nomear pessoa), COO, CPO, CTO | Acta Ops humana com nomes e telefones; registro DNS de `status.gestiaph.co` (humano, `acta-ops-runbooks-aceptacion-ceo.md` O4); drill P0 real; abogado CO para CR-05 (G-LEGAL-OPS) |
| G-SAC-TIER | Filas L0/L1/L2 isoladas, escalamento, PII L0 mascarada | `en progreso` | `en progreso` em `critico-consolidado.md:73, :125, :260` (consistente). Conflito: `abierto` em `ceo-orquestracao.md:273`. | CPO + CTO | Acta Ops humana (roster); decisão CEO de mecanismo de acesso L0; revisão Legal de cópia SLA |
| G-COMPLIANCE-AUDIT (operacional) | Auditoria de sessão de suporte, break-glass, postmortem, retenção do log operacional | `en progreso` | `en progreso` em `critico-consolidado.md:79, :260`. Conflito: `abierto` em `ceo-orquestracao.md:273`. | Legal + CTO (`critico-consolidado.md:79`); disclaimers R34 listam Legal, CMO, CPO (`disclaimers-compliance-m34-ui.md`, frontmatter) | Abogado CO (disclaimers `draft`); decisão de período de retenção com Legal |
| G-ACCOUNTABILITY (parte SAC/runbook) | Consultas de rendición no SAC, publicação do portal de transparência | `doc cumplido` (só documentação). GA continua aberto até dictamen Legal. | Quatro estados. `doc cumplido` em `critico-consolidado.md:72, :264` e na `acta-cierre-doc-g-accountability-ceo.md` §4. `en progreso` em `critico-consolidado.md:124` (tabela duplicada, obsoleta; cita R32 borrador). `en progreso` em `:260` (mesma data). `abierto` em `ceo-orquestracao.md:273`. | CPO + Legal (`critico-consolidado.md:72`: Legal + CFO + CPO) | Dictamen abogado CO sobre umbrales de licitação e cópia do portal (`acta-cierre-doc-g-accountability-ceo.md` §3); piloto CFO |

**Conflito geral da fonte:** `critico-consolidado.md` tem três tabelas (linhas 20–95, 97–140 e 297–342) com colunas diferentes e linhas duplicadas. Propõe-se que a tabela de 2026-12-09 (linhas 20–95) seja canônica e que as duplicadas sejam removidas. Esta proposta precisa de confirmação do Crítico.

---

## Evidência verificada

### Fonte de estado (documentação)
- `docs/programa/critico-consolidado.md:33` G-OPS `en progreso`, drill 2026-02-15 e domínio pendente.
- `docs/programa/critico-consolidado.md:72` G-ACCOUNTABILITY `doc cumplido`.
- `docs/programa/critico-consolidado.md:73` G-SAC-TIER `en progreso`, O1 nomes due 2026-01-25.
- `docs/programa/critico-consolidado.md:79` G-COMPLIANCE-AUDIT `en progreso`.
- `docs/programa/critico-consolidado.md:124` G-ACCOUNTABILITY `en progreso` (tabela duplicada, obsoleta).
- `docs/programa/critico-consolidado.md:125` G-SAC-TIER `en progreso`, falta acta Ops.
- `docs/programa/critico-consolidado.md:260` changelog 2026-12-08: G-ACCOUNTABILITY, G-SAC-TIER, G-COMPLIANCE-AUDIT `en progreso`. Contradiz :72 e :264.
- `docs/programa/critico-consolidado.md:264` changelog 2026-12-08: G-ACCOUNTABILITY `doc cumplido`.
- `docs/programa/critico-consolidado.md:335` G-OPS `en progreso` (template 2026-12-08).
- `docs/programa/ceo-orquestracao.md:273` G-ACCOUNTABILITY, G-SAC-TIER, G-COMPLIANCE-AUDIT como `abierto`.
- `docs/programa/critico-revisao-m32-m34.md:23–25` (SAC-L0 sem RLS+audit; escalamento sem runbook), `:54` R33, `:63` roster doc, `:67` "G-SAC-TIER pendiente acta Ops + drill P0".
- `docs/programa/acta-cierre-doc-g-accountability-ceo.md` §2 (entregas doc), §3 (pendência humana: dictamen Legal, piloto CFO), §4 (`doc cumplido`), §5 (aprovações CEO/CPO/CFO em 2026-12-08).
- `docs/programa/catalogo-modulos.md:70–71, :111–112` M33 em "E1 ext.", M34 transversal; `:110` M32 em "E4 ext.".
- `docs/programa/roadmap-programa-continuidade.md:104` E1 inclui M33. Conflito com `critico-consolidado.md:73` ("GA M33").

### Runbooks e atas (operação)
- `docs/ops/runbook-sac-l0.md:10–13` SLA P0 15 min ack; P1 1 h laborável / 8 h; P2 4 h / 2 dias úteis; P3 1 dia / 5 dias.
- `docs/ops/runbook-sac-l0.md:15` horário Lun–Sex 8–18 COT; P0 24×7.
- `docs/ops/runbook-sac-l0.md:19` sem acta Ops vigente → NO-GO GA (G-SAC-TIER, sem waiver CEO).
- `docs/ops/runbook-sac-l0.md:21–28` roster por rol; `:28` `support_break_glass` (aprovação `security-review@`, M34 audit).
- `docs/ops/runbook-sac-l0.md:30` pager "PagerDuty u equivalente, integración roadmap"; ack manual por telefone.
- `docs/ops/runbook-sac-l0.md:51` sem acta: P0 tratado como P1.
- `docs/ops/runbook-sac-l0.md:58` PII L0 mascarada; `:59` escalamento L0 → Jira/issue GPH.
- `docs/ops/runbook-sac-l0.md:83–84` `status.gestiaph.co` roadmap; incidentes P0/P1 publicados em < 30 min (não feito).
- `docs/ops/runbook-sac-l0.md:89` checklist R33: roster P0 explícito marcado `[x]`. `:90–93` (acta Ops, roles `platform_operator`/`support_break_glass` no ADR-001 anexo, templates, re-review Crítico) em `[ ]`.
- `docs/ops/acta-ops-sac-l0-roster.md:21` plano CEO e drill 2026-02-15; `:54` PDF em `ops/rosters/` e evento `oncall_roster_published` (diretório não encontrado no repo).
- `docs/ops/acta-ops-sac-l0-roster.md:61` O1 nomes e telefones, ⬜, due 2026-01-25; `:62` O2 assinaturas Ops + CPO, ⬜; `:63` O3 drill P0, 📅 2026-02-15. Vigência do roster: 2026-02-01 a 2026-02-28 (frontmatter).
- `docs/ops/acta-ops-runbooks-aceptacion-ceo.md:24–26` O1 runbooks para staff e design partners sob NDA; O2 SLA 24×7 NÃO prometido até roster O1–O2 + drill O3; O3 drill 2026-02-15; `:33` critério para `en progreso` (roster real, drill executado, domínio live). Decisão em 2026-12-08.
- `docs/ops/status-page-publica-gestiaph.md:3` `status: draft`; `:51–53` borrador em ≤30 min, atualização a cada 60 min, postmortem M34 `incident_postmortem`, resumo público sem PII em 72 h; `:93` cierre GA exige domínio ativo e drill trimestral registrado.
- `docs/ops/runbook-porteria-mqtt.md:4` `status: draft`; `:22` ticket SAC L2 se > 30 min; `:23` "sesión soporte auditada M37"; `:44` resposta do administrador "mismo turno".
- `docs/ops/playbook-comunicacion-crisis-ph.md` (frontmatter `status: draft`; seção "Gate": G-OPS exige playbook + ≥3 plantillas aprovadas no piloto admin; seção "Límites legales": G-LEGAL-OPS para CR-05).
- `docs/product/departamento-administrativo-operaciones.md:58–61` G-OPS-01 a G-OPS-04 (portería offline, MQTT, OT emergência, pacotes > 72 h).

### Produto e arquitetura (SAC, auditoria, sessão de suporte)
- `docs/product/modulo-atencion-sac-multinivel.md:11–12` SAC-L0 com escopo de plataforma.
- `docs/product/modulo-atencion-sac-multinivel.md:66–69` tabela SLA: SAC-L0 P1 1 h / 8 h; **SAC-L0 P3 8 h / 72 h**; SAC-L1 P1 2 h / 24 h; SAC-L2 P1 4 h / 48 h.
- `docs/product/modulo-atencion-sac-multinivel.md:77` roles `platform_support` e `platform_operator` → SAC-L0.
- `docs/product/modulo-atencion-sac-multinivel.md:82` RLS: L2 não lista tickets de outro `coproperty_id`.
- `docs/product/modulo-atencion-sac-multinivel.md:87–88` escalamento L1 → L0 só por allowlist; L0 → engenharia com ferramenta "PagerDuty-like" em DB-0.
- `docs/product/modulo-atencion-sac-multinivel.md:116` M34 audita sessões de suporte L0.
- `docs/product/modulo-atencion-sac-multinivel.md:126–134` bloco "Crítico (rodada CEO M33)" duplicado (duas versões com evidência diferente).
- `docs/product/modulo-atencion-sac-multinivel.md:136–142` operação por agente (ADR-019): decisão de nível 2 e assinatura são humanas.
- `docs/programa/dashboard-plataforma-saas.md:44–48` papel `platform_support` e regra "Iniciar sesión de soporte" com `support_session_id`, motivo, TTL ≤ 4 h, log imutável. **Mecanismo diferente do break-glass do runbook.**
- `docs/architecture/blueprint-tenant-rls.md:32` break-glass auditado, nunca na política padrão do cliente.
- `docs/product/modulo-auditoria-observabilidad-dashboards.md:23–24, :34` L0 soporte auditado; DB-0 cross-tenant só com sessão de suporte.
- `docs/product/modulo-compliance-auditoria-control.md:46, :83` impersonação L0 e audit de impersonação em DB-0 (M34).
- `docs/architecture/adr/README.md:7` ADR-001 `accepted (impl. blocked)`; `:26` ADR-020 comunicações, `proposed`.

### Debates e Crítico
- `docs/programa/debates/debate-critic.md:25` E1 "GO condicionado" com G-OPS (runbook borrador); `:96` G-OPS: SLA inicial < 30 min em horário CO; `:98` export self-service antes de E1; `:303–305` R9-H1 playbook portaria, R9-H2 SLA acesso físico (alta), R9-H3 offboarding incompleto; `:311` export antes de E2 (conflito com :98).
- `docs/programa/debates/debate-coo.md:109, :137–145, :242–248` G-OPS-01..04, MQTT via OT com debounce 15 min, Crítico: runbook não treinado é inútil; sem tabletop administradora; idempotência `client_event_id` offline.
- `docs/programa/debates/debate-ccs.md:37–39` R4: SAC no runbook; L0 24×7 só plataforma interna. `:330–340` tabela "Bloqueo portería / acceso: 4 h / 2 h / 1 h"; Crítico: "SLA 4 h em portaria sem runbook L3 on-call é papel mojado". `:424` decisão "aprovada com risco", revisar SLA L1 quando G-OPS publicar runbook de hardware.
- `docs/programa/debates/debate-cpo-m32-m34-governanca-ph.md` (Rodada 2: "R33 doc cerrado; G-SAC-TIER abierto hasta acta"; Rodada 3: disclaimers R34).

### Código (`apps/`)
- `apps/api/src/app.ts:86` catálogo `sac: "GET /v1/sac/tickets"`; `:144–146` rota `GET /v1/sac/tickets` → `handleListSacTickets`.
- `apps/api/src/modules/operations/handlers.ts:355–366` `handleListSacTickets`: roles permitidos `ADMIN_PH`, `DIRECTOR`, `STAFF`; devolve `listSacTickets(copropertyId)`. **Sem tier, sem filtro por papel L0/L1/L2, sem RLS de cola.** Papel `STAFF` não está no módulo SAC (`modulo-atencion-sac-multinivel.md:77`); a divergência precisa de confirmação.
- `apps/api/src/modules/domain/dev-fixtures.ts:101–106` tipo `SacTicket` com `tier: "L2"` fixo; `:270–277` fixture `sac-001` (dado de desenvolvimento); `:305–310` `scope()` filtra só por `copropertyId`; `:492–494` `listSacTickets`.
- `apps/api/src/auth/roles.ts:7` contém `platform_operator`. **Não encontrados:** `platform_support`, `support_break_glass`, `sac_agent`.
- `apps/api/src/health.ts` só devolve `{status, service, version}`. **Não encontrado:** rota de status page nem `status/summary`.
- `apps/api/src/tenant/rls.ts` existe (helper de RLS); **não encontrada** política de RLS por tier.
- `apps/web/src`: `operations.ts:44–46` só busca incidentes de segurança. **Não encontrada** tela SAC. `grep audit` em `apps/web/src` só achou `locales/es-CO.ts`.
- **Não encontrado no repo:** módulo ou tabela de audit log em `apps/api/src` (`grep -i audit`); mascaramento de PII (`grep -i "mask|pii|enmascar"`); job de retenção ou purge; integração com PagerDuty ou on-call; código de status page; categoria SAC de rendición (`grep -i rendici` em `docs/ops/` e no módulo SAC não achou nada); testes de isolamento de SAC.
- **Não encontrado no repo:** `docs/ops/rosters/` (PDF da acta); registro de drill P0 com timestamps; domínio `status.gestiaph.co` ativo (só roadmap).

---

## Debate

Debate simulado por papel (CCS, COO, CMO/Ops, CPO, CTO, Crítico). Não é decisão do CEO. Marcações: **[CEO]** = decisão do CEO; **[EXTERNO]** = depende de advogado, contrato, laboratório, PSP ou operação humana.

### Rodada 1 — Datas do roster e drill

**Proposta CPO:** manter as datas do roster (O1 2026-01-25, drill 2026-02-15) como plano vigente; SAC-L0 segue em horário comercial até O1–O2.
**Proposta Ops (CMO/Ops):** nomear pessoas reais até O1; o drill é o gate de GA de 24×7.

**Crítica (Crítico):**
1. A ata de decisão é de 2026-12-08, mas as datas O1 (2026-01-25), vigência do roster (2026-02-01 a 2026-02-28) e drill (2026-02-15) são anteriores. Não existe evidência de execução de nenhuma delas. Ou há erro de ano na ata ou os prazos venceram sem registro.
2. O roster tem placeholders `_Asignar nombre_` e `_+57_____` em todos os papéis. O repo não tem nenhum nome de pessoa para Ops.
3. Ler "drill executado" como pré-requisito de GA é correto, mas o roster não define quem executa o drill nem onde fica o relatório.

**Decisão:**
- As datas vencidas são registradas como "vencidas sem evidência". Nenhuma data nova é fixada aqui. **[CEO]** Confirmar se é erro de ano ou se o prazo deve ser recalculado a partir de uma nova data.
- **[EXTERNO]** Ops nomeia pessoas reais para pager primário e secundário (acta Ops).

### Rodada 2 — Acesso L0 e sessão de suporte (G-SAC-TIER, G-COMPLIANCE-AUDIT)

**Proposta CTO:** um único mecanismo de acesso L0 a dados de cliente, com `support_session_id`, motivo e TTL ≤ 4 h (`dashboard-plataforma-saas.md:48`), auditado em DB-0.
**Proposta CCS:** manter o break-glass do runbook (`runbook-sac-l0.md:28`) para P0 de vazamento e a sessão de suporte para o resto.

**Crítica (Crítico):**
4. Há dois mecanismos de acesso L0 sem reconciliação: break-glass (`support_break_glass`, aprovado por security-review) e sessão de suporte (`support_session_id`, TTL 4 h). Um time pode seguir um e auditar o outro.
5. O auditor é inconsistente: M34 em `runbook-sac-l0.md:28` e `modulo-atencion-sac-multinivel.md:116`; M37 em `runbook-porteria-mqtt.md:23`; DB-0 em `modulo-auditoria-observabilidad-dashboards.md:34`.
6. Papéis divergentes: `platform_support` (módulo SAC e dashboard), `platform_operator` (módulo SAC, runbook e código), `support_break_glass` (runbook). Só `platform_operator` existe em `roles.ts:7`.
7. `handleListSacTickets` (`handlers.ts:355–366`) permite `STAFF` e não tem tier. Qualquer staff da copropriedade lista os tickets da copropriedade. Não há RLS de cola.

**Decisão:**
- **[CEO]** Escolher um único mecanismo de acesso L0 e um auditor canônico (M34 ou M37). Propor: sessão de suporte com TTL 4 h para acesso comum; break-glass apenas para P0 de vazamento, com registro em M34.
- Código SAC existente não é GA. Fica fora da Épica E0 até decisão CEO sobre congelar ou remover a rota.

### Rodada 3 — SLAs de portaria e de SAC

**Proposta CCS:** bloqueio de portaria 4 h (crítico 1 h); aprovado com risco (`debate-ccs.md:424`).
**Proposta COO:** resposta do administrador a incidente P1 de portaria no mesmo turno (`runbook-porteria-mqtt.md:44`).
**Proposta CMO/Ops:** objetivo de primeira resposta < 30 min em horário CO (`debate-critic.md:96`).

**Crítica (Crítico):**
8. Três SLAs de portaria diferentes (4 h, mesmo turno, < 30 min) sem fonte única. Qualquer um usado em copy comercial vira promessa sem piloto.
9. SAC-L0 P3: `runbook-sac-l0.md:13` diz 1 dia / 5 dias; `modulo-atencion-sac-multinivel.md:67` diz 8 h / 72 h.

**Decisão:**
- **[CEO]** Escolher a matriz SLA canônica (SAC-L0, L1, L2 e portaria). Até lá, nenhum SLA numérico entra em marketing (`runbook-porteria-mqtt.md:45` já exige isso).
- Fica registrado que o SLA L1 de hardware depende de G-OPS (`debate-ccs.md:424`).

### Rodada 4 — Status page, crise e comunicação pública (G-OPS)

**Proposta CMO/Ops:** publicar status page em `status.gestiaph.co`, com borrador em ≤ 30 min e atualização a cada 60 min (`status-page-publica-gestiaph.md:51–52`); comunicação de crise com plantillas CR-01 a CR-05.
**Proposta COO:** runbook de portaria offline e MQTT com treinamento obrigatório antes de liberar.

**Crítica (Crítico):**
10. `status.gestiaph.co` é roadmap (`runbook-sac-l0.md:83`). Não há código de status page nem rota de status no repo (`health.ts` só tem liveness). Não se pode prometer publicação de incidente em < 30 min.
11. O playbook de crise está em `draft` e exige ≥ 3 plantillas aprovadas no piloto admin. Nenhuma aprovação existe no repo. CR-05 exige revisão de advogado (G-LEGAL-OPS).
12. O runbook não treinado é inútil em apagão (`debate-coo.md:145`). Não há tabletop com administradora registrado.

**Decisão:**
- **[EXTERNO]** Registrar o domínio `status.gestiaph.co` (DNS humano, acta O4).
- **[EXTERNO]** Advogado CO revisa CR-05 e a copy de SLA antes de qualquer publicação.
- Tabletop com administradora piloto é pré-requisito do gate G-OPS, sem data fixada.

### Rodada 5 — Estados canônicos e retenção (G-COMPLIANCE-AUDIT, G-ACCOUNTABILITY)

**Proposta CPO:** G-ACCOUNTABILITY permanece `doc cumplido` (`acta-cierre-doc-g-accountability-ceo.md` §4), com GA aberto até dictamen Legal. A parte SAC de rendición entra no backlog.
**Proposta CTO:** log de operação append-only com política de retenção definida em ADR a criar; teste de vazamento em exportação (`critico-revisao-m32-m34.md:34`, R34).

**Crítica (Crítico):**
13. `critico-consolidado.md` tem quatro estados para G-ACCOUNTABILITY (`:72`, `:124`, `:260`, `:264`) e `ceo-orquestracao.md:273` diz `abierto`. A mesma data (2026-12-08) aparece com dois estados em `:260` e `:264`.
14. G-COMPLIANCE-AUDIT: `en progreso` em `critico-consolidado.md:79` contra `abierto` em `ceo-orquestracao.md:273`.
15. Não há categoria SAC para consultas de rendición (`modulo-atencion-sac-multinivel.md` não cita rendición; grep em `docs/ops/` vazio). O portal de transparência não tem runbook de publicação nem de rollback no repo.
16. O período de retenção de log varia: 24 meses para uso e 90 dias para métricas técnicas em `modulo-auditoria-observabilidad-dashboards.md:54`. Não há fundamento legal no repo para escolher um número. Não o defina aqui.

**Decisão:**
- **Estados canônicos propostos:** G-ACCOUNTABILITY `doc cumplido` (documentação); G-SAC-TIER, G-OPS e G-COMPLIANCE-AUDIT `en progreso`. Remover a linha duplicada `critico-consolidado.md:124` e o changelog conflitante `:260`. **[CEO]** Confirmar, pois o Crítico pode propor outro critério.
- **[EXTERNO]** Legal CO define o período de retenção do log operacional. Não há número proposto aqui.
- Um ADR de retenção é necessário e será criado depois da decisão CEO e do parecer Legal. **Não criar agora.**

---

## Dossiê por gate

### G-OPS (runbooks, status page, crise, export/offboarding)

- **Critério GO (fonte):** `critico-consolidado.md:33`: "Runbook P1 portería/MQTT; export/offboarding; status page + crisis". Critério de `en progreso` em `acta-ops-runbooks-aceptacion-ceo.md:33`: "Roster real O1–O2; drill ejecutado; dominio status live".
- **Falta para cumprido:**
  - Runbook P1 portería/MQTT ainda em `draft` (`runbook-porteria-mqtt.md:4`), sem tabletop com administradora.
  - Export/offboarding sem runbook no repo (`debate-critic.md:98, :305`).
  - Status page em `draft` (`status-page-publica-gestiaph.md:3`); domínio não verificável no repo.
  - Playbook de crise em `draft`; ≥ 3 plantillas aprovadas no piloto não encontradas.
  - Roster real O1–O2 sem nomes; ata O2 (assinaturas Ops + CPO) não existe no repo.
  - Drill O3 em 2026-02-15: sem evidência de execução.
- **Decisão CEO necessária:** sim.
  - Pergunta exata: "Confirma o recálculo das datas O1 (2026-01-25), vigência do roster (2026-02-01 a 2026-02-28) e drill P0 (2026-02-15), que são anteriores à data da ata (2026-12-08)? E qual pessoa do quadro assume o papel 'Ops' como dono do gate G-OPS?"
- **Ação externa:**
  - Ops (humano): nomear pessoas, criar caixas `oncall-sac-l0-*@gestiaph.co`, `ops-incidents@gestiaph.co`, registrar DNS, executar drill com relatório (timestamps de ack ≤ 15 min).
  - Advogado CO: revisar CR-05 (G-LEGAL-OPS) e copy de SLA.
  - COO: conduzir tabletop com administradora piloto.
- **Pronto para desenvolver quando liberado:**
  - Critérios de aceitação: runbook P1 com os três cenários validados em tabletop; relatório de drill com ack ≤ 15 min registrado; status page publica borrador em ≤ 30 min (medido no drill).
  - Testes que devem existir (fase código, só após E0): evento de ack com timestamp; publicação de incidente P0 registrada em auditoria; plantilla de crise com campos obrigatórios.
  - ADR: `ADR-020-plataforma-comunicaciones-notificaciones-eventos.md` (proposed) cobre notificações e crise. Não há ADR de status page; não criar agora.
- **Riscos abertos:**
  1. Promessa de SLA em marketing sem piloto (`debate-critic.md:96`).
  2. Runbook não treinado falha em apagão (`debate-coo.md:145`).
  3. Dono "Ops" sem pessoa nomeada: nenhum item do gate fecha sem decisão.

### G-SAC-TIER (filas L0/L1/L2, escalamento, PII L0)

- **Critério GO (fonte):** `critico-consolidado.md:73`: "Colas L0/L1/L2 aisladas; escalamiento; PII enmascarada L0". Bloqueio: "GA M33 (sem waiver)".
- **Falta para cumprido:**
  - Acta Ops com nomes, telefones e pager por papel (`acta-ops-sac-l0-roster.md:61`; checklist `runbook-sac-l0.md:90` em `[ ]`).
  - Mecanismo de acesso L0 único (break-glass vs `support_session_id`, rodada 2).
  - Papéis unificados: `platform_support`, `platform_operator`, `support_break_glass` (`runbook-sac-l0.md:91`; `roles.ts:7`).
  - Matriz SLA única (rodada 3).
  - Isolamento de filas por tier e RLS: não implementado. `handleListSacTickets` filtra só por `copropertyId` (`handlers.ts:355–366`; `dev-fixtures.ts:305–310`).
  - Mascaramento de PII L0: não encontrado no repo.
  - Ferramenta de escalamento L0 → engenharia (Jira ou PagerDuty-like): decisão pendente.
  - Revisão do Crítico após acta Ops e checklists Legal (`runbook-sac-l0.md:93`).
- **Decisão CEO necessária:** sim.
  - Pergunta exata: "Qual mecanismo de acesso L0 a dados de cliente vale: sessão de suporte com `support_session_id` TTL ≤ 4 h (`dashboard-plataforma-saas.md:48`) ou break-glass com aprovação de `security-review` (`runbook-sac-l0.md:28`)? E qual SLA SAC-L0 P3 vale: 1 dia / 5 dias (`runbook-sac-l0.md:13`) ou 8 h / 72 h (`modulo-atencion-sac-multinivel.md:67`)?"
- **Ação externa:**
  - Ops (humano): nomes, telefones, pager real.
  - Advogado CO: copy de SLA e tratamento de PII L0 (Habeas Data por tier, `modulo-atencion-sac-multinivel.md:124`).
  - CTO: decisão de ferramenta de escalamento.
- **Pronto para desenvolver quando liberado:**
  - Critérios de aceitação: um agente L2 não lista tickets de outra `coproperty_id`; um agente L1 não vê tickets L0 de outra administradora; L0 vê PII mascarada por padrão; acesso de break-glass ou sessão expira no TTL.
  - Testes que devem existir (fase código, após E0): teste de fuga entre tiers; teste de máscara de PII; teste de expiração de sessão de suporte; teste de auditoria por acesso L0.
  - ADR: `ADR-001-multi-tenant-rls.md` (accepted, impl. blocked) com anexo de papéis (checklist `runbook-sac-l0.md:91`). Criar anexo só quando liberado.
- **Riscos abertos:**
  1. Código SAC existente sem tier exposto em `GET /v1/sac/tickets` (`app.ts:144–146`).
  2. L0 acessa dados sem auditoria canônica (M34 vs M37).
  3. Roster com placeholders: NO-GO GA permanece (`runbook-sac-l0.md:19`).

### G-COMPLIANCE-AUDIT (parte operacional: sessão de suporte, break-glass, postmortem, retenção do log operacional)

- **Critério GO (fonte):** `critico-consolidado.md:79`: "Checklists sem certificação ISO; audit append-only; retenção 1581". Escopo deste cluster: somente a parte operacional.
- **Falta para cumprido:**
  - Módulo de audit log não encontrado em `apps/api/src`; nenhuma tabela de audit no schema.
  - Auditor canônico de sessão de suporte: M34 ou M37 (rodada 2).
  - Postmortem `incident_postmortem` (M34) definido em `status-page-publica-gestiaph.md:53`, sem template no repo.
  - Política de retenção: sem ADR; sem número legal no repo (rodada 5).
  - Teste de vazamento em exportação de audit (R34, `critico-revisao-m32-m34.md:34`): não encontrado.
  - Disclaimers R34 em `draft`, pendente de advogado CO (`disclaimers-compliance-m34-ui.md`).
- **Decisão CEO necessária:** sim.
  - Pergunta exata: "Qual módulo é o registro autoritativo de sessão de suporte e de postmortem: M34 (audit append-only) ou M37 (telemetria)? E o período de retenção será definido pelo parecer Legal antes de qualquer ADR?"
- **Ação externa:**
  - Legal CO: período de retenção de log e cópia de disclaimers.
  - CTO: ADR de retenção a criar após decisão CEO e parecer Legal.
- **Pronto para desenvolver quando liberado:**
  - Critérios de aceitação: toda sessão de suporte e todo break-glass geram registro append-only com ator, motivo, TTL e tenant; export de audit não vaza dados de outro tenant.
  - Testes que devem existir (fase código, após E0): registro de auditoria por acesso L0; teste de fuga em exportação; job de purge conforme período definido.
  - ADR: a criar (retenção de audit log). Não criar agora.
- **Riscos abertos:**
  1. Auditor inconsistente (M34 vs M37) deixa acesso L0 sem trilha única.
  2. Retenção sem parecer Legal pode violar Habeas Data.
  3. Disclaimers em `draft` podem ser lidos como certificação (`critico-revisao-m32-m34.md:33`; `disclaimers-compliance-m34-ui.md:13`).

### G-ACCOUNTABILITY (parte SAC e runbook: consultas de rendición e publicação do portal)

- **Critério GO (fonte):** `critico-consolidado.md:72`: "Plantillas rendición; umbrales compra; portales L3 + prestación L1→L2". Estado: `doc cumplido` (só doc). GA M32 depende de dictamen Legal.
- **Falta para cumprido:**
  - Categoria SAC para consultas de rendición: não encontrada no repo.
  - Runbook de publicação e rollback do portal de transparência: não encontrado no repo.
  - Dictamen abogado CO sobre umbrais de licitação e copy do portal (`acta-cierre-doc-g-accountability-ceo.md` §3).
  - Piloto de conciliação CFO (M32↔M35, mesma acta §3).
- **Decisão CEO necessária:** sim.
  - Pergunta exata: "Confirma que G-ACCOUNTABILITY permanece `doc cumplido` com GA aberto até dictamen Legal, e que consultas de rendición no SAC só recebem a matriz de publicação M32 (sem salários nem dados pré-assembleia)?"
- **Ação externa:**
  - Advogado CO: dictamen sobre umbrais e copy do portal.
  - CFO: piloto de conciliação.
- **Pronto para desenvolver quando liberado:**
  - Critérios de aceitação: consulta de rendición no SAC-L2 recebe apenas dados publicados pela matriz M32; portal não exibe dado de estado não aprovado.
  - Testes que devem existir (fase código): filtro de publicação por estado da rendición; teste de não vazamento pré-assembleia.
  - ADR: nenhum específico. Usar ADR-001 para isolamento. Não criar agora.
- **Riscos abertos:**
  1. Estado `en progreso` em `:124` (tabela obsoleta) pode ser lido como GA parcial.
  2. Portal publica dado sem matriz aprovada se o runbook de rollback não existir.
  3. Sem categoria SAC, consultas de rendición caem em PQRS (M5) com risco de confusão (`critico-revisao-m32-m34.md:25` — M33 Baixa).

---

## Backlog de desenvolvimento preparado

Sem código. Cada item é documental ou depende de decisão. Épica segue `catalogo-modulos.md`; itens de código só entram após E0.

| ID | Gate | Entregável | Dependência | Épica |
| --- | --- | --- | --- | --- |
| OPS-01 | G-OPS | Runbook P1 portería/MQTT validado em tabletop com administradora | COO; piloto admin | Doc agora; E1 |
| OPS-02 | G-OPS | Runbook de export/offboarding de PQRS e visitantes | Legal (portabilidade); `debate-critic.md:98, :311` | E1 ou E2 (conflito) |
| OPS-03 | G-OPS | Relatório de drill P0 com timestamps de ack ≤ 15 min | Acta Ops humana; nova data | Ops (pré-E1) |
| OPS-04 | G-OPS | 3 plantillas de crise aprovadas (CR-01, CR-02, CR-03) | Legal para CR-05 | E1 (M6) |
| OPS-05 | G-OPS | Decisão e registro do domínio `status.gestiaph.co`; borrador es-CO | DNS humano; CEO | Ops (pré-E1) |
| OPS-06 | G-OPS | Atas O1 e O2 com nomes reais, pager e assinaturas | Pessoas nomeadas | Ops |
| SAC-01 | G-SAC-TIER | Roster v2 com nomes, telefones e pager por papel | OPS-06 | Ops |
| SAC-02 | G-SAC-TIER | Mecanismo único de acesso L0 e nomenclatura de papéis | Decisão CEO (rodada 2); ADR-001 anexo | E0 (doc), depois código |
| SAC-03 | G-SAC-TIER | Matriz SLA canônica SAC-L0/L1/L2 e portaria | Decisão CEO (rodada 3) | Doc agora |
| SAC-04 | G-SAC-TIER | Isolamento de filas por tier com RLS e teste de fuga | E0 merge; ADR-001 | E1 ext. |
| SAC-05 | G-SAC-TIER | Mascaramento de PII L0 | Legal (copy); SAC-04 | E1 ext. |
| SAC-06 | G-SAC-TIER | Escolha da ferramenta de escalamento L0 (Jira ou PagerDuty-like) | CTO | E1 ext. |
| SAC-07 | G-SAC-TIER | Congelar ou remover `GET /v1/sac/tickets` fora de E0 | Decisão CEO | Já (controle de escopo) |
| SAC-08 | G-SAC-TIER | Remover bloco duplicado "Crítico (rodada CEO M33)" em `modulo-atencion-sac-multinivel.md:126–134` | CPO | Doc agora |
| OPS-07 | G-COMPLIANCE-AUDIT | Definir auditor canônico de sessão de suporte (M34 ou M37) | Decisão CEO (rodada 2) | Doc agora |
| OPS-08 | G-COMPLIANCE-AUDIT | ADR de retenção de audit log | Parecer Legal; OPS-07 | Pós-decisão |
| OPS-09 | G-COMPLIANCE-AUDIT | Teste de fuga em exportação de audit (R34) | OPS-08; E0 | E1 ext. |
| OPS-10 | G-ACCOUNTABILITY | Runbook de publicação e rollback do portal de transparência | Dictamen Legal | E4 ext. |
| OPS-11 | G-ACCOUNTABILITY | Categoria SAC de consultas de rendición com matriz M32 | Decisão CEO; OPS-10 | E4 ext. |
| OPS-12 | Estados (fonte) | Remover linha duplicada `critico-consolidado.md:124` e changelog conflitante `:260`; unificar estados | Crítico; decisão CEO | Doc agora |

---

## Pendências para o CEO

1. Recalcular datas vencidas sem evidência: O1 (2026-01-25), vigência do roster (2026-02-01 a 2026-02-28) e drill P0 (2026-02-15), anteriores à ata de 2026-12-08. Confirmar erro de ano ou nova data.
2. Nomear pessoas reais para Ops, CPO e CTO (roster e O2) e definir quem é dono do G-OPS.
3. Escolher mecanismo de acesso L0 (`support_session_id` TTL 4 h ou break-glass) e auditor canônico (M34 ou M37).
4. Escolher matriz SLA canônica: portaria (4 h, mesmo turno ou < 30 min) e SAC-L0 P3 (1 dia / 5 dias ou 8 h / 72 h).
5. Confirmar estados canônicos: G-ACCOUNTABILITY `doc cumplido`; G-SAC-TIER, G-OPS e G-COMPLIANCE-AUDIT `en progreso` (conflito com `abierto` em `ceo-orquestracao.md:273`).
6. Decidir se `GET /v1/sac/tickets` (`apps/api`) fica congelado até E0 ou é removido. Não há código SAC permitido fora da E0.
7. **[EXTERNO]** Advogado CO: CR-05, copy de SLA, retenção de log e disclaimers R34. Ops: DNS de `status.gestiaph.co`, pessoas reais e drill.

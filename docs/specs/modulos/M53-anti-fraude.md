---
modulo: M53
estado: parcial
completude: 40
dono: DB
prioridade: P1
---

# M53 Anti-fraude: prevenção, detecção e controle: especificação técnica

> **Estado auditado (2026-12-12):** `parcial` · 40% · P1 · dono DB — [índice único de módulos](../../modulos/README.md). 4 tabelas `fraud_*` FORCE RLS + 5 rotas + contrato + tela de holds `/consejo/retenciones` (frente C, 2026-12-12: lista com resumo da avaliação no contrato, release com voto do consejo, reject com motivo; matriz §3.1/N-9); sem seed de holds (lote 12.1 bloqueado por donos de `seed/index.ts`) nem enforcement ligado. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

> Revisão DoR 2026-12-11: correções de evidência e gates aplicadas; estado de preparação segue bloqueado até parecer do qa-spec.

Status de evidência: `parcial` (fatia núcleo no repo, §16: avaliação antes do efeito, retenção e liberação por voto do consejo, commit `4cbd13f6`, PR #494; o restante da spec não tem implementação; ver seção 9).
Status de preparação: `bloqueado` (gates G-AGENT-OPS, G-COMPLIANCE-AUDIT, G-FISC, G-PAY, G-LEGAL-ESIGN, G-OBS-DASHBOARD e decisões D-1 a D-18 pendentes CEO, CFO, CTO e asesor). G-TENANT está cumprido somente na etapa 1/E0.2 por ADR-036; isso não conclui M53 nem autoriza produção, que depende de B'.
Jurisdição: `CO` (única implementação). Brasil fora do sistema (D-O1). Demais países não decididos (D-J1). Regras de país são dado por `country_code` (`jurisdiction_rule`/`country_pack`, ADR-017), nunca constante de código.
Épica: `pendente CEO` (D-1; `docs/programa/catalogo-modulos.md:71` lista M53 como `Provisório (pendente CEO D-1)`, sem ID de épica).
Fontes principais: [pesquisa-fraudes-administracion-ph.md](../../archive/2026-12/programa/pesquisa-fraudes-administracion-ph.md) (casos, tipologias T1–T12, sinais S-01…S-22, regras R-01…R-21, Q-1…Q-10); [mapa-superficies-fraude.md](../../archive/2026-12/programa/mapa-superficies-fraude.md) (conflitos C-1…C-17, fontes de cruzamento, base compartilhada §5A).

Termo de UI: "administradora". Termo de pesquisa das fontes não aparece em UI.

## 1. Escopo

**Entra:**

1. Controles de prevenção: segregação de funções entre administradora, consejo, colaboradores e agentes; dupla aprovação em pagamento, reverso, alteração de fornecedor e alteração de perfil; cadastro de fornecedor separado de pagamento.
2. Análise e monitoramento por agentes em vários departamentos, cruzando pagamentos, fornecedores, contratos, folha, comissões, reservas e prestação de contas. Cada cruzamento tem fonte de dados e módulo dono (seção 4 e §4.2).
3. Alertas, bloqueio preventivo e coibição. Quem bloqueia e quem libera: humano por `HUMAN_ONLY` (ADR-019 §3) ou `ApprovalRequest`. Limites de ação automática do agente e kill switch por módulo e tenant.
4. Transparência para proprietários: painel de controles, trilha auditável e resumo para assembleia.
5. Base de conhecimento compartilhada entre tenants: conteúdo global, conteúdo por tenant e agregados com k ≥ 5 e n ≥ 10 (R-A1…R-A6), com leitura e escrita regidas pelo agente (seção 4.4).
6. Tipologias traduzidas em regras e checklists, com caso público citado sem nome de pessoa (seção 4.5).

**Não entra** (cada item com D-n na seção 14):

- Sanção, denúncia penal, destituição, rescisão de contrato de administradora ou qualquer decisão de mérito sobre pessoa. São sempre humanas (pesquisa §7; ADR-019 §3).
- Parecer jurídico. Todo enquadramento legal fica `[PENDENTE-ASESOR]` com Q-n (seção 12).
- Execução de pagamento e de conciliação. Pertencem a M9 e M35; M53 só lê e propõe bloqueio.
- Detecção por biometria, geolocalização ou dados de comportamento de residentes (G-DPA-BIO, G-DPA-GEO).
- Operação no Brasil: fora do sistema (D-O1). Nenhuma regra, campo ou fonte brasileira entra nas specs.
- Caso público com nome de pessoa acusada, empresa ou conjunto. Não entra em nenhuma base (pesquisa §6).

**Público:** `admin_ph`, `director`, `accountant`, `revisor_fiscal`, `presidente_consejo`, `tesorero_consejo`, `consejero` (roles de `apps/api/src/auth/roles.ts:6-20`), proprietários via painel (`copropietario`, `roles.ts:19`) e agentes com cargo e mandato (seção 3.3).

## 2. Bloqueios

Estado dos gates conforme o registro canônico `docs/programa/gates/decisoes-autonomas.md` (canonização CEO 2026-12-10). Divergências históricas com `docs/programa/critico-consolidado.md` ficam registradas em CF-1 e CF-2 (§11.3); para G-TENANT, a decisão de 2026-12-11 em ADR-036 atualiza o escopo da etapa 1/E0.2. B' segue como gate de go-live.

| Gate | Tema para M53 | Estado (linha) | Efeito |
| --- | --- | --- | --- |
| G-AGENT-OPS | Mandato por agente, `ApprovalRequest`, kill switch por módulo e tenant | `abierto` (sem dossiê datado; `critico-consolidado.md:74` `en progreso`, D-O3) | Bloqueia qualquer agente de M53 (§3.3) |
| G-AGENT-OS | `AiRun`, `ToolCall` (trilha de agente) | `abierto` (`:36`) | Bloqueia trilha de execução do agente |
| G-TENANT | RLS em domínio, teste de fuga cross-tenant, prefixo Redis/MQTT | `cumplido` na etapa 1/E0.2 por ADR-036 (2026-12-11, assinatura do CISO sobre `8d9152ed`); não é GO de produção | O estado do gate não comprova tabelas M53 ou base compartilhada; as provas de isolamento são próprias de cada implementação, e B' continua gate de go-live |
| G-COMPLIANCE-AUDIT | `audit_log` append-only, checklists, retenção | `en progreso` (`:79`) | Bloqueia trilha de decisão (RN-19) |
| G-FISC | DIAN e NIIF; FE, cruzamento de faturas | `en progreso` (registro canônico, CEO 2026-12-10) | Bloqueia regras de fatura (R-07, S-07) |
| G-PAY | PSP CO; tokenização; titular de conta | `en progreso` (registro canônico, CEO 2026-12-10) | Bloqueia regras de pagamento (R-01, R-05, R-08) |
| G-LEGAL-ESIGN | Firma M36; custódia | `abierto` (`:50`) | Bloqueia aprovação por firma eletrônica |
| G-LEGAL-ASM | Disclaimers de ata e modalidade | `abierto` (`:84`, `:331`; `:29` diz `en progreso`, D-O3) | Bloqueia resumo para assembleia (§4.6) |
| G-LEGAL-COBRANZA | Cobrança, dashboards de assessoria | `abierto` (registro canônico) | Bloqueia alerta de cobrança fora de franja (R-16) |
| G-OBS-DASHBOARD | PII em log e dashboard (M37) | `abierto` (`:54`) | Bloqueia logs de alerta com PII |
| G-DPA-GEO | Geofence e marcação | `abierto` (`:60`) | Bloqueia cruzamento com localização (fora de escopo: D-11) |
| G-DPA-BIO-STAFF | Biometria de colaborador | `abierto` (registro canônico) | Bloqueia cruzamento com presença biométrica |
| G-PLATFORM-ADMIN | Console de suporte (`/platform`) com acesso a dados de tenant | `abierto` (`:63`) | Bloqueia leitura de suporte sobre alertas |
| G-MIGRATION-ADMIN | Troca de administradora | `en progreso` (`:69`) | Bloqueia cruzamento de alertas no traspaso (M31) |
| G-ACCOUNTABILITY | Rendición e licitação | `doc cumplido` (`:72`) | Sem bloqueio; fonte de cruzamento (M32) |
| G-MARKETPLACE | Diretório e parceiros (M30) | `abierto` (`:67`) | Bloqueia cruzamento de parceiros (M30) |
| G-LEGAL-MSA | Contrato de tratamento e anexo 1581 | `abierto` (`:28`) | Bloqueia base de conhecimento com dado de tenant |

**Código atual:** existe só a fatia núcleo de M53 (§16), em `apps/api/src/modules/fraud`. Os controles de §4 fora dela (kill switch, alertas, painel, agregados, cruzamentos por agente) não existem. Ver seção 9.

## 3. Atores e permissões e matriz de partes

### 3.1 Matriz (planejada)

Papéis humanos são os de `apps/api/src/auth/roles.ts:6-20`. Papéis planejados que não existem no código aparecem marcados com `(planejado)`. Legenda: `✔` permitido; `✖` negado; `✔ própria unidade` restringe ao `coproperty_id` da sessão; `AP` exige `ApprovalRequest` aprovada por humano distinto.

| Ação | admin_ph | director | accountant | revisor_fiscal | consejo (presidente, tesorero, consejero) | copropietario | staff / porteria | agente de cruzamento | agente de conhecimento |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Ver alerta do tenant | ✔ | ✔ | ✔ | ✔ | ✔ | ✖ | ✖ | ✔ (leitura) | ✖ |
| Criar regra de controle | ✖ | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Aprovar regra de controle | ✖ | ✖ | ✖ | ✔ (revisão) | ✔ (AP) | ✖ | ✖ | ✖ | ✖ |
| Abrir alerta | ✔ | ✔ | ✔ | ✔ | ✔ | ✖ | ✖ | ✔ | ✖ |
| Fechar alerta | ✖ (se gerou o alvo) | ✔ | ✖ (se gerou) | ✔ | ✔ | ✖ | ✖ | ✖ (propõe) | ✖ |
| Reter pagamento preventivamente | ✖ | ✔ | ✔ | ✖ | ✖ | ✖ | ✖ | ✔ (só proposta; ver RN-13) | ✖ |
| Liberar retenção | ✖ | ✖ | ✖ | ✖ | ✔ (AP) | ✖ | ✖ | ✖ | ✖ |
| Acionar kill switch do módulo | ✖ | ✔ | ✖ | ✖ | ✔ (AP) | ✖ | ✖ | ✖ | ✖ |
| Ver painel de controles | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ própria unidade (agregado) | ✖ | ✖ | ✖ |
| Exportar trilha de auditoria | ✖ | ✖ | ✖ | ✔ | ✔ | ✖ | ✖ | ✖ | ✖ |
| Escrever no conhecimento global | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ (só proposta; RN-16) |
| Publicar caso público | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ (Legal e CPO; D-KB-2) |

Regra de segregação (RN-11): o papel que cria ou registra uma etapa não aprova nem concilia a mesma etapa. A matriz exige testes (T-1, T-14).

### 3.2 Tabela de responsabilidade (fronteiras)

| Responsabilidade | Dono | Mecanismo |
| --- | --- | --- |
| Cadastro de fornecedor e dados bancários | M24 (vendors) | Alteração gera evento; M53 lê |
| Aprovação de OC e pagamento | M24, M8, M9 | M53 retém; não aprova |
| Conciliação | M35 | M53 lê diferença (R-03) |
| Trilha de auditoria | M34 (`audit_log`, planejado) | M53 grava alerta e decisão |
| Aprovação por firma | M36 (`ApprovalRequest`/`ApprovalRecord`) | M53 abre pedido |
| Base de conhecimento global | M53 (governança: CPO, Legal, CTO) | Publicação só por humano |
| Pagamento do conjunto (titular) | M9 + M31 (C-4) | M53 alerta; titular fora de M53 |

### 3.3 Agentes operativos (ADR-019)

Agentes com cargo, função, supervisor humano e mesmas regras e permissões de um funcionário humano de mesmo cargo (RN-13 e RN-14 de M52: `apps/api` não tem role de agente; D-9).

| Agente | Cargo | Lê | Escreve | Executa sozinho | Escala por `ApprovalRequest` | HUMAN_ONLY |
| --- | --- | --- | --- | --- | --- | --- |
| `agente-cruzamento-financeiro` | `accountant` (planejado) | pagamentos, fornecedores, conciliação, contratos (tenant) | alerta do tenant | abrir alerta; propor retenção | retenção; alteração de fornecedor | liberar retenção; sanção; denúncia |
| `agente-cruzamento-gobierno` | `admin_ph` de leitura (planejado) | assembleias, cobranças, cotas, prestação de contas (tenant) | alerta do tenant | abrir alerta | bloqueio de emissão de cobrança sem ata (RN-9) | sanção; destituição; convocatória |
| `agente-cruzamento-rh` | `supervisor` (planejado) | folha, contrato, registro de atividade (tenant; sem biometria) | alerta do tenant | abrir alerta | — | qualquer ação sobre pessoa |
| `agente-conocimiento` | `auditor` (planejado) | global (tipologias, regras, casos, agregados); tenant apenas da sessão | proposta ao global; nada publicado | consultar; propor | publicação (D-KB-1, D-KB-2) | publicar caso público; escrita no global |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietário | cota protegida de fraude | ver resultado de controle publicado | denunciar com boa-fé | publicado | assembleia | cota (D20) | PQRS/SAC |
| Admin_ph | operar sem suspeita | dupla aprovação, holds com motivo | segregação: cadastro de fornecedor ≠ pagamento | alertas do conjunto | executar com dupla aprovação | — | via consejo |
| Consejo | fiscalização antifraude | ver holds e cruzamentos agregados | declarar conflito (M34) | agregado e holds | liberar hold relevante | — | apontar controle burlado |
| Administradora | carteira sem fraude sistêmica | agregado por conjunto | não misturar dado entre conjuntos | portfólio agregado | política com consejo | assinatura (M60) | via SAC/contrato |
| Colaborador/proveedor sinalizado | devido processo | ser ouvido antes de sanção | cooperar com auditoria | próprio caso | responder | — | contestação; nenhuma sanção automática |
| Agente de monitoramento | cruzar fonte com módulo dono | alertar e propor hold | nunca debitar/sancionar sozinho | fonte atribuída | alertar humano | — | humano decide |
| Plataforma (GestiaPH) | enforcement ligado com tela e seed | — | FORCE RLS; log sem PII desnecessária | métricas de fraude | — | custo da operação | — |

## 4. Histórias e regras de negócio

### 4.1 Histórias

- **US-1.** Como `admin_ph`, quero ver cada alerta com a regra, a fonte e o módulo de origem, para decidir a resposta sem procurar os dados.
- **US-2.** Como `presidente_consejo`, quero aprovar ou rejeitar a liberação de uma retenção com dupla aprovação, para que nenhum papel libere o que criou.
- **US-3.** Como `copropietario`, quero um painel de controles com o estado dos controles do meu conjunto, para confirmar que o dinheiro comum tem vigilância.
- **US-4.** Como `revisor_fiscal`, quero exportar a trilha de decisões, para auditar sem depender da administradora.
- **US-5.** Como `agente-cruzamento-financeiro`, quero cruzar pagamento, contrato e fornecedor a cada lote, para abrir alerta antes da liberação.
- **US-6.** Como `agente-conocimiento`, quero consultar tipologias e regras globais, para explicar um alerta sem ver dados de outro tenant.
- **US-7.** Como `consejo`, quero um resumo de controles para assembleia (M10), para votar com base em dados verificados.
- **US-8.** Como membro do `consejo`, quero que o sistema avalie cada ato, caso a caso e antes de ele produzir efeito, e que os atos de risco elevado me cheguem para ciência e votação, para que o consejo autorize ou não antes do prejuízo (requisito do Julio, 2026-12-10).

### 4.2 Regras de negócio (RN-n)

Cada regra tem fonte. Regra jurídica fica `[PENDENTE-ASESOR]`. Limiar sem fonte fica `[INFERÊNCIA]`.

**Prevenção e segregação**

| ID | Regra | Fonte |
| --- | --- | --- |
| RN-1 | Cadastro de fornecedor e aprovação de pagamento são etapas de papéis distintos. Quem cria o fornecedor não aprova a OC ou o pagamento dele. | `mapa-superficies-fraude.md:214` (C-1); `pesquisa:R-05` (`:332`) |
| RN-2 | Conta de destino de pagamento deve constar no cadastro de fornecedor ou de funcionário. Caso contrário, retenção até dupla aprovação. | `pesquisa:R-01` (`:328`), `S-03` (`:232`) |
| RN-3 | Alteração de banco, assinatura ou e-mail de fornecedor bloqueia o canal novo até confirmação fora de banda por papel distinto de quem alterou. | `pesquisa:R-08` (`:335`), `S-08` (`:237`) |
| RN-4 | Beneficiário com vínculo declarado ou detectado com administrador, consejo ou funcionário: bloqueio e revisão humana. Vínculo com constructora ou administração provisória: marcação de conflito. | `pesquisa:R-06` (`:333`), `R-14` (`:341`); `S-02` (`:231`) |
| RN-5 | Pagamento sem contrato ou ordem de compra ativa: bloqueio. | `pesquisa:R-05` (`:332`), `S-01` (`:230`) |
| RN-6 | Reverso e anulação exigem motivo obrigatório e papel distinto do emissor. | `mapa:215-216` (C-2, C-3); M8 RN-3 (`M8-cartera.md:53`) |
| RN-7 | Movimento em espécie ou cheque ao portador: bloqueio. | `pesquisa:R-18` (`:345`), `S-18` (`:247`) |
| RN-8 | Alteração de perfil de autorização sem solicitação registrada: alerta. | `pesquisa:R-09` (`:336`), `S-09` (`:238`) |
| RN-9 | Cobrança ou contrato acima da alçada sem ata: bloqueio de emissão. Cobrança segue franja Ley 2300 (ADR-019 §4). | `pesquisa:R-16` (`:343`), `S-16` (`:245`); ADR-019 §4 |
| RN-10 | Aumento de cota acima do índice de referência: alerta. O índice é dado por país e ano, sem constante no código. | `pesquisa:R-17` (`:344`), `S-17` (`:246`); `[PENDENTE-ASESOR]` Q-7 |
| RN-11 | Cruzamentos sem mesma pessoa em duas etapas do mesmo fluxo (cadastro × aprovação; emissão × anulação; carga × aprovação; medição × fechamento × título; ativação × cargo × receita). | `mapa §4` regra 1 (`:240`); conflitos C-1…C-12 (`:214–225`) |
| RN-12 | Agente não aprova pagamento, OC ou ação que criou ou executou. Aprovador de `ApprovalRequest` é sempre humano. | M52 RN-15 (`M52-equipo-operativo.md:194`); ADR-019 §2 |
| RN-13 | Bloqueio preventivo por agente é retenção de proposta. A liberação, a sanção, a denúncia e a destituição são humanas. Limite de ação automática por agente: `[PENDENTE-ASESOR]` Q-10. | `pesquisa §7` (`:322–326`); M52 RN-16 (`:195`) |
| RN-14 | Kill switch por módulo e por tenant interrompe agentes de M53 sem apagar o que já foi gravado. | ADR-019 §2; `critico-consolidado.md:74` (G-AGENT-OPS) |
| RN-15 | Alerta do tenant sai só para papel distinto do alvo da regra (regra 7 do mapa: conflito declarado por quem pontuou ou aprovou). | `mapa §4` regra 7 (`:246`) |

**Trilha e transparência**

| ID | Regra | Fonte |
| --- | --- | --- |
| RN-16 | Toda alteração de regra, alerta, retenção, liberação e kill switch gera linha em `audit_log` com `prev_hash`. | `M34-compliance.md:24`; ver também `M34-compliance.md:50` |
| RN-17 | `audit_log` é append-only: `UPDATE` e `DELETE` negados pelo banco. | `M34-compliance.md:50` |
| RN-18 | Painel do proprietário mostra estado dos controles, contagem e tipologia, sem nome de fornecedor, residente, funcionário nem valor de caso. | `pesquisa §6` (`:300–311`) |
| RN-19 | Resumo para assembleia sai só com disclaimer aprovado por Legal. | `critico-consolidado.md:29` (G-LEGAL-ASM); `[PENDENTE-ASESOR]` Q-8 |

**Base compartilhada (§5A)**

| ID | Regra | Fonte |
| --- | --- | --- |
| RN-20 | Agregado publicado só com k ≥ 5 tenants distintos e n ≥ 10 transações (R-A1, R-A2). | `mapa:288–289` (5A.3); D-KB-3 |
| RN-21 | Nunca publicar min, max ou valor único de célula; usar percentil com supressão de cauda (R-A3). | `mapa:290` |
| RN-22 | Fornecedor nunca aparece em agregado por `tax_id` nem por hash de `tax_id`; usar código de categoria (R-A4). | `mapa:291` |
| RN-23 | Alerta recorrente sai só como contagem por tipologia e faixa de período, com atraso mínimo de 90 dias (R-A5; D-KB-5). | `mapa:292` |
| RN-24 | Sem consulta por tenant individual sobre agregado; limite de consultas por agente com registro em `audit_log` (R-A6). | `mapa:293` |
| RN-25 | Agente lê global e tenant da sessão; agente de cruzamento lê tenant e escreve alerta no tenant, nunca no global. | `mapa:314–322` (5A.5) |
| RN-26 | Escrita do agente no conhecimento global é proibida. Ele propõe; publicação exige revisão humana (CPO para tipologia, Legal para caso, CTO para regra e agregado). | `mapa:320` (5A.5); D-KB-1 |
| RN-27 | Caso público publicado: sem nome de pessoa acusada, empresa ou conjunto; cidade e ano só com revisão de Legal. | `pesquisa §6` (`:300–311`); D-KB-2 |
| RN-28 | Avaliação preventiva e caso a caso. Todo ato sensível (pagamento, alteração de conta bancária do fornecedor, alteração de fornecedor ou de perfil, reverso, contrato) é avaliado por M53 no pedido, antes de produzir efeito; o ato fica `pending` até a avaliação. O risco é calculado por ato (tipologia, valor, beneficiário, vínculo com RN-4, horário, histórico), sem lista fixa. Exemplo: a troca da conta bancária de um fornecedor é em si um ato suspeito e dispara a avaliação na troca (`vendor.bank_changed`), antes de qualquer pagamento. Risco acima do limiar (D-3) retém o ato e abre `ApprovalRequest` em M36 (`module_ref` M53, `BOARD_MAJORITY`, D-19). Todos os membros do consejo são notificados e registram ciência, e cada um vota `approve`, `reject` ou `abstain`. Membro com vínculo com o ato é excluído do voto e fica registrado. Sem quórum no prazo, o ato permanece retido (fail-closed). Liberação humana (RN-12) só após `governance.approval.completed.v1` com `approved`. Risco abaixo do limiar segue e fica registrado. | requisito Julio 2026-12-10; M36 RN-12 |
| RN-29 | A avaliação preventiva de RN-28 é feita por um agente de IA (`agente-avaliacao-preventiva`) como `AiRun` do M42 sobre o `LlmProvider` do M19. O agente só pode reter o ato (`payment_hold` ou bloqueio do ato) e abrir o `ApprovalRequest` do consejo. Nunca libera, nunca aprova e nunca reverte (RN-12, RN-13). Fail-closed: falha do agente, timeout, cota de IA excedida (`ai_quota_exceeded`), kill switch ativo ou resposta inválida mantêm o ato retido e o encaminham ao consejo; nada segue por ausência de resposta. Toda avaliação grava `AiRun`, `ToolCall` e a justificativa (append-only, M34). | decisão Julio 2026-12-10; M42 RN-5; ADR-019 |
| RN-30 | Reserva com lease (#286). A avaliação de RN-28 não segura advisory lock do conjunto durante a chamada à IA. Em transação curta com lock de linha do conjunto, a quota conta avaliações concluídas e em voo. Quota excedida: não grava claim e não chama a IA. Senão, grava um `fraud_assessment_claim` com `lease_until` = timeout da IA + 30 s de folga, e só então chama a IA, fora de transação e limitada pelo lease. | #286; RN-28, RN-29; §5.1 |
| RN-31 | Write-back do resultado só em transação curta com lock de linha do conjunto, e só se o claim for a última tentativa (maior `attempt`) da `Idempotency-Key` e o `lease_until` ainda não tiver vencido. Caso contrário nada é gravado (`FraudAssessmentLeaseLostError`). `fraud_assessment` segue append-only e nenhuma linha é atualizada. `fraud_assessment_claim` também é append-only. | #286; RN-29; §5.1 |
| RN-32 | Claim vivo (lease não vencido) para a mesma `Idempotency-Key` recusa segunda avaliação com `FraudAssessmentInProgressError`, mapeado para 409 `idempotencyConflict`. Resultado já gravado para a chave é reproduzido, nunca 409. | #286; §6 |

### 4.3 Regras de cruzamento (agente)

Cada cruzamento tem fonte e módulo dono. Limiares com `[INFERÊNCIA]` dependem de calibração (D-3).

| Cruzamento | Fonte (tabela ou evento) | Módulo dono | Sinal | Limiar | Ação |
| --- | --- | --- | --- | --- | --- |
| Pagamento × contrato | `payment_intents`, `purchase_orders` | M9, M24 | S-01 | qualquer caso `[INFERÊNCIA]` | retenção (R-05) |
| Beneficiário × declaração de conflito | `vendors`, `conflict_declaration` | M24, M34 | S-02 | qualquer coincidência `[INFERÊNCIA]` | retenção (R-06) |
| Conta de destino × titular | `payment_intents`, `vendors` | M9, M24 | S-03 | fora do cadastro | retenção (R-01) |
| Relatório × extrato | `journal_entry`, `payment_settlements` | M13, M35 | S-04 | > 0,5 % ou valor fixo por conta, mensal `[INFERÊNCIA]` | relatório não publicável (R-03) |
| Compra × recebimento | `purchase_orders` | M24 | S-06 | > 5 dias sem confirmação `[INFERÊNCIA]` | alerta (R-05) |
| Alteração de fornecedor | log de `vendors` | M24 | S-08 | qualquer alteração | retenção de canal (R-08) |
| Perfil de autorização | log de perfil | M2 | S-09 | qualquer alteração sem solicitação | alerta (R-09) |
| Prêmio × apólice | `policies`, `payment_intents` | M26 | S-10 | diferença > 0 | alerta (R-10) |
| Apólice verificável | `policies` | M26 | S-11 | falha | solicitar certificado (R-11) |
| Folha × contrato × atividade | `staff_members`, `staff_assignments`, folha | M52, M39 | S-12 | 1 mês sem atividade `[INFERÊNCIA]` | alerta (R-12) |
| Encargo × folha | guia × folha | M13 | S-13 | qualquer diferença | alerta; Jurídico `[PENDENTE-ASESOR]` (R-13) |
| Relatório de transição | `migration_admin_request` | M31 | S-15 | 30 dias `[INFERÊNCIA]` | alerta (R-15) |
| Cota × índice | `billing_charges`, índice por país | M8 | S-17 | acima do índice | alerta (R-17) |
| Movimento em espécie | `fund_movements` | M45 | S-18 | qualquer caso | retenção (R-18) |
| Relatório atrasado | `accountability_period` | M32 | S-19 | > 90 dias `[INFERÊNCIA]` | alerta (R-19) |
| Assinante de ato | `ApprovalRecord` (M36) | M36 | S-20 | qualquer caso | bloqueio do ato (R-20) |
| Fatura cedida | `vendors`, `payment_intents` | M24 | S-21 | qualquer caso | retenção até confirmação (R-21) |
| Despesa × arrecadação | `billing_charges`, `journal_entry` | M8, M13 | S-22 | > 100 % do orçamento `[INFERÊNCIA]` | alerta, sem bloqueio |
| Pagamento sem `Idempotency-Key` | `payment_intents`, `payment_webhook_events` | M9 | regra 3 do mapa | divergência de valor | alerta (`mapa:242`) |
| Comissão sem destinatário | `insurance_commissions` | M26 | regra 4 do mapa | qualquer | alerta (C-13) |
| Staff ou fornecedor duplicado entre conjuntos | `staff_members`, `vendors` | M52, M24 | regra 5 do mapa | qualquer | alerta (`mapa:244`) |
| Licença, apólice ou competência vencida | `management_company_license`, `policies` | M28, M52 | regra 6 do mapa | qualquer | alerta |

Fonte: `mapa-superficies-fraude.md:234–246` (§4), tabela de sinais `pesquisa:230–251` (§4).

### 4.4 Mandato, trilha e kill switch do agente

- Cada agente tem mandato escrito: função, cargo, módulos, tabelas que lê e escreve e ações permitidas. Mandato sem texto aprovado não opera (G-AGENT-OPS).
- Cada execução gera `AiRun` e cada chamada de ferramenta gera `ToolCall` (M42; G-AGENT-OS, `critico-consolidado.md:36`). Ambos planejados, sem código.
- Limite de ação: o agente pode abrir alerta, propor retenção e preparar `ApprovalRequest`. Não pode liberar retenção, reverter pagamento, alterar fornecedor, aprovar a própria ação ou escrever no global (RN-12, RN-13, RN-26).
- Kill switch: por módulo (`fraud_control`) e por tenant (`coproperty_id`). Acionado por `director` ou presidente do consejo com `ApprovalRequest` (AP). Efeito: o agente para de criar `AiRun`; retenções em curso ficam sob decisão humana.
- Degradação: se o agente falha ou fica fora de mandato, a tarefa vai à fila humana (M52 RN-21). Nenhum controle depende só do agente: prevenção (dupla aprovação) funciona sem ele.

### 4.5 Tipologias → regras e checklists

Fonte: `pesquisa §2` (T1–T12, `:83–193`) e `pesquisa §7` (R-01…R-21, `:322–348`). Casos públicos citados sem nome (`pesquisa §2.0`, `:56` e `:61`).

| Tipologia | Descrição de controle (prevenção e detecção) | Regras | Checklist | Caso público |
| --- | --- | --- | --- | --- |
| T1 Desvio de cotas e receitas para conta pessoal ou de terceiros | Conta de destino fora do cadastro bloqueada | RN-2 | Conta de destino × cadastro; dupla aprovação | CO-01 (Fiscalía, 18-04-2013; condenação) |
| T2 Extratos, saldos e relatórios falsificados | Extrato só pelo canal do banco; diferença com tolerância | R-03, R-04 | Extrato de origem direta; conciliação por papel distinto | CO-06 (Caracol Radio, 01-12-2025; presunto) |
| T3 Pagamento a fornecedor fictício, vinculado ou sem contrato | Pagamento sem OC ativa bloqueado; vínculo declarado | RN-4, RN-5 | Contrato × OC × recebimento | CO-06 |
| T4 Alteração de perfis bancários, assinaturas e canais | Canal novo bloqueado até confirmação fora de banda | RN-3 | Confirmação por telefone de cadastro anterior | `[INFERÊNCIA]` (sem caso verificado) |
| T5 Apólices e recibos adulterados ou não verificados | Prêmio × apólice; verificação na seguradora | R-10, R-11 | Certificado da seguradora | `[INFERÊNCIA]` |
| T6 Folha fantasma ou de familiares; encargos não pagos | Folha × contrato × atividade; encargo × folha | R-12, R-13 | Conferência por supervisor | `[INFERÊNCIA]` |
| T7 Captura do conselho, da intervenção ou da administração provisória | Vínculo com constructora ou administração provisória | R-14 | Declaração de conflito atualizada | CO-07 não usado (ver §2.0 da pesquisa) |
| T8 Aumento de cotas e cobranças extraordinárias sem assembleia | Cobrança sem ata bloqueada; cota acima do índice | R-16, R-17 | Ata × cobrança; índice por país | CO-02…CO-05, não verificados e alegados (pesquisa §2.0, `:57–60`) |
| T9 Efetivo, cheques e movimentos sem rastro | Movimento em espécie bloqueado | R-18 | Relação de cheques × extrato | CO-01 |
| T10 Ausência de prestação de contas e de assembleia | Relatório atrasado; mandato vencido | R-19 | Calendário de prestação | PJ-06 (CDMX, agregado) |
| T11 Administração por quem não está registrado | Assinante sem vínculo ativo | R-20 | Registro de administrador | `[PENDENTE-ASESOR]` Q-8 (Argentina) |
| T12 Factoring, cessão de crédito e pagamento duplicado | Fatura cedida ou beneficiário diferente bloqueado | R-21 | Confirmação do beneficiário | `[INFERÊNCIA]` |

Casos públicos usados (sem nome, `pesquisa §9`): CO-01 em `fiscalia.gov.co` (`pesquisa:378`); CO-06 em `caracol.com.co` (`pesquisa:380`). Não usar CO-08 e CO-09 como base (`pesquisa §9`, `:384–385`; `pesquisa §Anexo`, `:420`). A tipologia T7 deve citar apenas o padrão, não CO-07 (sem achado de fraude; `pesquisa §2.0`).

### 4.6 Transparência e resumo para assembleia

- Painel do proprietário: estado de cada controle (ativo, pendente, bloqueado), contagem de alertas por tipologia e faixa de período, data da última revisão humana. Sem nome, sem valor de caso (RN-18).
- Trilha exportável por `revisor_fiscal` e `consejo` (`audit_log` filtrado, RN-16).
- Resumo para assembleia (M10): texto gerado por regra fixa, com disclaimer aprovado por Legal (RN-19). Não apresenta alerta como fato provado.

## 5. Modelo de dados

Só nomes planejados; nenhum existe no código (seção 9). Chave de tenant: `coproperty_id` (conjunto) ou `management_company_id`. Campos de jurisdição em toda entidade que carrega regra ou limiar (`country_code`, ISO 3166-1 alpha-2).

### 5.1 Tenant (escopo `coproperty_id`)

| Tabela | Coluna | Tipo | Nulo | PII | Observação |
| --- | --- | --- | --- | --- | --- |
| `fraud_control_rule` | `id` | uuid | não | não | chave |
|  | `coproperty_id` | uuid | não | não | RLS (ADR-001) |
|  | `country_code` | char(2) | não | não | regra por país |
|  | `typology_code` | text | não | não | T1–T12 |
|  | `signal_code` | text | não | não | S-01…S-22 |
|  | `threshold_amount_minor` | bigint | sim | não | valor monetário em centavos COP (`amount_minor`); **[PENDENTE CEO]** (D-21) |
|  | `threshold_bps` | integer | sim | não | limiar percentual em basis points inteiros (padrão de M75 RN-5); **[PENDENTE CEO]** (D-21); `[PENDENTE-ASESOR]`/D-3 |
|  | `action` | text | não | não | `alert`, `hold`, `block_emission` |
|  | `status` | text | não | não | `draft`, `approved`, `retired` |
|  | `approved_by` | uuid | sim | não | distinto de `created_by` (RN-11) |
|  | unicidade | | | | `(coproperty_id, signal_code, country_code)` quando ativa |
| `fraud_alert` | `id` | uuid | não | não | chave |
|  | `coproperty_id` | uuid | não | não | RLS |
|  | `country_code` | char(2) | não | não | |
|  | `rule_id` | uuid | não | não | FK `fraud_control_rule` |
|  | `source_module` | text | não | não | ex.: `M9`, `M24` |
|  | `source_ref` | text | não | não | id da origem (sem PII) |
|  | `severity` | text | não | não | `low`, `medium`, `high` |
|  | `target_role` | text | não | não | papel distinto do alvo (RN-15) |
|  | `status` | text | não | não | `open`, `in_review`, `closed` |
|  | `opened_by` | text | não | não | `agent_id` ou `staff_id` |
|  | `opened_at` | timestamptz | não | não | `America/Bogota` na apresentação |
|  | `created_at` | timestamptz | não | não | |
|  | unicidade | | | | `(coproperty_id, rule_id, source_ref)` |
| `payment_hold` | `id` | uuid | não | não | |
|  | `coproperty_id` | uuid | não | não | RLS |
|  | `payment_intent_id` | uuid | não | não | FK M9 |
|  | `reason_code` | text | não | não | regra aplicada |
|  | `proposed_by` | text | não | não | agente ou humano |
|  | `status` | text | não | não | `held`, `released`, `rejected` |
|  | `approval_request_id` | uuid | sim | não | M36 (AP) |
|  | `idempotency_key` | text | não | não | em escrita financeira; header `Idempotency-Key` (§6) |
|  | unicidade | | | | `(coproperty_id, idempotency_key)`; mesmo padrão de `fraud_assessment_idempotency_unique` (`apps/api/src/db/schema.ts:2072`) |
| `kill_switch` | `id` | uuid | não | não | |
|  | `coproperty_id` | uuid | sim | não | nulo = plataforma (`platform_operator` sem acesso a dado) |
|  | `module_code` | text | não | não | `fraud_control` |
|  | `state` | text | não | não | `on`, `off` |
|  | `changed_by` | uuid | não | não | humano (AP) |
| `vendor_bank_change_request` | `id` | uuid | não | não | |
|  | `coproperty_id` | uuid | não | não | RLS |
|  | `vendor_id` | uuid | não | não | FK M24 |
|  | `old_account_ref` | text | sim | sim | mascarado (últimos 4); PII |
|  | `new_account_ref` | text | não | sim | mascarado; PII |
|  | `confirmed_out_of_band` | boolean | não | não | RN-3 |
|  | `confirmed_by` | uuid | sim | não | distinto de `requested_by` |
| `owner_panel_snapshot` | `id` | uuid | não | não | |
|  | `coproperty_id` | uuid | não | não | RLS |
|  | `period` | date | não | não | |
|  | `payload` | jsonb | não | não | agregado sem PII (RN-18) |
| `fraud_assessment_claim` | `id` | uuid | não | não | chave |
|  | `coproperty_id` | uuid | não | não | RLS; FK `coproperties` com `ON DELETE restrict` |
|  | `country_code` | char(2) | não | não | ISO 3166-1 alpha-2 |
|  | `idempotency_key` | text | não | não | header `Idempotency-Key` (§6) |
|  | `attempt` | integer | não | não | maior que zero; sobe a cada nova tentativa da mesma chave |
|  | `actor_user_id` | text | não | não | quem reservou a avaliação |
|  | `request_hash` | char(64) | não | não | sha-256 hex do pedido |
|  | `lease_until` | timestamptz | não | não | timeout da IA + 30 s de folga (RN-30) |
|  | `created_at` | timestamptz | não | não | |
|  | unicidade | | | | `(coproperty_id, idempotency_key, attempt)`; sem UPDATE nem DELETE (RN-31) |

Índices: `fraud_alert (coproperty_id, status, opened_at)`; `payment_hold (coproperty_id, status)`; `vendor_bank_change_request (coproperty_id, vendor_id)`; `fraud_assessment_claim (coproperty_id, lease_until)`.

Segurança de `fraud_assessment_claim`: RLS ENABLE + FORCE; policy `TO gestiaph_app` isolada por `coproperty_id` (nunca `TO public`); `GRANT SELECT, INSERT` a `gestiaph_app`, sem UPDATE nem DELETE; trigger append-only nega UPDATE e DELETE pelo banco (RN-31). Migração fora desta PR: slot a reservar após M53 pronto (§15, M53-13).

### 5.2 Global (escopo sem tenant; sem `coproperty_id` nem FK para tenant; §5A.4)

| Tabela | Coluna | Tipo | Nulo | PII | Observação |
| --- | --- | --- | --- | --- | --- |
| `fraud_typology` | `code` | text | não | não | `T1`…`T12` |
|  | `title_es_co` | text | não | não | texto de UI (es-CO) |
|  | `description` | text | não | não | |
|  | `country_code` | char(2) | não | não | aplicação |
|  | `reviewed_by_role` | text | não | não | `cpo` |
| `fraud_public_case` | `case_code` | text | não | não | `CO-01` etc. (sem nome) |
|  | `country_code` | char(2) | não | não | |
|  | `year` | int | não | não | |
|  | `source_kind` | text | não | não | `condena`, `presunto` |
|  | `source_ref` | text | não | não | URL sem nome no caminho |
|  | `reviewed_by_role` | text | não | não | `legal` (D-KB-2) |
| `fraud_aggregate_cell` | `typology_code` | text | não | não | |
|  | `country_code` | char(2) | não | não | |
|  | `period` | date | não | não | faixa mínima com atraso 90 dias (RN-23) |
|  | `tenant_count` | int | não | não | k ≥ 5 (RN-20) |
|  | `n_count` | int | não | não | n ≥ 10 (RN-20) |
|  | `value_percentile_amount_minor` | bigint | sim | não | percentil de valor em centavos COP; sem min, max ou valor único (RN-21); **[PENDENTE CEO]** (D-21) |
|  | `supressed` | boolean | não | não | |
|  | sem `tax_id`, sem `coproperty_id` | | | | RN-22 |

### 5.3 Estado real no repo

Só a fatia núcleo existe, com nomes diferentes dos de §5.1: `fraud_assessment`, `fraud_hold`, `fraud_audit_event` e `fraud_council_consumption` (`apps/api/src/db/schema.ts:2046–2177`). `fraud_alert`, `payment_hold`, `kill_switch`, `vendor_bank_change_request`, `owner_panel_snapshot` e as tabelas de §5.2 não existem; a retenção de pagamento virá como `fraud_hold` (N-10). A fatia usa `amount_minor` (bigint, centavos COP) em `apps/api/src/modules/fraud/rules.ts` e `schema.ts`, conforme D-21 (#294: a coluna `amount_cop` foi renomeada e convertida ×100). Ver seção 9.

## 6. API

Todas as rotas: `/v1/fraud/...`. Escritas: `Idempotency-Key` obrigatória (decisão financeira ou de pagamento). Erros: `403 human_only_action` (agente em HUMAN_ONLY), `403 forbidden_role`, `409 dual_approval_required`, `409 kill_switch_active`, `422 threshold_not_configured` (limiar sem D-3).

| Método | Caminho | Papel | Corpo | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/fraud/alerts` | ver alerta do tenant (§3.1) | filtros `status`, `typology_code`, `from`, `to` | 200 lista paginada | 403 |
| GET | `/v1/fraud/alerts/:id` | ver alerta | — | 200 alerta + regra + fonte | 403; 404 (outro tenant) |
| POST | `/v1/fraud/alerts/:id/close` | fechar (papel distinto do alvo; RN-15) | `reason` obrigatório | 200 | 400 sem motivo; 403 mesmo papel |
| POST | `/v1/fraud/holds` | agente ou humano propõe retenção | `payment_intent_id`, `reason_code` | 201 `payment_hold` `held` | 409 duplicado; 403 agente sem mandato |
| POST | `/v1/fraud/holds/:id/release` | liberar (AP; humano) | `approval_request_id` | 200 `released` | 403 `human_only_action` para agente; 409 `dual_approval_required` |
| POST | `/v1/fraud/kill-switch` | acionar ou reabrir (AP) | `module_code`, `state`, `approval_request_id` | 200 | 409 `kill_switch_active` |
| POST | `/v1/fraud/vendor-bank-changes/:id/confirm` | confirmar fora de banda (papel distinto de `requested_by`) | `method`, `confirmed_by` | 200 | 403 mesmo papel; 409 sem confirmação |
| GET | `/v1/fraud/owner-panel` | `copropietario`, consejo (§3.1) | — | 200 `owner_panel_snapshot` | 403 |
| GET | `/v1/fraud/knowledge/typologies` | leitura global | `country_code` | 200 tipologias | 403 |
| POST | `/v1/fraud/knowledge/proposals` | propor conteúdo global (agente ou humano) | tipo, conteúdo | 202 `pending_review` | 403 escrita direta no global (RN-26) |
| GET | `/v1/fraud/aggregates` | leitura de agregado (R-A6) | `typology_code`, `country_code`, `period` | 200 célula ou `suppressed` | 429 limite de consultas por agente |

## 7. Eventos

Entrega por outbox (`FOR UPDATE SKIP LOCKED`, lote ≤ 100, `Nats-Msg-Id = event_id`; ADR-020, Decisão, itens 1 e 3).

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
| --- | --- | --- | --- | --- |
| `fraud.alert.opened.v1` | M53 | M36 (abre votação do consejo, RN-28), painel (M14), M34 (trilha) | `event_id`, `coproperty_id`, `alert_id`, `subject_type`, `subject_id`, `hold_id`, `typology_code`, `severity`, `risk_score`, `reasons` (lista de `code` e `summary` legível, sem PII) | outbox |
| `fraud.hold.applied.v1` | M53 | M9 (bloqueio de liberação), M34 | `event_id`, `coproperty_id`, `payment_intent_id`, `reason_code` | outbox |
| `fraud.hold.released.v1` | M53 | M9, M34 | `event_id`, `coproperty_id`, `payment_intent_id`, `approval_request_id` | outbox |
| `fraud.kill_switch.changed.v1` | M53 | M42 (agente), M34 | `event_id`, `module_code`, `state`, `coproperty_id` ou `null` | outbox |
| `fraud.aggregate.published.v1` | job de agregação (§5A.3) | leitura global | `event_id`, `typology_code`, `country_code`, `period` | outbox |
| `fraud.knowledge.proposed.v1` | M53 | revisão CPO/Legal/CTO | `event_id`, `proposal_id`, `kind` | outbox |

Consumidores de M53: `payment.settled` (M9, D-9 `[DECIDIDO-CEO 2026-12-10, revogável]`; sustituye al nombre anterior `payment.intent.approved`); `vendor.bank_changed` (M24); `staff.agent_suspended.v1` (M52, RN-19 de M52 aciona kill switch); `policy.*` (M26); `accountability.period.published` (M32); `fund.movement.recorded` (M45).

## 8. Requisitos não funcionais

- **Fuso:** `America/Bogota` para horário e datas em tela; `country_code` para os demais países.
- **Idioma de UI:** es-CO. Termo de UI "administradora". Textos de alerta sem garantia de fraude ("posible", "presunto").
- **Retenção:** `audit_log` e `fraud_alert` pelo prazo de M34 (`retention_policy` planejado, `M34-compliance.md:31`). Prazo por tipo de registro: `[PENDENTE-ASESOR]` Q-2 e D-KB-8 (agregados e casos).
- **Auditoria:** toda escrita (RN-16) gera linha em `audit_log`. `audit_log` append-only (RN-17).
- **RLS:** toda tabela de tenant com RLS por `coproperty_id` da sessão (ADR-001). Teste de fuga cruzada em CI (G-TENANT; `.github/workflows/ci.yml:198`, job `tenant-rls`).
- **PII:** campos marcados PII ficam mascarados em log e dashboard (G-OBS-DASHBOARD, `critico-consolidado.md:54`).
- **Desempenho:** cruzamento por lote diário; alerta crítico em até 1 ciclo do lote `[INFERÊNCIA]`. Consulta de agregado com cache por `(typology_code, country_code, period)`.
- **Limites de taxa:** `GET /v1/fraud/aggregates` com limite por agente (R-A6); valor `[PENDENTE-ASESOR]`/D-KB-4.
- **Segredos:** nenhum segredo nem credencial de banco em alerta ou log.

## Jurisdição (multi-país)

Jurisdição aplicável: `CO`.

**Específico da Colômbia (não reaproveitável):**

- Ley 675/2001 (propriedade horizontal), Ley 1581/2012 (dados pessoais), Ley 2300/2023 (franja de cobrança, ADR-019 §4), DIAN e FE, `America/Bogota`, COP. Todos `[PENDENTE-ASESOR]` quando aplicam a regra.
- Casos CO-01 e CO-06 (seção 4.5) e a tabela `fraud_public_case` com `country_code = CO`.

**Reaproveitável em outros países (D-J1; Brasil fora do sistema, D-O1):**

- Modelo de regras, sinais, tipologias, alertas, bloqueio, kill switch e painel.
- Chave `country_code` e `jurisdiction_rule`/`country_pack` (ADR-017) para limiares, índices e prazos.
- Casos Chile (CL-01…CL-12), Argentina e México ficam como casos de base global com `country_code` e revisão de Legal (Q-8, Q-9 da pesquisa). Peru, Equador, Panamá e Costa Rica: nenhum caso público encontrado (`pesquisa §8`, `:366`). Sanções chilenas (Lei 21.442) só como referência (`pesquisa §5.2`); não entram em regra de produto sem parecer.

## 9. Estado real no repo

Evidência `parcial`: a fatia núcleo de M53 existe (§16; conferida em `git show 4cbd13f6`, PR #494). Os controles de §4 e §5.1 fora dela não existem. Testes não executados nesta revisão (só leitura).

| Item | Evidência | Estado |
| --- | --- | --- |
| RLS base | `apps/api/src/tenant/rls.ts:11-46` (mapa §5A.4) | `parcial` (base; tabelas de domínio com RLS em migração própria) |
| Migração de RLS de domínio | `apps/api/db/migrations/0098_m16_m53.sql` (M16 e M53 juntos; N-11) | `parcial` (FORCE RLS nas tabelas `fraud_*`; tabelas de §5.1 fora da fatia não existem) |
| Papéis | `apps/api/src/auth/roles.ts:6-20` | `real` (sem role de agente; sem `purchasing`, `auditor`) |
| Tabelas de domínio | `apps/api/src/db/schema.ts:2046–2177` (`fraud_assessment`, `fraud_hold`, `fraud_audit_event`, `fraud_council_consumption`); `access_audit_log` em `:819`; sem `audit_log` com `prev_hash` | `parcial` (fatia núcleo; RN-16 e RN-17 com `audit_log` dependem de M34) |
| Rotas e regras da fatia | `apps/api/src/modules/fraud/` (`rules.ts`, `decision.ts`, `service.ts`, `handlers.ts`, `council-port.ts`, `ai-port.ts`); `POST /v1/fraud/assessments` em `apps/api/src/app.ts` | `parcial` (sem kill switch, alertas, painel, agregados nem cruzamentos) |
| Aprovação | `apps/api/src/modules/governance/store.ts:11` (tipo `ApprovalRecord`, M36); integração de M53 com M36 pendente (§16) | `parcial` (tipo existe; consumo por M53 via porta) |
| Gate de agente | registro canônico: G-AGENT-OPS | `abierto` |
| Trilha de agente | registro canônico: G-AGENT-OS | `abierto` |
| CI de fuga de tenant | `.github/workflows/ci.yml:198` (job `tenant-rls`); `apps/api/src/tenant/cross-tenant-rls.test.ts` (inclui `fraud_*`) | `parcial` (job existe; cobertura completa de M53 não confirmada) |

## 10. Testes

Cada teste falha com defeito plausível de consumidor (isolamento de tenant, idempotência, permissão, valor monetário, limite legal).

- **T-1 (RN-1, RN-11):** quem cria fornecedor tenta aprovar a OC dele → 403; defeito: auto-aprovação.
- **T-2 (RN-2):** pagamento com conta fora do cadastro → `payment_hold` `held`; defeito: pagamento liberado.
- **T-3 (RN-3):** após alteração de banco, o pagamento usa o canal antigo até confirmação fora de banda; defeito: pagamento ao novo banco sem confirmação.
- **T-4 (RN-6):** reverso sem motivo → 400; reverso pelo emissor → 403; defeito: anulação sem trilha.
- **T-5 (RN-12, RN-13):** agente tenta liberar retenção que propôs → 403 `human_only_action`; defeito: agente aprova o que criou.
- **T-6 (RN-14):** kill switch de um tenant interrompe o agente desse tenant e não afeta os outros tenants; defeito: parada global ou sem parada.
- **T-7 (RN-20, RN-21):** agregado com 4 tenants não é publicado; célula com min ou max não é publicada; defeito: reidentificação de tenant.
- **T-8 (RN-22):** agregado não contém `tax_id` nem hash; defeito: NIT reversível.
- **T-9 (RN-16, RN-17):** `UPDATE` e `DELETE` em `audit_log` negados pelo banco; defeito: trilha alterada.
- **T-10 (RN-18):** painel do proprietário não contém nome de fornecedor, residente, funcionário nem valor de caso; defeito: exposição de PII.
- **T-17 (RN-28):** troca da conta bancária de um fornecedor deixa o pagamento seguinte `pending` e abre votação do consejo; todos os membros são notificados, membro vinculado não vota, sem quórum o ato segue retido; ato de risco baixo segue e fica registrado; defeito: pagamento feito antes da avaliação, ato liberado sem `governance.approval.completed.v1` ou membro sem notificação.
- **T-18 (RN-29):** agente indisponível, em timeout ou sem cota mantém o ato retido e o envia ao consejo; agente tentando liberar ou aprovar recebe 403 `human_only_action`; defeito: ato liberado por falha do agente ou agente que libera.
- **T-11 (RN-9):** cobrança extraordinária sem ata → bloqueio de emissão; defeito: cobrança sem base.
- **T-12 (RN-25):** agente de cruzamento do tenant A não lê dados do tenant B (RLS); defeito: vazamento cruzado.
- **T-13 (RN-15):** alerta é roteado a papel distinto do alvo; defeito: alerta visível a quem gerou o fato.
- **T-14 (RN-7):** saque em espécie bloqueado; defeito: movimento em espécie sem bloqueio.
- **T-15 (RN-26):** agente tenta escrever em `fraud_typology` (global) → 403; defeito: conteúdo global sem revisão.
- **T-16 (RN-23, RN-24):** consulta repetida de agregado por agente acima do limite → 429; defeito: reconstrução de tenant por diferença de consultas.
- **T-19 (RN-30):** duas avaliações concorrentes no mesmo conjunto com uma vaga de quota: uma recebe claim e chama a IA; a outra é recusada sem claim e sem chamada à IA.
  Defeito: quota estourada por concorrência, ou IA chamada sem claim.
- **T-20 (RN-31):** claim com lease vencido seguido de nova tentativa de maior `attempt`; o write-back da tentativa antiga não grava nada e nenhuma linha de `fraud_assessment` ou `fraud_assessment_claim` é atualizada.
  Defeito: resultado de tentativa superada sobrescreve a vigente, ou UPDATE em linha append-only.
- **T-21 (RN-32):** segunda chamada com a mesma `Idempotency-Key` enquanto a primeira está na IA → 409 `idempotencyConflict`; depois de gravado o resultado, a mesma chave o devolve sem 409.
  Defeito: avaliação duplicada, ou 409 para chave já concluída.

## 11. Debate e decisões

### 11.1 Debate por papel

Debate de simulação com a equipe completa. Cada papel registra posição, risco e condição. `[INFERÊNCIA]` quando não há fonte no repo. Não é aprovação; divergências viram D-n (seção 11.2).

| Papel | Posição sobre M53 | Risco | Condição |
| --- | --- | --- | --- |
| CEO | Decide D-1 (catálogo: M53 listado em `:71`, sem épica) e D-8. Aceita agentes de cruzamento apenas com `ApprovalRequest` e kill switch. | Alto | G-AGENT-OPS fechado antes de qualquer agente |
| CTO | RLS por `coproperty_id` com teste de fuga; base global em schema separado e job de agregação com papel sem tabela bruta (D-KB-6). | Alto | G-TENANT cumprido na etapa 1/E0.2; não comprova isolamento de tabelas M53 nem conclui módulo. B' segue como gate de go-live |
| SD | Alertas como eventos em outbox; consumidores idempotentes por `event_id`; M53 não lê diretamente tabelas de M9 ou M24. | Médio | Contrato de evento antes de cruzamento |
| SA | Escrita única de alerta no tenant (M53); demais módulos publicam eventos. Sem escrita direta de outro contexto. | Médio | Contratos de evento de M9, M24, M26, M32, M45 |
| DP | Retenção de pagamento e alerta sem PII; agregado com k e n; teste de re-identificação por diferença de consultas (T-16). | Alto | D-KB-3, D-KB-4 |
| CPO | Painel do proprietário sem nome e sem valor de caso; tipologias revisadas por CPO antes de publicar (D-KB-2). | Médio | RN-18 e RN-27 |
| CFO | Limiares de cruzamento com CFO (D-3); retenção de pagamento sem liberação automática. | Alto | D-3 e Q-5 |
| COO | Painel e alerta sem sobrecarga da administradora: fila única por tipologia; SLA de resposta `[PENDENTE-ASESOR]`. | Médio | D-n de SLA |
| CMO | Sem uso comercial de caso público; sem promessa de "conjunto livre de fraude". | Alto | Copy revisada por Legal; G-MARKETPLACE (`critico-consolidado.md:67`) |
| CHRO | Cruzamento de folha só com dados de contrato e atividade; sem biometria nem geolocalização (G-DPA-BIO-STAFF, G-DPA-GEO). | Alto | Sem dado de presença no cruzamento de M53 |
| CCO | Sem impacto comercial direto; parceiros (M30) entram no cruzamento só com G-MARKETPLACE. | Baixo | G-MARKETPLACE |
| CCS | Alerta ao residente sem nome de fornecedor ou conta; atendimento humano para dúvida (ADR-019 §3). | Médio | RN-18; handoff (M52 RN-21) |
| CSO | Acesso de agente com escopo mínimo; console de suporte não lê alerta sem sessão auditada (G-PLATFORM-ADMIN). Sem superusuário. | Alto | G-PLATFORM-ADMIN fechado |
| Legal | Sem parecer. Caso público, Ley 1581 sobre agregado, Ley 675 de responsabilidade e Ley 2300 de franja: `[PENDENTE-ASESOR]`. | Alto | Q-1…Q-10 e Q-KB-1…Q-KB-3 respondidas |
| Crítico | Base compartilhada cria risco de difamação e de reidentificação; agente com bloqueio sem limite vira falha de operação. Não entrar em produção sem G-AGENT-OPS, B' e Legal; G-TENANT cumprido na etapa 1/E0.2 não substitui o gate B'. | Alto | C-1…C-8 (seção 11.4) |

### 11.2 Decisões D-n

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | M53 entra no catálogo e recebe épica. Consta em `catalogo-modulos.md:71` como provisório; falta o ID de épica. | `catalogo-modulos.md:71` | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): M53 entra no catálogo como transversal, P2, dependente de G-AGENT-OPS; a entrada já existe (`:71`), falta a épica |
| D-2 | Limite de ação do agente: retenção preventiva sem liberação automática; liberação só por `ApprovalRequest` humano. | RN-13; pesquisa §7 nota; Q-10 | pendente CEO + CFO |
| D-3 | Limiares de cruzamento (S-04, S-06, S-12, S-19, S-22) calibrados com CFO e Legal. | pesquisa §4 (`[INFERENCIA]`); ADR-019 consequência | pendente CFO + asesor |
| D-4 | Escrita do agente no conhecimento global proibida; publicação com revisão humana. | `mapa:320`; D-KB-1 | pendente CEO + CTO |
| D-5 | Titular da conta de recebimento (NIT da copropiedad × conta da administradora). | C-4 (`mapa:217`); M9 | pendente CEO + CFO |
| D-6 | Papel que valida anulação e reverso de pagamento (diferente do emissor). | C-2, C-3 (`mapa:215–216`) | pendente CFO |
| D-7 | Conteúdo do painel do proprietário e periodicidade. | RN-18 | parcial: CPO decidiu conteúdo e periodicidade ([DC-5](../../archive/2026-12/programa/decisoes-cpo-2026-12-09.md)); disclaimer `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`, texto sujeito a validação humana ([resolução](../../archive/2026-12/programa/resolucoes-juridicas-traspaso-espacios-personal-2026-12-10.md#antifraude-m53)) |
| D-8 | Resumo para assembleia: obrigatoriedade e disclaimer. | G-LEGAL-ASM (`critico-consolidado.md:29`) | `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`: sem dever legal encontrado ([resolução](../../archive/2026-12/programa/resolucoes-juridicas-traspaso-espacios-personal-2026-12-10.md#antifraude-m53)) |
| D-9 | Role de agente em `roles.ts` (cargo sem superusuário). | M52 D-17 (`M52-equipo-operativo.md`); M52 RN-14 | pendente CTO + CEO |
| D-10 | Fonte de verificação de fornecedor (registro, DIAN) para `vendor`. Nenhuma fonte verificada no repo. | `mapa §5` (`:248–255`) | pendente CTO + CFO |
| D-11 | Detecção biométrica e de geolocalização de residentes ou colaboradores: fora de M53 até G-DPA-BIO e G-DPA-GEO. | seção 1; G-DPA-BIO; G-DPA-GEO | `pendente CEO` + DP |
| D-12 | Sanção, denúncia, destituição e rescisão: decisão humana, fora de agente. | seção 1; ADR-019 §3; pesquisa §7 | `pendente CEO` + asesor |
| D-13 | Parecer jurídico e enquadramento penal: fora de M53; ficam como `[PENDENTE-ASESOR]` (Q-n). | seção 12 | `pendente asesor` |
| D-14 | Execução de pagamento e de conciliação: pertence a M9 e M35; M53 só lê e propõe bloqueio. | seção 1 | `pendente CEO` + CFO |
| D-15 | Operação no Brasil: fora do sistema (D-O1). | seção 1; D-O1 | `aceita` |
| D-16 | Pontuação individual de risco de pessoa (score por pessoa) sem decisão de CEO. | pesquisa §6-7 | `pendente CEO` + CSO + Legal |
| D-17 | Conteúdo de marketing sobre fraude. | seção 14 | `pendente CEO` + CMO |
| D-18 | Caso público com nome de pessoa acusada, empresa ou conjunto: não entra em nenhuma base. | pesquisa §6 | `pendente CEO` + Legal |
| D-19 | Avaliação preventiva caso a caso: o ato sensível é avaliado antes do efeito, e risco acima do limiar abre votação do consejo no M36, com todos notificados, ciência obrigatória, `BOARD_MAJORITY`, vínculo exclui o votante, sem quórum o ato fica retido. O quórum e o percentual seguem a regra do consejo (reglamento), configurável em `quorum_rule`. Alternativa: `BOARD_ALL`. | requisito Julio 2026-12-10; M36 RN-1 e D-4 | `[DECIDIDO-CEO 2026-12-11, revogável]` `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` |
| D-20 | A avaliação preventiva é feita por agente de IA (`AiRun` do M42 sobre o `LlmProvider` do M19): só retém, nunca libera, fail-closed (RN-29). Limiar determinístico de D-3 continua como piso: o agente pode elevar o risco, não reduzi-lo abaixo do limiar. | decisão Julio 2026-12-10; RN-29 | `[DECIDIDO-CEO 2026-12-11, revogável]`; depende de G-AGENT-OPS e G-IA |
| D-21 | Dinheiro em `amount_minor` bigint (centavos COP), com `currency`, em limiares e agregados desta spec (§5.1 e §5.2). A fatia núcleo já usa `amount_minor` desde #294 (`rules.ts`, `schema.ts`). Esta spec não referencia decisão anterior sobre o tema; o padrão já aparece em M22 (`:93`) e M43 (D-9, registrado como `[DECIDIDO-CEO 2026-12-10, revogável]`). | padrão do projeto (M22, M43, M75 RN-5) | `[DECIDIDO-CEO 2026-12-10]` para a unidade; limiares seguem `pendente` |
| D-KB-1…D-KB-10 | Base compartilhada (ver `mapa §5A.6`). | `mapa:325–338` | pendente (ver mapa) |

### 11.3 Conflitos de fonte

| ID | Conflito | Fonte | Ação |
| --- | --- | --- | --- |
| CF-1 | `critico-consolidado.md` conserva estados históricos `en progreso`/`abierto` anteriores à decisão de 2026-12-11. ADR-036 fecha G-TENANT na etapa 1/E0.2; isso não é GO de produção, e B' segue como gate de go-live. A ata E0.2 de 08/12 não reabre o item. | `critico-consolidado.md`; ADR-036; ata E0.2 | Divergência histórica; manter os estados e suas datas, sem reabrir G-TENANT |
| CF-2 | G-FISC e G-PAY `en progreso` e `abierto` no mesmo documento (`:31`, `:86`; `:32`, `:87`). | `critico-consolidado.md` | Resolvido pelo registro canônico: G-FISC e G-PAY `en progreso` (CEO 2026-12-10) |
| CF-3 | M49 matriz dá `accountant` carregar (`M49:59`) e aprovar (`M49:60`) relatório, e a regra (`M49:66`) diz o contrário. | `mapa:219` (C-6) | Corrigir matriz em M49; T-8 de M49 |

### 11.4 Crítico (C-n)

| ID | Achado | Fonte | Ação |
| --- | --- | --- | --- |
| C-1 | Agente de cruzamento com leitura ampla de tenant é superusuário de fato. | RN-25; M52 RN-14 | T-12; sem role de agente até D-9 |
| C-2 | Alerta roteado a quem fez o fato anula a detecção. | RN-15; regra 7 (`mapa:246`) | T-13 |
| C-3 | Tipologia com caso público com cidade e ano pode identificar conjunto e pessoa. | `pesquisa §6` (`:300–311`); Q-6 | RN-27; D-KB-2 |
| C-4 | Agregado com k = 5 em poucos tenants de uma cidade ainda reidentifica. | R-A1, R-A3 (`mapa:288–290`) | D-KB-3 e D-KB-4; T-7 |
| C-5 | Divergência histórica de estado G-TENANT entre documentos, resolvida para a etapa 1/E0.2 pela decisão posterior de 2026-12-11. B' permanece como gate de go-live. | §2 deste arquivo | CF-1 |
| C-6 | Bloqueio automático de pagamento de fornecedor legítimo quebra operação e gera responsabilidade. | RN-13; Q-10 | Só retenção; liberação humana; D-2 |
| C-7 | Painel de proprietário usado como arma de reputação (publicar alerta com nome). | RN-18 | T-10 |
| C-8 | Agente sem kill switch por tenant deixa controle parado no pior momento. | RN-14; G-AGENT-OPS | T-6; D-2 |

## 12. Perguntas abertas

| ID | Pergunta exata | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | Enquadramento penal de administradora PH como sujeito ativo de abuso de confiança (`pesquisa §10 Q-1`) afeta quais alertas podem ser gerados? | asesor (Legal) | antes de GA |
| Q-2 | Responsabilidade solidária de administradora PJ e administradores (Lei 675, arts. 36, 38, 50, 51, 55; `pesquisa §10 Q-2`); prazo de retenção de `audit_log` e `fraud_alert`. | asesor (Legal) | antes de GA |
| Q-3 | Aplicação das sanções chilenas a PJ administradora (`pesquisa §5.2`). Serve só como referência? | asesor (Legal) | antes de expansão CL |
| Q-4 | Papel de SIC e Supersociedades sobre PH: há sanção pública a administradora PH? | asesor (Legal) | antes de GA |
| Q-5 | Limiares de cruzamento (D-3): qual valor aprovado por CFO e Legal? | CFO + asesor | antes de piloto |
| Q-6 | Uso de denúncia e imprensa para gerar sinal ou regra sobre pessoa identificável (defamação e presunção; `pesquisa §10 Q-6`). | asesor (Legal) | antes de publicar caso |
| Q-7 | Cobrança acima do índice e contrato sem assembleia (Lei 1480/2011; `pesquisa §10 Q-7`): competência da SIC. | asesor (Legal) | antes de RN-10 em produção |
| Q-8 | Argentina (Ley 941) e uso da matrícula como controle (`pesquisa §10 Q-8`); resumo para assembleia (D-8). | asesor (Legal) | antes de expansão AR e de GA E5 |
| Q-9 | Competência da Prosoc (CDMX) sobre PF e PJ (`pesquisa §10 Q-9`). | asesor (Legal) | antes de expansão MX |
| Q-10 | Limite do bloqueio preventivo por agente antes de decisão humana (R-01, R-05, R-08, R-16, R-18; `pesquisa §10 Q-10`). | asesor + CEO | antes de qualquer agente |
| Q-KB-1 | Agregado com k e n mínimos é dado pessoal (Ley 1581)? | asesor | antes de agregado |
| Q-KB-2 | Base legal para usar dados de um tenant no benchmark de outro. | asesor | antes de agregado |
| Q-KB-3 | Papel de controlador ou encargado entre copropiedad, administradora e GestiaPH. | asesor | antes de agregado |
| Q-11 | Quem ocupa o papel de agente de cruzamento na matriz (`accountant`, `supervisor` ou papel novo)? | CEO + CHRO | antes de M52 RN-14 |
| Q-12 | Fonte verificável de vínculo entre beneficiário e administrador (D-10). Nenhuma fonte no repo. | CTO + CFO | antes de RN-4 em produção |

## 13. Riscos e dependências (máximo 5)

1. **Reidentificação pela base compartilhada.** Mitigação: RN-20 a RN-24, D-KB-3, D-KB-4, T-7, T-16. Dono: CTO + Legal.
2. **Bloqueio indevido de pagamento legítimo.** Mitigação: retenção só proposta; liberação humana; kill switch; D-2. Dono: CFO.
3. **Dependência de gates por capacidade.** G-AGENT-OPS, G-AGENT-OS, G-COMPLIANCE-AUDIT, G-FISC e G-PAY seguem abertos; G-TENANT está cumprido apenas na etapa 1/E0.2, o que não comprova isolamento de M53 nem GO de produção. Mitigação: não iniciar agente antes de G-AGENT-OPS e G-AGENT-OS; habilitar trilhas de decisão, regras fiscais e de pagamento somente após os gates correspondentes. B' é requisito apenas para go-live em produção. Dono: CTO + CEO.
4. **Caso público com dano reputacional.** Mitigação: RN-27, Q-6, D-KB-2. Dono: Legal + CPO.
5. **Cruzamento com dado de pessoal (folha, presença).** Mitigação: sem biometria nem geolocalização (G-DPA-BIO-STAFF, G-DPA-GEO); RN-18. Dono: CHRO + Legal.

## 14. Fora de escopo

- Sanção, denúncia, destituição e rescisão (humanas por regra). D-12.
- Parecer jurídico e enquadramento penal (asesor). D-13.
- Execução de pagamento e de conciliação (M9, M35). D-14.
- Detecção biométrica e de geolocalização de residentes ou colaboradores. D-11.
- Operação de Brasil e campos fiscais brasileiros: fora do sistema (D-O1).
- Pontuação individual de risco de pessoa (score de fraude por pessoa) sem decisão de CEO. D-16.
- Conteúdo de marketing sobre fraude. D-17.
- Caso público com nome de pessoa acusada, empresa ou conjunto em nenhuma base. D-18.

## 15. Backlog

Épica: `pendente CEO` (D-1). Todos dependem de G-TENANT e D-n indicados.

- M53-1: catálogo de tipologias e sinais (`fraud_typology`, `fraud_control_rule`) com `country_code`. Depende de D-1, D-3, Q-5.
- M53-2: alerta do tenant e painel (`fraud_alert`, `owner_panel_snapshot`) com RLS e teste de fuga. Depende de G-TENANT, D-7.
- M53-3: retenção de pagamento e bloqueio por regra (`payment_hold`, `vendor_bank_change_request`). Depende de D-2, D-5, D-6, G-PAY, G-FISC, M36.
- M53-4: kill switch por módulo e tenant (`kill_switch`) e eventos (`fraud.kill_switch.changed.v1`). Depende de G-AGENT-OPS, D-2.
- M53-5: agentes de cruzamento (`agente-cruzamento-financeiro`, `agente-cruzamento-gobierno`, `agente-cruzamento-rh`) com mandato, `AiRun` e `ToolCall`. Depende de G-AGENT-OPS, G-AGENT-OS, D-9, D-10, Q-10, Q-11.
- M53-6: base compartilhada global (`fraud_public_case`, `fraud_aggregate_cell`) e job de agregação. Depende de G-TENANT, D-KB-1…D-KB-8, Q-KB-1…Q-KB-3.
- M53-7: painel do proprietário e resumo para assembleia (M10). Depende de G-LEGAL-ASM, D-7, D-8.
- M53-8: trilha exportável para `revisor_fiscal` e consejo (M34). Depende de G-COMPLIANCE-AUDIT.
- M53-9: verificação de vínculo beneficiário × declaração de conflito (RN-4). Depende de D-10, Q-12.
- M53-10: calibração de limiares com CFO e Legal (D-3). Depende de Q-5 e de M53-1.
- M53-11: avaliação preventiva de ato sensível e votação do consejo para risco acima do limiar (US-8, RN-28, D-19). M53 avalia o pedido do ato antes do efeito e emite `fraud.alert.opened.v1`; M36 abre o fluxo, notifica e coleta votos; M53 retém e libera conforme o resultado. Depende de M53-2, M53-3, M53-10, M36-2 e M6. Frente F7 (M53) e F4 (M36).
- M53-12: agente de avaliação preventiva (`AiRun` M42 sobre `LlmProvider` M19, RN-29, D-20, T-18), só retém, fail-closed. Depende de M53-11, M42-1, M42-5, M19-5 e G-AGENT-OPS.
- M53-13: migração `fraud_assessment_claim` (§5.1, RN-30 a RN-32, T-19 a T-21), slot a reservar após M53 pronto. Depende de M53-12 e do slot na fila serial (`docs/engineering/banco-de-dados/fila-migrations.md`).

Links relativos deste arquivo verificados contra `docs/` no momento da escrita. Arquivos citados: `README.md` da pasta, `M8-cartera.md`, `M34-compliance.md`, `M36-firma-aprobaciones.md`, `M42-agent-os.md`, `M52-equipo-operativo.md`, `docs/programa/critico-consolidado.md`, `docs/programa/mapa-superficies-fraude.md`, `docs/programa/pesquisa-fraudes-administracion-ph.md`, `docs/programa/catalogo-modulos.md`, `docs/architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md`.

## 16. Fatia núcleo: decisões de implementação (F7)

Estado: a fatia núcleo existe em `apps/api/src/modules/fraud` (regras puras, porta de IA, decisão, serviço, rotas `/v1/fraud/*`, tabelas `fraud_assessment`, `fraud_hold`, `fraud_audit_event`). Os itens abaixo seguem o pedido do dono do produto em 2026-12-10 e são revogáveis. A marca `[DECIDIDO-CEO 2026-12-11, revogável]` vem do pedido; quem a aplica deve confirmar com o CEO antes de dar o item como aceito.

- **N-1 [DECIDIDO-CEO 2026-12-11, revogável] Avaliação antes do efeito.** Todo ato com efeito financeiro ou de acesso é avaliado por `POST /v1/fraud/assessments` antes de produzir efeito (RN-28). O resultado `allow` é o único que deixa o ato seguir; `hold` cria `fraud_hold` aberto e abre a votação do consejo.
- **N-2 [DECIDIDO-CEO 2026-12-11, revogável] Piso determinístico e IA só retém.** Oito regras puras (FR-01 a FR-08, `rules.ts`) formam o piso. A IA (porta `DecisionSupportPort`, RN-29) devolve score e razões; ela só adiciona retenção. Nenhuma saída da IA libera um ato retido pelas regras (`decision.ts`, teste exaustivo).
- **N-3 [DECIDIDO-CEO 2026-12-11, revogável] Fail-closed.** IA indisponível, timeout, saída inválida ou cota excedida retêm o ato. Prazo da IA: 1500 ms `[INFERÊNCIA]`. Cota: 500 avaliações com IA por copropriedade e dia de Bogotá `[INFERÊNCIA]`. O banco também recusa `final = allow` sem `ai_status = ok` (`fraud_assessment_fail_closed_check`).
- **N-4 [DECIDIDO-CEO 2026-12-11, revogável] Corte da IA.** Score ≥ 0,5 ou severidade `high` retém um ato que as regras permitiram `[INFERÊNCIA]`, até a calibração de D-3.
- **N-5 [DECIDIDO-CEO 2026-12-11, revogável] Limiares de valor e de janela são placeholders.** `FRAUD_RULE_CONFIG` traz valores `[INFERÊNCIA]` (valor por tipo de ato, 60 min e 5 atos de velocidade, 24 h de pagamento após troca, horário 07:00 a 19:00 de Bogotá). Calibram-se com CFO e Legal (D-3, Q-5); os testes fixam as fronteiras, não os valores.
- **N-6 [DECIDIDO-CEO 2026-12-11, revogável] Troca de conta bancária sempre retém.** A regra FR-01 retém toda troca de conta de beneficiário até confirmação fora de banda (RN-3). "Risco abaixo do limiar segue" vale para atos sem regra de piso.
- **N-7 [DECIDIDO-CEO 2026-12-11, revogável] Fatos e contadores.** Conta registrada, dispositivo e rede são informados pelo módulo que pratica o ato; ausente ou desconhecido conta como lado de risco. Velocidade e minutos desde a última troca de conta são calculados pelo M53 a partir da própria trilha (`fraud_assessment`), sem ler tabelas de M9 ou M24 (SD, §11.1).
- **N-8 [DECIDIDO-CEO 2026-12-11, revogável] Liberação com dupla decisão.** `POST /v1/fraud/holds/:id/release` exige voto do consejo aprovado, com `subject_type = fraud_hold` e `subject_id` igual ao id da retenção, de pessoa diferente de quem propôs o ato (RN-12). A troca de estado é única: `open` vai a `released` ou `rejected` uma vez, e cada voto liga-se a no máximo uma retenção (índice único e gatilho).
- **N-9 [DECIDIDO-CEO 2026-12-11, revogável] Papéis das rotas.** Avaliar: `admin_ph`, `director`, `accountant`, `presidente_consejo`, `tesorero_consejo`. Ler retenções: `admin_ph`, `director`, `accountant`, `revisor_fiscal`, `presidente_consejo`, `tesorero_consejo`, `consejero` e `secretario_consejo`. Liberar: `presidente_consejo`, `tesorero_consejo`, `consejero` (AP). Rejeitar: `director`, `presidente_consejo`, `tesorero_consejo`. Derivado de §3.1; a tabela de testes RBAC fica em `fraud-http.test.ts`.
- **N-10 Nomes de tabela desta fatia.** A fatia usa `fraud_assessment`, `fraud_hold` e `fraud_audit_event`, nomes pedidos para o núcleo. As tabelas de §5.1 (`fraud_alert`, `payment_hold`, `kill_switch`, `vendor_bank_change_request`, `owner_panel_snapshot`) ficam para fatias seguintes; a retenção de pagamento de M9 será um `fraud_hold` ligado ao ato.
- **N-11 Migração compartilhada com M16.** M16 e M53 estão no mesmo arquivo, `apps/api/db/migrations/0098_m16_m53.sql`, com snapshot `meta/0098_snapshot.json`. O número é o máximo da main mais um no momento do merge (hoje 0098, porque a main já tem 0096 do #509 y 0097 del #502).
- **N-12 Trilha.** `fraud_audit_event` é append-only por gatilho (sem UPDATE, DELETE nem TRUNCATE). Não há cadeia de hash (`prev_hash`, RN-16) nesta fatia; ela vem com M34.
- **N-13 Registro de ações críticas.** Três rotas mutáveis em `critical-actions.ts`: avaliar (`holdMode never`, não se retém a si mesma), rejeitar (`never`, humana) e liberar (`conditional`, humana, risco crítico, o voto do consejo é a guarda).
- **N-14 Eventos.** Os tópicos de §7 (`fraud.alert.opened.v1` e demais) não são emitidos nesta fatia; a trilha é a tabela. O integrador liga o outbox.
- **N-15 Retenção e anonimização [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente].** Retenção e anonimização dos registros de M53 (`fraud_assessment`, `fraud_hold`, `fraud_audit_event`, `fraud_council_consumption`) pertencem ao titular dos dados (data owner da copropriedade), não a este módulo. A regra é provisória até a revisão jurídica. O gatilho append-only (N-12) não muda nesta fatia: nenhuma purga ou anonimização é feita aqui, e os prazos por tipo de registro seguem pendentes.
- **N-16 Consumo do voto do consejo (em 0096).** A liberação grava `fraud_council_consumption` na mesma transação da troca de estado para `released`. Sua chave única (copropriedade, votação) recusa um segundo consumo da mesma votação, sem depender só do índice de `fraud_hold`. Se a troca de estado falhar, o consumo é desfeito e a votação continua não consumida. Um trigger em `fraud_hold` (`fraud_hold_guard`) recusa `released` sem a linha de consumo correspondente; o trigger e a inserção foram acrescentados após o parecer do crítico.

Tela de holds (frente C, 2026-12-12): `/consejo/retenciones` consome `GET /v1/fraud/holds` (resumo da avaliação embutido no contrato `fraudHoldSchema.assessment`: ato, sujeito, valor, regras que retiveram e avaliação de risco), libera com o `council_approval_id` já aberto (voto em `/consejo/aprobaciones`, RN-12) e rejeita com motivo; papéis espelham `policy.ts` (N-9) com testes de lógica em `apps/web/src/features/antifraude/logic.test.ts`. Seed de holds segue no lote 12.1 (um dono por arquivo: `seed/index.ts` com #729/#760 abertos).

Lacunas desta fatia (não entram no núcleo): kill switch (§4.4, RN-14); painel do proprietário e resumo para assembleia (§4.6); base compartilhada e agregados (§5A); cruzamentos por agente (§4.3, M53-5); papel de agente (D-9), portanto `human_only_action` ainda não é alcançável; registro de dispositivo e de rede (hoje informados pelo chamador); verificação de fornecedor (D-10); paginação de `GET /v1/fraud/holds` (limite de 100).

Integração pendente: adaptador real da IA (F6, `claude/m19-ia-pr1`, `apps/api/src/modules/ai/service.ts`, `runDecisionSupport`); consumo do M36 (F4): abrir votação com `module_ref M53`, que hoje só aceita `M36`, `M32` e `M10`, e ler `governance.approval.completed.v1`; número real da migração (N-11).

## Critérios de aceite (verificação 2026-12-12)

- [ ] **US-1/US-5 (§4.3):** cada alerta mostra regra, fonte, módulo de origem e tipologia; cruzamentos pagamento×contrato/OC, beneficiário×conflito, conta de destino×titular, relatório×extrato e folha×contrato×atividade abrem alerta ou retenção antes da liberação, com limiar como dado calibrável, nunca constante escondida.
- [ ] **RN-1–RN-5 (T-1/T-2/T-3):** quem cadastra fornecedor não aprova OC/pagamento dele (403); conta de destino fora do cadastro retém o pagamento (`payment_hold`); alteração de banco/assinatura/e-mail bloqueia o canal novo até confirmação fora de banda por papel distinto; beneficiário vinculado e pagamento sem contrato/OC ativa são bloqueados para revisão humana.
- [ ] **RN-6/RN-7/RN-9 (T-4/T-11/T-14):** reverso/anulação exigem motivo e papel distinto do emissor; movimento em espécie ou cheque ao portador é bloqueado; cobrança/contrato acima da alçada sem ata tem a emissão bloqueada.
- [ ] **US-2/RN-11–RN-14 (T-5/T-6):** nenhum papel — humano ou agente — aprova, libera ou concilia a etapa que criou; agente propõe retenção, mas liberação, sanção, denúncia e destituição são humanas com dupla aprovação (`presidente_consejo`/consejo via `AP`), e kill switch por módulo/tenant para os agentes daquele tenant sem apagar o gravado nem parar os demais.
- [ ] **US-8/RN-28 (T-17):** todo ato sensível é avaliado caso a caso antes de produzir efeito e fica `pending`; risco acima do limiar retém o ato, abre votação do consejo em M36 (`BOARD_MAJORITY`), notifica todos os membros, exclui do voto quem tem vínculo com o ato e, sem quórum no prazo, mantém retido (fail-closed) — liberação só após `governance.approval.completed.v1` aprovado.
- [ ] **RN-29 (T-18):** a avaliação preventiva por agente de IA só retém e abre o `ApprovalRequest` — nunca libera, aprova ou reverte (403 `human_only_action`); falha, timeout, cota de IA excedida, kill switch ou resposta inválida mantêm o ato retido e o encaminham ao consejo, com `AiRun`/`ToolCall`/justificativa append-only.
- [ ] **US-3/US-4/US-7, RN-16–RN-19 (T-9/T-10):** toda regra, alerta, retenção, liberação e kill switch grava `audit_log` com `prev_hash`, append-only no banco (`UPDATE`/`DELETE` negados); `revisor_fiscal` e consejo exportam a trilha, e painel do `copropietario`/resumo de assembleia mostram só estado, contagem e tipologia — sem nome de fornecedor, residente ou funcionário nem valor de caso, com disclaimer aprovado por Legal.
- [ ] **US-6/RN-20–RN-27 (T-7/T-8/T-15/T-16):** agregado global só é publicado com k ≥ 5 tenants e n ≥ 10 transações, sem min/max/valor único, sem `tax_id` nem hash de fornecedor, com atraso mínimo e limite de consultas (429); agente de conhecimento consulta e propõe, mas escrever no global ou publicar caso é humano (403 para o agente).
- [ ] **Cross-role (T-13/RN-15):** `admin_ph`/`director`/`accountant`/`revisor_fiscal`/consejo veem alertas do tenant conforme a matriz, `copropietario` só o painel agregado da própria unidade, `staff`/`porteria` não veem alertas, regra de controle é criada por `director` e aprovada por consejo/revisor, e alerta é roteado a papel distinto do alvo da regra — nunca a quem gerou o fato.
- [ ] **RLS regra C (RN-25/T-12):** tabelas do tenant nascem com `ENABLE` + `FORCE ROW LEVEL SECURITY` e policy `TO gestiaph_app` (nunca `TO public`), isoladas por `coproperty_id`/`management_company_id`; agente de cruzamento do tenant A não lê dado do tenant B (404) e tabelas globais não carregam `coproperty_id` nem FK para tenant.
- [ ] **Seed demo es-CO:** conjunto colombiano fictício com holds semeados — troca de conta bancária de proveedor, pagamento sem orden de compra, movimiento en efectivo e ato aguardando votação do consejo — painel agregado sem nomes/valores e usuários `admin_ph`, `accountant`, `revisor_fiscal` e `presidente_consejo` com textos em es-CO, sem caso real.

> **Nota D20/D21/D6:** a cota do residente protegida pelo controle é cargo do condomínio e nenhum hold debita, retém cota ou sanciona automaticamente (D20) — colaborador/proveedor sinalizado tem devido processo e contestação antes de qualquer sanção; denúncia do residente e contestação entram pelo SAC, canal único (D21), com saída registrada e voz transcrita com áudio vinculado; aviso por WhatsApp ao consejo sobre hold só via Baileys pela abstração do M74, número da administradora e opt-in (D6), nunca pela API oficial e sem nome, valor ou detalhe do caso na mensagem.

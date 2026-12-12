# GestiaPH — Blueprint 02: Fundação de dados e segurança

**Frente:** blueprint completo (brainstorm + planejamento + desenho pronto para implementação).
**Assinatura:** **Banco de Dados C + Segurança C** (coordenação: Lume, centro do círculo;
Design Patterns transversal no §9; FDE valida seed/campo no §8).
**Data:** 2026-12-12. **Idiomas:** conversa pt-BR; identificadores de código em inglês; copy de produto es-CO.
**Base lida:** `gestiaph-time-papeis.md`, `gestiaph-modulos-relatorio.md` (74 módulos M1–M75 sem M41,
0 completos, completude média ≈27%), `../dashboards/` (5 arquivos: papéis/permissões,
plataforma, administradora/condomínio, residentes/profissionais, estado atual/padrões/contratos),
`gestiaph-organizacao-relatorio.md`, `gestiaph-arquitetura.md`, fila viva de migrations e brief da
decisão #634. **Re-checar head vivo antes de executar cada épico** — números abaixo são do snapshot
2026-12-12 (journal até `0105`; próximo slot `0106`).

> **Tese central (DB C + Segurança C):** a fundação do GestiaPH tem **um eixo de isolamento forte**
> (copropiedad, via RLS + GUC desde a migration `0001`) e **nenhum eixo de isolamento por papel,
> unidade ou classe profissional dentro do tenant**. Tudo o que o blueprint promete — dashboards por
> persona, administradora multi-condomínio, profissional classe C × classe R, analytics, IA — vaza
> ou trava sobre essa base. Fundação, portanto, não é "infraestrutura genérica": é fechar os eixos
> que faltam **no banco**, na ordem da fila de migrations, antes de qualquer módulo novo criar tabela,
> policy ou tela. Quem construir módulo antes da fundação paga duas vezes: uma para construir, outra
> para corrigir o vazamento.

---

## 0. Números crus e barra de progresso

```text
Módulos no catálogo ........................ 74 (M1–M75, sem M41) · 0 completos · média ≈27%
Tabelas reais .............................. ~131 (92 no schema Drizzle + 23 platform_* só em SQL
                                             manual + auth) — inventário de organização 2026-12-12
Policies RLS ............................... ~160–169 TO public × 3 TO gestiaph_app (varia por
                                             snapshot; head do #634: 159) → varredura #634
Papéis canônicos hoje ...................... 18 (5 plataforma + 13 tenant); 1 não persistível
                                             (supervisor_seguridad, P0-1)
Papéis propostos ........................... 34 (18 atuais + 16 novos/sub-papéis), 6 classes de vínculo
GUCs de tenant hoje ........................ 3 (app.user_id, app.coproperty_id,
                                             app.management_company_id) · propostos +4
Migrations ................................. journal até 0105 · próximo slot 0106 (#514)
Seed demo .................................. ausente na maioria dos módulos com tabela;
                                             0 seed L0 plataforma; 0 seed profissional
Audit log do tenant (M34) .................. domínio órfão, sem audit_log persistido (P0)
Testes cross-tenant/cross-papel exigidos ... 24 cenários nomeados (§7)
Épicos de fundação neste blueprint ......... 12 (F0–F11, §13)

Fundação   ██░░░░░░░░░░░░░░░░░░  ~10% (RLS tenant existe; papel/unidade/classe/audit/seed não)
Módulos    ██████░░░░░░░░░░░░░░  27% completude média · 0/74 completos
Migrations ██████████████████░░  journal 0105 · fila: 0106 #514 → #659 → #634
Conflitos  ████████████████████  17/17 resolvidos (organização 2026-12-12)
```

**O que já está certo e é proibido regredir:** RLS desde `0001` com `FORCE ROW LEVEL SECURITY`,
GUC transaction-local (`set_config(..., true)`) fail-closed sem contexto; guard que deriva a
administradora do link `ACTIVE` e não da claim da membership (0085); `coproperty_management` com
ciclo de vida; support session com TTL/motivo/append-only (0022/0025/0081); proposta selada M43;
convite com token hasheado; FKs compostas `(id, coproperty_id)` impedindo referência cruzada;
identidade única Better Auth com MFA para plataforma; suítes `cross-tenant-probes-g1..g6` e
`rls-inventory`. A fundação **estende** isso; não reescreve.

---

## 1. Brainstorm técnico — dados/analytics, observabilidade, compliance

Escala: valor/esforço/risco = Alto/Médio/Baixo. Veredito: **AGORA** (entra num épico F*),
**DEPOIS** (pós-piloto, com gatilho nomeado), **NÃO** (rejeitado com motivo — não reabrir sem fato novo).

### 1.1 Dados e analytics

| # | Ideia | Valor | Esforço | Risco | Veredito |
|---|---|---|---|---|---|
| B-D1 | **Projectors M75 sobre outbox M73** (read models por tenant: cartera, PQRS SLA, ocupação, mora) em vez de query analítica nas tabelas OLTP | A — dashboard sem travar operação; base de M14/M75 | M | M (projector atrasado = número velho) | **AGORA** (F9). Freshness exibida na tela (`actualizado hace X`) é parte do desenho, não detalhe |
| B-D2 | **Views KPI `SECURITY DEFINER` estreitas** p/ agregado da administradora (sem policy permissiva multi-condomínio) | A — destrava dashboard L1 sem furar F3 | M | A (superfície cross-tenant) | **AGORA** (F3). Cada view revisada por Segurança C como código de fronteira |
| B-D3 | **Benchmark cross-tenant M75** com opt-in do condomínio + k≥10 por coorte | M — vendável p/ administradora | M | A (reidentificação em coorte pequena = incidente Ley 1581) | **DEPOIS** (pós-piloto, gatilho: ≥30 conjuntos opt-in). Sem k, só tendência do próprio tenant |
| B-D4 | **Data warehouse / lakehouse separado** (ClickHouse/BigQuery) | M hoje, A em escala | A | M (PII replicada = segunda superfície Ley 1581) | **NÃO agora.** Postgres + projectors + `analytics-db` do compose aguentam o piloto; reabrir com >500 conjuntos ou query analítica >5s p95 |
| B-D5 | **Particionamento** de tabelas de alto volume (`event_store`, `audit_log`, telemetria IoT, access log) por mês | M — retenção e vacuum sob controle | M | B | **AGORA no desenho, DEPOIS na execução**: `audit_log`/`event_store` nascem particionáveis (PK inclui `created_at`); particionar de fato quando >10M linhas/tabela |
| B-D6 | **CDC / replicação lógica** p/ analytics em tempo real | B no piloto | A | A (replica PII sem RLS) | **NÃO.** Outbox + projector é o CDC pobre e auditável que já temos |
| B-D7 | **Score de mora / risco de crédito** do residente (M8/M35 derivado) | M comercial | M | **A** — perfilamento financeiro de pessoa natural: Ley 1581 + risco de discriminação/constrangimento | **DEPOIS e só interno** (nunca exibido a consejero sem nome — decisão D6; nunca vendido/compartilhado). Exige parecer FDE+jurídico antes de código |
| B-D8 | **Exportação completa do tenant** (dump lógico por copropiedad: dados + documentos + trilha) | A — anti-lock-in vendável p/ consejo; base de DSAR e de traspaso M31 | M | M (export é vazamento se mal autorizado) | **AGORA** (F10). Export exige `admin_ph`+presidente (dupla aprovação), link expirável, audit |
| B-D9 | **Soft-delete universal** em toda tabela | B | M | M (dado "apagado" que continua = passivo Ley 1581; policy esquecida ressuscita linha) | **NÃO universal.** Ciclo de vida explícito por entidade (`status`/`ended_at`) onde há trilha legal; delete real onde a lei manda apagar (§12) |
| B-D10 | **Criptografia de campo** (documento, telefone, dado bancário) com chave por tenant | M–A | A | M (chave perdida = dado perdido; busca quebra) | **DEPOIS** (pós-piloto). Agora: mascaramento em leitura (§8.3), hash de token, segredo fora do banco. Reabrir se cliente enterprise exigir ou se houver incidente |
| B-D11 | **IDs opacos não sequenciais** (UUIDv7) em toda PK exposta | M — ordenável + não enumerável | B | B | **AGORA** como padrão de módulo (§9). ID opaco **não** é controle de acesso (T-07) |
| B-D12 | **Catálogo de dados / lineage** (qual tabela tem PII, dono, retenção, base legal) | A p/ compliance | B–M | B | **AGORA** (F10): tabela `data_catalog` + doc gerada; sem catálogo, DSAR e retenção são teatro |

### 1.2 Observabilidade e operação

| # | Ideia | Valor | Esforço | Risco | Veredito |
|---|---|---|---|---|---|
| B-O1 | **RED metrics + tracing distribuído** (OpenTelemetry: trace id da requisição até SQL/outbox/job) | A — sem isso, incidente multi-tenant é adivinhação | M | B | **AGORA** (F8). `src/observability/` já tem RED; falta propagação e correlação com tenant (sem PII no span) |
| B-O2 | **Log estruturado com `tenant_id`/`actor`/`context` e zero PII** + scrubber na borda | A | B | M (log com PII = cópia não governada) | **AGORA** (F8). Regra: log nunca carrega documento/telefone/corpo de PQRS |
| B-O3 | **SLOs por jornada** (portería <60s, pago confirmado, PQRS respondida no SLA) com error budget | A — traduz infra em promessa de produto | M | B | **AGORA** definição (F8); enforcement depois do piloto medir baseline |
| B-O4 | **Alertas por sintoma de tenant** (outbox travado, projector atrasado, fila M74 morta, job falhando) e não só CPU | A | B–M | B | **AGORA** (F8). Outbox parado = notificação que nunca chega = M74 morto em silêncio |
| B-O5 | **Status page pública** + incidente M63 linkado | M — confiança | B | B | **AGORA** (doc já existe em ops; ligar ao M63) |
| B-O6 | **Feature flags com consumo auditado** (flag que ninguém lê é teatro) | M | B | B | **AGORA** auditoria (F8); flag sem leitura no runtime em 90 dias é removida |
| B-O7 | **Chaos / game days** (matar Redis, MQTT, SeaweedFS em staging) | M | M | M se em prod | **DEPOIS** (pós-piloto, só staging). Antes: restore drill (§11), que é o caos que importa |
| B-O8 | **Custo por tenant** (queries, storage, mensagens WhatsApp, IA) p/ pricing e abuso | A comercial | M | B | **AGORA** medição (F9); cobrança por uso só com decisão de produto |
| B-O9 | **Redis como fila/cache** (hoje no compose sem uso) | M | M | M (cache cross-tenant mal chaveado vaza) | **DEPOIS, com regra**: chave de cache sempre prefixada por `coproperty_id`+contexto; nunca cachear resposta de papel diferente na mesma chave. Sem caso medido, Redis continua fora do caminho crítico |

### 1.3 Compliance e segurança

| # | Ideia | Valor | Esforço | Risco | Veredito |
|---|---|---|---|---|---|
| B-C1 | **`audit_log` append-only com hash-chain** (cada linha encadeia o hash da anterior por tenant) | A — trilha que consejo/revisor aceitam; M34 P0 | M | B | **AGORA** (F6). Hash-chain barata agora, impossível retrofitar depois |
| B-C2 | **Log de leitura de PII** (quem leu documento/mora/câmera), não só de escrita | A — Ley 1581 e confiança | M | M (volume) | **AGORA** nas tabelas sensíveis (F6); amostragem/agregação nas demais |
| B-C3 | **DSAR self-service** (acesso, retificação, supressão, portabilidade) com fila e SLA legal | A — obrigação Ley 1581 | M | M | **AGORA** desenho+fluxo assistido (F10); self-service completo pós-piloto |
| B-C4 | **Retenção automática por classe de dado** (job que apaga/anonimiza no prazo, com trilha) | A | M | A se apagar o que a lei manda guardar (contábil/fiscal) | **AGORA** catálogo+job em modo relatório; apagar de fato só após FDE/jurídico assinar a tabela de prazos (§12) |
| B-C5 | **Consentimento granular versionado** (transacional × comercial × WhatsApp × catálogo público), prova guardada | A — Ley 1581/2300, M54/M74 | B–M | B | **AGORA** (F10). Sem consentimento registrado, M74 não envia comercial — regra no código, não na copy |
| B-C6 | **MFA/passkeys p/ papéis de dinheiro e governo** (admin_ph, tesorero, contador, plataforma já tem) | A | B | B (fricção) | **AGORA** (F1): obrigatório p/ plataforma+admin_ph+tesorero; oferecido a todos |
| B-C7 | **PIN + dispositivo vinculado** p/ staff/portaría sem email | A — alternativa real é login compartilhado | M | M (PIN fraco) | **AGORA** desenho (F11); identidade individual sempre, rate-limit + lockout + dispositivo |
| B-C8 | **Credencial própria p/ agente IA** (capability ⊆ mandante, prazo, revogação) | A — M42/M64 sem isso é escalada | M | A se herdada | **AGORA** desenho (F11); nenhum agente age com sessão humana |
| B-C9 | **WAF / rate-limit por tenant e por principal** nas rotas públicas (catálogo, convite, intake) | M–A | B | B | **AGORA** (F8) nas rotas públicas; tuning pós-piloto |
| B-C10 | **Pentest externo + programa de disclosure** (`SECURITY.md` já no #693) | A pré-venda enterprise | M (custo) | B | **DEPOIS** (gatilho: antes do primeiro cliente pagante fora do piloto). Agora: suíte T-01…T-24 + revisão Segurança C por épico |
| B-C11 | **Impersonation de suporte** ("entrar como residente") | B (conveniência) | B | **A** — destrói trilha de quem pagou/votou/assinou | **NÃO, proibida por desenho** (§8). Act-as leitura + break-glass auditado cobrem suporte |
| B-C12 | **Biometria facial** p/ acesso (portería/citofonía) | M | A | **A** — dado sensível Ley 1581, consentimento e alternativa obrigatórios | **DEPOIS e opcional**; nunca único meio de acesso; exige desenho jurídico próprio. QR/PIN primeiro (M3) |

**Leitura do brainstorm (DB C + Segurança C):** o padrão dominante da auditoria é *domínio órfão*
(domínio testado sem tabela/rota/tela/seed) e *evento sem consumidor* (M74). O brainstorm acima
recusa a resposta simétrica (mais plataforma genérica: warehouse, CDC, soft-delete universal) e
concentra esforço onde a fundação é o gargalo comprovado: eixos de isolamento, audit, seed,
projectors e prova de compliance. Cada "DEPOIS" tem gatilho; cada "NÃO" tem motivo registrado.

---

## 2. Modelo de tenants, vínculos e papéis

### 2.1 Hierarquia e regras estruturais

```text
PLATAFORMA (GestiaPH SaaS — L0: M59–M63, M37, M42, M64, M73)
│   tenant zero: não é copropiedad; opera contas, billing SaaS, CRM, suporte
├── ADMINISTRADORA (management_company) — vínculo de gestão, NÃO dona do dado
│   └── CONDOMÍNIO (coproperty) — O tenant de isolamento (RLS por coproperty_id)
│       ├── UNIDADES (unit) → RESIDENTES (copropietario, residente, familiar,
│       │                                autorizado, trabajador da unidade M72)
│       ├── GOVERNO (consejo, revisor fiscal, tesorero, secretario)
│       └── OPERAÇÃO (admin_ph, portería, supervisor, staff, contador)
├── PROFISSIONAL CLASSE C — atende o CONDOMÍNIO (engagement com copropiedad/administradora)
└── PROFISSIONAL CLASSE R — atende o RESIDENTE (engagement com unidade/residente;
      NUNCA membership da copropiedad)
```

Regras não negociáveis (Segurança C):

1. **O tenant de isolamento é a copropiedad**, não a administradora. Trocar de administradora (M31)
   não move dado; muda o vínculo de gestão.
2. **Administradora é vínculo, não pai.** Autogestão (sem administradora) e traspaso são estados
   válidos; residente/consejo nunca perdem acesso porque o vínculo de gestão caiu (hoje perdem — P0-2).
3. **Classe C e classe R são universos separados.** A mesma pessoa pode ser as duas, mas cada
   atuação é um *engagement* distinto, com escopo, GUC e auditoria próprios. Nenhuma sessão mistura classes.
4. **Papel ≠ pessoa ≠ login.** Uma identidade única acumula vínculos; cada requisição atua em **um**
   vínculo ativo (contexto), escolhido explicitamente e auditado na troca.
5. **Plataforma não é super-usuário do tenant.** Operador vê metadado L0; dado de condomínio só via
   support session/break-glass (§8). Impersonation proibida.

### 2.2 Catálogo de papéis (34)

Fonte canônica: `../dashboards/papeis-permissoes-modelo.md` §1.2 (matriz papel × 74 módulos
no §2 de lá — **não duplicar aqui**; este blueprint fixa o modelo de dados que a sustenta).
Resumo por classe de vínculo:

| Classe | Escopo do vínculo | Papéis | Estado |
|---|---|---|---|
| A. Plataforma | global (`platform_role_grant`, MFA obrigatório) | `platform_operator`, `platform_support`, `platform_finance`, `platform_compliance`, `platform_sales` + `platform_breakglass_approver` (capability) | 5 existem; aprovador é novo |
| B. Administradora | `management_company` (`management_membership`, **não existe**) | `director` (mover escopo), `portfolio_manager`, `management_assistant`, `management_accountant`, `sac_agent`, `management_legal` | só `director`, preso à copropiedad |
| C. Condomínio | copropiedad (`memberships`) | `admin_ph`, `presidente_consejo`, `consejero`, `tesorero_consejo`, `secretario_consejo`, `revisor_fiscal` (só leitura fiscal), `accountant`, `porteria`, `supervisor_seguridad` (**não persistível — P0-1**), `staff` + sub-papéis M52 (`staff_maintenance`, `staff_operations`) | existem; corrigir check |
| D. Unidade | unidade (`unit_membership`) | `copropietario`, `residente`, `household_member`, `unit_authorized` (prazo obrigatório), `unit_worker` (M72); apoderado é delegação, não papel | só 2 valores hoje |
| E. Profissional C | engagement c/ copropiedad/administradora | `vendor`+`vendor_member`, `coproperty_legal`, `accountant` via engagement, `service_supervisor`, `external_technician`, `insurance_broker` | quase tudo novo |
| F. Profissional R | engagement c/ unidade/residente | `resident_legal`, `resident_accountant`, `real_estate_agent`, `marketplace_provider`, `home_professional` | **inexistente (P0-4)** |
| G. Não-humanos | credencial própria | `agent` (IA), `edge_device` (IoT), `integration` (DIAN/Wompi/Bre-B/ERP) | parcial; agente sem credencial |

**Regra de entrada de papel novo:** papel só entra com escopo + linha na matriz papel×módulo +
policy (§4) + teste cross-papel (§7) + seed (§8.4/§10) **no mesmo PR**. Papel sem esses cinco é
rejeitado em revisão, sem exceção para "é só um sub-papel".

### 2.3 Modelo de dados de vínculos (o que construir)

```text
user (Better Auth)            1 login por pessoa, global. Email verificado = chave de convite.
  ├─ platform_role_grant      papel de plataforma (existe)
  ├─ management_membership    papel na administradora (NOVO)
  │    └─ management_membership_coproperty   atribuição de condomínios (NOVO)
  ├─ memberships              papel na copropiedad (existe; evoluir: ciclo de vida)
  ├─ person (por copropiedad) cadastro local: documento, contato (existe; person.user_id liga)
  │    └─ unit_membership     pessoa↔unidade (existe; expandir papéis)
  ├─ professional_profile     identidade profissional global (NOVO)
  │    └─ professional_engagement   classe C ou R, escopo e prazo (NOVO)
  ├─ vendor_member            pessoa dentro de empresa fornecedora (NOVO)
  └─ delegation               poder/mandato recebido (NOVO)
```

Decisões de modelagem (Banco de Dados C):

- **`user` é a única identidade de login.** Nunca login por condomínio/classe/empresa. Quem é
  residente num conjunto, consejero noutro e abogado classe R num terceiro usa um login e troca de contexto.
- **`person` continua por copropiedad** (documento/contato são dado do condomínio — Ley 1581; o
  condomínio A não enxerga o cadastro do B). Não criar `person` global: viraria diretório cross-tenant de PII.
- **Todo vínculo tem ciclo de vida:** `status` (`invited/active/suspended/ended`), `valid_from`,
  `valid_to`, `granted_by`, `source` (`invitation/onboarding/platform/delegation`). Papel sem prazo
  é exceção (copropietario), não regra: consejo tem mandato, staff tem contrato, profissional tem
  engagement, autorizado tem janela. Revogar = mudar status com trilha, nunca deletar a linha.
- **Contexto ativo explícito por requisição:** generalizar `X-Coproperty-Id` para `X-Context`
  tipado `{scope_type, scope_id}` — `platform | management | coproperty | unit | engagement`.
  O servidor resolve o vínculo, confere vigência e só então seta GUCs. Troca de contexto gera audit
  (hoje já gera `coproperty.switch`).
- **`coproperty_management` é a fonte única do vínculo de gestão** (status
  `PENDING_ONBOARDING/ACTIVE/SUSPENDED/TRANSFERRING/TERMINATED`); `coproperties.management_company_id`
  vira derivado/legado e sai em migration posterior. Duas fontes = divergência silenciosa em traspaso.
- **`memberships` evolui:** ganha `id`, `status`, `valid_from/valid_to`, `granted_by`, `source`;
  `management_company_id` perde o `NOT NULL` (autogestão + residente independentes da gestão —
  P0-2); check de papéis inclui `supervisor_seguridad` (P0-1), remove `platform_operator`
  (plataforma nunca é membership de tenant) e, após migrar, `director`.
- **Classe R nunca gera `memberships`.** Acesso do abogado/contador do residente é da **unidade do
  cliente**, via engagement + delegação, em transação sem GUC de copropiedad (§4.2). Se um dia for
  contratado pelo conjunto, nasce engagement classe C separado — e o sistema sinaliza conflito de
  interesse se os dois coexistirem no mesmo condomínio (permitir com sinalização; bloquear no mesmo
  caso/processo — decisão D3, recomendação registrada).
- **Delegação é uma tabela só, com tipos** (`assembly_proxy`, `household`, `professional_mandate`,
  `unit_access`): agir em nome de outro, em escopo ≤ mandante, com prazo, revogável, auditado com
  **dupla identidade** (ator real + mandante em toda escrita). Sem subdelegação salvo
  `assembly_proxy` quando o regulamento permitir. Revogação tem efeito imediato (checada na
  transação, não em cache).
- **Convites:** todo convite declara escopo + papel/engagement + capabilities + prazo; uso único,
  expira, aceite exige identidade verificada compatível. Quem convida nunca concede papel acima do
  próprio teto (`admin_ph` não convida `director`/plataforma; residente convida classe R só p/ a
  própria unidade). **Token cru nunca volta na resposta HTTP** (hoje volta — P1-5): só pelo canal do convidado.

DDL de referência completa (colunas, checks, unicidades parciais): `papeis-permissoes-modelo.md`
§3.2–§3.4. Este blueprint adota aquela DDL como alvo; divergência exige ADR novo (§14).

---

## 3. Lacunas de fundação por severidade (estado atual)

| # | Sev | Lacuna | Épico |
|---|---|---|---|
| P0-1 | P0 | `supervisor_seguridad` no catálogo mas fora do check de `memberships`/convite: ninguém pode ter o papel em produção | F0 |
| P0-2 | P0 | Residente/consejo dependem do vínculo de gestão (`management_company_id NOT NULL` + guard exige link ACTIVE p/ todos): traspaso derruba o condomínio; autogestão irrepresentável | F2 |
| P0-3 | P0 | Sem isolamento por papel/unidade no banco: policy é só `coproperty_id = GUC`; residente contido só por código de rota (~70 `forbiddenRole`) | F5 |
| P0-4 | P0 | Classe R inexistente: risco de implementarem como membership (vazamento F1) quando o dashboard pedir | F4 |
| P0-5 | P0 | Helper RLS gera `TO public`: ~156–169 policies fora da regra C; módulo novo nasce errado | F0+F1 |
| P0-6 | P0 | M34 sem `audit_log` persistido; `access_audit_log` com 11 ações fechadas e sem dupla identidade | F6 |
| P0-7 | P0 | Seed demo ausente na maioria dos módulos com tabela; 0 seed L0/profissional (violação sistemática do AGENTS.md) | F7 |
| P1-1 | P1 | Sem vínculo pessoa↔administradora: dashboard agregado impossível; atribuição por carteira inexistente | F3 |
| P1-2 | P1 | `memberships` sem ciclo de vida: mandato/contrato não expiram; revogar = deletar e perder trilha | F2 |
| P1-3 | P1 | `unit_membership` só `copropietario/residente`: familiar/autorizado/trabalhador sem representação | F4 |
| P1-4 | P1 | Delegação/poder é domínio órfão sem tabela/rota; assembleia sem poder digital persistido | F4 |
| P1-5 | P1 | Convite: só `admin_ph` cria, pode conceder acima do teto, token cru na resposta | F0 |
| P1-6 | P1 | Vendor = 1 login por empresa, sem membros/engagement | F4 |
| P1-7 | P1 | 23 tabelas `platform_*` só em SQL manual, fora do schema Drizzle (drift schema×banco) | F1 |
| P2 | P2 | Dupla fonte do vínculo de gestão; support session sem escopo/notificação/mascaramento/log de leitura; agente IA sem credencial; staff sem email/PIN; catálogo público sem padrão opt-in; dois outboxes sem visão única | F2/F6/F8/F11 |

---

## 4. RLS: regra C, helper e varredura #634

### 4.1 Regra C (decisão do Julio, 2026-12-12 — híbrida, já em vigor)

1. **Toda policy nova nasce `TO gestiaph_app`** — sem exceção, inclusive nos PRs da fila antes da varredura.
2. **Varredura das existentes no slot do #634** na fila de migrations (§5), após #514/#659, validada
   por Segurança + Banco de Dados. As policies `TO public` criadas por 0102/0103/0105 entram na varredura.
3. `FORCE ROW LEVEL SECURITY` em toda tabela de tenant; grants mínimos por tabela para
   `gestiaph_app` (sem `DELETE`/`UPDATE` onde é append-only); `gestiaph_owner` só para
   migration/seed; papéis especiais (`gestiaph_relay` do outbox) nomeados e fora do caminho de requisição.
4. **GUC é claim, não prova:** policy crítica confere a existência do vínculo
   (`EXISTS membership/engagement/delegation ativo`), como já fazem as policies restritivas de link
   ativo (0085) e a leitura por support session (0025).

### 4.2 Helper e modos de transação

- **Corrigir o helper `copropertyIsolation`** para gerar `TO gestiaph_app` (hoje gera `TO public` —
  cada módulo novo nasce fora da regra). Correção de código entra já (F0), sem esperar a varredura;
  a varredura corrige o que já está no banco. Helper novo nasce com variantes nomeadas, nunca SQL
  solto em migration de módulo:
  `tenantIsolation()` (copropiedad), `unitScopedIsolation()` (unidade/papel — §4.3),
  `engagementIsolation()` (classe C/R), `platformOnly()`, `appendOnly()` (insert+select, sem update/delete).
- **GUCs** (transaction-local, como hoje em `tenant/rls.ts`): existentes `app.user_id`,
  `app.coproperty_id`, `app.management_company_id`; novos `app.scope_type`, `app.engagement_id`,
  `app.delegation_id`, `app.support_session_id`.
- **Quatro modos de transação** (o coração do isolamento):
  1. **Tenant** (administradora em escrita/GOV/OPE/RES/classe C): GUC de copropiedad setado **depois**
     de o guard provar membership/engagement vigente.
  2. **Unidade/classe R**: **sem** `app.coproperty_id`. Acesso só por policies que conferem
     engagement/delegação ativa para aquela unidade. Setar GUC de copropiedad p/ classe R mata o
     isolamento — teste T-03 trava isso.
  3. **Administradora agregada**: sem GUC de copropiedad; só views KPI `SECURITY DEFINER` estreitas
     (§2/B-D2). Escrita nunca neste modo.
  4. **Plataforma**: GUCs de tenant nulos; dado de tenant só com `app.support_session_id` válido.

### 4.3 Predicado de papel/unidade em policy (fechar o P0-3)

Nas tabelas sensíveis (dinheiro M8/M9/M13/M35/M45, `person`, PQRS M5, documentos M16, vídeo M21,
score), além de `coproperty_id = GUC`, a policy confere: membership ativa com papel autorizado
**OU** `unit_membership` ativa ligando `person.user_id` à unidade da linha **OU**
engagement/delegação ativa com a capability. Custo mitigado com função `STABLE` cacheada por
transação e índices `(user_id, coproperty_id, status)`. Tabelas operacionais de baixo risco podem
ficar só com GUC+rota, registradas numa **lista explícita revisada** (padrão do `no-rls-tables.ts`
atual) — lista vazia de justificativa = PR rejeitado. Ordem: dinheiro e PII primeiro, tabela a
tabela, sem big-bang.

### 4.4 Varredura #634 — desenho de execução

- **Escopo:** reescrever ~159 policies `TO public` → `TO gestiaph_app` no slot da fila; renumerar
  no turno (ainda reivindica `0101`, ocupada); regenerar snapshot a partir da `main` do turno.
- **Pré-condições:** helper corrigido (F0) já mergeado; inventário `rls-inventory` verde antes e
  depois; lista de exceções (tabela sem RLS / policy especial) revisada e assinada por Segurança C.
- **Validação:** suítes cross-tenant g1–g6 + T-01/T-02/T-24 verdes; diff de policies gerado por
  script e conferido linha a linha por A/Worker com revisão C (nenhuma policy muda predicado na
  varredura — só o `TO`; mudança de predicado é PR separado).
- **Rollback:** migration reversível gerada junto (restaurar `TO public`); em produção, aplicar em
  janela com backup verificado (§11) e smoke de login por persona (seed F7) logo após.
- **Trava permanente:** CI falha se policy nova nascer `TO public` ou tabela de tenant sem
  `FORCE RLS` (T-24). Sem trava, a varredura é enxugar gelo.

---

## 5. Fila de migrations e slots

Regras da fila (vigentes, da fila viva/#646): **um turno por vez** — ninguém renumera fora do seu
turno; `when = 1798003800000 + (idx − 100) × 100000`; do 2º turno em diante, **regenerar o
snapshot** após atualizar com a `main` (trocar só o `prevId` não basta); migration fora do journal
até o turno = vermelho de DB/drift esperado, e o sinal que manda é `migration-queue`; toda policy
nova nasce na regra C (§4.1); PR de migration atualiza seed (§10) e spec no mesmo PR.

| Slot | PR / épico | Ação no turno | Nota |
|---|---|---|---|
| 0101–0105 | #228, #576, #528, #524, #218 | ✅ mergeados (journal até 0105) | policies `TO public` de 0102/0103/0105 entram na varredura |
| **0106** | #514 (M39 time entries) | recorte + renumeração; já nasce regra C | liberado por Julio em 2026-12-12 |
| 0107 | #659 (`unit_kind` → FK) | renumerar no turno; regenerar snapshot | slot confirmado na organização |
| 0108* | **#634 varredura RLS** (F1) | renumerar obrigatório; validação SEG+DB antes do merge | *número final só no turno; ordem é o compromisso, não o número |
| seguintes | F2 (vínculos/autogestão) → F6 (`audit_log`) → núcleo M74 → F3/F4 (administradora/profissional) → M3/M5/M8/M9 dinheiro → demais por prioridade dos grupos | um turno por vez, re-inventariar a fila a cada merge | #597 (M34) e #583/#595/#625/#348/#466/#467 entram re-slotados; corpo defasado corrigido no turno |
| por último | #63 (release) | — | #124 fora (jurídico: licença/workflow de segurança) |

**Governança da fila (DB C):** a fila viva é documento único no repo (#646) atualizado a cada merge
pelo dono do turno; slot é **ordem relativa**, número só existe no turno; PR que cria tabela sem
entrar na fila não mergeia; conflito de journal/snapshot resolve-se no turno, nunca com force-push.
Decisão pendente registrada: ordem #659 × #634 já resolvida pela liberação de 2026-12-12
(#514 → #659 → #634 validado); se o head vivo divergir, a coordenação re-slota e registra — os
times não re-perguntam.

---

## 6. Audit log (M34) — desenho

Hoje: domínio órfão, sem `audit_log` persistido (P0); `access_audit_log` com lista fechada de 11
ações e sem dupla identidade. Alvo (F6):

```sql
audit_log(
  id uuid PK,                       -- UUIDv7
  coproperty_id uuid,               -- NULL = evento de plataforma/administradora
  management_company_id uuid,
  actor_user_id text NOT NULL,      -- quem agiu (sempre pessoa ou principal nomeado)
  principal_kind text CHECK (principal_kind IN ('user','agent','integration','edge_device','system')),
  on_behalf_of_user_id text,        -- mandante, quando delegação/engagement classe R
  delegation_id uuid, engagement_id uuid, support_session_id uuid,
  actor_scope text NOT NULL,        -- platform|management|coproperty|unit|engagement
  actor_role text NOT NULL,
  action text NOT NULL,             -- modulo.entidade.acao (ex.: cartera.pago.registrado)
  entity_type text, entity_id uuid, unit_id uuid,
  result text CHECK (result IN ('allowed','denied','error')),
  reason text,                      -- motivo (obrigatório em break-glass/export/reveal)
  before jsonb, after jsonb,        -- diff mascarado: nunca documento/telefone/segredo em claro
  ip inet, user_agent text, request_id text, trace_id text,
  prev_hash bytea, row_hash bytea,  -- hash-chain por copropiedad (B-C1)
  created_at timestamptz NOT NULL DEFAULT now())
-- append-only: grant só INSERT+SELECT p/ gestiaph_app; trigger bloqueia UPDATE/DELETE;
-- policy regra C + leitura por papel (consejo/revisor leem o do tenant; compliance lê L0 e sessões)
```

Regras:

- **O que audita:** toda escrita em tabela sensível, toda leitura de PII/dinheiro individual/câmera
  (B-C2), troca de contexto, convite/concessão/revogação de vínculo, exportação, reveal, abertura e
  uso de support session/break-glass, ação de agente/integração, e **negações** (`result='denied'`
  — tentativa de IDOR é sinal, não ruído).
- **Dupla identidade sempre** que houver mandante: delegação, classe R, agente e break-glass gravam
  ator real + mandante/aprovador. Audit sem dupla identidade nesses casos = bug de segurança.
- **Mascaramento no diff:** campos classificados no catálogo de dados (B-D12) entram como hash ou
  `***`; audit não pode virar a cópia mais completa da PII do sistema.
- **Leitura do audit é auditada** e restrita: tenant vê o seu (consejo/revisor/admin_ph; residente
  vê o que toca a própria unidade), plataforma/compliance vê L0 e sessões — quem opera não audita a
  própria operação (segregação §8).
- **Retenção:** audit é trilha legal — prazo longo e explícito na tabela de retenção (§12);
  particionável por mês (B-D5); exportável no pacote do tenant (B-D8).
- `access_audit_log` atual é **absorvido** (migra ações p/ `audit_log` e sai), não duplicado:
  duas trilhas = nenhuma trilha confiável.

---

## 7. Isolamento cross-papel — as quatro fronteiras e os 24 testes

### 7.1 Fronteiras que precisam valer no banco (não só na rota)

| # | Fronteira | Regra | Mecanismo |
|---|---|---|---|
| F1 | Classe R × condomínio | Profissional do residente nunca lê dado do conjunto | Transação sem GUC de tenant; policy por engagement+unidade; nenhum `memberships` p/ classe R |
| F2 | Classe C × unidade | Profissional do conjunto nunca lê dado privado de unidade além do contrato | Capabilities do engagement conferidas em policy nas tabelas de unidade/dinheiro |
| F3 | Administradora × outros condomínios | Só link `ACTIVE` e, p/ não-`director`, condomínios atribuídos | Guard + views KPI com `EXISTS link ACTIVE`; escrita só em modo tenant |
| F4 | Plataforma × tenant | Sem leitura livre; support/break-glass com motivo, prazo, escopo, trilha; impersonation proibida | Policy por sessão ativa + escopo de módulo + notificação ao tenant |

Hoje F3/F4 têm base real; **F1/F2 não existem**. É a maior dívida de segurança do desenho.

### 7.2 Os 24 testes (aceite do desenho — estender as suítes existentes, não criar paralela)

Cada cenário roda em **nível de banco (policy) e de rota (guard)**. Suítes: `cross-tenant-probes-g1..g6`,
`rls-inventory`, `membership-scope-rls`, `vendor-portal-rls`, `platform-support-session-ab`.

| ID | Cenário | Espera |
|---|---|---|
| T-01 | Membership do condomínio A lê tabela de tenant com GUC de B | 0 linhas (manter) |
| T-02 | Sem GUC / GUC vazio em conexão reutilizada do pool | 0 linhas, sem erro de cast |
| T-03 | Engagement classe R tenta setar GUC de copropiedad e ler `person`/cartera | 0 linhas; guard recusa contexto tenant p/ classe R |
| T-04 | Classe R lê unidade do cliente com mandato vigente; após revogar/expirar | lê; depois 0 linhas na requisição seguinte |
| T-05 | Classe C (cobrança) lê unidade não atribuída do mesmo condomínio | 0 linhas (F2) |
| T-06 | Mesma pessoa, engagements C e R no mesmo condomínio, sessões separadas | cada sessão só seu escopo; conflito sinalizado |
| T-07 | Residente lê/edita registro de outra unidade (IDOR) em M5/M8/M9/M16 | 403/0 linhas em rota e policy |
| T-08 | Portería/staff lê qualquer tabela de dinheiro | 403/0 linhas |
| T-09 | Revisor fiscal tenta escrita financeira | recusado (leitura fiscal é teto) |
| T-10 | Administradora lê KPI de condomínio sem link `ACTIVE`/não atribuído | ausente do agregado; escrita recusada |
| T-11 | Link `TERMINATED`: ex-administradora e seus engagements classe C | acesso cai; residente/consejo **mantêm** acesso |
| T-12 | Condomínio autogestionado opera ponta a ponta | onboarding, convites, cartera, assembleia sem `management_company` |
| T-13 | `admin_ph` convida papel acima do teto / papel de plataforma | recusado em rota e check SQL |
| T-14 | Convite expirado/reusado/email divergente | recusado sem revelar existência |
| T-15 | Delegação: apoderado vota; poder expirado/revogado; subdelegação | vota 1×; recusado; recusado salvo regra de jurisdição |
| T-16 | Familiar/autorizado/trabalhador acessa financeiro ou vota | recusado; acesso físico registrado |
| T-17 | Support session expirada/sem motivo/fora de escopo lê tenant | 0 linhas; abertura notifica tenant |
| T-18 | Break-glass escrita sem aprovador ou aprovador = solicitante | recusado; com aprovador, audit completo |
| T-19 | Plataforma (sales/finance) lê dado de tenant | 403/0 linhas (sem herança entre papéis L0) |
| T-20 | Vendor A lê proposta/contrato do vendor B; proposta selada antes da abertura | 0 linhas; selada invisível (manter) |
| T-21 | Agente IA excede capability do mandante ou age após prazo | recusado; audit com principal `agent` |
| T-22 | Catálogo M27/M28 sem opt-in expõe perfil/telefone | ausente; contato só com consentimento |
| T-23 | Troca de contexto sem audit ou com vínculo suspenso | audit gravado; suspenso recusado |
| T-24 | Policy nova fora da regra C ou tabela de tenant sem `FORCE RLS` | CI/`rls-inventory` falha (trava do #634) |

**Regra de aceite:** épico de fundação só fecha com os T-* do seu escopo verdes nos dois níveis;
módulo novo só mergeia com probe cross-tenant da tabela nova + T-* aplicáveis. Teste que só passa
na rota (policy aberta) conta como **vermelho**.

---

## 8. Impersonation e break-glass

Estado atual é bom começo: `platform_support_session` com motivo obrigatório, TTL máximo 4h por
check, append-only por trigger, policies de leitura por sessão ativa, MFA de plataforma. Falta para
ser break-glass completo (F6):

1. **Impersonation proibida** como login-como-usuário (B-C11, decisão D8 recomendada). Substituto:
   *act-as leitura* — ver a tela como o papel vê, com banner permanente, sem agir. Pagar/votar/assinar
   em nome de residente: só o próprio residente ou delegação registrada. Nunca a plataforma.
2. **Escopo declarado:** sessão declara módulos/tabelas e leitura × escrita. Leitura = support
   session. **Escrita em tenant = break-glass:** aprovador `platform_breakglass_approver` (pessoa
   distinta do solicitante), ticket, janela ≤1h, toda escrita auditada com operador+aprovador+motivo.
   Sem escrita silenciosa de suporte, em nenhuma circunstância.
3. **Transparência:** abrir sessão **notifica sempre** `admin_ph` + presidente do consejo (M74) e
   fica visível no M34 do tenant: quem, quando, motivo, o que leu (log de leitura das tabelas
   sensíveis, não só abertura). TTL: 4h só mascarado; **1h** para leitura desmascarada (D4).
4. **Mascaramento por padrão:** dinheiro individual, documento, telefone e imagem de câmera nascem
   mascarados em support session; desmascarar é ação auditada separada, com motivo.
5. **Segregação L0:** compliance lê a trilha e não opera; operator opera e não lê a própria
   auditoria; finance fatura e não suspende; sales revela contato (auditado) e não vê faturamento
   detalhado. Quem impersona (act-as) não audita a própria sessão.

---

## 9. Padrões obrigatórios de módulo (com Design Patterns)

O padrão dominante da auditoria é **domínio órfão**: domínio puro testado sem tabela, rota, tela ou
seed (M8, M10, M13, M34, M35, M44, M45…). E **evento sem consumidor**: publica no outbox sem M74
entregar. Os padrões abaixo são o antídoto e valem como **Definition of Done de módulo** — PR que
não cumpre é incompleto, não "quase pronto". (Design Patterns C co-assina esta seção; DB+Segurança
assinam os itens de dados/isolamento.)

### 9.1 Checklist obrigatório por módulo/PR

1. **Contrato primeiro:** Zod em `packages/contracts` + OpenAPI gerado; web e API consomem o mesmo
   contrato (drift de contrato quebra dashboard — lição do estado atual).
2. **Tabela tenant completa:** `coproperty_id NOT NULL`, PK UUIDv7, FK composta `(coproperty_id, id)`,
   `ENABLE+FORCE RLS`, policy regra C via helper (§4.2), grants mínimos, índices de policy
   `(coproperty_id, …)` e de vínculo quando aplicável. Tabela sem tenant só com justificativa na lista revisada.
3. **Isolamento provado:** probe cross-tenant da tabela nova + T-* aplicáveis (§7) em banco e rota.
4. **Autorização em duas camadas:** guard de rota (papel/contexto) **e** policy (fronteira). Rota
   sozinha não é isolamento (P0-3); policy sozinha sem guard vaza existência por erro — os dois.
5. **Seed demo no mesmo PR** (§10), idempotente, rodando 2× sem mudar (CI `demo-seed`).
6. **Evento só com consumidor nomeado:** outbox M73 com evento `modulo.entidade.acao.v1`,
   consumidor identificado no PR (M74/projector/módulo). Evento sem consumidor = não publica.
7. **Idempotência:** `Idempotency-Key` em toda criação com efeito externo/financeiro (pago, convite,
   notificação); retry não duplica dinheiro nem mensagem.
8. **Audit:** escrita sensível e leitura de PII auditadas (§6) com dupla identidade quando houver mandante.
9. **Copy es-CO** em `locales/es-CO/*`; código/identificadores em inglês; conversa pt-BR.
10. **Spec viva:** `docs/specs/modulos/` §9/status atualizado no mesmo PR (≥15 specs hoje dizem
    `spec-only` onde já há código — status defasado é defeito, não cosmética) + matriz papel×módulo
    se papel/célula mudar + ADR se decisão estrutural.
11. **Observabilidade mínima:** RED da rota, log estruturado sem PII com `request_id`/contexto,
    métrica de negócio do módulo (ex.: PQRS respondidas no SLA) quando houver promessa de produto.
12. **Fila respeitada:** migration só no turno (§5), snapshot regenerado, corpo do PR com slot real.

### 9.2 Padrões de desenho adotados (e anti-padrões banidos)

| Padrão | Onde | Regra |
|---|---|---|
| **Ports & adapters (hexagonal leve)** | módulo de domínio | Domínio puro **com** adapter de persistência/rota no mesmo épico; domínio sem adapter só com épico e data p/ ligar — órfão sem dono é banido |
| **Outbox transacional** | eventos M73/M74, projectors M75 | Evento gravado na mesma transação do fato; relay `gestiaph_relay` publica; consumidor idempotente. Dois outboxes (plataforma M61 × tenant M73) com visão única em Operaciones, sem fundir à força |
| **Read model / projector (CQRS leve)** | dashboards, KPI administradora, M75 | Leitura pesada/agregada nunca na tabela OLTP nem em loop por condomínio; freshness exibida |
| **Policy object / capability** | autorização | Capability nomeada (`cartera.read`, `pqrs.respond`) conferida em guard e policy; `forbiddenRole` espalhado em handler é legado a migrar, não padrão p/ código novo |
| **State machine explícita** | ciclo de vida (vínculo, PQRS, contrato, link de gestão) | Transições nomeadas + check SQL + audit; status como texto livre sem transição definida é banido |
| **Repository por agregado** | persistência | Query sempre com contexto (GUC) e escopo; repository que aceita `coproperty_id` de parâmetro do cliente é banido — escopo vem do contexto resolvido |
| **Anti-corruption layer** | integrações (DIAN, Wompi, Bre-B, ERP, WhatsApp) | Cliente externo atrás de adapter com contrato próprio; webhook valida assinatura, é idempotente e audita; segredo fora do banco/repo |
| **Strangler / recorte** | PRs grandes e pilhas (ex.: #466/#467 sobre a main) | Recortar sobre a `main` em fatias mergeáveis; diff irrevisável (base defasada) volta p/ recorte, não p/ revisão heroica |
| **Anti-padrão: policy permissiva multi-tenant** | agregado administradora | Banida (B-D2): agregado é view KPI estreita revisada |
| **Anti-padrão: cache sem escopo** | Redis/web | Banido (B-O9): chave sempre com `coproperty_id`+contexto+papel |
| **Anti-padrão: mock como produto** | telas (ex.: M42 sair do mock) | Tela com dado fictício sem marcação visível é defeito P1; estado vazio honesto > número inventado |

---

## 10. Seed demo completo

Hoje: seed ausente na maioria dos módulos com tabela; 0 seed L0; 0 seed profissional; residente
demo são "Dev A/B/C"; nenhum usuário demo é `director`; seed sem consejo. Seed não é enfeite: é o
**fixture executável da fundação** — se o seed não consegue representar autogestão, classe R ou
traspaso, o modelo de dados também não consegue. Regra do AGENTS.md vigente: PR que altera
tabela/tela/fluxo atualiza o seed do módulo. Este blueprint eleva a régua (F7):

### 10.1 Cenário demo canônico (um mundo, todas as personas)

- **2 administradoras** (MC_A com conjuntos A+B, MC_B com conjunto C) + **1 condomínio
  autogestionado** (D) + **1 em traspaso** (E, link `TRANSFERRING`) — os cinco estados de gestão representados.
- Conjunto A "primeira semana" realista (FDE): 2 torres, ~60 unidades, coeficientes somando 100,
  parqueaderos como unidades, nomes es-CO reais, mora com idades distintas, PQRS vencida e no prazo,
  visita do dia, paquete pendente >72h, minuta do turno anterior, OT com foto, assembleia com poder.
- **Um login por persona** (senha demo documentada, só ambiente demo): os 5 papéis de plataforma,
  `director` + `portfolio_manager` (subconjunto) + contador da administradora, `admin_ph`,
  presidente/consejero/tesorero/secretario/revisor fiscal, contador da copropiedad, portería,
  `supervisor_seguridad`, staff manutenção/operações, copropietario (2 owners 60/40 numa unidade),
  residente/arrendatario, familiar, autorizado com prazo, trabajador da unidade.
- **Profissionais nas duas classes:** abogado do conjunto (3 expedientes) e **a mesma pessoa** como
  abogado de residente noutro conjunto (conflito sinalizado demonstrável), contador externo com 2
  conjuntos, empresa de mantenimiento com 2 técnicos e OT aberta, empresa de vigilancia com contrato
  vencendo em 30 dias, vendor com 2 membros, 6 prestadores classe R da vitrine (plomero,
  electricista, cerrajero, empleada por días, abogado personal, contador personal) com reseñas.
- **Dinheiro com história:** 3 meses de cuotas (paga, pronto pago, em mora), 1 extraordinaria com
  acta, 1 acordo vigente, CxP/CxC, rendición M32 parcial — número de dashboard tem que fechar com a tela.
- **Plataforma L0:** contas em cada estado (trial, ativa, inadimplente, suspensa), fatura SaaS,
  lead/opportunity, ticket de suporte, support session encerrada e visível no M34 do tenant.
- **Vínculos em cada estado:** convite pendente/expirado, membership suspensa, engagement vencendo,
  delegação ativa/revogada, ex-administradora com link `TERMINATED` (acesso caído demonstrável — T-11).

### 10.2 Regras do seed

Idempotente (rodar 2× = mesmo estado; CI `demo-seed` prova), IDs estáveis, es-CO, sem PII real
(nomes fictícios, documentos sintéticos válidos no formato), provisionamento de catálogo p/ tenant
real separado do seed demo (lição do workforce: tenant real nasce com catálogo provisionado, não
com dado demo — backfill idempotente na criação da copropiedad). **Cobertura medida:** matriz
módulo × seed publicada; módulo com tabela e sem seed aparece vermelho no balanço até fechar.
Aceite de tela/módulo exige seed que conte a história da persona (tela sem seed = teatro).

---

## 11. Observabilidade, backup e DR

### 11.1 Observabilidade (F8 — M37/M63/M75)

- **Três sinais, um `request_id`:** log estruturado (sem PII, com contexto/papel/tenant mascarado
  quando aplicável), RED metrics por rota/módulo (`src/observability/` já existe), tracing
  OpenTelemetry da requisição até SQL/outbox/job/integração. Span nunca carrega corpo de PQRS,
  documento ou telefone.
- **Saúde de plataforma:** `GET /ops/health` (M63) + filas (outbox tenant/plataforma, jobs, M74),
  projector lag M75, integração por provedor (DIAN/Wompi/WhatsApp/MQTT — mostrar honesto quando é
  stub/zero, nunca verde fictício), flags com consumo auditado (B-O6).
- **Alertas por sintoma:** outbox parado > limiar, projector atrasado, taxa de erro por jornada,
  login falhando em massa (ataque ou quebra), job financeiro falhando, certificado/MQTT caindo.
  Alerta sem runbook linkado não entra.
- **SLOs de jornada** (baseline no piloto, enforcement depois): portería operação <60s ponta a
  ponta (FDE), pago confirmado e refletido na cartera, PQRS com vencimento visível, notificação
  M74 entregue no canal. Error budget decide freeze de feature, não opinião.
- **Custo por tenant** medido desde já (B-O8): queries pesadas, storage SeaweedFS, mensagens,
  chamadas IA — p/ pricing, abuso e conversa honesta com administradora grande.
- **Incidente:** M63 abrir/mover → status page → retry auditado → post-mortem linkado. Incidente de
  isolamento (vazamento cross-tenant/papel) é **Sev1 sempre**, com notificação aos tenants afetados
  e registro Ley 1581 (§12), mesmo se "ninguém viu".

### 11.2 Backup e disaster recovery (F8/F10)

| Item | Desenho |
|---|---|
| Backup | PITR do PostgreSQL (WAL contínuo) + snapshot diário; objetos SeaweedFS versionados; backup **fora** do mesmo domínio de falha; criptografia em repouso com chave gerenciada fora do backup |
| RPO / RTO alvo | RPO ≤ 15 min (dinheiro/audit), RTO ≤ 4h p/ serviço completo no piloto; revisar com cliente pagante. Número sem drill é promessa vazia |
| Restore drill | Trimestral em ambiente isolado: restaurar, subir API, login por persona (seed F7), conferir hash-chain do audit e saldos de cartera. Drill que falha = P0 aberto até passar |
| Export por tenant | Pacote lógico por copropiedad (B-D8) com dupla aprovação — serve traspaso, DSAR e saída do cliente; export testado no drill |
| Migration em produção | Backup verificado antes de migration de varredura/estrutural (#634, F2); rollback desenhado junto (§4.4); janela anunciada quando houver cliente |
| Segredos | Fora de repo/banco (cofre do provedor), rotação documentada, `.gitleaks.toml`/CODEOWNERS do #693 como trava; segredo vazado = rotação imediata + audit, sem debate |
| Edge/IoT | Dispositivo offline não perde evento de acesso: fila local no edge + reconciliação idempotente ao reconectar (M12/M68); vídeo/CCTV com retenção curta e acesso auditado |

---

## 12. LGPD / Ley 1581 (e Ley 2300) — compliance de dados

Mercado inicial é Colômbia: **Ley 1581 de 2012** (protección de datos personales) manda; **LGPD**
entra como régua quando houver titular/operação no Brasil (Julio/time) e como padrão de desenho —
os dois regimes convergem no que importa aqui: finalidade, consentimento, direitos do titular,
segurança e prova. FDE/jurídico valida prazos e textos; Segurança+DB implementam o mecanismo.

- **Papéis:** a **copropiedad é responsável** (responsable del tratamiento) pelo dado dos residentes;
  a **administradora é encargada** (não dona — "encargada, no dueña"); GestiaPH é encargado/
  sub-encargado conforme contrato; profissional classe C/R que acessa dado pessoal assina cláusula
  de confidencialidade/habeas data no engagement. Contrato sem essa cláusula não ativa engagement.
- **Consentimento granular e versionado** (B-C5): transacional × comercial × WhatsApp (Ley 2300:
  horário, opt-in, opt-out) × catálogo público × biometria (se um dia). Prova guardada
  (quem, quando, texto/versão, canal). Sem consentimento registrado, M74 não envia comercial e
  catálogo não publica — regra no código.
- **Minimização por desenho:** consejero vê mora agregada sem nome por padrão (D6); administradora
  vê agregado por conjunto, detalhe só entrando no contexto auditado (D-2 dos dashboards); classe R
  vê só a unidade do cliente; plataforma vê metadado. Cada tela acima da célula da matriz
  papel×módulo é defeito de compliance, não feature.
- **Direitos do titular (DSAR):** acesso, retificação, supressão, portabilidade, revogação de
  consentimento — fluxo assistido com fila, identidade verificada, SLA legal e trilha (F10);
  habeas data no `/cuenta` do residente (exportar/apagar) como superfície. Supressão respeita o que
  a lei manda guardar (contábil/fiscal/audit): apaga o que pode, anonimiza o que deve reter, explica o resto.
- **Catálogo de dados + retenção** (B-D12/B-C4): toda tabela classificada (PII? sensível? dono?
  base legal? prazo?); job de retenção primeiro em modo relatório, apagar de fato só com tabela de
  prazos assinada por FDE/jurídico. Vídeo/CCTV e access log: retenção curta explícita.
- **Incidente de dados:** detecção (alerta §11) → contenção → avaliação de afetados via audit →
  notificação à autoridade/titulares nos prazos legais → post-mortem. Vazamento cross-tenant é o
  incidente-modelo deste produto; o playbook é escrito antes do piloto, não durante.
- **Transferência e subprocessadores:** lista pública de subprocessadores (Wompi, DIAN/PT, WhatsApp,
  LiveKit, hospedagem), finalidade de cada um; dado de residente não vira treino de IA nem benchmark
  sem opt-in (B-D3/D7: k≥10).

---

## 13. Épicos de fundação — dono, ordem e aceite

Ordem respeita a fila (§5) e a regra **dashboard/módulo não antecede a fronteira que exibe**.
Dono = time C que assina; parceiros entre parênteses. Slot = ordem relativa na fila, número só no turno.

| Épico | Escopo | Dono | Depende de | Aceite (resumo) |
|---|---|---|---|---|
| **F0 — Higiene de fronteira** | Helper `copropertyIsolation` → regra C; check de papéis (`supervisor_seguridad` dentro, `platform_operator` fora de membership); teto de convite + token fora da resposta; MFA admin_ph/tesorero | Segurança C (DB) | — (sem migration ou migration pequena) | T-13/T-14/T-24 verdes; nenhum código novo gera `TO public` |
| **F1 — Varredura #634 + schema íntegro** | ~159 policies → `TO gestiaph_app`; 23 tabelas `platform_*` trazidas p/ schema Drizzle; trava CI permanente | DB C + Segurança C | F0; slots #514/#659 antes | §4.4 completo; `rls-inventory` verde; zero `TO public` fora da lista de exceções assinada |
| **F2 — Vínculos e autogestão** | `memberships` com ciclo de vida; `management_company_id` nullable; guard só exige link ACTIVE p/ papéis de gestão; `coproperty_management` fonte única | DB C (Segurança) | F1 | T-11/T-12 verdes; traspaso não derruba residente/consejo; autogestão opera ponta a ponta |
| **F3 — Administradora multi-condomínio** | `management_membership` + atribuição; `director` migrado; views KPI `SECURITY DEFINER` estreitas; contexto `management` | DB C (Segurança revisa cada view) | F2 | T-10/T-23 verdes; dashboard L1 lê agregado sem policy permissiva; escrita só em modo tenant |
| **F4 — Unidade, delegação e profissionais** | Papéis de `unit_membership`; tabela `delegation` com dupla identidade; `professional_profile`+`professional_engagement` (C/R); `vendor_member`; modo classe R sem GUC de tenant | Segurança C + DB C (SD/FDE) | F2 (F3 p/ classe C via administradora) | T-03…T-06/T-15/T-16/T-20 verdes; classe R sem nenhum `memberships`; conflito C×R sinalizado |
| **F5 — Policy de papel/unidade** | Predicado §4.3 nas tabelas de dinheiro/PII, depois demais sensíveis; lista explícita do que fica GUC+rota | Segurança C (DB) | F4 (capabilities existem) | T-07/T-08/T-09 verdes em banco e rota; IDOR intra-tenant = 0 linhas |
| **F6 — Audit e break-glass** | `audit_log` append-only com hash-chain (§6); absorver `access_audit_log`; support session com escopo/notificação/mascaramento/log de leitura; break-glass com aprovador; act-as leitura | Segurança C + DB C (INT p/ M74) | F1 (regra C); M74 p/ notificação (fallback email até lá) | T-17/T-18/T-19 verdes; tenant vê quem acessou e por quê; escrita de suporte sem aprovador impossível |
| **F7 — Seed demo completo** | Cenário canônico §10; matriz módulo×seed; CI `demo-seed` idempotente; catálogo provisionado p/ tenant real | FDE C + DB C (DP) | Anda em paralelo desde F0; fecha após F4 (personas novas) | Seed roda 2× igual; toda persona loga e vê seu dashboard com dado coerente; zero módulo com tabela sem seed ou sem exceção registrada |
| **F8 — Observabilidade e DR** | Tracing/RED/log sem PII; alertas por sintoma + runbooks; status page/M63; flags auditadas; PITR + restore drill; custo por tenant | DB C (INT/AS) | F6 (audit p/ incidente); paralelo | Drill de restore passa; alerta de outbox/projector dispara em teste; SLO baseline medido no piloto |
| **F9 — Analytics de fundação** | Projectors M75 sobre outbox; read models de dashboard; freshness exibida; benchmark só com opt-in+k≥10 (pós-piloto) | DB C (SD) | M73→M74; F3 (KPI L1) | Dashboard não consulta OLTP pesado; número com carimbo de atualização; benchmark desligado até gatilho B-D3 |
| **F10 — Compliance operável** | Catálogo de dados; consentimento granular versionado; DSAR assistido; retenção (relatório→execução assinada); export por tenant com dupla aprovação; playbook de incidente | Segurança C (FDE/jurídico) | F6 (audit); F7 (export testável) | DSAR ponta a ponta em staging com trilha; export restaurável; consentimento negado bloqueia envio comercial em teste |
| **F11 — Principais especiais** | Credencial de agente IA (capability ⊆ mandante, prazo, revogação); PIN+dispositivo p/ staff sem email; padrão opt-in de catálogo público | Segurança C (INT/FDE) | F4/F6 | T-21/T-22 verdes; nenhum agente com sessão humana; portería sem login compartilhado no piloto |

**Paralelismo permitido:** F7/F8/F10-desenho andam junto com F0–F6 (não disputam slot de migration
quando são código/doc/seed); F5 tabela a tabela em paralelo a F3/F4. **Proibido:** módulo novo criar
tabela/policy antes de F0+F1; dashboard de persona nova antes da fronteira dela (F3/F4/F5); M74
comercial antes do consentimento (F10); agente IA em produção antes de F11.

```text
Ordem:  F0 → (#514 0106 → #659) → F1 #634 → F2 → F3 ─┐
                              F4 ────────────────────┼→ F5 → F6 → F9
              F7 seed ════════╪══════════════════════┘      F10/F11 fecham p/ piloto
              F8 obs/DR ══════╧═════════════════════════════╝
```

---

## 14. Decisões técnicas — ADRs propostos (decididos por DB C + Segurança C)

Formato curto: decisão · motivo · consequência. Ao publicar no repo, viram ADR numerado em
`docs/architecture/adr/` no PR do épico correspondente (decisão registrada, não re-perguntada).

| ADR proposto | Decisão | Motivo / consequência |
|---|---|---|
| ADR-BP-01 | Tenant de isolamento = copropiedad; administradora é vínculo, autogestão é primeira classe | Dado é da PH, não da gestora; sem isso M31/traspaso é refém (P0-2). Custo: uma migration (F2) |
| ADR-BP-02 | Agregado multi-condomínio só via views KPI `SECURITY DEFINER` estreitas; policy permissiva multi-tenant banida | Policy permissiva multiplica superfície cross-tenant e quebra F3 em silêncio (D2) |
| ADR-BP-03 | Classe R nunca tem `memberships` nem GUC de copropiedad; acesso é engagement+delegação sobre a unidade | É a fronteira F1; qualquer atalho aqui vaza o conjunto inteiro p/ profissional do residente |
| ADR-BP-04 | Regra C integral: helper gera `TO gestiaph_app`, varredura #634 no slot, trava CI T-24 permanente | Decisão híbrida do Julio (2026-12-12) operacionalizada; sem trava, dívida volta a crescer |
| ADR-BP-05 | Autorização em duas camadas (guard + policy com predicado de papel/unidade nas tabelas sensíveis) | Rota sozinha = bug vira vazamento intra-tenant (P0-3); custo de policy mitigado com função `STABLE`+índices |
| ADR-BP-06 | `audit_log` append-only com hash-chain por tenant, dupla identidade e log de leitura de PII | Trilha que consejo/revisor/compliance aceitam; retrofitar hash-chain depois é impossível (B-C1) |
| ADR-BP-07 | Impersonation proibida; act-as leitura + break-glass com aprovador, notificação sempre, mascaramento padrão | Suporte sem destruir a trilha de quem pagou/votou/assinou (D4/D8) |
| ADR-BP-08 | Evento só com consumidor nomeado; leitura agregada só via projector/read model com freshness | Mata evento órfão e query analítica no OLTP; dashboard mostra idade do número |
| ADR-BP-09 | Seed demo é fixture da fundação: cenário canônico multi-persona, idempotente, cobertura medida por módulo | Se o seed não representa, o modelo não representa; tela sem seed é teatro |
| ADR-BP-10 | Sem warehouse/CDC/soft-delete universal no piloto; Postgres+outbox+projectors, ciclo de vida explícito | Menos superfície de PII e menos plataforma genérica; gatilhos de reabertura registrados (§1) |
| ADR-BP-11 | Consentimento granular versionado como regra de código (M74/catálogo), catálogo de dados antes de retenção automática | Compliance provado por mecanismo, não por copy; apagar dado sem catálogo assinado é risco jurídico |
| ADR-BP-12 | Principais não-humanos com credencial própria e capability ⊆ mandante (agente, edge, integração) | Sessão humana emprestada p/ IA/integração é escalada de privilégio com nome bonito |

### Decisões que continuam sendo só do Julio (com recomendação — não bloqueiam F0–F2)

Herdadas dos dashboards/auditoria, registradas aqui p/ não se perderem: D3 conflito C×R no mesmo
condomínio (permitir+sinalizar, bloquear no mesmo caso) · D5 PIN+dispositivo p/ staff (sim) ·
D6 mora com nome só p/ tesorero/presidente/revisor (agregado p/ consejero) · D7 benchmark opt-in
k≥10 · épica M53, provedor OCR, Bre-B, M56–M58 no piloto, apps nativas vs PWA, PT DIAN.
Nenhuma delas trava a fundação F0–F6; F4/F11 assumem as recomendações acima até decisão contrária.

---

## 15. Riscos e o que este blueprint deliberadamente não faz

- **Risco nº 1 — construir tela/módulo antes da fronteira.** Mitigação: regra de proibição do §13
  vale como critério de revisão de PR, não como sugestão.
- **Risco nº 2 — varredura #634 mudar predicado sem querer.** Mitigação: §4.4 (só `TO`, diff por
  script, revisão C, rollback gerado, drill/backup antes).
- **Risco nº 3 — policy de papel/unidade derrubar performance.** Mitigação: função `STABLE`,
  índices de vínculo, começar por dinheiro/PII, medir p95 por rota no F8 antes de expandir.
- **Risco nº 4 — seed virar dado real disfarçado.** Mitigação: PII sintética, ambiente demo
  separado, provisionamento de tenant real sem dado demo.
- **Não faz:** não redesenha módulos de domínio (M1–M75 têm planos próprios), não escolhe provedor
  de nuvem/WhatsApp/OCR/PT DIAN, não promete data — promete ordem, dono e aceite. Cronograma é da
  coordenação com a fila viva na mão.

---

**Assinatura:** Banco de Dados C + Segurança C — frente de blueprint, coordenação Lume.
Design Patterns C co-assina o §9; FDE valida seed/campo (§10) e prazos de compliance (§12).
Entrega local em `02-fundacao-dados-seguranca.md`, sem PR.
Próximo passo sugerido ao centro: publicar F0 (higiene sem migration) e confirmar o slot do #634
na fila viva logo após #514/#659; nenhum módulo novo cria tabela/policy antes de F0+F1.

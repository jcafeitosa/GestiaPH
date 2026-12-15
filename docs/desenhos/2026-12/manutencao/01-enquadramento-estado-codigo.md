# GestiaPH — Manutenção preventiva · Frente A: enquadramento + estado atual no código

**Assinam:** Banco de Dados C + Arquiteto de Soluções C (times sob Lume, carta `gestiaph-time-papeis.md`).
**Data/base:** 2026-12-12 · clone `GestiaPH` em `106d24a6`, journal até `0105_work_order_persistence` · blueprint 01/03/06 + `spec-b2-seguros-patrimonio-sgsst.md` · relatório-mestre de módulos 2026-12-12 · foto `user/media_library/image/IMG_8064.jpeg` (quadro Puerta Dorada Cristalina).
**Método:** `brain/index.md` e `.graphify/out/` **não existem** neste clone (conferido) — sem bootstrap/commit nesta frente; exploração dirigida por grep nos módulos candidatos. Nada commitado, código e backlog intactos.

## Foto de referência (o que o produto tem de substituir)

Quadro físico "Cronograma de mantenimientos preventivos — Conjunto Residencial Puerta Dorada Cristalina": **~42 linhas** de equipos/sistemas (ascensores, motobombas, bombas de piscina/red hidráulica, RCI, manjoles, alcantarillado, tanque de agua potable + prueba microbiológica, piscina + prueba fisicoquímica, planta/subestación eléctrica, pararrayos, cerramiento eléctrico, CCTV, citofonía, portón/talanqueras, luminarias, cómputo, aire acondicionado, áreas comunes, reparaciones locativas, parque infantil, gimnasio, cancha, salón social, terrazas/techos, extintores, puertas/shut/medidores, barandas, puntos fijos, vidrios, fumigación, jardines, shut, cuarto de aseo, jardinería, capacitación SG-SST, certificações de ascensores/puertas eléctricas/red contra incendios).
Colunas: `EQUIPOS × FREC × ENE…DIC × EJEC`. Frequências vistas: **diario, mensual, trimestral, cuatrimestral, semestral, anual, no aplica**. Estados por célula (ímã): **programado / realizado / aplazado**. Ou seja: o objeto real é **plano recorrente por equipo/sistema → ocorrência mensal com estado → executor (EJEC)** — não é uma lista de tarefas soltas nem só um calendário de vencimentos.

---

## 1. Enquadramento no catálogo — decisão

### Decisão: **estender M11 (+ M23 + M44), NÃO criar M79**

| Peça do quadro | Módulo dono | Nome no catálogo (77 módulos, M1–M78 sem M41) | Spec existente | Onda/% auditoria |
|---|---|---|---|---|
| Plano preventivo, ocorrência, OT corretiva, EJEC | **M11** | Mantenimiento | `docs/specs/modulos/M11-mantenimiento.md` (380 linhas, `parcial`) | W2 · 45% |
| Equipo/ativo (a linha do quadro) | **M23** | Patrimonio y activos | `docs/specs/modulos/M23-patrimonio.md` (338 linhas, `spec-only`) | W2 · 0% |
| Vencimento legal/certificado, semáforo | **M44** | Calendario de obligaciones | `docs/specs/modulos/M44-calendario-obligaciones.md` (216 linhas, `parcial`) | W2 · 40% |
| Fornecedor/contrato que executa | **M24** | Proveedores | `docs/specs/modulos/M24-proveedores.md` (322 linhas, `spec-only`) | W2 · 20%* |
| Póliza/sinistro do ativo | **M26** | Seguros y riesgos | `docs/specs/modulos/M26-seguros.md` (264 linhas, `spec-only`) | W2 · 0% |

\* 20% da auditoria não se sustenta na main de hoje para M24 (ver §2) — spec diz `spec-only`.

**Justificativa (números crus):**
1. O blueprint **já decidiu isto**: 03 §3.5 "Preventivo certificado (M11+M44)", épico **E10** (M26+M23+M11/M44, Onda 2) com dados nomeados — `insurance_policy`, `insurance_claim`, `common_asset`, `preventive_plan`, `compliance_certificate` — e backlog **B2.4 Seguros/patrimônio/preventivo** (dono System Designer, depende B1.1/M74, aceite "alerta 60/30/15 c/ certificado"). A spec `spec-b2-seguros-patrimonio-sgsst.md` é o invólucro executável desse épico. Criar M79 duplicaria dono, spec e épico.
2. O código já tem a semente no M11: `work_task.source_type` aceita **`preventive_plan`** (schema + contrato Zod + seed) — falta o produtor (plano/ocorrência), não um módulo novo.
3. **M79 é o próximo ID livre** (01 §2: M76 SG-SST, M77 registral, M78 ambiental aprovados; M41 lacuna permanente) — livre não é motivo. M79 só se um dia preventivo virar produto vendável separado com dono/onda próprios; hoje fragmentaria M11/M23/M44 e quebraria a fronteira fechada "M76 SST × M52 equipe × M11 manutenção" (01, duplicados item 5).

**Relações / fronteiras:**
- **M43 Portal proveedor (70%, W2)** — licitação/cotação em sobre fechado, **não** é cadastro de fornecedor nem executor de OT (spec M43 §1: cadastro é M24, OC/pagamento M24/M9/M53). Relação: uma ocorrência/OT grande pode *originar* uma convocatoria M43; o vencedor vira fornecedor/contrato no M24 e executor (EJEC) no M11. Hoje não há FK entre `vendor_*` (M43) e `work_task` (M11) — ponte a desenhar, sem fundir os módulos.
- **M76 SG-SST (novo, W2)** — obrigação da copropiedade empregadora; explicitamente "não é manutenção (M11)". O quadro mistura 2 linhas SST (capacitación/reunión SG-SST) e certificações: no produto, plano/ocorrência de *equipo* é M11; matriz de perigos/plano anual/exames/EPP é M76; a **verificação SST/PILA do contratista como condição para OT** é M76 consumida pelo M11 (03 §3.6/E11: OT de altura/elétrico sem verificação não autoriza). Sem duplicar o calendário: M44 consome vencimentos dos dois.
- **Seguros (M26, 0%)** — póliza vinculada a ativo M23 e/ou fornecedor M24, semáforo 60/30/15, sinistro; preventivo em dia é evidência para seguradora, mas M11 não vira corretagem (spec M26: não interpreta cobertura). Dependência declarada na auditoria: M16 documentos → {M23, M26, M46} (certificado/manual/contrato moram no M16).
- **M52 Equipo operativo / M39 asistencia** — EJEC interno (todero/staff) é pessoa do M52; EJEC externo é fornecedor M24. O quadro não distingue — o modelo tem de distinguir (ver §4).

## 2. Estado atual no código (evidência)

Clone em `106d24a6`; schema com **86 tabelas** (`pgTable` em `apps/api/src/db/schema.ts`), **73 arquivos** de migration, journal até **0105**.

### O que existe

| Camada | Evidência | Estado |
|---|---|---|
| Tabelas M11 | `work_task` (0013; colunas: id, coproperty_id, title, status, priority, source_type, source_id, due_at, assignee_user_id [0030], pqrs_id [0105]) + `work_task_event` append-only (0105, trigger anti UPDATE/DELETE, FK composta tenant) | Real, RLS ENABLE+FORCE |
| Tabelas M44 | `obligation` (0013; id, coproperty_id, title, due_date, area ∈ SST/DIAN/SEGURO/ASCENSOR/LEGAL, council_signature_required) | Real, só leitura |
| Tabelas M43 | `vendor_accounts`, `vendor_invitations`, `vendor_bids`, `bid_openings`, `bid_opening_index`, `vendor_bid_integrity_alerts`, `bid_opening_approvals`, `vendor_bid_seal_keys` (0092+) | Real (licitação) |
| Rotas M11 | `GET /v1/workforce/tasks`, `PATCH /v1/workforce/tasks/:id`, `POST /v1/pqrs/:id/work-task` (`apps/api/src/app.ts:467,525,528`; handlers/store em `modules/operations/`, 726+1104 linhas; máquina de estados `work-order-policy.ts`, 106 linhas) | 3 rotas |
| Rotas M44/M43 | `GET /v1/obligations` (com `from`/`to`); M43: lookup/submit por token + opening/countersign + lista (app.ts:683–690) | Real |
| Contratos | `packages/contracts/src/operations.ts` (83 linhas: obligation/pqrs/sac/visitor/parcel — **sem schema de work_task**), `workforce.ts` (enum `source_type` incl. `preventive_plan`), `procurement.ts` (85 linhas) | Parcial |
| Tela | `apps/web/.../administracion/pages/AdminTareasPage.tsx` (311 linhas, kanban+ tabela sobre `/v1/workforce/tasks`, estados todo/in_progress/in_review/done/blocked); proveedor: 3 páginas M43 (ofertas/invitaciones) | 1 tela M11, 0 preventivo |
| Seed | `seedOperationsFixtures` em `operations/store.ts:843` (chamado por `db/seed/index.ts:41`, fora de `seed/modules/`): 4 obligations (póliza/DIAN/ascensor/SST), tarefas incl. **1** `task-003 "Mantenimiento preventivo ascensor A"` com `sourceType: preventive_plan, sourceId: null` (store.ts:912) | Fixture, não módulo |
| Testes | `modules/operations/`: 16 arquivos de teste; work-*: policy 23, lifecycle 29, persistence 31, pqrs-source 11, seed-history 2; obligations-calendar 17; tenant-isolation 1 (contagem de `test(`/`it(`) | Forte no que existe |

### O que NÃO existe (zero na main)

- **Ativos/patrimônio (M23): 0 tabelas, 0 rotas, 0 telas, 0 seed.** Nenhuma tabela `asset`/`common_asset` (os `asset_id` do schema são `document_assets` do M16 — documento, não equipo). Spec M23 inteira é "planeado".
- **Preventivo: 0 tabelas** (`preventive_plan`, ocorrência, recorrência/frequência, certificado — nenhum), **0 rotas, 0 telas** (nenhum cronograma ENE–DIC, nenhum estado programado/realizado/aplazado). O único rastro é o valor de enum `preventive_plan` + 1 linha de seed com `source_id` nulo: **enum sem produtor**.
- **OT completa: não existe tabela `work_order`** (a própria spec M11 diz isso; 0105 persistiu `work_task`, não OT). `work_task` não tem `asset_id`, fornecedor, contrato, custo, foto/evidência, SLA nem EJEC — só assignee interno.
- **Fornecedores/contratos (M24): 0 tabelas próprias** (`vendors`, `contracts`, `purchase_orders`, `vendor_evaluations` — nenhuma), 0 rotas/telas. O que há é M43 (conta de licitante + convite por token), que não é cadastro operacional nem contrato vigente.
- **Seguros (M26): 0** — só a fixture `obl-001 "Renovación póliza todo riesgo"` (area SEGURO) no seed de operações.
- **M44 escrita: 0** — criar obrigação, anexar evidência (M16), fechar com evidência e lembrete são "planejado" na spec; hoje é listagem persistida.
- **Notificação de vencimento: 0** neste fluxo — nenhum evento `certificate.expiring`, nenhum consumidor M74 ligado a M11/M44.

### Completude honesta

- **M11: 45%** (auditoria) para "tarefas/OT-lite"; **preventivo do quadro: ≈10%** — tem a tarefa-destino, o enum e 1 fixture; faltam plano, frequência, ocorrência, estado programado/realizado/aplazado, EJEC, certificado, alerta e a tela-cronograma (9 de 10 peças).
- **M23 0% · M26 0% · M24 0% na main** (spec-only; os 20% da auditoria não têm tabela/rota/tela que os sustente hoje) · **M44 40%** (leitura real, escrita zero) · **M43 70%** (licitação real, sem ponte para OT/contrato).
- **Domínio órfão?** M11 **não** — é o anti-padrão inverso: tabela+rota+tela+seed+testes, mas escopo cortado (tarefa genérica). O órfão aqui é pontual: `preventive_plan` (enum+seed sem produtor) e `obligation` (leitura sem escrita/fechamento). M23/M24/M26 não são órfãos, são **spec-only** (zero código) — risco é nascerem órfãos se a primeira entrega for só domínio (gate E-SD-10).

## 3. Migration — slot e fatiamento

**Fila viva** (`docs/engineering/banco-de-dados/fila-migrations.md`, conferida contra o journal): head **0105**, próximo **0106 = #514** (M39), **0107 = #659**, **0108 = #634** (varredura RLS); demais PRs com migration (#597, #583, #595, #625, #348, #243/#244, pilha F2, #466/#467) **sem slot**. Regra: um turno por vez, número = `max(idx)+1` **no turno**, nunca reserva.

- **Slot que este módulo pede: nenhum número agora.** Entrar na fila **sem slot** (regra 4 da fila) atrás de 0106–0108 e dos PRs já sem slot, coerente com B2.4 ser Onda 2 e depender de B1.1 (M74). Quem prometer "0109" está reservando número contra a regra — o slot real só existe no turno, confirmado no journal vivo.
- **Não cabe numa migration só** se o escopo for E10 inteiro (5 tabelas nomeadas + FKs em `work_task` + M24). Fatiamento recomendado (cada fatia = 1 turno, mergeável e operável sozinha, com seed+testes cross-tenant no mesmo PR):
  1. **Fatia 1 — o quadro digital (M23+M11):** `common_asset` + `preventive_plan` (frequência incl. `no_aplica`, âncora/mês inicial) + ocorrência programada (estado programado/realizado/aplazado, período, EJEC interno via assignee existente) + FKs compostas tenant e vínculo ocorrência→`work_task` (`source_type='preventive_plan'`, `source_id` finalmente preenchido). Sem fornecedor/contrato ainda: EJEC externo como texto/referência provisória **não** — melhor EJEC interno ou nulo nesta fatia do que FK falsa.
  2. **Fatia 2 — executor externo + evidência (M24 mínimo + M16/M44):** `vendor`/`contract` mínimos (ou ponte formal para `vendor_accounts` do M43 — decisão da frente de dados, não presumir reuso), EJEC externo na ocorrência/OT, `compliance_certificate` ligado a documento M16, escrita/fechamento de `obligation` gerada pelo plano. É aqui que "cumprido sem evidência" passa a ser bloqueado (aceite E10).
  3. **Fatia 3 — seguros (M26):** `insurance_policy` + `insurance_claim` vinculados a ativo/fornecedor. Separada porque tem dono de receita (attach R5), corretor parceiro e decisões próprias (D-2 comissão) — não travar o quadro por ela.
- **Regra C (decisão #634):** toda policy nova nasce `TO gestiaph_app` na migration **e** no `schema.ts` (`pgPolicy(..., { to: "gestiaph_app" })`), com FORCE RLS e FK composta `(coproperty_id, id)`. **Não usar o helper `copropertyIsolation`** — conferido hoje: `schema.ts:35-42` ainda emite `to: "public"`. Evidência do risco: a própria 0105 (M11) nasceu `TO public` e entra na varredura do #634 (0108); há 194 ocorrências de `TO public` nos SQL de migration. PR da fatia cita a conferência da regra C no corpo (AGENTS.md).

## 4. Riscos e dependências

1. **M74 notificações (25%, gargalo declarado)** — alerta 60/30/15 e aviso ao residente/EJEC dependem do núcleo M74 (B1.1, WhatsApp via Baileys D6 + push/email). Sem ele, preventivo vira quadro digital mudo: programado vence sem ninguém saber. Desenhar evento + consumidor declarado desde a fatia 1 (regra do blueprint: evento sem consumidor é defeito), mesmo que o canal ligue depois.
2. **Papéis** — 18 papéis canônicos (`auth/roles.ts`); **não existe** papel "jefe de mantenimiento" nem executor externo logado: EJEC interno cai em `staff` genérico (hoje staff só atualiza tarefa atribuída a si), EJEC externo só tem token M43 (sem sessão). Conselho lê, `admin_ph`/`director` atribuem (handlers.ts `workTaskScope`). Quem marca "realizado", quem aprova "aplazado" e quem anexa certificado precisam de matriz explícita (cross-papel) antes da fatia 2 — aplazado sem dono vira o ímã azul eterno do quadro físico.
3. **RLS helper** — ver §3: helper gera `TO public`; cada tabela nova que o usar nasce errada e engorda a varredura. Mitigação já decidida (B0.3: corrigir helper + gate CI), mas até lá policy explícita é obrigatória. Tabelas do M43 têm ainda policies `TO public` de lookup por token — não copiar esse padrão para ocorrência/ativo.
4. **Recorrência × calendário real** — frequências do quadro vão de diario (prueba piscina) a anual/no aplica, com meses-âncora implícitos e EJEC por linha; gerar ocorrências exige decisão de janela (12 meses rolantes?), fuso America/Bogota, e o que acontece com aplazado (desloca a próxima ou acumula?). Sem isso, a fatia 1 nasce com o modelo errado — é decisão de desenho da próxima frente, registrada aqui como risco, não resolvida.
5. **Seed/tenant real** — seed de operações vive em `store.ts` (fixture), fora de `seed/modules/`; módulo novo tem de nascer com seed no padrão do AGENTS.md (es-CO, IDs estáveis, idempotente) e provisionamento para tenant real, ou repete o defeito workforce (catálogo vazio em produção).
6. **Specs defasadas** — M11/M44 já têm código além do que trechos das specs dizem e M24 carrega 20% sem código; atualizar status/frontmatter no PR que tocar cada spec (higiene B0.1), sem renumerar nada.

## Resumo em números

```
Enquadramento   M11 preventivo/OT + M23 ativos + M44 certificados (B2.4/E10, Onda 2) · M79 NÃO
Quadro foto     ~42 equipos × 7 frequências (diario→anual/no aplica) × 3 estados × EJEC
Código hoje     work_task+work_task_event+obligation · 3 rotas M11 · 1 tela · 1 fixture preventiva
Zero            common_asset · preventive_plan · ocorrência · work_order · vendor/contract · insurance_*
Completude      M11 45% (preventivo ≈10%) · M23 0% · M24 0% main · M26 0% · M44 40% · M43 70%
Migration       journal 0105 · fila 0106 #514 → 0107 #659 → 0108 #634 · este módulo: sem slot, 3 fatias
Regra C         helper ainda TO public (schema.ts:39) · 0105 nasceu TO public · policy nova explícita
```

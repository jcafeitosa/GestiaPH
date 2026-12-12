# GestiaPH — Dashboard da plataforma (operador GestiaPH / administração completa do SaaS)

**Assina:** Arquiteto de Soluções C (níveis C/A) · **Coordenação:** Lume · **Data:** 2026-12-12
**Base:** `gestiaph-time-papeis.md`, `gestiaph-modulos-relatorio.md`, `grupo-m59-m75-transversal.md`,
`gestiaph-arquitetura.md`, clone `GestiaPH` (snapshot até migration 0100 no clone; merges conhecidos até 0105).
Graphify/OpenKnowledge: `brain/` ausente no clone e `.graphify/` só com README/VERSION — não usados (custo > benefício aqui);
exploração direta em `apps/web/src/features/plataforma`, `apps/api/src/modules/platform`, `docs/specs`.
**Natureza:** material local pronto para publicar (spec de dashboard). Nenhum PR aberto, nenhuma frente de organização tocada.
**Idioma:** documento em pt-BR (time); rotas e copy de UI propostas em es-CO (regra do `AGENTS.md`); código em inglês.

> **Divergência de premissa registrada (evidência manda):** a missão descreve shells existentes de
> soporte/cumplimiento/observabilidad/marketplace/sistema. No clone auditado **não há esses shells**:
> `apps/web/src/features/plataforma/` tem exatamente **2 telas** (`PlataformaPage.tsx` 249 linhas,
> `ClientsPage.tsx` 189 linhas) e 2 rotas (`routes.ts`). O que existe de verdade é o **backend L0**
> (~28 rotas `/v1/platform/*` em `apps/api/src/app.ts:574-609`, módulo `apps/api/src/modules/platform/`, 5.137 linhas)
> **sem UI** para vendas, faturamento, provisionamento, operações e cumprimento. Este documento trata
> essas seções como **shells a criar sobre API real** (não como telas existentes). Se os shells nasceram
> em PR posterior ao snapshot, a reconciliação §1 continua válida: basta marcar a tela como "shell" na tabela §3.

---

## 0. Números crus

```
Dashboard plataforma  ██░░░░░░░░░░░░░░░░░░  2/24 telas-alvo com UI real (8%)
Backend L0 (API)      ██████████████░░░░░░  ~28 rotas /v1/platform/* reais, testadas, sem UI em 5 de 7 seções
M59–M63 completude    ████████░░░░░░░░░░░░  65/55/70/65/60% (auditoria de módulos)
Seed demo L0          ░░░░░░░░░░░░░░░░░░░░  0 módulos L0 com seed (só grant platform_operator opcional)
Specs M59–M63         ░░░░░░░░░░░░░░░░░░░░  0/5 specs; 0/5 linhas no catálogo
```

| Métrica | Valor |
|---|---|
| Telas existentes reais | **2** (`/plataforma`, `/plataforma/clientes`) |
| Telas-alvo deste desenho | **24** (§3) |
| Rotas API de plataforma reais | **28** (`app.ts:574-609`) |
| Papéis L0 no código | **5** (`platform_operator/support/finance/compliance/sales`, `auth/roles.ts:7-11`) |
| Contratos Zod de plataforma | 2 (`platform-ops.ts`, `platform-sales.ts`); faltam M59/M60/M62/M63 completos |
| Migrations L0 | 0035, 0039, 0041, 0043, 0044, 0049, 0090, 0095 (+0005 grant) |
| Testes do módulo platform | ~20 arquivos (unit + DB gated + cross-tenant) |

**Tese arquitetural:** o dashboard da plataforma não é um projeto novo — é **dar UI, navegação e governança
a um backend L0 que já existe e já é testado**, mais três seções genuinamente novas (marketplace/verificação,
observabilidade de produto, sistema/administração de operadores). Quem desenhar "do zero" desperdiça o ativo;
quem só fizer telas sem resolver seed, spec, catálogo de planos e impersonation auditada entrega teatro.

---

## 1. Reconciliação: M59–M63 × shells × módulos fora do catálogo

### 1.1 M59–M63 (plataforma L0) — estado real

| ID | Módulo | % | Backend (evidência) | UI hoje | Seção no dashboard |
|---|---|---|---|---|---|
| M59 | Clientes L0 (contas) | 65 | `platform_client_account`+history (0035), FORCE RLS por papel, `clients.ts`; `GET /clients`, `GET /clients/:id`, `POST /clients/:id/suspend\|reactivate` | ✔ `ClientsPage` (`/plataforma/clientes`) | **Clientes** |
| M60 | Billing SaaS L0 | 55 | invoice/line/credit_note (0039), `billing.ts` (tax, MRR, export); `GET/POST /finance/invoices`, `POST /finance/credit-notes`, `GET /finance/mrr`, `GET /finance/coproperties` | ✖ nenhuma | **Facturación** |
| M61 | CRM vendas L0 | 70 | lead/opportunity/proposal/outbox (0041), reveal auditado (0049), intake piloto público (0090); 8 rotas `/sales/*` | ✖ nenhuma (decisão P6 pendente) | **Ventas** |
| M62 | Onboarding cliente L0 | 65 | run/step/checklist (0043), `platform_create_tenant_shell` SECURITY DEFINER idempotente (0095); 5 rotas `/onboarding/*` | ✖ nenhuma | **Provisionamiento** |
| M63 | Operações L0 | 60 | incident/event, feature_flag/change, job_run (0044), `ops.ts`; `GET /ops/health`, `POST/PATCH /ops/incidents`, `PATCH /ops/flags/:key`, `POST /ops/jobs/:code/retry` | ✖ nenhuma (`PlataformaPage` é suporte, não ops) | **Operaciones** |
| — | Suporte/impersonation (PLAT-16) | parcial | `POST /support-sessions` (TTL fixo 4h, `support-session.ts`), `GET /coproperties` | ✔ `PlataformaPage` (`/plataforma`) | **Soporte** |
| — | Cumprimento (leitura de sessões) | parcial | `GET /compliance/support-sessions` (`compliance.ts`, só `platform_compliance`) | ✖ nenhuma | **Cumplimiento** |

Leitura: **5 seções têm API real e zero tela** (Ventas, Facturación, Provisionamiento, Operaciones, Cumplimiento);
2 têm tela real (Clientes, Soporte). O gargalo do dashboard é frontend + contratos + seed, não backend.

### 1.2 Seções sem backend L0 (shell genuíno a construir)

| Seção | Backend hoje | Módulo dono | Estado |
|---|---|---|---|
| Observabilidad | `GET /ops/health` (M63) + `src/observability/` (RED metrics) + M37 spec-only bloqueado (G-OBS-DASHBOARD) + M75 analytics core (0103) sem tela | M37/M63/M75 | shell sobre health real; métricas de produto = M75 |
| Marketplace (verificação de profissionais) | M27 vitrine **spec-only** (sem rota/tabela/tela; G-MARKETPLACE aberto); M43 portal proveedor real (0092, telas parciais); M24 proveedores tenant | M27/M43/M30 | **sem backend de verificação** — desenho §4.5 é proposta, não reconciliação |
| Sistema (operadores, papéis, flags globais, auditoria L0) | `platform_role_grant` (0005) sem CRUD/UI; flags M63 sem evidência de consumo no runtime | M2/M63 | shell; grant hoje é SQL/seed manual |
| Inicio (home do operador) | agregação de M59–M63 (contadores) — nenhuma rota de resumo | M14 (dashboards, fixture) | shell agregador; não inventar motor de widgets (M14 bloqueado) |

### 1.3 Módulos de plataforma fora do catálogo / colisões (herdado da auditoria, dono AS)

1. **M59–M63 sem spec e sem linha no catálogo** — este dashboard é, na prática, a primeira spec de superfície deles;
   as specs retroativas 15 seções continuam devidas (plano da auditoria, passo 2).
2. **M62 duplicado**: onboarding L0 (código) × alias do wizard espacial na M67. **Decisão proposta:** M62 = onboarding L0
   (código manda); wizard espacial vira etapa do Provisionamiento (§4.1) referenciando M67, sem ID próprio.
3. **M64/M65/M67/M68 fora do catálogo**; M64 (agentes) tem tela mock `/agentes` — **fora** deste dashboard (é produto
   do tenant/agente, não administração do SaaS); link apenas em Sistema → Agentes quando M64 sair do mock.
4. **M14 dashboards** (`fixture`, bloqueado G-PLATFORM-ADMIN/G-OBS-DASHBOARD) e **M37 observabilidad** (spec-only):
   este desenho **não** depende do motor de shells do M14; usa navegação fixa por papel. Registrar que o gate
   G-PLATFORM-ADMIN é parcialmente endereçado por §2/§5.4 (papéis, MFA, break-glass) — fechamento formal é do SEG.
5. **M33 SAC** (tickets tenant, parcial) × **Soporte L0**: são coisas distintas — SAC é do condomínio/administradora;
   suporte da plataforma é impersonation + fila de casos do operador. Não fundir; cruzar por link (§4.3).
6. **M34 compliance** (audit_log tenant inexistente) × **Cumplimiento L0** (sessões de suporte): o L0 já audita
   reveal/sessão/history; o `audit_log` do tenant (P0) é pré-requisito para a trilha completa de impersonation (§5.4).
7. **INT-M25/INT-M26** colidem com M25/M26 de domínio — renomear INT-EDGE/INT-MQTT (auditoria); aparece em
   Observabilidad → integraciones.
8. **Dois outboxes** (platform M61 × tenant M73): o dashboard expõe ambos em Operaciones → trabajos, sem unificar
   contrato agora (dono DP/AS).

---

## 2. Sub-papéis do operador e permissões

### 2.1 Papéis reais no código (não inventar papel novo sem migration)

`platform_role_grant` (0005, expandido depois) + `runAsPlatformRole` (`guard.ts`): grant + **MFA obrigatório**
(M2 D-2, 403 `mfa_required`), **nenhum papel herda outro**, GUC de tenant = UUID nulo (operador fora do tenant),
RLS self-select como fonte da verdade. Cinco papéis:

| Sub-papel (negócio) | Papel no código | Quem é | Missão no dashboard |
|---|---|---|---|
| **Superadmin / Operador** | `platform_operator` | sócio/ops-chefe | tudo que é destrutivo ou global: suspender cliente, flags, jobs, onboarding, grants |
| **Ventas** | `platform_sales` | comercial | pipeline, propostas, reveal de contato auditado |
| **Soporte** | `platform_support` | suporte N1/N2 | sessões de suporte (impersonation), leitura de clientes/onboarding, incidentes |
| **Finanzas** | `platform_finance` | financeiro | faturas, notas de crédito, MRR, leitura de clientes/propostas |
| **Cumplimiento** | `platform_compliance` | jurídico/DPO/auditoria | leitura de sessões de suporte, health, clientes; **sem escrita operacional** |
| Operaciones | *(sem papel próprio — usa operator+support)* | SRE/ops | incidentes (operator/support), flags/jobs (só operator) |

**Decisão de desenho:** não criar `platform_ops` agora. Operaciones = operator (escrita global) + support
(incidentes). Criar papel novo exige migration + RLS + testes cross-role; só vale quando houver pessoa de SRE
que não deva suspender cliente. Registrar como decisão D-PLAT-3 (§6) com recomendação de adiar.

### 2.2 Matriz de permissão por seção (R = ler, W = escrever, — = sem acesso; derivada das rotas reais)

| Seção | operator | sales | support | finance | compliance | Evidência (constante no código) |
|---|---|---|---|---|---|---|
| Inicio | R | R | R | R | R | agregação filtrada por papel (a criar) |
| Clientes | R/W (suspender) | — | R | R | R | `clients.ts` READ_ROLES; suspend só operator |
| Ventas | R (pipeline/propostas) | R/W | — | R (pipeline/propostas) | — | `sales.ts` CREATE/SALES/PIPELINE_ROLES; reveal só sales |
| Provisionamiento | R/W | — | R | — | — | `onboarding.ts` OPERATOR_ROLES / READ_ROLES |
| Facturación | R (MRR) | — | — | R/W | R (faturas) | `billing.ts` FINANCE / READ_ROLES |
| Soporte (sessões) | W | — | W | — | R (via Cumplimiento) | `handlers.ts:119` operator+support |
| Operaciones | R/W | — | R/W incidentes | — | R health | `ops.ts` HEALTH/INCIDENT/FLAG/JOB_ROLES |
| Observabilidad | R | — | R | R (MRR) | R | health + M75 (a criar, leitura) |
| Marketplace | R/W verificação | R | R | — | R/W (documentos) | **proposta** (§4.5), sem código |
| Cumplimiento | —* | — | — | — | R | `compliance.ts` só compliance |
| Sistema (grants/flags) | R/W | — | — | — | R (auditoria) | **proposta**; flags hoje operator |

\* **Anomalia deliberada a preservar:** nem o superadmin lê `GET /compliance/support-sessions` — segregação de
funções real no código. Manter: quem impersona não audita a própria impersonação. O dashboard deve mostrar a
seção Cumplimiento **só** para compliance, sem "modo Deus" de leitura.

Regras transversais: (a) nav filtra por papel (`routes.ts` já faz com `roles:`), mas **a API é a autoridade** —
tela escondida ≠ permissão; (b) toda escrita L0 exige `reason` quando afeta cliente (suspend/reactivate já exige
10–500 chars; estender a flags, grants, verificação); (c) MFA sem exceção, inclusive dev auth (já no guard);
(d) reveal de contato e sessão de suporte são **append-only auditados** — padrão a replicar em toda leitura de PII.

---

## 3. Estrutura de navegação completa (seções, telas, rotas es-CO, estado)

Convenção: rotas sob `/plataforma/*`, substantivo es-CO, detalhe por `:id`. Estado: **REAL** (tela+API),
**API** (backend real, tela a criar), **SHELL** (nem tela nem backend completo), **PROP** (proposta nova).

| # | Seção (nav es-CO) | Tela | Rota proposta | Estado | Evidência / fonte |
|---|---|---|---|---|---|
| 1 | Inicio | Resumen del operador | `/plataforma/inicio` | SHELL | agregação M59–M63; hoje `/plataforma` é Soporte |
| 2 | Clientes | Lista de clientes | `/plataforma/clientes` | **REAL** | `ClientsPage.tsx`, `GET /v1/platform/clients` |
| 3 | Clientes | Ficha del cliente 360° | `/plataforma/clientes/:id` | API | `GET /clients/:id` existe; ficha une M60/M61/M62/M63 |
| 4 | Ventas | Pipeline comercial | `/plataforma/ventas` | API | `GET /sales/pipeline`, leads/stage/won |
| 5 | Ventas | Ficha del lead + propuestas | `/plataforma/ventas/leads/:id` | API | proposals CRUD + `contact-reveal` auditado |
| 6 | Provisionamiento | Cola de onboarding | `/plataforma/provisionamiento` | API | `GET /onboarding/runs/:id` (falta lista — §5) |
| 7 | Provisionamiento | Detalle de la corrida (checklist) | `/plataforma/provisionamiento/:id` | API | steps/retry/checklist/ready |
| 8 | Facturación | Facturas y notas crédito | `/plataforma/facturacion` | API | `GET/POST /finance/invoices`, credit-notes |
| 9 | Facturación | Planes y precios | `/plataforma/facturacion/planes` | SHELL | preço hoje é placeholder no código (M60) |
| 10 | Facturación | Ingresos / MRR | `/plataforma/facturacion/ingresos` | API | `GET /finance/mrr` (fonte P19 pendente) |
| 11 | Soporte | Sesiones de soporte | `/plataforma/soporte` | **REAL**¹ | `SoportePage.tsx` (B1.2): minhas sessões ativas `GET /support-sessions/active` + iniciar sessão; somente leitura, TTL fixo 4h, sem encerramento antecipado (append-only — encerrar exige migration na fila) |
| 12 | Soporte | Casos / cola de soporte | `/plataforma/soporte/casos` | PROP | sem backend; cruza M33 SAC por link |
| 13 | Operaciones | Incidentes | `/plataforma/operaciones` | API | `POST/PATCH /ops/incidents` (falta lista) |
| 14 | Operaciones | Trabajos y colas (outbox/jobs) | `/plataforma/operaciones/trabajos` | API | `POST /ops/jobs/:code/retry`, job_run |
| 15 | Operaciones | Banderas de funcionalidad | `/plataforma/operaciones/banderas` | API | `PATCH /ops/flags/:key` (consumo não evidenciado) |
| 16 | Observabilidad | Salud de la plataforma | `/plataforma/observabilidad` | API | `GET /ops/health` + RED metrics |
| 17 | Observabilidad | Uso y adopción (M75) | `/plataforma/observabilidad/uso` | SHELL | M75 core 0103, sem projectors/tela |
| 18 | Observabilidad | Integraciones (DIAN/Wompi/WA/MQTT) | `/plataforma/observabilidad/integraciones` | SHELL | INT-DIAN stub, INT-WA zero — mostrar honesto |
| 19 | Marketplace | Verificación de profesionales | `/plataforma/marketplace/verificacion` | PROP | M27 spec-only; M43 real do lado proveedor |
| 20 | Marketplace | Catálogo y categorías | `/plataforma/marketplace/catalogo` | PROP | categorias como dado (country_pack) |
| 21 | Cumplimiento | Auditoría de sesiones | `/plataforma/cumplimiento` | API | `GET /compliance/support-sessions` |
| 22 | Cumplimiento | Datos personales / Ley 1581 | `/plataforma/cumplimiento/datos` | PROP | DSAR/export; depende M34 |
| 23 | Sistema | Operadores y roles | `/plataforma/sistema/operadores` | SHELL | `platform_role_grant` sem CRUD |
| 24 | Sistema | Auditoría L0 / registro de cambios | `/plataforma/sistema/auditoria` | SHELL | history/reveal/session append-only dispersos |

¹ B1.2 (2026-12-12): Soporte ganhou rota própria `/plataforma/soporte` (`SoportePage.tsx`); `/plataforma`
segue como visão geral com o formulário de sessão até a tela Inicio existir — sem redirect quebrado.

**Contagem honesta:** 2 REAL · 11 API (tela sobre backend pronto) · 7 SHELL · 4 PROP = **24 telas-alvo**.
O caminho crítico é barato: 11 telas não precisam de migration nenhuma.

---

## 4. Fluxos ponta a ponta

### 4.1 Venda → provisionamento → onboarding do cliente
`marketing (Astro) → intake piloto público (0090, consent versionado, rate limit) → lead M61 → pipeline
(stage) → propuesta (0049) → won → conta cliente M59 → corrida onboarding M62 → shell do tenant (0095,
SECURITY DEFINER idempotente) → checklist (catálogos default, unidades/coeficientes M67, admin convidado) →
ready → cliente ativo → primeira fatura M60.`
- **Cruza com dashboard do cliente:** o `ready` libera o shell da administradora/condomínio; o checklist do
  operador espelha o que o cliente vê como "configuração inicial". Tenant nasce vazio hoje (mesmo defeito do
  catálogo workforce, PR #686) — provisionar catálogos default é passo do checklist, não favor.
- **Buracos:** sem tela de vendas (P6), sem lista de corridas, shell sem catálogos, importação Excel
  Siigo/Helisa é lacuna de campo FDE (onboarding real começa em planilha, não em formulário).

### 4.2 Faturamento, planos e inadimplência
`plano (catálogo a criar) → fatura M60 (invoice/line, tax) → cobrança → pagamento → MRR; inadimplência →
aviso → grace → suspensão M59 (reason obrigatório) → reativação.`
- Hoje: fatura/nota de crédito/MRR reais; **preço é constante placeholder no código**, sem catálogo de planos,
  sem cobrança real da própria GestiaPH (Wompi existente é do tenant), sem fatura DIAN da plataforma (INT-DIAN stub).
- **Cruza com cliente:** suspensão L0 deve refletir no shell do cliente como estado somente-leitura com aviso
  es-CO e caminho de regularização — nunca tela quebrada. Inadimplência do condomínio com a administradora
  (M8 cartera) é outro fluxo; não confundir os dois "mora" na mesma tela.
- Regra: suspensão é do **operator** (não finance) — segregação já no código; finance marca, operator executa.

### 4.3 Suporte com impersonation auditada
`caso → operador/support escolhe copropiedad + reason (10–500) → POST /support-sessions → janela de 4h
(TTL fixo, não extensível) → visão do tenant em modo suporte (banner permanente) → fim/expiração →
trilha lida por compliance em Cumplimiento.`
- Estado: criação real com UI (`PlataformaPage`); **falta** o que acontece depois: banner/modo suporte no shell
  do cliente, somente-leitura por padrão, escrita break-glass separada (§5.4), lista de sessões ativas e
  encerramento manual. Sem isso, impersonation é porta aberta com registro de entrada.
- **Cruza com cliente:** o tenant deve ver "soporte de GestiaPH accedió el … por …" (transparência Ley 1581);
  caso de suporte linka ticket SAC M33 quando existir.

### 4.4 Incidentes e observabilidade
`health/RED → incidente M63 (abrir/mover) → status page pública (doc existe em ops) → job/outbox travado →
retry auditado → post-mortem linkado ao incidente.`
- Buracos: flags sem consumo evidenciado (flag que ninguém lê é teatro — auditar antes de dar tela bonita),
  retry sem worker real evidenciado (Redis ocioso no compose), DLQ do relay M73 não evidenciada.
- **Cruza com cliente:** incidente que afeta tenant aparece como aviso no shell do cliente (M6/M74 quando
  existirem); hoje, no máximo status page.

### 4.5 Marketplace de profissionais (verificação)
`profissional se cadastra (M43 portal proveedor / M27 vitrine) → fila de verificação L0 → documentos
(RUT, cédula, certificações por categoria) → aprovação/rejeição com reason → perfil visível na vitrine do
residente/condomínio → avaliações e disputas → suspensão do profissional.`
- Estado: **proposta** — M27 spec-only bloqueado (G-MARKETPLACE, decisões CEO pendentes), M43 real do lado do
  proveedor. A tela L0 de verificação não pode nascer antes das decisões D-2..D-18 da M27; desenhar agora,
  construir depois (§5.6 ordem).
- **Cruza com cliente:** residente vê só profissional verificado; condomínio contrata via M24/M43; a plataforma
  é verificadora, não parte do contrato (risco jurídico — `[PENDENTE-ASESOR]` na M27).

### 4.6 Cumprimento e legal
`sessões de suporte + reveals + history (append-only) → auditoria compliance → pedidos Ley 1581 (acesso,
retificação, supressão) → exportação com trilha → retenção/expurgo programado.`
- Estado: leitura de sessões real (só compliance); DSAR, retenção e `audit_log` do tenant (M34) não existem.
- **Cruza com cliente:** pedido do titular nasce no shell do residente/condomínio e sobe para a fila L0 quando
  envolve dado da plataforma; a resposta volta pelo mesmo canal.

---

## 5. Spec pronta para desenvolvimento

### 5.1 Escopo e não-escopo
**Dentro:** 24 telas §3 sobre API L0 existente + 4 rotas de lista/resumo faltantes + catálogo de planos +
CRUD de grants + modo suporte no shell do cliente. **Fora:** motor de widgets M14, agentes M64, vitrine pública
M27 (só a verificação L0), analytics preditivo M75, app móvel.

### 5.2 Telas (padrão único)
Feature `apps/web/src/features/plataforma/` cresce por seção (`pages/`, `api.ts` por seção, locales
`es-CO/plataforma.ts` expandido). Toda tela: lista com filtro+paginação server-side, estado vazio honesto
(sem mock rotulado como dado), erro 403 com copy es-CO por papel, ação destrutiva com diálogo + `reason`.
Reusar padrão de `ClientsPage` (TanStack Query, `retryOnServerError`, contrato Zod na borda).

### 5.3 Dados e contratos
- **Novos contratos** em `packages/contracts`: `platform-clients` (completar), `platform-billing`,
  `platform-onboarding`, `platform-compliance`, `platform-system` (grants). Hoje só `platform-ops`/`platform-sales`.
- **Rotas API faltantes (sem migration):** `GET /onboarding/runs` (lista), `GET /ops/incidents` (lista),
  `GET /ops/flags`, `GET /platform/summary` (Inicio, filtrado por papel), `GET /support-sessions/active`,
  `POST /support-sessions/:id/end`.
- **Migrations novas (fila, um turno por vez, a partir do slot livre após 0106/#659/#634):**
  (a) catálogo de planos M60 (`platform_plan`, `platform_subscription`) — mata preço placeholder;
  (b) CRUD de grants com auditoria (`platform_role_grant` + history append-only);
  (c) verificação marketplace (só após decisões M27);
  (d) DSAR Ley 1581 (só após M34 `audit_log`).
  Toda policy nova nasce `TO gestiaph_app` (regra C, decisão #634) — nada de `TO public` novo.

### 5.4 Permissões, RLS e break-glass
- Operador **fora do tenant**: GUC nulo, grant+MFA (`guard.ts`) — manter; nenhuma tela L0 lê tabela de tenant
  direto, só via rota L0 com papel explícito.
- **Impersonation = leitura** por padrão, janela 4h, banner no shell do cliente, trilha append-only.
  **Break-glass de escrita** é ato separado: segundo `reason`, escopo mínimo (uma copropiedad, uma ação),
  expiração curta (≤1h), notificação ao compliance e ao admin do tenant. Sem break-glass, suporte não escreve
  em tenant — regra, não convenção.
- Segregação: compliance lê auditoria e não opera; operator opera e não lê a própria auditoria; finance
  fatura e não suspende; sales revela contato (auditado) e não vê faturamento detalhado.
- Testes cross-role obrigatórios: cada rota nova prova 403 para os 4 papéis errados + `mfa_required`.

### 5.5 Seed demo
Criar `apps/api/src/db/seed/modules/platform.ts` (idempotente, es-CO, IDs estáveis, regra do AGENTS.md):
5 operadores (um por papel), 6 clientes (ativo/trial/suspenso/inadimplente), pipeline com leads em cada estágio,
2 corridas de onboarding (uma travada), faturas pagas/vencidas + nota de crédito, 1 incidente aberto,
flags, sessões de suporte encerradas para a tela de compliance. Demo de plataforma hoje é tela vazia — inaceitável
para vender o SaaS a administradora.

### 5.6 Testes, aceite e ordem de construção
**Testes:** contract tests por contrato novo; DB gated cross-role/cross-tenant; e2e Playwright por fluxo §4
(venda→ready, fatura→suspensão, suporte→auditoria); axe nas telas novas (padrão #654).
**Aceite por tela:** rota + papel + contrato + seed + teste + copy es-CO + estado vazio/erro. Tela sem seed
não está pronta (regra do repo).
**Ordem (dependências primeiro, migration por último):**
1. **Sem migration:** contratos faltantes + 11 telas API (§3) + Inicio/resumo + seed L0. *(maior valor/custo)*
2. **Modo suporte completo:** banner + somente-leitura + encerrar sessão + break-glass (SEG assina).
3. **Migration planos/assinatura** (slot da fila) + telas Planes/Ingresos + fluxo inadimplência.
4. **Sistema:** CRUD grants auditado + auditoria L0 unificada.
5. **Observabilidad uso** sobre projectors M75 (depende M73→M74) e integraciones honesto.
6. **Marketplace verificação** só após decisões M27/G-MARKETPLACE; **Cumplimiento datos** só após M34.

---

## 6. Lacunas por severidade (com dono) e decisões do Julio

### P0 — bloqueia operar/vender o SaaS
| Lacuna | Dono |
|---|---|
| 5 seções com API real e zero tela (ventas/facturación/provisionamiento/operaciones/cumplimiento) — operação por SQL/curl | SD + AS |
| Impersonation sem modo suporte no cliente (banner, read-only, encerrar, break-glass) | SEG + SD |
| Preço placeholder no código, sem catálogo de planos/assinatura (M60) | SD + DB |
| Seed demo L0 inexistente (demo da plataforma é tela vazia) | FDE + DB |
| M59–M63 sem spec/catálogo (este doc é superfície; spec 15 seções devida) | AS |

### P1 — dói na operação diária
| Lacuna | Dono |
|---|---|
| Sem lista de corridas/incidentes/flags/sessões ativas (só detalhe/escrita) | INT |
| Contratos Zod faltantes M59/M60/M62/M63 (contrato nasce depois da rota) | INT + DP |
| Flags M63 sem consumo evidenciado; retry sem worker; Redis ocioso | AS + INT |
| Shell do tenant nasce vazio (catálogos default no checklist M62) | DB + FDE |
| Grants de operador só via SQL/seed (sem CRUD auditado) | SEG + SD |
| Dois outboxes (platform × tenant) sem visão única em Operaciones | DP + AS |
| Cobrança/DIAN da própria GestiaPH inexistente (INT-DIAN stub) | INT |

### P2 — expansão
| Lacuna | Dono |
|---|---|
| Marketplace verificação (M27 bloqueado, G-MARKETPLACE) | SD + SEG |
| Observabilidad de uso/adoção (M75 sem projectors/tela) | DB + SD |
| DSAR Ley 1581 / retenção (depende M34 audit_log) | SEG |
| Status page pública alimentada por incidentes M63 | INT |
| M62 alias wizard espacial (renomear, higiene de catálogo) | AS |

### Decisões só do Julio (com recomendação)
1. **D-PLAT-1 — P6: tela comercial M61 entra na ordem 1?** Recomendação: **sim** — backend mais completo (70%),
   é a porta de entrada de receita; adiar mantém venda em planilha.
2. **D-PLAT-2 — Modelo de planos/preços** (por unidad/mes, mínimo por copropiedad, trial): sem isso a migration
   de planos nasce errada. Recomendação: por unidad activa/mes com mínimo, trial 30 dias, preço como dado por país.
3. **D-PLAT-3 — Criar papel `platform_ops`?** Recomendação: **não agora**; operator+support cobrem; revisitar
   quando houver SRE dedicado.
4. **D-PLAT-4 — Break-glass de escrita em tenant existe?** Recomendação: **sim, estreito e auditado** (§5.4);
   proibir de vez empurra suporte para SQL direto, que é pior.
5. **D-PLAT-5 — Fonte do MRR (P19):** fatura emitida × assinatura ativa. Recomendação: assinatura ativa
   (receita recorrente real), fatura é fluxo de caixa.
6. **D-PLAT-6 — Marketplace:** plataforma verifica e responde pela verificação, ou só vitrine? Recomendação:
   verificar com selo e termo de responsabilidade do profissional (decisão M27, com asesor).

---

**Arquiteto de Soluções C** — entrega para integração pela Lume com os dashboards de clientes
(administradoras, condomínio, residentes, profissionais). Cruzamentos marcados em §4; nenhum PR aberto.

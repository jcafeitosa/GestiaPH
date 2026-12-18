# GestiaPH — Dashboards: confronto estado atual × alvo, padrões de navegação e contratos

> **Auditoria B (2026-12-12):** D6 Baileys sem WhatsApp oficial/BSP (decisão local D7 supersedida); D21 SAC canal único. IDs D1–D7 abaixo são locais.

**Assinatura:** Design Patterns C + Integrações/API C (C assina), sob coordenação da Lume — carta em `gestiaph-time-papeis.md`.
**Data/base:** 2026-12-12; clone local `GestiaPH` (HEAD `d12ff906`, snapshot 2026-12-11 + merges conhecidos até migration 0105); `gestiaph-modulos-relatorio.md` (74 módulos, 0 completos, ≈27%); `gestiaph-arquitetura.md`; spec `docs/specs/modulos/M14-dashboards.md` e docs de programa `docs/programa/{dashboards-personas,modelo-clientes-dashboards-integrados,dashboard-plataforma-saas,mapa-dashboards-completo}.md`. Material local, sem PR. Re-checar head vivo antes de executar.

**Tese em uma frase:** o GestiaPH já tem **um shell único bem construído com 44 rotas** e telas reais para admin/consejo/porteria/residente/plataforma, mas **não tem os dashboards que definem o produto comercial** — administradora multi-condomínio (DB-A), contador/profissional do condomínio (DB-C), profissional do residente (vitrine) e metade do DB-0 — e os KPIs de hoje são agregados **no cliente**, sem BFF, sem registro de widgets/grants (M14 ≈40%) e sem notificações (M74 gargalo).

```
Telas de dashboard  ██████████░░░░░░░░░░  43/97 rotas de tela (≈44%) · ≈36 com backend real
Shell/navegação     ██████████████░░░░░░  1 shell, registry de rotas, RBAC de nav — falta contexto multi-papel
Contratos/BFF       ██████░░░░░░░░░░░░░░  163 endpoints /v1, OpenAPI catalogado; 1 BFF de dashboard (consejo, 3/4 null)
```

---

## 1. Inventário do estado atual (evidência)

### 1.1 Arquitetura de navegação existente — o que já é padrão (e bom)

| Peça | Evidência | Estado |
|---|---|---|
| Registry único de rotas | `apps/web/src/features/registry.ts` (14 features) + `features/types.ts` (`FeatureRoute{path,load,access,layout?,nav?}`) | Sidebar, breadcrumb e gate derivam da mesma lista — padrão correto, manter |
| Roteamento | `apps/web/src/App.tsx` (82 l.): lazy por rota, `AuthGate`, públicos em `AuthLayout/AuthSplitLayout`, app em `AppShell`, `/cadastro`→`/registro`, `*` NotFound | Real |
| Shell | `components/app/AppShell.tsx` (246 l.): sidebar colapsável por grupos, topbar breadcrumb+tema, skip-link, `RouteGate` com RBAC + gate MFA de plataforma (`/plataforma`→`/cuenta/seguridad`) | Real; **sem busca global, sem sino de notificações, sem seletor de papel** |
| Nav derivada | `components/app/nav.ts` (141 l.): 8 grupos fixos (`general, administracion, consejo, finanzas, porteria, directorio, residente, plataforma`), `visibleGroups(roles,operator)`, `dashboardFor()` (landing por papel), `routeAccess()`, `breadcrumbFor()` | Real, testado (`nav.test.ts`); landing só tem home-group p/ porteria/residente/accountant |
| Troca de tenant | `auth/active-coproperty.ts` + `switch-coproperty.ts`: `localStorage gestiaph_coproperty_id`, header `X-Coproperty-Id`, `POST /v1/session/active-coproperty` (audita `coproperty.switch`), cancela/reseta queries | Real — 1 copropiedad ativa por vez; **não existe contexto administradora/portfolio** |
| Sessão/papéis | `auth/session.ts`: 1 query `GET /v1/session/memberships` validada por Zod (`contracts/session`), seletores memberships/operator/2FA | Real; drift de contrato (§2.4) |
| Componentes app | `components/app/`: `PageHeader` (34 usos), `StateMessage` (35), `DataTable` (411 l., 20), `FormField/SubmitButton/ConfirmDialog/StatusBadge/SectionTabs`, `dashboard/{StatCard,ChartCard,DashboardGrid,SectionHeader,aggregate}`, `charts/{EChart,presets,theme}` + `ui/` shadcn (~60 primitivas) | Real e reutilizável; duplicações em §1.4 |
| i18n | `locales/es-CO.ts` (320 l.) + 14 arquivos por área + `proveedor/strings.ts`/`auth/strings.ts` fora do padrão ≈2.019 l.; `<html lang="es-CO">`; erro de API traduzido por código (`api/client.ts:errorMessage`, nunca texto do servidor) | Real, es-CO único; sem framework i18n (objetos tipados) |
| Acessibilidade | skip-link, `aria-label`/`aria-current`, alvos ≥44px (`min-h-11`), foco visível, `e2e/a11y.e2e.ts`, 196 atributos aria/role em features+components | Base boa; sem auditoria axe sistemática por tela |
| PWA/nativo | `apps/` = api+marketing+web; sem manifest/service worker no web; apps nativas zero código (auditoria) | **Não existe** — web responsiva é a única superfície |

### 1.2 Rotas/telas por persona — inventário completo (44 rotas)

Contagem: **44 rotas registradas** = 37 `access:"app"` + 7 públicas; 31 com entrada de nav, 6 de detalhe/sem nav, 1 redirect de landing (`/`), + `/cadastro` legado e `*`. Linhas = página em `features/*/pages/*.tsx`.

**Plataforma (DB-0, L0)** — grupo `plataforma`, papéis `platform_*`:

| Rota | Tela (arquivo, linhas) | Papéis nav | Backend | Estado |
|---|---|---|---|---|
| `/plataforma` | `plataforma/PlataformaPage.tsx` (249) | `platform_operator` | `GET /v1/platform/coproperties?limit=50`, `POST /v1/platform/support-sessions` | Real parcial: KPIs calculados **no cliente** sobre lista truncada em 50; sessão de suporte com motivo+confirmação |
| `/plataforma/clientes` | `plataforma/ClientsPage.tsx` (189) | operator/support/finance/compliance | `GET /v1/platform/clients`, suspend/reactivate | Real (M59); `platform_sales` **sem nenhuma tela** |

**Administradora multi-condomínio (DB-A, L1): nenhuma rota.** `director` só aparece como papel convidado nas telas de admin/directorio de **uma** copropiedad por vez. Não há `/director`, visão portfolio, ranking entre conjuntos nem contexto `management_company` na UI (o campo existe em `membershipSchema` e só é exibido como UUID cru em `/plataforma`).

**Administración / admin PH (DB-B, L2)** — grupo `administracion` (+directorio/documentos/intranet/proveedor/agentes que caem no mesmo grupo):

| Rota | Tela | Papéis | Backend | Estado |
|---|---|---|---|---|
| `/admin` | `AdminPage.tsx` (674) | admin_ph/staff/director | `GET /v1/pqrs`, `GET /v1/sac/tickets` + criar PQRS | Real: KPIs/gráficos PQRS+SAC agregados **no cliente** (`dashboard/aggregate.ts`, bogotaDay/WeekKey); sem cartera/pagos/comunicaciones |
| `/admin/reservas` | `AdminReservasPage.tsx` (501) | idem | `/v1/reservations`, `/v1/common-areas`, units | Real (M7) |
| `/admin/tareas` | `AdminTareasPage.tsx` (295) | idem | `/v1/workforce/tasks` | Real parcial (M11/M52) |
| `/admin/planton` | `PlantonPage.tsx` (196) | admin/staff/porteria/consejo | `/v1/oncall-contacts` CRUD | Real |
| `/admin/pqrs/:id` | `PqrsDetailPage.tsx` (193) | sem nav (herda `/admin`) | `GET/PATCH /v1/pqrs/:id[/status]` | Real (M5 sem SLA/resposta) |
| `/admin/equipo` | `EquipoPage.tsx` (149) | admin_ph | `POST /v1/memberships/invitations` | Real parcial: convida, não lista/remove membership (M2) |
| `/directorio/unidades\|coeficientes\|personas\|importar\|configuracion` | 5 telas (152–370 l.) | leitura admin/director/consejo; escrita admin_ph | `/v1/units`, `/v1/persons`, `/v1/coefficients/*`, `/v1/onboarding/imports`, `/v1/space-nodes/*` | Real (M1/M67) — feature própria, grupo próprio |
| `/documentos` + `/documentos/:id` | `DocumentosPage` (223) + detalhe (388) | `STAFF_DOCUMENT_ROLES` (`documentos/rules.ts`) | `/v1/documents/assets*` (14 rotas) | Real (M16, o mais maduro) |
| `/admin/intranet` | `AdminIntranetPage.tsx` (171) | admin_ph | `/v1/intranet/posts*` | Real (M69) |
| `/admin/proveedores/invitaciones\|ofertas` | 163/284 l. | admin_ph; ofertas +presidente/secretario/revisor | `/v1/vendor-invitations`, `/v1/vendor-bids*` | Real (M43 lado condomínio) |

**Consejo (DB-D)** — grupos `consejo`+`finanzas`, papéis consejo+revisor+accountant+admin_ph:

| Rota | Tela | Backend | Estado |
|---|---|---|---|
| `/consejo` | `ConsejoPage.tsx` (287) | `GET /v1/council/dashboard-summary` (único BFF de dashboard) | Parcial honesto: 1 widget real (aprovações M36 do Postgres) + **3 widgets `null`** (M32 rendición/prestación/transparencia) — `modules/council/handlers.ts` |
| `/consejo/aprobaciones` | 228 l. | `GET /v1/governance/approvals`, vote | Real parcial: vota, **não cria** aprovação (#536) |
| `/consejo/calendario` | 109 l. | `GET /v1/obligations` | Real leitura (M44) |
| `/consejo/rendicion` | 72 l. | `GET /v1/governance/rendicion-status` → **501** | Shell sobre endpoint não implementado (M32 15%) |
| `/consejo/finanzas` | 99 l. | `GET /v1/finance/month-close` → **501** | Shell sobre 501 (M35 22%); é também o "dashboard" do contador hoje |

**Portería/campo (DB-F)**: `/porteria` `PorteriaPage.tsx` (540 l., papéis porteria/admin/staff/presidente/consejero) — abas visitantes/paquetes/novedades sobre `GET /v1/porteria/visitors`, `GET /v1/parcels/pending`, `GET/POST /v1/security/incidents`, senha Wi-Fi visitante (`/v1/wifi/guest-password`), gráficos agregados no cliente. **Só leitura** de visita/pacote: sem registrar visita, QR, check-in/out, entregar pacote (M3 20%, M4 15% — P0 da auditoria). `/intercomunicador/:unitId` (104 l., sem nav) — LiveKit real (`/v1/calls/token`), mesma tela p/ porteria e residente (M15/M65).

**Residente/copropietario (DB-E)**: `/residente` (128 l. — **formulário de radicar PQRS** + atalho; não é home com saldo/visitas/pacotes), `/residente/zonas` (71 l., áreas comuns), `/residente/documentos` (148 l.), `/residente/novedades` (100 l., intranet), `/residente/prestadores` + `/:profileId` (110/149 l., vitrine M27 — **cliente+contrato prontos, backend inexistente**: chama `/v1/coproperties/:id/vitrine/professionals*`, trata 404/501 como "no disponible"). Sem estado de cuenta, pagar, mis PQRS, visitas, paquetes, encuestas — ou seja, sem as 5 ações que vendem o app do residente.

**Proveedor classe condomínio (M43)**: `/proveedor/invitacion` pública por token no fragmento `#` (164 l., `POST /v1/public/vendor-bids/submit`) — fluxo transacional de proposta, **não é dashboard** (sem conta, sem histórico, sem outras licitações). **Profissional classe residente (vitrine M27)**: zero telas próprias — não tem conta, perfil editável, leads nem reviews recebidas; só aparece como ficha para o residente. **Contador/advogado classe condomínio (DB-C)**: zero telas; `accountant` aterrissa em `/consejo` por decisão CEO 2026-12-11 (#612, comentário em `nav.ts:HOME_GROUP`) até o painel financeiro existir.

**Agentes (M42)**: `/agentes`, `/agentes/personalizados`, `/agentes/modelos` (3 wrappers de 5 l. sobre `AgentesListView`) + `/agentes/:agentId` (146 l.) — **100% mock** (`agentes/api.ts: AGENTES_DATA_IS_MOCK=true`, `mock-data.ts`, aviso na UI), embora a API tenha `/v1/agents/*` MCP/OAuth. **Cuenta/auth**: `/cuenta/seguridad` (228 l., MFA, sem nav), públicas `/entrar /registro /recuperar /restablecer /mfa /invitacion` (85–214 l.). **Inicio**: `/` não é tela — `HomePage` (32 l.) redireciona por papel via `dashboardFor()`; sem dashboard → mensagem `noDashboard`.

### 1.3 Shells vs telas reais (classificação honesta)

| Classe | Qtd | Quais |
|---|---|---|
| Tela real com backend | ≈36 | admin(6), directorio(5), documentos(3 c/ residente), consejo(3), plataforma(2), porteria+intercom(2), residente(3), intranet(2), proveedor(3), cuenta+auth(7) |
| Shell sobre backend ausente/501/null | 4 | `/consejo` (3/4 widgets null), `/consejo/rendicion` (501), `/consejo/finanzas` (501), vitrine prestadores+ficha (404/501 tratado) — contadas como 2 telas |
| Mock declarado | 4 | `/agentes*` |
| Redirect/sem tela | 1 | `/` (+legado `/cadastro`, NotFound) |

### 1.4 Duplicações e inconsistências de padrão (Design Patterns)

1. **Três componentes de KPI**: `components/app/Kpi.tsx` (`KpiCard/KpiGrid`), `dashboard/StatCard.tsx` (104 l., **sem uso em features** — só importa EChart internamente) e `dashboard/shadcn/SectionCards.tsx` importado como `KpiCard` num arquivo e `StatCard` noutro (`AdminPage` vs `AdminReservasPage`). Alvo: um só (`StatCard` promovido, os outros removidos).
2. **Duas libs de gráfico**: ECharts (`charts/EChart+presets`, 4 telas) **e** Recharts (`dashboard/shadcn/ChartAreaInteractive`, `ui/chart.tsx`) no mesmo bundle. Alvo: ECharts (presets já têm tema/formatadores es-CO); Recharts sai com o `ChartAreaInteractive` reescrito ou removido.
3. **Navegação duplicada**: sidebar (registry) + `SectionTabs` com listas paralelas hardcoded (`administracion/sections.ts`, `consejo/sections.ts`, `directorio/sections.ts` — esta última **omite `/directorio/configuracion`** que existe na sidebar). Alvo: tabs derivadas do registry por grupo.
4. **Colisão de `order` na nav**: grupo `administracion` tem 4 itens com `order:5` (agentes, documentos, intranet, invitar proveedores) e 2 com `order:6`; grupo `residente` 2× `order:2` — ordem final depende da ordem do registry, frágil. E o grupo `administracion` virou gaveta: 11 itens de 5 features distintas (admin, agentes, documentos, intranet, proveedor).
5. **Strings fora do padrão**: `features/proveedor/strings.ts` (148 l.) e `features/auth/strings.ts` (94 l.) vs `locales/es-CO/*`; imports com e sem extensão `.tsx` misturados (`@/components/app/PageHeader` × `PageHeader.tsx`).
6. **Zod local na web** duplicando contrato: `residente/api.ts`, `administracion/planton-api.ts`, `reservas-tareas-api.ts` (parcial) definem schemas próprios em vez de `@gestiaph/contracts/*` — a web só importa 12 dos 27 módulos de contrato.
7. **Nomeação DB-A/DB-B invertida entre docs**: `modelo-clientes…` §inicial chama DB-A=admin sede/DB-B=director; §3 e M14 chamam DB-A=director portfolio/DB-B=admin conjunto. E rotas planejadas `/platform,/director,/contador` (inglês) × implementadas `/plataforma,/admin,/consejo` (es-CO). Congelar: **DB-A=administradora `/administradora`, DB-B=admin `/admin`, DB-C=contador `/contador`, DB-0=`/plataforma`** (es-CO, como o resto).

---

## 2. Lacunas

### 2.1 Personas sem dashboard próprio (o buraco comercial)

| Persona (visão do Julio) | Papel hoje | Dashboard hoje | Falta |
|---|---|---|---|
| Plataforma SaaS | 5 papéis `platform_*` | 2 telas (só operator tem home) | billing/MRR, ventas CRM, onboarding, ops/health, fiscal, IoT, marketplace, transfers, audit — **backend M59–M63 já existe sem UI** (§4) |
| **Administradora** (multi-condomínio) | `director` | **nenhum** (cai em telas de 1 conjunto) | portfolio inteiro: ranking, SLA, financeiro consolidado, drill-down |
| Condomínio (admin PH) | `admin_ph/staff` | `/admin` + áreas | cartera, pagos/conciliación, comunicaciones, asambleas, jurídico |
| Consejo | 4 papéis + revisor | `/consejo` + 4 | rendición real, tesorería/fondos, asamblea/transparencia |
| Portería/campo | `porteria/staff/supervisor` | 1 tela leitura | operar visita/pacote, rondas, turno/asistencia, tareas de campo |
| Residente | `residente/copropietario` | formulário PQRS + listas | saldo/pagar, mis PQRS, visitas, paquetes, encuestas, notificaciones |
| **Profissional classe condomínio** (contador, advogado) | `accountant` (advogado nem papel tem) | **nenhum** (emprestado do consejo) | DB-C contábil/fiscal; centro jurídico M22 |
| **Profissional classe residente** (vitrine) | **sem papel** | **nenhum** | conta, perfil, leads/contact-requests, reviews, agenda |
| Proveedor classe condomínio | sem papel (token) | fluxo de proposta | conta/portal M43 completo: licitações, histórico, documentos |

### 2.2 Módulos sem dashboard/tela × telas sem módulo

Cruzando os 74 módulos (auditoria) com as 44 rotas: **~17 módulos têm alguma tela** (M1,M2,M3,M4,M5,M7,M11,M14,M15,M16,M21,M32*,M33,M35*,M36,M43,M44,M52,M59,M65,M67,M69,M70 — *shell 501). **~57 módulos sem nenhuma tela**, incluindo P0/P1 com backend pronto ou parcial: M6 comunicaciones (avisos+push sem UI), M8 cartera e M9 pagos (dinheiro sem tela), M10 asambleas, M12 IoT/dispositivos, M13 fiscal, M17 encuestas (**backend completo, zero UI — desbloqueio mais barato**), M34 audit, M37 observabilidad, M39 asistencia, M42 agentes (UI mock), M45 tesorería, M53 anti-fraude, M60–M63 L0 (billing/vendas/onboarding/ops), M71 vídeo, M74 notificaciones, M75 analytics. Inversamente, **telas sem módulo atrás**: vitrine (M27 sem backend), agentes (mock), rendición/finanzas (501) — 7 telas prometem o que a API não entrega; o tratamento honesto (null/501/"no disponible") está correto, mas não pode ir para demo comercial como se fosse produto.

### 2.3 Navegação inconsistente

- Um shell só para todos: plataforma, admin e residente compartilham sidebar/topbar/max-width `7xl` — residente e porteria (móvel, tarefa única) herdam chrome de back-office; sem bottom-nav, sem modo campo (alvos grandes, alto contraste — spec `dashboards-personas.md` §acessibilidade).
- Landing por papel incompleta: `HOME_GROUP` só cobre porteria/residente/accountant; director/staff/consejo/platform_support/finance/compliance/sales caem no "primeiro grupo visível" — support/finance/compliance aterrissam em `/plataforma/clientes` (única tela visível), sales em lugar nenhum (`noDashboard`).
- Rotas sem nav são **abertas a qualquer logado no cliente** (`routeAccess`: sem rota governante → allowed): `/admin/pqrs/:id`, `/documentos/:id`, `/agentes/:id`, `/intercomunicador/:unitId`, `/residente/prestadores/:id`, `/cuenta/seguridad` dependem 100% do backend — correto como defesa em profundidade só se o backend negar (verificar por rota; padrão alvo §3 exige `roles` explícito em toda rota app).
- Troca de contexto só de copropiedad, escondida no header da sidebar, sem indicar papel ativo; quem é admin num conjunto e residente noutro não vê "em que chapéu está". Sem busca (o `ui/command.tsx` existe e **não é usado**), sem notificações, sem atalhos.
- Breadcrumb de 2 níveis máximo (grupo › item); detalhe herda o pai — sem trilha de drill-down portfolio→conjunto→unidade.

### 2.4 Drift de contrato que quebra dashboard (Integrações/API)

- **`supervisor_seguridad` existe na API** (`auth/roles.ts`, 18 papéis) e na web (`features/types.ts`), mas **falta em `COPROPERTY_ROLE_IDS`** (`contracts/session.ts`, 17) — um membership com esse papel faz o parse Zod de `/v1/session/memberships` falhar e derruba a sessão inteira no cliente. O teste de paridade só cobre `INVITABLE_ROLES`. Correção P0 barata + teste de paridade dos 18.
- Papéis L0 na web são booleanos (`platform_operator` sim/não): support/finance/compliance só enxergam clientes; sales, nada. O contrato já traz `platform_roles[]` — a UI ignora 4/5 dele.

---

## 3. Padrão alvo de shell/navegação por dashboard

Princípio (Design Patterns): **um shell, sete contextos** — não sete apps. Reutilizar registry/AppShell/nav e parametrizar por *shell-id* (DB-0/A/B/C/D/E/F + proveedor/vitrine), como a spec M14 já desenha (widgets com `scope: platform|portfolio|coproperty|unit`, grant no servidor). O que muda é contexto, densidade e navegação primária — não a biblioteca de componentes.

| Shell | Rota alvo | Contexto no header | Nav primária | Densidade/dispositivo |
|---|---|---|---|---|
| DB-0 Plataforma | `/plataforma/*` | ambiente (prod/staging) + papel L0 | sidebar própria (Inicio, Clientes, Facturación, Pagos, Fiscal, IoT, Marketplace, Traspasos, Ventas, Sistema, Auditoría) | desktop, tabelas densas |
| DB-A Administradora | `/administradora/*` (novo) | **administradora + portfolio**; drill-down fixa copropiedad e mostra banner "viendo conjunto X" | sidebar portfolio (Resumen, Conjuntos, Finanzas, Operación, Jurídico, Equipo) | desktop |
| DB-B Admin PH | `/admin/*` (+directorio/documentos) | **copropiedad ativa** (seletor atual promovido ao topbar) | sidebar por departamento (Operación, Finanzas, Gobierno, Configuración) | desktop/tablet |
| DB-C Contador/prof. condomínio | `/contador/*` (novo) | copropiedad + período fiscal | sidebar curta (Libro, Comprobantes, DIAN, Cierre, Exportes) | desktop, export-first |
| DB-D Consejo | `/consejo/*` | copropiedad, modo leitura+voto | sidebar atual | desktop/tablet, linguagem não-técnica |
| DB-F Portería/campo | `/porteria/*` | conjunto + turno | **bottom-nav/tabs grandes**, busca de unidade em 1 toque | móvel/tablet de portaria, ≥48px, alto contraste |
| DB-E Residente | `/residente/*` | **mi unidad** | **bottom-nav** (Inicio, Pagar, Visitas, PQRS, Más) | móvel-first |
| Proveedor/vitrine | `/proveedor/*`, `/profesional/*` (novos, com conta) | empresa/perfil | sidebar curta / bottom-nav | misto |

Regras transversais do padrão:

1. **Contexto explícito e trocável**: topbar mostra `escopo + papel ativo` (ex.: "Torres del Parque · Administrador"); trocar copropiedad/papel é ação auditada (`POST /v1/session/active-coproperty` já existe; falta `active-role` quando a pessoa tem 2 chapéus no mesmo conjunto) e reseta queries como hoje. DB-A nunca mistura dados de conjuntos numa lista nominal — só agregado + drill-down (RN-2/RN-3 da M14).
2. **Registry como fonte única**: toda rota app declara `shell`, `roles`, `nav{group,order único}`; SectionTabs e breadcrumb derivam dele (mata §1.4.3/1.4.4); teste de unicidade de `order` por grupo e de cobertura de papéis (todo papel tem landing).
3. **Busca global** (`ui/command.tsx` já no repo): Cmd-K sobre rotas visíveis + entidades do escopo (unidad, persona, PQRS, documento) via endpoint de busca por shell (§4); em DB-F/E, busca é o elemento primário da home.
4. **Notificações M74 no shell**: sino com contador + centro de notificações (in-app primeiro; push web via VAPID já existente na API; WhatsApp como canal, §4), preferências em `/cuenta/notificaciones`, deep-link para a tela dona. Sem M74, nenhum dashboard "avisa" — é pré-requisito de UX, não enfeite.
5. **Componentes**: um `StatCard` (com `scope`, `as_of`, drill-down), um `ChartCard` ECharts, `DataTable`, `StateMessage` (loading/empty/error/forbidden/not-available — já existe o vocabulário), `PageHeader` com ações; widget sempre com estado honesto (null≠zero).
6. **i18n es-CO**: tudo em `locales/es-CO/<area>.ts` (migrar proveedor/auth), moeda/data via pacote de país (`Intl` es-CO, `America/Bogota` — `aggregate.ts` já faz day/week key de Bogotá), sem COP hardcoded (D-5 M14).
7. **Acessibilidade**: manter skip-link/foco/alvos; axe no e2e por shell; gráficos com tabela alternativa/resumo textual; contraste alto em DB-F; PQRS em cards no móvel, não tabela larga.
8. **PWA antes de nativo** (recomendação §5): manifest + service worker + Web Push sobre o SPA atual cobre residente/campo no piloto; nativo (lojas, Apple/Google Pay, FCM/APNs) é decisão do Julio já pendente na auditoria — o padrão de shell acima é o mesmo nos dois casos, muda o contêiner.

## 4. Contratos necessários por dashboard (Integrações/API)

Estado: **163 endpoints `/v1`** (+well-known/health), OpenAPI via `@elysiajs/openapi` com catálogo manual de 1.732 l. (`api/src/openapi/catalog.ts`), ratchet de inventário (`missingSchema: []`, `missingTest: 2`), 27 módulos em `packages/contracts` (2.341 l.). Mas dashboard hoje = **cliente agregando lista**: `/admin` baixa PQRS+SAC e conta no browser; `/plataforma` conta administradoras sobre `limit=50`; `/porteria` monta histogramas no cliente. Isso quebra em escala, vaza lista nominal para KPI e diverge entre telas.

Padrão alvo de contrato:

1. **BFF por shell, tipado em `packages/contracts/dashboards.ts`**: `GET /v1/dashboards/{shell}/summary` (home: widgets em 1 chamada) + `GET /v1/dashboards/{shell}/widgets/{widgetId}` (drill/refresh), envelope `{widget_id, scope, value, currency?, as_of, drilldown_href, state: ok|pending|unavailable}` — generaliza o único existente (`/v1/council/dashboard-summary`, que já acerta no `null` honesto) e aposenta a agregação no cliente. Grant por (shell,widget,papel,escopo) **no servidor** (RN-1 M14; esconder na UI não é controle), com `DashboardWidgetViewed/Denied` → M37/M34.
2. **Não construir o motor M14 completo primeiro**: tabelas `dashboard_shell/widget_def/grant/layout/sla_target` + layout persistido são fase 2; fase 1 é BFF tipado por shell com catálogo em código (registry de widgets no servidor, espelhando o registry de rotas da web). Layout customizável só depois de existir o que customizar.
3. **Por dashboard, o que falta de contrato/endpoint**:
   - **DB-0**: UI sobre endpoints já existentes — `platform/finance/{mrr,invoices,credit-notes,coproperties}`, `platform/sales/{pipeline,leads,proposals}`, `platform/onboarding/runs*`, `platform/ops/{health,flags,incidents,jobs}`, `platform/compliance/support-sessions` (M59–M63); faltam agregados Wompi/DIAN/IoT/marketplace/transfers e `platform_roles` na UI.
   - **DB-A**: **tudo** — contexto portfolio na sessão (memberships já trazem `management_company_id`), agregações cross-copropiedad com RLS de portfolio (policy nova, regra C `TO gestiaph_app`), ranking/SLA/financeiro consolidado sem misturar NIT/PUC.
   - **DB-B**: BFF admin (PQRS/SAC/reservas/tareas/porteria/paquetes) + contratos novos `cartera.ts` (M8), `pagos.ts` (M9 intent/settlement), `comunicaciones.ts` (M6 já parcial), `asambleas.ts` (M10); hoje faltam contratos Zod de M8/M10/M13/M14 (auditoria).
   - **DB-C**: `fiscal.ts` (PUC/journal/período/FE DIAN) — hoje domínio puro + provider manual; depende de PT DIAN (decisão pendente).
   - **DB-D**: preencher os 3 widgets null (M32 persistência), criar aprovação (M36), tesorería M45.
   - **DB-F/E**: contratos de visita/pacote com transição (M3/M4), estado de cuenta + intent de pago (M8/M9), mis-PQRS com solicitante/SLA (M5), encuestas (M17, contrato `polls.ts` já existe), notificaciones (M74: `push.ts` existe; falta centro in-app + preferências + WhatsApp).
   - **Proveedor/vitrine**: conta+perfil+leads (M27 backend inteiro; M43 já tem 6 rotas e selo), papel novo `profesional`/`proveedor` no RBAC ou membership de marketplace separada (decisão §5).
4. **Realtime**: hoje só LiveKit (intercom/walkie/gravação) — nenhum WS/SSE/polling de dashboard (`staleTime` 30s global). Alvo: SSE por shell para eventos operacionais (visita chegou, pacote, PQRS vencida, incidente) alimentado pelo outbox M73→M74; polling curto só em DB-F como ponte. LiveKit cobre citofonía/asamblea (M15/M65/M10); MQTT/IoT (M12) entra como widget de saúde, não como canal de UI.
5. **Integrações externas por widget**: **Wompi** (merchant-config/checkout-signature/webhook existem; falta criar intent a partir de cargo M8, credencial por copropiedad, settlement→conciliación M35; widget DB-0 de volumen/fallos), **DIAN** (provider manual/fila; FE real depende de PT — widget só de estado até lá), **WhatsApp** (zero código; canal primário de aviso M6/M74 com opt-in e janela Ley 2300 — sem ele, sino in-app não alcança residente), **LiveKit** (pronto p/ intercom; falta chamada residente↔portería a partir da home DB-E/F e asamblea M10). Regra: widget de integração mostra estado do adaptador (`ok|degraded|not_configured`), nunca número inventado.

## 5. Números crus, lacunas por severidade, ordem e decisões

### 5.1 Telas existentes × alvo (v1 vendável, não roadmap completo)

| Dashboard | Existe (rotas) | Alvo v1 | Lacuna | Observação |
|---|---|---|---|---|
| DB-0 Plataforma | 2 | 12 | 10 | ~7 com backend pronto (M59–M63) |
| DB-A Administradora | 0 | 8 | 8 | produto novo (portfolio) |
| DB-B Admin PH | 16 | 20 | 4 | +cartera, pagos, comunicaciones, asambleas |
| DB-D Consejo | 5 | 7 | 2 | 2 das 5 são shell 501/null |
| DB-C Contador/prof. condomínio | 0 | 8 | 8 | accountant emprestado do consejo |
| DB-F Portería/campo | 2 | 8 | 6 | 1 tela leitura + intercom |
| DB-E Residente | 6 | 11 | 5 | 2 sem backend (vitrine) |
| Proveedor condomínio | 1 | 5 | 4 | fluxo token, sem conta |
| Profissional residente | 0 | 5 | 5 | sem papel/conta |
| Agentes M42 | 4 | 4 | 0 | 4/4 mock |
| Cuenta/auth | 7 | 9 | 2 | +perfil, preferencias |
| **Total** | **43** (+1 redirect `/`) | **97** | **54** | ≈36 reais, 4 mock, 4 shell/null/501 |

### 5.2 Lacunas por severidade (dono)

**P0 — bloqueia vender/operar:** (1) DB-A administradora inexistente — INT+SD+DB (RLS portfolio); (2) residente sem saldo/pagar/mis-PQRS — DB+INT (M8/M9/M5); (3) porteria sem operar visita/pacote — SD+FDE (M3/M4); (4) M74 notificações (sino+push+WhatsApp) — INT; (5) drift `supervisor_seguridad` no contrato de sessão — INT (horas); (6) BFF de dashboard + fim da agregação no cliente (KPI errado com `limit=50`) — INT+DP; (7) consejo com widgets null/501 em demo — SD (M32/M35).
**P1:** DB-0 completar sobre M59–M63 (DP+INT, barato); DB-C contador (DB+INT, depende M13/PT); tela M17 encuestas (DP, backend pronto); agentes sair do mock ou sair da nav (INT); vitrine backend M27 ou esconder prestadores (INT+SD); busca Cmd-K + contexto papel/escopo no topbar (DP); unificar KPI/gráfico/tabs/order (DP); encuestas/notificaciones/preferencias em cuenta (DP+INT).
**P2:** portal proveedor com conta, profissional residente completo, centro jurídico M22, M75 analytics nos shells, layout persistido M14, white-label L1, BI export.

### 5.3 Ordem de construção sugerida (respeitando a fila de migrations e a auditoria)

1. **Higiene sem migration**: drift de papel, unificar KPI/ECharts/tabs/order, `roles` explícito em toda rota, landing p/ todo papel, strings p/ locales. (DP+INT)
2. **DB-0 sobre backend pronto** (billing/vendas/onboarding/ops) + `platform_roles` na UI — maior valor por esforço. (DP)
3. **BFF `dashboards.ts`** começando por DB-B/DB-D (aposenta agregação no cliente; consejo ganha widgets reais quando M32/M35 persistirem). (INT)
4. **M74 núcleo** (centro in-app + push web + preferências; WhatsApp em seguida) — destrava M6/M65 e o sino de todos os shells. (INT)
5. **DB-E/DB-F operáveis** na ordem da auditoria: M3/M4 estado → M5 SLA/resposta → M8/M9 dinheiro → telas de saldo/pagar/visitas/paquetes; PWA instalável aqui. (SD+FDE+DB+INT)
6. **DB-A administradora** (contexto portfolio + RLS + ranking/drill-down) — depois do BFF provado em DB-B. (SD+DB+SEG)
7. **DB-C contador** com M13; **proveedor/profissional com conta** com M27/M43; motor M14 completo (layout/grants persistidos) por último.

### 5.4 Decisões só do Julio (com recomendação)

| # | Decisão | Recomendação |
|---|---|---|
| D1 | DB-A administradora entra no piloto ou vende-se primeiro conjunto direto (P-AUTO)? | **Piloto com DB-A mínimo** (ranking+drill-down): é o cliente que paga (L1) e o diferencial; sem ele, `director` é papel decorativo |
| D2 | PWA × apps nativas (pendente da auditoria) | **PWA agora** (manifest+push web), nativo pós-piloto; shell/padrão idênticos |
| D3 | Profissional classe residente e proveedor têm conta/papel próprios ou seguem token/vitrine sem login? | **Conta própria** com papel de marketplace separado do membership de copropiedad; token só p/ primeira proposta |
| D4 | Advogado classe condomínio: papel `abogado` + centro jurídico M22 no v1? | Papel sim (barato, espelha accountant), centro jurídico P2 |
| D5 | Motor M14 completo (layout/grants persistidos) × BFF tipado por shell | **BFF tipado primeiro**; motor só com demanda de customização real |
| D6 | Rotas em es-CO (`/administradora,/contador`) × inglês dos docs (`/director,/platform`) | **es-CO**, congelar e corrigir docs (incl. inversão DB-A/DB-B) |
| D7 | WhatsApp oficial (BSP) como canal M74 já no piloto? | **Sim** — é o canal real do residente (FDE); in-app+push sozinhos não alcançam |

---

*Design Patterns C + Integrações/API C — frente de dashboards, coordenação Lume. Evidência levantada por leitura do clone (rotas, nav, shell, locales, contratos, endpoints); nenhum código executado, nenhum PR aberto.*

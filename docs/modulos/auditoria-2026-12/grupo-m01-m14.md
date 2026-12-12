---
snapshot: auditoria-2026-12
---

> **Snapshot imutável da auditoria de módulos 2026-12** (publicado 2026-12-12, dono C:
> Arquiteto). Fotografia datada: não editar — auditoria nova = pasta nova. Estado vivo
> mora no [índice único de módulos](../README.md) e no §9/frontmatter de cada spec.
> Caminhos `~/workspace/...` citados no texto são as fontes locais da auditoria.

# GestiaPH — Auditoria de módulos M1–M14 (system designer)

**Papel:** system designer (fronteiras, completude funcional, coerência do desenho), sob coordenação da Lume — carta em `~/workspace/gestiaph-time-papeis.md`. **Snapshot:** repo local `~/workspace/GestiaPH`, main até migration `0100` (2026-12-11); merges posteriores conhecidos incorporados como nota: `0101` M52, `0102` M69, `0103` M75, `0104` #524, `0105` M11 (#218). **Método:** só leitura (grep/ls/cat); nenhum código executado, nada instalado, nenhuma escrita no GitHub. Fontes: `AGENTS.md`, `docs/programa/catalogo-modulos.md`, `docs/programa/matriz-spec-codigo-2026-12-10.md` (defasada: foi gerada quando a main estava em `0017`; hoje `0100` — serve como registro de drift, não como estado), `~/workspace/gestiaph-analise-completa.md` (PRs/issues, snapshot 2026-12-11) e `docs/specs/modulos/M1…M14-*.md` cruzadas com o código.

**Como ler o %:** completude contra o **escopo completo da spec** (não contra o slice de demo), ponderando dados+RLS, API+contratos, telas por persona, seed, testes e integrações. Módulo com domínio puro testado mas sem tabela/rota/tela não passa de ~25%. **Estado:** `planejado` = spec sem código de produto; `parcial` = algo em produção de código, escopo incompleto; `completo` = spec cumprida ponta a ponta. **Nenhum módulo M1–M14 está completo.**

**Donos (toda lacuna tem um):** SD = system designer · ARQ = arquiteto de soluções · DP = design patterns · DB = banco de dados · SEC = segurança · INT = integrações/API · FDE = forward deployed engineer (lacunas de campo, seção própria §5).

## 1. Tabela-resumo

| Módulo | Nome (es-CO) | Estado | % | Pri. | Síntese de uma linha | PR/draft relevante |
|---|---|---|---|---|---|---|
| M1 | Directorio y onboarding | parcial | 70 | P0 | Unidades/personas/coeficientes/import reais; falta vínculo persona-unidad por API, export, leitura do próprio copropietario, regra de soma por jurisdição | #658/#659 `unit_kind` (fila) |
| M2 | Acceso y roles | parcial | 75 | P0 | Auth+RBAC+RLS+convites+MFA fortes; falta remover membership, grant L0 por endpoint, flags por plano/tenant, country pack | #598 (mergeado depois) |
| M3 | Portería y acceso | parcial | 20 | P0 | Só lista `visitor_log` (nome+hora); sem criar visita, QR, check-in/out, lista negra, aviso | #219 draft (diff irrevisável) |
| M4 | Paquetería | parcial | 15 | P1 | Só lista `parcel` pendente; sem registrar/notificar/entregar/devolver | #220 draft |
| M5 | PQRS | parcial | 45 | P0 | Radicar/listar/detalhe/status com radicado; sem solicitante, prazo/SLA, histórico, eventos, resposta ao residente | #231 draft (policy/prazos) |
| M6 | Comunicaciones | parcial | 35 | P0 | Avisos persistidos + evento + push (assinatura/provider) desconectados; sem entrega por canal, recibo, UI | — (issues M6: 12) |
| M7 | Reservas | parcial | 65 | P1 | Ciclo de reserva completo com EXCLUDE e eventos; sem CRUD de áreas, blackouts, cobro, check-in | — |
| M8 | Cartera | parcial (domínio) | 18 | P0 | Domínio puro testado (aging, alocação, mora, dunning); zero tabela/rota/tela/seed | — (RF-007…014) |
| M9 | Pagos en línea | parcial | 40 | P0 | Wompi merchant/checkout/webhook+`payment_intents`; sem criar intent por API, settlement, credencial por copropiedad, UI | — |
| M10 | Asambleas | parcial (domínio) | 15 | P2 | Domínio de quórum/voto + LiveKit (acesso/gravação); sem tabela/rota/tela de assembleia | — (G-LEGAL-ASM) |
| M11 | Mantenimiento | parcial | 45¹ | P1 | Tarefas list/patch/atribuir; 0105 (#218) traz work-order/PQRS→task; sem preventivos completos, evidência, SLA | #218 mergeado como 0105 |
| M12 | IoT / MQTT | parcial | 35 | P1 | Broker TLS+ACL, unlock enfileirado como evento, edge registry/pairing; sem publicar MQTT, adaptadores OEM, heartbeat→M21 | #466/#467 falham MQTT live |
| M13 | Fiscal/contabilidad/DIAN | parcial (domínio) | 25 | P2 | Domínio contábil + providers DIAN (manual/fila); sem tabela/rota/tela `/contador`, sem PT | #595 draft, #609 CUFE |
| M14 | Dashboards ejecutivos | parcial | 40 | P0 | Shells web reais agregando APIs; sem registro de widgets/grants/layout/SLA/eventos; DB-D com 1 widget real e 3 `null` | #654 StatCard; M75 (0103) é vizinho, não é M14 |

¹ M11: 35% no snapshot `0100`; 45% contando o merge conhecido `0105` (#218 work-order/PQRS→task com guarda do responsável). Média do grupo: **≈39%**. Distribuição: 0 completos, 14 parciais (3 deles só domínio: M8, M10, M13), 0 apenas planejados.

## 2. Fronteiras e coerência (leitura de system designer)

Mapa de dependência real hoje (não o do catálogo): **M2** (auth/membership/RLS) → **M1** (unidades/personas/coeficientes) → tudo que referencia unidad (M3, M4, M5, M7, M8, M10). **M6** é o barramento de saída que M3/M4/M5/M7/M8/M11 deveriam consumir e nenhum consome. **M8↔M9↔M13** é o triângulo do dinheiro e nenhum dos três fecha o circuito (M9 não cria intent a partir de cargo de M8; M8 não aplica settlement; M13 não recebe lançamento de nenhum). **M14** lê de todos e não tem modelo próprio. **M12** deveria alimentar M3/M11/M21 e hoje só enfileira comando.

Achados de fronteira (cada um com dono):

1. **`operations` é um monolito de 7 módulos** — `apps/api/src/modules/operations/{handlers,store}.ts` (650+886 linhas) mistura M3, M4, M5, M7, M11, M21, M33 e M44, com seed de todos em `store.ts:712` (`seedOperationsFixtures`). Fronteira de módulo não existe no código; qualquer PR de M3 toca o arquivo de M7. **Dono: SD** (extrair por módulo mantendo contrato; ver §6 onda 0).
2. **Domínio órfão é padrão repetido** — M8 (`modules/cartera/domain/`), M10 (`modules/assembly/domain.ts`), M13 (`modules/fiscal/`) têm regra pura testada e nenhum chamador fora dos próprios testes (grep de import externo vazio). Risco: a regra "congela" sem contato com persistência/RLS e diverge da spec silenciosamente. **Dono: DP** (regra: domínio novo nasce com fatia vertical mínima ou não nasce).
3. **Evento sem consumidor / consumidor sem evento** — M6 publica `communications.notice.published.v1`, M7 publica eventos de reserva (`store.ts:147,497`), M12 grava comando de unlock como evento (`access/door-unlock-handlers.ts:76`); M3/M4/M5/M11 não emitem nada. O outbox existe (`events/event-store.ts`, relay `0091`), falta o contrato de quem consome. **Dono: ARQ**.
4. **M69/M75 invadiram a fronteira de M6/M14** — intranet do residente (0102) e analytics 360 (0103) entraram antes de M6 entregar aviso e de M14 ter registro de widgets. Sem decisão registrada, "aviso" pode nascer em dois lugares (announcement × intranet post) e "KPI" em dois (dashboard × M75). **Dono: SD** (decisão de fronteira p/ Julio, §7).
5. **M52 × M11** — equipo operativo (0101) e manutenção (0105) compartilham "staff/tarefa"; o backfill do catálogo workforce (tenant real nasce vazio) mostra que a fronteira de provisionamento não foi desenhada. **Dono: SD**.
6. **Specs dizem `bloqueado`/`spec-only` onde já há código** — M8/M10/M13 se declaram `spec-only` no cabeçalho mas têm domínio; M3–M5, M7, M11 descrevem fixture onde há Postgres. Spec não é fonte confiável de estado; a matriz de 2026-12-10 já registrava esse drift e ele cresceu. **Dono: SD** (sincronizar cabeçalho §9 de cada spec no PR que tocar o módulo — regra da carta: PR sem doc = incompleto).

## 3. Design patterns — o que o repo já faz e onde desvia

Padrões canônicos observados (todo módulo deve seguir; **dono da conformidade: DP**):

| Padrão | Evidência | Quem segue | Desvio |
|---|---|---|---|
| RLS tenant por GUC `app.coproperty_id`, FORCE RLS, policy `*_tenant_isolation` | `tenant/rls.ts`, `copropertyIsolation` em `db/schema.ts`, migration `0020` | M1, M3–M7, M9, M11, M12 | Policies `TO public` em massa (160 `CREATE POLICY`, 45 arquivos) — varredura é o #634; regra C do Julio: policy nova já nasce `TO gestiaph_app` (**SEC/DB**) |
| Guard único `requireTenantContext` + allow-list de roles no handler | `tenant/guard.ts:9`, `auth/roles.ts` (18 roles) | todos com rota | Allow-lists duplicadas handler a handler e espelhadas à mão na web (`AdminPage.tsx:48` "Mirror the roles…") sem fonte única (**DP**) |
| Event store + outbox transacional (ADR-024), tipo `dominio.entidade.evento.vN` | `events/event-store.ts`, `0091_outbox_relay_functions.sql` | M6, M7, M12, M36, M17 | M3/M4/M5/M11 não emitem; M9 webhook não emite settlement (**ARQ**) |
| Idempotência por `Idempotency-Key` + fingerprint/replay | M6 (`announcement-rules.ts`, unique em `schema.ts:1727`), M12 unlock | M6, M12 | M3/M4/M5/M7/M9 (criação) sem chave — retry duplica visita/pacote/PQRS/reserva/intent (**INT**) |
| Contratos Zod compartilhados `packages/contracts` + OpenAPI catalog | `directorio.ts` (278 l.), `operations.ts`, `reservations.ts`, `communications.ts`, `openapi/catalog.ts` | M1, M5, M6, M7 | M3/M4 contrato mínimo dentro de `operations.ts`; M8/M10/M13 sem contrato; handlers parseiam body à mão em vez de schema (**INT/DP**) |
| Seed demo idempotente, IDs estáveis, es-CO, registrado em `SEED_STEPS` | `db/seed/index.ts:24`, regra no `AGENTS.md` | M1, M2, M3–M5, M7, M11 (via operations) | M6, M8, M9, M10, M12, M13, M14 sem seed próprio; seed de operations fora de `seed/modules/` (**DP/FDE**) |
| Domínio puro + testes unitários antes da persistência | M8, M10, M13, `reservation-policy.ts`, `announcement-rules.ts` | M6–M8, M10, M13 | Vira órfão quando a fatia vertical não vem (achado 2) (**DP**) |
| Erro estável `{error: snake_case, message: es-CO}` | `tenant/errors.ts`, handlers M6/M12 | M2, M6, M12 | Operations monta JSON de erro inline repetido (**DP**) |
| Dinheiro em centavos `bigint`, coeficiente em micro-unidades | M8 `Cents=bigint`, M9 `amount_in_cents`, M10 `COEF_SCALE=1_000_000n` | M8, M9, M10 | M13 usa `Minor=bigint` próprio — três convenções, nenhuma compartilhada (**DB/DP**) |
| Cross-tenant probe por tabela em CI | `tenant/cross-tenant-probe-tables.ts`, `tenant-isolation.test.ts` | tabelas tenant | Tabela nova sem probe entra sem prova (verificar M9 `payment_intents`, M6 `announcement` já listada) (**SEC**) |


## 4. Módulo a módulo

Formato: evidência (arquivo/linha) → lacunas para completar (dono) → expansões (dono) → decisão pendente do Julio. Patterns específicos no fim de cada módulo quando fogem do §3.

### M1 — Directorio y onboarding · parcial · 70% · P0

- **Spec:** vigente e a mais atualizada do grupo (`M1-directorio.md`, 267 l., decisões D-M1-1…4 de 2026-12-11); cabeçalho já reconhece o que falta. Catálogo: P0/E0.
- **Dados/RLS:** `unit`, `person`, `unit_membership`, `coefficient_version/value`, `coproperty_management`, `jurisdiction_rule` (migration `0003`, RLS em 6 tabelas; `jurisdiction_rule` com policy de leitura desde `0015`), `space_node` (`0037`), `unit_kind` (`0040`, sem RLS — catálogo global), `country_code` em `coproperties:97/units/persons/coefficient_version` (`db/schema.ts`). Coeficiente publicado imutável (`0007`).
- **API/contratos:** 9 rotas (`app.ts:439-449`: units CRUD, persons, coefficients current/versions/publish, onboarding import) + space-nodes (`app.ts:427-430`); contrato Zod `packages/contracts/src/directorio.ts`; serviço `modules/directorio/service.ts` (428 l.), import CSV atômico até 5.000 linhas (`onboarding.ts:4`).
- **Web:** 5 páginas (`features/directorio/pages/`: Unidades, Personas, Coeficientes, Importar, Configuracion), roles espelhadas em `routes.ts` (leitura admin/director/consejo; escrita só `admin_ph`).
- **Seed:** sim — `seed/modules/residents.ts` (unidades/personas/vínculos), `spatial.ts`, `tenants.ts`, IDs estáveis.
- **Testes:** ~103 `test()` em 6 arquivos (service, handlers, read-roles, onboarding, RLS T-1 `tenant/m1-directorio-rls.test.ts`); e2e real só tangencial.
- **Integrações/roles/es-CO:** consome M2; alimenta M7 (`unitsOfUser`, `service.ts:402`), M8/M10 (coeficiente). UI e erros es-CO; `personForReader` mascara contato para não-admin (`handlers.ts:116`).
- **Lacunas p/ completar:** (1) rota de vínculo persona-unidad sobre `unit_membership` — hoje só seed escreve vínculo (M1-10) — **SD**; (2) leitura do copropietario da própria unidad/coeficiente (US-4/T-7; hoje 403) — **SEC**; (3) soma de coeficiente lida de `jurisdiction_rule` por país, validação na criação (422) e rejeição de coeficiente zero com CHECK (M1-7; hoje soma fixa `=100` só no publish, `service.ts:376-381`) — **DB**; (4) export de directorio com auditoria (M1-6, depende D-6) — **SEC**; (5) anonimização de `person` (M1-8) — **SEC**; (6) onboarding L1→L2→unidades como fluxo único (hoje import isolado; platform onboarding é outro fluxo) — **SD**; (7) contrato de snapshot de coeficiente p/ M10 (M1-11) — **INT**; (8) API do catálogo `unit_kind` (#658) e FK (#659, na fila) — **DB**.
- **Expansões:** import Excel além de CSV e migração de legado Siigo/ERP (U36, com M13) — **INT**; onboarding de construtora em massa (U48) — **FDE**; outro país LatAm (ADR própria) — **ARQ**.
- **Decisão Julio:** export de directorio — quem pode e com que auditoria (Q-8/D-6). Coeficiente zero/tolerância já decididos provisórios (D-M1-1/2), confirmar com asesor — não bloqueia.
- **Patterns:** é o módulo-modelo (contrato Zod, serviço separado do handler, RLS+probe, seed próprio). Desvio: soma `100` hardcoded viola "regra por país, não constante" da própria spec.

### M2 — Acceso y roles · parcial · 75% · P0

- **Spec:** vigente mas com drift conhecido (matriz: convites/platform/auditoria marcados ausentes e existem). Catálogo: P0/E0, transversal.
- **Dados/RLS:** `memberships`, `membership_invitation`, `access_audit_log` (`0010`), `platform_role_grant` (`0005`), `platform_support_session` (`0022`+`0025` leitura, `0081` guard), `two_factor` (`0019`), `rate_limit` (`0028`); RLS+FORCE (`0001`, `0020`), vínculo ativo L1→L2 fail-closed (`0084`/`0085`, `guard.ts:86-121`).
- **API/contratos:** sessão/memberships/troca de copropiedad, convites criar/aceitar (`app.ts:377-385`), platform coproperties/support-sessions (`app.ts:574,609`); Better Auth com verificação de e-mail obrigatória, reset com revogação, MFA TOTP+backup, rate-limit em banco (`auth/auth.ts:52-126`); 18 roles canônicos com label es-CO (`auth/roles.ts`).
- **Web:** Entrar/Registro/Recuperar/Restablecer/MFA/Invitación (`features/auth/pages/`, 6 páginas) + `/cuenta/seguridad`; e2e de login e gate 2FA (`e2e/login.e2e.ts`).
- **Seed:** usuários demo por role/tenant + memberships + grants (`seed/modules/users.ts`, `memberships.ts`).
- **Testes:** o mais testado do grupo (~328 `test()` somando auth+tenant, incl. cross-tenant probes G1–G6, RLS inventory, guard revocation).
- **Integrações:** e-mail via Gmail SMTP em produção / outbox em dev, fail-fast sem provider (`auth/email-sender.ts:87-110`); MFA obrigatório p/ platform (`modules/platform/guard.ts`).
- **Lacunas p/ completar:** (1) remover/suspender membership (não há DELETE; desligar funcionário hoje é impossível por API) — **SEC**; (2) conceder/revogar grant L0 por endpoint auditado (M2-6) — **SEC**; (3) feature flags por plano/tenant (U44; hoje só flag de plataforma em `platform/ops.ts:203`) — **ARQ**; (4) country pack (timezone/locale/retenção por país, M2-9) — **ARQ**; (5) aposentar `dev-store.ts` de qualquer caminho não-dev e provar em staging (M2-2) — **SEC**; (6) auditar listagem platform e troca de copropiedad de forma uniforme — **SEC**; (7) política de recuperação/MFA e textos es-CO definitivos (M2-10) — **FDE**.
- **Expansões:** SSO/OIDC para administradoras grandes — **INT**; PIN de staff como step-up (DC-6, com M3/M11) — **SEC**; passkeys — **SEC**.
- **Decisão Julio:** nenhuma bloqueante nova; D-4 (roles L0 restantes) e retenção de logs (asesor) seguem registradas na spec.
- **Patterns:** fail-closed em tudo (sem vínculo ativo = sem acesso; sem provider de e-mail = não sobe). Desvio: policies `TO public` concentradas aqui (alvo do #634) — **handoff SEC/DB**.

### M3 — Portería y acceso · parcial · 20% · P0

- **Spec:** completa no papel (334 l., M3-1…M3-8), cabeçalho honesto ("sem as regras de negócio"). Catálogo: P0/E1, App Campo.
- **Dados/RLS:** só `visitor_log(id, coproperty_id, visitor_name, checked_in_at)` (`schema.ts:1125`, migration `0013`, RLS). Sem `visits`/`visit_events`, sem unidad, documento, placa, estado ou saída.
- **API/contratos:** uma rota de leitura `GET /v1/porteria/visitors` (`app.ts:453`, roles porteria/admin_ph em `operations/handlers.ts:628-639`); contrato mínimo em `operations.ts`. Unlock de porta é M12 (`app.ts:416`), não M3.
- **Web:** `/porteria` (540 l., roles porteria/admin/staff/consejo) lista visitantes e pacotes + guest Wi-Fi; sem registrar visita.
- **Seed:** 20 visitantes es-CO relativos a hoje (`operations/store.ts:795-812`).
- **Testes:** isolamento de tabela e matriz 403 (operations); nenhum teste de fluxo de visita porque não há fluxo.
- **Integrações:** nenhuma (sem aviso M6, sem QR, sem OEM; citofonía é M15/LiveKit parcial fora daqui).
- **Lacunas p/ completar:** (1) modelo `visit`+`visit_event` append-only com unidad/documento/placa/estado (M3-1) — **DB**; (2) API criar/pré-registrar/check-in/check-out/revogar/escalar com `Idempotency-Key` (M3-2) — **INT**; (3) aviso ao residente via M6 na chegada (M3-4) — **SD**; (4) QR de visitante e lista negra por documento/placa (U39) — **SEC**; (5) bitácora exportável auditada (M3-6) — **SEC**; (6) tela de portería operável (registrar em <60s, fila offline) — **FDE**; (7) recortar o #219 para diff revisável antes de aproveitar qualquer parte — **SD**.
- **Expansões:** parqueadero de visitante ligado à visita (U15, com M7) — **SD**; pré-registro por WhatsApp (U46, com M6/M19) — **INT**; biometría (gate G-DPA-BIO, default OFF) — **SEC**.
- **Decisão Julio:** superfície de campo (PWA × app nativa) vale para M3/M4/M11 de uma vez; duração padrão de autorização (Q-8); guarda de vigilância pode check-in ou só lê (Q-11).
- **Patterns:** desvio grave — tabela de log sem estado não é agregado de visita; não construir UI sobre `visitor_log`, migrar para `visit`.

### M4 — Paquetería · parcial · 15% · P1

- **Spec:** completa (272 l., M4-1…M4-6); estado declarado bate com o código. Catálogo: P1/E1 ext.
- **Dados/RLS:** só `parcel(id, coproperty_id, recipient_unit texto, received_at)` (`schema.ts:1139`, `0013`, RLS). `recipient_unit` é texto livre, não FK para `unit` — mesmo desvio que M7 já corrigiu (`0089`).
- **API/contratos:** só `GET /v1/parcels/pending` (`app.ts:456`, porteria/admin). Sem POST/notify/deliver/return, sem OTP, sem idempotência.
- **Web:** bloco na `/porteria`; residente não vê seus pacotes em tela nenhuma.
- **Seed:** 4 pacotes (`store.ts:814-825`). **Testes:** isolamento de tabela + 403; nada de ciclo de vida.
- **Lacunas p/ completar:** (1) `parcel` com estado, FK de unidad, transições e notificações (M4-1) — **DB**; (2) escrita registrar/notificar/entregar/devolver com 409+idempotência (M4-2) — **INT**; (3) eventos `Parcel*` sem PII + aviso M6 (M4-3/4) — **ARQ**; (4) alerta >72h e reporte (M4-5) — **SD**; (5) visão do residente (meus pacotes) — **FDE**; (6) recortar #220 da pilha F2 — **SD**.
- **Expansões:** foto da etiqueta/OCR de destinatário — **INT**; locker inteligente (com M12) — **ARQ**; correspondencia certificada/judicial com cadeia de custódia reforçada — **SEC**.
- **Decisão Julio:** dias até devolução (Q-1, com asesor) e superfície de campo (junto com M3).
- **Patterns:** mesmo desvio de M3 (log ≠ agregado). M3+M4 compartilham timeline de portería — desenhar juntos, entregar separados.

### M5 — PQRS · parcial · 45% · P0

- **Spec:** completa (277 l.); drift: fallback de `type_code` descrito não existe (código rejeita 400, `routing.ts`+`handlers.ts:213-218`). Catálogo: P0/E1.
- **Dados/RLS:** `pqrs` com radicado por copropiedad único, `type_code`, `routed_to ∈ {M5,M11,M21,M25,M33}`, status `open/in_progress/closed` (`schema.ts:974`, `0013`+`0018`, RLS). **Sem solicitante, sem unidad, sem prazo, sem histórico, sem anexo/resposta.**
- **API/contratos:** GET lista/detalhe, POST, PATCH status (`app.ts:419-424`); leitura só admin/staff/consejo — residente cria mas **não lê nem o próprio caso** (decisão C-1 registrada em `handlers.ts:36-46`); roteamento por tipo + heurística de manutenção→M11 (`routing.ts`); contrato em `operations.ts`.
- **Web:** residente cria (`ResidentePage`), admin lista/detalha/muda status (`AdminPage`, `PqrsDetailPage` 193 l.).
- **Seed:** 11 PQRS es-CO em 8 semanas, vários tipos/rotas (`store.ts:685-697`). **Testes:** pqrs, pqrs-status, routing, isolamento, e2-operations (~parte dos 128 de operations).
- **Lacunas p/ completar:** (1) solicitante+unidad no modelo e leitura do próprio caso (M5-8; destrava a persona residente) — **DB/SEC**; (2) `pqrs_type_rules` configurável com prazo em dias hábeis, vencimento e SLA visual (M5-2) — **SD**; (3) histórico append-only `pqrs_event` + resposta/comentários (M5-3) — **DB**; (4) eventos `pqrs.case.*.v1` p/ M6/M14 (M5-7) — **ARQ**; (5) `Idempotency-Key` no POST (M5-9) — **INT**; (6) anexos (foto do dano) com storage de M16 — **INT**; (7) fronteira com #231 (policy/prazos) × #218 já mergeado (PQRS→task) — não duplicar regra de prazo — **SD**.
- **Expansões:** resposta assistida por IA com revisão humana (M5-6, G-IA) — **ARQ**; canal WhatsApp/email de entrada (M19) — **INT**; encuesta de satisfacción ao fechar (M17) — **SD**.
- **Decisão Julio:** residente vê só as próprias PQRS ou todas do conjunto (D-4/Q-4 — recomendação SD: só as próprias + agregados anonimizados); prazos por tipo dependem de asesor (Q-1), mas o mecanismo configurável não precisa esperar.
- **Patterns:** radicado com advisory lock + unique é o padrão certo p/ numeração por tenant (reusar em M8/M13). Desvio: heurística por palavra no assunto roteando p/ M11 é frágil e invisível ao usuário.

### M6 — Comunicaciones · parcial · 35% · P0

- **Spec:** completa (272 l., M6-1…M6-8); cabeçalho preciso: "PR1 backend; sem envio por canal, sem UI, sem recibos". Catálogo: P0/E1–E2.
- **Dados/RLS:** `announcement` + `processed_event` (`0094`, RLS, unique de idempotência, checks de camada/crisis/justificativa em `schema.ts:1709-1749`); `push_subscription` (`0050`, RLS).
- **API/contratos:** GET/POST `/v1/communications/announcements` (`app.ts:425-426`) com idempotência+fingerprint, crisis só admin, audiência conjunto/torre/unidad validada (`announcement-rules.ts`); push vapid/subscribe/unsubscribe (`app.ts:632-634`); contrato `communications.ts` (35 l.) + OpenAPI. Evento `communications.notice.published.v1` via outbox (`communications/store.ts:94`).
- **Web:** **nenhuma tela** consome announcements (grep em `apps/web/src` vazio); push sem cliente web ligado.
- **Seed:** nenhum. **Testes:** ~53 (regras, HTTP, RLS, push rules/provider).
- **Integrações:** provider Web Push VAPID existe (`push/web-push-provider.ts`) mas **ninguém chama o envio**; sem email/SMS/WhatsApp, sem `notification_request`, sem preferência/opt-out, sem janela horária (Ley 2300) aplicada ao envio.
- **Lacunas p/ completar:** (1) consumidor idempotente do outbox → `notification_request` → entrega in-app com recibo de leitura (M6-3) — **ARQ**; (2) ligar push de verdade (provider já existe) + `contact_preference`/opt-out (M6-4) — **INT**; (3) telas: publicar (admin) e feed (residente) es-CO — **FDE**; (4) horário por categoria + exceção crisis auditada (M6-5) — **SEC**; (5) seed de avisos demo — **FDE**; (6) fronteira announcement × post de intranet M69 (um é aviso oficial, outro é conteúdo) — **SD**.
- **Expansões:** WhatsApp oficial (template/opt-in; Baileys é risco ToS, Q-5) — **INT/SEC**; email/SMS (M6-7) — **INT**; cartelería M20 consumindo aviso — **SD**.
- **Decisão Julio:** WhatsApp entra no produto e por qual via (oficial × não oficial — recomendação: só oficial); quem pode furar opt-out em crisis (Q-7).
- **Patterns:** é o melhor exemplo de idempotência+fingerprint do repo; desvio é arquitetural: publicou evento sem consumidor — outbox sem relay de negócio vira log.

### M7 — Reservas · parcial · 65% · P1

- **Spec:** completa (288 l.); drift grande a favor do código (matriz M7: a=6, b=7 — EXCLUDE, FK de unidad, transições e eventos vieram depois). Catálogo: P1/E2+.
- **Dados/RLS:** `common_area` + `reservation` (`schema.ts:997,1013`, `0013`, RLS), FK composta p/ área e p/ `unit` (`0089`), EXCLUDE gist anti-sobreposição p/ pending/confirmed (`0088`), grant só de `status` ao app role.
- **API/contratos:** áreas (leitura), reservas lista/minhas/criar/aprovar/rejeitar/cancelar (`app.ts:459-479`); política de antecedência/duração/limite (`reservation-policy.ts`), holder só cancela a própria unidad, eventos por stream (`store.ts:147,497`); contrato `reservations.ts`.
- **Web:** admin lista/aprova (`AdminReservasPage` 501 l.), residente vê zonas (`ResidenteZonasPage`); criar reserva pela web é caminho de admin, residente ainda limitado.
- **Seed:** 4 áreas + 8 reservas em todos os estados (`store.ts:746-772`). **Testes:** lifecycle, policy, range, routes, overlap/concorrência, isolamento.
- **Lacunas p/ completar:** (1) CRUD de áreas comuns (hoje só seed cria área — cliente novo não configura salón/BBQ) — **SD**; (2) blackouts e bloqueio por OT ativa de M11 (M7-5) — **SD**; (3) aviso M6 de aprovação/cancelamento/recordatorio (M7-6) — **ARQ**; (4) check-in/no-show e liberação do horário — **FDE**; (5) reserva em nome de terceiro com motivo auditado — **SEC**; (6) `Idempotency-Key` na criação — **INT**.
- **Expansões:** cobro de depósito/multa via M8/M9 (M7-8, depende D-1) — **SD**; parqueadero de visitante (U15) — **SD**; lista de espera — **FDE**.
- **Decisão Julio:** parâmetros padrão (2 ativas, 24h–90d, 4h — Q-3) e política de cancelación/no-show (Q-7); depósito entra ou não (Q-1).
- **Patterns:** EXCLUDE no banco + advisory lock + grant por coluna é o padrão-ouro de concorrência do repo — reusar em M3 (cupo), M10 (voto), M8 (alocação).

### M8 — Cartera · parcial (só domínio) · 18% · P0

- **Spec:** completa (230 l., M8-1…M8-6) mas se declara `spec-only` — desatualizada: domínio existe. Catálogo: P1 leitura/P2 edição, E3. É o módulo que separa demo de produto (issues RF-007…014).
- **Dados/RLS:** **nenhuma tabela** (`billing_charges`/`ledger_allocations` não existem; grep em migrations/schema vazio). Sem seed.
- **API/contratos:** nenhuma rota; `GET /v1/finance/month-close` responde sempre 501 (`modules/finance/handlers.ts`, contrato `finance.ts` documenta o 501). OpenBot devolve `not_implemented` p/ resumo de cartera.
- **Domínio:** `cartera/domain/cartera.ts` (310 l.: aging 1-30/31-60/61-90/+90, juros de mora, `allocatePayment`, reversão) + `dunning.ts` (plano de cobrança) + adapter Wompi; ~51 testes unitários. Nenhum chamador fora de teste.
- **Web:** nenhuma tela de estado de cuenta (só mock de agente em `features/agentes/mock-data.ts`).
- **Lacunas p/ completar:** (1) tabelas `billing_charge`, `ledger_allocation`, `payment_agreement` com RLS e FK p/ unidad (M8-1) — **DB**; (2) geração mensal de cuota desde coeficiente M1 + extraordinarias aprovadas em M10 — **SD**; (3) aplicar settlement de M9 idempotente (M8-2) — **INT**; (4) estado de cuenta residente/admin + aging consolidado (M8-3/4/6) — **FDE**; (5) acuerdos de pago e pagos parciales (M8-5) — **SD**; (6) seed de cartera demo coerente com M9 — **FDE**; (7) contrato Zod `cartera.ts` — **INT**.
- **Expansões:** score de morosidad explicable (M58) — **ARQ**; cobranza Ley 2300 com janelas (M54) — **SEC/FDE**; Bre-B (M55) — **INT**; reporte a centrales (D-10/11, asesor) — **SEC**.
- **Decisão Julio:** ordem de aplicação do pagamento (mora→vigente→extraordinaria × antiguidade, D-1/Q-1 — recomendação: antiguidade com mora primeiro dentro do cargo, registrar em ADR); faixas de mora (D-2).
- **Patterns:** domínio puro em `bigint` centavos está certo; desvio é não ter fatia vertical — é o maior risco de retrabalho do grupo junto com M13.

### M9 — Pagos en línea · parcial · 40% · P0

- **Spec:** completa (348 l.); drift: webhook já persiste antes do 200 e `payment_intents` já existe (spec diz que não). Catálogo: P2/E3, INT-PAY (Wompi titular por copropiedad).
- **Dados/RLS:** `wompi_webhook_events` com checksum unique + RLS deny-all (`0002`/`0009`), `payment_intents` com RLS+unique `(coproperty_id, reference)` (`0100`, `schema.ts:2231`). Sem `payment_settlements`, sem credencial por copropiedad.
- **API/contratos:** merchant-config, checkout-signature (valor vem da linha do intent, mismatch 422 — `payments/wompi-routes.ts:77-145`), webhook com checksum+dedupe+500 p/ redelivery (`:146-212`), rotas em `app.ts:627-638`. **`insertPaymentIntent` existe mas nenhuma rota cria intent** — só teste chama (`payments/intents.ts`, `intents-db.test.ts`). `wompi/client.ts` só tem `getMerchantAcceptance`, sem `createTransaction`.
- **Web:** nenhuma tela de pagar. **Seed:** nenhum intent demo. **Testes:** ~61 (webhook, rotas, config, intents DB, domínio pagos/split).
- **Lacunas p/ completar:** (1) `POST /v1/payments/intents` com valor derivado de cargos M8 + idempotência (M9-3) — **INT**; (2) settlement: webhook aprovado → transição do intent → evento p/ M8 aplicar (M9-7) — **ARQ**; (3) credenciais Wompi por copropiedad cifradas (M9-4; hoje config global) — **SEC**; (4) tela residente "pagar mi cuota" + comprobante não-FE (M9-8) — **FDE**; (5) reconciliação Wompi↔cartera (com M35) — **DB**; (6) seed intent+webhook demo — **FDE**.
- **Expansões:** Bre-B (M55) — **INT**; split administradora/copropiedad (`pagos/domain/split.ts` já esboça) — **ARQ**; débito automático/recurrencia — **INT**.
- **Decisão Julio:** titular Wompi é NIT da copropiedad (D1 do programa) — confirmar que não haverá conta guarda-chuva da administradora (Q-2); quem responde por chargeback/reembolso (Q-5, CFO+asesor).
- **Patterns:** webhook persist-before-200 + dedupe por checksum é o padrão certo; desvio: intent sem rota de criação = meia-fatia vertical (tabela sem produtor).

### M10 — Asambleas · parcial (só domínio) · 15% · P2

- **Spec:** completa (339 l., M10-1…M10-7), `spec-only` desatualizada. Catálogo: P2/E6, gate G-LEGAL-ASM.
- **Dados/RLS:** nenhuma tabela de assembleia. Polls de M17 (`0053`) **não** são assembleia (votação leve ≠ ato Ley 675) — fronteira a não confundir.
- **Domínio:** `assembly/domain.ts` (249 l.: estados, quórum por coeficiente em micro-unidades, tally, maioria ordinária/qualificada 70%, acta só com quórum e itens fechados) + ~24 testes; LiveKit tem admissão de assembleia e gravação com consentimento (`livekit/assembly-access.ts`, `recording-*.ts`) sem assembleia persistida para admitir.
- **API/Web/Seed:** nenhuma rota/tela/seed de assembleia; consome coeficiente de M1 (snapshot ainda não existe, M1-11) e poder de M16.
- **Lacunas p/ completar:** (1) modelo `assembly/item/attendance/vote/quorum_check` com RLS e snapshot de coeficiente (M10-1) — **DB**; (2) convocatoria com prazo e canal M6 (M10-2) — **SD**; (3) presença/quórum/votação por item com anti-duplo-conteo por unidad (M10-3) — **SEC**; (4) apoderado com poder M16 (M10-4) — **INT**; (5) virtual/híbrida sobre LiveKit existente (M10-5) — **INT**; (6) acta → firma M36 → documentos M16 (M10-6) — **SD**; (7) telas consejo/residente es-CO + seed de assembleia demo — **FDE**.
- **Expansões:** actas assistidas por IA com aprovação humana (M57) — **ARQ**; votação antecipada/assíncrona regulamentada — **SEC**.
- **Decisão Julio:** nenhuma de produto antes do dictamen legal (quórum, maiorias, identificação do votante virtual — Q-1…Q-6 são do asesor); decisão dele é só prioridade (P2 mantido?).
- **Patterns:** coeficiente em `bigint` micro é correto p/ quórum exato; desvio: LiveKit de assembleia antes da assembleia — integração à frente do domínio persistido.

### M11 — Mantenimiento · parcial · 45% (35% no snapshot) · P1

- **Spec:** completa (349 l.); drift: `work_task`+RLS já existiam quando a spec dizia que não. Catálogo: P2 slice/E5, App Campo.
- **Dados/RLS:** `work_task` (`schema.ts:1053`, `0013`, RLS, status/prioridade/source com CHECK, `assignee_user_id` desde `0030`); merge `0105` (#218) adiciona work-order e PQRS→task com guarda do responsável atual. Sem `task_activity`, evidência/foto, plano preventivo como entidade, SLA.
- **API/contratos:** GET tarefas + PATCH status/atribuir com regra manager×staff-própria (`app.ts:480-485`, `handlers.ts:440-526`); contrato `workforce.ts` (32 l.).
- **Web:** `AdminTareasPage` (295 l.) lista e muda status; `EquipoPage` é M52. Staff em campo sem tela própria.
- **Seed:** 5 tarefas em todos os estados (`store.ts:773-779`); catálogo workforce demo só nas copropiedades demo (backfill p/ tenant real já planejado, fora deste grupo). **Testes:** operations + e2 slice (PQRS manutenção→tarefa).
- **Lacunas p/ completar:** (1) criar tarefa/OT por API completa (manual, preventiva, inspeção) com transição validada — **SD**; (2) `task_activity` append-only + foto/evidência (storage M16) — **DB**; (3) planos preventivos recorrentes (ascensor, planta, piscina) gerando OT — **SD**; (4) SLA/prazo e escalamento p/ M14/M6 — **ARQ**; (5) eventos `workforce.task.*` (M11-9) — **ARQ**; (6) tela de campo do staff (minhas tarefas, fechar com foto) — **FDE**; (7) fronteira M11×M52×M23 (ativo) registrada — **SD**.
- **Expansões:** origem MQTT/sensor com debounce (M11-10, com M12) — **INT**; custo de OT → M24/M13 — **SD**; avaliação do residente ao fechar — **FDE**.
- **Decisão Julio:** modelo de estados/entidades já foi decidido na prática pelo #218; registrar como decisão e fechar D-1/D-2 da spec.
- **Patterns:** PATCH com `ownOnly` p/ staff é bom padrão de autorização por linha além do RLS; desvio: tarefa sem histórico não sustenta auditoria de manutenção.

### M12 — IoT / MQTT · parcial · 35% · P1

- **Spec:** completa (378 l., M12-1…M12-8), gates G-HW-OEM/G-TENANT/G-STAGING. Catálogo: demo story/E2, INT-M25/INT-M26.
- **Dados/RLS:** `edge_device`, `camera`, `edge_event` (`0051`, RLS, FK composta mesmo-tenant), `edge_announce` (`0087`, pré-tenant, sem RLS por desenho); sem tabela de porta/dispositivo de acesso nem de comando (comando é evento).
- **API/contratos:** unlock enfileirado com idempotência+motivo+role única (`access/door-unlock-handlers.ts`, comentário explícito: "No broker publish here"), edge announce/claim (`app.ts:522-526`); contrato `access.ts`/`edge.ts`. `ingestEdgeEvent` existe e **nenhuma rota chama** (`edge/event-ingest.ts:32`).
- **Infra:** Mosquitto TLS 8883, `allow_anonymous false`, ACL por `coproperty_id`, provisionamento e gen-tls (`infra/mqtt/`); testes de isolamento MQTT e ACL (~parte dos ~100 de access/edge/mqtt).
- **Web/Seed:** nenhuma tela de dispositivos; nenhum seed de edge/porta.
- **Lacunas p/ completar:** (1) publicar comando no broker a partir do evento + confirmação do edge (fecha o unlock) — **INT**; (2) registro de portas/dispositivos de acesso ligado a M3 — **DB**; (3) rota de ingestão de evento OEM com dedupe (M12-5) — **INT**; (4) adaptadores ZKTeco/Hikvision + lab H1 (M12-1/4) — **INT/FDE**; (5) heartbeat → `equipment_failure` p/ M21/M11 (M12-7) — **ARQ**; (6) tela admin de dispositivos/estado — **FDE**; (7) pentest MQTT antes de piloto (Q-7) — **SEC**.
- **Expansões:** sensores de áreas comuns (M66) — **ARQ**; vídeo Frigate/MediaMTX (M71, já tem `camera`/`edge_event`) — **INT**; abertura por QR do visitante (com M3) — **SEC**.
- **Decisão Julio:** quem pode abrir porta remotamente (Q-3 — recomendação: porteria+admin com motivo, nunca residente); primeiro piloto/edge real (Q-8) — sem cliente piloto, M12 fica em lab.
- **Patterns:** comando como evento idempotente antes do transporte é o desenho certo (outbox); desvio: `edge_announce` pré-tenant é exceção ao RLS que precisa de revisão SEC permanente — **handoff SEC**.

### M13 — Fiscal completo (contabilidad, DIAN, NIIF) · parcial (só domínio) · 25% · P2

- **Spec:** a maior do grupo (514 l., M13-1…M13-8), `spec-only` desatualizada. Catálogo: P2/E4, gate G-FISC. Exclusão explícita do programa: FE DIAN não é promessa de produto terminado.
- **Dados/RLS:** nenhuma tabela contábil/fiscal. #595 (draft) traz numeração DIAN com RLS sem reuso — risco alto, corpo do PR vazio; #609 (CUFE) mergeado por outra frente.
- **Domínio:** `fiscal/domain/journal.ts` (592 l.: partida dobrada, períodos, alocação) + providers `manual-dian`, `queue`, `habilitacion`, `registry` atrás de `FiscalDocumentProvider`; ~117 testes. Nenhum chamador fora de teste.
- **API/Web/Seed:** nenhuma rota, nenhuma tela `/contador`, nenhum seed (PUC não existe como dado).
- **Lacunas p/ completar:** (1) `chart_of_accounts` PUC por copropiedad + `journal_entry/line` com RLS, partida dobrada e idempotência (M13-1/2) — **DB**; (2) `accounting_period` com fechamento bloqueado por conciliação M35 (M13-3) — **SD**; (3) lançamento automático desde M8/M9/M24 (a fronteira que dá valor) — **SD**; (4) numeração fiscal atômica sem reuso (M13-4; recortar #595 com corpo e revisão) — **SEC/DB**; (5) provider PT sandbox→produção com flag (M13-5) — **INT**; (6) tela do contador (libro, comprobantes, cola DIAN) es-CO — **FDE**; (7) seed PUC+lançamentos demo — **FDE**.
- **Expansões:** RADIAN/exógena/NIIF (M13-7/8) — **INT**; sync Siigo/Helisa (M47) — **INT**; OCR de facturas (M48) — **INT**.
- **Decisão Julio:** PT (provedor tecnológico) — shortlist/assinatura (Q-7) e emissor FE NIT copropiedad × administradora (Q-1); sem PT não há C2, mas C1 (libro interno) não precisa esperar.
- **Patterns:** provider atrás de interface com fila e habilitação é o padrão certo p/ DIAN; desvio: domínio fiscal sem lançamento real é o órfão mais caro (592 l. sem produtor).

### M14 — Dashboards ejecutivos · parcial · 40% · P0

- **Spec:** completa (357 l., M14-1…M14-10, shells DB-0…F); cabeçalho diz `fixture` — hoje já há dado real agregado, mas não o motor da spec. Catálogo: P0 slice/transversal, UX-D5; multi-sede é extensão.
- **Dados/RLS:** nenhuma tabela `dashboard_*`. Único endpoint próprio: `GET /v1/council/dashboard-summary` (`app.ts:386`) com 1 widget real (aprovações M36 do Postgres) e 3 `null` honestos de M32 (`council/handlers.ts:29-41` — sem fixture, correto).
- **Web:** shells reais por persona agregando APIs existentes — `/admin` (674 l., KPIs PQRS/SAC/reservas/tarefas), `/consejo`, `/plataforma`+clientes, `/residente`, `/porteria`, home. **Sem shell `/director`** (L1 administradora não tem dashboard próprio; director cai em telas de admin/directorio). #654 traz StatCard+axe.
- **Seed:** indireto (dados de operations/directorio alimentam os KPIs). **Testes:** council routes (~20 com platform), e2e real de landing por role.
- **Integrações:** M75 analytics (0103) é o vizinho de métricas/tendências — fronteira não registrada (achado 4).
- **Lacunas p/ completar:** (1) registro `dashboard_shell/widget_def/widget_grant` com verificação no servidor (M14-1/2) — **ARQ**; (2) shell do director L1 multi-copropiedad com drill-down (M14-5/6, UX-D5) — **SD**; (3) layout persistido por role/escopo (M14-3) — **DB**; (4) SLA targets e widgets operativos faltantes (portería/paquetes/OT) — **SD**; (5) eventos de uso p/ M37 (M14-8) — **ARQ**; (6) fronteira M14 (operativo, tempo real) × M75 (analítico, tendência) registrada — **SD**.
- **Expansões:** widgets de cobrança W-D1/W-D4 quando M8 existir (M14-7) — **SD**; benchmark entre conjuntos (M75 opt-in) — **ARQ**; dashboard público de transparencia (com M32) — **SEC**.
- **Decisão Julio:** L1 vê saldo/aging por unidad ou só agregado (Q-1, Ley 1581 — recomendação: agregado por padrão, detalhe com grant auditado).
- **Patterns:** `null` em vez de fixture é o padrão honesto a manter; desvio: KPI calculado na web a partir de listas (AdminPage) não escala nem audita — widget deve ser consulta do servidor com grant.

## 5. Lacunas de campo — lente FDE (separadas das técnicas; dono: FDE)

Validação contra uma copropiedad colombiana real (Ley 675 de 2001, reglamento interno, consejo, revisor fiscal, portería tercerizada, residentes por WhatsApp). O que o cliente pede na primeira semana, por módulo:

| Módulo | Realidade de campo | Lacuna de campo (FDE) |
|---|---|---|
| M1 | La administradora llega con Excel de Siigo/Helisa o papel: coeficientes que no suman 100, parqueaderos y depósitos como unidades, arrendatarios ≠ propietarios | Import que reporta coeficientes que no cuadran sin bloquear todo; distinguir propietario/arrendatario/residente en el vínculo; onboarding asistido <10 min (UX-D1) probado con un Excel real, no con el seed |
| M2 | El guarda y el todero no tienen correo corporativo; el consejo rota cada año; la administradora cambia de personal | Alta de staff sin email (usuario+PIN step-up), traspaso de roles de consejo en bloque tras asamblea, baja inmediata de quien sale (hoy ni siquiera hay DELETE de membership) |
| M3 | Portería es el cuello de botella: domiciliarios, visitantes, trasteos, personal de aseo por unidad; el guarda anota en minuta de papel | Registro en <60 s con documento/placa/foto opcional, aviso al residente que no dependa de que tenga la app, minuta digital que reemplace el libro físico con valor probatorio |
| M4 | Paquetes de Mercado Libre/Amazon a diario; el residente pregunta por WhatsApp "¿llegó algo para el 1204?" | Aviso automático al llegar y recordatorio a las 72 h; entrega con código/firma sin fricción para el guarda de turno |
| M5 | PQRS es obligación con plazos; el residente exige radicado y respuesta, y escala a la alcaldía/Inspección si no responden | Radicado visible con fecha de vencimiento, respuesta dentro del sistema (hoy el residente ni lee su caso), export para responder a la autoridad |
| M6 | El canal real es WhatsApp y la cartelera del ascensor; el correo no lo lee nadie; Ley 2300 limita horarios de contacto comercial/cobranza | WhatsApp oficial como canal de primera clase con opt-in; aviso de crisis (corte de agua, ascensor) que sí llegue de noche con justificación registrada |
| M7 | Salón comunal y BBQ se reservan con depósito y reglamento propio; hay conflictos de ruido y daños | Depósito y multa atados a la reserva, reglas por zona visibles antes de reservar, registro de entrega/devolución del espacio |
| M8 | La cuota se cobra mensual con descuento por pronto pago en muchos reglamentos; la mora se cobra con intereses y se reporta al consejo | Pronto pago, intereses de mora configurables, estado de cuenta que el residente entienda y paz y salvo en un clic |
| M9 | El residente paga por PSE/Nequi/Daviplata; la copropiedad tiene su propio NIT y cuenta | Checkout con los medios que la gente usa, comprobante inmediato, conciliación sin que el contador persiga referencias |
| M10 | Asamblea ordinaria anual (primeros 3 meses), quórum por coeficientes, poderes en papel, acta que se impugna si sale mal | Poder digital simple para el vecino que viaja, quórum en vivo visible, acta lista para firmar el mismo día |
| M11 | El todero y la empresa de aseo/vigilancia reportan por WhatsApp con fotos; lo preventivo (ascensor, planta, piscina, extintores) tiene fechas legales | Cierre de OT con foto desde el celular, calendario preventivo que no dependa de la memoria del administrador |
| M12 | Cada conjunto tiene hardware distinto (ZKTeco, Hikvision, citófono viejo) y presupuesto cero para cambiarlo | Piloto con el hardware que ya hay; nada de prometer marca sin acta de lab (Q-12 de M3) |
| M13 | El contador externo lleva Siigo/Helisa y presenta exógena; la copropiedad es ESAL con régimen especial | No pelear con el contador: export/sync limpio y libro interno; FE solo cuando el PT esté firmado |
| M14 | El consejo quiere 4 números: recaudo, mora, PQRS vencidas y novedades; el director quiere ver todos sus conjuntos | Dashboard de consejo en lenguaje no técnico y vista L1 multi-conjunto; nada de widgets que muestren `null` en la demo |

**Seed demo (FDE):** o seed atual é bom em M1/M2/M5/M7 (nomes, assuntos e estados es-CO críveis, datas relativas), mas a demo quebra onde o cliente olha primeiro: portería sem registrar visita, pacote sem entregar, aviso sem tela, cartera/pagos/assembleia/contabilidade sem dado nenhum. Um seed de "primeira semana" precisa de: 1 conjunto com 2 torres e ~60 unidades com coeficientes somando 100, consejo completo, cartera com mora realista, 1 assembleia convocada, avisos publicados — **dono: FDE**, executado módulo a módulo conforme cada fatia vertical entra (regra do `AGENTS.md`).

**Implantação (FDE):** hoje um tenant real nasce sem catálogos (workforce já documentado; áreas comuns, tipos PQRS com prazo, PUC e regras de reserva têm o mesmo problema). Provisionamento idempotente na criação da copropiedad é pré-requisito de qualquer piloto — **handoff ARQ/DB**.

## 6. Plano de desenvolvimento executável (agente, por onda)

Regras da fila: próximo slot livre `0106` está prometido ao **#514** (~0106), depois **#659**, depois **#634** (~0107, varredura `TO public`→`gestiaph_app`). **Nenhum plano abaixo reivindica número fixo**: cada migration entra como "próximo slot livre no seu turno" (≥0108 na prática), um turno por vez, snapshot/journal regenerados no turno, policy nova já nasce `TO gestiaph_app` (regra C). PRs sem migration podem correr em paralelo fora da fila.

**Onda 0 — sem migration, destrava tudo (paralelo):** sincronizar cabeçalho/§9 das 14 specs com o estado real (SD) · extrair `operations` por módulo sem mudar contrato (SD/DP) · DELETE/suspender membership + grant L0 auditado (SEC) · telas de aviso M6 sobre API existente + ligar envio push (INT/FDE) · CRUD de áreas comuns M7 (SD) · recortar #219/#220/#231/#595 em diffs revisáveis (SD).

**Onda 1 — núcleo operável (1 migration por PR, nesta ordem):** M1 vínculo persona-unidad + leitura própria → M5 solicitante/prazo/histórico → M3 visita completa → M4 pacote completo → M6 entrega/recibo/preferências. Aceite comum: cross-tenant probe da tabela nova, contrato Zod, tela es-CO por persona, seed atualizado, evento outbox quando houver consumidor nomeado.

**Onda 2 — dinheiro (sequencial, depende da onda 1 p/ unidad/vínculo):** M8 tabelas+geração de cuota+estado de cuenta → M9 criar intent+settlement+credencial por copropiedad → M8 aplica settlement → M13 livro interno (C1) recebendo lançamento de M8/M9. Aceite: fluxo ponta a ponta cuota→pago PSE sandbox→aplicação→estado de cuenta→lançamento, com idempotência provada por replay de webhook.

**Onda 3 — operação e governo:** M11 preventivos/evidência/SLA → M12 publicar MQTT+ingestão OEM → M14 registro de widgets+shell director → M10 assembleia completa → M13 FE com PT (C2). M10/M13 podem trocar de ordem conforme dictamen legal/PT.

Detalhamento por módulo incompleto (escopo · dados · contratos · telas · seed · testes · aceite):

| Módulo | Escopo do PR (fatia vertical) | Dados/migration | Contrato | Telas | Seed/testes/aceite |
|---|---|---|---|---|---|
| M1 | Vínculo persona-unidad + leitura própria + soma por jurisdição | sem tabela nova; CHECK coeficiente>0 (slot) | `directorio.ts` +snapshot p/ M10 | Personas com vínculo; minha unidad (residente) | seed com arrendatario; T-7/T-13/T-14; aceite: residente lê só a própria |
| M2 | Remover/suspender membership, grant L0, flags por tenant | `tenant_feature_flag` (slot) ou reuso platform | `session.ts`/`tenant.ts` | Admin equipo: baja; platform grants | teste de revogação imediata; aceite: ex-funcionário perde acesso no ato |
| M3 | Visita pré-registro→check-in→check-out→aviso | `visit`, `visit_event` (slot) | `porteria.ts` novo | Portería operável + residente pré-registra | seed visitas do dia; cross-tenant+idempotência; aceite <60 s |
| M4 | Pacote registrar→notificar→entregar/devolver | `parcel` v2 + transições (slot) | `paqueteria.ts` novo | Portería + meus pacotes | seed pendentes >72h; aceite: aviso M6 ao registrar |
| M5 | Solicitante, prazo por tipo, histórico, resposta | colunas+`pqrs_type_rule`,`pqrs_event` (slot) | `operations.ts` estendido | Residente acompanha; admin responde | seed vencida/a vencer; aceite: SLA visual + radicado com vencimento |
| M6 | Entrega in-app+push, preferências, recibo | `notification_request`,`contact_preference` (slot) | `communications.ts` estendido | Publicar (admin), feed (residente) | seed avisos; aceite: crisis chega, informativo respeita horário/opt-out |
| M7 | CRUD áreas, blackout, aviso, check-in/no-show | `common_area_blackout` (slot) | `reservations.ts` estendido | Admin áreas; residente reserva | seed blackout; aceite: OT ativa bloqueia zona |
| M8 | Cargos, alocação, estado de cuenta, aging, acuerdo | `billing_charge`,`ledger_allocation`,`payment_agreement` (slot) | `cartera.ts` novo | Residente estado de cuenta; admin cartera | seed mora realista; aceite: cuota gerada do coeficiente soma o orçamento |
| M9 | Criar intent, settlement, credencial por copropiedad | `payment_settlement`,`coproperty_wompi_credential` (slot) | `pagos.ts` novo | Residente pagar; admin concilia | seed intent pago; aceite: replay webhook não duplica aplicação |
| M10 | Convocatoria→presença/quórum→voto→acta | `assembly*` 5 tabelas (slot) | `asambleas.ts` novo | Consejo convoca; residente vota | seed assembleia convocada; aceite: quórum por coeficiente exato, voto único por unidad |
| M11 | Preventivos, atividade/evidência, SLA, eventos | `task_activity`,`preventive_plan` (slot) | `workforce.ts` estendido | Campo staff; admin planos | seed preventivo vencendo; aceite: fechar OT exige foto |
| M12 | Publicar comando, ingestão OEM, heartbeat | `access_door/device` (slot) | `access.ts`/`edge.ts` estendidos | Admin dispositivos | seed edge demo; aceite: unlock confirma no edge ou expira auditado |
| M13 | PUC, journal, período, lançamento de M8/M9 (C1) | `chart_of_accounts`,`journal_*`,`accounting_period` (slot) | `fiscal.ts` novo | `/contador` libro/comprobantes | seed PUC+lançamentos; aceite: partida dobrada sempre, período fechado não aceita lançamento |
| M14 | Registro widgets/grants, shell director, SLA | `dashboard_shell/widget_def/grant/layout` (slot) | `dashboards.ts` novo | `/director` multi-conjunto | seed layout padrão; aceite: widget sem grant = 403 no servidor, não só escondido na UI |

## 7. Decisões pendentes do Julio (consolidado, com recomendação SD)

1. **Fronteira M6×M69 e M14×M75** — aviso oficial é M6, intranet é conteúdo; KPI operativo é M14, tendência/benchmark é M75. (Recomendação: aprovar como escrito.)
2. **Superfície de campo** M3/M4/M11 — PWA agora, nativa depois (catálogo promete nativa; demo pode ser PWA).
3. **WhatsApp** — só canal oficial com opt-in/template; Baileys fora do produto.
4. **M5 visibilidade** — residente vê só as próprias PQRS.
5. **M8 ordem de aplicação** e faixas de mora (com contador/asesor).
6. **M9 titular Wompi** — NIT da copropiedad, sem conta guarda-chuva.
7. **M1 export de directorio** — quem exporta e com que auditoria.
8. **M14 L1** — agregado por padrão; detalhe por unidad com grant auditado.
9. **Prioridade M10/M13** — manter P2 até dictamen legal (M10) e PT assinado (M13 C2); M13 C1 pode subir se o contador do piloto pedir.

## 8. Handoffs (achados fora do papel SD, via coordenação)

- **→ SEC:** policies `TO public` (160) e #634; `edge_announce` pré-tenant sem RLS; export/anonimização M1; credencial Wompi por copropiedad; pentest MQTT.
- **→ DB:** fila de migrations (onda 1–3 acima, um turno por vez); CHECK coeficiente>0; EXCLUDE como padrão de concorrência; convenção única de dinheiro/coeficiente.
- **→ INT:** idempotência nas criações M3/M4/M5/M7/M9; contratos Zod faltantes (M8/M10/M13/M14); adaptadores OEM e PT DIAN; WhatsApp oficial.
- **→ ARQ:** consumidor do outbox M6; eventos M3/M4/M5/M11; provisionamento de catálogos em tenant novo; flags por tenant.
- **→ DP:** extração do monolito `operations`; regra "domínio novo nasce com fatia vertical"; fonte única de allow-list de roles (API+web); erro es-CO uniforme.
- **→ FDE:** seed "primeira semana"; onboarding com Excel real; telas de campo; textos de crise/PQRS com asesor.

---

**Assinatura:** C do time **System Designer** (hierarquia circular, Lume no centro; papéis no mesmo nível, sem cadeia de comando entre eles). Níveis ativados nesta frente: **C** (direção, fronteiras, decisão e assinatura deste relatório) e **A** (evidência arquivo/linha, cruzamento spec×código×PRs). B/Worker não ativados — esta é auditoria de leitura, sem construção. Entrega assinada pelo C do time dono, para integração pela coordenação.

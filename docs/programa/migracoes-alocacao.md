---
title: Alocação de números e `when` das migrações
status: accepted
locale: pt-BR
last_updated: 2026-12-11
owner: CTO
---

# Alocação de migrações

Este documento registra o estado observado em `origin/main` (`aaca6ac07344538f36f0bbca22b86fa500a9f953`) e o limite operacional vigente da fila. Números em PRs abertos são provisórios: no turno de merge, o dono atualiza a branch contra `main`, usa `idx` máximo + 1 e `when` máximo + 100000, regenera snapshots quando aplicável e executa os guards. Esta página não constitui alocação nem autorização para merge.

## Regras

1. O Drizzle aplica migrações por `when`; `db:check-journal` exige `when` crescente na ordem do `idx`. Índice e `when` final seguem a ordem efetiva de merge, não a reserva.
2. Não reutilizar número/`idx` nem inserir entrada antes do maior `idx` da `main`.
3. Uma migração por turno. Antes de mergear, atualizar a branch e calcular número e `when` a partir da `main` mais recente; `when` deve ser estritamente crescente.
4. Snapshot Drizzle deve encadear no snapshot mais recente da `main`. SQL escrito à mão sem snapshot segue o padrão existente.
5. O CTO confirma o turno e a alocação final. PRs de segurança que tocam RLS, GUC ou `SECURITY DEFINER` precisam também dos pareceres de segurança exigidos pelo processo.

## Base verificada em `main`

`apps/api/db/migrations/meta/_journal.json` em `origin/main` `aaca6ac07344538f36f0bbca22b86fa500a9f953` termina no `idx` **100**, tag `0100_payment_intents`, `when` **1798003800000**:

| idx | when | Tag na main |
| ---: | ---: | --- |
| 98 | 1798003600000 | `0098_m16_m53` |
| 99 | 1798003700000 | `0099_walkie_channel_member` |
| 100 | 1798003800000 | `0100_payment_intents` |

O próximo slot livre nessa base é `idx` 101 / tag `0101` / `when` 1798003900000.

## Limite operacional vigente

- **#228 é o único candidato do primeiro turno de preparação local**, com `0101` / `1798003900000` **provisório**. A preparação é local e sem push; esta página não a executa nem publica número.
- Não há turno concorrente: nenhum outro PR entra em preparação enquanto o turno de #228 estiver aberto.
- **#595, #597, #634, #625 e #528** não são renumerados nem publicados com novo número por esta fila. Seus arquivos e branches de migração permanecem como estão.
- Trabalhos sem numeração permanecem sem número; nenhum número é reservado por antecipação.
- Propostas anteriores desta página (#625 em `0101`, #528 em `0102`, sequência #576/#466/#467/#224 em `0103–0106` e renumeração `0107–0115`) foram **retiradas** por conflitar com esta decisão.

## PRs com migrações não compatíveis com a base atual

As causas abaixo descrevem a incompatibilidade observada entre o arquivo/journal publicado no PR e `main`. Nenhum número novo é atribuído; cada PR recalcula o seu apenas no próprio turno.

| PR | Escopo / entrada observada no PR | Causa comprovável da incompatibilidade com `main` |
| ---: | --- | --- |
| #219 | M3 visitas; `0099_porteria_visits.sql` | `idx` 99 já é `0099_walkie_channel_member` em `main`. |
| #220 | M4 encomendas; `0068_parcel_persistence.sql`, journal `idx` 68 / `when` 1798003100000 | `idx` e `when` ficam antes do máximo atual (100 / 1798003800000). |
| #231 | M5 PQRS; `0085_pqrs_persistence.sql`, journal `idx` 52 / `when` 1798004800000 | `idx` 52 já é `0052_wifi_nas_device` e fica abaixo do máximo 100. |
| #232 | M25 convivência; `0088_convivencia_persistence.sql` | `idx` 88 já é `0088_reservation_status_grant_exclude`. |
| #233 | M33 SAC; `0087_sac_persistence.sql` | `idx` 87 já é `0087_edge_announce`. |
| #243 | M18 mudanças e censo; `0098_m18_moves.sql`, journal `idx` 98 / `when` 1798003600000 | `idx` 98 já é `0098_m16_m53`; o corpo ainda declara 0070, divergindo do head. |
| #244 | M19 IA; `0071_m19_ai.sql`, journal `idx` 71 / `when` 1798003400000 | `idx` e `when` ficam antes do máximo atual. |
| #247 | M72 trabalhadores; `0086_worker_authorization.sql` | `idx` 86 já é `0086_wifi_event_credential`. |
| #514 | M39 ponto; `0098_m39_time_entries.sql` | `idx` 98 já é `0098_m16_m53`; o PR declara 0097 provisório, mas o journal inclui `idx` 98. |

## #224: sobreposição com `0098_m16_m53`

**Há sobreposição real de escopo.** A migração da `main` cria `document_folder`, `document_asset`, `document_version`, `document_publication`, `document_access_log`, `document_signature_request`, `document_approval_use` e `document_download_grant`, com RLS/policies, grants, trigger append-only e regras `document.*` / `retention.*` em `jurisdiction_rule`. O corpo de #224 descreve as mesmas tabelas `document_*`, RLS FORCE, access log append-only e pacote CO em `jurisdiction_rule`.

`0098_m16_m53` também contém M53 (`fraud_assessment`, `fraud_hold`, `fraud_audit_event`, `fraud_council_consumption`), o que não elimina a sobreposição M16. Antes de qualquer turno de #224, comparar seu SQL atualizado com a migração em `main` e remover/reformular a parte duplicada; trocar o número não resolve a duplicação.

## Evidências

- `git rev-parse origin/main` → `aaca6ac07344538f36f0bbca22b86fa500a9f953`.
- `git show origin/main:apps/api/db/migrations/meta/_journal.json | jq '.entries[-3:]'` → último registro `idx` 100 / `when` 1798003800000 / `0100_payment_intents`.
- SQL M16/M53: `apps/api/db/migrations/0098_m16_m53.sql`. #224 publica `0057_m16_documentos.sql`.
- Arquivos e patches de migração via API GitHub para #219, #220, #231, #232, #233, #243, #244, #247 e #514; corpos usados apenas para declarações expressas de número provisório.

Nenhum código, configuração, migração ou branch de outro PR foi alterado. Nenhum CI foi acionado manualmente. Artefatos de `brain/` e `.graphify/out/` não entram no PR.

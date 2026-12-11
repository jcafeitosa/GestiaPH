---
title: Alocação de números e `when` das migrações
status: accepted
locale: pt-BR
last_updated: 2026-12-11
owner: CTO
---

# Alocação de migrações

Este documento registra o estado observado em `origin/main` (`9e047c2285053267f309cd65c0848ee0974e5720`) e propostas de renumeração. Números de PR continuam provisórios: no turno de merge, o dono atualiza a branch contra `main`, usa `idx` máximo + 1 e `when` máximo + 100000, regenera snapshots quando aplicável e executa os guards. Uma proposta nesta página não constitui alocação nem autorização para merge.

## Regras

1. O Drizzle aplica migrações por `when`; `db:check-journal` exige `when` crescente na ordem do `idx`. Índice e `when` final seguem a ordem efetiva de merge, não a reserva.
2. Não reutilizar número/`idx` nem inserir entrada antes do maior `idx` da `main`.
3. Uma migração por turno. Antes de mergear, atualizar a branch e calcular número e `when` a partir da `main` mais recente; `when` deve ser estritamente crescente.
4. Snapshot Drizzle deve encadear no snapshot mais recente da `main`. SQL escrito à mão sem snapshot segue o padrão existente.
5. A fila abaixo é apenas uma proposta de ordenação; o CTO confirma o turno e a alocação final. PRs de segurança que tocam RLS, GUC ou `SECURITY DEFINER` precisam também dos pareceres de segurança exigidos pelo processo.

## Base verificada em `main`

`apps/api/db/migrations/meta/_journal.json` termina no `idx` **100**, tag `0100_payment_intents`, `when` **1798003800000**. A sequência final observada é:

| idx | when | Tag na main |
| ---: | ---: | --- |
| 98 | 1798003600000 | `0098_m16_m53` |
| 99 | 1798003700000 | `0099_walkie_channel_member` |
| 100 | 1798003800000 | `0100_payment_intents` |

Assim, o próximo slot livre na base examinada é `idx` 101 / tag `0101` / `when` 1798003900000. Ver ressalva sobre o PR #625 abaixo: seu head publicado não reflete esse slot.

## PRs com migrações não compatíveis com a base atual

As causas abaixo descrevem a incompatibilidade observada entre o arquivo/journal publicado no PR e a entrada atual de `main`; não atribuem intenção não documentada. As renumerações propostas continuam condicionais ao turno e à atualização do head.

| PR | Escopo / entrada observada no PR | Causa comprovável da colisão ou incompatibilidade com `main` | Renumeração proposta |
| ---: | --- | --- | --- |
| #219 | M3 visitas; `0099_porteria_visits.sql` | O PR inclui `idx` 99, que já é `0099_walkie_channel_member` em `main` (`idx` 99). Seu corpo diz que depende de alocação, mas não explica a escolha antiga de 0099. | `0107`, `when` proposto 1798004500000 |
| #220 | M4 encomendas; `0068_parcel_persistence.sql`, journal `idx` 68 / `when` 1798003100000 | `idx` 68 e `when` 1798003100000 ficam antes do máximo atual (`idx` 100 / `when` 1798003800000), portanto não podem ser anexados à sequência. Não é uma colisão literal com `0085–0100`; o corpo do PR não explica o número antigo. | `0108`, `when` proposto 1798004600000 |
| #231 | M5 PQRS; `0085_pqrs_persistence.sql`, journal `idx` 52 / `when` 1798004800000 | O journal usa `idx` 52, já ocupado por `0052_wifi_nas_device` em `main`, e fica abaixo do máximo 100. O corpo confirma dependência de migração, mas não documenta a origem do número antigo. | `0109`, `when` proposto 1798004700000 |
| #232 | M25 convivência; `0088_convivencia_persistence.sql` | `idx` 88 já é `0088_reservation_status_grant_exclude` em `main`. O corpo não documenta a origem da escolha de 0088. | `0110`, `when` proposto 1798004800000 |
| #233 | M33 SAC; `0087_sac_persistence.sql` | `idx` 87 já é `0087_edge_announce` em `main`. O corpo não documenta a origem da escolha de 0087. | `0111`, `when` proposto 1798004900000 |
| #243 | M18 mudanças e censo; head contém `0098_m18_moves.sql`, journal `idx` 98 / `when` 1798003600000 | `idx` 98 / tag 0098 já são `0098_m16_m53` em `main`. O corpo ainda declara migração 0070 / `when` 1798003300000, divergindo do SQL e journal do head; nenhuma dessas declarações antigas explica a entrada atual. | `0112`, `when` proposto 1798005000000 |
| #244 | M19 IA; `0071_m19_ai.sql`, journal `idx` 71 / `when` 1798003400000 | `idx` 71 e `when` 1798003400000 ficam antes dos máximos atuais (100 / 1798003800000), logo a entrada não é anexável. Não é uma colisão literal com `0085–0100`; o corpo não explica por que 0071 foi escolhido. | `0113`, `when` proposto 1798005100000 |
| #247 | M72 trabalhadores; `0086_worker_authorization.sql` | `idx` 86 já é `0086_wifi_event_credential` em `main`. O PR não documenta a origem da escolha de 0086. | `0114`, `when` proposto 1798005200000 |
| #514 | M39 ponto; `0098_m39_time_entries.sql` | `idx` 98 já é `0098_m16_m53` em `main`. O PR declara 0097 provisório, mas seu journal observado inclui `idx` 98; ambas as entradas são incompatíveis com a base atual. | `0115`, `when` proposto 1798005300000 |

Os números 0107–0115 seguem a ordem proposta nesta tabela, depois dos itens de fila abaixo; não são alocações aprovadas. #220 e #244 e as justificativas históricas para as escolhas antigas têm limitações explícitas acima. O turno real pode alterar a ordem e os valores.

## Sequência proposta antes dos PRs acima

| Ordem proposta | PR | Escopo | Número / `when` propostos |
| ---: | ---: | --- | --- |
| 1 | #625 | JWKS para runtime JWT | `0101` / `1798003900000` |
| 2 | #528 | M75 núcleo analytics | `0102` / `1798004000000` |
| 3 | #576 | M69 agenda, RSVP e ICS | `0103` / `1798004100000` |
| 4 | #466 | M23 patrimônio | `0104` / `1798004200000` |
| 5 | #467 | M26 seguros | `0105` / `1798004300000` |
| 6 | #224 | M16 documentos | `0106` / `1798004400000`, **condicionado à reconciliação do escopo** |

### Ressalva factual sobre #625

O estado pedido para esta fila indicava que #625 já havia sido renumerado para 0101 / 1798003900000. Isso não confere com a evidência publicada que foi consultada: #625 segue aberto como draft; o corpo ainda descreve 0100 e `main` em 0098, enquanto o head `0ddebacdbdace0136bd5d330459700016d97749a` contém `0103_auth_jwks.sql` e a entrada `idx` 103 / `when` 1798004100000. A consulta de checks retornou `migration-queue` em falha e os demais checks listados nesse resultado em sucesso. Logo, 0101 é a proposta registrada, não o estado verificado do PR; seu dono precisa atualizar e publicar o head antes de tratar a sequência como executável.

## #224: sobreposição com `0098_m16_m53`

**Sim, há sobreposição real de escopo**, não apenas semelhança nominal. A migração atual da `main` cria e configura as tabelas `document_folder`, `document_asset`, `document_version`, `document_publication`, `document_access_log`, `document_signature_request`, `document_approval_use` e `document_download_grant`; aplica RLS/policies, grants, trigger append-only e dados `document.*` / `retention.*` em `jurisdiction_rule`. O corpo de #224 descreve a criação das tabelas `document_*`, RLS FORCE, access log append-only e pacote CO em `jurisdiction_rule`. Os objetos e o pacote são do mesmo domínio e se sobrepõem materialmente.

`0098_m16_m53` também contém as tabelas e mecanismos de M53 (`fraud_assessment`, `fraud_hold`, `fraud_audit_event`, `fraud_council_consumption`), separados do escopo M16. A existência desses objetos não elimina a sobreposição M16. Antes de qualquer merge de #224, comparar seu SQL atualizado com a migração já em `main` e remover/reformular a parte duplicada; apenas trocar o número para 0106 não resolve a duplicação.

## Evidências e lacunas

- Base examinada: `origin/main` no SHA `9e047c2285053267f309cd65c0848ee0974e5720`; fonte dos índices/`when`: `apps/api/db/migrations/meta/_journal.json`.
- SQL de escopo M16/M53: `apps/api/db/migrations/0098_m16_m53.sql`. PR #224: corpo e lista de arquivos da API GitHub, ainda aberto sobre `main`; seu arquivo de migração publicado é `0057_m16_documentos.sql`.
- PRs de colisão: arquivos e patches de migração listados na API GitHub para #219, #220, #231, #232, #233, #243, #244, #247 e #514. PR bodies foram usados apenas para as declarações expressas de dependência/número provisório.
- Sequência #625 / #528 / #576 / #466 / #467 / #224 registrada como proposta solicitada; o estado observado de #625 conflita com a premissa da sequência, conforme ressalva acima.

Verificações documentais e resultados:

- `git show origin/main:apps/api/db/migrations/meta/_journal.json | jq ...` → último registro: `idx` 100 / `when` 1798003800000 / `0100_payment_intents`.
- `gh api repos/jcafeitosa/GestiaPH/pulls/<n>` e `/files` para PRs desta página → heads, corpos, arquivos e patches de journal usados nas tabelas.
- `gh pr checks 625` → `migration-queue` falhou; os outros checks devolvidos nessa consulta passaram.
- `bun run brain:bootstrap` → criou `brain/` local porque `brain/index.md` não existia.
- `bun run graphify:check` → falhou, pois faltam `vendor/graphify`, `.graphify/.venv` e o CLI Graphify; o verificador sugere `bun install`.
- `bun run docs:check` → passou (523 arquivos, 65 módulos); emitiu 12 avisos de referências de código stale em outros documentos de `docs/specs`, listados na saída do checker.

Nenhum artefato de `brain/` ou `.graphify/out/` deve ser incluído no PR.

## Histórico do procedimento

Branch de trabalho `claude/sd-fila-migracoes`; base `origin/main` no SHA acima; consulta da journal, SQL 0098 e corpos/arquivos de PRs via `gh`. Nenhum código, configuração ou migração foi alterado. Nenhum CI foi acionado manualmente.

---
modulo: M63
estado: parcial
completude: 60
dono: ARQ
prioridade: P1
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---

# M63 Operaciones de plataforma (L0): especificação técnica

> **Estado auditado (2026-12-12):** `parcial` · 60% · P1 · dono ARQ — [índice único de módulos](../../modulos/README.md). Incident/flag/change/job_run (0044) FORCE RLS; flags sem consumo evidenciado; sem tela ops. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status de evidência: implementação parcial comprovada no backend e na UI; há operações de escrita para incidentes, flags e retry, mas faltam consultas para incidentes/timeline e catálogo de flags. Não equivale a conclusão do escopo completo.
Status de preparação: `bloqueado` por G-OBS-DASHBOARD e G-PLATFORM-ADMIN; G-TENANT consta como `cumplido` na matriz canônica (`docs/programa/critico-consolidado.md`, linhas 15 e 21), mas o estado da etapa 1/G-TENANT não equivale a B-prime nem a GO de produção. Isto não declara prontidão nem autorização.
Jurisdição: `CO`. Contexto: plataforma.

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> **Jurisdição aplicável:** `CO` (implementação atual). Os demais países entram pelo pacote `country_packs/<CC>/`, conforme a [arquitetura multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md).

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: Wompi, America/Bogota, es-CO; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

## 1. Escopo

Entra: saúde da plataforma por serviço (API, banco, MQTT, filas, Wompi), incidentes e status page interna, filas e jobs (retenção, contagens, outbox), gestão de feature flags, janelas de manutenção, orquestração de pagamentos em nível de provedor (não de cota).
Não entra: métricas técnicas detalhadas e traços (M37); operação diária de conjunto (M3, M11); cobrança (M60).
Público previsto: `platform_operator` (operação), `platform_support` (leitura de incidentes), `platform_compliance` (leitura de incidentes sem dado pessoal). As permissões de leitura existem na persistência, mas a API/UI atual não oferece consulta de incidentes/timeline.
Épica: E2 ext.

## 2. Bloqueios

| Gate | Estado | Efeito |
| --- | --- | --- |
| G-OBS-DASHBOARD | `abierto` | Gate M37 continua aberto: retenção, mascaramento de PII e export OTel pendentes; ver `docs/programa/critico-consolidado.md`, linha 50. |
| G-TENANT | `cumplido` | Estado canônico para etapa 1 na matriz de gates; não é B-prime nem GO de produção. Ver `docs/programa/critico-consolidado.md`, linhas 15 e 21. |
| G-PLATFORM-ADMIN | `abierto` | Gate da console interna permanece aberto; ver `docs/programa/critico-consolidado.md`, linha 59. |

## 3. Atores, permissões e matriz de partes

| Ação | platform_operator | platform_support | platform_compliance | Cliente |
| --- | --- | --- | --- | --- |
| Ver saúde por serviço | ✔ | ✔ | ✔ | ✖ |
| Abrir incidente | ✔ | ✔ | ✖ | ✖ |
| Alterar feature flag | ✔ (com registro) | ✖ | ✖ | ✖ |
| Reiniciar job | ✔ | ✖ | ✖ | ✖ |
| Ver mensagem MQTT ou payload | ✖ | ✖ | ✖ | ✖ |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| platform_operator | plataforma saudável | flags com registro, reiniciar job | janela de manutenção bloqueia deploy de risco (RN-4) | saúde, incidentes, jobs | flag, job, incidente | — | — |
| platform_support | responder ao cliente | abrir/mover incidente | sem payload MQTT nem dado de residente (RN-3) | saúde e incidentes | incidente | — | — |
| platform_compliance | auditoria sem PII | leitura de incidentes sem dado pessoal | não operar | saúde e incidentes | — | — | apontar exposição |
| Administradora cliente | serviço estável | status honesto | — | nada interno do L0 | — | assinatura GestiaPH | via SAC |
| Residente | serviço estável, privacidade | payload nunca no painel L0 (RN-3) | — | nada do L0 | — | cota ao conjunto | via SAC/PQRS |
| Provedores (Wompi, MQTT) | integração estável | — | saúde reportada sem payload | estado do serviço | — | — | — |
| Plataforma (GestiaPH) | SLA e confiança | — | incidente com severidade, dono e causa (RN-1) | operação completa | — | custo de infra | — |

## 4. Histórias e regras de negócio

- US-1: Como operador, quero ver a saúde de cada serviço, para agir antes do cliente reclamar.
- US-2: Como operador, quero reiniciar um job travado, para restaurar o serviço.
- M63-R001 (RN-1): Incidente tem severidade, dono, linha do tempo e encerramento com causa.
- M63-R002 (RN-2): Feature flag tem dono, escopo (global ou tenant) e registro de alteração.
- M63-R003 (RN-3): Nenhum painel L0 mostra payload MQTT ou dado de residente.
- M63-R004 (RN-4): Janela de manutenção aparece na status page e bloqueia deploy de risco.

## 5. Modelo de dados

| Tabela | Colunas principais | Tenant | PII | Notas |
| --- | --- | --- | --- | --- |
| `platform_incident` | id, severity, title, owner_id, status, opened_at, resolved_at, root_cause | `platform_id` | não | `title` sem dado de tenant |
| `platform_incident_event` | id, incident_id, kind, note, at, actor_id | `platform_id` | não | append-only |
| `platform_feature_flag` | key, scope (`global` \| `tenant`), value, owner_id, updated_at | `platform_id` | não | |
| `platform_flag_change` | id, flag_key, from_value, to_value, actor_id, at | `platform_id` | não | |
| `platform_job_run` | id, job_code, status, started_at, finished_at, error_code | `platform_id` | não | `error_code` sem texto livre |

## 6. API

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/platform/ops/health` | operador, suporte, compliance | — | estado por serviço | 403 |
| POST | `/v1/platform/ops/incidents` | operador, suporte | severity, title | incidente aberto | 422 |
| PATCH | `/v1/platform/ops/incidents/:id` | operador, suporte | status, owner_id?, root_cause? | incidente atualizado | 404, 409, 422 |
| PATCH | `/v1/platform/ops/flags/:key` | operador | value, reason, expected_version, confirm_global? | flag atualizada | 404, 409, 422 |
| POST | `/v1/platform/ops/jobs/:code/retry` | operador | — | solicitação de execução `queued` | 404, 409 |

## 7. Eventos

| Tópico | Produtor | Consumidores | Payload | Entrega |
| --- | --- | --- | --- | --- |
| `platform.incident.opened` | M63 | status page, pager | incident_id, severity | outbox |
| `platform.flag.changed` | M63 | serviços que leem a flag | key, scope | outbox |

## 8. Requisitos não funcionais

Disponibilidade do painel acima de 99,5% é meta a validar; não há evidência de que tenha sido atingida. Métricas com retenção conforme M37. Fuso `America/Bogota`. Textos em es-CO. Sem PII em logs (`observability/redact.ts`).

## 9. Estado comprovado no repo

- **Backend:** `apps/api/src/app.ts` registra GET somente para health; há POST para abrir incidente, PATCH para atualizá-lo, PATCH de flag e POST de retry. Não existem GET para consultar/listar incidentes ou timeline, nem para listar/consultar o catálogo de flags. `apps/api/src/modules/platform/ops.ts` implementa esses contratos e autorizações. Health reporta API e banco, mas MQTT e Wompi como `unknown`; esses probes não estão ligados.
- **Persistência:** `apps/api/db/migrations/0044_platform_ops.sql` cria incidentes, timeline, flags, log de mudanças e execuções de jobs, com RLS, políticas por role e log append-only. A migração não prova que foi aplicada em qualquer ambiente.
- **UI:** `apps/web/src/features/plataforma/pages/OpsPage.tsx` entrega a página L0, mas a atualização de incidente exige que a pessoa informe o ID manualmente; não há lista/detalhe para obtê-lo na própria tela. A mudança de flag também exige chave e versão informadas manualmente; o formulário começa com versão `1`, sem consultar o catálogo ou a versão atual.
- **Retry e operação:** o endpoint apenas insere um registro `queued` em `platform_job_run` após uma falha; não há evidência neste fluxo de worker que consuma a fila nem de execução efetiva do job. Também não estão demonstradas probes de MQTT/Wompi, integração com pager/status page, janelas de manutenção, bloqueio de deploy de risco ou orquestração de pagamentos. Código não prova migração aplicada, ambiente operacional, operação contínua nem autorização de lançamento.


## 10. Testes encontrados

`apps/api/src/modules/platform/ops-db.test.ts` cobre em Postgres health sem payload, abertura/atualização de incidente e timeline, validações e permissões de flags e a criação/duplicidade da solicitação de retry `queued`; o teste de retry não demonstra consumo por worker ou execução do job. O arquivo é condicional a `TEST_DATABASE_URL` e não foi executado nesta reconciliação. Também existem `ops.test.ts` sem banco e `ops-billing-contract.test.ts` de contratos. T-1 cobre somente health, não todas as respostas das rotas; T-2, T-3 e T-4 têm casos correspondentes; T-5 (manutenção e bloqueio de deploy) não tem teste encontrado.


## 11. Debate e decisões

Debate simulado com a equipe completa (não são decisões do CEO). CTO: saúde por serviço com incidentes; SRE: janelas de manutenção; Compliance: payload fora do painel; Crítico: flag global mudada por engano.

| D-n | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Painel sem payload nem PII | RN-3; ADR-025 | aceita (CEO delegado) |
| D-2 | Flag com registro e escopo | RN-2 | aceita (CEO delegado) |
| D-3 | Incidente com dono e linha do tempo | RN-1 | aceita (CEO delegado) |
| D-4 | Painel L0 nunca mostra PII; dado técnico com identificador pessoal fica fora do painel. G-OBS-DASHBOARD continua como gate de qualquer expansão | M37, RN-3 | aceita (CEO, 2026-12-10) |
| D-5 | Meta de disponibilidade do painel de 99,5% mensal | RN NFR | aceita (CEO, 2026-12-10) |

C-1 (Crítico): flag global por engano derrubar o serviço para todos. Resposta: flag global exige dupla confirmação e registro.

## 12. Perguntas abertas

- A status page será pública ou só interna? Dono: CEO.
- Quem é o plantão L0 fora do horário? Dono: CEO e operação (ver `docs/ops/runbook-sac-l0.md`).

## 13. Riscos e dependências

1. Painel mostrar PII por erro de log (mitigação: redação e teste T-1).
2. Dependência de G-OBS-DASHBOARD.
3. Flag global mal usada (mitigação: dupla confirmação).

## 14. Fora de escopo

- Métricas detalhadas e traços: M37.
- Operação diária de conjunto: M3, M11.
- Cobrança: M60.

## 15. Backlog

| ID | Item | Épica | Dependência |
| --- | --- | --- | --- |
| M63-1 | Painel de saúde por serviço | E2 ext. | G-OBS-DASHBOARD |
| M63-2 | Incidentes e linha do tempo | E2 ext. | M63-1 |
| M63-3 | Flags com registro | E2 ext. | G-PLATFORM-ADMIN |
| M63-4 | Retry de job L0 | E2 ext. | G-TENANT |

## Critérios de aceite (verificação 2026-12-12)

- [ ] **US-1 (T-1):** painel de saúde mostra estado por serviço com honestidade — serviço sem probe ligada (ex.: MQTT/Wompi) aparece `unknown`, nunca como saudável; `platform_operator`, `platform_support` e `platform_compliance` leem a saúde e cliente recebe 403.
- [ ] **RN-1:** incidente tem severidade, dono, linha do tempo append-only e encerramento com causa raiz; abrir/atualizar sem severidade, dono ou causa no fechamento é rejeitado (422) e `platform.incident.opened` sai via outbox.
- [ ] **US-2:** reiniciar job travado cria solicitação `queued` idempotente e o worker consome e executa o job registrando resultado/`error_code` sem texto livre — retry que só enfileira sem execução não conta como concluído; duplicar o retry não executa duas vezes.
- [ ] **RN-2:** feature flag tem dono, escopo `global` ou `tenant`, valor e registro de toda alteração (ator, motivo, versão esperada); mudança com versão desatualizada retorna 409, flag global exige confirmação explícita e publica `platform.flag.changed`.
- [ ] **RN-3:** nenhum painel, log ou resposta L0 mostra payload MQTT, mensagem ou dado de residente — health, incidentes, flags e jobs carregam só metadados e códigos, com PII redigida.
- [ ] **RN-4 (T-5):** janela de manutenção aparece na status page para administradora/conjunto cliente e bloqueia deploy de risco durante a janela; fora dela, o deploy segue o fluxo normal.
- [ ] **Cross-role:** `platform_operator` altera flag, reinicia job e move incidente; `platform_support` abre/move incidente sem alterar flag nem reiniciar job; `platform_compliance` só lê saúde/incidentes sem operar; cliente e residente não veem nada interno do L0.
- [ ] **RLS regra C:** tabelas `platform_incident`/`platform_feature_flag`/`platform_job_run` e logs nascem com `ENABLE` + `FORCE ROW LEVEL SECURITY` e policy `TO gestiaph_app` (nunca `TO public`) no escopo `platform_id`; flag de escopo tenant só afeta aquele tenant e nenhum título/nota de incidente carrega dado de tenant.
- [ ] **Seed demo es-CO:** serviços com estados saudável/degradado/`unknown`, incidente fictício com severidade, dono, timeline e causa, flag global e flag de tenant com histórico de mudança e job falho com retry, usuários dos três papéis L0 e textos em es-CO, sem payload nem PII.

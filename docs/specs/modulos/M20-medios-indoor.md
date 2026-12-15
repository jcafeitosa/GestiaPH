---
modulo: M20
estado: planejado
completude: 0
dono: INT
prioridade: P2
---

# M20 Medios indoor: especificação técnica

> **Estado auditado (2026-12-12):** `planejado` · 0% · P2 · dono INT — [índice único de módulos](../../modulos/README.md). Nenhum código de pantallas/playlists/player. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status de evidência: `spec-only`. Não existe código de pantallas, listas de reprodução, reproductor nem CMS.
Status de preparação: `bloqueado` (G-MEDIA, G-ADS, G-LEGAL-MKT, G-HW-OEM, G-TENANT; D-1 a D-7, D-10 e D-11 pendentes; ver §2 e §11).
Jurisdição aplicável: `CO` (pacote de país inicial). Expansão à América Latina por pacote de país; Brasil fora do sistema (D-O1); ver §8, subseção "Jurisdição (CO) e reutilização".

Fonte de produto: [modulo-medios-indoor.md](../../product/modulo-medios-indoor.md). Linha no catálogo: [catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md) (linha 57: P2, "1 pantalla demo"; E2 ext., E6 ext., UX-D9).

## 1. Escopo

Escopo funcional:
- Inventário de pantallas por copropiedade (localização, zona, estado).
- Listas de reprodução com peças somente de fontes na whitelist: avisos do conjunto, normativa, peças carregadas pelo admin PH e campanhas gerenciadas (capa C, com gate).
- Programação por horário de emissão.
- Fluxo de aprovação: direto (objetivo de propagação ≤ 60 s, meta de produto) ou por consejo.
- Reprodutor com manifesto, heartbeat e desligamento lógico, via MQTT (E2 ext.; depende de M12-3).
- Widgets de dados sem PII (depende de M7 e M8).
- Publicar um aviso do M6 com a marcação «Mostrar en cartelería» (E6 ext.).

Exclusões do sistema (D-n na §14):
- SSP, DSP, RTB, OpenRTB, pixels de remarketing e qualquer rede programática (D-9). Somente com ata do CEO + G-MEDIA + G-ADS + parecer jurídico.
- Player nativo em loja (G-MOBILE-STORE; D-11).
- Venda de receita por telas antes de G-MEDIA (D-8).

Capas de negócio:
- Capa A: demo em sandbox, sem hardware (M20-1).
- Capa B: hardware partner + lista editorial. Depende de G-HW-OEM.
- Capa C: slots comerciais diretos, no máximo 1 a cada 10 peças editoriais (RN-3, D-4). Depende de G-ADS.

Plano de 90 dias: a Capa B não consta do plano (`catalogo-modulos.md:116`); decisão D-10 (pendente CEO).

Público: admin PH, consejo, diretor da administradora (portfólio, somente leitura) e suporte GestiaPH (diagnóstico sem editar conteúdo).

## 2. Bloqueios

| Gate | Estado | Owner (fonte) | Efeito no M20 | Evidência |
| --- | --- | --- | --- | --- |
| **G-MEDIA** | `abierto` | **Conflito (D-1)**: CCO + Legal + CPO ([critico-consolidado.md:42](../../archive/2026-12/programa/critico-consolidado.md)); CCO + Integrações (`:95`); Legal + CPO (`:118`) | Bloqueia o GA do M20 e a venda de receita por telas. Critérios: tela piloto, 2 semanas de lista editorial, anexo de hardware com proibição de RTB, consejo informado, limite de 1/10 | `critico-consolidado.md:42,95,118`; [debate-cco-detalle-es-co.md](../../archive/2026-12/programa/debates/debate-cco-detalle-es-co.md) |
| **G-ADS** | `abierto` | **Conflito (D-2)**: Legal + CMO + CPO (`critico-consolidado.md:68`); CCO + CMO + Legal (`:94`) | Bloqueia qualquer slot patrocinado (capa C) e o GA do M29–M30 | [modulo-plataforma-publicidad-ads.md](../../product/modulo-plataforma-publicidad-ads.md) (seção "Programática y M20") |
| **G-LEGAL-MKT** | `abierto` (D-O3(2); `en progreso` em `critico-consolidado.md:27` sem dossiê datado) | CMO + Legal ext. | Copy público da proibição («sin subastas de anuncios») sem aprovação | `critico-consolidado.md:27`, `:82` |
| **G-HW-OEM** | `abierto` (D-O3(2); `en progreso` em `critico-consolidado.md:34` sem dossiê datado) | Integrações + CTO | Capa B e reprodutor de hardware partner | `critico-consolidado.md:34`, `:89`; [M12-iot-mqtt.md](M12-iot-mqtt.md) §2 |
| **G-TENANT** | `abierto` (D-O3(2); `en progreso` em `critico-consolidado.md:21` sem dossiê datado) | CTO | Sem RLS por `coproperty_id` não há tabelas do M20 em produção | `critico-consolidado.md:21`; [M12-iot-mqtt.md](M12-iot-mqtt.md) §2 |
| **ADR-004** (adaptadores OEM) | `accepted` (CEO); implementação condicionada a G-HW-OEM | CTO | Define o MQTT de produção: autenticação por agente, ACL por `coproperty_id`, sem `allow_anonymous` | [ADR-004-access-oem-adapters.md](../../architecture/adr/ADR-004-access-oem-adapters.md) |
| **D5 MQTT produção** | Aprovado pelo Judge; execução pendente do CTO | CTO | Sem anônimo e ACL deny-by-default antes do primeiro reprodutor real ou piloto | [decisoes-pendentes-integracoes.md:14](../../archive/2026-12/programa/decisoes-pendentes-integracoes.md) |

Liberação:
- Nenhuma linha de código de produção do M20 antes de G-TENANT.
- Nenhuma venda de receita por telas antes de G-MEDIA (D-8).
- Nenhum slot patrocinado antes de G-ADS.
- Nenhum reprodutor real antes de G-HW-OEM e D5 (MQTT com ACL).
- A demo em sandbox (M20-1) pode avançar sem hardware e sem G-MEDIA, porque não exibe publicidade.

## 3. Atores, permissões e matriz de partes

Papéis reais em `apps/api/src/auth/roles.ts` (`admin_ph` em `:9`, `director`, `platform_operator`, `presidente_consejo`, `consejero`, `residente`). Não existe papel configurável de consejo para mídia indoor nem permissões `indoor_media:*`: RBAC planejado (D-7, Q-9).

Permissões previstas (produto: `indoor_media:read|write|publish|approve`):

| Ação | Admin PH (`admin_ph`) | Consejo (`presidente_consejo`, `consejero`) | Diretor da administradora (`director`) | Suporte GestiaPH (`platform_operator`) | Residente |
| --- | --- | --- | --- | --- | --- |
| Ver inventário de telas | ✔ | ✔ (leitura) | ✔ (portfólio) | ✔ (diagnóstico) | ✖ |
| Criar ou editar tela | ✔ | ✖ | ✖ | ✖ | ✖ |
| Criar ou editar lista e peças (whitelist) | ✔ | ✖ | ✖ | ✖ | ✖ |
| Programar horário de emissão | ✔ | ✖ | ✖ | ✖ | ✖ |
| Publicar direto (objetivo ≤ 60 s) | ✔ | ✖ | ✖ | ✖ | ✖ |
| Aprovar conteúdo sensível | ✖ | ✔ | ✖ | ✖ | ✖ |
| Interromper lista por emergência | ✔ (D-5) | ✖ | ✖ | ✖ | ✖ |
| Desligamento lógico de tela | ✔ | ✖ | ✖ | ✔ (com ticket) | ✖ |
| Diagnóstico remoto sem editar conteúdo | ✖ | ✖ | ✖ | ✔ (com ticket) | ✖ |
| Solicitar slot patrocinado (capa C) | ✔ | ✖ | ✖ | ✖ | ✖ |

Fonte: [modulo-medios-indoor.md](../../product/modulo-medios-indoor.md) (seção RBAC). As colunas são planejadas.

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente | aviso útil na tela, sem propaganda abusiva | conteúdo da whitelist | — | telas do conjunto | — | cota que financia telas (D20) | PQRS/SAC sobre conteúdo |
| Admin_ph | publicar aviso rápido | inventário, listas, horário, publicar direto, interromper emergência (D-5) | só fontes whitelist; emergência sobrepõe lista | inventário e listas | publicação | — | — |
| Consejo | conteúdo sensível aprovado | aprovar conteúdo sensível, leitura | não editar lista | inventário | aprovação sensível | — | vetar peça |
| Director/administradora | portfólio de telas | leitura portfolio, solicitar slot patrocinado capa C | campanha só com gate, fora de aviso crítico | portfolio | slot patrocinado | assinatura (M60) | via SAC/contrato |
| Anunciante/patrocinador | visibilidade capa C | slot aprovado | nunca em emergência/aviso crítico | métricas da peça | — | fee faturado fora do app conforme M29, sem retenção da cota (D20) | via administradora |
| Platform_operator/suporte | diagnóstico sem editar conteúdo | diagnóstico e desligamento lógico com ticket | ticket obrigatório, break-glass leitura (D16) | diagnóstico | desligamento com ticket | — | — |
| Plataforma (GestiaPH) | propagação ≤60s (meta) | — | whitelist imposta no servidor | métricas de tela | — | custo da operação | — |

## 4. Histórias e regras

Histórias:
- US-1: como admin PH, quero criar uma lista editorial só com fontes permitidas, para que a cartelería mostre avisos aprovados.
- US-2: como admin PH, quero publicar um aviso do M6 marcando «Mostrar en cartelería», para não carregá-lo duas vezes.
- US-3: como consejo, quero aprovar conteúdo sensível antes de ir à tela, para controlar o que os residentes veem.
- US-4: como diretor da administradora, quero ver as telas offline de todas as minhas copropiedades, para atender falhas.
- US-5: como suporte GestiaPH, quero diagnosticar uma tela sem editar seu conteúdo, para resolver falhas com rastreabilidade.
- US-6 (capa C, bloqueada por G-ADS): como admin PH, quero aprovar um slot patrocinado com limite de frequência, para cumprir a regra de limite RN-3.

Regras de negócio:
- RN-1: nenhuma tela pode ser associada a rede programática (SSP, DSP, RTB, OpenRTB, pixels de remarketing). Tentativa: rejeição 403 sem ata do CEO registrada. Fonte: [modulo-medios-indoor.md](../../product/modulo-medios-indoor.md); [debate-cco.md](../../archive/2026-12/programa/debates/debate-cco.md) (Rodadas 1 e 5). Aceita (D-9).
- RN-2: uma lista de reprodução aceita somente peças da whitelist (avisos do conjunto, normativa, peças do admin PH, campanhas gerenciadas). Peça fora da whitelist: rejeição 422. Fonte: produto (seção "Capacidades").
- RN-3: limite de 1 slot patrocinado a cada 10 peças editoriais. Fonte: decisão do CCO em [debate-cco-detalle-es-co.md](../../archive/2026-12/programa/debates/debate-cco-detalle-es-co.md) (Rodada 5). Estado: D-4.
- RN-4: peça em rascunho ou pendente de aprovação não entra no manifesto do reprodutor. Fonte: fluxo de aprovação do produto.
- RN-5: aprovação direta: objetivo de propagação ≤ 60 s. É meta de produto, não exigência legal; não tem fonte jurídica.
- RN-6: o widget de dados não expõe nome, unidade nem documento. Classificação como dado pessoal segundo a Lei 1581 de 2012: `[PENDENTE-ASESOR]` (Q-8).
- RN-7: uma emergência interrompe a lista ativa; o evento é auditado (usuário, hora, motivo). Quem pode disparar e se exige PIN de consejo: D-5.
- RN-8: tela sem heartbeat durante a janela configurada aparece como `offline` no portfólio. Valor da janela e do intervalo de heartbeat: Q-6 (sem valor de fonte).
- RN-9: faixas horárias de emissão em áreas comuns são dado de jurisdição (`jurisdiction_rule`, `country_code = 'CO'`). Valor e fonte: `[PENDENTE-ASESOR]` (Q-2).
- RN-10: texto contratual «sin subastas de anuncios» e copy público: só após aprovação de G-LEGAL-MKT e G-MEDIA. O texto atual é proposta de produto (`[PENDENTE-ASESOR]`).
- RN-11: qualquer valor de slot patrocinado é guardado como inteiro na menor unidade da moeda da jurisdição (CO: COP), sem `float`. Igual ao M8 (RN-9).

## 5. Modelo de dados

Planejado. Nenhuma tabela existe em `apps/api/db/migrations` nem em `apps/api/src/db/schema.ts`. Chave de tenant: `coproperty_id` (FK para `coproperties`, `apps/api/src/db/schema.ts`), com RLS planejada (G-TENANT).

`country_code`: `char(2)` NOT NULL nas entidades com regra ou valor de jurisdição (`screens`, `slides`, `schedules`, `approval_requests`). Hoje não existe `country_code` em `coproperties` (`grep country_code apps/api/src/db/schema.ts`: sem resultado).

| Tabela | Coluna | Tipo | Nulo | PII | Observações |
| --- | --- | --- | --- | --- | --- |
| `screens` | `id` | uuid | Não | Não | PK |
| | `coproperty_id` | uuid | Não | Não | Chave de tenant; RLS |
| | `country_code` | char(2) | Não | Não | Dado de jurisdição |
| | `player_id` | text | Não | Não | Identidade do reprodutor; único por `coproperty_id` |
| | `zone` | text | Não | Não | Zona da copropiedad (sem endereço de residente) |
| | `status` | enum (`online`, `offline`, `degraded`) | Não | Não | Derivado do heartbeat (RN-8) |
| | `last_heartbeat_at` | timestamptz | Sim | Não | UTC |
| `playlists` | `id`, `coproperty_id` | uuid | Não | Não | |
| | `name` | text | Não | Não | |
| | `status` | enum (`draft`, `pending`, `approved`, `rejected`, `retired`) | Não | Não | RN-4 |
| | `version` | int | Não | Não | Incrementa a cada publicação |
| `slides` | `id`, `playlist_id`, `coproperty_id` | uuid | Não | Não | `unique(playlist_id, position)` |
| | `country_code` | char(2) | Não | Não | |
| | `type` | enum (`aviso`, `plantilla`, `imagen_pdf`, `video`, `widget_datos`) | Não | Não | |
| | `source_ref` | uuid | Sim | Não | Aviso do M6 ou peça do admin |
| | `is_sponsored` | bool | Não | Não | Padrão `false`; conta para RN-3 |
| | `approval_state` | enum (`draft`, `pending`, `approved`, `rejected`) | Não | Não | RN-4 |
| `schedules` | `id`, `screen_id`, `playlist_id`, `coproperty_id` | uuid | Não | Não | Índice `(screen_id, starts_at)` |
| | `country_code` | char(2) | Não | Não | |
| | `timezone` | text | Não | Não | Copiado da jurisdição (CO: `America/Bogota`) |
| | `window_start`, `window_end` | time | Não | Não | |
| `approval_requests` | `id`, `coproperty_id` | uuid | Não | Não | |
| | `country_code` | char(2) | Não | Não | |
| | `target_type`, `target_id` | text, uuid | Não | Não | `playlist` ou `slide` |
| | `path` | enum (`directo`, `consejo`) | Não | Não | |
| | `status` | enum (`pendiente`, `aprobado`, `rechazado`) | Não | Não | |
| | `requested_by`, `decided_by` | uuid | Sim | Não | |
| | `comment` | text | Sim | Sim | Pode conter nomes de residentes; tratar como PII |
| | `idempotency_key` | text | Sim | Não | `unique(coproperty_id, idempotency_key)` |
| `player_heartbeats` | `id`, `screen_id`, `coproperty_id` | uuid | Não | Não | `unique(screen_id, sent_at)` |
| | `status`, `sent_at`, `received_at` | text, timestamptz, timestamptz | Não | Não | Retenção: Q-5 |
| | `current_slide_id`, `storage_used_bytes` | uuid, bigint | Sim | Não | Estado do reprodutor |

Unicidade e idempotência: `unique(coproperty_id, player_id)` em `screens`; `unique(coproperty_id, idempotency_key)` em `approval_requests`; `unique(screen_id, sent_at)` em heartbeats (deduplicação de reenvio MQTT).

## 6. API e contratos

Nenhuma rota de mídia indoor existe: `apps/api/src/app.ts:61-203` não contém `indoor`, `screens` nem `playlists`. Todas as rotas são planejadas. Prefixo sujeito à evolução do Elysia, como em M8 e M12.

| Método | Rota | Papel | Entrada | Resposta | Erros | Idempotency-Key |
| --- | --- | --- | --- | --- | --- | --- |
| `GET` | `/v1/coproperties/:id/indoor/screens` | admin_ph, consejo, director, platform_operator | filtros `status`, `zone` | 200 lista | 403 | Não |
| `POST` | `/v1/coproperties/:id/indoor/screens` | admin_ph | `player_id`, `zone`, `country_code` | 201 `screen` | 403, 409 (`player_id` duplicado) | Não |
| `POST` | `/v1/coproperties/:id/indoor/playlists` | admin_ph | `name` | 201 `playlist` | 403 | Não |
| `POST` | `/v1/coproperties/:id/indoor/playlists/:pid/slides` | admin_ph | `type`, `source_ref` | 201 `slide` | 403, 422 (fonte fora da whitelist, RN-2), 422 (limite RN-3) | Não |
| `PUT` | `/v1/coproperties/:id/indoor/schedules/:sid` | admin_ph | `screen_id`, `playlist_id`, `window_start`, `window_end` | 200 `schedule` | 403, 422 (janela fora da regra de jurisdição, RN-9) | Não |
| `POST` | `/v1/coproperties/:id/indoor/approval-requests` | admin_ph | `target_type`, `target_id`, `path` | 201 `approval_request` | 403, 409 | Sim (quando `path = consejo` e há slot patrocinado) |
| `POST` | `/v1/coproperties/:id/indoor/approval-requests/:aid/decision` | consejo | `decision`, `comment` | 200 | 403, 409 (já decidido) | Sim |
| `POST` | `/v1/coproperties/:id/indoor/screens/:sid/emergency` | admin_ph (D-5) | `reason` (obrigatório) | 202 | 400 sem motivo, 403 | Não |
| `POST` | `/v1/coproperties/:id/indoor/screens/:sid/offline-switch` | admin_ph, platform_operator | `reason` | 200 | 403 | Não |
| `GET` | `/v1/coproperties/:id/indoor/screens/:sid/manifest` | reprodutor (credencial por tela, M12-3) | — | 200 manifesto (somente peças `approved`) | 401, 403 | Não |
| `POST` | `/v1/coproperties/:id/indoor/*` com destino de rede programática | qualquer | — | — | 403 `programmatic_network_forbidden` (RN-1) | — |

Contrato de pagamento (D20): não há cobrança nem checkout de anunciante/patrocinador no app nem no M20. O fee do slot patrocinado (capa C) é faturado fora do app (o M29 registra o fee devido; fatura e cobrança são externas), sem retenção nem desconto da cota do residente/conjunto e sem tela de pagamento compartilhada com a cota.

## 7. Eventos

Eventos de domínio (outbox, planejados):
- `indoor.playlist.published` (produtor M20; consumidores M34 auditoria, reprodutor).
- `indoor.approval.requested` e `indoor.approval.decided` (produtor M20; consumidores M34, notificações M33).
- `indoor.emergency.triggered` (produtor M20; consumidores M34, reprodutor).
- `indoor.screen.offline` (produtor M20, a partir do heartbeat; consumidor dashboard M14).

Tópicos MQTT:

| Tópico | Produtor | Consumidor | Payload mínimo | Fonte |
| --- | --- | --- | --- | --- |
| `gestiaph/{coproperty_id}/indoor/{player_id}/health` | Reprodutor | M20 | `status`, `sent_at` | Planejado. [M12-iot-mqtt.md:173](M12-iot-mqtt.md) |
| `gestiaph/{coproperty_id}/indoor/{player_id}/command` | M20 | Reprodutor (atualizar manifesto, desligar, emergência) | `command_id`, `action`, `reason_ref` | Planejado; não consta em M12 §7 (D-6) |

Correção: a versão anterior deste spec citava `docs/engineering/integracion-hardware-acceso.md` como fonte do tópico `indoor/{player_id}/health`. Esse arquivo lista apenas tópicos de acesso e segurança (`integracion-hardware-acceso.md:134-137`). O tópico está em M12 e no produto (`modulo-medios-indoor.md:133`, sem prefixo de tenant).

## 8. Requisitos não funcionais

- Retenção: heartbeats e registros de aprovação conforme política por país: `[PENDENTE-ASESOR]` (Q-5); valor em `jurisdiction_rule`.
- Auditoria: cada publicação, aprovação, emergência e desligamento com usuário, data e motivo.
- Isolamento: RLS por `coproperty_id` (G-TENANT); ACL MQTT por tenant (ADR-004; M12-3).
- Sem PII em widgets (RN-6); `comment` de aprovações tratado como PII.
- Fuso e locale: `America/Bogota` e `es-CO` como dados de jurisdição, não constantes no código.
- Heartbeat: intervalo configurável; valor pendente (Q-6).

### Jurisdição (CO) e reutilização

Jurisdição aplicável: `CO` (fase atual). A expansão à América Latina por pacote de país exige ADR própria e revisão dos gates legais por país; Brasil fora do sistema (D-O1) ([README](README.md), seção "Jurisdição (multi-país)").

Específico da Colômbia (não reutilizável sem adaptação):
- Lei 675 de 2001 (propriedade horizontal): uso de áreas comuns para publicidade e aprovação do consejo. `[PENDENTE-ASESOR]` (Q-3).
- Faixas horárias de emissão em áreas comuns e ruído: `[PENDENTE-ASESOR]` (Q-2). Não se assume que a Lei 2300 se aplique ao lobby.
- Lei 1581 de 2012 (dados pessoais) para widgets e comentários: `[PENDENTE-ASESOR]` (Q-8).
- Direitos de imagem em fotografias e eventos exibidos na tela: `[PENDENTE-ASESOR]` (Q-4).
- COP (se houver valor), `America/Bogota`, `es-CO`.
- Termos de produto em es-CO.

Reutilizável em outro país:
- Modelo `screens`, `playlists`, `slides`, `schedules`, `approval_requests`; máquina de estados de aprovação.
- Whitelist de fontes, limite de frequência e proibição de rede programática como política padrão (deny). O país só pode endurecer a regra; nenhum país é codificado no núcleo.
- Contrato de reprodutor e MQTT com ACL por tenant.
- Regra legal por país em `jurisdiction_rule` (`country_code`, `rule_key`, `value`, `source`, `version`, `valid_from`).

Integração de pagamento, fiscal, documento ou banco: o M20 não cobra nem oferece checkout ao anunciante (D20). O fee do slot patrocinado é faturado fora do app a partir do registro do M29, sem retenção da cota; nenhum adaptador de pagamento da jurisdição é acionado pelo M20 para esse fee.

## 9. Estado real no repositório

- Busca `indoor|signage|playlist|screen|cartel` em `apps/api/src`, `packages/contracts/src`, `apps/web/src` e `apps/api/db`: sem resultados. Nenhuma implementação.
- `apps/api/src/app.ts:61-203`: nenhuma rota de mídia indoor.
- `apps/api/src/auth/roles.ts:9`: papel `admin_ph`. Sem `indoor_media:*` nem papel configurável de consejo.
- `apps/api/src/db/schema.ts`: `coproperties` existe; sem `country_code`.
- `apps/api/db/migrations`: `0000_better_auth_core.sql`, `0001_tenant_rls.sql`; sem tabelas de mídia indoor.
- Fixture: nenhuma. Reprodutor e CMS não existem.
- Tópico MQTT indoor: planejado em M12, não implementado (ver §7).

## 10. Testes

| ID | Cobre | Cenário | Defeito plausível para o consumidor |
| --- | --- | --- | --- |
| T-1 | US-6, RN-1 | Tentativa de associar tela a rede programática | Tela com SDK publicitário que participa de leilões; a resposta deve ser 403 e sem conexão |
| T-2 | US-1, RN-2 | Peça com fonte fora da whitelist | Lista aceita peça de terceiro sem aprovação |
| T-3 | US-6, RN-3 | Peça 11 com slot patrocinado | Frequência acima do limite v1 no lobby |
| T-4 | US-3, RN-4 | Peça `pending` no manifesto | Peça sem aprovação do consejo vai ao reprodutor |
| T-5 | US-1, RN-6 | Widget de dados com nome, unidade ou documento | Dado pessoal de residente visível na tela |
| T-6 | US-4, RN-8 | Tela sem heartbeat fora da janela | Tela caída aparece como online no portfólio |
| T-7 | RN-7 | Emergência com lista ativa | Emergência não interrompe a lista ou não fica auditada |
| T-8 | US-4, RLS | Tela da copropiedade A consultada a partir de B | Vazamento de inventário entre copropiedades (depende de G-TENANT) |
| T-9 | US-6, Idempotency | Duas decisões do consejo com a mesma `Idempotency-Key` | Publicação dupla de slot patrocinado |
| T-10 | RN-9, jurisdição | Horário com `timezone` de CO | Horário interpretado em UTC; a regra vem de `jurisdiction_rule`, não de constante |

Todos os testes são planejados. T-1 e T-8 bloqueiam o GA.

## 11. Debate

Debate simulado com a equipe completa (CEO, CTO, SD, SA, DP, CPO, CFO, COO, CMO, CHRO, CCO, CCS, CSO, Legal, Crítico). Não é decisão do CEO. Fontes: [debate-cco.md](../../archive/2026-12/programa/debates/debate-cco.md) (Rodadas 1 e 5), [debate-cco-detalle-es-co.md](../../archive/2026-12/programa/debates/debate-cco-detalle-es-co.md) (Rodadas 1 e 5), [debate-legal.md](../../archive/2026-12/programa/debates/debate-legal.md) (linha 212), [debate-critic.md](../../archive/2026-12/programa/debates/debate-critic.md) (linhas 435–439), [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) (gates). Posições marcadas `[INFERÊNCIA]` são derivadas de outra fonte e não estão registradas no debate do M20.

| Papel | Posição | Objeção ou condição |
| --- | --- | --- |
| CEO | Aceita a proibição programática e a venda de receita por telas só após G-MEDIA (`debates/README.md`: debate-cco aceito). Não decide D-1 a D-7 neste debate. | Pendentes D-1, D-4, D-5 |
| CTO | Tópico com prefixo de tenant (`gestiaph/{coproperty_id}/indoor/...`); ACL deny-by-default e mTLS por reprodutor antes do piloto (ADR-004; D5). Sem RLS não entra em produção. | D-6; G-TENANT |
| SD | Agregados `screens`, `playlists`, `schedules`; máquina de estados de aprovação separada do M6. Sem entidade de slot comercial sem G-ADS. `[INFERÊNCIA]` | Modelo da §5 |
| SA | Credencial por reprodutor; manifesto servido pela API, sem escrita direta de outros módulos. `[INFERÊNCIA]` | Caminho único de escrita por `coproperty_id` |
| DP | Strategy para o caminho de aprovação (direto vs consejo); uma única whitelist compartilhada por API e reprodutor. `[INFERÊNCIA]` | Sem lógica de país no código |
| CPO | Demo de 1 tela (P2); piloto G-MEDIA de 2 semanas; copy da proibição no produto. | G-MEDIA segue aberto |
| CFO | Fee de slot patrocinado faturado fora do app via M29 (D20), sem retenção da cota; sem número de receita antes de G-MEDIA; valores como inteiro (RN-11). | Modelo de fee validado pelo CFO (`modulo-plataforma-publicidad-ads.md`) |
| COO | Instalação e suporte das telas; desligamento lógico com ticket; heartbeat para detectar falhas. `[INFERÊNCIA]` | Operação do piloto antes do GA |
| CMO | Copy público da proibição só após G-LEGAL-MKT. | G-LEGAL-MKT aberto |
| CHRO | Sem impacto: não há contratação nem papel de RH associado ao M20. | Nenhuma |
| CCO | Decide o limite v1 (1/10, RN-3), o piloto e o contrato sem RTB (`debate-cco-detalle-es-co.md`). Owner de G-MEDIA em duas das três fontes. | D-1, D-4 |
| CCS | Residente que pergunta por aviso na tela vai ao SAC (M33); o SAC não edita conteúdo. `[INFERÊNCIA]` | Sem edição de conteúdo pelo SAC |
| CSO | Proibição de rede programática em contrato e firmware (`debate-cco.md`); sem PII em widgets; sem segredos no repositório. | RN-1, RN-6 |
| Legal | Avisos legais de cartelería; consejo informado; direitos de imagem; faixas horárias; Lei 675 e Lei 1581. Sem parecer: tudo fica `[PENDENTE-ASESOR]` (`debate-legal.md:212`). | Q-2, Q-3, Q-4, Q-5, Q-8 |
| Crítico | G-MEDIA sem limite de frequência no lobby incomoda consejos premium (`debate-cco.md`, Rodada 5). Três gates sem owner único são papel molhado. A versão anterior citava fonte incorreta do tópico MQTT (corrigido na §7). | C-1 a C-3 |

Decisões:

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Owner de G-MEDIA: CCO + Legal + CPO (`critico-consolidado.md:42`) vs CCO + Integrações (`:95`) vs Legal + CPO (`:118`). | conflito entre fontes | `aceita` (delegada pelo dono ao coordenador, 2026-12-10, bloco 1): owner único do G-MEDIA = CCO; Legal e CPO consultados |
| D-2 | Owner de G-ADS: Legal + CMO + CPO (`:68`) vs CCO + CMO + Legal (`:94`). | conflito entre fontes | `aceita` (delegada pelo dono ao coordenador, 2026-12-10, bloco 1): owner único do G-ADS = CMO; Legal consultado |
| D-3 | Estado de G-LEGAL-MKT e de G-HW-OEM: `abierto` (D-O3(2), sem dossiê datado; regra mais restritiva). | D-O3(2) | `resolvido` |
| D-4 | Limite v1 de 1 slot patrocinado a cada 10 peças editoriais (RN-3). Decisão do CCO em debate; não há ratificação do CEO no registro. | `debate-cco-detalle-es-co.md` Rodada 5 | `aceita` (delegada pelo dono ao coordenador, 2026-12-10, bloco 1): limite v1 de 1 slot patrocinado a cada 10 peças |
| D-5 | Emergência: quem a dispara (somente admin PH ou com PIN do consejo) e se exige registro em ata. | `modulo-medios-indoor.md` (emergência interrompe a lista) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10, bloco 1): emergência disparada só pelo admin PH, com registro em ata do conselho |
| D-6 | Prefixo do tópico MQTT: `gestiaph/{coproperty_id}/indoor/{player_id}/health` (M12) vs `…/indoor/{player_id}/health` (produto, sem tenant). Prefixo de tenant necessário por G-TENANT. | conflito entre fontes | `aceita` (delegada pelo dono ao coordenador, 2026-12-10, bloco 1): prefixo MQTT com coproperty_id (isolamento por tenant, G-TENANT) |
| D-7 | Permissões `indoor_media:*` (produto) sem mapeamento para os papéis reais de `roles.ts`. | `modulo-medios-indoor.md`; `roles.ts` | `aceita` (delegada pelo dono ao coordenador, 2026-12-10, bloco 1): permissões indoor_media:* mapeadas a papéis existentes em roles.ts |
| D-8 | Venda de receita por telas bloqueada até G-MEDIA. | `debate-cco.md` Rodada 5 (aceito pelo CEO) | `aceita` |
| D-9 | Proibição de rede programática (SSP, DSP, RTB, OpenRTB, remarketing) no M20 v1. | `debate-cco.md` (aceito pelo CEO); `modulo-plataforma-publicidad-ads.md` | `aceita` |
| D-10 | Capa B (hardware partner) no plano de 90 dias: incluir ou excluir do cronograma inicial (`catalogo-modulos.md:116`). | `catalogo-modulos.md:116`; §1 | `aceita` (delegada pelo dono ao coordenador, 2026-12-10, bloco 1): Capa B fora dos 90 dias, enquanto G-HW-OEM estiver aberto |
| D-11 | Player nativo em loja (G-MOBILE-STORE): excluído do sistema ou habilitado como item de escopo com gate próprio. | §1; §14 | `aceita` (delegada pelo dono ao coordenador, 2026-12-10, bloco 1): player nativo em loja fora da v1, com gate próprio G-MOBILE-STORE |
| D-12 | Brasil fora do sistema (D-O1): excluído de todo requisito, campo, regra ou integração do M20. | Decisão do dono D-O1; README da pasta de módulos (jurisdição) | `aceita` |

Objeções do Crítico (C-n):
- C-1: três owners distintos de G-MEDIA e dois estados distintos de G-LEGAL-MKT e G-HW-OEM. Sem owner único não há fechamento (D-1, D-3).
- C-2: G-MEDIA sem limite de frequência de anúncios no lobby incomoda consejos premium. Limite de frequência pendente (Q-1).
- C-3: a proibição programática depende de contrato e firmware. Sem cláusula e sem ACL, a regra é só texto (RN-1, T-1).

## 12. Perguntas abertas

| # | Pergunta exata | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | ¿Cuál es el límite de frecuencia de avisos patrocinados por hora y por pantalla en áreas comunes? | CCO + asesor legal | Antes do M20-6 |
| Q-2 | ¿Qué franjas horarias permiten la emisión de avisos comerciales en áreas comunes en Colombia? `[PENDENTE-ASESOR]` | Asesor legal CO | Antes do M20-3 |
| Q-3 | ¿Qué artículos de la Ley 675 de 2001 exigen acta de consejo para slots comerciales? `[PENDENTE-ASESOR]` | Asesor legal CO | Antes do M20-6 |
| Q-4 | ¿Qué derechos de imagen aplican a fotografías y eventos de residentes mostrados en pantalla? `[PENDENTE-ASESOR]` | Asesor legal CO | Antes do M20-3 |
| Q-5 | ¿Cuál es el plazo de retención de heartbeats y registros de aprobación? `[PENDENTE-ASESOR]` | Asesor legal CO | Antes do M20-2 |
| Q-6 | ¿Cuál es el intervalo de heartbeat y la janela para marcar `offline`? | CTO | Antes do M20-4 |
| Q-7 | ¿Quién puede disparar la emergencia y se exige PIN de consejo? (D-5) | CEO | Antes do M20-3 |
| Q-8 | ¿Los avisos con datos de residentes y los widgets son dado personal según la Ley 1581? `[PENDENTE-ASESOR]` | Asesor legal CO | Antes do M20-2 |
| Q-9 | ¿A qué papeles reales (`presidente_consejo`, `consejero`, `director`) se mapean los `indoor_media:*`? (D-7) | CTO + CEO | Antes do M20-2 |
| Q-10 | ¿Qué copropiedad piloto y qué reprodutor de hardware se usan para la tela piloto? | CEO + Integrações | Antes do M20-4 |

Nota: as perguntas Q-1 a Q-10 estão no idioma de produto (es-CO) porque são citadas como texto de produto; o corpo do documento está em pt-BR.

## 13. Riscos

1. G-MEDIA aberto com três owners distintos (D-1): a venda de receita e o GA ficam bloqueados sem decisão.
2. Proibição programática só em texto: sem cláusula contratual, sem firmware sem SDK publicitário e sem teste T-1, uma tela pode participar de leilões.
3. Sem RLS (G-TENANT): inventário e conteúdo de uma copropiedad visíveis a outra (T-8).
4. O reprodutor depende de MQTT com ACL (D5, M12-3, ADR-004); sem isso não há piloto real.
5. Copy «sin subastas de anuncios» sem aprovação jurídica (G-LEGAL-MKT, RN-10).

## 14. Fora de escopo do sistema

- Rede programática: SSP, DSP, RTB, OpenRTB, header bidding, remarketing (D-9).
- Venda massiva de publicidade de terceiros e ad servers de produção (ver [M29-ads.md](M29-ads.md); D-6 de M29).
- Player nativo em loja (G-MOBILE-STORE; D-11).
- Cobrança/checkout de slot patrocinado no app e retenção do fee da cota (D20): o fee é faturado fora do app e o M20 só registra o slot aprovado via M29.
- Brasil: fora do sistema (D-O1); nenhum requisito, campo, regra ou integração (D-12).

## 15. Backlog (IDs `<ID>-<n>`)

- M20-1: capa A, demo de lista em sandbox sem hardware. Épica E2 ext. Gate: nenhum para a demo; G-MEDIA somente para publicidade.
- M20-2: modelo `screens`, `playlists`, `slides`, `schedules` com `country_code` e RLS. Épica E2 ext. Gate: G-TENANT; D-7, Q-5, Q-8.
- M20-3: aprovação direta e por consejo, emergência auditada. Épica E6 ext. Gate: M2 e M6; D-5, Q-4.
- M20-4: reprodutor com heartbeat e manifesto via MQTT. Épica E2 ext. Gate: M12-3, G-HW-OEM, D5; D-6, Q-6, Q-10.
- M20-5: whitelist e teste de bloqueio programático (T-1, T-2). Épica E2 ext. Gate: G-MEDIA.
- M20-6: capa C, slots patrocinados com limite de 1 a cada 10 peças editoriais (T-3, T-9). Épica E6 ext. Gate: G-MEDIA, G-ADS, ata do CEO; D-4, Q-1, Q-3.

## Critérios de aceite (verificação 2026-12-12)

Aceite das capas A/B/C só com evidência automatizada dos itens abaixo; capa C continua dependente de G-MEDIA/G-ADS e nenhum critério aqui libera venda de receita por telas antes desses gates.

- **US/RN/T sob medida:** US-1+RN-2/T-2 (peça fora da whitelist → 422 e fora do manifesto); US-2 (aviso M6 «Mostrar en cartelería» aparece uma vez, sem recadastro, e some ao desmarcar); US-3+RN-4/T-4 (peça `pending`/`draft` ausente do manifesto até decisão do consejo); US-4+RN-8/T-6 (tela sem heartbeat vira `offline` no portfólio do `director`); US-5 (diagnóstico de `platform_operator` com ticket, sem editar lista/peça); US-6+RN-3/T-3+T-9 (11ª peça não cria 2º slot patrocinado; replay da decisão do consejo com a mesma `Idempotency-Key` não publica em dobro). RN-1/T-1: associar tela a SSP/DSP/RTB/OpenRTB/pixel → 403 `programmatic_network_forbidden`, sem conexão. RN-5: publicação direta propaga ao manifesto em ≤ 60 s medido no teste (meta, não promessa legal). RN-6/T-5: widget sem nome, unidade nem documento. RN-7/T-7: emergência interrompe a lista ativa e grava auditoria (usuário, hora, motivo). RN-9/T-10: janela de emissão lida de `jurisdiction_rule` CO em `America/Bogota`, nunca constante/UTC. RN-10: copy «sin subastas de anuncios» só após G-LEGAL-MKT+G-MEDIA. RN-11: valor do slot inteiro na menor unidade COP, sem `float`.
- **Cross-tenant / RLS regra C:** `screens`, `playlists`, `slides`, `schedules` e `approval_requests` com `coproperty_id`, RLS fail-closed e toda policy nova `TO gestiaph_app` (regra C; nunca `TO public`); sem GUC de tenant, zero linhas. T-8 estendido: tela, lista, manifesto e tópico MQTT `gestiaph/{coproperty_id}/indoor/...` da copropiedade A inacessíveis a partir de B por lista, ID, manifesto e ACL do reprodutor; credencial de tela de A não lê manifesto de B.
- **Cross-role (§3):** `admin_ph` cria/edita/programa/publica/interrompe; `presidente_consejo`/`consejero` só leem e aprovam sensível (editar lista → 403); `director` só lê portfólio e solicita slot capa C (publicar → 403); `platform_operator` só diagnóstico/desligamento lógico com ticket (editar conteúdo → 403; sem ticket → 403); `residente` sem acesso ao inventário (403), vendo apenas a tela física.
- **Seed es-CO, 2 copropiedades:** «Conjunto Residencial Los Cedros» (Bogotá) e «Conjunto Residencial Altos del Río» (Medellín), cada um com telas em lobby/ascensor, lista editorial com aviso M6 e normativa, peça sensível `pending`, tela `offline`, widget sem PII e — só onde o gate permitir fixture — slot patrocinado capa C no limite 1/10; usuários es-CO de `admin_ph`, consejo, `director`, `platform_operator` e residente nas duas, para provar isolamento com nomes/zonas parecidos.
- **Matriz de partes testada (§3):** residente vê whitelist sem propaganda abusiva e contesta conteúdo via SAC (D21: contato de saída sobre o aviso gera registro SAC; SAC não edita conteúdo); `admin_ph` decide publicação; consejo veta/aprova sensível; administradora vê portfólio sem misturar conjuntos; anunciante/patrocinador vê só métricas da própria peça, nunca em emergência/aviso crítico; suporte diagnostica com ticket; plataforma impõe whitelist no servidor.
- **D20 (resíduo corrigido):** nenhum checkout/cobrança de anunciante no app/M20 e nenhuma retenção/desconto do fee da cota — teste negativo de rota/contrato e de tela: aprovar slot gera só o registro do fee devido para faturamento externo via M29; a cota do residente não muda.

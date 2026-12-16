---
modulo: M15
estado: parcial
completude: 45
dono: INT
prioridade: P2
---

# M15 Citofonía y VoIP: especificação técnica

> **Estado auditado (2026-12-12):** `parcial` · 45% · P2 · dono INT — [índice único de módulos](../../modulos/README.md). LiveKit token/walkie/gravação/webhook + página intercom (via M65); sem push de chamada (M74) nem app nativa. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status de evidência: `parcial` (índice único, `docs/modulos/README.md`). Existe no repo a feature de intercom (`apps/web/src/features/intercom/routes.ts`) e rotas LiveKit (`apps/api/src/app.ts:1272`, `apps/api/src/livekit/`). Não achei tabela de chamada em `apps/api/src/db/schema.ts`; contrato e evento de citofonía não verificados nesta revisão. A peça próxima é a listagem de visitantes de M3, que é `fixture` (ver seção 9).
Status de preparação: `bloqueado`. Dono: CEO (D-1, D-2, D-3, D-7 a D-9, D-12, D-13, D-14 a D-20); asesor (D-4, D-6); gates da seção 2.
Épica: E6 ext. Prioridade P2 segundo `docs/programa/catalogo-modulos.md` (linha M15; fonte, não limite). Conflito de ID com patrimônio: ver D-1.
Jurisdição: `CO`. Expansão para outros países segue o pacote de país (`jurisdiction_rule`, D-14). Regras de país são dado por `country_code` e tabela `jurisdiction_rule`, não constante de código.

Fontes de produto: [modulo-citofonia-voip.md](../../product/modulo-citofonia-voip.md) (status `draft`), [wireframes J17](../../archive/2026-12/programa/wireframes-texto-j17-j18-citofonia-documentos.md) (P-15, P-16, R-15, R-16, A-15).

## 1. Escopo

Entra (escopo completo do módulo):
- Chamada da portería à unidade (voz), com registro de intento em `call_attempt` e timeline de M3.
- Notificação push «portería le llama» e modo sem áudio («autorice ingreso»), modo D.
- Resposta do residente (aceitar/recusar) e apertura remota de M12 após aceitação, com motivo.
- Política por copropiedade: janela de contato, tom fora de janela, modo primário, provedor (`call_policy`).
- Metadados de chamada com retenção configurável e trilha de auditoria.

Fora do sistema: ver seção 14 (cada item com D-n).

Público: portería (`porteria`), residente (`residente`), staff (`staff`), administrador PH (`admin_ph`), consejo em leitura agregada, empresa administradora em multi-copropiedad.

## 2. Bloqueios

| Gate / ADR | Estado | Efeito em M15 | Evidência |
| --- | --- | --- | --- |
| G-MOBILE-STORE | `abierto` | Modo A (WebRTC/push VoIP na App Residente) e GA E3/E5 móvel | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) (linha 56); [modulo-apps-moviles-nativas.md](../../product/modulo-apps-moviles-nativas.md) |
| G-HW-OEM | `abierto` (D-O3 §3; `en progreso` em :34,115,137 vs `abierto` em :89,336; conflito interno do gate) | Modo B (videportero partner) e apertura remota (M12) | `critico-consolidado.md:34,89,115,137,336`; [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md) |
| G-DPA-REC | **sem registro** na tabela de gates (0 coincidências em `critico-consolidado.md`) | Qualquer gravação de áudio ou vídeo. Referência só em [modulo-citofonia-voip.md:77](../../product/modulo-citofonia-voip.md) | D-4, C-1 |
| G-DPA-BIO | `abierto` (D-O3 §3; `en progreso` em :133 vs `abierto` em :71, :92, :123, :339) | Vídeo do videportero e avisos de portería | `critico-consolidado.md:71,92,123,133` |
| G-LEGAL-COMMS-HORARIO | `abierto` (linha 77) | Janela e tom fora de horário fora de cobrança | `critico-consolidado.md:77`; [ADR-020 §7](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md); D-6 |
| G-COMMS-PLATFORM (ADR-020) | `propuesto` (linha 75); ADR com frontmatter `proposed` | Outbox, envelope de evento e envio de push/fallback por M6 | `critico-consolidado.md:75`; [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md); D-12 |
| G-TENANT | `abierto` (D-O3 §3; `en progreso` em :21 vs `abierto` em :327) | Sem RLS nas tabelas de chamada; bloqueia qualquer GA | `critico-consolidado.md:21`; [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |
| G-PAY | `abierto` (D-O3 §3; `en progreso` em :32, :135 vs `abierto` em :87, :334) | Contrato CPaaS com custo por minuto cobrado ao PH (Modo C) | `critico-consolidado.md:32,87,135`; D-7 |
| G-LEGAL-MKT | `abierto` (D-O3 §3; `en progreso` em :27, :129 vs `abierto` em :82, :110, :329) | Copy de citofonía (ex.: «certificada Ley 675», número oculto) | `critico-consolidado.md:27,82,110,129`; C-4 |
| G-OPS | `abierto` (D-O3 §3; `en progreso` em :33, :88, :114, :136 vs `abierto` em :335) | SLA da portería 24/7 e KPI-CT-B01 | `critico-consolidado.md:33,88,114,136`; Q-8 |

Liberação: nenhuma linha de código de citofonía de produção antes de G-TENANT. Desenvolvimento do Modo D em ambiente de teste com dados sintéticos pode começar depois de D-1, D-2 e D-11 estarem fechadas. Gravação não é liberada em nenhum modo sem D-4 e registro de G-DPA-REC.

## 3. Atores, permissões e matriz de partes

Matriz planejada. Não há RBAC de M15 no código (ver seção 9). Papéis existentes: `apps/api/src/auth/roles.ts:6-18`.

| Ação | Residente (`residente`) | Portería (`porteria`) | Staff (`staff`) | Admin PH (`admin_ph`) | Consejo (leitura) | Empresa administradora |
| --- | --- | --- | --- | --- | --- | --- |
| Iniciar chamada a unidade | ✖ | ✔ (copropiedad ativa) | ✖ | ✖ | ✖ | ✖ |
| Aceitar ou recusar chamada | ✔ própria unidade | ✖ | ✖ | ✖ | ✖ | ✖ |
| Abrir porta após aceitação (M12, com motivo) | ✔ própria unidade, se M12 permitir | ✔ com motivo, se M12 permitir (quem pode: M12 Q-3, pendente) | ✖ | ✖ | ✖ | ✖ |
| Ver histórico de chamadas | ✔ própria unidade | ✔ sem número do residente | ✖ | ✔ | ✔ agregado | ✔ agregado da carteira |
| Configurar `call_policy` (horário, tom, modo, provedor) | ✖ | ✖ | ✖ | ✔ | ✖ | ✔ (multi-copropiedad, sem alterar copropiedad alheia) |
| Ouvir ou baixar gravação | ✖ (gravação off, D-4) | ✖ | ✖ | ✖ | ✖ | ✖ |
| Ver número real do residente | ✔ próprio | ✖ | ✖ | ✖ | ✖ | ✖ |

Fonte: [modulo-citofonia-voip.md:31-38](../../product/modulo-citofonia-voip.md) (personas); [modulo-citofonia-voip.md:77](../../product/modulo-citofonia-voip.md) (gravação off); M12 para apertura remota ([M12-iot-mqtt.md](./M12-iot-mqtt.md), `POST /v1/access/doors/:id/unlock`, planejado).

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente | autorizar sem expor número | aceitar/recusar, modo sem áudio, número real só próprio | responder dentro da janela | histórico da própria unidade | aceitar/recusar visita | — | PQRS/SAC por chamada indevida |
| Visitante | ser anunciado | chamada via portería | identificar-se (M3) | — | — | — | via residente |
| Portería | anunciar e registrar intento | iniciar chamada, abrir após aceitação com motivo (M12) | sem ver número do residente, sem gravação (D-4) | histórico sem número | iniciar; apertura com motivo | — | via admin_ph |
| Admin_ph | política de contato do conjunto | `call_policy`, histórico | janela/tom/modo conforme política | histórico do conjunto | política | — | — |
| Consejo/administradora | fiscalização agregada | histórico agregado; administradora configura multi-copropiedad sem tocar alheia | não ouvir gravação (off) | agregado | política com admin_ph | assinatura (M60) | apontar abuso |
| Staff | — | sem acesso | — | nada | — | — | via admin_ph |
| Provedor VoIP/push | transportar chamada/notificação | — | sem gravar, sem reter número | metadados de intento | — | custo do conjunto/administradora | via admin_ph |
| Plataforma (GestiaPH) | intento registrado na timeline M3 | — | contato de saída registrado no SAC (D21) | métricas de intento | — | custo da operação | — |

## 4. Histórias e regras de negócio

- US-1: como portería, quero chamar a unidade do visitante, para que o residente autorize a entrada.
- US-2: como residente, quero receber a chamada no app ou no celular, para aceitar ou recusar sem descer.
- US-3: como residente, quero abrir a porta depois de aceitar, para não depender de descer à portería (depende de M12 e G-HW-OEM).
- US-4: como portería, quero saber se a chamada foi atendida, recusada ou fora de horário, para decidir o que fazer com o visitante (timeline de M3).
- US-5: como admin PH, quero configurar janela de contato, tom fora de janela e modo, para cumprir a política da copropiedad.
- US-6: como residente, quero ver o histórico de chamadas da minha unidade.

- RN-1: toda chamada é criada para uma unidade da copropiedade do ator. Unidade de outra copropiedad retorna 404 (sem vazar existência). Fonte: ADR-001 e G-TENANT.
- RN-2: o número do residente não aparece para portería nem staff. Discagem (Modo C) é feita pelo provedor; a resposta da API e os eventos carregam só `resident_number_masked`. Fonte: [modulo-citofonia-voip.md:53](../../product/modulo-citofonia-voip.md) (número oculto, U43, Ley 1581). Validade legal: `[PENDENTE-ASESOR]` (Q-6).
- RN-3: gravação de áudio ou vídeo é `off` por padrão. Só pode ser ligada com consentimento explícito registrado do residente e aviso à portería. Fonte: [modulo-citofonia-voip.md:77](../../product/modulo-citofonia-voip.md). Base legal e gate: `[PENDENTE-ASESOR]` e D-4.
- RN-4: fora da janela configurada em `call_policy`, a chamada não toca: vira `off_hours`, toca o tom configurado e não envia push de chamada. Janela e tom: `[PENDENTE-ASESOR]`. Fonte de desenho: [ADR-020 §7](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md), que aplica por padrão os arts. 3 e 4 da Ley 2300 à cobrança e ao lembrete de expensas; avisos de emergência saem da janela com justificativa registrada. Extensão a chamadas operativas depende de G-LEGAL-COMMS-HORARIO e D-6.
- RN-5: cada tentativa gera um `call_attempt` e transições em `call_event` (append-only). Metadados (início, fim, unidade, `staff_id`, turno) ficam retidos entre 12 e 24 meses, configurável. Prazo exato: `[PENDENTE-ASESOR]` (Q-4). Fonte: [modulo-citofonia-voip.md:76](../../product/modulo-citofonia-voip.md).
- RN-6: sem atendimento dentro do tempo de toque (`call_policy.ring_timeout_s`), a plataforma notifica por push e, se a política permitir, por canal de M6. WhatsApp exige opt-in registrado. Fonte: [ADR-020 §4 e §6](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md); [M6-comunicaciones.md](./M6-comunicaciones.md). Valor inicial do tempo de toque: proposta de engenharia, a validar no piloto contra KPI-CT-B01.
- RN-7: apertura remota só com chamada `accepted`, motivo não vazio e registro em bitácora imutável. Sem motivo: 400. Chamada não aceita: 409. Fonte: [M12-iot-mqtt.md](./M12-iot-mqtt.md) RN-3, RN-5 e RN-6 (motivo, idempotência, bitácora imutável) e M3 RN-4 (append-only).
- RN-8: Modo D não tem áudio, vídeo nem gravação. Cria `call_attempt` com `mode = 'D'` e uma notificação «autorice ingreso» com resposta do residente. Fonte: [modulo-citofonia-voip.md:47](../../product/modulo-citofonia-voip.md).
- RN-9: `call_policy`, `call_attempt` e `jurisdiction_rule` carregam `country_code`. Janela, tom, retenção, moeda e fuso vêm de dado por país. Fonte: [README de módulos, Jurisdição](./README.md#jurisdição-multi-país).
- RN-10: custo por minuto é `bigint` na unidade mínima da moeda do `country_code` (COP para `CO`). Sem `float`. Fonte: M8 RN-9 (padrão já adotado). Tarifa: D-7.
- RN-11: credenciais do provedor de voz ficam fora do repo e de logs. Fonte: [ADR-020 §11](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) (logs sem conteúdo).

## 5. Modelo de dados

Nenhuma tabela de M15 existe. `apps/api/src/db/schema.ts` tem `managementCompanies` (linha 11), `coproperties` (linha 29) e `memberships` (linha 50). As migrations existentes são `apps/api/db/migrations/0000_better_auth_core.sql` e `0001_tenant_rls.sql`. Tabelas abaixo são planejadas (proposta de engenharia). Todas com RLS por `coproperty_id` (G-TENANT), exceto `jurisdiction_rule`.

`call_policy` (planejada)

| Coluna | Tipo | Nulo | PII |
| --- | --- | --- | --- |
| id | uuid | não | não |
| coproperty_id | uuid | não | não |
| country_code | char(2) | não | não (ISO 3166-1 alpha-2; pacote de país, D-14) |
| contact_window | jsonb (`days`, `start`, `end`, `timezone`) | não | não (valores por `jurisdiction_rule`, RN-4) |
| off_hours_tone_key | text | não | não |
| primary_mode | text (`A`, `B`, `C`, `D`) | não | não |
| recording_enabled | boolean, padrão `false` | não | não (RN-3) |
| ring_timeout_s | int | não | não |
| updated_by, updated_at | text, timestamptz | não | sim (usuário) |

Chave única `(coproperty_id)`.

`call_attempt` (planejada)

| Coluna | Tipo | Nulo | PII |
| --- | --- | --- | --- |
| id | uuid | não | não |
| coproperty_id | uuid | não | não |
| country_code | char(2) | não | não |
| unit_id | uuid | não | não |
| visitor_id | uuid | sim | sim (ligado a M3) |
| staff_id | text | não | sim (porteiro) |
| shift_id | uuid | sim | não (M11) |
| mode | text (`A`, `B`, `C`, `D`) | não | não |
| status | text (`created`, `ringing`, `accepted`, `declined`, `no_answer`, `off_hours`, `failed`, `ended`) | não | não |
| resident_number_masked | text | sim | não (RN-2) |
| provider_call_ref | text | sim | não (referência opaca) |
| idempotency_key | text | sim | não |
| started_at, answered_at, ended_at | timestamptz | sim | não |
| duration_s | int | sim | não |
| created_at | timestamptz | não | não |

Índices e unicidade: `(coproperty_id, unit_id, started_at DESC)`; `(coproperty_id, idempotency_key)` único quando não nulo (T-7). Sem coluna de gravação enquanto D-4 estiver aberta.

`call_event` (planejada, append-only)

| Coluna | Tipo | Nulo | PII |
| --- | --- | --- | --- |
| id | uuid | não | não |
| coproperty_id | uuid | não | não |
| call_attempt_id | uuid | não | não |
| from_status, to_status | text | sim, não | não |
| provider_event_id | text | sim | não |
| occurred_at | timestamptz | não | não |

Unicidade: `(provider_event_id)` quando não nulo, para deduplicar webhook (T-11). Nunca UPDATE ou DELETE (RN-5).

`jurisdiction_rule` (planejada, catálogo global; sem `coproperty_id`)

| Coluna | Tipo | Nulo | PII |
| --- | --- | --- | --- |
| id | uuid | não | não |
| country_code | char(2) | não | não |
| rule_key | text (ex.: `contact_window_default`, `call_metadata_retention_months`, `recording_consent`) | não | não |
| value | jsonb | não | não |
| source_ref | text (documento de fonte) | não | não |
| status | text (`pendiente-asesor`, `vigente`) | não | não |
| reviewed_by, reviewed_at | text, timestamptz | sim | sim |

Unicidade: `(country_code, rule_key)`. Escrita só por `platform_operator`. Regra com `status = 'pendiente-asesor'` não é aplicada em produção; usa o valor mais restritivo de fonte aprovada ou bloqueia a ação (ver RN-4).

## 6. API

Nenhuma rota de M15 existe em `apps/api/src/app.ts` (ver seção 9). Rotas planejadas:

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| POST | `/v1/telephony/calls` | portería | `unit_id`, `visitor_id?`, `mode?`; header `Idempotency-Key` obrigatório | 201 `call_attempt` (`status` `ringing` ou `off_hours`) | 400 sem `Idempotency-Key`; 403 papel; 404 unidade fora do tenant (RN-1); 409 `Idempotency-Key` com corpo distinto; 422 modo não habilitado em `call_policy` |
| POST | `/v1/telephony/calls/:id/answer` | residente (própria unidade) | `action` (`accept` ou `decline`) | 200 `call_attempt` | 403 outra unidade; 409 chamada já encerrada |
| POST | `/v1/telephony/calls/:id/unlock` | residente (própria unidade) ou portería | `reason` (obrigatório) | 201 comando de apertura (M12) | 400 sem motivo (RN-7); 403; 409 chamada não aceita |
| GET | `/v1/telephony/calls` | residente (própria unidade), portería, admin PH, consejo (agregado) | `unit_id?`, `from?`, `to?` | lista paginada, sem número completo | 403 |
| GET, PUT | `/v1/telephony/policy` | admin PH | `contact_window`, `off_hours_tone_key`, `primary_mode`, `ring_timeout_s` | 200 `call_policy` | 403; 422 janela inválida ou modo sem provedor |
| POST | `/v1/webhooks/telephony/:provider` | provedor (assinatura) | evento do provedor | 200 | 403 assinatura inválida; 200 em duplicado (deduplicado por `provider_event_id`) |

Formato de erro: `{ error: { code, message_es_co } }`. Mensagens em es-CO. Todas as rotas exigem tenant (`requireTenantContext`, `apps/api/src/tenant/guard.ts:10`).

## 7. Eventos

Envelope e entrega conforme [ADR-020 §1–§2](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md): gravação na outbox (`domain_event`) na mesma transação, tipo `<contexto>.<agregado>.<fato>.v<n>`. Eventos planejados:

| Tópico | Produtor | Consumidores | Payload mínimo |
| --- | --- | --- | --- |
| `telephony.call.created.v1` | contexto `telephony` | M3 (timeline), M6 (fallback), M34 (audit), M14 (KPI-CT-B01) | `event_id`, `coproperty_id`, `country_code`, `call_attempt_id`, `unit_id`, `mode`, `status`, `occurred_at` |
| `telephony.call.answered.v1` | `telephony` | M3, M14 (KPI-CT-B02) | idem |
| `telephony.call.ended.v1` | `telephony` | M3, M34 | idem + `duration_s` |
| `telephony.call.off_hours.v1` | `telephony` | M3, M6 | idem |
| `telephony.unlock.requested.v1` | `telephony` | M12 (comando de apertura), M34 | idem + `reason` |

Consumidores são idempotentes via `processed_event(consumer, event_id)` (ADR-020 §3). Payload nunca contém número completo (ADR-020 §11).

## 8. Requisitos não funcionais

Específico da Colômbia (dado de `jurisdiction_rule` com `country_code = 'CO'`):
- Ley 1581 de 2012 (Habeas Data): número oculto, consentimento para gravação, ROPA «comunicação portería–residente» em M34. Texto e validade: `[PENDENTE-ASESOR]`.
- Ley 2300 (horário de contato): janela e tom dependem de D-6 e Q-5. Fonte de desenho: [ADR-020 §7](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) (aplicação por padrão à cobrança e ao lembrete de expensas). O [plataforma-comunicaciones-notificaciones-eventos.md](../../engineering/plataforma-comunicaciones-notificaciones-eventos.md) (linhas 140–141) diz «Aplicado no desenho», divergindo do gate `abierto` (D-6).
- Fuso `America/Bogota` e locale `es-CO` (fonte: [modulo-citofonia-voip.md](../../product/modulo-citofonia-voip.md)). Colômbia não tem horário de verão; testes de janela cobrem fronteiras no mesmo fuso.
- Moeda COP para tarifa por minuto (D-7).
- Copy de produto sem «certificada Ley 675» (G-LEGAL-MKT, C-4).

Reaproveitável em outro país: modos A/B/C/D; estrutura de `call_policy`; `call_event` append-only; outbox e envelope (ADR-020); RLS; adaptador de voz por capacidade. O provedor de voz entra como adaptador, nunca como ramo de código por país. Integração de provedor de voz e tarifa devem seguir [multi-pais-nucleo-y-adaptadores.md](../../architecture/multi-pais-nucleo-y-adaptadores.md) §5; a capacidade `TelephonyProvider` ainda não está no catálogo (D-9). Não há integração de pagamento neste módulo; o custo por minuto segue a regra de M9/M8 para valores monetários.

Outros requisitos:
- Retenção de metadados: 12–24 meses configurável por copropiedad, dentro do limite de `jurisdiction_rule` (`[PENDENTE-ASESOR]`, Q-4). **Política única (#392):** o intervalo 12–24 meses é proposta deste módulo, não prazo legal; vale [retencao-politica-unica.md](../../seguranca/retencao-politica-unica.md) (sem linha/período em `retention_policy`, não purga) até o parecer `[PENDENTE-ASESOR]`.
- Gravação: `off` por padrão; se ligada, retenção `[PENDENTE-ASESOR]`.
- Auditoria: toda transição em `call_event`; eventos em M34 (P3).
- Latência: KPI-CT-B01 (contestação < 60 s) é meta de produto, não SLA. Medição: `[NÃO VERIFICADO]` (sem baseline no repo).
- Disponibilidade do canal de voz: sem SLA aprovado (Q-8).
- Idempotência: `Idempotency-Key` em criação de chamada, pois cada chamada tem custo (D-10).
- Sem limite de taxa público: M15 não expõe API pública.

## 9. Estado real no repo (evidência)

- Papéis: `apps/api/src/auth/roles.ts:16` (`porteria`), `:17` (`staff`), `:18` (`residente`).
- Única rota relacionada: `GET /v1/porteria/visitors` (`apps/api/src/app.ts:147-149`) → `handleListVisitors` (`apps/api/src/modules/operations/handlers.ts:369-379`), que lê `listVisitors` (`apps/api/src/modules/domain/dev-fixtures.ts`). **Fixture**: dados em memória, não produto. Nenhuma rota de chamada em `app.ts`.
- Tela de portería: `apps/web/src/features/porteria/pages/PorteriaPage.tsx:16-27` lista visitantes, encomendas e incidentes. Não tem discador nem ação de chamada (`grep` por `call`, `llamar`, `citofon` em `apps/web/src` sem coincidência de chamada).
- Schema: `apps/api/src/db/schema.ts` (`managementCompanies`, `coproperties`, `memberships`); sem tabela de chamada.
- Migrations: `apps/api/db/migrations/0000_better_auth_core.sql`, `0001_tenant_rls.sql`; nenhuma de voz.
- Push: `apps/api/src/integrations/agents/agent-card.ts:33` declara `push_notifications: false`. Não há FCM nem APNs no código.
- Busca por `citofon|voip|intercom|webrtc|fcm|apns` em `apps/` e `packages/contracts/src`: encontra a página intercom (`apps/web/src/features/intercom/routes.ts`) e as rotas LiveKit (`apps/api/src/app.ts`, `apps/api/src/livekit/`); não encontra tabela de chamada em `apps/api/src/db/schema.ts` nem FCM/APNs.
- Documentação de tela (`wireframes-texto-j17-j18-citofonia-documentos.md`, J17): texto, não implementação.

Estado: `parcial` (índice único, `docs/modulos/README.md`).

## 10. Testes

Planejados. Cada teste deve falhar com um defeito plausível de consumidor.

- T-1 (RN-8, US-1): modo D cria `call_attempt` e notificação sem campo de áudio ou gravação preenchido.
- T-2 (RN-3): `recording_enabled` ligado sem consentimento registrado retorna 422; default é `false`.
- T-3 (RN-1, G-TENANT): portería da copropiedad A não cria chamada para unidade da copropiedad B (404); consulta direta no banco com contexto A não retorna linhas de B.
- T-4 (RN-4): chamada fora de janela cria `off_hours`, não gera evento `ringing` nem push de chamada; teste nas fronteiras de início e fim da janela, em `America/Bogota`, lendo a janela de `jurisdiction_rule`, não de constante.
- T-5 (RN-2): respostas de `GET /v1/telephony/calls` para portería e eventos `telephony.call.*` não contêm número completo do residente.
- T-6 (RN-7): apertura sem motivo retorna 400 e não cria linha; apertura de chamada não aceita retorna 409.
- T-7 (API): criação sem `Idempotency-Key` retorna 400; mesma chave e mesmo corpo retornam a mesma chamada sem cobrança dupla; mesma chave com corpo distinto retorna 409.
- T-8 (RN-5): `call_event` não aceita UPDATE nem DELETE; metadados não são purgados antes de `call_metadata_retention_months` (valor de `jurisdiction_rule`).
- T-9 (ADR-020 §3): evento `telephony.call.created.v1` entregue duas vezes não duplica a entrada na timeline de M3 (`processed_event`).
- T-10 (RN-9): `country_code` ausente ou inválido é rejeitado; alterar a janela em `jurisdiction_rule` muda o comportamento sem alterar código.
- T-11 (webhook): assinatura inválida retorna 403; `provider_event_id` duplicado não gera segunda transição.
- T-12 (RN-11): logs de chamada não contêm número, credencial nem corpo de evento do provedor.

## 11. Debate e decisões

Debate simulado com a equipe completa (CEO, CTO, SD, SA, DP, CPO, CFO, COO, CMO, CHRO, CCO, CCS, CSO, Legal, Crítico). Não é decisão do CEO. Não há debate específico de citofonía em `docs/programa/debates/`; a simulação parte de: [debate-cmo.md](../../archive/2026-12/programa/debates/debate-cmo.md) (SIPHO e cluster «citofonía virtual conjunto residencial»); [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) (R5, linhas 272–274: «citofonía = M15 debate separado», gate de imagem); [debate-critic.md](../../archive/2026-12/programa/debates/debate-critic.md) (linha 392: «citofonía build vs partner (ola 4)… pendiente CEO»); [debate-coo.md](../../archive/2026-12/programa/debates/debate-coo.md) (renumeração de patrimônio para M15); [debate-legal.md](../../archive/2026-12/programa/debates/debate-legal.md) (gravação e consentimento); e [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md).

| Papel | Posição | Objeção / condição |
| --- | --- | --- |
| CEO | Decide modo primário, build vs partner e ID M15. Não decide neste debate. | D-1, D-2, D-3 pendentes |
| CTO | Provedor de voz atrás de adaptador; WebRTC só depois de G-COMMS-PLATFORM; webhook assinado; chaves fora do repo. | Sem código antes de G-TENANT; ADR de voz (Q-10) |
| SD | Contexto `telephony` separado de `communications` e de `access`. `call_attempt` é agregado próprio; M3 só lê eventos. | Não duplicar estado de visita em M15 |
| SA | Portería chama pela API; provedor responde por webhook; escrita só pelo serviço de `telephony`. | `Idempotency-Key` em criação (D-10) |
| DP | Strategy por modo e política por país (`call_policy` + `jurisdiction_rule`), sem ramo `if (country === 'CO')`. | Janela e tom como dado, não constante |
| CPO | Portería precisa de resposta rápida e fallback claro; Modo D é a primeira entrega de produto (D-2). Copy es-CO aprovado antes. | Paridade SIPHO pede Modo C; decisão em D-2 |
| CFO | Custo por minuto em COP sem tarifa aprovada; cobrança ao PH precisa de modelo; `bigint` na unidade mínima. | D-7, Q-7; sem preço público |
| COO | Portería opera por turno; caller ID é `staff_id` + turno; 24/7 exige SLA e fallback manual se o canal cair. | Q-8 (SLA de voz), G-OPS |
| CMO | Sem «citofonía certificada Ley 675»; comparação com SIPHO só com fonte; número oculto como promessa só após asesor. | G-LEGAL-MKT; C-4 |
| CHRO | Impacto pequeno: `staff_id` e turno são dados de colaborador. Uso para avaliação de desempenho fica fora de escopo. | Acesso à bitácora por papel |
| CCO | Chamada para cobrança fica fora (M8). Modo C como oferta comercial só depois de tarifa aprovada; configuração por copropiedad para empresa administradora. | D-7 |
| CCS | Residente pode abrir ticket (M33) se a chamada não foi atendida, ligado ao `call_attempt`; ticket não altera chamada. | Sem canal de voz no SAC na v1 |
| CSO | Número oculto (U43), gravação off, retenção 12–24 meses e credenciais do provedor fora do repo. Webhook sem assinatura é rejeitado. | C-1, C-2, Q-3, Q-4, Q-6 |
| Legal | Sem parecer. Extensão de Ley 2300, base legal de gravação, número oculto e retenção ficam `[PENDENTE-ASESOR]`. | D-4, D-6; Q-3 a Q-6 |
| Crítico | Aprovado com bloqueios: G-MOBILE-STORE, G-HW-OEM, G-DPA-REC sem registro, G-LEGAL-COMMS-HORARIO. Conflito de ID M15 é bloqueio documental. | C-1 a C-5 |

Decisões (D-n):

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | ID M15 = citofonía (catálogo, linha 52; D-O3 §5). Patrimônio (catálogo :267; `modulo-patrimonio-activos.md` `module_id: M15`) perde o ID; canônico M23 ([catálogo](../../archive/2026-12/programa/catalogo-modulos.md) l.60); novo ID livre por LotFontes. | catálogo l.52, l.60; CEO Ola 4 (`catalogo-modulos.md:226`) | resolvido |
| D-2 | Modo primário para GA: Modo C (PSTN, paridade SIPHO, GAP-SIPHO-03 «cerrado doc», [auditoria-sipho…](../../product/auditoria-sipho-sitio-completo-vs-gestiaph.md)) vs «partner first» com A/B ([modulo-citofonia-voip.md:19](../../product/modulo-citofonia-voip.md)). | conflito entre fontes | `aceita` (decidida pelo coordenador, por delegação do dono, 2026-12-10): partner first; Modo C (PSTN) como plano de contingência |
| D-3 | Build vs partner (ola 4), com shortlist de provedores. | [modulo-citofonia-voip.md:19](../../product/modulo-citofonia-voip.md); [debate-critic.md:392](../../archive/2026-12/programa/debates/debate-critic.md) | `aceita` (decidida pelo coordenador, por delegação do dono, 2026-12-10): partner, com shortlist de provedores a levantar |
| D-4 | Registrar G-DPA-REC na tabela de gates e definir base legal e consentimento para gravação de áudio e vídeo. | [modulo-citofonia-voip.md:77](../../product/modulo-citofonia-voip.md); gate ausente em `critico-consolidado.md` | `pendente asesor` (base legal) e `pendente CEO` (registro do gate) |
| D-5 | Gravação `off` por padrão. | [modulo-citofonia-voip.md:77](../../product/modulo-citofonia-voip.md) | `aceita` (produto, draft) |
| D-6 | Janela e tom fora de horário para chamadas operativas: extensão da Ley 2300 além de cobrança e exceção de portería. Conflito entre fontes: `plataforma-comunicaciones-notificaciones-eventos.md:140–141` («Aplicado no desenho») vs G-LEGAL-COMMS-HORARIO `abierto`. | [ADR-020 §7](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md); `critico-consolidado.md:77` | `pendente asesor` [PENDENTE-ASESOR] Q-5 (D-O3 §6: mais restritivo; sem parecer) |
| D-7 | Provedor CPaaS e tarifa por minuto em COP; modelo de cobrança ao PH. Sem tarifa aprovada. | [modulo-citofonia-voip.md:46](../../product/modulo-citofonia-voip.md); G-PAY | `pendente CEO` (CFO e CCO) |
| D-8 | Numeração do ADR de voz: `ADR-008-voip-citofonia` (previsto em [modulo-citofonia-voip.md:91](../../product/modulo-citofonia-voip.md)) vs `ADR-008-ia-assistants.md` existente. Esta spec não cria ADR. | conflito entre fontes | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): o ADR de voz usa o próximo número livre; ADR-008 fica para IA: evita colisão com ADR-008 existente |
| D-9 | Acrescentar `TelephonyProvider` ao catálogo de adaptadores por capacidade. | [multi-pais-nucleo-y-adaptadores.md §5](../../architecture/multi-pais-nucleo-y-adaptadores.md) (sem voz); D-J1 pendente | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): TelephonyProvider entra no catálogo de adaptadores por capacidade: coerente com a arquitetura multi-país |
| D-10 | `Idempotency-Key` obrigatório na criação de chamada (cada chamada tem custo). | Padrão de [M8 D-5](./M8-cartera.md) | `aceita` (engenharia) |
| D-11 | Número real do residente nunca exibido a portería ou staff. | [modulo-citofonia-voip.md:53](../../product/modulo-citofonia-voip.md); validade em Q-6 | `aceita` (produto) |
| D-12 | Estado de ADR-020: `proposed` (frontmatter) = `propuesto` (gate). Equivalentes; sem efeito de aceite. | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md); [critico-consolidado.md:75](../../archive/2026-12/programa/critico-consolidado.md) | resolvido |
| D-13 | Estados internos divergentes em `critico-consolidado.md` (G-HW-OEM, G-PAY, G-LEGAL-MKT, G-DPA-BIO). Usado o estado mais restritivo (`abierto`, D-O3 §3). | `critico-consolidado.md` (seção 2) | resolvido |
| D-14 | Guarda de país fora de `CO`: `jurisdiction_rule` e adaptador por país; recusa na aplicação quando o pacote não existe. | [multi-pais](../../architecture/multi-pais-nucleo-y-adaptadores.md) (D-J3) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): guarda de país na aplicação; recusa quando não existe pacote de jurisdição: regra multi-país do README |
| D-15 | PBX completa do conjunto fora do módulo. | Seção 14 desta spec; [modulo-citofonia-voip.md](../../product/modulo-citofonia-voip.md) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): PBX completa do conjunto fica fora do M15: fora do escopo do módulo |
| D-16 | Reposição de linha fixa PSTN do conjunto fora do módulo. | Seção 14 desta spec | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): reposição de linha fixa PSTN fica fora do M15: fora do escopo do módulo |
| D-17 | Gravação em massa sem consentimento fora do módulo (complementa D-5 e D-4). | Seção 14 desta spec; [modulo-citofonia-voip.md:77](../../product/modulo-citofonia-voip.md) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): gravação em massa sem consentimento fica fora do módulo: proteção de dados por padrão |
| D-18 | Citofonía a provedores externos sem política de jurisdição fora do módulo. | Seção 14 desta spec; D-6 | `pendente CEO` |
| D-19 | IA de voz substituta de humano fora do módulo (M19 opcional, G-IA). | Seção 14 desta spec; [M19](./M19-ia-canales.md) D-12 | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): IA de voz substituta de humano fica fora do M15 (M19 opcional, G-IA): fronteira já definida |
| D-20 | Controle físico de acesso (M12) e cobrança/honorários (M8) pertencem a outros módulos. | Seção 14 desta spec; [M12](./M12-iot-mqtt.md); [M8](./M8-cartera.md) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): controle físico (M12) e cobrança (M8) pertencem a outros módulos: fronteira já definida |

Objeções do Crítico (C-n):
- C-1: gravação sem gate registrado e sem base legal. Nenhuma gravação em nenhum modo. Bloqueio de produção.
- C-2: se o número do residente aparecer para portería, a promessa de número oculto (U43) e a RN-2 caem. Bloqueio.
- C-3: chamada fora de janela sem parecer de horário é contato possivelmente indevido. Fora de janela só com D-6 fechada.
- C-4: copy «citofonía certificada Ley 675» é claim normativo sem dictamen (G-LEGAL-MKT).
- C-5: KPI-CT-B01 não tem baseline medido no repo. Não usar como promessa comercial antes de piloto.

## 12. Perguntas abertas

| # | Pergunta exata | Dono |
| --- | --- | --- |
| Q-1 | M15 é citofonía (catálogo principal e CEO Ola 4) ou patrimônio (operação extendida)? (D-1) | CEO |
| Q-2 | Qual é o modo primário para GA: Modo C (PSTN) ou partner com App (A/B)? (D-2) | CEO |
| Q-3 | Qual base legal, consentimento e aviso exige a gravação de áudio ou vídeo em citofonía, e qual é o gate formal (G-DPA-REC)? (D-4) | asesor legal + CSO |
| Q-4 | Qual é o prazo de retenção de metadados de chamadas (12, 18 ou 24 meses) e qual base o sustenta? | asesor legal |
| Q-5 | Os arts. 3 e 4 da Ley 2300 se aplicam a chamadas operativas da portería e à exceção de crise, ou só à cobrança e às expensas? (D-6) | asesor legal |
| Q-6 | O número do residente deve ser ocultado por obrigação legal (Ley 1581) ou por política de produto? (RN-2, C-2) | asesor legal + CSO |
| Q-7 | Qual é a tarifa por minuto do CPaaS em COP e como ela é faturada ao PH? (D-7) | CFO + CCO |
| Q-8 | Qual disponibilidade e tempo de resposta se prometem no canal de voz 24/7? | CEO + operação (G-OPS) |
| Q-9 | A notificação de visitante é categoria `operativa` ou `comercial` no ADR-020 §6? | asesor legal + CTO |
| Q-10 | Qual provedor de voz é usado no piloto e em qual ADR ele é registrado? (D-8) | CTO |

## 13. Riscos e dependências

1. Gravação sem base legal ou gate (C-1, D-4): bloqueia qualquer gravação e expõe PII.
2. Modo A depende de G-MOBILE-STORE aberto e de binários de loja; Modo B depende de G-HW-OEM e de um OEM certificado.
3. Modo C (paridade SIPHO) tem custo por minuto sem tarifa aprovada (D-7) e exige provedor CPaaS.
4. Horário e tom fora de janela sem dictamen (D-6, G-LEGAL-COMMS-HORARIO).
5. Conflito de ID M15 com patrimônio (D-1) pode duplicar rotas, backlog e épicas.

## 14. Fora do sistema

- PBX completa do conjunto (D-15; dono CEO; `pendente CEO`).
- Reposição de linha fixa PSTN (D-16; dono CEO; `pendente CEO`).
- Gravação em massa sem consentimento (D-17; dono CEO; `pendente CEO`).
- Citofonía a provedores externos sem política (D-18; dono CEO; `pendente CEO`).
- IA de voz substituta de humano, M19 (D-19; dono CEO; `pendente CEO`).
- Controle físico de acesso, M12, e cobrança/honorários, M8 (D-20; dono CEO; `pendente CEO`).
- ADR de voz e numeração (D-8; Q-10; dono CEO; `pendente CEO`).

## 15. Backlog (IDs `<ID>-<n>`)

- M15-1: Modo D (notificação sem áudio) e timeline em M3. Épica E6 ext. Depende de D-1, D-11, G-COMMS-PLATFORM (ADR-020) e de M3 persistir visitas (hoje `fixture`, M3 bloqueado por G-TENANT).
- M15-2: `call_policy` e `jurisdiction_rule` com janela e tom por `country_code`. Épica E6 ext. Depende de D-6 e Q-5.
- M15-3: adaptador `TelephonyProvider` (Modo C) com `call_attempt`, webhook assinado e custo em COP. Épica E6 ext. Depende de D-2, D-7, D-9, G-OPS.
- M15-4: Modo A (WebRTC e push VoIP na App Residente). Épica E6 ext. Depende de G-MOBILE-STORE e G-COMMS-PLATFORM.
- M15-5: apertura remota após aceitação (M12-6). Épica E6 ext. Depende de G-HW-OEM, G-OPS e M34 (bitácora).
- M15-6: registrar G-DPA-REC e base legal antes de habilitar gravação. Dependência de D-4, Q-3 e C-1.
- M15-7: Modo B (videportero partner com webhook). Épica E6 ext. Depende de G-HW-OEM, G-DPA-BIO e D-3.

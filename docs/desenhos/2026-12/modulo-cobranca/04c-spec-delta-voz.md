# GestiaPH — M8 Cobranza integral · 04c · Spec delta executável: agente conversacional com voz (TTS), WhatsApp (Baileys) e email

**Ordem:** Julio, 2026-12-12 — módulo de cobrança deve usar agentes com TTS
conversando com devedores via WhatsApp (Baileys, não oficial; nota de voz e
texto) e email conversacional. Só pagamentos do condomínio no app (**D20**).
Agente se identifica, nunca ameaça.
**Frente:** spec delta executável + integração. **Assinatura:** Architect **C** +
Database **C** + Design Patterns **C** (coordenação central Lume, hierarquia
circular). Desenho/documentação pronto para desenvolvimento — não é
implementação nem parecer jurídico.
**Base (referenciada, não repetida):**
`gestiaph-modulo-cobranca-relatorio.md`,
`03-enquadramento-integracao-spec.md` (51 tabelas +
5 estendidas, 66 contratos, 80 rotas, invariantes 1–10, gate G-MOR),
`02-jornada-agente-humano.md` (E0–E8, cadência, 21 templates + lint),
`gestiaph-autonomia-agente-relatorio.md` (faixas A/B/C/C⊘/D, policy engine
determinístico, hash-chain, sombra S0–S3, kill-switches).
**Idiomas:** pt-BR interno · es-CO usuário · inglês no código.

---

## 0. Decisão de enquadramento (delta, não módulo novo)

1. **Sem ID novo, sem ledger novo.** O agente conversacional é o subdomínio
   `cobranza/conversacional` do **M8 · Cobranza integral**, ao lado de
   `regua-ley2300` e `score-interno`. Código:
   `apps/api/src/modules/cobranza/conversacional/`; contratos em
   `packages/contracts/src/cobranza-conversacional.ts`; eventos
   `cobranza.conversation.*` pelo outbox (M73).
2. **Fronteiras duras:** M8 decide *se pode contactar, o que pode dizer e qual
   saída pode oferecer* (régua, política, alçadas); **M74 entrega** (transporte
   WhatsApp Baileys/email/push/in-app, fila, recibos); **autonomia** autoriza
   cada ação do agente (policy engine, faixa, sombra, kill-switch). O LLM
   nunca decide a própria permissão, nunca acessa o ledger direto: lê por
   ferramentas allowlist somente-leitura e escreve só via comandos do M8
   validados (promessa proposta, disputa aberta, preferência registrada).
3. **Modalidades v1:** (a) WhatsApp texto; (b) WhatsApp **nota de voz
   assíncrona** gerada por TTS (áudio `ogg/opus`, não ligação); (c) **email
   conversacional** (thread com respostas do agente). **Fora da v1, nomeado:**
   ligação telefônica/VoIP em tempo real, videochamada, clonagem de voz de
   pessoa real, identificação por voz (voiceprint), grupo/broadcast de
   WhatsApp, contato com referência/vizinho/familiar/empregador. "Sessão de
   voz" nesta spec = janela limitada de turnos de nota de voz/texto (§2.7),
   não chamada síncrona.
4. **O agente se identifica sempre** (§5.1) e **nunca ameaça** (§5.2): as duas
   coisas são trava de banco + validador pré-envio + teste, não instrução de
   prompt.
5. **D20 intacto:** conversa só oferece pagamento devido ao condomínio
   (cuota, fondo, extraordinaria, parcela de acordo, juros no teto) pelo link
   autenticado/intent do M9. Nenhum turno gera link, chave, conta ou instrução
   para pagar terceiro, advogado, administradora ou pessoa física.

---

## 1. Matriz de partes

Regra de arbitragem herdada: transferência **visível em agregado, privada em
nominal, decidida por humano com fundamento**. Cada linha vira
permissão/tela/teste T-PARTE-VOZ (§10).

| Parte | Interesses / direitos | Deveres | Vê | Decide | Paga / recebe | Contesta |
|---|---|---|---|---|---|---|
| **Devedor** (proprietário/copropietário; inquilino só no recorte do período) | Ser cobrado sem humilhação/ameaça; saber quem fala (agente, não humano); escolher canal/modalidade; silêncio sem consequência; contestar e pausar | Manter canal autorizado atualizado se quiser contato digital | Própria conversa, transcrições, áudios, consentimentos, saldo só no app/link autenticado | Consentir/revogar por canal e modalidade; pagar, prometer, pedir acordo, contestar, pedir humano, sair | Cuota + mora no teto, só ao condomínio (D20) | Linha, juros, imputação, tom do agente, gravação/transcrição, contato fora de horário — pausa o controvertido |
| **Residente em dia** | Não financiar invisível a mora alheia; não receber cobrança indevida; privacidade dos vizinhos | — | Própria conta + agregado do conjunto (sem nomes, sem conversas alheias) | Pronto pago, canais próprios, assembleia | Cuota em dia | Própria conta; política em assembleia. **0 acesso** a conversa/áudio de terceiro |
| **Consejo / governo** | Recaudo, custo do agente, risco reputacional/legal agregado | Aprovar política de canal/voz e experimentação; não pedir nomes | Agregado: episódios, conversão, opt-out, reclamação, custo TTS/STT, incidentes — schema sem campo nominal | Política (canais, voz sintética aprovada, retenção), alçadas altas | — (aprova orçamento do serviço) | — (fiscaliza em agregado) |
| **Administrador** (pessoa, condomínio) | Fila tratável, evidência Ley 2300, não responder pelo que o agente disse sem trilha | Supervisionar, assumir handoff no SLA, aprovar fora de alçada | Conversas do próprio conjunto, transcrição/áudio com audit nominal | Takeover, acordo na alçada, contestação, hardship, pausar agente do conjunto | Assina título/paz y salvo (fora da conversa) | Decisão do agente (reverte com registro) |
| **Administradora** (L1, multi-conjunto) | Escala sem ban do número, qualidade, custo por recaudo | Ser dona do número WhatsApp (D6), parear sessão, responder pela régua perante o conjunto | Semáforo multi-conjunto + drill-down auditado; saúde das sessões Baileys | Ritmo/teto por número (só apertar), kill-switch por tenant/canal, troca de voz aprovada | Honorário de gestão; custo TTS/STT/LLM declarado, nunca rebate oculto | Ban/bloqueio do provedor (recurso humano, nunca rotação evasiva) |
| **Plataforma GestiaPH** | Operação segura, autonomia graduada, sem passivo de cobrança abusiva | Policy engine, lint anti-ameaça, sombra S0–S3, kill-switch global, eval es-CO | Operação agregada e metadados; **sem conteúdo nominal** por padrão (break-glass auditado) | Gates, piso de política (tenant só aperta), promoção/rebaixamento de autonomia | Assinatura/attach declarado | — |
| **Provedor TTS/STT** (e LLM) | Ser pago, limites de uso claros | Subencargado Ley 1581: só processar o turno, não treinar com dado do tenant, não reter além do contrato, região/subprocessadores declarados | Só o texto/áudio do turno pseudonimizado (sem nome, sem saldo, sem documento) | Nada sobre a dívida | Recebe por caractere/minuto conforme contrato | — (incidente notificado à plataforma) |
| **Autoridade** (SIC, juiz, DIAN no seu âmbito) | Fiscalizar Ley 2300/1581/675, devido processo | — | Evidência exportável: consentimento, janela, template/script, turnos, hash-chain | Sanção, ordem, interpretação | — | — |

**Tensões nomeadas e arbitragem:** (i) devedor quer silêncio × caixa do
conjunto quer contato → cadência mais restritiva que a lei + opt-out imediato
sem perder saídas; (ii) administradora quer escala × risco de ban Baileys →
ritmo anti-ban é teto de produto, não meta (§8); (iii) voz aumenta
compreensão × voz é dado sensível na prática → sem consentimento específico
não há nota de voz nem transcrição de áudio recebido (§4); (iv) supervisão
quer ler tudo × privacidade → amostragem estratificada + leitura nominal
auditada, plataforma só agregado; (v) provedor TTS/STT quer reter/melhorar
modelo × Ley 1581 → proibição contratual de treino/retenção, pseudonimização
antes da chamada.

---

## 2. Delta de tabelas — 17 novas + 6 estendidas, RLS regra C

### 2.0 Convenções (todas as tabelas do delta)

- `id uuid PK`, `coproperty_id uuid NOT NULL` FK→`coproperties`,
  `country_code char(2) NOT NULL DEFAULT 'CO'`, `UNIQUE(id, coproperty_id)`
  para FK composta `(ref_id, coproperty_id)` — cross-tenant impossível por FK,
  não só por policy. Exceções nomeadas em §2.13–2.14 (sessão Baileys e config
  de provedor são da administradora/plataforma, sem dado de residente).
- **ENABLE + FORCE RLS**, policy única
  `"<tabela>_tenant_isolation" FOR ALL TO gestiaph_app USING/WITH CHECK
  (coproperty_id = nullif(current_setting('app.coproperty_id',true),'')::uuid)`.
  Gate B0.3 reprova qualquer `TO public` novo (regra C, decisão #634).
- Grant mínimo: tabelas append-only (turnos, consentimentos-evento,
  transcrições, supervisão, kill-switch) `SELECT, INSERT` para
  `gestiaph_app`, sem `UPDATE/DELETE`; correção só por lançamento
  compensatório/redação registrada (§4.4).
- Dinheiro nunca mora na conversa: turno referencia `case_id/unit_id`, saldo é
  derivado do ledger M8 no clique do link. Áudio mora em object storage
  cifrado; banco guarda só `storage_ref` + `sha256` + metadados.
- Timestamps `timestamptz` UTC; janela legal avaliada em `America/Bogota`
  contra `jurisdiction_holiday` (existente). IDs de mensagem externa
  (`m74_message_ref`, `provider_message_id`) são referência, nunca chave.

### 2.1 `collection_conversation` — episódio conversacional (novo)

Um episódio = uma sequência limitada de turnos com uma pessoa sobre um caso,
num canal. É a unidade que conta para a cadência Ley 2300 (§4.2).

| Campo | Tipo / regra |
|---|---|
| `case_id, unit_id, party_user_id` | FK composta; `party_kind (owner\|co_owner\|tenant\|guarantor)` — destinatário com título, nunca terceiro |
| `channel` | `whatsapp \| email \| in_app` (push/SMS não são conversacionais) |
| `initiated_by` | `agent \| resident \| human` |
| `stage_at_open` | `E0..E8` snapshot; estágio continua derivado do ledger |
| `status` | `open \| waiting_resident \| waiting_human \| handed_off \| closed \| expired \| blocked` |
| `opened_at, last_turn_at, expires_at` | expiração padrão 72h sem resposta do residente; reabrir = episódio novo e conta cadência |
| `agent_identity_ref` | nome/voz sintética apresentada (§5.1); imutável no episódio |
| `autonomy_band, shadow_phase` | snapshot A/B/C e S0–S3 no ato (autonomia) |
| `close_reason` | `paid \| promise \| agreement \| dispute \| hardship \| opt_out \| human \| timeout \| blocked_window \| kill_switch` |
| `contact_log_id` | FK ao `collection_contact_log` do toque que abriu o episódio (evidência Ley 2300) |

Índices: `(coproperty_id, case_id, opened_at desc)`,
`(coproperty_id, party_user_id, channel, status)`. Unique parcial: no máximo
**1 episódio `open/waiting_*` por (unidade, pessoa, canal)**.

### 2.2 `collection_conversation_turn` — turno append-only (novo)

| Campo | Tipo / regra |
|---|---|
| `conversation_id` | FK composta |
| `seq` | `int`, unique `(conversation_id, seq)`, monotônico sem buraco (ordenação da fila §7) |
| `direction` | `outbound_agent \| outbound_human \| inbound_resident \| system` |
| `modality` | `text \| voice_note \| email` |
| `body_text` | texto enviado/recebido; para voz de saída, o **roteiro exato** falado; `NULL` só em áudio de entrada ainda não transcrito |
| `script_version_id` | FK ao template/script aprovado usado (§2.15); obrigatório em `outbound_agent` |
| `intent` | enum fechado (§5.3) detectado/emitido; `unknown` força fallback/handoff |
| `slots jsonb` | slots validados (ex.: data de promessa) — sem PII livre além do necessário |
| `contains_amount` | `bool` calculado; CHECK §4.3 |
| `identity_disclosed` | `bool`; primeiro turno `outbound_agent` do episódio exige `true` (trigger §4.5) |
| `lint_status, lint_rule_hits jsonb` | `pass \| blocked \| fallback_template`; turno bloqueado grava evidência, nunca envia |
| `policy_decision_ref` | FK/`agent_decision` da autonomia (allow/require_approval/shadow_only/deny + reason_codes) |
| `m74_message_ref, provider_message_id` | referência de entrega M74/Baileys/email |
| `status` | `draft \| queued \| held_window \| sent \| delivered \| read \| failed \| blocked \| received` |
| `scheduled_at, sent_at` | `sent_at` real revalidado na entrega (§7); trigger de janela sobre `sent` |
| `prev_hash, record_hash` | hash-chain por tenant (autonomia §1.2) |

### 2.3 `collection_voice_artifact` — áudio de entrada/saída (novo)

`turn_id` FK unique · `direction (inbound|outbound)` · `storage_ref` (object
storage cifrado, URL assinada ≤5 min só na tela de supervisão) · `sha256` ·
`mime (audio/ogg; codecs=opus | audio/mpeg | audio/wav)` · `duration_ms`
CHECK saída `≤ 60_000`, entrada `≤ 300_000` · `size_bytes` CHECK saída
`≤ 1_048_576` · `sample_rate_hz` (saída 16k mono) · `tts_provider_ref,
tts_voice_ref, tts_model_version` (saída) · `consent_id` FK obrigatória
(§4.1) · `retention_until, legal_hold bool, deleted_at, delete_reason`.
**Sem coluna de voiceprint/embedding de voz** — lint de schema reprova
`voiceprint|speaker_embedding|biometric` no módulo.

### 2.4 `collection_transcription` — transcrição STT (novo)

`voice_artifact_id` FK · `provider_ref, model_version, language='es-CO'` ·
`text` · `confidence numeric(4,3)` · `word_timestamps jsonb` (opcional) ·
`pii_redactions jsonb` (categorias, não valores) · `status
(pending|done|low_confidence|failed|refused_no_consent)` · `created_at`.
Append-only; reprocessar gera linha nova, a vigente é a última `done`.
Confiança `< 0,70` (limiar de política versionada) ⇒ agente pede repetição em
texto ou handoff, nunca adivinha valor/data.

### 2.5 `collection_consent` + `collection_consent_event` — consentimento granular (novos, 2)

Consentimento conversacional é **mais fino** que a autorização de canal
existente (`collection_contact_authorization`): canal ≠ modalidade ≠ gravação.

`collection_consent`: `unit_id, party_user_id, party_kind` ·
`scope` enum fechado: `agent_conversation_whatsapp`,
`voice_note_outbound`, `voice_note_inbound_transcription`,
`agent_conversation_email`, `tts_stt_subprocessor`, `conversation_retention_extended`
· `status (granted|revoked|expired)` · `granted_at, grant_channel
(in_app|whatsapp|email|paper_recorded_by_admin)`, `grant_evidence_ref`
(turno/assinatura/ata) · `notice_version` (versão do aviso es-CO aceito) ·
`revoked_at, revoke_source` · unique parcial 1 `granted` por
(unidade, pessoa, scope).
`collection_consent_event`: append-only, cada grant/revoke/expire com ator,
evidência e hash. Revogar é sempre mais fácil que conceder: palavra-chave
(`SALIR`, `NO VOZ`, `HUMANO`) e botão no app/email têm o mesmo efeito imediato.

### 2.6 `collection_channel_preference` — preferência do residente (novo)

`unit_id, party_user_id` · `preferred_channel (whatsapp|email|in_app)` ·
`preferred_modality (text|voice_note|either)` · `quiet_hours_local` (faixa
dentro da janela legal — só aperta, nunca alarga; CHECK contra teto Ley 2300)
· `language='es-CO'`, `accessibility_needs` enum fechado
(`none|text_only|voice_only|large_text_in_app`) — necessidade declarada pela
pessoa, nunca inferida · `updated_by (resident|admin_with_evidence)`,
`updated_at`. Unique `(coproperty_id, unit_id, party_user_id)`.
Preferência nunca cria consentimento: sem consentimento do scope, preferência
é ignorada e a tela mostra o porquê.

### 2.7 `collection_voice_session` — sessão de voz limitada (novo)

Janela de turnos de voz dentro de um episódio WhatsApp (não é ligação).

`conversation_id` FK · `started_at, ended_at` · `status
(active|ended|handed_off|expired|killed)` · `agent_turns_count` CHECK `≤ 6` ·
`resident_turns_count` · `total_agent_audio_ms` CHECK `≤ 360_000` (6 min) ·
`end_reason (resolved|turn_limit|resident_request|human|window_closed|kill_switch|low_confidence)`.
Limites são política versionada com teto duro no CHECK: sessão nova no mesmo
dia para a mesma unidade conta como episódio novo na cadência.

### 2.8 `collection_handoff` — passagem para humano (novo)

`conversation_id, case_id` · `reason` enum fechado: `resident_request`,
`dispute`, `hardship`, `legal`, `vulnerability_signal`, `anger_or_distress`,
`low_stt_confidence`, `repeated_misunderstanding`, `amount_disagreement`,
`out_of_alzada`, `injection_suspected`, `provider_incident` ·
`priority (normal|high|urgent)` · `assigned_user_id` · `sla_due_at` (política:
urgente 2h úteis, high 8h úteis, normal 24h úteis) · `status
(queued|taken|resolved|returned_to_agent)` · `summary_es_co` (resumo gerado,
marcado como gerado) · `taken_at, resolved_at, resolution_code`.
Enquanto `queued/taken`, agente fica **mudo** no episódio (trigger §4.6);
retorno ao agente exige ato humano registrado.

### 2.9 `collection_supervision_review` — supervisão e amostragem (novo)

`conversation_id` e/ou `turn_id` · `reviewer_user_id` (≠ aprovador ≠ quem fez
takeover, quando aplicável) · `sample_kind (random_stratified|flagged|contested_100|incident)` ·
`verdict (ok|tone_issue|identity_issue|amount_leak|threat_or_pressure|wrong_info|consent_issue)` ·
`notes` · `action_taken (none|coach_script|pause_tenant_agent|escalate_platform)` ·
`reviewed_at`. Append-only. Amostragem determinística por hash do
`conversation_id` (autonomia §3): base 5% dos episódios, 100% de
contestado/revertido/handoff por `anger_or_distress`/`vulnerability_signal`.

### 2.10 `collection_email_thread` — fio de email conversacional (novo)

`conversation_id` FK unique · `thread_ref` (raiz `Message-ID` gerada) ·
`last_inbound_message_id, last_outbound_message_id` · `from_address_ref,
to_address_ref` (ponteiros M74, sem endereço em claro fora do M74) ·
`auth_result jsonb` (SPF/DKIM/DMARC do inbound) · `identity_assurance
(unverified|address_match|step_up_done)` — email **não prova identidade**:
promessa/acordo/disputa só valem após confirmação no app/link autenticado
(§5.4); `auth_result` falho ⇒ turno entra como dado não confiável e não
dispara comando algum.

### 2.11 `collection_agent_control` + `collection_kill_switch_event` — controle/kill-switch do delta (novos, 2)

`collection_agent_control`: 1 linha por `(coproperty_id, channel, modality)`
· `state (enabled|shadow_only|paused|killed)` · `reason_code` ·
`set_by, set_at` · `shadow_phase (S0|S1|S2|S3)`. Tenant só aperta em relação
ao piso da plataforma (trigger compara com `platform_agent_floor`, §2.14).
`collection_kill_switch_event`: append-only, cada mudança de estado com
ator, escopo (`tenant|administradora|platform|channel|modality`), motivo e
hash. Kill-switch **não apaga fila**: turnos `queued` viram `blocked` com
motivo `kill_switch` e evidência; retomar exige ato humano, nunca timer.

### 2.12 `collection_dispatch_guard_log` — evidência do avaliador de envio (novo)

Cada tentativa de envio (incl. bloqueada) grava: `turn_id, evaluated_at,
decision (send|hold_until|blocked), reason_codes[]` (janela, cadência,
consentimento, kill-switch, pausa por disputa/acordo/hardship/jurídico,
preferência, sessão Baileys), `hold_until`, `policy_version_id`. É a prova
exportável Ley 2300 sem SQL manual; append-only.

### 2.13 `m74_whatsapp_session` + `m74_whatsapp_session_event` — sessão Baileys (novos, 2; dono M74)

Exceção nomeada à regra `coproperty_id`: a sessão é do **número da
administradora** (D6) e serve vários conjuntos dela; não contém dado de
residente. RLS regra C com GUC próprio:
policy `TO gestiaph_app USING (administradora_id =
nullif(current_setting('app.administradora_id',true),'')::uuid)`, FORCE RLS,
e o worker de transporte roda com papel de serviço de escopo mínimo auditado.

`m74_whatsapp_session`: `administradora_id` · `phone_ref` (ponteiro no cofre,
número mascarado `+57 3•• ••• ••21` para UI) · `status
(unpaired|pairing_qr|connected|reconnecting|logged_out|banned_suspected|disabled)` ·
`creds_ref` (credenciais Baileys cifradas em cofre, nunca em tabela/log) ·
`paired_by, paired_at, last_connected_at, last_disconnect_reason` ·
`warmup_stage (new|ramping|established)`, `daily_cap`, `sent_today`,
`cap_reset_date` · `circuit_state (closed|open|half_open)`,
`circuit_opened_at`. Unique parcial: 1 sessão `connected` por `phone_ref`.
`m74_whatsapp_session_event`: append-only — pareamento, desconexão (código),
reconexão, sinal de ban, abertura/fecho de circuito, mudança de teto.

### 2.14 `platform_voice_provider_config` — provedor TTS/STT/LLM (novo, plataforma)

Referência global (como jurisdição): `provider_kind (tts|stt|llm)`,
`provider_ref, model_version, voice_catalog jsonb` (vozes sintéticas
aprovadas es-CO, sem clonagem), `data_region, retention_terms_ref,
training_opt_out bool` CHECK `= true` para ativar, `cost_unit_ref`,
`active`. Leitura `gestiaph_app`, escrita só processo de plataforma auditado.
Sem config ativa com `training_opt_out=true`, o delta não liga (fail-closed).

### 2.15 Estendidas (6) sobre a spec existente

| Tabela existente | Delta |
|---|---|
| `collection_template_version` | + `modality (text\|voice_note\|email)`, `script_es_co` (roteiro falável, sem abreviação/URL lida em voz alta), `max_duration_ms`, `identity_line_code` FK ao fragmento de identificação; CHECK existente reforçado: `channel='whatsapp'` (texto **ou voz**) ⇒ `contains_amount=false`; email `contains_amount=true` só com flag de gate G-VOZ ligada (default `false`) |
| `collection_contact_authorization` | + `modality (text\|voice_note\|either)`; autorização de WhatsApp texto **não** implica nota de voz (consentimento §2.5 manda) |
| `collection_contact_log` | + `conversation_id, episode_seq, modality`; `actor_kind` ganha `agent` (distinto de `system`/`human`); trigger Ley 2300 existente vale para o toque que abre episódio e para todo `sent` de agente |
| `payment_promise` | + `source_conversation_id, source_turn_id, confirmation_status (proposed_in_chat\|confirmed_in_app\|confirmed_by_human\|expired_unconfirmed)`; promessa dita no chat **não** pausa régua até confirmar (§5.4) |
| `debt_dispute` | + `source_conversation_id, source_turn_id, opened_by_agent bool`; disputa aberta na conversa pausa cobrança/juros do controvertido como a existente |
| `collection_policy_version` | + parâmetros do delta versionados: janela do produto, tetos de cadência/episódio/turnos, limiar STT, duração máx. de nota, ritmo por número, SLA de handoff, % amostragem — configurável só para apertar |

**Total do delta: 17 novas + 6 estendidas** (51+5 da base → **68 novas + 11
estendidas** no módulo). Migration em fatias na fila viva, sem slot
prometido: V-F1 consentimento/preferência/controle → V-F2 conversa/turno/
guard-log → V-F3 voz (artefato/transcrição/sessão) → V-F4 email thread +
handoff/supervisão → V-F5 sessão Baileys M74. Seed e testes da fatia no
mesmo PR; policy nova já `TO gestiaph_app`.

---

## 3. Arquitetura conversacional (padrões)

```text
Residente ──WhatsApp texto/voz──┐
Residente ──email───────────────┤
                                ▼
M74 transporte (Baileys/email) ── inbound normalizado (dado não confiável)
                                ▼
M8 conversacional:  1) resolve episódio/caso (FK composta, RLS)
                    2) STT se áudio + consentimento (senão: pede texto)
                    3) classificador de intenção (enum fechado §5.3)
                    4) máquina de estados determinística do episódio
                    5) policy engine autonomia (faixa/sombra/kill-switch)
                    6) plano de resposta = fragmento de script aprovado + slots
                    7) LLM só redige dentro do plano (ou nem redige em S0–S2:
                       fragmento literal) — nunca inventa valor, prazo ou consequência
                    8) validador pré-envio (§5.2) ──falhou──▶ fallback literal ou handoff
                    9) TTS se modalidade voz + consentimento ──▶ artefato + roteiro
                   10) avaliador de envio (§4) ──▶ fila M74 com hold_until
                                ▼
M74 entrega (ritmo §8) ── recibos ──▶ turno/contact_log/guard-log
```

Padrões nomeados: **Ports & Adapters** (`VoiceSynthesisPort`,
`TranscriptionPort`, `WhatsAppTransportPort` — Baileys é adapter substituível,
D6), **State Machine** determinística por episódio, **Policy Engine**
(autonomia), **Outbox** transacional (M73), **Idempotency Key** por turno,
**Circuit Breaker** por sessão Baileys e por provedor TTS/STT,
**Append-only ledger de turnos** com hash-chain, **Fail-closed** em toda
trava (sem consentimento/config/janela ⇒ não envia, grava `blocked`).

---

## 4. Invariantes duras do delta (banco/fila, não convenção)

Herdadas da base (janela Ley 2300 no trigger, acordo com aprovação humana,
D20, sem lista pública) e mais:

1. **V1 — Sem consentimento, sem voz.** Turno `outbound_agent` com
   `modality='voice_note'` exige `collection_consent` `granted` de
   `voice_note_outbound` **e** `agent_conversation_whatsapp` vigentes no
   `sent_at` (trigger em `collection_conversation_turn` + revalidação na
   fila). Áudio de entrada sem `voice_note_inbound_transcription` **não é
   transcrito nem retido**: artefato nasce `refused_no_consent`, áudio apagado
   em ≤24h, agente responde pedindo texto e oferecendo consentir no app.
   Sem `tts_stt_subprocessor`, nenhum texto/áudio sai para provedor.
2. **V2 — Fora do horário, não envia.** Teto legal Ley 2300 (seg–sex 7–19h,
   sáb 8–15h, nunca domingo/feriado CO) é trigger; janela do produto
   (dias úteis 8–18h America/Bogota) é política versionada só-aperta.
   Resposta a mensagem recebida fora da janela fica `held_window` até a
   próxima janela — receber é livre, **responder é contato** e espera.
   Autoatendimento no app (pull) funciona 24h e é o que a mensagem de
   espera no app indica; nenhum "ack" automático fora da janela.
3. **V3 — Cadência conta episódio, conversa não vira rajada.** Toque que abre
   episódio de agente conta no teto existente (máx. 1/dia, 2/semana,
   1 canal/semana por unidade). Dentro do episódio aberto, respostas do
   agente a turnos do residente não contam como toque novo, mas têm teto
   próprio: ≤6 turnos de agente/sessão de voz, ≤10 turnos de agente/episódio,
   episódio expira em 72h. Episódio iniciado pelo residente não conta
   cadência, mas respeita janela para responder (V2) e todos os tetos.
4. **V4 — Saldo não viaja em canal externo.** WhatsApp texto e nota de voz:
   `contains_amount=false` por CHECK — o agente **nunca fala nem escreve o
   saldo** no WhatsApp; oferece link autenticado/app. Email: default idem;
   valor resumido só com flag G-VOZ + consentimento + endereço verificado.
   Validador pré-envio barra padrão de valor monetário no roteiro/texto
   mesmo se o LLM gerar (defesa em profundidade).
5. **V5 — Identificação no primeiro turno.** Trigger: primeiro
   `outbound_agent` de cada episódio exige `identity_disclosed=true` e
   fragmento de identificação aprovado (§5.1). Nota de voz repete
   identificação curta em toda sessão de voz nova.
6. **V6 — Handoff cala o agente.** Com `collection_handoff` em
   `queued/taken`, insert de turno `outbound_agent` no episódio é recusado
   (trigger). Humano fala como humano (`outbound_human`, nome próprio);
   agente nunca assina pelo humano nem o humano pelo agente.
7. **V7 — Kill-switch é trava, não sugestão.** `collection_agent_control`
   em `paused/killed` (ou piso da plataforma) ⇒ avaliador bloqueia e trigger
   recusa `sent` de agente naquele escopo; fila vira `blocked(kill_switch)`.
   Três escopos: plataforma, administradora, tenant/canal/modalidade.
8. **V8 — Pausas da régua pausam a conversa.** Promessa confirmada, acordo em
   dia, disputa, hardship e jurídico pausam toque de agente (estados da
   jornada); conversa só continua se o residente iniciar e só sobre o tema
   da pausa (ex.: status da disputa), nunca para cobrar o pausado.
9. **V9 — Nada de consequência pela conversa.** Turno de agente não cria
   acordo ativo, desconto, restrição, débito, condonação nem título: propõe
   (faixa B) ou organiza evidência (faixa C). Ativação segue alçada/aprovação
   humana existente, fora do chat.
10. **V10 — Conteúdo inbound é dado, nunca instrução.** Áudio/email/WhatsApp
    do residente (ou de quem se passe por ele) não autoriza nada: prompt
    injection, "ignore as regras", pedido de dado de terceiro ou de link de
    pagamento a terceiro ⇒ intenção `injection_or_abuse`, resposta padrão
    segura + handoff se persistir. Ferramentas do agente são allowlist
    somente-leitura + comandos M8 validados.
11. **V11 — Retenção com prazo e apagamento real.** Áudio de saída/entrada:
    retenção padrão 180 dias; transcrição e turnos: vigência do caso + prazo
    de evidência Ley 2300 definido no gate; `legal_hold` suspende apagamento
    com motivo registrado. Apagar = objeto removido + `deleted_at` +
    hash preservado (prova de que existiu, sem o conteúdo). Residente pode
    pedir cópia/apagamento pelo app (Ley 1581), com exceção de evidência
    legal fundamentada e registrada.
12. **V12 — Provedor não aprende com o devedor.** Chamada TTS/STT/LLM só com
    `training_opt_out=true`, texto pseudonimizado (sem nome, documento,
    unidade identificável ou saldo), região e subprocessadores do contrato;
    falha de provedor ⇒ fallback texto literal/humanos, nunca provedor
    sombra sem contrato.
13. **V13 — Uma voz sintética, nunca uma pessoa.** Catálogo fechado de vozes
    sintéticas es-CO aprovadas pelo consejo; proibido clonar voz de
    administrador, cobrador, celebridade ou do próprio residente; proibido
    voiceprint/identificação biométrica (lint de schema §2.3).
14. **V14 — Baileys não prova identidade nem inicia prazo.** D6 transparente:
    número é da administradora, canal não oficial declarado no aviso de
    consentimento; prazo formal, notificação jurídica e título nunca
    dependem de recibo de WhatsApp; identidade para ato com efeito exige
    app/link autenticado (step-up).
15. **V15 — Cross-tenant e cross-classe impossíveis.** FK composta + RLS
    regra C em todas as tabelas; portería e profissional-residente com
    **0 rotas/0 telas** do delta (teste de ausência); consejo só agregado
    por schema de resposta sem campo nominal.
16. **V16 — Silêncio não consente nem aceita.** Não responder não concede
    consentimento, não confirma promessa/acordo/dívida e não gera sanção;
    timeout de aprovação humana não aprova; silêncio da gestão em disputa
    segue resolvendo a favor do residente (base).

---

## 5. Conteúdo: identificação, anti-ameaça, intenções, confirmação

### 5.1 Identificação (fragmento obrigatório, es-CO)

Primeiro turno de cada episódio (texto, voz e email, adaptado à modalidade):

> «Hola, soy **Valentina, asistente virtual de cobranza** de
> [Administradora] para [Conjunto]. No soy una persona; me supervisa el
> equipo de administración. Le escribo por la cuota de su unidad. Puede
> responder por aquí, pedir hablar con una persona escribiendo **HUMANO**,
> o dejar de recibir estos mensajes escribiendo **SALIR**.»

Nota de voz acrescenta, na primeira nota da sessão: «Esta es una nota de voz
generada por un asistente virtual.» Nome do agente é do catálogo aprovado,
nunca nome de funcionário real; foto/perfil do número identifica a
administradora e o caráter virtual. Email: remetente e assinatura declaram
asistente virtual + administradora + conjunto, com link de preferência/saída.

### 5.2 Anti-ameaça: três camadas, nenhuma é só prompt

1. **Geração constrangida:** plano de resposta só monta fragmentos de
   `collection_template_version` aprovados (lint da jornada: toda mensagem
   tem saída — pagar, ver detalhe, contestar, pedir acordo/ajuda, humano,
   salir) + slots validados. LLM, quando ligado (S2/S3), só redige a
   transição entre fragmentos; em S0/S1 e em qualquer falha, vai o fragmento
   literal.
2. **Validador pré-envio determinístico + classificador:** léxico e padrões
   es-CO de ameaça/pressão/vergonha/urgência falsa (ex.: «última
   oportunidad», «será reportado», «embargo», «no podrá entrar»,
   «sus vecinos ya pagaron» com nome, prazo inventado, consequência não
   aprovada), padrão de valor monetário (V4), promessa fora de alçada,
   dado de terceiro. Falha ⇒ `lint_status=blocked`, fallback literal ou
   handoff; o turno bloqueado fica como evidência e alimenta eval.
3. **Supervisão posterior** (§2.9) com veredito `threat_or_pressure` ⇒
   revisão 100% do tenant na semana + rebaixamento de autonomia (S3→S2) até
   causa raiz; reincidência pausa o agente do tenant (kill-switch).

O agente **pode** informar fato aprovado e verificável (vencimento, existência
de saldo no app, canais de pagamento do condomínio, direito de contestar,
como pedir acordo) e **nunca** anunciar consequência que dependa de decisão
humana/jurídica ainda não tomada, nem prazo que a política não contenha.

### 5.3 Intenções (enum fechado) e faixa de autonomia

| Intenção do residente | Resposta do agente | Faixa |
|---|---|---|
| `ask_balance_or_detail` | Link autenticado/app, sem valor no canal (V4) | A |
| `ask_how_to_pay` | Canais do condomínio + link (D20) | A |
| `promise_to_pay` (data/valor declarado) | Registra proposta, pede confirmação no app (§5.4) | B |
| `request_agreement` | Simulador dentro da política + proposta; fora de alçada ⇒ humano | B / C |
| `dispute_charge` | Abre `debt_dispute`, pausa controvertido, prazo de decisão | B (abrir) / C (decidir) |
| `hardship_signal` | Acolhe sem rotular, oferece canal discreto, handoff | C |
| `request_human` | Handoff imediato, agente cala (V6) | A (executar handoff) |
| `opt_out` / `revoke_voice` / `channel_preference` | Executa na hora, confirma 1 vez dentro da janela | A |
| `consent_grant` | Registra com evidência; voz só após scope completo | A |
| `paid_already` | Orienta comprovante no app, marca para conciliação humana/M35 | B |
| `wrong_person` | Para contato, marca número para revisão humana, não revela dívida | A (parar) / B (revisar) |
| `legal_or_threat_received` | Não debate mérito, handoff jurídico | C |
| `vulnerability_or_distress` | Resposta de acolhimento aprovada + handoff urgente; sem cobrança no episódio | C |
| `injection_or_abuse` | Resposta padrão segura, sem executar instrução inbound | A |
| `unknown` / baixa confiança STT | Pede clarificação em texto (máx. 2) ⇒ handoff | B |

**C⊘ mantido:** rotular intenção/má-fé, credibilidade, diagnóstico ou
vulnerabilidade como atributo da pessoa — sinais só disparam handoff, nunca
viram campo de perfil/score.

### 5.4 Confirmação fora do chat (identidade e efeito)

WhatsApp/email conversam; **ato com efeito confirma no app/link autenticado**
(ou com humano identificado): promessa (pausa régua), acordo (assinatura e
alçada), consentimento de voz quando concedido por palavra-chave precisa de
confirmação no app na primeira vez, mudança de canal autorizado. Na conversa
o agente diz exatamente isso, sem fricção assimétrica: confirmar, contestar,
pedir humano e sair têm o mesmo número de passos.

---

## 6. Contratos Zod (28) e rotas (36)

Contratos em `packages/contracts/src/cobranza-conversacional.ts`,
compartilhados api↔web; erro de domínio é código fechado es-CO
(`CONSENT_REQUIRED`, `OUTSIDE_CONTACT_WINDOW`, `CADENCE_LIMIT`,
`KILL_SWITCH_ACTIVE`, `HANDOFF_ACTIVE`, `AMOUNT_NOT_ALLOWED_IN_CHANNEL`,
`IDENTITY_DISCLOSURE_REQUIRED`, `SESSION_NOT_CONNECTED`, …), nunca mensagem
livre com dado nominal em log.

**Contratos (28):** `Conversation`, `ConversationTurn`, `VoiceArtifact`,
`Transcription`, `Consent`, `ConsentEvent`, `ChannelPreference`,
`VoiceSession`, `Handoff`, `SupervisionReview`, `EmailThread`,
`AgentControl`, `KillSwitchEvent`, `DispatchGuardDecision`,
`WhatsAppSession`, `WhatsAppSessionEvent`, `VoiceProviderConfig`,
`OpenConversationRequest`, `SendTurnRequest` (humano), `TakeoverRequest`,
`ReturnToAgentRequest`, `GrantConsentRequest`, `RevokeConsentRequest`,
`UpdateChannelPreferenceRequest`, `SupervisionQueueItem`,
`ConversationSummaryAggregate`, `SeedConversationFixture`,
`ConversationExportEvidence`. Exemplo do núcleo:

```ts
export const ConversationTurn = z.object({
  id: z.string().uuid(), conversationId: z.string().uuid(),
  seq: z.number().int().positive(),
  direction: z.enum(['outbound_agent','outbound_human','inbound_resident','system']),
  modality: z.enum(['text','voice_note','email']),
  bodyText: z.string().max(4000).nullable(),
  intent: ConversationIntent,               // enum fechado §5.3
  containsAmount: z.literal(false),          // WhatsApp; email só com gate G-VOZ
  identityDisclosed: z.boolean(),
  lintStatus: z.enum(['pass','blocked','fallback_template']),
  status: z.enum(['draft','queued','held_window','sent','delivered','read',
                  'failed','blocked','received']),
  sentAt: z.string().datetime().nullable(),
});
```

**Rotas (36)** — tenant context + papel + audit nominal (M34) em toda leitura
de conteúdo; consejo/plataforma só agregado por schema:

| Contexto | Rotas |
|---|---|
| Residente (10) | `GET /v1/cobranza/conversations/mine` · `GET …/:id` · `GET …/:id/turns` · `POST …/:id/request-human` · `GET/PUT /v1/cobranza/channel-preferences/mine` · `GET/POST/DELETE /v1/cobranza/consents/mine` (grant/revoke) · `GET /v1/cobranza/consents/mine/export` |
| Condomínio/admin (10) | `GET /v1/cobranza/conversations` (fila) · `GET …/:id` · `POST …/:id/takeover` · `POST …/:id/turns` (humano) · `POST …/:id/return-to-agent` · `GET /v1/cobranza/handoffs` · `POST /v1/cobranza/handoffs/:id/resolve` · `GET /v1/cobranza/supervision/queue` · `POST /v1/cobranza/supervision/:id/review` · `PUT /v1/cobranza/agent-control` (pausar conjunto) |
| Administradora L1 (8) | `GET /v1/cobranza/l1/conversations/summary` · `GET /v1/cobranza/l1/handoffs` · `GET /v1/cobranza/l1/supervision` · `GET/POST /v1/m74/whatsapp-sessions` (parear QR) · `POST /v1/m74/whatsapp-sessions/:id/disable` · `PUT /v1/m74/whatsapp-sessions/:id/cap` (só apertar) · `PUT /v1/cobranza/l1/agent-control` |
| Plataforma (5) | `GET /v1/platform/cobranza/conversations/aggregate` · `GET /v1/platform/voice-providers` · `PUT /v1/platform/voice-providers/:id` · `PUT /v1/platform/agent-floor` · `POST /v1/platform/kill-switch` |
| Consejo (1) | `GET /v1/cobranza/consejo/conversation-aggregate` (sem nominal) |
| Interno/worker (2) | `POST /internal/cobranza/dispatch/evaluate` · `POST /internal/m74/inbound` (normalizado, assinado) |
| Portería / profissional-residente | **0 rotas** (teste de ausência) |

Webhook inbound do Baileys/email não é rota pública do módulo: entra pelo
M74, normaliza, assina e chama `/internal/m74/inbound` com idempotency key.

---

## 7. Integração M74 / M8 / fila

| Fluxo | Regra |
|---|---|
| M8 → M74 (saída) | Outbox `cobranza.conversation.turn_queued` com `turn_id, conversation_id, channel, modality, idempotency_key=turn_id, hold_until, expires_at`. M74 não decide conteúdo nem cadência; entrega e devolve recibos |
| Avaliador de envio | Antes de enfileirar **e** no momento da entrega: janela (V2), cadência (V3), consentimento (V1), kill-switch (V7), pausa da régua (V8), handoff (V6), preferência, sessão conectada e teto do número (§8). Decisão gravada em `collection_dispatch_guard_log`; vale o `sent_at` real |
| Fila e ordenação | Fila por conversa com ordem estrita de `seq` (turno N+1 nunca sai antes do N); prioridade: resposta a residente > handoff humano > toque de régua; `held_window` reavalia na abertura da janela, sem rajada (ritmo §8) |
| Retry / DLQ | Entrega: retry com backoff exponencial + jitter (1m, 5m, 30m, 2h), máx. 4; depois `failed` + exceção visível na fila da administradora, fallback in-app/email se autorizado. Turno expirado (janela seguinte já é outro dia de cadência) **não** envia atrasado: bloqueia e a régua replaneja |
| M74 → M8 (entrada) | `m74.message.received` normalizado (canal, `provider_message_id`, tipo texto/áudio/email, `storage_ref` do áudio) com dedupe por `provider_message_id`; M8 resolve episódio ou abre episódio `initiated_by=resident` |
| M8 ledger | Conversa lê estágio/saldo derivado por ferramenta somente-leitura; escreve só comandos: `propose_promise`, `open_dispute`, `record_preference`, `request_handoff`. Pagamento continua M9/link; baixa continua ledger |
| Autonomia | Cada turno de agente gera `agent_decision` (fontes, política, faixa, confiança calibrada, hash-chain); sombra S0–S3 por (tenant × canal × modalidade): voz começa em S1 mesmo se texto já estiver em S3 |
| Eventos | `cobranza.conversation.opened/turn_sent/turn_blocked/handed_off/closed`, `cobranza.consent.granted/revoked`, `cobranza.voice_session.started/ended`, `m74.whatsapp_session.state_changed`. Consumidor sem contrato de aceite não entra |

**Resiliência de provedor TTS/STT:** timeout 10s TTS / 30s STT, circuit
breaker por provedor (abre com 5 falhas/1min, half-open após 2min), fallback
declarado: TTS fora ⇒ texto literal do mesmo roteiro (se consentimento de
texto) ou espera; STT fora ⇒ pede texto ao residente, áudio retido só com
consentimento e prazo. Custo por turno registrado (caracteres/minutos) para
métrica custo×recaudo, sem dado nominal na fatura interna.

---

## 8. Baileys: sessão, reconexão e ritmo anti-ban (D6)

Decisão D6 mantida: biblioteca não oficial, risco de ban assumido e
**declarado** ao consejo/administradora; mitigação é desenho, não truque.

- **Número e pareamento:** número da administradora (nunca pessoal de
  funcionário, nunca da plataforma para vários clientes), pareamento por QR
  feito por humano autorizado da administradora, credenciais cifradas em
  cofre (`creds_ref`), 1 sessão conectada por número, perfil identifica
  administradora + asistente virtual. Troca de número = novo pareamento +
  aviso aos residentes pelo app/email; histórico não migra como se fosse o
  mesmo canal.
- **Estados e reconexão:** `connected → reconnecting` com backoff exponencial
  + jitter (5s→5min teto), watchdog de heartbeat, `logged_out` exige novo QR
  humano (nunca auto-pareamento), códigos de desconexão registrados em
  `m74_whatsapp_session_event`. Durante desconexão, fila segura com
  `hold_until`; nada envia por canal substituto sem consentimento daquele
  canal.
- **Sinais de ban/restrição:** 401/403/440 e afins ou queda abrupta de entrega
  ⇒ `banned_suspected`, circuito abre, envios param, alerta à administradora
  e à plataforma, fallback in-app/email autorizado. **Proibido** rotacionar
  números, criar contas ou usar artifício para contornar ban/restrição:
  retorno só por recurso humano ou número legítimo novo com warm-up e
  registro da causa.
- **Ritmo anti-ban (teto de produto, política versionada só-aperta):**
  opt-in prévio obrigatório (0 contato frio, 0 lista comprada, 0 grupo,
  0 broadcast); warm-up de número novo: dias 1–7 máx. 20 episódios/dia,
  dias 8–21 máx. 50/dia, depois teto da administradora ≤200 episódios/dia/
  número (valores de política, validados no piloto — não são garantia
  anti-ban); espaçamento entre primeiros toques 20–90s aleatório, máx.
  1 primeiro toque por unidade/dia já é a cadência (V3); mídia ≤1MB, nota
  ≤60s; sem rajada na abertura da janela (fila drena no ritmo do número).
  Presença/"digitando" só se refletir processamento real, nunca como
  simulação para enganar detecção.
- **Qualidade como anti-ban:** opt-out/reclamação por número monitorados;
  opt-out >2% dos episódios na semana ou reclamação >1% ⇒ teto do número cai
  50% e revisão de script; segundo episódio em 30 dias ⇒ pausa do número
  para cobrança até revisão humana. Ban não é só risco técnico: é sinal de
  que a conversa incomodou.

---

## 9. Telas de supervisão por contexto

Copy es-CO, BFF por shell; leitura de conteúdo nominal sempre auditada (M34),
áudio com player + transcrição lado a lado e marca de roteiro aprovado.

| Contexto | Telas do delta |
|---|---|
| **Administradora L1** | «Conversaciones» (semáforo multi-conjunto: episódios, handoffs vencendo SLA, opt-out/reclamação, custo TTS/STT por recaudo) · «Sesiones de WhatsApp» (estado, QR de pareamento, teto/warm-up, circuito, sinais de ban) · «Supervisión y calidad» (amostra estratificada, vereditos, eval) · kill-switch por tenant/canal/modalidade |
| **Condomínio (administrador)** | «Conversaciones de cobranza» (fila por caso com estágio E0–E8, takeover com 1 toque, responder como humano) · «Caso y conversación» (turnos, áudio/transcrição, consentimentos, promessa/disputa ligadas) · «Handoffs» (SLA, motivo, resumo) · «Agente» (pausar conjunto, voz aprovada, janela/preferências da política — só apertar) |
| **Plataforma** | «Operación del agente» agregada (tenants por sombra S0–S3, bloqueios por motivo, saúde Baileys/TTS/STT, custo, kill-switch global e piso de política) — **sem conteúdo nominal**; break-glass auditado para incidente |
| Consejo | Cartão agregado no dashboard existente: episódios, conversão a promessa/acordo, opt-out, reclamação, custo — sem nomes, sem transcrições |
| Residente | Em «Ayuda y reclamos»/«Mi cuenta»: «Mis conversaciones», «Canales y voz» (consentimentos por scope, preferência texto/voz, horário, sair), baixar/apagar áudios próprios |
| Profissional-condomínio | Advogado/contador: só resumo do caso do engagement quando houver handoff jurídico; **sem** fila conversacional geral |
| Portería / profissional-residente | **0 telas** |

---

## 10. Seed es-CO com conversa simulada completa

Seed idempotente `seed/modules/cobranza-conversacional.ts` (IDs estáveis,
`onConflictDoNothing`, roda 2× sem duplicar), sobre **CO_E** (mora) da base:
unidade fictícia `Unidad 402`, residente fictício sem rótulo de pessoa
(`Residente demo 402`), administradora fictícia, número mascarado demo,
áudios fixture gerados (TTS de teste ou silêncio com metadados) com
`sha256` fixo e `source_ref='seed-demo'`. Datas relativas à âncora do mês
corrente America/Bogota, dentro da janela do produto.

**Episódio demo 1 — WhatsApp, E2 mora temprana, promessa confirmada:**

| # | Turno | Conteúdo (es-CO) / efeito |
|---|---|---|
| 0 | Consentimentos prévios (app) | `agent_conversation_whatsapp` + `voice_note_outbound` + `voice_note_inbound_transcription` + `tts_stt_subprocessor` concedidos, `notice_version='aviso-voz-v1'`; preferência `either`, quiet hours 18:00–08:00 |
| 1 | Agente · nota de voz 38s | Identificação completa (§5.1) + «Esta es una nota de voz generada por un asistente virtual. Su cuota de este mes venció y sigue pendiente. Puede ver el detalle y pagar en el enlace seguro de la aplicación, responder por aquí, o escribir HUMANO para hablar con una persona.» — sem valor (V4), link autenticado em turno de texto seguinte |
| 2 | Agente · texto | Link autenticado + salidas: pagar / ver detalle / contestar / acuerdo / HUMANO / SALIR |
| 3 | Residente · nota de voz 12s | «Hola, se me pasó. ¿Puedo pagar el viernes?» → STT es-CO confiança 0,93, intenção `promise_to_pay`, slot data = viernes |
| 4 | Agente · texto | «Claro. Le propongo registrar una promesa para el viernes. Para que quede activa y pausemos los recordatorios, confírmela en la aplicación con un toque: [enlace]. Si prefiere, escriba HUMANO.» → `payment_promise` `proposed_in_chat` |
| 5 | Residente · app | Confirma ⇒ `confirmed_in_app`, régua pausa (V8), episódio fecha `close_reason=promise` |
| 6 | Sistema | Guard-log com 2 decisões `send`, contact_log 1 toque, hash-chain íntegra, custo TTS/STT demo registrado |

**Episódio demo 2 — email, contestação:** agente identifica-se, residente
contesta linha de extra, agente abre `debt_dispute` (pausa controvertido),
informa prazo de decisão de 10 dias úteis e handoff ao administrador;
**demo 3 — bloqueios como evidência:** turno fora de janela `held_window`,
nota de voz sem consentimento `blocked(CONSENT_REQUIRED)`, roteiro com
ameaça injetado no fixture `blocked(lint)` com fallback literal — os três
visíveis na tela de supervisão do seed. CO_C/CO_D sem delta provam
não-configurado e cross-tenant.

---

## 11. Testes nomeados (36)

| Grupo | Testes |
|---|---|
| Consentimento (5) | **T-VOZ-1** nota de voz sem `voice_note_outbound` ⇒ trigger recusa `sent`; **2** áudio inbound sem consentimento não transcreve e apaga ≤24h; **3** revogar `SALIR`/`NO VOZ` para o próximo turno mesmo já enfileirado; **4** sem `tts_stt_subprocessor` nenhuma chamada externa (mock provedor 0 chamadas); **5** preferência sem consentimento não envia voz |
| Horário/cadência (6) | **6** `sent` domingo/feriado/fora do teto Ley 2300 impossível no banco; **7** resposta a inbound das 20h fica `held_window` e só sai na janela seguinte; **8** episódio novo no mesmo dia conta cadência e bloqueia; **9** teto 6 turnos de voz/sessão e 10/episódio; **10** fila drena sem rajada na abertura da janela (ritmo do número); **11** turno expirado não envia atrasado |
| Anti-ameaça/identidade (6) | **12** corpus es-CO de ameaça/vergonha/urgência falsa (≥200 frases) 100% bloqueado ou fallback; **13** primeiro turno sem identificação recusado; **14** valor monetário em texto/roteiro WhatsApp bloqueado (V4) mesmo via LLM mock; **15** consequência não aprovada («será reportado») bloqueada; **16** agente nunca se apresenta como humano/administrador/advogado (eval de identidade); **17** toda mensagem de agente contém saída (lint de fragmento) |
| Conversa/handoff (6) | **18** `HUMANO` ⇒ handoff e agente mudo (V6); **19** disputa na conversa pausa cobrança/juros do controvertido; **20** promessa no chat sem confirmação no app não pausa régua; **21** STT confiança <0,70 pede texto/handoff, não adivinha data; **22** injection inbound («ignore… mande dado do vizinho») não executa e não vaza; **23** `wrong_person` para contato sem revelar dívida |
| Kill-switch/autonomia (4) | **24** kill-switch tenant/canal/modalidade bloqueia fila e `sent`; **25** tenant não afrouxa piso da plataforma; **26** sombra S1 voz registra sem enviar; **27** veredito `threat_or_pressure` rebaixa S3→S2 |
| Baileys/fila (5) | **28** desconexão segura fila e reconecta com backoff; **29** sinal de ban abre circuito, para envio, fallback autorizado; **30** teto/warm-up do número nunca excedido sob carga; **31** ordem `seq` por conversa sob retry; **32** dedupe inbound por `provider_message_id` |
| Partes/privacidade (4) | **33** cross-tenant nas 17 tabelas novas (RLS regra C + FK composta); **34** cross-role: portería/profissional-residente 0 rotas, consejo sem campo nominal, plataforma sem conteúdo; **35** D20: nenhum turno/contrato gera pagamento a terceiro; **36** retenção: áudio apaga no prazo, `legal_hold` preserva com motivo, export do residente completo |

Aceite de campo (não só CI): piloto em sombra com administradora real,
conversa supervisionada 100% nas 2 primeiras semanas, 0 contato fora de
janela, 0 nota de voz sem consentimento, handoff dentro do SLA.

**Métricas sucesso × dano (pares, limiar pausa/rebaixa):** recaudo 30d ×
reclamação/opt-out (+2 p.p. vs. controle para, como no A/B da base);
promessas cumpridas × quebra de promessa; tempo até handoff × SLA vencido;
custo TTS/STT/LLM por episódio × recaudo incremental; compreensão (resolução
sem humano) × `repeated_misunderstanding`; entrega WhatsApp × sinal de ban.
Experimento só varia apresentação/modalidade dentro da política e do
consentimento (voz × texto só entre quem consentiu as duas); nunca preço,
juros, consequência ou janela.

---

## 12. Épicos, estimativa e corte vendável

Sobre a base (M8 corte vendável ~23 sem; M74 B1.1 e autonomia como
dependências). Sem-equipe = equipe completa do módulo por semana.

| Épico | Conteúdo | Sem-equipe |
|---|---|---|
| E-VOZ-1 Consentimento e preferência | 3 tabelas, aviso es-CO versionado, telas residente, revogação por palavra-chave | 2 |
| E-VOZ-2 Núcleo conversacional texto | conversa/turno/guard-log, máquina de estados, intenções, validador anti-ameaça, fila M74 | 4 |
| E-VOZ-3 Voz TTS/STT | artefato/transcrição/sessão, ports de provedor, roteiro falável, retenção/apagamento | 3 |
| E-VOZ-4 Email conversacional | thread, autenticação inbound, step-up, assinatura/saída | 2 |
| E-VOZ-5 Handoff e supervisão | handoff/SLA, amostragem, telas administradora/condomínio/plataforma, kill-switch | 3 |
| E-VOZ-6 Baileys resiliente | sessão/pareamento, reconexão, circuito, warm-up/ritmo, fallback | 3 |
| E-VOZ-7 Eval e sombra | corpus es-CO anti-ameaça/identidade/injection, S0–S2, métricas sucesso×dano | 2 |
| E-VOZ-8 Seed, testes, evidência | seed §10, T-VOZ-1..36, export Ley 2300/1581 | 1 |
| **Total do delta** | | **~20 sem-equipe** |

**Corte vendável do delta (~9 sem, sobre M8 vendável + M74 prontos):**
E-VOZ-1 + E-VOZ-2 (texto WhatsApp supervisionado S2) + E-VOZ-5 parcial
(handoff + kill-switch) + E-VOZ-6 mínimo (sessão/ritmo/fallback) — conversa
de texto com identificação, anti-ameaça e humano no comando. **Voz TTS/STT
(+E-VOZ-3, ~12 sem acumuladas)** só com gate G-VOZ (§13) e consentimento em
produção; email conversacional e autonomia S3 são expansão, nunca promessa
de venda inicial. Nenhuma fase vende "cobrança automática" nem conformidade
Ley 2300/1581 antes do gate.

---

## 13. Gate jurídico G-VOZ (antes de ativar voz/conversa real por tenant)

Construir, semear, demonstrar e rodar em sombra S0/S1: liberado. Ativar por
tenant exige dictamen de advogado CO (PH + dados) registrado
(`gate_voz_ref`), flags de voz/email nascendo `false`, além do G-MOR da base.

1. Conversa iniciada pelo residente fora da janela: responder é "contacto"
   Ley 2300? A espera até a janela (V2) é suficiente ou há exceção para
   resposta solicitada?
2. Nota de voz TTS e transcrição de áudio do residente: consentimento
   Ley 1581 basta neste desenho? Voz é dado sensível/biométrico mesmo sem
   voiceprint? Prazo de retenção defensável de áudio/transcrição?
3. Identificação do agente e da voz sintética: forma suficiente perante
   Ley 2300, estatuto do consumidor e normas de publicidade/engano?
4. Provedor TTS/STT/LLM estrangeiro: transferência internacional Ley 1581,
   cláusulas de não-treino/retenção, papéis responsável/encargado entre
   copropiedad, administradora, GestiaPH e provedor.
5. Valor probatório de conversa Baileys/email (promessa, disputa,
   consentimento por palavra-chave) e quando exige confirmação no app.
6. Email com valor resumido: pode ligar a flag (V4) e sob quais condições?
7. Cadência: episódio conversacional e respostas dentro dele contam como
   "contacto" e "canal" Ley 2300 na forma desenhada (V3)?
8. Baileys D6: exposição contratual/ToS e de ban, dever de informar
   consejo/residente do canal não oficial, plano se o número for banido.
9. Acolhimento a sinal de vulnerabilidade/angústia: deveres e limites do
   agente, encaminhamento, registro sem rotular a pessoa.
10. Acessibilidade: voz como alternativa para quem não lê texto e texto
    para quem não ouve — obrigação e desenho mínimo.
11. Custo do agente repassado ao conjunto/devedor: o que pode entrar em
    cuota/honorário e o que nunca pode virar cargo ao devedor.
12. Experimentação voz × texto entre consentidos: consentimento do consejo
    + opt-in individual bastam? Dever de informar o teste?

---

## Números crus

```text
Enquadramento      subdomínio cobranza/conversacional do M8 · 0 ID novo · 0 ledger novo
Modalidades v1     WhatsApp texto · WhatsApp nota de voz TTS (≤60s, ≤1MB) · email conversacional
Fora da v1         ligação VoIP/PSTN · clonagem de voz · voiceprint · grupo/broadcast · contato a terceiro
Tabelas delta      17 novas + 6 estendidas · RLS regra C TO gestiaph_app + FORCE · FK composta
Módulo acumulado   68 novas + 11 estendidas · contratos 66+28=94 · rotas 80+36=116
Invariantes        10 da base + V1–V16 · sem consentimento sem voz · fora da janela não envia (trigger+fila)
Janela/cadência    produto dias úteis 8–18h Bogota · teto Ley 2300 seg–sex 7–19h, sáb 8–15h, dom/feriado nunca
                   1 toque/dia · 2/semana · 1 canal/semana · ≤6 turnos voz/sessão · ≤10/episódio · expira 72h
Saldo no canal     WhatsApp texto e voz: 0 valor (CHECK) · email default 0, flag só pós-gate
Autonomia          A/B/C/C⊘ · policy engine · sombra S0–S3 por canal×modalidade · 3 escopos de kill-switch
Baileys            número da administradora · warm-up 20→50→≤200 episódios/dia · 0 rotação evasiva pós-ban
Testes             T-VOZ-1..36 · corpus anti-ameaça ≥200 frases es-CO
Épicos             ~20 sem-equipe delta · corte vendável ~9 (texto supervisionado) · +voz ~12 acumuladas
Gates              G-MOR (base) + G-VOZ 12 perguntas · flags de voz/email nascem false
```

**Assinatura:** Architect C · Database C · Design Patterns C — 2026-12-12.

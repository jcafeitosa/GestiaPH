---
modulo: M36
estado: parcial
completude: 55
dono: SEG
prioridade: P0
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---

# M36 — Firma y aprobaciones

> **Estado auditado (2026-12-14):** `parcial` · 55% · P0 · dono SEG — [índice único de módulos](../../modulos/README.md). Voto real persistido; envelope de firma com signatários, OTP e evidência persistidos (migration 0136); sem criar aprovação via API. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

- **Estado de evidência:** `parcial`. Aprovações e votos persistem em Postgres: `approval` (fluxo, com `mode`, `signature_order`, `quorum_rule`, `currency_code`, `decided_at`), `approval_vote` (`vote`, `person_id`, `ip_hash`) e as novas `approval_record` e `approval_request` (migration `0131_m36_approval_core.sql`, RLS FORCE, políticas TO `gestiaph_app`; regra C). Rotas `POST /v1/governance/approvals`, `POST /v1/governance/approval-requests` e `POST /v1/governance/approvals/:id/vote`; `votes_cast` derivado da contagem de votos, fechamento sob `SELECT … FOR UPDATE`, evento no padrão do event store e entrada em `audit_log` (`apps/api/src/modules/governance/store.ts`; testes `approval-store.test.ts`, `approval-vote.test.ts`, `approval-core-db.test.ts`, incluindo concorrência e isolamento por tenant). O ato M51 `approveAsset` consome a aprovação na mesma transação (`approval_consumption`, RN-13). O envelope de firma persiste em `sign_envelope`, `sign_signer` e `sign_evidence` (migration `0136_m36_sign_envelope.sql`, RLS FORCE, políticas TO `gestiaph_app`, regra C): ordem `sequential`/`parallel`/`hybrid` aplicada no ato, OTP só em hash com TTL, uso único e limite de tentativas, e pacote de evidência selado (RN-3, RN-5, RN-6, RN-11; `apps/api/src/modules/signatures/`, testes `otp.test.ts`, `evidence.test.ts` e `signatures-db.test.ts`).
- **Estado de preparação:** `bloqueado` (G-LEGAL-ESIGN `abierto`; G-LEGAL-ASM `abierto`; G-LEGAL-OPS `abierto`; decisões pendentes D-1 a D-6, D-8 e D-10).
- **Fontes:** [modulo-workflows-aprobacion-firma-electronica.md](../../product/modulo-workflows-aprobacion-firma-electronica.md); [modulo-firma-electronica-nativa.md](../../engineering/modulo-firma-electronica-nativa.md); [ADR-005](../../architecture/adr/ADR-005-firma-electronica-esign.md); [integracion-firma-actas-rendicion-m10-m32.md](../../product/integracion-firma-actas-rendicion-m10-m32.md); [ADR-019](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md) §3 (HUMAN_ONLY).
- **Controles de fraude:** M36 é o ato de aprovação e firma que M53 bloqueia (R-20: bloqueio do ato). Pontos do mapa: M32 RN-2 depende de M36 `completado`; M46 secretario não firma como consejero (mapa §2.15); M45 movimento sem aprovação M36 (§2.14); M51 RN-4 ativo só com firma M36 (§2.18); M39 OvertimePreApproval via M36 (§2.13). Detalhes em [M53](M53-anti-fraude.md) e no [mapa de fraude](../../archive/2026-12/programa/mapa-superficies-fraude.md).

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> **Jurisdição aplicável:** `CO` (implementação atual). Os demais países entram pelo pacote `country_packs/<CC>/`, conforme a [arquitetura multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md).

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: Ley 527, Ley 675, Ley 1581, COP, America/Bogota, es-CO; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

## 1. Escopo

Entra:
- Motor de aprovação: `SINGLE`, `DUAL`, `TRIPLE`, `BOARD_ALL`, `BOARD_MAJORITY`, `BOARD_QUORUM` (quórum vinculado a M10).
- Ordem de assinatura: `sequential`, `parallel`, `hybrid`.
- Envelope de firma: desenho, texto ou imagem; OTP por canal; selo de evidência (hash do PDF, IP, user agent, timestamp).
- Pacote de evidência e download por quem tem permissão.
- API `/v1/sign/*` e plantillas de documento.
- Substituição do `ApprovalRecord` fixture por modelo real.

Não entra:
- Certificado de assinatura qualificada própria da GestiaPH (CSD; D-8).
- Integração com ZapSign ou DocuSign (D-9; ADR-005 define a nativa).
- Notificação judicial (D-10).
- Aprovações de pessoal além do fluxo de M39 (via M36 só o pré-aprovado).

## Jurisdição (multi-país)

- Jurisdição aplicável: `CO`.
- Específico da Colômbia: Ley 527 de 1999 (mensagens de dados e firma); Ley 675 de 2001 (assembleia e quórum, via M10); Ley 1581 de 2012 (custódia de PDF e evidências); valores em `COP` em `amount_minor`.
- Reaproveitável: motor de fluxo, OTP, selo, pacote de evidência, RLS de envelope. Níveis de firma e regras de quórum entram por `country_pack` (ADR-017), não no núcleo.
- Não assumir COP, Ley 527 nem quórum da Ley 675 como universais. Outro país: pacote próprio com regra de validade `[PENDENTE-ASESOR]`.

## 2. Bloqueios

| ID | Bloqueio | Efeito | Fonte | Estado |
| --- | --- | --- | --- | --- |
| G-LEGAL-ESIGN | Validade jurídica da firma nativa (ADR-005); sem notaria; copy sem equivalência notarial | Bloqueia GA de actas e contratos com firma | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) L50 | `abierto` |
| G-LEGAL-ASM | Quórum e validade de assembleia (Ley 675) para `BOARD_QUORUM` e actas de M10 | Bloqueia M10 GA; bloqueia `BOARD_QUORUM` | critico L29 e L132 `en progreso` (conflito: L84 e L111 `abierto`) | `abierto` (regra D-O3 3) |
| G-LEGAL-OPS | Autorização judicial (M22) com `BOARD_MAJORITY` | Bloqueia fluxo judicial | critico L43 | `abierto` |
| G-AGENT-OPS | Agente não aprova (M53 RN-12); `ApprovalRequest` (ADR-019) | Bloqueia exceções de agente | critico L74 `en progreso`; cluster-agentes-integracoes.md:13 `aberto` (conflito) | `abierto` (regra D-O3 3) |

Envelope de firma implementado em 2026-12-14 em `apps/api/src/modules/signatures/` (migration 0136): pendem a entrega real do OTP (D-5) e o pipeline do PDF selado (M36-4).

## 3. Atores e permissões e matriz de partes

Papéis reais: `presidente_consejo`, `consejero`, `tesorero_consejo`, `secretario_consejo` (`apps/api/src/auth/roles.ts:6-19`; `COUNCIL_SHELL_ROLES` em `:25-30`). `FISCAL_OVERSIGHT_ROLES` (`roles.ts:32-35`) inclui `revisor_fiscal` e `accountant`. Papéis citados no documento de produto que não existem no código: `board_member`, `president_board`.

Leitura real: `GET /v1/governance/approvals` e `GET /v1/governance/rendicion-status` aceitam council shell, `admin_ph`, `revisor_fiscal` e `accountant`. Criação (`POST /v1/governance/approvals` e `POST /v1/governance/approval-requests`) aceita council shell + `admin_ph`. Voto real: `POST /v1/governance/approvals/:id/vote` só para `presidente_consejo`, `consejero` e `tesorero_consejo` (o `secretario_consejo` lê e redige, nunca vota). Os cinco conjuntos vivem uma única vez na matriz central (`apps/api/src/auth/permission-matrix.ts`, RF-170 #442), consumida pelos handlers, pelo adapter M53 e pelo catálogo OpenAPI.

| Ação | presidente_consejo | consejero | tesorero_consejo | secretario_consejo | admin_ph | revisor_fiscal | legal_external | agente |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Criar fluxo | ✔ | ✔ | ✔ | ✔ | ✔ (cria, não firma como consejo) | ✖ | ✖ | ✖ |
| Votar ou firmar como consejo | ✔ | ✔ | ✔ | ✖ (não firma como consejero, mapa §2.15) | ✖ | ✖ | ✖ | ✖ (RN-12) |
| Ver envelope e pacote | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ (leitura de evidência) | ✔ (M22, quando ligado) | ✖ |
| Cancelar envelope | ✔ | ✖ | ✖ | ✔ | ✖ | ✖ | ✖ | ✖ |
| Corrigir voto | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ (voto é ato humano; M53 RN-12) |

Regras de papel:
- `secretario_consejo` não é `consejero` no mesmo fluxo que ele mesmo redige (mapa §2.15).
- `admin_ph` cria o fluxo e não vota como consejo (segregação).
- Agente não aprova, não firma e não corrige voto. Agente pode criar lembrete e acompanhar prazo (ADR-019).

Humano obrigatório (HUMAN_ONLY, ADR-019 §3): firma de actas, poderes e contratos com validade legal (G-LEGAL-ESIGN). Exceções: `ApprovalRequest` com plazo e dono (ADR-019 item 3); o agente abre, o humano decide.

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Consejo (presidente/consejero/tesorero) | decidir com prova | votar/firmar, ver envelope e pacote | um voto por votante; conflito declarado (M34) | envelope do conjunto | aprovar/rejeitar | — | impugnar ato sem quórum |
| Secretario_consejo | fluxo bem montado | criar fluxo, ver pacote | não firma como consejero | envelope | criar fluxo | — | via presidente |
| Admin_ph | aprovação executável | criar fluxo (não firma como consejo) | executar só o aprovado | envelope | criar | — | via consejo |
| Residente/copropietário | ato legítimo da assembleia | ver resultado aprovado | — | resultado publicado | assembleia (M10) | cota (D20) | PQRS/assembleia |
| Revisor fiscal/legal_external | evidência íntegra | leitura de evidência (M22 quando ligado) | sigilo | pacote autorizado | parecer próprio | honorário fora do app (D20) | via consejo |
| Agente | — | nunca votar/firmar (RN-12, HUMAN_ONLY) | preparar pacote p/ humano | rascunho atribuído | — | — | humano decide |
| Plataforma (GestiaPH) | selo de evidência verificável | — | hash/IP/timestamp; sem certificado qualificado próprio | métricas de envelope | — | custo da operação | — |

## 4. Histórias e regras de negócio

Histórias:
- US-1: como `presidente_consejo`, quero um fluxo `DUAL` para contratos, para que dois consejeiros assinem sem repetição.
- US-2: como `consejero`, quero votar uma vez e ver o estado do fluxo, para não duplicar voto.
- US-3: como `secretario_consejo`, quero o envelope de acta com ordem `sequential`, para firmar após o presidente.
- US-4: como `revisor_fiscal`, quero o pacote de evidência de um ato, para auditar.
- US-5: como `admin_ph`, quero criar um fluxo sem votar nele, para manter a segregação.
- US-6: como membro do `consejo`, quero ser notificado dos atos de risco elevado avaliados por M53 antes de produzirem efeito e votar para autorizar ou não, para decidir antes do prejuízo.

Regras de negócio:
- M36-R001 (RN-1): cada modo tem regra de conclusão. `SINGLE`: 1 aprovação. `DUAL`: 2 pessoas distintas. `TRIPLE`: 3 pessoas distintas. `BOARD_ALL`: todos os elegíveis; um rechazo detém o fluxo. `BOARD_MAJORITY`: percentual configurado (50%+1 ou 2/3) `[PENDENTE-ASESOR]` quanto ao quórum de lei. `BOARD_QUORUM`: quórum de M10.
- M36-R002 (RN-2): voto e firma são por `person_id` único por fluxo. Mesmo usuário conta uma vez (critério de aceite T-3). Correção do modelo fixture: ver RN-7.
- M36-R003 (RN-3): `sequential`: a etapa N só abre quando a N-1 está `signed`. `parallel`: todos ao mesmo tempo. `hybrid`: grupos sequenciais com etapas paralelas dentro. Ordem default: D-3.
- M36-R004 (RN-4): rechazo parcial em `BOARD_MAJORITY` não encerra o fluxo; em `BOARD_ALL` encerra (D-4).
- M36-R005 (RN-5): envelope `completed` só com todas as etapas assinadas e evidência selada. Nenhuma assinatura após `completed`, `declined` ou `expired`.
- M36-R006 (RN-6): OTP tem uso único e TTL. Guarda hash, não o código (ver seção 5).
- M36-R007 (RN-7): `ApprovalRecord` atual (fixture) vira `approval_flow` + `approval_vote`. Voto repetido não incrementa contagem (T-3).
- M36-R008 (RN-8): `ApprovalRequest` (exceção de agente, ADR-019) é entidade distinta de `approval_record`. Não se mistura com voto humano.
- M36-R009 (RN-9): M32 RN-2: rendição `completed` só com M36 `completado` (409 `signature_not_completed`). M51 RN-4: contrato ativo só com `document.signing.completed` (mapa §2.18). M45: movimento sem aprovação M36 é bloqueado (mapa §2.14). M39: `OvertimePreApproval` via M36 (mapa §2.13).
- M36-R010 (RN-10): valores em `amount_minor` e `currency_code` (`COP` no contrato `amountCop` atual é legado; migração em M36-1).
- M36-R011 (RN-11): pacote de evidência inclui hash do PDF original, hash do PDF selado, IP, user agent, timestamp e OTP hash. Não inclui OTP em claro.
- M36-R012 (RN-12): M36 consome `fraud.alert.opened.v1` (M53) e abre um fluxo `module_ref` M53 em `BOARD_MAJORITY` (D-11), notifica todos os membros do consejo (M6) e exige ciência registrada. O ato já está retido por M53 desde o pedido (avaliação preventiva, M53 RN-28). Membro com vínculo com o ato é excluído do voto e fica registrado. O quórum e o percentual vêm de `quorum_rule`, configurável pela regra do consejo. Sem quórum no prazo, o fluxo expira e o ato fica retido. M36 emite `governance.approval.completed.v1` e M53 libera ou mantém a retenção. Requisito do Julio, 2026-12-10.
- M36-R013 (RN-13) (consumo único, decisão CEO 2026-12-10): toda aprovação está ligada a `(subject_type, subject_id)` e é consumida exatamente uma vez pelo ato que autoriza, na mesma transação desse ato. Aprovação pendente ou rejeitada, de outro sujeito, de outra copropiedad ou já consumida não autoriza o ato. Ato sem sujeito válido é recusado (`invalid_subject`). O consumo é append-only para o papel da aplicação.

## 5. Modelo de dados

Implementado (Postgres, migration 0126):
- `approval` é a tabela de fluxo (`approval_flow` da spec) sob o nome histórico: M16/M51 (documentos), M23 (patrimônio), M26 (seguros) e M53 (fraude) a consultam no código entregue, e as tabelas de consumo por ato (`document_approval_use`, `asset_decommission_approval_use`, `insurance_approval_use`, `fraud_council_consumption`, `approval_consumption`) guardam `approval_id`; renomeá-la exigiria mudar todos esses módulos sem ganho funcional. Decisão registrada na emenda de 2026-12-14 do [ADR-005](../../architecture/adr/ADR-005-firma-electronica-esign.md). Colunas do fluxo: `mode`, `signature_order` (`order` é palavra reservada), `quorum_rule jsonb`, `currency_code`, `created_by`, `decided_at`, além de `subject_type`/`subject_id`.
- `approval_vote`: `vote` (`approve|reject|abstain`), `person_id uuid` (quando o id de sessão é uuid) e `ip_hash char(64)` (SHA-256 do IP, nunca o IP), unique por votante e unique parcial por `person_id`.
- `approval_record`: decisão do fluxo, uma por aprovação (`pending|approved|rejected`, `decided_at`).
- `approval_request`: exceção de agente (RN-8), entidade separada do voto humano (`owner_person_id`, `subject_type/id`, `mode`, `signature_order`, `reason`, `due_at`, `status`).
- `listApprovals`, `createApproval`, `castApprovalVote`, `createApprovalRequest` em `apps/api/src/modules/governance/store.ts`. Contrato: `packages/contracts/src/governance.ts` (`approvalRecordSchema` com `mode`, `order`, `subject_type/id`; corpos `approvalCreateRequestSchema`, `approvalVoteRequestSchema`, `approvalRequestCreateRequestSchema`).
- `sign_envelope`: envelope do ato de firma (`approval_id` opcional com FK composta a `approval`, `document_id` opcional, `document_sha256` do PDF original, `status`, `signature_order`, `expires_at`, `created_by`, `sent_at`/`completed_at`/`declined_at`). `sign_signer`: um por pessoa (`person_id` texto como em `approval_request.owner_person_id`), `order_index`, `status`, estado do OTP (`otp_hash char(64)`, `otp_expires_at`, `otp_used_at`, `otp_attempts`) e a evidência da assinatura (`ip_hash`, `user_agent_hash`, `signature_kind`, `signature_ref`). `sign_evidence`: pacote selado do envelope (`original_pdf_sha256`, `sealed_pdf_sha256`, `sealed_at`), append-only para o papel da aplicação (sem UPDATE/DELETE). Todas na migration `0136_m36_sign_envelope.sql`, com RLS ENABLE+FORCE, política `<tabela>_tenant_isolation` TO `gestiaph_app` e grants mínimos (regra C).
- `createSignEnvelope`, `sendSignEnvelope`, `issueSignerOtp`, `signEnvelopeAsSigner`, `declineSignEnvelope`, `getSignEvidencePackage` e `expireSignEnvelope` em `apps/api/src/modules/signatures/store.ts`; OTP em `otp.ts` (HMAC com segredo do servidor, TTL e limite de tentativas), selo em `evidence.ts` e entrega em `otp-delivery.ts` (porta; stub até D-5). Contrato: `signEnvelopeCreateRequestSchema`, `signEnvelopeSignRequestSchema`, `signEnvelopeDeclineRequestSchema` e `evidencePackageResponseSchema` em `packages/contracts/src/governance.ts`.

Widget: `apps/api/src/modules/council/handlers.ts` — bloco `widgets` de `handleCouncilDashboardSummary` (`pending_approvals_m36`, de `countPendingApprovals` no Postgres).

Planejado:

| Tabela | Colunas principais (nome, tipo, nulo, PII) | Chave de tenant | `country_code` | Índices e unicidade |
| --- | --- | --- | --- | --- |
| `approval_flow` | `id uuid`; `coproperty_id uuid`; `management_company_id uuid` nulo; `module_ref text`; `mode text` (SINGLE, DUAL, TRIPLE, BOARD_ALL, BOARD_MAJORITY, BOARD_QUORUM); `order text` (sequential, parallel, hybrid); `quorum_rule jsonb`; `amount_minor bigint` nulo; `currency_code char(3)`; `status text`; `created_by uuid` | `coproperty_id` | sim | índice (`coproperty_id`, `status`) |
| `approval_vote` | `id uuid`; `approval_flow_id uuid`; `person_id uuid` (PII sim); `vote text` (approve, reject, abstain); `voted_at timestamptz`; `ip_hash char(64)` (PII sim, hash) | `coproperty_id` | sim | unique (`approval_flow_id`, `person_id`) |
| `approval_record` | `id uuid`; `approval_flow_id uuid`; `status text` (pending, approved, rejected); `decided_at timestamptz` nulo | `coproperty_id` | sim | unique (`approval_flow_id`) |
| `approval_request` | `id uuid`; `coproperty_id uuid`; `requested_by_agent_id uuid`; `owner_person_id uuid`; `due_at timestamptz`; `status text`; `reason text` | `coproperty_id` | sim | índice (`owner_person_id`, `status`) |
| `sign_envelope` | `id uuid`; `coproperty_id uuid`; `approval_flow_id uuid` nulo; `document_id uuid`; `status text` (draft, sent, completed, declined, expired); `expires_at timestamptz`; `created_by uuid` | `coproperty_id` | sim | índice (`coproperty_id`, `status`) |
| `sign_signer` | `id uuid`; `sign_envelope_id uuid`; `person_id uuid` (PII sim); `order_index int`; `status text`; `otp_channel text`; `otp_hash char(64)`; `otp_expires_at timestamptz`; `otp_used_at timestamptz` nulo | `coproperty_id` | sim | unique (`sign_envelope_id`, `person_id`) |
| `sign_signature` | `id uuid`; `sign_signer_id uuid`; `signature_kind text` (drawn, typed, image); `signature_object_ref text` (storage, não o binário); `signed_at timestamptz`; `ip_hash char(64)` (PII sim, hash); `user_agent_hash char(64)` | `coproperty_id` | sim | unique (`sign_signer_id`) |
| `sign_evidence` | `id uuid`; `sign_envelope_id uuid`; `original_pdf_sha256 char(64)`; `sealed_pdf_sha256 char(64)`; `sealed_at timestamptz`; `evidence_object_ref text` | `coproperty_id` | sim | unique (`sign_envelope_id`) |

Índices de idempotência: voto por `person_id` único; assinatura por `sign_signer_id` único; `sign_evidence` por envelope único. Escrita com `Idempotency-Key` em voto, envio e conclusão.

Nota (2026-12-14): as tabelas `sign_envelope`, `sign_signer` e `sign_evidence` já existem (migration 0136, ver acima). A assinatura mora em `sign_signer` (não há `sign_signature` separada nesta fatia). `Idempotency-Key` em envio/conclusão segue pendente.

RLS implementada em `sign_envelope`, `sign_signer` e `sign_evidence` por `coproperty_id` (G-TENANT; ENABLE+FORCE, política TO `gestiaph_app`, regra C). Guarda de dados pessoais: `person_id`, `ip_hash` e `user_agent_hash` são PII; OTP só como hash; PDF e evidência ficam em storage com retenção (seção 8).

## 6. API

Existente:
- `GET /v1/governance/approvals` (filtro RF-174 `?subject_type=&subject_id=`; par incompleto ou `subject_type` inválido → 422 `invalid_subject`, nunca lista sem filtro). Papéis (matriz central, `auth/permission-matrix.ts`): council shell, `admin_ph`, `revisor_fiscal`, `accountant`.
- `POST /v1/governance/approvals/:id/vote`. Papéis: `presidente_consejo`, `consejero`, `tesorero_consejo` (o `secretario_consejo` lê e redige, nunca vota).
- `POST /v1/sign/envelopes` (criar), `POST /v1/sign/envelopes/:id/send`, `POST /v1/sign/envelopes/:id/otp` (emitir OTP do signatário), `POST /v1/sign/envelopes/:id/sign`, `POST /v1/sign/envelopes/:id/decline` e `GET /v1/sign/envelopes/:id/evidence-package` (`apps/api/src/modules/signatures/handlers.ts`; papéis na seção 3). O código OTP nunca vai na resposta: é entregue pela porta `otp-delivery.ts` (stub até D-5).
- Erro atual de papel: 403 `forbidden_role`.

Planejada (as rotas `/v1/sign/*` da tabela já existem desde 2026-12-14; o resto segue sem rota):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| POST | `/v1/sign/envelopes` | `presidente_consejo`, `secretario_consejo`, `admin_ph` (não vota) | `document_id`, `mode`, `order`, `signers[]` | envelope | 422 `invalid_mode`; 409 `document_locked` |
| POST | `/v1/sign/envelopes/:id/send` | criador | — | envelope `sent` | 409 `envelope_not_draft` |
| POST | `/v1/sign/envelopes/:id/sign` | signatário (humano) | `otp`, `signature` | assinatura | 401 `otp_invalid`; 410 `otp_expired`; 409 `already_signed`; 409 `envelope_closed` |
| POST | `/v1/sign/envelopes/:id/decline` | signatário (humano) | `reason` | envelope `declined` | 409 `envelope_closed` |
| POST | `/v1/governance/approvals/:id/vote` | consejo (humano) | `vote` | `approval_vote` | 409 `already_voted` (RN-2); 403 `forbiddenRole` |
| GET | `/v1/sign/envelopes/:id/evidence-package` | `revisor_fiscal`, criador, consejo (leitura) | — | pacote (RN-11) | 403; 409 `signature_not_completed` |
| POST | `/v1/governance/approval-requests` | agente (abre) | `reason`, `owner_person_id`, `due_at` | `approval_request` | 422 `owner_required` |

Nota: os caminhos `/v1/sign/*` vêm de [modulo-firma-electronica-nativa.md](../../engineering/modulo-firma-electronica-nativa.md). Não há handler em `apps/api/src/signatures/` (não existe). Erro `409 signature_not_completed` é o contrato usado por M32 (RN-2).

## 7. Eventos

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
| --- | --- | --- | --- | --- |
| `governance.approval.voted.v1` | M36 | M36 (fluxo), M37 (uso) | `approval_id`, `voter`, `vote`, `new_status`, `module_ref`, `subject_type`, `subject_id`; nome anterior `approval.voted` (inválido no padrão de 3 segmentos do event store) | outbox |
| `governance.approval.completed.v1` | M36 | M32, M45, M51, M39, M53 | `approval_flow_id`, `module_ref`, `decision` (approved ou rejected; sem nomes de votantes); nome anterior `approval.completed` | outbox |
| `governance.approval.decided.v1` | M36 | M35, M45, M51, M53 | `approval_id`, `module_ref`, `decision`, `subject_type`, `subject_id` — a decisão ancorada no objeto aprovado (RF-174 #446), emitida na mesma transação do fechamento | outbox |
| `sign.envelope.created.v1` | M36 | M37 | `sign_envelope_id`, `document_id` | outbox |
| `sign.envelope.completed.v1` | M36 | M32, M46, M51 | `sign_envelope_id`, `sealed_pdf_sha256` | outbox |
| `sign.envelope.declined.v1` | M36 | M36 (fluxo), M37 | `sign_envelope_id`, `reason` (sem PII) | outbox |
| `sign.envelope.expired.v1` | M36 | M36 (fluxo), M6 (alerta ao criador) | `sign_envelope_id`, `expires_at` | outbox |
| `governance.approval.created.v1` | M36 | nenhum registrado em código (verificado 2026-12-17) | `approval_id`, `title`, `module_ref`, `mode`, `order`, `subject_type`, `subject_id` (`governance/store.ts:244`) | outbox |
| `document.signing.completed` | M36 | M51 (RN-4) | `document_id`, `sign_envelope_id` | **não emitido em código (drift, verificado 2026-12-17)**; nome sem sufixo `.v1` |

Sem MQTT para evento de aprovação. Conclusão e rechazo sempre por outbox.

Nome de evento sempre com sufixo `.v1` (catálogo e outbox). O `audit_log` grava a ação sem versão (ex.: `approval.voted`, `sign.envelope.created`); isso não é nome de evento.

Implementado (2026-12-14, sufixo `.v1` exigido pelo event store): `sign.envelope.created.v1`, `sign.envelope.sent.v1`, `sign.envelope.signed.v1`, `sign.envelope.completed.v1`, `sign.envelope.declined.v1` e `sign.envelope.expired.v1`, no stream `sign:<coproperty_id>`. Nenhum payload leva OTP, IP, user agent ou identificador de pessoa.

## 8. Requisitos não funcionais

- Validade e formato: firma nativa conforme ADR-005; validade jurídica `[PENDENTE-ASESOR]` (Ley 527, G-LEGAL-ESIGN). Copy de UI não promete equivalência notarial.
- Moeda: `COP` e `currency_code char(3)`; `amount_minor bigint`.
- Fuso: `America/Bogota` em `signed_at`, `expires_at`, `decided_at`.
- Locale: es-CO em toda UI. Termo "administradora" na UI. Nunca "síndico".
- Retenção: PDF selado e evidência pelo prazo de M34 (RN-7 de M34, D-2 de M34) `[PENDENTE-ASESOR]` (D-6). Custódia de dado pessoal em PDF e evidência: Ley 1581 (Q-3).
- Auditoria: toda criação, envio, assinatura, rechazo, voto e conclusão gera `audit_log` (M34 RN-5).
- Segurança: OTP com TTL curto e uso único; limite de tentativas; token de assinatura de uso único; hash do OTP em banco.
- Disponibilidade: envelope pendente não se perde em queda; job de expiração reprocessa.
- PII: `person_id`, IP e user agent são PII; hash em banco; nunca em log (M37 mascaramento).

## 9. Estado real no repo

- `apps/api/src/auth/roles.ts:6-19`: enum `Role`. `:25-30` `COUNCIL_SHELL_ROLES`. `:32-35` `FISCAL_OVERSIGHT_ROLES`.
- `apps/api/src/modules/governance/handlers.ts`: lista de aprovações (filtro `?subject_type=&subject_id=`, RF-174 #446), criação, criação de `approval_request` e voto — gates pela matriz central (RF-170 #442): quem vota é presidente/consejero/tesorero; leitura inclui council shell, `admin_ph`, `revisor_fiscal` e `accountant`.
- `apps/api/src/app.ts`: `GET /v1/governance/approvals`, `POST /v1/governance/approvals`, `POST /v1/governance/approval-requests`, `POST /v1/governance/approvals/:id/vote`, `GET /v1/governance/rendicion-status`.
- `apps/api/src/auth/roles.ts` + `apps/api/src/auth/permission-matrix.ts` (RF-170 #442): tipos de papel separados por escopo (`PlatformRoleId`, `ManagementCompanyRoleId`, `CopropertyRoleId`, `ROLE_SCOPES`) e a matriz central `PERMISSION_MATRIX` — fonte única dos conjuntos de papéis das rotas de governança, consumida pelos handlers, pelo adapter M53 e pelo catálogo OpenAPI; snapshot em `permission-matrix.test.ts`.
- `apps/api/src/modules/governance/store.ts`: `ApprovalRecord`, `listApprovals` (com filtro por objeto `subjectType`/`subjectId`, RF-174 #446; par incompleto é `invalid_subject`), `createApproval`, `castApprovalVote`, `createApprovalRequest`, `countPendingApprovals` (Postgres). Desde o #543/#544/#545: `insertApprovalFlow` (insert transacional reutilizável por consumidores entre módulos), `hasApprovedRendicionApproval` (porta M32: só há rendición completada com fluxo M32 aprovado no tenant; o handler responde 409 `signature_not_completed` sem ele e 200 `completada` com ele), `getVerifiedApprovalRecord` (leitura tenant-scoped do registro que o M45 exige acima do threshold) e `findApprovalInTx`; o voto do proponente de um fluxo M53 é recusado no `castApprovalVote` (membro vinculado, RN-12) e o evento `governance.approval.completed.v1` carrega `module_ref`/`decision` além de `approval_id`/`status`.
- `apps/api/src/modules/fraud/council-adapter.ts` (#545): adapter M36 real da porta M53 — abre o voto `BOARD_MAJORITY`/`module_ref M53` (subject `fraud_hold/<hold id>`, maioria dos elegíveis excluindo o proponente) na transação da avaliação, grava `notification_request` (dedupe `fraud.alert.opened.v1:<hold id>`, `source_event_id` = evento do alerta) e um `delivery_attempt` in-app por membro do consejo; sem elegíveis, não abre nada (fail-closed). O `module_ref` M53 exige a migration `0139_m36_m53_approval_module_ref.sql` (só o CHECK; regra C sem policy nova).
- `apps/api/src/modules/council/handlers.ts` — bloco `widgets` de `handleCouncilDashboardSummary`: widget `pending_approvals_m36`.
- `packages/contracts/src/governance.ts`: `approvalRecordSchema` (com `mode`, `order`, sujeito), schemas de corpo de criação, voto e `approval_request`.
- `apps/api/src/modules/signatures/`: envelope, signatários, OTP, selo e pacote de evidência (`store.ts`, `handlers.ts`, `otp.ts`, `evidence.ts`, `otp-delivery.ts`).
- Não existe: `sign_signature` separada (a assinatura mora em `sign_signer`), entrega real do OTP (D-5 pendente), pipeline de PDF que produza o PDF selado (o hash selado cobre o manifesto canônico de evidência) e uma tabela separada `approval_flow` (o fluxo mora em `approval`; ver §5).
- ADR-005 (`docs/architecture/adr/ADR-005-firma-electronica-esign.md`): decisão nativa; envelope de firma implementado em 2026-12-14 (estado de implementação no ADR).

Estado de evidência: `parcial` (núcleo de aprovação/voto em Postgres; envelope de firma persistido com OTP em hash e evidência selada; entrega do OTP e PDF selado pendentes).

## 10. Testes

Especificação de aceite. Desde 2026-12-14, T-3, T-5 (assinatura), T-6, T-7 e T-10 têm teste real em `apps/api/src/modules/signatures/signatures-db.test.ts` (HTTP + Postgres, via `scripts/test-db.sh`) e em `domain.test.ts`, `otp.test.ts` e `evidence.test.ts`; T-8 tem teste real em `apps/api/src/modules/governance/rendicion-gate-db.test.ts` (#543: sem fluxo M32 aprovado, 409 `signature_not_completed`; aprovado, 200 `completada`; outro tenant não completa) e T-11 em `apps/api/src/modules/fraud/council-adapter-db.test.ts` (#545: voto M53 aberto na avaliação, todos os membros notificados via M6, proponente recusado no voto, `governance.approval.completed.v1` emitido e liberação única pela M53). T-1, T-2, T-4 e T-9 seguem pendentes ou cobertos só no domínio.

- T-1 (RN-1, modo DUAL): dois votos de pessoas distintas concluem; um voto não conclui. Falha se concluir com um voto.
- T-2 (RN-2, RN-7): mesmo `person_id` votando duas vezes recebe 409 `already_voted` e conta uma vez. Falha se contar duas vezes.
- T-3 (RN-3): `sequential`: o signatário N recebe 409 antes de N-1 assinar. Falha se abrir fora de ordem.
- T-4 (RN-1, BOARD_ALL): um rechazo encerra o fluxo como `rejected`. Falha se continuar.
- T-5 (RN-5): assinatura após `completed` recebe 409 `envelope_closed`. Falha se aceitar.
- T-6 (RN-6): OTP usado uma vez; segundo uso recebe 401; OTP expirado recebe 410. Falha se aceitar reuso.
- T-7 (RN-11): pacote de evidência tem os dois hashes e não contém OTP em claro. Falha se contiver.
- T-8 (RN-9, M32): rendição sem M36 `completado` recebe 409 `signature_not_completed`. Falha se publicar.
- T-9 (RN-8, ADR-019): agente chamando voto ou firma recebe 403. Falha se votar.
- T-10 (G-TENANT): consejo do conjunto A não vê envelope do conjunto B. Falha se vazar.
- T-11 (RN-12, M53 RN-28): ato retido por M53 desde o pedido abre fluxo M53 com todos os membros do consejo notificados, membro vinculado não vota, `quorum_rule` configurável aplica o quórum, sem quórum o ato segue retido. Falha se algum membro não for notificado ou se o ato for liberado sem `governance.approval.completed.v1`.
- T-12 (RN-13): consumo único. Testes em `consumption-store.test.ts`: consumo único com `consumedAt`; segundo consumidor recebe `approval_already_consumed`; rollback do ato desfaz o consumo; pendente recusada; sujeito divergente e sujeito vazio recusados; aprovação sem sujeito nunca casa; outra copropiedad não lê nem consome (RLS, probe cross-tenant); corrida entre dois consumidores deixa um vencedor; UPDATE e DELETE negados ao papel da aplicação; CHECK do par sujeito, sujeito imutável após definido e catálogo (RLS forçado, política, UNIQUE) em `consumption-guards.test.ts`, com mutação revertida que remove a UNIQUE. Falha se o consumo aceitar um segundo uso ou um sujeito diferente.

## 11. Debate e decisões

Debate simulado com a equipe completa. É simulação, não decisão do CEO. Papel sem fonte no módulo: `[INFERÊNCIA]`.

| Papel | Posição | Risco | Condição |
| --- | --- | --- | --- |
| CEO | Firma nativa é diferencial, sem prometer validade notarial. | Vender firma como notarial. | Copy sem equivalência (D-2); G-LEGAL-ESIGN antes de GA. |
| CTO | Motor e evidência no núcleo; OTP com hash; RLS em envelope. | Voto sem identidade (fixture atual). | RN-2 e T-2 antes de sair de fixture. |
| SD | Modos de aprovação como tabela `approval_flow.mode`, não código por caso. | Regra de quórum codificada. | `quorum_rule` em jsonb validado (RN-1). |
| SA | Envelope e evidência em storage separado do banco; hashes no banco. | Volume de PDF. | Retenção em D-6. |
| DP | Dado de signatário, IP e user agent são PII; hash em banco. | Vazamento de IP. | Hash e retenção (seção 8). |
| CPO | Fluxo de assinatura com um passo claro para o consejero. | Fricção de OTP. | OTP por canal confirmado (D-5). |
| CFO | Valores em `COP` com `amount_minor`; `amountCop` legado a migrar. | Valor em float. | RN-10. |
| COO | Prazo de expiração com dono; sem assinatura órfã. | Envelope parado sem dono. | `expires_at` e alerta (seção 7). |
| CMO | Copy não promete firma notarial. | Claim jurídico. | Copy revisada (D-2). |
| CHRO | Aprovação de pessoal via M39 e M52; sem cargo redefinido aqui. | Papel duplicado. | Cargos em M52 (referência). |
| CCO | Consejo e administradora como clientes; sem canal novo. | Canal de OTP sem contrato. | D-5 (canal) decidido. |
| CCS | Suporte não vê OTP nem pacote de consejero. | Suporte com acesso indevido. | Papel de suporte sem leitura de evidência. |
| CSO | Voto e firma são superfície de fraude (M53). | Voto duplicado, OTP reutilizado. | RN-2, RN-6, T-2, T-6 e mapa §2.13–2.18. |
| Legal | Ley 527 e Ley 675 sem parecer. Validade de firma e quórum com asesor. | Ato sem validade. | `[PENDENTE-ASESOR]` (Q-1, Q-2). |
| Crítico | Voto fixture (`castApprovalVote`) é contagem sem identidade; firma sem validade; nomes de papel divergentes. | Aprovação falsa. | C-1 a C-4 tratadas; sem liberação. |

Decisões (D-n):

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Modelo de firma nativa ADR-005 para envelope, OTP e selo | ADR-005; modulo-firma-electronica-nativa.md | aceita (técnica); validade jurídica pendente asesor (Q-1) |
| D-2 | Copy de firma sem equivalência notarial | G-LEGAL-ESIGN | pendente asesor |
| D-3 | Ordem default: `sequential` ou `parallel` | modulo-workflows-aprobacion-firma-electronica.md L31–37 | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): ordem padrão sequencial: menos surpresa para o signatário; paralelo como opção |
| D-4 | `BOARD_ALL`: um rechazo veta o fluxo | modulo-workflows-aprobacion-firma-electronica.md | pendente CEO |
| D-5 | Canal de OTP (SMS, e-mail ou WhatsApp) por país | ADR-017; M34 | pendente CTO + CCO |
| D-6 | Retenção do PDF selado e da evidência | Ley 1581 | pendente asesor |
| D-7 | Dedupe de voto e firma por `person_id` | RN-2; T-2 | aceita (critério de aceite) |
| D-8 | Certificado de assinatura qualificada próprio da GestiaPH (CSD) fora do sistema | seção 1 e 14 | pendente CEO (dono CEO + asesor) |
| D-9 | Integração com ZapSign ou DocuSign fora do sistema (ADR-005 define a nativa) | ADR-005 | aceita |
| D-10 | Notificação judicial fora do sistema | seção 1 e 14 | pendente CEO (dono CEO + asesor) |
| D-11 | Ato de risco elevado avaliado por M53 antes do efeito abre votação do consejo: `BOARD_MAJORITY` com ciência de todos, quórum por `quorum_rule` configurável conforme a regra do consejo, sem quórum o ato fica retido; alternativa `BOARD_ALL`. | requisito Julio 2026-12-10; M53 D-19; RN-12 | `[DECIDIDO-CEO 2026-12-10, revogável]` `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` |

Objeções do Crítico (C-n):
- C-1: `castApprovalVote` conta voto sem identidade. Ação: RN-2, RN-7, T-2, M36-6.
- C-2: firma sem validade jurídica validada. Ação: G-LEGAL-ESIGN, D-2, Q-1.
- C-3: nomes de papel divergentes (`board_member`, `president_board` no documento vs `consejero`, `presidente_consejo` no código). Ação: seção 3 usa o código.
- C-4: `ApprovalRequest` (agente) e `ApprovalRecord` (voto) confundidos. Ação: RN-8; entidades separadas.

## 12. Perguntas abertas

| # | Pergunta exata | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | Qual nível de firma e validade a Ley 527 exige para acta, contrato e poder? `[PENDENTE-ASESOR]` | asesor legal | antes de M36-1 |
| Q-2 | O quórum de consejo (`BOARD_QUORUM`) segue M10 e a Ley 675? Qual percentual vale por tipo de ato? `[PENDENTE-ASESOR]` | asesor legal + CEO | antes de M36-2 |
| Q-3 | Base legal e prazo de custódia de PDF e evidência de firma (Ley 1581). `[PENDENTE-ASESOR]` | asesor legal | antes de M36-4 |
| Q-4 | Fechar `ApprovalRequest` como entidade de exceção do agente (ADR-019 item 3)? | CTO | antes de M36-5 |
| Q-5 | Rechazo parcial em `BOARD_MAJORITY` encerra ou só registra? | CEO | antes de M36-2 |

## 13. Riscos e dependências

1. Validade jurídica da firma nativa (G-LEGAL-ESIGN). Mitigação: D-2, Q-1, sem GA de acta.
2. Voto fixture sem identidade (C-1). Mitigação: M36-6 antes de sair de fixture.
3. Dependência de M10 (quórum) e M34 (trilha). Mitigação: Q-2, M34-1.
4. Conflito G-LEGAL-ASM (M10 GA). Mitigação: registrado; não resolvido aqui.
5. Papéis divergentes entre documento e código. Mitigação: seção 3 e C-3.

## 14. Fora de escopo

- Certificado de assinatura qualificada própria (D-8; dono CEO + asesor; `pendente CEO`).
- Integração com ZapSign ou DocuSign (D-9; `aceita`, ADR-005).
- Notificação judicial (D-10; dono CEO + asesor; `pendente CEO`).
- Firma com equivalência notarial (D-2; `pendente asesor`).

## 15. Backlog

| ID | Épica | Entrega | Dependência de gate |
| --- | --- | --- | --- |
| M36-1 | E4 ext. | Modelo `sign_envelope`, `sign_signer`, `sign_signature`, `sign_evidence` com RLS (seção 5) | G-LEGAL-ESIGN; G-TENANT |
| M36-2 | E4 ext. | Motor de fluxo (modos, ordem, quórum) com `approval_flow` e `approval_vote` (RN-1, RN-3, T-1, T-3, T-4) | G-LEGAL-ASM (BOARD_QUORUM); Q-2 |
| M36-3 | E4 ext. | OTP com hash, TTL e token de uso único (RN-6, T-6) | D-5 |
| M36-4 | E5 ext. | Captura de assinatura, selo e pacote de evidência (RN-11, T-7) | G-LEGAL-ESIGN; Q-3 |
| M36-5 | E5 ext. | API `/v1/sign/*` e outbox de eventos (seção 6 e 7; T-8, T-9) | M36-1; M36-2 |
| M36-6 | E4 ext. | Correção de voto duplicado antes de sair de fixture (RN-2, RN-7, T-2, T-10) | M34-1 (trilha) |
| M36-7 | E4 ext. | Fluxo de votação do consejo para ato retido por M53 (US-6, RN-12, T-11, D-11) | M36-2; M53-11; M6 |

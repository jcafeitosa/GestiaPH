# M36 Aprobaciones colegiadas y firma electrónica (GestiaPH Sign): spec técnica
Status: `fixture`. Evidência: aprovações e votos existem só em memória (`apps/api/src/modules/domain/dev-fixtures.ts:130-153`, `:312-333`). Não há motor de fluxo, envelope, firmante, OTP nem pacote de evidência. O diretório `apps/api/src/signatures/` citado em `docs/engineering/modulo-firma-electronica-nativa.md` não existe.
Gates:
- G-LEGAL-ESIGN: aberto, bloqueia GA de actas e contratos (`docs/programa/critico-consolidado.md:50`).
- G-LEGAL-ASM: aberto, bloqueia GA de actas de asamblea (herdado de M10).
- G-LEGAL-OPS: aberto, bloqueia uso de `BOARD_MAJORITY` para autorização judicial (M22).
Fontes: [modulo-workflows-aprobacion-firma-electronica](../../product/modulo-workflows-aprobacion-firma-electronica.md), [modulo-firma-electronica-nativa (engenharia)](../../engineering/modulo-firma-electronica-nativa.md), [ADR-005](../../architecture/adr/ADR-005-firma-electronica-esign.md), [integracion-firma-actas-rendicion-m10-m32](../../product/integracion-firma-actas-rendicion-m10-m32.md), [catalogo-modulos](../../programa/catalogo-modulos.md) (linha 73: E4/E5 ext.).

## Escopo
Entra (doc): motor de aprovação `SINGLE`, `DUAL`, `TRIPLE`, `BOARD_ALL`, `BOARD_MAJORITY`, `BOARD_QUORUM`; ordem `sequential`, `parallel`, `hybrid`; captura de firma (desenho, texto, imagem); OTP; pacote de evidência e selo; API `/v1/sign/*`; plantillas.
Não entra: certificado CSD emitido pela GestiaPH; substituir notificação judicial; integração com ZapSign ou DocuSign (ADR-005).
Público: P-ADM, P-COP, P-AUTO, P-CON, P-RES. Shell: DB-D (bandejas «Pendiente su firma» e «Pendiente su voto»), app firmante.

## Atores e permissões
- Papéis reais: `presidente_consejo`, `consejero`, `tesorero_consejo`, `secretario_consejo` (`apps/api/src/auth/roles.ts:25-30`); `revisor_fiscal` e `accountant` em `FISCAL_OVERSIGHT_ROLES` (`:32-35`).
- RBAC real: `GET /v1/governance/approvals` aceita `council`, `admin_ph`, `revisor_fiscal` (`apps/api/src/modules/governance/handlers.ts:13-26`). `POST .../vote` aceita só council (`:29-40`).
- Planejado (doc): `admin_ph` cria solicitud e não firma como consejo; `board_member` firma; `president_board` inicia BOARD_*; `accountant` firma bloques contables; `legal_external` firma expedientes M22. Os nomes do doc (`board_member`, `president_board`) não existem no código; o código usa `consejero` e `presidente_consejo`.

## Capacidades (testáveis)
1. Criar solicitud a partir de PDF ou plantilla, com firmantes, orden e plazo.
2. Aplicar regra de quórum por tipo (`DUAL` exige 2, `TRIPLE` exige 3, `BOARD_MAJORITY` exige % configurável).
3. Impedir transição de `en_firma` a `completado` sem todas as firmas exigidas por `sequential`, `parallel` ou `hybrid`.
4. Rechazo de um firmante em `BOARD_ALL` detém o fluxo.
5. Enviar enlace de firma com token de uso único e TTL.
6. OTP por email ou SMS sem armazenar OTP em claro.
7. Gerar PDF selado com hash, IP, user-agent e timestamp.
8. Publicar versão aprovada em M16 ou M32 somente em `completado`.

## Modelo de dados
Sem tabela. O fixture `ApprovalRecord` (`dev-fixtures.ts:5-15`) tem `votes_required`, `votes_cast`, `status`, `module_ref`. Não tem: envelope, signer, firma, token, OTP, evidência, política `sequential|parallel|hybrid`. `apps/api/src/db/schema.ts` só tem `managementCompanies`, `coproperties`, `memberships`. Não há tabela de firma em `apps/api/db/migrations/`.

## API e contratos
- Real (fixture): `GET /v1/governance/approvals` (`apps/api/src/app.ts:127`), `POST /v1/governance/approvals/:id/vote` (`:130`).
- Contrato: `packages/contracts/src/governance.ts:3-13` (`approvalRecordSchema`, `quorum: double|triple|plenary`). Não cobre enum de ADR-005.
- Não implementado: `POST /v1/sign/envelopes`, `POST /v1/sign/envelopes/:id/send`, `POST /v1/sign/envelopes/:id/sign`, `GET /v1/sign/envelopes/:id/evidence-package` (listadas em `docs/engineering/modulo-firma-electronica-nativa.md`).

## Integrações e eventos
- M10, M16, M22, M32, M13: integração planejada; apenas fixtures.
- M6 e WhatsApp Baileys (opt-in): não implementado (ADR-010 aberto, G-LEGAL-WHATSAPP).
- M34: trilha de auditoria não implementada.
- Eventos planejados via outbox idempotente: `sign.envelope.created|completed|declined|expired`.

## Estado real no repo (evidência)
- `apps/api/src/modules/governance/handlers.ts:29-52`: voto de consejo.
- `apps/api/src/modules/domain/dev-fixtures.ts:321-332`, `castApprovalVote`: incrementa `votes_cast` sem identidade do votante, sem dedupe, sem `sequential`/`parallel`, sem regra de quórum por tipo; `status` vira `approved` ao atingir o número.
- `apps/api/src/modules/council/handlers.ts:35-47`: widget `pending_approvals_m36` via `countPendingApprovals`.
- ADR-005 declara núcleo M36 em E4/E5 ext. e autenticação em E0.

## Critérios de aceite para desenvolvimento
1. `DUAL`: teste com um voto (pendente) e dois votos distintos (completado); dois votos do mesmo usuário contam como um.
2. `sequential`: teste de segundo firmante antes do primeiro negado.
3. `BOARD_ALL`: teste de rechazo de um consejero que bloqueia o fluxo em `rechazado`.
4. OTP: teste de que o valor armazenado é hash, não o código.
5. Token de firma: teste de reuso negado e expiración por TTL.
6. Evidência: teste de que o hash do PDF selado corresponde ao hash no pacote.
7. RLS: teste de leitura cruzada de envelopes entre `coproperty_id`.
8. Substituir o fixture por tabelas: o endpoint de voto deve rejeitar voto duplicado do mesmo `person_id`.

## Riscos e dependências (máx 5)
1. Validade jurídica: copy de nível de firma depende de G-LEGAL-ESIGN (aberto). Não prometer validez sin dictamen.
2. Fixture de voto aceita votos duplicados e não identifica o votante: risco de aprovação falsa se exposta.
3. Retenção de dados 1581 para custódia de PDF e evidência: política pendente.
4. Nomes de papel divergentes (doc `board_member` vs código `consejero`). Alinhar antes de codificar.
5. Dependência de M10 (quórum) e M34 (audit): ambos não implementados.

## Fora de escopo nesta fase
Certificado CSD emitido pela GestiaPH; integração com ZapSign ou DocuSign; notificação judicial; firma qualificada com autoridade certificadora própria.

## Backlog (IDs `M36-<n>`)
- M36-1: modelo `sign_envelope`, `signer`, `signature`, `evidence` com RLS; substituir fixture. E4. G-LEGAL-ESIGN.
- M36-2: motor de aprovação (`SINGLE`, `DUAL`, `TRIPLE`, `BOARD_*`) com `sequential|parallel|hybrid`. E4. G-LEGAL-ESIGN.
- M36-3: token de firma de uso único e OTP com hash. E4. G-LEGAL-ESIGN.
- M36-4: captura de firma e selo do PDF com pacote de evidência. E5. G-LEGAL-ESIGN.
- M36-5: API `/v1/sign/*` e outbox de eventos. E5. Depende de M36-1 e M36-2.
- M36-6: correção de voto duplicado no endpoint de governance antes de sair de fixture. E4. Bloqueante para qualquer uso real.

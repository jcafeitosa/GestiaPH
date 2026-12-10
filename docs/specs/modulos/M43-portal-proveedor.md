# M43 Portal del proveedor: cotizaciones y licitación

> Resoluções jurídicas **provisórias** (não é parecer): `docs/programa/resolucoes-juridicas-provisorias-2026-12-10.md` (PA-xx por tema). Revisão do asesor pendente.

Status de evidência: `fixture`
Preparação: `bloqueado` (G-TENANT, G-LEGAL-ESIGN, G-COMPLIANCE-AUDIT; D-1, D-3 e D-7 pendentes).
Épica: E4 ext. · Catálogo: [catalogo-modulos.md](../../programa/catalogo-modulos.md) (linha 79) · Prioridade: P2
Fontes de produto: [modulo-portal-proveedor-cotizaciones.md](../../product/modulo-portal-proveedor-cotizaciones.md), [wireframes-texto-m43-portal-proveedor.md](../../programa/wireframes-texto-m43-portal-proveedor.md)

## 1. Escopo

**Entra:** convocatoria a proveedores por enlace com token; leitura da convocatoria por token; envío de propuesta em sobre cerrado; apertura controlada pelo consejo com registro em M34; auditoria de cada etapa.

**Não entra:** cadastro de fornecedor (M24); aprovação de ordem de compra ou pagamento (M24, M9, M53); coleta de dados bancários; login de proveedor; avaliação comparativa de propostas (M32-B); assinatura jurídica do contrato (M36, G-LEGAL-ESIGN).

**Público:** proveedor externo sem sessão (token); administradora; consejo; auditoria.

## 2. Bloqueios

| Gate | Estado (`critico-consolidado.md`) | Efeito neste módulo | Evidência |
| --- | --- | --- | --- |
| G-TENANT | `abierto` (D-O3: `:25` diz `en progreso`; `:327` `abierto`) | Isolamento de convocatórias e propostas entre tenants; sem RLS de domínio não há GA | `.github/workflows/ci.yml:63` (job `tenant-rls`) |
| G-VENDOR-PORTAL | `doc cumplido` (`:48`) | Documento de produto aceito; GA exige token + sobre cerrado + M32-B | [modulo-portal-proveedor-cotizaciones.md](../../product/modulo-portal-proveedor-cotizaciones.md) |
| G-LEGAL-ESIGN | `abierto` (`:50`) | Propuesta com valor jurídico de assinatura bloqueada até decisão | [ADR-019](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md) §3 |
| G-COMPLIANCE-AUDIT | `en progreso` (`:79`) | Trilha append-only da apertura depende do controle de auditoria | `critico-consolidado.md:79` |
| G-FIN-RECON | `doc cumplido` (`:45`) | Não bloqueia M43 diretamente; referência para pagamento posterior (M24/M35) | `critico-consolidado.md:45` |
| D-1, D-3 | `pendente CEO` (seção 11) | Rota da API e regra de apertura sem decisão | seção 11 |
| G-VENDOR-PII | `abierto` (verificação de 2026-12-10: defeito não reproduzido no código atual; falta teste de regressão) | Rota `GET /v1/public/vendor-bids/:token` responde só 404, 410 ou 501, sem `coproperty_id` (`apps/api/src/modules/procurement/handlers.ts`; rota em `apps/api/src/app.ts:239`). Fechar com teste de regressão | `apps/api/src/app.ts:239`; `apps/api/src/modules/procurement/handlers.ts` |

## 3. Atores e permissões

Legenda: `✔` permitido; `✖` negado; `✔ com dupla` exige dois papéis distintos (D-3).

| Ação | Proveedor (token) | admin_ph | presidente / secretario consejo | tesorero_consejo | accountant / revisor_fiscal | residente / staff / porteria | Agente (M52/M53) | Estado real |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Ler convocatoria por token | ✔ (token válido, uso não vencido) | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | `fixture` (`app.ts:174-175`) |
| Emitir convocatoria | ✖ | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ (propõe; humano emite) | planejado |
| Enviar propuesta | ✔ (uma vez por token) | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | stub (`procurement/handlers.ts:4-22`) |
| Ver propuestas antes da apertura | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | planejado |
| Abrir sobres | ✖ | ✖ | ✔ com dupla | ✖ | ✖ | ✖ | ✖ (`HUMAN_ONLY` por decisão) | planejado |
| Ver propuestas abertas | ✖ | ✔ | ✔ | ✖ | ✔ (auditoria) | ✖ | ✖ | planejado |
| Criar ficha do proveedor (M24) | ✖ | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ | fora deste módulo |
| Aprovar OC ou pagamento do proveedor | ✖ | ✖ (quem criou a ficha) | ✖ | ✖ | ✖ | ✖ | ✖ | M53 RN-1 |
| Alterar dados bancários do proveedor | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | M53 RN-3 |

## 4. Histórias e regras de negócio

- **US-1** Como proveedor, quero abrir a convocatoria pelo enlace para ver escopo e prazo sem criar conta.
- **US-2** Como administradora, quero emitir convocatórias por token com validade para controlar quem participa.
- **US-3** Como proveedor, quero enviar minha proposta em sobre cerrado para que ninguém a veja antes da apertura.
- **US-4** Como consejo, quero abrir os sobres em ato registrado para dar transparência à licitação.
- **US-5** Como auditoria, quero rastrear emissão, envio e apertura para verificar o processo.

**Regras**

- **RN-1** Token válido por 30 dias e de uso único para envio (`modulo-portal-proveedor-cotizaciones.md`, seção de token). Token vencido ou usado retorna 404 com `bid_not_found`, sem revelar se o token existiu (`procurement/handlers.ts:4-22`).
- **RN-2** Proposta não é visível para ninguém (inclusive administradora) até a apertura registrada (sobre cerrado). Regra de isolamento depende de G-TENANT.
- **RN-3** Cadastro de fornecedor e pagamento são separados. O portal não cria ficha de proveedor de pagamento nem recebe conta bancária; uma proposta aceita gera registro para M24, criado por papel distinto do que aprova OC ou pagamento (mapa C-1, `mapa-superficies-fraude.md:214`; M53 RN-1).
- **RN-4** Apertura exige dupla participação de papéis distintos do consejo (D-3). Registro em M34 `audit_log` append-only (M53 RN-16/RN-17 como padrão de trilha).
- **RN-5** Agente não abre sobres, não aprova propostas e não altera convocatória publicada (ADR-019 §3; M53 RN-12).
- **RN-6** Validade jurídica de proposta recebida por portal e de prazo de cierre: `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` (Q-1).
- **RN-7** Mensagens e datas exibidas em `America/Bogota`, textos em es-CO (seção 8).
- **RN-8** (delegada 2026-12-10, [detalle](../../programa/decisoes-delegadas-onda1-2026-12-10.md)) Identidade do proveedor: **conta global** (Better Auth, e-mail verificado), **separada de `memberships`**. O proveedor não é membro de copropiedad. A permissão é por proposta, não por copropiedad. O acesso por token continua sendo a entrada inicial. Estado: planejado; sem tabela. `memberships_roles_check` não tem papel de proveedor, por isso não se reaproveita `memberships`. Retenção e base legal dos dados do proveedor: [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente].
- **RN-9** (delegada 2026-12-10, [detalle](../../programa/decisoes-delegadas-onda1-2026-12-10.md)) O login de proveedor e o portal autenticado **entram** no M43, por resposta do CEO. Dependem de RN-8 e de G-TENANT.

## 5. Modelo de dados

Só nomes planejados. Nenhuma tabela existe hoje; `apps/api/src/db/schema.ts` contém apenas `managementCompanies`, `coproperties`, `memberships`.

| Tabela | Coluna | Tipo | Nulo | PII | Chave de tenant | `country_code` | Observação |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `vendor_invitations` | `id` | uuid | não | não | | | |
| | `coproperty_id` | uuid | não | não | sim | | |
| | `token_hash` | text | não | não | | | só hash; token nunca persistido em claro |
| | `expires_at` | timestamptz | não | não | | | `now() + 30 days` (RN-1) |
| | `used_at` | timestamptz | sim | não | | | uso único |
| | `contact_email` | text | sim | sim | | | Ley 1581 |
| | `country_code` | char(2) | não | não | | sim | `CO` |
| `vendor_bids` | `id` | uuid | não | não | | | |
| | `coproperty_id` | uuid | não | não | sim | | |
| | `invitation_id` | uuid | não | não | | | FK `vendor_invitations` |
| | `amount_cop` | numeric(18,2) | sim | não | | | moeda por país (seção 8) |
| | `sealed_payload_ref` | text | não | sim | | | referência a armazenamento cifrado |
| | `submitted_at` | timestamptz | não | não | | | |
| | `country_code` | char(2) | não | não | | sim | |
| `bid_openings` | `id` | uuid | não | não | | | |
| | `coproperty_id` | uuid | não | não | sim | | |
| | `opened_by_role_a` / `opened_by_role_b` | text | não | não | | | papéis distintos (RN-4) |
| | `opened_at` | timestamptz | não | não | | | `America/Bogota` na exibição |

**Índices:** `vendor_invitations (coproperty_id, expires_at)`; `vendor_bids (coproperty_id, invitation_id)`.
**Unicidade:** `vendor_invitations (token_hash)`; `vendor_bids (invitation_id)` (uma proposta por token).
**Idempotência:** envio com `Idempotency-Key` (seção 6).

**Evidência de existência:** token fixo em fixture, `apps/api/src/modules/domain/dev-fixtures.ts:298-303` (`demo-vendor-bid-token-a`, `closes_at` 2026-01-20; fixture, não produção).

## 6. API

Rota real e planejada. Divergência de rota registrada (D-1).

| Método | Caminho | Papel | Entrada | Resposta | Erros | Observação |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/v1/public/vendor-bids/:token` (real, `apps/api/src/app.ts:233`, verificado 2026-12-10) | sem sessão (token) | — | **Hoje nunca responde 200**: 404 `bid_not_found` (token inexistente, usado ou vencido), 410 `bid_closed`, 501 para convocatória aberta sem persistência. Não devolve `coproperty_id` (`apps/api/src/modules/procurement/handlers.ts:9-36`, verificado 2026-12-10). A versão anterior desta spec descrevia 200 com `coproperty_id`, e estava errada. | 404 `bid_not_found` | stub; retorna `coproperty_id` (G-VENDOR-PII) |
| POST | `/v1/vendor-invitations` | admin_ph | `scope_title`, `contact_email`, `closes_at` | 201 `vendor_invitation` (sem token em claro na listagem) | 403 `forbidden_role`; 422 | planejado, E4 |
| POST | `/v1/public/vendor-bids/:token/submit` | sem sessão (token) | `amount_cop`, `document_ref` | 201 `vendor_bid` | 404 `bid_not_found`; 409 `already_submitted`; 422 | `Idempotency-Key` obrigatório (proposta é oferta financeira) |
| POST | `/v1/vendor-bids/:id/opening` | presidente ou secretario, em dupla | `opener_role_a`, `opener_role_b` | 200 `bid_opening` | 403 `forbidden_role`; 409 `dual_approval_required` | `Idempotency-Key` obrigatório; D-3 |

Erros de domínio seguem `forbidden_role`, `human_only_action` (M53 §6) quando agente tentar ação `HUMAN_ONLY`.

## 7. Eventos

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
| --- | --- | --- | --- | --- |
| `vendor_invitation.issued.v1` | M43 | M34 (audit), M6 (e-mail ao proveedor) | `event_id`, `invitation_id`, `coproperty_id`, `expires_at` | outbox |
| `vendor_bid.submitted.v1` | M43 | M34, M32-B | `event_id`, `bid_id`, `coproperty_id`, `submitted_at` | outbox |
| `vendor_bid.opened.v1` | M43 | M34, M32-B, M10 (se ato assemblear) | `event_id`, `bid_id`, `coproperty_id`, `opened_at` | outbox |

Payload sem `amount_cop` nem `contact_email` (RN-2; PII).

## 8. Requisitos não funcionais

- **Retenção:** convocatórias e propostas pelo prazo de guarda de documentos do tenant; `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` (Q-2). Dados de contato sob Ley 1581 (G-LEGAL-MSA).
- **Auditoria:** M34 `audit_log` append-only (M53 RN-16/RN-17); trilha inclui token emitido, token usado, apertura.
- **Fuso:** `America/Bogota` para `closes_at` e `opened_at` na exibição.
- **Locale:** es-CO para textos ao usuário (landing de token, carga de propuesta, confirmação com referência `LIC-2026-014`, `W-M43-1` a `W-M43-3`).
- **Limites de taxa:** token público limitado por IP e por token (valor `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` na operação, não fixado aqui).
- **Segurança:** token armazenado só como hash (seção 5); resposta de token inválido sem distinguir expirado de inexistente.

## Jurisdição (multi-país)

- **Jurisdição aplicável:** `CO`.
- **Específico Colômbia:** Ley 675 (regime de copropiedade e decisões do consejo), Ley 1581 (proteção de dados de contato), Ley 527 (validade de mensagem de dados, para G-LEGAL-ESIGN), COP em `amount_cop`, `America/Bogota`.
- **Reaproveitável:** modelo de convocatória por token, sobre cerrado, apertura com dupla e trilha de auditoria.
- **Variável por país:** moeda, identificação fiscal do proveedor (NIT em CO), autoridade de proteção de dados, regime de validade eletrônica. Nenhuma regra assume COP ou NIT como universal.
- **Dados de residentes e fornecedores de outros países:** residência e transferência internacional `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` por país, antes de qualquer expansão.
- **Brasil:** fora do sistema (D-O1); nenhum campo ou regra brasileira.
- **País via pacote:** [ADR-017](../../architecture/adr/ADR-017-external-services-mcp-adapters.md); [multi-pais-nucleo-y-adaptadores.md](../../architecture/multi-pais-nucleo-y-adaptadores.md).

## 9. Estado real no repo

| Item | Evidência | Estado |
| --- | --- | --- |
| Rota pública de convocatória | `apps/api/src/app.ts:174-175` | real (stub) |
| Handler de convocatória com `_note` de stub | `apps/api/src/modules/procurement/handlers.ts:4-22` | real (stub; envio não implementado) |
| Token fixo de demonstração | `apps/api/src/modules/domain/dev-fixtures.ts:298-303` | `fixture` |
| Tabelas de convocatória | `apps/api/src/db/schema.ts` | inexistente |
| Página de proveedor no web | `apps/web/src/App.tsx` (sem rota `/proveedor/invitacion/:token`) | inexistente |
| Wireframes | [wireframes-texto-m43-portal-proveedor.md](../../programa/wireframes-texto-m43-portal-proveedor.md) | spec-only |

## 10. Testes

- **T-1** (US-1, RN-1): token expirado e token já usado retornam 404 `bid_not_found`; defeito plausível: proposta aceita após o prazo.
- **T-2** (US-2, RN-1): `POST /v1/vendor-invitations` por `residente` retorna 403 `forbidden_role`; defeito: convocatória emitida por papel sem mandato.
- **T-3** (US-3, RN-2): consulta de propostas por `admin_ph` antes da apertura retorna 403; defeito: vazamento de sobre cerrado.
- **T-4** (US-3, RN-3): proposta aceita não cria `bank_account` nem campo bancário no registro M24; defeito: pagamento a conta não validada.
- **T-5** (US-4, RN-4): apertura com dois papéis iguais retorna 409 `dual_approval_required`; defeito: apertura por uma pessoa.
- **T-6** (RN-5): agente tentando `POST /v1/vendor-bids/:id/opening` retorna 403 `human_only_action`; defeito: agente abre sobres.
- **T-7** (US-5, RN-4): cada apertura gera linha em `audit_log` e não pode ser atualizada; defeito: trilha reescrita.
- **T-8** (RN-3, seção 7): payload de `vendor_bid.submitted.v1` não contém `amount_cop` nem `contact_email`; defeito: PII em barramento.
- **T-9** (`Idempotency-Key`, seção 6): reenvio com mesma chave não duplica `vendor_bids`; defeito: proposta dupla.

## 11. Debate e decisões

Debate simulado com a equipe completa. Não é decisão do CEO. `[INFERÊNCIA]` marca posição sem fonte no repo ou nos documentos.

| Papel | Posição | Objeção ou condição |
| --- | --- | --- |
| CEO | Portal entra só com token e sobre cerrado (escopo do produto) | Condição: D-1 e D-3 decididos antes de GA |
| CTO | Rota singular ou plural deve ser uma só | Condição: alinhar código e doc (D-1); RLS de domínio antes de sobre cerrado (G-TENANT) |
| SD | Token armazenado como hash; sem token em claro | Condição: T-1 e T-9 como testes de regressão |
| SA | Sobre cerrado exige payload cifrado com referência, não campo em claro | Condição: T-8 e `sealed_payload_ref` |
| DP | Dados de contato de proveedor são PII (Ley 1581) | Condição: retenção `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` (Q-2) |
| CPO | Proveedor sem conta reduz atrito; consejo precisa de rastro | Condição: UX de token com validade visível |
| CFO | Cadastro e pagamento separados (C-1) | Condição: M24 aprova ficha; OC e pagamento por papel distinto (M53 RN-1) |
| COO | Apertura exige agenda do consejo | Condição: dupla participação com papéis distintos (D-3) |
| CMO | `[INFERÊNCIA]` convocatória por enlace pode aumentar participação de proveedores | Sem impacto direto de receita neste módulo |
| CHRO | Sem impacto: não trata cargos de equipe | Motivo: equipe é de M52 |
| CCO | `[INFERÊNCIA]` sem impacto para cobrança de residentes | Motivo: módulo de licitação |
| CCS | Proveedor precisa de canal de dúvida sem sessão | Condição: `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` sobre canal; não confirmado |
| CSO | Token público é superfície de ataque; limite de taxa e resposta uniforme | Condição: RN-1 e limite por IP (seção 8) |
| Legal | Validade de proposta por portal e prazo de cierre sem parecer | Condição: Q-1; G-LEGAL-ESIGN antes de assinatura |
| Crítico | Rota divergente e token fixo podem chegar a produção | C-1: stub `_note` com `coproperty_id` exposto; C-2: apertura sem dupla vira risco de fraude (mapa C-1); C-3: GA sem G-TENANT repete o incidente de vazamento entre tenants |

**Decisões**

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Rota pública: singular ou plural, uma só | `app.ts:174` vs doc | `aceita` (CEO, 2026-12-10): rota no plural (`vendor-bids`) (doc adota plural = código; confirmação do dono) |
| D-2 | Emissão de convocatória: somente admin_ph | `modulo-portal-proveedor-cotizaciones.md` | aceita |
| D-3 | Apertura: dois papéis distintos do consejo (presidente e secretario) | M32-B; M53 RN-11 | CEO 2026-12-10: abertura por dois papéis distintos do consejo (presidente e secretario); pendente asesor · **Delegada 2026-12-10:** regra de produto de dois papéis distintos mantida; validade legal e ata seguem com o asesor ([detalhe](../../programa/decisoes-delegadas-onda1-2026-12-10.md)) |
| D-4 | Token 30 dias, uso único | `modulo-portal-proveedor-cotizaciones.md` | aceita |
| D-5 | Dados bancários fora do portal; cadastro e pagamento separados | `mapa-superficies-fraude.md:214`; M53 RN-1, RN-3 | aceita |
| D-6 | Proposta aceita gera registro M24 e não pagamento | `modulo-portal-proveedor-cotizaciones.md` (doc exclui pagamento) | aceita |
| D-7 | Login de proveedor e portal autenticado fora do módulo | `modulo-portal-proveedor-cotizaciones.md`; §1 | `aceita` (CEO, 2026-12-10): login de proveedor e portal autenticado entram no M43 · **Delegada 2026-12-10:** identidade separada: conta global de proveedor com permissão por proposta, fora de `memberships` ([detalhe](../../programa/decisoes-delegadas-onda1-2026-12-10.md)) |
| D-8 | Brasil fora do sistema (D-O1); demais países por pacote de país | Jurisdição desta spec; ADR-017; D-O1 | `aceita` |

## 12. Perguntas abertas

| ID | Pergunta | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | A proposta enviada por portal tem validade jurídica como oferta em copropiedade (Ley 675, Ley 527), e qual é o prazo de cierre válido? | asesor | antes de M43-4 |
| Q-2 | Qual é o prazo de retenção de convocatórias e propostas, e a base legal de tratamento de contato de proveedor? | asesor | antes de M43-2 |
| Q-3 | A apertura exige presença de quais papéis do consejo, e a ata precisa de assinatura (G-LEGAL-ESIGN)? | CEO + asesor | antes de M43-5 |

## 13. Riscos e dependências

1. **G-TENANT aberto**: vazamento de proposta entre tenants. Mitigação: RLS de domínio e T-3 antes de GA.
2. **Token fixo em fixture**: risco de token de demonstração em produção. Mitigação: M43-2 substitui por token persistido como hash.
3. **Divergência de rota**: cliente quebra. Mitigação: D-1 decidido em E0 (M43-1).
4. **Depende de M32-B e M34**: sem avaliação e trilha, sobre cerrado não tem valor. Mitigação: M43-5 só após M34 em produção.
5. **G-LEGAL-ESIGN aberto**: proposta com assinatura sem validade. Mitigação: Q-1; assinatura fica fora de GA até o gate.

## 14. Fora de escopo do sistema

- Login do proveedor e portal autenticado (D-7).
- Brasil (D-O1).

## 15. Backlog

| ID | Épica | Tarefa | Dependência de gate |
| --- | --- | --- | --- |
| M43-1 | E0 | Decidir rota singular ou plural e corrigir código ou doc (D-1) | — |
| M43-2 | E4 ext. | Tabela `vendor_invitations` com token como hash e RLS | G-TENANT |
| M43-3 | E4 ext. | `POST /v1/vendor-invitations` (admin_ph) | G-TENANT, D-2 |
| M43-4 | E4 ext. | `POST /v1/public/vendor-bid/:token/submit` com `Idempotency-Key` | G-VENDOR-PORTAL, Q-1 |
| M43-5 | E4 ext. | Apertura em dupla e registro M34 | G-COMPLIANCE-AUDIT, D-3, M34 |
| M43-6 | E4 ext. | UI de convocatória e confirmação (es-CO, `W-M43-1` a `W-M43-3`) | M43-2, M43-4 |

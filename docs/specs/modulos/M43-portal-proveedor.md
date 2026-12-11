# M43 Portal del proveedor: cotizaciones y licitación

> Resoluções jurídicas **provisórias** (não é parecer): `docs/programa/resolucoes-juridicas-provisorias-2026-12-10.md` (PA-xx por tema). Revisão do asesor pendente.

Status de evidência: `real` (API, banco e migração 0085; telas web parciais)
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
| G-VENDOR-PII | `cumplido` (teste de regressão em 2026-12-10) | Rota pública sem `coproperty_id` nem dado de bid; coberta por `apps/api/src/modules/procurement/vendor-bid-pii.test.ts` | `apps/api/src/modules/procurement/vendor-bid-pii.test.ts` |

## 3. Atores e permissões

Legenda: `✔` permitido; `✖` negado; `✔ com dupla` exige dois papéis distintos (D-3).

| Ação | Proveedor (token) | admin_ph | presidente / secretario consejo | tesorero_consejo | accountant / revisor_fiscal | residente / staff / porteria | Agente (M52/M53) | Estado real |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Ler convocatoria por token (header `X-Vendor-Token`) | ✔ (token válido, uso não vencido) | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | real (`app.ts`, `handlers.ts`) |
| Emitir convocatoria | ✖ | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ (propõe; humano emite) | planejado |
| Enviar propuesta (header `X-Vendor-Token`) | ✔ (uma vez por token) | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | real (`procurement/handlers.ts`) |
| Ver propuestas antes da apertura | ✖ | ✖ (lista vazia, `GET /v1/vendor-bids` responde 200 sem itens) | ✖ | ✖ | ✖ | ✖ | ✖ | real (`handlers.ts`, RN-2) |
| Solicitar apertura (A) e confirmar apertura (B, na própria sessão) | ✖ | ✖ | ✔ com dupla (papéis distintos, D-12) | ✖ | ✖ | ✖ | ✖ (`human_only_action`) | real (D-12) |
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
- **RN-2** Proposta não é visível para ninguém (inclusive administradora) até a apertura registrada (sobre cerrado). Regra de isolamento depende de G-TENANT. **Cifragem real (CISO, revisão M3 §2):** o valor e a referência do documento são cifrados na aplicação antes da escrita: `{amount_minor, currency, document_ref}` vai em `vendor_bids.sealed_payload_enc` com AES-256-GCM (formato `v1:<iv>:<tag>:<ciphertext>`, como `modules/wifi/nas-crypto.ts`), com chave por tenant derivada por HKDF-SHA256 (salt = `coproperty_id`, info = `m43-bid-seal:<key_version>`) de uma chave mestra fora do banco (`VENDOR_BID_SEAL_KEY`; obrigatória, falha fechada; a chave fixa de desenvolvimento só vale com `VENDOR_BID_SEAL_ALLOW_DEV_KEY=1` em development/test). AAD = `coproperty_id|invitation_id|bid_id|sealed_payload_enc`. O texto cifrado de outra proposta, convocatória ou copropiedade é recusado. Os valores em claro só existem na transação da confirmação, que os grava em `bid_openings`; a leitura posterior não precisa da chave. Implementação: `apps/api/src/modules/procurement/vendor-bid-seal.ts`. [DECISÃO TÉCNICA, revisão CISO pendente] (D-13). **Compromisso do lance (P1a, [DECIDIDO-CEO, revogável]):** no envio, na mesma transação do sobre, a aplicação grava `vendor_bids.bid_commitment` = HMAC-SHA256 (hex, 64 caracteres) do JSON canônico `{amount_minor, bid_id, coproperty_id, currency, document_ref}` (chaves ordenadas), com chave HKDF-SHA256 do mestre de selo da própria `key_version` (salt = `coproperty_id`, info = `m43-bid-commit:<key_version>`). Na abertura, a aplicação decifra, recalcula o HMAC e compara com o guardado em tempo constante (`timingSafeEqual`) **antes** de chamar `vendor_open_bid`; esta recebe o valor verificado (`p_commitment`) e recusa se não for igual ao guardado. Divergência: 409 `bid_commitment_mismatch`, sobre lacrado, aprovação pendente. Implementação: `vendor-bid-commitment.ts`.
- **RN-3** Cadastro de fornecedor e pagamento são separados. O portal não cria ficha de proveedor de pagamento nem recebe conta bancária; uma proposta aceita gera registro para M24, criado por papel distinto do que aprova OC ou pagamento (mapa C-1, `mapa-superficies-fraude.md:214`; M53 RN-1).
- **RN-4** Apertura exige dupla participação de papéis distintos do consejo (D-3), em dois passos (D-12): o opener A solicita (presidente ou secretario, pela própria sessão; a solicitação fica pendente por 24 h e guarda a `Idempotency-Key`); o opener B, outro usuário com o outro papel, confirma pela própria sessão e completa a apertura na mesma transação. Nenhum corpo de requisição nomeia o segundo abridor. Registro em `access_audit_log` (trilha de acesso, M34), uma linha por emissão, envio, solicitação e apertura, na mesma transação (ações `vendor.invitation.create`, `vendor.bid.submit`, `vendor.bid.open_request`, `vendor.bid.open`; migração 0085 estende o `CHECK` com `vendor.bid.open_refused`, `vendor.bid.unseal_failed` e `vendor.bid.open_request_cancelled`). A abertura grava uma linha com os **dois** abridores (`details`, P2b); cada recusa de abertura, depois de lida a aprovação, grava uma linha com o motivo e os abridores conhecidos (seção 5, "Auditoria de abertura"). **[DECIDIDO-CEO 2026-12-10, revogável] Sobres só abrem depois de `closes_at`:** a solicitação segue possível antes do fechamento (é aprovação, não abertura), mas a confirmação recusa com 409 `opening_before_close` antes de decifrar o sobre. A regra é repetida pelo gatilho `bid_openings_require_closed_invitation` e por `vendor_open_bid` (abaixo). **Aprovação sem `DELETE` (CISO P2):** o app não apaga aprovação; a confirmação a consome por `vendor_consume_bid_approval`, declarando o papel do consejo que confirma (o papel que a aprovação espera, o outro do par), e só um membro do consejo desta copropiedade pode fazê-lo (`not_consejo`, 403 `forbidden_role`; teste T-38); a substituição de uma expirada passa por `vendor_replace_expired_bid_approval` (§5).
- **RN-5** Agente não abre sobres, não aprova propostas e não altera convocatória publicada (ADR-019 §3; M53 RN-12).
- **RN-6** Validade jurídica de proposta recebida por portal e de prazo de cierre: `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` (Q-1).
- **RN-7** Mensagens e datas exibidas em `America/Bogota`, textos em es-CO (seção 8).
- **RN-8** (delegada 2026-12-10, [detalle](../../programa/decisoes-delegadas-onda1-2026-12-10.md)) Identidade do proveedor: **conta global** (Better Auth, e-mail verificado), **separada de `memberships`**. O proveedor não é membro de copropiedad. A permissão é por proposta, não por copropiedad. O acesso por token continua sendo a entrada inicial. Estado: planejado; sem tabela. `memberships_roles_check` não tem papel de proveedor, por isso não se reaproveita `memberships`. Retenção e base legal dos dados do proveedor: [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente].
- **RN-9** (delegada 2026-12-10, [detalle](../../programa/decisoes-delegadas-onda1-2026-12-10.md)) O login de proveedor e o portal autenticado **entram** no M43, por resposta do CEO. Dependem de RN-8 e de G-TENANT.

## 5. Modelo de dados

Estado: **existe** desde a migração `apps/api/db/migrations/0085_vendor_portal.sql` (Drizzle: `apps/api/src/db/schema.ts`, seção M43). RLS com `FORCE` nas quatro tabelas; teste de integração em `apps/api/src/tenant/vendor-portal-rls.test.ts`.

**Dinheiro:** sempre `amount_minor` (bigint, centavos de COP) mais `currency` (ISO 4217, `COP`). Nunca `numeric`, nunca `amount_cop`. [DECIDIDO-CEO 2026-12-10, revogável] (D-9). O formulário aceita pesos inteiros e converte para `amount_minor` (pesos × 100) antes de enviar. Enquanto a proposta está lacrada, `amount_minor`, `currency` e `document_ref` existem só dentro de `sealed_payload_enc` (cifrado, RN-2); `vendor_bids` não tem coluna `currency`.

| Tabela | Coluna | Tipo | Nulo | PII | Chave de tenant | `country_code` | Observação |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `vendor_accounts` | `id`, `auth_user_id` (único), `legal_name`, `tax_id`, `country_code`, `email_verified_at`, `created_at` | uuid / text / char(2) / timestamptz | conforme DDL | sim (identidade) | não (global) | sim | RLS: cada conta só vê a própria linha. Sem rota ainda (RN-8, D-7). |
| `vendor_invitations` | `id`, `coproperty_id` | uuid | não | não | sim | | |
| | `token_hash` (único) | text | não | não | | | só hash SHA-256; token nunca persistido em claro (RN-1) |
| | `scope_title`, `closes_at`, `expires_at` | text / timestamptz | não | não | | | `expires_at = emissão + 30 dias` (RN-1) |
| | `used_at` | timestamptz | sim | não | | | uso único (RN-1); a única coluna que o app atualiza |
| | `contact_email`, `created_by` | text | sim / não | sim (Ley 1581) | | | nunca sai do repositório nem das telas de admin |
| | `country_code` | char(2) | não | não | | sim | `CO` |
| `vendor_bids` | `id`, `coproperty_id`, `invitation_id` (único) | uuid | não | não | sim | | uma proposta por convocatória |
| | `vendor_account_id` | uuid | sim | não | | | `set null`; vazio no fluxo por token |
| | `sealed_payload_enc` | text | não | sim | | | sobre cifrado: AES-256-GCM de `{amount_minor, currency, document_ref}`, formato `v1:<iv>:<tag>:<ciphertext>` (RN-2); `CHECK` prefixo `v1:` |
| | `key_version` | integer | não | não | | | versão da chave mestra usada para selar (rotação); `>= 1` |
| | `bid_commitment` | text | não | não | | | HMAC-SHA256 em hex (64 caracteres) do lance, sobre o JSON canônico dos três valores, ligado ao bid e à copropiedade (RN-2, compromisso P1a); `CHECK` de formato `^[0-9a-f]{64}$` |
| | `idempotency_key` | text | não | não | | | único por convocatória `(invitation_id, idempotency_key)` (D-10, fix 7) |
| | `submitted_at`, `country_code` | timestamptz / char(2) | não | não | | sim | |
| `bid_openings` | `id`, `coproperty_id`, `bid_id` (único) | uuid | não | não | sim | | FK `(bid_id, coproperty_id)` para `vendor_bids`: mesma copropiedade |
| | `opened_by_role_a` / `opened_by_role_b` | text | não | não | | | distintos; o banco aceita `presidente` e `secretario` (ver seção 9) |
| | `opened_by_user_id_a` / `_b` | text | não | não | | | duas pessoas distintas (RN-4, D-3) |
| | `opened_at` | timestamptz | não | não | | | `America/Bogota` na exibição |
| | `amount_minor`, `currency`, `document_ref` | bigint / char(3) / text | não | sim (documento) | | | revelados na confirmação, na mesma transação do sobre; `>= 0`, `currency` ISO 4217 |
| `bid_opening_approvals` | `id`, `coproperty_id`, `bid_id` (único) | uuid | não | não | sim | | FK `(bid_id, coproperty_id)` para `vendor_bids`; RLS com FORCE pela copropiedade |
| | `opener_user_id` | text | não | não | | | id do opener A, tomado da sessão (nunca do corpo); FK para `user` |
| | `opener_role` | text | não | não | | | `presidente_consejo` ou `secretario_consejo` (CHECK) |
| | `idempotency_key` | text | não | não | | | `Idempotency-Key` da solicitação, guardada com a aprovação (nit 9) |
| | `requested_at`, `expires_at` | timestamptz | não | não | | | `expires_at = requested_at + 24 h`; CHECK `expires_at > requested_at` |
| | | | | | | | Sem valor: a proposta segue lacrada até existir `bid_openings`. O app lê, insere e apaga a linha no vencimento; a confirmação a consome dentro de `vendor_open_bid`, que roda como dono. Não atualiza (sem `UPDATE`). Não existe caminho de cancelamento de aprovação: a única saída é a abertura ou a substituição depois do vencimento, então não há cancelamento a auditar. |

**Visibilidade do sobre (RN-2):** a aprovação pendente não carrega valor; a proposta segue invisível até a confirmação. `vendor_bids` tem uma política RESTRICTIVE de `SELECT` que só mostra a linha quando existe `bid_openings` para ela, ou quando a transação de confirmação define `app.vendor_countersign_bid_id` com o id dessa proposta (a GUC é local à transação, definida só depois de consumir a aprovação e conferir os dois abridores; ver `vendor-bid-drizzle-repository.ts`). Essa exceção é a única forma de ler o selado antes da abertura e precisa de revisão do CISO. Consequências no código: sem `INSERT ... RETURNING` em `vendor_bids`; a repetição do envio não consegue ler a proposta guardada (ver D-10); a apertura valida a proposta pela FK, sem leitura prévia. `UPDATE` e `DELETE` são revogados ao papel do app nas duas tabelas de propostas.

**Índices:** `vendor_invitations (coproperty_id, expires_at)`; `vendor_bids (coproperty_id, invitation_id)`.
**Escrita da abertura (D-12, CEO P2 [DECIDIDO-CEO 2026-12-10, revogável]):** `gestiaph_app` não tem `INSERT` em `bid_openings` (só `SELECT`; a negação é `permission denied`). A única escrita é `vendor_open_bid` (`SECURITY DEFINER`, `search_path` fixado, `REVOKE` de `PUBLIC`, `EXECUTE` só para `gestiaph_app`). Ela revalida, nesta ordem: escopo (GUC `app.coproperty_id` igual ao argumento; o confirmador é o usuário da sessão, `app.user_id`); aprovação pendente da proposta, com o opener e o papel declarados, não vencida (`now()`), consumida antes, na mesma transação, por `vendor_consume_bid_approval` (seção seguinte; `vendor_open_bid` não apaga aprovação e recusa uma abertura sem consumo registrado, `vendor_open_bid.not_requested`); dois papéis do consejo distintos e dois usuários distintos; membresía dos dois com o papel declarado, sob `FOR SHARE`; janela (`now()` depois de `closes_at`). Depois insere a linha e grava `vendor.bid.open` na mesma instrução. Qualquer recusa levanta exceção com nome estável (`vendor_open_bid.<motivo>`), e a transação inteira volta: a aprovação segue pendente. O gatilho `bid_openings_require_closed_invitation` (BEFORE INSERT) repete a checagem de janela para qualquer escritor. Acrescentada a checagem de **compromisso** (P1a): `bid_commitment` guardado deve ser igual a `p_commitment`; senão `vendor_open_bid.commitment_mismatch`. A assinatura de `vendor_open_bid` tem agora 10 parâmetros (`p_commitment`). A função grava **uma** linha `vendor.bid.open` com os dois abridores em `details` (P2b). Valor, moeda, referência e compromisso vêm do app, que decifra o sobre e recalcula o HMAC (a chave não está no banco). **Limites (P2a):** `vendor_open_bid`, `vendor_lock_opener_membership`, `vendor_consume_bid_approval` e `vendor_replace_expired_bid_approval` têm `SET lock_timeout = '2s'` e `SET idle_in_transaction_session_timeout = '10s'` na própria definição (`pg_proc.proconfig`; teste T-31).

**Aprovação: consumo e substituição (CISO P2):** `gestiaph_app` tem `SELECT` e `INSERT` em `bid_opening_approvals` e `REVOKE DELETE` (a negação é `permission denied`, inclusive no próprio escopo). Duas funções `SECURITY DEFINER` (`search_path` fixado, `lock_timeout` e `idle_in_transaction_session_timeout`, `EXECUTE` só para `gestiaph_app`) são as únicas formas de remover uma aprovação. `vendor_consume_bid_approval(p_coproperty_id, p_bid_id, p_user_b, p_role_b)` revalida, nesta ordem: o escopo (`app.coproperty_id`); que o confirmador é o usuário da sessão (`app.user_id`); que o papel declarado `p_role_b` é um dos dois papéis do consejo (`presidente_consejo` ou `secretario_consejo`, o mesmo conjunto de `vendor_open_bid`) e que a sessão o tem nesta copropiedade, com a linha de `memberships` travada sob `FOR SHARE` até o fim da transação (`not_consejo`; um admin_ph, um staff ou um consejo de outra copropiedade não consome); que a aprovação existe, não está vencida e não é do próprio confirmador; e que `p_role_b` é o papel que a aprovação espera, o consejo distinto do papel do solicitante (`dual_approval_required`, D-3). Bloqueia a linha (`FOR UPDATE`), apaga-a e devolve `opener_user_id` e `opener_role`, registrando o par em `app.vendor_consumed_approval` (local à transação). Recusas por nome estável: `vendor_consume_bid_approval.scope`, `.countersigner_mismatch`, `.not_consejo`, `.not_requested`, `.expired` e `.dual_approval_required`. O repositório mapeia `.not_consejo` ao desfecho `not_consejo`, e o caso de uso responde 403 `forbidden_role`. A confirmação chama esta função primeiro, na mesma transação do sobre; uma recusa desfaz o consumo e a aprovação segue pendente. `vendor_replace_expired_bid_approval(p_coproperty_id, p_bid_id, p_user_b, p_role_b)` remove só aprovação vencida (`expires_at <= now()`) e grava **uma** linha `vendor.bid.open_request_cancelled`, com `details` = `{bid_id, reason: 'expired', opener_user_id_a, opener_role_a, opener_user_id_b, opener_role_b}` (o expirado e o novo solicitante). Não há rota de cancelamento de aprovação pendente; a função não remove aprovação pendente.

**Unicidade:** `vendor_invitations (token_hash)`; `vendor_bids (invitation_id)` (uma proposta por token); `vendor_bids (invitation_id, idempotency_key)` (chave por convocatória); `bid_opening_approvals (bid_id)` (uma solicitação pendente por proposta); `bid_openings (bid_id)` (abertura única).
**Idempotência:** envio com `Idempotency-Key` (seção 6), único por convocatória; solicitação de apertura com `Idempotency-Key` obrigatório, guardada na aprovação (repetir a mesma chave pelo mesmo opener devolve a aprovação, sem nova escrita); confirmação de apertura de-duplicada pela unicidade de `bid_openings` e pela remoção da aprovação.

**Auditoria de abertura (P2b):** `access_audit_log` ganha `details jsonb` (objeto ou nulo, com `CHECK`). A abertura bem-sucedida grava **uma** linha `vendor.bid.open` (usuário = abridor B, pela sessão) com `details = {bid_id, opener_user_id_a, opener_role_a, opener_user_id_b, opener_role_b}`. Cada recusa de abertura, depois de lida a aprovação, grava `vendor.bid.open_refused` com `details.reason` (o código do erro, ex.: `before_close`, `commitment_mismatch`) e os abridores conhecidos; quando o sobre não abre, a linha é `vendor.bid.unseal_failed` com o mesmo formato. A linha de recusa é gravada fora do savepoint que desfaz a abertura, então a tentativa fica registrada. Nenhuma linha leva valor, referência, compromisso ou IP.

**Chaves do sobre (0085):** `vendor_bid_seal_keys` guarda, por versão de chave mestra, um valor de verificação HMAC-SHA256 de 16 bytes em hex (`keyCheckValue`, `vendor-bid-seal.ts`). Não guarda a chave. Sem RLS e sem `coproperty_id` (dado global). A aplicação lê e registra; nunca altera nem apaga. `assertSealKeyring` (`vendor-bid-seal-keys.ts`) roda no boot (`src/index.ts`) antes de o servidor escutar: uma versão nova registra o seu valor; uma versão registrada com outra chave mestra falha com `key_check_mismatch`.

**Chaves aposentadas (regra):** uma chave mestra aposentada (`VENDOR_BID_SEAL_RETIRED_KEYS`) deve ficar configurada enquanto existir qualquer linha de `vendor_bids` com a sua `key_version`. Retirá-la antes disso faz essas propostas recusarem a abertura com `unknown_key_version` (ficam lacradas, a aprovação pendente). O registro em `vendor_bid_seal_keys` nunca é apagado, então o boot não acusa a retirada: a verificação de linhas é operacional. Não existe `DELETE` no papel da aplicação para as linhas do sobre.

**Dados do sobre na confirmação:** a aplicação lê o sobre só dentro da transação de confirmação, por `readSealedRow`, que liga o GUC `app.vendor_countersign_bid_id` para aquela proposta e o limpa logo após a leitura (`set_config(..., '', true)`). Uma proposta de outra copropiedade no GUC retorna zero linhas (a política de tenant continua valendo). Uma confirmação recusada reverte a transação e o GUC, e grava uma linha `vendor.bid.unseal_failed` fora do savepoint.

**Evidência de existência:** `apps/api/src/modules/procurement/vendor-bid-drizzle-repository.ts` (repositório real) e `vendor-bid-drizzle-repository.test.ts` (integração, pula sem `TEST_DATABASE_URL`). A fixture de token demo foi removida (antes em `dev-fixtures.ts`).

## 6. API

Rotas reais (D-1: plural, `/v1/vendor-bids`; a rota `/v1/vendor-bid/:token/submit` da versão anterior fica substituída). Registradas em `apps/api/src/app.ts` e `ROUTE_LIST`. Handlers em `apps/api/src/modules/procurement/handlers.ts`.

**Token fora do caminho (B3):** o token viaja só no header `X-Vendor-Token`, nunca na URL da API. Motivo: caminhos ficam em logs de acesso e de proxy. O enlace da convocatória é `/proveedor/invitacion#<token>` (fragmento, que não chega ao servidor); a SPA lê o fragmento, guarda-o no `sessionStorage` da aba (para que um recarregamento não o perca), remove o fragmento com `history.replaceState` e esquece o token depois do envio com sucesso. As formas antigas com token no caminho (`/v1/public/vendor-bids/:token` e `.../:token/submit`) não são rotas: a API não as registra e o nginx (`apps/web/nginx.conf`) responde 404 para esse padrão sem registrar o caminho; a página `/proveedor/` também não tem log de acesso. A redação de logs mascara esses caminhos e o header (`observability/redact.ts`).

| Método | Caminho | Papel | Entrada | Resposta | Erros | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/v1/public/vendor-bids/lookup` (header `X-Vendor-Token`) | sem sessão (token) | — | 200 `{ scope_title, closes_at }` | 404 `bid_not_found` (desconhecido, vencido ou usado: mesma resposta); 410 `bid_closed`; 429 `rate_limited` | real |
| POST | `/v1/public/vendor-bids/submit` (header `X-Vendor-Token`) | sem sessão (token) | header `Idempotency-Key` (8 a 128); corpo `{ amount_minor, document_ref }` | 201 `{ id, submitted_at }` | 400 `missing_idempotency_key`; 404 `bid_not_found`; 409 `already_submitted` (também para token já usado e para repetição); 410 `bid_closed`; 422 `invalid_amount_minor`, `invalid_document_ref`; 429; 500 `vendor_bid_seal_unavailable` (sem chave mestra: nada é gravado) | real |
| POST | `/v1/vendor-invitations` | admin_ph | `{ scope_title, contact_email, closes_at }` | 201 `{ id, scope_title, closes_at, expires_at, token }` (token em claro só nesta resposta) | 403 `forbidden_role`; 422 `invalid_scope_title`, `invalid_contact_email`, `invalid_closes_at` | real |
| POST | `/v1/vendor-bids/:id/opening` | opener A: presidente ou secretario, pela própria sessão (`X-Coproperty-Id`); corpo opcional `{ role }` quando a sessão tem os dois papéis | header `Idempotency-Key` (8 a 128); nenhum dado de outro opener | 201 `{ bid_id, opener_role, status: "pending", requested_at, expires_at }`; 200 na repetição com a mesma chave e o mesmo opener | 400 `missing_idempotency_key`; 403 `forbidden_role` (sem papel do consejo, ou papel não confirmado sob `FOR SHARE`), `human_only_action` (agente); 404 `vendor_bid_not_found`; 409 `opening_already_requested` (outra solicitação pendente), `bid_already_opened`; 422 `invalid_opener_role` | real (D-12) |
| POST | `/v1/vendor-bids/:id/opening/countersign` | opener B: o outro papel do consejo, pela própria sessão de outra pessoa; sem corpo | nenhum header obrigatório | 200 `{ bid_id, amount_minor, currency, document_ref, submitted_at, opened_at, opened_by_roles }` | 403 `forbidden_role` (sem papel do consejo nesta copropiedade, sob `FOR SHARE`, para qualquer dos dois), `human_only_action` (agente); 409 `opening_not_requested` (sem aprovação pendente), `opening_approval_expired` (aprovação vencida; fica pendente até ser substituída), `dual_approval_required` (mesmo usuário, ou mesmo papel), `bid_already_opened`, `opening_before_close` (`closes_at` ainda não passou; recusado antes de decifrar, aprovação segue pendente); 409 `bid_commitment_mismatch` (o HMAC recalculado dos valores decifrados não confere com `bid_commitment`; nada de abertura é gravado, sobre lacrado, aprovação pendente; a mesma recusa vem de `vendor_open_bid.commitment_mismatch`); 500 `bid_unseal_failed` (o sobre não passou na verificação de integridade: adulterado, movido de outra proposta ou chave desconhecida; a proposta segue lacrada); a recusa desfaz a transação e a aprovação segue pendente | real (D-12) |
| GET | `/v1/vendor-bids?status=pending_opening` | presidente ou secretario | query `status=pending_opening` | 200 `{ items: [{ bid_id, opener_role, requested_at, expires_at, requested_by_you }] }` (sem valor e sem id do solicitante) | 403 `forbidden_role`; 422 `invalid_status` | real (D-12) |
| GET | `/v1/vendor-bids?status=opened` | admin_ph, presidente, secretario, accountant, revisor_fiscal | query `status=opened` | 200 `{ items: [...] }` (só propostas abertas) | 403 `forbidden_role`; 422 `invalid_status` | real |

Erros de domínio seguem `forbidden_role` e `human_only_action` (M53 §6). Limites de taxa das rotas públicas: seção 8.

**Cobertura OpenAPI (CEO, 100% por rota):** cada rota M43 tem entrada em `apps/api/src/openapi/catalog.ts` com `response` (schema zod de `packages/contracts/src/procurement.ts`), `body` nas rotas POST (ou `noBody`), `query` nas rotas GET (vazio e estrito quando não há parâmetros) e teste HTTP. Os headers são documentados como parâmetros da especificação: `X-Vendor-Token` (obrigatório nas rotas públicas, o único credencial delas) e `Idempotency-Key` (envio e pedido de abertura). O status de sucesso é 201 nas rotas de criação. `docs/api/openapi.json` é regenerado com `bun run openapi:generate`; `vendor-portal-contract.test.ts` valida as respostas públicas contra os schemas.

## 7. Eventos

Tópicos no padrão ADR-020 `<contexto>.<agregado>.<fato>.v<n>`, gravados em `event_store` (stream `vendor_invitation:<id>` ou `vendor_bid:<id>`) na mesma transação da mudança de estado. [DECISÃO TÉCNICA, pendente de confirmação do CEO] (D-11): a grafia de três segmentos desta spec (`vendor_bid.submitted.v1`) não passa no `CHECK` de `event_store` (`event_store_type_check`), por isso os tópicos foram renomeados.

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
| --- | --- | --- | --- | --- |
| `vendor.invitation.issued.v1` | M43 | M34 (audit), M6 (e-mail ao proveedor) | `event_id`, `invitation_id`, `coproperty_id`, `expires_at` | `event_store` (mesma transação) |
| `vendor.bid.submitted.v1` | M43 | M34, M32-B | `event_id`, `bid_id`, `coproperty_id`, `submitted_at` | `event_store` |
| `vendor.bid.opening_requested.v1` | M43 | M34 (aviso ao consejo) | `event_id`, `bid_id`, `coproperty_id`, `requested_at` (sem papel, sem id de usuário, sem valor) | `event_store` (mesma transação da aprovação) |
| `vendor.bid.opened.v1` | M43 | M34, M32-B, M10 (se ato assemblear) | `event_id`, `bid_id`, `coproperty_id`, `opened_at` | `event_store` |

Payload sem `amount_minor`, sem `contact_email`, sem `document_ref` e sem `sealed_payload_enc` (RN-2; PII). A trilha `access_audit_log` também não leva valor nem referência (teste de canário, T-17).

## 8. Requisitos não funcionais

- **Retenção:** convocatórias e propostas pelo prazo de guarda de documentos do tenant; `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` (Q-2). Dados de contato sob Ley 1581 (G-LEGAL-MSA).
- **Auditoria:** `access_audit_log` append-only (M34; M53 RN-16/RN-17): uma linha por emissão de convocatória, envio e apertura, gravada na mesma transação da mudança. A linha não leva token, e-mail de contato, valor nem IP. A substituição de aprovação vencida grava `vendor.bid.open_request_cancelled` (§5).
- **Fuso:** `America/Bogota` para `closes_at` e `opened_at` na exibição.
- **Locale:** es-CO para textos ao usuário (landing de token, carga de propuesta, confirmação com referência `LIC-2026-014`, `W-M43-1` a `W-M43-3`).
- **Limites de taxa:** rotas públicas limitadas por IP (60 requisições em 10 min) e por token (20 em 60 min), janela fixa, contadores na tabela `rate_limit` compartilhada com o Better Auth (vale entre instâncias; sem migração nova). A chave do IP leva o SHA-256 do endereço (`vendor-bid:ip:<sha256>`, `handlers.ts` `ipQuotaKey`), nunca o endereço em claro; por ser um SHA-256 sem chave, o espaço de IPv4 é enumerável, resíduo a fechar com HMAC de segredo de servidor. A purga é determinística (mais antigas primeiro) e o sorteio que a dispara é injetável nos testes. As rotas públicas não abrem transação de requisição: a cota e o repositório pegam, cada um, a sua conexão (teste de concorrência `vendor-bid-pool.test.ts`). Valores provisórios `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`: `apps/api/src/modules/procurement/handlers.ts` (`PUBLIC_VENDOR_LIMITS`). Cota consumida antes de qualquer consulta de token, então 429 não revela se o token existe. **Submit (CISO P3):** `POST /v1/public/vendor-bids/submit` passa pela mesma `admitPublicRequest` do lookup, nesta ordem: IP (429 quando esgotada, antes de qualquer consulta), depois o token (só um enlace existente é cobrado na cota do token). Cota de token esgotada no submit responde **404 `bid_not_found`**, igual ao enlace desconhecido (sem oráculo), e não 429: o 429 do §6 vale para a cota de IP. Teste T-37.
- **Segurança:** token armazenado só como hash (seção 5); resposta de token inválido sem distinguir expirado de inexistente.
- **Logs (CISO P2, `document_ref` nunca em log):** `redactForLog` (`apps/api/src/observability/redact.ts`) mascara `amountMinor`/`amount_minor`, `documentRef`/`document_ref`, `currency` e as chaves do sobre (a comparação ignora caixa, `-` e `_`), em objetos e aninhados. A mensagem de erro do Drizzle leva os parâmetros da instrução; a abertura reembrulha esse erro com `withoutQueryParams` (`vendor-bid-drizzle-repository.ts`) antes de o handler global registrá-lo. Testes T-36.
- **Sobre cifrado (CISO M3 §2, D-13):** AES-256-GCM na aplicação, chave por tenant por HKDF, chave mestra `VENDOR_BID_SEAL_KEY` fora do banco e do repositório (`VENDOR_BID_SEAL_KEY_VERSION`, `VENDOR_BID_SEAL_RETIRED_KEYS` para rotação). Em produção a chave é obrigatória: o servidor não sobe sem ela (`env.ts`), e a rota de envio responde 500 sem gravar nada se ela faltar ou estiver malformada. Desenvolvimento e teste usam uma chave fixa de desenvolvimento somente com `VENDOR_BID_SEAL_ALLOW_DEV_KEY=1` (o preload dos testes define a flag); `NODE_ENV` sozinho não a habilita, e a flag fora de development/test é recusada (`dev_key_refused`). A rota de envio carrega o chaveiro só depois de confirmar que o enlace é utilizável: um enlace desconhecido, usado, vencido ou fechado nunca alcança a configuração de cifra, e um enlace válido com cifra quebrada responde 500 `vendor_bid_seal_unavailable`. A chave mestra é validada como base64 estrito antes do tamanho. Na falha de abertura, o log estruturado `vendor_bid_unseal_failed` leva só `reason` e o id da proposta (nunca carga, texto cifrado ou chave), e a recusa grava `vendor.bid.unseal_failed` em `access_audit_log`. A chave em claro não vai a logs (`observability/redact.ts`: `amountMinor`, `documentRef`, `sealedPayloadEnc`). Limite conhecido: a chave mestra vive em variável de ambiente, sem cofre; migrar para cofre é condição de GA.

## Jurisdição (multi-país)

- **Jurisdição aplicável:** `CO`.
- **Específico Colômbia:** Ley 675 (regime de copropiedade e decisões do consejo), Ley 1581 (proteção de dados de contato), Ley 527 (validade de mensagem de dados, para G-LEGAL-ESIGN), COP em `amount_minor` (centavos), `America/Bogota`.
- **Reaproveitável:** modelo de convocatória por token, sobre cerrado, apertura com dupla e trilha de auditoria.
- **Variável por país:** moeda, identificação fiscal do proveedor (NIT em CO), autoridade de proteção de dados, regime de validade eletrônica. Nenhuma regra assume COP ou NIT como universal.
- **Dados de residentes e fornecedores de outros países:** residência e transferência internacional `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` por país, antes de qualquer expansão.
- **Brasil:** fora do sistema (D-O1); nenhum campo ou regra brasileira.
- **País via pacote:** [ADR-017](../../architecture/adr/ADR-017-external-services-mcp-adapters.md); [multi-pais-nucleo-y-adaptadores.md](../../architecture/multi-pais-nucleo-y-adaptadores.md).

## 9. Estado real no repo

Verificado em 2026-12-10 com o banco local (Postgres 16) e `bun test` da API.

| Item | Evidência | Estado |
| --- | --- | --- |
| Tabelas `vendor_accounts`, `vendor_invitations`, `vendor_bids`, `bid_openings` | `apps/api/db/migrations/0085_vendor_portal.sql`; `apps/api/src/db/schema.ts` | real |
| RLS com FORCE e política de sobre fechado | `apps/api/src/tenant/vendor-portal-rls.test.ts` | real (testado com Postgres) |
| Repositório Drizzle | `apps/api/src/modules/procurement/vendor-bid-drizzle-repository.ts`; `vendor-bid-drizzle-repository.test.ts` | real (integração pula sem `TEST_DATABASE_URL`) |
| Casos de uso e porta de persistência | `vendor-bid-use-cases.ts`, `vendor-bid-repository.ts` (double em memória que imita a RLS) | real |
| Rotas públicas GET e submit | `apps/api/src/app.ts`; `handlers.ts` | real, com limite por IP e por token |
| Rotas de admin: convocatória, apertura e lista | `apps/api/src/app.ts`; `handlers.ts` | real |
| Fixture de token demo (`demo-vendor-bid-token-a`) | removida de `dev-fixtures.ts` | removida (produção e dev respondem 404) |
| Telas do proveedor | `apps/web/src/features/proveedor/` (es-CO); valor enviado como `amount_minor` | existe; rotas do App e lista de aberturas no admin não verificadas nesta etapa |
| Armazenamento cifrado do sobre | `apps/api/src/modules/procurement/vendor-bid-seal.ts`; migração 0085 (`sealed_payload_enc`, `key_version`) | real (D-13): AES-256-GCM, chave por tenant (HKDF), AAD, rotação; testes em `vendor-bid-seal.test.ts` e `vendor-bid-seal-db.test.ts` |

**Divergências e pendências abertas (não resolvidas aqui):**

1. **Papéis da apertura (S7, resolvido):** a migração 0085 grava `presidente_consejo` e `secretario_consejo` (`bid_openings_roles_check`), igual ao domínio e ao `Role`. Não há tradução no repositório.
2. **Segundo abridor verificado (B1, D-12, resolvido):** a abertura é em dois passos. No passo 1 (solicitação), a função `vendor_lock_opener_membership` (migração 0085) confere e trava, sob `FOR SHARE`, só a linha de `memberships` do usuário da sessão (`app.user_id`) nesta copropiedade; ela não recebe outro usuário. No passo 2 (contra-assinatura), `vendor_open_bid` confere e trava, sob `FOR SHARE`, as linhas dos dois openers. Nos dois casos a checagem roda na mesma transação da escrita. A confirmação vem da sessão do opener B, nunca de um corpo de requisição. Um usuário de outra copropiedade, ou sem o papel, recebe 403 `forbidden_role` e a aprovação fica pendente. Testes: `vendor-bid-drizzle-repository.test.ts` (inclui o teste de `FOR SHARE`) e `vendor-bid-use-cases.test.ts`.
3. **Repetição do envio:** a resposta é 409 `already_submitted` (D-10), não o corpo original. Um cliente que perdeu a resposta 201 não recupera o `id`.
4. **Chave de idempotência única por convocatória (fix 7):** a unicidade do envio é `(invitation_id, idempotency_key)`. A mesma chave em outra convocatória da copropiedade é aceita (cada enlace tem sua chave); a repetição na mesma convocatória responde 409 `already_submitted`. O código `idempotency_key_conflict` foi removido.
5. **Abertura só depois de `closes_at` e escrita única (CEO, revogável):** a janela é checada antes de decifrar (`readSealedRow` traz `closes_at`), dentro de `vendor_open_bid` e pelo gatilho `bid_openings_require_closed_invitation`; a escrita de `bid_openings` é só por `vendor_open_bid` (sem `INSERT` para `gestiaph_app`). Migração 0085 editada no lugar (não há 0055). Testes: `vendor-open-bid-function.test.ts`, `vendor-bid-drizzle-repository.test.ts`, `vendor-portal-rls.test.ts`, `vendor-bid-seal-db.test.ts`.
6. **Compromisso, auditoria e limites da abertura (P1a, P1b, P2a, P2b, [DECIDIDO-CEO, revogável]):** compromisso HMAC do lance gravado no envio, verificado antes da abertura e re-checado em `vendor_open_bid` (T-28, T-29, T-32); a trilha tem `details` com os dois abridores na abertura e nas recusas (T-30); as duas funções `SECURITY DEFINER` têm `lock_timeout` e `idle_in_transaction_session_timeout` (T-31). P1b (a função de trava só para o usuário da sessão) mantida. Migração 0085 editada no lugar; `meta/0085_snapshot.json` regenerado para o `schema.ts` (`db:check-journal`).

## 10. Testes

- **T-1** (US-1, RN-1): token expirado e token já usado retornam 404 `bid_not_found`; defeito plausível: proposta aceita após o prazo.
- **T-2** (US-2, RN-1): `POST /v1/vendor-invitations` por `residente` retorna 403 `forbidden_role`; defeito: convocatória emitida por papel sem mandato.
- **T-3** (US-3, RN-2): consulta de propostas por `admin_ph` antes da apertura retorna 200 com lista vazia (nenhum item, nem contagem); defeito: vazamento de sobre cerrado. Coberto em `vendor-bid-use-cases.test.ts` ("no role sees an unopened bid").
- **T-4** (US-3, RN-3): proposta aceita não cria `bank_account` nem campo bancário no registro M24; defeito: pagamento a conta não validada.
- **T-5** (US-4, RN-4, D-12): a abertura é em dois passos. A solicitação de A cria uma aprovação pendente; a confirmação de B, na própria sessão, abre o sobre. Recusas que deixam o sobre lacrado e a aprovação pendente: mesmo usuário nos dois papéis (409 `dual_approval_required`), mesmo papel duas vezes (409 `dual_approval_required`), B sem membresía ou sem papel (403 `forbidden_role`), aprovação vencida (409 `opening_approval_expired`), bid já aberto (409 `bid_already_opened`), sobre antes de `closes_at` (409 `opening_before_close`, sem decifrar nem gravar). Defeito: apertura por uma pessoa, por um usuário em duas sessões, ou um segundo abridor nomeado num corpo. Coberto em `vendor-bid-use-cases.test.ts` e `vendor-bid-drizzle-repository.test.ts`.
- **T-6** (RN-5): agente tentando `POST /v1/vendor-bids/:id/opening` retorna 403 `human_only_action`; defeito: agente abre sobres.
- **T-7** (US-5, RN-4): cada apertura gera linha em `audit_log` e não pode ser atualizada; defeito: trilha reescrita.
- **T-8** (RN-3, seção 7): payload de `vendor.bid.submitted.v1` não contém `amount_minor` nem `contact_email`; defeito: PII em barramento. Coberto em `vendor-bid-use-cases.test.ts`.
- **T-9** (`Idempotency-Key`, seção 6): reenvio com mesma chave não duplica `vendor_bids` (coberto: 409 `already_submitted`, sem replay do corpo, por D-10); defeito: proposta dupla. Coberto em `vendor-bid-use-cases.test.ts`, `vendor-bid-drizzle-repository.test.ts` e `vendor-portal-rls.test.ts`. A chave vale por convocatória (a mesma chave em outra convocatória é aceita).
- **T-10** (BLOCKER 2, seção 8): 30 requisições públicas concorrentes terminam com o pool de 10 conexões; defeito: rota que segura uma conexão enquanto a cota pede outra (pool travado). Coberto em `vendor-bid-pool.test.ts`.
- **T-11** (B3, seção 6): os caminhos antigos com token no caminho não são rotas (404, nunca o corpo `bid_not_found`); o nginx responde 404 sem log para eles e não registra a página `/proveedor/`. Coberto em `procurement/handlers.test.ts` e `apps/web/src/features/proveedor/nginx-config.test.ts`.
- **T-12** (RN-4, D-12, `FOR SHARE`): a confirmação espera enquanto outra transação segura a linha de membresía do confirmador; defeito: checagem de papel por leitura simples, que pode correr contra uma revogação. Coberto em `vendor-bid-drizzle-repository.test.ts`.
- **T-13** (RN-2, D-13): round trip do sobre (selar, abrir, mesmos três valores); o texto cifrado tem formato `v1:` e não contém o valor nem a referência; dois selos do mesmo valor diferem (IV aleatório). Defeito: valor em claro ou IV reaproveitado. `vendor-bid-seal.test.ts`.
- **T-14** (RN-2, D-13): byte alterado no corpo, na tag ou no IV é recusado (`integrity_failed`); na confirmação, a proposta segue lacrada e a aprovação pendente (409/500 `bid_unseal_failed`). Defeito: sobre adulterado aberto. `vendor-bid-seal.test.ts` e `vendor-bid-seal-db.test.ts`.
- **T-15** (RN-2, AAD): texto cifrado copiado para outra proposta, convocatória ou copropiedade é recusado (AAD e chave por tenant). Defeito: troca de sobre entre tenants. `vendor-bid-seal.test.ts` e `vendor-bid-seal-db.test.ts`.
- **T-16** (RN-2, linha no banco): a linha de `vendor_bids` não tem `amount_minor`, `currency`, `document_ref` nem `sealed_payload_ref`; após a confirmação, o texto da linha não contém o valor nem a referência. Defeito: coluna em claro reaparece. `vendor-bid-seal-db.test.ts`.
- **T-17** (RN-2, canário): valor e referência reconhecíveis não aparecem em `event_store`, `access_audit_log` nem nos logs do fluxo completo; o teste confirma antes que os eventos e as linhas de auditoria existem. Defeito: vazamento por evento ou log (verificado por mutação: incluir o valor num evento faz o teste falhar). `vendor-bid-seal-db.test.ts`.
- **T-18** (D-13, rotação): sobre selado com a versão 1 abre depois de a chave passar à versão 2; a linha mantém `key_version = 1`; sem a versão da linha, a recusa é `unknown_key_version`. Defeito: perda de acesso a propostas antigas após rotação. `vendor-bid-seal.test.ts` e `vendor-bid-seal-db.test.ts`.
- **T-19** (D-13, falha fechada): sem `VENDOR_BID_SEAL_KEY` fora de development e test, o servidor não sobe (`env.test.ts`), o carregador recusa (`key_missing`) e a rota de envio responde 500 sem gravar (`vendor-bid-seal.test.ts`); chave malformada ou versão duplicada é `key_invalid`. Defeito: proposta gravada sem cifra. Dentro de development/test, a chave fixa existe só com a flag explícita e só para dev e teste.
- **T-20** (D-13, GUC): a leitura do sobre na confirmação limpa `app.vendor_countersign_bid_id` na mesma transação (mutação: remover a limpeza faz o teste falhar); um id de proposta de outra copropiedade no GUC retorna zero linhas; uma confirmação recusada não deixa o GUC no nível da sessão e grava `vendor.bid.unseal_failed`. `vendor-bid-seal-db.test.ts`.
- **T-21** (D-13, chave): a flag de desenvolvimento não se ativa só por `NODE_ENV` e é recusada fora de development/test; a chave mestra é base64 estrito (um caractere inválido ignorado pelo decodificador é `key_invalid`). `vendor-bid-seal.test.ts`.
- **T-22** (D-13, verificação de chave): o primeiro boot registra o valor de verificação de cada versão; uma chave diferente para versão já registrada é `key_check_mismatch`; a chave aposentada mantida no chaveiro verifica a própria versão. `vendor-bid-seal.test.ts` e `vendor-bid-seal-db.test.ts` (tabela real).
- **T-23** (fix 6, sondagem): com chaveiro quebrado, enlace desconhecido ou usado responde 404 ou 409 e o chaveiro nunca é carregado; enlace válido responde 500 e registra o motivo. `vendor-bid-seal.test.ts`.
- **T-24** (fix 4, log): a falha de abertura emite `vendor_bid_unseal_failed` com `reason` e o id da proposta, e nenhum texto cifrado, valor ou referência (captura do console). `vendor-bid-seal.test.ts`.
- **T-25** (CEO, OpenAPI): entradas M43 do catálogo com `response`, `body`/`query` e headers; respostas públicas batem com os schemas e o status de sucesso. `vendor-portal-contract.test.ts`.
- **T-26** (CEO, RN-4, janela): abertura com `now <= closes_at` é 409 `opening_before_close` e não grava abertura nem evento; a única linha é a de recusa `vendor.bid.open_refused` (motivo `before_close`), e a aprovação segue pendente; o sobre não é decifrado antes da recusa (espião no `unseal`). O gatilho recusa um insert em `bid_openings` feito pelo dono antes de `closes_at` (`bid_openings_after_close`) e aceita depois. A função recusa a abertura antes de `closes_at`. Após `closes_at`, a mesma aprovação abre o sobre. Defeito: sobre aberto antes do fechamento. Mutação: remover a checagem do repositório, do gatilho ou da função faz o teste correspondente falhar. `vendor-bid-use-cases.test.ts`, `vendor-bid-drizzle-repository.test.ts`, `vendor-portal-rls.test.ts`, `vendor-open-bid-function.test.ts`.
- **T-27** (CEO P2, escrita única): `gestiaph_app` não consegue `INSERT` em `bid_openings` (`permission denied`); `vendor_open_bid` é `SECURITY DEFINER` com `search_path` fixado, sem `EXECUTE` para `PUBLIC`. A função recusa: não-membro (`opener_not_member`), o mesmo usuário nos dois papéis (`dual_approval_required`), aprovação vencida (`expired`), antes de `closes_at` (`before_close`), confirmador que não é o da sessão (`countersigner_mismatch`), opener que não é o da aprovação (`approval_mismatch`), escopo de outra copropiedade (`scope`). Em todas as recusas nada é gravado e a aprovação segue pendente. O caminho feliz grava uma linha de abertura e uma de `vendor.bid.open`, e consome a aprovação. `vendor-open-bid-function.test.ts`.
- **T-28** (P1a, RN-2): adulteração de amount, currency ou document_ref depois do envio, re-selada com a chave certa (o AEAD passa, só o compromisso difere), é recusada com 409 `bid_commitment_mismatch`; a proposta segue lacrada, a aprovação pendente, e a recusa vira uma linha `vendor.bid.open_refused` com os dois abridores. Compromisso guardado alterado pelo dono também é recusado; reparado, a mesma aprovação abre. O happy path confere que o HMAC guardado é o recalculado. Defeito: valor trocado sem que a abertura perceba. `vendor-bid-seal-db.test.ts`. Mutação: remover a comparação em `assertBidCommitment` faz T-28 falhar.
- **T-29** (P1a, chave por versão): o compromisso verifica com o mestre da versão da própria linha depois da rotação (versão 1 aposentada, atual 2); o mesmo compromisso não verifica sob outra versão (`commitment_mismatch`); versão sem mestre no chaveiro é `unknown_key_version`; a mensagem de erro não leva valor nem compromisso. `vendor-bid-commitment.test.ts` (puro).
- **T-30** (P2b, auditoria): a abertura grava uma linha `vendor.bid.open` cujo `details` tem `bid_id`, `opener_user_id_a/role_a` e `opener_user_id_b/role_b`; cada recusa de abertura grava `vendor.bid.open_refused` (ou `vendor.bid.unseal_failed`) com `reason` e os dois abridores conhecidos; nenhuma linha leva o valor ou a referência. `vendor-open-bid-function.test.ts`, `vendor-bid-seal-db.test.ts`, `vendor-bid-drizzle-repository.test.ts`, `vendor-bid-seal.test.ts`.
- **T-31** (P2a, timeouts): `pg_proc.proconfig` de todas as funções `SECURITY DEFINER` da abertura (`vendor_open_bid`, `vendor_lock_opener_membership`, `vendor_consume_bid_approval`, `vendor_replace_expired_bid_approval`) contém `lock_timeout=2s` e `idle_in_transaction_session_timeout=10s`. Defeito: trava ou transação ociosa sem limite nas funções que seguram linhas de membresía e de aprovação. `vendor-open-bid-function.test.ts`.
- **T-32** (P1a, função): a função recusa um `p_commitment` que não é o guardado (`vendor_open_bid.commitment_mismatch`), sem escrever abertura, evento ou auditoria de sucesso, e com a aprovação pendente. `vendor-open-bid-function.test.ts`.
- **T-33** (CISO P2, sem `DELETE`): `gestiaph_app` não tem privilégio de `DELETE` em `bid_opening_approvals` (catálogo, `has_table_privilege`) e um `DELETE` do app falha com `permission denied`, inclusive na própria copropiedade; a aprovação segue pendente. Defeito: o app apaga aprovação para consumi-la ou para negá-la sem registro. Mutação verificada: reintroduzir `DELETE` no `GRANT` e tirar o `REVOKE` faz T-33 falhar. `vendor-open-bid-function.test.ts`, `vendor-portal-rls.test.ts` e `vendor-bid-drizzle-repository.test.ts`.
- **T-34** (CISO P2, consumo): `vendor_consume_bid_approval` aceita só o usuário da sessão como confirmador (`countersigner_mismatch`), recusa o papel declarado que a sessão não tem nesta copropiedade ou que não é do consejo (`not_consejo`), recusa o próprio solicitante e o papel do solicitante (`dual_approval_required`), recusa outra copropiedade (`scope`), aprovação vencida (`expired`) ou inexistente (`not_requested`) e, quando aceita, apaga a aprovação e devolve o solicitante e o papel; `vendor_open_bid` sem consumo registrado é recusada (`vendor_open_bid.not_requested`) e não grava nada. A confirmação consome e abre na mesma transação. Defeito: abertura sem aprovação consumida. `vendor-open-bid-function.test.ts` e `vendor-bid-drizzle-repository.test.ts`.
- **T-35** (CISO P2, substituição): substituir aprovação vencida grava **uma** linha `vendor.bid.open_request_cancelled` com `reason` `expired` e os dois abridores conhecidos (`_a` o expirado, `_b` o novo); aprovação pendente não é substituída (retorna `false`, sem linha); o solicitante precisa ser o usuário da sessão (`requester_mismatch`). Defeito: aprovação trocada sem trilha. `vendor-open-bid-function.test.ts`.
- **T-36** (CISO P2, `document_ref` em log): `redactForLog` mascara `amountMinor`, `amount_minor`, `documentRef`, `document_ref` e `currency`, em objetos e aninhados. Na captura do console, a confirmação recusada (`before_close`) e um erro de driver da instrução de abertura (que carrega o canário nos parâmetros) não deixam o valor nem a referência nos logs; a captura confirma antes que a recusa foi auditada e que o erro bruto contém o canário. Mutação verificada: trocar `withoutQueryParams` por identidade faz T-36 falhar; remover `currency` da lista faz o teste de chaves falhar. `observability.test.ts` e `vendor-bid-seal-db.test.ts`.
- **T-37** (CISO P3, cota do submit): `POST submit` usa a mesma admissão do lookup. Token desconhecido só cobra a cota de IP e não cria linha de cota de token; o 21º envio com o mesmo enlace (cota de 20) responde 404 antes de qualquer escrita, enquanto o 2º responde 409; cota de IP esgotada responde 429 antes de qualquer consulta de token. Mutação verificada: remover a admissão do submit faz T-37 falhar. `vendor-bid-handlers.test.ts`.
- **T-38** (RN-4, papel declarado, D-3): só um membro do consejo desta copropiedade consome a aprovação. Um admin_ph e um staff (sem papel do consejo) são recusados com `vendor_consume_bid_approval.not_consejo`; um consejo de outra copropiedade (secretario em coD, sessão em coC) também; um consejo que declara o outro papel do consejo, que não tem, é recusado; quem tem os dois papéis declara o papel do solicitante e recebe `dual_approval_required`; com o papel que a aprovação espera, consome. Em todas as recusas a aprovação segue pendente e nada é aberto; no repositório e no caso de uso a recusa vira 403 `forbidden_role`. Defeito: qualquer membro da copropiedade (um admin_ph) apaga uma aprovação pendente e nega uma abertura. `vendor-open-bid-function.test.ts` (Postgres) e `vendor-bid-use-cases.test.ts` (admin_ph, em memória).

## 11. Debate e decisões

Debate simulado com a equipe completa. Não é decisão do CEO. `[INFERÊNCIA]` marca posição sem fonte no repo ou nos documentos.

| Papel | Posição | Objeção ou condição |
| --- | --- | --- |
| CEO | Portal entra só com token e sobre cerrado (escopo do produto) | Condição: D-1 e D-3 decididos antes de GA |
| CTO | Rota singular ou plural deve ser uma só | Condição: alinhar código e doc (D-1); RLS de domínio antes de sobre cerrado (G-TENANT) |
| SD | Token armazenado como hash; sem token em claro | Condição: T-1 e T-9 como testes de regressão |
| SA | Sobre cerrado exige payload cifrado, não campo em claro | Condição: T-8, T-13 a T-17 (sobre cifrado, teste de canário) |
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
| D-1 | Rota pública: singular ou plural, uma só | `app.ts:174` vs doc | [DECIDIDO-CEO 2026-12-10, revogável]: rota no plural (`vendor-bids`); doc adota plural = código. Token no header `X-Vendor-Token`, não no caminho (B3) |
| D-2 | Emissão de convocatória: somente admin_ph | `modulo-portal-proveedor-cotizaciones.md` | aceita |
| D-3 | Apertura: dois papéis distintos do consejo (presidente e secretario) | M32-B; M53 RN-11 | CEO 2026-12-10: abertura por dois papéis distintos do consejo (presidente e secretario); pendente asesor · **Delegada 2026-12-10:** regra de produto de dois papéis distintos mantida; validade legal e ata seguem com o asesor ([detalhe](../../programa/decisoes-delegadas-onda1-2026-12-10.md)). **[DECIDIDO-CEO 2026-12-10, revogável]:** sobres só abrem depois de `closes_at` (RN-4). |
| D-4 | Token 30 dias, uso único | `modulo-portal-proveedor-cotizaciones.md` | aceita |
| D-5 | Dados bancários fora do portal; cadastro e pagamento separados | `mapa-superficies-fraude.md:214`; M53 RN-1, RN-3 | aceita |
| D-6 | Proposta aceita gera registro M24 e não pagamento | `modulo-portal-proveedor-cotizaciones.md` (doc exclui pagamento) | aceita |
| D-7 | Login de proveedor e portal autenticado fora do módulo | `modulo-portal-proveedor-cotizaciones.md`; §1 | `aceita` (CEO, 2026-12-10): login de proveedor e portal autenticado entram no M43 · **Delegada 2026-12-10:** identidade separada: conta global de proveedor com permissão por proposta, fora de `memberships` ([detalhe](../../programa/decisoes-delegadas-onda1-2026-12-10.md)) |
| D-8 | Brasil fora do sistema (D-O1); demais países por pacote de país | Jurisdição desta spec; ADR-017; D-O1 | `aceita` |
| D-9 | Dinheiro sempre `amount_minor` (bigint, centavos) mais `currency`; nunca `numeric` nem `amount_cop` | CEO (regra) | [DECIDIDO-CEO 2026-12-10, revogável] |
| D-10 | Repetição de envio com o mesmo token responde 409 `already_submitted`, sem replay do corpo; uso de token também 409. A chave de envio é única por convocatória: a mesma chave em outra convocatória é aceita (fix 7, revisão crítica M43) | Consequência de `vendor_bids_hidden_until_opened` (migração 0085), imposta pela RLS; escopo da chave: revisão crítica | pendente de confirmação do CEO; revogável |
| D-11 | Tópicos de evento em grafia ADR-020 (`vendor.bid.submitted.v1`), não de três segmentos | `event_store_type_check` (migração 0004) | pendente de confirmação do CEO; revogável |
| D-12 | Abertura em dois passos por contra-assinatura: o opener A (presidente ou secretario) solicita pela própria sessão, com aprovação pendente de 24 h e `Idempotency-Key` guardada; o opener B, outra pessoa com o outro papel, confirma pela própria sessão e completa a abertura na mesma transação. Nenhum corpo nomeia o segundo abridor. Papéis e membresía verificados sob `FOR SHARE` | Regra de sessão própria, decorrente de RN-4 e da revisão crítica (BLOCKER 1) | pendente de confirmação do CEO; revogável |
| D-14 | Compromisso HMAC do lance (P1a), verificado antes da abertura e re-checado em `vendor_open_bid`; `details` com os dois abridores e motivo nas recusas (P2b); `lock_timeout` 2 s e `idle_in_transaction_session_timeout` 10 s nas funções `SECURITY DEFINER` (P2a); trava de membresía só pela sessão (P1b, mantida). | Pedido de implementação do coordenador com os itens P1a, P1b, P2a e P2b aprovados pelo CEO; o texto da decisão não está no repositório nem no comentário CISO do PR #216 | [DECIDIDO-CEO, revogável] |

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
| M43-4 | E4 ext. | `POST /v1/public/vendor-bids/submit` (header `X-Vendor-Token`) com `Idempotency-Key` | G-VENDOR-PORTAL, Q-1 |
| M43-5 | E4 ext. | Apertura em dupla e registro M34 | G-COMPLIANCE-AUDIT, D-3, M34 |
| M43-6 | E4 ext. | UI de convocatória e confirmação (es-CO, `W-M43-1` a `W-M43-3`) | M43-2, M43-4 |

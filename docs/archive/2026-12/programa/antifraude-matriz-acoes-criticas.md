# Matriz de ações críticas da plataforma para o anti-fraude (M53)

Status: rascunho de análise (docs-only). Não altera specs nem código. Não é parecer jurídico: todo enquadramento legal, limiar sem fonte e prazo de retenção fica como pergunta (`QM-n`, seção 6), nunca como valor.
Data: 2026-12-10. Jurisdição: `CO` (Brasil fora do sistema, D-O1). Termo de UI: "administradora".
Relação com outros documentos: a spec do módulo é [M53-anti-fraude.md](../../../specs/modulos/M53-anti-fraude.md); o mapa de superfícies de fraude é [mapa-superficies-fraude.md](mapa-superficies-fraude.md); o modelo de operação por agentes é [ADR-019](../../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md).

## 1. Escopo e método

- **Objetivo:** listar, por área, as ações da plataforma que mudam dinheiro, acesso, poder, registro ou dado em massa, e dizer para cada uma o risco, os sinais que o M53 deve cruzar, se a ação pode ser retida antes de produzir efeito e de onde sai a informação.
- **Entrada:** M53 integral (regras RN-1 a RN-27, cruzamentos da seção 4.3, API da seção 6, eventos da seção 7). Os sinais S-01 a S-22 vêm de `pesquisa-fraudes-administracion-ph.md` §4 e as regras R-01 a R-21 de §7 dessa pesquisa; o M53 cita esses ids. O mapa `mapa-superficies-fraude.md` §2 a §5A e os conflitos C-1 a C-17 (§3).
- **Módulos lidos:** para cada área foram lidas as seções de regras, API e eventos das specs em `docs/specs/modulos/` e `docs/specs/propostas/` (M54 a M71). Em alguns módulos a leitura foi por seção e busca de palavra-chave (por exemplo M1, M10, M16, M22, M31, M49 a M51). Não foram lidas integralmente as 54 specs; uma linha que dependa de texto não lido aparece com a fonte exata e pode ser reconferida.
- **Código:** as rotas existentes foram conferidas em `apps/api/src/app.ts` (67 chamadas de escrita `.post`, `.put`, `.patch`, `.delete`). Elas são citadas com a linha. Nenhuma tabela de domínio, nenhum `audit_log` e nenhum `ApprovalRequest` existem hoje; `apps/api/src/security/critical-actions.ts` não existe (seção 5).
- **Ids:** os ids de linha seguem a área (`PG`, `CB`, `FO`, ...). Os ids de regra reutilizam os das specs (RN-n, S-xx, R-xx, C-n, D-n, Q-n). Limiar sem fonte aparece como `[INFERÊNCIA]`; enquadramento legal como `[PENDENTE-ASESOR]`.

## 2. Regra de classificação

### 2.1 Critérios

| Critério | Pergunta de classificação | Exemplo |
| --- | --- | --- |
| Efeito financeiro | A ação move, cria, altera ou libera valor em COP (`amount_minor`)? | Liberar pagamento, reverso, cargo, desconto |
| Efeito de acesso | A ação abre porta, libera credencial, concede papel ou dá acesso a dado pessoal? | Abertura remota, convite de membro, link de câmera |
| Irreversibilidade | Há undo? A ação gera registro append-only, publicação, purga, saída de dinheiro ou envio externo? | Publicar ata, purgar registro, transferir fundos |
| Concentração de poder | A mesma pessoa ou papel cria, aprova, executa ou altera o próprio controle? | Cadastro de fornecedor e aprovação da OC (C-1) |
| Impacto em massa | Afeta várias unidades, vários tenants ou exporta lista? | Coeficientes, flags globais, export de diretório |

### 2.2 Níveis de risco

- **crítico:** toca dinheiro ou acesso físico com efeito imediato e irreversível; ou altera o próprio controle (regra, kill switch, flag, trilha); ou afeta todos os tenants. Basta um critério forte e irreversível, ou dois critérios com concentração de poder.
- **alto:** pelo menos um critério forte (financeiro, acesso a dado pessoal em lote, poder de aprovação) com reversão possível só com custo.
- **médio:** efeito local e reversível, com trilha, sem dinheiro e sem lista em massa.
- **baixo:** leitura ou ação reversível, sem efeito financeiro ou de acesso.

### 2.3 Retenção preventiva

Retenção preventiva significa que M53 pode manter a ação em `pending` antes de ela produzir efeito, até a resposta humana exigida pela regra. Valores:

- **sim:** a retenção preserva segurança e não atrapalha uma função de segurança; a ação fica pendente por padrão quando há sinal.
- **não:** a retenção causaria dano maior que o risco (emergência, pânico, saída), a ação já é negada por padrão, ou a ação só reduz privilégio. Nesses casos M53 registra e alerta, sem reter.
- **condicional:** depende de gate jurídico, de limiar ainda não aprovado (D-3), de sinal específico ou de decisão humana ainda não definida. O motivo aparece na linha ou em `QM-n`.

## 3. Matriz por área

Colunas: Área | Módulo | Ação crítica (rota ou evento) | Risco | Sinais de risco | Retenção preventiva? | Fonte (spec §). A coluna Área aparece em todas as linhas para leitura isolada.

### 3.1 Pagamentos, reversos, descontos e condonações de cartera

| Área | Módulo | Ação crítica (rota ou evento) | Risco | Sinais de risco | Retenção preventiva? | Fonte (spec §) |
| --- | --- | --- | --- | --- | --- | --- |
| Pagamentos | M9 / M35 | **PG-01** `payment.outgoing.released`: pagamento saliente a fornecedor (fora do produto M9/M35 até D-7) | crítico | Valor acima do umbral sem OC ativa (S-01, RN-5); conta de destino fora do cadastro (S-03, RN-2); fornecedor alterado nos últimos dias (S-08); aprovador igual ao criador (RN-1) | sim | M53 RN-2, RN-5, RN-13; M35 RN-9; M24 §4 RN-4 |
| Pagamentos | M9 | **PG-02** `POST /v1/payments/intents`: intent de cobrança do residente | baixo | Intent sem `unit_charge_ids` próprios; valor vindo do cliente; repetição sem `Idempotency-Key` | não | M9 §6; M9 RN-1 |
| Pagamentos | M9 | **PG-03** `POST /v1/payments/wompi/checkout-signature`: assinatura de checkout (hoje sem RBAC e aceita `amountInCents` do corpo) | alto | Valor do corpo diferente do cargo de M8; referência sem intent; chamada sem sessão. Brecha de contrato, a corrigir antes de qualquer retenção | não | M9 §6, §3 matriz, RN-1; `apps/api/src/app.ts:419` |
| Pagamentos | M9 / M8 | **PG-04** `POST /v1/webhooks/wompi` com evento APPROVED, que gera settlement e aplicação em cartera | alto | `transaction.id` repetido (M8 RN-1); valor ou moeda diferentes do intent; timestamp fora de tolerância (M9 RN-12, limiar em Q-8 de M9); APPROVED sem intent | condicional (retém a aplicação se o valor divergir; checksum já bloqueia) | M8 RN-1, RN-2; M9 RN-3 a RN-6, RN-12; `apps/api/src/app.ts:422` |
| Pagamentos | M8 / M9 | **PG-05** Aplicação de pago a cargos (`ledger_allocations`, abono)  | alto | Abono aplicado a cargo de outra unidade; ordem de aplicação diferente da aprovada; saldo negativo | condicional (depende de D-1 de M8) | M8 RN-4, D-1; M9 RN-11 |
| Reversos | M8 | **PG-06** `POST /v1/billing/allocations/:id/reversal`: reverso de aplicação | alto | Reverso pela mesma pessoa que aplicou (C-3); motivo vazio ou genérico (RN-3); reversos repetidos sobre a mesma unidade; reverso após fechamento de período | sim (fica pendente até aprovação de papel distinto, D-6) | M8 §6, RN-3; mapa C-3, §2.2; M53 RN-6, D-6 |
| Reversos | M9 / M13 | **PG-07** Reverso de pagamento com fatura DIAN já emitida (`fiscal.credit_note.issued`) | alto | Reverso sem nota de crédito; reverso sem par no extrato (S-04); emissor igual ao anulador (C-2) | condicional (depende de G-FISC) | M9 RN-9; M13 RN-6, RN-7; mapa C-2 |
| Reversos | M9 | **PG-08** Reembolso ou chargeback (sem rota hoje) | alto | Reembolso sem intent aprovado; destino diferente da origem; série de reembolsos para a mesma unidade | condicional (responsabilidade em aberto, QM-11) | M9 RN-10; M9 §12 Q-4, Q-5 |
| Reversos | M45 | **PG-09** `fund.movement.recorded` com tipo retiro ou reversão do fundo | crítico | Retiro acima do saldo (rejeitado, RN-5); retiro sem dupla aprovação; reversão sem motivo; registrador igual ao conciliador (C-8) | sim | M45 RN-5, §4 (reverter com dupla); M53 RN-6, RN-11 |
| Movimento em espécie | M45 / M53 | **PG-10** `fund.movement.recorded` em espécie ou cheque ao portador | crítico | Qualquer movimento em espécie (RN-7, S-18); cheque sem beneficiário nominal; relação de cheques diferente do extrato (R-18) | sim | M53 RN-7, §4.3 (S-18); pesquisa §7 R-18 |
| Descontos e condonações | M8 | **PG-11** Desconto ou condonação de cartera (`billing.charge.waived`, ação sem rota, regra ou D-n na spec de M8) | alto (crítico se o beneficiário tiver vínculo com consejo ou administração, RN-4) | Desconto sem ata; descontos repetidos para a mesma unidade; desconto acima da faixa de mora (D-2 de M8); beneficiário com vínculo declarado | sim | M8 RN-5, RN-6, D-2; M53 RN-4, RN-9; lacuna QM-1 |
| Cartera | M8 | **PG-12** `POST /v1/billing/charges`: cargo manual ou extraordinário a unidade | alto | Cargo sem ata (RN-9); cota acima do índice por país (S-17, RN-10); cargo duplicado (409); unidade sem titular ativo | condicional (bloqueio de emissão sem ata, RN-9) | M8 §6; M53 RN-9, RN-10, S-16, S-17 |
| Acordos | M8 / M54 | **PG-13** `payment_agreements`: acordo de pagamento e suspensão da cobrança automática | médio | Acordo sem aprovação; prazo fora da regra; acordo usado para congelar mora de terceiro | condicional | M8 RN-6; M54 RN-4, D-2 |
| Bre-B | M55 | **PG-14** `payment.bre_b.credited`: abono por transferência Bre-B | médio | Mesmo id de transação (deduplicado, RN-3); abono sem correspondência de unidade | não (dedupe já especificado) | M55 RN-3, RN-4 |

### 3.2 Conta bancária e beneficiário

| Área | Módulo | Ação crítica (rota ou evento) | Risco | Sinais de risco | Retenção preventiva? | Fonte (spec §) |
| --- | --- | --- | --- | --- | --- | --- |
| Conta bancária | M24 | **CB-01** `vendor.bank_changed` e `POST /v1/fraud/vendor-bank-changes/:id/confirm`: troca de banco, assinatura ou e-mail de fornecedor | crítico | Troca de conta logo antes de pagamento (S-08); mesmo usuário altera e confirma; contato de confirmação trocado junto com a conta | sim (canal novo bloqueado até confirmação fora de banda) | M53 RN-3, S-08, §6; M43 RN-3; M45 §4 (alterar conta de destino: nenhum papel) |
| Conta bancária | M9 / M24 | **CB-02** Pagamento a conta de destino fora do cadastro (`payment.destination.used`) | crítico | Conta fora de fornecedor ou funcionário (RN-2, S-03); titular da conta diferente do titular do cadastro (R-01) | sim | M53 RN-2, S-03, R-01; M9 RN-8 |
| Cadastro | M24 | **CB-03** `POST /vendors`: cadastro de beneficiário (o campo bancário ainda não consta em §6) | alto | Cadastro criado e aprovado pela mesma pessoa (C-1, RN-1); `tax_id` duplicado entre conjuntos (regra 5 do mapa); fonte de verificação ausente (D-10) | condicional (retém pagamento até segunda aprovação) | M24 §6; M53 RN-1, D-10, QM-7; mapa C-1, §4 |
| Titular de cobrança | M9 | **CB-04** Titular da conta de recebimento (`coproperty_wompi_credentials.merchant_mode`: NIT da copropiedad ou conta da administradora) | crítico | Troca de `direct_nit` para conta da administradora (C-4); credenciais de sandbox em produção; fallback para credenciais globais (`apps/api/src/wompi/config.ts:28-30`) | condicional (congelar a troca até D-5) | M9 RN-8, §2.3; mapa C-4; M53 D-5 |
| Concessões | M49 | **CB-05** `concession.liquidation.approved`: liquidação com destino e conta do operador | alto | Liquidação sem `destination_fund` (422, RN-8); conta do operador fora do contrato; liquidação gerada e aprovada pela mesma pessoa (mapa C-6) | condicional (depende de Q-2 e D-2 de M49) | M49 RN-5, RN-7, RN-8; mapa §2.16 |
| Cessão | M48 / M24 | **CB-06** `vendor.invoice.assigned`: fatura cedida ou beneficiário diferente do emitente | alto | Cessão sem confirmação do emitente (S-21, R-21); beneficiário diferente do fornecedor; NIT e número já existentes (RN-6 de M48) | sim (retém até confirmação do beneficiário) | M53 §4.3 (S-21), R-21; M48 RN-6, RN-9 |
| Credenciais bancárias | M35 | **CB-07** Acesso ou credencial bancária (`bank_credential.*`, vault) | crítico | Credencial fora do vault (RN-8); extrato de origem diferente do canal do banco (T2 da M53 §4.5); movimento sem ator (RN-3) | não (controle técnico; alerta imediato) | M35 RN-3, RN-8; M53 §4.5 (T2) |

### 3.3 Fornecedores, compras e licitação (M24, M32, M43, M48)

| Área | Módulo | Ação crítica (rota ou evento) | Risco | Sinais de risco | Retenção preventiva? | Fonte (spec §) |
| --- | --- | --- | --- | --- | --- | --- |
| Compras | M24 | **FO-01** `POST /purchase-orders` e `POST /purchase-orders/:id/approve`: OC e aprovação até umbral 2 | alto | Aprovador igual ao criador da OC (C-1, M53 RN-1); OCs repetidas logo abaixo do umbral (fracionamento, `[INFERÊNCIA]`); umbral trocado no mesmo período | sim (aprovação antes do efeito) | M24 §6, RN-4; M53 RN-1, RN-5 |
| Umbrales | M24 | **FO-02** `PUT /approval-thresholds`: nova versão de umbrais | crítico | Alteração sem acta; versão vigente depois de OC em curso; quem altera é também aprovador | sim | M24 §6, RN-3; D-8 de M24; mapa §2.5 |
| Compras | M24 | **FO-03** `POST /purchase-orders/:id/board-act`: OC acima do umbral 2 com acta | alto | Acta sem documento (422); acta sem quórum | sim | M24 §6 |
| Pagamento sem base | M53 / M24 | **FO-04** `purchase_order.paid_without_contract`: pagamento sem contrato ou OC ativa | alto | Qualquer caso (S-01); compra sem recebimento por mais de 5 dias (S-06, `[INFERÊNCIA]`) | sim | M53 §4.3 (S-01, S-06), RN-5 |
| Fornecedor | M24 | **FO-05** `PATCH /vendors/:id/status`: suspensão ou reativação de fornecedor | médio | Reativação sem motivo (422); fornecedor suspenso recebendo OC | não | M24 §6, RN-9 |
| Fornecedor | M24 | **FO-06** Vencimento de póliza ou licença de fornecedor em uso | médio | Póliza vencida (M24 RN-10); licença não verificada (regra 6 do mapa) | condicional (bloquear nova OC) | M24 RN-10; M53 §4.3 (regra 6) |
| Licitação | M43 / M32 | **FO-07** `procurement.bid.opened`: abertura de envelope | alto | Abertura sem dupla participação de papéis distintos (M43 RN-4); acesso antes do fechamento (M43 RN-2, M32 RN-7); `opened_by` igual ao avaliador | sim | M43 RN-2, RN-4, RN-5; M32 RN-7 |
| Licitação | M32 | **FO-08** Definição ou alteração de pesos e matriz do processo (`procurement.process.weights_set`) | crítico | Pesos gravados por quem publica (C-7); pesos alterados depois da abertura; soma diferente de 100 (RN-8) | sim | M32 RN-8; mapa C-7, §2.11 |
| Licitação | M32 / M43 | **FO-09** `procurement.awarded`: adjudicação | crítico | Adjudicação sem M36 `BOARD_MAJORITY` ou `DUAL` (RN-10, D-5); vencedor com conflito declarado (RN-9); adjudicação a quem avaliou | sim | M32 RN-9, RN-10; M43 RN-4; M24 §7 |
| Licitação | M32 | **FO-10** Compra acima de `UM_LICITACION` sem processo formal (`procurement.formal_process_required`) | alto | Compra fracionada; compra que contorna o processo (422); limiar em COP sem valor aprovado (Q-2 de M32) | sim | M32 RN-4, RN-5; mapa §6 Q-2 |
| Portal | M43 | **FO-11** Envio de proposta por token e leitura pública `GET /v1/public/vendor-bids/:token` | médio | Token reutilizado (RN-1); proposta visível antes da abertura (RN-2); coproperty_id exposto no stub | não | M43 RN-1, RN-2; `apps/api/src/app.ts:174` |
| OCR | M48 | **FO-12** Criação de CxP a partir de fatura OCR (`payable.created`) | alto | Agente cria CxP (deve ser 403 `human_only_action`, RN-8); NIT inválido para o país; total acima do limite de revisão (RN-4); campos com baixa confiança (RN-3) | sim (agente nunca confirma CxP) | M48 RN-3, RN-4, RN-7, RN-8 |

### 3.4 Coeficientes, cuotas e cobrança (M1, M8, M10, M22, M25, M54, M58)

| Área | Módulo | Ação crítica (rota ou evento) | Risco | Sinais de risco | Retenção preventiva? | Fonte (spec §) |
| --- | --- | --- | --- | --- | --- | --- |
| Coeficientes | M1 | **CF-01** `POST /v1/coefficients/versions/:id/publish`: publicação de coeficientes | crítico | Soma diferente de 100 % (422, RN-2); coeficiente alterado sem nova versão e vigência (RN-3); publicação sem acta | sim | M1 §6, RN-2, RN-3; `apps/api/src/app.ts:289` |
| Coeficientes | M1 | **CF-02** `PATCH /v1/units/:id`: alteração de unidade (coeficiente, dono, código) | alto | Coeficiente alterado sem versão (409, RN-3); `unit_code` alterado; troca de titular no mesmo ciclo da votação | condicional | M1 §6, RN-1, RN-3; `apps/api/src/app.ts:286` |
| Cobrança extraordinária | M8 / M10 | **CF-03** Cobrança extraordinária ou aumento de cota (`billing.extraordinary.issued`) | crítico | Cobrança sem ata (S-16, RN-9); cota acima do índice por país (S-17, RN-10, QM-5); mesma cobrança para várias unidades | sim (bloqueio de emissão sem ata) | M53 RN-9, RN-10; M53 §4.3 (S-16, S-17); M8 §6 |
| Cobrança | M54 | **CF-04** `collection.contact.sent`: envio de cobrança fora da franja da Ley 2300 | alto | Envio fora de `collection_contact_rules` (já fail-closed, RN-1); envio para unidade com acordo vigente (RN-4); contato após opt-out (D-2 de M54) | sim (já fail-closed em M54 RN-1) | M54 RN-1, RN-3, RN-4, D-2; M53 RN-9 |
| Restrição | M58 / M22 | **CF-05** `resident.access.restricted`: restrição de acesso ou cobrança por morosidade | alto | Restrição lendo o score (M58 RN-1, T-2); restrição sem decisão humana; visitante bloqueado por mora sem parecer (debate COO de M22) | condicional (score nunca dispara sozinho) | M58 RN-1, T-2; M22 debate COO |
| Judicial | M22 | **CF-06** `cobro_cartera_judicial`: status judicial e `judicial_authorization` | crítico | Status judicial sem acta aprovada (RN-2); cobrança judicial de unidade com acordo vigente | sim (recusado sem acta) | M22 RN-2, modelo `judicial_authorization` |
| Sanções | M25 | **CF-07** `convivencia_sanction` do tipo multa e envio a cobrança (M8) | alto | Multa automática (RN-1); multa sem acta aprovada; decisão de comparendo sem ator humano (RN-2) | sim | M25 RN-1, RN-2 |
| Fundo | M45 / M10 | **CF-08** `fund.movement.recorded` de cota extraordinária | alto | Movimento sem acta aprovada (M45 RN-1); acta sem quórum (M10 RN-17) | sim | M45 RN-1; M10 RN-17 |

### 3.5 Papéis, permissões e membresías (M2, M3, M45, M52, M53)

| Área | Módulo | Ação crítica (rota ou evento) | Risco | Sinais de risco | Retenção preventiva? | Fonte (spec §) |
| --- | --- | --- | --- | --- | --- | --- |
| Membresía | M2 | **PE-01** `POST /v1/memberships/invitations`: convite de membro | alto | Convite com papel de tesoureiro, presidente ou consejero para pessoa sem vínculo; e-mail de fornecedor ou de funcionário; convite reenviado | condicional (retém quando o papel é de caixa ou consejo) | M2 §6 (`apps/api/src/app.ts:252`); M53 §3.1 |
| Membresía | M2 | **PE-02** `POST /v1/memberships/invitations/accept`: aceite de convite | alto | Identidade divergente (já responde 404); conta criada no mesmo dia do convite | não (aceite já tem checagens, T-7 de M2) | M2 §6, T-7; `apps/api/src/app.ts:253` |
| Membresía | M2 | **PE-03** `DELETE /v1/memberships/:user_id` (planejado) | médio | Remoção do único aprovador; remoção durante votação ou fluxo de firma | não (reduz privilégio) | M2 §2, §6 (planejado) |
| Perfil | M2 / M53 | **PE-04** Alteração de perfil de autorização sem solicitação (`membership.role.changed`) | alto | Alteração sem solicitação (S-09, RN-8); papéis acumulados (consejo, tesoureiro e admin) na mesma pessoa; alteração fora do horário | sim | M53 RN-8, S-09, RN-11 |
| Segregação | M52 / M24 / M45 | **PE-05** Mesmo titular em duas etapas do mesmo fluxo (cadastro e aprovação; registro e conciliação; emissão e anulação) | alto | Mesma identidade nas duas etapas (RN-11 da M53; regra 1 do mapa) | sim | M53 RN-11; mapa §4 regra 1, conflitos C-1 a C-12 |
| Staff | M52 | **PE-06** `PATCH /v1/workforce/tasks/:id` e alteração de supervisor ou papel de staff | médio | Supervisor trocado para a própria pessoa; papel fora do catálogo (M52 RN-4) | não | M52 RN-4 (mapa §2.19); `apps/api/src/app.ts:316` |
| Plataforma | M2 | **PE-07** Concessão de papel de plataforma (`platform_*`) | crítico | Papel de plataforma sem registro de quem concedeu; acesso a dado de tenant sem sessão auditada | sim | M2 RN-12 (planejado); M53 §2 (G-PLATFORM-ADMIN) |

### 3.6 Consejo, assembleias e votação (M10, M36, M46)

| Área | Módulo | Ação crítica (rota ou evento) | Risco | Sinais de risco | Retenção preventiva? | Fonte (spec §) |
| --- | --- | --- | --- | --- | --- | --- |
| Assembleia | M10 | **AS-01** `POST /v1/assemblies/:id/attendance`: presença e representação (`power_ref`) | alto | Representante é administrador ou consejero que também vota; poder sem registro; mesma unidade registrada duas vezes (409) | sim (votos ficam pendentes de verificação) | M10 §6, RN-5, RN-11; M10 §5 (`represented_by_person_id`) |
| Votação | M10 | **AS-02** `POST /v1/assemblies/:id/items/:itemId/votes`: voto | alto | Voto de quem não está habilitado; voto repetido (409); votação fora do estado `voting` (RN-13) | não (unicidade já garantida por constraint, RN-11) | M10 §6, RN-11, RN-13 |
| Votação | M10 | **AS-03** `POST /v1/assemblies/:id/items/:itemId/close`: fechamento do resultado do item | alto | Fechamento por quem abriu a votação com quórum insuficiente (RN-10); resultado diferente da soma dos votos | sim | M10 §6, RN-10 |
| Acta | M10 | **AS-04** `POST /v1/assemblies/:id/acta-drafts`: geração de acta | alto | Acta sem quórum (RN-17, já bloqueado); itens abertos (409) | não (já bloqueado) | M10 RN-17, §6 |
| Acta | M10 / M46 | **AS-05** `POST /v1/assemblies/:id/acta-drafts/:draftId/send-to-signature`: envio à firma | alto | Envio sem revisão do presidente ou do revisor fiscal (C-9); acta editada depois da votação | sim | M46 §2.15 (C-9); M10 §6; M36 RN-1 a RN-5 |
| Consejo | M10 / M36 | **AS-06** `POST /v1/governance/approvals/:id/vote` (rota existente): voto de aprovação | alto | Voto de membro com conflito declarado (regra 7 do mapa); voto repetido (M36 RN-2) | condicional (conflito declarado) | `apps/api/src/app.ts:261`; M36 RN-2; M34 (bloqueio de pontuação com conflito) |

### 3.7 Documentos publicados, actas e registros (M10, M13, M16, M32, M34, M36, M57)

| Área | Módulo | Ação crítica (rota ou evento) | Risco | Sinais de risco | Retenção preventiva? | Fonte (spec §) |
| --- | --- | --- | --- | --- | --- | --- |
| Documentos | M16 | **DO-01** `POST /v1/documents/assets/:id/publish`: publicação | alto | Publicação sem `document.signing.completed` (RN-7, só `approved` publica, RN-2); hash divergente (422); publicação pelo mesmo que aprovou | sim | M16 §6, RN-2, RN-4, RN-7 |
| Documentos | M16 | **DO-02** `POST /v1/documents/assets/:id/versions`: nova versão de documento publicado | alto | Nova versão de documento publicado sem revisão (D-11 de M16); `sha256` diferente (RN-4) | sim | M16 RN-4, D-11, §6; `apps/api/src/app.ts:342` |
| Documentos | M16 | **DO-03** `DELETE /v1/documents/assets/:id` (soft delete, rota existente) | alto | Exclusão de categoria GOV, FIN ou LEG; exclusões em série; documento com acta vinculada | sim | M16 RN-3, T-8, §6; `apps/api/src/app.ts:341`; M34 RN-6 |
| Documentos | M16 | **DO-04** `GET /v1/documents/assets/:id/download`: download | médio | Downloads em massa; download de categoria restrita fora do papel | não (monitorar; trilha já prevista) | M16 §6 (`document_access_log`) |
| IA em atas | M57 | **DO-05** Publicação de acta gerada por IA (`borrador_ia`) | alto | Publicação sem aprovação humana (409); campo sem fonte tratado como afirmação (T-2) | sim | M57 RN-1, RN-2, T-1, T-3 |
| Atas | M10 / M57 | **DO-06** Edição de acta ou ata já aprovada | crítico | Versão aprovada editada (M57 T-3); ata alterada depois da assinatura; quórum registrado diferente | sim | M57 RN-3; M34 RN-5 (append-only); M10 RN-17 |
| Firma | M16 / M36 | **DO-07** `POST /v1/documents/assets/:id/signature-requests`: pedido de firma | alto | Firma com gate jurídico fechado (409 `SIGNATURE_GATE_CLOSED`); firmantes sem vínculo; OTP repetido | condicional (G-LEGAL-ESIGN) | M16 §6; M36 RN-1, RN-6 |
| Rendición | M32 | **DO-08** `accountability.period.published`: publicação de rendición | alto | Publicação sem M36 `completado` (409 `signature_not_completed`); conciliação com semáforo vermelho sem waiver (RN-3); PDF sem hash | sim | M32 RN-2, RN-3; mapa §2.11 |
| Auditoria | M34 / M13 | **DO-09** Escrita, alteração ou purga de `audit_log` | crítico | UPDATE ou DELETE em `audit_log`; hash encadeado quebrado; purga sem registro `purge.executed` (RN-6) | não (integridade; alerta imediato) | M34 RN-5, RN-6, T-1, T-4; M53 RN-16, RN-17 |

### 3.8 Acesso físico, remoto e credenciais (M3, M12, M15, M18, M21, M20, M70, M71)

| Área | Módulo | Ação crítica (rota ou evento) | Risco | Sinais de risco | Retenção preventiva? | Fonte (spec §) |
| --- | --- | --- | --- | --- | --- | --- |
| Porta | M12 | **AC-01** `POST /v1/access/doors/:id/unlock`: abertura remota de porta | crítico | Sem motivo (400, RN-3); repetição com a mesma chave (RN-5); fora do horário; porta crítica sem presença; mesmo operador abre muitas portas (massa) | condicional (retém fora de horário ou sem motivo validado; nunca retém saída de emergência, QM-2) | M12 §6, RN-3, RN-5, D-11, Q-3, Q-6; M3 §6 (E2) |
| Visita | M3 | **AC-02** `POST /v1/porteria/visits`: visita e credencial temporária | médio | Visita sem documento (RN-1); validade longa; unidade sem vínculo ativo (T-8 de M7) | não | M3 §6 (E1), RN-1, RN-2 |
| Visita | M12 | **AC-03** `POST /v1/access/visitors/:id/provision`: provisão de credencial nas portas | alto | Janela acima do prazo; portas sensíveis; credencial sem visita ativa | condicional | M12 §6; M3 RN-2 |
| Listas | M12 | **AC-04** `POST /v1/access/sync/trigger` e alteração de listas negras e brancas | médio | Lista negra alterada sem motivo; sincronização em massa | não | M12 §4 (US-4), §6, RN-4 |
| Mudança | M18 | **AC-05** `MoveApproved`: credencial temporária para mudança (M3) | alto | Mudança fora da janela; cupo acima de `max_moves_per_day` (409, RN-1); saída sem paz e salvo (RN-5, condicional) | condicional (cupo e paz e salvo, QM-6) | M18 RN-1, RN-5, RN-9 |
| Cancela | M71 | **AC-06** `POST /api/seguridad/video/gates/:gateKey/open`: abertura de cancela | crítico | Placa de outra copropiedad; comando expirado (`expires_at`); unidade inadimplente sem regra de visitante; sem motivo | condicional (negação por padrão já especificada; M53 avalia antes) | M71 §5.3, §6, §8 (fail-closed) |
| Intercom | M15 | **AC-07** `POST /v1/telephony/calls/:id/unlock`: abertura pelo intercom | alto | Chamada não aceita (409); motivo vazio (400); número não vinculado; repetição em curto intervalo | condicional | M15 RN-7, §6 |
| Pânico | M21 | **AC-08** `POST /v1/security/panic`: botão de pânico | crítico | Disparo repetido (idempotência, RN-06); disparo falso | não (nunca reter pânico; M53 só registra e alerta) | M21 §6, RN-04; M52 §4.3 (pânico) |
| Broadcast | M21 / M20 | **AC-09** `POST /v1/security/alerts` (rota existente) e `emergency_broadcast` em mídia indoor | alto | Broadcast por papel fora de `BROADCAST_ROLES` (`apps/api/src/security/alert-rules.ts`); emergência sem PIN do consejo quando exigido (D-5 de M20); broadcast fora de emergência | não para emergência real; condicional para broadcast sem emergência | `apps/api/src/app.ts:277`; M20 RN-7, D-5 |
| Câmeras | M21 | **AC-10** `cctv-references/:id/view-links`: link de visualização de câmera | alto | Link sem incidente aberto; intervalo longo; mesma pessoa visualiza várias vezes; câmera de área privada | condicional (sem incidente, bloquear) | M21 §6 (RN-10), §5 (`cctv_view_logs`) |
| Vídeo | M71 | **AC-11** Exportação de clipe ou snapshot (`clip_ref`) | alto | Clipe sem pedido de incidente; duração acima de 10 s; download fora do tenant | condicional (G-DPA-VIDEO) | M71 §5 (clipe 10 s, snapshot 256 KB); M71 §8 |
| Edge | M71 / M12 | **AC-12** `POST /api/seguridad/video/devices/enroll`: enrolamento de dispositivo de borda | alto | Código de uso único reutilizado; `coproperty_id` do certificado diferente; câmera confirmada sem admin_ph | condicional | M71 §1.2, §6; M68 D-M68-4 |
| Bitácora | M3 / M12 | **AC-13** `GET /v1/access/events` e exportação de bitácora | alto | Bitácora com nome de visitante; exportação sem trilha (M3-6, RN-9) | condicional | M3 §11 (M3-6), RN-9; M12 §6 |
| Wi-Fi | M70 | **AC-14** `POST /v1/wifi/credentials`, `PUT /v1/wifi/credentials/:id/password`, `DELETE /v1/wifi/credentials/:id` (rotas existentes) | médio | Senha trocada de outro residente; sessões acima de 2 por senha; credencial de convidado fora da portaria | não (revogação imediata é o efeito desejado) | M70 §4, §5, §6; `apps/api/src/app.ts:325-331` |

### 3.9 Exportações em massa

| Área | Módulo | Ação crítica (rota ou evento) | Risco | Sinais de risco | Retenção preventiva? | Fonte (spec §) |
| --- | --- | --- | --- | --- | --- | --- |
| Diretório | M1 | **EX-01** Exportação de diretório de unidades e pessoas (rota não criada) | alto | Export do conjunto inteiro por company admin; export sem trilha; PII de contato | condicional (só depois da decisão D-6) | M1 §6 (nota), D-6, RN-6, RN-7 |
| Votação | M10 | **EX-02** `GET /v1/assemblies/:id/vote-trail`: trilha de voto | alto | PII de voto (`person_id`, `choice`) fora do revisor fiscal; exportação repetida | condicional (D-3 pendente) | M10 §6, §5 (PII), §11 |
| Auditoria | M34 | **EX-03** Pacote P6 de auditoria (ZIP) | alto | Export sem `export.requested`; PII fora da finalidade declarada (RN-9); mais de um por tenant por hora (D-8) | condicional (limite de taxa) | M34 RN-9, RN-10, §8 |
| Migração | M31 | **EX-04** `POST /v1/admin-transfers/:id/export`: inventário de 7 itens com hash | alto | Export pela saliente sem consentimento; hash diferente na reexportação (T-9) | condicional | M31 §6, RN-3, T-9 |
| ERP | M47 | **EX-05** `ledger_export_run`: lançamentos para ERP | alto | Lote desbalanceado (422 `unbalanced_entry`); período não fechado (409); envio externo sem AP | sim (envio externo só com AP) | M47 RN-1, RN-5, RN-7, RN-8 |
| Fiscal | M13 | **EX-06** `fiscal.exogena.exported`: exógena pré-validada | alto | Export antes da validação; NIT de pessoa natural em lote | condicional (G-FISC) | M13 RN-12 |
| Folha | M39 | **EX-07** `NoveltyExportBatch`: novedades para folha de terceiro | alto | Export sem pacote aprovado (bloqueado); sem disclaimer; dado de geolocalização | condicional (G-RH-TIME-ENGINE, G-RH-PAYROLL-EXPORT) | M39 RN-4; mapa §2.13 |
| Convivência | M25 | **EX-08** Métricas e export para assembleia | médio | Export com unidade ou nome (viola RN-10) | não | M25 RN-10 |
| Campanhas | M29 / M14 | **EX-09** Relatório de campanha com `resident_id` e exportação de BI | médio | `resident_id` no relatório (T-8 de M29); exportação para BI sem decisão (D-17) | não | M29 RN-12; M14 D-17 |
| Encuestas | M17 | **EX-10** Exportação de resultado de encuesta (`poll.exported`) | médio | PII no PDF ou CSV (RN-6); modo anônimo com voto individual | não | M17 RN-6, T-5 |
| Uso | M37 | **EX-11** Exportação de uso (`usage.exported`) | médio | Conteúdo de widget exportado (RN-6); exportação sem limite | não | M37 RN-6, RN-7 |
| Fraude | M53 | **EX-12** `GET /v1/fraud/aggregates`: leitura de agregado | alto | Consultas com filtros que isolam uma célula (diferença de consultas); limite de consultas (429) ignorado | não (limite de taxa, R-A6) | M53 §6, RN-20 a RN-24; mapa §5A.3 |
| Inventário | M23 | **EX-13** Exportação CSV do inventário para assembleia (M23-7) | baixo | Valores de bens em lote sem assembleia | não | M23 §1, §15 (M23-7) |

### 3.10 Administradora, contratos de bem comum e locação (M31, M49, M50, M51)

| Área | Módulo | Ação crítica (rota ou evento) | Risco | Sinais de risco | Retenção preventiva? | Fonte (spec §) |
| --- | --- | --- | --- | --- | --- | --- |
| Troca | M31 | **AD-01** `POST /v1/admin-transfers` e `POST /v1/admin-transfers/:id/send`: início da troca | crítico | Início por uma só parte (C-14 e mapa §2.10); nova administradora sem registro de vínculo | sim | M31 §6, §2 (planejado); M53 §3.2; mapa §2.10 |
| Troca | M31 | **AD-02** `POST /v1/admin-transfers/:id/consents`: consentimentos | alto | Consentimento sem representante legal; sem timestamp, IP e versão (RN-2) | sim (sem os três consentimentos o estado é `BLOCKED_CONSENT`, RN-1) | M31 RN-1, RN-2, §6 |
| Troca | M31 | **AD-03** `POST /v1/admin-transfers/:id/cutover`: corte atômico | crítico | Corte sem `FISCAL_CUT` e `PAYMENT_HANDOFF`; escrita da saliente após o corte (RN-5); sem rollback automático (RN-6) | sim | M31 §6, RN-3, RN-5, RN-6; `apps/api/src/app.ts:179` (sem rota) |
| Titular | M31 / M9 | **AD-04** Troca de titular de cobrança no `PAYMENT_HANDOFF` | crítico | Conta da administradora como destino de fundos (C-4); saldo sem ata (D-11 de M31) | sim | M31 §6; M9 RN-8; mapa C-4; M53 D-5 |
| Troca | M31 | **AD-05** Escrita da saliente depois do corte, ou em co-visibilidade | alto | Escrita após `FISCAL_CUT` (RN-5); co-visibilidade acima de 7 dias (CCS) | sim (bloquear escrita) | M31 RN-5, C-14 (mapa §3) |
| Concessões | M49 | **AD-06** `concession.report.approved`: relatório de vendas aprovado | alto | Carga e aprovação pela mesma pessoa (RN-4, mapa C-6); período fora do contrato; versão sem `supersedes_id` | sim | M49 RN-4; mapa §2.16; M53 T-8 |
| Concessões | M49 | **AD-07** `concession.contract.approved` e alterações de contrato | alto | Aprovação sem `approval_act_id` (409, RN-9); sobreposição de vigência (RN-2) | sim | M49 RN-2, RN-9 |
| Infraestrutura | M50 | **AD-08** `infra.period.closed` e título de receita | alto | Medição, fechamento e título pelo mesmo papel (C-10); fechamento sem declaração bruta do operador (RN-3); medição alterada depois do fechamento (RN-4) | sim | M50 RN-3, RN-4; mapa C-10 |
| Infraestrutura | M50 | **AD-09** `infra.contract.approved`: contrato de uso de bem comum | alto | Contrato sem alçada definida (fica em `borrador`, RN-1); percentual fora de 0 a 100 (RN-2) | sim (sem alçada, não gera título) | M50 RN-1, RN-2 |
| Locação | M51 | **AD-10** `POST /v1/lease-agreements/:id/activate`: ativação de contrato | alto | Ativação sem aprovação do consejo (C-11, RN-3); ativação sem firma completa (RN-4); locatário não residente sem autorização expressa (RN-10) | sim | M51 RN-3, RN-4, RN-10, §6 (409 `signature_pending`) |
| Locação | M51 | **AD-11** `POST /v1/lease-agreements/:id/periods/generate` e `POST /v1/lease-agreements/:id/revenue`: cargo e receita | alto | Cargo sem relatório auditável (RN-7); receita sem destino (422 `destination_missing`); mesma pessoa cria cargo e registra receita (C-11) | condicional (depende de Q-8 e D-5 de M51) | M51 RN-6, RN-7, RN-8, §6 |
| Locação | M51 | **AD-12** Tarifa de espaço e percentual sobre faturamento (`space_rates`) | médio | Tarifa sem `source_ref`; percentual fora da faixa aprovada (RN-7, Q-8) | condicional | M51 RN-5, RN-7 |

### 3.11 Contabilidade fiscal e conciliação (M13, M35)

| Área | Módulo | Ação crítica (rota ou evento) | Risco | Sinais de risco | Retenção preventiva? | Fonte (spec §) |
| --- | --- | --- | --- | --- | --- | --- |
| Fiscal | M13 | **FI-01** `fiscal.invoice.issued`: emissão de fatura eletrônica | alto | Emissão com flag de produção antes de G-FISC (RN-6); NIT emissor errado; emissor igual ao anulador (C-2) | condicional (G-FISC) | M13 RN-6, RN-7; mapa §2.4 |
| Fiscal | M13 | **FI-02** `fiscal.credit_note.issued`: anulação por nota de crédito | alto | Anulação pelo emissor (C-2); sem motivo; anulação de período fechado | sim | M13 RN-7, T-7; mapa C-2; M53 D-6 |
| Fechamento | M35 | **FI-03** `POST /v1/finance/month-close`: fechamento de período (rota existente) | alto | Fechamento com exceções sem waiver (RN-5, RN-6); fechamento pelo mesmo papel que concilia | sim | M35 RN-5, RN-6; `apps/api/src/app.ts:267` |
| Fechamento | M35 | **FI-04** `accounting_period.reopened`: reabertura de período | alto | Reabertura pelo papel que fechou (RN-6, D-4); reabertura sem registro | sim | M35 RN-6, D-4 |
| Lançamento | M13 | **FI-05** `journal_entry.posted`: lançamento manual | alto | Débito diferente de crédito; lançamento em período fechado (RN-2); conta fora do plano | condicional | M13 RN-1, RN-2 |
| Conciliação | M35 | **FI-06** `reconciliation.matched`: match manual ou exceção | alto | Match pelo mesmo ator que registrou o movimento (RN-4, C-8); match fora da tolerância (RN-2, D-1); exceção sem dono (RN-3) | sim | M35 RN-2 a RN-4; mapa C-8 |
| Extrato | M35 | **FI-07** `bank_statement.imported`: importação OFX ou CSV | médio | Reimportação com `fitid` repetido (RN-1, idempotente); extrato de origem não bancária (Q-2) | não | M35 RN-1, Q-2 |

### 3.12 Pessoal, nómina e agentes de RH (M39, M52)

| Área | Módulo | Ação crítica (rota ou evento) | Risco | Sinais de risco | Retenção preventiva? | Fonte (spec §) |
| --- | --- | --- | --- | --- | --- | --- |
| Pessoal | M52 | **RH-01** `staff.assignment_changed.v1`: cadastro e ativação de staff | alto | Staff duplicado entre conjuntos (regra 5 do mapa); assignação `management_company` sem director (D-2); cadastro e ativação pela mesma pessoa (C-12) | sim | M52 §4.3, RN-1, RN-12; mapa C-12; M53 §4.3 (regra 5) |
| Avaliação | M52 | **RH-02** `POST /v1/workforce/reviews`: fechamento de avaliação | alto | Avaliação fechada pelo cadastrador (C-12); `self_review` (409); avaliação de vendor (409) | sim | M52 RN-6, RN-7, §6; mapa §2.19 |
| Agentes | M52 | **RH-03** `POST /v1/workforce/agents/:id/suspend` | alto | Suspensão por quem não é admin ou supervisor (403); agente que se suspende | condicional | M52 §6; `staff.agent_suspended.v1` (M53 §7) |
| Jornada | M39 | **RH-04** `AttendanceException` e `OvertimePreApproval`: exceção de marcação e hora extra | alto | Exceção registrada e aprovada pela mesma pessoa (C-16); hora extra sem pré-aprovação; marcação de pessoa não mapeada (`DeviceStaffMapping`) | condicional (G-RH-TIME-ENGINE) | M39 §6 (planejado), RN-1; mapa C-16, §2.13 |
| Desligamento | M52 | **RH-05** Encerramento de assignação (`valid_to`) ou desligamento de colaborador | alto | Desligamento sem parecer de Legal (M52 §4.3); desligamento por agente (HUMAN_ONLY, proposta D-11) | condicional | M52 §4.3; ADR-019 §3 |
| Disciplina | M52 | **RH-06** Registro de sanção disciplinar | crítico | Qualquer registro de falta sem revisão humana (M52 §4.3); sanção por agente | sim (HUMAN_ONLY) | M52 §4.3; M53 §1, §14 (D-12); ADR-019 §3 |
| Nómina | M52 / M39 | **RH-07** `payroll.run` e geração de PILA (fora do produto, D-34) | crítico (se entrar no produto) | Pagamento de folha sem contrato ou ata; folha fantasma (M53 T6); encargos não pagos (R-13) | sim (quando existir) | M52 D-34, G-RH-PAYROLL-EXPORT; M53 §4.5 (T6), R-12, R-13 |
| Agentes | M52 / M42 | **RH-08** Agente com cobertura contínua (`AiRun`) e agente em quadro de escala | alto | Agente cria ou aprova assignação; agente registra marcação (RN-17); agente com cobertura sem supervisor humano | sim (HUMAN_ONLY para ações sobre pessoa) | M52 §4.3, RN-15 a RN-17; M42 RN-2, RN-9 |

### 3.13 Patrimônio, seguros e obras (M11, M23, M26)

| Área | Módulo | Ação crítica (rota ou evento) | Risco | Sinais de risco | Retenção preventiva? | Fonte (spec §) |
| --- | --- | --- | --- | --- | --- | --- |
| Patrimônio | M23 | **PA-01** Baixa de bem comum (`asset.status` para `Baja`) | alto | Baixa sem consejo quando exigido (Q-5, D-3); bem com apólice vigente (M26); bem em OT ativa (RN-3) | sim | M23 RN-3, RN-7, Q-5 |
| Seguros | M26 | **PA-02** `POST /v1/claims`: sinistro | alto | Sinistro sem apólice vigente na data (409, RN-4); valor pago acima do reclamado; `asset_id` alterado depois do registro | condicional | M26 RN-4; §5 (`claims`) |
| Seguros | M26 | **PA-03** `POST /v1/policies/:id/renewals`: renovação ou troca de corretora | alto | Renovação sem acta do consejo (D-3); prêmio diferente da apólice (S-10); apólice sem certificado (S-11) | sim | M26 §6, RN-3, RN-8; M53 §4.3 (S-10, S-11) |
| Comissão | M26 | **PA-04** `insurance_commissions`: comissão de corretagem | crítico | Comissão criada antes de D-2 (RN-7); destinatário é quem decide a apólice; comissão visível ao residente | sim | M26 RN-7; mapa C-13; M53 §4.3 (regra 4) |
| Obras | M11 | **PA-05** `POST /v1/work-orders` com custo ou vinculada a fornecedor | médio | OT com custo sem fornecedor aprovado; OT fechada com custo acima do umbral | condicional (vira compra em M24) | M11 §9 (nota de Idempotency-Key); M24 §4 |

### 3.14 Comunicação, publicidade e parceiros (M6, M19, M20, M29, M30, M33)

| Área | Módulo | Ação crítica (rota ou evento) | Risco | Sinais de risco | Retenção preventiva? | Fonte (spec §) |
| --- | --- | --- | --- | --- | --- | --- |
| Comunicação | M6 | **CM-01** Aviso de crise ou envio massivo (`notification.broadcast.sent`) | alto | Envio fora da franja (G-LEGAL-COMMS-HORARIO); mensagem de cobrança sem regra; envio após opt-out (RN-4) | condicional (crise bloqueada por gate) | M6 §4 (RN-2, RN-4), gates |
| Publicidade | M29 | **CM-02** `POST .../campaigns/:cid/approvals`: aprovação de campanha | alto | Aprovação pelo anunciante (C-5, M29 L217); segmentação proibida (RN-5); fee sem controle de quem aprova (RN-13) | condicional | M29 RN-2, RN-5, RN-13; mapa C-5 |
| Publicidade | M29 | **CM-03** Pausa ou encerramento de campanha | médio | Pausa pelo mesmo papel que criou (C-17); campanha sem pausa depois de queixa | não | M29 §6 (`pause`, `finish`); mapa C-17 |
| Parceiros | M30 | **CM-04** Publicação de parceiro e selo "verificado" (`partner.verified`) | alto | Selo sem `verified_doc_id` (RN-9); cupom sem limite de uso (C-6 de M30); decisão sem segunda aprovação (C-5) | condicional | M30 RN-1, RN-2, RN-9; mapa §2.9 |
| Parceiros | M30 | **CM-05** Suspensão de parceiro por queixas (`partner.suspended`) | médio | Suspensão sem limiar aprovado (Q-5); suspensão por quem é o próprio parceiro | não | M30 RN-5; mapa §2.9 |
| IA em canais | M19 | **CM-06** Ação de IA com efeito colateral em canal (`ai.action.executed`) | alto | Efeito colateral sem aceite humano (RN-4); resposta sem fonte publicada (RN-1); tema sensível sem modelo aprovado (RN-3) | sim | M19 RN-1, RN-3, RN-4 |
| SAC | M33 | **CM-07** Resposta de queixa formal com decisão de política (`sac.decision.issued`) | alto | Decisão de política por agente (HUMAN_ONLY, RN-10); ticket que altera saldo (RN-9) | sim | M33 RN-9, RN-10 |
| Mídia indoor | M20 | **CM-08** Lance programático ou rede externa em tela (`indoor.screen.bidding`) | alto | Integração com SSP, DSP ou RTB (RN-1) | não (negado por padrão, RN-1) | M20 RN-1, RN-3 |

### 3.15 Agentes de IA e execução de ferramentas (M19, M37, M40, M42, M44, M46, M53)

| Área | Módulo | Ação crítica (rota ou evento) | Risco | Sinais de risco | Retenção preventiva? | Fonte (spec §) |
| --- | --- | --- | --- | --- | --- | --- |
| Ferramentas | M42 | **IA-01** `POST /v1/agents/tool/:toolId` e `POST /v1/integrations/openbot/tool/:toolId` (rotas existentes): execução de ferramenta | crítico | Ferramenta de escrita sem `ApprovalRequest`; agente sem perfil completo (400 `agent_profile_incomplete`, RN-1); ferramenta HUMAN_ONLY (RN-7); execução depois do kill switch do tenant (RN-10) | sim (para ferramentas de escrita) | M42 RN-1, RN-6, RN-7, RN-10; `apps/api/src/app.ts:442`, `:458` |
| MCP | M42 | **IA-02** `POST /v1/agents/mcp` e `POST /v1/integrations/openbot/mcp` (rotas existentes) | alto | Escopo de tenant ausente; ferramenta de escrita chamada por leitura | condicional | M42 RN-13; `apps/api/src/app.ts:437`, `:458` |
| OAuth | M42 | **IA-03** `POST /v1/agents/oauth/authorize`, `/token` e `/register` (hoje responde "não pronto") | alto | Ativação antes de G-AGENT-OPS; token emitido sem mandato | não (já recusado por `handleOAuthNotReady`) | M42; M53 §2 (G-AGENT-OPS); `apps/api/src/app.ts:448-452` |
| Autoaprovação | M42 / M52 | **IA-04** `approval.self_approved`: agente aprova o que criou | crítico | Mesmo ator na criação e na aprovação (403 `segregation_of_duties`); violação de RN-9 | sim | M42 RN-9; M52 RN-15; M53 RN-12 |
| Conhecimento | M53 | **IA-05** `fraud.knowledge.published` e escrita no global | crítico | Escrita direta no global (403, RN-26); proposta sem revisão humana; agregado com menos de 5 tenants (RN-20) | sim | M53 RN-26, D-KB-1; M42 RN-13 |
| Obrigações | M44 | **IA-06** `POST /v1/obligations/:id/close`: fechamento de obrigação | alto | Agente fecha obrigação (403 `human_only_action`, T-5); obrigação de seguro duplicada (T-6) | sim | M44 RN-7, T-5, T-6 |
| Convocatória | M46 / M57 | **IA-07** Envio de convocatória ou publicação de acta por agente | alto | Envio por agente (M46 RN-9 proíbe); acta publicada sem aprovação (M57 RN-1) | sim | M46 RN-9; M57 RN-1; M53 RN-12 |
| Desktop | M40 | **IA-08** Computer Use ou controle de desktop | crítico | Execução sem `ApprovalRequest` em ação sensível (ADR-019 §3); escopo sem tenant | sim (bloqueado até G-CU-SEC) | M40 §2 (G-CU-SEC), RN-4; ADR-019 §3 |
| Mandato | M53 | **IA-09** Agente de cruzamento com leitura ampla de tenant (M8, M13, M22, M24) | alto | Leitura fora de mandato (C-1, RN-25); escrita fora do alerta (RN-25) | sim (bloqueio de mandato) | M53 RN-25, §3.3, §11.4 (C-1) |
| Monitoramento | M37 | **IA-10** Agente de monitoramento lendo dado de uso por pessoa | médio | Leitura de dado de uso por pessoa; exportação pelo agente | não | M37 §8 (RN-6); M53 RN-12 |

### 3.16 Integrações, chaves e credenciais (M9, M12, M31, M35, M38, M47, M68, M70, M71)

| Área | Módulo | Ação crítica (rota ou evento) | Risco | Sinais de risco | Retenção preventiva? | Fonte (spec §) |
| --- | --- | --- | --- | --- | --- | --- |
| Google | M38 | **IN-01** Conexão Google, provisionamento T3 e escopo amplo de Drive | alto | Escopo amplo sem aprovação T3 (RN-3, RN-9); token de um âmbito lendo outro (RN-1) | sim (HUMAN_ONLY) | M38 RN-1, RN-3, RN-9 |
| Vault | M47 / M35 | **IN-02** Rotação ou leitura de credencial de ERP ou banco (vault) | crítico | Segredo em arquivo ou log (M47 RN-6, M35 RN-8); rotação fora de janela | não | M47 RN-6; M35 RN-8; ADR-017 |
| Pagamento | M9 | **IN-03** Ambiente e chave de integridade Wompi (`WOMPI_ENV`) | crítico | Ambiente sandbox em produção; fallback para credenciais globais (`apps/api/src/wompi/config.ts:28-30`) | não | M9 RN-7, §9 |
| Dispositivos | M68 / M12 | **IN-04** Credencial de dispositivo e tópico MQTT (`device.credential.issued`) | alto | Tópico com `coproperty_id` vindo do payload (D-M68-4); `allow_anonymous` | não | M68 D-M68-4; M66 (linha 187); M12 §6 |
| Wi-Fi | M70 | **IN-05** Chave mestra da senha diária de convidado (`wifi.master_key.rotated`) | crítico | Rotação afeta todas as copropiedades no dia seguinte (impacto em massa); acesso à chave fora de procedimento | condicional (retém a rotação até o procedimento aprovado) | M70 §5.2 (rotação e ADR a criar) |
| Revogação | M31 | **IN-06** `admin_transfer.cutover_completed`: revogação de tokens e credenciais após a troca | alto | Tokens do saliente não revogados; credenciais MQTT não rotacionadas | não (ação pós-corte, deve ser automática) | M31 §7; M38; M12 |
| Vídeo | M71 | **IN-07** Configuração de câmera e credencial RTSP por `staff` | alto | `staff` altera câmera (`CAMERA_MANAGER_ROLES`); credencial RTSP fora da borda | condicional | M71 §1.2, §4 (papéis) |

### 3.17 Plataforma GestiaPH (suporte, flags, faturamento, conjuntos)

| Área | Módulo | Ação crítica (rota ou evento) | Risco | Sinais de risco | Retenção preventiva? | Fonte (spec §) |
| --- | --- | --- | --- | --- | --- | --- |
| Suporte | Plataforma | **PL-01** `POST /v1/platform/support-sessions`: sessão de suporte com acesso a tenant | crítico | Sessão sem motivo ou sem trilha; acesso a alerta ou dado de tenant (G-PLATFORM-ADMIN); quem atende também aprova | condicional (leitura sem ticket fica retida) | `apps/api/src/app.ts:408`; M53 §2; M34 (compliance de plataforma) |
| Flags | Plataforma | **PL-02** `PATCH /v1/platform/ops/flags/:key`: feature flag | crítico | Flag que desliga controle (kill switch, fraude, retenção) sem dupla aprovação; flag global sem tenant | sim | `apps/api/src/app.ts:395`; M53 RN-14; M42 RN-10 |
| Faturamento | Plataforma | **PL-03** `POST /v1/platform/finance/credit-notes` e `POST /v1/platform/finance/invoices` | alto | Nota de crédito sem fatura de origem; emitida por quem emitiu a fatura | sim | `apps/api/src/app.ts:400`, `:401`; M13 RN-7; mapa C-2 |
| Conjuntos | Plataforma | **PL-04** `POST /v1/platform/clients/:id/suspend` e `POST /v1/platform/clients/:id/reactivate` | alto | Suspensão de conjunto inteiro (impacto em massa); sem motivo | condicional | `apps/api/src/app.ts:403`; M53 §1 (massa) |
| Onboarding | Plataforma | **PL-05** `POST /v1/platform/onboarding/runs/:id/ready`: liberação de conjunto | médio | Conjunto liberado com checklist incompleto (G-PAY, G-FISC) | não | `apps/api/src/app.ts:391`; `docs/programa/checklist-onboarding-wompi-copropiedad.md` (texto) |
| Contatos | Plataforma | **PL-06** `POST /v1/platform/sales/leads/:id/contact-reveal` | médio | Revelação de contato do conjunto sem motivo; lote de revelações | não | `apps/api/src/app.ts:384`; M28 (privacidade de contato) |
| Plantão | M21 | **PL-07** `POST`, `PATCH` e `DELETE /v1/oncall-contacts` | médio | Contato de plantão apagado; plantão sem contato de escalonamento | não | `apps/api/src/app.ts:366-370`; M21 (escalonamento) |

### 3.18 Anti-fraude (configuração do próprio módulo, M34 e M53)

| Área | Módulo | Ação crítica (rota ou evento) | Risco | Sinais de risco | Retenção preventiva? | Fonte (spec §) |
| --- | --- | --- | --- | --- | --- | --- |
| Regras | M53 | **AF-01** `fraud_control_rule`: criar, aprovar, mudar limiar ou ação, aposentar regra (`fraud.rule.changed`) | crítico | `approved_by` igual a `created_by` (RN-11); limiar alterado sem valor aprovado (D-3, 422 `threshold_not_configured`); regra aposentada sem motivo | sim | M53 §5.1, RN-11, D-2, D-3, §6 |
| Kill switch | M53 | **AF-02** `POST /v1/fraud/kill-switch` | crítico | Desligamento de módulo sem `ApprovalRequest` (AP); desligamento pela mesma pessoa que opera o agente | sim (AP distinto, RN-14) | M53 §6, RN-14, §4.4; mapa C-8 (M53 §11.4) |
| Liberação | M53 | **AF-03** `POST /v1/fraud/holds/:id/release` | crítico | Liberação por agente (403 `human_only_action`); liberação sem dupla aprovação (409); liberação pelo mesmo que propôs | sim (ato humano) | M53 §6, RN-12, RN-13, D-2 |
| Alertas | M53 | **AF-04** `POST /v1/fraud/alerts/:id/close` | alto | Fechamento pelo alvo da regra (RN-15, C-2); fechamento sem motivo (400) | condicional (agente pode fechar? D-KB-9) | M53 §6, RN-15; §5A.6 (D-KB-9) |
| Conhecimento | M53 | **AF-05** `POST /v1/fraud/knowledge/proposals` | alto | Proposta com dado de tenant ou nome de pessoa (RN-27); publicação sem revisão | sim | M53 RN-26, RN-27, §6; D-KB-1, D-KB-2 |
| Painel | M53 | **AF-06** `GET /v1/fraud/owner-panel` e `GET /v1/fraud/alerts` | médio | Painel com nome de fornecedor ou valor de caso (RN-18); alerta usado como arma de reputação (C-7) | não | M53 RN-18, C-7, T-10 |
| Trilha | M34 | **AF-07** Purga de `audit_log` e alteração de `retention_policy` | alto | Purga antes do prazo (M34 T-4); prazo alterado sem decisão (Q-2 de M53) | sim | M34 RN-6, T-4; M53 §8, Q-2 |

## 4. Resumo quantitativo

Contagem de linhas da seção 3 por nível de risco (feita sobre o próprio arquivo).

| Risco | Linhas |
| --- | --- |
| crítico | 37 |
| alto | 97 |
| médio | 25 |
| baixo | 2 |
| **Total** | **161** |

As linhas críticas concentram dinheiro, acesso físico e o controle do próprio anti-fraude. Entre as críticas, as de retenção `não` (`IN-02`, `IN-03`, `DO-09`, `AC-08`, `AC-06` como negação por padrão) não são candidatas a hold: pedem controle técnico ou alerta.

## 5. Contrato do hook

Esta seção define o contrato que cada módulo deve cumprir para toda ação que muda estado. É proposta: nada disto existe no código hoje.

1. **Declaração por ação.** Cada rota mutável (`POST`, `PUT`, `PATCH`, `DELETE`) e cada evento que produz efeito tem uma entrada em `apps/api/src/security/critical-actions.ts` (arquivo a criar). A entrada registra: `action_id`, módulo dono, nível de risco (seção 2.2), retenção preventiva (`sim`, `não`, `condicional`), critérios de dinheiro, acesso, irreversibilidade, poder e massa (seção 2.1), se a ação é `HUMAN_ONLY` (ADR-019 §3), e o papel que aprova.
2. **Teste de CI.** Um teste de cobertura falha quando uma rota mutável não tem entrada em `critical-actions.ts`. Vale também para rota marcada como "não crítica" sem justificativa. Hoje `apps/api/src/app.ts` tem 67 chamadas de escrita, todas sem entrada; a primeira execução do teste deve falhar, e a lista de falhas vira o backlog de classificação.
3. **Avaliação antes do efeito.** Ação crítica chama a avaliação do M53 antes de produzir efeito. Estados: `allowed` (executa), `held` (fica `pending` até resposta humana), `denied` (não executa). A ação não muda de estado enquanto não houver resposta. A chamada é idempotente pela chave `action_id` mais hash do payload. A rota de avaliação não existe em M53 §6 e precisa ser especificada (QM-8).
4. **Fail-closed.** Se o M53 não responde, expira ou está fora do ar, a ação crítica fica `pending` e não executa. Exceções de segurança (pânico, saída de emergência, abertura de porta em evacuação) não podem ficar presas por falha do M53. Essas exceções dependem de decisão (QM-2 e QM-3); até lá, a ação segue pela regra de segurança já especificada e o M53 só registra.
5. **Escalonamento para o conselho.** Quando a avaliação marca um ato como suspeito, M53 abre `ApprovalRequest` e notifica todos os membros elegíveis do consejo, que autorizam ou não por votação (M36, modo `BOARD_MAJORITY` ou `BOARD_ALL`). O quórum fica `[PENDENTE-ASESOR]` (M36 RN-1). Esse é o caminho da retenção até a decisão. A origem desta regra é a direção do dono registrada no timeline do projeto (ver nota abaixo); não é norma de spec.
6. **Agir antes do prejuízo.** A retenção ocorre no momento do pedido, antes do efeito, e não depois da perda. Em cruzamento, a mudança de conta ou de titular é ato suspeito por si: a retenção começa no evento de mudança, sem esperar o pagamento (CB-01, CB-02, CB-04).
7. **Análise caso a caso.** O M53 avalia cada ação pelos sinais da linha (seção 3), não por bloqueio automático de categoria. Limiar ainda não aprovado (D-3) fica em `pending` com motivo `threshold_not_configured`, não é inventado.
8. **Agente não decide.** Agente de M53 pode criar alerta e propor retenção (RN-13). Liberação, reverso, alteração de fornecedor, sanção e decisão de pessoa são humanos (RN-12, RN-13, ADR-019 §3). Kill switch por módulo e tenant interrompe o agente, mas não desliga a avaliação de ações críticas nem a retenção já aplicada (M53 RN-14).
9. **Trilha.** Toda avaliação, retenção, liberação e decisão do conselho gera linha em `audit_log` com `prev_hash` (M53 RN-16, RN-17; M34 RN-5).

Nota sobre a origem da regra 5 e da regra 6: a direção de que um ato suspeito abre votação de todo o conselho, e de que o sistema age antes do prejuízo, consta do timeline do projeto relatado ao agente. Ela é tratada aqui como direção de desenho a validar com o dono (QM-5), não como fonte normativa.

## 6. Lacunas e perguntas

| ID | Pergunta | Dono | Linhas afetadas |
| --- | --- | --- | --- |
| QM-1 | Desconto e condonação de cartera não têm rota, regra ou D-n na spec de M8. Quem aprova, qual faixa, e se exige ata? | CFO + asesor | PG-11 |
| QM-2 | Qual regra vale para abertura de porta, cancela e pânico quando o M53 retém? Retenção nunca pode impedir saída de emergência. | CSO + CTO + asesor | AC-01, AC-06, AC-08 |
| QM-3 | Fila humana e prazo quando o M53 está indisponível (fail-closed da seção 5.4) | CTO + CEO | todas as críticas |
| QM-4 | Limite de ação automática do agente antes de decisão humana (Q-10 da M53) | asesor + CEO | PG-03, CB-01, AF-03 |
| QM-5 | Quórum, prazo e tratamento de conflito na votação do conselho para ato suspeito (quando o membro envolvido é do conselho, C-2 da M53). Validar a direção do dono | CEO + asesor | regra 5 da seção 5; CF-03, AD-01 |
| QM-6 | Valores de limiar (S-04, S-06, S-12, S-19, S-22: D-3) e retenção de cupo e paz e salvo de mudança (M18 Q-1, Q-3) | CFO + asesor | FO-04, RH-04, AC-05 |
| QM-7 | Onde fica a conta bancária do fornecedor, se `POST /vendors` não tem campo bancário (M24 §6). Fonte de verificação (D-10) | CTO + CFO | CB-03, CB-02 |
| QM-8 | Rota de avaliação do hook: nome, payload, resposta e idempotência. M53 §6 não lista essa rota | CTO | seção 5 |
| QM-9 | Estado do export de diretório (D-6 de M1) e do export de trilha de voto (D-3 de M10) | CEO + asesor | EX-01, EX-02 |
| QM-10 | Estado de G-TENANT (`en progreso` e `abierto` no mesmo gate, C-5 da M53) antes de qualquer retenção de tenant | CTO | todas |
| QM-11 | Responsabilidade por chargeback e reembolso (Q-4 e Q-5 da M9) | CFO + asesor | PG-08 |
| QM-12 | Titular da conta de recebimento (D-5 de M53 e C-4 do mapa). Decidir antes de produção | CEO + CFO | CB-04, AD-04 |
| QM-13 | Classificação das 67 chamadas de escrita de `apps/api/src/app.ts` com entrada em `critical-actions.ts`. Ordem de prioridade: `/v1/platform/*`, `/v1/agents/*`, `/v1/wifi/*`, `/v1/documents/*` | CTO | seção 5.2 |

## 7. Referências

- Spec do módulo: [M53-anti-fraude.md](../../../specs/modulos/M53-anti-fraude.md) (RN-1 a RN-27; §6 API; §7 eventos; §11 decisões).
- Mapa de superfícies: [mapa-superficies-fraude.md](mapa-superficies-fraude.md) (§2 por módulo; §3 conflitos C-1 a C-17; §4 fontes; §5A base compartilhada).
- Operação por agentes: [ADR-019](../../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md) (§2 mecanismo; §3 `HUMAN_ONLY`).
- Pesquisa de tipologias: [pesquisa-fraudes-administracion-ph.md](pesquisa-fraudes-administracion-ph.md) (sinais S-01 a S-22 em §4; regras R-01 a R-21 em §7).

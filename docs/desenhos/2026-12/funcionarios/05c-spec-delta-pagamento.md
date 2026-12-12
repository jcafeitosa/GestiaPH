# GestiaPH — Funcionários e diaristas dos residentes · 05c Spec delta do dado de pagamento e do comprovante externo (M72) — REVISADA

**Time:** Database C + Design Patterns C + Architect C (assinando) · **Coordenação:** Lume (centro) · **Data:** 2026-12-12 (revisão 15:04 -05)

> ## Regra da plataforma (decisão revista do Julio, 2026-12-12 15:04 -05)
> **Não existe opção de pagar serviços de terceiros pelo app.** Não há modo habilitado, modo configurável por condomínio nem configuração por copropiedad. Fica **só o campo para o trabalhador informar os dados de pagamento** (Nequi, Daviplata, Bre-B, conta, QR, espécie); **o residente paga fora do app**, registra o comprovante e **o trabalhador confirma**. Esta regra vale para todo serviço de terceiro do M72 e supersede a decisão de 15:01 (três modos) e a F4 do 04c (§6.4). Reabrir exige decisão nova do Julio + gate jurídico/financeiro — não é feature flag, não é configuração, não é expansão silenciosa.

**Base obrigatória lida:** relatório-mestre `gestiaph-funcionarios-diaristas-relatorio.md`, anexo 03 (spec executável: 10 tabelas novas + 5 estendidas, 20 contratos, 28 rotas, 14 telas, E-FUN-01..05 = 11,0 sem-equipe) e anexo 04c, em especial a **F4** (pagamento da diária pelo app, dentro de E-FUN-08), aqui declarada **supersedida**.
**Fronteiras herdadas, inegociáveis:** condomínio nunca é empregador nem coempregador; plataforma nunca custodia, retém, compensa, adianta **nem orquestra** dinheiro de terceiro (04c D-INV-04, endurecido pela regra acima); dado financeiro é classe B e só existe para o par empregador↔trabalhador; RLS regra C `TO gestiaph_app` + `FORCE RLS` + FK composta `(id, coproperty_id)`; migration em fatias na fila viva, sem slot prometido. Desenho/documentação, **não implementação**. Produto es-CO, conversa pt-BR, código/identificadores em inglês.

**O que esta revisão removeu da versão de 15:01:** modos por copropiedad (`in_app_only`/`external_only`/`both`), tabela e histórico de configuração, intenção de pagamento pelo app e trilho (M55/Bre-B para terceiro), enforcement de modo, snapshot de modo, idempotência/webhook/estorno de trilho, tela de configuração da administração e o épico de configuração. **O que fica e foi ajustado:** dado de pagamento versionado/cifrado/mascarado, QR validado, disclosure por engagement, alerta de troca com ciência do empregador, comprovante externo versionado, ack append-only do trabalhador, agregado sem valores.

## 0. Números crus (delta vs base+04c ajustada vs M72 somado)

```
Delta revisado (só externo)   ████████████████████  campo do trabalhador + comprovante + ack, sem trilho
Pagamento pelo app            ░░░░░░░░░░░░░░░░░░░░  0 — removido por decisão; ausência é invariante testável (P-INV-01)
Código hoje                   ░░░░░░░░░░░░░░░░░░░░  0% (M72 inteiro é spec; base 03 e delta 04c idem)
```

A coluna do meio é **base 03 + delta 04c já ajustada**: a F4 supersedida saiu dela (tabela de intenção, 4 contratos, 4 rotas, tela TW-RES-08, 3 eventos, FUN2-T16..T20, cenário de seed Bre-B e **2,0 sem-equipe**). Sem esse ajuste, o somado contaria duas vezes um caminho que não existe mais.

| Item | Delta 05c revisado (incremental) | Base 03 + 04c ajustada (sem F4) | M72 somado |
|---|---|---|---|
| Pagamento de terceiro pelo app | **0** (regra da plataforma, P-INV-01) | 0 (F4 supersedida, §6.4) | **0** |
| Tabelas novas | **6** (§2.1) | 22 (23 − 1 intenção F4) | **28** |
| Superfícies estendidas | **4** (2 do M72 + 2 de vizinhos, §2.2) | 12 (13 − 1 extensão F4) | 16 |
| Contratos Zod novos | **15** (+1 revisado sem recontar, §3.1) | 54 (58 − 4 F4) | **69** |
| Rotas novas | **18** (+1 revisada sem recontar, §3.2) | 75 (79 − 4 F4) | **93** |
| Telas novas (seções não contam) | **3** (+3 seções, §3.3) | 24 (25 − TW-RES-08 da F4) | **27** |
| Eventos M73 novos | **9** (§3.4) | 33 (36 − 3 F4) | 42 |
| Templates de notificação es-CO | **8** (§3.5) | 11 (base 02) | 19 |
| Invariantes de banco novas | **18** (`P-INV-01..18`, §2.4) | 32 (20 base + 12 do 04c) | 50 |
| Testes nomeados | **38** (`FUN3-T01..T38`, §4) | 107 (112 − FUN2-T16..T20) | **145** |
| Cenários de seed es-CO | **+6** (§5) | 19 (20 − diária Bre-B) | 25 |
| Épicos | **2** (E-FUN-11..12, §6.1) | 10 (E-FUN-01..10; E-FUN-08 fica F5+F9) | **12** |
| Estimativa | **3,5 sem-equipe** incremental | 25,5 (27,5 − 2,0 da F4) | **29,0** |
| Corte vendável | **3,5** (delta inteiro, §6.2) | 9,5 combinado (F4 nunca esteve no corte) | **13,0 combinado** |
| Fatias de migration | 2 (F-FUN-10..11, §6.3), fila viva, **sem slot prometido** | 9 (F-FUN-7 fica só com F9) | 11 |

**Deduplicação em uma frase:** o ack básico e o registro de pagamento já estão estimados na base (E-FUN-03) e **não são recontados**; o incremental de verdade é o dado de pagamento do trabalhador versionado/cifrado com QR validado, disclosure e alerta de troca, o comprovante externo como artefato versionado, o ack como evento append-only amarrado ao comprovante, o agregado sem valores e a invariante de ausência do pagamento pelo app. Contra a versão de 15:01, o M72 cai de 33,0 para **29,0 sem-equipe** (−2,0 da F4 que sai do plano, −1,0 do épico de configuração, −1,5 do endurecimento do modo app, +0,5 do agregado/ausência absorvidos em E-FUN-12).

**Tese em 4 frases.** (1) O dinheiro nunca entra na plataforma — nem custodiado, nem orquestrado: o app guarda **para onde** pagar (dado do trabalhador, classe B, só para o par) e **a prova** de que pagou fora (comprovante + ack), nada mais. (2) Sem configuração por condomínio, não há modo para administrar, histórico para governar nem enforcement para furar: a ausência do caminho é a garantia, e ela é testável por varredura de schema/rotas (P-INV-01). (3) Troca de dado de pagamento é o vetor de fraude clássico (trocar a chave Nequi da diarista): aqui ela nunca sobrescreve, gera versão nova + alerta ao empregador, e **bloqueia a revelação até o empregador reconhecer a troca**. (4) Administração, consejo, administradora e portería nunca veem destino, valor nominal, comprovante ou ack nominal — no máximo agregado de contagens sem valores, com célula pequena suprimida.

## 1. O fluxo único e a matriz de partes

### 1.1 Fluxo (único, sem modo)

1. **Trabalhador informa o dado** uma vez por slot (ex.: "mi Nequi"), por conta ou link sem conta: `nequi` · `daviplata` · `bre_b_key` · `bank_account` · `qr_code` · `cash` (espécie, sem identificador). Versionado, cifrado, mascarado por default, QR validado antes de ativar (§2.3).
2. **Disclosure por engagement:** cada casa empregadora só vê o destino que o trabalhador divulgou para aquele par; diarista em 3 casas não vaza destino entre empregadores.
3. **Residente revela sob auditoria** (step-up, finalidade, `no-store`) o identificador completo do seu par — ou escaneia o QR validado — e **paga fora do app** pelo canal dele (app do banco, Nequi, Daviplata, Bre-B, espécie). A GestiaPH não inicia, não confirma no trilho e não recebe callback de dinheiro.
4. **Residente registra o pagamento** (valor, data, canal, versão do destino usada) e sobe o **comprovante externo** (foto/PDF da transferência, ou declaração de espécie).
5. **Trabalhador confirma, contesta, marca não recebido ou parcial** — ack append-only amarrado ao comprovante exato; prazo decorrido nunca confirma.

Espécie não é exceção: é um `kind`/`channel` de primeira classe do mesmo fluxo (declaração + ack), porque sem trilho não há modo do qual ela precise ser exceção.

### 1.2 Matriz de partes (cada linha vira permissão, tela ou teste)

| # | Parte | Vê · Decide · Paga · Contesta | Destino |
|---|---|---|---|
| 1 | **Empregador residente** | Vê destino mascarado do seu par, alertas de troca, seus registros/comprovantes/acks · Decide revelar destino (auditado), registrar pagamento e comprovante · Paga a diária **fora do app** · Contesta ack/registro | TW-RES-08, FUN3-T13..T28 |
| 2 | **Trabalhador/diarista** | Vê os próprios destinos (todas as versões), quem tem disclosure, comprovantes a confirmar · Decide cadastrar/trocar/revogar destino, preferência, ack/contestar · Paga nada · Contesta pagamento não recebido/parcial | TW-TRA-06/07, FUN3-T05..T28 |
| 3 | **Empresa** (regime `empresa`) | Destino é da empresa, cadastrado por representante; trabalhador nomeado não vê dado financeiro da empresa · Decide destino da empresa · Recebe fora do app · Contesta via representante | P-INV-13, FUN3-T20 |
| 4 | **Administrador** (`admin_ph`) | Vê **só agregado sem valores** (contagens/taxas, k≥5) · Decide nada de pagamento (não há configuração) · Paga nada · **Nunca** vê destino, valor nominal, comprovante ou ack nominal (0 linhas) | Seção de agregado, FUN3-T02, T29 |
| 5 | **Consejo** | Agregado classe C, idem administração · Nunca vê dado do par | Seção TW-GOB-01, FUN3-T30 |
| 6 | **Administradora** | Agregado comparável entre conjuntos com link · Nunca vê nominal nem atravessa tenant | Seção TW-ADM-01, FUN3-T31 |
| 7 | **Portería/vigilância** | **Nada** de pagamento: sem rota, sem policy, sem tela. Pagamento não condiciona entrada | FUN3-T32 |
| 8 | **Profissional classe R** (contador/abogado do residente) | Só com grant escopado `datos_pago`/`comprobantes` e prazo, sem GUC de copropiedad (padrão 03 §3.2); leitura auditada em M34 | P-INV-12, FUN3-T33 |
| 9 | **Plataforma GestiaPH** | Metadado e agregado anonimizado; suporte **não** revela destino nem lê comprovante · Nunca custodia, nunca orquestra, nunca paga, nunca dá ack | FUN3-T34, P-INV-01/14 |
| 10 | **Nequi/Daviplata/Bre-B/banco** | Não são integração: são o destino que o residente usa fora do app. Nenhum adapter, webhook ou credencial de trilho existe no M72 | P-INV-01, FUN3-T01 |
| 11 | **Autoridade** (SIC, juez, UGPP) | Só o requerido pelo canal legal, entrega registrada; dado financeiro não sai por rota de produto | FUN3-T35 |

**Autonomia do agente:** faixa A = expirar link, enviar lembrete opt-in, gerar agregado; faixa B = preparar dossiê de contestação; faixa C (nunca autônomo) = revelar destino, trocar dado de pagamento, registrar pagamento em nome do residente, dar ack.

## 2. Spec executável — tabelas, RLS, invariantes

Convenção herdada: base de rotas do 03 §3.5 (`/v1/coproperties/:copropertyId/trabajadores-unidad`, prefixo a confirmar na implementação); contratos em `packages/contracts/src/trabajadores-unidad.ts` (seção delta de pagamento); eventos M73 `unit_worker.<entidade>.<acao>.v1` sem conteúdo classe B (04c D-INV-11). Valores monetários: **inteiros em centavos de COP** (`amount_minor`), moeda única `COP` nesta fatia. GUCs transacionais da base (03 §3.2): `app.coproperty_id`, `app.user_id`, `app.unit_id`, `app.person_id`, `app.role`.

### 2.1 Tabelas novas (6)

Regra geral (todas): `coproperty_id` obrigatório, `ENABLE + FORCE ROW LEVEL SECURITY`, toda policy **`TO gestiaph_app`** (regra C, sem exceção), FK composta `(id, coproperty_id)`, grants mínimos, teste de policy por tabela. Tabelas classe B têm policy mais estreita que o tenant: leitura só do par empregador↔trabalhador (ou grant classe R escopado) — ausência de policy para `admin_ph`/consejo/portería/administradora/plataforma = **0 linhas**, não filtro de aplicação (padrão 03 inv. 5). **Não existe** tabela de configuração de modo nem de intenção de pagamento (P-INV-01).

| # | Tabela | Classe | Conteúdo essencial e desenho |
|---|---|---|---|
| P1 | `unit_worker_payout_destination` | **B** (financeiro) | Destino de pagamento **versionado e cifrado**, dono = pessoa do trabalhador (ou da empresa) **dentro da copropiedad**: `owner_person_id`, `slot_id` (identidade estável do destino, ex.: "mi Nequi"), `version_no` por slot, `kind` (`nequi`/`daviplata`/`bre_b_key`/`bank_account`/`qr_code`/`cash`), `identifier_ciphertext` + `holder_name_ciphertext` (envelope encryption, §2.3), `identifier_masked` (derivado, ex.: `••• 4567`), `identifier_fingerprint` (HMAC com chave de servidor, p/ detectar troca sem guardar claro), `bank_code`/`account_type` (só `bank_account`, não secretos), `qr_payload_ciphertext` + `qr_image_vault_ref` (cofre M16) quando houver QR, `is_preferred`, `status` (`active`/`superseded`/`revoked`), `created_via` (`account`/`link`/`company_rep`), `key_version`. Unique parcial: 1 versão `active` por slot; 1 `is_preferred` ativo por dono. `cash` não tem identificador nem QR — só instrução opcional cifrada. |
| P2 | `unit_worker_payout_disclosure` | **B** (controle) | Disclosure do destino **por engagement** (o par): `engagement_id`, `slot_id`, `acknowledged_version_no`, `status` (`active`/`pending_reconfirmation`/`revoked`), `consented_at` (trabalhador), `acknowledged_at` (empregador reconheceu a versão), `revoked_at/by`. É esta tabela que impede a diarista de 3 casas de vazar destino entre empregadores: cada par tem disclosure própria, e empregador sem disclosure não vê nem o mascarado. |
| P3 | `unit_worker_payout_qr_validation` | **B** | Append-only, uma linha por tentativa de validação de QR: `destination_slot_id`, `version_no` pretendida, `parsed_kind`, `parsed_identifier_masked`, `parsed_holder_masked`, `checksum_ok`, `amount_present` (QR dinâmico com valor), `result` (`valid`/`identifier_mismatch`/`holder_mismatch_warning`/`dynamic_amount_rejected`/`unparseable`/`expired`), `validated_at`, `validator_version`. Payload bruto **não** mora aqui (só cifrado em P1); aqui ficam mascarados e o veredito. |
| P4 | `unit_worker_payment_receipt` | **B** | Comprovante **externo** como artefato de primeira classe: `payment_id`, `source` (`external_upload`/`cash_declaration` — não existe `rail_generated`), `vault_ref` (M16), `sha256`, `mime_type`, `size_bytes`, `declared_amount_minor`, `declared_paid_at`, `external_reference_masked` (referência da transferência mascarada), `ocr_suggestion` (jsonb, só sugestão — valor válido é o confirmado pelas partes), `status` (`active`/`superseded`), `supersedes_receipt_id`, `uploaded_by` (ator do par). Imutável: substituir = nova linha que supersede a anterior e invalida ack anterior (P-INV-09). |
| P5 | `unit_worker_payment_ack_event` | **B** | Append-only, o ack como **evento** (estende o `ack_status` da base, que vira projeção): `payment_id`, `receipt_id` (o comprovante exato confirmado), `ack_type` (`confirmed`/`contested`/`not_received`/`partial`), `amount_acknowledged_minor` (p/ parcial), `amount_hash` (amarra ack a valor+comprovante+versão de destino), `destination_version_no`, `actor_person_id` (sempre o trabalhador ou representante da empresa), `via` (`account`/`link`/`pin_presencial`), `note` opcional das partes. Sem UPDATE/DELETE para `gestiaph_app`; hash-chain ancorada em M34 (padrão `unit_worker_event`). |
| P6 | `unit_worker_payout_change_alert` | **B** | Alerta de troca de destino **por par afetado**: `disclosure_id`, `engagement_id`, `slot_id`, `old_version_no`/`new_version_no`, `old_masked`/`new_masked`, `change_kind` (`identifier`/`holder`/`qr_only`/`kind`/`revoked`), `status` (`pending`/`acknowledged`/`expired_by_revocation`), `notified_at`, `acknowledged_at/by` (empregador). Enquanto `pending`: revelação do novo identificador para esse par está bloqueada (P-INV-04). |

### 2.2 Superfícies estendidas (4)

| # | Superfície | O que este delta adiciona | O que **não** reconta (já estimado) |
|---|---|---|---|
| X1 | `unit_worker_payment` (base 03) | `channel` (`external`/`cash` — **sem** `in_app`), `destination_slot_id`/`destination_version_no` (snapshot do destino usado), `receipt_id` vigente (P4), `ack_status` vira **projeção** do último evento P5 (trigger mantém; fonte da verdade é P5). **Não** ganha `payment_intent_id`, `rail` nem `external_ref` de trilho (eram da F4 supersedida) | Período, conceito, valor, método e ack básico da base E-FUN-03 |
| X2 | `unit_worker_access_grant` (base 03) | Escopos novos `datos_pago` e `comprobantes` (separados de `pagos`: ver que pagou ≠ ver para onde) | Grant escopado com prazo/revogação e leitura auditada da base |
| X3 | Templates/outbox M74 (vizinho) | 8 templates es-CO §3.5 com allowlist de variáveis sem classe B; outbox sem valor/identificador | Canal opt-in, Baileys, janela e entrega do M74 |
| X4 | Cofre M16 (vizinho) | Classe de retenção `payout_receipt`/`payout_qr` (hash, retenção alinhada ao engagement, legal hold em contestação) | Upload, cifragem em repouso e metadados do cofre |

**O que deliberadamente não existe (ausência desenhada, P-INV-01/14):** tabela/rota/contrato/job de intenção de pagamento a terceiro; adapter ou webhook de trilho (M55/Bre-B) para o M72 — o M55 segue existindo para a cuota da copropiedad, que é outro dinheiro e outro módulo; saldo/carteira do trabalhador; "conta Nequi/Daviplata integrada" (são destinos informados pelo trabalhador, não integração); extrato/conciliação bancária do residente; configuração de pagamento por copropiedad em qualquer tabela, flag ou tela.

### 2.3 Cifragem, mascaramento e revelação (o coração de segurança)

- **Envelope encryption:** identificador, nome do titular, payload do QR e instrução de espécie são cifrados com DEK por tenant envolvida por KMS, AAD = `coproperty_id + owner_person_id + slot_id + version_no`, `key_version` gravada por linha; rotação de chave re-cifra em background sem mudar versão do destino. Texto claro **nunca** em log, evento, índice de busca, template ou mensagem de erro.
- **Mascarado é o default em toda tela/rota:** `identifier_masked` (últimos 3–4 dígitos) + `kind` + titular mascarado (inicial + sobrenome parcial). DTO de empregador, de admin e de trabalhador são tipos distintos — vazar campo por reuso de DTO é erro de compilação (padrão 03 §3.4).
- **Revelação só para o par, sob auditoria:** o empregador com disclosure `active` e sem alerta pendente pode revelar o identificador completo via rota dedicada (§3.2 R10): step-up de autenticação, finalidade declarada, rate-limit, resposta `Cache-Control: no-store`, auditoria em M34 (quem, quando, engagement, slot/versão — nunca o valor revelado), auto-ocultação na tela. Sem exportação em massa, sem rota de lista com claro, suporte da plataforma não revela (não há policy nem função para isso). É a revelação que torna o pagamento fora do app possível — e por isso ela é o ato mais auditado do delta.
- **Fingerprint, não hash puro:** `identifier_fingerprint` é HMAC-SHA256 com chave de servidor sobre identificador normalizado — detecta "trocou o número" e duplicidade no mesmo par sem permitir dicionário sobre telefones colombianos a partir de um dump.
- **QR validado antes de ativar:** parse offline do payload (EMVCo/Bre-B), CRC/checksum, extração de tipo/chave/titular; identificador do QR ≠ identificador digitado ⇒ `identifier_mismatch`, versão **não ativa**; titular divergente ⇒ aviso forte e confirmação explícita do trabalhador registrada; QR dinâmico com valor embutido ⇒ recusado como destino reutilizável (`dynamic_amount_rejected` — destino é estático; valor é por pagamento, fora do app); imagem do QR vai ao cofre, payload cifrado em P1, veredito mascarado em P3. Trocar só o QR (mesmo identificador) também é versão nova + alerta `qr_only` — QR trocado é o golpe, não detalhe cosmético. O QR exibido ao empregador é o validado e versionado; escanear é ato dele, fora da plataforma.

### 2.4 Invariantes de banco (18)

Ausência do pagamento pelo app:
1. **P-INV-01 (nova nesta revisão — ausência testável)** Não existe tabela, rota, contrato, job, webhook nem chamada de adapter de **intenção de pagamento a terceiro** no M72: sem `unit_worker_payment_intent` (nem equivalente renomeado), sem rota `…/pagos/intenciones`, sem `payment_intent_id`/`rail` em `unit_worker_payment`, sem configuração de modo por copropiedad em tabela, flag ou tela. Verifica-se por **varredura automatizada de schema, rotas, contratos e jobs** do M72 (FUN3-T01), no mesmo espírito da varredura de saldo interno (herda FUN2-T17) e da de vigilância (D-INV-08): reintroduzir o caminho reprova a suíte, não passa por revisão distraída. O trilho M55 da cuota da copropiedad é fora do escopo da varredura e não pode ser reusado para terceiro sem decisão nova do Julio.

Destino, disclosure e troca:
2. **P-INV-02** Versão de destino é imutável e nunca sobrescreve: trocar identificador/titular/QR/kind = nova linha com `version_no+1` no mesmo slot, anterior vira `superseded` na mesma transação; sem UPDATE de colunas cifradas/mascaradas, sem DELETE.
3. **P-INV-03** Só o dono (trabalhador, ou representante da empresa no regime `empresa`) cria/troca/revoga destino — residente, admin e agente não têm policy de escrita em P1. Residente pode *pedir* cadastro (convite/link), nunca digitar o dado do trabalhador.
4. **P-INV-04** Nova versão ativa em slot com disclosures ativas gera, na mesma transação, um alerta P6 `pending` por disclosure e move a disclosure para `pending_reconfirmation`; enquanto pendente, a revelação do novo identificador para o par falha (`payout_change_unacknowledged`) até o empregador reconhecer a troca. Registrar pagamento para versão `superseded`/`revoked` é rejeitado no banco.
5. **P-INV-05** Empregador só lê destino (mesmo mascarado) com disclosure do seu engagement; cross-residente e cross-tenant retornam 0 linhas — diarista em 3 casas não expõe destino, existência de outras casas nem preferência a nenhum empregador além do seu par.
6. **P-INV-06** Identificador completo só sai pela função de revelação (security definer estreita, `search_path` fixo, checagens de disclosure+alerta+step-up dentro dela, auditoria M34) — nenhum SELECT de aplicação lê `identifier_ciphertext` para montar resposta de empregador.
7. **P-INV-07** QR: versão com QR só ativa com validação P3 `valid` (ou `holder_mismatch_warning` com confirmação explícita registrada do trabalhador); `identifier_mismatch`/`dynamic_amount_rejected`/`unparseable` nunca ativam.
8. **P-INV-08** Revogar destino/disclosure tem efeito imediato: revelação nova falha; pagamentos e comprovantes históricos permanecem legíveis pelo par (história não se apaga, acesso novo é que morre). Encerrar engagement revoga disclosures na mesma transação do encerramento da base (03 inv. 3).

Comprovante externo e ack:
9. **P-INV-09** Comprovante é imutável; substituir cria P4 nova que supersede a anterior e **invalida o ack vigente** (projeção volta a `sin_confirmar`) até novo ack sobre o comprovante novo. Ack referencia `receipt_id` + `amount_hash` exatos — ack sobre comprovante trocado não vale.
10. **P-INV-10** Ack é ato exclusivo do trabalhador (ou representante da empresa): policy de INSERT em P5 só para `actor_person_id` = dono do engagement; residente/admin/agente não inserem ack. Nenhum fato externo confirma por ele — não há trilho para confirmar, e decurso de prazo nunca confirma (herda 03 inv. 10).
11. **P-INV-11** Contestação (`contested`/`not_received`/`partial`) congela o registro como contestado sem apagar pagamento nem comprovante; resolução é novo evento P5 ou novo comprovante — nunca edição do passado. Estorno/devolução entre as partes, se houver fora do app, é novo registro referenciado das partes, nunca edição do original nem adiantamento da plataforma.
12. **P-INV-12** Classe B sem policy para administração/consejo/portería/administradora/plataforma em P1–P6 e em `unit_worker_payment`: leitura retorna 0 linhas mesmo com `coproperty_id` correto; grant classe R só lê com escopo `datos_pago`/`comprobantes` vigente, sem GUC de copropiedad, com auditoria.

Fronteiras e agregado:
13. **P-INV-13** Regime `empresa`: destino pertence à empresa, ack e alerta vão ao representante; trabalhador nomeado não lê destino nem valores da empresa, e troca de pessoa substituída não transfere disclosure nem histórico (04c D-INV-06).
14. **P-INV-14** Nenhum saldo interno, retenção, compensação, custódia ou % sobre diária existe em schema, rota ou job (varredura FUN3-T03; herda FUN2-T17). Valor, identificador, titular e hash de comprovante nunca vão a evento M73, log, template ou agregado (allowlist §3.4/§3.5).
15. **P-INV-15** Agregado de administração/consejo/administradora é só contagens e taxas por estado/canal (`external`/`cash`) com k-anonimato (célula <5 suprimida) e **sem nenhum total monetário** — em conjunto pequeno, total agregado é valor nominal disfarçado. Não há agregado "por modo": não há modo.
16. **P-INV-16** Link sem conta do trabalhador é token de escopo único (engagement + finalidade: cadastrar destino **ou** confirmar comprovante), expirável, revogável, uso limitado, sem sessão nem GUC de tenant; token de um par não lê nem escreve em outro, e conta continua opcional — nunca condição para receber.
17. **P-INV-17** `unit_worker_payment` só nasce de registro das partes com `channel` ∈ {`external`, `cash`} e snapshot `destination_slot_id`/`destination_version_no` imutável após criação (trigger rejeita UPDATE nessas colunas e qualquer `channel` fora do enum); comprovante eletrônico é obrigatório para `external` (`receipt_required_external`) e declaração para `cash`.
18. **P-INV-18** Toda policy nova nasce `TO gestiaph_app` + `FORCE RLS` + FK composta `(id, coproperty_id)`; policy sem o `TO` reprova no teste de regra C (herda 03 inv. 20).

### 2.5 RLS/policy por tabela (resumo executável)

| Tabela | SELECT | INSERT | UPDATE/DELETE |
|---|---|---|---|
| P1 destino | Dono (`owner_person_id = app.person_id`); empregador **só** via view mascarada `unit_worker_payout_destination_masked_view` (`security_invoker`, join com disclosure ativa do par); admin/consejo/portería: **sem policy** | Dono (conta ou link escopado P-INV-16) ou representante da empresa | Sem DELETE; UPDATE só `status`/`is_preferred` pelo dono na transação de nova versão |
| P2 disclosure | Par (empregador da unidade ou trabalhador dono) | Trabalhador concede; empregador reconhece (UPDATE de `acknowledged_*`) | Revogar: qualquer lado do par; sem DELETE |
| P3 validação QR | Dono; empregador só veredito mascarado via view do par | Serviço de validação em nome do dono (link/conta) | Append-only |
| P4 comprovante | Par + grant `comprobantes` | Empregador (upload externo/declaração de espécie) | Append-only; superseder é INSERT novo |
| P5 ack event | Par + grant `pagos` | **Só trabalhador/representante** (P-INV-10) | Append-only, hash-chain |
| P6 alerta de troca | Par do engagement afetado | Trigger da nova versão (sistema, na transação) | Empregador reconhece (`acknowledged`); sem DELETE |
| X1 pagamento | Par + grant escopado; 0 linhas p/ admin/consejo/portería | Empregador (registro externo/espécie, P-INV-17) | Transições nomeadas; snapshot de destino imutável |
| Agregado (view classe C) | Admin/consejo/administradora com link: contagens k≥5, sem valores (P-INV-15) | — (view sobre X1/P5, sem leitura nominal) | — |

## 3. Contratos, rotas, telas, eventos e templates

### 3.1 Contratos Zod (15 novos + 1 revisado sem recontar)

Novos, em `packages/contracts/src/trabajadores-unidad.ts` (seção pagamento): `PayoutAggregate` (contagens k≥5 por estado/canal, sem valores) · `PayoutDestinationCreate` · `PayoutDestinationReplace` (nova versão do slot) · `PayoutDestinationOwnerView` · `PayoutDestinationMaskedView` (empregador) · `PayoutDestinationRevealRequest` · `PayoutDisclosureGrant` · `PayoutDisclosureRevoke` · `PayoutQrValidationResult` · `PayoutChangeAlertItem` (mascarados antigo/novo) · `PayoutChangeAlertAck` · `ExternalPaymentRegister` (valor, data, canal `external`/`cash`, versão de destino, comprovante) · `PaymentReceiptUpload` · `PayoutDestinationList` · `WorkerPayoutLinkSession` (escopo do link sem conta).

Revisado, **não recontado** (já existe na base): `PaymentAck` (base → passa a criar evento P5). Os contratos da F4 (`PaymentIntentCreate`, `PaymentIntentConfirm`, `PaymentIntentStatus`, `PaymentReceipt` de trilho) **saem do plano** com a F4 — não são renomeados nem reaproveitados. Erros tipados novos: `payout_destination_missing`, `payout_change_unacknowledged`, `payout_destination_superseded`, `qr_identifier_mismatch`, `qr_dynamic_amount`, `receipt_required_external`, `link_scope_expired`. Não existem erros de modo/trilho (`payment_mode_*`, `rail_not_ready`, `idempotency_conflict` de intenção) porque não existe o caminho. Campos de API em es-CO no tenant; DTO mascarado e DTO do dono são tipos distintos.

### 3.2 Rotas (18 novas + 1 revisada sem recontar)

Base do 03 §3.5. Rota classe B não existe para papel sem policy (§2.5). Não há rota de configuração nem de intenção (P-INV-01).

| # | Rota | Quem |
|---|---|---|
| R1 | `GET /pagos-datos/agregado` (classe C, k≥5, sem valores) | Admin/consejo/administradora |
| R2 | `POST /mis-datos-pago` (criar slot) · R3 `GET /mis-datos-pago` | Trabalhador dono (conta/link) |
| R4 | `POST /mis-datos-pago/:slotId/versiones` (trocar = nova versão) | Trabalhador dono |
| R5 | `POST /mis-datos-pago/:slotId/revocar` · R6 `PUT /mis-datos-pago/preferido` | Trabalhador dono |
| R7 | `POST /mis-datos-pago/qr/validar` (valida antes de ativar) | Trabalhador dono |
| R8 | `POST /vinculos-laborales/:id/datos-pago/divulgacion` (conceder disclosure) | Trabalhador |
| R9 | `DELETE /vinculos-laborales/:id/datos-pago/divulgacion` | Qualquer lado do par |
| R10 | `GET /vinculos-laborales/:id/datos-pago` (mascarado do par) | Empregador com disclosure |
| R11 | `POST /vinculos-laborales/:id/datos-pago/revelar` (step-up, auditado, `no-store`) | Empregador do par |
| R12 | `GET /alertas-cambio-datos-pago` · R13 `POST /alertas-cambio-datos-pago/:id/reconocer` | Empregador |
| R14 | `POST /vinculos-laborales/:id/pagos-externos` (registrar pagamento feito fora do app) | Empregador |
| R15 | `POST /pagos/:id/comprobantes` (subir comprovante) · R16 `POST /comprobantes/:id/reemplazar` | Empregador; substituição invalida ack |
| R17 | `GET /pagos/:id/comprobante` (só partes/grant) | Par + grant `comprobantes` |
| R18 | `POST /vinculos-laborales/:id/enlaces-datos-pago` (convidar trabalhador sem conta) · `POST /enlaces-datos-pago/canjear` (token → sessão escopada) | Empregador convida; trabalhador canjea |

Revisada, **não recontada**: a rota de ack da base (`POST /pagos/:id/ack`) passa a gravar evento P5 e aceita link escopado. As 4 rotas da F4 saem do plano; R17 é rota nova deste delta (leitura do comprovante externo pelo par), não herança de trilho.

### 3.3 Telas por contexto (3 novas + 3 seções)

| Contexto | Tela |
|---|---|
| **Nova** TW-TRA-06 (trabalhador, conta ou link) | «Mis datos de pago»: cadastrar/trocar/revogar destino (Nequi, Daviplata, Bre-B, conta, QR com validação, espécie), preferência, quais casas têm disclosure, histórico de versões |
| **Nova** TW-TRA-07 (trabalhador sem conta, link) | Confirmar recebimento: ver comprovante do par, confirmar/contestar/não recebido/parcial — sem conta, sem senha, token escopado |
| **Nova** TW-RES-08 (residente empregador) | «Pagar por fuera y registrar»: destino mascarado do par, alerta de troca pendente bloqueando a revelação com explicação, revelar (auditado) ou ver QR validado, registrar pagamento externo/espécie, subir/substituir comprovante, estado do ack. Texto explícito: «El pago se hace por fuera de la app. Esto no es nómina ni liquida PILA/prima» (a tela é nova neste delta: a TW-RES-08 da F4, de pagar pelo app, saiu com a F4) |
| Seção em TW-TRA-02 (base) | Recebidos e ack com comprovante, contestação |
| Seção em TW-GOB-01 / TW-ADM-01 / administração | Agregado classe C sem valores (consejo; administradora comparável multi-conjunto; admin do conjunto). Nenhuma tela de configuração de pagamento existe |
| Seção em TW-PRO-R-01 | Engagements com grant `datos_pago`/`comprobantes` (escopo/prazo visíveis, leitura auditada) |
| Portería | **0 telas, 0 seções** — pagamento não aparece na portería nem condiciona entrada |

### 3.4 Eventos M73 (9, sem conteúdo classe B)

Allowlist de payload: IDs (copropiedad, engagement, destino-slot/alerta), estado, canal (`external`/`cash`), timestamps. **Nunca** valor, identificador (nem mascarado), titular, fingerprint ou hash de comprovante (P-INV-14).

`payout_destination.version_created.v1` · `payout_destination.revoked.v1` · `payout_disclosure.granted.v1` · `payout_disclosure.revoked.v1` · `payout_change_alert.raised.v1` · `payout_change_alert.acknowledged.v1` · `external_payment.registered.v1` · `payment_receipt.replaced.v1` · `payment_ack.recorded.v1` (tipo do ack vai no payload; valor não). Os eventos da F4 (`payment_intent.*`) saem do plano com ela.

### 3.5 Templates de notificação es-CO (8, via M74 opt-in)

Variáveis permitidas: nome de exibição, unidade, data/hora, link escopado. **Valor e identificador nunca vão em WhatsApp/push/email** — só dentro do app/link autenticado. Sem opt-in, nenhum envio ao trabalhador (herda base FUN-T42).

| # | Template | Para quem | Texto es-CO (resumo executável) |
|---|---|---|---|
| 1 | `datos_pago_solicitados` | Trabalhador | «{residente} te invita a registrar tus datos de pago para la unidad {unidad}. Solo esa casa los verá.» + link |
| 2 | `datos_pago_registrados` | Empregador | «Tu trabajadora registró sus datos de pago. Revisa el dato enmascarado en la app.» |
| 3 | `datos_pago_cambiados_alerta` | Empregador | «⚠️ Los datos de pago de tu trabajadora cambiaron. Antes de pagar, entra a la app y confirma el cambio.» (sem dado) |
| 4 | `datos_pago_cambio_reconocido` | Trabalhador | «La casa {unidad} confirmó tu nuevo dato de pago.» |
| 5 | `pago_externo_registrado` | Trabalhador | «{residente} registró un pago por fuera de la app y subió el comprobante. Confirma si lo recibiste.» + link |
| 6 | `pago_confirmado` | Empregador | «Tu trabajadora confirmó el recibo del pago de la unidad {unidad}.» |
| 7 | `pago_contestado` | Empregador | «Tu trabajadora marcó el pago como no recibido o parcial. Revisa el comprobante con ella en la app.» |
| 8 | `comprobante_reemplazado` | Trabalhador | «Se reemplazó el comprobante de un pago. Por favor confirma de nuevo si lo recibiste.» + link |

## 4. Testes nomeados (38)

**Ausência do pagamento pelo app e agregado (4):** FUN3-T01 varredura de schema/rotas/contratos/jobs do M72: nenhuma tabela/rota de intenção de pagamento a terceiro, nenhum `payment_intent_id`/`rail`, nenhuma configuração de modo (P-INV-01) · T02 agregado admin/consejo sem valores e célula <5 suprimida · T03 varredura: nenhum saldo interno/retenção/%/custódia em schema, rota ou job · T04 `channel` fora de {`external`,`cash`} e snapshot de destino alterado são rejeitados no banco (P-INV-17).

**Destino versionado, mascaramento, QR e alerta de troca (12):** T05 cadastrar Nequi: banco guarda só ciphertext+mascarado+fingerprint, log/evento sem claro · T06 empregador do par vê mascarado; sem disclosure vê 0 linhas · T07 revelar com step-up audita em M34 e responde `no-store` · T08 trocar número gera versão nova + alerta por par, versão antiga `superseded` intacta · T09 com alerta pendente, revelação falha até o empregador reconhecer · T10 registrar pagamento p/ versão superseded/revoked é rejeitado no banco · T11 residente/admin/agente não escrevem destino do trabalhador · T12 QR válido ativa e casa com identificador digitado · T13 QR trocado (identificador diverge) não ativa (`identifier_mismatch`) · T14 QR com titular divergente exige confirmação explícita registrada · T15 QR dinâmico com valor é recusado como destino · T16 trocar só o QR gera versão + alerta `qr_only`; espécie sem identificador funciona; revogar destino mata revelação nova e preserva histórico.

**Comprovante externo e ack (10):** T17 fluxo completo: dado → revelação → pagamento fora → registro + comprovante → ack confirmado · T18 `external` sem comprovante falha (`receipt_required_external`); espécie registra com declaração · T19 substituir comprovante invalida ack e pede confirmação nova (template 8) · T20 ack contestado/não recebido/parcial congela sem apagar; resolução é evento novo; regime `empresa` ack/alerta só do representante · T21 ack por residente/admin/agente é impossível (policy) · T22 prazo decorrido nunca confirma ack · T23 comprovante duplicado (mesmo hash no par) avisa sem vazar outro par · T24 OCR sugere valor errado e o válido é o confirmado pelas partes · T25 link sem conta confirma ack só do seu par e expira/revoga · T26 devolução entre as partes é registro novo referenciado, original preservado, plataforma não adianta valor.

**Isolamento cross-tenant/cross-residente e 0 linhas (12):** T27 cross-tenant: destino/comprovante de outra copropiedad invisíveis (RLS) · T28 cross-residente: empregador A não lê destino/comprovante/ack da casa B da mesma diarista (IDOR intra-tenant fecha no banco) · T29 **administração recebe 0 linhas** em P1–P6 e pagamento (não 403 com dado) · T30 consejo só agregado C · T31 administradora sem link não lê agregado e nenhuma lê nominal · T32 portería: nenhuma rota/policy/tela de pagamento responde dado algum · T33 grant classe R `datos_pago` lê só o engagement concedido, expira p/ 0 linhas, leitura auditada · T34 support session da plataforma não revela destino nem lê comprovante · T35 entrega a autoridade registrada e pontual, fora de rota de produto · T36 evento/log/template sem valor, identificador, titular ou hash (allowlist) · T37 policy nova sem `TO gestiaph_app` reprova (regra C) · T38 encerrar engagement revoga disclosures e mata link/revelação na mesma transação.

## 5. Seed es-CO (+6 cenários, fluxo único)

Mesma copropiedad demo da base (**Conjunto Mirador del Parque**) — sem modos, não há demo por modo nem trilho demo conectado.

1. Diarista com Nequi cadastrado pelo link (sem conta), disclosure ativa, pagamento externo com comprovante e ack confirmado. 2. Trabalhador com QR Bre-B validado e outro com QR de titular divergente aguardando confirmação explícita. 3. Troca de número Nequi com alerta pendente bloqueando revelação (e o mesmo slot já reconhecido em outra casa — alertas por par). 4. Comprovante substituído com ack invalidado + pagamento contestado `not_received`. 5. Espécie com declaração e ack + empresa de aseo com destino da empresa e ack do representante. 6. Transversal: agregado admin com célula suprimida por k<5, administração/consejo/portería consultando destino/comprovante/ack e recebendo 0 linhas.

## 6. Épicos, estimativa, corte vendável, migration e reconciliação

### 6.1 Épicos (continua E-FUN a partir de 11, reestimados)

Estimativa em **sem-equipe** (semana de time completo C+B+A+Worker da disciplina dona, com testes/seed/docs), incremental sobre base E-FUN-01..05 e delta E-FUN-06..10 ajustado (§6.4). Os épicos da versão de 15:01 foram renumerados: o de configuração e o de modo app **deixam de existir** (não ficam vagos nem renomeados).

| Épico | Conteúdo | Dono C | Depende | Sem-equipe |
|---|---|---|---|---|
| E-FUN-11 Dado de pagamento versionado/cifrado + QR + disclosure + alerta | P1/P2/P3/P6, cifragem/mascaramento/revelação §2.3, rotas R2–R13/R18, TW-TRA-06, templates 1–4, FUN3-T05..T16 | Database (+Design Patterns) | E-FUN-01, M16 cofre | **2,0** |
| E-FUN-12 Comprovante externo + ack-evento + link + agregado sem valores | P4/P5, X1/X2, rotas R1/R14–R17 + ack revisado, TW-RES-08 + TW-TRA-07 + seção TW-TRA-02, templates 5–8, FUN3-T01..T04, T17..T38 (isolamento com E-FUN-11) | Design Patterns (+Database) | E-FUN-11, E-FUN-03 | **1,5** |
| **Total do delta 05c revisado** | 6 tabelas novas + 4 estendidas, 15 contratos, 18 rotas, 3 telas, 38 testes | | | **3,5** |

### 6.2 Corte vendável do delta

**Corte = delta inteiro = 3,5 sem-equipe**: trabalhador cadastra destino versionado com QR validado e alerta de troca, residente paga fora, registra comprovante e o trabalhador confirma — sem depender de trilho, de configuração nem de decisão de condomínio. Somado aos cortes anteriores: 5,0 (base) + 4,5 (04c) + 3,5 = **13,0 combinado**. Não há "incremento com trilho" depois do corte: pagamento pelo app não é fase futura, é regra da plataforma contrária (§7). Nenhum corte vende promessa de folha, PILA ou validade laboral (gate §7).

### 6.3 Fatias de migration (fila viva, sem slot prometido)

Mesmas regras da base 03 §3.9: um turno da fila viva por fatia, snapshot regenerado a partir da segunda, migration fora do journal até seu turno, policies `TO gestiaph_app` + `FORCE RLS` desde a primeira linha, feature flag por copropiedad desligada por padrão (a flag liga o campo/comprovante, nunca um modo de pagamento).

| Fatia | Conteúdo | Depende de |
|---|---|---|
| F-FUN-10 | P1/P2/P3/P6 destino versionado/cifrado, disclosure, validação QR, alerta de troca + view mascarada + função de revelação | F-FUN-1 (base); M16 cofre |
| F-FUN-11 | P4/P5 comprovante externo e ack-evento + X1/X2 (`channel` external/cash, snapshot de destino, projeção de ack, escopos de grant) + link escopado + view de agregado classe C + varredura P-INV-01 na suíte | F-FUN-10; F-FUN-3 (classe B da base) |

Backfill: nenhum destino de pagamento é inventado ou importado de planilha sem cadastro/confirmação do trabalhador; nenhuma copropiedad recebe configuração de pagamento — não há o que configurar. A fatia F-FUN-7 do 04c fica só com a F9 (`unit_worker_expense`); a tabela de intenção da F4 **não migra**.

### 6.4 Reconciliação com o 04c F4 — SUPERSEDIDA pela decisão de 15:04

> **A F4 do 04c (pagamento da diária pelo app, 2,0 sem-equipe dentro de E-FUN-08) fica SUPERSEDIDA pela decisão revista do Julio de 2026-12-12 15:04 -05 e seus 2,0 sem-equipe saem do plano.** Não é adiamento nem fase posterior: a opção de pagar serviços de terceiros pelo app não existe na plataforma.

| Item | F4/04c (supersedido — sai) | 05c revisado (fica/entra) |
|---|---|---|
| Intenção pelo app + trilho M55/Bre-B | Tabela `unit_worker_payment_intent`, estados `intencion→…→registrada`, 4 contratos, 4 rotas, 3 eventos, FUN2-T16..T20, cenário seed Bre-B — **2,0** | Nada. Ausência vira invariante P-INV-01 com varredura FUN3-T01 |
| E-FUN-08 | 4,5 = F4 (2,0) + F5 (1,0) + F9 (1,5) | **2,5 = F5 (1,0) + F9 (1,5)**; dependência de M55 do épico cai (M44/M74 ficam) |
| F9 compras/reembolsos | "Reembolso vira pagamento F4" | Reembolso vira **registro externo/base com conceito `reembolso`** + comprovante P4/ack P5 deste delta; estimativa da F9 inalterada (1,5) |
| Comprovante | Ref. de cofre na intenção/pagamento + `GET /pagos/:id/comprobante` | Comprovante externo versionado P4 (upload do residente, substituição invalida ack, OCR só sugestão) e R17 nova (E-FUN-12) |
| Ack do trabalhador | `ack_status` + rota de ack (base E-FUN-03); "trilho não é ack" (FUN2-T20) | Ack-evento append-only P5 amarrado a comprovante+valor+versão, contestação parcial/não recebido, link sem conta (E-FUN-12); sem trilho, a regra vira P-INV-10 |
| Dado de pagamento do trabalhador | Não existia — F4 falava "conta/chave da trabalhadora" sem tabela, versão, cifragem ou QR | P1/P2/P3/P6 completos (E-FUN-11 = 2,0) |
| Decisão 2 do 04c §6 ("trilho inicial Bre-B ou só registro externo?") | Aberta | **Respondida pela regra da plataforma: só registro externo.** Não volta como decisão pendente |
| Totais | Base+04c = 27,5 com F4 | Base+04c ajustada = **25,5**; delta 05c revisado = **3,5**; M72 somado = **29,0** (contra 33,0 da versão de 15:01) |

Os anexos 05a/05b (configuração/modo desabilitado e modo habilitado/segurança, escritos para a decisão de 15:01) ficam **sem objeto** na parte de modos/habilitado: o que neles for dado de pagamento, comprovante e ack já está absorvido aqui; o resto não deve ser implementado nem citado como spec vigente sem reconciliação da coordenação.

## 7. Aceite verificável e gate

- **Fluxo único:** diarista cadastra Nequi pelo link (sem conta), residente vê mascarado, revela com step-up, paga fora, sobe comprovante, diarista confirma pelo link; administração/consejo/portería consultam destino, comprovante e ack e recebem **0 linhas**; agregado admin mostra contagens sem valores, célula <5 suprimida.
- **Troca de dado:** trocar o número no meio gera alerta por par, bloqueia a revelação até o empregador reconhecer, e nenhum registro sai para o número antigo; QR trocado não ativa.
- **Ausência:** a varredura P-INV-01/FUN3-T01 passa — não há tabela, rota, contrato, job ou tela de pagamento de terceiro pelo app nem de configuração por condomínio para encontrar.

**Gate antes de prometer ao cliente** (herda 03 §3.10, itens específicos): (Q1) Ley 1581 sobre dado financeiro do trabalhador: responsável/encargado, retenção de comprovante e destino após encerramento; (Q2) texto de tela que não transforme registro+ack em folha, liquidação ou prova de cumprimento laboral. O gate de trilho/originador financeiro da versão anterior **morre com a F4**: sem orquestração de dinheiro, não há originador a definir. Até o gate, textos orientam sem afirmar validade e nada se vende como formalização automática.

## 8. Recusadas neste delta (não reabrir sem decisão do Julio + gate)

| # | Recusada | Motivo |
|---|---|---|
| RP1 | **Pagar serviço de terceiro pelo app**, em qualquer modo ou configuração por condomínio | Regra da plataforma (Julio, 2026-12-12 15:04 -05); F4 supersedida (§6.4), ausência testável (P-INV-01) |
| RP2 | Custódia/escrow/saldo interno do trabalhador, adiantamento da diária | D-INV-04 do 04c; plataforma que custodia vira parte financeira do vínculo |
| RP3 | Administração/consejo ver valor, destino ou comprovante "só para conferir" | Classe B só do par; conferência da PH é sobre a porta, não sobre o contrato (03 §2.3) |
| RP4 | Residente cadastrar/editar o dado de pagamento do trabalhador | Vetor de fraude e de coerção; dado é do trabalhador, residente só convida (P-INV-03) |
| RP5 | Ack automático por prazo ou por agente | Ack é ato do trabalhador (P-INV-10/11); automático protege quem pagou, não quem recebeu |
| RP6 | Bloquear entrada na portería por pagamento pendente/contestado | Sanção sobre o trabalhador por fato do empregador; pagamento não condiciona acesso |
| RP7 | %/comissão da plataforma sobre a diária registrada | Vira intermediária remunerada do vínculo; receita é assinatura SaaS, não fatia do salário |

## 9. Decisões e reconciliações

1. **Decidido (Julio, 2026-12-12 15:04 -05), regra da plataforma:** não há opção de pagar serviços de terceiros pelo app; sem modo habilitado e sem configuração por condomínio — só o campo do trabalhador (Nequi, Daviplata, Bre-B, conta, QR, espécie), pagamento fora do app, comprovante registrado e confirmação do trabalhador. Supersede a decisão de 15:01 e a F4 do 04c.
2. **Assunções declaradas deste time** (reconciliáveis sem redesenho): espécie como canal de primeira classe do fluxo único; agregado admin sem totais monetários; TW-RES-08 renasce como tela de registrar pagamento externo (a da F4 saiu com ela); reembolso da F9 usa registro externo + P4/P5 sem mudar sua estimativa.
3. **Nenhuma decisão nova trava o corte** de 3,5 (delta inteiro, sem trilho). O que travaria — trilho operável e gate de originador — deixou de existir como dependência junto com a F4.

---

*Assinado: **Database C + Design Patterns C + Architect C** · Coordenação Lume · 2026-12-12 (revisão 15:04 -05). Nenhum outro arquivo foi alterado; backlog apenas recomendado via épicos E-FUN-11..12 (§6.1), não editado.*

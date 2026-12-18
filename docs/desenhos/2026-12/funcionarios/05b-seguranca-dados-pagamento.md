# 05b · Regra da plataforma (sem pagamento a terceiro pelo app) + segurança dos dados de pagamento

**Time:** Integrations/API C + Security C · **Coordenação:** Lume (centro) · **Data:** 2026-12-12
**Decisão do Julio (2026-12-12 15:04 -05, revista — substitui a das 15:01):**
**não haverá opção de pagar serviços de terceiros pelo app.** Este anexo
substitui integralmente o desenho anterior de "modo habilitado" (removido) e
a parte de trilho/intenção do F4 do 04c. O que resta é a regra, o registro
com comprovante + ack da base, e a segurança dos dados de pagamento que o
trabalhador informa. Desenho/documentação pronto para desenvolvimento —
**não implementação**. Produto es-CO, conversa pt-BR, código/identificadores
em inglês. Migration em fatia na fila viva, sem slot prometido, RLS regra C
`TO gestiaph_app`.
**Base:** relatório-mestre do M72, 04 (integrações), 04c §F4 (cuja intenção/
trilho fica revogada por esta decisão; comprovante + ack permanecem), 03
(classe B, `unit_worker_payment`). O perfil/formas de recebimento são do
anexo irmão 05a (`unit_worker_payment_profile` / `_method` / `_profile_link`);
aqui não se duplica o cadastro — define-se a regra e as propriedades de
segurança exigidas dele.

## 0. Números crus

```
Pagamento a terceiro pelo app   ░░░░░░░░░░░░░░░░░░░░  0 — regra da plataforma, não flag de condomínio
Dados de pagamento guardados    ████████████████████  perfil do trabalhador, classe B-PAY, só o par vê
Registro + comprovante + ack    ████████████████████  base E-FUN-03, inalterado
Código hoje                     ░░░░░░░░░░░░░░░░░░░░  0% (M72 é spec)
```

| Item | Número |
|---|---|
| Trilhos de pagamento a terceiro no app | **0** (sem Bre-B/Wompi/Nequi orquestrado, sem payout, sem link de cobro) |
| Intenções de pagamento a terceiro | **0** (`unit_worker_payment_intent` do F4 **não nasce** para terceiro) |
| Formas de recebimento informáveis pelo trabalhador | **6** — Nequi, Daviplata, llave Bre-B, conta bancária, QR de recebimento, espécie |
| Invariantes novas | **8** (S-INV-01..08, §1.3) sobre D-INV-04 e as da base |
| Tabelas | **2 novas + 3 do 05a com propriedades exigidas** (§4.1) |
| Contratos / rotas / eventos (delta de segurança) | **6 / 6 / 5** (§4.2–4.4), eventos sem valor nem destino |
| Testes nomeados | **24** (`PAYSEC-T01..T24`, §4.5) |
| Matriz de partes | **11 partes** vê/decide/paga/contesta (§5) |
| Exceções com dono humano | **12** (§6) |
| Textos es-CO prontos | **12** (§7) |
| Estimativa | **1,0 sem-equipe** de delta de segurança (B-PAY: cifragem, mascaramento, auditoria, anti-golpe) sobre o perfil do 05a e o registro+ack da base; o F4 de trilho (2,0 no E-FUN-08) **sai** do backlog por esta decisão |

**Tese em 3 frases.** (1) A GestiaPH **não move dinheiro para terceiro**:
não orquestra, não inicia, não custodia, não cobra taxa sobre diária — o
app guarda os dados de pagamento que o trabalhador informa, o residente
paga fora pelo canal dele, registra com comprovante e o trabalhador
confirma. (2) Isso não é limitação temporária nem flag: é regra da
plataforma, igual para todo condomínio, e vale por extensão declarada para
serviços de terceiros em geral — reabrir exige decisão nova do Julio +
gate jurídico/financeiro. (3) Guardar o destino de pagamento continua
sendo o ponto sensível (golpe do QR trocado não precisa de trilho), por
isso o dado é classe **B-PAY**: cifrado, mascarado por parte, trocado só
pelo titular com alerta e ciência do residente, auditado em quem viu.

## 1. A regra da plataforma

### 1.1 Enunciado

> Nenhum pagamento a terceiro transita pelo app. Terceiro aqui é quem não
> é a copropiedad: trabalhador/diarista do residente (M72) e, por extensão
> declarada desta decisão, prestador de serviço de terceiro em geral
> (marketplace classe residente, profissional do residente, fornecedor do
> residente). O app pode guardar **dados** de pagamento informados pelo
> recebedor e **registros** de pagamentos feitos fora; não pode iniciar,
> orquestrar, intermediar, custodiar ou cobrar sobre o pagamento.

Fluxo permitido, completo: trabalhador informa suas formas de recebimento
(Nequi, Daviplata, llave Bre-B, conta, QR, espécie) → residente empregador
vê o dado do seu par (mascarado, revelação auditada §3.1) → residente paga
**fora do app**, no banco/carteira dele ou em espécie → residente registra
o pagamento no app (valor, conceito, período, forma usada, comprovante
opcional no cofre) → trabalhador confirma (ack) ou contesta. É o registro
da base (03, E-FUN-03) com o perfil de recebimento do 05a como fonte do
dado — nada além disso.

### 1.2 O que a regra proíbe no produto

| Proibido | Inclui (não é lista decorativa — é varredura de schema/rota/UI) |
|---|---|
| Intenção de pagamento a terceiro | Sem `payment_intent` para trabalhador/prestador, sem estado "aguardando autorização do banco", sem botão "pagar agora" que abra trilho |
| Trilho para terceiro | Sem Bre-B/Wompi/PSE/Nequi/Daviplata iniciado ou orquestrado pelo app para terceiro; sem deep link de pagamento, sem QR com monto gerado pelo app para pagar terceiro, sem link de cobro embutido |
| Payout/dispersão | Sem conta origem da plataforma/condomínio pagando terceiro, sem lote, sem saldo pré-carregado |
| Custódia/retenção/compensaçã | Sem wallet/saldo de trabalhador, sem escrow até ack, sem reter diária, sem compensar com cuota/cartera (M8/M9), sem desconto automático |
| Taxa sobre diária/serviço de terceiro | Sem % ou taxa por pagamento a terceiro em nenhum modo; receita da plataforma é assinatura do SaaS |
| Crédito/adiantamento da plataforma | Sem adiantar diária, sem cartão emitido/garantido; adiantamento é acordo registrado entre as partes |
| Folha disfarçada | Sem liquidar salário/PILA/prima/cesantías, sem cálculo de valor devido com efeito, sem retenção de imposto pelo app (F5 só lembra, genérico com fonte) |
| Cobrança pelo app em nome do terceiro | Sem débito automático, sem cobrança com ameaça; solicitação/lembrete entre as partes, se existir, é registro sem trilho e sem sanção |

Consequência direta no backlog: o F4 do 04c fica reduzido a
**registro + comprovante + ack** (já na base); `unit_worker_payment_intent`
não é criada para terceiro; E-FUN-08 perde o item de trilho. Se algum
documento anterior (04/04c/05a em revisão) mencionar modo `in_app` ou
pagamento orquestrado a terceiro, **esta decisão prevalece** até o
documento ser reconciliado pela coordenação.

### 1.3 Invariantes

Herdadas: condomínio nunca empregador/coempregador; dado financeiro é
classe B, só o par residente empregador ↔ trabalhador; sem score/lista
negra; 0 sanções automáticas; acesso nunca condicionado a pagamento, PILA
ou ack; RLS regra C `TO gestiaph_app` + `FORCE RLS`, FK composta
`(id, coproperty_id)`.

| # | Invariante nova | Como se verifica |
|---|---|---|
| S-INV-01 | Nenhuma rota, tabela, job, webhook ou tela inicia/orquestra pagamento a terceiro | PAYSEC-T01 (varredura de schema/rotas/UI) |
| S-INV-02 | Nenhum dinheiro de terceiro repousa em conta/saldo da plataforma ou do condomínio; sem merchant/payout para terceiro | PAYSEC-T02 |
| S-INV-03 | A GestiaPH nunca pede, recebe ou guarda senha, PIN, OTP ou token de banco/Nequi/Daviplata de ninguém | PAYSEC-T03 |
| S-INV-04 | Dado de destino é **B-PAY**: cifrado em repouso, mascarado por parte, fora de log/evento/notificação/analytics; revelação só com step-up + auditoria | PAYSEC-T04..T07 |
| S-INV-05 | Só o titular cria/troca o próprio destino; residente propõe/assiste, trabalhador ratifica; admin/portería/consejo/suporte nunca editam nem veem | PAYSEC-T08, T09 |
| S-INV-06 | Troca de destino alerta o par e só é revelável ao vínculo após ciência humana do residente; divergência de titular é alerta e decisão humana, nunca bloqueio automático de acesso/trabalho | PAYSEC-T10, T11 |
| S-INV-07 | Registro de pagamento sem ack fica `sin_confirmar` para sempre até ato do trabalhador; contestação congela sem apagar; correção é lançamento vinculado | PAYSEC-T12, T13 |
| S-INV-08 | Agente autônomo nunca paga (não há o que pagar pelo app), nunca revela destino, nunca dá ack em nome de ninguém (faixa C); no máximo prepara registro mascarado (B) e lembra com opt-in (A) | PAYSEC-T14 |

### 1.4 O que continua permitido — e a distinção com a cuota

- **Cuota do condomínio pelo app é outra coisa e continua**: recaudo de
  cuota/cartera (M8/M9/M55, Wompi/Bre-B com merchant por NIT da
  copropiedad) é dinheiro **da copropiedad**, pago pelo residente **ao
  condomínio** — não é pagamento a terceiro. A regra desta seção não toca
  M9/M55; o que ela veda é usar essa infraestrutura (merchant, credencial,
  saldo) para pagar trabalhador/prestador, e compensar os dois mundos
  (diária × cuota) em qualquer direção.
- **Registro completo do pagamento externo**: valor, conceito
  (`diaria`, `salario`, `prima`, `transporte`, `reembolso`, `adelanto`,
  `otro`), período, forma usada vinculada à versão do perfil, snapshot
  mascarado do destino, comprovante no cofre M16 (OCR só sugere, quem
  confirma é a parte), ack/contestação do trabalhador, exportação do par.
- **Parcial, adiantamento, extra**: registráveis e rotulados entre as
  partes (saldo informativo do par, sem juros/mora automática, sem
  cobrança pela plataforma, sem desconto automático do seguinte).
- **Agência/empresa recebedora**: perfil de recebimento PJ (conta/llave da
  empresa, fatura referenciada); ack de recebimento é da agência, pessoa
  nomeada confirma presença/serviço, valores PJ não vazam para ela nem
  vice-versa.
- **Lembretes e solicitação entre as partes**: dia de pagamento combinado
  e pedido do trabalhador podem existir como registro/notificação opt-in
  sem trilho — nunca débito, nunca cobrança com ameaça, nunca sanção por
  ignorar.
- **Espécie**: forma de recebimento válida como qualquer outra; quem só
  recebe em espécie não é excluído de nada (ack presencial/PIN/link).

## 2. O dado guardado: perfil de recebimento (resumo, dono é o 05a)

Formas informáveis pelo trabalhador (titular): **Nequi** (celular),
**Daviplata** (celular), **llave Bre-B** (celular/documento/e-mail/
alfanumérica), **conta bancária** (banco, tipo, número), **QR de
recebimento** (imagem + payload decodificado e conferido contra a forma
declarada; QR dinâmico com valor ou de terceiro é rejeitado no cadastro,
05a §2), **espécie** (declaração, sem identificador). Cada forma:
titular declarado + relação (`propia`, `familiar`, `agencia`, `otra`),
preferida ou não, versão — troca é versão nova, nunca sobrescrita;
registro de pagamento guarda snapshot mascarado da versão usada. Perfil é
por vínculo por padrão (diarista em 3 casas = 3 visões isoladas);
compartilhar entre vínculos do mesmo condomínio só com consentimento
específico revogável do trabalhador; cross-tenant nunca. Encerrar o
vínculo corta o acesso do ex-empregador ao destino na hora; o histórico de
pagamentos do par permanece para os dois.

## 3. Segurança e privacidade dos dados de pagamento

### 3.1 Classe B-PAY: cifragem, cofre, mascaramento campo × parte

- **Cifragem em repouso em nível de campo** (envelope: chave de dados por
  tenant, KMS fora do banco; versão da chave junto ao ciphertext; rotação
  sem reescrever histórico), além da cifragem de disco. Imagem de QR e
  foto de comprovante: cofre M16 cifrado, EXIF removido, URL assinada de
  minutos, sem link público. Chave nunca em repo/log.
- **Índice cego** HMAC com chave separada para detectar duplicidade de
  destino sem ler o valor (sinal antifraude agregado, §3.3); nunca hash
  simples de celular/cédula (espaço pequeno, reversível por dicionário).
- **Mascaramento padrão**; revelação integral é exceção auditada:

| Campo | Titular | Residente do par | Grant classe R | Admin/portería/consejo/suporte |
|---|---|---|---|---|
| Nequi/Daviplata/llave celular | Integral | `300•••4567` | Mascarado igual, só com escopo `payment_details` | 0 linhas |
| Llave documento/e-mail/alfanumérica | Integral | Últimos 3 / domínio / prefixo | Idem | 0 linhas |
| Conta bancária | Integral | Banco + últimos 4 | Idem | 0 linhas |
| QR (imagem) | Integral | Só na tela do par, sem download | Nunca | 0 linhas |
| Titular declarado | Integral | Nome (para conferir antes de pagar fora) | Nome | 0 linhas |
| Valor/conceito/ack | Integral (seu par) | Integral (seu par) | Com grant | 0 linhas |

- **Fora de tudo**: destino integral e valor nunca em log, evento M73,
  notificação (push/WhatsApp/e-mail — corpo é "tienes un pago por
  confirmar", detalhe só dentro do app/link autenticado), analytics,
  agregado C, URL/query, nome de arquivo, prompt de agente. Erro de
  validação não ecoa o valor digitado.
- **Revelação integral** (residente precisa do número/llave para pagar no
  banco dele): step-up de autenticação, motivo de lista fechada
  (`pagar_fuera_de_la_app`, `verificar_con_titular`), janela curta,
  auditoria (§3.4), rate-limit. Copiar é uso legítimo e conta como
  revelação. Lista sempre mascarada; revelar é ato, não estado da tela.

### 3.2 Verificação de titular

1. **Declaração do titular** no cadastro: nome do titular da conta/llave
   + relação. Comparação com nome/documento do trabalhador já cadastrado
   (normalização de acentos/ordem, tolerância a nome social) classifica
   `coincide` / `parecido` / `diverge`. Divergência pede explicação
   registrada dos dois lados — conta de cônjuge/filho é realidade comum e
   legítima; **nunca** bloqueia acesso, trabalho ou registro de pagamento
   (S-INV-06).
2. **Nome que o banco mostra** quando o residente paga fora é a
   verificação forte; o app instrui a conferir (§7) e, no primeiro
   pagamento a uma forma nova, pede ao residente registrar se o nome
   conferiu — registro das partes, sem screenshot obrigatório de tela
   bancária.
3. **Ack do primeiro recebimento** dá o selo `verificado_por_pago`; antes,
   selo honesto `declarado` / `sin_verificar`. Recusado: microdepósito de
   verificação, pedir extrato/saldo/certificado bancário como condição
   para trabalhar ou receber.

### 3.3 Golpe do QR trocado, troca de conta, engenharia social

Vetores: QR trocado (papel na portería, WhatsApp), mensagem falsa
"cambié mi Nequi" de conta roubada, suporte falso pedindo OTP, comprovante
falso para arrancar ack/devolução, residente induzido a pagar "taxa da
plataforma".

- **Só o titular troca o destino** (app/conta opcional ou link de
  finalidade única expirável; dado digitado pelo residente nasce pendente
  de ratificação do trabalhador e não é revelável antes dela — 05a).
  Portería/admin nunca "atualizam o Nequi dela": nem têm o campo.
- **Alerta + ciência humana**: troca de identificador/titular/QR alerta
  residente do par e trabalhador pelo canal já conhecido; dado novo fica
  mascarado e **não revelável** àquele vínculo até o residente confirmar
  ciência ("vi el cambio") — sem liberação por relógio, porque prazo
  premia o golpe paciente. Dado anterior segue visível rotulado
  "anterior"; pagamento registrado no intervalo exige escolher
  explicitamente qual versão foi usada (snapshot no registro).
- **Congelamento por suspeita**: qualquer lado marca
  `disputed_destination` ("no reconozco este cambio"); perfil some da tela
  de pagamento do vínculo, alerta aos dois, só o trabalhador reautenticado
  (link novo ao canal conhecido ou PIN presencial) descongela. Admin/
  consejo não veem, não julgam, não descongelam.
- **QR conferido**: payload decodificado tem de bater com a forma
  declarada (identificador/titular); divergente é rejeitado no cadastro.
  QR de parede/WhatsApp nunca é fonte oficial — a fonte é o app (§7).
- **Sinais de detecção** (alerta humano, nunca sanção): troca recente +
  registro de pagamento imediato de valor atípico; titular divergente sem
  explicação; mesmo índice cego recebendo de muitos vínculos sem relação
  de agência; muitas revelações em janela curta; comprovantes com
  referência repetida. Sinal avisa as partes afetadas; padrão entre
  tenants vira incidente de segurança sem expor B-PAY entre condomínios.
- **Engenharia social**: textos curtos nos momentos certos (§7) — a
  GestiaPH nunca pede senha/PIN/OTP, nunca cobra taxa por WhatsApp, nunca
  pede devolução para "conta de verificação", suporte nunca pede acesso
  remoto. Trabalhador: ack só depois de ver o dinheiro na conta dele;
  imagem de comprovante não é recebimento.
- **Erro/golpe já pago fora do app**: a plataforma não estorna transferência
  alheia e diz isso sem rodeio; caminho é reclamação imediata no banco/
  carteira do pagador + registro do fato + orientação de denúncia (§7).
  Devolução dentro do par é transferência nova e voluntária do recebedor,
  registrada e vinculada — nunca retenção da próxima diária, compensação
  com cuota ou bloqueio de acesso.

### 3.4 Auditoria de quem viu/alterou

Log append-only (`unit_worker_payment_access_log`, §4.1): criação,
ratificação, troca, congelamento, revelação, exportação e leitura via
grant — quem, quando, sessão, motivo. Sem `UPDATE`/`DELETE` para
`gestiaph_app`, hash-chain ancorada em M34. O titular vê o próprio log em
linguagem simples ("María, residente, vio tu Nequi para pagarte fuera de
la app, 12 dic 18:03") e pode reportar acesso não reconhecido; o residente
vê o mesmo log do par. Administração/consejo/suporte não leem o log (é
B-PAY); incidente formal de segurança acessa metadado por processo
registrado, nunca por tela de suporte.

### 3.5 Retenção, expurgo e direitos do titular (Ley 1581)

- **Finalidade/consentimento**: destino é guardado para o par pagar fora e
  comprovar; escopos separados (guardar formas de recebimento, compartilhar
  entre vínculos, notificações), revogáveis para o futuro sem apagar o
  passado lícito.
- **Retenção proposta** (prazos finais a confirmar com jurídico CO, não
  promessa legal): perfil vigente enquanto o vínculo viver; versões
  revogadas e destino de vínculo encerrado expurgados após janela curta
  de acerto (sugestão: 90 dias, salvo contestação aberta); registro de
  pagamento/comprovante retido pelo prazo de prova laboral/fiscal das
  partes que o jurídico definir, depois anonimizado (só agregado C k≥5)
  ou expurgado. Expurgo é job auditado, não `DELETE` manual.
- **Direitos** de trabalhador e residente sobre os próprios dados: acesso
  (formas, pagamentos, log de acessos), retificação (troca §3.3),
  atualização, supressão quando cabível, revogação de consentimento,
  exportação legível do próprio histórico — inclusive trabalhador sem
  conta, por canal assistido com verificação proporcional. Supressão não
  apaga de imediato o que a outra parte precisa como prova com base legal/
  contestação aberta: congela uso, explica, expurga no prazo.
- **Responsável/encargado** por B-PAY (residente empregador × plataforma ×
  PH) a confirmar com jurídico; o desenho já minimiza: PH não acessa,
  plataforma cifra e não lê em suporte, o par é quem usa. Nenhum
  subprocessador de pagamento recebe B-PAY — não há pasarela neste fluxo.

### 3.6 Nunca pedir, nunca fazer

Nunca pedir: senha/PIN/OTP de banco/Nequi/Daviplata; foto de cartão;
extrato/saldo; documento retido como garantia; acesso remoto ao celular;
"código de verificação" fora do login da própria GestiaPH. Nunca fazer:
pagar pelo agente; revelar destino a suporte/admin/portería; usar destino/
pagamento para score, ranking, lista negra, cobrança de cuota ou decisão
de acesso; vender/compartilhar B-PAY; treinar modelo com B-PAY; inferir
renda do trabalhador somando casas (cada par só vê o seu).

## 4. Spec executável (delta de segurança sobre base + 05a)

### 4.1 Tabelas

Regras da base: `coproperty_id` obrigatório, `ENABLE + FORCE RLS`, policy
**`TO gestiaph_app`** (regra C), FK composta `(id, coproperty_id)`, teste
de policy por tabela. B-PAY: policy exige par do engagement (empregador da
unidade ou o próprio trabalhador/agência); ausência de policy para admin/
portería/consejo/administradora/suporte = 0 linhas.

| Tabela | Classe | Conteúdo / exigência |
|---|---|---|
| `unit_worker_payment_profile` / `_method` / `_profile_link` *(05a)* | **B-PAY** | Propriedades exigidas aqui: identificador cifrado em repouso (§3.1), `blind_index` HMAC, versionamento sem sobrescrita, titular+relação, selo de verificação (§3.2), estado `active`/`disputed_destination`/`frozen`, ciência de troca por vínculo |
| `unit_worker_payment` *(base, estendida 05a)* | B | Snapshot mascarado da versão usada, forma, comprovante ref. cofre, ack/contestação da base; **sem** `payment_intent_id` de terceiro (S-INV-01) |
| `unit_worker_payment_access_log` *(nova)* | B-PAY (metadado) | Append-only §3.4, hash-chain M34, visível ao titular e ao par |
| `unit_worker_payment_consent` *(nova)* | B | Escopos §3.5 (guardar formas, compartilhar entre vínculos, notificações), concessão/revogação com data/canal |

Nenhuma tabela de intenção, saldo, merchant ou payout de terceiro nasce
(S-INV-01/02); a varredura PAYSEC-T01/T02 é teste de regressão permanente
da decisão, não conferência única.

### 4.2 Contratos Zod (6) — `packages/contracts/src/trabajadores-unidad.ts`

`PaymentMethodMasked` (projeção padrão; tipo distinto do integral — vazar
é erro de compilação) · `PaymentMethodReveal` (step-up + motivo) ·
`PaymentDestinationChangeAck` (ciência do residente) ·
`PaymentDestinationDispute` (congelar/descongelar) ·
`PaymentAccessLogList` (titular) · `PaymentConsentUpdate`. Cadastro/troca
de formas e registro/ack são contratos do 05a/base. Erros tipados:
`destination_pending_ratification`, `destination_change_unacknowledged`,
`destination_disputed`, `holder_mismatch_unacknowledged`,
`reveal_rate_limited`. Nenhum contrato aceita senha/PIN/OTP bancário.

### 4.3 Rotas (6) — sob a base do 03, só par com policy B/B-PAY

`GET /vinculos-laborales/:id/datos-pago` (mascarado) ·
`POST /datos-pago/:id/revelar` (step-up, auditado) ·
`POST /datos-pago/:id/confirmar-cambio` (ciência do residente) ·
`POST /datos-pago/:id/disputar` · `GET /mis-datos-pago/accesos` (titular) ·
`PUT /mis-datos-pago/consentimientos`. Rota de destino/pagamento para papel
sem policy: **não existe** (404/0 linhas sem vazar existência). Não há rota
de pagar, iniciar, dispersar ou cobrar de terceiro — ausência testada.

### 4.4 Eventos M73 (5) — sem valor, sem destino, sem titular

`unit_worker.payment_method.changed.v1` (só IDs/versão) ·
`.change_acknowledged.v1` · `.disputed.v1` ·
`unit_worker.payment.registered.v1` · `.acknowledged.v1` (estes dois, se a
base ainda não os nomear). Consumidor de evento nunca vira leitor de B-PAY
(D-INV-11). Notificação M74 opt-in, corpo sem valor/destino.

### 4.5 Testes PAYSEC-T01..T24

**Regra:** T01 nenhuma rota/tabela/tela de intenção/trilho/payout a
terceiro · T02 nenhum saldo/merchant de terceiro; cuota M9/M55 intacta e
sem compensação com M72 · T03 nenhum campo aceita credencial bancária ·
T14 agente não revela/dá ack/registra pagamento como fato · T15 nenhuma
taxa/% sobre diária em schema, rota ou tela · T16 botão/QR com monto/deep
link de pagamento a terceiro ausentes da UI.
**Privacidade:** T04 destino cifrado em repouso; texto puro ausente de
banco/log/evento/notificação · T05 mascaramento por parte (matriz §3.1) ·
T06 revelação exige step-up+motivo, grava auditoria, respeita rate-limit ·
T07 admin/consejo/portería/administradora/suporte/outro residente = 0
linhas em B-PAY · T17 grant classe R sem escopo `payment_details` lê 0;
com escopo, mascarado e auditado · T18 perfil por vínculo: casa A não vê
forma/alerta da casa B; encerrar corta acesso ao destino · T19 exportação
do titular sem B-PAY de terceiros · T20 expurgo pós-retenção apaga destino
e mantém agregado sem nome.
**Anti-golpe/titular:** T08 residente não grava destino ativo sem
ratificação do trabalhador · T09 admin/portería não editam nem veem
destino · T10 troca alerta o par e bloqueia revelar até ciência humana,
sem liberação por prazo · T11 titular divergente alerta sem bloquear
acesso/registro · T21 QR divergente/dinâmico/de terceiro rejeitado no
cadastro · T22 congelamento por suspeita some com o perfil da tela do par
e só o titular reautenticado descongela.
**Registro:** T12 sem ack fica `sin_confirmar` sem prazo que confirme ·
T13 contestação congela sem apagar; correção é lançamento vinculado com
snapshot preservado · T23 parcial/adiantamento/extra rotulados, sem
desconto automático · T24 agência PJ recebe no perfil PJ; pessoa nomeada
não vê valor PJ.

### 4.6 Migration e estimativa

Uma fatia na fila viva junto do perfil do 05a (depende de F-FUN-3 classe B),
sem slot prometido, snapshot regenerado a partir da segunda fatia. Sem flag
de modo de pagamento: a regra é da plataforma, não configuração do
condomínio. Estimativa §0: 1,0 sem-equipe de delta de segurança; registro+
ack já estão na base (E-FUN-03) e o perfil no 05a.

## 5. Matriz de partes (vê / decide / paga / contesta)

| Parte | Vê | Decide | Paga / recebe | Contesta |
|---|---|---|---|---|
| Residente empregador | Formas do seu par mascaradas (+revelação auditada), registros, ack | Pagar fora, quando/como, registrar, ciência de troca, congelar suspeito | **Paga fora do app** da própria conta/espécie | Ack, troca de destino, registro |
| Trabalhador/diarista | Próprias formas integrais, registros do seu par, log de quem viu | Formas de recebimento, ratificar, ack/contestar, congelar, consentimentos | **Recebe fora do app** | Pagamento ausente/menor, troca não reconhecida, uso do dado |
| Agência/empresa | Idem trabalhador no escopo PJ; pessoa nomeada não vê valores PJ | Formas PJ, ack PJ, fatura | **Recebe fora do app** como PJ | Idem, no escopo do contrato |
| Portería | **Nada** de pagamento/destino (só classe A de acesso) | Nada aqui | Nada | Nada aqui |
| Administrador PH / consejo | Nada nominal de pagamento/destino; agregado C anonimizado da base | Nada sobre pagamento do par (não há modo para ligar) | Nada; sem % sobre diária | Nada de caso individual |
| Administradora | Idem administrador | Nada aqui | Nada | Nada aqui |
| Vizinho / outro residente | Nada, nem existência de destino alheio | Nada | Nada | Nada |
| Plataforma GestiaPH | Metadado operacional; B-PAY cifrado sem leitura de suporte | Regra do produto; nunca caso individual | Nada; sem custódia, sem taxa | Via contrato com a PH |
| Banco/carteira das partes | O que o canal dele já vê, fora da GestiaPH | Autorizar/recusar no canal dele | Liquida fora do app | Reclamação do pagador/recebedor lá |
| Profissional classe R | Só com grant + escopo `payment_details`, mascarado, auditado | Orientação ao cliente | Nada | Ao empregador cliente |
| Agente autônomo (IA) | Rascunho mascarado que preparar; nunca destino integral | Nada (faixa C) | Nunca | Nunca |

## 6. Exceções com dono humano

| # | Exceção | Dono humano | Desfecho desenhado |
|---|---|---|---|
| E1 | Titular ≠ trabalhador (cônjuge, familiar, conta antiga) | Par | Alerta, motivo registrado, decisão dos dois; sem bloqueio (§3.2) |
| E2 | Trabalhador sem conta/carteira (só espécie) | Par | Forma `especie` declarada, registro + ack presencial; ninguém excluído |
| E3 | Trabalhador sem smartphone | Par | Link assistido/ratificação presencial com PIN; residente não ratifica o que digitou |
| E4 | Troca de destino não reconhecida (suspeita de golpe) | Par (titular descongela) | Congelamento §3.3, alerta aos dois, reautenticação do titular |
| E5 | Pagou fora para dado errado/golpe | Residente + banco dele | Reclamação no banco, registro do fato, denúncia orientada; plataforma não estorna (§3.3) |
| E6 | Comprovante falso / ack arrancado | Trabalhador contesta; par resolve | Contestação congela, comprovantes dos dois lados, mérito fora da plataforma |
| E7 | Valor contestado (chegou menos/não chegou) | Par | Fato congelado, complemento/devolução voluntária registrada; sem retenção nem bloqueio de acesso |
| E8 | Agência trocou a pessoa nomeada | Agência + residente | Novo par/engagement (base); perfil PJ não muda por isso |
| E9 | Encerramento com pagamento pendente/contestado | Par | Histórico/contestação sobrevivem; destino some da tela do ex-empregador; acesso revoga na hora |
| E10 | Morte/incapacidade de uma parte | Representante + autoridade | Exportação a quem de direito com verificação proporcional; expurgo §3.5 |
| E11 | Ordem de autoridade sobre registros | Plataforma (jurídico) | Entrega mínima escopada e auditada; sem pescaria em B-PAY de terceiros |
| E12 | Conta invadida (residente ou trabalhador) | Titular da conta + suporte (incidente) | Revogar sessões, congelar troca de destino até re-verificar titular; trabalho/acesso não punidos |

## 7. Textos es-CO principais (prontos para tela/notificação)

1. Regra: `GestiaPH no procesa pagos a trabajadores ni a terceros. Aquí solo guardas los datos de pago que {nombre} informó y el registro de lo que pagues por fuera de la app.`
2. Pagar fora: `Paga desde tu banco o billetera y revisa que el nombre que muestra sea {titular}. Después registra el pago y sube el comprobante.`
3. Nunca pedimos: `GestiaPH nunca te pedirá tu clave, PIN ni códigos de tu banco, Nequi o Daviplata, ni pagos por WhatsApp. Si alguien lo hace, es un fraude.`
4. Ack (trabalhador): `¿Recibiste $ {valor} por {concepto}? Confirma solo cuando veas el dinero en tu cuenta o billetera. Una imagen de comprobante no es el pago.`
5. Troca de destino: `Los datos de pago de {nombre} cambiaron. Antes de pagar, confirma con {nombre} por el número que ya conoces o en persona. No uses el número del mensaje que pidió el cambio.`
6. Ciência: `Vi el cambio de datos de pago` *(botão do residente; confirmar ciência não é aprovar — é dizer "sé que cambió" antes de pagar)*.
7. Titular divergente: `La cuenta está a nombre de {titular}, no de {nombre}. Si es correcto, déjalo registrado con el motivo. Si no lo reconoces, no pagues y habla con {nombre}.`
8. QR: `Paga solo con los datos registrados en la app. Un código QR en papel o por WhatsApp puede estar cambiado.`
9. Erro/golpe: `GestiaPH no puede reversar transferencias de tu banco. Reclama de inmediato en tu banco o billetera y guarda el comprobante.`
10. Não-folha: `Este registro es entre tú y {nombre}. GestiaPH no es tu banco ni tu nómina: no liquida PILA, prima ni cesantías.`
11. Quem viu (titular): `Estas personas vieron tus datos de pago para pagarte por fuera de la app. Si no reconoces un acceso, repórtalo aquí.`
12. Cuota ≠ terceiro: `Pagar la cuota de administración en la app es distinto: ese dinero es de la copropiedad. Los pagos a tu trabajador o a terceros se hacen por fuera y aquí solo se registran.`

## 8. Brainstorm curto (com veredito, sob a regra nova)

| Ideia | Veredito |
|---|---|
| Botão "copiar llave" + abrir app do banco (sem monto, sem deep link de pagamento) | **Entra**: é revelação auditada + troca de app manual; não inicia nem orquestra pagamento. Se um dia parecer trilho, cai na regra |
| QR com monto gerado pelo app para pagar a diária | **Recusado**: é orquestração de pagamento a terceiro (S-INV-01) |
| Solicitação de pagamento do trabalhador / lembrete no dia combinado | **Entra sem trilho**: registro + notificação opt-in, residente decide e paga fora; sem cobrança com ameaça |
| Selo `verificado_por_pago` na forma de recebimento | **Entra** (§3.2): confiança sem microdepósito nem documento extra |
| Payout/link de cobro Wompi, escrow, adiantamento da plataforma | **Recusados**: custódia/intermediação/taxa sobre terceiro (§1.2) |
| Pagar PILA/prima "junto" no registro | **Recusado**: vira folha; F5 lembra, contador/operador externo executa |

## 9. Pendências de reconciliação (para a coordenação, não deste anexo)

- 04c F4 e qualquer menção a modo `in_app`/intenção de pagamento a terceiro
  (incl. 05a em revisão pelos times irmãos) precisam ser reconciliados com
  esta decisão: F4 = registro + comprovante + ack; sem configuração de modo
  de pagamento por condomínio.
- E-FUN-08 perde o item de trilho do F4 (2,0 sem-equipe) e ganha este delta
  de segurança (1,0) junto do perfil do 05a — ajuste de backlog é da
  coordenação, não editado aqui.
- Jurídico CO ainda confirma, sem travar o desenho: responsável/encargado
  Ley 1581 por B-PAY, prazos de retenção (§3.5) e peso probatório do
  registro + ack. Nenhuma dessas respostas reabre pagamento pelo app.

---

*Assinado: **Integrations/API C + Security C** · Coordenação Lume ·
2026-12-12, sob a decisão revista das 15:04 -05. Anexo anterior de modo
habilitado removido; nenhum outro arquivo alterado por este time.*

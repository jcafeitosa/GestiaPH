# 05 · Pagamento a terceiros fora do app — funcionários e diaristas (M72)

Decisões do Julio (2026-12-12 15:01, revistas 15:04 e complementadas
15:05 -05). A ideia inicial — pagamento da diária pelo app
configurável pelo condomínio — foi **substituída** no mesmo dia:
não existe modo habilitado nem configuração por condomínio.
Desenho/documentação pronto para desenvolvimento, não implementação.
Consolidador dos anexos 05a–05c.

## Anexos

- [05a · Dados de pagamento do trabalhador](05a-dados-pagamento-trabalhador.md)
  — System Designer C + FDE C
- [05b · Segurança dos dados de pagamento](05b-seguranca-dados-pagamento.md)
  — Integrations/API C + Security C
- [05c · Spec delta do pagamento](05c-spec-delta-pagamento.md)
  — Database C + Design Patterns C + Architect C

## Regra geral da plataforma (D20)

**Apenas os pagamentos do condomínio acontecem no app.** Cuota,
fundos, taxas e demais valores devidos ao condomínio pagam-se no
app (M8/M9/M55, merchant por NIT da copropiedad). **Serviços de
terceiros nunca**: diarista e demais trabalhadores do residente,
profissional classe residente e fornecedor do residente não são
pagos pelo app — sem intenção de pagamento, sem trilho
Wompi/Bre-B/Nequi orquestrado, sem deep link ou QR com monto, sem
payout, custódia, escrow, taxa ou comissão sobre o valor. Para
terceiro, o app só oferece o **campo de dados de pagamento**
informado pelo próprio recebedor (Nequi, Daviplata, chave Bre-B,
conta bancária, QR de recebimento validado, espécie); o residente
paga fora do app, registra o comprovante e o trabalhador confirma
o recebimento (ack). A infraestrutura de recaudo do condomínio não
pode ser reusada para terceiro nem compensar diária × cuota.
Reabrir exige decisão nova do Julio que revogue a regra + gate
jurídico/financeiro.

## O desenho (05a + 05b)

Perfil de recebimento do trabalhador por vínculo, 6 formas; quem
informa é o trabalhador (link sem conta) — residente digitando gera
rascunho pendente de ratificação, nunca dado ativo; agência informa
a conta da empresa. QR é decodificado e conferido contra o dado
digitado (ilegível ou de terceiro é rejeitado e a imagem
descartada); titular terceiro só declarado e rotulado; sem selo de
"conta verificada". Dado financeiro é classe B-PAY: cifragem em
nível de campo, mascaramento campo×parte, administração, consejo,
portería, vizinho e suporte com 0 linhas; revelação só ao residente
empregador, com step-up, motivo e auditoria visível ao titular.
Troca de destino é versionada, alerta o par e só é revelável após
ciência humana do residente — sem liberação por relógio; suspeita
congela. Pagamento externo registrado com comprovante no cofre e
snapshot do destino; ack ou contestação do trabalhador, correção é
registro novo vinculado. Nunca pedir senha, PIN ou OTP; agente
autônomo nunca paga, revela dado nem dá ack (faixa C).

## Spec delta (05c)

6 tabelas novas + 4 estendidas (RLS regra C `TO gestiaph_app`),
15 contratos, 18 rotas, 3 telas novas + 3 seções, 9 eventos,
18 invariantes — incluindo **P-INV-01, ausência testável**: não
existe tabela, rota, contrato, job ou webhook de intenção de
pagamento a terceiro nem de configuração de modo, verificado por
varredura automatizada de schema/rotas. 38 testes, seed +6
cenários, épicos E-FUN-11 (dado + QR + disclosure + alerta, 2,0) e
E-FUN-12 (comprovante + ack + link + agregado, 1,5) = **3,5
sem-equipe**, corte vendável = delta inteiro, migration em 2 fatias
na fila viva sem slot prometido. A F4 do 04c (pagamento da diária
pelo app, 2,0 sem-equipe) fica **supersedida** e sai do plano:
E-FUN-08 cai de 4,5 para 2,5 e perde a dependência de M55. M72
somado: 29,0 sem-equipe, 12 épicos, 145 testes (112 da base+04c − 5 da F4 supersedida + 38 deste delta), corte combinado
13,0.

## Reconciliação sinalizada (não reescrita agora)

Desenhos anteriores que previam pagamento a terceiro pelo app ficam
sinalizados para reconciliação numa próxima passada, sem reescrever
tudo agora:

- **04c F4** (diária pelo app via Bre-B) — supersedida, 2,0
  sem-equipe fora do plano; **04b ideia #19** (trilho no app,
  expansão) e a decisão "trilho da diária" do **04** — respondidas
  pela regra: só registro + comprovante + ack.
- **Marketplace classe residente / profissionais**: blueprint
  `05-dashboards-marketplace.md` (pagamento protegido Wompi com
  retenção, comissão 10–15%, dispersão Wompi), backlog **B3.1**
  (Wompi retenção + comissão) e decisão **D4** do
  `07-decisoes.md` previam pagamento e comissão dentro da
  plataforma — incompatíveis com a regra; monetização dessa classe
  terá de ser lead fee/assinatura, e o pagamento, fora do app com
  dados + comprovante + confirmação. D4 e B3.1 foram anotados no
  backlog/decisões; o blueprint 05 e a spec B3 aguardam a passada
  de reconciliação.
- **Marketplace de fornecedores do condomínio** (comissão em insumo
  transacional): o pagador é o condomínio (CxP por NIT), não o
  residente — fronteira a confirmar na reconciliação: se o
  pagamento ao fornecedor transitar pelo app, é pagamento do
  condomínio; comissão da plataforma sobre ele é decisão separada.

## Números crus

```
Regra D20                       ████████████████████  só pagamento do condomínio no app
Pagamento a terceiro pelo app   ░░░░░░░░░░░░░░░░░░░░  0 — ausência é invariante
Código hoje                     ░░░░░░░░░░░░░░░░░░░░  0% (M72 inteiro é spec)
```

3 modos removidos · 0 trilhos · 0 intenções · 6 formas de
recebimento · matriz 11 partes · 10–12 exceções com dono humano ·
delta 3,5 sem-equipe, corte 3,5 · F4 supersedida −2,0 · M72 somado
29,0 sem-equipe, 12 épicos, 145 testes.

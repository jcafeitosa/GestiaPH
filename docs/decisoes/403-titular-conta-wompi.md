# Decisão #403 — Titular da conta Wompi (M45 D-4, M9 D-2)

Issue: [#403 Titular da conta Wompi: decisões pendentes em M45 D-4 e M9 D-2](https://github.com/jcafeitosa/GestiaPH/issues/403).
Este documento só prepara a decisão do dono; não decide o titular da conta.

## 1. Pergunta de decisão

Quem é o titular da conta Wompi que recebe as cotas dos residentes — o NIT de cada copropiedade, a conta da administradora, ou um modelo faseado — e a GestiaPH pode propagar essa resposta como decisão única em M45, M9 e M35?

## 2. Contexto e evidência

- A issue #403 registra que M9 RN-8 e M35 D-5 estão decididos e que a correção proposta é «registrar uma decisão e propagar» (corpo da issue #403).
- A revisão CFO marca o mesmo ponto como CFO-P1-11: «M9 RN-8/M35 D-5 decididos, M45 D-4 e M9 D-2 ainda pendentes» — [docs/archive/2026-12/revisao/2026-12-10-cfo.md:40](../archive/2026-12/revisao/2026-12-10-cfo.md).
- M9 já escreve a regra em RN-8: «NIT de la copropiedad en producción v1 (Judge D1)», GestiaPH como plataforma técnica e não agregadora de fundos, com conflito aberto contra a conta da administradora em D-2 — [M9-pagos-en-linea.md:116](../specs/modulos/M9-pagos-en-linea.md).
- M9 mantém D-2 **pendente CEO** («NIT de copropiedad (D1) o conta administradora (M31)») e a pergunta Q-2 com dono CEO + CFO — [M9-pagos-en-linea.md:316](../specs/modulos/M9-pagos-en-linea.md) e [M9-pagos-en-linea.md:345](../specs/modulos/M9-pagos-en-linea.md).
- M45 mantém o equivalente para fundos do consejo: D-4 **pendente CEO + CFO (depende de G-PAY)** — «Titular da conta bancária do fundo é a copropiedade (NIT); não a administradora» — [M45-tesoreria-consejo.md:212](../specs/modulos/M45-tesoreria-consejo.md); a pergunta Q-4 repete o dono e o prazo (antes de M45-2) em [M45-tesoreria-consejo.md:227](../specs/modulos/M45-tesoreria-consejo.md), e o risco R4 nomeia o pagamento com conta da administradora em [M45-tesoreria-consejo.md:235](../specs/modulos/M45-tesoreria-consejo.md).
- M35 já registrou D-5 como **aceita por delegação (2026-12-10)**: «titular da conta Wompi é a copropiedade (NIT do conjunto); aspectos fiscais e contratuais sujeitos à revisão do asesor» — [M35-finanzas-conciliacion.md:234](../specs/modulos/M35-finanzas-conciliacion.md). A mesma spec ainda lista Q-5 ao CEO antes de M35-5 — [M35-finanzas-conciliacion.md:256](../specs/modulos/M35-finanzas-conciliacion.md) —, ou seja, falta o dono confirmar ou revogar a propagação.
- O Judge D1 avaliou três modelos e aprovou o **C — híbrido faseado** (média 4,3): sandbox/piloto com NIT da copropiedad, escala com NIT da copropiedad **ou** da administradora quando MSA + contador definirem o fluxo, e «proibido GestiaPH como único titular agregador de cuotas» em v1 produção — [judge-avaliacao-decisoes.md:44-54](../archive/2026-12/programa/judge-avaliacao-decisoes.md). O gate exige «contrato Wompi assinado pelo titular correto» antes de produção — [judge-avaliacao-decisoes.md:62](../archive/2026-12/programa/judge-avaliacao-decisoes.md).
- O gate G-PAY segue «en progreso» e bloqueia a GA de pagamentos: faltam contrato/KYC do piloto Wompi e o titular NIT — [M9-pagos-en-linea.md:17](../specs/modulos/M9-pagos-en-linea.md) e [M9-pagos-en-linea.md:62](../specs/modulos/M9-pagos-en-linea.md).
- A receita própria da GestiaPH (mensalidade SaaS, marketplace, ads) é separada: cobra-se na conta Wompi da GestiaPH, «separada de la cuenta de cada copropiedad», só em sandbox até existir contrato assinado — [integracion-wompi.md:58-64](../engineering/integracion-wompi.md). Essa separação não responde quem recebe a cota do residente.
- Custo de referência: a tarifa Wompi «não é custo da GestiaPH (titular é a copropiedad, Judge D1)» e o valor 2,65% + COP 700 + IVA está **a confirmar** no site oficial — [docs/archive/2026-12/revisao/2026-12-10-cfo.md:65](../archive/2026-12/revisao/2026-12-10-cfo.md). Tarifa oficial Wompi: **dado faltante** — fornece CFO/CEO com o contrato do piloto.

Partes afetadas (resumo; detalhe completo nas specs citadas): copropiedad/consejo (titular e dono do dinheiro), administradora (opera ou não o recaudo), residente (paga), GestiaPH (orquestra sem reter fundos das cotas), asesor/contador (valida o fluxo fiscal).

## 3. Opções

### A. NIT de cada copropiedad titular das cotas (v1), conta GestiaPH só para receita própria

- Prós: coincide com M9 RN-8, M35 D-5 e Judge D1; GestiaPH não retém fundo de terceiro; na troca de administradora (M31) o dinheiro não muda de conta.
- Contras: exige contrato/KYC Wompi **por copropiedad** e credencial por `coproperty_id` (M9-4 em [M9-pagos-en-linea.md:375](../specs/modulos/M9-pagos-en-linea.md)); conjunto sem NIT/RUT ativo não recebe pela app.
- Custo: onboarding jurídico/KYC por conjunto — **dado faltante**, fornece CEO/CFO no piloto; a tarifa de transação cabe à copropiedad (ver §2).

### B. Conta da administradora titular/recaudadora das cotas

- Prós: um contrato/KYC por administradora pode servir a vários conjuntos que ela administra; onboarding mais simples para portfólios grandes.
- Contras: contraria M9 RN-8 e a proibição v1 do Judge D1; mistura fundo do conjunto com dinheiro da administradora (risco C-4 em M45:235 e M9 C-4 em [M9-pagos-en-linea.md:337](../specs/modulos/M9-pagos-en-linea.md)); a troca de administradora (M31) passaria a exigir portabilidade de conta/contrato.
- Custo: contrato/KYC da administradora + parecer do asesor sobre o fluxo MSA — **dado faltante**, fornece CEO/CFO + asesor.

### C. Híbrido faseado do Judge D1 (piloto NIT copropiedad; escala reavalia administradora)

- Prós: é o veredicto já registrado (Judge D1, média 4,3); libera o piloto sem travar a decisão de escala; reversível.
- Contras: manter dois desenhos de credencial/fluxo até a fase de escala; exige critério e data para reavaliar B, senão a fase 2 nunca decide.
- Custo: igual ao da opção A no piloto; custo da fase administradora — **dado faltante**, fornece CEO/CFO quando o MSA existir.

## 4. Recomendação

**Recomendação:** confirmar a opção **C com A como regra de v1** — NIT de cada copropiedad titular das cotas no piloto e na v1, conta GestiaPH separada só para receita própria, e a alternativa da administradora (B) reavaliada somente com MSA + contador, como já escreveu o Judge D1. Razão: três fontes já convergem (M9 RN-8, M35 D-5 aceita por delegação, Judge D1) e as duas linhas pendentes (M9 D-2, M45 D-4) são a mesma pergunta; propagar uma resposta única fecha a issue sem inventar uma quarta regra. Esta recomendação **não** decide o titular: a palavra final, inclusive para revogar o D-5 delegado de M35, é do dono (§6).

## 5. O que muda no sistema conforme a resposta

- Se A ou C: fechar M9 D-2/Q-2 e M45 D-4/Q-4 com o mesmo texto de M35 D-5; executar M9-4 (`coproperty_wompi_credentials` por `coproperty_id`) e M45-2 só depois de D-4/Q-4 — [M45-tesoreria-consejo.md:248](../specs/modulos/M45-tesoreria-consejo.md); M35 Q-5 sai da lista ou vira só ratificação.
- Se B: reescrever M9 RN-8, revogar/sustituir M35 D-5 e o veredicto Judge D1 por ADR novo, redesenhar M31 (troca de administradora com conta viva) e a conciliação M35 Wompi × banco; G-PAY passa a exigir o contrato da administradora.
- Em qualquer resposta: o gate G-PAY continua exigindo contrato/KYC do titular escolhido antes de produção (Judge D1:62); a separação da conta GestiaPH para SaaS/marketplace/ads não muda ([integracion-wompi.md:58-64](../engineering/integracion-wompi.md)).

## 6. Resposta do dono

Resposta do dono:

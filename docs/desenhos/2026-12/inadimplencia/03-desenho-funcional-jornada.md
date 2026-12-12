# Inadimplência — desenho funcional completo: jornada, experiência e processo

**Frente:** System Designer + FDE · **Assinatura:** C (System Designer) e C (FDE)
**Data:** 2026-12-12 · **Produto:** GestiaPH (SaaS multi-tenant, propiedad horizontal, Colômbia)
**Base:** `gestiaph-cobranca-residentes-relatorio.md` + anexos `../cobranca/`
(cuota fija mensual × cuota variable por liquidación de costos, fondo de imprevistos ≥1%,
receitas extras 100% ao Fondo de inversión y mejoras) ·
`gestiaph-autonomia-agente-relatorio.md` (bandas A/B/C) ·
`../blueprint/06-backlog-ondas.md` (B1.3 cartera M8+M45, B1.4 recaudo M9,
**B1.5 cobrança Ley 2300 M54**, B2.2 jurídico M22).
**Premissas assumidas (pesquisa legal não repetida aqui):** juros de mora com teto legal
(1,5× IBC, art. 30 Ley 675; assembleia só pode baixar); comunicação privada e respeitosa
(Ley 2300/1581); **nunca exposição pública**; restrições, se houver, só ao não-essencial e
com devido processo; título executivo via certificação do administrador discriminada
quota a quota (art. 48). Copy do produto em **es-CO**; documento em pt-BR.

---

## 0. Princípios de desenho (invariantes)

1. **A dívida é da unidade, a dignidade é da pessoa.** Todo contato é privado, dirigido ao
   proprietário/tenedor registrado, em canal que ele aceitou. Ninguém mais fica sabendo —
   nem vizinho, nem família, nem vigilante, nem grupo de WhatsApp.
2. **Cobrar é ajudar a pagar, não punir.** Cada mensagem oferece uma saída concreta:
   pagar agora (link), ver o extrato, contestar, ou pedir acordo. Mensagem sem saída é
   proibida pelo template.
3. **Estágio é derivado, não rótulo manual.** O estágio nasce do charge vencido mais antigo
   e do saldo; ninguém "marca" um residente como moroso. Estados sobrepostos (acordo vigente,
   contestação, hardship, jurídico) pausam ou desviam a régua sem apagar o histórico.
4. **Dinheiro, punição e ato jurídico nunca são automáticos** (bandas de autonomia, §7).
   O sistema calcula, lembra e prepara; humano aprova acordo, restrição, prejurídico,
   jurídico, castigo e qualquer desconto/isenção de juros.
5. **Um só ledger.** Mora, acordo, contestação e jurídico leem o mesmo `unit_ledger_entry`
   append-only da cobrança (anexo 02 §7.4): imputação juros → capital ordinário mais antigo →
   fundo → extraordinária → extras de uso → multa; reversão só por lançamento compensatório.
6. **Sem anatocismo.** Juros só sobre capital vencido, taxa versionada por mês, pro-rata dia
   (teto/30). Juros não geram juros; multa fixa "por atraso" além dos juros não é default.
7. **Silêncio nunca cria consequência.** Não responder não gera sanção, não aceita acordo,
   não confirma dívida. Timeout de aprovação humana não aprova nada.

**Máquina de estados (resumo):**

```
AL_DIA ──(charge vence sem pagamento)──▶ MORA_TEMPRANA (1–30d) ──▶ MORA_MEDIA (31–90d)
   ▲                                        │                          │
   │                                        ▼                          ▼
   └──── pagamento total / acordo cumprido  MORA_TARDIA (91–180d) ──▶ PREJURIDICO ──▶ JURIDICO
Sobrepostos (pausam a régua): ACUERDO_VIGENTE · EN_DISPUTA · HARDSHIP · (jurídico congela régua persuasiva)
Terminal contábil (não extingue a dívida): CASTIGO (write-off aprovado) ──pagamento──▶ reativa
```

---

## 1. Jornada completa por estágios

Régua padrão do produto (configurável por conjunto **só para apertar**): contato de cobrança
máx. **1/dia e 2/semana por unidade**, dias úteis 8:00–18:00 e sábado 9:00–13:00 (hora
America/Bogota), nunca domingo/feriado; lembrete preventivo não conta como cobrança, mas
respeita opt-in e horário. Todo contato gera log (canal, template versionado, resultado) —
é o log do B1.5/M54. Canal primário: in-app/push + email; WhatsApp via M74/Baileys só com
opt-in por finalidade (§6.3); ligação só humana e só a partir de mora media.

| # | Estágio | Gatilho / prazo | Ações (quem executa) | Canal | Saída |
|---|---|---|---|---|---|
| E0 | **Prevención** | D-5 e D-1 do vencimento; charge emitido | Lembrete com valor, vencimento, pronto pago se houver e link (sistema, banda A); aviso de débito automático recusado (sistema) | Push/in-app, email; WhatsApp opt-in | Pagamento → al día; vencimento sem pagamento → E2 |
| E1 | **Vencimiento** | Dia D (vencimento) | Confirmação "vence hoy" só se não pago até meio-dia; link de pagamento recalculado (sistema) | Push/in-app | Pago → al día; D+1 → E2 |
| E2 | **Mora temprana** | 1–30 dias do charge mais antigo | D+1 aviso privado de saldo; D+7 lembrete com extrato; D+15 oferta de acordo/abono parcial; D+25 aviso de que juros seguem correndo (sistema dispara templates aprovados; agente personaliza só dentro do template) | In-app/email/WhatsApp opt-in | Pagamento total/parcial que zera vencidos → E0; acordo assinado → sobreposto; D+31 → E3 |
| E3 | **Mora media** | 31–90 dias | D+35 contato humano (administradora) por canal preferido; D+45 proposta de acordo simulada enviada; D+60 carta/email formal com estado de conta discriminado; D+75 segunda tentativa humana + verificação de dados de contato (humano executa, agente prepara pacote) | Ligação humana, email formal, WhatsApp opt-in | Acordo/pagamento → sai; contestação → EN_DISPUTA; D+91 → E4 |
| E4 | **Mora tardía** | 91–180 dias | D+95 revisão humana do caso (histórico, promessas, hardship?); D+110 notificação formal de saldo com prazo de 15 dias para acordo; D+140 avaliação de restrição não-essencial **se** regulamento prevê e com devido processo (decisão humana, §7); D+165 pacote prejurídico preparado pelo agente | Email/carta registrada, ligação humana | Acordo → sobreposto; D+181 ou decisão humana fundamentada → E5 |
| E5 | **Prejurídico** | >180 dias **ou** saldo ≥ limiar do conjunto (ex.: 6 cuotas) com ≥90 dias, sempre com aprovação humana | Carta prejurídica assinada pelo administrador (humano assina; agente minuta); prazo final 15–30 dias; oferta final de acordo com entrada maior; expediente digital montado (§6.5) | Carta registrada + email | Acordo/pagamento → sai; prazo vencido sem acordo → E6 (decisão humana) |
| E6 | **Jurídico** | Decisão humana (administrador + consejo conforme regulamento) após E5 | Certificação do administrador discriminada (título executivo); entrega ao profissional jurídico classe condomínio; régua persuasiva **para** — só o advogado contata, pelo processo; sistema só registra marcos (demanda, mandamiento, embargo, sentencia) | Processo judicial; sistema = registro | Pagamento/acordo judicial → recuperação; sentença sem recuperação → E8 avaliado |
| E7 | **Acuerdo / recuperación** | Transversal: pode nascer em E2–E6 | Simulação, aprovação, assinatura, monitoramento, quebra e retomada (§3) | In-app + assinatura | Cumprido → al día (histórico preservado); quebrado → volta ao estágio pela idade real |
| E8 | **Castigo (write-off)** | Jurídico esgotado ou custo > recuperação esperada; aprovação humana (consejo/assembleia conforme regulamento) | Baixa **contábil** com provisão prévia (§6.6); dívida **não** se extingue nem é perdoada; unidade segue devendo para paz y salvo e venda | Interno, sem contato de cobrança | Pagamento espontâneo → reativa ledger e receita; venda da unidade → saldo cobra no paz y salvo |

**Regras de transição:** pagamento parcial não "reseta" o estágio se restar charge vencido —
o estágio recalcula pela idade do vencido mais antigo restante. Promessa de pagamento
registrada (data + valor, confirmada pelo residente) pausa contatos até a data + 2 dias;
promessa quebrada conta para segmentação (§2), nunca gera multa. Contestação e hardship
pausam a régua (§4). Acordo vigente e em dia pausa a régua e os juros sobre o saldo acordado
(§3). Em jurídico, qualquer pagamento/acordo passa pelo advogado e é registrado no ledger.

### Tom e exemplos de copy (es-CO, curtos, privados, sempre com saída)

- **E0 D-5:** «Hola, {nombre}. Tu cuota de {mes} por ${valor} vence el {fecha}. Si pagas
  hasta el {fecha_pronto_pago}, aplica el descuento de pronto pago. Pagar ahora: {link}»
- **E0 D-1:** «Mañana vence tu cuota de {mes} (${valor}). Puedes pagar en línea en menos de
  un minuto: {link}. Si ya pagaste, ignora este mensaje.»
- **E2 D+1:** «Hola, {nombre}. Registramos un saldo pendiente de ${saldo} de la cuota de
  {mes}. Puedes pagarlo aquí: {link} o ver el detalle en tu estado de cuenta. Si crees que
  hay un error, cuéntanos desde la app.»
- **E2 D+15:** «Tu saldo es de ${saldo}. Si este mes se te complicó, puedes hacer un abono
  parcial o simular un acuerdo de pago sin salir de la app: {link}. Sin recargos ocultos:
  el detalle está en tu estado de cuenta.»
- **E3 D+45 (proposta):** «Preparamos una propuesta de acuerdo para tu saldo de ${saldo}:
  {n} cuotas de ${parcela}, sin intereses de financiación si cumples el acuerdo. Revísala y
  acéptala o pide otra opción: {link}.»
- **E4 D+110 (formal, email/carta):** «Estado de cuenta al {fecha}: saldo ${saldo},
  discriminado cuota a cuota en el documento adjunto. Te invitamos a acordar un plan de
  pago antes del {fecha_limite}. Escríbenos o agenda una llamada: {contacto}.»
- **E5 prejurídico (assinado pelo administrador):** «...de no lograrse un acuerdo antes del
  {fecha_limite}, la copropiedad podrá iniciar el cobro por la vía jurídica con base en la
  certificación de la deuda. Aún estás a tiempo de acordar: {contacto}.» — factual, sem
  ameaça de consequências que a lei não prevê, sem prazo falso.
- **Promessa registrada:** «Listo, registramos tu compromiso de pagar ${valor} el {fecha}.
  No te escribiremos por este saldo hasta esa fecha. Gracias por avisarnos.»
- **Acordo em dia (reforço positivo):** «Vas al día con tu acuerdo: cuota {k} de {n}
  pagada. Te quedan ${saldo_acuerdo}. ¡Gracias!»
- **Quebra de acordo:** «No registramos la cuota {k} de tu acuerdo. Puedes ponerte al día
  hasta el {fecha_gracia} para mantener los beneficios del acuerdo, o hablar con nosotros
  para revisarlo: {link}.»

**Lint de copy (produto bloqueia template que contenha):** nome de outro morador, "lista",
"vergüenza", ameaça de corte de serviço essencial, de bloqueio de acesso, de divulgação,
prazo que não existe, valor diferente do ledger, ou ausência de saída (pagar/contestar/acordar).

---

## 2. Envelhecimento (aging), segmentação e score interno

### 2.1 Aging

Buckets por charge vencido (idade = hoje − vencimento), sempre por natureza (ordinária,
fundo, extraordinária, uso, multa, juros separados):

`corriente (não vencido) · 1–30 · 31–60 · 61–90 · 91–180 · 181–360 · >360`

O aging é do **charge**, não da pessoa: uma unidade pode ter saldo em vários buckets.
Relatórios somam por bucket e natureza; o estágio da unidade (§1) deriva do bucket mais
antigo com saldo. Juros aparecem como linha própria, nunca misturados ao capital.

### 2.2 Segmentação operacional (para priorizar trabalho, não para rotular gente)

| Segmento | Critério objetivo | Tratamento |
|---|---|---|
| Olvido nuevo | 1ª mora em 12 meses, ≤30d | Régua leve E2, foco em débito automático |
| Recurrente leve | ≥3 moras ≤30d em 12 meses | Oferta de débito automático / mudar dia de vencimento se política permite |
| Promesa rota | ≥1 promessa quebrada em 90d | Contato humano antes de nova promessa; acordo exige entrada maior |
| Crónico | >90d ou ≥4 cuotas vencidas | Caso humano nomeado, proposta de acordo estruturada |
| En disputa | Contestação aberta | Régua pausada (§4) |
| Hardship | Plano especial aprovado | Régua própria do plano (§4) |
| Jurídico | E6 | Só advogado contata |
| Contacto desactualizado | 2 canais falharam (bounce/opt-out/sem leitura) | Atualizar dados via canais legítimos; **nunca** via vizinho/família/portería |

Segmento é interno, recalculado diariamente, expira sozinho e nunca aparece para o
residente nem em documento externo.

### 2.3 Score interno de risco de cobrança

- **O que é:** probabilidade operacional de o saldo se recuperar sem jurídico em 90 dias
  (0–100, maior = mais recuperável), para **ordenar a fila de trabalho** da administradora.
- **Fatores (só dados do próprio ledger/comportamento de pagamento):** idade do saldo,
  valor em cuotas, histórico de pontualidade 12m, promessas cumpridas/quebradas, abonos
  parciais recentes, acordo anterior cumprido/quebrado, canal de contato válido.
- **Proibido como fator:** qualquer atributo sensível ou proxy dele (Ley 1581), dados de
  terceiros, redes sociais, "reputação" entre vizinhos. Sem coleta nova: só o que o ledger já tem.
- **Explicável:** cada score mostra os 3 fatores que mais pesaram («promesa rota reciente»,
  «abono parcial hace 10 días»). Sem caixa-preta para quem decide.
- **Usos permitidos:** ordenar fila, sugerir canal/horário, dimensionar provisão (§6.6).
  **Usos proibidos:** preço, desconto, restrição, exposição, decisão automática de jurídico,
  qualquer efeito sobre direito do residente. Score nunca decide; humano decide (banda C).
- **Anti-humilhação:** sem ranking, sem cor no nome, sem lista ordenável por pessoa fora da
  fila de trabalho da administradora; consejo e residente nunca veem score (§2.4).

### 2.4 Quem vê o quê (por contexto)

| Contexto | Vê | Não vê |
|---|---|---|
| **Administradora L1 multi-conjunto** | Por conjunto (troca de contexto auditada): aging, fila priorizada, caso completo da unidade, log de contatos, score com fatores. Agregado multi-conjunto só em KPI (%, días de cartera) | Cruzar dados pessoais entre conjuntos; exportar lista nominal sem finalidade registrada |
| **Condomínio (administrador del conjunto)** | Caso completo das unidades do seu conjunto, régua, acordos, expedientes | Outros conjuntos; score de outro tenant |
| **Consejo** | **Só agregado**: % mora, aging por bucket, recuperação, provisão, nº de acordos (sem nomes). Detalhe nominal só se regulamento/assembleia o exigir para decisão específica, com acesso registrado e prazo | Lista nominal rotineira, score, log de contatos |
| **Residente** | **Só a própria dívida**: extrato discriminado, juros com base/taxa/dias, acordo, contestação, paz y salvo | Qualquer dado de outra unidade, segmento, score |
| **Profissional jurídico (classe condomínio)** | Só os casos com engagement ativo: expediente digital do caso (§6.5), ledger discriminado, log de contatos | Carteira inteira, outros casos, score de quem não é caso dele |
| **Portería/vigilância** | Nada de dívida (§6.8) | Tudo |

Toda leitura nominal fora do fluxo normal gera audit (M34): quem, quando, qual unidade, finalidade.

---

## 3. Acordo / parcelamento

### 3.1 Simulação (residente ou administradora, banda A para simular)

Entrada: saldo discriminado na data (capital por natureza + juros até hoje). O simulador
mostra, lado a lado: pagar hoje, abono parcial, e acordos de 3/6/9/12 parcelas — cada um com
entrada, valor da parcela, datas, total e o que acontece se quebrar. Simulação não cria
obrigação nem reserva condição por mais de 5 dias (juros seguem correndo até assinar).

### 3.2 Regras padrão (configuráveis por assembleia/consejo, com piso do produto)

- **Entrada (primera cuota inmediata ao assinar):** ≥10% do saldo acordado; ≥20% se houver
  promessa quebrada ou acordo anterior quebrado em 12 meses; ≥30% em prejurídico/jurídico.
  Entrada paga = acordo nasce; sem entrada, é só simulação.
- **Prazo:** até 6 parcelas por padrão; 7–12 com aprovação do administrador; >12 ou saldo
  >12 cuotas exige consejo. Parcela mínima: não menor que 25% da cuota corriente da unidade
  (evita acordo eterno que não amortiza).
- **Cuota corriente segue vencendo** e é paga à parte, em dia: acordo não substitui a cuota
  do mês. A tela mostra a saída mensal total (corriente + parcela) antes de assinar — acordo
  que a família não aguenta é acordo que quebra.
- **Juros durante o acordo:** juros vencidos até a assinatura entram no saldo acordado;
  **sem juros de financiamento e sem novos juros de mora sobre o saldo acordado enquanto o
  acordo estiver em dia** (benefício condicional, aprovado por humano). Se quebrar, os juros
  de mora retomam **da data da quebra** sobre o capital restante — sem retroagir (sem
  punição disfarçada; o incentivo é manter o benefício, não o medo).
- **Pronto pago:** quem está em acordo em dia e paga a cuota corriente até a data do pronto
  pago mantém o desconto sobre a cuota corriente (incentivo a não recair); o desconto tem
  de estar orçado (anexo 02 §2.4).
- **Desconto/isenção de juros** (quitar juros para fechar acordo): nunca automático, nunca
  do agente; humano aprova com motivo registrado e teto por política do conjunto. Capital
  ordinário/fundo não se perdoa por acordo administrativo — só assembleia, se o caso for esse.

### 3.3 Aprovação, assinatura, monitoramento

1. Residente simula e pede, ou administradora propõe → **humano aprova** (banda B/C conforme
   prazo/desconto: dentro da política = B, fora = C consejo).
2. Documento do acordo gerado com saldo discriminado, parcelas, benefício condicional,
   cláusula de quebra e retomada, e reconhecimento do saldo — assinatura eletrônica do
   proprietário/tenedor e do administrador; cópia no app e por email.
3. Entrada confirmada (Wompi/PSE/Nequi conciliado, §6.4) → acordo vigente, régua pausa,
   lembretes viram lembretes de parcela (D-3, D-1, dia D).
4. Monitoramento: painel de acordos (em dia, em graça, quebrado), alerta à administradora
   em D+1 de parcela não paga; residente recebe a mensagem de quebra (§1) com graça de
   **5 dias** para regularizar sem perder o benefício.
5. **Quebra:** parcela não paga após a graça (ou 2 parcelas em atraso) → acordo quebrado,
   benefício de juros cessa da quebra, saldo restante volta ao estágio pela idade real,
   novo acordo exige entrada maior e aprovação humana reforçada. Quebra não gera multa nova.
6. **Cumprido:** última parcela conciliada → unidade al día (se cuota corriente em dia),
   certificado de acordo cumprido no app, histórico preservado para segmentação — sem
   "ficha suja" permanente: após 12 meses al día, o histórico de acordo cumprido sai da
   segmentação ativa.

Acordo vigente e em dia aparece no paz y salvo **com ressalva do acordo** (nunca "limpo");
acordo quebrado aparece como saldo em aberto discriminado (§6.7).

---

## 4. Contestação e hardship

### 4.1 Contestação (disputa de valor, pagamento não reconhecido, erro de liquidação)

- **Como abre:** no app, a partir da linha do extrato («No reconozco este cobro»), ou por
  PQRS/email/ligação registrada. Sem formulário intimidante: motivo em lista curta + texto
  livre + anexo opcional (comprovante).
- **Efeito imediato:** o valor contestado entra em EN_DISPUTA — **pausa de cobrança e de
  juros sobre o valor contestado** durante a análise; o restante não contestado segue normal.
  Nenhuma restrição nem avanço de estágio pelo valor em disputa.
- **Evidências:** sistema anexa automaticamente o charge, a liquidação que o gerou (rubricas
  e evidências no modelo variável), pagamentos e imputações; residente anexa o que tiver.
  Agente organiza e confere consistência objetiva (banda A); **decisão é humana** (banda B/C).
- **Prazos:** confirmação imediata com número de caso; decisão em até **10 dias úteis**;
  silêncio da gestão = contestação aceita no valor contestado (reversão compensatória no
  ledger) — silêncio nunca prejudica o residente.
- **Desfechos:** erro confirmado → reversão + juros recalculados + pedido de desculpas com
  extrato corrigido; cobrança correta → explicação linha a linha com evidência, juros do
  período de análise **não** cobrados retroativamente sobre o valor contestado, e oferta de
  acordo se o saldo pesar. Reabertura com evidência nova sempre possível.

### 4.2 Hardship (dificuldade real: perda de renda, doença, emergência familiar)

- **Como pede:** «Estoy pasando por un momento difícil» no app ou conversa humana. Pedir não
  exige provar miséria: declaração simples + documento de apoio **opcional** (o produto não
  coleta dado de saúde nem detalhe sensível; registra só categoria ampla e prazo).
- **Plano especial (aprovação humana, banda C):** pausa de 1–3 meses da régua e dos juros
  sobre o saldo (cuota corriente segue vencendo, salvo decisão expressa registrada), ou
  acordo estendido com entrada reduzida, ou parcela mínima temporária com revisão em data
  certa. Plano tem prazo e revisão; renovação é nova decisão humana.
- **Durante o plano:** zero contato de cobrança fora do combinado; um único canal e uma
  pessoa de referência na administradora; nada disso aparece para consejo nominal, portería
  ou vizinhos.
- **Saída:** volta à régua no estágio real ou converte em acordo padrão (§3). Hardship
  cumprido não piora segmento nem score — tratar bem quem avisou é o incentivo para avisar.

---

## 5. Métricas de carteira e dashboard

Dashboard sem exposição nominal indevida: consejo e L1 agregado veem números; nome só na
fila de trabalho de quem cobra (§2.4). Sem ranking de unidades, sem mapa de calor por torre
que identifique apartamento, sem exportação nominal por padrão.

| # | Métrica | Fórmula | Leitura / meta de referência* |
|---|---|---|---|
| 1 | % mora (valor) | saldo vencido ÷ presupuesto mensal a recolher | <5% saudável; 5–10% atenção; >10% plano de ação |
| 2 | % unidades em mora | unidades com vencido >30d ÷ total | acompanha a nº 1 sem distorção de valor |
| 3 | Días de cartera | saldo vencido ÷ (presupuesto anual ÷ 360) | <15 dias saudável |
| 4 | Aging por bucket | saldo e % em 1–30/31–60/61–90/91–180/+180 | migração entre buckets = alerta precoce |
| 5 | Recuperação do mês | recebido de vencidos ÷ saldo vencido no início do mês | tendência, não foto |
| 6 | Promessas cumpridas | promessas pagas na data ÷ promessas vencidas | <50% = régua promete demais |
| 7 | Acordos vigentes / quebrados | nº e saldo; quebra = quebrados ÷ firmados (90d) | quebra >25% = acordo mal dimensionado |
| 8 | Tempo até acordo | dias do 1º vencimento ao acordo assinado (mediana) | quanto menor, maior recuperação |
| 9 | Contestações | abertas, tempo de decisão, % procedentes | procedente alto = erro de liquidação a corrigir |
| 10 | Custo de cobrança | horas + jurídico ÷ recuperado | jurídico só quando compensa |
| 11 | Provisão / deterioro | provisão constituída ÷ saldo >90d (§6.6) | cobertura crescente com a idade |
| 12 | Recaída pós-acordo | % que volta a >30d em 6 meses após cumprir | mede se o acordo era sustentável |
| 13 | Contato efetivo | % casos >30d com contato humano registrado em 15d | processo, não pressão |
| 14 | Opt-out / reclamação de cobrança | opt-outs e PQRS de cobrança ÷ contatos | termômetro de respeito; meta ≈ 0 reclamação procedente |

\* Referências de desenho para calibrar no piloto, não promessa de mercado.

**Alerta precoce para a administradora (L1):** semáforo por conjunto com % mora, días de
cartera e variação de 30 dias; alerta quando (a) bucket 31–60 cresce 2 meses seguidos,
(b) % mora cruza 8%, (c) promessas cumpridas caem abaixo de 50%, (d) caixa projetado do
conjunto fica abaixo de 1 mês de gastos fixos por causa da mora. Alerta mostra causa
provável (ex.: «12 unidades nuevas en 31–60, 9 sin contacto humano») e a fila priorizada —
nunca dispara cobrança sozinho.

---

## 6. Integrações

### 6.1 Cuota fija × cuota variable — mora sobre qual base?

- **Fija:** mora sobre o capital vencido da cuota ordinária + fundo + extraordinária vencida,
  do dia seguinte ao vencimento.
- **Variable por liquidación de costos:** mora sobre o **capital liquidado e vencido** — a
  cuota variable do mês liquidado (custo real do mês anterior, com evidência) + fundo +
  extraordinária. **Não** gera mora: anticipo ainda não vencido; excedente diferido por
  estourar a banda (só vira charge quando houver ato que o cobre — aí nasce com vencimento
  próprio); ajuste anticipo×real antes do seu vencimento próprio. Ajuste vencido gera mora
  como qualquer capital vencido, discriminado à parte no extrato.
- Nos dois modelos: mesma taxa teto versionada, sem anatocismo, imputação única (§0.5).
  Troca de modelo de cobrança não zera nem rejuvenesce dívida: aging e estágio seguem o charge.

### 6.2 Fundos

- **Receita extra (100% ao Fondo de inversión y mejoras) nunca cobre mora individual:** não
  compensa saldo de unidade, não paga cuota de ninguém, não mascara % mora. Se a assembleia
  quiser baixar a cuota futura com receita extra, isso é presupuesto aprovado para todos —
  nunca desconto dirigido a devedor.
- **Fondo de imprevistos (≥1%)** é para imprevisto da copropiedad, não para financiar
  inadimplência rotineira; uso exige autorização da assembleia (anexo 05). Liquidez do
  conjunto diante da mora se resolve com capital de giro e provisão contábil, não saque de fundo.
- Contribuição ao fundo vencida entra no aging como natureza própria e no título executivo
  discriminada; na venda, fundo não se devolve (patrimônio da pessoa jurídica).

### 6.3 M74 notificações (Baileys, decisão D6)

WhatsApp não oficial com **opt-in por finalidade** (cobrança é finalidade separada de avisos
do conjunto), número da administradora/conjunto, ritmo conservador, fallback push/email/SMS,
abstração de canal. Baileys não prova identidade nem inicia prazo legal: prazo formal
(prejurídico, contestação) conta do canal formal (email/carta/app com registro), nunca do
"visto" do WhatsApp. Opt-out de WhatsApp não bloqueia extrato no app nem email formal.
Mensagem de cobrança jamais em grupo, jamais com valor em preview para terceiros — o corpo
traz o mínimo e o detalhe fica atrás do link autenticado.

### 6.4 Pagamentos (Wompi / PSE / Nequi)

Toda mensagem de cobrança leva **link de pagamento tokenizado** da unidade, com valor
recalculado no momento do clique (juros até hoje, pronto pago se aplicável), opções
pagar total / abono parcial / parcela do acordo, e referência única de recaudo. Webhook
idempotente → conciliação → imputação registrada → confirmação privada imediata e estágio
recalculado. Pagamento parcial sempre aceito. Link expira e não expõe saldo a quem só tem o
link sem autenticar o detalhe completo.

### 6.5 Jurídico — expediente digital

Ao aprovar E6, o sistema monta o expediente: certificação do administrador discriminada
quota a quota (capital por natureza, juros com taxa/dias, pagamentos imputados), histórico
de contatos e promessas, acordos e quebras, contestações e decisões, dados da unidade e do
proprietário, atos de assembleia que sustentam presupuesto/extraordinária. Hash e trilha de
quem gerou/assinou/entregou. O profissional jurídico (classe condomínio, engagement ativo)
vê só esse caso (§2.4) e registra marcos; valores recuperados entram pelo ledger com
imputação normal; honorários conforme contrato/regulamento, discriminados à parte — nunca
embutidos escondidos no saldo do residente.

### 6.6 Contabilidade e provisão

Cartera por aging alimenta **provisão/deterioro** crescente com a idade (política do
contador do conjunto; referência de desenho: 31–60d 10%, 61–90d 25%, 91–180d 50%,
181–360d 75%, >360d 100% — calibrar com o contador, não é norma). Provisão é estimativa
contábil, não perdão nem cobrança a menos. Castigo (E8) baixa o ativo contra a provisão com
aprovação registrada; recuperação posterior vira receita e reativa o ledger. Juros de mora
reconhecidos conforme política contábil do conjunto, sem inflar receita com juros
irrecuperáveis de carteira velha.

### 6.7 Paz y salvo e venda da unidade

Saldo zero → paz y salvo limpo com QR de verificação e validade. Acordo vigente em dia →
paz y salvo **com ressalva** (saldo do acordo discriminado; comprador decide com informação).
Saldo em aberto → não emite limpo: emite estado de conta/certificado de dívida discriminado.
A dívida segue a unidade (solidariedade do comprador, art. 29) — o sistema nunca "limpa" a
unidade na troca de proprietário nem transfere a dívida para a pessoa que saiu sem registro.
Agente prepara, administrador assina (banda C).

### 6.8 Assembleia (voto) e portería

- **Assembleia:** o sistema sinaliza à mesa, de forma privada, unidades com saldo vencido
  para a mesa aplicar o que o regulamento previr sobre voto — decisão da mesa, registrada em
  ata, nunca bloqueio automático silencioso do sistema nem anúncio público de quem deve.
  Direito de participar, falar e impugnar não é moeda de cobrança no desenho do produto.
- **Portería — o vigilante NUNCA deve:** saber quem deve ou quanto; cobrar, lembrar ou
  "avisar" sobre dívida; restringir entrada de residente, visita, encomenda ou veículo por
  mora; reter correspondência; comentar dívida com qualquer pessoa. A tela da portería não
  tem campo de saldo — não é permissão desligada, é dado que não existe naquele contexto.
  Restrição não-essencial aprovada (ex.: reserva de salão) é aplicada pelo sistema na
  reserva, nunca pelo vigilante na porta.

---

## 7. Agente × humano (bandas A/B/C) e anti-padrões proibidos

Bandas da autonomia: **A** agente decide/executa sozinho (reversível, objetivo, sem efeito
sobre direito/dinheiro/reputação) · **B** agente prepara/recomenda, humano aprova com pacote
de evidência · **C** só humano decide, agente só organiza evidência · **C⊘** proibido ao
agente até rotular. O pior critério define a banda; silêncio nunca aprova.

| Ação | Banda | Quem decide |
|---|---|---|
| Calcular juros, aging, estágio, saldo discriminado | A | Sistema (determinístico, auditável) |
| Lembrete preventivo E0/E1 e aviso E2 com template aprovado | A | Sistema, dentro de horário/frequência/opt-in |
| Gerar link de pagamento, confirmar recebimento, imputar | A | Sistema (regra registrada) |
| Registrar promessa confirmada pelo residente e pausar contatos | A | Sistema |
| Simular acordo e mostrar cenários | A | Sistema |
| Ordenar fila por score e sugerir próximo passo | A | Agente (sugestão, sem efeito) |
| Minutar proposta de acordo dentro da política | B | Humano aprova antes de enviar |
| Aprovar acordo dentro da política / fora da política | B / C | Administrador / consejo |
| Desconto ou isenção de juros | C | Humano com motivo e teto |
| Contato humano de cobrança (ligação/visita agendada) | C | Pessoa da administradora |
| Restrição não-essencial (reserva, uso opcional) | C | Humano, com devido processo e base no regulamento |
| Decidir contestação | B/C | Humano (agente organiza evidência) |
| Aprovar hardship / plano especial | C | Humano |
| Enviar carta prejurídica | C | Administrador assina |
| Iniciar jurídico, gerar certificação título executivo | C | Administrador + consejo conforme regulamento |
| Castigo contábil | C | Consejo/assembleia conforme regulamento |
| Emitir paz y salvo | C | Administrador assina (agente prepara) |
| Rotular residente (intenção, má-fé, "mal pagador") | C⊘ | Ninguém — o produto não tem esse campo |
| Inferir hardship/doença/renda de dados indiretos | C⊘ | Ninguém — só o que o residente declarar |

### Anti-padrões proibidos no produto (não é configuração: não existe a função)

1. Lista de devedores pública, em mural, grupo de WhatsApp, ata distribuída ou tela de portería.
2. Bloqueio de acesso à moradia, ascensor, água/energia, correspondência, citofonía ou visita por mora.
3. Mensagem a vizinho, familiar, empregador, arrendatário não registrado ou fiador informal.
4. Ameaça (de exposição, de corte essencial, de consequência inexistente) e prazo falso.
5. Cobrança fora de horário/frequência, insistência após opt-out do canal, robô de ligação.
6. Multa automática por atraso além dos juros do teto; juros sobre juros; taxa acima do teto.
7. Recusar abono parcial ou condicionar pagamento a quitar tudo.
8. Usar receita extra/fundo para "cobrir" mora individual ou maquiar % mora.
9. Score/ranking visível a consejo, residente ou portería; cor/etiqueta de vergonha na UI.
10. Agente negociando desconto, prometendo condição ou fechando acordo sozinho.
11. Vigilante como cobrador ou informante de dívida (§6.8).
12. Reter paz y salvo como alavanca quando o saldo é zero, ou emitir "limpo" com saldo aberto.
13. Cobrar valor contestado durante a análise; cobrar juros retroativos do período de disputa.
14. Vender/ceder dados de devedores a terceiros; compartilhar carteira entre conjuntos da L1.

---

## 8. Exemplo numérico — 3 cuotas vencidas, juros no teto, acordo em 6 parcelas

Unidade em cuota fija mensual: cuota ordinária $380.000 + fondo de imprevistos $20.000 =
**$400.000/mês**. Teto de mora vigente no exemplo: **2,16%/mês** (≈1,5× IBC de dez/2026,
anexo de cobrança), simples, sem anatocismo, sobre capital vencido. Na data da assinatura
do acordo, há 3 cuotas vencidas há exatamente 3, 2 e 1 meses.

| Cuota vencida | Capital | Idade | Juros (capital × 2,16% × meses) | Subtotal |
|---|---:|---:|---:|---:|
| Mês −3 | $400.000 | 3 meses | $400.000 × 2,16% × 3 = $25.920 | $425.920 |
| Mês −2 | $400.000 | 2 meses | $400.000 × 2,16% × 2 = $17.280 | $417.280 |
| Mês −1 | $400.000 | 1 mês | $400.000 × 2,16% × 1 = $8.640 | $408.640 |
| **Total** | **$1.200.000** | | **$51.840** | **$1.251.840** |

**Acordo aprovado por humano** (dentro da política: entrada ≥10%, ≤6 parcelas):
sem juros de financiamento e sem novos juros de mora sobre o saldo acordado enquanto em dia
(benefício condicional, §3.2); cuota corriente de $400.000 segue vencendo todo mês à parte.

| Parcela | Vencimento | Valor | Saldo do acordo após pagar |
|---|---|---:|---:|
| 1 (entrada, na assinatura) | D0 | $208.640 | $1.043.200 |
| 2 | D0 + 30d | $208.640 | $834.560 |
| 3 | D0 + 60d | $208.640 | $625.920 |
| 4 | D0 + 90d | $208.640 | $417.280 |
| 5 | D0 + 120d | $208.640 | $208.640 |
| 6 | D0 + 150d | $208.640 | $0 |

**Conferência ao peso:** $208.640 × 6 = **$1.251.840** = capital $1.200.000 + juros $51.840 ✓.
Entrada = $208.640 ÷ $1.251.840 = **16,7%** do saldo (≥10% da política ✓).
Saída mensal total da família durante o acordo: parcela $208.640 + cuota corriente $400.000
= **$608.640/mês**; em 6 meses, $608.640 × 6 = **$3.651.840** = acordo $1.251.840 + 6 cuotas
corrientes $2.400.000 ✓. Se quebrar na parcela 4, por exemplo, restam $417.280 de saldo
acordado e os juros de mora retomam da quebra sobre o capital restante — sem retroagir ao
período em que o acordo esteve em dia.

---

## 9. Aceite do desenho (verificável)

- Nenhum caminho do produto expõe dívida a terceiro: teste cross-papel prova que consejo
  agregado, portería sem campo de saldo, residente só a própria unidade, jurídico só o caso.
- Template fora do lint de copy (§1) não salva; contato fora de horário/frequência/opt-in é
  bloqueado pelo M54 e o bloqueio fica no log.
- Juros nunca acima do teto versionado, nunca sobre juros, nunca sobre valor em disputa ou
  saldo de acordo em dia — testes de ledger fechando ao peso (§8 como caso de teste).
- Nenhum acordo, desconto, restrição, prejurídico, jurídico, castigo ou paz y salvo sem
  decisão humana registrada (banda B/C) — invariante testável como na autonomia.
- Encaixe no backlog: régua/log/acordos = **B1.5 (M54)** sobre B1.3 (cartera M8+M45) e
  B1.4 (recaudo M9), canal B1.1 (M74 Baileys opt-in); jurídico/expediente = **B2.2 (M22)**;
  provisão no B2.1 contábil. Sem módulo novo.

**Assinatura:** C — System Designer · C — FDE (frente de desenho funcional da inadimplência,
sob coordenação da Lume, 2026-12-12).

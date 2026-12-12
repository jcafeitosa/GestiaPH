# Inadimplência no GestiaPH — estado, módulo ou extensão, desenho sensível e spec

> **Publicação:** desenho transversal datado (2026-12-12) em `docs/desenhos/2026-12/inadimplencia/`. Não é fonte de estado de módulo — estado/completude: [índice único](../../../modulos/README.md); spec vigente: `docs/specs/modulos/`; decisões: [registro D-n](../../../product/decisoes.md). Matriz de partes do ecossistema está no corpo/anexos; nenhuma parte é externa ao desenho.
>
> **Reconciliação D20/D21:** régua e contato vivem no SAC com protocolo (D21); pagamento da cuota no app é pagamento do condomínio (D20); contestação pausa régua/juros conforme o desenho.


**Ordem:** Julio, 2026-12-12 14:22 -05 — analisar como o sistema trata
inadimplência, verificar se há módulo para isso e, se não, se é necessário
um módulo para esse tema sensível. Diretriz adicional 14:27 -05 (princípio
permanente): tudo analisado de todos os lados das partes envolvidas, pois
todos fazem parte do ecossistema da plataforma; nenhuma parte externa ao
desenho.

**Times:** Arquiteto + Banco de dados (estado no clone), Segurança + FDE
(marco legal), System Designer + FDE (jornada), Arquiteto + Banco de dados
+ Design Patterns (spec), System Designer + FDE + Segurança (matriz de
partes). C assina em cada anexo. Desenho/documentação — nada disto é
implementação.

## Resposta em uma frase

**Hoje o sistema não trata inadimplência de forma operável — dono nominal
é o M8 Cartera, dono de fato nenhum — e não é necessário módulo novo: o
tema sensível se resolve com uma fatia nomeada de gestão de mora dentro do
M8 (dono) + M9 pagamentos + M54 régua Ley 2300 + M22 jurídico, com o M58
absorvido como score interno explicável e o M74 como canal; a sensibilidade
se protege com travas no banco e decisão humana, não com um módulo a mais.**

## 1. Estado atual verificado no clone

Anexo: `01-estado-atual-clone.md` (clone HEAD
`176bc6ef`, migrations até 0108, só leitura).

- **14 módulos tocam o tema** (núcleo M8, M9, M22, M54 proposta, M58
  proposta; adjacentes M6/M74, M13, M35, M45, M25, M18, M14/M75, M55).
  **0 completos.**
- **0 tabelas de cartera/cobro** — `billing_charges`, `ledger_allocations`,
  `payment_agreements`, `collection_contact_log` não existem (grep nas 76
  migrations = 0). Vizinhas reais: `payment_intents` (0100) e
  `wompi_webhook_events`, ambas desligadas nas duas pontas (intent sem
  chamador e sem `unit_id`/`charge_id`; webhook só armazena, não baixa
  cargo).
- **3 rotas** Wompi + stub 501 de fechamento + tool `not_implemented`;
  **0 telas** de cartera/estado de cuenta; **0 seed**.
- Domínio puro órfão bem desenhado: **97 casos de teste** sem chamador
  (M8 51: aging 1–30/31–60/61–90/+90, `lateInterest`, `allocatePayment`,
  `dunning`, estados `acuerdo/prejuridico/judicial` só como enum; M9 27;
  janela Ley 2300 do M54 19).
- Título ejecutivo, proceso ejecutivo e pronto pago **não existem nem em
  docs**; paz y salvo só como assunto de fixture; notificação de mora não
  existe (M74 é o gargalo conhecido, sem spec).
- Cruzamento com a auditoria de módulos: sem divergência material —
  confirma M8 domínio-órfão, M22/M58 ~0%, M74 gargalo.

## 2. Módulo novo ou extensão — decisão e critérios

**Extensão, sem módulo novo.** Critérios:

| Critério | Análise |
|---|---|
| Dono dos dados | A dívida nasce do cargo da cobrança (M8+M45) e morre no pagamento (M9). Módulo novo duplicaria ledger, aging e imputação — a fonte da verdade do dinheiro ficaria partida em dois donos. |
| Identidade/gates | Devedor é a mesma unidade/copropietário do M1/M8; acordo, contestação e jurídico são estados do mesmo cargo, não objetos de outro domínio. |
| Sensibilidade | O que protege é trava executável (teto de juros no banco, contato fora da janela impossível de gravar como enviado, acordo sem aprovação humana impossível, ausência de tabela de lista pública), não fronteira de módulo. Módulo novo criaria uma cópia sensível a mais para vazar. |
| Peças já nomeadas | M54 (régua Ley 2300) e M58 (score) já existem como propostas; absorver o M58 como score interno explicável e dar corpo ao M54 como régua dentro da fatia evita três donos para um processo. |
| Jurídico | M22 já é o dono do expediente; a mora entrega o caso com certificação discriminada, não vira escritório próprio. |

**Fatia nomeada:** gestão de mora em M8 (dono) + M9 (baixa/link de
pagamento) + M54 (régua de contato) + M22 (prejurídico/jurídico), M58
absorvido, M74 canal (Baileys D6 com opt-in). Se um dia a cobrança
terceirizada virar produto próprio (BPO de cartera para terceiros), aí sim
se reavalia módulo — registrado como gatilho, não como plano.

## 3. Marco legal duro (anexo 02, fontes primárias)

- **Juros:** teto **1,5 × IBC** (Ley 675 art. 30); assembleia só fixa
  inferior. Dez/2026: IBC 19,51% E.A. → teto 29,27% E.A. ≈ **2,16%/mês**
  (raiz 12, nunca /12). **Anatocismo proibido** — juros só sobre capital
  de cada cuota.
- **Ley 2300/2023:** só canais autorizados; seg–sex 7–19h, sáb 8–15h,
  domingo/feriado proibido; após contato direto 1×/dia, 1 canal/semana;
  **nunca** referências, terceiros, vizinhos ou grupo.
- **Lista de morosos:** permitida só dentro do conjunto, enquanto durar a
  mora (art. 30), obrigatória em convocatória/ata; fora (redes, fachada)
  proibido. Produto: **desligada por padrão**, nada público, nenhuma
  tabela/rota de lista pública (lint de schema em CI).
- **Restrições:** pode suspender zonas não essenciais se o RPH previr, com
  devido processo. **Nunca** acesso/garagem, citofonía, correspondência,
  água/luz/gás essencial, bens essenciais. Voto: a lei não retira
  (art. 37) — padrão seguro: moroso vota, sinalização privada à mesa.
- **Jurídico:** título ejecutivo = certificado do administrador (art. 48),
  sem conciliação prévia. **Prescrição 5 anos executivo + 5 ordinário por
  cuota.** Honorários sem tarifa legal (mercado 10–15,5% prejurídico,
  ~20% jurídico); repasse ao devedor só com RPH/acordo/costas — nunca
  automático, nunca capitalizado.
- **Centrais de risco:** só com autorização individual, aviso de 20 dias,
  permanência máx. 4 anos pós-pagamento. Produto: **desligado por padrão**.
- **Pronto pago:** assembleia cria e orçamento financia; desconto
  invertido vira mora disfarçada sujeita ao teto. **Provisão** por
  evidência objetiva (NIIF); castigo ≠ condonação e não apaga a dívida.
  **Cessão de cartera PH não recomendada na v1.**
- **Hardship/contestação:** a lei limita meios, não perdoa dívida por
  desemprego/doença/idade; o produto oferece plano discreto e pausa de
  exposição do valor controvertido.
- **Gate G-MOR:** 10 pontos exigem dictamen de advogado CO (+ contador
  para provisão) antes de ativar restrição, carta prejurídica, título,
  publicação interna ou central de risco em tenant real. Construir,
  sombra e demo liberados; flags de consequência nascem desligadas.

## 4. Desenho funcional (anexo 03)

- **9 estágios** E0 prevenção (D-5/D-1) → E1 vencimento → E2 mora
  temprana 1–30d → E3 media 31–90 → E4 tardía 91–180 → E5 prejurídico →
  E6 jurídico → E7 acordo/recuperação (transversal) → E8 castigo contábil
  que não extingue a dívida. Estados sobrepostos (acordo vigente, en
  disputa, hardship) pausam a régua.
- Régua mais restritiva que o piso legal: máx. 1 contato/dia, 2/semana,
  dias úteis 8–18h, nunca domingo/feriado, tudo com log. **10 copies
  es-CO** respeitosos, sempre com saída (pagar/contestar/acordar), lint de
  copy bloqueia ameaça, exposição e prazo falso.
- Aging em 7 buckets por cargo e natureza; 8 segmentos operacionais que
  expiram; score interno 0–100 de recuperabilidade só com dados do
  próprio ledger, explicável (top-3 fatores), proibido para preço,
  restrição, exposição ou decisão automática.
- **Acordo:** entrada ≥10% (20% promessa quebrada, 30%
  prejurídico/jurídico), até 6 parcelas padrão (7–12 administrador, >12
  consejo), cuota corriente à parte com saída mensal total explícita, sem
  juros sobre saldo acordado em dia, quebra retoma juros **sem
  retroagir**, graça de 5 dias, assinatura eletrônica.
- **Contestação** pausa cobrança e juros do valor disputado, decisão
  humana em 10 dias úteis, silêncio da gestão = aceita. **Hardship** sem
  coletar dado sensível, plano banda C com pausa de 1–3 meses.
- **14 métricas** de carteira sem humilhação (% mora, días de cartera,
  migração de aging, recuperação, promessas cumpridas, quebra/recaída de
  acordo, opt-out/reclamação) com 4 alertas precoces para a L1.
- Integrações: mora na cuota variable só sobre capital liquidado vencido;
  receita extra/FINV e fondo de imprevistos nunca cobrem mora individual;
  link Wompi/PSE/Nequi recalculado no clique; paz y salvo limpo/com
  ressalva/certificado de dívida; portería sem campo de saldo — vigilante
  nunca sabe, cobra ou restringe.
- **18 ações classificadas A/B/C/C⊘** (cálculo/lembrete/link = A; proposta
  de acordo/contestação = B; acordo fora da política, desconto de juros,
  restrição, hardship, jurídico, castigo = C; rotular intenção/má-fé =
  C⊘) e **14 anti-padrões proibidos** como ausência de função.
- Exemplo ao peso: 3 cuotas de $400.000 a 2,16%/mês → capital $1.200.000
  + juros $51.840 = **$1.251.840**; acordo em 6 × **$208.640**.

## 5. Todas as partes do ecossistema (anexo 05, diretriz das 14:27)

**12 partes**, cada uma com interesses, direitos com base legal, deveres,
o que vê/decide/paga/contesta, riscos, proteções e conflitos com
arbitragem sem humilhação: residente devedor; residente em dia;
copropietário não residente; arrendatário; consejo; administrador
(pessoa); administradora L1; contador/revisor fiscal; advogado de cobro;
plataforma GestiaPH; fornecedores afetados pelo caixa; colaboradores
afetados pelo caixa.

**9 tensões estruturais** com regra de arbitragem — em-dia financia
devedor; administradora cobrada por caixa mas proibida de expor; advogado
ganha por recuperação × acordo sustentável; fornecedor/colaborador × fundo
intocável; consejo quer nomes × privacidade; arrendatário sofre restrição
× proprietário ausente deve; plataforma escala/score × minimização;
contador verdade contábil × foto de recuperação; pronto pago × igualdade.

Tese: inadimplência é fluxo de caixa que falta; o sistema arbitra
tornando cada transferência **visível em agregado, privada em nominal e
decidida por humano com fundamento** — incluindo quem não aparece na
fatura. **24 deltas de spec verificáveis** (9 permissões, 7 telas, 8
notificações por parte), incorporados à spec.

## 6. Spec executável (anexo 04)

- **26 tabelas novas + 5 estendidas** (delta sobre as 18+1 da cobrança,
  reusadas sem duplicar), RLS regra C `TO gestiaph_app` + FORCE.
- **32 contratos Zod · 40 rotas · 18 telas · 39 testes nomeados.**
- Invariantes duras no banco: juros nunca acima do teto SFC parametrizado
  e versionado (sem taxa do mês, não causa; anatocismo recusado por
  trigger); contato fora da janela Ley 2300 impossível de gravar como
  `sent` (só `blocked` como evidência); acordo sem aprovação humana
  impossível de ativar; nenhuma tabela/coluna/view/rota de lista pública;
  castigo com `debt_extinguished=false`, sem DELETE.
- Permissões para as 14 visões (12 partes + portería com 0 rotas/0 telas):
  arrendatário só o recorte do seu período; consejo só agregado (schema
  sem campo nominal); contador/revisor com aging/provisão (revisor só
  leitura); advogado só nos casos do engagement; plataforma sem acesso
  nominal; fornecedor/colaborador só o próprio pagamento, zero campo de
  devedor.
- Seed CO_E com 12 unidades cobrindo E0–E8 + acordo vigente (exemplo
  dourado) + contestação + hardship, provando cross-tenant e cross-role.
- **8 épicos E-MOR-1..8, ~23 sem-equipe**; corte vendável E-MOR-1..4 =
  12 sem na Onda 1 (B1.5 sobre B1.3/B1.4/B1.1), jurídico Onda 2 (B2.2).
  Migration em 4 fatias na fila viva, sem slot prometido.

## Números crus

14 módulos tocam · 0 completos · 0 tabelas/0 telas/0 seed de cartera hoje ·
97 testes de domínio órfãos · **0 módulo novo** · 9 estágios · 12 partes ·
9 tensões · 14 métricas · 18 ações A/B/C/C⊘ · 14 anti-padrões · 26+5
tabelas · 32 contratos · 40 rotas · 18 telas · 39 testes · 8 épicos
~23 sem-equipe (corte 12) · teto 1,5×IBC ≈ 2,16%/mês dez/2026 ·
prescrição 5+5 anos · gate G-MOR.

## Anexos

- `01-estado-atual-clone.md` — Arquiteto + Banco de dados C
- `02-marco-legal-desenho-sensivel.md` — Segurança + FDE C
- `03-desenho-funcional-jornada.md` — System Designer + FDE C
- `04-spec-executavel.md` — Arquiteto + Banco de dados + Design Patterns C
- `05-matriz-partes-ecossistema.md` — System Designer + FDE + Segurança C

Backlog atualizado em `../blueprint/06-backlog-ondas.md` (seção
Inadimplência, dentro de B1.5/B2.2).

## 7. Auditoria de cobertura — nenhuma lacuna só nomeada (anexo 06)

Diretriz do Julio 14:29 -05 aplicada: **120 lacunas distintas** auditadas
(90 extraídas dos documentos + 30 ideias novas de brainstorm) — **34 já
cobertas** com dono+aceite, **67 fechadas agora** com dono+aceite, **19
recusadas com motivo** registrado. As bordas (migração de cartera
histórica, eventos de vida/transferência, dinheiro excepcional,
prevenção completa com pronto pago/débito automático, privacidade
operacional, gate G-MOR como processo, calibração, dependências sem
contrato de aceite) viraram 8 sub-épicos **E-MOR-9..16**, ~+12 sem
líquidas sobre os ~23 (frente ~35 sem-equipe), subconjunto pré-piloto
+4 sem incluindo paz y salvo no corte vendável. Recusados com motivo:
lista pública/ranking, cessão/factoring v1, módulo novo/BPO agora
(gatilho quantificado), WhatsApp oficial (D6), score como decisão/preço,
restrição de essencial, condonação/castigo automático, entre outros.
Anexo: `06-cobertura-lacunas.md` — Design Patterns
+ Arquiteto C. Backlog atualizado com o delta.


## Anexos publicados

- [01-estado-atual-clone.md](01-estado-atual-clone.md)
- [02-marco-legal-desenho-sensivel.md](02-marco-legal-desenho-sensivel.md)
- [03-desenho-funcional-jornada.md](03-desenho-funcional-jornada.md)
- [04-spec-executavel.md](04-spec-executavel.md)
- [05-matriz-partes-ecossistema.md](05-matriz-partes-ecossistema.md)
- [06-cobertura-lacunas.md](06-cobertura-lacunas.md)

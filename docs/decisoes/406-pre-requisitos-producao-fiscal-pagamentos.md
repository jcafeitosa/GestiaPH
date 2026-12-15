# Decisão #406 — Pré-requisitos do dono para produção fiscal e de pagamentos

Issue: [#406 Pré-requisitos do CEO para produção fiscal e de pagamentos](https://github.com/jcafeitosa/GestiaPH/issues/406).
Este documento só prepara a decisão do dono; não aprova orçamento nem contrata nada.

## 1. Pergunta de decisão

O dono fornece e aprova, antes de qualquer produção fiscal/de pagamentos, o pacote completo de pré-requisitos (NIT/RUT, resolução DIAN, conta Wompi própria, provedor de FE, contador, razão social e infra-orçamento) — ou autoriza operar só em sandbox/piloto até esse pacote fechar?

## 2. Contexto e evidência

- A issue #406 lista o pacote esperado do dono: «NIT e RUT, resolución de numeração DIAN, conta Wompi própria da GestiaPH, provedor de FE, contador, razão social, infraestrutura» (corpo da issue #406). Critério de aceite: «checklist concluída».
- A revisão CFO abre a seção «O que exige o Julio» com sete itens: (1) NIT da GestiaPH e RUT atualizado para FE; (2) resolución de numeración DIAN e habilitação como facturador electrónico; (3) contrato e conta Wompi da GestiaPH (comercio próprio, com split) e credenciais de produção; (4) provedor tecnológico de FE escolhido e contratado («o sandbox basta até lá»); (5) contador para as decisões pendentes; (6) razão social e NIT para os textos legais do site (CMO); (7) infra: conta e orçamento do provedor de nuvem e acesso ao registrador de domínio — [docs/archive/2026-12/revisao/2026-12-10-cfo.md:85-93](../archive/2026-12/revisao/2026-12-10-cfo.md).
- A GestiaPH é a emissora do SaaS: deve «facturar electrónicamente a mensalidade SaaS a cada tenant (IVA, retenções sofridas)» com item próprio de FE, e M60 hoje não tem FE — [docs/archive/2026-12/revisao/2026-12-10-cfo.md:20](../archive/2026-12/revisao/2026-12-10-cfo.md). A decisão CEO registrada diz que a GestiaPH emite SaaS/marketplace/ads «com split Wompi» via adaptador de provedor de FE e sandbox — [docs/archive/2026-12/revisao/2026-12-10-cfo.md:78](../archive/2026-12/revisao/2026-12-10-cfo.md).
- A integração Wompi já tabela as dependências externas com dono e estado **pendente/bloqueado**: NIT/RUT (CFO/CEO), conta Wompi GestiaPH produção (CEO), resolución DIAN do emissor plataforma (CFO/contador), habilitação DIAN e set de pruebas (CFO/contador), IVA/ReteIVA/ReteFuente (contador), split produtivo (CFO, bloqueado até contrato) — [integracion-wompi.md:68-75](../engineering/integracion-wompi.md).
- Sem esses valores, o sistema degrada com calma mas não emite: a configuração do emissor via ambiente é «tudo-ou-nada» e sem valores completos o documento fica `pendente_configuracao` — [integracion-wompi.md:83-84](../engineering/integracion-wompi.md); as variáveis são `GESTIAPH_FE_NIT`, `GESTIAPH_FE_LEGAL_NAME` e o intervalo `GESTIAPH_FE_RANGE_*` — [integracion-wompi.md:88-89](../engineering/integracion-wompi.md). O rateio do IVA da nota de crédito parcial também espera o contador — [integracion-wompi.md:97](../engineering/integracion-wompi.md).
- No fiscal, o ADR-003 está «accepted — implementação condicionada a G-FISC», usa PT aliado via API de PT (contrato comercial) na fase C2 e declara «no-go produção DIAN até G5» com o PT parceiro «não selecionado» — [ADR-003-dian-strategy.md:3](../architecture/adr/ADR-003-dian-strategy.md), [ADR-003-dian-strategy.md:13-15](../architecture/adr/ADR-003-dian-strategy.md) e [ADR-003-dian-strategy.md:25-28](../architecture/adr/ADR-003-dian-strategy.md).
- M13 confirma o bloqueio: gate G-FISC, preparação «bloqueado», produção de FE bloqueada por flag até G-FISC (RN-6) e B-1 «falta RFP enviado a PT-A/PT-B, nomes legais e habilitação NIT no sandbox» — [M13-fiscal-contabilidad.md:13-15](../specs/modulos/M13-fiscal-contabilidad.md), [M13-fiscal-contabilidad.md:35](../specs/modulos/M13-fiscal-contabilidad.md), [M13-fiscal-contabilidad.md:43](../specs/modulos/M13-fiscal-contabilidad.md) e [M13-fiscal-contabilidad.md:114](../specs/modulos/M13-fiscal-contabilidad.md).
- No pagamentos, o gate G-PAY «bloquea GA de pagos E4/E6» por falta de contrato/KYC do piloto Wompi e titular NIT — [M9-pagos-en-linea.md:17](../specs/modulos/M9-pagos-en-linea.md) e [M9-pagos-en-linea.md:62](../specs/modulos/M9-pagos-en-linea.md).

Dados faltantes e quem fornece: NIT/RUT/razón social e assinatura de contratos — dono/CEO; tarifa de IVA, ReteIVA/ReteFuente e rateio — contador; RFP e shortlist de PT — CFO + CEO (M13 Q-7 em [M13-fiscal-contabilidad.md:497](../specs/modulos/M13-fiscal-contabilidad.md)); conta/orçamento de nuvem e domínio — SRE propõe, dono aprova; credenciais de produção Wompi/PT — CEO após contrato assinado.

## 3. Opções

### A. Pacote completo antes de qualquer produção (fiscal + pagamentos)

- Prós: um único go-live com FE SaaS, split Wompi e DIAN dos tenants já desenhados; fecha G-FISC e G-PAY de uma vez.
- Contras: serializa tudo nos itens mais lentos (habilitação DIAN, contrato Wompi com split, contratação do contador); piloto real fica esperando o pacote inteiro.
- Custo: honorários de contador/PT, taxas e habilitação, conta Wompi e infra de produção — valores **dado faltante**, dono aprova o orçamento com CFO/SRE.

### B. Fases: sandbox/piloto agora, produção só com o pacote (recomendação de desenho já vigente)

- Prós: é o desenho de ADR-003 (C2 sandbox via PT aliado) e M13 (produção atrás de flag, RN-6); o split Wompi já nasce provado em sandbox — [integracion-wompi.md:62-64](../engineering/integracion-wompi.md); o dono libera item a item sem travar o piloto.
- Contras: duas janelas de go-live (piloto e GA); textos legais/comerciais seguem sem razão social/NIT até o item 6 chegar (CMO bloqueado em [docs/archive/2026-12/revisao/2026-12-10-cfo.md:92](../archive/2026-12/revisao/2026-12-10-cfo.md)).
- Custo: custo de sandbox baixo; custo de produção continua **dado faltante** até PT/contador/orçamento de nuvem serem cotados.

### C. Terceirizar ao máximo (PT certificado integral + contador como serviço), mantendo só conta/orçamento

- Prós: habilitação e operação fiscal nas mãos de quem já é PT/contador; ADR-003 já prefere PT aliado à certificação própria na fase C2 — [ADR-003-dian-strategy.md:13](../architecture/adr/ADR-003-dian-strategy.md).
- Contras: não elimina os itens pessoais do dono — NIT/RUT, resolución e contratos em nome da GestiaPH continuam sendo da empresa; margem e dependência de terceiro (consequência registrada em [ADR-003-dian-strategy.md:19-20](../architecture/adr/ADR-003-dian-strategy.md)).
- Custo: mensalidade do PT/contador **dado faltante** — fornece CFO na RFP (Judge D2, shortlist de 2 PTs).

## 4. Recomendação

**Recomendação:** adotar a opção **B** — sandbox/piloto liberado, produção fiscal e de pagamentos só quando os sete itens do (§2) estiverem fornecidos e conferidos. Razão: B é o desenho que ADR-003 e M13 já impõem (no-go até G5; flag de produção até G-FISC), evita vender produção sem habilitação e não pede ao dono um pacote único de uma vez — mas **não** dispensa nenhum item para GA. Esta recomendação **não** aprova orçamento: cada contratação/cotação volta ao dono em §6.

## 5. O que muda no sistema conforme a resposta

- Se A: M13 sai de «bloqueado» para C2 direto, G-FISC/G-PAY fecham juntos e M60 ganha FE de produção sem fase sandbox pública; o piloto espera o pacote.
- Se B: permanecem o sandbox do PT aliado (ADR-003 C2), a flag de M13 RN-6, o split Wompi só em sandbox ([integracion-wompi.md:62-64](../engineering/integracion-wompi.md)) e os documentos `pendente_configuracao` até as variáveis `GESTIAPH_FE_*` existirem ([integracion-wompi.md:83-89](../engineering/integracion-wompi.md)).
- Se C: ADR-003 fase C4+ (reavaliar PT próprio) é adiada por contrato; M60/M13 passam a depender de SLA do PT nomeado.
- Em qualquer resposta: os textos legais do site (razón social/NIT, item CMO) e o acesso ao registrador de domínio só destravam com os itens 6–7 do dono; a issue #406 fecha com «checklist concluída».

## 6. Resposta do dono

Resposta do dono:

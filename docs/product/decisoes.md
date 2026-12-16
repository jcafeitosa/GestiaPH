---
title: Registro consolidado de decisões D-n (CPO)
status: vigente
locale: pt-BR
date: 2026-12-10
owner: CPO (thread "Liderar produto como CPO")
fontes:
  - docs/programa/fila-decisoes-2026-12-10.tsv (586 D-n pendentes)
  - docs/programa/decisoes-ceo-2026-12-10.tsv (562 linhas com classe, evidência e confiança)
---

# Registro consolidado de decisões D-n

Este arquivo é o registro único das decisões `D-n` das specs de módulos. Ele não substitui as tabelas `D-n` de cada spec. Ele consolida, audita e aponta o que precisa de olhar do CEO. Atualizar quando uma frente fechar decisões ou quando o CEO revogar alguma.

## Resumo

- **Fila total: 586 `D-n` pendentes** em `docs/programa/fila-decisoes-2026-12-10.tsv`. Dono na fila: 213 `ceo`, 206 `ceo+`, 120 `asesor`, 47 `outros`.
- **Registro com classe: 562 linhas.** 400 `decidida` (71 %), 162 ainda abertas: 76 `pendente-asesor`, 41 `pendente-ceo-sem-evidencia`, 26 `pendente-contador`, 19 `pendente-externo`.
- **24 `D-n` da fila sem linha no registro:** M1 (D-1 a D-6), M2 (D-1, D-2, D-4, D-7), M7 (D-1 a D-5, D-8), M43 (D-1, D-3, D-7), M44 (D-1, D-3, D-4, D-6, D-7). **Completadas em 2026-12-14 (RF-125)** — ver § Linhas completadas abaixo.
- **Confiança:** 290 `alta`, 255 `media`, 17 `baixa`. As 17 `baixa` estão na seção "Para o CEO".
- **Marcação `[DECIDIDO-CEO]`:** aplicada parcialmente desde 2026-12-11 nas specs que fecharam `D-n` (ex.: M24 RN-9, M43 D-1, M8 D-1); não é universal — conferir módulo a módulo ao fechar cada `D-n` (atualizado RF-125).
- **Decisões de alto impacto já fechadas:** 82 `decidida` nos temas `dinero-fiscal-dian` (57) e `ley-1581-retencion-auditoria` (25). Na revisão de 2026-12-10, as 25 de Ley 1581 são minimizações (biometria desligada, sem scoring, sem gravação), não prazos de retenção. Os prazos de retenção seguem `pendente-asesor`. Detalhe e erros achados em [revisão CPO](../archive/2026-12/revisao/2026-12-10-cpo.md).
- **Jurídico sem dono humano:** não há asesor jurídico no projeto. As 76 `pendente-asesor` e as 19 `pendente-externo` devem ser resolvidas por pesquisa em fontes oficiais colombianas, com o agente `legal-co`, marcadas `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`.
- **Contabilidade sem dono:** as 26 `pendente-contador` (22 delas em fiscal/DIAN) não têm responsável nomeado. Precisam de uma frente de CFO ou contador (ver "Time" abaixo).

## Linhas completadas na reconciliação RF-125 (2026-12-14)

As 24 linhas da fila de 2026-12-10 que não tinham linha no registro (562 + 24 = 586 = fila) foram restauradas abaixo a partir de `docs/archive/2026-12/programa/fila-decisoes-2026-12-10.tsv`, com dono/tema/gate da fila e o estado que a spec de cada módulo traz em 2026-12-14. Os totais por tema abaixo são o snapshot de 2026-12-10 e não foram recontados.

| Módulo | D-n | Decisão (fila) | Dono(s) na fila | Estado na spec em 2026-12-14 |
| --- | --- | --- | --- | --- |
| M1 | D-1 | Estado canônico de G-TENANT para liberar M1-1 e M1-5 | CEO | `aceita` (CEO, 2026-12-10): `en progreso`; superada por `cumplido` (ADR-036) — `M1-directorio.md:231` |
| M1 | D-2 | Corrigir gate jurídico de coeficiente (G-LEGAL-OPS não cobre coeficientes) | asesor | `pendente asesor`; delegada: coeficiente ligado ao G-LEGAL-ASM — `M1-directorio.md:232` |
| M1 | D-3 | Tolerância de soma de coeficientes e coeficiente zero | asesor | `pendente asesor`; delegada: tolerância parametrizável, padrão 0 (exato); zero rejeitado — `M1-directorio.md:233` |
| M1 | D-4 | Versionamento de coeficiente com vigência entra em E0 ou depois | CEO | `aceita` (CEO, 2026-12-10): vigência por data desde E0 — `M1-directorio.md:234` |
| M1 | D-5 | Nome do produto homônimo "Directorio" frente ao M28 | CEO | `aceita` (delegada, bloco 1): nome novo do M1 = "Unidades y personas" — `M1-directorio.md:235` |
| M1 | D-6 | Quem pode exportar o directorio e com qual auditoria | CEO | `aceita` (CEO, 2026-12-10): `admin_ph` e consejo exportam, com log de auditoria — `M1-directorio.md:236` |
| M2 | D-1 | Estado canônico de G-TENANT (`en progreso` vs `abierto`) | CEO | `aceita` (CEO, 2026-12-10): G-TENANT = `en progreso` — `M2-acceso-roles.md:251` |
| M2 | D-2 | Incluir ou não MFA/2FA no escopo de M2 | CEO+CTO | CEO 2026-12-10: entra no M2; aceita delegada: MFA via `two-factor`, obrigatório (plataforma) / opcional (tenant) — `M2-acceso-roles.md:252` |
| M2 | D-4 | Roles de plataforma: `superadmin`, `platform_operator` ou support/finance/compliance | CEO+CPO | Matriz objetivo provisória (2026-12-10); código `Role` tem `platform_operator`/`support`/`finance`/`compliance`/`sales`, sem `superadmin` — `M2-acceso-roles.md:254` |
| M2 | D-7 | SSO corporativo (SAML/OIDC) para administradoras e consejos: dentro ou fora | CEO | `aceita` (delegada, bloco 1): SSO em duas fatias, OIDC primeiro — `M2-acceso-roles.md:257` |
| M7 | D-1 | Cobrança de depósito/multa de reserva entra em M8? Qual regra? | CEO+CFO | CEO 2026-12-10: entra na cartera como cargo; aceita delegada: tipo de cargo próprio, desligado por padrão — `M7-reservas.md:243` |
| M7 | D-2 | Limite de 2 reservas ativas por unidad, sem fonte legal | CEO | `aceita` (CEO, 2026-12-10): limite parametrizável por copropiedad — `M7-reservas.md:244` |
| M7 | D-3 | Quais zonas exigem aprovação manual (zona sensível) | CEO | `aceita` (CEO, 2026-12-10): aprovação automática em todas; aforo segue no código — `M7-reservas.md:245` |
| M7 | D-4 | Duração máxima de 4 h para BBQ e salón | CEO | `aceita` (CEO, 2026-12-10): duração máxima parametrizável por zona — `M7-reservas.md:246` |
| M7 | D-5 | Reconciliar o "Completo" de `modulo-reservas.md` com o fixture | CEO | `aceita` (CEO, 2026-12-10): `modulo-reservas.md` vira duplicata apontando para a spec técnica — `M7-reservas.md:247` |
| M7 | D-8 | App residente nativa, marketplace e sync com calendários externos | CEO | `aceita` (CEO, 2026-12-10): entram via módulos existentes; o M7 expõe API e eventos — `M7-reservas.md:250` |
| M43 | D-1 | Rota pública singular ou plural; alinhar código e doc | CEO | `[DECIDIDO-CEO 2026-12-10, revogável]`: plural (`vendor-bids`) = código — `M43-portal-proveedor.md:312` |
| M43 | D-3 | Papéis do consejo exigidos na apertura em dupla | CEO+asesor | CEO 2026-12-10: dois papéis distintos (presidente + secretario); delegada mantém a regra, `pendente asesor` — `M43-portal-proveedor.md:314` |
| M43 | D-7 | Login de proveedor e portal autenticado ficam fora do módulo? | CEO | `aceita` (CEO, 2026-12-10): entram no M43; delegada: identidade separada de proveedor — `M43-portal-proveedor.md:318` |
| M44 | D-1 | Fecha obrigação só `admin_ph` ou também consejo com assinatura? | CEO | `aceita` (CEO, 2026-12-10): `admin_ph`; consejo quando a obrigação exige assinatura — `M44-calendario-obligaciones.md:195` |
| M44 | D-3 | Número de dias do lembrete antes do vencimento | asesor | `pendente asesor`; delegada: lista configurável por tipo, padrão de sistema 7 dias antes — `M44-calendario-obligaciones.md:197` |
| M44 | D-4 | Leitura por faixa `from`/`to` e inclusão do papel `director` | CEO | `aceita` (CEO, 2026-12-10): filtro `from`/`to` e papel `director` (implementado, PR #529) — `M44-calendario-obligaciones.md:198` |
| M44 | D-6 | Prazos legais não são calculados automaticamente pelo sistema | asesor | `pendente asesor`; delegada: o sistema só registra a data informada, não calcula prazo legal — `M44-calendario-obligaciones.md:200` |
| M44 | D-7 | Emissão/envio de documentos fiscais fica fora do M44? | CEO+revisor fiscal | Delegada: o M44 acompanha e aciona; a emissão fiscal é do M13 — `M44-calendario-obligaciones.md:201` |

## Por tema

| Tema | Total | decidida | pendente-asesor | pendente-contador | pendente-externo | pendente-ceo-sem-evidencia |
|---|---:|---:|---:|---:|---:|---:|
| producto-alcance-ux | 93 | 82 | 8 | 0 | 0 | 3 |
| dinero-fiscal-dian | 84 | 57 | 0 | 22 | 2 | 3 |
| arquitectura-tecnica | 77 | 61 | 0 | 0 | 6 | 10 |
| ley-1581-retencion-auditoria | 58 | 25 | 29 | 0 | 0 | 4 |
| otro | 52 | 38 | 9 | 0 | 0 | 5 |
| marketplace-comercial | 42 | 26 | 4 | 0 | 2 | 10 |
| legal-asamblea-firma | 39 | 26 | 13 | 0 | 0 | 0 |
| papeis-rbac | 34 | 31 | 0 | 0 | 1 | 2 |
| ia-agentes | 28 | 24 | 1 | 0 | 0 | 3 |
| rh-laboral | 19 | 10 | 5 | 4 | 0 | 0 |
| comunicaciones-notificaciones | 19 | 9 | 6 | 0 | 3 | 1 |
| hardware-iot | 17 | 11 | 1 | 0 | 5 | 0 |

Os totais conferem: 562 linhas, 400 `decidida`, 76/26/19/41 nas classes pendentes.

## Resoluções provisórias de 2026-12-11 [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]

Julio pediu para destravar o que estava parado por questão legal. As 101 linhas pendente-asesor, pendente-contador e pendente-externo foram triadas em `docs/programa/resolucoes-juridicas-destravadas-2026-12-11.md`, com norma, artigo, URL e confiança. Correções ao registro: Decreto 398/2020 não é base de propiedad horizontal (COVID); Ley 2300 horário é o art. 3; Ley 675 art. 35 é o fondo de imprevistos, art. 46 é o 70 %, e art. 59 limita as multas. O que segue aberto: juízo contábil do contador ou CFO, contratos, laboratórios, e M52 D-37 (responsabilidade civil de agente, exige parecer externo).

## Pendentes por módulo (classe `pendente-ceo-sem-evidencia`: precisa de decisão do CEO)

| Módulo | D-n |
|---|---|
| M52 | D-14, D-17, D-21, D-22, D-23 |
| M53 | D-KB-4, D-KB-5, D-10, D-17 |
| M30 | D-7, D-8, D-9 |
| M14 | D-7, D-11 |
| M27 | D-3, D-4 |
| M29 | D-5, D-12 |
| M23 | D-3, D-10 |
| M38 | D-5, D-10 |
| M40 | D-1, D-4 |
| M13, M15, M19, M20, M21, M22, M25, M28, M34, M37, M42, M45, M48, M49, M51, M4, M5 | um `D-n` cada um |

Os `pendente-contador` estão concentrados em M13 (3), M49 (3), M32 (2), M45 (2), M48 (2), M51 (2) e M52 (1). Os `pendente-asesor` estão concentrados em M52, M53, M51, M3 e M31.

## Para o CEO

Itens que pedem decisão humana. Ordenados por impacto. Cada item é uma recomendação, não uma decisão tomada aqui.

1. **Aplicar a regra de recomendação ou não.** Os 41 `pendente-ceo-sem-evidencia` podem seguir a recomendação da spec com a marca `[DECIDIDO-CEO 2026-12-10, revogável]`, como o CEO já determinou. Recomendação do CPO: aplicar, exceto nos itens da lista abaixo, que têm evidência fraca.
2. **Itens de confiança baixa (17) que não devem seguir a regra às cegas:**
   - M4 D-10: dono único do gate G-MOBILE-STORE. Ação externa (contas de loja).
   - M14 D-11: p95 de 800 ms e disponibilidade de 99,5 % sem medição nem staging.
   - M34 D-8: limite de 1 exportação por tenant por hora, sem dado de uso.
   - M29 D-5 e D-12: destino da comissão. Depende de modelo comercial e de resposta jurídica sobre a Ley 675.
   - M45 D-4: titular da conta bancária do fundo.
   - M50 D-M50-1: órgão que aprova o contrato (questão jurídica).
   - M5 D-14: prazo de resposta a direitos do titular (questão jurídica).
   - M22 D-7: restrição do ZIP ao expediente.
   - M53 D-KB-4 e D-KB-5: técnica de anonimização e atraso de 90 dias. Pedem análise do CTO e fonte de risco de reidentificação.
   - M27 D-3: limite por categoria sem fonte de mercado.
   - M38 D-10: iframe do Gmail depende de verificar X-Frame-Options. Enquanto isso, só integração por API.
   - M32 D-5 e M29 D-2 estão `decidida` e são coerentes com outros módulos. Não exigem ação.
3. **Decisões fiscais já fechadas (57) e unidade monetária.** Há contradição P0 na unidade do dinheiro (M14 D-5 contra M8/M9). Ver P0 em [revisão CPO](../archive/2026-12/revisao/2026-12-10-cpo.md) antes de liberar M13, M8 e M9.
4. **Desbalanceamento de dono.** 419 dos 586 itens estão com `ceo` ou `ceo+`. Sugestão: delegar o `ceo` ao dono de tema (CPO para produto e UX, CTO para arquitetura, CISO para segurança e RLS, CFO para fiscal) e manter no CEO só o que é decisão de negócio.
5. **Completar o registro.** Autorizar que o CPO inclua as 24 linhas faltantes (M1, M2, M7, M43, M44) com a recomendação da spec, marcadas como `decidida` (classe `inferida-spec`). **Feito em 2026-12-14 (RF-125)** — ver § Linhas completadas abaixo (estado transcrito da spec de cada módulo, sem reclassificar tema).

## Time: quem falta

Threads ativas verificadas em 2026-12-10 18:32Z: CTO, CMO, CISO, e as frentes F2 (acesso e convivência), F3 (financeiro e cartera), F4 (governo e assembleias), F5 (fornecedores e marketplace), F6 (comunicações e IA), F7 (documentos, dados e compliance), F8 (pessoal e operação).

- **Duplicada:** "Desenvolver governo e assembleias" aparece em duas sessões (F4). O CEO precisa fechar uma das duas para evitar dois PRs no mesmo módulo.
- **Falta CFO ou contador** (26 `pendente-contador`, 22 em DIAN/fiscal, sem dono).
- **Falta jurídico** (76 `pendente-asesor` e 19 `pendente-externo`). Sem asesor no projeto, precisa de uma thread "Liderar jurídico" que rode `legal-co` e registre `[RESOLVIDO-PROVISÓRIO]`.
- **Não é thread, é agente:** QA, arquitetura, segurança RLS, UX shadcn, dados e crítico já existem em `.claude/agents/`. Não precisam de thread própria.
- **Opcional:** COO para operação de portaria e M52 (39 `D-n`, o maior módulo). Hoje cai em F8 e no `ceo`.

## Próximos passos (CPO)

1. Mesclar este registro e atualizar `docs/index.md`.
2. Enviar ao CEO o item 1 a 5 acima, em resumo curto para brainstorm.
3. Pedir ao coordenador a criação das threads de CFO e jurídico e o fechamento da duplicata de F4.
4. Após cada PR de frente, conferir se a marca `[DECIDIDO-CEO]` foi aplicada e atualizar este registro.

## Decisões do CEO de 2026-12-10 (pós-revisão) [DECIDIDO-CEO 2026-12-10, revogável]

1. **Dinheiro** sempre em unidade menor inteira (`bigint`, centavos de COP, `amount_minor`). Reverte M14 D-5 e M13 D-4. M45 e M43 migram de `numeric`. Dono: CFO e frentes.
2. **PII fora do payload do `event_store`:** o evento leva só referência; a PII vai para tabela própria com crypto-shredding por titular. CISO e CTO implementam antes de qualquer dado real.
3. **Purga do `retention.ts`** desligada por feature flag até a revisão jurídica do Julio. O código pode existir. **[Efetivado em #314/#421, 2026-12-14]** nenhum prazo em código: tabela única `retention_policy` por categoria (base legal, prazo, gatilho, ação, legal hold), prazo nulo = não purgar (fail-closed), purga por anonimização/crypto-shredding + evento `purge.executed`, sem DELETE; intake de visitante/staff com dados reais bloqueado por flag dupla (env + switch do conjunto, padrão desligado) até o parecer. Registro: [política única de retenção](../seguranca/retencao-politica-unica.md).
4. **Receita da plataforma** (ads, destaque, comissão) emitida pela GestiaPH, com NIT e conta Wompi próprios, separada da copropiedad por split de pagamento. CFO detalha. A assinatura do contrato Wompi é com o Julio. **[Estreitamento parcial D22/D23, 2026-12-13:** sem retenção/split sobre pagamento/CxP do condomínio; comissão de insumo só como fatura declarada plataforma→fornecedor, declarada ao consejo, e nunca sobre serviço ao residente (ver D22/D23 abaixo). O restante do item segue vigente.**]**
5. **G-TENANT** conta como cumprido depois do P0-1 do SRE (superusuário no `.env.example`). CTO alinha as specs.
6. **Regra da recomendação aplicada** a todos os 41 `pendente-ceo-sem-evidencia`. Em 29 a recomendação é a da spec. Os 12 de confiança baixa foram aprovados pelo CEO com a recomendação do CPO: M4 D-10 (CTO dono técnico, contas de loja em nome do Julio, vira pedido a ele quando necessárias); M14 D-11 (metas provisórias até medir em staging); M34 D-8 (configurável por plano, padrão 1 por hora); M29 D-5 (comissão é receita da GestiaPH, sujeita à Ley 675 — **estreitado por D22/D23, 2026-12-13:** sem retenção/split sobre pagamento/CxP do condomínio, comissão só fatura declarada plataforma→fornecedor, nunca sobre serviço ao residente); M29 D-12 (exigir documento do DB-B); M45 D-4 (conta do fundo da copropiedad, CFO valida); M5 D-14 (JSON e CSV, prazo conforme o jurídico); M22 D-7 (ZIP só do expediente); M53 D-KB-4 (supressão de cauda, CTO confirma); M53 D-KB-5 (90 dias provisório, CISO analisa); M27 D-3 (3 ativos, hipótese de GTM); M38 D-10 (só API). No TSV a classe passa a `decidida-ceo-spec` com a marca. As frentes espelham a marca nas specs ao fechar cada D-n.

## Donos de módulo (nota do CTO, 2026-12-10)

- **M53 Anti-fraude:** frente F7 (documentos, dados e compliance), migração 0077. A avaliação preventiva é feita por agente de IA (`AiRun` do M42 sobre o `LlmProvider` do M19) que só retém e é fail-closed (M53 RN-28, RN-29, D-19, D-20) `[DECIDIDO-CEO 2026-12-10, revogável]`.
- **M36 Aprobaciones y firma:** frente F4 (governo e assembleias). Dona do motor de votação para onde vão os atos retidos (M36 RN-12, D-11), com o evento de retorno `governance.approval.completed.v1`.

## Decisões de produto do blueprint 2026-12 (D1–D25) [DECIDIDO-CEO 2026-12-12; D22–D25 em 2026-12-13]

Namespace distinto dos `D-n` por módulo acima: são as decisões de produto do
[blueprint completo](../desenhos/2026-12/blueprint/README.md), registro detalhado em
[07-decisoes](../desenhos/2026-12/blueprint/07-decisoes.md) (D1–D18 com recomendação,
salvo as decididas abaixo; D22–D25 decididas em 2026-12-13). Vigentes e vinculantes para todo desenho/spec:

- **D6 — WhatsApp:** não usar WhatsApp oficial/BSP; usar a biblioteca não oficial
  **Baileys**, com risco de banimento assumido. Mitigações obrigatórias: número da
  administradora/condomínio (nunca pessoal), opt-in por finalidade (Ley 2300/1581),
  ritmo conservador, sessão monitorada, fallback email/push/SMS e abstração de canal
  no M74. Ver [ADR-010](../architecture/adr/ADR-010-whatsapp-baileys.md).
- **D19 — Check-points:** **QR é o padrão** mais simples; **NFC também vale**; nos dois
  casos a leitura é **só pelo app da plataforma** (offline, PIN sem email). Leitura fora
  do app não conta como prova de ronda. Desenho: [check-points](../desenhos/2026-12/checkpoints/README.md).
- **D20 — Pagamentos no app:** **apenas pagamentos do condomínio** acontecem no app
  (cuota, fundos, taxas e demais valores devidos ao condomínio). **Serviços de
  terceiros nunca** são pagos pelo app (diarista, profissional classe residente,
  fornecedor do residente), sem modo habilitado nem configuração por condomínio: só o
  campo de dados de pagamento do recebedor (Nequi, Daviplata, Bre-B, conta ou QR),
  residente paga por fora, registra comprovante e o recebedor confirma. Supersede a
  parte transacional da D4 (comissão/pagamento protegido do marketplace classe
  residente — monetizar lead fee/assinatura) e qualquer diária pelo app (M72).
  Reabrir exige decisão nova + gate jurídico/financeiro.
- **D21 — SAC canal único:** todos os contatos **residente↔condomínio** e
  **condomínio↔administradora** acontecem pelo app via SAC, com protocolo, histórico
  e SLA. **Todo contato de saída** do condomínio para residentes gera registro no SAC
  sem exceção (aviso, cobrança, comunicado, agente de voz), nascido antes ou junto do
  envio, com autor/canal/conteúdo; M74 é transporte, SAC é o registro. **Toda conversa
  de voz** entra transcrita, com áudio original vinculado e falante identificado.
  Exceções por natureza (emergência, portería, ato jurídico, assembleia) voltam como
  registro. M33 expandido, sem módulo novo.
- **D22 — Comissão de insumo (2026-12-13):** só como **fatura declarada
  plataforma→fornecedor**, declarada ao consejo. **Nunca** retenção, split ou desconto
  sobre pagamento/CxP do condomínio — o condomínio paga o preço da OC integral pela
  sua CxP e o fornecedor paga a comissão do canal pela fatura. **0% sobre contrato
  recorrente.** A faixa de 2–5% segue **"a testar"** (percentual não fixado; D-MKT-1
  segue aberta) e o gate fiscal incide sobre a fatura declarada. Fecha a parte B2B da
  D4. Desenho: [marketplace](../desenhos/2026-12/marketplace/README.md).
- **D23 — Comissão como receita extra (2026-12-13):** **nunca sobre serviço ao
  residente**; só a fatia B2B declarada da D22. Classe residente sem comissão
  transacional — monetização por lead fee/assinatura fora do app, sem pagamento de
  terceiro pelo app (D20). Com D20 e D22, fecha a D4 por inteiro. Desenho:
  [marketplace](../desenhos/2026-12/marketplace/README.md).
- **D24 — Receita extra (2026-12-13):** **100% do líquido** vai ao **Fondo de
  inversión y mejoras**, separado do fundo legal de imprevistos. Divisão/split da
  receita extra só com **ata de assembleia** que a autorize. Desenho:
  [cobrança](../desenhos/2026-12/cobranca/README.md).
- **D25 — Ocupação é módulo novo M79 (2026-12-13):** ocupação e vínculos nascem como
  **módulo novo M79**, sem expandir M1+M18. Fecha o gate G-M79-ENQUADRAMENTO/D-M79-1
  (enquadramento decidido; não declara o módulo pronto). Desenho:
  [ocupação](../desenhos/2026-12/ocupacao/README.md); spec:
  [M79](../specs/modulos/M79-ocupacion-vinculos.md).

## Propostas do pânico aguardando assinatura (#390, registro de 2026-12-16)

Registro pedido pelo Carlos (DEC-2026-12-16-mutirao-342-994-998, item 2). Estado: **proposta**, não decisão aceita. Nenhuma linha abaixo é aceite até a assinatura do papel indicado. O texto de M21 e M52 segue o mesmo estado.

| ID | Tema | Estado | Aguarda assinatura de |
|---|---|---|---|
| D-10 (M21) | Residente pode disparar o pânico? Confirmação obrigatória para staff (M21 RN-06) | proposta | CSO + CTO |
| D-25 (M52) | Acionamento do residente sem confirmação na UI e sem relé/sirene no app (M52 RN-24) | proposta | CEO + CSO + Legal + CPO |
| D-30 (M52) | Origem do pânico: residente pelo app, staff pelo Campo | proposta | CEO + CSO |
| D-32 (M52) | Ordem de atendimento: portaria primeiro, com escalonamento ao supervisor | proposta | CEO + CSO + CPO |

- **Histórico:** a #994 (mesclada em 2026-12-16 13:48:54Z por jcafeitosa) registrou essas quatro linhas como `aceita (Julio, #390)`. A #1006 (mesclada em 2026-12-16 16:05:58Z) removeu a seção inteira do arquivo. Esta seção substitui o registro removido, agora como proposta.
- **Não verificado:** não há no canal nem no issue #390 uma decisão assinada pelo Julio para essas quatro linhas. O comentário do CPO no #390 (2026-12-15 02:43:43Z) diz "pendente de decisão, sem PR".
- **Aceite:** quando um papel assinar, o dono da frente atualiza a linha para `aceita` com a data e o link da assinatura. Parte jurídica (Legal) vai ao asesor, sem decisão de produto aqui.
- **Fora deste registro:** as decisões de RF-190 (#462) que a #994 também registrou (canal por ator e seletor de contexto) foram removidas pela #1006 junto com esta seção. Não foram restauradas aqui: cabem ao CPO confirmar.

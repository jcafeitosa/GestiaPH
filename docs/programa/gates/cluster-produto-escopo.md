# Cluster produto-escopo: dossiê e debate
Escopo deste dossiê: gates de produto e escopo ainda relevantes após a tabela 2026-12-09 de `docs/programa/critico-consolidado.md`. Documentação somente. Debate simulado por papel (CPO, CMO, Crítico); o CEO aparece apenas como decisor marcado e não é simulado. Nenhuma decisão aqui é do CEO. Nada aqui é parecer jurídico.

Gates no cluster: **4** (G-SCOPE, G-COVERAGE, G-OBLIGATIONS-CAL, G-DPA-GEO).

---

## Escopo e gates

| Gate | Dimensão | Estado canônico proposto | Estado na tabela fonte (conflitos) | Dono | Dependência externa |
| --- | --- | --- | --- | --- | --- |
| G-SCOPE | Escopo comercial por capas A/B/C e exclusões | `abierto` (conteúdo ratificado; fechamento formal pendente de CEO) | L38: `cumplido`; L91: `abierto`; L126: `en progreso`; L338: `abierto`; `jornadas-usuario.md` L88 "Acta G-SCOPE Hecho" vs L206 "Abierto"; `decisoes-pendentes-integracoes.md` L33 "Cumplido (doc)"; `debate-cpo.md` L378 checkbox não marcado ("gate sigue abierto") | CPO + CEO | Não (interno), mas capas B e C dependem de G-LEGAL-MSA, G-PAY, G-FISC, G-HW-OEM, G-LEGAL-ASM (Judge) |
| G-COVERAGE | Cobertura competitiva (vendors, capacidades C-###, U e M) | `cumplido doc` (documental). Demos P0 humanas seguem abertas e não entram no estado | L39: `cumplido doc` (Owner CMO + CFO); L117: `cumplido` (Owner CPO + CEO, "26 vendors", "C-001–C-082"). Dois owners e dois números | CMO (evidência de demos) + CPO (matriz) | Não (demos com fornecedores são humanas; sem parecer externo) |
| G-OBLIGATIONS-CAL | Calendário de obrigações M44 | `doc cumplido`; GA bloqueado até E5 e revisão de copy/disclaimer por asesor | L49: `doc cumplido` (Owner Legal + Ops; "Falta: GA jobs E5"). Única linha na tabela; sem conflito de estado, mas o código já expõe a rota (ver Evidência) | Ops (GA) + Legal (texto e disclaimer) | Sim: asesor legal para disclaimer e alcance do calendário sobre obrigações de Lei 675, 1581 e SST |
| G-DPA-GEO | Marcação laboral com geolocalização (geofence/GPS) | `abierto` | L60: `abierto` (único registro). `debate-chro.md` L349 "Aceptado: Legal añade G-DPA-GEO ao consolidado"; `debate-chro-detalle-es-co.md` L349 idem | Legal + CPO | Sim: asesor de proteção de dados (Ley 1581) e política de conjunto assinada |

---

## Evidência verificada

Legenda: **[CÓDIGO]** existe em `apps/`; **[DOC]** só documentação; **não encontrado no repo** quando a busca retornou vazio.

### G-SCOPE
- [DOC] `docs/programa/acta-g-scope-ceo.md`: status ratified, 2026-12-08, veredicto "Cumplido". Cita "U1–U61" e "C-001–C-075" (L39), números já superados por `cobertura-100-concorrentes.md`.
- [DOC] `docs/product/posicionamento-soma-competidores.md`: checklist §3.2 define U1–U62 (L157–218). §4.1 capas A/B/C (L330–345). Capa C (L341) exige G-LEGAL-OPS, que na tabela fonte está `abierto`. L292 cita "U1–U69" e L294 "U1–U32"; U63–U69 não estão definidos nessa tabela.
- [DOC] `docs/programa/judge-avaliacao-decisoes.md` L162–176: "Veredicto G-SCOPE — RATIFICADO" com ressalvas vinculantes: capa A exclui FE viva, wallets em produção, biometria ligada, asamblea com validade legal plena; capa B condicionada a G-LEGAL-MSA e piloto G-PAY; capa C condicionada a G-FISC, G-PAY, G-HW-OEM, G-LEGAL-ASM; "checklist U1–U32 não é promessa única em contrato".
- [DOC] `docs/programa/debates/debate-cpo.md` L372–378: checkbox "Cerrar gate G-SCOPE… gate sigue abierto" sem marcar.
- [DOC] `docs/programa/debates/debate-critic.md` L75 (R1-H2 severidade baixa, "pendiente firma CEO"), L100 ("Pendiente: acta CEO congelando ventas vs onda"), L351 ("Acta CEO G-SCOPE: Opcional"), L421 ("R9–R10 CEO: cerrar G-SCOPE (acta)").
- [DOC] `docs/programa/ceo-orquestracao.md` L94–97: R9 Done (CEO 2026-12-08), R9–R10 "Parcial (Crítico 2026-12-09)"; L142 e L356 "acta G-SCOPE ✅".
- [DOC] `docs/programa/catalogo-modulos.md` L5 "U1–U55"; M1–M40/M39/M31 nos cabeçalhos (L3, L7, L9); duplicatas M3–M11 (L27–L84); exclusões em L194–200 e repetidas em L202–205, com último item diferente.
- [CÓDIGO] `apps/api/src/app.ts` L139–140 (`GET /v1/obligations`), `apps/api/src/modules/council/handlers.ts`, `modules/finance/handlers.ts`, `modules/governance/handlers.ts`, `modules/operations/handlers.ts`, `modules/procurement/handlers.ts`, `payments/wompi-routes.ts`, `wompi/*.ts`. São módulos de domínio com fixtures (`modules/domain/dev-fixtures.ts`) correspondentes a M11, M14, M21, M32, M33, M36 e a PSP. Relevância: mandato CEO diz "código só na Épica E0"; o commit `0fe34ab feat(api): add Wompi payment routes` e `035f1a0`/`b9aa5e3` estão no histórico de `apps/api/src`. Se E0 é apenas fundação, há código fora da épica. Decisão CEO (ver Pendências).
- [CÓDIGO] Nenhuma capa, tier ou feature flag de escopo por capa (A/B/C) encontrada em `apps/api/src` ou `apps/web/src` (busca: `capa`, `tier`, `feature_flag`, `plan_module`). Existe `tier: "L2"` em `dev-fixtures.ts` L104 e L274, que é tier de dado/fixture e não de produto. Resultado: escopo por capa não está implementado no código; é documental.

### G-COVERAGE
- [DOC] `docs/product/cobertura-100-concorrentes.md` L18 e L41: "27 fichas/vendors"; L20 "100 %", "M1–M39 e U1–U69"; L45 título "C-001 → C-091"; L142 linha **C-092** (U69, M32 Parte C); L144 "Numeração C-001–C-092". Conflito interno: título diz C-091, tabela e nota dizem C-092.
- [DOC] `docs/product/cobertura-100-concorrentes.md` L127–132, L142: U63–U69 mapeados a M32, M33, M34, D17/D18. Esses U não aparecem na tabela de `posicionamento-soma-competidores.md` (que vai até U62).
- [DOC] `docs/product/auditoria-recompetencia-2026-12-08.md` §6 (ações doc fechadas: Portea, Kipo, Propi, matriz-demo-profundidade-vendors, plano-acao-gaps-competencia) e §"Continuación lacunas" (wireframes M32 Parte B, battlecards, guia GAP-C08, checklist GAP-C10). Essas lacunas ainda aparecem como pendentes na própria auditoria; "cerradas nesta rodada" não é o mesmo que "lacunas fechadas".
- [DOC] `docs/programa/critico-consolidado.md` L39 ("27 vendors; C-001–C-091"; Falta "Ejecutar demos P0 (humano)") e L117 ("26 vendors CO"; "matriz C-001–C-082"; "moats D15–D18"; Falta "Narrativa gap vs competidor").
- [DOC] `docs/product/posicionamento-soma-competidores.md` L292: "27 vendors", "U1–U69".
- [DOC] Número de checklist U divergente por documento: acta "U1–U61"; `catalogo-modulos.md` L5 "U1–U55"; `ceo-orquestracao.md` L161 "U1–U55"; `posicionamento` L157–218 "U1–U62"; `posicionamento` L292 "U1–U69"; `cobertura` L20 "U1–U69"; `cobertura` L287 "U1–U68 union" e L331 "U1–U68".
- [CÓDIGO] não encontrado no repo: matriz de vendor/capacidade em código; contagens não são verificadas por teste.

### G-OBLIGATIONS-CAL
- [DOC] `docs/product/modulo-calendario-obligaciones-regulatorias.md` (status accepted, `gate: G-OBLIGATIONS-CAL` L7). Fontes de evento: M34, GAP-21, M23, M26, M13, M24, M25. Disclaimer: "No sustituye inspección oficial SST ni revisor fiscal" (L43–45, seção Disclaimers). API marcada como "roadmap".
- [DOC] `docs/programa/catalogo-modulos.md` L80: M44, épica E5 ext., gate G-OBLIGATIONS-CAL.
- [DOC] `docs/programa/critico-consolidado.md` L49: `doc cumplido`; Falta "GA jobs E5"; Owner Legal + Ops.
- [CÓDIGO] **Divergência com o roadmap**: `apps/api/src/app.ts` L31, L84, L139–140 expõe `GET /v1/obligations` com handler `handleListObligations`; `apps/api/src/modules/domain/dev-fixtures.ts` L32 (`ObligationRecord`), L174 (fixtures), L362–363 (`listObligations`) com escopo por copropiedade. Ou seja: a rota existe como dev-fixture, não como job de GA. Confirmado por leitura; não há job de vencimento/recordatorio (M6/M38) no código: não encontrado no repo (busca `recordatorio|reminder|cron|schedule` restrita a obligations não executada; tratar como não verificado).

### G-DPA-GEO
- [DOC] `docs/programa/critico-consolidado.md` L60: `abierto`; "Opt-in colaborador; solo turno activo; default off tenant"; Owner Legal + CPO; GA geofence RH / M39-D.
- [DOC] `docs/programa/debates/debate-chro.md` L329 e L337 ("habeas primero"; "Legal añade G-DPA-GEO ao consolidado; default off em tenant", Aceptado). `debate-chro-detalle-es-co.md` L334 (registrar no merge CEO wave C), L341 (habeas primero; réplica de G-DPA-BIO), L349 (Aceptado).
- [DOC] `docs/programa/debates/debate-chro-m39-asistencia.md` L50: "GO documental M39 condicionado a G-RH-LABORAL, G-RH-TIME-ENGINE, G-DPA-BIO-STAFF, G-HW-OEM, G-DPA-GEO. Código NO-GO gate 4."
- [DOC] `docs/product/modulo-personal-colaboradores.md` L143 (opt-in; solo turno activo; QR de portería preferido no MVP), L272 e L447 ("G-DPA-GEO antes de geofence em produção").
- [DOC] `docs/product/modulo-control-asistencia-ponto-colombia.md` L46, L88 ("App con geocerca → G-DPA-GEO"), L213, L242.
- [DOC] `docs/product/departamento-rh-recursos-humanos.md` L98 ("Alineado Ley 1581 — sem asesoría vinculante"), L120 ("Gate programa propuesto: G-DPA-GEO (default off por tenant)"), L217.
- [CÓDIGO] geofence/GPS: não encontrado no repo (busca `geofenc|geocerca|geolocation|gps` em `apps/api/src` e `apps/web/src`: vazio). Portanto não há código a bloquear, mas também não há controle de default off implementado.

### Histórico e fontes de estado
- [DOC] `docs/programa/equipe-contratada.md`: formato de debate por papel (proposta, crítica, decisão), mínimo 5 rodadas.
- [DOC] `docs/programa/debates/README.md`: formato proposta → crítica → decisão.
- [DOC] `docs/programa/jornadas-usuario.md` L86–93 "Acta G-SCOPE Hecho" e L201–206 "Cierre gate G-SCOPE… Abierto" (conflito dentro do mesmo arquivo).

---

## Debate

Papéis: **CPO** (escopo e jornadas), **CMO** (cobertura competitiva e narrativa), **Crítico** (contrapontos e conformidade de evidência). **CEO**: decisor marcado, não simulado; toda decisão que o exige aparece com a tag `[CEO]`. Decisões que exigem asesor ou contraparte externa aparecem com `[EXTERNO]`.

### Rodada 1: G-SCOPE, estado canônico

**Proposta (CPO):** marcar G-SCOPE como `cumplido`. Razão: acta ratificada pelo Judge, posicionamento §4.1 com capas A/B/C e exclusões, e o R9 já consta como Done.
- Capas A/B/C e exclusões estão escritas (`posicionamento` L330–345, `catálogo` L194–205).
- Judge ratificou (`judge-avaliacao-decisoes.md` L162–176).

**Crítica (Crítico):**
1. C1: O próprio CPO deixou o checkbox de fechamento sem marcar em `debate-cpo.md` L378 ("gate sigue abierto"). Propor `cumplido` contradiz a fonte do próprio papel.
2. C2: `critico-consolidado.md` tem três estados para G-SCOPE na mesma tabela (`cumplido` L38, `abierto` L91 e L338, `en progreso` L126). Não é possível marcar cumplido sem escolher uma linha como canônica.
3. C3: A acta cita "U1–U61" e "C-001–C-075". A cobertura atual é U1–U69 e C-001–C-092. Ratificar uma acta com números desatualizados não fecha o gate.
4. C4: Capa C exige G-LEGAL-OPS, G-FISC, G-PAY, G-HW-OEM, G-LEGAL-ASM, todos ainda abertos na tabela fonte. Vender capa C não é "cumplido".

**Decisão:** `abierto` como estado canônico. O conteúdo de escopo está documentado e ratificado. O gate de fechamento (alinhamento de vendas com a onda e com os gates de capa) não está. `[CEO]` confirmar se a acta substitui a revisão pendente do checkbox em `debate-cpo.md` L378.

### Rodada 2: contagem oficial (vendors, C, U, M)

**Proposta (CMO):** manter 27 vendors (cobertura L18/L41, posicionamento L292) e C-001–C-091 (título cobertura L45), U1–U69 (cobertura L20). Justificativa: é o número mais recente (auditoria 2026-12-08).

**Crítica (Crítico):**
5. C5: A própria tabela da cobertura tem C-092 (L142) e a nota L144 diz C-001–C-092. O título diz C-091. Ou o título está errado ou a tabela tem uma linha a mais.
6. C6: U63–U69 aparecem em `cobertura` (L127–132, L142) mas não existem em `posicionamento` §3.2, que termina em U62 (L218). O "checklist U1–U69 marcável" (posicionamento L292) não tem fonte de definição completa.
7. C7: `critico-consolidado.md` L117 usa "26 vendors" e "C-001–C-082" como estado `cumplido` do mesmo gate G-COVERAGE que L39 declara "27 vendors; C-001–C-091". Dois números para uma mesma linha de evidência.
8. C8: Duas owners diferentes (L39: CMO + CFO; L117: CPO + CEO) para o mesmo gate.

**Decisão:** Número canônico proposto: **27 vendors** (cobertura L18/L41), **C-001–C-092** (tabela; título a corrigir), **U1–U62 definidas + U63–U69 a definir** (não usar U1–U69 como promessa até definição), **M1–M48** no catálogo (com duplicatas M3–M11 a resolver). Correção de texto é trabalho de documentação, não de código. `[CEO]` decidir a matriz oficial para RFP e demos.

### Rodada 3: G-COVERAGE, demos e narrativa

**Proposta (CMO):** marcar G-COVERAGE como `cumplido doc`. Razão: ~27 fichas, runbook P0/P1, matriz de profundidade, plano de ação de gaps. Demos P0 são operação humana, não gate de doc.

**Crítica (Crítico):**
9. C9: `auditoria-recompetencia-2026-12-08.md` §"Continuación lacunas" lista como pendentes: wireframes M32 Parte B (GAP-C04), matriz portal §Comparativo, M39 §Paridad, battlecards (5), plantilla GAP-C12, precios públicos Portea, guía GAP-C08, checklist GAP-C10. "Cerradas nesta rodada" (§6) não cobre essas lacunas.
10. C10: "Narrativa gap vs competidor" aparece como Falta em L117 e não existe como entregável no repo (não encontrado no repo). Sem ela, o gate de vendas não tem a peça que o próprio gate exige.

**Decisão:** `cumplido doc` com ressalva explícita: o estado é documental e não cobre demos P0 (humano) nem as lacunas da continuação da auditoria. Não usar `cumplido` sem qualificador. Ação de CMO: listar as lacunas da continuação como pendentes de G-COVERAGE, com dono e data a definir `[CEO]`.

### Rodada 4: G-OBLIGATIONS-CAL e G-DPA-GEO

**Proposta (CPO):** G-OBLIGATIONS-CAL como `doc cumplido`; GA aguarda E5. G-DPA-GEO como `abierto`, default off por tenant, sem código de geofence até o gate.

**Crítica (Crítico):**
11. C11: `modulo-calendario-obligaciones-regulatorias.md` tem disclaimer "no sustituye inspección oficial SST ni revisor fiscal", mas o texto dos eventos (Ley 675, 1581, SST, DIAN) é conteúdo jurídico. Sem parecer de asesor, o texto não pode ser marcado como cumprido. `[EXTERNO]` asesor legal revisa o alcance e o disclaimer.
12. C12: `apps/api/src/app.ts` L139–140 já expõe `GET /v1/obligations` com fixtures (`dev-fixtures.ts` L174, L362–363). O roadmap diz "API (roadmap)". A rota existe antes do gate de GA e antes do mandato. Isso é código fora de E0 (ver Rodada 5).
13. C13: G-DPA-GEO aparece em `debate-chro-m39-asistencia.md` L50 como condição de GO documental do M39 e em `modulo-personal-colaboradores.md` L272, L447 como gate antes de geofence. Não há teste nem política de conjunto no repo para default off (não encontrado no repo).
14. C14: `debate-chro.md` L337 e `debate-chro-detalle-es-co.md` L349 dizem "Aceptado" para adicionar G-DPA-GEO, mas `critico-consolidado.md` L60 é o único registro e está `abierto`. Não há conflito de estado; há registro único sem evidência de habeas data. `[EXTERNO]` Legal e asesor de proteção de dados antes de qualquer geofence.

**Decisão:** G-OBLIGATIONS-CAL: `doc cumplido`; GA `abierto` até revisão de asesor e E5. G-DPA-GEO: `abierto`; nenhum código de geofence até política de conjunto assinada e checklist legal. `[EXTERNO]` asesor de dados. `[CEO]` confirmar que default off por tenant é regra de produto.

### Rodada 5: código fora de E0 e consistência do mandato

**Proposta (CPO):** o mandato "código só na Épica E0" é o critério para o gate de escopo. Os módulos existentes são fundação (auth, tenant RLS, Wompi, obligations fixture) e podem ser tratados como E0.

**Crítica (Crítico):**
15. C15: `apps/api/src` contém `council/handlers.ts` (DB-D, M14/M32/M36), `finance/handlers.ts`, `operations/handlers.ts` (roteamento a M5/M11/M21/M25/M33), `procurement/handlers.ts`, `governance/handlers.ts`, `payments/wompi-routes.ts` e `wompi/*`. Esses correspondem a módulos de E1–E6 no catálogo. Chamar tudo de "E0" é reclassificar, não cumprir o mandato.
16. C16: Commits `0fe34ab feat(api): add Wompi payment routes and webhook checks`, `035f1a0 feat(api): enforce tenant RLS` e `b9aa5e3 feat(api): validate active coproperty body` estão no histórico de `apps/api/src`. Não sei se foram autorizados como E0; o repo não registra essa autorização em `ceo-orquestracao.md` (leitura: não encontrado no repo).
17. C17: O Judge (L170) diz que Capa A exclui "wallets prod" e "FE viva", mas `apps/api/src/payments/wompi-routes.ts` e `wompi/webhook.ts` existem. Não é violação automática (rotas podem ser sandbox), mas a capa A depende de isso.
18. C18: `apps/web/src/pages/` tem Consejo, Finanzas, Porteria, Reservas, Tareas: páginas de capa B/C, não de E0. Mesmo critério de C15.

**Decisão:** Não é possível afirmar que o mandato foi cumprido ou violado sem decisão. Proposta: E0 é apenas fundação (ADR-001); módulos de domínio, Wompi e páginas são **código fora de E0** e ficam sem GA até gates. `[CEO]` decidir: (a) aceitar como E0 estendida; (b) congelar/isolar como não-GA; (c) remover. Até decisão, marcar como código não liberado.

### Resumo de decisões

| Decisão | Quem | Status |
| --- | --- | --- |
| G-SCOPE canônico `abierto` | Proposta do dossiê | `[CEO]` confirmar fechamento e checkbox de `debate-cpo.md` L378 |
| Matriz oficial de contagem | Proposta do dossiê | `[CEO]` |
| G-COVERAGE `cumplido doc` com ressalva | Proposta do dossiê | `[CEO]` confirmar owner (CMO vs CPO+CEO) |
| G-OBLIGATIONS-CAL `doc cumplido`, GA aberto | Proposta do dossiê | `[EXTERNO]` asesor legal (disclaimer e alcance) |
| G-DPA-GEO `abierto`, default off | Proposta do dossiê | `[EXTERNO]` asesor de dados; `[CEO]` regra de produto |
| Código fora de E0 | Proposta do dossiê | `[CEO]` (ver Pendências) |

---

## Dossiê por gate

### G-SCOPE

- **Critério GO** (resumo da fonte, `critico-consolidado.md` L38/L91 e `judge-avaliacao-decisoes.md` L162–176): capas A/B/C e exclusões definidas; acta CEO; alinhamento de RFP com a onda; capa A exclui FE viva, wallets em produção, biometria ligada e asamblea com validade legal plena; capa B após G-LEGAL-MSA e piloto G-PAY; capa C após G-FISC, G-PAY, G-HW-OEM, G-LEGAL-ASM.
- **Falta para cumprido:**
  - Marcar o checkbox "Cerrar gate G-SCOPE" em `debate-cpo.md` L378, ou registrar por escrito que a acta substitui essa revisão.
  - Unificar as três linhas de estado de `critico-consolidado.md` (L38, L91, L126, L338) e a de `jornadas-usuario.md` (L88 vs L206).
  - Atualizar acta de "U1–U61 / C-001–C-075" para a matriz oficial (Rodada 2).
  - Resolver duplicatas e exclusões em `catalogo-modulos.md` (L194–205).
  - Atualizar `posicionamento` L292/L294 para U1–U62 definidas e U63–U69 a definir.
- **Decisão CEO necessária:** **sim.** Pergunta exata: "Confirma que G-SCOPE fica `abierto` até alinhamento de vendas com a onda e os gates de capa B/C, e que a acta de 2026-12-08 não substitui a revisão de CPO pendente em `debate-cpo.md` L378?"
- **Ação externa:** nenhuma para o escopo em si. Capa B e C dependem de contrato MSA (G-LEGAL-MSA), piloto PSP (G-PAY), FISC, hardware OEM e asamblea (G-LEGAL-ASM); cada um tem seu dono em outro cluster. Quem: CPO aciona os donos.
- **Pronto para desenvolver quando liberado:**
  - Critérios de aceitação testáveis: (a) uma capa (A/B/C) só expõe módulos listados no catálogo para essa capa; (b) exclusões de capa A aparecem como bloqueio explícito (ex.: flag `wallets_prod=false`); (c) lista de U-codes por capa gerada a partir de um único arquivo fonte, sem divergência.
  - Testes que devem existir: teste de contrato que lê o catálogo e falha se U-code ou M-code aparece em uma capa que não o inclui; teste de regressão para duplicatas M3–M11.
  - ADR: **a criar** (ADR de capas comerciais). Não criar agora. ADR-001 (apps/api, E0) existe apenas como referência de épica.
- **Riscos abertos:**
  1. Código de domínio e Wompi já existe em `apps/api/src` fora de E0 (Rodada 5).
  2. Vendas podem vender capa C antes dos gates (Judge L173–175 já alerta).
  3. Números divergentes (27/26, C-091/C-092, U62/U69) chegam a RFP e contrato.

### G-COVERAGE

- **Critério GO** (`critico-consolidado.md` L39): 27 vendors; C-001–C-091; GAP-C08 guía + scrape; GAP-C10 checklist; runbook P0. Estado `cumplido doc`; falta "Ejecutar demos P0 (humano)".
- **Falta para cumprido:**
  - Reconciliar 27/26 vendors e C-091/C-092 (cobertura L45 vs L142–144; `critico-consolidado.md` L117).
  - Definir U63–U69 em `posicionamento` (Rodada 2, C6).
  - Executar demos P0 com registro versionado (`plantilla-registro-demo-vendor.md`, GAP-C12).
  - Fechar lacunas da continuação da auditoria (Rodada 3, C9).
  - Escrever a narrativa "gap vs competidor" (C10).
- **Decisão CEO necessária:** **sim.** Pergunta exata: "Confirma a matriz oficial de contagem (27 vendors; C-001–C-092; U1–U62 + U63–U69 a definir; M1–M48) e qual papel é o owner de G-COVERAGE: CMO (demos) ou CPO + CEO (matriz)?"
- **Ação externa:** demos P0 com fornecedores (humano, CMO). Scrape de ComunidadFeliz e Admina.com.co (GAP-C08) tem risco de termos de uso; `[EXTERNO]` asesor legal antes de scrape. Não emitir parecer.
- **Pronto para desenvolver quando liberado:**
  - Critérios de aceitação: (a) cada C-### tem um U-code e um M-code; (b) contagem de vendors igual em cobertura, posicionamento e critico-consolidado; (c) nenhuma U-code citada sem definição em `posicionamento` §3.2.
  - Testes que devem existir: script de verificação de consistência entre cobertura L142 e o título L45 (sem código de produto; ferramenta de docs apenas, se aprovada).
  - ADR: não necessário.
- **Riscos abertos:**
  1. Números divergentes chegam a RFP e contrato (C5–C8).
  2. Demos P0 não executadas invalidam o "cumplido doc" na prática.
  3. Scrape de competidor sem parecer pode gerar risco de termos de uso.

### G-OBLIGATIONS-CAL

- **Critério GO** (`critico-consolidado.md` L49 e `catalogo-modulos.md` L80): M44 como calendário unificado (M34, GAP-21, M23, M26, M13, M24, M25); owner Legal + Ops; GA jobs E5.
- **Falta para cumprido:**
  - Revisão de asesor legal sobre o texto de obrigações e disclaimers (Rodada 4, C11).
  - Decidir o destino de `GET /v1/obligations` já existente como fixture em `apps/api/src/app.ts` L139–140 (Rodada 5).
  - Implementar jobs de vencimento e recordatorio (M6, M38) apenas em E5 (não encontrado no repo).
  - Confirmar API de roadmap vs contrato real.
- **Decisão CEO necessária:** **sim.** Pergunta exata: "Aprova que `doc cumplido` para G-OBLIGATIONS-CAL represente só o documento, com GA bloqueado até revisão de asesor e até E5, e que a rota fixture `/v1/obligations` atual não seja usada para cliente?"
- **Ação externa:** `[EXTERNO]` asesor legal revisa o alcance do calendário (Ley 675, 1581, SST, DIAN) e o disclaimer. Ops define o recordatorio e o responsável. Não emitir parecer de conformidade.
- **Pronto para desenvolver quando liberado:**
  - Critérios de aceitação: (a) cada obrigação tem `due_date`, `owner_role`, `evidence_document_id`, `status`; (b) listagem `from`/`to` restrita à copropiedade (tenant); (c) cierre exige evidência (M16) e gera evento de auditoria M34.
  - Testes que devem existir: isolamento por copropiedade (uma obrigação de A não aparece para B); transição de status exige evidence_document_id; datas em zona America/Bogota.
  - ADR: **a criar** se a fonte de eventos (M34/M23/M26/M13/M24/M25) exigir modelo de integração. Não criar agora.
- **Riscos abertos:**
  1. Rota fixture em produção sem gate (C12).
  2. Texto jurídico publicado antes de revisão de asesor (C11).
  3. Duplicidade com checklists M34 e SST (GAP-21) se as fontes não forem unificadas.

### G-DPA-GEO

- **Critério GO** (`critico-consolidado.md` L60): opt-in do colaborador; geofence só em turno ativo; default off por tenant; habeas data antes de geofence em produção.
- **Falta para cumprido:**
  - Política de conjunto assinada (`debate-chro-detalle-es-co.md` L341).
  - Checklist legal aprovado por asesor de dados (Ley 1581).
  - Toggle do colaborador e default off por tenant (não encontrado no repo).
  - Alinhar `modulo-control-asistencia-ponto-colombia.md` L88 com `modulo-personal-colaboradores.md` L143 (QR portería preferido no MVP).
- **Decisão CEO necessária:** **sim.** Pergunta exata: "Confirma que geofence/GPS fica fora do MVP e que default off por tenant é regra de produto obrigatória antes de qualquer GA de M39-D?"
- **Ação externa:** `[EXTERNO]` asesor de proteção de dados (Ley 1581) revisa o opt-in e a base legal; Legal (interno) registra. Não emitir parecer.
- **Pronto para desenvolver quando liberado:**
  - Critérios de aceitação: (a) geofence desligado por padrão em todo tenant; (b) colaborador pode desativar; (c) geolocalização só coletada durante turno ativo; (d) registro de consentimento com versão da política.
  - Testes que devem existir: default off por tenant; coleta zero fora do turno; revogação de consentimento interrompe coleta.
  - ADR: **a criar** (modelo de consentimento e localização). Não criar agora.
- **Riscos abertos:**
  1. Código de geofence não existe, mas o M39 `GO documental` (debate-chro-m39 L50) pode levar a implementação antes do gate.
  2. Opt-in com pressão de empregador pode não ser livre; `[EXTERNO]` asesor deve avaliar.
  3. Divergência entre QR (MVP) e geofence (roadmap) em documentos de produto.

---

## Backlog de desenvolvimento preparado

Sem código. Cada item depende do gate indicado e só é liberado após o estado canônico aceito pelo CEO. Épicas conforme `catalogo-modulos.md` L94–118 (E0 fundação; E1–E6 domínio).

| ID | Gate | Entregável (doc ou dev quando liberado) | Dependência | Épica |
| --- | --- | --- | --- | --- |
| PRODESC-1 | G-SCOPE | Arquivo fonte único de capas A/B/C com lista de M-codes e U-codes | Decisão CEO de matriz oficial | E0 (doc) |
| PRODESC-2 | G-SCOPE | Corrigir acta (U1–U61, C-001–C-075) para matriz oficial | PRODESC-1 | E0 (doc) |
| PRODESC-3 | G-SCOPE | Unificar estados de G-SCOPE em `critico-consolidado.md` (L38, L91, L126, L338) | Decisão CEO | E0 (doc) |
| PRODESC-4 | G-SCOPE | Teste de contrato capa × catálogo (sem ser implementado antes da liberação) | PRODESC-1, ADR de capas a criar | E0 |
| PRODESC-5 | G-SCOPE | Remover duplicatas M3–M11 e exclusões repetidas em `catalogo-modulos.md` L194–205 | Nenhuma | E0 (doc) |
| PRODESC-6 | G-COVERAGE | Corrigir título C-091 vs tabela C-092 em `cobertura-100-concorrentes.md` | Decisão CEO de matriz | E0 (doc) |
| PRODESC-7 | G-COVERAGE | Definir U63–U69 em `posicionamento-soma-competidores.md` §3.2 | PRODESC-6 | E0 (doc) |
| PRODESC-8 | G-COVERAGE | Reconciliar 27 vs 26 vendors em `critico-consolidado.md` L39 e L117 | Decisão CEO de matriz | E0 (doc) |
| PRODESC-9 | G-COVERAGE | Executar demos P0 com `plantilla-registro-demo-vendor.md` | Humano (CMO) | E0 (ops) |
| PRODESC-10 | G-COVERAGE | Escrever narrativa "gap vs competidor" | PRODESC-8 | E0 (doc) |
| PRODESC-11 | G-OBLIGATIONS-CAL | Revisão de asesor legal do texto e disclaimers de M44 | `[EXTERNO]` asesor | E5 (pré-GA) |
| PRODESC-12 | G-OBLIGATIONS-CAL | Decidir destino de `GET /v1/obligations` fixture (manter só dev, isolar ou remover) | Decisão CEO | E0 |
| PRODESC-13 | G-OBLIGATIONS-CAL | Critérios de isolamento por copropiedade e evidência para cierre de obligación | PRODESC-11 | E5 |
| PRODESC-14 | G-DPA-GEO | Política de conjunto e checklist legal para geofence | `[EXTERNO]` asesor de dados; Legal interno | E5 ou M39-D |
| PRODESC-15 | G-DPA-GEO | ADR de consentimento e localização (a criar) | PRODESC-14 | E0 |
| PRODESC-16 | G-DPA-GEO | Default off por tenant e toggle do colaborador | PRODESC-14, decisão CEO | E5 ou M39-D |

---

## Pendências para o CEO

1. **Estado canônico de G-SCOPE e fechamento formal.** Confirmar `abierto` até alinhamento de vendas e gates de capa B/C, e se a acta de 2026-12-08 substitui o checkbox pendente em `debate-cpo.md` L378. Escolha entre `cumplido` e `abierto` altera o que vendas pode prometer.
2. **Matriz oficial de contagem.** Escolher 27 vendors, C-001–C-092 (ou C-091), U1–U62 + U63–U69 a definir, M1–M48. Enquanto não houver matriz, RFP, demos e contratos usam números diferentes.
3. **Código fora de E0 em `apps/api/src` e `apps/web/src`.** Decidir se council, finance, operations, procurement, governance, Wompi e a rota `/v1/obligations` são E0 estendida, ficam isolados sem GA, ou são removidos. O mandato diz código só em E0.

Também cabe ao CEO (não bloqueante para os três acima): owner de G-COVERAGE (CMO ou CPO+CEO) e confirmação de que G-DPA-GEO fica fora do MVP com default off por tenant.

Decisões externas (não CEO): asesor legal sobre disclaimer de M44 e alcance de obrigações; asesor de dados sobre opt-in e geofence; scrape de terceiros (GAP-C08) só após parecer.

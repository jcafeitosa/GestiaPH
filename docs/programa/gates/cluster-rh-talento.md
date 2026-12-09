# Cluster RH Talento: dossiê e debate

Escopo: gates G-RH-LABORAL, G-RH-EVAL, G-RH-PAYROLL-EXPORT, G-RH-TIME-ENGINE.
Status deste documento: dossiê de documentação. Nenhum gate está fechado. Nenhum parecer jurídico é emitido aqui. Os debates são simulados por papel e não são decisão do CEO. Data de referência: 2026-12-09.

Fora de escopo, mas dependência direta: G-DPA-GEO (`abierto`), G-DPA-BIO-STAFF (`en progreso`) e G-HW-OEM. Pertencem a outros clusters (ClusterJuridicoPrivacidade e ClusterHardwareMovel).

## Escopo e gates

| Gate | Dimensão | Estado canônico proposto | Estado na tabela fonte (conflitos) | Dono | Dependência externa |
| --- | --- | --- | --- | --- | --- |
| G-RH-LABORAL | Copy UI e exportes do módulo RH (sem prometer nómina/PILA sustituta) | `abierto` | `abierto` em `critico-consolidado.md:57` (tabela 2026-12-09) e `:119` (bloco «Hallazgos alta», mesma gate, critério mais curto). Sem conflito de estado; linha duplicada. Critério divergente em ADR-007 (ver Dossiê). | Legal + CPO | Asesor laboral CO (revisão de copy) |
| G-RH-EVAL | Copy comercial de «evaluación de desempeño» (P3) | `abierto` | `abierto` em `:58`. Sem conflito. Critério pede «P3 documentado», que é doc, não implementação. | CPO + Legal (proposta: + CMO para copy) | Asesor laboral CO (só se houver copy público) |
| G-RH-PAYROLL-EXPORT | Export de novedades para nómina externa; integração partner | `abierto` | `abierto` em `:59`. Conflito de fase: `GA P4 integração` (`:59`) vs CSV em P2 (`export-novedades-pila-nomina-colombia.md:87`) e conector Buk em P4 (`:89`). Proposta: separar em G-RH-PAYROLL-EXPORT (CSV v1, P2) e um item de integração (P4) fora deste gate. | CFO + Legal + CPO | Asesor laboral/contable CO; partner de nómina (não definido) |
| G-RH-TIME-ENGINE | Motor de tiempo laboral M39 (recargos, jornada) | `abierto` | `en progreso` em `:61`. Conflito: a tabela diz `en progreso`, mas ADR-007 está `proposed` (`ADR-007...md`, cabeçalho) e as disclaimers têm T1–T3 todos ⬜ (`disclaimers-m39-asistencia-laboral-ui.md`). Nenhum critério GO cumprido. Proposta: `abierto` até T1 concluído; `en progreso` só para trabalho documental. Changelog (`critico-consolidado.md:269`) registra «→ en progreso doc». | Legal + CHRO + CPO | Asesor laboral CO: aprovar pack `co-labor-2026-01` (T1) |

Nota de conflito estrutural: a tabela 2026-12-08 (`critico-consolidado.md:9–19`) tem só cabeçalho, sem linhas. A tabela 2026-12-08 populada (`:323–342`) não contém nenhum G-RH-*. Os G-RH-* existem só na tabela 2026-12-09 (`:57–62`), no bloco «Hallazgos alta» (`:119`) e no changelog (`:263`, `:267`, `:269`). O CEO deve confirmar qual tabela é a autoritativa (ver Pendências).

## Evidência verificada

Código (`apps/`, `packages/`), verificado por grep e leitura:
- Roles: `apps/api/src/auth/roles.ts:5–17` define `platform_operator`, `director`, `admin_ph`, `accountant`, `presidente_consejo`, `consejero`, `tesorero_consejo`, `secretario_consejo`, `revisor_fiscal`, `porteria`, `staff`, `residente`, `copropietario`. Não há `hr_coordinator` (citado em `debate-chro.md`). Não encontrado no repo: role de RH.
- Tarefas (única entidade de trabalho): `apps/api/src/modules/domain/dev-fixtures.ts:70` (`type WorkTask`), `:235` (fixtures), `:448` (`listWorkTasks`), `:452` (`updateWorkTaskStatus`). Dados em memória.
- Handlers: `apps/api/src/modules/operations/handlers.ts:216` (`handleListWorkTasks`, roles ADMIN_PH, STAFF, PORTERIA), `:230` (`handlePatchWorkTask`, roles ADMIN_PH, STAFF). Status `todo|in_progress|in_review|done|blocked` (~`:250`).
- Rotas: `apps/api/src/app.ts:91–92` (`GET /v1/workforce/tasks`, `PATCH /v1/workforce/tasks/:id`), wiring `:162–166`.
- Contrato: `packages/contracts/src/workforce.ts` (`workTaskSchema`, `workTasksListSchema`).
- Web: `apps/web/src/pages/AdminTareasPage.tsx:7`; rota `/admin/tareas` em `apps/web/src/App.tsx:70`; copy `apps/web/src/locales/es-CO.ts:86–87` («Tablero de tareas (M11)»).
- Auditoria de tarefas: não encontrado no repo (`TaskActivity`, `audit` em `apps/api/src/modules/operations` e `domain`).
- Não encontrado no repo: StaffMember, StaffShift, TimeEntry, PerformanceReview, PayrollExportBatch, LeaveRequest, OvertimePreApproval, consent_geo / geofence, clock-in, endpoint de nómina/PILA, RH em `apps/marketing/src`. Nenhum código de gate RH existe. Os únicos itens de RH no código são tarefas (M11) e roles de portería/staff.

Documentação (só doc, sem código):
- Gates e criterios: `docs/programa/critico-consolidado.md:57–62` (2026-12-09), `:119`, `:263`, `:267`, `:269`.
- ADR-007 (`status: proposed`): pack `co-labor-2026-01`, `weeklyOrdinaryMinutes: Record<number, number>` (granularidade anual), recargo dominical 75%, noturno 21:00–06:00, HE 25/75, combinado 110%. Gates do ADR em ~`:112–116`.
- Disclaimers M39 (`disclaimers-m39-asistencia-laboral-ui.md`): checklist T1–T3 ⬜; janela noturna 21:00–06:00 (~`:138` do módulo M39).
- Export: `docs/product/export-novedades-pila-nomina-colombia.md:44` (Buk P3 partner), `:85–89` (fases P2 CSV + log M34, P4 conector Buk). Template `docs/product/templates/export-novedades-nomina-gestiaph-v1.csv`: só cabeçalho (`employee_document,period,period_start,period_end,novelty_code,quantity,unit,employee_id,cost_center,notes`), sem linhas de exemplo nem catálogo `novelty_code` publicado.
- Personal: `docs/product/modulo-personal-colaboradores.md:30–31` (P3 KPIs/evaluação; P4 integração nómina), `:250–252` (fases; bloco P4 duplicado). Matriz P-ADM/P-COP/P-CAM em `departamento-rh-recursos-humanos.md`.
- Duplicações de doc: `modulo-personal-colaboradores.md` tem linhas de fase, riscos e modelo repetidos (`:245–252`, `:271–279`, tabela de tipos `:40–53`); `departamento-rh-recursos-humanos.md` tem linhas duplicadas em matriz e KPI.
- Lei (fonte primária, Senado, texto da Ley 2466 de 2025, `http://secretariasenado.gov.co/senado/basedoc/ley_2466_2025.html`): art. 160 define diurno 6:00–19:00 e noturno 19:00–6:00 (vigência 6 meses após sanção de 25/06/2025, i.e. ~25/12/2025 — cálculo [INFERENCIA], a confirmar); art. 161 jornada máxima 42 h/semana; parágrafo transitório sobre o recargo de descanso obligatorio: 80% desde 01/07/2025, 90% desde 01/07/2026, plena aplicação (100%) desde 01/07/2027. Verificação jurídica: asesor externo. Confronto: ADR-007 usa noturno 21:00 e dominical 75%, valores pré-reforma.
- Consistência de fonte secundária: Flow (blog, 2026-12-04) e Gerencie concordam com os números acima, mas não são fontes oficiais; usar só como indício.
- Não verificado no texto oficial: HE 25%/75% e soma de recargos (noturno + dominical = 125%). Marcar para asesor.

## Debate

Formato: simulado por papel (CHRO, Legal, CPO, CFO, Crítico). Cada rodada: Proposta → Crítica → Decisão. Objeções do Crítico numeradas O1–O12 (mínimo 10). Decisões marcadas [CEO] ou [EXTERNO] quando dependem de CEO ou de asesor/parceiro. O debate complementa, não repete, `debate-chro.md` (6 rodadas) e `debate-chro-m39-asistencia.md`.

### Rodada 1: escopo e copy de G-RH-LABORAL

Proposta:
- CHRO: GestiaPH registra jornada, turnos e novedades como apoio operacional. Não liquida nómina, não emite PILA e não substitui sistema de nómina.
- CPO: copy de UI proíbe «liquidamos nómina», «PILA automática», «cumplimiento garantizado». Textos em es-CO.
- Legal: revisão obrigatória de copy por asesor antes de GA. Lista de termos proibidos vem de ADR-007 (`:115`): «liquidamos nómina».

Crítica (Crítico):
- O1. G-RH-LABORAL tem dois critérios diferentes: `:57` («sin prometer nómina/PILA sustituta») e ADR-007 (`:115`, «No «liquidamos nómina» copy»). O primeiro é mais amplo; o segundo é um exemplo, não uma definição. Sem critério único, o gate não é testável.
- O2. «Sin prometer» é subjetivo. Precisa lista fechada de termos e de telas, ou não há como provar cumprimento.
- O3. A gate não cobre exportes (novedades CSV). `:57` cita «exportes», mas não há critério de conteúdo do CSV além do header.

Decisão:
- CHRO: aceita O1–O3. Propõe critério único: lista fechada de termos proibidos (es-CO) e revisão de todas as telas e exportes de RH. [EXTERNO] asesor revisa a lista.
- Legal: a lista de termos não é parecer. Asesor laboral CO valida. [EXTERNO]
- CPO: aceita. Termos proibidos entram no backlog como teste de copy.

### Rodada 2: motor de tempo e pack CST/Ley 2101 (G-RH-TIME-ENGINE)

Proposta:
- CHRO: ADR-007 define motor de recargos e jornada. Serve para mostrar horas, não para liquidar.
- CFO: parâmetros monetários precisam ser auditáveis (versão, data de vigência, fonte).
- Legal: pack `co-labor-2026-01` só entra em produto com aprovação de asesor (T1). Enquanto isso, UI só mostra «referencial».

Crítica (Crítico):
- O4. ADR-007 usa `weeklyOrdinaryMinutes: Record<number, number>` (ano → teto). A Ley 2101 muda o teto de 44 h para 42 h em 15/07/2026 (mid-year). Um mapa por ano não representa a mudança. Precisa de vigência por data (`effectiveFrom`).
- O5. Os valores de ADR-007 estão pré-reforma: noturno 21:00–06:00 (fonte: 19:00–06:00) e dominical 75% (fonte: 90% desde 01/07/2026). Pack com ID `co-labor-2026-01` contém números que a fonte primária não sustenta. O gate não pode ser marcado como cumprido.
- O6. Soma de recargos (noturno + dominical = 125%, ADR-007 mostra 110%) não está no texto oficial verificado. Ambos os números precisam de confirmação do asesor.
- O7. Estado `en progreso` (`:61`) contradiz ADR `proposed` e T1–T3 ⬜. Estado em tabela sem evidência de progresso é risco de comunicação.

Decisão:
- CHRO: aceita O4–O7. Retira o pack ADR-007 atual como base de produto. Vigência por data passa a ser requisito. Estado proposto: `abierto`. [CEO] confirmar.
- Legal: aceita. Números de recargo ficam como `[INFERENCIA]` até parecer externo. Nenhuma data legal ou número é publicado como fato na UI. [EXTERNO]
- CFO: aceita que o pack não serve para liquidação. Qualquer valor monetário na UI fica marcado «referencial».

### Rodada 3: export de novedades e nómina partner (G-RH-PAYROLL-EXPORT)

Proposta:
- CFO: CSV v1 de novedades (P2) com log de exportação. Sem «nómina certificada». Integração com partner (conector Buk, P4) é outro item.
- CHRO: export é insumo para o sistema de nómina do cliente. Layout fixo, sem cálculo de valores.
- CPO: o gate precisa separar CSV (P2) da integração (P4) para não bloquear o CSV por causa do partner.

Crítica (Crítico):
- O8. `:59` põe «GA P4 integração» no gate do CSV. Isso adia o CSV por dependência de parceiro não definido. Fonte: `export-novedades...md:87` (P2 CSV) e `:89` (P4 Buk).
- O9. O template CSV tem só cabeçalho. Não há catálogo `novelty_code` nem linhas de exemplo. Sem catálogo, o critério «plantilla CSV publicada» não é testável.
- O10. Não encontrado no repo: PayrollExportBatch, endpoint de export, log de exportação. O CSV é só doc.

Decisão:
- CFO: aceita separação em dois itens. CSV v1 (P2) fica em G-RH-PAYROLL-EXPORT. Integração (P4) vira gate próprio. [CEO] aprovar a separação.
- CHRO: catálogo `novelty_code` é entregável antes de código. Fica no backlog.
- CPO: nenhum item de export é vendido como «nómina certificada». [CEO] confirmar que feature flag fica off até existir partner definido (decisão já registrada em `debate-chro.md` R5).

### Rodada 4: evaluación de desempeño (G-RH-EVAL)

Proposta:
- CPO: evaluación entra só em P3 (`modulo-personal...md:30`). Copy comercial de «evaluación» só após P3 documentado.
- CHRO: evaluación é de colaboradores de administradora. Proveedores (vendors) usam scorecard, não evaluación de personal (`debate-chro-detalle-es-co.md` R4).
- Legal: evaluación toca dados sensíveis se incluir informação de saúde ou sindical. Copy e formulários precisam de checagem.

Crítica (Crítico):
- O11. Critério «P3 documentado» é de documentação. Não há implementação (não encontrado no repo: PerformanceReview). Um gate fechado por doc gera expectativa de produto que não existe. Critério deve incluir implementação e revisão legal de campos.
- O12. `modulo-personal-colaboradores.md` duplica blocos de P3 e P4 (`:250–252`, `:271–279`). Não é possível dizer qual é canônico sem limpeza. Risco de contradição de fase.

Decisão:
- CPO: aceita O11 e O12. Critério GO passa a exigir: (a) campos de rúbrica revisados por Legal; (b) implementação testada em P3; (c) copy só após (a) e (b). Limpar duplicações em doc é tarefa de doc, não de código.
- Legal: [EXTERNO] asesor revisa campos de rúbrica. Não decide sozinho.
- CHRO: vendor scorecard fica fora de G-RH-EVAL. Separar no backlog.

### Rodada 5: consolidação e veredicto do Crítico

Proposta:
- CHRO: ordem de desbloqueio: G-RH-TIME-ENGINE (T1, asesor) → G-RH-LABORAL (lista de copy) → G-RH-PAYROLL-EXPORT CSV (catálogo) → G-RH-EVAL (P3). Nenhum GA de E1–E6 depende deste cluster hoje.
- CFO: G-RH-PAYROLL-EXPORT não sai antes de G-RH-TIME-ENGINE, pois novedades dependem de recargos.
- CPO: copy RH não entra em landing enquanto G-RH-LABORAL estiver `abierto`.

Crítica (Crítico):
- Pela política do CEO (`critico-consolidado.md`, Mandato CEO), código só em E0. Todo item de RH é doc ou backlog preparado.
- Veredicto: **reduzir escopo**. Só documentação e backlog. Nenhum GA RH. Se o CEO quiser motor de tempo antes de T1, deve ser decisão explícita de risco aceito, não default.

Decisão:
- Todos os papéis aceitam ordem de desbloqueio e veredicto.
- [CEO] aprovar ordem e confirmar estados canônicos (Pendências 1–4).
- [EXTERNO] asesor laboral CO: T1 (pack), revisão de copy e confirmação de dados da Ley 2466 (ver Dossiê).

## Dossiê por gate

### G-RH-LABORAL

- Critério GO (copiado de `critico-consolidado.md:57`): «Copy UI y exportes sin prometer nómina/PILA sustituta». Complemento de ADR-007 (`:115`): «No «liquidamos nómina» copy».
- Falta para cumprido:
  1. Lista fechada de termos proibidos em es-CO (uma fonte única, não duas).
  2. Inventário de telas e exportes de RH com texto revisado.
  3. Revisão de Legal sobre a lista e sobre o inventário.
  4. Remover linha duplicada de `:119` ou fundir com `:57`.
- Decisão CEO necessária: sim. Pergunta exata: «Aprova que G-RH-LABORAL use a lista fechada de termos (Rodada 1) como critério GO, e que a linha duplicada em `critico-consolidado.md:119` seja removida?»
- Ação externa: asesor laboral CO revisa a lista e o inventário. Responsável: Legal (ClusterJuridicoPrivacidade). Contrato: [EXTERNO] (não definido no repo).
- Pronto para desenvolver quando liberado:
  - Critérios de aceitação: (a) nenhum termo da lista aparece em UI RH, exportes ou marketing; (b) disclaimer «referencial» presente em toda tela de jornada; (c) export não inclui campos de cálculo monetário.
  - Testes: teste de copy (grep de termos proibidos sobre build de web e marketing); teste de export (colunas = header do template).
  - ADR: nenhum novo. Usar ADR-007 (proposed) quando T1 estiver fechado.
- Riscos abertos:
  1. Copy de RH pode vazar para landing antes do gate (tabela `:119` mostra «Hallazgos alta», prioridade alta).
  2. Lista de termos pode ser incompleta sem revisão de asesor.
  3. Duplicação de critério (`:57` vs `:115`) pode gerar dois veredictos diferentes.

### G-RH-EVAL

- Critério GO (copiado de `critico-consolidado.md:58`): «Sin copy comercial «evaluación» hasta P3 documentado». Proposta de complemento (Rodada 4): rúbrica revisada por Legal e P3 implementado e testado.
- Falta para cumprido:
  1. Definição de P3 em documento único (remover duplicações em `modulo-personal-colaboradores.md`).
  2. Revisão de Legal dos campos de rúbrica.
  3. Implementação de P3 (não encontrado no repo).
  4. Decisão sobre separar scorecard de vendors.
- Decisão CEO necessária: sim. Pergunta exata: «Aprova ampliar o critério de G-RH-EVAL para exigir implementação e revisão legal de campos, e não apenas documentação de P3?»
- Ação externa: asesor revisa campos de rúbrica (se houver dados sensíveis). Responsável: Legal + CPO. Contrato: [EXTERNO].
- Pronto para desenvolver quando liberado:
  - Critérios de aceitação: (a) rúbrica tem versão e data; (b) campos sensíveis bloqueados por padrão; (c) nenhuma tela de copy menciona evaluación antes de P3 cumprido.
  - Testes: teste de permissão (só ADMIN_PH/director acessa evaluación); teste de copy (grep de «evaluación» em landing).
  - ADR: não existe. Criar só quando CEO liberar P3.
- Riscos abertos:
  1. Copy comercial pode citar evaluación antes do gate.
  2. Campos de rúbrica podem incluir dado sensível sem revisão.
  3. Duplicação em doc pode gerar fase errada.

### G-RH-PAYROLL-EXPORT

- Critério GO (copiado de `critico-consolidado.md:59`): «Integración/off hasta partner CO; export no «nómina certificada»». Proposta de separação: CSV v1 (P2) e integração (P4).
- Falta para cumprido:
  1. Catálogo `novelty_code` publicado (não encontrado no repo; template só tem header).
  2. Log de exportação definido (M34; não encontrado no repo).
  3. Separação de gate CSV vs integração.
  4. Confirmação de feature flag off até partner.
- Decisão CEO necessária: sim. Pergunta exata: «Aprova separar G-RH-PAYROLL-EXPORT em CSV v1 (P2) e integração partner (P4), mantendo a feature flag off até existir partner CO definido?»
- Ação externa: CFO (interno) valida que o CSV não é rotulado «nómina certificada». Asesor contable/laboral CO valida o catálogo de novedades. Partner de nómina: não definido. [EXTERNO]
- Pronto para desenvolver quando liberado:
  - Critérios de aceitação: (a) CSV tem exatamente as colunas do template; (b) `period_start` ≤ `period_end`; (c) `novelty_code` está no catálogo publicado; (d) nenhum valor monetário calculado no CSV; (e) log registra usuário, data e hash do arquivo.
  - Testes: teste de schema do CSV (contra o template); teste de rejeição de `novelty_code` fora do catálogo; teste de flag off por padrão.
  - ADR: nenhum novo.
- Riscos abertos:
  1. Export usado como nómina certificada por cliente.
  2. Catálogo de novedades não validado por asesor.
  3. Dependência de partner não definido bloqueia o CSV se não houver separação.

### G-RH-TIME-ENGINE

- Critério GO (copiado de `critico-consolidado.md:61`): «Pack CST + Ley 2101 aprobado Legal; disclaimers «referencial»; sin liquidación PILA». Complemento ADR-007 (`:114`): «Legal approves default pack + UI disclaimers».
- Falta para cumprido:
  1. T1: asesor aprova pack. Hoje ⬜ (`disclaimers-m39...md`).
  2. T2 e T3 ⬜.
  3. Corrigir pack: vigência por data (`effectiveFrom`); noturno 19:00–06:00; dominical 80%/90%/100% por data; HE e soma de recargos confirmados.
  4. ADR-007 de `proposed` para `accepted` (decisão CEO ou CTO; não criar ADR novo agora).
- Decisão CEO necessária: sim. Pergunta exata: «Confirma que G-RH-TIME-ENGINE está `abierto` (não `en progreso`) até T1 ser concluído, e autoriza o asesor externo a validar o pack `co-labor-2026-01` com as correções da Rodada 2?»
- Ação externa: asesor laboral CO aprova T1 e confirma parâmetros da Ley 2466 e Ley 2101. Responsável: Legal. Contrato: [EXTERNO] (não definido).
- Pronto para desenvolver quando liberado:
  - Critérios de aceitação: (a) cálculo de recargo usa a data da marcação e a tabela vigente naquela data; (b) noturno 19:00–06:00; (c) dominical/festivo segue o cronograma 80/90/100; (d) UI mostra «referencial» em todo valor; (e) nenhum campo de PILA.
  - Testes: testes de vigência por data (antes e depois de 15/07/2026 e 01/07/2027, nas fronteiras); testes de recargo noturno nas fronteiras 18:59, 19:00, 05:59, 06:00; teste de disclaimer presente.
  - ADR: ADR-007 existe (`proposed`). Aceitar após T1. Não criar novo.
- Riscos abertos:
  1. Pack com números pré-reforma entrar em produto.
  2. Vigência mal implementada (granularidade anual) gerar cálculo errado no meio do ano.
  3. Estado `en progreso` na tabela levar a leitura de progresso que não existe.

## Backlog de desenvolvimento preparado

Sem código. Épica indicada como proposta: o catálogo de épicas usa números em conflito entre documentos (ex.: G-LEGAL-ASM aparece como `GA E5` em `critico-consolidado.md:84` e M10 em E6 no mapa de módulos). Épica final: decisão CEO (Pendência 5).

- RH-1 | G-RH-LABORAL | Lista fechada de termos proibidos (es-CO) | dependência: asesor (Legal) | épica: a definir.
- RH-2 | G-RH-LABORAL | Inventário de telas e exportes RH com copy revisado | dependência: RH-1 | épica: a definir.
- RH-3 | G-RH-LABORAL | Teste automatizado de copy proibido (build web e marketing) | dependência: RH-1 | épica: a definir (só após liberação).
- RH-4 | G-RH-TIME-ENGINE | Correção do pack: vigência por data, noturno 19:00–06:00, dominical 80/90/100 | dependência: T1 | épica: a definir.
- RH-5 | G-RH-TIME-ENGINE | Testes de fronteira de vigência (15/07/2026, 01/07/2027, 19:00, 06:00) | dependência: RH-4 | épica: a definir.
- RH-6 | G-RH-TIME-ENGINE | Disclaimer «referencial» em toda tela e valor de jornada | dependência: RH-4 | épica: a definir.
- RH-7 | G-RH-PAYROLL-EXPORT | Catálogo `novelty_code` publicado | dependência: CFO + asesor | épica: a definir (post-E4, P2).
- RH-8 | G-RH-PAYROLL-EXPORT | Schema CSV v1 contra template (colunas e tipos) | dependência: RH-7 | épica: a definir.
- RH-9 | G-RH-PAYROLL-EXPORT | Log de exportação (usuário, data, hash) | dependência: RH-8 | épica: M34 (existente em doc; não encontrado no repo).
- RH-10 | G-RH-PAYROLL-EXPORT | Feature flag off por padrão para integração partner | dependência: Pendência 2 | épica: P4.
- RH-11 | G-RH-EVAL | Rúbrica de evaluación com versão e campos revisados | dependência: asesor | épica: P3.
- RH-12 | G-RH-EVAL | Permissão de acesso a evaluación (ADMIN_PH e director) | dependência: RH-11 | épica: P3.
- RH-13 | G-RH-EVAL | Separação de scorecard de vendors | dependência: decisão CHRO | épica: a definir.
- RH-14 | Doc | Limpeza de duplicações em `modulo-personal-colaboradores.md` e `departamento-rh-recursos-humanos.md` | dependência: nenhuma | épica: doc (não é código).

## Pendências para o CEO

1. Estado canônico de G-RH-TIME-ENGINE: `abierto` (proposto) vs `en progreso` (tabela atual). Responder antes de qualquer GA M39.
2. Feature flag de G-RH-PAYROLL-EXPORT: off até partner CO definido? Separar CSV (P2) de integração (P4)?
3. Asesor laboral CO: contratar para T1 (pack ADR-007 com correções) e revisão de copy (G-RH-LABORAL). Contrato e prazo: [EXTERNO], não definidos no repo.
4. Tabela autoritativa para G-RH-*: 2026-12-09 (`:57–62`) ou 2026-12-08 (`:323–342`, sem G-RH). Remover linha duplicada de G-RH-LABORAL (`:119`).
5. Numeração de épicas: E5 aparece como asambleas (G-LEGAL-ASM `:84`) e como Ola A de RH (`debate-chro.md` R6). Definir épica de cada gate RH.

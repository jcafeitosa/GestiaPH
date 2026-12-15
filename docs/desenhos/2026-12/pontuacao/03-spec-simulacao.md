# GestiaPH — Pontuação de colaboradores: spec executável + simulação 90 dias

> **AUDITORIA-C (2026-12-12):** DIVERGÊNCIA NÃO RESOLVIDA de teto/faixas da pontuação: anexo 02/relatório/faltas/autonomia usam teto 1050/piso 0 (Excelente ≥1020); spec 03/backlog usam techo 1200/piso 400 (Destacado ≥1050, simulação 1177/1024/965). Não implementar faixas até decisão canônica registrada — ver achado C-05 da auditoria frente C.


**Assinatura:** Architect C + Database C + Design Patterns C, sob a Lume (centro).
**Data:** 2026-12-12. **Regras vigentes:** policy nova `TO gestiaph_app` (regra C),
seed es-CO, fila de migrations um turno por vez sem slot prometido, D6 WhatsApp
via Baileys (sem oficial, com fallback), D19 QR/NFC lidos pelo app da plataforma.
**Números crus:** 0 módulo novo · 1 módulo dono (M52) · 6 tabelas novas ·
11 contratos Zod · 18 rotas · 7 contextos · 4 épicos · ~11 sem-equipe ·
simulação 3 perfis × 13 semanas a partir de 1000.

---

## 1. Resposta direta ao Julio: módulo novo ou adicionar a existente?

**Adicionar a existente. Sem módulo novo, sem M79.** A pontuação é uma
**extensão do M52 — Equipo operativo y administrativo del conjunto**
(workforce/pessoal), fatia M52-5 (avaliação) ampliada de ciclo periódico para
**ledger contínuo de pontos que alimenta o ciclo**. Quem consome/produz evento
continua dono do seu fato (M21 check-points, M11 OT, M5 PQRS, M39 assistência,
M24 fornecedor, M76 SG-SST); o M52 é dono do saldo, da regra, da apelação e da
ação humana.

### 1.1 O que já existe (verificado no clone `GestiaPH`, 2026-12-12)

| Evidência | Estado |
|---|---|
| Spec `docs/specs/modulos/M52-equipo-operativo.md` | Avaliação de desempenho já é escopo do M52: ciclo, rubrica, fluxo supervisor → admin PH (§1); RN-6 vendor **não** recebe avaliação individual (é `VendorScorecard` M24); RN-7 supervisor propõe, admin fecha, ninguém fecha a própria, conselho/residente não veem individual |
| Tabelas planejadas na spec M52 | `review_cycles`, `review_rubrics`, `performance_reviews` (`score`, `draft/proposed/closed`) e rota `POST /v1/workforce/reviews` — **planejado, não implementado**; fatia M52-5 depende de Q-5/D-7 e do gate **G-RH-EVAL** (aberto: sem copy comercial de "evaluación" até documento aprovado) |
| Código workforce na main | `apps/api/src/modules/workforce/` (handlers, service, catalog, catalog-backfill, testes de contrato/isolamento), seed `apps/api/src/db/seed/modules/workforce.ts`; migration `0101_m52_staff_core` |
| Schema (`apps/api/src/db/schema.ts`) | `staff_teams` (operativo/administrativo_conjunto), `staff_role_catalog`, `staff_members` (check hoje só `employment='direct'`), `staff_assignments` (com `supervisor_staff_id`, FKs compostas tenant), `staff_change_log` append-only. Policy via helper `copropertyIsolation` — ainda emite `TO public`, varredura #634; policy nova nasce regra C |
| M39 Assistência | Spec-only; #514 na fila (0106). É produtor de evento (tardanza/ausência), não dono de avaliação |
| Catálogo | 74 módulos (M1–M75 sem M41) na auditoria; blueprint fecha 77 com M76 SG-SST, M77 Cumplimiento, M78 Ambiental. **Nenhum ID livre justificado para pontuação** |

### 1.2 Por que não módulo novo (contra a alternativa)

1. **Duplicaria dono:** o M52 já tem dono, rubrica, ciclo, supervisor e regra de
   quem pode ser avaliado (RN-6/RN-7). Módulo novo criaria segunda avaliação
   concorrente com `performance_reviews` — o defeito estrutural que a auditoria
   já condenou (M62 duplicado, domínio órfão, evento sem consumidor).
2. **Identidade já mora no M52:** `staff_members`/`staff_assignments`/
   `supervisor_staff_id` são a chave de todo ponto. Módulo novo importaria
   workforce inteiro como dependência e viraria casca.
3. **Fronteira legal já desenhada:** G-RH-EVAL, Q-5 (base/limites laborais CO),
   RN-6 (vendor fora), RN-8 (sem 360 de residentes) valem para pontuação
   idênticas. Módulo novo reabriria gates já mapeados.
4. **Precedente da casa:** manutenção preventiva estendeu M11/M23/M24/M44,
   check-points estendeu M21, marketplace estendeu M43/M24/M27 — nenhum virou
   módulo. Pontuação segue o padrão.
5. **Custo:** módulo novo = spec, catálogo, dono, telas e RLS do zero para
   reimplementar roster/supervisor. Extensão = 6 tabelas + ledger no namespace
   `workforce` existente.

**O que muda no M52:** `performance_reviews` continua sendo o fechamento
humano do ciclo (supervisor propõe → admin fecha). O ledger de pontos é a
evidência contínua que o ciclo lê — **ponto não fecha avaliação, não sanciona,
não desconta salário, não gera glosa automática**. Copy de produto em es-CO:
"puntos de desempeño" só após G-RH-EVAL; até lá, piloto interno em modo sombra
(§9).

---

## 2. Modelo de pontuação (regra v1, parametrizada por tenant)

- **Saldo inicial 1000** ao ativar a assignação; **techo 1200, piso 400**.
- **Topes semanais:** ganho máx. **+35**, perda máx. **−60** por semana
  (anti-farming e anti-catástrofe: nenhuma semana sozinha derruba ninguém).
- **Regressão mensal:** no fechamento do mês, saldo move **10% em direção a
  1000** (ex.: 879 → +12; 1113 → −13). Memória sem estigma permanente e sem
  inflação eterna do excelente.
- **Normalização por oportunidade:** ponto é calculado sobre o denominador do
  que foi atribuído (turnos escalados, pontos de ronda, OT/PQRS atribuídas).
  Quem trabalha meio período ou tem menos tarefas não compete em volume bruto
  com quem tem o dobro. Sem denominador (sem escala/sem atribuição) = sem evento.
- **Congelamento:** vacaciones, incapacidad, licencia ou ausência justificada
  >7 dias congela saldo e regressão; retorno sem penalidade. Falha de sistema,
  placa QR danificada reportada, corte de energia/internet = evento neutro (0),
  nunca negativo.
- **Apelação suspende:** ponto apelado sai do cálculo de faixa até decisão
  (prazo §6); se a apelação vence, evento é revertido por lançamento contrário
  (ledger append-only, nunca UPDATE/DELETE).

### 2.1 Faixas e o que disparam (ação humana, nunca automática)

| Saldo | Faixa (es-CO) | Dispara |
|---|---|---|
| ≥1050 | **Destacado** | Reconhecimento visível ao líder; elegível a reconhecimento do conjunto; entra como evidência positiva no ciclo M52 |
| 950–1049 | **Cumple** | Nada. Operação normal |
| 850–949 | **Observación** | Conversa do líder em ≤5 dias úteis, registrada; sem plano formal |
| 700–849 | **Plan de mejora** | Plano escrito com metas de 30 dias, acompanhamento semanal do líder, ciência do colaborador; admin PH notificado |
| <700 | **Revisión formal** | Admin PH + líder revisam caso com devido processo trabalhista CO; plataforma **não** recomenda desligamento nem calcula sanção |

Faixa só muda com saldo confirmado (sem pontos apelados pendentes que a
alterariam). Nenhuma faixa é pública; nenhum ranking entre colegas (§5).

### 2.2 Catálogo de eventos v1 (pontos por fato, com tope semanal por fonte)

| Fonte | Evento | Pts | Tope/sem |
|---|---|---|---|
| M21 check-points (QR/NFC app, D19) | Ronda completa dentro da janela (≥95% dos pontos) | +2/ronda | +8 |
| M21 | Checkpoint omitido sem justificativa (após 48h sem justificar) | −4 | −16 |
| M11 OT / manutenção | OT fechada no SLA com evidência (foto/checklist) | +3 | +9 |
| M11 | OT vencida atribuível ao executor | −6 | −18 |
| M5 PQRS | PQRS resolvida no SLA e validada | +3 | +6 |
| M5 | PQRS vencida atribuível / reaberta por má execução validada | −8 / −5 | −16 |
| M39 assistência | Semana sem tardanza (escala completa) | +2 | +2 |
| M39 | Tardanza >15 min sem justificativa | −5 | −15 |
| M39 | Ausência injustificada | −20 | −20 |
| M76 SG-SST | Capacitação/inspeção SST concluída; uso correto de EPP verificado | +5 / +2 | +7 |
| M76 | Incumprimento de EPP/procedimento de segurança verificado | −10 | −20 |
| M52 líder | Reconhecimento fundamentado e validado pelo admin (não auto, não recíproco em 30d) | +10 | +10 |
| M52 líder | Novedad disciplinaria registrada com devido processo | −15 | −15 |

Atribuição é o coração: evento só pontua se o fato tem **dono atribuído antes**
(assignação/escala/OT/PQRS com `staff_id`). Fato sem dono pontua para ninguém —
vira fila de exceção do líder, não desconto coletivo. Calificação de residente
em PQRS nunca pontua direto: entra como sinal, líder valida atribuição, nome do
residente nunca aparece no extrato.

---

## 3. Simulação numérica — 90 dias, 3 perfis (13 semanas, início 1000)

Regras aplicadas exatamente como §2: topes +35/−60 (nenhum perfil os atinge),
regressão de 10% rumo a 1000 nas semanas 4, 8 e 12, techo 1200/piso 400.
"Neto" = soma dos eventos da semana já normalizada por oportunidade.

| Sem | Excelente neto | Saldo | Faixa | Mediano neto | Saldo | Faixa | Baixo neto | Saldo | Faixa |
|---|---|---|---|---|---|---|---|---|---|
| 0 | — | **1000** | Cumple | — | **1000** | Cumple | — | **1000** | Cumple |
| 1 | +16 | 1016 | Cumple | +6 | 1006 | Cumple | −15 | 985 | Cumple |
| 2 | +18 | 1034 | Cumple | +2 | 1008 | Cumple | −25 | 960 | Cumple |
| 3 | +15 | 1049 | Cumple | −4 | 1004 | Cumple | −50 | 910 | Observación |
| 4 | +17 (−7 regr.) | **1059** | **Destacado** | +8 (−1) | 1011 | Cumple | −45 (+14) | 879 | Observación |
| 5 | +16 | 1075 | Destacado | 0 | 1011 | Cumple | −35 | **844** | **Plan de mejora** |
| 6 | +19 | 1094 | Destacado | +5 | 1016 | Cumple | −20 | 824 | Plan de mejora |
| 7 | +15 | 1109 | Destacado | −6 | 1010 | Cumple | +5 | 829 | Plan de mejora |
| 8 | +17 (−13) | 1113 | Destacado | +4 (−1) | 1013 | Cumple | +12 (+16) | **857** | **Observación** |
| 9 | +18 | 1131 | Destacado | +3 | 1016 | Cumple | +18 | 875 | Observación |
| 10 | +16 | 1147 | Destacado | −2 | 1014 | Cumple | +20 | 895 | Observación |
| 11 | +15 | 1162 | Destacado | +6 | 1020 | Cumple | +22 | 917 | Observación |
| 12 | +17 (−18) | 1161 | Destacado | +2 (−2) | 1020 | Cumple | +22 (+6) | 945 | Observación |
| 13 | +16 | **1177** | Destacado | +4 | **1024** | Cumple | +20 | **965** | **Cumple** |

### 3.1 De onde vem o neto (semana típica de cada perfil)

- **Excelente +16:** rondas completas +6 (3 rondas), OT no SLA +3 (1 OT),
  PQRS +3, semana sem tardanza +2, EPP verificado +2 → +16. Sem
  reconhecimento do líder: excelência operacional basta, não depende de favor.
- **Mediano +2:** positivos +17 (rondas +6, OT +6, PQRS +3, EPP +2) menos
  negativos −15 (1 tardanza −5, 1 checkpoint omitido −4, 1 OT vencida −6)
  → +2. Oscila
  entre −6 e +8/semana e **nunca sai de Cumple** (faixa 1004–1024).
- **Baixo, pior semana −50:** ausência injustificada −20, checkpoints
  omitidos −12, OT vencidas −10, tardanzas −8. Dentro do tope −60: nem a pior
  semana plausível joga ninguém de Cumple direto a Plan de mejora.

### 3.2 Quando as faixas disparam — e a prova de justiça

1. **Distingue:** excelente vira **Destacado na semana 4** (1059) e fecha 90
   dias em **1177**; mediano fecha em **1024**, sempre Cumple; baixo fecha em
   **965**. Separação final: excelente−mediano **153**, mediano−baixo **59**,
   excelente−baixo **212** pontos — legível sem ser abismo.
2. **Mês ruim não condena:** o baixo tem 6 semanas ruins seguidas
   (−15/−25/−50/−45/−35/−20 = −190 bruto) e só entra em **Plan de mejora na
   semana 5** (844) — ou seja, o sistema exige padrão sustentado, não um
   tropeço, antes de formalizar. Observación (conversa, sem plano) já tinha
   disparado na semana 3 (910), cedo o bastante para ajudar.
3. **Recuperação é real e rápida:** com desempenho bom sustentado
   (+5/+12/+18/+20/+22/+22/+20), o baixo **sai do Plan de mejora na semana 8**
   (857) e **volta a Cumple na semana 13** (965) — 3 semanas para sair do
   plano, 8 para recuperar a faixa normal. Ninguém fica marcado para sempre;
   a regressão mensal (+14/+16/+6 a favor dele) ajuda sem apagar o histórico.
4. **Sensibilidade — mediano com 1 mês ruim isolado:** partindo de 1011,
   −45/−40/+5/+10 leva a 966 → 926 (**Observación**, conversa) → 931 → 941;
   com +12/+15 nas duas semanas seguintes volta a **968 Cumple**. Um mês ruim
   custa ~85 pontos e uma conversa, não um plano formal nem o emprego.
5. **Sem inflação nem teto frustrante:** excelente soma +215 bruto em 13
   semanas mas fecha em 1177 (regressão tirou 38); nunca bate no techo 1200,
   então todo ponto continua valendo. Se parasse de performar, cairia ~18/mês
   só de regressão — Destacado se mantém com mérito corrente, não com passado.

---

## 4. Integração total (produtor → evento → consumidor)

| Sistema | Como integra | Regra dura |
|---|---|---|
| **Check-points M21** (95 tipos, QR/NFC D19) | Ronda completa/omitida gera evento com `source_ref` da leitura; justificativa em 48h cancela o negativo antes de confirmar | Leitura offline sincronizada conta pela hora do fato; duplicada/suspeita não pontua até revisão; dado de ronda é indício, não sentença |
| **OT M11 / manutenção preventiva** | OT fechada com evidência no SLA +, vencida atribuível −; aceite segregado (quem executa ≠ quem aceita) valida o + | OT sem executor atribuído não pontua; aplazado aprovado não penaliza |
| **PQRS M5** | Resolvida no SLA +, vencida/reaberta validada − | Calificação do residente é sinal, não ponto; anonimato do residente preservado |
| **Workforce/escalas M52 + assistência M39** | Escala planejada é o denominador; marcação gera tardanza/ausência; cobertura de hueco voluntária pode gerar reconhecimento | Ausência justificada/incapacidad/vacaciones = 0 e congela; sem escala publicada não há negativo |
| **Fornecedores M24/M43 (SLA/glosa)** | Pessoal `vendor` **não** tem ponto individual (RN-6): os mesmos fatos agregam no `VendorScorecard` da empresa e alimentam SLA/glosa do contrato | Glosa nunca é automática a partir de ponto; pacote de evidência + decisão humana do admin/consejo |
| **SG-SST M76** | Capacitação, inspeção, EPP +/−; acidente/incidente só pontua após investigação concluída com atribuição | Nunca pontuar acidente em si (incentivo perverso a não reportar): pontua cumprimento de procedimento, não ausência de reporte |
| **M74 notificações (D6 Baileys)** | Extrato semanal ao colaborador, aviso de faixa nova, prazo de apelação, lembrete ao líder de conversa/plano vencendo; fallback email/push/in-app | WhatsApp só com opt-in, número da administradora, ritmo conservador; conteúdo sem saldo em grupo, só 1:1 |
| **Ciclo M52 `performance_reviews`** | Fechamento do ciclo lê snapshot do saldo + extrato como evidência; supervisor propõe, admin fecha (RN-7) | Ponto não substitui rubrica nem fecha ciclo sozinho |
| **Audit M34** | Toda regra alterada, ponto manual, apelação e ação de faixa em hash-chain | Ponto manual exige motivo + segundo aprovador |

---

## 5. Telas nos 7 contextos (sem ranking vexatório)

| Contexto | O que vê |
|---|---|
| 1 Plataforma | Saúde do motor (eventos/dia, apelações, tenants em sombra vs ativo); **sem saldo individual** de nenhum conjunto |
| 2 Administradora (L1) | Fila de exceções multi-conjunto: faixas Plan/Revisión sem ação registrada, apelações vencendo, conjuntos com % em Observación+ fora da curva; drill-down auditado |
| 3 Condomínio (admin PH) | Equipe com faixa e tendência, regras do tenant, aprovar reconhecimento, fechar ciclo, relatórios agregados |
| 4 Gobierno/consejo | **Só agregado**: distribuição por faixa e por equipe, tendência trimestral, k-anonimato ≥5 (equipe menor que 5 não quebra por equipe); **sem nome, sem ranking, sem saldo individual** |
| 5 Residente | Nada de pontuação. Só califica PQRS como hoje |
| 6 Profissional-condomínio | Fornecedor-empresa vê o scorecard agregado da própria empresa (SLA), nunca ponto de pessoa; profissional individual contratado direto vê o próprio extrato se for `direct` |
| 7 Profissional-residente | Sem acesso |
| **Colaborador** (dentro do contexto da sua assignação) | **Extrato próprio completo**: saldo, faixa, cada evento com fonte/motivo/data, o que falta para a próxima faixa, botão **apelar** por evento, histórico de apelações |
| **Líder de equipe** (`supervisor_staff_id`) | Sua equipe: faixa, tendência 4 semanas, eventos pendentes de validação/justificativa, conversas e planos a registrar; não vê outras equipes nem edita ponto confirmado |

Proibições de UI: leaderboard, "últimos colocados", saldo em tela compartilhada
de portería, export com ranking para consejo. Comparação só consigo mesmo
(tendência) e com a faixa.

---

## 6. Apelação e devido processo

1. Colaborador apela evento em **5 dias úteis** pelo app (ou líder registra a
   pedido dele, com PIN/assinatura); motivo de catálogo + texto/foto opcional.
2. Evento apelado **congela** para efeito de faixa; saldo exibido mostra
   "saldo confirmado" e "em apelação".
3. Líder decide em **10 dias úteis**; se o líder é parte do fato, decide o
   admin PH. Vencido o prazo sem decisão, apelação é **aceita por padrão** e o
   evento reverte — ônus da demora é da gestão, não do colaborador.
4. Reversão = lançamento contrário no ledger com referência à apelação;
   extrato mostra os dois. Segunda instância: admin PH (se líder decidiu).
5. Nenhuma consequência trabalhista automática em nenhuma faixa; Plan de
   mejora e Revisión formal seguem o processo do empregador (direct =
   copropiedad; management_company = administradora) fora da plataforma.

---

## 7. Modelo de dados / RLS

6 tabelas novas, todas tenant-scoped com `coproperty_id`, FK composta
`(coproperty_id, id)`, `FORCE ROW LEVEL SECURITY`, policy
`TO gestiaph_app` com GUC de tenant (regra C — helper corrigido em B0.3 ou
policy escrita à mão até lá), migration em **1 fatia** na fila viva (depois dos
produtores mínimos; sem slot prometido):

| Tabela | Conteúdo | Notas |
|---|---|---|
| `staff_score_rulesets` | Regra versionada por tenant: faixas, topes, regressão, catálogo de eventos (JSON validado por Zod), vigência | Versão nova nunca reescreve passado; evento guarda `ruleset_version` |
| `staff_score_events` | Ledger append-only: `staff_id`, `assignment_id`, `source_module`, `source_ref`, `event_code`, `points`, `occurred_at`, `status` (pending/confirmed/appealed/reversed), `idempotency_key` única por tenant | Sem UPDATE de pontos; reversão é linha nova; `pending` por 48h quando há janela de justificativa |
| `staff_score_balances` | Projeção: saldo confirmado, saldo em apelação, faixa, atualizado em | Reconstruível do ledger; job de conferência diária saldo×ledger |
| `staff_score_periods` | Fechamento mensal: saldo inicial/final, regressão aplicada, snapshot p/ ciclo M52 | Idempotente por (tenant, staff, mês) |
| `staff_score_appeals` | Evento, motivo, estado, decisor, prazo, decisão | Prazo vencido → aceita por padrão (job) |
| `staff_score_band_actions` | Conversa/plano/revisão registrados por faixa, com responsável e vencimento | Alimenta fila L1; sem ação registrada = exceção |

`employment='vendor'` e `employment='agent'` **sem linha** em balances
(check + teste): vendor agrega em M24, agente tem métricas próprias (RN-18).
`management_company` só entra com acordo do empregador registrado no tenant
(D-2 pendente não bloqueia `direct`).

**Contratos Zod** (`packages/contracts`, parse runtime na API):
`StaffScoreRuleset`, `StaffScoreEvent`, `StaffScoreStatement` (extrato),
`StaffScoreBalance`, `StaffScoreBand`, `StaffScoreAppealCreate`,
`StaffScoreAppealDecision`, `StaffScoreRecognitionCreate`,
`StaffScoreTeamSummary`, `StaffScoreAggregate` (consejo, k≥5),
`StaffScorePeriodClose`.

**Rotas (18):** `GET /v1/workforce/scores/me/statement` ·
`GET /v1/workforce/scores/me/balance` · `POST /v1/workforce/scores/events/:id/appeal` ·
`GET /v1/workforce/scores/appeals` (líder/admin) ·
`POST /v1/workforce/scores/appeals/:id/decide` ·
`GET /v1/workforce/scores/team` (líder) ·
`GET /v1/workforce/scores/team/:staffId/statement` (líder da equipe/admin) ·
`POST /v1/workforce/scores/recognitions` ·
`POST /v1/workforce/scores/recognitions/:id/approve` ·
`GET/PUT /v1/workforce/scores/ruleset` (admin) ·
`GET /v1/workforce/scores/aggregate` (consejo/admin, k≥5) ·
`POST /v1/workforce/scores/band-actions` ·
`GET /v1/workforce/scores/band-actions/overdue` (L1) ·
`POST /v1/workforce/scores/periods/close` (job/admin) ·
`GET /v1/workforce/scores/exceptions` (eventos sem dono, L1) ·
`POST /v1/workforce/scores/events/manual` (com 2º aprovador) ·
`GET /v1/workforce/scores/vendors/scorecard-feed` (interno M24).
Produtores internos (M21/M11/M5/M39/M76) escrevem via serviço de domínio com
idempotency key, nunca rota pública.

---

## 8. Seed demo (es-CO, extrato realista)

Conjunto demo existente ganha 3 colaboradores espelhando a simulação, com
extrato de 90 dias gerado dos mesmos eventos (não saldo digitado):

- **"Carlos Andrés Rojas"** — vigilante, turno noche: saldo **1177 Destacado**;
  extrato com rondas QR completas, 1 reconhecimento validado, 0 negativos no
  último mês.
- **"María Fernanda López"** — aseadora: saldo **1024 Cumple**; extrato com
  tardanza justificada (0), checkpoint omitido revertido por apelação aceita
  (mostra os dois lançamentos), capacitação SG-SST +5.
- **"Jorge Iván Patiño"** — todero/mantenimiento: saldo **965 Cumple** vindo de
  Plan de mejora; extrato mostra a queda, o plano registrado, a recuperação e
  a conversa de Observación — a história completa, não só o final feliz.
- 1 fornecedor de vigilancia com scorecard agregado (sem pessoa pontuada) e
  agregado de consejo com k≥5. Seed idempotente, nomes fictícios es-CO.

## 9. Testes e aceite

**Cross-tenant/cross-role (mínimo):** saldo/extrato de outro tenant = 404;
colaborador não lê extrato de colega; líder não lê outra equipe; consejo só
agregado e k<5 suprime quebra; residente/profissional-residente 403 em tudo;
vendor/agent sem balance e evento rejeitado; supervisor não aprova o próprio
reconhecimento nem decide apelação do próprio fato; platform_operator sem
saldo individual; apelação congela faixa e prazo vencido reverte; idempotency
key duplicada não duplica ponto; ledger reconstrói saldo idêntico; regressão
mensal idempotente; congelamento por incapacidad sem regressão; tope semanal
+35/−60 imposto; evento sem dono não pontua ninguém; policy nova `TO
gestiaph_app` (gate CI B0.3).

**Aceite:** (1) simulação §3 reproduzida por teste automatizado com os mesmos
números (1177/1024/965 e semanas de disparo 4/3/5/8/13); (2) extrato do
colaborador explica 100% do saldo evento a evento; (3) modo **sombra** no
piloto: 60 dias pontuando sem faixa visível a líder/consejo, só extrato ao
colaborador, calibração dos pesos com dados reais antes de ativar faixas;
(4) G-RH-EVAL/Q-5 resolvidos antes de copy comercial e de qualquer uso em
ciclo formal; (5) FDE valida em campo: colaborador entende o extrato e apela
sozinho em <2 min no app.

## 10. Épicos por onda (dono C / estimativa)

| Épico | Onda | Dono C | Escopo | Depende | Est. |
|---|---|---|---|---|---|
| E-PUN-1 Ledger + extrato (sombra) | 2 (antecipável ao fim da 1 se M52 core + 1 produtor prontos) | Database + Architect | 6 tabelas, regras v1, projeção, extrato do colaborador, seed, teste da simulação | M52 core (0101), B0.3 regra C, B0.6 audit | 3 sem |
| E-PUN-2 Produtores | 2 | Integrações/API | Eventos M21 check-points, M11 OT, M5 PQRS, M39 assistência, M76 SG-SST com idempotência e atribuição | B2.12, B2.4, B1.8/B1.9, B2.9 (#514), B2.5 | 4 sem |
| E-PUN-3 Apelação, faixas e ação humana | 2 | System Designer + Segurança | Apelação com prazos, reconhecimento com 2º aprovador, band_actions, M74 Baileys extrato/alertas | E-PUN-1, B1.1 M74, G-RH-EVAL p/ ativar faixa | 2 sem |
| E-PUN-4 Dashboards e ciclo | 2→3 | Design Patterns + FDE | Líder/equipe, agregado consejo k≥5, fila L1, snapshot no ciclo `performance_reviews`, scorecard feed M24 | E-PUN-3, B2.10, B2.11 | 2 sem |

Total **~11 sem-equipe**; corte vendável E-PUN-1+3 em sombra = 5 sem. Enquadrado
no backlog como extensão de **B2.9 Pessoal sem folha** (sem épico de onda novo,
sem módulo novo) — ver seção "Pontuação de colaboradores" em
`../blueprint/06-backlog-ondas.md`.

— **Architect C + Database C + Design Patterns C** (sob a Lume)

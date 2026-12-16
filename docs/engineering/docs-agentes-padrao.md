---
id: DOC-STD-001
type: standard
title: "Padrão de documentação agente→agente do GestiaPH"
status: ready
version: 1.0.0
lang: pt-BR
owner_role: system-designer-C
audience: agent
human_use: none
applies_to: [module-spec, pbr, adr, runbook, standard, backlog]
decisions: []
gates: []
depends_on: []
supersedes: []
verified_at: 2026-12-16
verified_against: "docs/specs/modulos/M8-cartera.md (15 seções); gestiaph-personas-brainstorm/bloco5-metodo.md §11.3-11.7 (PBR)"
---

# DOC-STD-001 — Padrão de documentação agente→agente

## 0. Contrato de leitura

| Campo | Valor |
|---|---|
| Leitor | Agente de desenvolvimento (builder, revisor, auditor). Nenhum humano desenvolve a partir destes documentos. |
| Função do documento | Entrada executável: implementar, testar e aceitar sem inferir intenção. |
| Teste de qualidade | Dois agentes independentes, lendo só o documento, produzem comportamento observável idêntico. Divergência = defeito do documento, não do leitor. |
| Unidade normativa | Linha de tabela com ID estável. Parágrafo nunca contém regra. |
| Fonte única | Cada regra existe em exatamente 1 linha, em 1 arquivo. Outros arquivos citam o ID; nunca copiam o texto. |
| Decisão de origem | Julio, 2026-12-16: documentação escrita de agentes para agentes. |

## 1. Tipos de documento

| `type` | Arquivo | Template | Seções |
|---|---|---|---|
| `module-spec` | `docs/specs/modulos/M<n>-<slug>.md` | `docs/templates/modulo-spec.md` | 15 fixas (§5) |
| `pbr` | `docs/specs/modulos/M<n>-<slug>.pbr.md` | `docs/templates/pbr.md` | 8 fixas (§6) |
| `standard` | `docs/engineering/<slug>.md` | este arquivo | §0–§12 adaptadas, tabelas obrigatórias |
| `adr` | `docs/architecture/adr/ADR-<nnn>-<slug>.md` | §7 | 6 fixas |
| `runbook` | `docs/ops/<slug>.md` | §7 | 6 fixas |
| `backlog` | dentro da spec (§15) | template de módulo | nunca arquivo solto sem dono |

| Regra | Enunciado |
|---|---|
| DOC-T-01 | Documento sem `type` válido no frontmatter é rascunho de chat; não entra no repo. |
| DOC-T-02 | Relatório de frente/auditoria não é spec. Achado de relatório só vira trabalho quando convertido em linha com ID na spec dona (regra docs+spec+código, mesmo PR). |
| DOC-T-03 | Chat, PR description e commit message não contêm regra nova. Regra nasce na spec; PR cita IDs. |

## 2. Frontmatter machine-readable (obrigatório, todos os tipos)

```yaml
---
id: M8                      # estável, nunca reusado (§3)
type: module-spec           # enum §1
title: "Cartera"            # nome de domínio, sem verbo
status: spec-only           # enum §2.1
version: 3.2.0              # semver do documento (§2.2)
lang: pt-BR                 # §8
owner_role: financeiro-C    # papel dono (time+nível), nunca pessoa
wave: 1                     # 0 fundação | 1 piloto | 2 administradora | 3 marketplace | null
depends_on: [M2, M74]       # IDs, não nomes
blocks: [M9]
decisions: [D6, D20]        # decisões que a spec aplica
gates: [G-TENANT, G-PAY]    # gates abertos que afetam esta spec
pbr: M8-cartera.pbr.md      # obrigatório p/ module-spec; null só com exceção §6.3
requirements: M8-R          # prefixo dos IDs de requisito
evidence_commit: a1b2c3d    # commit contra o qual §9 foi verificado
verified_at: 2026-12-16     # ISO 8601, data da última verificação de evidência
supersedes: []
---
```

### 2.1 Enum `status` (transição só com critério cumprido)

| Status | Significado | Critério de entrada (verificável) |
|---|---|---|
| `draft` | Em escrita; placeholders permitidos | — |
| `ready` | Implementável sem pergunta | 0 placeholders; 0 pergunta aberta bloqueante; PBR aprovado; todo requisito com verificação |
| `implementing` | PR aberto citando IDs | PR referencia ≥1 ID da spec |
| `spec-only` | Sem código correspondente | §9 sem evidência de código |
| `fixture` | Rota/handler com dado em memória | §9 cita arquivo de fixture; sem tabela |
| `parcial` | Parte persistida e testada | §9 cita tabela+teste; requisitos restantes listados |
| `real` | Completo ponta a ponta | 100% requisitos `done`; aceite por persona executado (§10 do template) |
| `deprecated` | Substituído; mantido por histórico | `supersedes` do sucessor aponta para este `id` |
| `blocked` | Gate externo impede avanço | `gates:` não vazio + §2 com efeito por gate |

### 2.2 Versionamento do documento

| Mudança | Bump |
|---|---|
| Requisito removido/alterado em comportamento, ID aposentado | major |
| Requisito/critério adicionado | minor |
| Correção sem mudança de comportamento (typo, link, evidência) | patch |

## 3. IDs estáveis

| Objeto | Gramática | Exemplo |
|---|---|---|
| Módulo | `M<1-999>` | `M74` |
| Requisito | `<mod>-R<nnn>` | `M8-R014` |
| Critério de aceite | `<mod>-AC<nnn>` | `M8-AC003` |
| Situação PBR | `<mod>-S<nn>` | `M8-S07` |
| Item de backlog | `<mod>-B<nnn>` | `M8-B021` |
| Decisão | `D<n>` | `D22` |
| Gate | `G-<KEBAB>` | `G-TENANT` |
| Erro de API | `<dominio>.<erro>` snake_case | `cartera.saldo_insuficiente` |
| Evento | `<dominio>.<entidade>.<verbo_passado>.v<n>` | `cartera.cargo.creado.v1` |
| Operação API | `operationId` camelCase | `aplicarPago` |
| Regra deste padrão | `DOC-<area>-<nn>` | `DOC-L-04` |

| Regra | Enunciado |
|---|---|
| DOC-ID-01 | ID nunca é reusado, renumerado ou reciclado após remoção. Removido vira linha `status: retired` + `retired_reason` + ID sucessor ou `none`. |
| DOC-ID-02 | Dividir requisito: IDs novos para as partes; original `retired` apontando para os novos. Nunca editar comportamento mantendo ID sem bump major. |
| DOC-ID-03 | Referência entre documentos é só por ID (+ âncora de seção). Proibido citar por título, número de linha ou "seção acima". Linha só em evidência (§9), sempre com `evidence_commit`. |
| DOC-ID-04 | Nome de arquivo contém o ID (`M8-cartera.md`). Renomear arquivo não muda ID; link interno usa ID, ferramenta resolve caminho. |
| DOC-ID-05 | Teste que verifica requisito contém o ID no nome: `test("M8-R014 aplica pago parcial ...")`. Grep pelo ID encontra spec, código, teste e PR. |

## 4. Forma: tabelas normativas, prosa proibida

### 4.1 O que pode existir fora de tabela/código

| Permitido | Limite |
|---|---|
| Título H1 = `<id> <title>` | 1 linha |
| Heading de seção (texto exato do template) | sem numeração divergente |
| Linha de ponteiro: `Ver: M74-R003, D6.` | 1 linha por seção |
| Situação PBR em campos estruturados (§6) | ≤600 caracteres por situação |
| Citação legal literal com fonte+artigo | bloco `>` + referência |
| Exemplo de payload/seed em bloco de código | rotulado `exemplo`, nunca normativo |

### 4.2 Proibições (lint, §10)

| ID | Proibido | Substituir por |
|---|---|---|
| DOC-P-01 | Parágrafo narrativo, introdução, contexto, histórico | Tabela de escopo/estado; histórico = git |
| DOC-P-02 | Motivação para humano ("para facilitar", "pensando no usuário", pitch, benefício) | Campo `source` do requisito (SIT/DEC/lei) |
| DOC-P-03 | Adjetivo não mensurável: robusto, intuitivo, simples, rápido, seguro, escalável, adequado, eficiente, moderno, completo (sem denominador) | Número com unidade + método de medição |
| DOC-P-04 | Ambíguo: geralmente, normalmente, em geral, conforme necessário, quando aplicável, se possível, em breve, logo, depois, vários, alguns, etc., entre outros | Condição explícita + valor; lista fechada |
| DOC-P-05 | Pronome sem antecedente na mesma linha (ele, isso, esse fluxo) | Repetir o ID/nome |
| DOC-P-06 | Voz passiva sem ator ("será validado", "deve ser feito") | Coluna `actor` nomeando papel/componente |
| DOC-P-07 | "O sistema deve…" sem componente | Componente: `api`, `web`, `worker`, `db`, nome do módulo |
| DOC-P-08 | `TBD`, `TODO`, `a definir`, `?` solto | Pergunta aberta com ID, dono, gate e efeito (§12 do template) |
| DOC-P-09 | Regra duplicada em 2 arquivos/seções | 1 linha dona + citação por ID |
| DOC-P-10 | Screenshot, diagrama ou mock como única definição de comportamento | Tabela de estados/transições; imagem só ilustra |
| DOC-P-11 | Cópia de código/schema no documento | Caminho + símbolo; schema vive em migration/contracts |
| DOC-P-12 | Data relativa ("atualmente", "hoje", "novo", "recente") | `verified_at` + `evidence_commit` |
| DOC-P-13 | Tutorial para humano ("passo 1: abra o terminal…") fora de runbook | Runbook com comando+saída esperada por linha |
| DOC-P-14 | Placeholder `{{...}}` ou `<...>` em documento `ready`/`real` | Valor ou pergunta aberta com ID |
| DOC-P-15 | Emoji/ícone como único portador de significado (✔/✖ sem legenda) | Valor enum: `allow`/`deny`/`own`/`none` |
| DOC-P-16 | Número sem unidade/denominador ("78 módulos", "27%") | `n/N`, unidade, data da contagem |

### 4.3 Vocabulário modal (único permitido em requisito)

| Termo | Significado | Violação |
|---|---|---|
| `DEVE` | Obrigatório | Bloqueia merge |
| `NÃO DEVE` | Proibido | Bloqueia merge |
| `DEVE` + condição | Obrigatório quando a condição da coluna `trigger` é verdadeira | Bloqueia merge |
| `PODE` | Permitido; ausência não é defeito | — |
| ~~deveria, idealmente, recomenda-se~~ | Proibido em requisito | Reescrever como `DEVE`/`PODE` ou remover |

## 5. Spec de módulo: 15 seções fixas

Ordem, numeração e título exatos. Seção sem conteúdo: 1 linha de tabela `| none | <motivo-código> |` — nunca omitir, nunca deixar vazia. Motivo-código: `not-applicable`, `covered-by:<ID>`, `blocked-by:<gate>`.

| # | Heading exato | Conteúdo obrigatório (tabela) | Colunas mínimas |
|---|---|---|---|
| 1 | `## 1. Escopo` | entra / não entra (com módulo dono) / fonte | item, destino |
| 2 | `## 2. Bloqueios e gates` | gate, estado, efeito exato, evidência | gate, state, effect, evidence |
| 3 | `## 3. Partes, atores e permissões` | matriz de partes (ecossistema) + matriz de permissão | parte, interesses, direitos, deveres, vê, decide, paga, contesta; ação × papel = enum |
| 4 | `## 4. Requisitos e regras` | requisitos (§5.1) + máquinas de estado | ver §5.1 |
| 5 | `## 5. Modelo de dados` | tabelas, colunas-chave, RLS, retenção | table, pk, tenant_key, rls_policy, retention, pii_class |
| 6 | `## 6. API e contratos` | operações | operationId, method+path, auth, request schema, response, errors[] |
| 7 | `## 7. Integrações, eventos e notificações` | eventos emitidos/consumidos, canal, opt-in | event, direction, consumer/producer, idempotency_key, channel |
| 8 | `## 8. Requisitos não funcionais e jurisdição` | limites numéricos + jurisdição por país | metric, limit, unit, measurement |
| 9 | `## 9. Estado real no repo` | evidência por requisito | req_id, state, path:symbol, test_id |
| 10 | `## 10. Critérios de aceite e testes` | critérios (§5.2) + aceite por persona | ver §5.2 |
| 11 | `## 11. Decisões` | decisões aplicadas/abertas | id, decision, applies_to, state |
| 12 | `## 12. Perguntas abertas` | só o que bloqueia ou muda comportamento | id, question, owner, blocks[], default_until_answered |
| 13 | `## 13. Riscos e dependências` | máx. 10 linhas | risk, trigger, impact, mitigation_req |
| 14 | `## 14. Fora de escopo` | exclusão + dono ou `never` + motivo-código | item, owner, reason |
| 15 | `## 15. Backlog executável` | fatias implementáveis em 1 PR | id, reqs[], deps[], migration_slot, size, verify |

Migração de headings legados (variantes atuais → canônico): `API`/`API e contratos`→§6; `Eventos`→§7; `Histórias e regras (de negócio)`→§4; `Atores e permissões`→§3; `Bloqueios`→§2; `Estado real no repo (evidência)`→§9; `Testes`→§10; `Debate e decisões`→§11 (debate sai; só decisão); `Riscos`→§13; `Fora de escopo do sistema`→§14; `Backlog (IDs ...)`→§15; `Jurisdição (multi-país)` solta→dentro de §8. História de usuário narrativa é proibida (DOC-P-01): vira situação PBR + requisito.

### 5.1 Tabela de requisitos (§4) — colunas exatas

| Coluna | Regra |
|---|---|
| `id` | §3 |
| `modal` | `DEVE` / `NÃO DEVE` / `PODE` |
| `actor` | Papel ou componente único. Nunca "sistema", nunca "usuário" genérico. |
| `trigger` | Evento/condição observável que dispara. `always` só para invariante. |
| `behavior` | 1 comportamento observável por linha. Sem "e" ligando 2 efeitos independentes: dividir. |
| `effect` | Estado/dado resultante, nomeando tabela/campo/evento. |
| `error` | Código de erro + HTTP quando a condição falha; `none` se invariante de banco. |
| `source` | `M<n>-S<nn>` (PBR), `D<n>`, lei+artigo, ou `parity:<concorrente>`. Sem fonte = requisito órfão, bloqueia `ready`. |
| `verify` | Comando de verificação (§5.3) ou ID de critério. Vazio bloqueia `ready`. |
| `state` | `pending` / `done` / `retired` |

### 5.2 Tabela de critérios de aceite (§10) — colunas exatas

| Coluna | Regra |
|---|---|
| `id` | `<mod>-AC<nnn>` |
| `req` | ≥1 ID de requisito |
| `persona` | Persona do PBR que executa/sofre o critério |
| `given` | Estado inicial = seed nomeado (§10 do template), nunca "dado um usuário" |
| `when` | 1 ação (chamada de API, clique nomeado, job) |
| `then` | Asserção observável: status, campo=valor, evento emitido, linha em audit |
| `command` | Comando executável (§5.3) |
| `expect` | Exit code + asserção de saída |

Cobertura mínima obrigatória por módulo com dado de tenant: 1 critério cross-tenant (tenant A não lê/escreve tenant B), 1 cross-persona por papel negado na §3, 1 por situação PBR, 1 de contestação por parte prejudicável, 1 offline/sem-smartphone quando o fluxo afeta parte sem smartphone.

### 5.3 Comando de verificação

| Regra | Enunciado |
|---|---|
| DOC-V-01 | Executável a partir da raiz do repo, sem edição, sem rede (salvo linha marcada `net:required`), determinístico, ≤120s ou marcado `slow`. |
| DOC-V-02 | Forma preferida: `bun test <path> -t "<ID>"`. Aceito: `bun run <script>`, `psql ... -c "<query>"` com saída esperada, `grep -q "<padrão>" <path>`. |
| DOC-V-03 | Critério passa = exit 0 + asserção de `expect`. "Olhar a tela" não é verificação; tela verifica via teste E2E nomeado ou critério de aceite por persona registrado com data+executor. |
| DOC-V-04 | Comando que ainda não existe (teste a escrever) marca `state: pending` e entra no backlog §15. Nunca escrever comando fictício como se existisse. |
| DOC-V-05 | Verificação manual só para aceite por persona e validação de campo (FDE); registra executor, data, seed e resultado por situação. |

## 6. PBR — Persona Brainstorm Record

Arquivo irmão da spec, citado no frontmatter (`pbr:`) e em todo PR do módulo. Template: `docs/templates/pbr.md`.

### 6.1 Seções fixas (8)

| # | Heading exato | Conteúdo |
|---|---|---|
| 1 | `## 1. Convocação` | champion (≠ autor da spec), adversária quando há dinheiro/acesso/sanção/score/IA/PII de terceiro, ausentes deliberados+motivo |
| 2 | `## 2. Situações` | ≥8 situações `M<n>-S<nn>` em campos estruturados |
| 3 | `## 3. Matriz de partes` | idêntica à §3 da spec (spec cita; PBR é a origem) |
| 4 | `## 4. Conflitos entre partes` | conflito, resolução ou decisão pendente com dono |
| 5 | `## 5. Rastreio situação→requisito→teste` | cada situação: requisito, critério, seed — ou recusa+motivo+gatilho de reabertura |
| 6 | `## 6. Contestação por parte` | quem contesta, canal, prazo, prova, quem decide |
| 7 | `## 7. Seed e roteiro de aceite` | seed es-CO nomeado + passos por persona, incl. prejudicada e sem smartphone |
| 8 | `## 8. Aceite e exceções` | aceite executado (data, executor, resultado) + exceções §6.3 |

Situação = campos, não conto: `persona | contexto (hora, lugar, conectividade, dispositivo) | objetivo | obstáculo/erro/abuso | dano se falhar | comportamento exigido`. Classes obrigatórias entre as ≥8: erro do próprio ator, abuso por terceiro, offline/sem sinal, conflito entre partes, regulador/auditor, sem smartphone, fora de horário (madrugada), saída/revogação (mudanza, troca de administradora, fim de contrato).

### 6.2 Gates (bloqueio em 3 níveis)

| Nível | Bloqueia | Condição |
|---|---|---|
| 1 | Spec fechar (`ready`) | Sem PBR; falta parte que paga/é prejudicável/responde legalmente; situação sem comportamento, dono de contestação ou prazo; conflito "resolvido" apagando parte; dinheiro/acesso/sanção/score/IA/PII sem adversária; evento/notificação/auditoria não declarados |
| 2 | Merge | PR não cita PBR; situação sem teste/seed; fixture apresentada como dado real; permissão/RLS permite o que a matriz nega; contestação prometida inexistente em rota/tela/processo |
| 3 | Módulo `real` | Aceite não executado na pele de cada persona da matriz, incl. a que perde |

### 6.3 Exceções (estreitas, registradas no PBR §8)

| Exceção | Condição |
|---|---|
| Bugfix que restaura comportamento aprovado | Cita requisito/critério existente |
| Correção de segurança urgente | PBR retroativo em ≤1 rodada |
| Mudança interna sem efeito em parte | Declaração do C do time dono |
| 3 exceções no mesmo módulo | Reabre brainstorm completo; exceções não viram precedente |

Limite: persona simulada não substitui validação de campo (FDE) antes de regra irreversível. Sanção, débito, voto e terminación nunca automáticos — requisito que os automatize é inválido, independente de fonte.

## 7. ADR e runbook (forma mínima)

| Tipo | Seções fixas | Proibido |
|---|---|---|
| `adr` | Contexto (tabela de fatos) · Opções (tabela: opção, custo, risco) · Decisão (1 linha) · Consequências (tabela req afetado) · Reabertura (gatilho) · IDs afetados | Narrativa de reunião; opção sem custo |
| `runbook` | Gatilho · Pré-condições (comando+expect) · Passos (comando, expect, rollback por passo) · Falhas conhecidas (sintoma→ação) · Escalação (papel) · Verificação final | Passo sem saída esperada; comando destrutivo sem rollback |

## 8. Regra de linguagem

| ID | Regra |
|---|---|
| DOC-L-01 | Texto normativo (spec, PBR, ADR, padrão): pt-BR controlado, frases ≤25 palavras, 1 ideia por célula. |
| DOC-L-02 | Termo de domínio colombiano: forma es-CO canônica na primeira ocorrência com glossário — `cartera (es-CO)`, `cuota de administración`, `consejo`, `portería`, `copropiedad`, `asamblea`, `revisor fiscal`. Depois, só a forma canônica. Nunca traduzir termo legal para pt-BR dentro de requisito. |
| DOC-L-03 | String visível ao usuário final: es-CO, em tabela `key | es-CO | contexto` na spec ou no catálogo i18n citado por chave. Nunca embutida em prosa. Seed demo: es-CO realista, idempotente. |
| DOC-L-04 | Código: identificadores em inglês conforme o codebase (`tenantId`, `applyPayment`); tabela/coluna snake_case inglês; nome de domínio sem tradução consagrada mantém es-CO (`cartera`, `cuota`) e entra no glossário. |
| DOC-L-05 | Erro, evento, enum, status, gate: inglês/snake/kebab conforme §3. Valor de enum nunca em pt/es livre (`allow`, não `permitido`). |
| DOC-L-06 | 1 idioma por célula. Mistura pt+es na mesma frase = defeito (exceto termo canônico DOC-L-02 e citação legal). |
| DOC-L-07 | Número: SI, decimal com ponto em código/YAML e vírgula só em string es-CO de UI; moeda `COP 1.234.567`; data ISO 8601; hora com fuso `America/Bogota`; percentual sempre `n/N (x%)`. |
| DOC-L-08 | Nome próprio de parte/papel: forma do glossário de papéis (`administradora`, `consejo`, `residente propietario`, `residente inquilino`, `portería`, `proveedor`, `diarista`). "Cliente"/"usuário" genéricos proibidos como ator. |
| DOC-L-09 | Sigla: expandir na primeira ocorrência do arquivo (`RLS (Row Level Security)`); depois só sigla. |
| DOC-L-10 | Commit/PR: pode ser pt-BR; título cita IDs (`feat(M8): M8-R014 aplica pago parcial`). Regra nova no corpo do PR = defeito DOC-T-03. |

## 9. Evidência e estado real

| Regra | Enunciado |
|---|---|
| DOC-E-01 | Afirmação sobre código exige `path:símbolo` ou `path:linha` + `evidence_commit`. Sem evidência = `spec-only`. |
| DOC-E-02 | Fixture/mock/stub nunca conta como implementação; §9 marca `fixture` e nomeia o arquivo. Tela sobre fixture não conta para completude. |
| DOC-E-03 | Completude de módulo = requisitos `done` / requisitos totais, com denominador e data. Percentual sem denominador é proibido (DOC-P-16). |
| DOC-E-04 | Evidência com `verified_at` anterior ao último PR que tocou o módulo = expirada; reverificar antes de citar em reporte. |
| DOC-E-05 | Divergência spec×código: registrar em §9 como linha `drift` com ID de backlog. Nunca corrigir a spec silenciosamente para combinar com bug, nem o código sem atualizar a spec (mesmo PR). |

## 10. Validação automática (lint de documentação)

Extensão de `scripts/docs-check.mjs` (existente). Cada regra deste padrão com ID é um check; falha = CI vermelho no PR que toca `docs/`.

| Check | Regra | Método |
|---|---|---|
| LINT-DOC-01 | Frontmatter presente, campos §2, enums válidos | parse YAML + schema |
| LINT-DOC-02 | Headings exatos e na ordem (15/8/6 por `type`) | comparação de lista |
| LINT-DOC-03 | IDs únicos no repo, gramática §3, sem reuso de `retired` | índice global de IDs |
| LINT-DOC-04 | Toda referência a ID resolve para linha existente | índice global |
| LINT-DOC-05 | Requisito sem `source`/`verify`/`actor` em spec `ready`+ | parse de tabela §4 |
| LINT-DOC-06 | Palavras proibidas DOC-P-03/P-04/P-08, placeholder em `ready`+ | lista fechada, fora de bloco de código/citação |
| LINT-DOC-07 | Parágrafo >2 linhas fora das exceções §4.1 | análise de blocos Markdown |
| LINT-DOC-08 | Critério sem `command`/`expect`; comando de teste cita ID existente | parse §10 + grep |
| LINT-DOC-09 | `pbr:` resolve; situações PBR rastreadas (§5 do PBR completo) | parse PBR |
| LINT-DOC-10 | Mistura de idioma por célula (heurística) + enum fora do vocabulário | lista de termos |
| LINT-DOC-11 | Seção vazia sem linha `none`+motivo | parse de seção |
| LINT-DOC-12 | `evidence_commit` existe; `path` de §9 existe no commit | git cat-file |

Estado em 2026-12-16: `scripts/docs-check.mjs` existe; checks LINT-DOC-01..12 são requisito pendente (backlog §12), não capacidade atual. Nenhum documento deve afirmar que o lint já roda.

## 11. Fluxo de escrita e revisão (agente→agente)

| Passo | Dono | Saída verificável |
|---|---|---|
| 1. PBR (brainstorm por persona) | champion ≠ autor | PBR §1–§7 preenchido |
| 2. Spec a partir do PBR | autor (B) | 15 seções; todo requisito com `source` |
| 3. Revisão adversarial | adversária + C do time | conflitos §4 do PBR fechados ou decisão pendente com dono |
| 4. `ready` | C | lint verde; 0 pergunta bloqueante |
| 5. Implementação | builder | PR cita IDs; docs+spec+código+seed+testes no mesmo PR; migration 1 turno por vez, journal ao vivo; RLS `TO gestiaph_app` (regra C) |
| 6. Merge | coordenação | checks verdes; squash; branch apagada (obrigatório) |
| 7. Aceite por persona | champion | PBR §8 com data/executor/resultado por persona |
| 8. `real` | C | §2.1 critério `real` cumprido |

Decisão só de Julio: 1 linha, pick único + recomendação, efeito por opção. Nunca pergunta aberta sem recomendação. Decisão tomada vira `D<n>` e é citada por ID nas specs afetadas no mesmo PR.

## 12. Requisitos deste padrão (dogfood)

| id | modal | actor | trigger | behavior | effect | error | source | verify | state |
|---|---|---|---|---|---|---|---|---|---|
| DOC-R001 | DEVE | autor de spec | criar/editar spec de módulo | usar `docs/templates/modulo-spec.md` sem alterar headings | 15 seções na ordem §5 | LINT-DOC-02 | decisão Julio 2026-12-16 | `bun scripts/docs-check.mjs` (após LINT-DOC-02) | pending |
| DOC-R002 | DEVE | autor de spec | módulo novo ou feature nova | anexar PBR antes de `ready` | gate nível 1 §6.2 | LINT-DOC-09 | método personas §11 | `bun scripts/docs-check.mjs` (após LINT-DOC-09) | pending |
| DOC-R003 | NÃO DEVE | qualquer agente | escrever regra | usar prosa narrativa/motivação/ambiguidade (§4.2) | regra só em linha de tabela com ID | LINT-DOC-06/07 | decisão Julio 2026-12-16 | `bun scripts/docs-check.mjs` (após LINT-DOC-06) | pending |
| DOC-R004 | DEVE | builder | implementar requisito | nomear teste com ID do requisito | grep encontra spec+código+teste | revisão de PR | DOC-ID-05 | `grep -rn "M8-R014" docs apps` (exemplo de forma) | pending |
| DOC-R005 | DEVE | time de plataforma | PR que toca `docs/` | rodar checks LINT-DOC-01..12 em CI | documento inválido não mergeia | CI vermelho | §10 | implementar em `scripts/docs-check.mjs` | pending |
| DOC-R006 | DEVE | coordenação | migrar spec legada | normalizar headings pela tabela §5 sem renumerar IDs | spec conforme sem perder histórico | LINT-DOC-02/03 | §5 | por módulo, no PR que tocar o módulo | pending |

## 13. Barra de progresso desta frente

```text
Padrão DOC-STD-001        ████████████████████ 1/1 (100%) — este arquivo
Template de módulo        ████████████████████ 1/1 (100%) — docs/templates/modulo-spec.md
Template PBR              ████████████████████ 1/1 (100%) — docs/templates/pbr.md
Guia executável §14       ████████████████████ 1/1 (100%) — 12 passos agente
Lint LINT-DOC-01..12      ░░░░░░░░░░░░░░░░░░░░ 0/12 (0%) — requisito DOC-R005, não implementado
Specs migradas ao padrão  ░░░░░░░░░░░░░░░░░░░░ 0/78 (0%) — migração oportunista por PR (DOC-R006)
PBR formais               ░░░░░░░░░░░░░░░░░░░░ 0/78 (0%) — regularização por risco
Fila de PRs               23 abertos (11 ready · 12 drafts) · 2026-12-16 ao vivo; este padrão no PR #1006
Migrations                journal 0152 na main · 0153 pendente (#969) · 2026-12-16
```

## 14. Guia executável do agente (passo a passo)

| Passo | Ação | Comando/entrada | Saída verificável | Falha → |
|---|---|---|---|---|
| 1 | Ler entrada única e regra de ouro docs agente→agente | `AGENTS.md` | — | — |
| 2 | Classificar o documento | tabela §1 (`type`) | `type` válido | sem `type`: não entra no repo (DOC-T-01) |
| 3 | Módulo/feature nova: brainstorm por persona primeiro | copiar `docs/templates/pbr.md` → `docs/specs/modulos/M<n>-<slug>.pbr.md` | PBR §1–§7, ≥8 situações, 8 classes | gate nível 1 (§6.2): spec não fecha |
| 4 | Escrever spec a partir do PBR | copiar `docs/templates/modulo-spec.md` → `docs/specs/modulos/M<n>-<slug>.md` | 15 seções; todo requisito com `source`+`verify` | requisito órfão bloqueia `ready` |
| 5 | Preencher só tabelas normativas | proibições §4.2; modal §4.3 | 0 prosa narrativa | reescrever linha, não afrouxar regra |
| 6 | Declarar estado real com evidência | §9: `path:símbolo` + `evidence_commit` | fixture marcada `fixture` | sem evidência = `spec-only` |
| 7 | Verificar localmente | `bun run docs:check` | exit 0 | corrigir linha citada; lint LINT-DOC-01..12 ainda é requisito (DOC-R005), não afirmar que roda |
| 8 | Implementar citando IDs | PR título/corpo cita `M<n>-R<nnn>`; teste nomeado com ID (DOC-ID-05) | grep encontra spec+código+teste | PR sem ID não mergeia |
| 9 | Docs+spec+código+seed+testes no mesmo PR | migration 1 turno por vez, journal ao vivo; RLS `TO gestiaph_app` | checks verdes no head final | vermelho: corrigir causa, não suprimir |
| 10 | Merge e limpeza | squash; branch apagada (obrigatório) | PR mergeado; branch inexistente | branch pendente registrada no reporte |
| 11 | Aceite por persona | PBR §8: data, executor, resultado por persona | módulo pode virar `real` | sem aceite: permanece `parcial` |
| 12 | Achado novo em qualquer frente | converter em linha com ID na spec dona + código, mesmo PR (DOC-T-02) | achado rastreável por ID | relatório solto não é trabalho |

| Regra | Enunciado |
|---|---|
| DOC-G-01 | Agente que não consegue executar um passo só com este guia + template registra defeito do documento (pergunta aberta com ID na spec dona), não improvisa comportamento. |
| DOC-G-02 | Documento de audiência cliente (`docs/cliente/`, marketing, string es-CO ao usuário) é a única exceção de prosa para humano; nunca contém regra de desenvolvimento. |

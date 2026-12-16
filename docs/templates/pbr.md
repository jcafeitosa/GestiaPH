---
id: "{{M<n>}}-PBR"
type: pbr
module: "{{M<n>}}"
spec: "{{M<n>-<slug>.md}}"
status: draft
version: 0.1.0
lang: pt-BR
audience: agent
human_use: none
owner_role: "{{time}}-C"
depends_on: []
blocks: []
decisions: []
gates: []
supersedes: []
champion: "{{papel/persona, nunca o autor da spec}}"
adversaria: "{{persona ou none+motivo}}"
verified_at: "{{YYYY-MM-DD}}"
---

# {{M<n>}} PBR — Persona Brainstorm Record

> AGENT: template conforme DOC-STD-001 §6 (`docs/engineering/docs-agentes-padrao.md`). Arquivo irmão da spec: `docs/specs/modulos/M<n>-<slug>.pbr.md`. Citado no frontmatter da spec e em todo PR do módulo. Situação em campos estruturados, ≤600 caracteres; conto narrativo proibido. Gates: sem PBR a spec não fecha; sem situação→teste o merge não passa; sem aceite por persona o módulo não é `real`.

## 1. Convocação

| papel_no_brainstorm | persona | motivo |
|---|---|---|
| champion | {{persona}} | {{vivência que representa}} |
| adversaria | {{persona\|none}} | {{obrigatória se dinheiro/acesso/sanção/score/IA/PII de terceiro}} |
| participante | {{persona}} | {{...}} |
| ausente_deliberado | {{parte}} | {{motivo + risco aceito}} |

## 2. Situações

> AGENT: ≥8. Classes obrigatórias: erro do próprio ator · abuso por terceiro · offline/sem sinal · conflito entre partes · regulador/auditor · sem smartphone · fora de horário (madrugada) · saída/revogação. Contadas na voz da persona (objetivo/dano), não do desenvolvedor.

| id | persona | contexto | objetivo | obstáculo | dano_se_falhar | comportamento_exigido |
|---|---|---|---|---|---|---|
| EXAMPLE: M8-S01 | residente inquilino | 23h, celular, sem saldo Nequi | pagar cuota antes do vencimento | app só aceita cartão | mora + recargo injusto | registrar comprovante de pagamento externo e contestar recargo |
| {{M<n>-S<nn>}} | {{persona}} | {{hora, lugar, conectividade, dispositivo}} | {{objetivo}} | {{erro/abuso/conflito}} | {{dano concreto}} | {{comportamento observável}} |

## 3. Matriz de partes

> AGENT: origem da matriz; spec §3 copia esta tabela. Nenhuma parte externa: incluir quem paga, prejudicável, responsável legal, regulador/auditor, agente IA com mandato/principal/orçamento.

| parte | interesses | direitos | deveres | vê | decide | paga | contesta |
|---|---|---|---|---|---|---|---|
| {{parte}} | {{...}} | {{...}} | {{...}} | {{own\|tenant\|portfolio\|none}} | {{...}} | {{...\|none}} | {{o quê, canal}} |

## 4. Conflitos entre partes

| id | partes | conflito | resolução_ou_decisão_pendente | dono | prazo |
|---|---|---|---|---|---|
| {{M<n>-C<nn>}} | {{parte A × parte B}} | {{interesses opostos}} | {{resolução ou D<n> pendente}} | {{papel\|julio}} | {{YYYY-MM-DD\|gate}} |
| none | not-applicable | — | — | — | — |

> AGENT: conflito nunca se resolve apagando parte da matriz. Sanção, débito, voto e terminación nunca automáticos: resolução que automatize é inválida.

## 5. Rastreio situação→requisito→teste

| situação | requisito | critério_teste | seed | estado |
|---|---|---|---|---|
| EXAMPLE: M8-S01 | M8-R007 | M8-AC004 | seed-cartera-v1 | covered |
| {{M<n>-S<nn>}} | {{M<n>-R<nnn>}} | {{M<n>-AC<nnn>}} | {{seed}} | {{covered\|pending}} |
| {{M<n>-S<nn>}} | refused:{{motivo}} | — | — | reopen_when:{{gatilho}} |

## 6. Contestação por parte

| parte_prejudicável | contesta_o_quê | canal | prazo | prova | quem_decide | efeito_durante_contestação |
|---|---|---|---|---|---|---|
| {{parte}} | {{decisão/cobrança/score}} | {{SAC no app}} | {{dias}} | {{documento/registro}} | {{papel, nunca o autor da decisão}} | {{suspende/mantém + fundamento}} |

## 7. Seed e roteiro de aceite

| seed | personas_e_estados | idempotente | idioma |
|---|---|---|---|
| {{seed-<modulo>-v1}} | {{incl. persona prejudicada e sem smartphone}} | yes | es-CO |

| passo | persona | ação | resultado_esperado | situação |
|---|---|---|---|---|
| 1 | {{persona}} | {{ação nomeada}} | {{asserção observável}} | {{M<n>-S<nn>}} |

## 8. Aceite e exceções

| persona | aceite_executado | data | executor | resultado |
|---|---|---|---|---|
| {{persona da §3, incl. a que perde}} | {{yes\|no}} | {{YYYY-MM-DD\|—}} | {{champion}} | {{pass\|fail+AC-id}} |

| exceção | tipo | justificativa | regularização_prazo |
|---|---|---|---|
| {{id ou none}} | {{bugfix\|segurança-urgente\|interno-sem-efeito}} | {{requisito/declaração do C}} | {{≤1 rodada se segurança}} |
| none | not-applicable | — | — |

> AGENT: 3 exceções no mesmo módulo reabrem o brainstorm completo. Persona simulada não substitui validação de campo (FDE) antes de regra irreversível; registrar aqui quando exigida: `fde_required: {{yes+motivo\|no}}`.

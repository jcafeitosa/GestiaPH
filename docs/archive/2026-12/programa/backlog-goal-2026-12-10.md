---
title: Backlog consolidado do mapeamento de gaps — 2026-12-10
status: draft
locale: pt-BR
last_updated: 2026-12-10
owner: CEO
---

# Backlog consolidado do mapeamento de gaps — 2026-12-10

**Arquivo completo:** [backlog-goal-2026-12-10.tsv](backlog-goal-2026-12-10.tsv) — 488 linhas, uma por achado, nos 52 módulos. Colunas: `modulo`, `tipo`, `severidade`, `descricao`, `evidencia`, `dono`, `bloqueio`, `verificacao`, `nota`.

## O que este backlog é, e o que não é

É um **triagem**, não uma lista de verdades. Oito agentes leram specs e código e produziram 488 achados. Antes de consolidar, conferi o que pude:

| Verificação | Resultado |
| --- | --- |
| Caminho e linha citados existem no repositório | 427 de 488 sim; 52 sem caminho; 5 apontam para o arquivo local sem commit |
| Conteúdo da evidência conferido linha a linha | **Só 3 confirmados e 1 descartado** |

Ou seja: **a maioria dos 427 ainda não foi revisada no conteúdo.** Há claims que apontam a linha certa mas afirmam coisa errada. Um exemplo já visto: o M52 afirmava que o MQTT aceita acesso anônimo, e `infra/mqtt/mosquitto.conf:4` tem `allow_anonymous false`. Esse foi **descartado**.

Antes de desenvolver qualquer item, o dono do módulo precisa confirmar a evidência. Isso é trabalho da próxima fase, não desta.

## Confirmados por mim

| Módulo | Achado | Evidência | Severidade |
| --- | --- | --- | --- |
| **M36** | O secretário consegue votar. A spec diz que não (✖), mas `hasCouncilShellAccess` inclui `secretario_consejo` | `apps/api/src/auth/roles.ts` (`COUNCIL_SHELL_ROLES`); spec M36 linha 51 | **Alta** |
| **M11** | A mudança de status de tarefa aceita qualquer transição. A máquina de estados da RN-6 não existe | `apps/api/src/modules/operations/store.ts:319` | Média |
| **M9** | A assinatura de checkout assina `reference` e `amountInCents` enviados pelo cliente. O valor não está vinculado a uma cobrança no servidor. Hoje a cartera (M8) não existe, então não há o que vincular | `apps/api/src/payments/wompi-routes.ts:70` | **Alta** (risco de desenho) |

## Descartado

| Módulo | Afirmação | Por que cai |
| --- | --- | --- |
| M52 | MQTT aceita anônimo em `mosquitto.conf:2` | O arquivo tem `allow_anonymous false` na linha 4 |

## Não está na `main`

Cinco achados do **M40** apontam para `apps/web/src/pages/DesktopLoginPage.tsx`, que é um arquivo local sem commit e está incompleto. Eles valem para esse arquivo, não para o código entregue. O arquivo segue fora do git.

## Números

- **Por tipo:** 218 gap, 108 risco, 59 teste, 58 falha, 40 melhoria, 5 doc.
- **Por severidade:** 177 alta entre os 488.
- **Por dono:** CTO 347, CEO 74, asesor 39, CPO 20, ops 8. O dono CTO concentra a maioria porque a maior parte dos achados é de contrato e teste, não de produto.

## Como usar

1. **Não desenvolver direto a partir do TSV.** Cada item de severidade alta precisa primeiro de confirmação do conteúdo.
2. Começar pelos **177 de severidade alta**, na ordem dos módulos da onda 1 (M1, M2, M7, M43, M44), depois pelas ondas 2 e 3 do [plano de retomada](plano-retomada-2026-12-10.md).
3. Itens com dono **asesor** vão ao [pacote do asesor](questionario-asesor-onda1-2026-12-10.md) ou a um pacote novo. Não entram como decisão técnica.
4. Itens com `bloqueio` de gate (G-*) só avançam com o gate, conforme o registro canônico.

## Limites

- Os achados vêm de leitura por modelo (Haiku), não revisada por pessoa.
- A severidade é a atribuída pelo agente, não calibrada por ninguém.
- Este registro não altera nenhuma spec nem gate.

## Verificação dos 173 achados de severidade alta (2026-12-10)

Cada achado de severidade alta foi lido por um **verificador** (Haiku) e revisado por um **crítico** (Opus 5.5, effort low), em pares. Os 173 pares estão alinhados. Resultado em [backlog-verificacao-alta-2026-12-10.tsv](backlog-verificacao-alta-2026-12-10.tsv).

| Estado final | Quantidade |
| --- | ---: |
| Confirmado (verificador e crítico) | 137 |
| Refutado (verificador e crítico) | 15 |
| Inconclusivo (inclui itens de lei, com asesor) | 15 |
| **Em disputa** (crítico discorda do verificador) | 6 |

**Em disputa**, a decidir antes de agir: M10 (store.ts sem unidade ou coeficiente no voto), M13 (T-1..T-16 sem teste de partida dobrada), M22 (frase "planejado; nada implementado" que não existe na spec), M27 (projeção cross-tenant que existe como desenho, falta só o mecanismo de leitura), M45 (tesorero no voto de aprovação, arquivo citado errado), M52 (delimitação M52/M21 que o verificador não confirmou).

**Correções aos vereditos do verificador** que o crítico trouxe: as 15 refutações estão confirmadas, incluindo M5 (PQRS-DEN roteia para M25, não M5) e M35 (month-close responde 403 sem papel de leitura, não 501 sempre). Vários números de linha citados estavam deslocados; o conteúdo, quando confere, não mudou o veredito.

**Limite:** a verificação é de conteúdo nas linhas citadas. Provas de ausência por `git grep` foram aceitas sem releitura completa, conforme o crítico do grupo 3 registrou.

---
title: Plano de retomada do desenvolvimento (goal do programa)
status: accepted
locale: pt-BR
last_updated: 2026-12-10
owner: CEO
approval: rumo aprovado pelo owner em 2026-12-10 (ondas, decisões em lote, fila separada do asesor). Meta numérica e datas são proposta e podem ser ajustadas.
---

# Plano de retomada do desenvolvimento

Este documento é o **goal** do programa e o ponto de partida de quem chega agora. Resume o censo de prontidão de 2026-12-10 e o plano de retomada.

## 1. Situação (censo de 2026-12-10)

- 52 módulos (M1–M53, sem M41). **0 estão `pronto`**; todos `bloqueado` ([regra de especificação](../../../specs/modulos/README.md): só `pronto` entra em desenvolvimento por agentes).
- Evidência de código: 0 `real`, 11 `parcial`, 4 `fixture`, 37 `spec-only` ([specs/README.md](../../../specs/README.md)).
- Pelo texto das specs: **587 decisões `D-n` pendentes** (mediana de 11 por módulo; M52 sozinho tem 39) e **394 perguntas abertas**. A maioria das decisões é do CEO, sozinho ou com CFO, CPO, CTO ou COO. Uma parte exige o asesor jurídico, que é externo.
- **45 dos 52 módulos** citam o gate **G-TENANT** como bloqueio.
- Os números vêm de leitura de specs por agentes. Parte das "fatias sem decisão" que eles sugeriram **já estava feita no código** (ex.: Mosquitto sem acesso anônimo, teste 403 de residente em `POST /v1/units`, validação de `guest_count`). Conferir no código antes de propor qualquer fatia.

## 2. Diagnóstico

Destravar módulo por módulo não escala: 587 decisões a 5 minutos cada somam cerca de 50 horas só do CEO, além do asesor. Várias decisões se repetem entre módulos (papéis, Ley 1581, retenção e auditoria, dinheiro e DIAN, notificações). Por isso:

1. **Decisões transversais em lote.** Agrupar as `D-n` por tema; uma decisão do CEO fecha a mesma questão em vários módulos.
2. **Fila separada para o asesor.** As `D-n` jurídicas vão num pacote único com prazo, sem bloquear o que depende só do CEO.
3. **`pronto` por fatia funcional** (ex.: "abertura de PQRS"), com zero decisão bloqueante *daquela fatia*. **Mudança de regra: depende de aprovação do CEO** e ainda não foi decidida.

## 3. Meta (proposta, ajustável)

Até **2027-03-31**: 8 módulos que já têm código (M1, M2, M7, M36, M44, M43, M11, M5) em estado `pronto` e com evidência `real`, e o G-TENANT resolvido pelo CEO.
Medição, a cada censo: módulos `pronto` ≥ 8, módulos `real` ≥ 8, decisões bloqueantes desses 8 = 0.

## 4. Ondas

| Onda | Módulos (decisões pendentes) | Por quê | Quem decide |
| --- | --- | --- | --- |
| **0** (1 semana) | G-TENANT e decisões transversais (papéis, auditoria) | 45 módulos dependem do G-TENANT | Só CEO |
| **1** | M43 (3), M2 (5), M44 (5), M1 (6), M7 (6) | Já têm código e RLS; M1 e M2 são a base de identidade e unidades | CEO; asesor em M1 (coeficientes) e M44 (obrigações legais) |
| **2** | M36 (7), M11 (9), M4 (10), M5 (10), M33 (10) | Código parcial com teste de isolamento; núcleo operacional | CEO e COO; asesor em M5 (prazos), M36 (validade de voto), M4 (dados de terceiros) |
| **3** | M8 (4), M35 (8), M21 (12), M3 (16) | M8 tem muito valor e poucas decisões, mas toca dinheiro e vem depois da base estável | CEO e CFO; asesor em M8 (cobrança e juros) e M3 (biometria) |

Reserva se a onda 3 travar no asesor: M46, M47, M37 e M48.

## 5. G-TENANT (estado canônico: `en progreso`, decidido pelo CEO em 2026-12-10; antes `abierto`)

Motivo registrado em [decisoes-autonomas.md](gates/decisoes-autonomas.md): "faltam prefixo Redis/MQTT, cobertura de todas as tabelas de domínio e CI verde comprovada".

**Verificado em 2026-12-10:**
- As 21 tabelas com `coproperty_id` têm RLS ativo (0 sem RLS).
- O papel `gestiaph_app` não é superuser e não ignora RLS.
- O job `tenant-rls` (Postgres real) passou nos PRs #49, #52 e #53.
- O MQTT usa `allow_anonymous false` e ACL por `coproperty_id` (configuração).
- O código não usa Redis.

**Risco residual:** o RLS não está em modo `FORCE`. O papel dono do banco ignora RLS, e o isolamento depende de cada consulta passar por `withTenantContext`. Acesso direto ao `db` em tabela de tenant ignoraria o isolamento. **Verificação (faixa livre, 2026-12-10):** a guarda estática não encontrou acesso direto fora de 3 usos legítimos documentados (`tenant/invitations.ts` via função `SECURITY DEFINER`, e as funções de reset de dev em `operations/store.ts` e `governance/store.ts`). A guarda é uma heurística por regex e **não pega** alias de import, cliente obtido de outro módulo nem SQL em string. Ela reduz o risco, mas não o elimina.

**Opções para o CEO:** (a) `en progreso` já; (b) `cumplido` com escopo redefinido (Redis como condição futura, com gatilho no primeiro uso). Falta, para (b): inventário automatizado de RLS em CI, prova de que o pool usa `SET LOCAL`, teste de isolamento MQTT em CI e o console SAC-L0 (C10), que fica fora do RLS.

## 6. Faixa livre (agentes, sem decisão do CEO)

Trabalho que não depende de nenhuma `D-n`, em branch própria (`chore/retomada-faixa-livre`), sem commit até o CEO pedir. **Estado em 2026-12-10:** itens 1 a 5 executados; suíte da API 320 pass, 0 fail com banco, 168 pass, 0 fail sem banco; `tsc` limpo.

1. **Feito** — `apps/api/src/tenant/rls-inventory.test.ts`: toda tabela com `coproperty_id` tem RLS e policy (hoje 21 de 21); guarda estática contra acesso direto ao `db`. Verificado por mutação: falha se uma tabela ficar sem RLS ou sem policy. Não cobre a *correção* da policy (uma `USING true` passaria), nem INSERT/UPDATE/DELETE.
2. **Feito** (no mesmo arquivo) — o papel `gestiaph_app` não é superuser nem ignora RLS; sem contexto de tenant, SELECT retorna 0 linhas em todas as tabelas.
3. **Parcial** — `apps/api/src/tenant/mqtt-isolation.test.ts`: configuração estática e acesso anônimo rejeitado (CONNACK rc=5 contra o broker de dev). **Falta** o teste cross-tenant ao vivo (exige credenciais de dois tenants) e um job de CI com Mosquitto (`.github` é do CODEOWNERS). O MQTT segue **sem TLS** (`listener 1883` em texto puro), o que o G-STAGING exige desde o primeiro deploy.
4. **Feito** — [fila-decisoes-2026-12-10.md](fila-decisoes-2026-12-10.md) e `.tsv`: 586 decisões (M2 caiu de 5 para 4), por tema e por dono; pacote do asesor com 120 decisões; as 24 da onda 1 listadas por extenso.
5. **Feito** — [matriz-spec-codigo-2026-12-10.md](matriz-spec-codigo-2026-12-10.md): 16 módulos, com o drift entre spec e código. Não revisada por pessoa; amostra de 6 afirmações conferida.
6. Relatório dos estados de gate duplicados, sem alterar nenhum (pendente).

## 7. Modelos e papéis

| Papel | Modelo | Observação |
| --- | --- | --- |
| Coleta, extração, testes | Haiku 5.5, sem `effort` explícito | A ferramenta de agentes não tem "auto": omitir é o padrão |
| Brainstorm, planejamento, orquestração | Opus 5.5 | A sessão principal precisa estar em Opus (`/model`) para orquestrar nele |
| Volume e rascunho barato | Gratuitos: `openrouter/free` (omp) e `opencode/subq-savant-1.4-free` (opencode) | Testados em 2026-12-10; sem garantia de disponibilidade |
| Judge (parecer) | JEV via OpenRouter ou OpenCode | [omp-modelos-jev.md](omp-modelos-jev.md). Parecer não é decisão do CEO. Em 2026-12-10 o JEV 1.13-free não rodou por falta da chave de API do OpenCode |

## 8. Cadência de acompanhamento (loop, a ativar com aprovação do CEO)

Semanal; diária só durante a onda 0. A cada ciclo, verificar:
- decisões pendentes por onda e por dono (variação da semana);
- estado de G-TENANT e dos gates da onda;
- módulos `pronto` e evidência `real` contra a meta;
- job `tenant-rls` e inventário de RLS;
- itens da faixa livre concluídos, com link da evidência;
- pacote do asesor: enviado, respondido, atrasado.

O loop **não decide nada**: gera uma lista curta para o CEO.

## 9. Riscos

1. **Gargalo no CEO.** Mitigação: sessões de decisão por tema, com horário marcado.
2. **Asesor externo sem prazo.** Trava M5, M36, M8 e M3. Mitigação: pacote único com prazo; reordenar as ondas pelo que depende só do CEO.
3. **Spec divergindo do código.** Agentes propõem o que já existe. Mitigação: matriz spec↔código e `bun run docs:check` (avisa referências `arquivo:linha` obsoletas).
4. **Falsa segurança em RLS.** Confundir "CI verde" com "todas as tabelas cobertas e todo acesso passando pelo contexto". Mitigação: itens 1 e 2 da faixa livre.

## 10. Decisões que continuam com o CEO

| # | Decisão | Estado |
| --- | --- | --- |
| 1 | Estado canônico do G-TENANT (opções do item 5) | **decidido em 2026-12-10: `en progreso`** |
| 2 | Aprovar o `pronto` por fatia funcional (seção 2, item 3) | pendente |
| 3 | Confirmar ou ajustar a meta e a data (seção 3) | pendente |
| 4 | Ativar o loop semanal (seção 8) | pendente |
| 5 | O que é o "code mode" pedido na sessão de 2026-12-10 | a esclarecer |

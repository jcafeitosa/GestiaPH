---
modulo: M57
estado: planejado
completude: 8
dono: DB
prioridade: P2
---

# M57 Redacción asistida de actas y convocatorias con revisión humana: spec técnica (rascunho)

> **Estado auditado (2026-12-12):** `planejado` · 8% · P2 · dono DB — [índice único de módulos](../../modulos/README.md). Sem código; só produtor de rascunho do M46 com aprovação humana. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Estado de preparação: `documentado` (rascunho). Não é `pronto`: debate de 15 papéis pendente, decisões `D-n` pendentes de asesor e CEO.
Estado de evidência: `spec-only`.
Estende: M10 (asambleas), M46 (secretaría de asamblea), M19 (IA y canales). Usa ADR-008 (IA assistants).

Gates:
- G-IA: `aberto`. Bloqueia qualquer chamada de IA em dado de conjunto.
- G-LEGAL-ASM: `aberto` (sem dictamen). Bloqueia validade jurídica de acta e convocatoria.
- G-TENANT: `aberto`.

Fontes:
- Concorrência: Edifia (IA para actas, plano pago) e ConjuntosApp ([oportunidades-concorrencia-2026-12.md](../../product/oportunidades-concorrencia-2026-12.md)).
- Módulos: [M10](../modulos/M10-asambleas.md), [M46](../modulos/M46-secretaria-asamblea.md), [M19](../modulos/M19-ia-canales.md), [ADR-008](../../architecture/adr/ADR-008-ia-assistants.md).

## 1. Escopo

Entra:
- Geração de **borrador** de convocatoria, orden del día y acta a partir de dados já registrados em M10 (quórum, votaciones, asistentes, decisiones).
- Versão do borrador, comparação com a versão anterior e marca de cada trecho gerado pela IA.
- Aprovação obrigatória por humano com papel de secretario o presidente, antes de publicar ou firmar.
- Registro de qué fuente de dado originou cada frase.

Não entra: decisão automática de conteúdo; firma (M36); validade jurídica da acta (asesor); transcrição de audio em tempo real (ver M46 para gravação, se aplicável); acta canônica `acta_draft` do M10 (RF-121, reconciliação 2026-12-14: o M57 gera rascunho assistido em `minutes_drafts` próprio e, ao aprovar, materializa o `acta_draft` do M10 — nunca publica acta por conta própria).

Público: secretario, presidente del consejo, administradora (secretaría), asesor jurídico (revisa).

Jurisdição: `CO`. Formatos e requisitos de acta e convocatoria vêm da Ley 675 de 2001 e do reglamento `[PENDENTE-ASESOR]`.

Épica: E6 (com M46). `[PENDENTE-CEO]`.

## 2. Bloqueios

- G-IA: política de uso de IA, modelo, retenção de prompt e região de processamento aprovadas. Sem isso, nenhuma chamada.
- G-LEGAL-ASM: asesor define quais campos são obrigatórios e quais não podem ser gerados.
- G-TENANT: prompts só recebem dados do próprio tenant.

## 3. Atores e permissões

| Ação | Secretario | Presidente | Administradora | Residente |
| --- | --- | --- | --- | --- |
| Gerar borrador | ✔ | ✔ | ✔ própria cartera | ✖ |
| Editar borrador | ✔ | ✔ | ✖ | ✖ |
| Aprovar e publicar | ✔ com presidente | ✔ | ✖ | ✖ |
| Ver fonte de cada trecho | ✔ | ✔ | ✔ | ✖ |

## 4. Histórias e regras de negócio

- US-1: Como secretario, quiero un borrador de acta a partir de lo que ya registré, para no redactar desde cero.
- US-2: Como presidente, quiero ver de dónde sale cada frase, para firmar con seguridad.
- RN-1: Todo texto gerado por IA é marcado como `borrador_ia` até aprovação humana. Publicação sem aprovação é bloqueada.
- RN-2: A IA não inventa dado. Campo sem fonte em M10 aparece como lacuna, não como texto gerado.
- RN-3: Aprovação registra quem, quando e a versão aprovada (imutável).
- RN-4: Prompt e resposta são guardados no tenant, com retenção `[PENDENTE-ASESOR]`. Dado de residente é mascarado antes do envio ao modelo.
- RN-5: Acta gerada não substitui o libro de actas oficial; o documento final é o aprovado e firmado.

## 5. Modelo de dados (planejado)

| Tabela | Colunas-chave | Tenant | PII | Observações |
| --- | --- | --- | --- | --- |
| `minutes_drafts` | id, coproperty_id, meeting_id, kind (`convocatoria`/`orden_dia`/`acta`), version, status (`borrador_ia`/`en_revision`/`aprobado`), body, created_by_run | sim | sim (nombres en acta) | Versão imutável após aprovação |
| `minutes_draft_sources` | id, draft_id, span_start, span_end, source_table, source_id | sim | não | Rastro de fonte por trecho |
| `ai_runs` | id, coproperty_id, purpose, model_id, input_hash, output_ref, created_at, retention_until | sim | sim (mascarado) | Já previsto em M46 |

Restrição: `UNIQUE (draft_id, version)`. Aprovado não pode ser editado (trigger de banco).

## 6. API (planejada)

| Método | Caminho | Papel | Resposta / erros |
| --- | --- | --- | --- |
| POST | `/v1/meetings/:id/minutes-drafts` | secretario, presidente | 201 `borrador_ia`; 409 `MEETING_NOT_CLOSED`; 503 `AI_DISABLED` se G-IA fechado |
| PATCH | `/v1/minutes-drafts/:id` | secretario, presidente | 200 (vira `en_revision`); 409 se aprovado |
| POST | `/v1/minutes-drafts/:id/approve` | presidente (com secretario) | 200; 422 `LACUNAS_PENDENTES` |
| GET | `/v1/minutes-drafts/:id/sources` | secretario, presidente, administradora | 200 |

## 7. Eventos

- `minutes.draft.generated` (produtor: M57; consumidor: M37 auditoria).
- `minutes.draft.approved` (produtor: M57; consumidores: M10, M36 para firma, M38 para arquivo no Drive do conjunto).

## 8. Requisitos não funcionais

- Latência de geração: não crítica; job assíncrono com status.
- Sem treinamento do modelo com dados do conjunto (requisito de contrato).
- Fuso `America/Bogota`; texto es-CO.
- Custo: limite por tenant e por mês (`AiRun` budget) `[PENDENTE-CFO]`.

## 9. Estado real no repo

- M10 e M46 em `spec-only`. Não há geração de acta no repo.
- ADR-008 e M19 descrevem IA geral, sem o caso de acta com aprovação obrigatória.

## 10. Testes (planejados)

- T-1 (RN-1): publicar sem aprovação retorna 409.
- T-2 (RN-2): campo sem fonte vira lacuna e não aparece como texto afirmado.
- T-3 (RN-3): versão aprovada não pode ser editada.
- T-4 (RN-4): dado de residente é mascarado no prompt (teste com fixture).
- T-5 (tenant): prompt de tenant A não contém dado de tenant B.
- T-6 (G-IA): com flag desligada, a rota retorna 503 e nenhuma chamada sai.

## 11. Debate e decisões

Debate de 15 papéis: **pendente**.

| Papel | Ponto de partida |
| --- | --- |
| CEO | Entra só depois do piloto e com revisão humana. |
| CTO | Job assíncrono, prompt versionado, sem treino. |
| SD / SA | Versões imutáveis e rastro de fonte. |
| DP | Mascaramento antes do modelo. Retenção do prompt. |
| CPO | Popular entre administradores; valor depende de confiança. |
| CFO | Custo por geração; limite por tenant. |
| COO | Secretario precisa de revisão rápida. |
| CMO / CCO / CCS / CSO / CHRO | Sem impacto nesta fase. |
| Legal | Revisão obrigatória; validade da acta é do asesor. |
| Crítico | Risco: acta com conteúdo inventado assinada. Mitigação: RN-2 e RN-1. |

Decisões:

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Entra antes ou depois do piloto | Reanálisis, pergunta 4 | pendente CEO |
| D-2 | Modelo e região de processamento | G-IA | pendente CEO |
| D-3 | Campos obrigatórios de acta e convocatoria que a IA nunca gera | G-LEGAL-ASM | pendente asesor |
| D-4 | Retenção de prompt e resposta | DP | pendente asesor |

## 12. Perguntas abertas

- Q-1 (asesor): quais trechos de acta e convocatoria podem ser redigidos por IA e quais devem ser sempre humanos? (D-3)
- Q-2 (CFO): limite de custo por tenant. `[PENDENTE-CFO]`
- Q-3 (CEO): entra no piloto? (D-1)

## 13. Riscos e dependências

1. Dependência de G-LEGAL-ASM e G-IA.
2. Alucinação em acta: mitigada por RN-2 e rastro de fonte.
3. Confiança excessiva do secretario na revisão.
4. Custo de geração crescendo sem limite.
5. Dados de residente enviados a modelo: mitigado por RN-4.

## 14. Fora de escopo

- Transcrição de reunião em tempo real: não especificada.
- Assinatura da acta: M36.
- Validade jurídica: asesor.

## 15. Backlog (proposto)

| ID | Tarefa | Épica | Gate |
| --- | --- | --- | --- |
| M57-1 | Parecer sobre D-3 y D-4 | — | G-LEGAL-ASM |
| M57-2 | Política de IA e modelo (D-2) | — | G-IA |
| M57-3 | Modelo de drafts e fontes, com imutabilidade (T-3) | E6 | G-TENANT |
| M57-4 | Geração com mascaramento (T-4, T-5, T-6) | E6 | G-IA |
| M57-5 | Fluxo de aprovação e bloqueio de publicação (T-1, T-2) | E6 | G-LEGAL-ASM |

## Matriz de partes, aceite e testes (frente C, 2026-12-12)

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Secretario | borrador sem redactar do zero | gerar/editar borrador com fonte por trecho | revisar antes de aprovar; lacuna não vira texto | borrador e fontes | edição | — | apontar trecho sem fonte |
| Presidente | firmar com segurança | ver fonte de cada frase; aprovar com secretario | não publicar sem aprovação registrada | borrador, fontes, versão aprovada | aprovação/publicação | — | recusar assinatura |
| Residente/copropietario | acta fiel ao decidido | acta aprovada acessível; dado mascarado no prompt | — | acta publicada | assembleia (decisões) | cuota (D20) | PQRS/SAC (D21), impugnação legal |
| Administradora | convocatorias/actas da carteira | gerar borrador da própria cartera | não aprovar nem publicar | borrador e fontes | — | — | apontar erro de fonte |
| Asesor jurídico | validade do libro de actas | parecer G-LEGAL-ASM | acta IA não substitui libro oficial | versão aprovada imutável | validade formal | — (honorário via condomínio) | — |
| Plataforma (GestiaPH) | IA assistiva, nunca decisora | — | mascarar PII, flag G-IA fail closed, retenção no tenant | métricas sem conteúdo | modelo/política de IA | custo do modelo | — |

### Aceite e testes numerados

US-M57-1 secretario gera borrador de acta a partir do registrado. **Aceite:** todo texto IA é `borrador_ia` até aprovação humana registrada; campo sem fonte vira lacuna; publicação sem aprovação é bloqueada.

- T-M57-1 publicar sem aprovação retorna 409 (= T-1 da §10).
- T-M57-2 campo sem fonte vira lacuna, sem texto afirmado (= T-2).
- T-M57-3 versão aprovada imutável (= T-3).
- T-M57-4 PII mascarada no prompt com fixture (= T-4).
- T-M57-5 cross-tenant: prompt de A sem dado de B (= T-5).
- T-M57-6 flag G-IA desligada retorna 503 sem chamada externa (= T-6); seed es-CO: borrador demo com fontes fictícias.

# Revisão DoR retroativa: módulos em desenvolvimento ativo (2026-12-11)

Autor: CPO (thread "Montar equipe de especificação dos módulos"). Revisores: subagentes `sonnet`, somente leitura. Critério: [esteira-pre-desarrollo.md](../programa/esteira-pre-desarrollo.md), Definition of Ready, 11 itens.

Pedido do CEO: dar "pronto" retroativo aos módulos já em desenvolvimento, para as frentes não pararem. **Resultado: nenhum dos 12 módulos está PRONTO.** Os motivos comuns estão abaixo. Cada revisor escreveu o relatório completo em `/tmp/dor/<ID>.md` (fora do repo). Os pontos que valem para todos ficam aqui.

| ID | Veredito | Lacunas | Principais achados |
| --- | --- | --- | --- |
| M18 | PRONTO COM LACUNAS | 7 | `unit` existe (migração 0003, `schema.ts:260`) mas a spec diz que não; faltam índices; RN sem fonte; gates G-TENANT e G-LEGAL-COBRANZA divergem do canônico |
| M19 | PRONTO COM LACUNAS | 9 | `tools.ts:35` e stubs OpenBot não existem como descritos; registro de conflitos `M10a19.md` inexistente; D-2 e D-9 marcadas `pendente CEO` e `aceita` ao mesmo tempo; falta idempotência de envio e `ai_run` |
| M11 | PRONTO COM LACUNAS | 9 | modelo contraditório (`work_task` aceito na D-2, `work_order` nos testes T-6/T-7); spec diz que `work_task` não existe, mas existe (`schema.ts:1028`); página citada não existe |
| M52 | BLOQUEADO | 13 | `supervisor_seguridad` existe (`roles.ts:21`); `allow_anonymous` é `false` hoje (`mosquitto.conf:10`); `oncall_contact` já existe (migração 0029); mais de 30 D-n pendentes sem marca nem prazo |
| M39 | BLOQUEADO | 11 | três gates divergem do canônico; ADR-007 `proposed` na spec e `accepted` no arquivo; sem `US-n`; tabelas sem chave de tenant; eventos sem entrega |
| M16 | BLOQUEADO | 8 | G-TENANT diverge; Q-5 bloqueia M16-1; `jurisdiction_rule` já existe (`schema.ts:708`) com colunas diferentes |
| M53 | BLOQUEADO | 12 | cinco gates divergem do canônico; T-11 e T-12 duplicados e RN-28 corrompida; limiares em `numeric` e não `amount_minor`; `payment_hold` sem idempotência |
| M44 | PRONTO COM LACUNAS | 7 | D-1 e D-4 aceitas mas listadas como pendentes; T-1 contradiz D-4; caminhos de página errados |
| M34 | PRONTO COM LACUNAS | 8 | estado deveria ser `parcial` (`audit-trail/domain.ts` com cadeia de hash); `platform_support` existe (`roles.ts:8`) |
| M10 | PRONTO COM LACUNAS | 9 | cabeçalho `spec-only`, mas há `assembly/domain.ts`; afirma ausência de `country_code` e outbox, o que é falso; falta a tabela `convocation` |
| M46 | PRONTO COM LACUNAS | 9 | `acta_draft` sem `created_by` exigido pela RN-5a; estados do rascunho divergem entre M10 e M46; RN-2 citada e inexistente |
| M32 | PRONTO COM LACUNAS | 10 | trata M43 como stub, mas o portal já está implementado (`schema.ts:1287`); `common_area_income` sem rota; eventos sem produtor nem entrega |

## Problemas comuns

1. **Parecer ausente (item 9).** Nenhum dos 12 tem parecer de `critic` ou `qa-spec` em `docs/revisao/`. Só existem pareceres de M36 e ONB-1.
2. **Gates divergentes (item 8).** G-TENANT aparece como `abierto` em várias specs. O registro canônico, `docs/programa/gates/decisoes-autonomas.md`, diz `en progreso`, e `critico-consolidado.md` diz `cumplido`. A regra é: vale o registro canônico.
3. **Decisões sem marca nem prazo (item 10).** Nenhuma D-n pendente tem prazo. Só M10 D-15 e M19 D-20 e D-19 (M53) têm a marca `[DECIDIDO-CEO…]`. As demais decisões aceitas dizem "delegada pelo dono ao coordenador". Ação: o CPO aplica `[DECIDIDO-CEO 2026-12-11, revogável]` nas D-n que o CEO já decidiu, em `decisoes-ceo-2026-12-10.tsv`.
4. **Citações de linha vencidas (item 7).** `critico-consolidado.md` tem 269 linhas, não as citadas. As citações de código também estão deslocadas. Ação: `spec-writer-tecnico` troca por referência estável (path e símbolo) em vez de número de linha.
5. **Métricas no PRD (item 1)** ausentes nos 12.
6. **Textos es-CO (item 11).** Nenhum tem revisão registrada. Só M46 lista textos de UI.
7. **Estado de evidência (item 7).** Várias specs dizem `spec-only` ou `fixture` onde já há código de domínio ou tabela persistida.

## Decisão de escopo desta revisão

Não marquei nenhum módulo como `pronto`. O pedido era dar pronto retroativo, mas o DoR não passa e marcar sem o critério seria alterar o estado sem evidência. Pedido de decisão ao CEO: aceitar que os PRONTO COM LACUNAS entrem em desenvolvimento enquanto as lacunas são corrigidas, como a regra de 2026-12-10 já permite para módulos sem gate `pronto`. Isso mantém o trabalho das frentes sem fingir que a spec está completa.

## Próximos passos

1. `spec-writer-tecnico` corrige as lacunas de cada módulo, começando por M11, M52, M39 e M53 (BLOQUEADO).
2. `qa-spec` (sonnet) revisa de novo e grava o parecer em `docs/revisao/2026-12-11-qa-spec-<ID>.md`.
3. `critic` grava o parecer por módulo.
4. CPO reaplica o DoR e só então marca `pronto`.

# Limpeza do repositório, 2026-12-16

Estado após a rodada da thread "Limpar issues e PRs abertos do repositório".

## PRs mergeados (CI verde, sem conflito)
#1032, #1031, #1029, #1027, #1026, #1025, #1023, #1022, #1006, #1012, #1009, #1028.

## PRs fechados
- #1015 (draft): duplicado de #1012, que cobre o mesmo escopo (#286). Fechado com comentário.

## Issues fechadas
- #1017: resolvida por #1023 (docs:check, órfãos).
- #1021: resolvida por #1026 (chave apt expirada).

## Docs
- docs/index.md ganhou links para docs/312-kpis-operativos.md e para os gates G-LEGAL-COMMS-HORARIO e G-RETEN-VISITAS-COLAB, que estavam órfãos após os merges. docs:check voltou a passar.

## PRs pendentes com o dono
| PR | Motivo | Dono |
|---|---|---|
| #1035 | CI vermelho (2 checks) | feat/usted-es-co-complete |
| #1019 | CI vermelho (3 checks) e desatualizado | d1-m6-relay-desligado-padrao |
| #963 | Conflito com a main | feat/configuracoes-openbot-fatia1 |
| #1030 | Migração 0154: fila do CTO, sem merge fora da fila | feat/migration-0154-renum |
| #1036, #1008 | Checks em execução | docs/311, docs/adr-009 |
| #1018, #1011, #1010, #1014, #1013, #1003, #1001, #1000 | Desatualizados | respectivos donos |
| #1007, #1024, #1034 | Draft ligados ao Baileys (#1007) | devbuilder |
| #974, #970, #979, #998, #1002, #1005 | Draft ou pendentes | respectivos donos |
| #855 | release-please | CTO, depois do CI |

Os donos foram avisados em comentário em cada PR acima. PRs desatualizados sem resposta serão fechados com comentário após o fim da rodada, podendo ser reabertos.

## Branches
- Remotas com commits únicos: não apagadas. Ficam com o dono.
- Branches de PRs mergeados: o GitHub já as removeu.
- fix/gph-980-realip-v2 e docs/m3-d3-topico-mqtt (sem commits fora da main): a remoção foi recusada pelo proxy (403). Ficam para o CTO apagar.

## Issues de segurança
Nenhuma fechada sem evidência de correção na main (#943, #633, #581, #286 seguem abertas).

## Pendências
- #1000 fecha como duplicado de #1035 assim que #1035 mergear.
- Validação da main no compose local (Mac): em andamento, resultado no relatório final.

## Salvamento do trabalho da pasta do Mac
- #1038 (draft): salva o estado não commitado de ci-self-hosted-v2 em wip/ci-self-hosted-v2-salvo-2026-12-16 (commit e5cae77, 67 arquivos). Ficou em conflito com a main; decidido não resolver agora. Pendência do dono da ci-self-hosted-v2: reaproveitar ou descartar. worktrees/ ficou de fora (checkout aninhado).

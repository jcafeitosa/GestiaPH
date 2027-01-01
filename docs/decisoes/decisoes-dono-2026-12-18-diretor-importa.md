# Decisão — diretor importa só unidades e pode delegar esse poder

Registro versionado da decisão do dono/CEO sobre quem importa unidades no directorio (M1). Substitui a referência ao trecho do M2 que já não existe no HEAD.

> **Status: pendente de confirmação escrita do dono (registro de 2026-12-18).** O teor abaixo vem de resumo do CTO fora do repositório, não verificável aqui; transcrição não conferida. Enquanto o dono não confirmar por escrito, o alcance do import do diretor (só unidades), a delegação do poder de importar e a condição de merge do §6 ficam registrados como pendentes, não como decisão verificada. O código ainda diverge (§4). Mecanismo da delegação (tela, auditoria, revogação): a especificar na spec do M1.

## 1. Pergunta de decisão

Resumo da pergunta, não transcrição (origem: registro interno do CTO, fora do repositório, não verificável aqui): manter a decisão de 2026-12-10 (diretor cria, edita e importa unidades) ou revogar o poder de importar. O objeto é a importação de unidades pelo CSV de onboarding (`POST /v1/onboarding/imports`).

A delegação não consta da pergunta registrada. Ela aparece na resposta registrada (§2).

## 2. Resposta do dono

Resumo da resposta atribuída ao dono (2026-12-18, por voz; origem: registro interno do CTO, fora do repositório, não verificável aqui; transcrição não conferida). Pendente de confirmação escrita do dono.

Texto registrado (registro interno do CTO, fora do repositório; não é citação literal verificada em gravação ou transcrição):

> o diretor é a pessoa com a credencial mais alta da administradora; deve ter o poder de importar unidades e pode delegar esse poder a outra pessoa.

Segunda resposta, sobre o alcance do import (2026-12-18, por voz; origem: registro interno do CTO, fora do repositório, não verificável aqui; transcrição não conferida). Pendente de confirmação escrita do dono. Assunto: o que o director pode criar pelo import do M1. Resposta registrada:

> Só unidades.

Sentido registrado pelo CTO (pendente de confirmação escrita do dono): no import, o director cria só unidades; pessoas, vínculos e rascunhos de coeficiente são só do admin_ph, a mesma regra das rotas diretas.

## 3. Origem

- A permissão do diretor para criar, editar e importar unidades vem da decisão do CEO de 2026-12-10.
- Fonte histórica (verificável no git): `dbc3917a1:docs/specs/modulos/M2-acceso-roles.md:58-63` (tabela "Decisiones CEO 2026-12-10"; a linha 63 é "Crear/editar unidades y importar"). Essa tabela saiu do M2 em `c188989a4`, quando o M2 foi reescrito. Em `origin/main` 0487c2d53 (main na data do registro) e no HEAD desta branch, a regra não existe mais no M2. Use este registro como referência, não o trecho antigo.
- Uma restrição de 2026-12-18 (que deixava só admin_ph importar, commit `bb8ff99d9`) foi revertida em `bbe0458cf`, commit anterior à base `16a99f7cd`. Ela não reflete a decisão do dono.

## 4. Efeito no sistema

- Importação de unidades e escrita de unidades (`POST /v1/onboarding/imports`, `POST/PATCH /v1/units`): admin_ph e director. Os três handlers (`handleImportUnits`, `handleCreateUnit`, `handleUpdateUnit`) usam `unitWriteContext` em `apps/api/src/modules/directorio/handlers.ts`.
- As rotas diretas de escrita de persons, coeficientes e versões de coeficiente aceitam só admin_ph. Pela regra registrada no §2 (segunda resposta), ainda pendente de confirmação escrita do dono, a mesma regra valeria no import por CSV: o director importaria só unidades; pessoas, vínculos e rascunhos de coeficiente pelo import seriam só do admin_ph.
- Divergência atual do código: quando o arquivo traz essas colunas, `POST /v1/onboarding/imports` ainda cria person, vínculo e versão de coeficiente em rascunho também quando quem importa é o director. O PR #1153 não muda esse comportamento; a correção está prevista sobre o PR #1158, que reescreve o import, e ainda não foi implementada. Publicar a versão de coeficiente já é só do admin_ph.
- Delegação: regra de delegação registrada pelo CTO, fora do repositório, não verificada aqui. Quem recebe, prazo e alcance estão pendentes de definição na spec do M1, assim como o mecanismo técnico (tela, auditoria, revogação). A spec `docs/specs/modulos/M1-directorio.md` (§3, nota antes da matriz de permissões) registra a mesma pendência.
- Export (D-6), fora desta decisão: o registro in-repo é `docs/product/decisoes.md:38` (`aceita`, CEO, 2026-12-10: `admin_ph` e consejo exportam, com log de auditoria). Este documento não trata do export; o efeito do registro interno de 2026-12-18 sobre `decisoes.md:38` não é verificável aqui.

## 5. Status

- Decisão: pendente de confirmação escrita do dono. O registro de 2026-12-18 é resumo do CTO fora do repositório, não verificável aqui.
- Alcance do import do director (só unidades): registrado pelo CTO em 2026-12-18, pendente de confirmação escrita do dono. Implementação: pendente, prevista sobre o PR #1158.
- Delegação: regra registrada pelo CTO, fora do repositório, não verificada aqui e pendente de confirmação escrita do dono. Mecanismo (implementação e spec de tela, auditoria e revogação): pendente; não há implementação nem spec de delegação até este ponto.
- Export (D-6): não é objeto desta decisão. Registro in-repo: `docs/product/decisoes.md:38` (`aceita`, CEO, 2026-12-10).

## 6. Condição de merge

Registro do CTO, fora do repositório, não verificável aqui (não é fala do dono verificada) e pendente de confirmação escrita do dono:

- Texto não verificado (registro do CTO fora do repositório, transcrição não conferida). Não é permissão de merge.
- Origem: resposta do dono registrada em 2026-12-18, por voz (registro interno do CTO).
- Escopo, resumo do CTO (paráfrase, sem aspas; não é fala do dono): só itens com parecer de crítico APROVADO no HEAD final e todas as verificações exigidas em verde (tsc, testes, openapi:check, biome, drift quando houver migração). Itens bloqueados ou sem parecer ficam fora.
- Ordem de merge (registro interno do CTO, fora do repositório, não verificável aqui): "Ordem de merge: o conflito de número de migração (0155 em outras branches) precisa ser reconciliado antes de qualquer merge que traga migração." **Não se aplica a esta branch**: ela não traz migração (`git diff --stat 0487c2d53 HEAD -- apps/api/db/migrations` vazio, verificável no git). Se a branch ganhar migração, a condição volta a valer antes do merge.

## 7. Confirmação do dono (chamada de voz, 2026-12-18)

- Na chamada de voz, o assistente (Claude) perguntou ao dono se devia registrar a decisão da seção 2 (primeira resposta) com a confirmação dele por escrito, ou manter como estava. A resposta do dono, na mesma chamada, foi: "Sim, documento e tudo."
- O que isso confirma: que o dono quer essa decisão documentada no repositório, com a confirmação de voz registrada aqui.
- O que isso não confirma: não existe assinatura ou texto escrito do dono nesta data. A transcrição da chamada não foi conferida palavra por palavra, e a regra de delegação da seção 4 continua sem verificação no repositório.
- Confirmação escrita do teor (o que o diretor pode importar): pendente. Sem ela, o alcance do import e a delegação ficam como pendentes neste registro.
- Efeito no PR #1153: a linha "Importar CSV/Excel" da matriz de permissões da spec `docs/specs/modulos/M1-directorio.md` marca o diretor como `pendente` (hoje o código aceita o director no import e cria pessoas, vínculos e rascunho de coeficiente), com a divergência atual do código indicada, e a delegação aparece como nota pendente de especificação.

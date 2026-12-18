# Decisão — diretor importa unidades e pode delegar esse poder

Registro versionado da decisão do dono/CEO sobre quem importa unidades no directorio (M1). Substitui a referência ao trecho do M2 que já não existe no HEAD.

> **Status (2026-12-18):** decidida pelo dono/CEO, por voz (transcrição não conferida). Delegação do poder de importar: **a especificar** (não está especificada nem implementada; escopo, auditoria, revogação e quem recebe a delegação ficam para a spec do M1).

## 1. Pergunta de decisão

Resumo da pergunta feita ao dono (não é transcrição): quem pode importar unidades pelo CSV de onboarding (`POST /v1/onboarding/imports`), só o admin_ph ou também o diretor da administradora? E o diretor pode delegar esse poder a outra pessoa?

## 2. Resposta do dono

Resumo da resposta do dono (2026-12-18, por voz; transcrição não conferida).

Texto registrado (registro interno do CTO, 2026-12-18, linha da resposta do dono; não é citação literal verificada em gravação ou transcrição):

> o diretor é a pessoa com a credencial mais alta da administradora; deve ter o poder de importar unidades e pode delegar esse poder a outra pessoa.

## 3. Origem

- A permissão do diretor para criar, editar e importar unidades vem da decisão do CEO de 2026-12-10.
- Fonte histórica: `dbc3917a1:docs/specs/modulos/M2-acceso-roles.md:58-63` (tabela "Decisiones CEO 2026-12-10"; a linha 63 é "Crear/editar unidades y importar"). Essa tabela saiu do M2 em `c188989a4`, quando o M2 foi reescrito. Em `origin/main` 0487c2d53 (main atual) e no HEAD desta branch, a regra não existe mais no M2. Use este registro como referência, não o trecho antigo.
- Uma restrição de 2026-12-18 (que deixava só admin_ph importar, commit `bb8ff99d9`) foi revertida em `bbe0458cf` na mesma branch. Ela não reflete a decisão do dono.

## 4. Efeito no sistema

- Importação de unidades e escrita de unidades (`POST /v1/onboarding/imports`, `POST/PATCH /v1/units`): admin_ph e director. Os três handlers (`handleImportUnits`, `handleCreateUnit`, `handleUpdateUnit`) usam `unitWriteContext` em `apps/api/src/modules/directorio/handlers.ts`.
- Persons, coeficientes e versões de coeficiente continuam só para admin_ph.
- Delegação: o diretor pode delegar o poder de importar a outra pessoa. Este registro não define o mecanismo. Ele vai para a spec do M1, com escopo, auditoria e revogação.

## 5. Status

- Decidida: sim, pelo dono/CEO em 2026-12-18.
- Delegação: **a especificar**. Não há implementação nem spec de delegação até este ponto.

## 6. Condição de merge

Decisão separada do dono/CEO, da mesma data. Não faz parte da resposta da seção 2.

- Frase literal do dono: "Tudo que tiver passando verde após o crítico pode ser feito o push e o merge."
- Origem: decisão do dono registrada em 2026-12-18, por voz.
- Escopo: somente itens com parecer de crítico APROVADO no HEAD final e verificações exigidas em verde (tsc, testes, openapi:check, biome, drift quando houver migração). Itens bloqueados ou sem parecer não entram.

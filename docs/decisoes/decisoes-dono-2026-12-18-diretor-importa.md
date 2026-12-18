# Decisão — diretor importa unidades e pode delegar esse poder

Registro versionado da decisão do dono/CEO sobre quem importa unidades no directorio (M1). Substitui a referência ao trecho do M2 que já não existe no HEAD.

> **Status (2026-12-18):** decidida pelo dono/CEO, por voz (transcrição não conferida). Delegação do poder de importar: **a especificar** (não está especificada nem implementada; escopo, auditoria, revogação e quem recebe a delegação ficam para a spec do M1).

## 1. Pergunta de decisão

Resumo da pergunta, não transcrição (registro interno do CTO, `decisoes-dono.md`, linha 518): manter a decisão de 2026-12-10 (diretor cria, edita e importa unidades) ou revogar o poder de importar. O objeto é a importação de unidades pelo CSV de onboarding (`POST /v1/onboarding/imports`).

A delegação não consta da pergunta registrada (linha 518). Ela aparece na resposta registrada (linha 519).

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
- Escrita de persons, coeficientes e versões de coeficiente só para admin_ph; a leitura segue o que o código define (readContext).
- Delegação: regra fixada pelo dono em `decisoes-dono.md`, linha 553 (bloco "acatar as sugestões do CTO", 2026-12-18, por voz; transcrição não conferida): quem pode receber = pessoa cadastrada na administradora, uma pessoa por delegação, excluindo `accountant` e papéis de plataforma; prazo máximo de 90 dias, renovável por ato explícito; alcance só unidades. Este registro não define o mecanismo técnico (tela, auditoria, revogação), que vai para a spec do M1.

## 5. Status

- Decidida: sim, pelo dono/CEO em 2026-12-18.
- Delegação: regra fixada (`decisoes-dono.md`, linha 553). Mecanismo (implementação e spec de tela, auditoria e revogação): pendente; não há implementação nem spec de delegação até este ponto.

## 6. Condição de merge

Registro separado da seção 2, da mesma data (fonte: `decisoes-dono.md`, linhas 530 a 532, registro interno do CTO).

- Frase registrada (transcrição não conferida): "Tudo que tiver passando verde após o crítico pode ser feito o push e o merge."
- Origem: resposta do dono registrada em 2026-12-18, por voz (`decisoes-dono.md`, linha 530).
- Escopo, resumo do CTO (paráfrase, sem aspas; não é fala do dono; `decisoes-dono.md`, linha 531): só itens com parecer de crítico APROVADO no HEAD final e todas as verificações exigidas em verde (tsc, testes, openapi:check, biome, drift quando houver migração). Itens bloqueados ou sem parecer ficam fora.
- Ordem de merge (`decisoes-dono.md`, linha 532; registro interno do CTO; citação conferida por `grep -F` no registro, não é fala do dono): "Ordem de merge: o conflito de número de migração (0155 em outras branches) precisa ser reconciliado antes de qualquer merge que traga migração." **Não se aplica a esta branch**: ela não traz migração (`git diff --stat 0487c2d53 HEAD -- apps/api/db/migrations` vazio). Se a branch ganhar migração, a condição volta a valer antes do merge.

# Decisões de saída do M1 (2026-12-18)

Origem: o dono pediu para sair do M1 e aceitou as recomendações (ligação por voz, "vamos acatar todas as recomendações"). Cada item é revisável pelo dono.

## D-M1-S1 Spec canônica

Adotada a versão de 303 linhas (commit `a4378e72e`), restaurada em `docs/m1-spec-canonica-303` a partir de `origin/main`. Motivo: `c188989a4` removeu 273 linhas da spec M1 sem menção. Esta decisão é restauração, não mudança de conteúdo.

## D-M1-S2 Export do directorio

Quem exporta: `admin_ph` e `consejo`, com log de auditoria (registro: `docs/product/decisoes.md:38`). O director não exporta. A spec restaurada foi alinhada a isso: a coluna de exportação marcada é a de admin_ph (1ª coluna) e a de presidente_consejo (4ª coluna); director e accountant ficam como negados. A linha da Consejo no quadro de partes também recebe o direito de exportar com auditoria. A rota de export continua `spec-only` (backlog M1-6).

## D-M1-S3 Migração do CHECK `value > 0`

Não criada nesta rodada. Exige número na fila de migrações (0155 reservada para PR #342; 0156 é lote de unidades). Recomendação: criar depois da ordem de merge da fila, com o próximo número livre. Pendência técnica, não decisão em aberto.

## D-M1-S4 Vigência de versão de coeficiente

O código recusa data igual: `apps/api/src/modules/directorio/service.ts:804` usa `previous.validFrom >= target.validFrom` e lança `VersionOrderError`. Mantido. A spec (linha do `POST /v1/coefficients/versions/:id/publish`) foi ajustada para "anterior ou igual à versão em vigor", que descreve o comportamento real.

Correção de um erro anterior: a primeira versão desta recomendação dizia que o código aceitava data igual. Estava errado; o código já recusa.

## D-M1-S5 Teste da página de coeficientes

Cobertura por enquanto: o gate de envio puro `coefficientSubmit` em `apps/web/src/features/directorio/coefficient-draft.ts`, no branch `feat/m1-coeficiente-regras` (6042aa761), com testes. Esse símbolo não existe no branch da spec. Teste de tela ou E2E continua pendência.

## Pendências que continuam do dono

- Merge de qualquer branch só com aprovação explícita.
- Ordem de merge com as PRs #1097, #1111, #1135, #1147 e #1148, que tocam arquivos do M1.

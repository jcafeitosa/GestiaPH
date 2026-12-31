# Gaps de concorrentes verificados (2026-12-17)

Status: resultado de verificação. Não é decisão de produto.
Base de evidência: `origin/main` em `39e84aa57` para specs e produto. Código: verificação feita na checkout principal, que está atrás de `origin/main`; reconfirmar em `origin/main` antes de construir.

## Resumo

- **Nenhum item está pronto para construir agora.** O candidato N11 (calendário de inspeção de ascensor) parecia construível, mas não é: o M44 está bloqueado e o M44-1 exige o catálogo de prazos validado pelo asesor (Q-1), ainda pendente.
- A matriz `reanalisis-competencia-gaps-oportunidades-2026-12.md` tinha quatro afirmações refutadas. Foram corrigidas no próprio arquivo.
- Itens bloqueados por gate: G1/I1/N9 (Bre-B), G2/N2/I4 (Ley 2300), G3/N3/I10 (morosidad), G8 (DIAN de cuotas), G10/I7 (export contador), G6, G4, G7/N4, G12/N8, N10/I12, G11/N5, G5/N6/I9, G14, G13, N13, N14, G16.
- SAC (G9, I11, N7): bloqueado por G-SAC-TIER, que está "en progreso".
- N12 (llaves y tarjetas): bloqueado até confirmar se o gate G-OPS cobre só a entrega física.

## Correções feitas na matriz

| Item | Afirmação da matriz | Verificado em `origin/main` |
|---|---|---|
| G1 | "Cero menciones" de Bre-B em `docs/` | Falso. Aparece em `docs/product/decisoes.md` e na proposta `docs/specs/propostas/M55-bre-b-pagos-conciliacion.md`. Sem código de Bre-B em `apps/api/src`, `apps/web/src` e `packages` (na checkout). |
| G2 | "Cero menciones" de "2300" | Falso. 23 arquivos de `docs/specs/modulos` mencionam "2300". |
| G5 | M23 e `modulo-gestion-energia-utilities.md` têm lectura manual de medidores | Falso em `origin/main`. Não há conteúdo de medidor em M23, M50 nem nesse documento. "medidor" aparece só em M78 e na proposta M68. |
| G9 | "SLA y calificación no confirmados en spec" | Falso. M33 confirma SLA por tier e CSAT (`sac_csat_responses`, linhas 39 e 93). |

## Não verificado nesta rodada

- Os gates citados (G-OBLIGATIONS-CAL, G-SAC-TIER, G-PAY, G-LEGAL-COBRANZA etc.) foram lidos em arquivos de checkout (`docs/programa/gates`, `critico-consolidado.md`, `decisoes-autonomas.md`), que não existem em `origin/main`. O estado desses gates precisa ser confirmado em `origin/main` antes de qualquer build.
- A evidência de código (grep em `apps/api/src`) veio da checkout principal, que está em `46240a7a3`, atrás de `origin/main`.

## Próximo passo

Reconfirmar a lista em `origin/main`, e só então construir, um item por vez, começando pelo menor com gate verificado como cumprido.

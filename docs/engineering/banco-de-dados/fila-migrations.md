---
journal_head: 0116
proximo_slot: 0117
atualizado_em: 2026-12-12
status: accepted
owner: Banco de dados C
---

# Fila viva de migrations

Fonte única da fila. O draft #646 foi aposentado em favor deste arquivo:
a fila mora no repo, revisável, e quem mergeia migration a atualiza no
mesmo PR. Brain/guards apontam para cá; ninguém mantém cópia.

Conferido em 2026-12-12 contra `apps/api/db/migrations/meta/_journal.json`
da `main`: head `0115_m19_ai`, próximo slot **0116**. Os turnos
0106–0115 já mergearam (recortes #698/#700/#701/#742/#749/#756/#774/#780/#782 e o recorte do #244 dos
PRs originais #514/#659/#634/#597/#583/#466/#467/#595/#243/#244). Quem mergeia atualiza
`journal_head`/`proximo_slot` e a linha do seu PR no mesmo PR.

| Slot | PR | Migration | Estado em 2026-12-12 | Bloqueio |
| --- | --- | --- | --- | --- |
| 0106 | #698 (recorte do #514) | M39 time entries | **mergeado** | — |
| 0107 | #700 (recorte do #659) | unit_type → catálogo unit_kind | **mergeado** | — |
| 0108 | #701 (recorte do #634) | varredura `TO public` → `gestiaph_app` | **mergeado** | — |
| 0109 | #742 (recorte do #597) | M34 audit_log append-only (P0) | **mergeado** (`e38c29ad`, 17/17) | — |
| 0110 | recorte do #583 | M24 vendors/contracts | **mergeado** (regra C: policies TO gestiaph_app; snapshot regenerado) | — |
| 0111 | recorte do #466 | M23 patrimonio | **mergeado** (regra C: 5 policies TO gestiaph_app; snapshot regenerado) | — |
| 0112 | recorte do #467 | M26 seguros | **mergeado** (regra C: 8 policies TO gestiaph_app; snapshot regenerado) | — |
| 0113 | recorte do #595 | M13 numeração DIAN | **mergeado** (revisão sênior final no turno; regra C: 2 policies TO gestiaph_app; snapshot regenerado) | — |
| 0114 | recorte do #243 | M18 mudanzas | **mergeado** (regra C: 2 policies TO gestiaph_app; snapshot regenerado) | — |
| 0115 | recorte do #244 | M19 LlmProvider/orçamento | **mergeado** (regra C: 3 policies TO gestiaph_app; snapshot regenerado; fronteira M19×M42 D-17/RN-17) | — |
| 0116 | identidade gestiaph_auth (grants e policies do pool de auth) | `auth_grants_policies` | **no turno** (PR de identidade; regra C: policies TO gestiaph_auth; snapshot regenerado do schema da `main` a partir de 0115) | — |
| — | demais PRs com migration (#625, pilha F2 etc.) | várias | sem slot até o turno | numeração antiga nos corpos é morta; entram na tabela quando o turno for marcado |

Ordem dos próximos turnos (inventário 2026-12-12): #348 (sem slot; entra no próximo turno, regra 4) →
plano mestre (ondas). Só o próximo slot (0116) está
confirmado; os demais números nascem no turno (regra 1), nunca por reserva.

## Regras da fila

1. **Um turno por vez.** Número e `when` seguem a ordem de merge, nunca a
   de reserva: no turno, número = `max(idx)+1` do journal da `main`,
   `when` = maior `when` da `main` + 100000.
2. **Renumerar só no turno.** PR fora do turno mantém a migration fora do
   journal; vermelho de DB/drift nesse estado é esperado — o sinal que
   manda é o check `migration-queue`.
3. **Snapshot regenerado no turno** (do 2º turno em diante, sempre):
   `prevId` = snapshot antecessor na `main`; trocar só o `prevId` não
   basta — regenerar a partir do schema da `main` + a migration do turno.
4. **Quem mergeia migration atualiza esta fila no mesmo PR** (head, próximo
   slot, linha do PR). Quem abre PR com migration entra na tabela sem slot.
5. **Regra C:** policy nova nasce `TO gestiaph_app` (ver
   [README](README.md) e [rls-e-roles](rls-e-roles.md)); exceção owner/
   definer `TO gestiaph_owner` com justificativa no PR.
6. Migration com RLS/GUC novo pede parecer de Segurança C no PR.

Histórico: a alocação antiga (`docs/programa/migracoes-alocacao.md`, tabela
0084–0131) está superseded e não corresponde ao que mergeou.

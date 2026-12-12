# Rascunho: matriz de papéis da plataforma (D-4 / G-PLATFORM-ADMIN)

**Status:** `rascunho — aguardando validação do dono`

Este documento é um rascunho para validação do dono. Nenhum papel abaixo está aprovado. Não altera código, migrations nem gates. O código atual mantém um único papel, `platform_operator` (`apps/api/src/db/schema.ts:55`, `apps/api/src/auth/roles.ts:7`).

Base: decisão do dono sobre D-4 em [decisoes-do-dono-2026-12-09.md](decisoes-do-dono-2026-12-09.md) (linha 54): separar papéis de plataforma em `support`, `finance` e `compliance`; a matriz por papel estava pendente. Papéis e personas de referência: [dashboard-plataforma-saas.md](dashboard-plataforma-saas.md) §2.

## 1. Papéis propostos

| Papel (identificador) | Persona interna | Pode ler | Pode escrever | Auditoria |
| --- | --- | --- | --- | --- |
| `platform_operator` (atual) | Ops, billing, CS lead | Tenants (`coproperties`), saúde do sistema, faturação SaaS | Estado de tenant e de faturação SaaS (escopo a validar) | Toda ação administrativa registrada em `audit_log` |
| `support` (proposto) | Suporte nível 1–2 | Metadados de tenant e tickets vinculados | Nada sobre dados de tenant; apenas abrir/encerrar `support_session` | Toda sessão de suporte e toda leitura feita durante ela |
| `finance` (proposto) | CFO interno | MRR, conciliação de licenças, revenue share de Ads (agregados) | Nada sobre dados de tenant | Exportações e fechamentos |
| `compliance` (proposto) | Responsável interno de compliance | Trilha de `audit_log`, retenção de dados, auditorias | Pedidos de retenção/exclusão, registro de achados | Leitura e toda ação de retenção |

Regras transversais (propostas):

1. Nenhum papel de plataforma herda automaticamente papéis de L1/L2 (`dashboard-plataforma-saas.md` §2).
2. Acesso ao `/admin` de um cliente exige ação explícita «Iniciar sessão de suporte», com `support_session_id`, motivo, ticket vinculado e TTL ≤ 4 h (fonte: dashboard-plataforma-saas.md §2; cluster-plataforma G-PLATFORM-ADMIN).
3. PII de residentes mascarada em todas as telas de plataforma; sem sessão de suporte, `support` não lê dados pessoais.
4. Registro de auditoria imutável, encadeado por `coproperty_id`, sem UPDATE/DELETE para o papel de aplicação, no padrão de ADR-024 (decisão do dono sobre Q-4 em G-COMPLIANCE-AUDIT).

## 2. Pontos a validar pelo dono

1. **Nomes.** A decisão usa `support`, `finance`, `compliance`; o dashboard usa `platform_support`, `platform_finance`, `platform_compliance`. Escolher um padrão único antes de código.
2. **`support` e dados de tenant.** Confirmar se `support` lê só metadados ou também conteúdo do tenant durante a sessão de suporte.
3. **TTL de 4 h** da sessão de suporte: confirmar valor e se renovação é permitida.
4. **`finance` e dados de pagamento.** Confirmar se acessa transações Wompi por tenant ou só agregados.
5. **`platform_operator`.** Confirmar se mantém escrita sobre tenants ou se passa a ser somente leitura com ações via papéis específicos.
6. **Acesso de `compliance` ao `audit_log`** de todas as copropriedades ou só sob pedido formal.

## 3. Itens fora do escopo deste rascunho

- Pareceres jurídicos sobre retenção, mascaramento e logs de impersonação: `[PENDENTE-ASESOR]` (cluster-plataforma G-PLATFORM-ADMIN, ação externa).
- Implementação: nenhuma migration nova; `platform_role_grant` segue com `platform_operator` até validação.

## 4. Fontes

- [decisoes-do-dono-2026-12-09.md](decisoes-do-dono-2026-12-09.md) (D-4 / G-PLATFORM-ADMIN)
- [dashboard-plataforma-saas.md](dashboard-plataforma-saas.md) §2
- [gates/cluster-plataforma.md](gates/cluster-plataforma.md) (G-PLATFORM-ADMIN)
- `apps/api/src/db/schema.ts:42-66`, `apps/api/src/auth/roles.ts:7`

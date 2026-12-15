# Spec — B1.3-B1.5 Dinheiro ponta a ponta

**Dono:** Banco de Dados C + Integrações C + FDE C (C assina) · **Detalhe executável:** [03-servicos-dinheiro-legal.md E01-E03](03-servicos-dinheiro-legal.md) e seções citadas; backlog em [06-backlog-ondas.md](06-backlog-ondas.md).

## Contexto e escopo
Ver blueprint detalhado referenciado. Fora de escopo: o que o blueprint marca expansão/fora por decisão (07-decisoes.md).

## Implementação (Worker/B executa sem adivinhar)
1. Ler spec detalhada + módulos Mxx citados + AGENTS.md/brain/Graphify.
2. Dados: tabelas c/ RLS regra C `TO gestiaph_app`, FORCE RLS, FK composta tenant, migration só no slot confirmado da fila viva.
3. Contratos Zod em `packages/contracts`, parse runtime na API, OpenAPI atualizado.
4. Telas por contexto (7 contextos) no padrão 05 §3, copy es-CO, BFF por shell.
5. Permissões por papel (34 papéis), testes cross-tenant + cross-papel aplicáveis.
6. Seed demo realista do módulo, docs/spec/ADR atualizados no mesmo PR.

## Aceite verificável
Mês de conjunto real fecha sem Excel; cuota→pago→settlement sem duplicar; paz y salvo emitido. Checks verdes, sem policy TO public nova, audit onde move dinheiro/direito.

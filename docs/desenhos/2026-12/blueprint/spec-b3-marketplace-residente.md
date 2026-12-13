# Spec — B3.1 Marketplace classe residente

**Dono:** Integrações+FDE C (C assina) · **Detalhe executável:** [05 §5/E13](05-dashboards-marketplace.md) e seções citadas; backlog em [06-backlog-ondas.md](06-backlog-ondas.md).

## Contexto e escopo
Ver blueprint detalhado referenciado. Fora de escopo: o que o blueprint marca expansão/fora por decisão (07-decisoes.md).

## Implementação (Worker/B executa sem adivinhar)
1. Ler spec detalhada + módulos Mxx citados + AGENTS.md/brain/Graphify.
2. Dados: tabelas c/ RLS regra C `TO gestiaph_app`, FORCE RLS, FK composta tenant, migration só no slot confirmado da fila viva.
3. Contratos Zod em `packages/contracts`, parse runtime na API, OpenAPI atualizado.
4. Telas por contexto (7 contextos) no padrão 05 §3, copy es-CO, BFF por shell.
5. Permissões por papel (34 papéis), testes cross-tenant + cross-papel aplicáveis.
6. Seed demo realista do módulo, docs/spec/ADR atualizados no mesmo PR.

## Regra de dinheiro (D20/D23, Julio 2026-12-12/2026-12-13)
Sem pagamento/checkout de terceiro no app e **sem comissão transacional**
sobre serviço ao residente (D23): fica só o campo de dados de pagamento do
prestador, o residente paga por fora, registra o comprovante e o prestador
confirma. Monetização da classe residente = lead fee/assinatura fora do app.

## Aceite verificável
e2e solicitar→cotizar→pagar por fora (comprovante + confirmação)→executar→avaliar; disputa registra/media sem custódia (nada retido para congelar). Checks verdes, sem policy TO public nova, audit onde move dinheiro/direito.

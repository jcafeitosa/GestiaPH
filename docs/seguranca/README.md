# Segurança — índice

Porta de entrada da lente de segurança do GestiaPH. A substância já existia
espalhada (ops, ADRs, pareceres); esta página diz onde cada coisa mora.
Pareceres datados em `docs/revisao/` são histórico, não norma viva.

## Norma viva

- [SECURITY.md](../../SECURITY.md) — divulgação responsável de vulnerabilidade.
- [Gestão de secretos](../ops/gestion-de-secretos.md) — gerar, guardar, rotar;
  nenhum valor real no repositório, `.env.example` só com nomes/exemplos.
- [Runbook do role dono do banco](../ops/runbook-db-owner-role.md) — roles
  `gestiaph_owner`/`gestiaph_api`, FORCE RLS.
- **Regra C (decisão #634, em vigor desde o #688):** policy RLS nova já nasce
  `TO gestiaph_app`, nunca `TO public`. O estoque antigo `TO public` é
  varrido no slot da fila de migrations (~0107, PR #634). Tabela nova com
  `coproperty_id`: FORCE RLS + policy `TO gestiaph_app` + teste cross-tenant,
  ou exceção justificada em `apps/api/src/tenant/no-rls-tables.ts`.
- [Runner self-hosted](../ops/runner-self-hosted.md) — regra dura: nunca job
  de PR/fork no runner do Mac; só `workflow_dispatch`/push em `main`.

## ADRs de segurança

- [ADR-001 — multi-tenant RLS](../architecture/adr/ADR-001-multi-tenant-rls.md)
- [ADR-024 — event store Postgres](../architecture/adr/ADR-024-event-store-postgres.md)
- [ADR-025 — Better Auth ponta a ponta](../architecture/adr/ADR-025-better-auth-ponta-a-ponta.md)
- [ADR-036 — modelo de confiança dos GUC de tenant](../architecture/adr/ADR-036-modelo-confianca-guc-tenant.md)

## Privacidade e operação segura

- [Modelo de ameaças](modelo-de-ameacas.md) — STRIDE por superfície, mitigações adotadas e riscos abertos (#369).
- [Política única de retenção](retencao-politica-unica.md) — `retention_policy` fail-closed e gate de dados pessoais reais (#392).
- [Revisão de privacidade M3 portería](revisao-privacidade-m3-porteria.md) — Ley 1581.
- [Custódia da cadeia de auditoria](../ops/audit-chain-custodia.md)
- [Browser egress](../ops/browser-egress.md)
- [Backup y restauración de Postgres](../ops/runbook-backup-restore.md) — RPO/RTO, drill trimestral.
- [Staging local](../ops/runbook-staging-local.md) — segredos sintéticos fora do Git.

## Scanner de segredos

Scanners no `security.yml` (toda PR e push em `main`): CodeQL
`security-and-quality` (gate em findings `error`; upstream vendorizado fora
do escopo bloqueante, scan separado não-bloqueante), Semgrep oficial
(`p/typescript`, `p/security-audit`, `p/secrets`; gate em `ERROR`, exceções
com dono/motivo em `.semgrepignore`) e dois jobs Gitleaks bloqueantes
(subtree `apps/agent-runtime` e arquivos alterados do fork, fingerprints
triados em `apps/agent-runtime/TRIAGE.md`). SARIF de CodeQL/Semgrep sobe
para a aba Security → Code scanning. Alertas abertos se conferem nessa aba
(ou via API com permissão `security_events: read`); job verde em PR prova
zero finding bloqueante naquele head, não zero alerta abaixo do gate.

Rodar localmente: `gitleaks detect --config .gitleaks.toml --redact`.
Nunca cole valor de segredo em issue, PR ou chat; se um segredo vazar,
rotacione primeiro e limpe o histórico depois.

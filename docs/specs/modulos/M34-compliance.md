# M34 Compliance y auditoría: spec técnica
Status: `spec-only`. Evidência: não há tabela `audit_log`, nem `compliance` context, nem checklist, nem declaração de conflito, nem ROPA no código. `apps/api/src/db/schema.ts` tem só `managementCompanies`, `coproperties` e `memberships`. O doc diz que `compliance` é contexto separado de `governance` (`modulo-compliance-auditoria-control.md`, bloco «Crítico»), mas não há módulo `compliance` em `apps/api/src/modules/`.
Gates:
- G-COMPLIANCE-AUDIT: `en progreso` (`docs/programa/critico-consolidado.md:79`), bloqueia GA de M34. Exige política de retención aprovada por Legal, copy sem certificação ISO e prova de restauração de backup.
- G-DPA-BIO: `abierto` (linha 71), gerenciado como ítem HABEAS dentro de P5.
- G-PLATFORM-ADMIN: `abierto` (linha 63), para impersonação auditada.
Fontes: [modulo-compliance-auditoria-control](../../product/modulo-compliance-auditoria-control.md) (é o arquivo de M34; o nome `modulo-gestion-compliance*` citado na atribuição não existe), [disclaimers-compliance-m34-ui](../../product/disclaimers-compliance-m34-ui.md) (borrador R34), [catalogo-modulos](../../programa/catalogo-modulos.md) (linha 71: M34 Transversal).

## Escopo
Entra: biblioteca de programas de cumplimiento (P1); declarações de conflito de interés (P2); log append-only com hash encadeado por tenant (P3); controles periódicos (P4); artefatos de privacidade 1581: ROPA, consentimentos, derechos del titular, retención (P5); paquete para auditor externo (P6).
Não entra: opinião legal automática; certificação ISO; WORM storage (decisão CTO pendente); captura de sessão de tela.
Público: L0 (políticas de plataforma), DB-A (semáforo portfolio), DB-B (checklists do conjunto), DB-C, DB-D (leitura e votos com conflito).

## Atores e permissões
- Papéis reais: `platform_operator`, `director`, `admin_ph`, `accountant`, `revisor_fiscal`, consejo (`apps/api/src/auth/roles.ts:6-35`).
- RBAC real para M34: nenhum. Não há rota.
- Planejado: `platform_ops` e `platform_support` (L0, em M37); `director_l1` para portfolio; `admin_ph` para checklists do conjunto; `board_member` para declarações.

## Capacidades (testáveis)
1. Cadastrar programa de cumplimiento (LEY675-GOV, LEY675-FIN, HABEAS-1581, DIAN-OPS, SST-REF, CONTRATACION) com itens e estados `pendiente`, `cumplido`, `no_aplica`, `vencido`.
2. Exigir evidência anexa em itens marcados como críticos antes de `cumplido`.
3. Registrar declaração de conflito anual e por evento (voto de licitación, adjudicación M24).
4. Bloquear pontuação de matriz a quem declarou conflito; registrar abstención.
5. Gravar cada evento sensível em `audit_log` com `prev_hash` e `tenant`; detectar quebra de cadeia.
6. Gerar alerta M6 quando controle vence em menos de 7 dias.
7. Registrar consentimentos por titular e finalidade; processar derechos del titular a partir de PQRS tipo datos personales.
8. Aplicar retención por categoria (10 anos financeiro/governança, 5 anos operativo, configurável) com job de purga e trilha.
9. Exportar ZIP para auditor: audit_log filtrado, rendiciones M32, actas M10, comprobantes de muestra, declaraciones de conflito, estado dos checklists.

## Modelo de dados
Sem tabela. Planejado: `compliance_program`, `compliance_item`, `compliance_evidence`, `conflict_declaration`, `audit_log` (append-only, com `prev_hash`), `consent_record`, `retention_policy`. Nenhum existe em `apps/api/src/db/schema.ts` nem em `apps/api/db/migrations/` (há apenas `0000_better_auth_core.sql` e `0001_tenant_rls.sql`).

## API e contratos
Não implementado. Nenhuma rota `/v1/compliance*` ou `/v1/audit*` em `apps/api/src/app.ts`. Sem contrato em `packages/contracts/src/`.

## Integrações e eventos
- M22 (expedientes regulatorios), M32 (rendición, licitación), M33 (tickets escalados), M10 (actas), M13 (cierres): não implementado.
- M37 alimenta export P6: não implementado.
- M31 (checklist DPA): não implementado.
- Bus de eventos: decisão de «consumir eventos via bus» é do doc, sem implementação. O único canal assíncrono existente é o outbox citado em ADR-005, não implementado.
- Eventos planejados: `audit.event.appended`, `compliance.item.overdue`, `conflict.declared`.

## Estado real no repo (evidência)
- `apps/api/src/db/schema.ts:1-80`: sem tabela de auditoria.
- `apps/api/src/tenant/rls.ts`: só isolamento de tenant, sem trilha.
- Nenhum teste de auditoria ou compliance.
- O doc de disclaimers (`disclaimers-compliance-m34-ui.md`) é `R34` borrador.

## Critérios de aceite para desenvolvimento
1. Append-only: teste de que `UPDATE` e `DELETE` em `audit_log` são negados pelo banco.
2. Hash encadeado: teste de que alterar uma linha quebra a verificação do `prev_hash` seguinte.
3. Conflito: teste de que votante com declaração ativa não pontua a matriz.
4. Retención: teste de que registro fora da janela é purgado e gera linha de trilha da purga.
5. Copy: teste de que a UI não contém «certificado» ou «certificación ISO» (verificação de string em tela de checklist).
6. Export P6: teste de que o ZIP não inclui PII de titular fora da finalidade declarada.
7. RLS: teste de leitura cruzada de `audit_log` entre tenants negada.

## Riscos e dependências (máx 5)
1. Checklist lido como certificado legal: copy sem dictamen. Bloqueia GA (G-COMPLIANCE-AUDIT).
2. Log tampering: sem WORM e sem `UPDATE`/`DELETE` negados no banco, a trilha não é prova. Decisão CTO pendente.
3. Programas LEY675-* sem revisão de abogado (`modulo-compliance-auditoria-control.md`, «Crítico»).
4. Política de retención sem aprovação de Legal, junto com G-DPA-BIO.
5. Dependência de M22, M32, M33 e M10, não implementados.

## Fora de escopo nesta fase
Certificação ISO; WORM storage (até decisão CTO); captura de sessão de tela; opinião legal automática; SIEM enterprise.

## Backlog (IDs `M34-<n>`)
- M34-1: tabela `audit_log` append-only com `prev_hash`, RLS e permissão de `UPDATE`/`DELETE` negada. E0/E2 transversal. G-COMPLIANCE-AUDIT.
- M34-2: contexto `compliance` separado de `governance`, consumindo eventos via outbox. Transversal. Depende de M34-1.
- M34-3: biblioteca de programas e checklists com evidência obrigatória. E5 ext. G-COMPLIANCE-AUDIT, G-LEGAL-ASM (LEY675-GOV).
- M34-4: declarações de conflito de interés e bloqueio de matriz. E4 ext. G-COMPLIANCE-AUDIT.
- M34-5: artefatos 1581 (ROPA, consentimentos, retención com purga). Transversal. G-DPA-BIO.
- M34-6: export P6 para auditor externo. E5 ext. G-COMPLIANCE-AUDIT, depende de M34-1.
- M34-7: decisão de WORM storage e prova de restauração de backup. Transversal. Decisão CTO.

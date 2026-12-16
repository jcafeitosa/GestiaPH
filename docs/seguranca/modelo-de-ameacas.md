# Modelo de ameaças — GestiaPH

Escopo: plataforma multi-tenant (administradora L1, copropiedad L2, unidades L3,
personas L4), API Bun/Elysia, web Vite/React, Postgres com RLS, MQTT/edge,
agentes de IA e integrações (Wompi, DIAN, WhatsApp, LiveKit). Este documento é
engenharia (pt-BR); textos ao cliente seguem es-CO nas specs de produto.
Método: STRIDE por superfície, com a mitigação já adotada no repo e o resíduo
aberto. Ele não substitui parecer jurídico nem autoriza produção.

## Ativos e fronteiras

| Ativo | Onde vive | Fronteira de confiança |
| --- | --- | --- |
| Dados de tenant (unidades, personas, cargos, atas, documentos) | Postgres, escopo `coproperty_id` | RLS `FORCE` + policy `TO gestiaph_app` (regra C, ADR-001/036) |
| Credenciais e segredos (Wompi, DIAN/PT, MQTT, banco) | env/vault, nunca no repo | API e conectores; `.env.example` só nomes |
| Dinheiro (intenções, settlements, split) | M9/M8/M35, outbox | webhook PSP assinado; idempotência em duas camadas |
| Documentos fiscais (XML, CUFE, livros) | M13 via PT aliado | ADR-003 `accepted`, produção condicionada a G-FISC |
| Mídia de segurança (CCTV, fotos, intercom) | referência on-prem/OEM; LiveKit self-hosted | sem streaming próprio (M21); residência Ley 1581 (ADR-028) |
| Plantilla biométrica | dispositivo do empregador/OEM (staff); visitante/facial fora do sistema | GestiaPH recebe só o evento de marcação (M39 RN-6); divergência D-18 × gate 4 `[PENDENTE-CSO]` na política única |

## Ameaças por superfície (STRIDE)

### Spoofing — impersonação

- **Conta de usuário forjada / sessão roubada.** Mitigação: Better Auth
  ponta a ponta (ADR-025), papéis fechados em `roles.ts`, segredos fora de log.
- **Webhook Wompi forjado.** Mitigação: checksum verificado no adaptador
  `PaymentProvider` (M9 D-5 `[DECIDIDO-CEO]`), persistência antes do 200,
  deduplicação em `wompi_webhook_events`. Resíduo: `WOMPI_ENV` sem default é
  verificado em deploy (M9 C-2); contrato/KYC do piloto segue G-PAY.
- **Dispositivo MQTT clonado.** Mitigação: sem anônimo, TLS 1.2+, credencial e
  ACL por dispositivo/tenant (M12, ADR-004) — sem isso, não entra em produção.

### Tampering — adulteração

- **Escrita cross-tenant.** Mitigação: toda tabela de domínio com
  `coproperty_id` nasce com RLS `FORCE` + teste de fuga em CI; G-TENANT
  `cumplido` na etapa 1/E0.2 (fonte canônica: gates/decisoes-autonomas) — etapa
  2/B' segue gate de go-live.
- **Adulterar livro, ata ou trilha.** Mitigação: journal e eventos append-only,
  hash-chain de auditoria com custódia (M34, ops/audit-chain-custodia), XML de
  FE imutável com SHA-256 (M13 RN-4).
- **Agente de IA excedendo o mandato.** Mitigação: escopo mínimo, aprovação
  humana, kill switch por tenant, `HUMAN_ONLY` para ack/fechamento de pânico
  (M52 RN-22/23, ADR-019).

### Repudiation — repúdio

- **"Não fui eu" em ação financeira ou de portaria.** Mitigação:
  `Idempotency-Key` em escrita financeira, `security_incident_events` e
  `document_access_log` append-only, `purge.executed` auditável sem conteúdo
  (M34 RN-6).

### Information disclosure — vazamento

- **PII além do necessário.** Mitigação: política única de retenção
  (período nulo = não purgar; purga desligada por padrão), gate de dados
  pessoais reais fail-closed (duas chaves), foto de visitante nunca coletada,
  conselho vê resumo sem texto livre de PII (M21 RN-9).
- **Biometria.** Visitante/reconhecimento facial fora do sistema (M16 D-18);
  staff: plantilla preferencialmente no dispositivo, GestiaPH só recebe o
  evento (M39 RN-6). Resíduo: divergência D-18 × huella pós-gate 4, base
  legal e retenção de plantilla `[PENDENTE-CSO]`/`[PENDENTE-ASESOR]` (G-DPA-BIO).
- **Segredo em log/artefato.** Mitigação: gitleaks/Semgrep no job de segurança,
  `.semgrepignore` só com dono e motivo (#943), rotação antes de limpar
  histórico em incidente (SECURITY.md).

### Denial of service — indisponibilidade

- **Flood de webhook, pânico falso ou push.** Mitigação: rate limit por
  usuário/copropiedad no pânico (M21 RN-06/D-10), dedupe por `Idempotency-Key`,
  fila com poison-queue e operador (M9 §7).
- **Perda de dados.** Mitigação: backup/restore com drill trimestral
  (ops/runbook-backup-restore), outbox transacional para eventos.

### Elevation of privilege — escalonamento

- **Papel fraco virando admin.** Mitigação: matriz RBAC por módulo (specs §3),
  negação com `forbiddenRole`, agente nunca com papel fora de `roles.ts`
  (M52 RN-14), `platform_operator` separado de papéis de tenant.
- **CI com segredo ou runner errado.** Mitigação: regra dura do runner
  self-hosted (nunca job de PR/fork); o job de segurança (`security.yml`)
  roda Semgrep/gitleaks e o pin de actions por SHA entra com ele (ver README
  desta pasta).

## Riscos abertos (não mitigados por este documento)

| Risco | Dono | Bloqueio |
| --- | --- | --- |
| Bases/prazos legais DIAN e retenção fiscal (Res. 227/2025, 162/2023, RADIAN) | `[PENDENTE-ASESOR]` / contador | M13 §8, Q-2/Q-3/Q-4 |
| Pânico do residente sem confirmação × confirmação obrigatória | CEO + CSO | M21 D-10, M52 D-25/D-30 (#390) |
| Produção FE/pagamentos sem contrato PT/Wompi | CEO/CFO | G-FISC, G-PAY (ADR-003) |
| Achados Semgrep de GCM sem `authTagLength` no fork agent-runtime | `[PENDENTE-CISO]` | #943 (código, fora deste doc) |

## Referências

- [README de segurança](README.md) — índice normativo
- [Política única de retenção](retencao-politica-unica.md)
- ADR-001 (RLS multi-tenant), ADR-003 (DIAN), ADR-004 (OEM/MQTT), ADR-019
  (agentes), ADR-020 (outbox), ADR-024 (event store), ADR-025 (Better Auth),
  ADR-028 (LiveKit), ADR-036 (GUC de tenant)

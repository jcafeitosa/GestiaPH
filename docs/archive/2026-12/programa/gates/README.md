# Dossiês de gates (rascunho para aprovação do CEO)

Estes arquivos são rascunhos de documentação. Não são decisão do CEO. Cada cluster tem um debate simulado por papel (5 rodadas, Crítico com objeções numeradas) em conformidade com `docs/programa/debates/README.md`. Nenhum gate muda de estado até o CEO aprovar a tabela canônica em `docs/programa/critico-consolidado.md`.

## Clusters

| Arquivo | Gates | Estado proposto |
| --- | --- | --- |
| [cluster-rh-talento.md](cluster-rh-talento.md) | 4 gates (RH: time engine, payroll export, laboral, evaluación) | G-RH-TIME-ENGINE proposto `abierto` |
| [cluster-produto-escopo.md](cluster-produto-escopo.md) | G-SCOPE, G-COVERAGE, G-OBLIGATIONS-CAL, G-DPA-GEO | G-SCOPE e G-COVERAGE com estado divergente |
| [cluster-plataforma.md](cluster-plataforma.md) | 7 gates (G-TENANT, G-COMMS-PLATFORM, G-PLATFORM-ADMIN, G-OBS-DASHBOARD, G-STAGING, G-PATTERN-CATALOG, G-MQTT-DISPOSITIVOS); backlog PLAT-1 a PLAT-31 | G-TENANT `en progreso` vs `abierto` |
| [cluster-financeiro-fiscal-pagos.md](cluster-financeiro-fiscal-pagos.md) | G-FISC, G-PAY, G-MIGRATION-ADMIN, G-CAMBIO-VINCULOS, G-ACCOUNTABILITY | G-PAY com 3 critérios GO distintos |
| [cluster-agentes-integracoes.md](cluster-agentes-integracoes.md) | 6 gates: G-AGENT-OS, G-AGENT-OPS, G-OPENBOT-PLUGIN, G-IA, G-DESKTOP-CLIENT, G-DESKTOP-NIGHTLY-SYNC | G-IA proposto `aberto` (5 linhas conflitantes) |
| [cluster-hardware-movel-integraciones.md](cluster-hardware-movel-integraciones.md) | 5 gates: G-HW-OEM, G-MOBILE-STORE, G-GOOGLE-WORKSPACE, G-FIN-RECON, G-BANK-MCP | G-HW-OEM `en progreso` vs `abierto` na mesma tabela |
| [cluster-operacao-soporte.md](cluster-operacao-soporte.md) | G-OPS, G-SAC-TIER, G-COMPLIANCE-AUDIT, G-ACCOUNTABILITY (parte operacional) | G-ACCOUNTABILITY proposto `doc cumplido` |
| [cluster-juridico-privacidade.md](cluster-juridico-privacidade.md) | 13 gates: G-LEGAL-MKT, -MSA, -ASM, -PQRS, -OPS, -COBRANZA, -ESIGN, -WHATSAPP, -COMMS-HORARIO, G-COMMS-RETENCION, G-DPA-BIO, G-DPA-BIO-STAFF, G-DPA-GEO | ASM, PQRS, COBRANZA e BIO-STAFF `en progreso` sem envio ao asesor |
| [cluster-comercial-marketplace-ads-media.md](cluster-comercial-marketplace-ads-media.md) | G-MARKETPLACE, G-ADS, G-MEDIA | G-TENANT e G-LEGAL-MKT com estados divergentes |

Os nomes listados são os que aparecem nos dossiês; a lista exata de cada cluster está no próprio arquivo. Alguns gates aparecem em mais de um cluster (ex.: G-PAY, G-HW-OEM, G-LEGAL-MSA); o dono canônico ainda não foi definido.


## Conflitos de estado a resolver pelo CEO

Os conflitos abaixo aparecem em mais de uma linha de `critico-consolidado.md` ou entre a tabela e outros documentos. Nenhum foi corrigido nesta documentação.

| Gate | Conflito | Fonte |
| --- | --- | --- |
| G-TENANT | **Resolvido em 2026-12-10**: o CEO decidiu `en progreso` (ver [pedido-reavaliacao-g-tenant-2026-12-10.md](../pedido-reavaliacao-g-tenant-2026-12-10.md)). Outras linhas de `critico-consolidado.md` podem ainda citar `abierto`: vale o registro canônico em `decisoes-autonomas.md`. | critico-consolidado.md |
| G-SCOPE | `cumplido` (L38), `abierto` (L91, L338), `en progreso` (L126) | critico-consolidado.md |
| G-FISC | 5 linhas com estados diferentes | critico-consolidado.md |
| G-PAY | 4 linhas, 3 critérios GO diferentes | critico-consolidado.md |
| G-RH-TIME-ENGINE | `en progreso` (L61) vs ADR-007 `proposed` | critico-consolidado.md, ADR-007 |
| G-COMMS-PLATFORM | `propuesto` (L75); ADR-020 frontmatter `proposed`; corpo `accepted` (L44) | ADR-020 |
| G-COVERAGE | `cumplido doc` (L39) vs `cumplido` (L117) | critico-consolidado.md |
| G-HW-OEM | `en progreso` e `abierto` na mesma tabela (L34, L89) | critico-consolidado.md |
| G-FIN-RECON | `doc cumplido` (L45) vs `en progreso` (debate-cfo:75) | critico-consolidado.md, debate-cfo.md |
| G-IA | 5 linhas (L35, L90, L116, L138, L337) | cluster-agentes |
| G-LEGAL-MKT | `en progreso` vs `abierto` | critico-consolidado.md |
| G-OPS, G-SAC-TIER, G-COMPLIANCE-AUDIT | `en progreso` na tabela vs `abierto` em `ceo-orquestracao.md:273` | ceo-orquestracao.md |
| ADR-006, ADR-008, ADR-021 | estado no arquivo diverge do README e da acta | docs/architecture/adr |

Estado canônico adotado pelo programa até ratificação do CEO, com evidência `path:line` por gate: [decisoes-autonomas.md](decisoes-autonomas.md). A tabela acima é histórico e não foi reescrita.

Gates citados em docs de produto e runbook (G-OPS-02, G-OPS-04) que não estão na tabela de `critico-consolidado.md`.

## Pendências externas

- Asesor legal: o escopo atual (itens 1–7) não cobre patrocínio, menores nem contrato de pantalla. G-ADS e G-MARKETPLACE não têm dictamen previsto (change order necessária). Nenhum parecer foi emitido neste documento; as perguntas estão em `cluster-juridico-privacidade.md`.
- Retención (24 meses / 90 días) e horário de comunicaciones (Ley 2300): dependem de parecer externo.
- Datas vencidas sem evidência (G-OPS): O1 (2026-01-25), roster (fev/2026), drill (2026-02-15). Confirmar erro de ano ou recalcular.
- Lab H1 de hardware (H1-P1 em 2026-01) antes da aprovação de 2026-12-08: confirmar cronograma.
- Copy de marketing interino vence em 2026-03-31 (`docs/product/copy-marketing-interino-es-co.md`).

## Verificado no código (nesta sessão)

- `.github/workflows/ci.yml:63`: job `tenant-rls` existe.
- `apps/api/src/payments/wompi-routes.ts:100-156`: webhook valida checksum y persiste idempotente en `wompi_webhook_events` (LF-41, `2392002`); falta mapeo a PaymentIntent/ledger. G-FIN-RECON não pode estar "cumplido" como integração.
- `apps/api/src/db/schema.ts:33`: `managementCompanyId` NOT NULL.
- `infra/mqtt/mosquitto.conf:4`: `allow_anonymous false` (corregido en `f74f9b2`, LF-40).
- `apps/api/src/app.ts:174`: rota é `/v1/public/vendor-bids/:token` (plural). Spec M43 usa singular.
- `apps/web/nginx.conf:19-21`: `/auth/` encaminha para `api:3000/auth/`, mas a API serve `/api/auth/*` (`apps/api/src/app.ts:177`). Bug de roteamento.
- `feat/public-site-shadcn` (PR #45): 14 páginas e `POST /v1/public/contact`; `main` não tem.

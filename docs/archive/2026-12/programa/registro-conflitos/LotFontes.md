# Registro de conflitos — LotFontes

Escopo: `docs/programa/critico-consolidado.md`, `docs/programa/gates/cluster-agentes-integracoes.md`, `docs/programa/catalogo-modulos.md`, `docs/specs/README.md`, `docs/product/modulo-patrimonio-activos.md`, `docs/programa/mapa-superficies-fraude.md`, `docs/programa/pesquisa-fraudes-administracion-ph.md`.
Regra de precedência: D-O3 de `decisoes-do-dono-2026-12-09.md`.

| ID | Arquivo:linha | Fontes em conflito | Regra D-O3 aplicada | Resolução | Status |
| --- | --- | --- | --- | --- | --- |
| LF-01 | critico-consolidado.md (cabeçalho) | Duas tabelas de gates (2026-12-08 e corrente) | D-O3(6) (dossiê datado vence) | Tabela única "actualizada 2026-12-09"; removida a tabela 2026-12-08 duplicada | resolvido |
| LF-02 | critico-consolidado.md (tabela de gates) | Estados de gate divergentes entre linhas do critico e `gates/decisoes-autonomas.md` | D-O3(1), D-O3(2) | Estado de `decisoes-autonomas.md` (2026-12-09, aprovado pelo dono) aplicado a todas as linhas | resolvido |
| LF-03 | critico-consolidado.md | G-SCOPE: "cumplido" (acta 2026-12-08) vs `abierto` | D-O3(1), D-O3(2) | `abierto` (decisão datada posterior, aprovada pelo dono) | resolvido |
| LF-04 | critico-consolidado.md | G-OPENBOT-PLUGIN divergente | D-O3(1) | `en progreso` | resolvido |
| LF-05 | critico-consolidado.md | G-LEGAL-COBRANZA: `en progreso` vs `abierto` | D-O3 (jurídico: regra mais restritiva) | `abierto` | resolvido |
| LF-06 | critico-consolidado.md | G-COVERAGE: contagem de vendors 27 vs 26; C-091 vs C-092 | D-O3(7) (contagem = fonte primária recalculada) | Sem recálculo consistente entre fontes; estado `doc cumplido` com ressalva | pendente-CEO |
| LF-07 | critico-consolidado.md | G-DESKTOP-CLIENT: texto "sem Computer Use GA" | D-O2, ADR-023 | Computer Use dentro do escopo; uso produtivo bloqueado por G-CU-SEC e G-CU-LEGAL | resolvido |
| LF-08 | critico-consolidado.md; cluster L278 | G-DESKTOP-CLIENT: stack Tauri vs Electron; critério "fork nightly-labs" | D-O3(1) (ADR-014 accepted) | Sem decisão do dono sobre stack; remoção do critério fork é decisão de escopo | pendente-CEO |
| LF-09 | critico-consolidado.md; G-DESKTOP-NIGHTLY-SYNC | Fork nightly-labs vs ADR-014 | D-O3(1) | ADR-014 accepted vence como referência; retirada do critério depende do dono | pendente-CEO |
| LF-10 | critico-consolidado.md (novas linhas) | G-CU-SEC, G-CU-LEGAL, G-DPA-REC sem linha no critico | D-O2 | Linhas criadas com estado `abierto`; G-CU-SEC (CSO+CTO), G-CU-LEGAL (Legal/asesor) | resolvido |
| LF-11 | critico-consolidado.md; specs (ref.) | Gates referenciados em specs sem linha: G-COMMS-LIMITES, G-NATS-BUN, G-WA-TEMPLATE, G-MQTT-DISPOSITIVOS, G-PANICO-HUMANO, G-DPA-GEO-RES | D-O3(1) (sem fonte para estado) | Sem estado inventado; criar linha ou remover referência | pendente-CEO |
| LF-12 | critico-consolidado.md | G-OPS-02 / G-OPS-04 citados como gates | Não são gates: códigos operacionais de `departamento-administrativo-operaciones.md:58-61` | Não criados como gates | resolvido |
| LF-13 | critico-consolidado.md | Mandato "sem código" vs "E0 liberado pelo Gate 4 ✅" | D-O3(2) (dossiê datado) | Título atualizado para "E0 liberado pelo Gate 4 ✅" | resolvido |
| LF-14 | critico-consolidado.md | Tabela "Hallazgos alta — marketplace" duplicada e template/co-requisitos repetidos; fence órfão | D-O3(6) (debate não é produto) | Removidos; conteúdo permanece nos dossiês de origem | resolvido |
| LF-15 | cluster-agentes-integracoes.md:20 | ADR-021: frontmatter `accepted` vs `proposed` no README do índice | D-O3(1) (accepted prevalece) | Frontmatter `accepted` prevalece. Índice `docs/architecture/adr/README.md` fora do lote | pendente-CEO (índice) |
| LF-16 | cluster-agentes-integracoes.md:71 | Computer Use fora de escopo vs escopo | D-O2, ADR-023 | Computer Use no escopo, com bloqueios G-CU-SEC/G-CU-LEGAL | resolvido |
| LF-17 | cluster-agentes-integracoes.md:278 | Critério G-DESKTOP-CLIENT "sem Computer Use" | D-O2 | "Computer Use en escopo"; fork nightly marcado obsoleto | resolvido |
| LF-18 | cluster-agentes-integracoes.md:284 | Exclusões de Computer Use em ADR-012 §45, ADR-013 §53, ADR-021 §36 | D-O2, ADR-023 | Revogadas por ADR-023 | resolvido |
| LF-19 | cluster-agentes-integracoes.md (ADR-008) | Arquivo `proposed` vs README `accepted` | D-O3(1) (sem ADR accepted no arquivo) | Não resolvido por regra: status do ADR-008 é decisão do dono | pendente-CEO |
| LF-20 | catalogo-modulos.md:27–48 | Duplicatas M3–M11 na tabela master | D-O3(5) (catálogo é fonte de IDs) | Duplicatas removidas; mantidas as de App Campo/Residente nativa (CEO 2026-12-08) | resolvido |
| LF-21 | catalogo-modulos.md:85 (antes da 9.=14) | M13/M14 duplicados após "Ecosistema" | D-O3(5) | Removidos; tabela principal é canônica | resolvido |
| LF-22 | catalogo-modulos.md (COO M15/M16) | M15 Patrimonio e M16 Proveedores (COO) vs M15/M16 da master | D-O3(5) | Fundidos em M23 e M24 | resolvido |
| LF-23 | catalogo-modulos.md (COO M17) | M17 Operación multi-sede sem ID na master | Ata G0-1 (CEO, accepted 2026-12-08) — ver LF-45 | Extensão de **M14**; sem ID novo (ver LF-45) | resolvido |
| LF-24 | catalogo-modulos.md (COO M21–M26) | M21–M26 integrações (COO) vs áreas M21–M26 da master | Ata G0-1 §1, §3 — ver LF-45 | M21–M26 mantidos como domínio; integrações em INT-* (ver LF-45) | resolvido |
| LF-25 | catalogo-modulos.md (COO M27) | M27 Marketplace conjunto vs Vitrine | D-O3(5) | Superfície de M27 Vitrine | resolvido |
| LF-26 | catalogo-modulos.md (COO M28) | M28 Ofertas y cupones vs M28 da master | D-O3(5) | Fundida em M30 | aplicado; aguarda confirmação do dono do COO |
| LF-27 | catalogo-modulos.md (COO M29/M30) | Dashboards Director/Admin (COO) vs M29/M30 da master | D-O3(5) | Fundidos em M14; sem ID novo | aplicado; aguarda confirmação do dono do COO |
| LF-28 | catalogo-modulos.md (COO M31) | M31 Transferencias y conciliación vs M31 cambio de administradora | D-O3(5) | Fundida em M35 | resolvido |
| LF-29 | catalogo-modulos.md | M41 inexistente, mas citado | D-O3(5) | Lacuna; não usar | resolvido |
| LF-30 | catalogo-modulos.md (cabeçalhos) | Cabeçalhos "Canônico" com faixas divergentes (M1–M14, M1–M39, UX-D1–D8/D9) | D-O3(5) | Cabeçalho unificado: M1–M60 sem M41; UX-D1–UX-D9 | resolvido |
| LF-31 | catalogo-modulos.md (E1, E6) | Termo "MVP" em épicas | Delivery: sem "MVP" como deferral | Removido | resolvido |
| LF-32 | catalogo-modulos.md (horizonte 90d, mermaid, exclusões) | Blocos duplicados | D-O3(5) | Duplicatas removidas | resolvido |
| LF-33 | catalogo-modulos.md (exclusões) | "Seis aplicaciones nativas" (debate CPO) vs `modulo-apps-moviles-nativas.md` (2 apps/OS) | D-O3(6) (produto > debate) | Removido do catálogo | resolvido |
| LF-34 | catalogo-modulos.md (histórico) | Resolução de IDs sem registro | D-O3(5) | Linha de histórico 2026-12-09 adicionada | resolvido |
| LF-35 | docs/specs/README.md:91 | "Catálogo com IDs duplicados" como pendência aberta | D-O3(5) | Marcado como resolvido, com referência ao catálogo e a este registro; pendências de idioma mantidas | resolvido |
| LF-36 | docs/product/modulo-patrimonio-activos.md:126,129 | module_id M15 (e título) vs catálogo M15 = Citofonía | D-O3(5); exceção pedida pelo dono | module_id e título trocados para M23 | resolvido |
| LF-37 | docs/programa/mapa-superficies-fraude.md:3 | "Brasil fora de escopo de produto" | D-O1 | "Brasil fora do sistema (D-O1)" | resolvido |
| LF-38 | docs/programa/pesquisa-fraudes-administracion-ph.md:3,19,367 | Brasil como exclusão de escopo / "excluído como fonte de produto" | D-O1 | "fora do sistema (D-O1)"; "demais países pendentes (D-J1)" | resolvido |
| LF-39 | docs/specs/README.md:12 | Contagem de estados (0 real, 2 parcial, 13 fixture, 37 spec-only, 52 bloqueado) | D-O3(7) | Recalculada: módulos `parcial` = M2, M9 (7 linhas adicionais de L18–L24 são componentes, não módulos). Contagem correta; sem alteração | resolvido |
| LF-40 | infra/mqtt/mosquitto.conf:2 | `allow_anonymous true` (corrigido: auth por agente, ACL por `coproperty_id`, ADR-004) | D-O4 | Corrigido: `allow_anonymous false`, `password_file`, `acl_file` deny-by-default; `infra/mqtt/provision-agent.sh`; verificado com `eclipse-mosquitto:latest` (anônimo e senha errada recusados; publicação cross-coproperty não chega ao assinante) | resolvido |
| LF-41 | apps/api/src/payments/wompi-routes.ts; apps/api/src/payments/wompi-events.ts; apps/api/db/migrations/0002_wompi_webhook_events.sql | Checksum sem persistência (TODO(cartera)) | D-O4 | Resolvido: evento verificado persiste em `wompi_webhook_events` com idempotência por checksum recalculado; duplicata → 200 `duplicate:true`; falha de persistência → 500 (Wompi reentrega). Testes: `payments/wompi-webhook.test.ts` (7 pass com Postgres). Correção no código: commit `2392002` (`239200295ba3258d337c12412b982d25d520ecdc`), instrução do usuário "corrigir achados". Conflito de fonte aberto: `decisoes-do-dono-2026-12-09` D-O4 (l.42) condiciona correções a mandato separado; pendência do dono, não alterada aqui. Sem PaymentIntent/ledger (M8/M9, E3 NO-GO) | resolvido |
| LF-42 | Repositório (refs/pull) | Segredo de produção exposto em refs/pull; rotação de chave Wompi encadeada | Segurança (não é conflito de fonte) | Rotação e revogação pelo dono; valores omitidos | pendente-CEO |
| LF-43 | gates/decisoes-autonomas.md; critico (LEGAL) | Pendências jurídicas `[PENDENTE-ASESOR]` Q-n: Ley 2300 horário (G-LEGAL-COMMS-HORARIO); retenção 24 meses / 90 dias (G-COMMS-RETENCION); copy valid_until 2026-03-31 (G-LEGAL-MKT); DPA (G-DPA-BIO, G-DPA-REC); G-CU-LEGAL; G-LEGAL-COBRANZA; G-AGENT-OPS | D-O3 (jurídico: regra mais restritiva + `[PENDENTE-ASESOR]`, sem parecer) | Estados abertos; Q-n a numerar pelo asesor | pendente-asesor |
| LF-44 | ADR-021 (licença) | PolyForm Noncommercial 1.0.0; GPL-3.0 (Sunshine/Moonlight); AGPL-3.0 | D-O3(1); conflito jurídico | Não decidido; sem parecer | pendente-asesor |
| LF-45 | catalogo-modulos.md (M54; M55–M60) | Ata G0-1 (CEO, accepted 2026-12-08) vs IDs M54–M60 criados por LF-23/LF-24 | D-O3(1), D-O3(2): ata accepted vence | Revertido no catálogo: M54 removido; M17 = extensão de M14; M21–M26 mantidos; integrações em INT-PAY, INT-DIAN, INT-WA, INT-M25, INT-M26. Nenhum spec citava M54–M60 (verificado por grep) | resolvido |

## Não cobertos por D-O3

- Índice `docs/architecture/adr/README.md` ainda marca ADR-021 como `proposed`; fora do lote (LF-15).
- ADR-008: arquivo `proposed` vs índice `accepted`; D-O3(1) não basta (LF-19).
- Remoção de catálogo de dashboards Director/Admin e M28 como fusões: aplicadas por D-O3(5), mas o dono do COO deve confirmar (LF-26, LF-27).

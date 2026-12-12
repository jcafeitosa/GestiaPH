---
modulo: M24
estado: dominio
completude: 20
dono: INT
prioridade: P2
---

# M24 Proveedores (terceros, contratos, órdenes de compra, evaluación): spec técnica

> **Estado auditado (2026-12-12):** `dominio` · 20% · P2 · dono INT — [índice único de módulos](../../modulos/README.md). Domínio puro + portal M43 adjacente (0092); sem tabela/rota própria (draft #583). Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status de evidência: `spec-only`. Só existe M43 (`GET /v1/public/vendor-bids/:token`, stub com fixture) no repo; nenhuma tabela, rota ou tela de M24 (seção 9).
Status de preparação: `bloqueado` (decisões D-2 a D-15 pendentes; G-TENANT, G-FISC e G-PAY `abierto` por D-O3(2)).
Jurisdição: `CO` (pacote de país inicial). O núcleo é neutro: nenhuma constante de país no código; umbrales, identificadores fiscais e regras legais entram como dado (`country_pack`, `jurisdiction_rule`, `approval_thresholds`).

Fontes: [modulo-proveedores-contratos](../../product/modulo-proveedores-contratos.md) (draft; frontmatter `module_id: M16`, ver D-1), [catalogo-modulos](../../archive/2026-12/programa/catalogo-modulos.md) (M24, linha 61; E4 ext., linha 108), [acta G0-1](../../archive/2026-12/programa/acta-g0-1-renumeracion-catalogo.md) (M24 canônico, §2), [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md), [multi-pais-nucleo-y-adaptadores](../../architecture/multi-pais-nucleo-y-adaptadores.md), debates [COO](../../archive/2026-12/programa/debates/debate-coo.md) e [COO detalle](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md) (rodada 4), [CFO](../../archive/2026-12/programa/debates/debate-cfo.md), [CHRO](../../archive/2026-12/programa/debates/debate-chro.md), [CCO](../../archive/2026-12/programa/debates/debate-cco.md).

## 1. Escopo

Entra (planejado):
- Cadastro de proveedor (`vendors`) por copropiedad, com identificação fiscal conforme o `country_pack` (CO: NIT, CC ou CE, conforme `document_types`), categoria, contacto e estado `Activo · Suspendido · Bloqueado` (product).
- Contratos (`contracts`): vigencia, SLA, monto marco e referência ao documento no repositório M16.
- Órdenes de compra (`purchase_orders`): estados, aprobación por umbral (umbral 1, umbral 2 e consejo) e adjunto de acta de consejo.
- Evaluación periódica del proveedor (`vendor_evaluations`).
- Alertas de vencimiento de contrato a 30, 15 y 7 días (parámetro de produto, `modelo-clientes-dashboards-integrados.md:80-86`, não norma legal).
- Leitura de estado de póliza do proveedor (M26) e de obligaciones (M44) para alerta.

Exclusões do sistema (detalhe e D-n na seção 14):
- Factura de proveedor como borrador de CxP (catálogo E4 ext.; ver D-6). OCR de facturas fica em M48.
- Pagos salientes (M35, M13). Export exógena (M13).
- Portal de cotización y licitación (M43). Licitaciones e rendición (M32).
- Vitrine de profesionales opt-in (M27) e marketplace (G-MARKETPLACE).
- Personal de proveedor (`employment: vendor`), ver D-7.

Premissa de tenant: `coproperty_id` é o limite de dados. Um mesmo proveedor físico em duas copropiedades gera dois registros (CFO: dados mestres de terceiros por tenant, sem misturar entre copropiedades; [debate-cfo](../../archive/2026-12/programa/debates/debate-cfo.md)). Visão de portafolio (L1, DB-B) é leitura agregada, fora desta spec.

## 2. Bloqueios

| Gate / decisão | Estado (fonte) | Bloqueia | Fonte |
| --- | --- | --- | --- |
| G-TENANT | `abierto` (`critico-consolidado` l.80, l.327; `en progreso` em l.25 sem dossiê datado, D-O3(2)) | toda tabela com `coproperty_id`; RLS fail-closed | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md); [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |
| G-FISC | `abierto` (l.86, l.333); `en progreso` (l.31, l.134) sem dossiê datado (D-O3(2)) | factura de proveedor, CxP e identificação fiscal por país | [ADR-003](../../architecture/adr/ADR-003-dian-strategy.md) |
| G-PAY | `abierto` (l.87); `en progreso` (l.32) sem dossiê datado (D-O3(2)) | pagos salientes (fora de escopo, mas bloqueia E4 de pagos) | [ADR-002](../../architecture/adr/ADR-002-wompi-payment-flow.md) |
| G-COMPLIANCE-AUDIT | `en progreso` (l.79) | log append-only de aprobaciones de OC e de cambio de umbral | [catálogo](../../archive/2026-12/programa/catalogo-modulos.md) (M34) |
| G-ACCOUNTABILITY | `doc cumplido` (l.72) | umbrales em reglamento conjunto; acta de consejo | [modulo-licitacion-avanzada](../../product/modulo-licitacion-avanzada-e-procurement.md) l.37 |
| Pacote de país CO (D-J1) | `pendente CEO` | `country_pack`, `document_types`, `jurisdiction_rule` | [multi-pais](../../architecture/multi-pais-nucleo-y-adaptadores.md) §9 |

Sem gate próprio para M24 (catálogo, linha 61, coluna Gate `—`). Pergunta de escopo: ver D-1 e Q-5.

## 3. Atores e permissões

Papéis reais: `apps/api/src/auth/roles.ts:6-19` (`admin_ph`, `director`, `accountant`, `presidente_consejo`, `consejero`, `tesorero_consejo`, `secretario_consejo`, `revisor_fiscal`, `porteria`, `staff`, `residente`, `copropietario`, `platform_operator`). Não existe papel `purchasing` no código; a fonte de produto usa "Director / purchasing" (D-3).

Matriz planejada (C = criar; E = editar; V = ver; A1/A2 = aprovar OC até umbral 1 / 2; B = registrar acta de consejo sobre OC acima do umbral 2; S = suspender ou bloquear; L = ver log; vazio = sem acesso):

| Papel | Vendor | Contrato | OC | Umbrales | Evaluación | Log |
| --- | --- | --- | --- | --- | --- | --- |
| `admin_ph` | C, E, V, S | C, E, V | C, V, A1 | E (D-8) | C, V | V |
| `director` | V | C, E, V | C, V, A2 | V | C, V | V |
| `accountant` | V | V | V | V | sem acesso | V |
| `presidente_consejo` | V | V | V, B | V | V | V |
| `consejero` | V | V | V | V | V | sem acesso |
| `tesorero_consejo` | V | V | V | V | sem acesso | sem acesso |
| `secretario_consejo` | V | V | V, B | sem acesso | sem acesso | sem acesso |
| `revisor_fiscal` | V | V | V | V | sem acesso | L |
| `porteria`, `staff` | sem acesso | sem acesso | sem acesso | sem acesso | sem acesso | sem acesso |
| `residente`, `copropietario` | sem acesso | sem acesso | sem acesso | sem acesso | sem acesso | sem acesso |

Regras: a aprovação acima do umbral 2 é de consejo via M36 (`BOARD_MAJORITY`), nunca de `admin_ph` (ver [M36](M36-firma-aprobaciones.md)). `residente` e `copropietario` não veem proveedores; a vitrine é M27, com opt-in.

## 4. Histórias e regras

US-1: Como `admin_ph`, quero cadastrar un proveedor com identificação fiscal do meu país, para que a OC e o contrato apontem a uma entidade única.
US-2: Como `director`, quero criar um contrato com vigência e SLA, para acompanhar vencimentos.
US-3: Como `director`, quero solicitar uma OC e ver o nível de aprovação que ela exige, para não pedir aprovação fora da alçada.
US-4: Como `presidente_consejo`, quero aprovar ou registrar acta sobre OC acima do umbral 2, para cumprir o reglamento.
US-5: Como `admin_ph`, quero alerta de contrato por vencer a 30, 15 e 7 dias, para renovar a tempo.
US-6: Como `director`, quero registrar a avaliação periódica do proveedor, para comparar desempenho entre proveedores da mesma categoria.
US-7: Como `revisor_fiscal`, quero ver o log de aprovações de OC, para auditar a alçada.

Regras:
- RN-1: `vendors`, `contracts`, `purchase_orders`, `vendor_evaluations` e `approval_thresholds` exigem `coproperty_id`. Sem ele, a criação responde 400 (critério original preservado).
- RN-2: Identificação fiscal é `tax_id_type` + `tax_id`, com `tax_id_type` restrito a `country_pack.document_types`. Unicidade por (`coproperty_id`, `tax_id_type`, `tax_id`). CO: NIT para pessoa jurídica; CC ou CE para pessoa natural. Nenhum código assume NIT como universal.
- RN-3: Umbrales são parâmetros versionados por `coproperty_id` (product: "paramétricos por `coproperty_id`"). Plantilla de empresa (DB-B) com override por sede fica fora desta spec até decisão D-15 (pendente CEO). Valores de umbral 1 e umbral 2 não são definidos aqui: `[PENDENTE-ASESOR]` e D-4. Mudança de umbral cria nova versão; OC já aprovadas mantêm a versão vigente na data de aprovação.
- RN-4: OC ≤ umbral 1 → aprovação `admin_ph`. OC ≤ umbral 2 → aprovação `director` (D-3). OC > umbral 2 → estado `Requiere acta consejo` com adjunto manual (COO, rodada 4); não vai a `Aprobada` sem acta. Monoproveedor em categoría crítica gera alerta (COO, rodada 4).
- RN-5: Estados de OC: `Borrador → Pendiente aprobación → Aprobada → En ejecución → Recibida → Cerrada | Anulada`, com `Requiere acta consejo` como sub-estado (product, l.52 e l.96–102). Divergência com `Emitida` no diagrama de produto: D-2. Transição `Cerrada → Borrador` responde 409.
- RN-6: Montos são inteiros em unidades menores da moeda do país (`amount_minor bigint`), moeda de `country_pack.currency` (CO: COP, dado do pacote). Sem float, sem arredondamento no cliente.
- RN-7: Alertas de contrato em 30, 15 e 7 dias são disparados uma vez por janela, na zona `America/Bogota` (pacote CO).
- RN-8: `vendor_evaluations` exige `vendor_id` e período único por proveedor; score 1–5 por critério (product: score periódico com calidad e puntualidad). Avaliação de personal de proveedor é `VendorScorecard`, não avaliação individual (CHRO, [debate-chro](../../archive/2026-12/programa/debates/debate-chro.md)).
- RN-9: Suspensão ou bloqueio exige motivo (`status_reason`) e gera evento auditado. Vendor `Bloqueado` não recebe nova OC.
- RN-10: Póliza vencida do proveedor (M26) gera alerta; bloqueio automático da OC é pergunta aberta (Q-4).

Regras jurídicas (sem fonte validada; não são parecer):
- `[PENDENTE-ASESOR]` Exigência de consejo por monto e forma de registro da acta, conforme reglamento de propiedad horizontal e Ley 675 de 2001 (Q-2).
- `[PENDENTE-ASESOR]` Prazo de retenção de contratos, OC e avaliações (Q-1).
- `[PENDENTE-ASESOR]` Tratamento de dados de contacto e de tax_id de persona natural proveedora, Ley 1581 de 2012 (Q-3).

## 5. Modelo de dados

Todas as tabelas: `id uuid pk`, `coproperty_id uuid not null` (tenant, RLS), `country_code char(2) not null`, `created_at timestamptz`, `created_by uuid`. Estado real: nenhuma existe (seção 9). Nomes planejados em inglês.

`vendors`
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `tax_id_type` | text (`country_pack.document_types`) | não | não | unique (`coproperty_id`, `tax_id_type`, `tax_id`) |
| `tax_id` | text | não | sim (pessoa natural) | idem |
| `legal_name` | text | não | sim (pessoa natural) | — |
| `category_code` | text | não | não | index (`coproperty_id`, `category_code`) |
| `status` | enum `activo`, `suspendido`, `bloqueado` | não | não | index (`coproperty_id`, `status`) |
| `status_reason` | text | sim (obrigatório se não `activo`) | não | — |
| `contact_name`, `contact_email`, `contact_phone` | text | sim | sim | — |

`contracts`
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `vendor_id` | uuid fk `vendors` | não | não | index (`vendor_id`) |
| `starts_on`, `ends_on` | date (`ends_on >= starts_on`) | não | não | index (`coproperty_id`, `ends_on`) |
| `sla` | jsonb | sim | não | — |
| `framework_amount_minor` | bigint | sim | não | — |
| `currency_code` | char(3) | não | não | — |
| `document_id` | uuid (M16) | sim | não | — |
| `status` | enum `vigente`, `vencido`, `terminado` | não | não | index (`coproperty_id`, `status`) |

`approval_thresholds`
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `scope` | enum `coproperty`, `template` | não | não | — |
| `level1_amount_minor`, `level2_amount_minor` | bigint (`level1 < level2`) | não | não | — |
| `currency_code` | char(3) | não | não | — |
| `version` | int | não | não | unique (`coproperty_id`, `version`) |
| `valid_from` | date | não | não | index (`coproperty_id`, `valid_from`) |

Valores de `level1`/`level2`: `[PENDENTE-ASESOR]` e D-4. Nenhum valor é constante de código.

`purchase_orders`
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `vendor_id` | uuid fk `vendors` | não | não | index (`vendor_id`) |
| `contract_id` | uuid fk `contracts` | sim (recomendado acima do umbral 1) | não | — |
| `amount_minor` | bigint (`> 0`) | não | não | — |
| `currency_code` | char(3) | não | não | — |
| `status` | enum (RN-5) | não | não | index (`coproperty_id`, `status`) |
| `approval_level` | smallint (1, 2, 3 = consejo) | não | não | — |
| `threshold_version_id` | uuid fk `approval_thresholds` | não | não | — |
| `board_act_document_id` | uuid (M16) | sim | não | — |
| `idempotency_key` | text | sim na leitura, obrigatório na criação (API) | não | unique (`coproperty_id`, `idempotency_key`) |

`vendor_evaluations`
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `vendor_id` | uuid fk `vendors` | não | não | unique (`vendor_id`, `period_start`) |
| `period_start`, `period_end` | date | não | não | — |
| `criteria` | jsonb (`{calidad, puntualidad, ...}`, 1–5) | não | não | — |
| `overall_score` | numeric(3,2) | não | não | — |

Consumidos, não criados aqui: `country_pack` e `jurisdiction_rule` ([multi-pais](../../architecture/multi-pais-nucleo-y-adaptadores.md) §3–4).

## 6. API

Planejado. Nenhuma rota existe (seção 9). Prefixo proposto `/v1/coproperties/:coproperty_id/...`. Papel = matriz da seção 3. Escrita financeira (`purchase_orders`) exige `Idempotency-Key`.

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| POST | `/vendors` | `admin_ph` | `tax_id_type`, `tax_id`, `legal_name`, `category_code`, contacto | 201 `Vendor` | 400 sem `coproperty_id` ou `tax_id` inválido ao país; 409 duplicado |
| GET | `/vendors`, `/vendors/:id` | matriz §3 | filtros `status`, `category_code`; paginação | 200 | 404 (inclui outro tenant, via RLS) |
| PATCH | `/vendors/:id/status` | `admin_ph` | `status`, `status_reason` | 200 | 422 sem motivo; 409 transição inválida |
| POST | `/contracts` | `admin_ph`, `director` | `vendor_id`, vigencia, SLA, monto marco, `document_id` | 201 | 400 `ends_on < starts_on`; 404 vendor |
| POST | `/purchase-orders` | `director`, `admin_ph` | `vendor_id`, `contract_id?`, `amount_minor`, `currency_code`; header `Idempotency-Key` | 201 `Borrador` | 400 sem `Idempotency-Key`; 200 idempotente com mesma resposta |
| POST | `/purchase-orders/:id/submit` | `director`, `admin_ph` | — | 200 `Pendiente aprobación` | 409 estado inválido |
| POST | `/purchase-orders/:id/approve` | conforme nível (RN-4) | `threshold_version_id` atual | 200 `Aprobada` | 403 papel insuficiente; 422 nível > umbral 2 sem acta |
| POST | `/purchase-orders/:id/board-act` | `presidente_consejo`, `secretario_consejo` | `board_act_document_id` | 200 | 422 sem documento; 409 OC não exige acta |
| POST | `/purchase-orders/:id/close` | `director` | — | 200 `Cerrada` | 409 se não `Recibida` |
| POST | `/purchase-orders/:id/reopen` | — | — | — | 409 `Cerrada → Borrador` (critério original) |
| PUT | `/approval-thresholds` | D-8 pendente | `level1_amount_minor`, `level2_amount_minor`, `valid_from` | 201 nova versão | 422 `level1 >= level2`; 403 fora de D-8 |
| POST | `/vendors/:id/evaluations` | `director`, `admin_ph` | `period_start`, `period_end`, `criteria` | 201 | 409 período duplicado; 422 score fora de 1–5 |

## 7. Eventos

Planejados; dependem de ADR-020 (`proposed`, outbox e envelope). Auditoria obrigatória em M34 (G-COMPLIANCE-AUDIT).

| Evento | Quando | Consumidor |
| --- | --- | --- |
| `vendor.created` | cadastro de proveedor | M34, M14 |
| `vendor.status_changed` | suspensão ou bloqueio (com motivo) | M34, M22 (se houver contrato em disputa) |
| `contract.expiring` | 30, 15 e 7 dias antes de `ends_on` | M44, notificação M6 (admin) |
| `purchase_order.status_changed` | cada transição (RN-5) | M34, M13 (somente leitura) |
| `purchase_order.board_act_required` | OC acima do umbral 2 | M36 (consejo) |
| `vendor_evaluation.recorded` | nova avaliação | M14 |
| `approval_threshold.versioned` | nova versão de umbral | M34 |

## 8. Requisitos não funcionais

Retenção: `[PENDENTE-ASESOR]` (Q-1). Nenhum prazo é definido nesta spec.
Auditoria: log append-only de aprovação de OC, mudança de umbral e status de vendor (M34).
Fuso e locale: alertas em `America/Bogota`; textos de produto em es-CO; documentação em pt-BR; timestamps em UTC (`timestamptz`).
Moeda: `amount_minor bigint`; moeda vinda do `country_pack`.
Desempenho: listas paginadas por cursor; índices da seção 5. Sem cálculo de score em tempo de leitura.

Separação Colômbia vs reaproveitável:

| Item | Específico da Colômbia (pacote CO) | Reaproveitável (núcleo) |
| --- | --- | --- |
| Identificação fiscal | NIT, CC, CE em `document_types` do pacote | `tax_id_type` + `tax_id` genérico |
| Moeda e fuso | COP, `America/Bogota` | `currency_code`, `timezone` lidos do pacote |
| Umbrales e regra de consejo | valor e exigência em `jurisdiction_rule` (`[PENDENTE-ASESOR]`) | tabela `approval_thresholds` versionada |
| Documentos de proveedor | RUT, cámara de comercio (tipos `document_kind` de dado) | repositório e vínculo `document_id` (M16) |
| Retenção, exógena, factura electrónica | fora desta spec (M13, M48, G-FISC) | — |
| Pagos salientes | fora desta spec (G-PAY; adaptador por país) | — |

Integrações que tocam pagamento, fiscal, documento ou banco referenciam [multi-pais-nucleo-y-adaptadores](../../architecture/multi-pais-nucleo-y-adaptadores.md) (§5 de catálogo de adaptadores). Nenhum requisito, termo ou integração do Brasil (fora do sistema, D-O1).

## 9. Estado real no repo

Verificado com grep em `apps/api/src`, `apps/web/src`, `packages/contracts/src`, `apps/api/db/migrations`:
- Tabelas: `apps/api/src/db/schema.ts` (`managementCompanies`), `:29` (`coproperties`), `:50` (`memberships`). Nenhuma tabela `vendors`, `contracts`, `purchase_orders`, `vendor_evaluations`. Migrations `0000_better_auth_core.sql`, `0001_tenant_rls.sql` sem proveedores.
- Rotas: `apps/api/src/app.ts:95-96` (lista `procurement.vendorBid`), `:174` (`GET /v1/public/vendor-bids/:token`). Nenhuma `/v1/vendors`, `/v1/contracts`, `/v1/purchase-orders`.
- Handler: `apps/api/src/modules/procurement/handlers.ts:1-22` (`handlePublicVendorBid`, marcado "Stub E1"). Este é M43, não M24.
- Fixture: `apps/api/src/modules/domain/dev-fixtures.ts` (tipo `VendorBidSession`), `:298-303` (fixture `vendorBid`, token de demonstração), `:504-507` (`getVendorBidByToken`). Teste: `apps/api/src/modules/p0-p1-routes.test.ts:85-89`.
- RLS: `apps/api/src/tenant/rls.ts:20-29` (`withUserContext`), `:31-` (`withTenantContext`, `coproperty_id`).
- Papéis: `apps/api/src/auth/roles.ts:6-19`; `COUNCIL_SHELL_ROLES` em `:25`; `FISCAL_OVERSIGHT_ROLES` em `:32`. Sem papel `purchasing`.
- Contratos: `packages/contracts/src/` sem `vendors.ts`, `purchase-orders.ts` nem `contracts.ts`. `operations.ts:3-12` (`obligationSchema`, M44) não é de M24.
- Web: nenhuma tela de proveedores em `apps/web/src`.

Conclusão: `spec-only`. Único código de domínio relacionado é o stub de M43.

## 10. Testes

Planejados (nenhum existe). Mapeados a US/RN. Defeito plausível em cada um.

- T-1 (US-1, RN-1): `POST /vendors` sem `coproperty_id` → 400. Defeito: proveedor órfão sem tenant.
- T-2 (RN-1, RN-2): proveedor da copropiedade A não aparece em B nem por ID (404). Defeito: fuga cross-tenant, bloqueante de G-TENANT.
- T-3 (RN-2): mesmo `tax_id` duplicado na mesma copropiedade → 409; na outra copropiedade → 201. Defeito: duplicado ou mistura entre tenants.
- T-4 (RN-2): `tax_id_type` fora de `country_pack.document_types` → 422. Defeito: identificador de outro país aceito como válido.
- T-5 (US-3, US-4, RN-4): OC ≤ umbral 1 aprovada por `admin_ph`; entre umbrales, só `director`; > umbral 2 sem acta não vai a `Aprobada`. Defeito: auto-aprovação de consejo ou alçada errada.
- T-6 (RN-5): `Cerrada → Borrador` → 409. Defeito: reabrir OC encerrada e reexecutar pagamento.
- T-7 (API, Idempotency-Key): mesma chave em dois `POST /purchase-orders` cria uma OC. Defeito: OC duplicada.
- T-8 (RN-6): `amount_minor` aceita apenas inteiro positivo; soma de OCs é exata. Defeito: arredondamento de float.
- T-9 (RN-7): alerta de vencimiento dispara uma vez por janela de 30, 15 e 7 dias, com data calculada em `America/Bogota`. Defeito: alerta duplicado ou dia errado.
- T-10 (RN-8): avaliação com período repetido → 409; score 0 ou 6 → 422. Defeito: score inválido na comparação entre proveedores.
- T-11 (matriz §3): `residente`, `copropietario`, `porteria`, `staff` recebem 403 em todas as rotas de M24. Defeito: vazamento de dados de proveedor a residente.
- T-12 (RN-9): suspensão sem `status_reason` → 422; com motivo, evento `vendor.status_changed` aparece no log. Defeito: bloqueio sem rastro.
- T-13 (RN-3): mudança de umbral cria nova versão e não altera OC já aprovada. Defeito: reaprovação retroativa.

## 11. Debate e decisões

Debate é simulação, não decisão do CEO. Fontes: [debate-coo-detalle-es-co](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md) (rodada 4), [debate-cfo](../../archive/2026-12/programa/debates/debate-cfo.md), [debate-chro](../../archive/2026-12/programa/debates/debate-chro.md), [debate-cco](../../archive/2026-12/programa/debates/debate-cco.md), [debate-legal](../../archive/2026-12/programa/debates/debate-legal.md), [debate-critic](../../archive/2026-12/programa/debates/debate-critic.md).

| Papel | Posição (simulação) | Impacto |
| --- | --- | --- |
| CEO | Decide D-1, D-2, D-3, D-8 (acta G0-1 já fixou M24). | Decisão, não debate. |
| CTO | RLS por `coproperty_id` antes de qualquer tabela; umbrales versionados; `Idempotency-Key` em OC; testes de contrato por país. | Impacto alto: G-TENANT. |
| SD | Wireframe de OC com estado `Requiere acta consejo` visível; alerta de contrato com ação clara. | Impacto médio (UX de OC). |
| SA | Proveedor é entidade de L2 (copropiedad), não de L0; L1 vê agregado. | Impacto médio (arquitetura de tenant). |
| DP | Mínimo de PII: contacto opcional; `tax_id` de persona natural sob Q-3. | Impacto médio. |
| CPO | Widget de proveedores em DB-A/DB-B usa M24 exclusivamente (COO, rodada 4). | Impacto médio. |
| CFO | Dados mestres de terceiros por tenant; umbrales COP não calibrados (D-4); exógena fica em M13. | Impacto alto. |
| COO | Propõe M24 proveedor, contrato, OC, umbrales; estado `Requiere acta consejo`; contrato recomendado acima do umbral 1; alerta monoproveedor. | Impacto alto (fonte da regra de aprovação). |
| CMO | Sem impacto: M24 não é canal de marketing; vitrine é M27. | Motivo: fora do escopo de comunicação. |
| CHRO | Personal de proveedor é `employment: vendor`; avaliação por `VendorScorecard`; validar com abogado laboral colombiano (D-7). | Impacto médio. |
| CCO | M24 Capa B é pré-requisito de vitrine M27 e de G-MARKETPLACE (debate-cco:79, 199). | Impacto médio (bloqueia M27, não M24). |
| CCS | Sem impacto direto: capacitação de admin em umbrales e alertas fica no plano de adoção (CCS não tem debate específico sobre M24). | Motivo: sem debate próprio. |
| CSO | Sem impacto direto nesta spec: log append-only e RLS são exigidos por G-COMPLIANCE-AUDIT e G-TENANT. | Motivo: segurança coberta pelos gates. |
| Legal | Umbrales e exigência de consejo vêm de reglamento de PH e Ley 675 `[PENDENTE-ASESOR]`; Ley 1581 para dados de persona natural `[PENDENTE-ASESOR]`. | Impacto alto (Q-1 a Q-3). |
| Crítico | C-1 OC alta sem acta de consejo; C-2 pagamento duplicado em export manual (fora desta spec); C-3 monoproveedor em ascensor sem alerta; C-4 umbrales não calibrados; C-5 confusão M16 e M24 em vendas (debate-coo-detalle:186). | Impacto alto. |

Decisões:
- D-1: ID canônico é M24 (acta G0-1, §2, `aceita`). Os aliases "M24 → M16" de [debate-coo](../../archive/2026-12/programa/debates/debate-coo.md) (l.13, l.120) são anteriores à acta e devem ser atualizados. O frontmatter de `modulo-proveedores-contratos.md` ainda diz `module_id: M16` (l.144–152): corrigir (M24-1). Estado: `aceita`.
- D-2: Estados de OC. Produto l.52 (sem `Emitida`) × diagrama l.96–102 (`Emitida`). Estado: `pendente CEO`.
- D-3: Papel que aprova entre umbral 1 e 2: `director` ou um papel `purchasing` novo (não existe em `roles.ts`). Estado: `pendente CEO`.
- D-4: Valores de umbral 1 e 2 em moeda do país. Estado: `pendente asesor` + CFO.
- D-5: Identificação fiscal por país via `document_types` do pacote, com CO: NIT/CC/CE. Estado: `pendente CEO` (D-J1 de multi-país) e `pendente asesor`.
- D-6: Factura de proveedor como borrador de CxP entra em M24 (catálogo E4 ext., linha 108) ou só em M48. Estado: `pendente CEO` + CFO; depende de G-FISC.
- D-7: Personal de proveedor (`employment: vendor`) fica em `modulo-personal-colaboradores` com vínculo a `vendor_id`. Estado: `pendente CEO` + CHRO + Legal.
- D-8: Quem edita umbrales (admin_ph, presidente_consejo ou consejo com acta). Estado: `pendente CEO`.
- D-9: Pagos salientes e conciliação fora de M24 (M35, M13; G-PAY). Estado: `pendente CEO` + CFO.
- D-10: Portal de cotización e licitação fora de M24 (M43; G-VENDOR-PORTAL). Estado: `pendente CEO`.
- D-11: Pólizas e siniestros fora de M24; M24 só lê estado (M26). Estado: `pendente CEO`.
- D-12: Vitrine opt-in (M27) e marketplace (G-MARKETPLACE) fora de M24. Estado: `pendente CEO` + CCO.
- D-13: Repositório documental (M16) fora de M24; vínculo por referência. Estado: `pendente CEO`.
- D-14: Exógena, retenciones e factura electrónica fora de M24 (M13; G-FISC). Estado: `pendente CEO` + CFO + asesor.
- D-15: Override por sede (DB-B) da plantilla de empresa para umbrales (RN-3). Estado: `pendente CEO`.

Objeções:
- C-1 (Crítico): OC alta sem acta de consejo. Resposta: RN-4 bloqueia `Aprobada`.
- C-2 (Crítico): pagamento duplicado em export manual. Resposta: fora de escopo; M35/M13.
- C-3 (Crítico): monoproveedor em categoría crítica sem alerta. Resposta: alerta em RN-4.
- C-4 (Crítico): umbrales não calibrados. Resposta: D-4 bloqueia E4.
- C-5 (Crítico): confusão M16 (documentos) e M24 (proveedores) em vendas. Resposta: D-1 e uso exclusivo do ID M24 em material comercial.
- C-6 (Crítico): G-TENANT aparece `en progreso` e `abierto` no mesmo crítico (l.25/l.80 e l.327). Resposta: registrar em conflito de fonte (seção 12).

## 12. Perguntas abertas

| ID | Pergunta | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | Prazo de retenção de contratos, OC, avaliações e log de aprovação, na Colômbia. | Asesor legal CO | antes de E4 |
| Q-2 | Exigência de consejo por monto e forma de registro de acta, conforme reglamento de PH e Ley 675 de 2001. | Asesor legal CO + Legal | antes do primeiro piloto |
| Q-3 | Tratamento de contacto e `tax_id` de persona natural proveedora, conforme Ley 1581 de 2012. | Legal + DP | antes de E4 |
| Q-4 | Póliza do proveedor vencida: só alerta ou também bloqueia nova OC? | CFO + Legal (depende de M26) | antes de E4 |
| Q-5 | Integração WhatsApp: ID "M24" em `catalogo-modulos.md:273` (plano de integrações) × acta G0-1 (`INT-*` para integrações). Resolvido por D-O3(1): renomear para INT-WA. | CEO + CTO | antes de D3 |
| Q-6 | Conflito de fonte C-6 (G-TENANT): resolvido por D-O3(2) como `abierto`; `en progreso` sem dossiê datado. | CTO | antes de E4 |

## 13. Riscos

- R-1: Umbrales sem valor levam a aprovação no nível errado. Mitigação: D-4 bloqueia E4; aprovação só com `threshold_version_id` vigente.
- R-2: Confusão entre M16 (documentos) e M24 (proveedores) em vendas e docs. Mitigação: D-1 e revisão de material comercial.
- R-3: Fuga de dados de proveedor entre copropiedades. Mitigação: RLS (T-2) e G-TENANT.
- R-4: Dados de persona natural proveedora sem retenção definida. Mitigação: Q-1 e Q-3.
- R-5: Estados de OC divergem entre produto e diagrama (D-2) e a implementação escolhe um deles por acidente. Mitigação: D-2 antes de E4.

## 14. Fora de escopo do sistema

- Pagos salientes e conciliação (M35, M13; G-PAY; D-9).
- OCR e borrador de factura de proveedor (M48; D-6).
- Portal de cotización y licitación (M43; G-VENDOR-PORTAL; D-10).
- Pólizas e siniestros (M26; M24 só lê estado; D-11).
- Vitrine opt-in (M27) e marketplace (G-MARKETPLACE; D-12).
- Repositório documental (M16; D-13).
- Exógena, retenciones e factura electrónica (M13; G-FISC; D-14).
- Personal de proveedor como funcionário (ver D-7).

## 15. Backlog

| ID | Épica | Item | Gate |
| --- | --- | --- | --- |
| M24-1 | E0 | Corrigir `module_id` e referências de M16 para M24 em `modulo-proveedores-contratos.md` e aliases em debates (D-1). | G-SCOPE |
| M24-2 | E4 ext. | Tabelas `vendors`, `contracts`, `vendor_evaluations` com RLS por `coproperty_id` e `country_code`. | G-TENANT |
| M24-3 | E4 ext. | `purchase_orders`, `approval_thresholds` e máquina de estados (RN-4, RN-5), com `Idempotency-Key`. | G-TENANT, G-COMPLIANCE-AUDIT, D-2, D-3, D-4 |
| M24-4 | E6 ext. | Alertas de contrato e póliza via M44 e M26. | G-LEGAL-OPS, G-TENANT |
| M24-5 | E4 ext. | Avaliação de proveedor (`vendor_evaluations`) e widget em DB-A/DB-B. | G-TENANT |
| M24-6 | E4 ext. | Borrador de CxP a partir de factura de proveedor (M48). | G-FISC, D-6 |
| M24-7 | E0 | Decidir renomeação de "M24 WhatsApp" para INT-WA (Q-5). | G-OPS |

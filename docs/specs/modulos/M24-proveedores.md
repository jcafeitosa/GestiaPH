---
modulo: M24
estado: dominio
completude: 20
dono: INT
prioridade: P2
---

# M24 Proveedores (terceros, contratos, órdenes de compra, evaluación): spec técnica

Status de evidência: `parcial`. Fatia 1 implementada (`vendors` e `contracts`, rotas de proveedores e contratos, migration `0110_m24_vendors_contracts`, recorte do #583; sem OC, avaliações, alertas nem tela); o resto segue `spec-only` (seção 9). Linha do catálogo (`dominio`/20) fica para a próxima sincronização de catálogo.
Status de preparação: `bloqueado` (decisões D-2 a D-15 pendentes; G-TENANT, G-FISC e G-PAY `abierto` por D-O3(2)).
Jurisdição: `CO` (pacote de país inicial). O núcleo é neutro: nenhuma constante de país no código; umbrales, identificadores fiscais e regras legais entram como dado (`country_pack`, `jurisdiction_rule`, `approval_thresholds`).

Fontes: [modulo-proveedores-contratos](../../product/modulo-proveedores-contratos.md) (draft; frontmatter `module_id: M16`, ver D-1), [catalogo-modulos](../../programa/catalogo-modulos.md) (M24, linha 61; E4 ext., linha 108), [acta G0-1](../../programa/acta-g0-1-renumeracion-catalogo.md) (M24 canônico, §2), [critico-consolidado](../../programa/critico-consolidado.md), [multi-pais-nucleo-y-adaptadores](../../architecture/multi-pais-nucleo-y-adaptadores.md), debates [COO](../../programa/debates/debate-coo.md) e [COO detalle](../../programa/debates/debate-coo-detalle-es-co.md) (rodada 4), [CFO](../../programa/debates/debate-cfo.md), [CHRO](../../programa/debates/debate-chro.md), [CCO](../../programa/debates/debate-cco.md).

## 1. Escopo

Entra (planejado):
- Cadastro de proveedor (`vendors`) por copropiedad, com identificação fiscal conforme o `country_pack` (CO: NIT, CC ou CE, conforme `document_types`), categoria, contacto e estado `Activo · Suspendido · Bloqueado` (product).
- Contratos (`contracts`): vigencia, SLA, monto marco e referência ao documento no repositório M16.
- Órdenes de compra (`purchase_orders`): estados, aprobación por umbral (umbral 1, umbral 2 e consejo) e adjunto de acta de consejo.
- Evaluación periódica del proveedor (`vendor_evaluations`).
- Alertas de vencimiento de contrato a 30, 15 y 7 días (parámetro de produto, `modelo-clientes-dashboards-integrados.md:80-86`, não norma legal).
- Leitura de estado de póliza do proveedor (M26) e de obligaciones (M44) para alerta.
- Factura de proveedor como borrador de CxP em `supplier_payables` (§5, RN-11; catálogo E4 ext., D-6 resolvido RF-122). OCR de facturas fica em M48.

Exclusões do sistema (detalhe e D-n na seção 14):
- Pagos salientes (M35, M13). Export exógena (M13).
- Portal de cotización y licitación (M43). Licitaciones e rendición (M32).
- Vitrine de profesionales opt-in (M27) e marketplace (G-MARKETPLACE).
- Personal de proveedor (`employment: vendor`), ver D-7.

Premissa de tenant: `coproperty_id` é o limite de dados. Um mesmo proveedor físico em duas copropiedades gera dois registros (CFO: dados mestres de terceiros por tenant, sem misturar entre copropiedades; [debate-cfo](../../programa/debates/debate-cfo.md)). Visão de portafolio (L1, DB-B) é leitura agregada, fora desta spec.

## 2. Bloqueios

| Gate / decisão | Estado (fonte) | Bloqueia | Fonte |
| --- | --- | --- | --- |
| G-TENANT | `abierto` (`critico-consolidado` l.80, l.327; `en progreso` em l.25 sem dossiê datado, D-O3(2)) | toda tabela com `coproperty_id`; RLS fail-closed | [critico-consolidado](../../programa/critico-consolidado.md); [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |
| G-FISC | `abierto` (l.86, l.333); `en progreso` (l.31, l.134) sem dossiê datado (D-O3(2)) | factura de proveedor, CxP e identificação fiscal por país | [ADR-003](../../architecture/adr/ADR-003-dian-strategy.md) |
| G-PAY | `abierto` (l.87); `en progreso` (l.32) sem dossiê datado (D-O3(2)) | pagos salientes (fora de escopo, mas bloqueia E4 de pagos) | [ADR-002](../../architecture/adr/ADR-002-wompi-payment-flow.md) |
| G-COMPLIANCE-AUDIT | `en progreso` (l.79) | log append-only de aprobaciones de OC e de cambio de umbral | [catálogo](../../programa/catalogo-modulos.md) (M34) |
| G-ACCOUNTABILITY | `doc cumplido` (l.72) | umbrales em reglamento conjunto; acta de consejo | [modulo-licitacion-avanzada](../../product/modulo-licitacion-avanzada-e-procurement.md) l.37 |
| Pacote de país CO (D-J1) | `pendente CEO` | `country_pack`, `document_types`, `jurisdiction_rule` | [multi-pais](../../architecture/multi-pais-nucleo-y-adaptadores.md) §9 |

Sem gate próprio para M24 (catálogo, linha 61, coluna Gate `—`). Pergunta de escopo: ver D-1 e Q-5.

## 3. Atores, permissões e matriz de partes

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

**Desvio registrado (fatia 1):** a matriz acima dá E (editar) em contratos a `admin_ph` e `director`, mas nesta fatia não existe rota de edição de contrato (nem PATCH): o contrato é gravado uma vez e `gestiaph_app` não tem UPDATE em `contracts`. Pendente, não construído.

Regras: a aprovação acima do umbral 2 é de consejo via M36 (`BOARD_MAJORITY`), nunca de `admin_ph` (ver [M36](M36-firma-aprobaciones.md)). `residente` e `copropietario` não veem proveedores; a vitrine é M27, com opt-in.

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Proveedor/fornecedor | contrato e OC claros, pago em dia | cadastro com identificação fiscal, avaliação contestável | SLA, documento fiscal válido | próprio contrato/OC via administradora | aceitar OC | recebe do condomínio (M9/M35), nunca cota retida (D20) | via SAC/administradora |
| Admin_ph | comprar sem burocracia nem fraude | vendor, contrato, OC até umbral 1, suspender/bloquear | umbral e acta quando exige | tudo do conjunto | OC umbral 1 | — | — |
| Director/administradora | compra padronizada L1 | contrato, OC até umbral 2, avaliação | não aprovar acima do umbral sem consejo | portfolio | OC umbral 2 | assinatura (M60) | via SAC/contrato |
| Consejo (presidente/secretario) | gasto alto autorizado | OC acima umbral 2 com acta, avaliação | acta registrada | OC e log | aprovação com acta | — | vetar OC |
| Tesorero/accountant/revisor | pago conferido | leitura de vendor/contrato/OC/log | segregação de quem aprova e quem paga | leitura/log | — | — | apontar OC sem respaldo |
| Residente/copropietario | gasto do conjunto transparente | resumo via consejo | pagar cota | resumo | — | cota que financia OC (D20) | PQRS/SAC |
| Portería/staff | receber entrega da OC | — sem acesso ao módulo | conferir entrega física | — | — | — | via admin_ph |
| Plataforma (GestiaPH) | avaliação periódica rastreável | — | marketplace fornecedor liga licitação→OC→CxP sem pago a terceiro no app além do condomínio | métricas de OC | — | custo da operação | — |

## 4. Histórias e regras

US-1: Como `admin_ph`, quero cadastrar un proveedor com identificação fiscal do meu país, para que a OC e o contrato apontem a uma entidade única.
US-2: Como `director`, quero criar um contrato com vigência e SLA, para acompanhar vencimentos.
US-3: Como `director`, quero solicitar uma OC e ver o nível de aprovação que ela exige, para não pedir aprovação fora da alçada.
US-4: Como `presidente_consejo`, quero aprovar ou registrar acta sobre OC acima do umbral 2, para cumprir o reglamento.
US-5: Como `admin_ph`, quero alerta de contrato por vencer a 30, 15 e 7 dias, para renovar a tempo.
US-6: Como `director`, quero registrar a avaliação periódica do proveedor, para comparar desempenho entre proveedores da mesma categoria.
US-7: Como `revisor_fiscal`, quero ver o log de aprovações de OC, para auditar a alçada.

Regras:
- RN-1: `vendors`, `contracts`, `purchase_orders`, `vendor_evaluations`, `approval_thresholds` e `supplier_payables` exigem `coproperty_id`. Sem ele, a criação responde 400 (critério original preservado).
- RN-2: Identificação fiscal é `tax_id_type` + `tax_id`, com `tax_id_type` restrito a `country_pack.document_types`. Unicidade por (`coproperty_id`, `tax_id_type`, `tax_id`). CO: NIT para pessoa jurídica; CC ou CE para pessoa natural. Nenhum código assume NIT como universal.
- RN-3: Umbrales são parâmetros versionados por `coproperty_id` (product: "paramétricos por `coproperty_id`"). Plantilla de empresa (DB-B) com override por sede fica fora desta spec até decisão D-15 (pendente CEO). Valores de umbral 1 e umbral 2 não são definidos aqui: `[PENDENTE-ASESOR]` e D-4. Mudança de umbral cria nova versão; OC já aprovadas mantêm a versão vigente na data de aprovação. **Dono único (RF-121, reconciliação 2026-12-14):** `approval_thresholds` mora só nesta spec; o M32 consome `threshold_version_id` (seus `UM_MENOR`/`UM_LICITACION` são `level1`/`level2` desta tabela — D-6 do M32 resolvido) e o limiar de revisão OCR do M48 é regra própria do M48, não desta tabela.
- RN-4: OC ≤ umbral 1 → aprovação `admin_ph`. OC ≤ umbral 2 → aprovação `director` (D-3). OC > umbral 2 → estado `Requiere acta consejo` com adjunto manual (COO, rodada 4); não vai a `Aprobada` sem acta. Monoproveedor em categoría crítica gera alerta (COO, rodada 4).
- RN-5: Estados de OC: `Borrador → Pendiente aprobación → Aprobada → En ejecución → Recibida → Cerrada | Anulada`, com `Requiere acta consejo` como sub-estado (product, l.52 e l.96–102). Divergência com `Emitida` no diagrama de produto: D-2. Transição `Cerrada → Borrador` responde 409.
- RN-6: Montos são inteiros em unidades menores da moeda do país (`amount_minor bigint`), moeda de `country_pack.currency` (CO: COP, dado do pacote). Sem float, sem arredondamento no cliente.
- RN-7: Alertas de contrato em 30, 15 e 7 dias são disparados uma vez por janela, na zona `America/Bogota` (pacote CO).
- RN-8: `vendor_evaluations` exige `vendor_id` e período único por proveedor; score 1–5 por critério (product: score periódico com calidad e puntualidad). Avaliação de personal de proveedor é `VendorScorecard`, não avaliação individual (CHRO, [debate-chro](../../programa/debates/debate-chro.md)).
- RN-9: Suspensão ou bloqueio exige motivo (`status_reason`) e gera evento auditado. Vendor `Bloqueado` não recebe nova OC. Saída de `bloqueado`: só `bloqueado -> activo`, por desbloqueio de `admin_ph` com motivo obrigatório (até 500 caracteres); `suspendido` segue sem mudança (§6, §9). `[DECIDIDO-CEO 2026-12-11, revogável]`
- RN-10: Póliza vencida do proveedor (M26) gera alerta; bloqueio automático da OC é pergunta aberta (Q-4).
- RN-11: **CxP de proveedor mora no M24** (dono único, RF-122, reconciliação 2026-12-14): nasce `draft` em `supplier_payables` (§5) por confirmação humana de factura via M48 (evento `invoice.ingest.confirmed.v1`; M48 RN-7/RN-9) ou por cadastro manual; nunca por agente de extração. Aprovação do pagamento segue a segregação do M53 (quem confirmou no M48 não aprova) e a execução é pagamento do condomínio via M9; o M48 não paga nem guarda a CxP.

Regras jurídicas (sem fonte validada; não são parecer):
- `[PENDENTE-ASESOR]` Exigência de consejo por monto e forma de registro da acta, conforme reglamento de propiedad horizontal e Ley 675 de 2001 (Q-2).
- `[PENDENTE-ASESOR]` Prazo de retenção de contratos, OC e avaliações (Q-1).
- `[PENDENTE-ASESOR]` Tratamento de dados de contacto e de tax_id de persona natural proveedora, Ley 1581 de 2012 (Q-3).

## 5. Modelo de dados

Todas as tabelas: `id uuid pk`, `coproperty_id uuid not null` (tenant, RLS), `country_code char(2) not null`, `created_at timestamptz`, `created_by uuid`. Estado real: `vendors` e `contracts` existem (fatia 1, seção 9), com os nomes e as colunas abaixo ajustados ao que a fatia grava; as demais tabelas não existem. Nomes planejados em inglês.

`vendors`
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `tax_id_type` | text (`country_pack.document_types`) | não | não | unique (`coproperty_id`, `tax_id_type`, `tax_id`) |
| `tax_id` | text | não | sim (pessoa natural) | idem |
| `name` | text | não | sim (pessoa natural) | — |
| `category` | text | não | não | index (`coproperty_id`, `category`) |
| `status` | enum `active`, `suspended`, `blocked` (código; `draft` e `pending_review` existem só no domínio, o CHECK do banco recusa) | não | não | index (`coproperty_id`, `status`) |
| `status_reason` | text | sim (obrigatório se não `activo`) | não | — |
| `contact_name`, `contact_email`, `contact_phone` | text | sim | sim | — |

`contracts`
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `vendor_id` | uuid fk `vendors` | não | não | index (`vendor_id`) |
| `starts_on`, `ends_on` | date (`ends_on >= starts_on`) | não | não | index (`coproperty_id`, `ends_on`) |
| `sla_text` | text (até 2000 caracteres) | sim | não | — |
| `amount_minor` | bigint (`>= 0`, RN-6; CHECK `contracts_amount_check`) | não | não | — |
| `currency` | char(3); igual à moeda do country pack (COP em CO) | não | não | — |
| `document_ref` | text (referência ao M16, até 200 caracteres; D-13) | sim | não | — |
| `status` | enum `vigente`, `vencido`, `terminado`; nesta fatia só `vigente` é gravado | não | não | index (`coproperty_id`, `status`) |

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

`supplier_payables` (CxP de proveedor — dono M24, RF-122; nasce `draft` por RN-11)
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `vendor_id` | uuid fk `vendors` | não | não | index (`vendor_id`) |
| `contract_id` | uuid fk `contracts` | sim | não | — |
| `purchase_order_id` | uuid fk `purchase_orders` | sim | não | index (`purchase_order_id`) |
| `invoice_ingest_id` | uuid (origem M48, sem FK cruzada) | sim | não | unique (`coproperty_id`, `invoice_ingest_id`) quando não nulo (RN-6 do M48: mesma factura não gera duas CxP) |
| `amount_minor` | bigint (`> 0`, RN-6) | não | não | — |
| `currency_code` | char(3) | não | não | — |
| `due_date` | date | sim | não | index (`coproperty_id`, `due_date`) |
| `status` | enum `draft`, `approved`, `paid`, `voided` | não | não | index (`coproperty_id`, `status`) |
| `idempotency_key` | text | sim na leitura, obrigatório na criação (API) | não | unique (`coproperty_id`, `idempotency_key`) |

`approved` exige aprovação com segregação do M53; `paid` só por execução M9 do pagamento do condomínio. Não há tabela `invoices` paralela: a referência antiga do M48 a "`invoices` de M24" é esta tabela.

Consumidos, não criados aqui: `country_pack` e `jurisdiction_rule` ([multi-pais](../../architecture/multi-pais-nucleo-y-adaptadores.md) §3–4); factura/ingestão OCR (`invoice_ingests` do M48, via evento).

## 6. API

Fatia 1 implementada (seção 9): as rotas de `vendors` e `contracts` existem com o prefixo `/v1/coproperties/:coproperty_id/...`. As demais rotas são planejadas. Papel = matriz da seção 3. Escrita financeira (`purchase_orders`) exige `Idempotency-Key`.

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| POST | `/v1/coproperties/:coproperty_id/vendors` | `admin_ph` | `tax_id_type`, `tax_id`, `name`, `category`, `contact_name`, `contact_email`, `contact_phone`; header `Idempotency-Key` | 201 `vendor` (200 em replay com a mesma chave e corpo) | 400 `idempotency_key_required`; 422 `tax_id_type_not_allowed`; 409 `tax_identity_taken`; 409 `idempotency_key_reused` |
| GET | `/v1/coproperties/:coproperty_id/vendors`, `.../vendors/:vendor_id` | matriz §3 | filtros `status`, `category`; `limit` (1 a 100). Paginação por cursor: pendente (S5, §9) | 200 | 404 `vendor_not_found` (inclui outro tenant, via RLS) |
| PATCH | `/v1/coproperties/:coproperty_id/vendors/:vendor_id` | `admin_ph` | `status`, `status_reason`, e os campos editáveis (`name`, `category`, `contact_*`); `tax_id` ou `tax_id_type` → 422 `tax_id_immutable` | 200 | 422 `status_reason_required` sem motivo; 409 `invalid_status_transition` (de `blocked` só pelo desbloqueio; também quando a escrita condicional perde para outra mudança); 404 `vendor_not_found` |
| POST | `/v1/coproperties/:coproperty_id/vendors/:vendor_id/unblock` | `admin_ph` | `reason` (obrigatório, não vazio, até 500 caracteres); header `Idempotency-Key` | 200 `active` | 403 `forbidden_role`; 422 `reason_required`; 409 `invalid_status_transition` (só `bloqueado` sai); 409 `idempotency_key_reused`; 400 sem `Idempotency-Key`. Replay com a mesma chave e motivo: 200 sem segundo evento. Implementada nesta fatia (`[DECIDIDO-CEO 2026-12-11, revogável]`) |
| POST | `/v1/coproperties/:coproperty_id/vendors/:vendor_id/contracts` | `admin_ph`, `director` | `starts_on`, `ends_on`, `amount_minor`, `currency` (opcional; só a moeda do pacote), `sla_text`, `document_ref`; header `Idempotency-Key` | 201 `contract` (200 em replay com a mesma chave e corpo) | 400 `idempotency_key_required`; 422 `invalid_input` quando `ends_on < starts_on` (mesmo dia é válido) ou a moeda difere do pacote; 404 `vendor_not_found`; 409 `idempotency_key_reused` |
| GET | `/v1/coproperties/:coproperty_id/vendors/:vendor_id/contracts` | matriz §3 (leitura) | — | 200 `items` | 404 `vendor_not_found` |
| POST | `/v1/coproperties/:coproperty_id/purchase-orders` | `director`, `admin_ph` | `vendor_id`, `contract_id?`, `amount_minor`, `currency_code`; header `Idempotency-Key` | 201 `Borrador` | 400 sem `Idempotency-Key`; 200 idempotente com mesma resposta |
| POST | `/v1/coproperties/:coproperty_id/purchase-orders/:id/submit` | `director`, `admin_ph` | — | 200 `Pendiente aprobación` | 409 estado inválido |
| POST | `/v1/coproperties/:coproperty_id/purchase-orders/:id/approve` | conforme nível (RN-4) | `threshold_version_id` atual | 200 `Aprobada` | 403 papel insuficiente; 422 nível > umbral 2 sem acta |
| POST | `/v1/coproperties/:coproperty_id/purchase-orders/:id/board-act` | `presidente_consejo`, `secretario_consejo` | `board_act_document_id` | 200 | 422 sem documento; 409 OC não exige acta |
| POST | `/v1/coproperties/:coproperty_id/purchase-orders/:id/close` | `director` | — | 200 `Cerrada` | 409 se não `Recibida` |
| POST | `/v1/coproperties/:coproperty_id/purchase-orders/:id/reopen` | — | — | — | 409 `Cerrada → Borrador` (critério original) |
| PUT | `/v1/coproperties/:coproperty_id/approval-thresholds` | D-8 pendente | `level1_amount_minor`, `level2_amount_minor`, `valid_from` | 201 nova versão | 422 `level1 >= level2`; 403 fora de D-8 |
| POST | `/v1/coproperties/:coproperty_id/vendors/:vendor_id/evaluations` | `director`, `admin_ph` | `period_start`, `period_end`, `criteria` | 201 | 409 período duplicado; 422 score fora de 1–5 |
| POST | `/v1/coproperties/:coproperty_id/supplier-payables` | `accountant`, `admin_ph` (cadastro manual; via M48, só pelo evento confirmado — RN-11) | `vendor_id`, `amount_minor`, `currency_code`, `invoice_ingest_id?`, `purchase_order_id?`, `contract_id?`, `due_date?`; header `Idempotency-Key` | 201 `draft` | 409 `duplicate_invoice` (mesmo `invoice_ingest_id`); 422 `amount_minor` ≤ 0; 404 outro tenant |
| GET | `/v1/coproperties/:coproperty_id/supplier-payables` | matriz §3 (leitura) | filtros `status`, `vendor_id` | 200 `items` | 404 outro tenant |

## 7. Eventos

Planejados; dependem de ADR-020 (`proposed`, outbox e envelope). Auditoria obrigatória em M34 (G-COMPLIANCE-AUDIT).

| Evento | Quando | Consumidor |
| --- | --- | --- |
| `vendor.created` | cadastro de proveedor | M34, M14 |
| `vendor.status_changed` | suspensão ou bloqueio (com motivo) | M34, M22 (se houver contrato em disputa) |
| `vendor.status_unblocked` | desbloqueio `bloqueado -> activo` (com motivo); no código `vendor.status.unblocked.v1`. M53 (revisão anti-fraude) ainda não existe | M34, M53 (futuro) |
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

Fatia 1 (vendors e contracts), branch `claude/m24-proveedores`:
- Migration `apps/api/db/migrations/0110_m24_vendors_contracts.sql` (journal idx 110, `when` 1798004800000; snapshot `0110_snapshot.json`, `prevId` = id do snapshot 0109 da main, `0109_m34_audit_log`). Número e `when` seguem a fila viva `docs/engineering/banco-de-dados/fila-migrations.md` (máximo da main + 1, `when` + 100000); policies `TO gestiaph_app` (regra C). FORCE RLS nas duas tabelas, política `copropertyIsolation`, `gestiaph_app` com SELECT e INSERT, e UPDATE só em colunas editáveis de `vendors`; sem DELETE, sem UPDATE em `contracts`.
- Schema: `apps/api/src/db/schema.ts` (`vendors`, `contracts`). Constraints: `vendors_tax_identity_unique`, status em `active | suspended | blocked`, motivo obrigatório fora de `active`, `contracts_dates_check` (`ends_on >= starts_on`), `contracts_amount_check` (`amount_minor >= 0`), FK composta `contracts (vendor_id, coproperty_id)` para `vendors`, idempotência por (`coproperty_id`, `idempotency_key`).
- Domínio: `apps/api/src/modules/proveedores/domain/`: `vendors.ts` (núcleo de #195: transições de estado, identificação fiscal), `vendor-input.ts` (validação de criação e de PATCH), `contracts.ts` (vigência, monto, moneda), `country-pack.ts` (dados do pacote CO, D-5).
- Repositório: `repository.ts` (porta), `drizzle-repository.ts` (Postgres, `withTenantContext`), `memory-repository.ts` (duplo de teste com as mesmas regras). Casos de uso: `use-cases.ts`. HTTP: `handlers.ts`, registrado em `apps/api/src/app.ts`.
- Catálogo e contratos: `apps/api/src/openapi/catalog.ts`; `packages/contracts/src/proveedores.ts` (export `@gestiaph/contracts/proveedores`).
- Rotas: `POST` e `GET /v1/coproperties/:coproperty_id/vendors`; `GET` e `PATCH .../vendors/:vendor_id`; `POST .../vendors/:vendor_id/unblock`; `POST` e `GET .../vendors/:vendor_id/contracts`. Papéis: `apps/api/src/modules/proveedores/use-cases.ts` (`READ_ROLES`, `VENDOR_WRITE_ROLES`, `VENDOR_UNBLOCK_ROLES`, `CONTRACT_WRITE_ROLES`).
- Isolamento: `apps/api/src/tenant/cross-tenant-probes-proveedores.test.ts` (sondas A→B para `vendors` e `contracts`, registradas em `cross-tenant-probe-tables.ts`).

Ainda não existe: `purchase_orders`, `approval_thresholds`, `vendor_evaluations`, alertas de vencimento (RN-7), leitura de póliza (M26) e obligaciones (M44), telas em `apps/web`, papel `purchasing` (D-3). O evento `vendor.status.changed.v1` é gravado no `event_store` a cada mudança de estado; a criação de proveedor não gera evento nesta fatia.

Pendente (registrado, não construído nesta PR):
- S5: paginação por cursor de `GET /vendors` (hoje só `limit`).
- N6: motivos (`status_reason`) em armazenamento não apendável (hoje ficam na linha e no evento, ambos apendáveis).
- N5: teto exato de bigint (hoje a API aceita `amount_minor` até `Number.MAX_SAFE_INTEGER`).
- Desvio de §3: edição de contrato sem rota.

Conclusão: `parcial` (fatia 1). Único código de M43 relacionado continua sendo o stub de `procurement`, que não é M24.

## 10. Testes

Mapeados a US/RN. Defeito plausível em cada um. Estado após a fatia 1 em `[x]` (implementado e verde com Postgres) ou `[ ]` (planejado).

- [x] T-1 (US-1, RN-1): sem `X-Coproperty-Id` → 400 `missing_coproperty_id`; path que não é o header → 403 `forbidden_coproperty` (`http.test.ts`, `cross-tenant`). Defeito: proveedor órfão sem tenant.
- [x] T-2 (RN-1, RN-2): proveedor de A não aparece em B nem por ID (404) e não pode ser movido (sondas `cross-tenant-probes-proveedores.test.ts`; `use-cases.test.ts`; `drizzle-repository.test.ts`, FK composta). Defeito: fuga cross-tenant, bloqueante de G-TENANT.
- [x] T-3 (RN-2): mesmo `tax_id` na mesma copropiedade → 409 `tax_identity_taken`; na outra → 201 (`use-cases.test.ts`, `drizzle-repository.test.ts`). Defeito: duplicado ou mistura entre tenants.
- [x] T-4 (RN-2): `tax_id_type` fora de `country_pack.document_types` → 422 `tax_id_type_not_allowed` (`vendor-input.test.ts`, `use-cases.test.ts`). Defeito: identificador de outro país aceito como válido.
- [ ] T-5 (US-3, US-4, RN-4): OC e umbrales. Fora da fatia 1.
- [ ] T-6 (RN-5): OC. Fora da fatia 1.
- [x] T-7 (API, Idempotency-Key): replay com mesma chave e corpo → 200 sem segunda linha; mesma chave com corpo diferente → 409 `idempotency_key_reused` (vendors e contracts; `http.test.ts`, `use-cases.test.ts`). OC: pendente. Defeito: registro duplicado.
- [x] T-8 (RN-6): `amount_minor` aceita só inteiro não negativo (`contracts.test.ts`, `http.test.ts`); valor exato em bigint (`drizzle-repository.test.ts`, 987 654 321 000). Soma de OCs: pendente. Defeito: arredondamento de float.
- [ ] T-9 (RN-7): alerta de vencimento. Fora da fatia 1.
- [ ] T-10 (RN-8): avaliação. Fora da fatia 1.
- [x] T-11 (matriz §3, parcial): `residente`, `porteria`, `staff` e `supervisor_seguridad` recebem 403 em todas as rotas de M24; `accountant` e `director` não criam nem editam vendor; `revisor_fiscal` não cria contrato (`http.test.ts`, via handlers, sem banco). Não cobertos por HTTP: `copropietario` (sem usuário de dev com esse papel) e a leitura de `tesorero_consejo` e `secretario_consejo` (o dev-store não tem usuários com esses papéis; a lista de leitura está em `READ_ROLES`). Defeito: vazamento de dados de proveedor a residente.
- [x] T-12 (RN-9): suspensão sem `status_reason` → 422 `status_reason_required` sem escrita; com motivo, evento `vendor.status.changed.v1` no `event_store` (`use-cases.test.ts`, `drizzle-repository.test.ts`). Defeito: bloqueio sem rastro.
- [ ] T-13 (RN-3): mudança de umbral. Fora da fatia 1.
- [x] T-14 (saída de bloqueado, domínio): `blocked -> active` aceito pelo plano de desbloqueio; `blocked -> suspended` recusado; `active -> desbloqueio` e `suspended -> desbloqueio` recusados; motivo vazio ou acima de 500 caracteres recusado (`domain/vendors.test.ts`, `domain/vendor-input.test.ts`). Defeito: saída indevida de bloqueado.
- [x] T-15 (saída de bloqueado, caso de uso): papel diferente de `admin_ph` → `forbidden_role` sem escrita; motivo vazio → `reason_required` sem escrita; `admin_ph` com motivo → `activo` e evento `vendor.status.unblocked.v1` com o motivo; replay com a mesma chave não grava segundo evento; mesma chave com motivo diferente → `idempotency_key_reused` (`use-cases.test.ts`). Defeito: desbloqueio sem responsável ou sem motivo. Gravação no Postgres: `drizzle-repository.test.ts` cobre o payload do evento `vendor.status.unblocked.v1` com o motivo, `status_reason` limpo e duas escritas concorrentes sobre o mesmo vendor bloqueado (um único evento).
- [x] T-16 (HTTP, desbloqueio): `POST .../unblock` com papel fora de `admin_ph` → 403 `forbidden_role` (também em todas as rotas de M24, `http.test.ts`); sem motivo ou motivo em branco → 422 `reason_required`; sem `Idempotency-Key` → 400; campo extra → 422 `invalid_input`. Happy path com Postgres (bloqueado → `active` 200, replay 200, segundo desbloqueio 409 `invalid_status_transition`): executado com Postgres em `http.test.ts` (bloco com `TEST_DATABASE_URL`). Defeito: desbloqueio sem responsável identificado.

Também cobertos nesta fatia: contrato com `ends_on` anterior a `starts_on` (422, domínio e CHECK do banco); mesmo dia é válido (`ends_on >= starts_on`, `[DECIDIDO-CEO 2026-12-11, revogável]`); `gestiaph_app` sem permissão para alterar `tax_id`, sem DELETE e sem UPDATE em `contracts` (`drizzle-repository.test.ts`); `vendor.status.changed.v1` dentro do padrão de evento (`EVENT_TYPE_PATTERN`).

## 11. Debate e decisões

Debate é simulação, não decisão do CEO. Fontes: [debate-coo-detalle-es-co](../../programa/debates/debate-coo-detalle-es-co.md) (rodada 4), [debate-cfo](../../programa/debates/debate-cfo.md), [debate-chro](../../programa/debates/debate-chro.md), [debate-cco](../../programa/debates/debate-cco.md), [debate-legal](../../programa/debates/debate-legal.md), [debate-critic](../../programa/debates/debate-critic.md).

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
- D-1: ID canônico é M24 (acta G0-1, §2, `aceita`). Os aliases "M24 → M16" de [debate-coo](../../programa/debates/debate-coo.md) (l.13, l.120) são anteriores à acta e devem ser atualizados. O frontmatter de `modulo-proveedores-contratos.md` ainda diz `module_id: M16` (l.144–152): corrigir (M24-1). Estado: `aceita`.
- D-2: Estados de OC. Produto l.52 (sem `Emitida`) × diagrama l.96–102 (`Emitida`). Estado: `pendente CEO`.
- D-3: Papel que aprova entre umbral 1 e 2: `director` ou um papel `purchasing` novo (não existe em `roles.ts`). Estado: `pendente CEO`.
- D-4: Valores de umbral 1 e 2 em moeda do país. Estado: `pendente asesor` + CFO.
- D-5: Identificação fiscal por país via `document_types` do pacote, com CO: NIT/CC/CE. Estado: `pendente CEO` (D-J1 de multi-país) e `pendente asesor`.
- D-6: Factura de proveedor como borrador de CxP: **entra em M24** na tabela `supplier_payables` (§5, RN-11); o M48 só extrai, confirma com humano e emite `invoice.ingest.confirmed.v1` — não guarda CxP nem paga. Estado: `aceita` (reconciliação RF-122, 2026-12-14: dono único M24); calibração fiscal segue dependente de G-FISC.
- D-7: Personal de proveedor (`employment: vendor`) fica em `modulo-personal-colaboradores` com vínculo a `vendor_id`. Estado: `pendente CEO` + CHRO + Legal.
- D-8: Quem edita umbrales (admin_ph, presidente_consejo ou consejo com acta). Estado: `pendente CEO`.
- D-9: Pagos salientes e conciliação fora de M24 (M35, M13; G-PAY). Estado: `pendente CEO` + CFO.
- D-10: Portal de cotización e licitação fora de M24 (M43; G-VENDOR-PORTAL). Estado: `pendente CEO`.
- D-11: Pólizas e siniestros fora de M24; M24 só lê estado (M26). Estado: `pendente CEO`.
- D-12: Vitrine opt-in (M27) e marketplace (G-MARKETPLACE) fora de M24. Estado: `pendente CEO` + CCO.
- D-13: Repositório documental (M16) fora de M24; vínculo por referência. Estado: `pendente CEO`.
- D-14: Exógena, retenciones e factura electrónica fora de M24 (M13; G-FISC). Estado: `pendente CEO` + CFO + asesor.
- D-15: Override por sede (DB-B) da plantilla de empresa para umbrales (RN-3). Estado: `pendente CEO`.

Decisões tomadas na fatia 1 (2026-12-11, sem decisão do CEO; revogáveis):
- D-5 (identificação fiscal CO): NIT para pessoa jurídica, CC e CE para pessoa natural, em `country-pack.ts`. `[DECIDIDO-CEO 2026-12-10, revogável]`: é a recomendação da spec; o pacote de país (D-J1) segue pendente de CEO.
- D-13 (M16): `contracts.document_ref` é texto (referência ao documento do repositório), sem FK. `[DECIDIDO-CEO 2026-12-10, revogável]`: é a recomendação da spec.
- Saída de `blocked` (`[DECIDIDO-CEO 2026-12-11, revogável]`, substitui a decisão de 2026-12-10 que tornava `blocked` terminal): `blocked -> active` é a única saída de `blocked`, só pela rota de desbloqueio (`POST .../unblock`), com papel `admin_ph` e motivo obrigatório (até 500 caracteres). Por `PATCH` de status, `blocked` não muda. `suspended` não muda (segue `suspended -> active` e `suspended -> blocked`). Nota no código: a revisão anti-fraude M53 dos desbloqueios não foi construída; ela lerá o evento `vendor.status.unblocked.v1`.
- Estados persistidos de proveedor: `active`, `suspended`, `blocked` (nomes em inglês, §5). `draft` e `pending_review` do núcleo não são gravados nesta fatia.
- `ends_on >= starts_on` no CHECK e no domínio (mesmo dia é válido), como decidido pelo CEO em 2026-12-11 (`[DECIDIDO-CEO 2026-12-11, revogável]`); a spec (§5) já dizia `>=`. A migration foi renumerada para `0101` no merge com a main (a main já tinha `0098_m16_m53`, `0099_walkie_channel_member` e `0100_payment_intents`; regra do CTO: max da main + 1).
- Idempotência de `vendors` e `contracts` com colunas `idempotency_key` e `idempotency_fingerprint`; a spec só previa a chave em OC.
- Número da migration: 0110 (max da main 0109 + 1, `when` = maior `when` da main + 100000), no turno da fila viva (recorte do #583).
- Contacto (`contact_*`) e `tax_id` de pessoa natural: armazenados sem regra de retenção. `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` (Q-1 e Q-3 seguem abertas).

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
- OCR de facturas de proveedor (M48). O borrador de CxP em si é deste módulo (`supplier_payables` §5, RN-11/D-6 resolvido RF-122), criado a partir da confirmação do M48.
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
| M24-6 | E4 ext. | Borrador de CxP (`supplier_payables`) a partir de factura de proveedor confirmada (M48, RN-11). | G-FISC |
| M24-7 | E0 | Decidir renomeação de "M24 WhatsApp" para INT-WA (Q-5). | G-OPS |

## Critérios de aceite (verificação 2026-12-12)

Aceite por fatia só com evidência automatizada dos itens abaixo; OC, avaliações e alertas (fora da fatia 1) não são aceitos por esta seção até existirem com os seus T verdes.

- **US/RN/T sob medida:** US-1+RN-1/RN-2/T-1..T-4 (sem `X-Coproperty-Id` → 400 `missing_coproperty_id`; path ≠ header → 403; mesmo `tax_id` na mesma copropiedade → 409 `tax_identity_taken` e na outra → 201; `tax_id_type` fora de `country_pack.document_types` → 422, sem assumir NIT universal); US-2 (contrato com vigência/SLA e documento M16; `ends_on < starts_on` → 422); US-3/US-4+RN-3/RN-4/T-5/T-13 (OC ≤ umbral 1 `admin_ph`, ≤ umbral 2 `director`, acima → `Requiere acta consejo` sem ir a `Aprobada` sem acta; mudança de umbral versiona e não reescreve OC aprovada); RN-5/T-6 (transições da OC, `Cerrada → Borrador` → 409); US-5+RN-7/T-9 (alerta 30/15/7 dias uma vez por janela em `America/Bogota`); US-6+RN-8/T-10 (avaliação 1–5 por critério, período único por proveedor, sem avaliar pessoa do proveedor); US-7 (log de aprovações legível por `revisor_fiscal`, append-only); RN-6/T-8 (`amount_minor` inteiro não negativo, exato em bigint, sem float); RN-9/T-12/T-14..T-16 (suspensão/bloqueio com `status_reason` e evento; bloqueado não recebe OC nova; saída só `bloqueado -> activo` por `admin_ph` com motivo ≤ 500, replay idempotente); RN-10 (póliza vencida do proveedor no M26 alerta, sem bloqueio automático enquanto Q-4 não decidir); T-7 (replay `Idempotency-Key` sem segunda linha; mesma chave com corpo diverso → 409).
- **Cross-tenant / RLS regra C:** `vendors`, `contracts`, `purchase_orders`, `vendor_evaluations` e `approval_thresholds` com `coproperty_id`, RLS fail-closed e toda policy nova `TO gestiaph_app` (regra C; nunca `TO public`); sem GUC de tenant, zero linhas. T-2 estendido: proveedor, contrato, OC, avaliação, umbral e log da copropiedade A invisíveis/imóveis a partir de B por lista e ID (404), com FK composta impedindo contrato/OC apontar vendor de outra copropiedade; o mesmo proveedor físico em A e B são dois registros sem mistura.
- **Cross-role (§3):** matriz completa testada por rota — `admin_ph` (vendor C/E/S, OC até umbral 1), `director` (contrato, OC até umbral 2, avaliação; não cria/edita vendor), `accountant`/`tesorero_consejo` leitura sem avaliação, `presidente_consejo`/`secretario_consejo` acta acima do umbral 2, `consejero` leitura sem log, `revisor_fiscal` leitura + log sem criar contrato, `porteria`/`staff`/`residente`/`copropietario` 403 em tudo (T-11, incluindo os papéis sem usuário de dev hoje); ninguém aprova acima do umbral 2 fora do consejo via M36, e quem aprova OC não é quem paga (segregação).
- **Seed es-CO, 2 copropiedades:** «Conjunto Residencial Los Cedros» (Bogotá) e «Conjunto Residencial Altos del Río» (Medellín), cada um com proveedores es-CO (aseo, vigilancia, ascensores) — o mesmo NIT presente nas duas como registros distintos —, contrato por vencer em 30/15/7 dias, proveedor suspendido e bloqueado com motivo, OC em cada faixa de umbral e avaliação do período; usuários es-CO de todos os papéis da §3 nas duas copropiedades.
- **Matriz de partes testada (§3):** proveedor vê próprio contrato/OC via administradora, aceita OC, contesta avaliação e recebe do condomínio sem retenção de cota (D20; pagamento é M9/M35, fora do cadastro); `admin_ph`/`director` decidem dentro da alçada; consejo autoriza gasto alto com acta; tesorero/`accountant`/`revisor_fiscal` conferem sem aprovar; residente vê só resumo via consejo e contesta via SAC (D21); portería/staff conferem entrega física sem acesso ao módulo; plataforma liga licitação→OC→CxP sem pago a terceiro no app além do condomínio.

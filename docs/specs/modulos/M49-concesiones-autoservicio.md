---
modulo: M49
estado: planejado
completude: 3
dono: DB
prioridade: P3
---

# M49 Concesiones y autoservicio: especificación técnica

> **Estado auditado (2026-12-12):** `planejado` · 3% · P3 · dono DB — [índice único de módulos](../../modulos/README.md). Sem código; provisória pendente de decisão D-R1/D-J. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

ID provisório, pendente CEO (D-1, D-R1). Não reutilizar IDs; M1–M48 estão em conflito e M41 não existe.

Estado de evidência: `spec-only`. Nenhuma tabela, rota, contrato ou tela de concesiones existe no repo (seção 9).
Estado de preparação: `bloqueado` (D-1 a D-13 pendentes; G-TENANT, G-PAY e G-FISC abiertos o en progreso).
Jurisdição: `CO`. O núcleo é neutro: nenhuma constante de país no código proposto. Regras de canon, porcentaje, arredondamento, retención, destino de receita e régimen de bienes comunes entram como dado (`country_pack`, `jurisdiction_rule`) e são `[PENDIENTE-ASESOR]`.

Fontes: [análise de receitas](../../archive/2026-12/programa/analise-receitas-condominio.md) (linha 35: M49; R1, R2, R3, R6, R8, R9; D-R1 a D-R6); [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md) (§4 country_pack, §5 adaptadores, §7 suíte de contrato); [M4](M4-paqueteria.md), [M7](M7-reservas.md), [M8](M8-cartera.md), [M9](M9-pagos-en-linea.md), [M16](M16-documentos-contratos.md), [M20](M20-medios-indoor.md), [M23](M23-patrimonio.md), [M26](M26-seguros.md), [M45](M45-tesoreria-consejo.md), [M13](M13-fiscal-contabilidad.md), [M24](M24-proveedores.md); [catálogo](../../archive/2026-12/programa/catalogo-modulos.md).

Nota sobre o pedido: a faixa "5%–15% do faturamento bruto" é citada pelo pedido como referência de mercado. Não é validada para Colômbia nem para este condomínio. Fica como hipótese `[PENDIENTE-ASESOR]` (Q-1, dono CFO + asesor).

## 1. Escopo

Entra (planejado):
- Contrato de concesión: operadora (terceiro), categoría (`minimarket_autonomo`, `lavanderia_compartida`, `vending`, `dispensador_agua_cafe_hielo`, `smart_locker_bank`), vigência, modelo económico e referência ao documento contratual (M16).
- Espaço de concesión: local ou ponto em área comum, com m², localização textual, ponto elétrico e hidráulico declarado (dado declarado, sem validação técnica), ligação opcional a bem de M23.
- Relatório de vendas por período, com carga manual pela administração ou adaptador MCP por operadora; canal definido em D-9.
- Liquidação mensal: canon fixo por m² e/ou porcentaje sobre vendas brutas aprovadas, com destino de receita informado (D-2).
- Registro de smart lockers como ponto físico de concesión. A custódia de encomendas é de M4; M49 não guarda conteúdo de encomenda.
- Aprovação de concesión e de alteração de contrato por órgão definido em D-4.

Não entra:
- Cobrança a residente e aplicação de pagos (M8, M9).
- Espaços para locação a residentes ou prestadores, vagas extras e depósitos (M51).
- Antenas, eletropostos e geração solar (M50).
- Mídia indoor e fachadas (M20, M29).
- Emissão de factura electrónica da venta: é da operadora e de M13 (G-FISC). M49 não emite documento fiscal.
- Redação de contrato jurídico (M16) e parecer jurídico.
- Comissão de corretagem de seguros (M26, D-R6) e comissão de marketplace (M30, D-R3).

Público: administración PH (admin_ph), director de administradora, contador, consejo (presidente, tesorero, secretario) e revisor fiscal.
Shell: não atribuído em `catalogo-modulos.md`; ver D-1.

## 2. Bloqueios

| Gate / decisão | Estado (fonte) | Bloqueia | Dono |
| --- | --- | --- | --- |
| G-TENANT | toda tabela com `coproperty_id`; RLS fail-closed ([ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md)) | `abierto` (D-O3: `:327`; `:25` diz `en progreso`, sem dossiê datado) | CTO |
| G-PAY | cobrança de canon à operadora por PSP; contrato Wompi e KYC de operadora | `abierto` (`:87`; `:32` diz `en progreso`, D-O3) | CFO + CTO |
| G-FISC | liquidação com efeito tributário; causação em M13; factura da operadora | `abierto` (`:86`; `:31` diz `en progreso`, D-O3) | CFO + CTO |
| G-COMPLIANCE-AUDIT | `en progreso` (M34) | log append-only de contrato, aprovação, relatório e liquidação; declaração de conflito de interés do administrador | CSO |
| G-COMMS-PLATFORM | `propuesto`; ADR-020 | eventos por outbox; avisos à operadora | CTO |
| G-SCOPE | inclusão de M49 no escopo de ondas | `abierto` (D-O3: `:91`, `:338`; `:38` diz `cumplido` e `:126` `en progreso`, sem dossiê datado) | CPO + CEO |
| D-R1 (D-1 deste doc) | `pendente CEO` + CTO | ID, shell e aprovação do módulo novo versus extensão de M7/M8 | CEO |
| Pacote de país CO (D-J1) | `pendente CEO` ([multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md) §9) | `country_pack` e `jurisdiction_rule` de canon, porcentaje, arredondamento e seguro | CEO |

Gates próprios de M49: nenhum. Catálogo sem gate (conflito de fonte registrado em D-12).

## 3. Atores e permissões e matriz de partes

Papéis reais: `Role` em `apps/api/src/auth/roles.ts` (`admin_ph`, `director`, `accountant`, `presidente_consejo`, `consejero`, `tesorero_consejo`, `secretario_consejo`, `revisor_fiscal`, `porteria`, `staff`, `residente`, `copropietario`, `platform_operator`). Não existe papel de concesiones. A operadora é ator externo sem login no núcleo (D-11).

| Ação | admin_ph | director | accountant | consejo (presidente, tesorero, secretario, consejero) | revisor_fiscal | residente / copropietario | operadora (externa) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Crear/editar contrato de concesión (borrador) | ✔ | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Aprobar contrato o alteración (por acta) | ✖ | ✖ | ✖ | ✔ por acta (D-4) | ✖ | ✖ | ✖ |
| Crear/editar espacio de concesión | ✔ | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Cargar relatório de vendas (manual) | ✔ | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ (adaptador, D-9) |
| Aprobar relatório de vendas | ✖ | ✖ | ✔ | ✖ | ✖ | ✖ | ✖ |
| Generar y aprobar liquidación | ✖ | ✖ | ✔ (aprueba) | ✖ | ✖ | ✖ | ✖ |
| Ver contratos, espacios y relatórios | ✔ | ✔ | ✔ | ✔ (lectura) | ✔ (lectura) | ✖ | ✖ |
| Ver liquidaciones y destino de receita | ✔ | ✔ | ✔ | ✔ (tesorero; lectura) | ✔ (lectura) | ✖ | ✖ |
| Ver oferta de concesiones | ✔ | ✔ | ✔ | ✔ | ✔ | ✖ hasta D-7 | ✖ |

Regra de segregação: quem carrega relatório (admin_ph, director) não aprova; quem aprova liquidação é o accountant. Nenhum papel carrega e aprova o mesmo relatório (RN-4; T-4).
Nota: `director` = director de administradora. `platform_operator` não lê dados de tenant.

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente | minimarket/lavanderia/vending no conjunto | usar o serviço, ver preço e termos | pagar o operadora fora do app (D20) | catálogo e preços | comprar | paga a operadora por fora; registra comprovante se exigido | denúncia/SAC |
| Operadora terceira | ponto rentável e contrato claro | operar no espaço concedido, relatório de vendas | canon/percentual, vigência, remoção ao fim | próprias vendas | operar | canon ao conjunto (Fondo de inversión y mejoras) | via contrato/SAC |
| Admin_ph | concessão controlada | carga manual/adaptador de vendas, liquidação mensal | documento em M16; espaço ligado a M23 | contrato e liquidação | liquidar | — | via consejo |
| Consejo | receita extra transparente | aprovar concessão e destino da receita | exclusividade só em acta | relatório de vendas agregado | aprovar concessão | — | apontar venda subdeclarada |
| Administradora | padrão de concessão da carteira | agregado | capacitar liquidação | agregado | política com consejo | assinatura (M60) | via SAC/contrato |
| Plataforma (GestiaPH) | receita sem intermediar venda ao residente | — | sem retenção sobre venda de terceiro (D20) | métricas de concessão | — | custo da operação | — |

## 4. Histórias e regras

Histórias:
- US-1: Como administrador PH, registro un contrato de concesión con operadora, categoría y vigencia, para tener el acuerdo visible.
- US-2: Como administrador PH, registro un espacio con m² y puntos técnicos declarados, para asociarlo a un contrato.
- US-3: Como contador, recibo un relatório de vendas por período y lo apruebo, para liquidar con base en cifras aprobadas.
- US-4: Como contador, genero una liquidación mensal con canon y porcentaje, para cobrar a la operadora.
- US-5: Como consejo (tesorero), veo el destino de cada liquidación, para controlar el uso de la receita de bienes comunes (M45).
- US-6: Como consejo, apruebo por acta un contrato o su alteración, para cumplir el régimen de decisión (D-4).

Reglas de negocio:
- M49-R001 (RN-1): Contrato exige `coproperty_id`, `country_code`, `operator_name`, `category`, `economic_model`, `valid_from`, `valid_to`. Falta de campo → 400. `valid_to <= valid_from` → 400 (validación y `CHECK`).
- M49-R002 (RN-2): Un espacio no puede tener dos asignaciones con vigencia solapada. Solapamiento → 409 (restricción `EXCLUDE` sobre `daterange`).
- M49-R003 (RN-3): `economic_model` ∈ {`fixed_per_m2`, `gross_sales_percentage`, `mixed`}. Montos y porcentajes son filas de `concession_terms` con `source_ref`, nunca constante en código ni default. Porcentaje en puntos base (`bps`, entero). Valores: `[PENDIENTE-ASESOR]` (Q-1, D-3).
- M49-R004 (RN-4): Relatório de vendas: una versión aprobada por (`contract_id`, `period`). Corrección crea nueva versión con `supersedes_id`; nunca sobrescribe. Carga y aprobación por usuarios distintos. Período duplicado sin `supersedes_id` → 409.
- M49-R005 (RN-5): Liquidación = canon fijo (m² × tarifa vigente) + porcentaje (`bps` × `gross_sales_minor` aprobado). Solo se liquida con relatório aprobado del mismo período. Sin relatório aprobado → 422.
- M49-R006 (RN-6): Redondeo: regla de arredondamento es dado del contrato o del pack (Q-4, D-8). Hasta decisión, fracción de menor unidad → 422. Todos los importes en `bigint` (`*_minor`); sin `float`.
- M49-R007 (RN-7): Liquidación no es documento fiscal. Factura electrónica de la venta es de la operadora; causación tributaria en M13 (G-FISC). M49 solo entrega importes y período.
- M49-R008 (RN-8): Cada liquidación aprobada registra `destination_fund` (`inversion`, `ordinario`, `reserva`, `extraordinario` como dato de pack), con `inversion` (Fondo de inversión y mejoras/FINV) como destino por defecto del 100% líquido de la receita extra, separado de imprevistos; otro destino o split solo con acta de asamblea; no reduce la cuota directo (solo vía presupuesto aprobado) (D24, 2026-12-13; D-2). Sin destino → 422.
- M49-R009 (RN-9): Aprobación de contrato y de alteración exige `approval_act_id` (acta de M10) cuando D-4 elija consejo o asamblea. Sin acta → 409.
- M49-R010 (RN-10): Contrato activo exige vínculo a póliza de responsabilidad civil de la operadora en M26 (`policy_id`), con vigencia que cubra `valid_from`–`valid_to`. Exigencia y mínimos: Q-5. M49 no interpreta cobertura (ver M26 RN-6).
- M49-R011 (RN-11): Estados propuestos (no vienen de fuente; D-6). Concesión: `propuesta` → `aprobada` → `activa` → `suspendida` → `terminada` / `vencida`. Relatório: `enviado` → `aprobado` / `rechazado`, `aprobado` → `reemplazado`. Liquidación: `borrador` → `aprobada` / `anulada`.
- M49-R012 (RN-12): Cada cambio de estado y aprobación registra actor, instante (UTC; `America/Bogota` para cortes de periodo), estado previo y motivo (obligatorio en anulación y en reemplazo).
- M49-R013 (RN-13): Datos de ventas de la operadora son comerciales. No se muestran a residentes (D-7). Ningún dato de persona natural viaja en eventos (solo IDs y montos agregados).
- M49-R014 (RN-14): Smart lockers: el punto de concesión se registra en M49; el estado de encomienda y su custodia se quedan en M4 (`parcels`). M49 no escribe en tablas de M4.

## 5. Modelo de dados

Todas las tablas: `id uuid pk`, `coproperty_id uuid not null` (tenant, RLS, [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md)), `country_code char(2) not null` (ISO 3166-1; `CO`), `created_at timestamptz`, `created_by uuid`. Estado real: ninguna existe (seção 9). Nombres planeados en inglés.

| Tabla (planeada) | Campos principales | Notas |
| --- | --- | --- |
| `concession_contracts` | `operator_name`, `operator_id_ref` (PII si persona natural: `pii_class = personal`), `category`, `economic_model`, `valid_from date`, `valid_to date`, `status`, `approval_act_id` (M10) null, `document_id` (M16) null, `policy_id` (M26) null | `CHECK (valid_to > valid_from)`; índice `(coproperty_id, status)`. `category` y `economic_model` como enum de pack |
| `concession_spaces` | `asset_id` (M23) null, `label`, `area_m2 numeric(8,2)`, `location_text`, `power_point_declared boolean`, `water_point_declared boolean`, `status` | `UNIQUE (coproperty_id, label)`; `area_m2 > 0` |
| `concession_assignments` | `contract_id`, `space_id`, `valid_during daterange` | `EXCLUDE USING gist (space_id WITH =, valid_during WITH &&)` (RN-2) |
| `concession_terms` | `contract_id`, `term_kind` (`fixed_per_m2_minor`, `sales_percentage_bps`), `value bigint`, `valid_from date`, `source_ref`, `version int` | Valores sin fuente: no se insertan (RN-3). `CHECK (value >= 0)` |
| `sales_reports` | `contract_id`, `period date` (día 1 del mes), `gross_sales_minor bigint >= 0`, `currency_code char(3)` (del pack), `source` (`manual`, `adapter`), `version int`, `supersedes_id` null, `status`, `submitted_by`, `approved_by` null, `approved_at` null, `document_id` (M16) null | `UNIQUE (contract_id, period, version)`; `CHECK (approved_by <> submitted_by)` (RN-4) |
| `concession_settlements` | `contract_id`, `period date`, `sales_report_id`, `fixed_minor bigint`, `percentage_minor bigint`, `total_minor bigint`, `destination_fund`, `status`, `receivable_ref` null (D-5) | Índice único parcial `(contract_id, period) WHERE status <> 'anulada'` (RN-5) |
| `api_idempotency_keys` (propuesta de engenharia, compartida) | `key`, `coproperty_id`, `route`, `request_hash`, `response_ref`, `created_at` | Unicidad `(coproperty_id, key, route)`; mesma clave con cuerpo distinto → 409 |

Índices: `concession_contracts(coproperty_id, status)`; `sales_reports(contract_id, period)`; `concession_settlements(coproperty_id, period)`.
Chaves de tenant: `coproperty_id` com RLS. Sem RLS, nenhuma tabela acima vai a produção (G-TENANT).

## 6. API e contratos

Nenhuma rota existe (seção 9). Propuesta. `Idempotency-Key` obligatoria en toda escritura que mueve importes (`gross_sales_minor`, `total_minor`, `value`), como en M4 (D-11) y M8 (D-5). Formato de error: `{ "error": "<code>", "message": "<es-CO>" }` vía `errorResponse`, como en el repo (D-12 de M4).

| Método | Ruta planeada | Idempotency-Key | Papel (§3) | Errores |
| --- | --- | --- | --- | --- |
| POST | `/v1/concessions` | Sí | admin_ph, director | 400 (RN-1), 409 (RN-2 al asignar) |
| GET | `/v1/concessions?cursor=` | No | admin_ph, director, accountant, consejo, revisor_fiscal | 401, 403 |
| GET | `/v1/concessions/:id` | No | idem | 404 fuera de tenant |
| POST | `/v1/concessions/:id/approval` | Sí | consejo por acta (D-4) | 409 sin `approval_act_id` (RN-9) |
| POST | `/v1/concession-spaces` | Sí | admin_ph, director | 400 |
| POST | `/v1/concessions/:id/sales-reports` | Sí | admin_ph, director | 409 período duplicado (RN-4), 422 período fuera de vigencia |
| POST | `/v1/sales-reports/:id/approval` | Sí | accountant | 403 si quien aprueba es quien carga (RN-4), 409 si ya aprobado |
| POST | `/v1/sales-reports/:id/supersede` | Sí | admin_ph, director (carga); accountant (aprueba) | 409 |
| POST | `/v1/concessions/:id/settlements` | Sí | accountant | 422 sin relatório aprobado (RN-5), 422 sin destino (RN-8), 422 fracción (RN-6) |
| POST | `/v1/settlements/:id/void` | Sí | accountant | 400 sin motivo (RN-12), 409 |
| GET | `/v1/concessions/:id/settlements?cursor=` | No | accountant, tesorero_consejo, revisor_fiscal, admin_ph, director | 404 |

Paginación: cursor. Sin cálculo de totales en lectura: se guardan al escribir (RN-5).
Entrada de adaptador (D-9): `POST /v1/integrations/concession-sales/:provider_id`; ativa somente após decisão de D-9.

## 7. Eventos

Planeados con outbox y envelope versionado (ADR-020, `proposed`; G-COMMS-PLATFORM). Consumidores idempotentes por `event_id`; cada evento lleva `correlation_id`.

| Evento | Productor | Consumidores | Payload mínimo |
| --- | --- | --- | --- |
| `concession.contract.approved` | M49 | M34 (audit), M23 (vínculo de bien) | `contract_id`, `coproperty_id`, `country_code`, `approval_act_id` |
| `concession.space.assigned` | M49 | M23 | `space_id`, `contract_id`, `valid_during` |
| `concession.sales_report.submitted` | M49 | M34 | `sales_report_id`, `contract_id`, `period` |
| `concession.sales_report.approved` | M49 | M34 | `sales_report_id`, `approved_by`, `period` |
| `concession.settlement.approved` | M49 | M8 (receivable, D-5), M45 (destino, D-2), M13 (causación, G-FISC), M34 | `settlement_id`, `contract_id`, `period`, `total_minor`, `destination_fund`, `country_code` |
| `concession.terminated` | M49 | M23, M26, M34 | `contract_id`, `terminated_on` |

Sin datos personales en payload (RN-13).

## 8. Requisitos não funcionais

- Fuso: `America/Bogota` como dado de jurisdição (`country_pack`); cortes de periodo mensual en ese fuso. Timestamps en UTC (`timestamptz`); fechas de vigencia `date`.
- Moeda: `*_minor bigint`; moeda do `country_pack` (COP en CO). Porcentaje em `bps`. Sem `float` (RN-6; T-7).
- Locale: textos al usuario en es-CO; documentación en pt-BR; nombres de tablas, rutas y eventos en inglés.
- Retención: `[PENDIENTE-ASESOR]` (Q-6). Ningún prazo se define aquí.
- Auditoría: log append-only de contrato, aprobación, relatório, liquidación y anulación (M34; G-COMPLIANCE-AUDIT).
- Desempenho: listas paginadas por cursor; índices de §5; cálculo de liquidación por lote y por `coproperty_id`.
- Segurança: RLS por `coproperty_id`; 404 fuera de tenant; datos de ventas no expuestos a residentes (RN-13).
- Idempotência: `Idempotency-Key` en escrituras con importes; unicidad de periodo en base de datos (§5).

## Jurisdição (multi-país)

| Item | Específico da Colômbia (pacote CO) | Reaproveitável (núcleo LATAM) |
| --- | --- | --- |
| Régimen de bienes comunes y destino de receita | Ley 675 de 2001 `[PENDIENTE-ASESOR]` p/ validade (Q-2, Q-3); destino no desenho decidido D24 (2026-12-13) | `destination_fund` como enum de pack, padrão `inversion` (FINV) |
| Órgano de aprobación de contrato | acta de consejo o asamblea según regla de país `[PENDIENTE-ASESOR]` (D-4) | `approval_act_id` genérico |
| Seguro de la operadora | mínimos y tipos exigibles `[PENDIENTE-ASESOR]` (Q-5); pólizas en M26 | `policy_id` y vigencia |
| Dados de pessoa natural (operador PF) | Ley 1581 de 2012 `[PENDIENTE-ASESOR]` | `pii_class` en dado |
| Moeda, fuso, arredondamento | COP, `America/Bogota`; regra de arredondamento `[PENDIENTE-ASESOR]` (Q-4) | `currency_code`, `timezone`, regra no constante |
| Tributos sobre receita e factura da operadora | DIAN e régimen tributário CO, fora desta spec (M13, G-FISC; Q-7) | — |
| Canal de vendas da operadora | adaptador por país e por provedor (§5 de [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md)) | `PaymentProvider` e adaptador de relatório |

Regra por país, não constante: canon, porcentaje, arredondamento, retención, destino e exigência de seguro entram como linhas de `jurisdiction_rule` por `country_code`, com `source_ref`. Nenhum `if (country === 'CO')` no código deste módulo. Brasil fora do sistema (D-O1).

## 9. Estado real no repo

Verificado com grep em `apps/api/src`, `apps/web/src`, `packages/contracts/src`, `apps/api/db/migrations` (termos: concesi, autoservicio, vending, locker, lavander, parqueadero, laundry, concession):
- Tabelas: `apps/api/src/db/schema.ts` (`managementCompanies`, `coproperties`, `memberships`). Nenhuma tabela de concesiones, espacios, relatórios o liquidaciones. Migrations `0000_better_auth_core.sql` e `0001_tenant_rls.sql` sem concesiones.
- Rotas: `apps/api/src/app.ts` (`GET /v1/parcels/pending`, M4). Nenhuma `/v1/concessions` ni `/v1/sales-reports`.
- Contratos: `packages/contracts/src/` sin esquema de concesiones.
- Evento de acesso: `apps/api/src/modules/operations/store.ts` contém o texto "Intento ingreso sin autorización parqueadero"; não é entidade de M49.
- RLS: `apps/api/src/tenant/rls.ts` (`withUserContext`, `withTenantContext`, `coproperty_id`).
- Papéis: `apps/api/src/auth/roles.ts` (`Role`); sem papel de concesiones.
- Web: nenhuma tela de concesiones en `apps/web/src`.

Conclusão: `spec-only`.

## 10. Testes

Planejados (nenhum existe). Mapeados a US/RN. Defeito plausível em cada um.

- T-1 (US-1, RN-1): `POST /v1/concessions` sin `valid_to` → 400. Defeito: contrato sin vigencia, liquidación sin fin.
- T-2 (US-2, RN-2): dos asignaciones del mismo espacio con vigencia solapada → 409. Defeito: dos operadoras en el mismo local.
- T-3 (RN-3): `concession_terms` sin `source_ref` → rechazado. Defeito: porcentaje sin fuente se convierte en precio de hecho.
- T-4 (US-3, RN-4): el mismo usuario carga y aprueba un relatório → 403. Defeito: venta autodeclarada sin control.
- T-5 (RN-4): período duplicado sin `supersedes_id` → 409; corrección crea nueva versión y deja la anterior como `reemplazado`. Defeito: sobrescritura de cifra aprobada.
- T-6 (US-4, RN-5): liquidación sin relatório aprobado → 422. Defeito: cobro sin base de ventas.
- T-7 (RN-6): importe con fracción de menor unidad → 422; `total_minor` es `bigint`. Defeito: pérdida de centavos o error de float.
- T-8 (RN-8): liquidación sin `destination_fund` → 422. Defeito: receita sin destino declarado.
- T-9 (RN-9): aprobación de contrato sin `approval_act_id` → 409. Defeito: concesión sin decisión de órgano.
- T-10 (§6): dos `POST /v1/concessions/:id/settlements` con la misma `Idempotency-Key` crean una liquidación. Defeito: cobro duplicado.
- T-11 (RN-13, §3): residente y copropietario no leen relatórios ni liquidaciones (RLS + rol). Defeito: exposición de ventas de la operadora.
- T-12 (§3, G-TENANT): concesión de coproperty A con contexto de B → 404. Defeito: fuga entre copropiedades.
- T-13 (RN-14): registrar un smart locker no escribe en `parcels` de M4. Defeito: dos módulos escriben la custodia de encomienda.

## 11. Debate e decisões

Debate é simulação, não decisão do CEO. Papéis sem fonte marcados [INFERÊNCIA]. Fontes: [análise de receitas](../../archive/2026-12/programa/analise-receitas-condominio.md) (R1–R11, D-R1–D-R6), [debate-legal](../../archive/2026-12/programa/debates/debate-legal.md), [debate-cfo](../../archive/2026-12/programa/debates/debate-cfo.md), [debate-cco](../../archive/2026-12/programa/debates/debate-cco.md), [debate-critic](../../archive/2026-12/programa/debates/debate-critic.md). Sem debate específico de concesiones em `docs/programa/debates/`.

| Papel | Posição (simulação) | Impacto |
| --- | --- | --- |
| CEO | Decide D-1, D-2, D-3, D-4, D-5, D-6, D-7, D-12. | Decisão, não debate. |
| CTO | M49 como contexto separado; RLS por `coproperty_id`; `Idempotency-Key` en importes; outbox (ADR-020); adaptador de relatório (ADR-017) pendente de D-9. | Impacto alto: G-TENANT, G-COMMS-PLATFORM. |
| SD | Contexto `concesiones` con dueño de esquema; relatório y liquidación como agregado; liquidación no se escribe desde M8. [INFERÊNCIA] | Impacto médio. |
| SA | M49 es upstream de M8 (receivable) y M45 (destino); caminho único de escrita por `coproperty_id`. [INFERÊNCIA] | Impacto médio. |
| DP | Operador persona natural es PII; `pii_class`; sin datos de ventas en eventos. | Impacto médio. |
| CPO | Módulo nuevo vs extensión M7/M8 (D-1); demanda de la administración no está validada. | Impacto alto (escopo). |
| CFO | Porcentaje y canon son hipótesis; liquidación no es factura (RN-7); destino de receita (D-2) e arredondamento (D-8) bloquean. | Impacto alto (D-2, D-3, D-8). |
| COO | Relatório manual (D-9); carga y aprobación por usuarios distintos; plazo de cierre mensual `[INFERÊNCIA]`. | Impacto médio. |
| CMO | Sem impacto: oferta a residentes (D-7) é decisão de CEO + CMO, sem campanha antes de D-7. | Motivo: fora de escopo de comunicação. |
| CHRO | Sem impacto direto: personal de la operadora no entra en el módulo. [INFERÊNCIA] | Motivo: fuera de escopo. |
| CCO | Ingreso por porcentaje es comisión de intermediación de terceros; sin promesa de ingreso mínimo. Aplicar exige D-3 y D-R3. | Impacto alto (D-3). |
| CCS | Administración necesita ver saldo y destino de receita sin ambigüedad; capacitación en regla de aprobación. [INFERÊNCIA] | Impacto médio. |
| CSO | Log append-only e RLS son exigidos por G-COMPLIANCE-AUDIT e G-TENANT; relatório manual sin verificación exige control de auditoría. | Impacto alto (C-2). |
| Legal | Ley 675 (destino y aprobación), Ley 1581 (PII de operador), contrato de concesión: `[PENDIENTE-ASESOR]` (Q-1 a Q-6). Sem parecer. | Impacto alto. |
| Crítico | C-1 concesión sin contrato o acta; C-2 venta autodeclarada sin verificación; C-3 porcentaje sin fuente; C-4 smart locker con dos dueños (M4/M49); C-5 receita sin destino. | Impacto alto. |

Decisões:
- D-1: Aprobar M49 como módulo novo, ID provisório, versus extensión de M7/M8. Fonte: [análise](../../archive/2026-12/programa/analise-receitas-condominio.md) (D-R1). Estado: `pendente CEO` + CTO. Dono: CEO.
- D-2: Destino da receita de bienes comunes. Fonte: R8, D-R2. Estado: `decidida` (D24, Julio, 2026-12-13): 100% do líquido ao Fondo de inversión y mejoras (FINV, `inversion` por padrão em RN-8), separado de imprevistos; split/outro destino só com ata de assembleia; não reduz cuota direto.
- D-3: Modelo económico y porcentaje por categoría; hipótese 5%–15% del pedido. Fonte: pedido; D-R3 (percentual sobre terceros) e D-R4 (tarifas). Estado: `pendente CEO` + CFO + asesor. Dono: CFO. Bloquea RN-3.
- D-4: Órgano que aprueba contrato y alteración: consejo por acta, asamblea (M10) o director de administradora. Fonte: Ley 675 `[PENDIENTE-ASESOR]`. Estado: `pendente asesor` + CEO. Dono: asesor. Bloquea RN-9.
- D-5: Cobrança à operadora: M8 modela cargos por unidad; sujeito não unidade (operadora) exige modelo próprio ou extensão de M8. Fonte: M8 (`billing_charges` com `unit_id`). Estado: `pendente CEO` + CFO. Dono: CFO. Bloquea `receivable_ref`.
- D-6: Estados de concesión y liquidación (RN-11). Fonte: sem fonte de produto. Estado: `pendente CEO` + CPO. Dono: CPO.
- D-7: Visibilidade de oferta de concesiones a residentes. Fonte: produto só atribui administración y consejo. Estado: `pendente CEO` + CMO.
- D-8: Regra de arredondamento e recusa de liquidação com fracción. Fonte: proposta de engenharia (RN-6). Estado: `pendente CFO` + revisor fiscal. Dono: CFO.
- D-9: Carga manual vs adaptador MCP por operadora (`packages/mcp-adapters/<provider-id>/`, ADR-017). Fonte: [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md) §5. Estado: `pendente CTO` + CEO.
- D-10: Exigência de seguro de responsabilidad civil de la operadora e mínimos (RN-10). Fonte: [M26](M26-seguros.md) (RN-7, RN-8; Q-2). Estado: `pendente asesor` + CCS.
- D-11: Operadora como ator externo sem login no núcleo; acesso por carga manual ou adaptador conforme D-9. Fonte: `Role` em `apps/api/src/auth/roles.ts` sem papel de operadora. Estado: `pendente CTO` + CSO.
- D-12: Gate G-SCOPE com três estados em `critico-consolidado.md` (`:38`, `:91`, `:126`) e catálogo sem gate para M49. Estado: `pendente CEO` + CPO. Dono: CEO.
- D-13: Factura electrónica da venda e causação tributária da concessão (operadora e M13; RN-7; Q-7). Fonte: RN-7; G-FISC (`critico-consolidado.md:31`). Estado: `pendente CFO` + revisor fiscal. Dono: CFO.
- D-14: Brasil fora do sistema (D-O1); nenhum campo ou regra BR. Fonte: decisão do dono D-O1 (2026-12-09). Estado: `aceita`. Dono: CEO.

Objeções do Crítico:
- C-1: concesión sin contrato firmado y sin acta de aprobación. Resposta: RN-1, RN-9, D-4; T-9.
- C-2: venta autodeclarada sin verificación ni derecho de auditoría. Resposta: RN-4 (segregación), T-4, Q-7 e cláusula de auditoría `[PENDIENTE-ASESOR]`.
- C-3: porcentaje del pedido (5%–15%) tratado como precio. Resposta: RN-3, D-3, Q-1.
- C-4: smart locker con dos dueños (M4 y M49). Resposta: RN-14, T-13.
- C-5: liquidación aprobada sin destino de fondo. Resposta: RN-8, D-2, T-8.

## 12. Perguntas abertas

| ID | Pergunta | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | ¿Qué modelo económico (canon fijo por m², porcentaje sobre ventas brutas o mixto) y qué porcentaje aplican por categoría, y es válida la faixa 5%–15% del pedido para Colombia? (D-3) | CFO + asesor legal CO | antes de M49-3 |
| Q-2 | ¿Las receitas de bienes comunes entran al fondo ordinario y pueden reducir la cuota de administración, conforme Ley 675 de 2001? (D-2) — respondida no desenho por D24 (2026-12-13): padrão 100% FINV, sem redução direta da cuota (só via presupuesto aprovado), split só com ata. | asesor legal CO p/ validade Ley 675 | D-2 decidida D24 |
| Q-3 | ¿Qué órgano aprueba un contrato de concesión y su alteración: consejo por acta, asamblea o director de administradora? (D-4) | asesor legal CO + CEO | antes de M49-1 |
| Q-4 | ¿Qué regla de arredondamento y de moneda de menor unidad aplica a COP en liquidaciones? (D-8) | CFO + revisor fiscal | antes de M49-3 |
| Q-5 | ¿Qué seguro de responsabilidad civil debe mantener la operadora, con qué mínimos y con qué vigencia? (D-10) | asesor legal CO + CCS | antes del piloto |
| Q-6 | ¿Cuál es el plazo de retención de contratos, relatórios de ventas y liquidaciones en Colombia? | asesor legal CO | antes del piloto |
| Q-7 | ¿Qué tributos y qué factura electrónica corresponden a la operadora y al condominio sobre la receita de concesión, y qué queda fuera de M49? | CFO + revisor fiscal + asesor tributario CO | antes de M49-3 |

## 13. Riscos

- R-1: Concesión sin base contractual ni acta de aprobación. Mitigação: RN-1, RN-9, T-9; D-4.
- R-2: Venta declarada sin verificación. Mitigação: RN-4 (segregação), T-4; Q-7; cláusula de auditoría `[PENDIENTE-ASESOR]`.
- R-3: Cobro de canon a operadora sin modelo de sujeito no unidad. Mitigação: D-5; RN-6 e `receivable_ref` nulo hasta decisão.
- R-4: Fuga de datos de ventas entre copropiedades. Mitigação: RLS (T-12) e G-TENANT.
- R-5: Eventos dependen de G-COMMS-PLATFORM (`propuesto`). Mitigação: liquidación e relatório gravan estado sin depender de evento; eventos salen por outbox después de ADR-020.

## 14. Fora de escopo

- Factura electrónica de la venta y causación tributaria de la concesión (operadora y M13; RN-7; D-13).
- Brasil: nenhum campo, regra ou integração BR (D-14, aceita).

## 15. Backlog (IDs `<ID>-<n>`)

Épica propuesta [INFERÊNCIA]: el catálogo no asigna épica a M49.

| ID | Historia / tarea | Épica | Gate |
| --- | --- | --- | --- |
| M49-1 | Tablas `concession_contracts`, `concession_spaces`, `concession_assignments` con RLS, `EXCLUDE` de solapamiento y `country_code` (RN-1, RN-2). | E4 ext. | G-TENANT, D-3, D-4 |
| M49-2 | Carga y aprobación de relatório de vendas manual con segregação y versiones (RN-4). | E4 ext. | G-TENANT, D-9 |
| M49-3 | Liquidación mensal, redondeo y destino (RN-5, RN-6, RN-8). | E4 ext. | G-FISC, G-TENANT, D-2, D-8, Q-4 |
| M49-4 | Cobrança a operadora vía M8/M9 (`receivable_ref`). | E3 ext. | G-PAY, D-5 |
| M49-5 | Vínculo de destino con M45 (`destination_fund`). | E4 ext. | D-2, M45-2 |
| M49-6 | Smart lockers como punto de concesión con integración de lectura a M4 (RN-14). | E1 ext. | G-TENANT, M4-1 |
| M49-7 | Adaptador MCP de relatório por operadora (D-9). | E4 ext. | D-9, ADR-017, G-FISC |

## Critérios de aceite (verificação 2026-12-12)

- [ ] **US-1/US-6, RN-1/RN-9/RN-10 (T-1/T-9):** contrato sem `coproperty_id`, `country_code`, operadora, categoria, modelo econômico ou vigência válida é rejeitado (400); aprovação/alteração sem `approval_act_id` de acta (M10) retorna 409 e contrato `activa` exige póliza da operadora (M26) cobrindo a vigência.
- [ ] **US-2/RN-2 (T-2):** um espaço de concessão (m² e pontos técnicos declarados, ligado a M23) não aceita duas atribuições com vigência sobreposta — a segunda retorna 409 pela restrição `EXCLUDE`, inclusive em requisições simultâneas.
- [ ] **RN-3 (T-3):** termos econômicos (`fixed_per_m2`, `gross_sales_percentage`, `mixed`) são linhas de `concession_terms` com `source_ref` e percentual em `bps` inteiro; termo sem fonte ou percentual como constante/default é rejeitado.
- [ ] **US-3/RN-4 (T-4/T-5):** relatório de vendas tem uma versão aprovada por contrato/período; correção cria nova versão com `supersedes_id` e marca a anterior `reemplazado` (nunca sobrescreve), período duplicado sem `supersedes_id` retorna 409 e quem carrega não aprova (403).
- [ ] **US-4/RN-5/RN-6 (T-6/T-7/T-10):** liquidação mensal = canon (m² × tarifa vigente) + percentual sobre vendas aprovadas, só com relatório aprovado do período (sem ele, 422), em `bigint` `*_minor` sem `float`, fração de menor unidade rejeitada até a regra de arredondamento e mesma `Idempotency-Key` gerando uma única liquidação.
- [ ] **US-5/RN-7/RN-8/RN-11–RN-14 (T-8/T-13):** liquidação aprovada exige `destination_fund` declarado (sem destino, 422) e o `tesorero_consejo` vê o destino da receita; liquidação não é documento fiscal (factura da venda é da operadora, causação em M13), cada mudança de estado registra ator/instante/motivo e smart locker registrado aqui não escreve em `parcels` de M4.
- [ ] **Cross-role (T-11):** `admin_ph`/`director` criam contrato/espaço e carregam relatório; `accountant` aprova relatório e gera/aprova liquidação; consejo aprova por acta e lê; `revisor_fiscal` só leitura; `residente`/`copropietario` não leem relatórios nem liquidações e a operadora externa não tem login no núcleo (só adaptador/contrato).
- [ ] **RLS regra C (T-12):** todas as tabelas de concessão nascem com `ENABLE` + `FORCE ROW LEVEL SECURITY` e policy `TO gestiaph_app` (nunca `TO public`), isoladas por `coproperty_id`; concessão da copropiedade A com contexto de B retorna 404 e nenhum evento carrega dado de pessoa natural.
- [ ] **Seed demo es-CO:** concessão fictícia de minimercado/lavandería em conjunto colombiano, operadora fictícia, espaço com m², termos com `source_ref`, relatório de vendas aprovado e liquidação em COP com destino ao fondo, usuários `admin_ph`, `accountant` e `tesorero_consejo` e textos em es-CO.
- [ ] **Verificação D20:** o residente paga a operadora fora do app (registra comprovante se exigido), sem retenção da plataforma sobre venda de terceiro; o canon/percentual da operadora é receita do conjunto destinada ao Fondo de inversión y mejoras, cobrada da operadora — nunca como cota retida do residente.
- [ ] **Nota D21/D6:** denúncia do residente e contestação da operadora entram pelo SAC, canal único residente↔condomínio e condomínio↔administradora (D21), com contato de saída registrado e voz transcrita com áudio vinculado; aviso por WhatsApp ao residente (ex.: novo autosservicio) só via Baileys pela abstração do M74, número da administradora, opt-in e fallback (D6), nunca pela API oficial.

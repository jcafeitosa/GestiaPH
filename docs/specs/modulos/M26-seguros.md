---
modulo: M26
estado: planejado
completude: 0
dono: INT
prioridade: P2
---

# M26 Seguros y riesgos (pólizas, siniestros, renovaciones): spec técnica

> **Estado auditado (2026-12-12):** `planejado` · 0% · P2 · dono INT — [índice único de módulos](../../modulos/README.md). Nenhuma tabela/rota na main; draft #467 completo. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status de evidência: `spec-only`. Nenhuma tabela, rota, contrato ou tela de M26 existe no repo; só aparece a obligation fixture `obl-001` com `area: SEGURO` (seção 9).
Status de preparação: `bloqueado` (decisões D-1 a D-11 pendentes; D-2 comissão de corretagem e D-5 gate; Q-2 exigências legais com asesor; G-LEGAL-OPS e G-TENANT abertos).
Jurisdição: `CO` (pacote de país inicial). O núcleo é neutro: nenhuma constante de país no código; regras de vigência, exigências de seguro, comissões e textos legais entram como dado (`country_pack`, `jurisdiction_rule`).

Fontes: [modulo-seguros-riesgos](../../product/modulo-seguros-riesgos.md) (`module_id: M26`, `capa: B-C`, `prioridad_demo: P2`), [catalogo-modulos](../../archive/2026-12/programa/catalogo-modulos.md) (M26, linha 63; E6 ext., linha 109), [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md), [analise-receitas-condominio](../../archive/2026-12/programa/analise-receitas-condominio.md) (R10, linha 24; D-R6, linha 48), [multi-pais-nucleo-y-adaptadores](../../architecture/multi-pais-nucleo-y-adaptadores.md), [indice-modulos-gestion-conjunto](../../product/indice-modulos-gestion-conjunto.md), debates [legal](../../archive/2026-12/programa/debates/debate-legal.md) (l.211) e demais papéis na seção 11.

## 1. Escopo

Entra (planejado):
- Registro de pólizas por copropiedad: aseguradora, número, tipo (todo riesgo, responsabilidad civil, ascensor, directores y administradores, outros), cobertura resumida, vigencia (`start_date`, `end_date`), prima e deducible.
- Vínculo de cada póliza com activos de M23 y, quando aplica, con proveedores de M24 (solo lectura de estado).
- Alertas de renovación a 90, 60 y 30 días antes de `end_date` (`modulo-seguros-riesgos.md` §2).
- Renovación como nuevo registro, preservando el histórico.
- Registro de siniestros (`claims`) vinculados a una póliza, con incidente de M21 de origen y estado informado por la aseguradora.
- Matriz de riesgos ligera (riesgo × probabilidad × impacto; plan de mitigación; revisión anual por el consejo).
- Póliza vencida sin renovación genera obligación en M44 (`SEGURO`).

Exclusões do sistema (detalhe e D-n na seção 14):
- Cálculo, interpretación o promesa de cobertura. Sin interpretar exclusiones en UI (`modulo-seguros-riesgos.md:48`).
- Cotización de seguros (ver D-1; tarea de M11 «cotizar renovación» en conflicto).
- Intermediación con aseguradoras y comparador de mercado (el producto declara «no es correduría ni comparador»; `modulo-seguros-riesgos.md:14`).
- Pólizas de proveedores como registro propio: M24 guarda el documento y M26 registra la póliza (D-6).
- Implementación de comisión de corretagem antes de D-2.

Público: administración (Administrador PH, Contador), consejo y director de administradora (`modulo-seguros-riesgos.md:18-23`).
Shell: não atribuído em `catalogo-modulos.md`; pergunta em Q-6.

## 2. Bloqueios

| Gate / decisão | Estado (fonte) | Bloqueia | Fonte |
| --- | --- | --- | --- |
| G-LEGAL-OPS | `abierto` (`critico-consolidado.md:43`); GA M22, M25; Legal + CPO | copy de reclamación y alertas; registro de siniestros sin revisión legal. El producto lo cita (`modulo-seguros-riesgos.md:47`), el gate no (D-5) | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) |
| G-TENANT | `abierto` (`critico-consolidado.md:327`); `en progreso` em `:25`, `:80` sem dossiê datado (D-O3(2)) | toda tabela com `coproperty_id`; RLS fail-closed | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |
| G-OBLIGATIONS-CAL | `doc cumplido` (`critico-consolidado.md:49`); GA jobs E5; Legal + Ops | alerta y obligación `SEGURO` en M44 | [M44](M44-calendario-obligaciones.md) |
| G-COMMS-PLATFORM | `propuesto` (`critico-consolidado.md:75`); ADR-020 | envío de alertas por M6; outbox y preferencias | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) |
| G-COMPLIANCE-AUDIT | `en progreso` (`critico-consolidado.md:79`); GA M34 | log append-only de cambios de póliza y de comisión; declaración de conflicto de interés (D-2) | [M34](M34-compliance.md) |
| G-FISC | `en progreso` (`critico-consolidado.md:31`) | causación de prima en M13 (fuera de esta spec) | [M13](M13-fiscal-contabilidad.md) |
| G-ACCOUNTABILITY | `doc cumplido` (`critico-consolidado.md:72`); GA M32 | aprobación de renovación o cambio de aseguradora por acta (D-3) | [M10](M10-asambleas.md) |
| Pacote de país CO (D-J1) | `pendente CEO` (ver M24 §2) | `country_pack`, `jurisdiction_rule` de exigencias de seguro y de comisión | [multi-pais](../../architecture/multi-pais-nucleo-y-adaptadores.md) §9 |

Gates de M26 próprio: nenhum (catálogo M26 coluna Gate `—`, linha 63). Conflito de fonte registrado em D-5.

## 3. Atores, permissões e matriz de partes

Papéis reais: `apps/api/src/auth/roles.ts:6-19` (`admin_ph`, `director`, `accountant`, `presidente_consejo`, `consejero`, `tesorero_consejo`, `secretario_consejo`, `revisor_fiscal`, `porteria`, `staff`, `residente`, `copropietario`, `platform_operator`). Não existe papel de seguros. `COUNCIL_SHELL_ROLES` em `:25`; `FISCAL_OVERSIGHT_ROLES` em `:32`.

| Ação | admin_ph | director | accountant | consejo (presidente, consejero, tesorero, secretario) | revisor_fiscal | residente / copropietario | Observação |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Crear/editar póliza | Sí | Sí | No | No | No | No | Fonte: `modulo-seguros-riesgos.md:20` |
| Ver pólizas y vencimientos | Sí | Sí | Sí (primas, M13) | Sí | Sí (lectura) | No | Vencimientos sí; comisiones no (ver RN-7) |
| Aprobar renovación o cambio de aseguradora | No | No | No | Sí, por acta | No | No | Propuesto; D-3 pendente CEO |
| Abrir siniestro | Sí | Sí | No | No | No | No | Fonte: `modulo-seguros-riesgos.md:20` |
| Matriz de riesgos: editar | Sí | Sí | No | No | No | No | Revisión anual por consejo (`:43`) |
| Matriz de riesgos: ver | Sí | Sí | No | Sí | Sí | No | D-7 pendente CEO + Legal |
| Ver comisiones de corretagem | No | Sí | Sí | Sí, por acta | Sí | No | Bloqueado por D-2 |

Nota: `director` = director de administradora (`modulo-seguros-riesgos.md:23`).

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Conjunto/copropietarios | bem comum segurado | cobertura vigente conhecida via consejo | pagar prima pela cota | resumo de cobertura | asamblea aprova extraordinária se preciso | prima do condomínio (D20) | PQRS/SAC/asamblea |
| Admin_ph/director | póliza sem vencer | criar/editar póliza, abrir siniestro, matriz de riscos | alerta 90/60/30, renovação como novo registro | pólizas e vencimentos | abertura de siniestro | — | — |
| Consejo | renovação/troca aprovada por acta (D-3) | ver pólizas, matriz e comissões por acta | revisão anual da matriz | pólizas e matriz | aprovação de renovação | — | vetar troca |
| Accountant/revisor_fiscal | prima e comissão conferidas | leitura, primas em M13, comissões | comissão bloqueada por D-2 até decisão | pólizas/comissões | parecer | honorários fora do app (D20) | apontar comissão oculta |
| Aseguradora | risco precificado | emitir póliza, avaliar siniestro | pagar indenização conforme cobertura | siniestro asignado | aceitar/recusar siniestro | indenização ao conjunto | via admin_ph/juízo |
| Corretor/broker | intermediar renovação | proposta de renovação | comissão declarada ao consejo, nunca oculta | proposta própria | — | comissão declarada fora da cota retida | via administradora |
| Proveedor/activo vinculado (M23/M24) | cobertura do activo/serviço | leitura de estado | manter activo conforme póliza | estado da póliza | — | — | via admin_ph |
| Residente | siniestro da unidade atendido | reportar via SAC | franquia conforme póliza/manual | próprio caso | — | deducible conforme regra aprovada | contestar recusa via SAC |
| Plataforma (GestiaPH) | vencimento nunca silencioso | — | histórico de renovação preservado | métricas de vencimento | — | custo da operação | — |

## 4. Histórias e regras

US-1: Como Administrador PH, registro una póliza con sus datos para tener vigencia y costo visibles.
US-2: Como Administrador PH y consejo, recibo alertas a 90, 60 y 30 días del vencimiento.
US-3: Como Administrador PH, renuevo una póliza sin perder el historial de la anterior.
US-4: Como Administrador PH, abro un siniestro vinculado a la póliza y a un incidente de M21.
US-5: Como consejo, reviso la matriz de riesgos cada año.

Reglas:
- RN-1: Póliza exige `insurer_name`, `policy_number`, `policy_kind`, `start_date`, `end_date`, `premium_minor` y `deductible_minor`. Falta de campo → 400. `end_date < start_date` → 400 (validación y `CHECK`).
- RN-2: Alerta de renovación se emite exactamente en `end_date - 90`, `-60` y `-30` días, calendario `America/Bogota`. Una fila por par (póliza, umbral); repetición del job no duplica.
- RN-3: Renovación crea nueva póliza con `renewed_from_policy_id`; la anterior queda en `renovada`. Nunca sobrescribe.
- RN-4: `claims` exige `policy_id` cuja vigência cubra `occurred_on`. Sem póliza vigente nessa data → 409. Isso registra o sinistro; não determina se há cobertura.
- RN-5: Póliza vencida sem renovação registrada em `end_date` gera obrigação `SEGURO` em M44.
- RN-6: Textos de alerta, reclamación y matriz se usan solo con plantilla aprobada por Legal (G-LEGAL-OPS). Ningún texto promete cobertura ni interpreta exclusiones.
- RN-7: Comisión de corretagem (`insurance_commissions`) no se crea ni se muestra antes de D-2. Cuando exista, nunca se muestra a residentes y su registro es append-only con declaración de conflicto (M34).
- RN-8: Importes en `bigint` (centavos menores), moneda leída del `country_pack`. Prima causada se registra en M13; M26 solo entrega monto y vigencia.
- RN-9: Estados de póliza propuestos: `vigente`, `por_vencer` (dentro de 90 días), `vencida`, `renovada`, `cancelada`. Estados no vienen de fuente; ver D-4.

## 5. Modelo de dados

Todas las tablas: `id uuid pk`, `coproperty_id uuid not null` (tenant, RLS), `country_code char(2) not null` cuando hay regla o valor de jurisdicción, `created_at timestamptz`, `created_by uuid`. Estado real: ninguna existe (seção 9). Nombres planeados en inglés.

| Tabla (planeada) | Campos principales | Notas |
| --- | --- | --- |
| `policies` | `insurer_name`, `policy_number`, `policy_kind`, `coverage_summary`, `start_date date`, `end_date date`, `premium_minor bigint`, `deductible_minor bigint`, `currency_code char(3)`, `status`, `renewed_from_policy_id uuid null` | `CHECK (end_date >= start_date)`; índice `(coproperty_id, end_date)`. Enum `policy_kind` como dato de pack |
| `policy_assets` | `policy_id`, `asset_id` (M23) | Un activo puede tener varias pólizas |
| `policy_alerts` | `policy_id`, `threshold_days smallint` (90, 60, 30), `sent_at` | `UNIQUE (policy_id, threshold_days)`; idempotencia de RN-2 |
| `claims` | `policy_id`, `incident_id null` (M21), `asset_id null` (M23), `insurer_claim_number`, `occurred_on date`, `description`, `insurer_status`, `amount_claimed_minor bigint`, `amount_paid_minor bigint null` | RN-4; `insurer_status` propuesto |
| `claim_documents` | `claim_id`, `document_id` (M16) | Reclamación, peritaje, pago |
| `risk_matrix_items` | `area`, `risk_description`, `probability smallint`, `impact smallint`, `mitigation_plan`, `review_due_on date`, `owner_user_id` | Escala 1–5 propuesta [INFERÊNCIA]; sin fuente de escala |
| `insurance_commissions` | `policy_id`, `broker_name`, `commission_minor bigint`, `disclosed_at`, `council_act_id` (M10) | Bloqueada por D-2; sin `commission_rate` hasta D-2 |

Índices: `policies(coproperty_id, end_date)` para alertas; `claims(coproperty_id, policy_id)`.

## 6. API

Nenhuma rota existe (seção 9). Propuesta, con `Idempotency-Key` en toda escritura que mueve importes (`premium_minor`, `amount_*`, `commission_minor`), como en M24 §6.

| Método | Ruta planeada | Idempotency-Key | Papel (ver §3) | Respuesta de error |
| --- | --- | --- | --- | --- |
| POST | `/v1/policies` | Sí | admin_ph, director | 400 (RN-1) |
| GET | `/v1/policies?cursor=` | No | admin_ph, director, accountant, consejo, revisor_fiscal | — |
| GET | `/v1/policies/:id` | No | idem | 404 fuera de tenant |
| POST | `/v1/policies/:id/renewals` | Sí | admin_ph, director; consejo por acta (D-3) | 400 (RN-3) |
| POST | `/v1/claims` | Sí | admin_ph, director | 409 (RN-4) |
| GET | `/v1/claims?policy_id=` | No | admin_ph, director, consejo | — |
| GET | `/v1/risk-matrix-items` | No | admin_ph, director, consejo, revisor_fiscal | — |
| PUT | `/v1/risk-matrix-items/:id` | No | admin_ph, director | 400 |
| POST | `/v1/policies/:id/commissions` | Sí | bloqueada por D-2 | 409 hasta D-2 |

Paginación: cursor. Sin cálculo de score en lectura (se guarda al escribir).

## 7. Eventos

Planeados con outbox y envelope versionado (ADR-020; G-COMMS-PLATFORM propuesto).

| Evento | Productor | Consumidores | Payload mínimo |
| --- | --- | --- | --- |
| `policy.created` | M26 | M34 (audit), M23 (vínculo) | `policy_id`, `coproperty_id`, `country_code` |
| `policy.renewal_due` | job diario M26 | M6 (aviso), M11 (tarea, ver D-1), M34 | `policy_id`, `threshold_days` (90/60/30) |
| `policy.expired` | job diario M26 | M44 (obligación `SEGURO`), M34 | `policy_id`, `end_date` |
| `policy.renewed` | M26 | M34, M44 (cierre de obligación) | `policy_id`, `renewed_from_policy_id` |
| `claim.opened` | M26 | M34, M22 (si hay disputa, ver `modulo-gestion-juridica.md:64`) | `claim_id`, `policy_id`, `incident_id` |
| `claim.status_changed` | M26 | M34 | `claim_id`, `insurer_status` |
| `risk.review_due` | job anual M26 | M6, M34 | `risk_matrix_item_id` |
| `commission.recorded` | M26 | M34 (conflito); bloqueado por D-2 | `policy_id`, `commission_minor` |

Consumidores idempotentes; cada evento lleva `correlation_id` (ADR-020).

## 8. Requisitos não funcionais

Retenção: `[PENDENTE-ASESOR]` (Q-1). Nenhum prazo é definido aqui.
Auditoria: log append-only de creación y cambio de póliza, siniestro y comisión (M34; G-COMPLIANCE-AUDIT).
Fuso e locale: alertas en `America/Bogota`; textos de producto en es-CO; documentación en pt-BR; timestamps en UTC (`timestamptz`), fechas de vigencia `date`.
Moeda: `*_minor bigint`; moneda del `country_pack` (COP en CO).
Desempenho: listas paginadas por cursor; job de alerta procesa por lote y por `coproperty_id`; índices de §5.
Segurança: RLS por `coproperty_id`; 404 fuera de tenant; copy sin datos de persona natural en alerta (Q-3).

Separação Colômbia vs reaproveitável:

| Item | Específico da Colômbia (pacote CO) | Reaproveitável (núcleo LATAM) |
| --- | --- | --- |
| Tipos de póliza exigibles para PH | lista en `jurisdiction_rule` (`[PENDENTE-ASESOR]`, Q-2) | `policy_kind` como dato |
| Régimen de PH (exigencias de seguro, contratación de bienes comunes) | Ley 675 de 2001 `[PENDENTE-ASESOR]` | regra en `jurisdiction_rule` por país |
| Dados de persona natural (asegurado, beneficiario, propietario) | Ley 1581 de 2012 `[PENDENTE-ASESOR]` (Q-3) | campo `pii_class` en dado |
| Comisión de corretagem: régimen y límites | regra CO `[PENDENTE-ASESOR]` (Q-5); porcentual en D-2 | `commission_minor` y `broker_name` genéricos |
| Moeda e fuso | COP, `America/Bogota` | `currency_code`, `timezone` del pack |
| Fiscal (prima causada, deducibilidad) | M13 e G-FISC, fuera desta spec | — |
| Integração com corredor ou aseguradora (PDF, API) | adaptador por país (ver §5 de [multi-pais](../../architecture/multi-pais-nucleo-y-adaptadores.md)); hoy só PDF | adaptador de ingesta de documento |

Integrações que tocam documento referenciam [multi-pais](../../architecture/multi-pais-nucleo-y-adaptadores.md).

## 9. Estado real no repo

Verificado com grep em `apps/api/src`, `apps/web/src`, `packages/contracts/src`, `apps/api/db/migrations`:
- Tabelas: `apps/api/src/db/schema.ts` (`managementCompanies`), `:29` (`coproperties`), `:50` (`memberships`). Nenhuma tabela `policies`, `claims`, `risk_matrix_items`, `insurance_commissions`. Migrations `0000_better_auth_core.sql` e `0001_tenant_rls.sql` sem seguros.
- Rotas: `apps/api/src/app.ts:139` (`GET /v1/obligations`, M44). Nenhuma `/v1/policies` ni `/v1/claims`.
- Contratos: `packages/contracts/src/` (council, finance, governance, operations, reservations, security, tenant, workforce) sin `policies.ts` ni `claims.ts`. `operations.ts:3-12` (`obligationSchema`; enum `area` en `:8` con `SEGURO`) es de M44, no de M26.
- Fixture: `apps/api/src/modules/domain/dev-fixtures.ts` (tipo `ObligationRecord`, enum `area` con `SEGURO`); `:174-183` (fixture `obl-001`, "Renovación póliza todo riesgo", `area: "SEGURO"` en `:180`). Es obligation, no entidad de M26.
- RLS: `apps/api/src/tenant/rls.ts:20-29` (`withUserContext`), `:31-` (`withTenantContext`, `coproperty_id`).
- Papéis: `apps/api/src/auth/roles.ts:6-19`; sin papel de seguros.
- Web: nenhuma tela de seguros en `apps/web/src`.

Conclusão: `spec-only`. Único código relacionado é a fixture de obligation M44.

## 10. Testes

Planejados (nenhum existe). Mapeados a US/RN. Defeito plausível em cada um.

- T-1 (US-1, RN-1): `POST /v1/policies` sin `end_date` → 400. Defeito: póliza sin vigencia, alerta nunca dispara.
- T-2 (US-1, RN-1): sin `premium_minor` → 400. Defeito: prima desconocida en reporte.
- T-3 (US-1, RN-1): `end_date < start_date` → 400. Defeito: vigencia invertida pasa por la capa de API.
- T-4 (US-2, RN-2): alerta exactamente en `end_date - 90/60/30` en `America/Bogota`; repetir el job no duplica filas. Defeito: alerta duplicada o un día antes/después por zona horaria.
- T-5 (US-3, RN-3): renovación crea nueva póliza con `renewed_from_policy_id` y deja la anterior en `renovada`. Defeito: sobrescritura del histórico.
- T-6 (US-4, RN-4): `POST /v1/claims` con `occurred_on` fuera de vigencia → 409. Defeito: siniestro sin póliza vigente registrado.
- T-7 (RN-5): póliza vencida sin renovación → obligación `SEGURO` en M44. Defeito: vencimiento silencioso.
- T-8 (RN-6): revisión de textos de alerta y reclamación contra lista de promesas de cobertura (revisión manual Legal, no automatizada). Defeito: copy que promete cobertura.
- T-9 (RN-8): `premium_minor` y `commission_minor` son `bigint` y se guardan sin redondeo de float. Defeito: pérdida de centavos.
- T-10 (§6): dos `POST /v1/policies/:id/renewals` con la misma `Idempotency-Key` crean una sola renovación. Defeito: póliza duplicada.
- T-11 (RN-7, §3): residente y copropietario no leen `insurance_commissions` (RLS + rol). Defeito: exposición de conflicto de interés.
- T-12 (§3, G-TENANT): póliza de coproperty A no aparece con contexto de coproperty B → 404. Defeito: fuga entre copropiedades.

## 11. Debate e decisões

Debate é simulação, não decisão do CEO. Papéis sem fonte marcados [INFERÊNCIA]. Fontes: [debate-legal](../../archive/2026-12/programa/debates/debate-legal.md) (l.211, único debate que cita M26 seguros), [debate-cco](../../archive/2026-12/programa/debates/debate-cco.md) (l.122, comisión de intermediación como princípio), demais debates sem menção a seguros em grep (`debate-cfo`, `debate-coo`, `debate-chro`, `debate-cso`, `debate-cto`, `debate-cpo`, `debate-cmo`, `debate-sd`, `debate-sa`, `debate-dp`, `debate-ccs`, `debate-critic`).

| Papel | Posição (simulação) | Impacto |
| --- | --- | --- |
| CEO | Decide D-1, D-2, D-3, D-5, D-6 e D-7. | Decisão, não debate. |
| CTO | RLS por `coproperty_id` antes de qualquer tabela; `Idempotency-Key` en escrituras con importes; alertas por outbox (ADR-020). | Impacto alto: G-TENANT, G-COMMS-PLATFORM. |
| SD | Estado de vigencia visible en lista (`por_vencer`, `vencida`); copy de alerta sin promesa. [INFERÊNCIA] | Impacto médio (UX). |
| SA | Póliza es entidad de L2 (copropiedad); L1 vê agregado de vencimientos. [INFERÊNCIA] | Impacto médio (tenant). |
| DP | Asegurado y beneficiario son persona natural; contacto mínimo; Ley 1581 [PENDENTE-ASESOR] (Q-3). | Impacto médio. |
| CPO | Módulo B-C P2 (`modulo-seguros-riesgos.md` frontmatter); no prioriza en demo. | Impacto baixo (prioridad). |
| CFO | Prima e deducible em `bigint`; prima causada é M13 (G-FISC); comissão sem divulgação não cumpre transparência. | Impacto alto (D-2). |
| COO | Alertas 90/60/30 a tarea M11 «cotizar renovación» conflita con fuera de escopo (D-1); estado de siniestro con aseguradora sin SLA. | Impacto médio. |
| CMO | Sem impacto: M26 não é canal de marketing; comisión não sai de campanha. | Motivo: fora do escopo de comunicação. |
| CHRO | Sem impacto direto: seguros de empleados do conjunto não estão no módulo (M26 é de bienes y responsabilidad del conjunto). [INFERÊNCIA] | Motivo: fora do escopo. |
| CCO | Comisión de intermediación: GestiaPH factura comisión y conjunto recibe reparto según contrato, sin prometer ingreso mínimo (`debate-cco.md:122`); aplicar a corretagem exige D-2. | Impacto alto (D-2). |
| CCS | Adopción: administración precisa saber que no hay promesa de cobertura en UI (capacitación). Sem debate próprio de CCS sobre M26. [INFERÊNCIA] | Impacto médio. |
| CSO | Sem impacto direto: log append-only e RLS são exigidos por G-COMPLIANCE-AUDIT e G-TENANT. | Motivo: segurança coberta pelos gates. |
| Legal | Textos de reclamación y alertas con plantilla (G-LEGAL-OPS, `debate-legal.md:211`); Ley 675 y régimen de corretaje [PENDENTE-ASESOR] (Q-2, Q-5). | Impacto alto. |
| Crítico | C-1 comisión oculta de corredor; C-2 alerta de vencimiento sin owner; C-3 cobertura interpretada en UI; C-4 conflito de gate (D-5); C-5 cotización reabre a comparador (D-1). | Impacto alto. |

Decisões:
- D-1: Tarea de M11 «cotizar renovación» (`modulo-seguros-riesgos.md:34`) × fora de escopo «cotización» desta spec. Estado: `pendente CEO`.
- D-2: Modelo de comissão de corretagem em seguros coletivos: percentual, destino (conjunto ou GestiaPH), divulgação e aprovação por acta. Fonte: R10 (`analise-receitas-condominio.md:24`), D-R6 (`:48`, "Possível conflito de interesse (M34)"). Estado: `pendente asesor` + CCS + Compliance (M34), e `pendente CEO`. Bloqueia `insurance_commissions`.
- D-3: Quem aprova renovación y cambio de aseguradora: consejo por acta (`modulo-seguros-riesgos.md:22,34`) ou director/admin_ph. Estado: `pendente CEO`.
- D-4: Estados de póliza (RN-9) não definidos em fonte. Estado: `pendente CEO` + CPO.
- D-5: Conflito de gate. `modulo-seguros-riesgos.md:47` cita G-LEGAL-OPS; `critico-consolidado.md:43` lista "GA M22, M25". Estado: `pendente CEO`.
- D-6: Póliza de proveedor: documento em M24 (`modulo-proveedores-contratos.md:82`) × registro em M26 (`modulo-seguros-riesgos.md:30`). Dependência de Q-4 de M24. Estado: `pendente CEO` + CFO.
- D-7: Visibilidade de matriz de riesgos y siniestros para residentes. Fonte: produto só atribui a administración y consejo. Estado: `pendente CEO` + Legal.
- D-8: Cálculo, garantía e interpretação de cobertura e exclusiones fora do sistema (RN-6; C-3). Estado: `pendente CEO` + Legal.
- D-9: Intermediação com aseguradoras, comparador de mercado e integração API com aseguradora fora do sistema (produto: «no es correduría ni comparador»). Estado: `pendente CEO`.
- D-10: Prima causada e contabilização ficam em M13 (G-FISC), fora de M26. Estado: `pendente CFO`.
- D-11: Seguros de pessoal e ARL ficam no módulo de personal, fora de M26. Estado: `pendente CHRO` + CEO.

Objeções:
- C-1 (Crítico): comisión de corretagem sin divulgación ni acta. Resposta: RN-7 e D-2 bloqueiam; M34 declara conflito.
- C-2 (Crítico): alerta de vencimiento sin owner nombrado. Resposta: RN-2 + M44 (RN-5) con responsable por `coproperty_id`.
- C-3 (Crítico): copy interpreta cobertura. Resposta: RN-6 e T-8; G-LEGAL-OPS.
- C-4 (Crítico): gate de M26 indefinido. Resposta: D-5.
- C-5 (Crítico): cotización reabre a comparador. Resposta: D-1; fuera de escopo §1.

## 12. Perguntas abertas

| ID | Pergunta | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | Prazo de retenção de pólizas, siniestros y expedientes de siniestro, en Colombia. | Asesor legal CO | antes de E6 |
| Q-2 | Quais pólizas são exigíveis à PH e com quais mínimos, conforme Ley 675 de 2001 e reglamento. | Asesor legal CO + Legal | antes do piloto |
| Q-3 | Tratamiento de datos de asegurado, beneficiario y propietario en siniestro, conforme Ley 1581 de 2012. | Legal + DP | antes de E6 |
| Q-4 | Póliza de proveedor vencida: solo alerta o también bloquea nueva OC (pregunta de M24, depende de M26-2). | CFO + Legal | antes de E4 ext. |
| Q-5 | Régimen de corretaje y comisiones de seguros aplicable en Colombia (límites, divulgación, entidad reguladora). | Asesor legal CO + CCS | antes de D-2 |
| Q-6 | M26 entra no catálogo com shell DB-B/DB-D ou sem shell atribuído (`catalogo-modulos.md` não atribui shell a M26). | CEO + CPO | antes de E6; recomendação CPO: DB-B ([R-5](../../archive/2026-12/programa/decisoes-cpo-2026-12-09.md)) |

## 13. Riscos

- R-1: Copy que promete cobertura. Mitigação: RN-6, T-8 e G-LEGAL-OPS.
- R-2: Conflito de interesse por comissão de corretagem. Mitigação: D-2 bloqueia; RN-7; declaração M34.
- R-3: Vencimiento de póliza sin aviso. Mitigação: RN-2, RN-5, T-4 e T-7.
- R-4: Fuga de dados de póliza entre copropiedades. Mitigação: RLS (T-12) e G-TENANT.
- R-5: Alertas dependen de G-COMMS-PLATFORM (`propuesto`). Mitigação: alertas só en M44 hasta ADR-020 aceito.

## 14. Fora de escopo do sistema

- Cotización (D-1); cálculo, garantía e interpretação de cobertura e exclusiones (RN-6; D-8).
- Intermediación con aseguradoras, comparador de mercado, integración API con aseguradora (D-9).
- Pólizas de proveedores como documento (M24, M16) (D-6).
- Implementación de comisión antes de D-2.
- Prima causada y contabilización (M13, G-FISC; D-10).
- Personal y ARL (módulo de personal; D-11).

## 15. Backlog

| ID | Épica | Item | Gate |
| --- | --- | --- | --- |
| M26-1 | E6 ext. | Tabelas `policies` e `policy_assets` com RLS por `coproperty_id`, `country_code` e `CHECK` de vigencia (RN-1). | G-TENANT |
| M26-2 | E6 ext. | Job de alerta 90/60/30 e obligação `SEGURO` em M44 (RN-2, RN-5), idempotente. | G-OBLIGATIONS-CAL, G-COMMS-PLATFORM, G-LEGAL-OPS |
| M26-3 | E6 ext. | `claims` e `claim_documents` com validação de vigencia (RN-4). | G-TENANT, M26-1 |
| M26-4 | E6 ext. | `risk_matrix_items` e revisão anual (`risk.review_due`). | G-TENANT, M26-1 |
| M26-5 | E0 | Revisão legal de copy de alertas, reclamación y matriz (RN-6, T-8). | G-LEGAL-OPS |
| M26-6 | E0 | Decidir D-1, D-3, D-4, D-5 e D-7; registrar em `catalogo-modulos.md` (Q-6). | G-SCOPE |
| M26-7 | E6 ext. | `insurance_commissions` e `commission.recorded` (RN-7). | D-2, G-COMPLIANCE-AUDIT, G-LEGAL-OPS |

## 16. Decisiones aplicadas en la implementación (M26 completo)

Esta sección registra cómo se implementó M26 cuando las decisiones D-1 a D-11 seguían abiertas. Cada decisión es provisional, aplica la recomendación de la spec o la opción más segura y reversible, y puede revocarse sin migrar datos. Ninguna decisión habilita comisiones, cobertura interpretada ni integración con aseguradoras.

### 16.1 Decisiones D-1 a D-11

- D-1 [DECIDIDO-CEO 2026-12-10, revogável]: no se crea ninguna tarea en M11 («cotizar renovación»). M26 solo emite eventos (`insurance.policy.renewal_due.v1`, `insurance.policy.expired.v1`, `insurance.risk.review_due.v1`). La tarea, si se decide, la crea el consumidor (M44/M11) a partir del evento.
- D-2 [DECIDIDO-CEO 2026-12-10, revogável] [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]: comisión de corretaje bloqueada. No existe tabla `insurance_commissions` en la migración 0112. `POST /v1/insurance/policies/:id/commissions` responde 409 `commission_blocked` a cualquier rol. `canSeeCommissions` devuelve siempre `false`. No se inventa ningún porcentaje ni régimen (Q-5 abierta).
- D-3 [DECIDIDO-CEO 2026-12-10, revogável]: renovar y cancelar requieren un `council_approval_id` de una aprobación M36 (`approval`) en estado aprobado y no usada antes (tabla `insurance_approval_use`, único por coproperty y approval). La solicitud la hace admin_ph o director (`POST .../renewals`, `POST .../cancel`).
- D-4 [DECIDIDO-CEO 2026-12-10, revogável]: los estados RN-9 (`vigente`, `por_vencer` a 90 días, `vencida`, `renovada`, `cancelada`) se calculan al leer desde `end_date` y la fecha local de America/Bogota. Se almacenan solo `vigente`, `renovada` y `cancelada`, que son los que dependen de un acto.
- D-5 [DECIDIDO-CEO 2026-12-10, revogável]: G-LEGAL-OPS aplica al texto de reclamación y alertas. M26 no entrega texto de alerta: el aviso M6 no está construido (ver 16.3). Se resuelve el conflicto de gate tomando el más restrictivo.
- D-6 [DECIDIDO-CEO 2026-12-10, revogável]: sin pólizas de proveedor en M26. El documento vive en M24/M16. No se crea registro propio de póliza de proveedor.
- D-7 [DECIDIDO-CEO 2026-12-10, revogável]: residentes y copropietarios no leen la matriz de riesgos ni los siniestros. La matriz la leen admin_ph, director, revisor_fiscal y consejo; los siniestros, admin_ph, director y consejo. Ver `canReadClaims`/`canReadRiskMatrix` en `rules.ts`.
- D-8 [DECIDIDO-CEO 2026-12-10, revogável]: `coverage_summary` se guarda y se muestra tal como lo escribe la administración. El sistema no calcula, no interpreta ni decide cobertura ni exclusiones. La apertura de siniestro exige póliza vigente en la fecha del hecho (RN-4) y nada más.
- D-9 [DECIDIDO-CEO 2026-12-10, revogável]: sin integración con aseguradoras, corredores ni comparadores. Los números de radicado y los estados de la aseguradora se capturan a mano.
- D-10 [DECIDIDO-CEO 2026-12-10, revogável]: sin prima causada ni contabilización. La prima se guarda como dato de la póliza; la causación es de M13.
- D-11 [DECIDIDO-CEO 2026-12-10, revogável]: sin seguros de personal ni ARL. Quedan fuera del alcance de M26.

### 16.2 Puntos legales

- Requisitos de cobertura exigible (Q-2): `requiredPolicyKinds` en el pack CO es `null`. El pack lista los tipos permitidos, no los mínimos exigibles. [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]
- Régimen de corretaje (Q-5): comisión bloqueada (D-2). [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]
- Retención (Q-1): no se define plazo. Ninguna purga está implementada. Los registros de pagos son append-only (trigger y GRANT sin DELETE).

### 16.3 Brechas de la spec y decisiones de implementación

- Lista de tipos de póliza: la spec menciona «director arrendamiento» y el pack usa `directores_administradores`. Se usa el valor del pack (`todo_riesgo`, `responsabilidad_civil`, `ascensor`, `directores_administradores`, `otros`). El pack lo sirve la base y el cliente lo replica en `POLICY_KINDS_CO`; falta un endpoint que lo exponga.
- Monto en unidades menores [DECIDIDO por el proyecto]: el exponente de la moneda es 2. La unidad menor de COP es el centavo y toda columna `*_minor` guarda COP x 100 (1 peso = 100). El exponente viene del pack (`insurance.package.minorUnitExponent = 2`, jurisdiction_rule); el servicio lo carga y rechaza un pack sin exponente válido (422 `jurisdiction_rule_missing`). La UI pide pesos enteros y multiplica por 100 al enviar; muestra los centavos al dividir entre 100. Un monto con centavos no se precarga en el formulario de renovación para no perderlos. La migración 0112 ya nace con la clave (recorte del #467 sobre la main actual).
- Paginación: cursor keyset (`end_date`,`id`) para pólizas, (`occurred_on`,`id`) para siniestros y `id` para riesgos. Las respuestas traen `nextCursor`.
- M23: los activos se vinculan por uuid sin FK. M23 se construye en paralelo; cuando exista, la FK se agrega en una migración posterior.
- M24/M16: los documentos de siniestro son FK compuesta a `document_asset (id, coproperty_id)` de M16.
- M21: los incidentes se vinculan por id con FK compuesta a `security_incident (coproperty_id, id)`.
- Alertas: `insurance_policy_alert` guarda `sent_at` al insertar el aviso. El job solo emite `renewal_due` cuando inserta; un reintento no duplica.
- Job diario: `runInsuranceDailyJob(now, copropertyIds)` existe y es idempotente, pero el scheduler que le pasa las copropiedades no está cableado. Pendiente.
- M6 (entrega de avisos): no construido. Los eventos quedan listos para M6 y M44.
- Tablas con prefijo `insurance_`, para no chocar con otros módulos.
- Panel de cartera para director: no construido. La pantalla `/seguros` cubre la lista con KPIs calculados sobre las páginas cargadas.
- Q-6 (shell): la entrada de navegación está en el grupo `administracion`, con roles de lectura de pólizas. Pendiente de decisión CEO + CPO.

### 16.4 Integraciones

- M16: FK compuesta a `document_asset`.
- M21: FK compuesta a `security_incident`.
- M23: uuid plano, sin FK.
- M36: `approval` para D-3 (`insurance_approval_use`).
- M44: consume `insurance.policy.renewal_due.v1`, `insurance.policy.expired.v1`, `insurance.risk.review_due.v1`.
- M6 y ADR-020: no construidos.

### 16.5 Revisión crítica: cierre de hallazgos

El hardening de la revisión crítica entró plegado en la migración 0112 (`m26_seguros`, recorte del #467 en su turno de la fila): una sola migración crea las tablas ya endurecidas.

- H1 [APLICADO]: `asset_id` de `POST /v1/insurance/policies/:id/assets` y de `POST /v1/insurance/claims` se valida contra los activos de la copropiedad mediante un `AssetLookup` inyectable (`setAssetLookup` en `service.ts`). El lookup por defecto rechaza todo id (fail closed) y responde 422 `asset_ref_not_found`. Seguimiento (rama M23, no está en esta build): añadir una FK compuesta `(asset_id, coproperty_id)` a la tabla de activos de M23 y sustituir el lookup por esa FK. Hasta entonces no se puede vincular ningún activo fuera de los tests.
- H2 [APLICADO]: `Idempotency-Key` obligatoria en `POST /v1/insurance/policies`, `POST .../renewals`, `POST /v1/insurance/claims` y `POST .../payments`. Sin cabecera: 400 `idempotency_key_required` antes de leer el cuerpo. La migración hace `idempotency_key` y `request_hash` `NOT NULL` en `insurance_policy`, `insurance_claim` e `insurance_claim_payment`, con índices únicos completos por `(coproperty_id, idempotency_key)`.
- M1 [APLICADO]: `createPolicy`, `openClaim` y `recordClaimPayment` usan `INSERT ... ON CONFLICT DO NOTHING` y, si no insertan, responden como replay (o 409 si el cuerpo difiere). `renewPolicy` repite la comprobación de la clave bajo el bloqueo de la póliza previa y devuelve la renovación ya creada en lugar de 409 `policy_not_renewable`. El acta del consejo (D-3) se consume después de insertar la renovación, así que un replay no la gasta. Cubierto por tests de dos peticiones concurrentes con la misma clave.
- M2 [APLICADO]: un pago exige `payee_kind` definido antes de registrarse (409 `payee_required`). CHECK de base `insurance_claim_payee_before_payment_check`: `amount_paid_minor` no nulo exige `payee_kind` no nulo.
- M3 [APLICADO]: en `critical-actions.ts`, `PATCH /v1/insurance/claims/:id/status` pasa a `critical` (hold `conditional`, señales `claim_rejection`, `claim_closure`, `coverage_outcome`): los estados `rejected` y `closed` son el resultado de cobertura del siniestro y M53 evalúa el destino. `POST /v1/insurance/policies` pasa a `critical` (`policy_value_change`, `premium_commitment`) porque fija el valor asegurado. `POST /v1/insurance/policies/:id/assets` pasa a `critical` (`coverage_scope_change`) porque decide qué siniestros puede respaldar la póliza. Ninguno mueve dinero por sí mismo; el hold queda `conditional` hasta que M53 lo decida.
- L7 [DOCUMENTADO]: la cancelación de póliza no es idempotente. No lleva `Idempotency-Key`: una segunda cancelación de la misma póliza responde 409 `policy_not_renewable`, y un reintento tras un timeout no devuelve la cancelación original. El cliente debe consultar `GET /v1/insurance/policies/:id` antes de repetirla. No mueve dinero, así que no entra en la regla de H2.
- H3 [ABIERTO, decisión CEO]: vinculación de la aprobación M36 entre módulos. `insurance_approval_use` impide reutilizar un acta de M36 dentro de seguros (único por copropiedad y aprobación), pero no existe una tabla compartida que la vincule con otros módulos que consuman la misma acta. No se crean tablas transversales en M26. Decisión pendiente del CEO sobre el modelo de vinculación de actas M36 antes de piloto.

## Critérios de aceite (verificação 2026-12-12)

Aceite só com evidência automatizada dos itens abaixo; comissão de corretagem continua bloqueada por D-2 e nenhum texto promete cobertura.

- **US/RN/T sob medida:** US-1+RN-1/T-1..T-3 (póliza sem `end_date`/`premium_minor` → 400; `end_date < start_date` → 400 na API e no `CHECK`); US-2+RN-2/T-4 (alertas exatamente em `end_date - 90/60/30` em `America/Bogota`, uma fila por par póliza/umbral, job repetido sem duplicar); US-3+RN-3/T-5/T-10 (renovação cria póliza nova com `renewed_from_policy_id`, anterior em `renovada`, replay com a mesma `Idempotency-Key` sem duplicar); US-4+RN-4/T-6 (siniestro exige póliza vigente em `occurred_on`, fora de vigência → 409, sem determinar cobertura; vínculo a incidente M21 e a ativo M23/proveedor M24 só leitura de estado); US-5 (matriz de riscos revisada anualmente pelo consejo, com plano de mitigação). RN-5/T-7: póliza vencida sem renovação gera obrigação `SEGURO` no M44 uma única vez. RN-6/T-8: textos de alerta/reclamación/matriz só com plantilla Legal, sem interpretar exclusiones. RN-7/T-11: sem D-2, `insurance_commissions` não se cria nem se mostra; quando existir, nunca a residentes, append-only com declaração de conflito. RN-8/T-9: prima/deducible/comissão em `bigint` na moeda do `country_pack`, sem float; causação da prima é M13. RN-9: estados `vigente/por_vencer/vencida/renovada/cancelada` derivados da vigência, sem sobrescrever histórico.
- **Cross-tenant / RLS regra C:** pólizas, siniestros, matriz de riscos e (quando D-2 liberar) comissões com `coproperty_id`, RLS fail-closed e toda policy nova `TO gestiaph_app` (regra C; nunca `TO public`); sem GUC de tenant, zero linhas. T-12 estendido: póliza, siniestro, alerta, obrigação M44 gerada e comissão da copropiedade A invisíveis a partir de B por lista e ID (404); vínculo a ativo/proveedor não aceita registro de outra copropiedade.
- **Cross-role (§3):** `admin_ph`/`director` criam/editam póliza, abrem siniestro e editam matriz; `accountant` lê primas para M13 sem editar; consejo lê pólizas/matriz e aprova renovação/troca de aseguradora por acta (D-3) sem editar póliza; `revisor_fiscal` leitura; residente/copropietario sem acesso a pólizas nem comissões (403), reportando siniestro da unidade via SAC; aseguradora/corretor sem acesso ao módulo além da proposta/siniestro asignado fora dele.
- **Seed es-CO, 2 copropiedades:** «Conjunto Residencial Los Cedros» (Bogotá) e «Conjunto Residencial Altos del Río» (Medellín), cada um com póliza todo riesgo vigente, póliza de ascensor a 90/60/30 dias do vencimento, póliza vencida sem renovação (obrigação M44), renovação com histórico preservado, siniestro vinculado a incidente e matriz de riscos revisada; usuários es-CO de `admin_ph`, `director`, `accountant`, consejo, `revisor_fiscal` e residente nas duas, com a mesma aseguradora e número de póliza parecido nas duas para provar isolamento.
- **Matriz de partes testada (§3):** conjunto/copropietários conhecem cobertura vigente via consejo e pagam a prima pela cota do condomínio (D20); `admin_ph`/`director` mantêm vigência sem vencimento silencioso; consejo aprova renovação/troca e revisa a matriz; `accountant`/`revisor_fiscal` conferem prima/comissão sem comissão oculta; aseguradora decide o siniestro e paga indenização ao conjunto conforme cobertura; corretor declara comissão ao consejo, fora de retenção de cota; proveedor/ativo vinculado mantém o ativo conforme a póliza; residente reporta via SAC (D21: contato de saída sobre o siniestro gera registro SAC) e contesta recusa via SAC; plataforma preserva histórico de renovação.

---
modulo: M22
estado: planejado
completude: 0
dono: INT
prioridade: P2
---

# M22 Gestión jurídica: spec técnica

> **Estado auditado (2026-12-12):** `planejado` · 0% · P2 · dono INT — [índice único de módulos](../../modulos/README.md). Nenhum código de expedientes/plazos. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status de evidência: `spec-only`. Nada de M22 está implementado no repo (seção 9).
Status de preparação: `bloqueado` (gates G-LEGAL-OPS, G-LEGAL-COBRANZA e G-LEGAL-MSA sem dictamen; D-1 e D-3 a D-14 pendentes, D-2 e D-4 resolvidos; ver seção 2).
Jurisdição: `CO` (Colômbia). Brasil fora do sistema (D-O1); nenhum requisito, termo ou integração brasileira.
Épica: `E6 ext.` segundo `docs/archive/2026-12/programa/catalogo-modulos.md:43,126`; a spec anterior dizia `E5 ext.` (D-1).
Estado de produto: `accepted` (`docs/product/modulo-gestion-juridica.md:3`; `docs/product/modulo-dashboard-asesoria-juridica-cobranza.md:3,10`).

Esta spec não é parecer jurídico. Toda regra legal, plazo, porcentaje ou franja horária sem fonte citada aparece como `[PENDENTE-ASESOR]` e vira pergunta (seção 12).

Fontes principais:
- [modulo-gestion-juridica.md](../../product/modulo-gestion-juridica.md) (expedientes, plazos, contratos, paquete probatorio)
- [modulo-dashboard-asesoria-juridica-cobranza.md](../../product/modulo-dashboard-asesoria-juridica-cobranza.md) (centro jurídico, modos A/B/C, contrato de servicio, estados de cobranza)
- [plantilla-contrato-servicios-juridico-cobranza-l1-l2.md](../../product/plantilla-contrato-servicios-juridico-cobranza-l1-l2.md) (borrador R35, campos em branco)
- [catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md) (M22, superficie, dependências)
- [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) (gates e rodadas R35, R46–R47, R50, R57)
- [debate-legal.md](../../archive/2026-12/programa/debates/debate-legal.md) (postura: expedientes e plazos configurables; sin demanda automática; G-LEGAL-OPS)

## 1. Escopo

Entra:
- Expediente jurídico por tipo: `consulta_asesoria`, `cobro_cartera_judicial`, `danos_zona_comun`, `laboral_colaborador`, `proveedor`, `convivencia_escalada`, `regulatorio`, `otro` (lista de produto, `modulo-gestion-juridica.md:33`).
- Radicado interno por copropiedad, partes, cuantía estimada, abogado externo de contacto, historial inmutable.
- Calendario de plazos (hitos configurables) com alertas em 90/60/30 dias (ventanas de alerta de produto, `modulo-gestion-juridica.md:45`; não são plazos legais, D-8).
- Contratos e documentos legales por copropiedad, com vigência e alertas 90/60/30; vínculo com M24.
- Centro jurídico em `/director/centro-juridico` (DB-A, portfolio) e `/admin/centro-juridico` (DB-B, copropiedad), com pestañas Asesoría y Cobranza (`modulo-dashboard-asesoria-juridica-cobranza.md:27-35`).
- Modos de proveedor: A (administradora proveedora, facturable), B (conjunto directo), C (híbrido por dominio).
- Escalada: PQRS (M5) e comparendo (M25) → expediente M22.
- Export ZIP probatorio com disclaimer (sem garantizar valor probatorio, `modulo-gestion-juridica.md:55`).

Exclusões do sistema: seção 14 (D-10, D-13, D-14).

Público: administrador PH (DB-B), director L1 (DB-A), consejo (lectura de expedientes sensíveis; aprobação de judicial), abogado externo invitado (sem acceso a cartera), administradora proveedora (modo A).

## 2. Bloqueios

| Gate / dependência | Estado | Fonte | Efeito em M22 |
| --- | --- | --- | --- |
| G-LEGAL-OPS (tipos de expediente, comparendos, plantillas sem sobrepromesa) | `abierto` | `docs/programa/critico-consolidado.md:43` | Bloqueia GA de M22 e M25. Bloqueia M22-2. |
| G-LEGAL-COBRANZA (L1 vs L2, honorarios com tope, judicial com acta, sin "recuperación garantizada") | `abierto` (D-O3(2); `en progreso` em `critico-consolidado.md:44`, `abierto` em cluster jurídico-privacidade:27) | `docs/programa/critico-consolidado.md:44` | Bloqueia GA do centro jurídico (M22/M8). Bloqueia M22-4 e M22-6. |
| G-LEGAL-MSA (contrato de servicios; cláusulas de encargado de tratamiento) | `abierto` | `critico-consolidado.md:28` | Bloqueia vendas B2B e acesso de abogado a dados. Bloqueia M22-4. |
| G-LEGAL-COMMS-HORARIO (franjas de contacto Ley 2300 para cobranza) | `abierto` | `critico-consolidado.md:77` | Bloqueia qualquer código de contato de cobranza (R50). |
| G-TENANT (RLS por tenant) | `abierto` (D-O3(2); `en progreso` em `critico-consolidado.md:21` sem dossiê datado) | `critico-consolidado.md:21; :327` | Bloqueia M22-1 (ADR-001). |
| G-AGENT-OPS (operação por agente, ADR-019) | `en progreso` | `critico-consolidado.md:74`; `docs/architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md` | Cobrança operada por agente só após ADR-019 aplicada a M22. |
| M16 (documentos) | planejado | `docs/specs/modulos/M16-documentos-contratos.md` | Adjuntos, actas e export (M22-5). |
| M10 (asambleas) e M36 (aprobaciones) | planejado | `docs/specs/modulos/M10-asambleas.md`, `docs/specs/modulos/M36-firma-aprobaciones.md` | Fonte da acta que autoriza judicial (M22-6). |
| M8 (cartera) | planejado | `docs/specs/modulos/M8-cartera.md` | Estados de cobranza e cargos de honorarios. |

Regra: M22-4 e M22-6 não entram em desenvolvimento antes de dictamen do asesor externo (`docs/programa/debates/brief-revision-asesor-legal-co.md`).

## 3. Atores, permissões e matriz de partes

Roles reais no símbolo `Role` em `apps/api/src/auth/roles.ts` (13 valores): `platform_operator`, `director`, `admin_ph`, `accountant`, `presidente_consejo`, `consejero`, `tesorero_consejo`, `secretario_consejo`, `revisor_fiscal`, `porteria`, `staff`, `residente`, `copropietario`. Nenhum role jurídico existe.

Roles planejados no produto (não existem no código, D-6): `legal_ops_l1` (sugerido), `legal_external` (citado), `consejo` (nome de produto; no código existem `presidente_consejo` e `consejero`).

| Ator | Expedientes | Cobranza (M22/M8) | Contrato L1→L2 | Export ZIP | Fonte / observação |
| --- | --- | --- | --- | --- | --- |
| `director` (L1, DB-A) | Leitura e escrita só do portfolio de servicios contratados | Leitura agregada | Cria e lê | Não | `dashboard…md:170` |
| `legal_ops_l1` (planejado) | Escrita multi-sede | Escrita multi-sede | Lê | Sim | `dashboard…md:171` (D-6) |
| `admin_ph` (DB-B) | Escrita do conjunto; cria consultas | Escrita do conjunto | Aceita | Sim | `dashboard…md:172`, `:96` |
| `presidente_consejo` / `consejero` | Leitura de expedientes sensíveis; aprova judicial | Sem escrita | Aprova (acta) | Não | `dashboard…md:174`, `:96` |
| `accountant` | Não | Leitura de cobranza e cargos M8 | Não | Não | `dashboard…md:173` |
| `legal_external` (planejado) | Leitura e comentário só em expedientes atribuídos | Sem acesso | Não | Não | `modulo-gestion-juridica.md:22`, `dashboard…md:175` (D-6) |
| `porteria`, `staff`, `residente`, `copropietario` | Sem acesso (proposta, Q-7) | Sem acesso | Não | Não | Não listados no produto para M22 |
| `platform_operator` | Sem acesso a conteúdo (proposta, D-12) | Sem acesso | Não | Não | Operação de plataforma |

Regra RLS: em modo A, a equipe L1 vê `coproperty_id` apenas com `legal_service_contract` ativo (`dashboard…md:177`).

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Copropietario/residente parte | devido processo e prazo claro | ser notificado, apresentar defesa | cumprir decisão/acordo | próprio expediente via SAC (D21) | acordo | dívida/honorários fora do app quando terceiro (D20) | contestar no expediente/juízo |
| Admin_ph | expediente do conjunto em dia | escrita do conjunto, criar consulta, export ZIP | historial imutável, prazos com alerta 90/60/30 (não são prazos legais, D-8) | expedientes do conjunto | condução operacional | — | — |
| Director/legal_ops_l1 (planejado) | carteira jurídica L1 | escrita multi-sede do portfolio contratado | sigilo entre conjuntos | portfolio contratado | estratégia com advogado | assinatura (M60) | via SAC/contrato |
| Consejo | aprovar judicial e contrato L1→L2 | leitura sensível, aprovação por acta | não conduzir caso | expedientes sensíveis | aprovação judicial | — | apontar conflito de interesse |
| Accountant | quantia de cobrança clara | leitura de cobranza/cargos M8 | não editar expediente | cobranza | — | — | apontar quantia divergente |
| Advogado externo (legal_external planejado) | atuar no caso asignado | leitura/comentário só do asignado | sigilo profissional | expediente asignado | estratégia jurídica | honorários fora do app (D20) | — |
| Contraparte/juízo | processo válido | citação e defesa | prazos legais | autos | decisão judicial | custas conforme juízo | recurso |
| Plataforma (GestiaPH) | radicado e historial íntegros | — | nenhum parecer jurídico automático | métricas de prazo | — | custo da operação | — |

## 4. Histórias e regras

- US-1: Como admin PH, crio um expediente por tipo, com radicado interno, partes e cuantía.
  - RN-1: `radicado` é único por `coproperty_id` e gerado pelo servidor. Atenção: `radicado` já é status de incidente de segurança em `packages/contracts/src/security.ts` L10 e em `apps/api/src/modules/operations/store.ts` (`createSecurityIncident`) (D-7).
  - RN-2: `cobro_cartera_judicial` exige `judicial_authorization` com `acta_id` aprovada (seção 6). Sem acta, status `judicial` é recusado.
- US-2: Como director L1 ou admin PH, registro plazos e recebo alertas.
  - RN-3: alertas nas ventanas `[90, 60, 30]` dias (valor de produto, D-8); cada par (`legal_deadline`, ventana) gera no máximo um alerta.
  - RN-4: texto de UI: "Verificar con asesor jurídico" (`modulo-gestion-juridica.md:40`). Nunca "vence legalmente" sem fonte.
- US-3: Como administradora proveedora (modo A), registro contrato de servicio L1→L2.
  - RN-5: `fee_legal_monthly_minor`, `fee_per_collection_case_minor` e `percent_recovered_cap` são validados contra `jurisdiction_rule` (`cobranza.honorario.percent_cap`). Valor do tope: [PENDENTE-ASESOR] (Q-3).
  - RN-6: `acceptance_record` exigido antes de cargo (`dashboard…md:67`).
- US-4: Como admin PH ou administradora, movo a cobrança pelos estados `al_dia` → `mora` → `acuerdo` → `prejuridico` → `judicial` (`dashboard…md:146-153`).
  - RN-7: transição a `judicial` exige RN-2.
  - RN-8: contato de cobranza só dentro das franjas da regra `cobranza.contact.window`. Dado sem código até dictamen (R50; Q-4).
  - RN-9: cobrança é gestão, nunca "recuperación garantizada" (`dashboard…md:23`; critério de teste T-6).
- US-5: Como admin PH, exporto um ZIP probatorio.
  - RN-10: cada documento do ZIP leva o disclaimer (T-4). Conteúdo: cronologia, documentos (M16), bitácoras M21, PQRS vinculadas (`modulo-gestion-juridica.md:55`).
- US-6: Como admin PH, escalo PQRS (M5) ou comparendo (M25) a expediente com um clique (`modulo-gestion-juridica.md:50-51`).
- US-7: Como consejo, consulto expedientes sensíveis e aprovo judicial (lectura, `dashboard…md:96`).
- US-8: Como abogado externo invitado, leo e comento só expedientes atribuídos, sem cartera (`modulo-gestion-juridica.md:22`).

## 5. Modelo de dados (planejado; nada implementado)

`country_code char(2)` está em toda entidade com regra ou valor de jurisdição. Valores monetários usam `amount_minor bigint` + `currency char(3)` (moeda vem do `country_pack`; sem default de moeda no código, ver `docs/architecture/multi-pais-nucleo-y-adaptadores.md:35`).

| Tabela | Campos principais | `country_code` | Notas |
| --- | --- | --- | --- |
| `legal_case` | `id uuid`, `coproperty_id`, `management_company_id` (nullable), `unit_id` (nullable), `case_type` (enum da US-1), `radicado` (unique por `coproperty_id`), `status`, `estimated_amount_minor`, `currency`, `judicial_authorization_id` (nullable), `created_by_user_id`, `created_at`, `updated_at` | sim | RLS por `coproperty_id` e contrato ativo (ADR-001). |
| `legal_case_party` | `id`, `legal_case_id`, `party_role`, `name_encrypted`, `contact_encrypted`, `is_external_counsel` | não (herda de `legal_case`) | PII: criptografia de campo e acesso auditado. Sem documento de identidade como campo fixo (D-J3 e multi-país §2 A-12). |
| `legal_case_event` | `id`, `legal_case_id`, `actor_user_id`, `event_type`, `payload jsonb` (sem PII), `created_at` | não (herda) | Append-only: sem UPDATE/DELETE (T-9). Base do "historial inmutable". |
| `legal_deadline` | `id`, `legal_case_id`, `deadline_kind`, `due_on date`, `alert_offsets_days int[]`, `source_rule_id` (nullable), `status`, `created_at` | sim | `source_rule_id` aponta para `jurisdiction_rule` quando o plazo vier de regra. |
| `legal_deadline_alert` | `deadline_id`, `threshold_days`, `sent_at`; unique (`deadline_id`, `threshold_days`) | não (herda) | Garante RN-3. |
| `legal_service_contract` | `id`, `management_company_id`, `coproperty_id`, `service_legal_enabled`, `service_collections_enabled`, `pricing_model` (`fixed_monthly`, `per_case`, `percent_recovered`, `mixed`), `fee_legal_monthly_minor`, `fee_per_collection_case_minor`, `percent_recovered_cap numeric(5,2)`, `currency`, `acceptance_record_id`, `accepted_at`, `accepted_by_user_id`, `status` | sim | Campos do `dashboard…md:61-67`. Modelo de contrato: `plantilla…l1-l2.md`. |
| `judicial_authorization` | `id`, `legal_case_id`, `acta_id` (M10/M36), `approved_by_body`, `approved_at` | não (herda) | Sem acta aprovada, não há autorização (RN-2). |
| `jurisdiction_rule` | `country_code`, `rule_key`, `rule_value jsonb`, `source_ref`, `valid_from` (colunas reais em `0003_m1_directorio_e0.sql`). `value`, `legal_status` e `version` `[PENDENTE] (motivo: colunas não existem na migration 0003)` | sim | Tabela compartilhada (multi-país §3.6). Código lê regra, não constante. |

Regras de dado em `jurisdiction_rule` para M22 (todas CO, nenhuma no código):

| `rule_key` | Valor | `legal_status` | Fonte |
| --- | --- | --- | --- |
| `legal.alert.offsets_days` | `[90, 60, 30]` | `producto` | `modulo-gestion-juridica.md:45` |
| `cobranza.contact.window` | definido só no M54 (`collection_contact_rules`); aqui não se redefine (RF-121) | `pendente-asesor` | [M54](../propostas/M54-cobranza-ley-2300.md) RN-2/D-1 (Ley 2300 de 2023, art. 3) |
| `cobranza.contact.max_per_day` | idem M54 (RN-2) | `pendente-asesor` | Mesma fonte M54 (interpretação pendente, Q-4) |
| `cobranza.honorario.percent_cap` | [PENDENTE-ASESOR] | `pendente-asesor` | `plantilla…l1-l2.md` (campo em branco) |
| `legal.judicial.authorization` | [PENDENTE-ASESOR] (órgão: consejo, asamblea ou acta M36) | `pendente-asesor` | `critico-consolidado.md:44` |
| `legal.retention.years` | [PENDENTE-ASESOR] | `pendente-asesor` | Não há fonte |

## 6. API e contratos (planejada; nenhuma rota `/v1/legal/*` existe)

Prefixo `/v1/legal/*`. Escrita financeira exige `Idempotency-Key` (README §6). Erros são códigos planejados.

| Método e rota | Papel | `Idempotency-Key` | Erros planejados |
| --- | --- | --- | --- |
| `POST /v1/legal/cases` | `admin_ph`, `director`, `legal_ops_l1` | não | 422 `CASE_TYPE_INVALID` |
| `GET /v1/legal/cases?coproperty_id=` | conforme seção 3 | não | 403 `TENANT_FORBIDDEN` |
| `POST /v1/legal/cases/{id}/status` | `admin_ph`, `legal_ops_l1` | não | 409 `TRANSITION_INVALID`; 409 `JUDICIAL_AUTHORIZATION_REQUIRED` |
| `POST /v1/legal/cases/{id}/judicial-authorization` | `presidente_consejo`, `consejero` (aprova); `admin_ph` (registra `acta_id`) | não | 422 `ACTA_NOT_APPROVED` |
| `POST /v1/legal/cases/{id}/deadlines` | `admin_ph`, `legal_ops_l1` | não | 422 `DEADLINE_IN_PAST` |
| `POST /v1/legal/service-contracts` | `director` (modo A), `admin_ph` (modo B) | não | 422 `FEE_OVER_CAP` (valor de `cobranza.honorario.percent_cap`) |
| `POST /v1/legal/service-contracts/{id}/accept` | `admin_ph`, `presidente_consejo` | não | 409 `ALREADY_ACCEPTED` |
| `POST /v1/legal/service-contracts/{id}/charges` | `director` (modo A), via M8 | sim | 409 `IDEMPOTENCY_CONFLICT`; 422 `CONTRACT_NOT_ACTIVE` |
| `POST /v1/legal/cases/{id}/exports` | `admin_ph`, `legal_ops_l1` | não | 202 (job assíncrono) |
| `GET /v1/legal/cases/{id}/events` | conforme seção 3 | não | 403 `TENANT_FORBIDDEN` |

Cobrança de honorarios em COP passa pelo adaptador de pagamento (`PaymentProvider`, Wompi como primeiro adaptador), não por código de M22 (`docs/architecture/multi-pais-nucleo-y-adaptadores.md:36`, `:73`). Faturação de honorarios: `FiscalDocumentProvider` (`:37`, `:75`), [PENDENTE-ASESOR] (Q-11).

## 7. Eventos (planejados; nenhum emitido)

Emissão via outbox (`docs/architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md`). Payload sem PII.

| Evento | Emissor | Consumidores | Payload mínimo |
| --- | --- | --- | --- |
| `legal.case.created` | M22 | M14 (dashboards), M34 (auditoría) | `case_id`, `coproperty_id`, `case_type`, `country_code` |
| `legal.case.status_changed` | M22 | M14, M8 (cobranza) | `case_id`, `from`, `to`, `actor_user_id` |
| `legal.deadline.approaching` | M22 | M6 (notificação), M14 | `deadline_id`, `threshold_days` |
| `legal.judicial.authorized` | M22 | M34, M10/M36 (conferência) | `case_id`, `acta_id` |
| `legal.service_contract.accepted` | M22 | M8, M13 | `contract_id`, `accepted_at` |
| `legal.export.generated` | M22 | M34 | `export_id`, `case_id`, `actor_user_id` |

## 8. Requisitos não funcionais e jurisdição

Específico da Colômbia (dado `CO` ou texto de locale, nunca código):
- Ley 2300 de 2023: franjas e frequência de contato (`jurisdiction_rule`, `pendente-asesor`; G-LEGAL-COMMS-HORARIO).
- Ley 675 de 2001 (PH): referência de tipos e plazos; não há "Cumple Ley 675" em expedientes (exclusão de `modulo-gestion-juridica.md:75`).
- Festivos e fuso: `America/Bogota` e calendário oficial CO (`country_pack`, multi-país §3.7 e §5).
- Moeda COP e valor de honorarios: `country_pack` e `jurisdiction_rule`.
- Textos em es-CO: disclaimer e copy de gestão (`dashboard…md:130`).
- Faturação e fiscal de honorarios (DIAN via `FiscalDocumentProvider`; ADR-003): [PENDENTE-ASESOR].
- Residência de dados: D-J5 (`multi-pais…md:128`).

Reaproveitável em outros países da América Latina (Brasil fora do sistema, D-O1):
- Tipos de expediente, estados, `radicado`, histórico inmutable, RLS, eventos, export ZIP, idempotência, alertas por ventana.
- Qualquer país novo entra com `country_pack` e linhas em `jurisdiction_rule`, sem alteração do núcleo (multi-país §6).
- Guarda de Brasil: `country_code = 'BR'` rejeitado na criação (D-O1; antes D-J3; T-7).

Não funcional:
- Export ZIP é job assíncrono (202), com link assinado de vida curta (proposta, D-12).
- Alertas: job idempotente, sem duplicar (RN-3).
- PII em `legal_case_party` criptografada; logs sem PII (`debate-chro-detalle-es-co.md`, Ley 1581 citada no debate).

## 9. Estado real no repo (evidência)

Verificado por leitura e grep no repositório principal (`apps/`, `packages/`):
- `packages/contracts/src/operations.ts` L8 e `apps/api/src/db/schema.ts` (`obligation_area_check`, L539): enum `area` com `"LEGAL"`. Sem expediente jurídico.
- `apps/api/src/modules/operations/store.ts` L19 (`ObligationRecord`) e obrigação de exemplo `obl-002` em L436 (`area: "DIAN"`, "Informe exógena DIAN"). Fixture de desenvolvimento.
- `packages/contracts/src/security.ts` L10 e `apps/api/src/modules/operations/store.ts` L404: `radicado` como status de `SecurityIncident` (M21). Não é expediente jurídico (D-7).
- `apps/api/src/auth/roles.ts`, símbolo `Role`: 13 valores; nenhum jurídico.
- `apps/api/src/db/schema.ts`: sem tabela jurídica. Único match de `legal` é `legal_name` (`schema.ts`), campo de razão social, não é M22.
- `apps/api/db/migrations/`: sem tabela ou coluna jurídica própria. `jurisdiction_rule` (com `country_code`) existe em `0003_m1_directorio_e0.sql`, como tabela compartilhada.
- `apps/api/src/app.ts`: nenhuma rota `/v1/legal/*`.
- `apps/api/src/integrations/openbot/tools.ts`: sem ferramenta jurídica.
- `apps/web/src/locales/es-CO.ts`: sem copy de centro jurídico nem de disclaimer.
- `packages/contracts/src/`: sem esquema jurídico.

Ausência confirmada por grep de `expediente|radicad|legal_case|centro-juridico|legal_ops|legal_external|jurid|v1/legal` em `apps/` e `packages/` (únicos matches: itens acima).

## 10. Testes (T-n)

Dados de teste são fixtures rotuladas como `fixture`. Nenhum teste lê valor de país de constante.

| ID | Tipo | Critério | Depende de |
| --- | --- | --- | --- |
| T-1 | API | `judicial` sem `judicial_authorization` aprovada retorna 409 `JUDICIAL_AUTHORIZATION_REQUIRED` | G-LEGAL-COBRANZA, M10/M36 |
| T-2 | Job | Alertas 90/60/30 criados uma vez; reexecução do job não duplica (unique em `legal_deadline_alert`) | M22-1 |
| T-3 | Contrato | Honorario acima de `cobranza.honorario.percent_cap` (fixture de regra) retorna 422 `FEE_OVER_CAP`; valor lido da regra | Q-3 |
| T-4 | Export | Cada documento do ZIP contém o disclaimer (`dashboard…md:130`) | M16, Q-6 |
| T-5 | Tenant | Admin da copropiedad A não lê expediente da B; L1 sem contrato ativo não lê copropiedad | G-TENANT |
| T-6 | Copy | Nenhum texto de es-CO do centro jurídico contém "garantizada" ou "recuperación garantizada" | G-LEGAL-MKT |
| T-7 | Guarda | `country_code = 'BR'` é rejeitado na criação de `legal_case` | D-O1 (antes D-J3) |
| T-8 | Franjas | Contato de cobrança fora de `cobranza.contact.window` é recusado | G-LEGAL-COMMS-HORARIO (R50) |
| T-9 | Auditoria | UPDATE e DELETE em `legal_case_event` são recusados | M34 |
| T-10 | Idempotência | Dois `POST …/charges` com mesma `Idempotency-Key` geram um único cargo | G-PAY |
| T-11 | Escalada | Comparendo M25 não pago cria expediente `convivencia_escalada` com vínculo | M25, G-LEGAL-OPS |

T-8 e T-3 só executam com dado de regra validado pelo asesor; até lá, a regra fica em `pendente-asesor` e o teste fica marcado como bloqueado.

## 11. Debate de equipe (simulação, não decisão do CEO)

Uma linha por papel. "Sem impacto" só quando o papel não tem efeito em M22.

| Papel | Posição | Impacto em M22 | Condição / referência |
| --- | --- | --- | --- |
| CEO | Decide modo de proveedor, política de judicial e épica | Alto | D-1, D-3, D-4, D-6, D-12. Debate não é decisão. |
| CTO | Tabelas com `country_code` e RLS; outbox para alertas; épica E6 ext. | Alto | ADR-001, ADR-020; G-TENANT. Conflito de épica (D-1). |
| SD | `legal_case` é agregado próprio; M8 guarda cartera; vínculo por ID; sem FK para regra de negócio | Alto | Sem `if (country)` no código (multi-país §8). |
| SA | RLS por `coproperty_id` com contrato ativo; export com link assinado de vida curta | Alto | D-12; T-5. |
| DP | PII criptografada em partes; DPA para abogado externo; retenção sem fonte | Alto | G-LEGAL-MSA; Q-9 (retenção). |
| CPO | M22 é P2; demo de cobrança vai com M8 ("cartera primero"); copy sem sobrepromesa | Médio | `debate-cpo.md:26`; T-6. |
| CFO | Honorarios com tope por regra; moeda do `country_pack`; faturação por provedor habilitado | Alto | D-9; Q-3, Q-11; G-LEGAL-COBRANZA. |
| COO | Operação de cobrança por agente com escalada humana (ADR-019); sem bloqueio de visitante por mora sem ADR Legal | Alto | `debate-coo.md:61`; G-AGENT-OPS. |
| CMO | Copy de gestão ("Gestión de cartera y expedientes"); sem "recuperación garantizada"; G-LEGAL-MKT | Médio | `dashboard…md:23`; T-6. |
| CHRO | Tipo `laboral_colaborador` não duplica expediente RH (M11/DPT-05); copropietario sem expediente laboral individual | Médio | `debate-chro.md:62`; seção 3. |
| CCO | Modo A é receita da administradora (L1); vitrine de abogado (M27) não entra no onboarding base | Médio | `debate-cco.md:61`; plantilla R35. |
| CCS | Modos A/B/C no onboarding; expedientes migram com acta no traspaso M31 | Médio | `dashboard…md:164`; M31. |
| CSO | Export ZIP inclui bitácoras M21: controle de acesso e auditoria; termo `radicado` colide com incidente | Médio | D-7; T-5. |
| Legal | Requer asesor externo CO; nenhum parecer neste documento; perguntas Q-1 a Q-11 | Alto | `debate-legal.md:5`; `brief-revision-asesor-legal-co.md`; G-LEGAL-OPS, G-LEGAL-COBRANZA. |
| Crítico | Ver objeções C-1 a C-5 abaixo | Alto | `debate-critic.md`. |

Decisões (D-n):

| ID | Decisão | Dono | Estado |
| --- | --- | --- | --- |
| D-1 | Épica do M22: `E6 ext.` (`catalogo-modulos.md:43,126`) ou `E5 ext.` (spec anterior). | CEO | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): épica E6 ext., conforme o catálogo principal: o catálogo é a fonte canônica |
| D-2 | ID M22: `catalogo-modulos.md:43` (gestión jurídica) vence; pasarela (`:247`, INT-PAY) → INT-* (Pasarela); "Bitácora operativa" (`debate-cso.md:15`) → M21 (D-O3(4)). | D-O3(4) | `resolvido` |
| D-3 | Rotas do centro jurídico: `/centro-juridico` (catálogo) × `/director/centro-juridico` e `/admin/centro-juridico` (produto). | CTO + CPO | `pendente CEO` |
| D-4 | Estado de G-LEGAL-COBRANZA e de G-LEGAL-MKT entre as tabelas de `critico-consolidado.md`: `abierto` (D-O3(2), sem dossiê datado; regra mais restritiva). | D-O3(2) | `resolvido` |
| D-5 | Modo de proveedor A/B/C e política de cobro judicial com acta. `[INFERÊNCIA]` (sem fonte citada). | CEO + CCO | `pendente CEO` |
| D-6 | Roles `legal_ops_l1`, `legal_external` e `consejo` ausentes de `roles.ts`. Defeito de código (D-O4): item de gate, sem edição de código. | CTO + CEO | `pendente CEO` |
| D-7 | Export ZIP inclui bitácoras M21 (controle de acesso); termo `radicado` colide com incidente de M21. | CSO | `pendente CSO` |
| D-8 | Ventanas 90/60/30 são de produto, não plazos legais; texto "Verificar con asesor jurídico" (RN-4). | Asesor CO (via Legal) | `pendente asesor` |
| D-9 | Honorarios com tope: base, moeda do `country_pack` e faturação por provedor. | CFO | `pendente CFO` |
| D-10 | Exclusões da §14 (asesoría automatizada, embargo simulado, scoring externo, "Cumple Ley 675", presentación en juzgados) como exclusões permanentes do sistema. | CEO + Legal | `pendente CEO` |
| D-11 | Retenção e custódia de expedientes judiciais e de convivência (Q-9). | Asesor CO + DP | `pendente asesor` |
| D-12 | Export com link assinado de vida curta; `platform_operator` sem acesso a conteúdo (proposta; `[INFERÊNCIA]`). | CEO + SA | `pendente CEO` |
| D-13 | Certificação de administradora ou de abogado fora do sistema (M28 não certifica; `debate-legal.md:213`). | CEO | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): certificação de administradora ou advogado fica fora do sistema: fora de escopo, sem fonte de demanda |
| D-14 | Cobro automático em conta sem mandato expreso do residente fora do sistema. | CEO + Legal | `pendente CEO` |

Objeções do Crítico:
- C-1: judicial sem acta vira ação sem autorização. Bloquear no servidor (T-1), não só na UI.
- C-2: "recuperación garantizada" e "Cumple Ley 675" induzem promessa sem base. Proibidos em copy (T-6; seção 14).
- C-3: alertas 90/60/30 tratados como plazo legal geram falsa segurança. Texto "Verificar con asesor jurídico" (RN-4).
- C-4: contato de cobrança fora de franja gera sanção. Sem código até dictamen (R50).
- C-5: IA ou agente que redige ou responde sobre plazo legal alucina. Sem resposta jurídica automatizada (`debate-critic.md:214`).

### Conflitos de fonte (registrados, não resolvidos)

- ID `M22` repetido: "Gestión jurídica" (`catalogo-modulos.md:43`), "Pasarela — checkout y settlement" (`catalogo-modulos.md:247`, INT-PAY) e "Bitácora operativa" (`debate-cso.md:15`, wireframe ops M22). Ver D-2.
- Épica: `E6 ext.` (`catalogo-modulos.md:43,126`) × `E5 ext.` (spec anterior). Ver D-1.
- Rota: `/centro-juridico` (`catalogo-modulos.md:43`) × `/director/centro-juridico` e `/admin/centro-juridico` (`docs/archive/2026-12/product/modulo-dashboard-asesoria-juridica-cobranza.md:7-8`). Ver D-3.
- Gate G-LEGAL-COBRANZA: `en progreso` (`critico-consolidado.md:44`) × `abierto` (`docs/programa/gates/cluster-juridico-privacidade.md:27`, proposta). Ver D-4.
- Estados de gates divergentes entre as duas tabelas de `critico-consolidado.md` (ex.: G-LEGAL-MKT, `:27` × `:82`). Ver D-4.
- Roles: `legal_ops_l1`, `legal_external` e `consejo` não existem em `roles.ts`. Ver D-6.

## 12. Perguntas abertas

Perguntas exatas ao asesor externo. Dono de todas: `Asesor legal CO (via Legal)`. Prazo: antes do item de backlog indicado.

| ID | Pergunta exata | Prazo |
| --- | --- | --- |
| Q-1 | ¿Qué tipos de expediente en propiedad horizontal tienen un plazo legal o procesal, y cuáles son solo de gestión interna? | Antes de M22-2 |
| Q-2 | ¿Qué plazos legales (audiencia, respuesta a demanda, renovación de contrato) deben generar alerta, con qué base normativa y con qué antelación? Las ventanas 90/60/30 son de producto. | Antes de M22-3 |
| Q-3 | ¿Puede la administradora cobrar honorarios de cobranza como porcentaje del capital recuperado? ¿Cuál es el tope admisible y su base normativa? | Antes de M22-4 |
| Q-4 | ¿La Ley 2300 de 2023 aplica a cuotas de administración y expensas (art. 1)? ¿Cómo se interpreta el art. 3: franjas y un contacto por día? | Antes de cualquier código de cobranza (G-LEGAL-COMMS-HORARIO) |
| Q-5 | ¿Qué órgano debe autorizar el paso a cobro judicial (consejo, asamblea o acta)? ¿Qué acta es suficiente? | Antes de M22-6 |
| Q-6 | ¿Puede el ZIP llamarse "paquete probatorio"? ¿Cuál es el disclaimer exacto que debe acompañar cada documento? | Antes de M22-5 |
| Q-7 | ¿Puede un abogado externo invitado ver expedientes del conjunto? ¿Qué cláusula de encargado de tratamiento se exige (G-LEGAL-MSA)? | Antes de M22-4 |
| Q-8 | ¿El contrato L1→L2 de servicios requiere cláusulas específicas además de la plantilla R35? | Antes de M22-4 |
| Q-9 | ¿Cuál es el plazo de retención y custodia de expedientes judiciales y de convivencia? | Antes de M22-1 |
| Q-10 | ¿Qué soporte documental exige la ley para escalar un comparendo a expediente? | Antes de M22-2 (G-LEGAL-OPS) |
| Q-11 | ¿Qué tratamiento tributario y de facturación aplica a los honorarios de cobranza y servicios jurídicos (fiscal, retenciones)? Dueños complementarios: CFO y revisor fiscal. | Antes de M22-4 |

## 13. Riscos (máx 5)

1. Responsabilidade profissional: disclaimer não substitui revisão de abogado (C-3, Q-6).
2. Copy sem aprovação legal (G-LEGAL-COBRANZA, G-LEGAL-OPS, G-LEGAL-MKT).
3. Sem RLS implementada (G-TENANT); expediente sensível exposto entre copropiedades.
4. Dependência de M16 (adjuntos e export) e de M10/M36 (acta de judicial).
5. Ley 2300: texto citado no produto, não traduzido em regra de código sem dictamen (R50).

## 14. Fora de escopo do sistema

- Asesoría jurídica automatizada e redação automática de demandas sem revisão humana (D-10).
- Embargo ou notificação judicial simulada no app; sustituto de notificaciones judiciales fora do canal oficial (D-10).
- Cobro automático em conta sem mandato expreso do residente (D-14).
- Scoring crediticio externo sem DPA (D-10).
- "Cumple Ley 675" em expedientes e copy (C-2; D-10).
- Presentación en juzgados (D-10).
- Certificação de administradora ou de abogado (M28 não certifica, `debate-legal.md:213`; D-13).

## 15. Backlog (IDs `M22-<n>`)

| ID | Item | Épica | Depende de |
| --- | --- | --- | --- |
| M22-1 | `legal_case`, `legal_case_party`, `legal_case_event`, `legal_deadline`, `legal_deadline_alert` com `country_code` e RLS | E6 ext. (D-1) | G-TENANT |
| M22-2 | Tipos de expediente e plantillas aprovadas (Q-1, Q-10) | E6 ext. | G-LEGAL-OPS |
| M22-3 | Alertas de plazo 90/60/30 (RN-3, T-2) | E6 ext. | M22-1, Q-2 |
| M22-4 | `legal_service_contract` com modos A/B/C e honorarios com tope (T-3, T-10) | E6 ext. | G-LEGAL-COBRANZA, G-LEGAL-MSA, M8, Q-3, Q-8 |
| M22-5 | Export ZIP probatorio com disclaimer (T-4) | E6 ext. | M16, Q-6 |
| M22-6 | Autorização judicial com acta (T-1) | E6 ext. | M10, M36, G-LEGAL-COBRANZA, Q-5 |
| M22-7 | Centro jurídico DB-A/DB-B com pestañas Asesoría e Cobranza | E6 ext. | M14, M22-4, M8 |
| M22-8 | Escalada PQRS M5 e comparendo M25 a expediente (T-11) | E6 ext. | M5, M25, G-LEGAL-OPS |

## Fusão SD3..5 (2026-12-12)

Resíduo de produto fundido de `docs/product/` (original arquivado em `docs/archive/2026-12/product/`); itens abaixo entram no backlog/aceite desta spec nas seções indicadas:
- `modulo-cambio-contador-abogado.md`: 12,8 KB: modelo de vínculos, ownership por entidade, decisões fechadas 2026-12-08 → nova seção M22 §4 + M13 §4; ou M76 — decisão SD

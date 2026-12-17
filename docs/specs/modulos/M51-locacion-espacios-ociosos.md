---
modulo: M51
estado: planejado
completude: 8
dono: DB
prioridade: P2
---

# M51 Locación de espacios ociosos: especificación técnica

> **Estado auditado (2026-12-12):** `planejado` · 8% · P2 · dono DB — [índice único de módulos](../../modulos/README.md). Só fundação M7 reservas; provisória pendente de decisão D-R1/D-J. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

ID provisório, pendente CEO (D-R1). Não reutilizar IDs existentes: M1–M48 estão em conflito e M41 não existe ([README](README.md)).

Status de evidência: `spec-only` (nenhuma tabela, rota, contrato ou tela de locação existe; ver §9).
Status de preparação: `bloqueado` (gates G-TENANT, G-PAY, G-FISC, G-LEGAL-ESIGN e decisões D-1 a D-20 pendentes, exceto D-11, aceita, e D-3, decidida (D24, 2026-12-13)).
Jurisdição aplicável: `CO` (única implementação). Brasil fora do sistema (D-O1). Demais países não decididos (D-J1); ver §8 e [README](README.md), seção «Jurisdição (multi-país)».

Fontes:
- [Análise de receitas do condomínio](../../archive/2026-12/programa/analise-receitas-condominio.md), lacunas R2 (vagas extras) e R3 (locação de bens comuns a terceiros); proposta de módulo M51 e decisões D-R1 a D-R6.
- [Copropiedad mixta y centro comercial](../../product/modulo-copropiedad-mixta-centro-comercial.md), linha 40 (M32 anexa ingresos de arriendo de locales comunes) e linha 49 (GestiaPH não substitui contrato de locação).
- [Catálogo de módulos](../../archive/2026-12/programa/catalogo-modulos.md), M-IDs e épicas.
- [Arquitetura multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md): `country_pack`, `jurisdiction_rule` e adaptadores.
- Módulos vizinhos: M1, M7, M8, M9, M13, M16, M23, M26, M32, M34, M35, M36 e M45 (ver §9 e §11).

Fronteiras com outros módulos planejados: M49 (concessões e autoatendimento: minimercado, lavandería, vending, lockers) e M50 (infraestrutura, energía e telecom: antenas, eletropostos, solar), com specs em [M49](./M49-concesiones-autoservicio.md) e [M50](./M50-infraestructura-energia-telecom.md); M20 (medios indoor e fachadas, existente). M51 é dono do inventário de espaços arrendáveis; M49 e M50 referenciam esse inventário (D-2).

## 1. Escopo

**Entra (planejado; nada existe no código):**
- Inventário de espaços comuns arrendáveis (`leasable_spaces`) por tipo: sala de reuniões e coworking (cobrança por hora), vaga de propriedade comum (mensal), depósito e hobby box (mensal), local comum (mensal), terraço (mensal) e cuarto técnico (mensal). Lista de tipos é dado de configuração por país.
- Contrato de locação de espaço comum (`lease_agreements`) com arrendatário residente ou terceiro. O documento vive em M16 e a assinatura em M36.
- Tabela de tarifas por espaço (`space_rates`), com fonte registrada. Valores só entram com decisão D-6 aprovada.
- Cobrança periódica ao arrendatário via M8 (cargo a contraparte, D-4) e pagamento via M9.
- Registro de receita por espaço com destino de fundo (D-3) e envio a M13 e a prestação de contas (M32).
- Ocupação e receita para o conselho em leitura (M14).

**Não entra:** ver §14.

**Público:** administrador PH (inventário, contratos, tarifas), presidente e conselheiros (aprovação), tesorero de consejo (leitura de receita), contador (lançamento e conciliação), residente (reserva de sala por hora e consulta de espaços disponíveis).

## 2. Bloqueios

| ID | Gate | Estado | Efeito em M51 | Evidência |
| --- | --- | --- | --- | --- |
| G-TENANT | Multi-tenant | `en progreso` | Sem RLS por `coproperty_id` no domínio. Bloqueia toda tabela de §5 e GA. | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) L25, L109; [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |
| G-PAY | Pagos | `en progreso` (L32); `abierto` na tabela L87 | Cobrança de arriendo a contraparte não residente via Wompi. Sem contrato/KYC piloto. | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) L32, L87; [ADR-002](../../architecture/adr/ADR-002-wompi-payment-flow.md) |
| G-FISC | DIAN / NIIF | `en progreso` (L31); `abierto` (L86) | Factura ou recibo de arriendo e lançamento de receita em M13. Recibo de cobrança não é factura electrónica (G-PAY, L32). | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) L31, L86; [ADR-003](../../architecture/adr/ADR-003-dian-strategy.md) |
| G-LEGAL-ESIGN | Firma electrónica M36 | `abierto` | Contrato só fica `active` com firma completa. | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) L50; [ADR-005](../../architecture/adr/ADR-005-firma-electronica-esign.md) |
| G-LEGAL-ASM | Asambleas | `en progreso` (L29); `abierto` (L84) | Se a locação de bem comum exigir aprovação em asamblea (Q-6). | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) L29, L84 |
| G-LEGAL-COBRANZA | Cobrança | `en progreso` | Mora de arrendatário e acordo de pagamento. Mesmo texto aprovado de M8. | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) L44 |
| G-FIN-RECON | Conciliação | `doc cumplido` | Receita de locação conciliada com banco (M35). Doc cumprido, sem código. | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) L45 |
| G-COMPLIANCE-AUDIT | Auditoria e retenção | `en progreso` | Trilha de auditoria e retenção de dados de contraparte (Ley 1581). | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) L79 |
| G-MARKETPLACE | Marketplace B2B2C | `abierto` | Só se D-8 aprovar listagem de espaços a terceiros fora da copropiedad. | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) L93 |

Liberação: nenhuma linha de código de locação antes de G-TENANT. Desenvolvimento com dados sintéticos pode começar após D-1 e D-2 (D-11 já `aceita`).

## 3. Atores e permissões e matriz de partes

Matriz planejada. Papéis de referência em `apps/api/src/auth/roles.ts` (ver §9). Nenhuma regra de locação implementada.

| Ação | admin_ph | presidente_consejo / consejero | tesorero_consejo | secretario_consejo | accountant | residente | porteria / staff | Estado |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Listar espaços disponíveis | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ (só `available`) | ✖ | planejado |
| Criar ou editar espaço | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | planejado |
| Definir tarifa (`space_rates`) | ✔ (proposta) | ✔ (aprova, D-6) | ✖ | ✖ | ✖ | ✖ | ✖ | planejado (D-6) |
| Criar contrato de locação | ✔ (rascunho) | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | planejado |
| Aprovar contrato de locação | ✖ | ✔ (consejo, Q-6) | ✖ | ✖ | ✖ | ✖ | ✖ | planejado (Q-6) |
| Ativar contrato (após firma M36) | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | planejado |
| Gerar cargo mensal (M8) | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | planejado |
| Ver receita por espaço | ✔ | ✔ | ✔ | ✖ | ✔ | ✖ | ✖ | planejado |
| Reservar sala por hora | ✖ | ✖ | ✖ | ✖ | ✖ | ✔ (M7, D-6) | ✖ | planejado |
| Locar a terceiro não residente | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | bloqueado (D-7) |

Regra de papel: contrato de locação e alteração de tarifa exigem aprovação do consejo. Quem aprova (consejo, asamblea ou ambos) é Q-6. Papéis `tesorero_consejo` e `accountant` não criam contrato. Terceiro arrendatário não tem login (D-10).

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente arrendatário | espaço ocioso útil a preço justo | contrato, tarifa com fonte, uso no prazo | cuidar do espaço; pagar cargo via M8/M9 do condomínio (D20) | próprio contrato | arrendar/renovar | aluguel ao conjunto (Fondo de inversión y mejoras) | SAC/PQRS |
| Terceiro arrendatário | local/vaga/depósito no conjunto | contrato assinado M36, documento M16 | acesso só ao espaço contratado | próprio contrato | arrendar | aluguel ao conjunto fora da cota de residente | via contrato/SAC |
| Admin_ph | inventário e cobrança sem retrabalho | inventário, tarifas, cargo periódico M8 | tarifa só com decisão D-6 aprovada | espaços e contratos | aprovar locação | — | via consejo |
| Consejo | receita extra e uso do bem comum aprovados | aprovar tarifas e locação relevante | destino da receita em acta | relatório agregado | aprovar tarifa | — | apontar uso indevido |
| Administradora | padrão de locação da carteira | agregado | capacitar cobrança | agregado | política com consejo | assinatura (M60) | via SAC/contrato |
| Plataforma (GestiaPH) | locação sobre fundação M7 sem duplicar reserva | — | sem pagamento de terceiro no app além do cargo do condomínio (D20) | métricas de ocupação | — | custo da operação | — |

## 4. Histórias e regras de negócio

### Histórias

| ID | História | Fonte e estado |
| --- | --- | --- |
| US-1 | Como admin PH, quero cadastrar espaços comuns arrendáveis com tipo, área e disponibilidade, para saber o que pode ser locado. | [Análise R2/R3](../../archive/2026-12/programa/analise-receitas-condominio.md) L16–17; planejado |
| US-2 | Como admin PH, quero propor um contrato de locação com tarifa e período, para que o consejo aprove antes de cobrar. | Análise R3 (contrato sem módulo); planejado |
| US-3 | Como presidente de consejo, quero aprovar ou rejeitar a locação, para cumprir a autoridade do órgão. | Regra de aprovação sem fonte: `[INFERÊNCIA]`; Q-6; planejado |
| US-4 | Como admin PH, quero gerar a cobrança mensal do arrendatário, para que a receita apareça na cartera. | Análise R3 (cobrança recorrente); M8 (`billing_charges`); planejado |
| US-5 | Como residente, quero reservar uma sala por hora, para usar o coworking. | Análise R2; M7; planejado (D-6) |
| US-6 | Como tesorero de consejo, quero ver a receita por espaço e seu destino, para acompanhar os fundos. | [Análise](../../archive/2026-12/programa/analise-receitas-condominio.md) D-R2; M45; planejado (D-3) |
| US-7 | Como contador, quero lançar a receita de locação com a regra aprovada, para a contabilidade estar correta. | M13 (`ledger` e exógena); planejado (G-FISC) |

### Regras de negócio

| ID | Regra | Fonte | Estado |
| --- | --- | --- | --- |
| M51-R001 (RN-1) | Só espaço de propriedade comum pode ser arrendado por M51. Vaga ligada a unidad privada (`unit_type = parqueadero` em M1) fica fora. A classificação vem de `jurisdiction_rule` (`leasable.ownership_basis`), não de constante. | [M1-directorio.md](./M1-directorio.md) (tabela `unit`); Q-5 | [PENDENTE-ASESOR] (Q-5) |
| M51-R002 (RN-2) | Não pode haver dois contratos `pending_signature` ou `active` sobrepostos para o mesmo espaço no mesmo período. Garantido pelo banco (EXCLUDE). | Engenharia (D-11) | aceita (engenharia) |
| M51-R003 (RN-3) | Contrato só passa a `approved` com aprovação do consejo na forma que Q-6 definir. Admin não aprova o próprio contrato. | [Copropiedad mixta](../../product/modulo-copropiedad-mixta-centro-comercial.md) L49; Q-6 | [PENDENTE-ASESOR] (Q-6) |
| M51-R004 (RN-4) | Contrato só passa a `active` depois de firma completa em M36 (`document.signing.completed`). Nunca por edição manual. | [M16](./M16-documentos-contratos.md) RN-7; [ADR-005](../../architecture/adr/ADR-005-firma-electronica-esign.md) | aceita (padrão de M16) |
| M51-R005 (RN-5) | Tarifa só existe com fonte registrada (`source_ref`) e aprovação do consejo (D-6). Sem valor padrão no código. | D-6; análise D-R4 | pendente CEO + CFO (D-6) |
| M51-R006 (RN-6) | Cargo mensal é único por `(lease_id, period)`. Geração repetida devolve o mesmo cargo. `period` é o primeiro dia do mês no fuso `America/Bogota`. | [M8-cartera.md](./M8-cartera.md) L69 (`billing_charges`, unicidade `(coproperty_id, unit_id, period, concept)` de M8); unicidade própria de M51 | aceita (engenharia) |
| M51-R007 (RN-7) | Locação por percentual de faturamento bruto só cobra com relatório auditável do arrendatário. Percentual 5%–15%: hipótese do pedido, não validada para Colômbia. | Pedido do usuário; análise linha 40 | [PENDENTE-ASESOR] (Q-8; D-5) |
| M51-R008 (RN-8) | Receita de locação tem destino de fundo explícito (D-3): por padrão 100% do líquido ao Fondo de inversión y mejoras (FINV), separado de imprevistos; split só com ata de assembleia; não reduz a cuota direto (só via presupuesto aprovado). Sem destino, o lançamento é rejeitado. | D24 (2026-12-13); Análise D-R2; M45 | decidida D24 (D-3) |
| M51-R009 (RN-9) | Valores monetários em `amount_minor bigint` na moeda do `country_pack` (CO: COP). Sem `float`. | [M8](./M8-cartera.md) RN-9 usa `amount_minor` desde #294; M23 usa `value_ref_minor` (a mapear) | pendente CTO (D-12) |
| M51-R010 (RN-10) | Arrendatário não residente só recebe contrato com autorização expressa (D-7). Sem autorização, a API bloqueia. | Análise R3; D-7 | pendente asesor + CEO (D-7) |
| M51-R011 (RN-11) | Reajuste, rescisão antecipada e multas de contrato ficam sem regra até a resposta do asesor. Não há cálculo padrão. | Análise D-R2 (Q-2, Q-4) | [PENDENTE-ASESOR] (Q-2, Q-4) |
| M51-R012 (RN-12) | Reserva por hora usa a agenda de M7 (sem solapamento). M51 guarda tarifa e política de cancelamento; cobrança de no-show depende de D-6. | [M7](./M7-reservas.md) RN-2, RN-12, RN-13 | pendente CEO + CFO (D-6) |

## 5. Modelo de dados

Nenhuma tabela de locação existe. `apps/api/src/db/schema.ts` tem `managementCompanies`, `coproperties`, `memberships` e `unit` (`unitType`, CHECK `unit_type_check`); nenhuma é de locação. As tabelas abaixo são **planejadas**.

Chave de tenant: `coproperty_id uuid not null` em todas as tabelas, com RLS por `current_setting('app.coproperty_id')` ([ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md)). `country_code char(2)` (ISO 3166-1 alpha-2; `CO` na primeira implementação) em toda entidade com valor monetário ou regra de jurisdição. O código proposto não contém constante de país.

Extensão necessária do `btree_gist` para o EXCLUDE de período (D-11).

### 5.1 `leasable_spaces`

| Coluna | Tipo | Nulo | PII | Nota |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | Tenant, RLS |
| country_code | char(2) | não | não | `CO` |
| space_code | text | não | não | Único por `(coproperty_id, space_code)` |
| space_kind | text (enum por país) | não | não | `meeting_room`, `parking_slot`, `storage_unit`, `local`, `rooftop`, `technical_room`; lista por `country_pack` |
| ownership_basis | text | não | não | Validado contra `jurisdiction_rule` `leasable.ownership_basis` (RN-1, Q-5) |
| billing_mode | text | não | não | `hourly` ou `monthly` |
| area_m2 | numeric(10,2) | sim | não | |
| capacity | int | sim | não | `> 0`; sala por hora |
| asset_id | uuid | sim | indireto | FK opcional a `assets` de M23 |
| status | text | não | não | `available`, `reserved_internal`, `leased`, `blocked`, `retired` |
| created_at / updated_at | timestamptz | não | não | |

Índices: `(coproperty_id, status)`; `unique (coproperty_id, space_code)`.

### 5.2 `space_rates`

| Coluna | Tipo | Nulo | PII | Nota |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | Tenant |
| country_code | char(2) | não | não | |
| space_id | uuid | não | não | FK `leasable_spaces` |
| rate_kind | text | não | não | `hourly_minor`, `monthly_minor`, `deposit_minor`, `no_show_minor` (D-6) |
| amount_minor | bigint | não | não | `> 0` |
| valid_from | date | não | não | |
| source_ref | text | não | não | Obrigatório (RN-5) |
| approved_by_user_id | uuid | não | indireto | Consejo |

Unicidade: `(space_id, rate_kind, valid_from)`.

### 5.3 `lease_counterparties`

| Coluna | Tipo | Nulo | PII | Nota |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | Tenant |
| country_code | char(2) | não | não | |
| kind | text | não | não | `resident`, `third_party` |
| legal_name | text | não | **sim** | Nome ou razão social |
| document_type | text | não | **sim** | Tipo de documento por `country_pack` (CO: `CC`, `NIT`, `CE`, `PA`) |
| document_number_enc | bytea | não | **sim** | Cifrado na aplicação; nunca em log |
| document_hmac | text | não | **sim** | HMAC para unicidade e busca sem texto aberto |
| email | text | sim | **sim** | |
| phone | text | sim | **sim** | |
| unit_id | uuid | sim | indireto | Preenchido se `kind = resident` (M1) |
| status | text | não | não | `active`, `inactive` |

Unicidade: `(coproperty_id, document_type, document_hmac)`. Retenção: Q-9.

### 5.4 `lease_agreements`

| Coluna | Tipo | Nulo | PII | Nota |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | Tenant |
| country_code | char(2) | não | não | |
| space_id | uuid | não | não | FK `leasable_spaces` |
| counterparty_id | uuid | não | indireto | FK `lease_counterparties` |
| lease_kind | text | não | não | `monthly_fixed`, `revenue_share` (D-5), `hourly_block` |
| starts_on | date | não | não | |
| ends_on | date | sim | não | Nulo = sem prazo fixo (Q-4) |
| base_amount_minor | bigint | sim | não | Obrigatório se `monthly_fixed` (RN-5) |
| revenue_share_bp | int | sim | não | `0 ≤ x ≤ 10000`; só com D-5 e Q-8 |
| status | text | não | não | `draft`, `pending_approval`, `approved`, `pending_signature`, `active`, `terminated`, `expired` |
| document_id | uuid | sim | não | FK M16 |
| approved_at / signed_at | timestamptz | sim | não | |
| created_by_user_id | uuid | não | indireto | |
| created_at | timestamptz | não | não | |

Restrições:
- `CHECK (ends_on IS NULL OR ends_on > starts_on)`.
- `EXCLUDE USING gist (coproperty_id WITH =, space_id WITH =, daterange(starts_on, COALESCE(ends_on, 'infinity'::date), '[)') WITH &&) WHERE (status IN ('pending_signature', 'active'))` (RN-2, D-11).
- Índice `(coproperty_id, status)`; `(space_id, status)`.

### 5.5 `lease_periods`

| Coluna | Tipo | Nulo | PII | Nota |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | Tenant |
| country_code | char(2) | não | não | |
| lease_id | uuid | não | não | FK `lease_agreements` |
| period | date | não | não | Primeiro dia do mês (RN-6) |
| amount_minor | bigint | não | não | Copiado da tarifa vigente |
| charge_id | uuid | sim | não | FK `billing_charges` de M8 |
| status | text | não | não | `pending`, `charged`, `void` |

Unicidade: `(lease_id, period)`.

### 5.6 `lease_revenue_entries`

| Coluna | Tipo | Nulo | PII | Nota |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | Tenant |
| country_code | char(2) | não | não | |
| lease_id | uuid | não | não | FK |
| period | date | não | não | |
| gross_minor | bigint | não | não | `≥ 0` |
| destination | text | não | não | Enum por D-3; padrão `inversion` (FINV, D24, 2026-12-13); outro destino/split só com ata de assembleia (RN-8) |
| ledger_ref | text | sim | não | Referência a M13 |
| created_at | timestamptz | não | não | Append-only |

Unicidade: `(lease_id, period)`.

Modelo de dados não cobra nada diretamente. Cobrança passa por M8, pagamento por M9 e lançamento por M13 (adaptadores de [arquitetura multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md)).

## 6. API e contratos

Estado real: nenhuma rota de locação existe em `apps/api/src/app.ts`. Todo o conteúdo abaixo é **planejado**.

Formato de erro proposto: `{ error: { code, message_es_co } }`, como em [M8](./M8-cartera.md). Diverge do formato atual `{ error, message }` (ver §11).

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/leasable-spaces` | admin_ph, consejo, tesorero_consejo, accountant, residente (só `available`) | `status?`, `billing_mode?` | 200 lista paginada | 403 |
| POST | `/v1/leasable-spaces` | admin_ph | `space_code`, `space_kind`, `ownership_basis`, `billing_mode`, `area_m2?`, `capacity?` | 201 espaço | 400 `invalid_payload`; 409 `space_code_duplicated`; 422 `ownership_not_leasable` (RN-1); 403 |
| PATCH | `/v1/leasable-spaces/:id` | admin_ph | campos editáveis, `status` | 200 espaço | 409 `invalid_transition`; 409 `has_active_lease`; 403 |
| POST | `/v1/space-rates` | admin_ph (proposta); aprovação do consejo | `space_id`, `rate_kind`, `amount_minor`, `valid_from`, `source_ref` | 201 tarifa | 422 `source_ref_missing` (RN-5); 403 |
| GET | `/v1/lease-agreements` | admin_ph, presidente_consejo, consejero, tesorero_consejo, accountant | `status?`, `space_id?` | 200 lista | 403 |
| POST | `/v1/lease-agreements` | admin_ph (**Idempotency-Key**) | `space_id`, `counterparty_id`, `lease_kind`, `starts_on`, `ends_on?`, `base_amount_minor?`, `revenue_share_bp?` | 201 contrato `draft` | 400 `invalid_payload`; 409 `overlap` (RN-2); 409 `idempotency_conflict`; 422 `unauthorized_third_party` (RN-10) |
| POST | `/v1/lease-agreements/:id/approval` | presidente_consejo, consejero (Q-6) | `decision`, `acta_ref` | 200 contrato | 403 `forbidden_role`; 409 `invalid_transition` |
| POST | `/v1/lease-agreements/:id/activate` | admin_ph | — | 200 contrato `active` | 409 `signature_pending` (RN-4); 409 `invalid_transition` |
| POST | `/v1/lease-agreements/:id/periods/generate` | admin_ph (**Idempotency-Key**) | `period` (primeiro dia do mês) | 201 `lease_period` com `charge_id` | 409 `period_exists` (RN-6); 409 `idempotency_conflict`; 422 `lease_not_active` |
| POST | `/v1/lease-agreements/:id/revenue` | admin_ph, accountant (**Idempotency-Key**) | `period`, `gross_minor`, `destination` | 201 `lease_revenue_entry` | 422 `destination_missing` (RN-8); 422 `report_missing` (RN-7); 409 `idempotency_conflict` |
| GET | `/v1/leasable-spaces/:id/availability` | residente, admin_ph | `from`, `to` (datas em `America/Bogota`) | 200 blocos livres (lê M7) | 403 |

Idempotency-Key: obrigatória nas escritas que criam obrigação financeira (contrato, cargo, receita). Trocar o corpo com a mesma chave devolve 409 `idempotency_conflict`, como em [M8](./M8-cartera.md) §6.

## 7. Integrações e eventos

Hoje não há evento de locação no código. Planejado após commit, via outbox ([ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md)).

| Evento | Produtor | Consumidores | Payload mínimo | Estado |
| --- | --- | --- | --- | --- |
| `leasable_space.status_changed.v1` | M51 | M7 (agenda), M14 | `event_id`, `coproperty_id`, `country_code`, `space_id`, `from_status`, `to_status`, `occurred_at` | planejado |
| `lease_agreement.activated.v1` | M51 | M8, M6, M34 | `event_id`, `coproperty_id`, `lease_id`, `space_id`, `starts_on`, `occurred_at` | planejado |
| `lease_agreement.terminated.v1` | M51 | M8, M6, M34 | `event_id`, `coproperty_id`, `lease_id`, `ends_on`, `occurred_at` | planejado |
| `lease_period.charge_requested.v1` | M51 | M8 (cria `billing_charges`), M9 | `event_id`, `coproperty_id`, `lease_id`, `period`, `amount_minor` | planejado (D-4) |
| `lease_revenue.posted.v1` | M51 | M13, M35, M32, M14 | `event_id`, `coproperty_id`, `lease_id`, `period`, `gross_minor`, `destination` | planejado (D-3, G-FISC) |

Consumidores escrevem só nas próprias tabelas e em `processed_event`; deduplicação por `event_id` ([ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md)).

Integrações:
- M16: documento do contrato, versões e `sha256`.
- M36: firma; `document.signing.completed` ativa o contrato (RN-4).
- M8: `billing_charges` com `counterparty_id` (D-4); hoje a tabela só tem `unit_id` (`M8-cartera.md` L69).
- M9: pagamento do arrendatário via Wompi (adaptador `PaymentProvider`; ver [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md)).
- M7: agenda de salas por hora (RN-12).
- M13: lançamento da receita e factura (adaptador `FiscalDocumentProvider`, que não escreve dinheiro).
- M26: seguro de responsabilidade civil e de bem comum, quando exigido pelo contrato ([M26-seguros.md](./M26-seguros.md)).
- M34: auditoria de cada criação, aprovação, ativação e rescisão.

## 8. Requisitos não funcionais

- **Tenant:** `coproperty_id` obrigatório e vindo do header validado, nunca do body (DP, [M7](./M7-reservas.md) RN-1).
- **Concorrência:** sobreposição garantida pelo banco (EXCLUDE, RN-2). Teste de dois POST simultâneos (T-3).
- **Valores:** `amount_minor bigint` na moeda do `country_pack`; sem float; soma exata (RN-9).
- **Datas e fuso:** `starts_on`, `ends_on` e `period` são `date`. Geração de cargos e cálculo de mês usam `America/Bogota` (dado de `country_pack`, não constante).
- **Locale:** textos ao usuário em es-CO, como dado do `country_pack`.
- **Privacidade:** dados de contraparte (nome, documento, e-mail, telefone) são PII; documento cifrado; leitura restrita por papel; sem log de valor de documento.
- **Auditoria:** toda criação, aprovação, ativação, cobrança e receita grava ator, ação, data e motivo (M34).
- **Desempenho:** listas paginadas. Nenhum SLA numérico de latência existe; KPIs ficam em G-OPS.

## Jurisdição (multi-país)

Jurisdição aplicável: `CO`, única implementação. Brasil fora do sistema (D-O1). Outros países exigem ADR própria e revisão de gates legais por país (D-J1; [README](README.md), seção «Jurisdição (multi-país)»).

**Específico da Colômbia, não reutilizável sem adaptação:**
- Ley 675 de 2001 (propiedad horizontal): uso de bien común, destino da receita (decidido no desenho por D24, 2026-12-13: FINV) e aprovação. Artigos e validade: `[PENDENTE-ASESOR]` (Q-1, Q-4, Q-6).
- Ley 1581 de 2012 (Habeas Data): dados de contraparte e retenção (Q-9).
- DIAN e factura electrónica: fora deste módulo, em M13 (ADR-003). Tributos sobre arriendo: `[PENDENTE-ASESOR]` (Q-7).
- COP como moeda; `NIT` e `CC` como tipos de documento; `America/Bogota`; locale es-CO.
- Wompi em COP (PSE, CARD) como adaptador de CO.
- Regras de vaga comum e privada (RN-1), tipos de espaço e reajuste (RN-11): dados de `jurisdiction_rule`, não código.

**Reutilizável em outro país sem mudança de código:**
- Modelo com `country_code`, `coproperty_id`, RLS, estados de contrato, EXCLUDE de período, `lease_periods` e `lease_revenue_entries`.
- Idempotência por `Idempotency-Key`, outbox e matriz de papéis.

**Por país novo:** tipos de espaço e propriedade (`leasable.ownership_basis`), tributos, documento de identidade, autoridade de proteção de dados, moeda, fuso, locale, aprovação de bem comum e residência de dados (`[PENDENTE-ASESOR]` por país). Nenhum `if (country === 'CO')` no código.

## 9. Estado real no repo (evidência)

Verificação por busca em `apps/api/src`, `apps/api/db/migrations`, `packages/contracts/src` e `apps/web/src` com os termos `vendors|rental|lease|parqueadero|parking|coworking|locacion|locat`, e `unit_type` em `apps/api/src/db/schema.ts`.

- Ocorrências de `parqueadero` no código: `unit_type` (`apps/api/src/db/schema.ts`, `apps/api/db/migrations/0003_m1_directorio_e0.sql`), validação em `apps/api/src/modules/directorio/onboarding.ts`, telas em `apps/web/src/features/directorio/` e a fixture de evento «Intento ingreso sin autorización parqueadero» em `apps/api/src/modules/operations/store.ts`. Nenhuma é modelo de vaga locável.
- `apps/api/db/migrations/0000_better_auth_core.sql` e `0001_tenant_rls.sql`: sem tabela de espaço, contrato ou cobrança de locação.
- `apps/api/src/db/schema.ts`: `managementCompanies`, `coproperties`, `memberships` e `unit` (`unitType`). Nenhuma tabela de espaço locável ou de locação.
- `packages/contracts/src`: sem esquema de espaço nem de locação.
- `apps/web/src`: sem tela de espaço, locação ou coworking.
- Papéis: símbolo `Role` em `apps/api/src/auth/roles.ts` (13 papéis; os citados aqui são o subconjunto `admin_ph`, `accountant`, `presidente_consejo`, `consejero`, `tesorero_consejo`, `secretario_consejo`, `porteria`, `staff`, `residente`, `copropietario`). `COUNCIL_SHELL_ROLES` em `apps/api/src/auth/roles.ts` L42.
- Unidades: `unit` com `unit_type` (apartamento, local, parqueadero, deposito) existe em `apps/api/db/migrations/0003_m1_directorio_e0.sql` e em `apps/api/src/db/schema.ts`; ver também [M1-directorio.md](./M1-directorio.md). Nenhum espaço locável está vinculado a `unit`.
- Cobrança: `billing_charges` existe só como proposta em [M8-cartera.md](./M8-cartera.md) L69, com `unit_id`. Não há `counterparty_id`.
- Reservas: `[PENDENTE] (motivo: comportamento de M7 não conferido no código nesta verificação; ver [M7-reservas.md](./M7-reservas.md) T-8)`.

## 10. Testes

Todos os T-n são planejados. Cada um deve falhar com um defeito plausível.

| ID | Mapeia | Cenário | Defeito que pega |
| --- | --- | --- | --- |
| T-1 | RN-1 | Criar espaço com `ownership_basis` de unidad privada | Locar vaga de unidad alheia |
| T-2 | RN-2 | Dois contratos `active` sobrepostos no mesmo espaço | Dupla locação |
| T-3 | RN-2 | Dois POST simultâneos para o mesmo espaço e período | Mais de um 201 (requer banco, EXCLUDE) |
| T-4 | RN-4 | `activate` sem `signing.completed` em M36 | Contrato ativo sem firma |
| T-5 | RN-5 | Tarifa sem `source_ref` | Valor padrão sem fonte |
| T-6 | RN-6 | Gerar o mesmo período duas vezes com a mesma chave e com outra chave | Cobrança duplicada |
| T-7 | RN-3 | Admin aprova o próprio contrato | Aprovação sem consejo |
| T-8 | RN-10 | Contrato para terceiro não residente sem autorização | Locação não autorizada |
| T-9 | G-TENANT | Contrato da copropiedad A não aparece na B | Vazamento entre copropiedades |
| T-10 | RN-9 | Valor com decimal rejeitado; soma de períodos exata em `amount_minor` | Erro de arredondamento |
| T-11 | §8 Privacidade | Resposta a `accountant` não expõe `document_number_enc` nem `document_hmac` | Vazamento de PII |
| T-12 | RN-8 | Receita sem `destination` | Receita em fundo errado |
| T-13 | §8 Fuso | Contrato iniciando em 1.º do mês; `period` calculado em `America/Bogota` | Cobrança com um mês de defasagem |
| T-14 | RN-7 | Cobrança por percentual sem relatório auditável | Cobrança sem base |

## 11. Debate e decisões

Debate simulado com a equipe completa. Não é decisão do CEO. Papel sem impacto registra o motivo. Papel sem fonte marca `[INFERÊNCIA]`.

| Papel | Posição | Fonte |
| --- | --- | --- |
| CEO | Autoridade. Decide D-1, D-2 e D-6 com CFO. Não decide sozinho neste debate. | [Análise](../../archive/2026-12/programa/analise-receitas-condominio.md) L48–53 |
| CTO | Contexto `leasable_spaces` separado; EXCLUDE de período com `btree_gist`; RLS por `coproperty_id`. Sem RLS não vai a produção. | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md); [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) L25 |
| SD | Contexto `locacion` separado de `cobranza`. M8 consome `lease_period.charge_requested`; M7 fornece agenda por hora. Contrato não mistura com ledger. | `[INFERÊNCIA]`; padrão de [M8](./M8-cartera.md) |
| SA | M51 não escreve pagamento nem lançamento. Cobrança, firma e fiscal entram por adaptador ou evento. | `[INFERÊNCIA]`; [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md) |
| DP | `coproperty_id` só do header; contraparte com documento cifrado; sem tenant no body. | Padrão de [M7](./M7-reservas.md) (DP) |
| CPO | Demanda de coworking e vaga é de residente; percentual de receita não validado para CO. | `[INFERÊNCIA]`; análise linha 40 |
| CFO | Destino da receita (D-3); tarifas (D-6); percentual (D-5); lançamento via M13. Receita de bem comum não pode se confundir com cuota. | [Análise](../../archive/2026-12/programa/analise-receitas-condominio.md) D-R2, D-R4 |
| COO | Vaga comum e sala reservada por residente e por terceiro; bloqueio por manutenção via M11. Visitor parking (U15) fica em M7 ext. | [catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md) L236; [M7](./M7-reservas.md) RN-7 |
| CMO | Anúncio de espaço a terceiros exige G-LEGAL-MKT antes de publicar. | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) L27 |
| CHRO | Sem impacto: M51 não trata dados de RH. | — |
| CCO | Marketplace de espaços e comissão (D-8, D-R3) ficam fora desta spec até decisão. | [Análise](../../archive/2026-12/programa/analise-receitas-condominio.md) D-R3; G-MARKETPLACE |
| CCS | Seguro de locação e conflito de interesse (D-R6) vão a M26 e M34. Sem impacto no canal. | [Análise](../../archive/2026-12/programa/analise-receitas-condominio.md) D-R6 |
| CSO | Contraparte é PII (nome, documento, e-mail, telefone). Retenção e base legal em Q-9. | `[INFERÊNCIA]`; G-COMPLIANCE-AUDIT |
| Legal | Sem parecer. Ley 675 (uso de bien común, destino de receita, aprovação), Ley 1581, tributos e forma de contrato ficam `[PENDENTE-ASESOR]`. | [Análise](../../archive/2026-12/programa/analise-receitas-condominio.md) L55–60 |
| Crítico | Percentual de 5%–15% sem base. Vaga privada vendida como comum. Fronteira M49/M50/M51 não definida. Depende de G-TENANT. | [Análise](../../archive/2026-12/programa/analise-receitas-condominio.md) L40; [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) L25 |

### Decisões (D-n)

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Aprovar M51 como módulo próprio ou tratar R2/R3 como extensão de M7/M8. | D-R1 da análise | pendente CEO + CTO |
| D-2 | Escopo de espaços: sala, vaga comum, depósito, local, terraço e cuarto técnico entram. Antenas vão a M50, concessões a M49 e fachadas a M20. Dono do inventário `leasable_spaces` é M51. | [Análise](../../archive/2026-12/programa/analise-receitas-condominio.md) L29–40 (propostas de M49, M50, M51) | pendente CEO + asesor |
| D-3 | Destino da receita de locação de bem comum. | D-R2 da análise | `decidida` (D24, Julio, 2026-12-13): 100% do líquido ao Fondo de inversión y mejoras (FINV), separado de imprevistos; split só com ata de assembleia; nunca imprevistos/operativo por padrão; não reduz cuota direto (RN-8) |
| D-4 | Cobrança a contraparte não residente em M8: `billing_charges` ganha `counterparty_id` além de `unit_id`. | [M8-cartera.md](./M8-cartera.md) L69 (tabela atual só tem `unit_id`) | pendente CEO + CFO |
| D-5 | Locação por percentual sobre faturamento bruto (hipótese 5%–15%) entra ou não no modelo. | Pedido do usuário; [Análise](../../archive/2026-12/programa/analise-receitas-condominio.md) L40 | pendente CFO + asesor |
| D-6 | Tarifas, depósitos, multas de no-show e política de cancelamento de sala e vaga. Fonte única: tabela por espaço. | D-R4 da análise; [M7](./M7-reservas.md) D-1 | pendente CEO + CFO |
| D-7 | Locação a terceiro não residente exige autorização expressa do consejo ou asamblea. | Análise R3; [Copropiedad mixta](../../product/modulo-copropiedad-mixta-centro-comercial.md) L49 | `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`: reglamento precisa autorizar (Ley 675 art. 19 par. 2); `pendente CEO` para o padrão de produto ([resolução](../../archive/2026-12/programa/resolucoes-juridicas-traspaso-espacios-personal-2026-12-10.md#locação-de-espaços-ociosos-m51)) |
| D-8 | Comissão de marketplace de espaços: parte do condomínio ou só GestiaPH. | D-R3 da análise | pendente CEO + CFO + CCO |
| D-9 | Fachadas e empenas como extensão de M20; M51 não trata publicidade externa. | [Análise](../../archive/2026-12/programa/analise-receitas-condominio.md) L29–40 (proposta 3, fachadas); [M20](./M20-medios-indoor.md) | pendente CEO + asesor (licencia municipal) |
| D-10 | Terceiro arrendatário sem login: só recebe contrato e link de pagamento. | Decisão de escopo | pendente CEO + CTO |
| D-11 | EXCLUDE de período com `btree_gist` e restrição de sobreposição no banco. | Engenharia (padrão de [M7](./M7-reservas.md) EXCLUDE) | aceita (engenharia) |
| D-12 | Nome do campo monetário: `amount_minor bigint` em todo o domínio de M51; M8 já usa `amount_minor` (#294) e M23 `value_ref_minor` fica para mapear. | Pedido (`amount_minor`); [M8](./M8-cartera.md) RN-9; [M23](./M23-patrimonio.md) RN-5 | pendente CTO + CFO |
| D-13 | Gates com dois estados em `critico-consolidado.md`: G-PAY (L32 vs L87), G-FISC (L31 vs L86), G-LEGAL-ASM (L29 vs L84), G-LEGAL-MKT (L27 vs L82). Qual estado vale para o plano de M51. | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) | pendente CEO |
| D-14 | Estacionamento de visitante por tempo e cupo ligado à visita: fora de M51; fica em M7 ext. (U15). | [catálogo](../../archive/2026-12/programa/catalogo-modulos.md) L236 | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): estacionamento de visitante fica fora do M51 (M7 ext.): fronteira já definida |
| D-15 | Vagas ligadas a unidade privada: fora de M51 (RN-1). | Análise R2; RN-1 desta spec | pendente CEO + asesor |
| D-16 | Seguros coletivos e comissão de seguro (D-R6 da análise): fora de M51; fica em M26. | [Análise](../../archive/2026-12/programa/analise-receitas-condominio.md) D-R6 | pendente CEO + CFO |
| D-17 | Texto jurídico do contrato de locação: fora do sistema; GestiaPH não substitui o contrato. | [Copropiedad mixta](../../product/modulo-copropiedad-mixta-centro-comercial.md) L49 | pendente asesor + CEO |
| D-18 | Rendimentos de fundos de reserva (D-R5 da análise): fora de M51; fica em M45. Conflito de numeração registrado abaixo. | [Análise](../../archive/2026-12/programa/analise-receitas-condominio.md) | pendente CFO + asesor |
| D-19 | Cobrança judicial de arrendatário: fora de M51; fica em M22. | [catálogo](../../archive/2026-12/programa/catalogo-modulos.md) | pendente CEO + Legal |
| D-20 | Operação de máquinas, telemetria e IoT: fora de M51; fica em M12. | [catálogo](../../archive/2026-12/programa/catalogo-modulos.md) | pendente CEO + CTO |

Conflito de fonte sobre a numeração: o pedido cita «D-R5» para o tarifário por espaço; a análise define D-R4 como tarifas e depósitos e D-R5 como rendimentos de fundos de reserva. Esta spec usa D-R4 (D-6) e registra a discrepância.

Conflito de nome: M8 usa `amount_minor` desde #294; M23 usa `value_ref_minor`; M51 usa `amount_minor`. Padronizar em `amount_minor` é a proposta desta spec; decisão em D-12.

Conflito de gate: `critico-consolidado.md` mostra dois estados para G-PAY, G-FISC, G-LEGAL-ASM e G-LEGAL-MKT (D-13). Esta spec registra os dois e usa `en progreso` para os gates que bloqueiam M51 até decisão.

Conflito de formato de erro: [M7](./M7-reservas.md) usa `{ error, message }` (`errorResponse` em `apps/api/src/tenant/errors.ts`); [M8](./M8-cartera.md) usa `{ error: { code, message_es_co } }`. M51 segue M8.

### Objeções (C-n)

| ID | Papel | Objeção | Tratamento |
| --- | --- | --- | --- |
| C-1 | CFO | Receita de bem comum misturada com cuota de administración confunde contabilidade. | D-3; `lease_revenue_entries` separado de `billing_charges` |
| C-2 | Legal | GestiaPH não substitui o contrato de locação; o módulo não pode parecer parecer jurídico. | Contrato em M16 e M36; Q-4 |
| C-3 | Crítico | Percentual de 5%–15% sem base. | D-5; RN-7; sem cobrança sem relatório |
| C-4 | CSO | Dados de contraparte são PII. | §5.3 cifrado; Q-9 |
| C-5 | CTO | Sobreposição de contrato sem restrição no banco. | RN-2; D-11; T-2, T-3 |
| C-6 | Legal | Vaga privada tratada como comum gera obrigação indevida. | RN-1; Q-5; T-1 |

## 12. Perguntas abertas (Q-n)

| ID | Pergunta | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | Receitas de bens e zonas comuns (locação, vagas, antenas, publicidade) entram no fundo ordinário e podem reduzir a cuota de administración? (Ley 675 de 2001) — respondida no desenho por D24 (2026-12-13): não entram no ordinário por padrão (100% FINV) e não reduzem a cuota direto, só via presupuesto aprovado; split só com ata. | asesor legal (CO) p/ validade Ley 675 | D-3 decidida D24 |
| Q-2 | Limites de juros de mora e de multas por reglamento de PH e forma de cálculo. | asesor legal (CO) | antes de fechar D-6 |
| Q-3 | Aplicação de excedentes e de rendimentos de fundos de reserva (D-R5). | asesor legal (CO) + CFO | antes de M51-6 |
| Q-4 | Contrato de locação de bem comum: forma, registro, prazos, reajuste e rescisão. | asesor legal (CO) | antes de M51-3 |
| Q-5 | Quais vagas são de propriedade comum e quais são de unidad privada (RN-1)? Base no regimento e no reglamento. | asesor legal (CO) + admin PH | antes de M51-2 |
| Q-6 | Quem aprova a locação de bem comum: consejo, asamblea ou ambos, e acima de qual valor? | asesor legal (CO) + CEO | antes de M51-3 |
| Q-7 | Tributos sobre arriendo e forma de factura ao arrendatário. | asesor fiscal (CO) + CFO | antes de M51-6 (G-FISC) |
| Q-8 | Base do percentual sobre faturamento (D-5): relatório auditado, quem verifica e com que periodicidade. | CFO + asesor legal (CO) | antes de M51-5 |
| Q-9 | Retenção e base legal dos dados de contraparte (Ley 1581 de 2012). | asesor legal (CO) + CSO | antes de M51-3 |
| Q-10 | M8 aceita cargo por `counterparty_id` (D-4)? Qual o impacto em aging e em `billing_charges` (proposta em M8, sem `counterparty_id`)? | CTO + CFO | antes de M51-5 |
| Q-11 | Condições de autorização de terceiro não residente (D-7). | asesor legal (CO) + CEO | antes de M51-7 |

## 13. Riscos e dependências

1. Locação de bem comum sem aprovação do consejo gera obrigação indevida ao condomínio (alta). Mitigação: RN-3, T-7, Q-6.
2. Receita sem destino definido mistura fundos (alta). Mitigação: RN-8, D-3, C-1.
3. M8 cobra hoje só por `unit_id`; cobrança a contraparte (D-4) altera o modelo de cartera (alta).
4. Dupla locação sob concorrência, sem EXCLUDE (média). Mitigação: RN-2, D-11, T-3.
5. Dependência de G-TENANT, G-PAY, G-FISC e G-LEGAL-ESIGN antes de produção (alta).

## 14. Fora de escopo

- Antenas, rádio, eletropostos e geração solar: M50 (D-2).
- Minimercado, lavandería, vending, bebedouros e smart lockers: M49 (D-2). Lockers também tocam M4.
- Fachadas, empenas e publicidade externa: M20 e M29 (D-9). Licença municipal: `[PENDIENTE-ASESOR]`.
- Estacionamento de visitante por tempo e cupo ligado à visita: M7 ext. (U15), [catálogo](../../archive/2026-12/programa/catalogo-modulos.md) L236 (D-14).
- Vagas ligadas a unidad privada (RN-1) (D-15).
- Marketplace de espaços e comissão (D-8).
- Seguros coletivos e comissão de seguro (D-R6): M26 (D-16).
- Contrato de locação como texto jurídico: M16 e asesor. GestiaPH não substitui o contrato (D-17).
- Rendimentos de fundos (D-R5): M45 (D-18).
- Portal de terceiro arrendatário (D-10).
- Cobrança judicial de arrendatário: M22 (D-19).
- Operação de máquinas, telemetria e IoT: M12 (D-20).

## 15. Backlog (IDs `<ID>-<n>`)

Épica: nenhuma definida no catálogo para M51 (ID provisório). Sugestão **E6 ext.** [INFERÊNCIA], a confirmar com CEO (D-1).

| ID | Item | Épica | Gate | Depende de |
| --- | --- | --- | --- | --- |
| M51-1 | Decisões D-1, D-2 e dono de `leasable_spaces` (sem código) | decisão | — | CEO, CTO |
| M51-2 | `leasable_spaces` e `space_rates` com RLS por `coproperty_id`; `ownership_basis` por `jurisdiction_rule` (T-1, T-9, T-10) | E6 ext. [INFERÊNCIA] | G-TENANT | M51-1; Q-5 |
| M51-3 | `lease_agreements` com EXCLUDE, estados e aprovação do consejo (T-2, T-3, T-4, T-7) | E6 ext. [INFERÊNCIA] | G-TENANT, G-LEGAL-ESIGN, G-LEGAL-ASM | M51-2; M36; Q-4, Q-6, Q-9 |
| M51-4 | Tarifa com `source_ref` e aprovação (T-5) | E6 ext. [INFERÊNCIA] | D-6 | M51-2 |
| M51-5 | `lease_periods` e cargo mensal via M8 com `Idempotency-Key` (T-6, T-13, T-14) | E3 ext. [INFERÊNCIA] | G-PAY, G-LEGAL-COBRANZA | M51-3; M8; D-4; Q-8, Q-10 |
| M51-6 | `lease_revenue_entries` com destino e lançamento em M13 (T-12) | E4 ext. [INFERÊNCIA] | G-FISC, G-FIN-RECON | M51-5; D-3; Q-1, Q-3, Q-7 |
| M51-7 | Autorização de terceiro não residente (T-8) | E6 ext. [INFERÊNCIA] | G-LEGAL-ASM | M51-3; D-7; Q-11 |
| M51-8 | Leitura por papel e PII mascarada (T-11) | E6 ext. [INFERÊNCIA] | G-COMPLIANCE-AUDIT | M51-3; Q-9 |
| M51-9 | Eventos via outbox para M7, M8, M13, M14 e M32 | E6 ext. [INFERÊNCIA] | G-COMMS-PLATFORM | M51-3, M51-5 |

## Critérios de aceite (verificação 2026-12-12)

- [ ] **US-1/RN-1 (T-1):** só espaço de propriedade comum entra no inventário arrendável (tipo, área, disponibilidade); vaga ligada a unidad privada é rejeitada, com a classificação vinda de `jurisdiction_rule`, não de constante.
- [ ] **US-2/US-3, RN-3/RN-5 (T-5/T-7):** tarifa só existe com `source_ref` e aprovação do consejo (sem valor padrão no código) e `admin_ph` não aprova o próprio contrato — aprovação é do consejo na forma de Q-6.
- [ ] **RN-2 (T-2/T-3):** dois contratos `pending_signature`/`active` sobrepostos no mesmo espaço/período são impossíveis no banco (`EXCLUDE`); dois POST simultâneos geram um único 201.
- [ ] **RN-4 (T-4):** contrato só passa a `active` após `document.signing.completed` em M36; `activate` sem firma completa é rejeitado e edição manual nunca ativa contrato.
- [ ] **US-4/RN-6/RN-9 (T-6/T-10/T-13):** cargo mensal é único por `(lease_id, period)` — gerar de novo, com a mesma ou outra chave, devolve o mesmo cargo; valores em `amount_minor bigint` na moeda do pacote (COP) sem `float` e `period` calculado em `America/Bogota`.
- [ ] **US-6/US-7, RN-7/RN-8/RN-11 (T-12/T-14):** locação por percentual só cobra com relatório auditável do arrendatário; toda receita tem destino de fundo explícito (sem destino, rejeitada) visível a `tesorero_consejo`/`accountant` para M45/M13, e reajuste/rescisão/multa sem regra do asesor não ganham cálculo padrão inventado.
- [ ] **US-5/RN-12:** reserva de sala por hora usa a agenda de M7 sem sobreposição; M51 guarda tarifa e política de cancelamento, sem duplicar a reserva nem cobrar no-show sem a decisão D-6.
- [ ] **Cross-role (RN-10/T-8):** `admin_ph` cadastra espaço, propõe tarifa/contrato e gera cargo; `presidente_consejo`/`consejero` aprovam tarifa e contrato; `tesorero_consejo`/`accountant` não criam contrato; `residente` lista só espaços `available` e vê o próprio contrato; `porteria`/`staff` não acessam locação; terceiro não residente só com autorização expressa (D-7) e sem login.
- [ ] **RLS regra C (T-9/T-11):** tabelas de locação nascem com `ENABLE` + `FORCE ROW LEVEL SECURITY` e policy `TO gestiaph_app` (nunca `TO public`), isoladas por `coproperty_id` com `country_code`; contrato da copropiedade A não aparece na B (404) e resposta a `accountant` não expõe `document_number_enc`/`document_hmac` do arrendatário.
- [ ] **Seed demo es-CO:** espaços fictícios `Salón comunal`, `Parqueadero de visitantes` e `Bodega` em conjunto colombiano, tarifa em COP com `source_ref`, contrato de residente arrendatário fictício assinado e cargo mensal gerado, usuários `admin_ph`, `presidente_consejo` e `tesorero_consejo` e textos em es-CO.
- [ ] **Verificação D20 e nota D21/D6:** o aluguel do residente é cargo do condomínio via M8/M9 e a receita líquida vai ao Fondo de inversión y mejoras, sem pagamento de serviço de terceiro no app além desse cargo (D20); contestação do arrendatário entra pelo SAC, canal único (D21), com saída registrada e voz transcrita com áudio vinculado, e aviso por WhatsApp (ex.: vencimento do cargo) só via Baileys pela abstração do M74, número da administradora, opt-in e fallback (D6), nunca pela API oficial.

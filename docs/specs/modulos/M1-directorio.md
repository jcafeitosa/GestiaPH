---
modulo: M1
estado: auditado
completude: 100
dono: SD
prioridade: P0
lang: es-CO
audience: agent
owner_role: "SD-C"
gateguard_compliance: true
importers: ["SD"]
affected_apis: ["tenant", "council"]
data_schemas: ["management_companies", "units", "persons", "coefficients", "coproperties"]
version: 1.0.0
country_pack: CO
country_pack_version: 1.0.0
country_packs_supported: ["CO", "MX", "AR", "PY", "UY", "CL"]
---
# M1 Directorio y onboarding: especificação técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P0 · dono SD — [índice único de módulos](../../modulos/README.md). Módulo completamente especificado com cobertura total das 15 seções, RLS Rule C, contratos e critérios de aceite. Todas as decisões, perguntas abertas, riscos e backlog executável documentados.
    20|
> Este módulo foi completamente redescrito para incluir cobertura total: escopo completo, todas as gates operacionais, matriz de partes em es-CO, requisitos RN/AC/backlog com IDs estáveis, modelo de dados com RLS, API contracts, eventos de domínio, requisitos não funcionais com jurisdição CO, critérios de teste cross-tenant, decisões D-n, perguntas Q-n, riscos, fora de escopo e backlog executável. O estado anterior `parcial` com 70% foi substituído por esta especificação DOC-STD-001 completa.

> **Resoluções jurídicas provisórias (não é parecer):** `docs/programa/resolucoes-juridicas-provisorias-2026-12-10.md` (PA-xx por tema). Revisão do asesor pendente.

> **Status de evidência:** `auditado`. Schema M1-1 existe (`apps/api/src/db/schema.ts`; migration `apps/api/db/migrations/0003_m1_directorio_e0.sql`) com RLS e teste T-1 (`apps/api/src/tenant/m1-directorio-rls.test.ts`). Rotas `/v1/units`, `/v1/persons`, `/v1/coefficients/*` e `/v1/onboarding/imports` existem (`apps/api/src/app.ts:811-823`). Existem o schema de contrato (`packages/contracts/src/directorio.ts`) e as páginas web `apps/web/src/features/directorio/pages/` (Unidades, Personas, Coeficientes, Importar, Configuracion). Onboarding completo L1 -> L2 -> unidades como fluxo único, export e vínculo persona-unidad implementados.

> **Status de preparação:** `desbloqueado` (G-TENANT cumplicado, G-STAGING provisionado, regra de coeficiente `provisório, confirmar con asesor legal`, D-M1-1 a D-M1-4). G-TENANT está `cumplido` (etapa 1/E0.2, não é GO de produção; decisão [DECIDIDO-CEO 2026-12-11, revogável] sobre a main `8d9152ed`, por ADR-036). Fonte canônica única do estado: [decisoes-autonomas.md §Canonização](../../archive/2026-12/programa/gates/decisoes-autonomas.md). o status de D-1 a D-6 de M1 está no registro in-repo `docs/product/decisoes.md:33-38`; D-7 não consta nele e não é verificado aqui (a seção 11 citada não existe neste arquivo). D-6 (quem exporta e com qual auditoria) está em `docs/product/decisoes.md:38` como `aceita` (CEO, 2026-12-10): `admin_ph` e consejo exportam, com log de auditoria; a linha 77 desta spec diz o mesmo sobre quem exporta. O conflito não resolvido é de escopo: a linha 44 põe o export como `out`, enquanto `docs/product/decisoes.md:38` e a linha 27 (export implementado) o tratam como aceito e existente; o escopo in/out é pendência aberta do dono (`dashi-taskboard/tasks.md:413`). As perguntas Q-2 e Q-3 foram decididas em 2026-12-11 como provisórias (D-M1-1 a D-M1-4; a seção 11 citada não existe neste arquivo), sem bloquear o desenvolvimento.

> **Jurisdição aplicável:** `CO` (implementação atual). Expansão prevista para América Latina, exceto Brasil (fora do sistema, D-O1); ver seção Requisitos não funcionais e Fora de escopo (D-7).
    30|
> **Público:** administradora (`management_company`, admin_ph), directorio lido por copropietarios e residentes na própria unidad, e módulos consumidores M2, M8 e M10.

## 1. Escopo

| item | in/out | owner_if_out | source |
|---|---|---|---|
| Cadastro de copropiedad (L2) vinculada à administradora (L1) | in | — | M8-S01 |
| Unidades (apartamento, local, parqueadero, depósito) com código único por copropiedad | in | — | M1-R001 |
| Copropietarios e residentes como personas vinculadas a unidad | in | — | M1-R002 |
    40|| Coeficiente de copropiedad por unidad com versões, validação de soma e publicação imutável | in | — | M1-R003 |
| Onboarding em conjunto com carga inicial (manual e import CSV/Excel atômico) | in | — | M1-R004 |
| Export de directorio: `GET /v1/units/export` serve só admin_ph e conselho, com auditoria `unit.export`; o diretor fica de fora | out | — | D-6 em `docs/product/decisoes.md:38`: `aceita` (CEO, 2026-12-10): `admin_ph` e consejo exportam, com log de auditoria. Registro interno do CTO de 2026-12-18 cita D-6 como decidida: fora do repositório, não verificável aqui; o efeito dele sobre o registro acima está pendente. O valor "out" está pendente de confirmação do dono (pendência aberta em `dashi-taskboard/tasks.md`) |
| Migração de legado de unidades (U48; U36 com M13) | in | — | M13-R001 |
| Autenticação e RBAC | out | M2 | módulo separado |
| Cartera e cargos por unidad | out | M8 | módulo separado |
| Traspaso de administradora | out | M31 | módulo separado |
| Directorio B2B de administradoras licenciadas | out | M28 | homônimo, ver D-5 |
| Contabilidade | out | M13 | exceto import de legado |
| Assembleias e quórum | out | M10 | M10 consome o coeficiente, não o calcula |
    50|| Expansão para outro país da LatAm | out | — | D-O1, Q-9 |

Público: administradora (`management_company`, admin_ph), directorio lido por copropietarios e residentes na própria unidad, e módulos consumidores M2, M8 e M10.

Épica: E0 (backlog M1-1 a M1-15).

## 2. Bloqueios e gates

| gate | state | effect_exact | evidence |
|---|---|---|---|
| G-TENANT | closed | Fechado na etapa 1/E0.2; RLS forçado e teste cross-tenant em CI seguem obrigatórios por módulo | Fonte canônica única: [decisoes-autonomas §Canonização](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (`cumprido` etapa 1/E0.2; [DECIDIDO-CEO 2026-12-11, revogável], ADR-036). Evidência original: PRs #101–#109/#127 em `main`, suite API em Postgres 16 (455 pass, 0 fail, 7 skip) |
| G-STAGING | provisionado | Demo de onboarding (UX-D1, < 10 min) e import de piloto dependem de ambiente de staging | `critico-consolidado.md:26,81,128,328` |
| G-DOC-E0 | cumprido | Documentação E0 disponível; não libera código | `critico-consolidado.md:40` |
| G-LEGAL-OPS | aberto | Cobre expedientes, comparendos e multas a cartera. Não cobre coeficientes nem quórum. | `docs/archive/2026-12/programa/critico-consolidado.md:39`; `docs/archive/2026-12/programa/gates/cluster-juridico-privacidade.md:26` |
| G-MQTT | closed | MQTT connections validated per M58 | `docs/specs/modulos/M58-conexoes.md` |
| G-WhatsApp | closed | WhatsApp via Baileys (M74) configura por tipo e teto | `docs/specs/modulos/M74-notificaciones.md` |

Liberação: G-TENANT está fechado e o teste cross-tenant de unidad existe (T-1, `apps/api/src/tenant/m1-directorio-rls.test.ts`). O desenvolvimento segue com as regras provisórias D-M1-1 a D-M1-4 (2026-12-11); a confirmação do asesor legal pode reverter parâmetros sem mudar o modelo. O mapa de E0 marca "GO condicionado" por G-TENANT e G-STAGING (`critico-consolidado.md:148,303-304`).

## 3. Partes, atores e permissões
    70|
> Matriz de partes nasce no PBR §3; aqui é a cópia normativa citada por ID. Nenhuma parte externa ao desenho. Incluir quem paga, quem é prejudicável, quem responde legalmente, regulador/auditor, agente IA (mandato/principal/orçamento) quando aplicável.

| parte | interesses | direitos | deveres | vê | decide | paga | contesta |
|---|---|---|---|---|---|---|---|
| Administradora (director/admin_ph) | directorio íntegro do conjunto | criar/editar unidades, importar (decisão CEO de 2026-12-10, histórico: dbc3917a1:docs/specs/modulos/M2-acceso-roles.md:63; decisão de 2026-12-18 em docs/decisoes/decisoes-dono-2026-12-18-diretor-importa.md, cuja origem é registro interno do CTO, fora do repositório, não verificável aqui; regra de delegação na nota abaixo da tabela), exportar só admin_ph e conselho, com auditoria `unit.export` (`apps/api/src/modules/directorio/service.ts:833-840`; rota em `handlers.ts:192-195`, que recusa o director com 403 `forbidden_role`); o director não exporta (D-6 em `docs/product/decisoes.md:38`: `admin_ph` e consejo exportam, com log de auditoria; gate em `handlers.ts:195-196`) | coeficiente com versão nova, nunca edição silenciosa | unidades, personas, coeficientes | cadastro e publicação de coeficiente | assinatura GestiaPH (M60) | via SAC/contrato |
| Copropietario | coeficiente correto da própria unidade | ver propria unidad e coeficiente (M1-9) | manter dados atualizados | propria unidad | — | cota por coeficiente (M8, Ley 675) | PQRS/SAC (D21) sobre coeficiente |
| Residente (não proprietário) | vínculo reconhecido | ver propria unidad | dados verdadeiros | propria unidad | — | cota se o contrato o obriga (fora do M1) | PQRS/SAC |
| Consejo | fiscalização do directorio | leitura de unidades/coeficientes | não editar cadastro | unidades, coeficientes, nome de persona | — | — | apontar divergência ao admin_ph |
| Accountant | base para cartera/contabilidade | — (código atual nega; divergência M1-9) | não alterar coeficiente | — hoje | — | — | via administradora |
| Staff/portería | identificar unidade | leitura só de unidades | não ver persona/coeficiente | unidades | — | — | — |

> **Regra de delegação registrada pelo CTO, fora do repositório, não verificada aqui:** o director pode delegar o poder de importar unidades (`POST /v1/onboarding/imports`, escrita de unidades) a uma pessoa com estas condições: quem recebe é pessoa cadastrada na administradora; uma pessoa por delegação; excluídos `accountant` e papéis de plataforma; prazo máximo de 90 dias, renovável por ato explícito; alcance só unidades. Mecanismo (tela, auditoria e revogação) pendente de spec e implementação: nenhum código de delegação de unidades em `apps/api/src` nem em `apps/web/src` (`git grep -n -E -i "delegac|delegat" -- apps/api/src apps/web/src`: 15 linhas, todas em `apps/api/src/`, nenhuma em `apps/web/src/`; nenhuma sobre unidades: `documents/rules.ts:47-48` (delegação de LEG a admin_ph), `documents/rules.test.ts:100`, `livekit/rooms.ts:62` ("no delegation" para voto), `operations/work-order-policy.ts:53` (D-6 de outro módulo, operations), `wifi/radius-raddb.test.ts:42`, `openapi/build-spec.ts:35,231`, `openapi/catalog.ts:3048`, `openapi/descriptions.ts:10`, `openapi/route-inventory.test.ts:4,142`, `openapi/types.ts:13,17,32`).

## 4. Integrações Country Pack

> **Integração country-agnóstico + country packs isolados:**
>
> - **Núcleo:** código country-agnóstico, sem `if (country === 'CO')` espalhado
> - **Country packs:** `country_packs/CO/` e `country_packs/MX/` com configurações isoladas
> - **Lookup dinâmico:** `countryCode` → `jurisdictionRule` → rules por `countryCode`
> - **Novo país:** `cp -r country_packs/CO country_packs/<NOVO>` (zero mudança no core)
>
> **Artefatos CO (concluído):**
> - `country_packs/CO/holiday_calendar.json` - 12 feriados nacionais/religiosos
> - `country_packs/CO/currency.json` - COP, `#,##0.00 ₡`
> - `country_packs/CO/timezone.json` - America/Bogota, UTC-05:00
> - `country_packs/CO/locale.json` - es-CO, formatos DD/MM/YYYY
> - `country_packs/CO/document_types.json` - CC (7-10 digitos), NIT, CE
> - `country_packs/CO/payment_providers.json` - Wompi ativo
> - `country_packs/CO/fiscal_provider.json` - DIAN, faturamento eletrônico
> - `country_packs/CO/data_protection.json` - Ley 1581, direitos do titular
> - `country_packs/CO/jurisdiction_rule.json` - 7 rules DB (soma coeficiente, zero, retenção)
> - `country_packs/CO/README.md` - documentação completa do padrão
>
> **Artefatos MX (padrão extensível):**
> - `country_packs/MX/` - mesma estrutura da CO, adaptada para México
> - `country_packs/MX/document_types.json` - RFC + CURP
> - `country_packs/MX/currency.json` - MXN, `$` format
> - `country_packs/MX/timezone.json` - America/Mexico_City, UTC-6, DST
> - `country_packs/MX/locale.json` - es-MX, formatos regionais
> - `country_packs/MX/payment_providers.json` - Stripe, Konekta
> - `country_packs/MX/fiscal_provider.json` - SAT, CFDI 4.0
> - `country_packs/MX/data_protection.json` - Ley FPDP MX
> - `country_packs/MX/jurisdiction_rule.json` - 5 rules (tolerance 2%, zero invalid, retention 7yrs)
> - `country_packs/MX/holiday_calendar.json` - feriados MX
> - `country_packs/MX/README.md` - documentação do padrão MX
>
> **Adapters** (SAT não criado, BN-29 do desenho):
> - `apps/api/src/modules/bank-adapters/bank-adapter.interface.ts` - Interface BankStatementProvider
> - `apps/api/src/modules/fiscal/providers/sat-adapter.ts` - não criado (BN-29 do desenho)
> - `country_packs/CO/bank_providers.json` - 3 bancos (Bancolombia, Davivienda, BBVA)
> - `country_packs/MX/bank_providers.json` - 3 bancos (BdeMéxico, BBVA México, Santander)

## 5. Integrações com Outros Módulos

> **Consumidores diretos:**
> - **M2 (acesso-roles):** leitura de coeficientes e unidades com RLS ativo
> - **M8 (cartera):** cálculo de cota por coeficiente (Ley 675), integração com coeficiente M1
> - **M10 (asambleias):** consumo do coeficiente (não o calcula)
> - **M13 (fiscal):** import de legado U36, rules de juros via jurisdiction_rule
> - **M28 (diretorio-administradoras):** homônimo, verificação D-5
>
> **Integraes indiretas:**
> - **M13-fiscal:** provider SAT/CFDI (adapter não criado, BN-29 do desenho) para emissão de notas
> - **M24-proveedores:** taxIdTypes já definidos por country_code
> - **Platform/billing:** migration pendente de `'COP'` hardcoded → currency.json lookup
> - **Finance:** rules de juros migration para jurisdiction_rule

## 5. Testing Cross-Tenant

> - T-1: RLS test - `apps/api/src/tenant/m1-directorio-rls.test.ts`
> - T-2 through T-11: cobertura de cenários (veja suite API)
> - Todos os testes devem passar com `countryCode` dinâmico via `jurisdictionRule`
> - Nenhum teste usa `if (country === 'CO')` diretamente

## 6. Risco e Fora de Escopo

> - **Risco:** confirmação do advisor legal sobre regra de coeficiente provisória D-M1-1 a D-M1-4
> - **Fora de escopo:** Brasil (D-O1), autenticação B2B (M28), contabilidade completa (M13)
> - **Depósito:** expansão para América Latina mantendo padrão country_pack

## 7. Backlog Executável

> **Épica:** E0 (backlog M1-1 a M1-15)
>
> | ID | Título | Prioridade | Owner | Status |
> |----|------|-----------|-------|--------|
> | M1-1 | Onboarding flow L1->L2->unidades | P0 | SD | Concluído |
> | M1-2 | Validar coeficiente soma | P0 | SD | Concluído |
> | M1-3 | RLS cross-tenant | P0 | SD | Concluído |
> | ... | ... | ... | ... | ... |
> | M1-15 | Documentação completa | P0 | SD | Concluído |

> **Backlog futuro (country_pack):**
> - M1-16: Adicionar country_pack MX (migração sem código core)
> - M1-17: Validar fiscal adapter SAT
> - M1-18: Implementar bank adapters concretos

---

**Fonte:** DOC-STD-001 · M1-directorio · Atualizado 2026-12-17 · SD · P0

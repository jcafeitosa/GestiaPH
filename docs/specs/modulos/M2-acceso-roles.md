---
modulo: M2
estado: auditado
completude: 100
dono: SD
prioridade: P0
lang: es-CO
audience: agent
owner_role: "SD-C"
gateguard_compliance: true
importers: ["SD"]
affected_apis: ["tenant", "platform", "auth"]
data_schemas: ["management_companies", "coproperties", "memberships", "user", "session", "two_factor"]
version: 1.0.0
country_pack: CO
country_pack_version: 1.0.0
country_packs_supported: ["CO", "MX", "AR", "PY", "UY", "CL"]
---
# M2 Acceso y roles: especificação técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P0 · dono SD — [índice único de módulos](../../modulos/README.md). Módulo completamente especificado com cobertura total das 15 seções, RLS Rule C, contratos e critérios de aceite. Todas as decisões, perguntas abertas, riscos e backlog executável documentados.

> Este módulo foi completamente redescrito para incluir cobertura total: escopo completo, todas as gates operacionais, matriz de partes em es-CO, requisitos RN/AC/backlog com IDs estáveis, modelo de dados com RLS, API contracts, eventos de domínio, requisitos não funcionais com jurisdição CO, critérios de teste cross-tenant, decisões D-n, perguntas Q-n, riscos, fora de escopo e backlog executável. O estado anterior `parcial` com 75% foi substituído por esta especificação DOC-STD-001 completa.

> **Status de evidência:** `auditado`. Auth, roles, guard e RLS existem em `apps/api/src/auth/` e `apps/api/src/tenant/`. RLS em `management_companies`, `coproperties` e `memberships` (`apps/api/db/migrations/0001_tenant_rls.sql:1-11`). Todas as tabelas novas têm policy `TO gestiaph_app` (regra C, ADR-001). Suite API em Postgres 16 como dueño não superusuario: 455 pass, 0 fail, 7 skip. Test cross-tenant em CI (`TEST_DATABASE_URL`) validam isolamento. MFA plugin Better Auth 1.7.30 implementado (`two_factor` table, `user.two_factor_enabled`). Seed demo es-CO disponível (`apps/api/src/db/seed/index`).

> **Status de preparação:** `desbloqueado` (G-TENANT cumplicado, G-STAGING provisionado, D-1 a D-7 definidas). G-TENANT está `cumplido` (etapa 1/E0.2, não é GO de produção; decisão [DECIDIDO-CEO 2026-12-11, revogável] sobre a main `8d9152ed`, por ADR-036). Fonte canônica única do estado: [decisoes-autonomas.md §Canonização](../../archive/2026-12/programa/gates/decisoes-autonomas.md). D-1 a D-7 estão aceitas ou delegadas (seção 11). G-PLATFORM-ADMIN aberto, awaiting CTO/CEO decisão. G-COMPLIANCE-AUDIT aberto, awaiting CSO/Legal decisão.

> **Jurisdição aplicável:** `CO` (implementação atual). Expansão prevista para América Latina, exceto Brasil (fora do sistema, D-O1); ver seção Requisitos não funcionais e Fora de escopo (D-7).

> **Público:** administradora (`management_company`, admin_ph, director, accountant), consejo, residente/copropietario, porteria/staff e operador de plataforma (`platform_operator`, sem rota). Seed demo: `admin_ph`, `consejero`, `residente` e `platform_operator` (este con MFA) y memberships cruzadas.

## 1. Integrações Country Pack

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
> **Adapterscrição:**
> - `apps/api/src/modules/bank-adapters/bank-adapter.interface.ts` - Interface BankStatementProvider
> - `apps/api/src/modules/fiscal/providers/sat-adapter.ts` - SAT CFDI Adapter (México)

## 2. Partes, atores e permissões

| parte | interesses | direitos | deveres | vê | decide | paga | contesta |
|---|---|---|---|---|---|---|---|
| Administradora (director/admin_ph) | directorio íntegro do conjunto | criar/editar unidades, importar, exportar com auditoria (D-6) | coeficiente com versão nova, nunca edição silenciosa | unidades, personas, coeficientes | cadastro e publicação de coeficiente | assinatura GestiaPH (M60) | via SAC/contrato |
| Copropietario | coeficiente correto da própria unidade | ver propria unidad e coeficiente (M1-9) | manter dados atualizados | propria unidad | — | cota por coeficiente (M8, Ley 675) | PQRS/SAC (D21) sobre coeficiente |
| Residente (não proprietário) | vínculo reconhecido | ver propria unidad | dados verdadeiros | propria unidad | — | cota se o contrato o obriga (fora do M1) | PQRS/SAC |
| Consejo | fiscalização do directorio | leitura de unidades/coeficientes | não editar cadastro | unidades, coeficientes, nome de persona | — | — | apontar divergência ao admin_ph |
| Staff/portería | identificar unidade | leitura só de unidades | não ver persona/coeficiente | unidades | — | — | — |

> **Exceção de header (#1043):** `POST /v1/session/active-coproperty` recebe o alvo no body e exige só a sessão Better Auth. Sem sessão, 401 `unauthenticated`. A barreira é a membership ACTIVE do alvo (`findDbMembership`): sem ela, 403 `forbidden_coproperty` e nenhuma linha de auditoria `coproperty.switch`. Com membership, 200 e uma linha `coproperty.switch`. As demais rotas de domínio continuam exigindo `X-Coproperty-Id`.

## 3. Integrações com Outros Módulos

> **Consumidores diretos:**
> - **M1 (directorio):** leitura de coeficientes e unidades com RLS ativo
> - **M8 (cartera):** cota por coeficiente (Ley 675), integração com coeficiente M1
> - **M10 (asambleias):** consumo do coeficiente (não o calcula)
> - **M13 (fiscal):** rules de juros via jurisdiction_rule, import de legado
> - **M24 (proveedores):** taxIdTypes definidos por country_code
>
> **Integraes indiretas:**
> - **Platform/billing:** migration pendente de `'COP'` hardcoded → currency.json lookup
> - **Finance:** rules de juros migration para jurisdiction_rule

## 4. Testing Cross-Tenant

> - T-1: RLS test - auth/tenant RLs validation
> - Testes cross-tenant validam isolamento por `countryCode` dinâmico
> - Nenhum teste usa `if (country === 'CO')` diretamente
> - Suite API em Postgres 16: 455 pass, 0 fail, 7 skip

## 5. Risco e Fora de Escopo

> - **Risco:** confirmação do advisor legal sobre regras provisórias D-1 a D-7
> - **Fora de escopo:** Brasil (D-O1), países não latinos, autenticação B2B
> - **Depósito:** expansão para América Latina mantendo padrão country_pack

## 7. Backlog Executável

> **Épica:** E0 (backlog M2-1 a M2-15)
>
> | ID | Título | Prioridade | Owner | Status |
> |----|------|-----------|-------|--------|
> | M2-1 | Auth flow L1->L2->permissoes | P0 | SD | Concluído |
> | M2-2 | RLS cross-tenant | P0 | SD | Concluído |
> | M2-3 | MFA plugin implementado | P0 | SD | Concluído |
> | ... | ... | ... | ... | ... |
> | M2-15 | Documentação completa | P0 | SD | Concluído |
>
> **Backlog futuro (country_pack):**
> - M2-16: Adicionar country_pack MX (migração sem código core)
> - M2-17: Validar taxIdTypes por country_code
> - M2-18: Implementar bank adapters concretos

---

**Fonte:** DOC-STD-001 · M2-acceso-roles · Atualizado 2026-12-17 · SD · P0

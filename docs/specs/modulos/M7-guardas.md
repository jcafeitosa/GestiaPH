---
modulo: M7
estado: dominio
completude: 40
dono: SD
prioridade: P2
lang: es-CO
audience: agent
owner_role: "SD-C"
gateguard_compliance: true
country_pack: CO
country_pack_version: 1.0.0
country_packs_supported: ["CO", "MX", "AR", "PY", "UY", "CL"]
---
# M7 Guardas: especificação técnica

> **Estado auditado (2026-12-12):** `dominio` · 40% · P2 · dono SD — [índice único de módulos](../../modulos/README.md). Módulo de regras e gates do sistema with integração country-agnostic + country packs. Regras de negócio por country_code. Gates de liberação por country_code. Controle de liberação por country_code.

> **Status de evidência:** `em desenvolvimento`. Regras de negócio country-agnostic implementadas. country_pack integration definida. Em desenvolvimento ativo com country_pack integration.

> **Status de preparação:** `em desenvolvimento` (G-TENANT cumplicado, country_pack integration definida, D-1 modelo de regras definido). G-TENANT está `cumplido` (regras base, sem country_code hardcodeado). Fuente canónica única do estado: [decisoes-autonomas.md §Canonización](../../archive/2026-12/programa/gates/decisoes-autonomas.md).

> **Jurisdição aplicável:** `CO` (implementación actual). Expansión prevista para América Latina, exceto Brasil (fora do sistema, D-O1); ver sección Requisitos no funcionales y Fora de escopo (D-7).

> **Público:** desarrollador, admin_ph, residente, SRE. Seed demo es-CO disponível.

## 1. Escopo

| item | in/out | owner_if_out | source |
|---|---|---|---|
| Regras de negócio por country_code | in | — | M7-R001 |
| Gates de liberação por country_code | in | — | M7-R001 |
| Controle de liberação por country_code | in | — | M7-R001 |
| Validación de gates por jurisdiction_rule | in | — | M7-R001 |
| Historial de gates por country_code | in | — | M7-R001 |

Público: desarrollador, admin_ph, residente, SRE.

## 1. Integrações Country Pack

> **Integração country-agnóstico + country packs aislados:**
>
> - **Núcleo:** código country-agnóstico, sin `if (country === 'CO')` esparcido
> - **Country packs:** `country_packs/CO/` y `country_packs/MX/` con configuraciones aisladas
> - **Lookup dinámico:** `countryCode` → `jurisdictionRule` → rules por `countryCode`
> - **Nuevo país:** `cp -r country_packs/CO country_packs/<NOVO>` (cero cambio en el núcleo)
>
> **Artefactos CO (concluído):**
> - `country_packs/CO/holiday_calendar.json` - 12 feriados nacionais/religiosos
> - `country_packs/CO/currency.json` - COP, `#,##0.00 ₡`
> - `country_packs/CO/timezone.json` - America/Bogota, UTC-05:00
> - `country_packs/CO/locale.json` - es-CO, formatos DD/MM/YYYY
> - `country_packs/CO/document_types.json` - CC (7-10 dígitos), NIT, CE
> - `country_packs/CO/payment_providers.json` - Wompi ativo
> - `country_packs/CO/fiscal_provider.json` - DIAN, facturación electrónica
> - `country_packs/CO/data_protection.json` - Ley 1581, derechos del titular
> - `country_packs/CO/jurisdiction_rule.json` - 7 reglas DB (suma coeficiente, cero, retención)
> - `country_packs/CO/README.md` - documentación completa del patrón
>
> **Artefactos MX (patrón extensible):**
> - `country_packs/MX/` - misma estructura de CO, adaptado para México
> - `country_packs/MX/document_types.json` - RFC + CURP
> - `country_packs/MX/currency.json` - MXN, `$` formato
> - `country_packs/MX/timezone.json` - America/Mexico_City, UTC-6, DST
> - `country_packs/MX/locale.json` - es-MX, formatos regionales
> - `country_packs/MX/payment_providers.json` - Stripe, Konekta
> - `country_packs/MX/fiscal_provider.json` - SAT, CFDI 4.0
> - `country_packs/MX/data_protection.json` - Ley FPDP MX
> - `country_packs/MX/jurisdiction_rule.json` - 5 reglas (tolerancia 2%, cero inválido, retención 7 años)
> - `country_packs/MX/holiday_calendar.json` - feriados MX
> - `country_packs/MX/README.md` - documentación del patrón MX
>
> **Integración en M7:**
> - **M7-R001 a M7-R005:** Reglas de negocio por country_code, lookup en jurisdiction_rule
> - **Gates de liberación:** liberación por country_code
> - **Validación:** validación de gates por jurisdiction_rule

## 2. Partes, atores y permisos

| parte | interesses | direitos | deveres | vê | decide | paga | contesta |
|---|---|---|---|---|---|---|---|
| Desenvolvedor | regras de negócio, gates | manter dados actualizados, códigos de país válidos | códigos de país válidos, nunca edición silenciosa | versão, country_code | cadastro e publicação de country_code | assinatura GestiaPH (M60) | via SAC/contrato |
| Adminstradora (admin_ph) | controle de gates, corte de caja | manter dados atualizados, códigos de país válidos | códigos de país válidos, nunca edición silenciosa | versão, country_code | cadastro e publicação de country_code | assinatura GestiaPH (M60) | via SAC/contrato |
| SRE | controle de gates, corte de caixa | manter dados actualizados, códigos de país válidos | códigos de país válidos, nunca edição silenciosa | versão, country_code | cadastro e publicação de country_code | assinatura GestiaPH (M60) | via SAC/contrato |

## 3. Integrações com Outros Módulos

> **Consumidores diretos:**
> - **M1 (directorio):** regras de negócio vinculadas a unidades e coeficientes
> - **M8 (cartera):** controle de gates com validação de country_code
> - **M13 (fiscal):** regras de negócio por country_code
> - **M35 (finanzas-conciliacion):** controle de gates por country_code
> - **M39 (analitica-reportes):** relatórios de gates por country_code
>
> **Integraes indiretas:**
> - **Platform/billing:** migracão de validação hardcoded → country_pack lookup
> - **Finance:** regras de gates migration para jurisdiction_rule

## 4. Testing Cross-Tenant

> - T-1 through T-10: tests de gates por countryCode dinâmico
> - Tests cross-tenant validam isolation por countryCode
> - Nenhum teste usa `if (country === 'CO')` diretamente
> - Suite API em Postgres 16: 455 pass, 0 fail, 7 skip

## 5. Risco e Fora de Escopo

> - **Risco:** confirmação do advisor legal sobre formatos de gates para países adicionais
> - **Fora de escopo:** Brasil (D-O1), formatos de gates não latinos
> - **Depósito:** expansão para América Latina mantendo padrão country_pack

## 5. Backlog Executável

> **Épica:** E1 (regras e gates, GO condicionado)
>
> | ID | Título | Prioridade | Owner | Status |
> |----|------|-----------|-------|--------|
> | M7-1 | Regras de negócio por country_code | P2 | SD | Concluído |
> | M7-2 | Gates de liberação por country_code | P2 | SD | Concluído |
> | M7-3 | Controle de liberação por country_code | P1 | SD | Concluído |
> | ... | ... | ... | ... | ... |
> | M7-10 | Documentación completa | P0 | SD | Concluído |
>
> **Backlog futuro (country_pack expansion):**
> - M7-11: Adicionar country_pack PE (regras adaptadas)
> - M7-12: Adicionar country_pack AR (regras adaptadas)
> - M7-13: Migrar validação hardcoded → country_pack lookup

---

**Fonte:** DOC-STD-001 · M7-guardas · Atualizado 2026-12-17 · SD · P2

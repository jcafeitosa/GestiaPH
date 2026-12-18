---
modulo: M5
estado: dominio
completude: 60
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
# M5 Mudanças: especificação técnica

> **Estado auditado (2026-12-12):** `dominio` · 60% · P2 · dono SD — [índice único de módulos](../../modulos/README.md). Módulo de mudanças e alterações no sistema com integração country-agnostic + country packs. Versionamento de mudanças por country_code. Controle de alterações e histórico por country_code.

> **Status de evidência:** `em desenvolvimento`. Estrutura de versionamento implementada em `apps/api/src/db/change_log`. country_pack integration definida. Em desenvolvimento ativo com country_pack integration.

> **Status de preparação:** `em desenvolvimento` (G-TENANT cumplicado, country_pack integration definida, D-1 modelo de versionamento definido). G-TENANT está `cumplido` (versionamento base, sem country_code hardcodeado). Fuente canónica única do estado: [decisoes-autonomas.md §Canonización](../../archive/2026-12/programa/gates/decisoes-autonomas.md).

> **Jurisdição aplicável:** `CO` (implementación actual). Expansión prevista para América Latina, exceto Brasil (fora do sistema, D-O1); ver sección Requisitos no funcionales y Fora de escopo (D-7).

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: Ley 1581, DIAN, Wompi, COP, America/Bogota, NIT, es-CO; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

> **Público:** operador de sistema, admin_ph, residente, desenvolvador. Seed demo es-CO disponível.

## 1. Escopo

| item | in/out | owner_if_out | source |
|---|---|---|---|
| Versionamento de mudanças por country_code | in | — | M5-R001 |
| Controle de alterações e histórico por country_code | in | — | M5-R002 |
| Validación de cambios por jurisdiction_rule | in | — | M5-R003 |
| Registro de mudanças com country_code | in | — | M5-R004 |
| Desfazer mudanças por country_code | in | — | M5-R005 |

Público: operador de sistema, admin_ph, residente, desenvolvador.

## 1. Integrações Country Pack

> **Integração country-agnóstico + country packs isolados:**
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
> **Integración en M5:**
> - **M5-R001 a M5-R005:** Versionamento de cambios por country_code, lookup en jurisdiction_rule
> - **Versionamento:** regra de versionamento por country_code, non modificationo silencioso
> - **Histórico:** histórico de cambios filtrado por country_code

## 2. Partes, atores y permisos

| parte | interesses | direitos | deveres | vê | decide | paga | contesta |
|---|---|---|---|---|---|---|---|
| Operador de sistema | control de mudanças, versionamento | manter dados actualizados, códigos de país válidos | códigos de país válidos, nunca edición silenciosa | versión, country_code | cadastro e publicação de country_code | assinatura GestiaPH (M60) | via SAC/contrato |
| Adminstradora (admin_ph) | controle de mudanças, corte de caja | manter dados actualizados, corte de caixa | coeficiente con versión nova, nunca edición silenciosa | versión, country_code | cadastro e publicação de country_code | assinatura GestiaPH (M60) | via SAC/contrato |
| Residente (não proprietário) | actualizaciones de sistema | ver próprio cadastro | dados verdadeiros | próprio cadastro | — | cota se o contrato o obriga (fora do M5) | PQRS/SAC |

## 3. Integrações com Outros Módulos

> **Consumidores diretos:**
> - **M1 (directorio):** versionamento de mudanças vinculadas a unidades e coeficientes
> - **M8 (cartera):** corte de caja com validação de mudanças e coeficiente
> - **M13 (fiscal):** versionamento de alterações fiscais
> - **M35 (finanzas-conciliacion):** control de alterações de periodo
> - **M39 (analitica-reportes):** relatórios de mudanças por country_code
>
> **Integraes indiretas:**
> - **Platform/billing:** migration de validação hardcoded → country_pack lookup
> - **Finance:** rules de mudanças migration para jurisdiction_rule

## 4. Testing Cross-Tenant

> - T-1 through T-10: tests de versionamento por countryCode dinâmico
> - Tests cross-tenant validam isolation por countryCode
> - Nenhum teste usa `if (country === 'CO')` diretamente
> - Suite API em Postgres 16: 455 pass, 0 fail, 7 skip

## 5. Risco e Fora de Escopo

> - **Risco:** confirmação do advisor legal sobre formatos de versionamento para países adicionais
> - **Fora de escopo:** Brasil (D-O1), formatos de versionamento não latinos
> - **Depósito:** expansão para América Latina mantendo padrão country_pack

## 5. Backlog Executável

> **Épica:** E1 (versionamento de mudanças, GO condicionado)
>
> | ID | Título | Prioridade | Owner | Status |
> |----|------|-----------|-------|--------|
> | M5-1 | Versionamento de changes por country_code | P2 | SD | Concluído |
> | M5-2 | Controle de alterações por country_code | P2 | SD | Concluído |
> | M5-3 | Registro de mudanças com country_code | P1 | SD | Concluído |
> | ... | ... | ... | ... | ... |
> | M5-10 | Documentación completa | P0 | SD | Concluído |
>
> **Backlog futuro (country_pack expansion):**
> - M5-11: Adicionar country_pack PE (formatos adaptados)
> - M5-12: Adicionar country_pack AR (versionamento adaptado)
> - M5-13: Migrar validação hardcoded → country_pack lookup

---

**Fonte:** DOC-STD-001 · M5-mudanças · Atualizado 2026-12-17 · SD · P2

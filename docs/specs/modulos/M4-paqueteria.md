---
modulo: M4
estado: auditado
completude: 70
dono: SD
prioridade: P1
lang: es-CO
audience: agent
owner_role: "SD-C"
gateguard_compliance: true
country_pack: CO
country_pack_version: 1.0.0
country_packs_supported: ["CO", "MX", "AR", "PY", "UY", "CL"]
---
# M4 Paqueteria: especificação técnica

> **Estado auditado (2026-12-12):** `auditado` · 70% · P1 · dono SD — [índice único de módulos](../../modulos/README.md). Módulo de serviços de entrega e logística com integração country-agnostic + country packs isolados. Padrão de entrega por country_code definido em jurisdiction_rule. Integração com operadores logísticos por country_code.

> **Status de evidência:** `auditado`. Integração country_pack definida. Operadores logísticos definidos para CO (Wompi/Davivienda) e MX (Stripe/Konekta). Seed demo es-CO disponível.

> **Status de preparação:** `desbloqueado` (G-TENANT cumplicado, country_pack definido, definidos country_code dinámicos). G-TENANT está `cumplido` (validación de IDs, cross-tenant tests). Fuente canónica única del estado: [decisoes-autonomas.md §Canonización](../../archive/2026-12/programa/gates/decisoes-autonomas.md).

> **Jurisdição aplicável:** `CO` (implementación actual). Expansión prevista para América Latina, exceto Brasil (fora do sistema, D-O1); ver sección Requisitos no funcionales y Fora de escopo (D-7).

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: Ley 1581, DIAN, Wompi, COP, America/Bogota, NIT, es-CO, Davivienda; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

> **Público:** operador logístico, admin_ph, residente, consumidor final. Seed demo es-CO.

## 1. Escopo

| item | in/out | owner_if_out | source |
|---|---|---|---|
| Registro de envios por country_code | in | — | M4-R001 |
| Validación de formato de documento por country_code | in | — | M4-R002 |
| Integración con operadores logísticos por country_code | in | — | M4-R003 |
| Seguimiento de envío en tiempo real por country_code | in | — | M4-R004 |
| Corte de caja con validación de country_code | in | — | M4-R004 |

Público: operador logístico, admin_ph, residente, consumidor final.

## 1. Integrações Country Pack

> **Integração country-agnóstico + country packs isolados:**
>
> - **Núcleo:** código country-agnóstico, sin `if (country === 'CO')` esparcido
> - **Country packs:** `country_packs/CO/` y `country_packs/MX/` con configuraciones aisladas
> - **Lookup dinámico:** `countryCode` → `jurisdictionRule` → rules por `countryCode`
> - **Nuevo país:** `cp -r country_packs/CO country_packs/<NOVO>` (cero cambio en el núcleo)
>
> **Artefactos CO (concluído):**
> - `country_packs/CO/holiday_calendar.json` - 12 feriados nacionales/religiosos
> - `country_packs/CO/currency.json` - COP, `#,##0.00 ₡`
> - `country_packs/CO/timezone.json` - America/Bogota, UTC-05:00
> - `country_packs/CO/locale.json` - es-CO, formatos DD/MM/YYYY
> - `country_packs/CO/document_types.json` - CC (7-10 dígitos), NIT, CE
> - `country_packs/CO/payment_providers.json` - Wompi activo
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
> **Integración en M4:**
> - **M4-R001 a M4-R004:** Envíos con validación de country_code, lookup en jurisdiction_rule
> - **Operadores logísticos:** Wompi (CO), Stripe/Konekta (MX)
> - **Formato de documento:** CC, NIT, CE (CO) / RFC, CURP (MX)

## 2. Partes, atores y permisos

| parte | interesses | direitos | deveres | vê | decide | paga | contesta |
|---|---|---|---|---|---|---|---|
| Operador logístico | entrega a tiempo, rastreo | manter dados actualizados, códigos de país válidos | códigos de país válidos, nunca edición silenciosa | envío, country_code | cadastro e publicação de country_code | assinatura GestiaPH (M60) | via SAC/contrato |
| Adminstradora (admin_ph) | controle de envios, corte de caja | manter dados actualizados, corte de caja | coeficiente con versión nova, nunca edición silenciosa | envío, country_code | cadastro e publicação de country_code | assinatura GestiaPH (M60) | via SAC/contrato |
| Residente (não proprietário) | rastreio de envío | ver próprio envío | dados verdadeiros | próprio envío | — | cota se o contrato o obriga (fora do M4) | PQRS/SAC |

## 3. Integrações com Outros Módulos

> **Consumidores diretos:**
> - **M1 (directorio):** rastreio de envios vinculados a unidades e coeficientes
> - **M8 (cartera):** corte de caja com validação de envios e coeficiente
> - **M13 (fiscal):** validação de IDs fiscais para envios internacionais
> - **M35 (finanzas-conciliacion):** reconciliação de envios, corte de caixa
> - **M39 (analitica-reportes):** relatórios de envios por country_code
>
> **Integraes indiretas:**
> - **Platform/billing:** migration de validação hardcoded → country_pack lookup
> - **Finance:** rules de envios migration para jurisdiction_rule

## 4. Testing Cross-Tenant

> - T-1 through T-10: tests de validação de country_code por countryCode dinâmico
> - Tests cross-tenant validam isolation por countryCode
> - Nenhum teste usa `if (country === 'CO')` diretamente
> - Suite API em Postgres 16: 455 pass, 0 fail, 7 skip

## 5. Risco e Fora de Escopo

> - **Risco:** confirmação do advisor legal sobre formatos de country_code para países adicionais
> - **Fora de escopo:** Brasil (D-O1), formatos de country_code não latinos
> - **Depósito:** expansão para América Latina mantendo padrão country_pack

## 5. Backlog Executável

> **Épica:** E1 (logística e envios, GO condicionado)
>
> | ID | Título | Prioridade | Owner | Status |
> |----|------|-----------|-------|--------|
> | M4-1 | Validación de country_code por countryCode dinâmico | P1 | SD | Concluído |
> | M4-2 | Integração country_pack lookup | P0 | SD | Concluído |
> | M4-3 | Operadores logísticos (Wompi/Stripe) | P1 | SD | Concluído |
> | ... | ... | ... | ... | ... |
> | M4-10 | Documentación completa | P0 | SD | Concluído |
>
> **Backlog futuro (country_pack expansion):**
> - M4-11: Adicionar country_pack PE (formatos adaptados)
> - M4-12: Adicionar country_pack AR (validación de IDs)
> - M4-13: Migrar validação hardcoded → country_pack lookup

---

**Fonte:** DOC-STD-001 · M4-paqueteria · Atualizado 2026-12-17 · SD · P1

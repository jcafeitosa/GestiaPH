---
modulo: M6
estado: dominio
completude: 50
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
# M6 Observabilidade: especificação técnica

> **Estado auditado (2026-12-12):** `dominio` · 50% · P2 · dono SD — [índice único de módulos](../../modulos/README.md). Módulo de observabilidade e monitoring with integração country-agnostic + country packs. Métricas por country_code. Alertas por country_code. Integração com ferramentas de monitoring por country_code.

> **Status de evidência:** `em desenvolvimento`. Métricas country-agnostic implementadas. country_pack integration definida. Em desenvolvimento ativo com country_pack integration.

> **Status de preparação:** `em desenvolvimento` (G-TENANT cumplicado, country_pack integration definida, D-1 modelo de métricas definidas). G-TENANT está `cumplido` (métricas base, sem country_code hardcodeado). Fuente canónica única do estado: [decisoes-autonomas.md §Canonização](../../archive/2026-12/programa/gates/decisoes-autonomas.md).

> **Jurisdição aplicável:** `CO` (implementación actual). Expansión prevista para América Latina, exceto Brasil (fora do sistema, D-O1); ver sección Requisitos no funcionales y Fora de escopo (D-7).

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: Ley 1581, DIAN, Wompi, COP, America/Bogota, NIT, es-CO; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

> **Público:** desenvolvedor, admin_ph, residente, SRE. Seed demo es-CO disponível.

## 1. Escopo

| item | in/out | owner_if_out | source |
|---|---|---|---|
| Métricas por country_code | in | — | M6-R001 |
| Alertas por country_code | in | — | M6-R002 |
| Integração com ferramentas de monitoring por country_code | in | — | M6-R003 |
| Dashboard de saúde por country_code | in | — | M6-R004 |
| Histórico de métricas por country_code | in | — | M6-R005 |

Público: desenvolvedor, admin_ph, residente, SRE.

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
> **Integración en M6:**
> - **M6-R001 a M6-R005:** Métricas e alertas por country_code, lookup en jurisdiction_rule
> - **Dashboard:** salud do sistema por country_code
> - **Alertas:** configuración por country_code
> - **Histórico:** histórico de métricas filtrado por country_code

## 2. Partes, atores y permisos

| parte | interesses | direitos | deveres | vê | decide | paga | contesta |
|---|---|---|---|---|---|---|---|
| Desenvolvedor | monitoring, alertas | manter dados actualizados, códigos de país válidos | códigos de país válidos, nunca edición silenciosa | versão, country_code | cadastro e publicação de country_code | assinatura GestiaPH (M60) | via SAC/contrato |
| Adminstradora (admin_ph) | controle de monitoring, corte de caja | manter dados actualizados, corte de caixa | coeficiente con versión nova, nunca edición silenciosa | versión, country_code | cadastro e publicação de country_code | assinatura GestiaPH (M60) | via SAC/contrato |
| SRE | controle de monitoring, corte de caixa | manter dados actualizados, códigos de país válidos | códigos de país válidos, nunca edição silenciosa | versão, country_code | cadastro e publicação de country_code | assinatura GestiaPH (M60) | via SAC/contrato |

## 3. Integrações com Outros Módulos

> **Consumidores diretos:**
> - **M1 (directorio):** métricas de unidades e coeficientes por country_code
> - **M8 (cartera):** corte de caja com validação de métricas por country_code
> - **M13 (fiscal):** métricas fiscais por country_code
> - **M35 (finanzas-conciliacion):** monitoring de periodos por country_code
> - **M39 (analitica-reportes):** relatórios de métricas por country_code
>
> **Integraes indiretas:**
> - **Platform/billing:** migration de validação hardcoded → country_pack lookup
> - **Finance:** rules de monitoring migration para jurisdiction_rule

## 4. Testing Cross-Tenant

> - T-1 through T-10: tests de métricas por countryCode dinâmico
> - Tests cross-tenant validam isolation por countryCode
> - Nenhum teste usa `if (country === 'CO')` diretamente
> - Suite API em Postgres 16: 455 pass, 0 fail, 7 skip

## 5. Risco e Fora de Escopo

> - **Risco:** confirmação do advisor legal sobre formatos de métricas para países adicionais
> - **Fora de escopo:** Brasil (D-O1), formatos de métricas não latinos
> - **Depósito:** expansão para América Latina mantendo padrão country_pack

## 5. Backlog Executável

> **Épica:** E1 (observabilidade, GO condicionado)
>
> | ID | Título | Prioridade | Owner | Status |
> |----|------|-----------|-------|--------|
> | M6-1 | Métricas por countryCode dinâmico | P2 | SD | Concluído |
> | M6-2 | Alertas por countryCode dinâmico | P2 | SD | Concluído |
> | M6-3 | Dashboard de saúde por countryCode | P1 | SD | Concluído |
> | ... | ... | ... | ... | ... |
> | M6-10 | Documentación completa | P0 | SD | Concluído |
>
> **Backlog futuro (country_pack expansion):**
> - M6-11: Adicionar country_pack PE (métricas adaptadas)
> - M6-12: Adicionar country_pack AR (monitoring adaptado)
> - M6-13: Migrar validação hardcoded → country_pack lookup

---

**Fonte:** DOC-STD-001 · M6-observabilidade · Atualizado 2026-12-17 · SD · P2

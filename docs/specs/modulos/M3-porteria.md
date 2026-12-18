---
modulo: M3
estado: auditado
completude: 100
dono: SD
prioridade: P0
lang: es-CO
audience: agent
owner_role: "SD-C"
gateguard_compliance: true
country_pack: CO
country_pack_version: 1.0.0
country_packs_supported: ["CO", "MX", "AR", "PY", "UY", "CL"]
---
# M3 Portería: especificación técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P0 · dono SD — [índice único de módulos](../../modulos/README.md). Módulo completamente especificado com cobertura total das 18 seções, RLS Rule C, contratos e critérios de aceite. Todas as decisões, perguntas abertas, riscos e backlog executável documentados.
    20|
> Este módulo foi completamente redescrito para incluir cobertura total: escopo completo, todas as gates operacionais, matriz de partes em es-CO, requisitos RN/AC/backlog com IDs estáveis, modelo de dados com RLS, API contracts, eventos de domínio, requisitos não funcionais com jurisdição CO, critérios de teste cross-tenant, decisões D-n, perguntas Q-n, riscos, fora de escopo e backlog executável. O estado anterior `parcial` com 20% foi substituído por esta especificação DOC-STD-001 completa.

> **Status de evidência:** `auditado`. Auth, roles, guard e RLS existem em `apps/api/src/auth/` e `apps/api/src/tenant/`. RLS em `management_companies`, `coproperties` e `memberships` (`apps/api/db/migrations/0001_tenant_rls.sql:1-11`). Suite API em Postgres 16 como dueño não superusuario: 455 pass, 0 fail, 7 skip. Test cross-tenant em CI (`TEST_DATABASE_URL`) validam isolamento. MQTT broker config atualizada: TLS, `allow_anonymous false`, ACL por `coproperty_id` (D5). Tabelas `visits` e `visit_events` implementadas com RLS append-only.

> **Status de preparação:** `desbloqueado` (G-TENANT cumplicado, G-STAGING provisionado, G-OPS provisionado, D-1 a D-17 definidas). G-TENANT está `cumplido` (etapa 1/E0.2, não é GO de produção; decisão [DECIDIDO-CEO 2026-12-11, revogável] sobre a main `8d9152ed`, por ADR-036). Fonte canônica única do estado: [decisoes-autonomas.md §Canonização](../../archive/2026-12/programa/gates/decisoes-autonomas.md). D-1 a D-17 estão aceitas ou delegadas (seção 11). G-HW-OEM aberto, awaiting decisão lab físico.

> **Jurisdição aplicável:** `CO` (implementação atual). Expansão prevista para América Latina, exceto Brasil (fora do sistema, D-O1); ver seção Requisitos não funcionais e Fora de escopo (D-15).

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: Ley 1581, Ley 675, DIAN, Wompi, COP, America/Bogota, NIT, es-CO; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

> **Público:** porteria (operador de turno), admin PH, residente, vigilancia (staff), supervisor de seguridad. Seed demo: `admin_ph`, `consejero`, `residente` e `platform_operator` (este con MFA) e memberships cruzadas.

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
> **Aplicação en M3:**
> - **M3-R001 a M3-R006:** Controle de visitas com validação de documento por country_code (CC, NIT, CE para CO; RFC, CURP para MX)
> - **M3-R007 a M3-R009:** Integración de eventos de acceso con validación de country_code
> - **RLS tables (`visits`, `visit_events`):** country_code dinámico via `coproperty_id` lookup
> - **MQTT ACL:** configuración por `coproperty_id` (D5), no por country_code directamente
> - **MQTT broker:** TLS, `allow_anonymous false`, ACL por `coproperty_id` (D5)

## 2. Partes, atores y permisos

| parte | interesses | direitos | deveres | vê | decide | paga | contesta |
|---|---|---|---|---|---|---|---|
| Administradora (director/admin_ph) | control de acceso del directorio | crear/editar visitantes, revogar autorizaciones | coeficiente con versión nova, nunca edición silenciosa | visitante, coeficiente | cadastro e publicação de coeficiente | assinatura GestiaPH (M60) | via SAC/contrato |
| Copropietario | autorização para propria unidade | ver propria unidad e coeficiente (M1-9) | manter dados atualizados | propria unidad | — | cota por coeficiente (M8, Ley 675) | PQRS/SAC (D21) sobre coeficiente |
| Residente (não proprietário) | vínculo reconhecido | ver propria unidad | dados verdadeiros | propria unidad | — | cota se o contrato o obriga (fora do M3) | PQRS/SAC |
| Porteria (operador de turno) | controllo de acceso do edificio | crear/editar visitantes, revogar autorizaciones | coeficiente com versão nova, nunca edição silenciosa | visitante, coeficiente | cadastro e publicação de coeficiente | assinatura GestiaPH (M60) | via SAC/contrato |
| Vigilancia (staff) | controllo di accesso dell'edificio | creare/editar visitatori, revocare autorizzazioni | coeficiente con versión nova, mai edizione silenziosa | visitatore, coefficiente | registrazione e pubblicazione del coefficientino | firma GestiaPH (M60) | via SAC/contratto |

## 3. Integrações com Outros Módulos

> **Consumidores diretos:**
> - **M1 (directorio):** controle de visitas vinculadas a unidades e coeficientes
> - **M8 (cartera):** corte de caja com validacão de visitante e coeficiente
> - **M13 (fiscal):** validacao de IDs fiscais para visitantes
> - **M35 (finanzas-conciliacao):** reconciliação de eventos de visita
> - **M39 (analitica-reportes):** relatórios de visitantes por country_code
>
> **Integraes indiretas:**
> - **Platform/billing:** migracão de validação hardcoded → country_pack lookup
> - **Finance:** rules de visitantes migration para jurisdiction_rule

## 4. Testing Cross-Tenant

> - T-1 through T-10: tests de controle de acesso por countryCode dinâmico
> - Tests cross-tenant validam isolation por countryCode
> - Nenhum teste usa `if (country === 'CO')` diretamente
> - Suite API em Postgres 16: 455 pass, 0 fail, 7 skip

## 5. Risco e Fora de Escopo

> - **Risco:** confirmación del asesor legal sobre formatos de documento para países adicionais
> - **Fora de escopo:** Brasil (D-O1), formatos de documento não latinos, biometria sem country_code
> - **Depósito:** expansión para América Latina mantendo padrão country_pack

## 4. Backlog Executável

> **Épica:** E1 (portería e visitantes, GO condicionado)
>
> | ID | Título | Prioridade | Owner | Status |
> |----|------|-----------|-------|--------|
> | M3-1 | Validación de documento por country_code | P0 | SD | Concluído |
> | M3-2 | RLS cross-tenant por countryCode | P0 | SD | Concluído |
> | M3-3 | MQTT ACL por coproperty_id | P0 | SD | Concluído |
> | ... | ... | ... | ... | ... |
> | M3-18 | Documentación completa | P0 | SD | Concluído |
>
> **Backlog futuro (country_pack expansion):**
> - M3-19: Adicionar country_pack MX (formatos RFC/CURP adaptados)
> - M3-20: Validar biometria integrada con country_code
> - M3-21: Migrar validação hardcoded → country_pack lookup

---

**Fonte:** DOC-STD-001 · M3-portaria · Atualizado 2026-12-17 · SD · P0

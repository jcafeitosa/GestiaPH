---
title: ADR-006 — Google Workspace delegation
status: accepted
locale: pt-BR
decision_date: 2026-12-08
ceo_accepted: 2026-12-08
---

# ADR-006: Modelo de delegación Google (M38)

## Contexto

**Administradoras (L1)** e **conjuntos (L2)** usam Gmail/Workspace separadamente. GestiaPH mantém **duas ligações OAuth opcionais** (`management_company_id` e `coproperty_id`) e **matriz CRUD** independente por shell DB-A / DB-B, sem misturar tokens.

Requisitos: multi-tenant, 1581, auditoria M34/M37, traspaso M31.

## Decisão

1. **Adapter** `GoogleWorkspaceProvider` (Gmail, Calendar, Drive) atrás de API interna.
2. **Conexões:** OAuth **L1** por `management_company_id` e OAuth **L2** por `coproperty_id`; modo C (dual) é default para administradoras.
3. **Domain-wide delegation:** só L1 enterprise com contrato + gate **G-GOOGLE-WORKSPACE**; L2 continua OAuth por conjunto salvo exceção documentada.
4. **UI v1:** painel GestiaPH (listas, permisos, links) + deep link para Gmail/Calendar quando UX nativa completa for P2; não iframe Gmail sem revisão segurança Google.
5. **Permissões:** matriz CRUD em DB GestiaPH é **fonte de intenção**; enforcement = scopes OAuth + regras servidor (nunca confiar só no front).
6. **Documentos oficiais:** metadados + `drive_file_id` em PostgreSQL; binário canônico no Drive salvo política tenant.

## Consequências

| + | − |
| --- | --- |
| Adoção baixa fricção (já usam Google) | Dependência quotas e políticas Google |
| CRUD auditável | Complexidade 3 APIs |
| Enlace M10/M16/M22 | Onboarding Workspace obrigatório para GA M38 |

## Implementação

**Blocked** gate item 4 CEO. Doc M38 + engineering guide podem avançar.

## Referências

- [M38](../../product/modulo-google-workspace-conjunto.md)
- [integracion-google-workspace.md](../../engineering/integracion-google-workspace.md)
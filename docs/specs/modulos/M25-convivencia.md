# M25 Convivencia y sanciones: spec técnica
Status: `spec-only`. Não há módulo de convivência, comparendos, multas ou comité. Evidência: nenhuma rota de convivência em `apps/api/src/app.ts`; nenhuma tabela. A única referência de código é o roteamento de PQRS: `routeForPqrsType("PQRS-DEN")` retorna `M25` (`apps/api/src/modules/operations/routing.ts:3`, `:22`). Isso é rótulo de roteamento, não o módulo.
Gates:
- G-LEGAL-OPS: abierto; tipos de expediente, comparendos e multas só com acta; bloqueia GA M22 e M25 (`docs/programa/critico-consolidado.md:43`, `:123`).
- G-LEGAL-PQRS: abierto/en progreso; denúncia roteada a M25 depende da matriz (`critico-consolidado.md:30`).
- G-TENANT: abierto; bloqueia GA.

Fontes:
- [Convivencia y sanciones](../../product/modulo-convivencia-sanciones.md) (accepted)
- [Comité de convivencia workflow](../../product/modulo-comite-convivencia-workflow.md) (extensão M25, G-LEGAL-OPS)
- [Matriz PQRS](../../product/matriz-pqrs-tipos-plazos.md) (`PQRS-DEN` → M25)
- [Catálogo de módulos](../../programa/catalogo-modulos.md) (M25 = Convivencia y sanciones, P2, E6 ext.)

## Escopo
- Entra: manual de convivencia, registro de comparendos, expediente de convivencia, multas apenas por acta aprovada.
- Não entra: cobrança de multa em cartera sem acta (G-LEGAL-OPS), decisão jurídica automática.
- Público: P-COP (comité y consejo), P-ADM (operación), residente (consulta).

## Atores e permissões
- RBAC real: nenhum para convivencia. Não existem `miembro_comite_convivencia` nem `presidente_comite_convivencia` em `apps/api/src/auth/roles.ts`.
- RBAC planejado: comité de convivencia com papel próprio; consulta de manual por residente.

## Capacidades
1. Publicar manual de convivencia versionado. Não implementado.
2. Registrar comparendo com tipo, unidad y hechos. Não implementado.
3. Abrir expediente de convivencia com etapas y plazos (sujeito à G-LEGAL-OPS). Não implementado.
4. Vincular multa ao acta de consejo aprobada; sem acta, não se gera cobrança. Não implementado.
5. Derivar denúncia desde PQRS `PQRS-DEN` (roteamento existente em `routing.ts:22`) sem criar expediente automático. Parcial: só o rótulo de roteamento.

## Modelo de dados
- Sem tabela. Planejado: `convivencia_manual`, `comparendo`, `expediente`, `sancion`. Nenhuma existe em `apps/api/src/db/schema.ts`.

## API e contratos
- Não implementado. Nenhuma rota em `apps/api/src/app.ts`; nenhum contrato em `packages/contracts/src/`.
- `RoutedModule` inclui `"M25"` (`apps/api/src/modules/operations/routing.ts:3`), contrato `pqrsSchema` `routed_to` (`packages/contracts/src/operations.ts:16-28`).

## Integrações y eventos
- Planejado: vínculo com governance/aprobaciones (M36) para multa com acta. Não implementado.

## Estado real no repo (evidência)
- Sem código de M25 além do rótulo de roteamento (`routing.ts:22`).
- Nenhuma seed ou fixture de comparendo ou expediente em `apps/api/src/modules/domain/dev-fixtures.ts`.

## Critérios de aceite para desenvolvimento
- Teste: multa não gera cobrança sem acta aprobada.
- Teste: `PQRS-DEN` continua roteando a M25 e não cria expediente automático.
- Teste: comparendo não é visível para residentes de outra `coproperty_id`.
- Teste: texto de comparendo não contém sanción prometida sem base legal aprovada.

## Riscos e dependências
1. Tipos de expediente, plazos y multas sem revisão de abogado (G-LEGAL-OPS).
2. Dependência de M36 (aprobaciones) para acta de multa.
3. Matriz PQRS sem validação (G-LEGAL-PQRS).

## Fora de escopo nesta fase
- Cobrança de multa, juicio, decisiones automáticas, comité sin acta.

## Backlog
- M25-1: tablas de manual, comparendo, expediente, sanción con RLS. Épica E6 ext. Depende de G-TENANT.
- M25-2: regla "multa solo con acta aprobada" en M36. Épica E6 ext. Depende de G-LEGAL-OPS.
- M25-3: roles de comité de convivencia en `auth/roles.ts`. Épica E6 ext.
- M25-4: derivación PQRS-DEN a expediente con humano. Épica E6 ext. Depende de G-LEGAL-PQRS.

# M26 Seguros y riesgos (pólizas, siniestros, renovaciones): spec técnica
Status: `spec-only` (sem implementação; só aparece como obligation fixture SEGURO)

Gates:
- G-LEGAL-OPS: abierto (`docs/programa/critico-consolidado.md:43`); o doc M26 também o cita (`modulo-seguros-riesgos.md:47`). Divergência: o gate lista "GA M22, M25", sem M26. Revisão de abogado pendente.
- G-TENANT: abierto; bloqueia GA E1–E6 (`critico-consolidado.md:80`).
- Sem gate próprio para M26 em `critico-consolidado.md`. Catálogo (M26, E6 ext.) não lista gate.

Fontes:
- [modulo-seguros-riesgos.md](../../product/modulo-seguros-riesgos.md): `module_id: M26`, `capa: B-C`, `prioridad_demo: P2`.
- [catalogo-modulos.md](../../programa/catalogo-modulos.md) Tabla maestra, M26 (linha 63): Pólizas, siniestros, renovaciones; Web; P2; E6 ext.
- Relacionados: M21, M23, M24, M22, M13, M44.

## Escopo
Entra (spec): registro de pólizas (aseguradora, número, cobertura, vigencia, prima, deducible); alertas de renovación a 90, 60 y 30 días; registro de siniestros; matriz de riesgos.

Não entra nesta fase:
- Cálculo de cobertura o garantía de cobertura (o doc proíbe prometerla).
- Cotización de seguros (fora de escopo, ver doc).
- Pólizas de proveedores (ficam em M24, com referencia a M26).

Público: administración y consejo.
Shell: DB-B/DB-D não atribuído a M26 em `catalogo-modulos.md`. Não invento.

## Atores e permissões
- Real: não há rota de M26.
- Planejado: administración registra pólizas; consejo recibe alertas (roles não definidos no doc). Não implementado.

## Capacidades (lista numerada, cada uma testável)
1. Planejado: registrar `Policy` con aseguradora, número, cobertura, vigencia (`start`, `end`), prima y deducible.
2. Planejado: alerta de renovación a 90, 60 y 30 días antes de `end`.
3. Planejado: registrar `Claim` (siniestro) vinculado a una `Policy`.
4. Planejado: matriz de riesgos por área.
5. Planejado: renovación crea un nuevo registro de `Policy`, sin sobrescribir la anterior.
6. Planejado: póliza vencida sin renovación genera obligación en M44 (`SEGURO`).

## Modelo de dados
- Real: sem tabela. `apps/api/src/db/schema.ts` sem entidades de seguro.
- Fixture: `obl-001` "Renovación póliza todo riesgo" com `area: SEGURO` (`apps/api/src/modules/domain/dev-fixtures.ts:174-191`). Não é entidade de M26; só obligation.
- Enum `area` de obligation inclui `SEGURO` (`dev-fixtures.ts:32-39`; `packages/contracts/src/operations.ts:3-12`).
- Planejado (doc): `Policy`, `Claim`, `RiskMatrix`. Sem schema.

## API e contratos
- Não implementado. Nenhuma rota `/v1/policies`, `/v1/claims` em `apps/api/src/app.ts`.
- Contratos: não existe `packages/contracts/src/policies.ts`.

## Integrações e eventos
- Planejado: M21 (áreas conjuntas), M23, M24 (pólizas de proveedores), M22, M13 (prima como gasto), M44 (vencimientos a calendario).
- Eventos de alerta: não implementados.

## Estado real no repo (evidência)
- Sem código de M26. Grep em `apps/api/src` e `apps/web/src` por "poliza|seguro|policy|claim": só aparece `obl-001` e a enum `SEGURO`.
- Doc `modulo-seguros-riesgos.md` define o modelo; não há front matter de gate além de G-LEGAL-OPS (l.47).

## Critérios de aceite para desenvolvimento
1. Teste: póliza sin `end` o sin `prima` devuelve 400.
2. Teste: `end` anterior a `start` devuelve 400.
3. Teste: alerta se emite exactamente a 90, 60 y 30 días antes de `end`.
4. Teste: renovación crea nueva `Policy` y mantiene la anterior (historial).
5. Teste: copy de alerta no contiene promesa de cobertura (revisión de texto, no de cálculo).
6. Teste: `Claim` sin `Policy` activa devuelve 409.

## Riscos e dependências
1. Gate G-LEGAL-OPS abierto y sin vínculo claro con M26 en `critico-consolidado.md`.
2. Riesgo de promesa de cobertura en copy; revisión legal obligatoria.
3. Dependência de M44 para el calendario de vencimientos (G-OBLIGATIONS-CAL, doc cumplido).
4. Dependência de M24 para pólizas de proveedores.
5. Sin entidades reales: el enum `SEGURO` existe solo en contrato de obligation.

## Fuera de escopo nesta fase
- Cotización de seguros, cálculo de cobertura, intermediación con aseguradoras, pólizas de proveedores (M24).

## Backlog (IDs `<ID>-<n>`, entregable, épica E0–E6, dependência de gate)
- M26-1: tabla `policies` con RLS y validación de vigencia. Épica E6. Depende de G-TENANT.
- M26-2: alertas 90/60/30 vía M44 y M6. Épica E6. Depende de M44 (G-OBLIGATIONS-CAL) y G-LEGAL-OPS.
- M26-3: registro de `claims` vinculado a `policies`. Épica E6. Depende de M26-1.
- M26-4: matriz de riesgos. Épica E6. Depende de M26-1.
- M26-5: revisión legal de copy de alertas y matriz. Épica E0. Depende de G-LEGAL-OPS.

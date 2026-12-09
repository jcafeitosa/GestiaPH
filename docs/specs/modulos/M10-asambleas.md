# M10 Asambleas: spec técnica
Status: `spec-only`. Evidência: não há tabela, rota nem handler de asamblea. O único vestígio é o tipo `module_ref: "M10"` em `apps/api/src/modules/domain/dev-fixtures.ts:5-15` (`ApprovalRecord`), sem dado M10 real.
Gates:
- G-LEGAL-ASM: aberto, bloqueia GA (E5/E6). Estado divergente no próprio `docs/programa/critico-consolidado.md` (`en progreso` na linha 29; `abierto` nas linhas 84, 111 e 331). Veredicto E6 «NO-GO GA» na linha 154.
Fontes: [modulo-asambleas-copropiedad](../../product/modulo-asambleas-copropiedad.md), [integracion-firma-actas-rendicion-m10-m32](../../product/integracion-firma-actas-rendicion-m10-m32.md), [catalogo-modulos](../../programa/catalogo-modulos.md) (linhas 44 e 47, duplicadas com estados divergentes; canônico M10 = E6), [departamento-gobierno-asambleas](../../product/departamento-gobierno-asambleas.md).

## Escopo
Entra (doc): convocatoria com ordem do dia; registro de assistentes e poderes (M16); quórum por coeficiente configurável; votação por item (simples, qualificada, uninominal); acta borrador que passa a M36; enlace à rendição M32 no ordem do dia.
Não entra v1 (doc): notaría em linha, voto em blockchain, certificar validade legal da acta, substituir assembleia presencial obrigatória, streaming próprio.
Público: P-ADM, P-COP, P-RES, P-CON. Shell: DB-D (`/consejo`) e Residente (DB-E). Distinto de M17 (enquetes sem quórum legal).

## Atores e permissões
- Papéis reais definidos em `apps/api/src/auth/roles.ts:6-19` (`presidente_consejo`, `consejero`, `tesorero_consejo`, `secretario_consejo`, `admin_ph`, `copropietario`, `residente`).
- Planejado (doc): admin cria assembleia; copropietário vota; apoderado com poder M16.
- RBAC real para M10: nenhum. Não há rota de assembleia.

## Capacidades (testáveis)
1. Criar assembleia com tipo (ordinaria/extra), data e lugar ou enlace.
2. Cadastrar itens do orden del día com tipo de voto (simple, calificado, uninominal).
3. Disparar convocatoria via M6 com prazo mínimo configurável.
4. Registrar asistencia presencial ou virtual, incluindo apoderado com poder M16.
5. Calcular quórum pela soma de coeficientes presentes (fonte: M1).
6. Bloquear votação quando quórum não atingido (estado `suspended`).
7. Registrar voto por `person_id` com snapshot do coeficiente; resultado visível só aos copropietários habilitados.
8. Gerar acta borrador e enviar a M36 para firma; publicar em M16 após `completed`.
9. Exportar trilha de votos para contencioso (depende de M34).

## Modelo de dados
Sem tabela. Não existe `assembly`, `assembly_item`, `assembly_attendance`, `vote` em `apps/api/src/db/schema.ts` (apenas `managementCompanies`, `coproperties`, `memberships`) nem em `apps/api/db/migrations/`. Proposta de entidades a modelar (a definir em E6): `assembly`, `assembly_item`, `attendance`, `vote` (com `coefficient` snapshot), `acta_draft`. Todas com `coproperty_id` e RLS como as tabelas existentes (`apps/api/src/db/schema.ts:29-50`).

## API e contratos
Não implementado. Nenhuma rota `/v1/assemblies*` em `apps/api/src/app.ts`. Contratos: `packages/contracts/src/governance.ts` cobre só aprovações e rendição, não assembleia.
Único ponto de contato existente: `POST /v1/governance/approvals/:id/vote` (`apps/api/src/app.ts:130`, handler `apps/api/src/modules/governance/handlers.ts:29-52`). Não é votação de assembleia: ver M36 para o gap.

## Integrações e eventos
- M1 (unidades e coeficientes): não implementado.
- M6 (convocatoria): não implementado.
- M16 (acta, poderes): não implementado.
- M32 (aprovação de contas no ordem do dia): fixture em `dev-fixtures.ts` (`module_ref: "M32"`).
- M36 (firma da acta): fixture, ver spec M36.
- M34 (auditoria do voto): não implementado.
Eventos de domínio planejados (sem emissão real): `assembly.quorum_met`, `assembly.item_closed`, `assembly.acta_generated`.

## Estado real no repo (evidência)
- `apps/api/src/modules/governance/handlers.ts:13` `handleListApprovals`, `:29` `handleVoteApproval`: fixture em memória (`dev-fixtures.ts:130-153`).
- `apps/api/src/modules/domain/dev-fixtures.ts:325-331`: voto incrementa `votes_cast` sem identidade do votante, sem dedupe e sem coeficiente. Não serve como M10.
- `packages/contracts/src/governance.ts:3-13`: `quorum` é `double|triple|plenary`, sem coeficiente.
- Nenhum teste cobre assembleia.

## Critérios de aceite para desenvolvimento
1. Quórum calculado por coeficiente: teste com coeficientes de unidades presentes e ausentes, verificando limiar exato.
2. Votação bloqueada com quórum insuficiente: teste que tenta votar em `suspended` e recebe erro.
3. Voto único por `person_id` por item: teste de segundo voto rejeitado.
4. Snapshot do coeficiente no voto: alterar coeficiente depois não muda o voto registrado.
5. Acta só gera a M36 com `quorum_met=true`: teste negativo.
6. Isolamento RLS por `coproperty_id`: teste de leitura cruzada negada.
7. Copy de modalidade virtual e de validade legal vem de `G-LEGAL-ASM` aprovado; sem texto de certificação de validade.

## Riscos e dependências (máx 5)
1. G-LEGAL-ASM sem dictamen: copy e checklist de acta não podem ir a produção (bloqueia GA).
2. Dependência de M1 (coeficientes) e M16 (poderes): sem eles o quórum não é calculável.
3. Votação virtual: regra de identidade e de disclaimer depende de dictamen (debate-legal).
4. Duplicidade de catálogo: M10 aparece como E6 (catálogo) e E5 (critico GA). Resolver antes de planejar.
5. Acta com PII de votação individual: política de publicação pendente (`integracion-firma-actas...`).

## Fora de escopo nesta fase
Notaría, voto blockchain, streaming próprio, certificação de validade legal, assembleia com votação anônima, substituição de M17.

## Backlog (IDs `M10-<n>`)
- M10-1: modelo `assembly`/`assembly_item`/`attendance`/`vote` com RLS. Épica E6. Depende de G-LEGAL-ASM (modelo pode começar, GA não).
- M10-2: convocatoria com ordem do dia e disparo M6. E6. G-LEGAL-ASM.
- M10-3: registro de asistencia e apoderados (M16). E6. G-LEGAL-ASM.
- M10-4: cálculo de quórum por coeficiente (M1). E6. Depende de M1 implementado.
- M10-5: votação por item com snapshot e dedupe. E6. G-LEGAL-ASM.
- M10-6: geração de acta borrador e envio a M36. E6. G-LEGAL-ESIGN, G-LEGAL-ASM.
- M10-7: exportação de trilha de votos para M34. E6. G-COMPLIANCE-AUDIT.

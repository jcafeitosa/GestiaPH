# M46 Secretaría de asamblea (paquete): spec técnica
Status: `spec-only`. Evidência: doc `docs/product/modulo-secretaria-asamblea-m46.md` com 10 linhas, `status: draft`. Não há rota, tabela ou handler dedicado a secretaría. O que existe é parcial e pertence a outros módulos (ver «Estado real»).
Gates:
- G-LEGAL-ASM: aberto, bloqueia GA (herdado de M10).
- G-LEGAL-ESIGN: aberto, bloqueia GA de firma de actas (herdado de M36).
Fontes: [modulo-secretaria-asamblea-m46](../../product/modulo-secretaria-asamblea-m46.md), [catalogo-modulos](../../programa/catalogo-modulos.md) (linha 82: M46 = shell M10+M16+M38+M36, DB-D, E6 ext.), [departamento-gobierno-asambleas](../../product/departamento-gobierno-asambleas.md), [integracion-firma-actas-rendicion-m10-m32](../../product/integracion-firma-actas-rendicion-m10-m32.md).

## Escopo
Entra: shell de operação do secretário do consejo que reúne convocatoria (M10), actas (M16), agenda Google (M38) e firma de actas (M36).
Não entra: a implementação de cada módulo, que vive em M10, M16, M36 e M38.
Público: `secretario_consejo`. Shell: DB-D (`/consejo`). Perfil P-CON como consulta.

## Atores e permissões
- Papel real: `secretario_consejo` (`apps/api/src/auth/roles.ts:6-19`), incluído em `COUNCIL_SHELL_ROLES` (`apps/api/src/auth/roles.ts:25-30`).
- RBAC real para M46: o único acesso ao shell de consejo é `hasCouncilShellAccess` em `apps/api/src/modules/council/handlers.ts:19-49` e `apps/api/src/modules/governance/handlers.ts:13-52`. Não há permissão específica de secretaría.
- Planejado: secretario prepara convocatoria e actas; não vota nem firma como consejero (a firma depende de M36).

## Capacidades (testáveis)
1. Ver, em uma tela, assembleias em preparação, convocatorias enviadas e actas pendentes (depende de M10 e M16).
2. Gerar convocatoria a partir do orden del día (M10).
3. Criar acta a partir da assembleia encerrada (M16 + M10).
4. Enviar acta a firma em M36 e acompanhar estado.
5. Sincronizar agenda com Google (M38), opcional.
6. Restringir ações ao `secretario_consejo` e ao presidente, sem acesso a dados de cobranza individual.

## Modelo de dados
Sem tabela própria. Depende das entidades de M10 e M36 (ver specs correspondentes), que também não existem. Nenhuma entidade de M46 em `apps/api/src/db/schema.ts`.

## API e contratos
Não implementado. Não há rota `/v1/secretaria*`. A única rota de consejo é `GET /v1/council/dashboard-summary` (`apps/api/src/app.ts:124-126`), que devolve widgets M32/M36 em fixture e não é o shell M46.

## Integrações e eventos
- M10: não implementado.
- M16: não implementado.
- M36: fixture (`apps/api/src/modules/governance/handlers.ts`).
- M38: não implementado.
- Eventos planejados: nenhum emitido.

## Estado real no repo (evidência)
- `apps/api/src/modules/council/handlers.ts:35-47`: widgets `pending_approvals_m36`, `rendicion_period_open_m32`, `prestacion_administradora_pending`, `portal_transparencia_nivel` vêm de `dev-fixtures.ts`. Fixture em memória, sem tabela.
- `apps/api/src/modules/governance/handlers.ts:54-73`: status de rendição (fixture).
- Nenhum teste cobre secretaría.

## Critérios de aceite para desenvolvimento
1. Só `secretario_consejo` (e o presidente, por política) vê o shell M46: teste de 403 para `copropietario` e `residente`.
2. Secretario não consegue votar ou firmar como consejero: teste em M36 com papel `secretario_consejo` como firmante negado.
3. Acta criada por M46 fica em estado borrador até M36 concluir: teste de transição.
4. Nenhum dado de cobranza individual aparece no shell: teste de payload.

## Riscos e dependências (máx 5)
1. M46 é agregador: depende de M10, M16, M36 e M38 estarem implementados. Hoje nenhum está.
2. Duplicidade de papel: `secretario_consejo` e `presidente_consejo` com poderes sobrepostos; definir matriz.
3. G-LEGAL-ASM e G-LEGAL-ESIGN bloqueiam GA.
4. Catálogo indica E6 ext.; o doc é draft de 10 linhas. Escopo insuficiente para estimar.

## Fora de escopo nesta fase
Implementação de M10, M16, M36, M38; sincronização Google; redação assistida de actas (R55, pós-piloto).

## Backlog (IDs `M46-<n>`)
- M46-1: definir matriz de permissões do `secretario_consejo` vs `presidente_consejo`. E6. Dependência: decisão de produto.
- M46-2: shell DB-D «secretaría» com lista de assembleias e actas (depende de M10-1 e M16). E6.
- M46-3: fluxo convocatoria → acta → M36 orquestrado (depende de M10-6). E6. G-LEGAL-ASM, G-LEGAL-ESIGN.
- M46-4: integração de agenda M38. E6 ext. Depende de M38 e G-GOOGLE-WORKSPACE.

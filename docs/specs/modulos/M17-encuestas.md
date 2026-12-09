# M17 Encuestas: spec técnica
Status: `spec-only`. Não há encuestas nem votação ligera no código. Evidência: nenhuma rota `poll` ou `encuesta` em `apps/api/src/app.ts`; nenhuma ocorrência de `encuesta` ou `poll` em `apps/` ou `packages/` fora de fixtures não relacionadas.
Gates:
- G-LEGAL-ASM: abierto/en progreso; disclaimers de votação ligera antes de GA (`docs/programa/critico-consolidado.md:29`, `:84`, `:111`).
- G-TENANT: abierto; bloqueia GA E1–E6.
- G-LEGAL-OPS: abierto (se encuesta gerar sanção ou cobrança; fora de escopo por padrão).

Fontes:
- [Encuestas y votación ligera](../../product/modulo-encuestas-votacion-ligera.md) (status draft)
- [Asambleas copropiedad](../../product/modulo-asambleas-copropiedad.md) (fronteira com M10, G-LEGAL-ASM)
- [Catálogo de módulos](../../programa/catalogo-modulos.md) (M17 = Encuestas, P2, E6 ext., G-LEGAL-ASM)

## Escopo
- Entra: encuesta de opinión e votación ligera fora de asamblea, com resultado agregado.
- Não entra: votación de asamblea com quórum e acta (M10), firma de actas (M36), decisiones con efecto jurídico.
- Público: residente e copropietario (votar), administrador (crear), consejo (crear e ver resultado).

## Atores e permissões
- RBAC real: nenhum (não há rota).
- RBAC planejado: crear por `admin_ph` e `presidente_consejo`; votar por `residente` e `copropietario`, uma vez por unidad.

## Capacidades
1. Crear encuesta con pregunta, opciones y fecha de cierre. Não implementado.
2. Votar una vez por unidad. Não implementado.
3. Ver resultado agregado sin identificar voto individual. Não implementado.
4. Cerrar encuesta automáticamente por fecha. Não implementado.
5. Marcar la encuesta como "no vinculante" en el texto mostrado (requisito del disclaimer de G-LEGAL-ASM). Não implementado.

## Modelo de dados
- Sem tabela. Planejado: `poll`, `poll_option`, `poll_vote` (unique por `poll_id` + `unit_id`). Nenhuma existe em `apps/api/src/db/schema.ts`.

## API e contratos
- Não implementado. Nenhuma rota e nenhum contrato em `packages/contracts/src/`.

## Integrações e eventos
- Planejado: aviso ao conjunto ao abrir encuesta via M6 (`docs/engineering/plataforma-comunicaciones-notificaciones-eventos.md`). Não implementado.

## Estado real no repo (evidência)
- Sem código. A única votação existente é `castApprovalVote` em `apps/api/src/modules/domain/dev-fixtures.ts:321`, que pertence a aprovações de governance (M36), não a encuestas.
- Fixture: nenhuma para encuestas.

## Critérios de aceite para desenvolvimento
- Teste: segundo voto da mesma unidad é rejeitado.
- Teste: resultado agregado não expõe `unit_id` por opção.
- Teste: encuesta cerrada rejeita votos.
- Teste: texto de la pantalla contiene disclaimer "no vinculante" aprobado por Legal (G-LEGAL-ASM).

## Riscos y dependencias
1. Disclaimer e fronteira con asamblea sin dictamen (G-LEGAL-ASM).
2. Votación sin autenticación fuerte puede sustituir asamblea; requiere revisión de identidad por unidad.
3. Depende de M1 (unidad y persona) y de M2 (roles reales).

## Fora de escopo nesta fase
- Quórum, acta, firma, votación con efecto de decisión de asamblea (M10).

## Backlog
- M17-1: tabelas `poll`, `poll_option`, `poll_vote` con RLS. Épica E6 ext. Depende de M1-1 y G-TENANT.
- M17-2: alta de encuesta y voto único por unidad. Épica E6 ext.
- M17-3: resultado agregado sin identificación individual. Épica E6 ext.
- M17-4: disclaimer aprobado en pantalla. Épica E6 ext. Depende de G-LEGAL-ASM.

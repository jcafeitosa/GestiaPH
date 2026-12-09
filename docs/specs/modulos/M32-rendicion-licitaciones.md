# M32 Rendición de cuentas y licitaciones: spec técnica
Status: `fixture`. Evidência: rendição (`getRendicionOpenPeriod`), aprovações de rendição e widget de transparência são dados em memória (`apps/api/src/modules/domain/dev-fixtures.ts:155-162`, `:334-343`, `:510-513`). Licitação e cotização não têm handler: `apps/api/src/modules/procurement/handlers.ts:4-21` é só o stub de M43 (`GET /v1/public/vendor-bids/:token`), que devolve `_note: "Stub E1"`.
Gates:
- G-ACCOUNTABILITY: divergente no próprio `docs/programa/critico-consolidado.md`: `doc cumplido` (linha 72) vs `en progreso` (linha 124). Bloqueia GA de M32 pendente de dictamen Legal.
- G-LEGAL-ASM: aberto, afeta aprovação de contas em assembleia (M10).
- G-FISC: `en progreso` (linha 31), afeta NIIF M13 usado na rendição.
Fontes: [modulo-rendicion-cuentas-licitaciones](../../product/modulo-rendicion-cuentas-licitaciones.md), [plantillas-rendicion-m32](../../product/plantillas-rendicion-m32.md), [matriz-portal-transparencia-m32](../../product/matriz-portal-transparencia-m32.md), [matriz-portal-transparencia-administradora-l2](../../product/matriz-portal-transparencia-administradora-l2.md), [integracion-firma-actas-rendicion-m10-m32](../../product/integracion-firma-actas-rendicion-m10-m32.md), [catalogo-modulos](../../programa/catalogo-modulos.md) (linha 69: E4 ext.).

## Escopo
Entra: subdomínio `accountability` (Parte A rendição do conjunto, Parte C prestação da administradora) e `procurement` (Parte B cotização e licitação); plantillas T-A-MEN, T-A-TRI, T-A-ANU, T-A-EXT, T-C-TRI, T-C-ANU; portal de transparência L3 em três níveis; umbrales UM_MENOR e UM_LICITACION.
Não entra: subasta inversa (roadmap, GAP-17), portal de proveedor completo (M43), contabilidade (M13).
Público: P-ADM, P-CON, P-AUTO (Parte C), P-RES (portal). Shell: DB-B `/admin`, DB-C `/contador`, DB-D `/consejo`, DB-A `/director`, DB-E residente `/transparencia`.

## Atores e permissões
- Papéis reais: `admin_ph`, `accountant`, `presidente_consejo` e demais de `COUNCIL_SHELL_ROLES`, `revisor_fiscal`, `director`, `residente` (`apps/api/src/auth/roles.ts:6-35`).
- RBAC real: `GET /v1/governance/rendicion-status` aceita council, `admin_ph`, `revisor_fiscal` (`apps/api/src/modules/governance/handlers.ts:54-73`). Não há rota de escrita de rendição nem de licitação.
- Planejado: solo `admin_ph` publica borrador; consejo aprova Parte A e C; proveedor cotiza por token (M43); residente lê portal conforme nível.

## Capacidades (testáveis)
1. Abrir período de rendição (mensal, trimestral, anual) com estados `borrador`, `pendiente_consejo`, `pendiente_asamblea`, `aprobada`, `observada`.
2. Compor paquete automático a partir de M13, M8, M24, M23, M26, M5 e M33.
3. Bloquear publicação se conciliação M35 estiver em vermelho sem waiver registrado.
4. Bloquear publicação de `aprobada` sem firma M36 `completado`.
5. Escolher umbral de licitação conforme `UM_MENOR` e `UM_LICITACION` editáveis por acta.
6. Criar processo de licitação com estados `borrador` → `publicada` → `recepcion_cotizaciones` → `evaluacion` → `adjudicacion_pendiente` → `adjudicada` | `desierta` | `anulada`.
7. Ocultar ofertas até `fecha_cierre` em sobre fechado; auditar quem abre sobre.
8. Calcular matriz ponderada (precio 40, plazo 20, experiencia 15, garantías 15, sostenibilidad 10) e bloquear voto de quem declarou conflito.
9. Publicar no portal L3 conforme nível `mínimo`, `estándar` ou `ampliado`, sem nómina individual.

## Modelo de dados
Sem tabela. Fixtures em memória: `RendicionPeriod` (`dev-fixtures.ts:17-22`), `ApprovalRecord` com `module_ref: "M32"` (`:130-153`), `portalTransparenciaNivel` (`:510`, retorna `"estandar"` só para o conjunto de fixture). `apps/api/src/db/schema.ts` não tem tabela de rendição, licitação, oferta ou matriz. Entidades a modelar: `accountability_period`, `accountability_version`, `procurement_process`, `bid`, `bid_evaluation`.

## API e contratos
- Real (fixture): `GET /v1/governance/rendicion-status` (`apps/api/src/app.ts:133`); contrato `packages/contracts/src/governance.ts:19-23` (`rendicionStatusSchema`).
- Stub: `GET /v1/public/vendor-bids/:token` (`apps/api/src/app.ts:174`, `apps/api/src/modules/procurement/handlers.ts:4-21`), M43, não M32.
- Não implementado: CRUD de rendición, publicação, licitación, cotización, adjudicación, portal `/transparencia`.

## Integrações e eventos
- M13 NIIF, M8 cartera, M24 proveedores, M26 pólizas, M22 disputas, M23 CAPEX: não implementado.
- M10 (aprobación de cuentas en orden del día): fixture.
- M36 (firma de aprobación): fixture (`ApprovalRecord` `module_ref: "M32"`).
- M35 (conciliación semáforo): fixture (`MonthCloseSnapshot`, `dev-fixtures.ts:24-30`).
- M34 (auditoría de publicación `accountability.*.published`): não implementado.
- Eventos planejados: `accountability.period.published`, `procurement.bid.opened`, `procurement.awarded`.

## Estado real no repo (evidência)
- `apps/api/src/modules/council/handlers.ts:35-47`: widgets `rendicion_period_open_m32`, `prestacion_administradora_pending`, `portal_transparencia_nivel` (fixture).
- `apps/api/src/modules/domain/dev-fixtures.ts:155-162`: período `2025-Q3`, `status: "open"`, `prestacion_administradora_required: true`.
- `apps/api/src/modules/procurement/handlers.ts:4-21`: stub M43.
- Nenhum teste de licitação ou rendição; `apps/api/src/modules/council/council-routes.test.ts` cobre só o shell.

## Critérios de aceite para desenvolvimento
1. Publicação bloqueada sem M36 `completado`: teste de transição negada.
2. Sobre fechado: teste de que `GET` de ofertas antes de `fecha_cierre` não devolve valores a ninguém fora da comissão.
3. Conflito de interés: teste de que votante com conflito não pontua e fica em abstención.
4. Matriz: teste de soma de pesos igual a 100 e de pontuação reproduzível.
5. Umbral: teste de que compra ≥ `UM_LICITACION` exige processo formal, e < `UM_MENOR` não.
6. Portal L3: teste de que nível `mínimo` não expõe licitação adjudicada.
7. RLS por `coproperty_id`: teste de leitura cruzada negada.

## Riscos e dependências (máx 5)
1. Vazamento de ofertas antes do cierre: alto impacto; exige teste e controle de acesso antes de qualquer piloto.
2. Umbrales (3.000.000 e 15.000.000 COP) são default CEO, sem dictamen de Legal. Não prometer conformidade com Ley 675.
3. Dependências M13, M35 e M36 não implementadas; rendición depende de dados que não existem.
4. Divergência de gate: G-ACCOUNTABILITY como `doc cumplido` vs `en progreso`.
5. Nomes de subdomínio (`accountability`, `procurement`) decididos no doc, sem código.

## Fora de escopo nesta fase
Subasta inversa e e-procurement (GAP-17); portal de proveedor completo (M43); contabilidade e conciliação (M13, M35); facturación electrónica.

## Backlog (IDs `M32-<n>`)
- M32-1: modelo de período de rendición e versões com RLS; substituir fixture. E4 ext. G-ACCOUNTABILITY.
- M32-2: composição automática do paquete (M13, M8, M24). E4 ext. Depende de M13 e G-FISC.
- M32-3: fluxo de aprobación com M36 e publicação só em `completado`. E4 ext. G-LEGAL-ESIGN.
- M32-4: processo de licitación com sobre fechado e auditoría de apertura. E4 ext. G-ACCOUNTABILITY.
- M32-5: matriz ponderada e gestión de conflito de interés (M34). E4 ext. G-COMPLIANCE-AUDIT.
- M32-6: portal de transparencia L3 em três níveis. E4 ext. G-ACCOUNTABILITY.
- M32-7: prestación de la administradora (Parte C). E4 ext. Depende de M22 y M31.

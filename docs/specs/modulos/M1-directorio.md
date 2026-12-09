# M1 Directorio y onboarding: spec técnica
Status: `spec-only` (directorio de unidades, copropietarios, residentes y coeficientes não implementado). A tabela `memberships` existe (`apps/api/src/db/schema.ts:50`), mas pertence à base de M2 (acesso e roles), não ao directorio.
Gates:
- G-TENANT: abierto/en progreso (estado divergente entre tabelas, ver evidência); bloqueia GA E1–E6 (`docs/programa/critico-consolidado.md:25`, `:80`, `:109`).
- G-STAGING: abierto; condiciona E0 (`docs/programa/critico-consolidado.md:26`, `:148`).
- G-DOC-E0: cumplido (`docs/programa/critico-consolidado.md:40`); não bloqueia GA.

Fontes:
- [Empresa administradora](../../product/modulo-empresa-administradora.md) (jerarquia L1–L4: administradora, conjunto, unidad, personas)
- [Catálogo de módulos](../../programa/catalogo-modulos.md) (tabla maestra: M1 = "Directorio y onboarding", P0, E0, UX-D1)
- [Modelo departamentos por perfil](../../product/modelo-departamentos-perfil-cliente.md)

## Escopo
- Entra: entidades unidad, copropietario, residente, coeficiente mínimo, onboarding de conjunto y de personas.
- Não entra: autenticação e RBAC (M2); cartera (M8); traspaso de administradora (M31).
- Público: P-ADM (administradora), P-COP (consejo/presidente), shell DB-A/DB-B (ver `catalogo-modulos.md`).

## Atores e permissões
- Administrador: `admin_ph` (`apps/api/src/auth/roles.ts:6`, Role object).
- RBAC real: não há checagem de directorio. A única checagem real é de roles por handler em `apps/api/src/modules/operations/handlers.ts`.
- RBAC planejado: onboarding e alta de unidades restritos a `admin_ph` e `director`; consulta a `presidente_consejo`/`consejero` com leitura.

## Capacidades
1. Cadastrar unidad com `unit_code`, tipo (apartamento, local, parqueadero) e `coproperty_id`. Não implementado.
2. Vincular persona a unidad com rol (copropietario, residente). Não implementado.
3. Registrar coeficiente de copropiedad por unidad e validar que a soma não exceda o total. Não implementado.
4. Importar o directorio em lote (CSV) com relatório de erros por linha. Não implementado.
5. Listar unidades e personas de um `coproperty_id` com paginação. Não implementado.
6. Aislar cada listagem a um único `coproperty_id` (teste de fuga cross-tenant). Não implementado.

## Modelo de dados
- Real: `management_companies` (`apps/api/src/db/schema.ts:11`), `coproperties` (`:29`), `memberships` (`:50`). RLS nas migrations `apps/api/db/migrations/0001_tenant_rls.sql`.
- Não existe tabela de `unit`, `person`, `unit_membership` ou `coefficient`. Sem tabela.
- Fixture: `reservations.unit_id` é texto livre (`apps/api/src/modules/domain/dev-fixtures.ts:227`, valor `"1204"`; `apps/api/src/modules/operations/handlers.ts:166`, `:182-195`). Não há FK para unidad.

## API e contratos
- Não implementado: nenhuma rota de directorio. Em `apps/api/src/app.ts` não há `/v1/units`, `/v1/persons` ou `/v1/onboarding`.
- Contratos: não há schema de unidad/persona em `packages/contracts/src/`.

## Integrações e eventos
- Não implementado. O evento de domínio "unidad creada" está apenas previsto em `docs/engineering/plataforma-comunicaciones-notificaciones-eventos.md`, sem produtor no código.

## Estado real no repo (evidência)
- `apps/api/src/tenant/dev-store.ts:19-49`: memberships em memória (`admin_ph`, `presidente_consejo`, `consejero`, `residente`) para `DEV_COPROPERTY_A`. Fixture em memória, sem tabela de unidades.
- `apps/web`: não há página de directorio; `apps/web/src/locales/es-CO.ts:97` tem a chave `unit: "Unidad"`, somente de texto.
- Estado do gate G-TENANT: `critico-consolidado.md:25` diz "en progreso"; `:80`, `:109` e `:127` dizem "abierto". Registrar a divergência; não declarar cumprido.

## Critérios de aceite para desenvolvimento
- Teste: criar unidad em `DEV_COPROPERTY_A` não aparece em `DEV_COPROPERTY_B` (fuga zero).
- Teste: soma de coeficientes acima do total é rejeitada com erro es-CO.
- Teste: importação CSV com linha inválida retorna relatório por linha e não grava parcialmente.
- Teste: papel `residente` não cria unidad (403).

## Riscos e dependências
1. Coeficientes e regras de propriedad horizontal dependem de revisão jurídica (G-LEGAL-OPS, `critico-consolidado.md:43`). Sem dictamen, não usar copy de cálculo.
2. Sem RLS validado (G-TENANT), o directorio não pode entrar em produção.
3. Depende de M2 (sessão e roles reais) para autorizar qualquer escrita.

## Fora de escopo nesta fase
- Cartera e cobrança (M8), traspaso (M31), importação de sistemas externos (ERP).
- Nenhuma copy voltada ao usuário final está aprovada para este módulo.

## Backlog
- M1-1: tabelas `unit`, `person`, `unit_membership` com RLS e migration. Épica E0. Depende de G-TENANT.
- M1-2: rotas CRUD de unidades com contrato em `packages/contracts/src/`. Épica E0. Depende de M1-1.
- M1-3: validação de coeficientes e soma total. Épica E0. Depende de G-LEGAL-OPS para regra de negócio.
- M1-4: importação CSV em lote com relatório por linha. Épica E0.
- M1-5: teste de fuga cross-tenant no CI como merge blocker. Épica E0. Depende de G-TENANT.

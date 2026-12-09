# M28 Directorio de administradoras licenciadas: spec técnica
Status: `spec-only`. Evidência: nenhuma rota, tabela, contrato ou página de directorio. `grep -rln "LICENSED\|directory\|directorio" apps/api/src packages/contracts/src` retorna vazio. `management_companies` tem só `legal_name` e `created_at` (`apps/api/src/db/schema.ts:11-16`).

Gates:
- G-MARKETPLACE: `abierto` (`docs/programa/critico-consolidado.md:67`; l.93, l.120). Bloqueia GA M27–M28. Exige patrocínio etiquetado e não certificação falsa.
- G-LEGAL-MSA: `abierto` (l.28, l.83). Bloqueia venda B2B. MSA e anexo 1581 não revisados.
- G-LEGAL-MKT: `en progreso` (l.27) ou `abierto` (l.82). Bloqueia marketing público.

Fontes:
- [directorio de administradoras licenciadas](../../product/modulo-directorio-administradoras-licenciadas.md) (front-matter: `status: draft`)
- [ecossistema marketplace](../../product/modulo-ecossistema-marketplace.md)
- [catálogo de módulos](../../programa/catalogo-modulos.md) (M28: l.65, E6 ext.)
- [blueprint tenant RLS](../../architecture/blueprint-tenant-rls.md)
- [debate CCO](../../programa/debates/debate-cco.md)

## Escopo
Entra: directorio B2B opt-in onde conjuntos descobrem administradoras verificadas (estados de licença), perfil público de marketing, lead para a administradora e introdução ao caso M31 ao assinar contrato.

Não entra: due diligence jurídica (responsabilidade do conselho), patrocínio pago (M29), ofertas e cupons (ver Riscos), M31 em si.

Público: conjuntos autogestionados e consejos (leitura), administradoras (perfil próprio), staff GestiaPH (validação). Shell: DB-B (`/admin`) para conjunto; DB-A (`/director`) para administradora. Ambos não existem como rotas de directorio.

Conflito de ID: `catalogo-modulos.md:281` (seção "Marketplace y dashboards") define M28 como "Ofertas y cupones". A tabela maestra (l.65) define M28 como directorio. Esta spec segue a tabela maestra. Ofertas e cupons ficam como divergência registrada, sem ID canônico.

## Atores e permissões
- Staff GestiaPH: valida documentos e muda estado para `LICENSED` (planejado).
- Administradora: publica perfil com campos de marketing (planejado).
- Conjunto: pesquisa e envia intenção (planejado).
- RBAC real: não implementado. Não existe role de validação em `apps/api/src/auth/roles.ts`.
- Métricas operacionais (N conjuntos, SLA interno): visíveis só ao `management_company_id` dono e ao staff auditado (planejado).

## Capacidades
1. Estados de licença do perfil: `DRAFT`, `PENDING_REVIEW`, `LICENSED`, `SUSPENDED` (`modulo-directorio-administradoras-licenciadas.md`, "Estados de licencia").
2. Só perfil em `LICENSED` aparece no listado público, com badge "Administradora verificada".
3. `SUSPENDED` retira o perfil do listado sem apagar o histórico.
4. Perfil público expõe apenas campos de marketing acordados (razão social, NIT verificado, cidades atendidas). Métricas internas ficam fora.
5. Conjunto pode publicar intenção anônima até haver match (fluxo "Flujo hacia M31", passo 1).
6. Ao assinar contrato, abrir caso M31 com `management_company_id` entrante pré-carregado (planejado; M31 não implementado).
7. Patrocínio em destaque é rotulado "Patrocinio" (R-CCO-3, `critico-consolidado.md:199`).
8. Disclaimer visível: GestiaPH não substitui due diligence do conselho.

## Modelo de dados
Existente: `management_companies` (`apps/api/src/db/schema.ts:11-16`) só com `id`, `legal_name`, `created_at`. RLS por `current_setting('app.management_company_id')` (l.19-25).

Proposta (não implementada): perfil da administradora com `license_status` (enum de 4 estados), campos de marketing e campos internos separados. Tabela de validação documental com `verified_doc`. Política RLS de leitura pública separada da leitura interna.

## API e contratos
Não implementado. Nenhuma rota em `apps/api/src/app.ts`. Nenhum contrato em `packages/contracts/src/`.

## Integrações e eventos
- M31 (traspaso de administradora): caso aberto ao assinar. Não implementado.
- M27 e M29: destaques de patrocínio (fora desta fase).
- Validação documental (NIT, licença): processo não definido no repo; sem serviço externo.
- Eventos: nenhum.

## Estado real no repo (evidência)
- Existe: `apps/api/src/db/schema.ts:11-16` (`management_companies` sem campos de perfil).
- Existe: `apps/api/db/migrations/0001_tenant_rls.sql` (policy de management_companies).
- Não existe: rota, tabela de licença, contrato, página em `apps/web/src/pages/`.

## Critérios de aceite para desenvolvimento
1. Transição de `DRAFT` para `LICENSED` exige passo de `PENDING_REVIEW` e validação do staff (teste de máquina de estados).
2. Listado público retorna só perfis `LICENSED`; `SUSPENDED` some do listado (teste).
3. Resposta pública não contém campos internos (teste de contrato).
4. Usuário de outra administradora não lê métricas internas (teste RLS com `management_company_id` diferente).
5. Patrocínio sem rótulo "Patrocinio" é recusado na publicação (teste).

## Riscos e dependências
1. G-MARKETPLACE aberto: sem ele não há GA.
2. G-LEGAL-MSA aberto: venda B2B bloqueada sem MSA revisado.
3. Processo de validação de licença não definido: o doc diz "validación documental" sem critério.
4. Conflito de ID M28 (directorio vs ofertas e cupons) no catálogo.
5. Dependência de M31 para fechar o fluxo; M31 não implementado.

## Fora de escopo nesta fase
Ofertas e cupons (conflito de ID), patrocínio pago (M29), due diligence automatizada, NPS agregado (fase 2 do doc), integração com M31.

## Backlog
- M28-1 Campos de perfil e estados de licença com RLS. E6 ext. Depende de G-MARKETPLACE.
- M28-2 Fila de validação documental para staff. E6 ext. Depende de G-MARKETPLACE.
- M28-3 Listado público minimizado. E6 ext. Depende de G-MARKETPLACE e G-LEGAL-MKT.
- M28-4 Lead conjunto→administradora com rótulo de patrocínio. E6 ext. Depende de G-ADS.
- M28-5 Abertura de caso M31 pré-carregado. E6 ext. Depende de M31 e G-LEGAL-MSA.
- M28-6 Decisão de catálogo para ofertas e cupons (ID próprio). Sem gate; decisão de produto.

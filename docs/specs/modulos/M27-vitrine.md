# M27 Vitrine de profesionales: spec técnica
Status: `spec-only`. Evidência: nenhuma rota, tabela, contrato ou página. `grep -rln "vitrine\|professional_profile" apps/api/src packages/contracts/src` retorna vazio.

Gates:
- G-MARKETPLACE: `abierto` (`docs/programa/critico-consolidado.md:67`; l.93 e l.120). Bloqueia GA comercial M27 e M28. Exige opt-in Habeas Data e copy es-CO revisada.
- G-LEGAL-MKT: `en progreso` (l.27) ou `abierto` (l.82). Bloqueia marketing público.

Fontes:
- [vitrine de profesionales](../../product/modulo-vitrine-profissionais.md)
- [ecossistema marketplace](../../product/modulo-ecossistema-marketplace.md)
- [catálogo de parceiros](../../product/modulo-catalogo-parceiros-app.md)
- [wireframes M27–M30](../../programa/wireframes-texto-m27-m30-marketplace.md)
- [catálogo de módulos](../../programa/catalogo-modulos.md) (M27: l.64, E6 ext.)

## Escopo
Entra: perfil público opt-in de prestadores e colaboradores vinculados a copropiedades, listado por área (es-CO), moderação pelo admin PH e contato por lead.

Não entra: destaque pago (Capa C), verificação expedita, catálogo de ofertas (M30), anúncios (M29).

Público: prestadores (profesionales), residentes (leitura), P-ADM (moderação). Shell: DB-B (`/admin`) para moderação e App Residente (DB-E) para leitura.

Pré-requisito de ativação: conjunto em Capa B com M24 comunicações transacionais operacionais (`modulo-vitrine-profissionais.md`, seção "Activación", l.9-18). Sem M24, não ativar em produção.

Conflito de ID: a seção "Marketplace y dashboards (M27–M30)" de `catalogo-modulos.md` (l.280) define M27 como "Marketplace conjunto". A tabela maestra (l.64) define M27 como Vitrine. Esta spec segue a tabela maestra.

## Atores e permissões
- Admin PH: pesquisa, convida M24, aprova opt-in local, modera denúncias (`modulo-vitrine-profissionais.md`, "Quem vê o quê").
- Residente: vê "Profissionais recomendados" apenas com parceiros aprovados pelo conjunto.
- Profissional: aceita termos e publica perfil.
- Planejado: nenhum role para profissional existe em `apps/api/src/auth/roles.ts`.
- RBAC real: não implementado.

## Capacidades
1. Ativar vitrine por conjunto só se a copropiedad estiver em Capa B e M24 estiver operacional (l.9-18).
2. Perfil fica "Visible" só após documento verificado e ao menos uma referência moderada (l.22).
3. Listado expõe o mínimo de dados pessoais; contato só via ação "Solicitar contacto" do residente (l.21).
4. Bloquear perfis de menores (l.21).
5. Denúncia de perfil cria item na fila admin com SLA interno de 5 dias úteis (l.23).
6. Listar por categoria do catálogo es-CO (ascensor, plomería, electricidad, abogado PH, contador etc., l.63-68).
7. Mostrar badge "recomendado por" com contagem de conjuntos (l.73-76).
8. Tier Capa B: listado básico com limite por categoria (valor a validar; não definido no doc). Tier Capa C: destaque com fee mensal em COP (valor a validar com CFO).
9. Consentimento Habeas Data registrado antes de publicar (l.54-58).

## Modelo de dados
Sem tabela. Proposta de entidades (não implementada): `ProfessionalProfile` (público, opt-in, `coproperty_id` de origem), `ProfileCategory`, `ProfileReference` (moderada), `ProfileReport` (SLA 5 dias úteis), `ConsentRecord`. Isolamento por RLS a definir.

## API e contratos
Não implementado. Nenhuma rota em `apps/api/src/app.ts`. Nenhum contrato em `packages/contracts/src/`.

## Integrações e eventos
- M24 (prestadores): fonte de empresa e contatos; gate de ativação.
- M11 (colaboradores/técnicos): nome, categoria e avaliação.
- M6 (comunicações) e lead: canal de "Solicitar contacto".
- M29 (Ads): destaque opcional de perfil (fora desta fase).
- Eventos: nenhum definido em código.

## Estado real no repo (evidência)
- Existe: `apps/api/src/app.ts:215-225` tem `/v1/public/vendor-bids/:token` (procurement, M43-like), não é vitrine.
- Não existe: rotas de vitrine, tabelas, contratos, página em `apps/web/src/pages/` (`App.tsx:57-71` não tem rota).
- Não existe: "Capa B" ou M24 em código.

## Critérios de aceite para desenvolvimento
1. Vitrine desligada por padrão; ativação recusada se M24 não estiver operacional (teste de feature flag).
2. Perfil sem documento verificado ou sem referência moderada não aparece no listado público.
3. Resposta pública de listado não inclui telefone, e-mail ou documento do profissional (teste de contrato).
4. Denúncia cria item de fila com prazo de 5 dias úteis.
5. Perfil de menor de idade é recusado na publicação.
6. Consentimento é registrado com timestamp antes da publicação.

## Riscos e dependências
1. G-MARKETPLACE aberto; sem ele não há GA comercial.
2. Dependência de M24 (Capa B); sem M24, a vitrine não pode ser ativada.
3. Habeas Data e copy es-CO sem revisão jurídica (G-LEGAL-MKT).
4. Valores de tier e fee dependem de CFO; não há número aprovado.
5. Conflito de ID M27 (vitrine vs marketplace conjunto) no catálogo.

## Fora de escopo nesta fase
Destaque pago e verificação expedita (Capa C), catálogo de parceiros e ofertas (M30), anúncios (M29), avaliação pública de profissionais com reputação aberta, integrações externas.

## Backlog
- M27-1 Modelo de perfil e consentimento com RLS. E6 ext. Depende de G-MARKETPLACE.
- M27-2 Fluxo de ativação por conjunto com feature flag e checagem de M24. E6 ext. Depende de M24 e G-MARKETPLACE.
- M27-3 Listado público minimizado (contrato sem PII). E6 ext. Depende de G-MARKETPLACE.
- M27-4 Fila de denúncia e moderação com SLA 5 dias úteis. E6 ext. Depende de G-MARKETPLACE.
- M27-5 Copy es-CO aprovada para perfil e termos. E6 ext. Depende de G-LEGAL-MKT.
- M27-6 Destaque Capa C com fee validado por CFO. E6 ext. Depende de G-ADS para patrocínio.

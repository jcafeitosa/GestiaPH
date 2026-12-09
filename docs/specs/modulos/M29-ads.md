# M29 Plataforma de publicidad (Ads): spec técnica
Status: `spec-only`. Evidência: nenhuma campanha, rota ou tabela. `grep -rln "campaign\|campana\|sponsor" apps/api/src packages/contracts/src` retorna vazio. Nenhuma rota `/v1/ads/*` em `apps/api/src/app.ts`.

Gates:
- G-ADS: `abierto` (`docs/programa/critico-consolidado.md:68`; l.94, l.121). Bloqueia GA M29–M30. Exige Legal, CMO e CPO; checklist de campanha e setores restritos.
- G-MARKETPLACE: `abierto` (l.67; l.93). Dependência: G-ADS exige G-MARKETPLACE (`critico-consolidado.md:102`).
- G-LEGAL-MKT ampliado: `abierto` (l.82). Cobre patrocínio e menores (`critico-consolidado.md:104`).

Fontes:
- [plataforma de publicidad](../../product/modulo-plataforma-publicidad-ads.md)
- [ecossistema marketplace](../../product/modulo-ecossistema-marketplace.md)
- [debate CCO](../../programa/debates/debate-cco.md) (rodadas 1 e 5)
- [catálogo de módulos](../../programa/catalogo-modulos.md) (M29: l.66, E6 ext.)
- [debate legal](../../programa/debates/debate-legal.md)

## Escopo
Entra (v1 documental): campanhas diretas sobre inventário DPT-16 (patrocínio rotulado, slots de M20, banner de M9, card de M30, destaque de M27 e M28). Aprovação admin PH antes de publicar. Relatórios agregados por `coproperty_id`.

Não entra (proibido em v1): integração de produção com ad servers (Google Ad Manager, Meta Audience Network), leilões RTB, header bidding, SSP/DSP externos, programática sem ata do CEO, segmentação por dados sensíveis (saúde, menores, visitantes de portaria).

Público: anunciante (conjunto ou administradora em nome do conjunto), admin PH e consejo (aprovação), staff GestiaPH. Shell: DB-B (`/admin`) e DB-A (`/director`); nenhum existe como tela de campanhas.

Regra de prevalência: as políticas de M20 prevalecem; programática fica proibida por padrão (`modulo-plataforma-publicidad-ads.md`, "Programática y M20").

## Atores e permissões
- Anunciante: cria campanha (planejado).
- Admin PH e consejo: aprovam cada campanha (planejado).
- Staff GestiaPH: confere checklist de setores restritos (planejado).
- RBAC real: não implementado; nenhum role de campanha em `apps/api/src/auth/roles.ts`.

## Capacidades
1. Criar campanha com anunciante, criativos, datas, superfícies e tope de impressões por conjunto (`modulo-plataforma-publicidad-ads.md`, "Alcance documental").
2. Enviar campanha para aprovação; estado não publica sem aprovação admin PH (ciclo: crear → aprobación → programación → publicación).
3. Programar datas de início e fim; publicar só dentro da janela.
4. Bloquear segmentação por saúde, menores e visitantes de portaria (teste de validação).
5. Limitar impressões ao tope por conjunto e parar ao atingir.
6. Expor relatório agregado de impressões e cliques por `coproperty_id`, sem PII nem export de dados pessoais.
7. Rotular todo conteúdo patrocinado como "Patrocinio" (R-CCO-3).
8. Programática e RTB: bloqueados sem ata do CEO (teste de feature flag desligada).

## Modelo de dados
Sem tabela. Proposta (não implementada): `Campaign` (anunciante, `coproperty_id`, datas, tope, estado), `CampaignCreative`, `CampaignSurface` (slot M9, M20, M27, M28, M30), `CampaignApproval` (quem aprovou, quando). Relatório como agregado sem `resident_id`.

## API e contratos
Não implementado. Nenhuma rota de ads em `apps/api/src/app.ts`. Nenhum contrato em `packages/contracts/src/`. O doc diz que interfaces de ad server são "stub somente documental" (`modulo-plataforma-publicidad-ads.md`, "Fuera de alcance v1").

## Integrações e eventos
- M9 (banner da app residente), M20 (slots de cartelería), M6 (mensagem patrocinada em avisos, com checkbox separado), M27 e M28 (destaques), M30 (card em "Servicios").
- Ad servers externos: fora de escopo v1.
- Eventos: nenhum.

## Estado real no repo (evidência)
- Não existe: tabela de campanha em `apps/api/src/db/schema.ts`; rota em `apps/api/src/app.ts`; página em `apps/web/src/pages/`; contrato em `packages/contracts/src/`.
- Existe apenas documentação em `docs/product/modulo-plataforma-publicidad-ads.md`.

## Critérios de aceite para desenvolvimento
1. Campanha em estado não aprovado não aparece em nenhuma superfície (teste de publicação).
2. Campanha fora da janela de datas não é servida (teste de tempo).
3. Ao atingir o tope por conjunto, a entrega para (teste de contagem).
4. Criação com segmentação por saúde, menores ou visitantes é recusada (teste de validação).
5. Relatório não contém identificador de residente (teste de contrato).
6. Ativação de programática sem flag de CEO é recusada (teste de configuração).

## Riscos e dependências
1. G-ADS e G-MARKETPLACE abertos; GA bloqueado.
2. Menores em zonas comuns (M20): risco legal sem parecer (G-LEGAL-MKT ampliado).
3. Taxa de serviço e fee fixo dependem de validação CFO; não há número aprovado.
4. Sem ad server em produção: a entrega depende de implementação própria, ainda não definida.
5. Risco de misturar patrocínio com cobrança/PQRS em M6 (R-CCO-1, `critico-consolidado.md:197`).

## Fora de escopo nesta fase
Ad servers externos, RTB, header bidding, SSP/DSP, programática, CPM público, segmentação sensível, export de PII.

## Backlog
- M29-1 Modelo de campanha, superfícies e aprovação com RLS. E6 ext. Depende de G-ADS.
- M29-2 Checklist de campanha e lista de setores restritos. E6 ext. Depende de G-ADS e G-LEGAL-MKT.
- M29-3 Entrega com tope de impressões e janela de datas. E6 ext. Depende de M20 e G-ADS.
- M29-4 Relatório agregado por `coproperty_id`. E6 ext. Depende de G-ADS.
- M29-5 Rotulagem "Patrocinio" em todas as superfícies. E6 ext. Depende de G-LEGAL-MKT.
- M29-6 Feature flag de programática desligada e ata CEO. E6 ext. Depende de decisão CEO.

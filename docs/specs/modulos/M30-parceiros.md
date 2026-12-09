# M30 Catálogo de parceiros (app residente): spec técnica

Status de evidência: `spec-only`. Não há tabela, rota, fixture ou teste de parceiros ou listings no repo (seção 9).
Status de preparação: `bloqueado` (D-1 identidade do ID, D-2 comissão, D-7 pré-requisito M24; G-MARKETPLACE e G-ADS `abierto`).
Jurisdição: `CO` (fase atual). O núcleo é neutro: nenhuma constante de país no código; regras legais, umbrales e limites entram como dado (`jurisdiction_rule`, `country_code`).

Fontes: [modulo-catalogo-parceiros-app](../../product/modulo-catalogo-parceiros-app.md) (draft), [modulo-ecossistema-marketplace](../../product/modulo-ecossistema-marketplace.md), [catalogo-modulos](../../programa/catalogo-modulos.md) (M30 linha 67; linha 283 em seção marcada como obsoleta), [ceo-orquestracao](../../programa/ceo-orquestracao.md) (decisão 2026-12-08, M30 = catálogo de parceiros), [critico-consolidado](../../programa/critico-consolidado.md), [análise de receitas](../../programa/analise-receitas-condominio.md) (R5, D-R3), [cluster comercial-marketplace-ads-media](../../programa/gates/cluster-comercial-marketplace-ads-media.md), [debate-cco](../../programa/debates/debate-cco.md) (rodada 4 e rodada 5), [debate-legal](../../programa/debates/debate-legal.md), [debate-critic](../../programa/debates/debate-critic.md), [debate-cfo](../../programa/debates/debate-cfo.md), [multi-pais-nucleo-y-adaptadores](../../architecture/multi-pais-nucleo-y-adaptadores.md).

## 1. Escopo

Entra (planejado):
- Ficha de parceiro (nome, categoria, descrição, logo, termos, vigência, cupom ou link permitido) com estado `pendiente` ao ser criada.
- Moderação pelo admin PH: aprovar, rejeitar ou pedir mudanças, com histórico exportável em PDF.
- Catálogo aprovado no app residente, filtrado por `coproperty_id`.
- Gestão pelo conjunto nas abas Activos, Pendientes, Vencidos e Rechazados.
- Expiração automática no fim da vigência; renovação automática desligada por padrão.
- Suspensão por queixas repetidas, com vínculo opcional a M25.
- Modelo Capa B (catálogo moderado, sem revenue share, máximo N ofertas ativas; sugestão de N = 10 em [debate-cco](../../programa/debates/debate-cco.md), D-9).

Não entra nesta spec:
- Revenue share (Capa C): depende de D-2 e D-3 (criterio fiscal do CFO).
- Banner home antes de adoção de 60 % (meta CMO, salvo waiver registrado; D-4).
- Patrocínio pago e publicidade de terceiros (M29, G-ADS).
- Redes programáticas e ad server (proibidos na v1, [cluster](../../programa/gates/cluster-comercial-marketplace-ads-media.md) Rodada 4).
- Vitrine de profissionais (M27) e administradoras licenciadas (M28), exceto ligação por ficha.

Público: P-RES lê somente o catálogo aprovado do próprio `coproperty_id`; P-ADM modera e gera relatórios. Shell: App Residente e DB-B (`/admin`).

## 2. Bloqueios

| Gate / decisão | Estado (fonte) | Bloqueia | Fonte |
| --- | --- | --- | --- |
| G-MARKETPLACE | `abierto` (critico-consolidado l.67) | GA de listados M30 | [critico-consolidado](../../programa/critico-consolidado.md) |
| G-ADS | `abierto` (l.68) | banner patrocinado, M29, patrocínio pago | [critico-consolidado](../../programa/critico-consolidado.md) |
| G-LEGAL-MKT | `en progreso` (l.27) × `abierto` (l.82): conflito C-2 | copy de cupom, patrocínio rotulado, dados de menores, opt-in Habeas Data | [cluster](../../programa/gates/cluster-comercial-marketplace-ads-media.md) |
| G-LEGAL-OPS | `abierto` (l.43) | contrato-tipo de listing | [critico-consolidado](../../programa/critico-consolidado.md) |
| G-LEGAL-MSA | `abierto` (l.28) | cobrança de cota convenida e revenue share (anexo ao MSA) | [critico-consolidado](../../programa/critico-consolidado.md) |
| G-TENANT | `en progreso` (l.25) × `abierto` (l.80): conflito C-1 | toda tabela com `coproperty_id`; RLS fail-closed | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |
| Identidade do ID M30 | conflito (D-1) | planejamento de épica E6 | [catalogo-modulos](../../programa/catalogo-modulos.md) l.67 × l.283 |
| Pré-requisito M24 Capa B | identidade de M24 em aberto (D-7) | G-MARKETPLACE (critério "M24 Capa B") | [debate-cco](../../programa/debates/debate-cco.md) l.147 |
| Comissão e destino da receita | `pendente CEO + CFO + CCO` (D-R3) | Capa C e prestação de contas M32 | [análise de receitas](../../programa/analise-receitas-condominio.md) l.45 |

## 3. Atores e permissões

Papéis reais (verificados): `admin_ph`, `residente`, `copropietario` em `apps/api/src/auth/roles.ts:6-19`. Não existe RBAC de M30 no código.

| Ator | Pode (planejado) | Não pode |
| --- | --- | --- |
| `admin_ph` (P-ADM) | Criar ficha interna, moderar, aprovar, rejeitar, suspender, ver histórico e relatório de adoção | Publicar sem decisão registrada; aprovar listing de outro `coproperty_id` |
| `presidente_consejo` / `consejero` | Aprovar listing acima do limite de monto ou com exclusividade, se D-6 confirmar | Moderar rotina |
| `residente` / `copropietario` | Ler catálogo aprovado do próprio `coproperty_id`; resgatar cupom; denunciar listing | Ver `pendiente`, `rechazado`, `vencido` ou `suspendido`; ver histórico de moderação |
| Parceiro (fora do sistema) | Propor ficha via M27 ou contrato direto (D-6) | Editar listing publicado sem nova moderação |

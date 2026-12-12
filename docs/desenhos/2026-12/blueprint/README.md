# GestiaPH — Blueprint completo (relatório-mestre, 2026-12-12)

> **Publicação:** desenho transversal datado (2026-12-12) em `docs/desenhos/2026-12/blueprint/`. Não é fonte de estado de módulo — estado/completude: [índice único](../../../modulos/README.md); spec vigente: `docs/specs/modulos/`; decisões: [registro D-n](../../../product/decisoes.md). Matriz de partes do ecossistema está no corpo/anexos; nenhuma parte é externa ao desenho.
>
> **Reconciliação vigente:** D6 (WhatsApp só via Baileys não oficial), D19 (QR padrão + NFC, leitura só pelo app), D20 (só pagamentos do condomínio no app; terceiro nunca — comissão transacional/pagamento protegido da classe residente supersedidos, monetizar lead fee/assinatura) e D21 (SAC canal único, saída sempre registrada, voz transcrita com áudio). Onde o texto abaixo divergir, valem D6/D19/D20/D21 e o [registro de decisões](../../../product/decisoes.md).


**Coordenação:** Lume (centro do círculo). **Times (C assina):** System Designer (visão/papéis/módulos),
Banco de Dados+Segurança (fundação), FDE (serviços/dinheiro/legal), Integrações/API+Arquiteto
(integrações/IA/IoT), Design Patterns+FDE (dashboards/marketplace). Publicado em `docs/desenhos/2026-12/blueprint/` (pacote de publicação de specs, 2026-12-12).
**Documentos:** [01 visão/papéis/módulos](01-visao-papeis-modulos.md) ·
[02 fundação dados/segurança](02-fundacao-dados-seguranca.md) ·
[03 serviços/dinheiro/legal](03-servicos-dinheiro-legal.md) ·
[04 integrações/IA/IoT](04-integracoes-ia-iot.md) ·
[05 dashboards/marketplace](05-dashboards-marketplace.md) ·
[06 backlog por ondas](06-backlog-ondas.md) ·
[07 decisões](07-decisoes.md) · 11 specs `spec-*.md` por épico P0/P1.

## Barra de progresso (números crus)

```text
Hoje        módulos 0/77 completos · 27% média · serviços 0/88 · telas 43/97 · fundação ~10%
Onda 0      fundação: papéis/vínculos/RLS/audit/seed/BFF (8 épicos)
Onda 1      serviços 21/88 completo (24%) · telas ~75/97 · piloto vendável (11 épicos)
Onda 2      serviços 64/88 (73%) · telas 97/97 v1 · administradora 12/12 (12 épicos)
Onda 3      serviços 81/88 (92%; 7 fora por decisão) · marketplace transacional (5 épicos)
Catálogo    77 módulos (74 + M76 SG-SST + M77 cumplimiento + M78 ambiental; M41 nunca reusar)
Papéis      34 RBAC · 7 contextos · profissionais 2 classes identidade única
Brainstorm  30 ideias SD (14 entra/11 expansão/5 descartada) + IA/IoT/dados/UX/receita nos 02–05
Backlog     36 épicos, todos com dono C, dependência, estimativa e aceite verificável
Decisões    18 só do Julio c/ recomendação · técnicas decididas como ADR proposto (07)
```

## Tese única (síntese dos 5 blueprints)

Igualar o núcleo que concorrentes colombianos já vendem (cartera+PUC+assembleia, âncora
COP 1.000–1.600/unidade/mês) e diferenciar em **confiança auditável + operação física
conectada + administradora multi-conjunto + profissionais verificados**, monetizando por
attach declarado. Assembleia é a cunha comercial, dinheiro ponta a ponta é a retenção,
M74 notificações + M34 audit + fundação de papéis/RLS são a espinha sem a qual tudo vaza
ou degrada. Físico e regulado: orquestrar/parceiro assina, nunca executar.

## Ordem única reconciliada

**Onda 0 fundação** (higiene, helper regra C, fila #514→#659→#634, vínculos/papéis, audit,
seed, BFF) → **Onda 1 piloto vendável** (M74, plataforma sem SQL, dinheiro, assembleia,
portería, residente pagar, administradora operativa, IA assistida) → **Onda 2 administradora
completa** (contábil/DIAN, jurídico, convivência, seguros/patrimônio, SG-SST M76, cumplimiento
M77, censos, traspaso, pessoal, L1 financeiro, profissional classe condomínio) → **Onda 3
marketplace/receita/expansão** (classe residente transacional, exploração zonas, IA/IoT 2,
ambiental M78, motor M14 só com demanda). Detalhe, donos e aceites: blueprint 06.
Divergências reconciliadas: Bre-B intent já/trilho depois; telas plataforma 12 API-pronta;
assembleia e dinheiro em paralelo (venda ≠ retenção); administradora operativa antes da
financeira; marketplace depois de residente pagando.

## Pronto para implementação

Cada épico tem spec (blueprints 01–05 + `spec-*.md`), padrão obrigatório de módulo
(dados RLS regra C, contrato Zod runtime, telas por contexto, seed, testes cross-tenant/
cross-papel, audit, docs no mesmo PR) e critério de pronto verificável. Time executa com
autonomia total respeitando fila de migrations e um dono por arquivo/PR.

## Decisões só do Julio

18 itens com recomendação e impacto em [07-decisoes.md](07-decisoes.md):
planos/preço, assembleia híbrida, administradora no piloto, comissão 10–15%, PWA agora,
WhatsApp oficial BSP, PT DIAN, OCR, Bre-B, orquestrar físico, folha externa, imobiliário fora,
cobrança parceiro, ordem #659×#634, M49–M58, break-glass, verificação manual, export Siigo.
Nenhuma trava a Onda 0.


## Anexos publicados

- [01-visao-papeis-modulos.md](01-visao-papeis-modulos.md)
- [02-fundacao-dados-seguranca.md](02-fundacao-dados-seguranca.md)
- [03-servicos-dinheiro-legal.md](03-servicos-dinheiro-legal.md)
- [04-integracoes-ia-iot.md](04-integracoes-ia-iot.md)
- [05-dashboards-marketplace.md](05-dashboards-marketplace.md)
- [06-backlog-ondas.md](06-backlog-ondas.md)
- [07-decisoes.md](07-decisoes.md)
- [spec-b0-fundacao-papeis-rls-audit.md](spec-b0-fundacao-papeis-rls-audit.md)
- [spec-b1-assembleia.md](spec-b1-assembleia.md)
- [spec-b1-dashboards-piloto.md](spec-b1-dashboards-piloto.md)
- [spec-b1-dinheiro-cartera-recaudo.md](spec-b1-dinheiro-cartera-recaudo.md)
- [spec-b1-m74-notificacoes.md](spec-b1-m74-notificacoes.md)
- [spec-b1-porteria-paqueteria.md](spec-b1-porteria-paqueteria.md)
- [spec-b2-administradora-profissional-condominio.md](spec-b2-administradora-profissional-condominio.md)
- [spec-b2-contabil-dian.md](spec-b2-contabil-dian.md)
- [spec-b2-juridico-convivencia.md](spec-b2-juridico-convivencia.md)
- [spec-b2-seguros-patrimonio-sgsst.md](spec-b2-seguros-patrimonio-sgsst.md)
- [spec-b3-marketplace-residente.md](spec-b3-marketplace-residente.md)

# GestiaPH — Paridade competitiva total

> **Publicação:** desenho transversal datado (2026-12-12) em `docs/desenhos/2026-12/paridade/`. Não é fonte de estado de módulo — estado/completude: [índice único](../../../modulos/README.md); spec vigente: `docs/specs/modulos/`; decisões: [registro D-n](../../../product/decisoes.md). Matriz de partes do ecossistema está no corpo/anexos; nenhuma parte é externa ao desenho.
>
> **Reconciliação D20:** paridade não copia pagamento protegido/comissão transacional de concorrente para terceiro — D20 veda; paridade é funcional (vitrine, verificação, reputação, disputa registrada), monetização por lead fee/assinatura.


**Ordem do Julio (2026-12-12):** "nossa plataforma deve cobrir completamente todos os
concorrentes". Coordenação Lume, times com autonomia total. Decisão D6 vigente:
WhatsApp via Baileys, sem API oficial.

**Anexos:** [grupo A](concorrentes-grupo-a.md) (ComunidadFeliz,
Munily, Propiedata, Vecindapp — 72 funcionalidades) ·
[grupo B](concorrentes-grupo-b.md) (SIPHO, portea, Kovive360,
HOMYCO, Kipo, ConjuntosApp — 60) ·
[grupo C](concorrentes-grupo-c.md) (Helisa PH, DomoNow, Neivor,
HSG, Klova, Gaona/GCSmart, SISCO — 41 fontes) ·
[capacidades GestiaPH](gestiaph-capacidades.md) ·
[matriz de paridade](matriz-paridade.md) (79 funcionalidades
deduplicadas). Tudo de concorrente é **alegação do fornecedor** salvo preço/loja
verificável; "não encontrado" não prova ausência.

## Números crus

| | Hoje | Fim Onda 1 | Fim Onda 2 | Fim Onda 3 |
|---|---:|---:|---:|---:|
| Funcionalidades concorrentes cobertas completas | 1/79 (1%) | 44/79 (56%) | 67/79 (85%) | **79/79 (100%)** |
| Operável ou parcial hoje | 22/79 (28%) | — | — | — |
| Só spec/domínio/desenhado hoje | 32/79 (41%) | — | — | — |
| Não tem hoje | 25/79 (32%) | — | — | — |

Nenhuma funcionalidade órfã: cada uma das 79 tem épico e onda na matriz. Duas
exceções conscientes, fora da contagem de construção: **nómina própria** (HOMYCO) —
paridade por integração/export no B2.9, folha externa por D11/ADR-007; **Bitcoin**
(portea, só llms.txt) — fora, risco sem demanda evidenciada.

## O que faltava no blueprint (lacunas novas)

1. **Épico novo B1.12 — paridade comercial** (FDE+Design Patterns, Onda 1, L):
   preço público por faixa, freemium/trial, demo/capacitação/ajuda, migração
   assistida com importadores Siigo/SISCO/Helisa, suporte WhatsApp, SEO
   comparativo/llms.txt/calculadora, assembleia operada por evento, exportar
   dados ao sair. Concorrente ganha hoje no comercial, não só no produto.
2. **Extensões registradas no backlog** (`06-backlog-ondas.md` atualizado, 37
   épicos): citofonía nomeada + fallback celular sem internet (SIPHO), voto
   secreto/regra 70%/CSV evidência (portea), exógena 12 formatos (SIPHO),
   Nequi/Daviplata/Bre-B, tarificador parqueadero minuto (ConjuntosApp),
   confirmação leitura, chat portería, IA comunicados/OCR/NL financeira
   (HOMYCO), rondas QR/NFC (Munily), hardware llave en mano parceiro (portea),
   marketplace vecinal (Vecitienda/Neivor), MCP read-only (Propiedata),
   centros comerciais (SIPHO), apps nativas nas lojas (Onda 3, D5 PWA antes).
3. **Correção D6 no backlog:** B1.1 dizia "WhatsApp oficial" — agora Baileys com
   abstração de canal, sessão monitorada e fallback.

## Onde concorrente faz melhor — padrão a superar

- **Preço público e freemium:** Kipo grátis permanente, HOMYCO $0 condicionado à
  pasarela, SIPHO desde $60k/mês, ConjuntosApp tarifa fixa ilimitada $96–120k.
  Âncora do mercado: ~COP 1.000–1.600/unidade/mês; assembleia por evento
  $429k (Vecindapp) a $1,65M+ (Propiedata). Sem preço público não há paridade.
- **Onboarding/migração:** Excel 24h (ConjuntosApp), 48h (HOMYCO), 14 dias com
  carga incluída (Kovive), processo SISCO com saldos quadrados. Importar bem de
  Siigo/SISCO/Helisa ataca a maior barreira de troca.
- **SEO/comparativo:** portea domina a categoria com comparativos e llms.txt;
  Vecindapp publica llms-full com preços. Canal barato e replicável (B1.12).
- **Canal sem app:** WhatsApp 24/7 (Vecindapp), assistente WhatsApp (ConjuntosApp),
  citofonía celular sem internet (SIPHO). Baileys + PWA cobre, com risco de ban.
- **Hardware/operado:** portea llave en mano + Arturo IA $4,57M/mês; assembleia
  operada Propiedata/Vecindapp. GestiaPH orquestra parceiro, não executa físico.

## Vantagens GestiaPH que nenhum concorrente evidenciou

L1 multi-conjunto com fila de exceções (só painéis genéricos lá fora),
profissionais em 2 classes com identidade única, marketplace residente
transacional com retenção/disputa, IoT/edge (LiveKit/MQTT/CCTV), agentes com
gateway custo/PII/eval e humano aprovando, audit hash-chain, RLS regra C,
API pública/MCP auditado. Quase tudo desenhado, não operável — vantagem só
vira fato quando a onda entrega.

## Preço/posicionamento que a paridade exige

Paridade total não cabe em preço premium sem prova: publicar preço por faixa
(competir com $48–120k/mês nos conjuntos pequenos), freemium ou trial sem
cartão como aquisição, assembleia por evento como cunha ($429k–850k de
referência), attach declarado (pagamentos, marketplace, hardware parceiro).
Decisão D1 (planos/preço) continua do Julio; B1.12 prepara a máquina, não o número.


## Anexos publicados

- [concorrentes-grupo-a.md](concorrentes-grupo-a.md)
- [concorrentes-grupo-b.md](concorrentes-grupo-b.md)
- [concorrentes-grupo-c.md](concorrentes-grupo-c.md)
- [gestiaph-capacidades.md](gestiaph-capacidades.md)
- [matriz-paridade.md](matriz-paridade.md)

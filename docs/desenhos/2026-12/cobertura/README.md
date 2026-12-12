# GestiaPH — Varredura de cobertura total (2026-12-12)

> **Publicação:** desenho transversal datado (2026-12-12) em `docs/desenhos/2026-12/cobertura/`. Não é fonte de estado de módulo — estado/completude: [índice único](../../../modulos/README.md); spec vigente: `docs/specs/modulos/`; decisões: [registro D-n](../../../product/decisoes.md). Matriz de partes do ecossistema está no corpo/anexos; nenhuma parte é externa ao desenho.
>
> **Reconciliação D20/D21:** lacunas de marketplace/pagamento leem-se sob D20 (terceiro nunca pelo app) e contato sob D21 (SAC canal único).


Diretriz do Julio (14:27/14:29 -05): tudo analisado de todos os lados das
partes envolvidas — todos fazem parte do ecossistema — e tudo que não for
coberto adicionado passando por todas as etapas, do brainstorm à
documentação pronta para desenvolvimento. Times sob a Lume, autonomia total.
Desenho/documentação, não implementação.

## Anexos (matrizes completas + specs das lacunas)

- `01-matriz-modulos-servicos-paridade.md` — Frente A
- `02-matriz-dinheiro-pessoas-legal.md` — Frente B
- `03-plataforma-integracoes-partes.md` — Frente C
- Backlog atualizado: `../blueprint/06-backlog-ondas.md` (seção final)

## Números crus

```text
Itens varridos    77 módulos · 88 serviços · 79 paridade · 97 telas v1
                  29 temas dinheiro/pessoas/legal · 86 linhas plataforma
                  68 partes do ecossistema × 5 dimensões × 10 fluxos
Módulos           0 completos · média ≈27% · 38 código parcial · 10 domínio
                  órfão · 16 spec pronta · 2 spec curta · 11 só nomeados
                  matriz de partes presente 12/77 → gate L14 fecha 65/77
Serviços          0/88 completo · 24 parcial · 38 spec · 18 não · 8 físico
Paridade          1 operável · 21 parcial · 32 spec · 25 não tem (de 79)
Telas             43/97 v1 · administradora 0/12 · plataforma 2/24
Dinheiro/legal    11/29 spec pronta · 1 parcial · 13 só resumo · 3 nomeados · 1 fora por decisão (folha/PILA, D11)
Plataforma        86 linhas: 4 prontas · 34 parciais · 34 ausentes · 14 spec
Lacunas           63 itens completados nas 3 frentes (14+15+34), ~58 únicos
                  após dedupe (M78, matriz de partes e contestação cruzam)
Recusadas         ~20 com motivo e gatilho de reabertura registrados
Restantes         0 só nomeados sem dono — tudo com spec/dono C/onda/aceite
Estimativa        A ≈72 + B ≈141 + C ≈46 sem-equipe incrementais
                  (deduplicar com épicos B1/B2 já estimados ao publicar)
```

## Achados estruturais

1. **A lacuna dominante não é tema ausente, é profundidade.** Catálogo de
   77 módulos cobre o território; 11 módulos e 13 temas de dinheiro/legal
   estavam só nomeados ou em resumo de uma página. As 5 `spec-b*.md` são
   stubs genéricos idênticos de 17 linhas — apontam para resumo, não são
   spec executável. Esta varredura completa cada um até tabelas/contratos/
   rotas/telas/seed/testes/aceite nos anexos.
2. **Matriz de partes era exceção (12/77 módulos, 6/29 temas).** Vira gate
   de pronto (L14, Onda 0): nenhum épico fecha sem matriz por parte
   (vê/decide/paga/ganha/arrisca/contesta) e testes T-PARTE por linha.
3. **12 partes externas faltavam no ecossistema:** visitante/domiciliário,
   comércio local, construtora, comprador/herdeiro, vizinho externo,
   banco/gateway, seguradora, PT/ERP/subprocessador, autoridade por tipo,
   parceiro de canal, titular vulnerável, público. Total 68 partes
   (56 tipos + 12), checadas em conta×tela×direito×canal×contestação.
   Correções desenhadas: superfície do não-usuário com canal papel/telefone
   equivalente, sucessão de identidade, contestação universal P1–P4 para
   toda decisão adversa, vigilante e classe residente com vínculo no banco.
4. **D6 supersede blueprint:** WhatsApp via Baileys (não oficial) substitui
   o "WhatsApp oficial" dos blueprints 04/05; desenho operacional completo
   (pareamento, ban, rotação de número, fallback email/push, opt-in).
5. **Inconsistência a reconciliar antes de B1.3:** relatório de cobrança
   recomenda bloquear cuota igual/por tipo como expensa, mas o anexo
   `../cobranca/03` ainda a descreve como variante declarada e usa
   letras A/B aposentadas (G-B15, ~1 sem).

## Lacunas completadas (resumo; spec completa nos anexos)

- **Frente A (14, ≈72 sem):** M78 ambiental, vitrine B2B sem transação,
  ADS superfície física/opt-in, SAC multinível ≠ PQRS, observabilidade ×
  analytics/benchmark k≥10, Google Workspace espelho, anti-fraude M53
  determinístico (alerta≠acusação), trabalhadores por unidade,
  caracterização M59–M63/M73, fallback celular/hardware parceiro/porteria
  remota, ciclo de vida do funcionário sem folha, centros comerciais/uso
  misto, API pública/MCP read-only, gate de matriz de partes.
- **Frente B (15, ≈141 sem):** tesouraria/bancos/conciliação/CxP,
  assembleia detalhada, orçamento como processo, paz y salvo (delta),
  matriz de partes da cobrança, higiene spec×relatório,
  contabilidade/DIAN/provisão/castigo (maior lacuna, ~20 sem), jurídico+
  convivência, SG-SST M76 completo, seguros/sinistro/patrimônio,
  handover+revisor fiscal+alcaldía, censos pet/veículo/ocupação,
  M77 cumplimiento, export de novedades folha/PILA, M78 ambiental.
- **Frente C (34 em 12 épicos E-C01…E-C12, ≈46 sem):** vínculos e
  fronteiras no banco, sucessão de identidade, partes externas novas,
  não-usuário, Baileys operacional, contestação universal,
  privacidade/subprocessadores Ley 1581, DR 5 escopos + carga provada,
  IA opt-out/explicação/eval, comercial (preço público/freemium/migração/
  SEO/suporte) e organização (stubs, brain, docs-check warning→erro).

Cada lacuna: brainstorm com veredito, desenho, enquadramento (zero módulo
novo além de M76/M77/M78 já catalogados), tabelas RLS regra C
`TO gestiaph_app`, contratos Zod, rotas, telas por contexto, seed es-CO,
testes cross-tenant/cross-role/T-PARTE, aceite verificável, dono C, onda,
estimativa. Migration sempre na fila viva, sem slot prometido.

## Recusadas com motivo (síntese deduplicada)

Folha/PILA própria (D11, só export), Bitcoin, imobiliário/Airbnb como
operador (D12), executar vigilância/aseo (D10, orquestrar), desktop M40
(D5 PWA), sensores de celular M66 (privacidade), ADS em fluxo de dinheiro,
score de mora vendido/compartilhado, biometria facial como padrão,
WhatsApp oficial (D6), impersonation, venda de dado de residente, ranking/
lista pública de devedores, rebate oculto, cuota igual como expensa,
SARLAFT pleno, scraping bancário, warehouse/CDC prematuro, conta para
autoridade/visitante, agente que sanciona/paga, SEO desonesto, sync
ERP/Bre-B prematuros. Cada uma com gatilho de reabertura nos anexos.

## Gates e decisões

- Nenhuma decisão nova do Julio trava Ondas 0–1. D6 (Baileys), D19 (QR/NFC só pelo app), D20 (só pagamentos do condomínio no app) e D21 (SAC canal único) já decididas; demais D seguem recomendações.
- Gates de asesor CO nomeados por frente (G-MOR, G-PAR, G-FAL, G-AUT,
  PT DIAN D7, voto virtual/poder, SARLAFT/Ley 1581, contador PUC/
  retenções/provisão, especialista SST, Ley 2300×Baileys, assinatura por
  ato, menor de idade, responsabilidade IoT) — antes de vender validade
  ou ativar consequência real em tenant.
- L5a/L7 (observabilidade, anti-fraude) na Onda 2; SAC (L4) superado por D21: canal único, corte vendável Onda 1, B3.4 perde M33; gate de partes (L14) em B0.1/B0.8.


## Anexos publicados

- [01-matriz-modulos-servicos-paridade.md](01-matriz-modulos-servicos-paridade.md)
- [02-matriz-dinheiro-pessoas-legal.md](02-matriz-dinheiro-pessoas-legal.md)
- [03-plataforma-integracoes-partes.md](03-plataforma-integracoes-partes.md)

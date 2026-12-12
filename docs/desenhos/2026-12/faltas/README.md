# GestiaPH — Catálogo de faltas e consequências · Relatório-mestre

> **Publicação:** desenho transversal datado (2026-12-12) em `docs/desenhos/2026-12/faltas/`. Não é fonte de estado de módulo — estado/completude: [índice único](../../../modulos/README.md); spec vigente: `docs/specs/modulos/`; decisões: [registro D-n](../../../product/decisoes.md). Matriz de partes do ecossistema está no corpo/anexos; nenhuma parte é externa ao desenho.
>
> **Reconciliação D21:** notificação e processo com registro no SAC nos canais D21; punição prevista em lei nunca automática — só após processo e assinatura do responsável.


Ordem do Julio (2026-12-12 13:41 -05): identificar todos os tipos de situações/ações/faltas que causam demissão sumária, advertência e perda de pontos, analisar o que a lei diz e como aplicar — procedimentos e ações. Classificação determinada por Julio: **quatro níveis — extremamente grave, grave, média e leve**. Desenho/documentação pronto para codar; não é implementação nem assessoria jurídica.

## Entregas
- [01 · Análise legal CO](01-analise-legal.md) — Security + FDE C
- [02 · Catálogo de faltas](02-catalogo-faltas.md) — FDE + System Designer C
- [03 · Procedimentos e spec executável](03-procedimentos-spec.md) — Architect + Database + Design Patterns C
- Backlog atualizado: `../blueprint/06-backlog-ondas.md` (B2.9 + seção faltas)

## Números crus
204 faltas catalogadas (F-001–F-204) · extremamente grave 46 · grave 95 · média 52 · leve 11 · 12 grupos do que não é falta (0 pontos) · pontos: leve −1..−5, média −6..−15, grave −16..−40, extremamente grave −41..−80 (base 1000, teto 1050) · spec: 10 tabelas novas no M52, 17 contratos, 24 rotas, 5 templates es-CO, 4 épicos ~12 sem-equipe (corte 7).

## A escala de quatro níveis (decisão Julio)
| Nível | Critério | Pontos | Processo | Medida imediata |
|---|---|---|---|---|
| Leve | Descuido sem dano/risco relevante | −1..−5 | Não abre | Não |
| Média | Dano/risco contido ou descuido repetido | −6..−15 | Só se sancionar/reincidir | Não |
| Grave | Dano/risco sério, quebra de confiança ou ocultação | −16..−40 | Sempre (art. 115) | Se o risco continuar |
| Extremamente grave | Risco a pessoas/bens, crime, quebra total de confiança | −41..−80 | Imediato, sem esperar faixa | Sempre |

Reincidência sobe um nível: 3 leves/90d → média; 2 médias/90d → grave; 1 grave firme/180d → extremamente grave no procedimento — só antecedentes firmes, sem repunir o fato anterior. Nenhum fato único joga de Esperado a Crítico (pior caso 920, Risco); extremamente grave não espera pontos: saldo alto não imuniza, saldo baixo não é prova.

## O que a lei diz (síntese; detalhe e fontes no anexo 01)
- **"Demissão sumária" não existe** como atalho sem devido processo. De imediato pode-se retirar do posto, recolher arma/chave, revogar acesso e chamar autoridade; suspensão-sanção, multa, advertência formal e terminación con justa causa exigem processo. Suspensão preventiva sem salário não tem figura geral — desenho seguro é afastamento remunerado/remanejado.
- Justas causas: CST art. 62 (15 causais; aviso de 15 dias nas 9–15; motivo declarado no ato, art. 66). Baixo rendimento é a causal 62-9, com requisitos próprios.
- Devido processo disciplinar é lei expressa: Ley 2466/2025, CST art. 115 — traslado total das provas, descargos ≥5 dias, decisão motivada, impugnação em instância distinta.
- RIT (arts. 104–125): escala de faltas/sanções tipificada, suspensão ≤8 dias/≤2 meses, multa ≤1/5 do salário diário; quem deve ter RIT por nº de trabalhadores; publicação sem aprovação prévia.
- Fuero/estabilidade reforçada (maternidade, saúde, sindical, pré-pensão, cabeça de família) bloqueia terminación sem autoridade competente — o sistema checa sem expor o motivo.
- Acoso laboral Ley 1010 + Comité de Convivencia; SG-SST; vigilância privada DL 356/1994 (credencial, arma, conserje ≠ vigilante); Ley 1581; Ley 675 — o conjunto cobra serviço, não disciplina empregado alheio; solidariedade art. 34 e risco de coadministração/intermediação.
- Prazos: ação laboral prescreve em 3 anos; caducidade disciplinar sem prazo legal fixo — vale a inmediatez, registrada como incerteza.

## Catálogo (síntese; 204 linhas no anexo 02)
Cobertura: transversais 52 · vigilância 18 · portería 16 · aseo 14 · manutenção 17 · jardinería 10 · piscina 12 · administração 22 · processo/omissão 13 · líder/supervisor 20 · fornecedor/autônomo 10. Inclui abandono de posto, dormir em serviço, falsificar QR/NFC e entregar chave (extremamente grave), furto, suborno, acesso sem autorização, vazar dado de residente, assédio/discriminação, embriaguez/droga, arma, dano a ativo, uso indevido de insumo/chave/câmera, conflito de interesse, trabalho para residente por fora (com as condições que o tornam falta), SG-SST/EPP, e faltas de omissão (não registrar ocorrência, não escalar emergência). Cada falta: nível, base legal/RIT/SLA, evidência na plataforma, pontos, consequência, reincidência/prescrição. Agravantes/atenuantes movem um nível com motivo escrito; 1 fato = 1 débito/processo (non bis in idem).

Matriz falta × vínculo: sanciona só o empregador (copropiedad, administradora ou empresa); conjunto/consejo/residente reportam fato e cobram serviço; glosa com contraditório e teto; pedido de substituição é do serviço, com texto-modelo anti-coadministração.

**Reconciliação do centro (ledger do terceirizado):** o peso do fato é o mesmo; o destino muda por vínculo — terceirizado pontua no ledger visível só à empresa empregadora, e o cliente vê o agregado SLA/scorecard; autônomo/empresa pontua no score B. Assim o catálogo e a pontuação (regime A) ficam consistentes sem expor dado do trabalhador ao cliente.

## Procedimento e spec (síntese; anexo 03)
11 etapas executáveis: detecção/registro → triagem ≤2 dias hábeis (extremamente grave imediato) → preservação de evidência com hash e cadeia de custódia → medida imediata de segurança ≠ sanção (revisão ≤72h, reversível, zero pontos) → pliego com traslado → descargos ≥5 dias → audiência em acta → decisão motivada proporcional → impugnação ≥5d com efeito suspensivo → execução → arquivo/retenção Ley 1581. Notificação disciplinar nunca por Baileys (só aviso sem conteúdo). Cinco templates es-CO versionados com rodapé de não-assessoria. Integração com pontuação em 3 vias (só pontos / advertência+pontos / processo), débito grave só após decisão firme, suspensão sem débito novo. Spec no M52 sem módulo novo: 10 tabelas regra C, máquina de estados, 17 contratos, 24 rotas, telas por contexto, seed com 6 casos, épicos E-FAL-1..4 na Onda 2/B2.9.

## Gate
G-FAL-1..7: advogado trabalhista CO revisa e assina catálogo, procedimento e templates, e o RIT de cada empregador é mapeado, antes de vender validade jurídica ou ativar consequência real. Até lá: modo sombra/rascunho com advertência. A plataforma registra, guia e preserva evidência — nunca é juiz automático; 0 sanção/glosa automática.


## Anexos publicados

- [01-analise-legal.md](01-analise-legal.md)
- [02-catalogo-faltas.md](02-catalogo-faltas.md)
- [03-procedimentos-spec.md](03-procedimentos-spec.md)

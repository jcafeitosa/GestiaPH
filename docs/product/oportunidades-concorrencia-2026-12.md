---
title: Oportunidades de concorrência 2026-12 — síntese, ranking e specs propostas
status: draft
locale: pt-BR (produto em es-CO)
date: 2026-12-10
owner: CEO (decisão), CPO (priorização), CFO e Legal (gates)
sources:
  - reanalisis-competencia-gaps-oportunidades-2026-12.md
  - competencia-ph-colombia.md
  - cobertura-100-concorrentes.md
  - competencia-precios-publicos.md
  - registro-lacunas-concorrencia-2026-12-10.md
---

# Oportunidades de concorrência 2026-12

Este documento junta a análise de concorrência já feita no repo com a verificação de 2026-12-10. Ele não repete as tabelas completas: cada ponto aponta para a fonte. O que é novo aqui é o ranking por valor e esforço e as specs de rascunho em [docs/specs/propostas/](../specs/propostas/README.md).

**Limite:** não há parecer jurídico. Tudo que depende de Ley 2300, Ley 675, Ley 1581 ou da DIAN está marcado para o asesor. Preços e funcionalidades de concorrentes vêm de landings públicas, sem login.

## 1. Mercado em uma página

- **Colômbia, suites PH:** preço público de **$1.000 a $4.000 COP por unidad/mês** (PH Fácil, MiCondominio, HolaJuntos, Hoomee, Vecindapp anual). Planos com contabilidade ou "todo incluido" sobem a **$6.000–$8.000** (DomoNow). Detalhe em [competencia-precios-publicos.md](competencia-precios-publicos.md).
- **Competidores que declaram o que GestiaPH ainda não tem:** TREBET (Bre-B), Cuotafy (leitura de faturas e medidores por IA, SLA de mesa de ajuda), Condia (score de cumprimento, versão MX), Homyco (DIAN e PUC/NIIF declarados), SmartPH (cobrança "conforme" declarada), ConjuntosApp (parqueadero por tempo, Bre-B, IA em actas).
- **Posição de GestiaPH:** o mapa de módulos (M1–M53) cobre mais superfície que a maioria, mas **0 módulos estão `pronto`** e 586 decisões `D-n` estão pendentes. O gargalo é decisão, não código.

Lista completa de competidores e ficha: [cobertura-100-concorrentes.md](cobertura-100-concorrentes.md) e [competencia-ph-colombia.md](competencia-ph-colombia.md).

## 2. Verificação de fatos de mercado (2026-12-10)

| Claim | Verificação | Fonte |
| --- | --- | --- |
| Bre-B está em operação e tem fase para pagos empresariais e governamentais | Confirmado pelo Banrep; a segunda fase é pública | [Banrep, Bre-B](https://banrep.gov.co/es/bre-b/que-es), [Banrep, um ano](https://banrep.gov.co/es/noticias/bre-b-cumple-un-anio-en-colombia) |
| Ley 2300 de 2023 regula horários e contatos de cobrança | Confirmado que a lei existe e trata de contato de cobrança; **detalhes de horário e frequência não foram conferidos por asesor** | [Función Pública, Ley 2300](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=213990) |
| TREBET e ConjuntosApp declaram Bre-B | Dado da análise de 2026-12-08 (landing); não testado em produção | [reanalisis §2](reanalisis-competencia-gaps-oportunidades-2026-12.md) |
| Homyco declara factura DIAN | Dado da análise de 2026-12-08; não é diferencial exclusivo | [reanalisis §6.1](reanalisis-competencia-gaps-oportunidades-2026-12.md) |

## 3. Gaps e oportunidades com spec proposta

| Ranking | Proposta | Valor | Esforço | Gate | Módulo que estende |
| --- | --- | --- | --- | --- | --- |
| 1 | [P-02 Cobranza compatible con Ley 2300](../specs/propostas/P-02-cobranza-ley-2300.md) | Alto: risco jurídico direto e argumento contra SmartPH | Médio | G-LEGAL-COBRANZA | M8, M22, M6 |
| 2 | [P-01 Pagos y conciliación por Bre-B](../specs/propostas/P-01-bre-b-pagos-conciliacion.md) | Alto: medio que o residente pede e que 2 concorrentes declaram | Médio | G-PAY, G-FIN-RECON | M9, M35 |
| 3 | [P-05 Parqueadero tarifado](../specs/propostas/P-05-parqueadero-tarifado.md) | Médio: ingreso direto | Baixo-médio | G-PAY, G-OPS | M3, M8 |
| 4 | [P-04 Actas y convocatorias asistidas por IA](../specs/propostas/P-04-actas-asistidas-ia.md) | Médio: popular, mas dependente de revisão humana | Médio | G-IA, G-LEGAL-ASM | M10, M46, M19 |
| 5 | [P-03 Score de morosidad explicable](../specs/propostas/P-03-score-morosidad.md) | Médio: útil só com histórico | Alto | G-OBS-DASHBOARD | M8, M14 |

**Por que essa ordem:** P-02 vem primeiro porque é risco jurídico existente, não só oportunidade. P-01 vem em seguida porque tem valor claro e depende de uma verificação técnica barata (API Bre-B). P-03 fica por último porque não tem dado suficiente antes do piloto.

## 4. Ideias sem spec ainda (backlog)

Estas ideias vêm da análise de 2026-12-08 e não foram transformadas em spec nesta rodada. Cada uma precisa de decisão do CPO antes de virar proposta.

| ID | Ideia | Módulo | Observação |
| --- | --- | --- | --- |
| N5 | Postulación a administración y terna del consejo | M28 | Propi declara; valor médio para administradoras |
| N6 | Lectura de medidor por foto | M23 | Nicho ESG; Cuotafy; P3 |
| N7 | Calificação do residente na mesa de ajuda (CSAT) | M33 | Cuotafy; verificar se M33 já tem |
| N8 | Quórum em vivo por coeficiente | M10 | Propi; verificar em M10 |
| N11 | Calendário de inspeção de ascensor e RETIE | M23 ou M44 | Gap interno de SST |
| N12 | Registro de chaves e cartões de proximidade | M3 | Sem módulo |
| N13 | Propietario ausente e mandato de cobro ao arrendatário | M18 | Gap interno de censo |
| N14 | Recaudo em efectivo por corresponsal (Efecty, Baloto) | M9 | Sem cobertura |
| N10 | Painel multi-copropiedad para administradora com score | M28, M14 | Depende de P-03 |

**Não construir nesta fase:** reconhecimento facial na portaria. Riscos de biometria e custo de consentimento superam o ganho. Ver [reanalisis §5](reanalisis-competencia-gaps-oportunidades-2026-12.md).

## 5. Perguntas que bloqueiam o próximo passo

1. **CEO:** entram P-01 e P-02 no backlog de desenvolvimento? (D-1 de cada spec)
2. **Asesor:** franjas, dias, frequência e canais de cobrança (Q-1 de P-02). Sem isso, P-02 não sai de `documentado`.
3. **CTO:** Wompi ou outro procesador expõe Bre-B por API? (Q-1 de P-01)
4. **CEO:** atribuir IDs de módulo para as propostas (M54+) ou mantê-las como `P-` até decisão.

## 6. O que não foi feito nesta rodada

- Debate de 15 papéis nas propostas: pendente em todas as specs. Sem ele, nenhuma proposta é `pronto`.
- Verificação de preços e funcionalidades de concorrentes com login ou demo: pendente (Homyco, Siigo PH, SIPHO, Cuotafy).
- HogarPH: não encontrado na análise anterior; continua fora da matriz.
- Nenhum código foi escrito.

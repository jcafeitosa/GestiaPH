---
title: Registro verificado de lacunas frente à concorrência
status: draft
locale: pt-BR
last_updated: 2026-12-10
owner: CEO
---

# Registro verificado de lacunas frente à concorrência — 2026-12-10

**Base:** a lista de gaps G1–G16 e de funcionalidades novas N1–N14 de [reanalisis-competencia-gaps-oportunidades-2026-12.md](../../../product/reanalisis-competencia-gaps-oportunidades-2026-12.md). **Cada item foi conferido contra as specs de módulo na `origin/main` (89f996e).**

## Por que este registro existe

O documento de origem **está parcialmente errado**. Três afirmações não se sustentam:

| Afirmação original | Verificação | Resultado |
| --- | --- | --- |
| G1: "Bre-B: **cero menciones** em `docs/`" | M9 registra Bre-B como **D-14, decisão pendente do CEO**, fora de escopo até haver API Wompi (`M9-pagos-en-linea.md:297`) | **Não é lacuna de cobertura: é decisão pendente** |
| G2: "Ley 2300: **cero menciones**" | Aparece em M1, M10, M14 e M22. M22 RN-8 já trata contato de cobrança dentro de franjas (`M22-gestion-juridica.md:83`). Os valores são `[PENDENTE-ASESOR]` | **Coberto como regra, com dependência jurídica** |
| "terna" em 31 arquivos | A contagem casava "interna". Com limite de palavra, **0** arquivos de módulo | **Falso positivo; a lacuna de terna é real** |

Por isso a lista abaixo não é uma cópia do documento de origem. Cada item tem o veredito conferido.

## Método reproduzível

```bash
git grep -c -iwE "<termo>" origin/main -- docs/specs/modulos docs/programa/catalogo-modulos.md
```

Um termo com contagem 0 nas specs de módulos é lacuna **de especificação**. Não prova ausência de código, e foi checado nos arquivos de módulo acima. Termos com contagem > 0 precisam de leitura do trecho antes de qualquer conclusão.

## Veredito por item

### Gaps (G)

| # | Item | Veredito | Evidência | O que falta de fato | Dono |
| --- | --- | --- | --- | --- | --- |
| G1 | Pagamento e conciliação por Bre-B | **Decisão pendente** | M9 D-14 (`:297`) | Decisão do CEO e, se aprovada, API Wompi confirmada | CEO + CTO |
| G2 | Cobrança conforme Ley 2300 | **Coberto como regra; jurídico pendente** | M22 RN-8 (`:83`); M14 RN-7 (`:78`); M10 (`:72`) | Franjas e frequência de contato com o asesor | asesor |
| G3 | Score de morosidade | **Lacuna real** | `M8-cartera.md`: 0 ocorrências de "score" | Modelo de score, explicabilidade e pré-requisito de 6+ meses de histórico | CEO + CFO |
| G4 | Tarifa e cobrança de parqueadero | **Lacuna real** | parqueadero em 6 specs, nenhuma com tarifa ou cobrança | Módulo ou extensão de M3 + M8 | CEO + CFO |
| G5 | Leitura de medidor por foto com IA e cobrança ao residente | **Parcial** | M50: leitura manual de medidor compartilhado (`M50-...:18`) | Leitura por IA e cobrança ao residente | CEO |
| G6 | Leitura de fatura de proveedor com IA | **Coberto** | M48 existe (OCR de proveedor) | Nada novo; já planejado | — |
| G7 | Redação assistida de atas e convocatórias | **Lacuna real** | `M10-asambleas.md`: 0 ocorrências de "redact"; M46 sem redação assistida | Redação com revisão humana obrigatória (padrão ADR-019) | CEO + asesor |
| G8 | Factura electrónica DIAN de cuotas | **Coberto; bloqueado** | M13 emissão, gate G-FISC | Certificação PT, não é lacuna de spec | CEO |
| G9 | SLA e avaliação da mesa de ajuda | **Parcial** | SLA aparece em specs; CSAT do SAC é M33 D-8, pendente CEO (`M17-encuestas.md:186`) | Decisão D-8 do M33 | CEO |
| G10 | Exportação CSV para o contador | **Verificar** | Export existe em M13/M37; formato para contador externo não confirmado | Confirmar formato | CFO |
| G11 | Postulação a administração e terna do consejo | **Lacuna real** | "terna" com limite de palavra: 0 ocorrências | Fluxo de postulação e terna em M28 | CEO |
| G12 | Quórum ao vivo por coeficiente | **Lacuna real** | "quórum" em 11 arquivos; "vivo" e "tempo real" com quórum: 0 | Cálculo em tempo real em M10; depende de M1 coeficientes | CEO + asesor |
| G13 | Nómina PREVIRED | **Lacuna real, baixa** | PILA em 2 arquivos; PREVIRED: 0 | Formato de envio para a operadora | CFO |
| G14 | Câmera com leitura de placa e barreira | **Lacuna real, hardware** | Placa aparece só em M18 (censo de veículos). Nada de LPR em M3 | Requisito de hardware; gate G-HW-OEM | CTO + CEO |
| G15 | Botão de pânico e segurança 360 | **Coberto** | M21 | Nada novo | — |
| G16 | Reconhecimento facial na portaria | **Não construir na v1** | Recomendação do próprio documento de origem; biometria em G-DPA-BIO | Decisão de não construir | CEO |

### Funcionalidades novas (N)

| # | Item | Veredito | Relação com o registro |
| --- | --- | --- | --- |
| N1 | Tarifa de parqueadero por tempo | Lacuna real | = G4 |
| N2 | Cobrança conforme Ley 2300 (modelos, horários, registro) | Parcial | = G2; modelos e registro ainda não existem |
| N3 | Score de risco de morosidade | Lacuna real | = G3 |
| N4 | Redação assistida de atas | Lacuna real | = G7 |
| N5 | Postulação e terna | Lacuna real | = G11 |
| N6 | Leitura de medidor por foto | Parcial | = G5 |
| N7 | CSAT de mesa de ajuda | Decisão pendente | M33 D-8 |
| N8 | Quórum ao vivo | Lacuna real | = G12 |
| N9 | Recaudo por Bre-B | Decisão pendente | = G1 |
| N10 | Tablero multi-copropiedad para administradora | **Verificar** | M14 não tem a palavra "portfolio" nas specs; pode estar como "portafolio". Ler antes de concluir |
| N11 | Calendário de RETIE e ascensor | Lacuna real | RETIE: 0 ocorrências. Ascensor só como área em M44 |
| N12 | Registro de llaves e tarjetas de proximidad | **Lacuna real** | M3: 0 ocorrências de "tarjeta" ou "llave" |
| N13 | Propietário ausente e mandato de cobrança ao arrendatário | **Lacuna real** | Nenhuma ocorrência de "mandato" ou "propietario ausente" em M18 e M22 |
| N14 | Recaudo em efectivo por corresponsal com conciliação | Lacuna real | Efecty, Baloto, corresponsal: 0 ocorrências |

## Lacunas reais para o backlog

Consolidado sem repetição (G e N juntos):

1. **Score de morosidade** (G3/N3). CEO + CFO. Exige histórico; priorizar depois da cartera (M8).
2. **Tarifa de parqueadero** (G4/N1). CEO + CFO. Extensão de M3 + M8.
3. **Redação assistida de atas** com revisão humana (G7/N4). CEO + asesor.
4. **Postulação e terna** (G11/N5). CEO. Extensão de M28.
5. **Quórum ao vivo** (G12/N8). CEO + asesor. Depende de M1.
6. **RETIE e calendário de ascensor** (N11). CEO. Extensão de M44.
7. **Registro de llaves e tarjetas** (N12). CEO. Extensão de M3.
8. **Propietário ausente e mandato** (N13). CEO + asesor. Extensão de M18.
9. **Recaudo por corresponsal** (N14). CEO + CFO. Extensão de M9.
10. **PREVIRED** (G13). CFO. Baixa prioridade.
11. **LPR de placas** (G14). CTO + CEO. Hardware, gated.
12. **Leitura de medidor por IA** (G5/N6). CEO. Baixa prioridade, nicho ESG.

**Nenhum destes itens virou módulo novo nem spec.** Cada um precisa de decisão do dono antes de entrar no catálogo. Acrescentar 12 módulos com decisões pendentes aumentaria o backlog bloqueado; o caminho é encaixá-los como extensão dos módulos indicados, quando a decisão existir.

## O que este registro não cobre

- Os vereditos "Verificar" (G10, N10) precisam de leitura de trecho.
- A análise de concorrência ainda não foi revisada por pessoa.
- O documento de origem não foi reescrito; este registro o corrige.

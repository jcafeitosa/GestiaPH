# Propostas de spec (oportunidades 2026-12)

Specs de oportunidade da análise de concorrência de 2026-12, com ID próprio no catálogo canônico M1–M75 (74 módulos, sem M41) ou, para M76–M79, em spec fora da contagem; próximo livre M80 e linha no [índice único de módulos](../../modulos/README.md), que é a fonte de estado/completude — este README não duplica estado, só aponta. IDs M54–M58 atribuídos em 2026-12-10; M66–M71 e M75 entraram na publicação da auditoria 2026-12. Seguem o padrão de 15 seções de [docs/specs/modulos/README.md](../modulos/README.md), incluindo matriz de partes (§3).

## Estado destes documentos

- Estado de preparação: `documentado` (rascunho), **nunca** `pronto` até debate de 15 papéis e matriz de partes fechados.
- Estado de evidência: **não é uniforme** — pelo índice único (2026-12-12): M67, M69, M70, M71 e M75 estão `parcial` com código mergeado; M54/M55 `dominio`; M56, M57, M58, M66 e M68 `planejado`. Quem manda é o índice; divergência aqui é bug deste README.
- O debate de 15 papéis da seção 11 **não foi realizado**. Fica registrado como pendente em cada arquivo. Sem ele, nenhuma proposta pode virar `pronto`.
- Decisões `D-n` estão em `pendente CEO` ou `pendente asesor`. Nada aqui é decisão.
- IDs M54–M58 foram atribuídos em 2026-12-10 pelo CEO delegado (ver decisões abaixo). O catálogo antigo foi arquivado; a fonte vigente é o índice único.

## Decisões do CEO (2026-12-10)

| Proposta | ID | Decisão | Ordem no backlog |
| --- | --- | --- | --- |
| Cobranza compatible con Ley 2300 | M54 | Entra no backlog | 1 (primeiro) |
| Pagos y conciliación por Bre-B | M55 | Entra no backlog | 2 |
| Parqueadero tarifado | M56 | Entra no backlog | 3 |
| Actas asistidas por IA | M57 | Entra no backlog | 4 |
| Score de morosidad explicable | M58 | Entra no backlog | 5 |
| Señales del entorno desde la app de residentes | M66 | Entra como propuesta, revocable por Julio; fase 0 de validación antes de qualquer código | 6 |

A decisão **não** torna nenhuma spec `pronto`. Cada uma ainda precisa do debate de 15 papéis (seção 11) e das decisões `D-n` de asesor e CEO. Os pontos jurídicos, Ley 2300 incluída, seguem `[PENDENTE-ASESOR]`.
- Texto jurídico (Ley 2300, Ley 675, DIAN) não é parecer. Tudo que depende de interpretação legal está marcado `[PENDENTE-ASESOR]`.

## Índice e ordem sugerida (valor × esforço)

| ID | Proposta | Estado (índice) | Estende | Gate principal | Valor | Esforço |
| --- | --- | --- | --- | --- | --- | --- |
| [M54](M54-cobranza-ley-2300.md) | Cobranza compatible con Ley 2300 | dominio 15% | M8, M22, M6 | G-LEGAL-COBRANZA | Alto (risco jurídico direto) | Médio |
| [M55](M55-bre-b-pagos-conciliacion.md) | Pagos y conciliación por Bre-B | dominio 10% | M9, M35 | G-PAY, G-FIN-RECON | Alto | Médio |
| [M56](M56-parqueadero-tarifado.md) | Tarifa y cobro de parqueadero por tiempo | planejado 5% | M3, M8 | G-PAY, G-OPS | Médio | Baixo-médio |
| [M57](M57-actas-asistidas-ia.md) | Redacción asistida de actas y convocatorias | planejado 8% | M10, M46, M19 | G-IA, G-LEGAL-ASM | Médio | Médio |
| [M58](M58-score-morosidad.md) | Score de morosidad explicable | planejado 3% | M8, M14 | G-OBS-DASHBOARD, G-LEGAL-COBRANZA | Médio | Alto (depende de histórico) |
| [M66](M66-sensores-celular-residentes.md) | Señales del entorno desde la app de residentes | planejado 5% | M4, M5, M12, M21 | G-MOBILE-STORE, G-DPA-SENSORES | Alto (evidência de ruído) | Médio-alto |
| [M67](M67-tipologias-copropiedad-modelo-flexivel.md) | Tipologias de copropiedad y modelo espacial configurable (T1–T14, wizard; [ADR-030](../../architecture/adr/ADR-030-modelo-espacial-configuravel-copropiedad.md)) | parcial 35% | M1, M62 | G-TENANT | Alto | Médio |
| [M68](M68-catalogo-sensores-fijos.md) | Catálogo de sensores fijos e integración con módulos | planejado 5% | M3, M7, M8, M9, M11, M13, M14, M21, M64 | G-MQTT-DISPOSITIVOS, G-TENANT, G-SAFETY-LOCAL | Alto | Alto (hardware e integração) |
| [M69](M69-intranet-residente.md) | Intranet del residente por copropiedad | parcial 40% | M6, M16, M33 | G-INTRANET | Alto | Médio |
| [M70](M70-wifi-areas-comunes.md) | Gestión de Wi-Fi en áreas comunes (RADIUS, convidado `gest`) | parcial 60% | M2, M21 | G-WIFI-RADIUS | Médio | Médio |
| [M71](M71-seguridad-video-frigate-mediamtx.md) | Seguridad por vídeo y control de acceso en el edge (Frigate + MediaMTX) | parcial 35% | M21, M12, M65, M3, M7, M2 | G-TENANT, G-DPA-VIDEO, G-LPR-LEGAL, G-HW-OEM | Alto | Alto (hardware e borda) |
| [M75](M75-vision-360-analytics-prediccion.md) | Visión 360: analytics, benchmarks y predicción ([catálogo de métricas](M75-catalogo-metricas.md)) | parcial 30% | M14, M37, M42, M58, M73, M74 | G-TENANT, G-OBS-DASHBOARD, G-IA, G-DPA-ANALYTICS | Alto | Alto (depende de eventos de todos los módulos) |

Síntese de mercado, gaps e ranking: [docs/product/oportunidades-concorrencia-2026-12.md](../../product/oportunidades-concorrencia-2026-12.md).

## Regras comuns a todas as propostas

- Isolamento por tenant: toda tabela nova carrega `coproperty_id` (ou `management_company_id` quando for visão de administradora) e RLS, como as demais.
- Jurisdição: `country_code = 'CO'` em toda entidade que carrega regra ou valor. Nenhum `if (country === 'CO')` no domínio.
- Dinheiro: centavos em inteiro (`bigint`), moeda COP, sem ponto flutuante.
- Escritas financeiras exigem `Idempotency-Key`.
- Textos ao usuário em es-CO; identificadores em inglês.

Nota: M67/M69/M70 nasceram como bullets soltos neste README (2026-12-10, revogáveis por Julio) e ganharam linha na tabela acima na correção A-14 da auditoria total; o alias antigo do M67 foi aposentado na publicação e não deve ser usado. O anexo [M75-catalogo-metricas.md](M75-catalogo-metricas.md) não é spec separada: estado/completude do M75 vivem só na linha do índice (A-18).

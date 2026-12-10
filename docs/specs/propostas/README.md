# Propostas de spec (oportunidades 2026-12)

Rascunhos de spec para oportunidades que a análise de concorrência de 2026-12 identificou e que **ainda não têm módulo próprio** no catálogo M1–M53. Seguem o padrão de 15 seções de [docs/specs/modulos/README.md](../modulos/README.md).

## Estado destes documentos

- Estado de preparação: `documentado` (rascunho), **nunca** `pronto`. Nenhum destes arquivos é aceito para desenvolvimento por agentes.
- Estado de evidência: `spec-only` (sem código).
- O debate de 15 papéis da seção 11 **não foi realizado**. Fica registrado como pendente em cada arquivo. Sem ele, nenhuma proposta pode virar `pronto`.
- Decisões `D-n` estão em `pendente CEO` ou `pendente asesor`. Nada aqui é decisão.
- Números de módulo (M54+) e IDs de gate são decisão do CEO. Enquanto não houver, as propostas usam o prefixo `P-` e apontam para o módulo que as estende.
- Texto jurídico (Ley 2300, Ley 675, DIAN) não é parecer. Tudo que depende de interpretação legal está marcado `[PENDENTE-ASESOR]`.

## Índice e ordem sugerida (valor × esforço)

| ID | Proposta | Estende | Gate principal | Valor | Esforço |
| --- | --- | --- | --- | --- | --- |
| [P-02](P-02-cobranza-ley-2300.md) | Cobranza compatible con Ley 2300 | M8, M22, M6 | G-LEGAL-COBRANZA | Alto (risco jurídico direto) | Médio |
| [P-01](P-01-bre-b-pagos-conciliacion.md) | Pagos y conciliación por Bre-B | M9, M35 | G-PAY, G-FIN-RECON | Alto | Médio |
| [P-05](P-05-parqueadero-tarifado.md) | Tarifa y cobro de parqueadero por tiempo | M3, M8 | G-PAY, G-OPS | Médio | Baixo-médio |
| [P-04](P-04-actas-asistidas-ia.md) | Redacción asistida de actas y convocatorias | M10, M46, M19 | G-IA, G-LEGAL-ASM | Médio | Médio |
| [P-03](P-03-score-morosidad.md) | Score de morosidad explicable | M8, M14 | G-OBS-DASHBOARD, G-LEGAL-COBRANZA | Médio | Alto (depende de histórico) |

Síntese de mercado, gaps e ranking: [docs/product/oportunidades-concorrencia-2026-12.md](../../product/oportunidades-concorrencia-2026-12.md).

## Regras comuns a todas as propostas

- Isolamento por tenant: toda tabela nova carrega `coproperty_id` (ou `management_company_id` quando for visão de administradora) e RLS, como as demais.
- Jurisdição: `country_code = 'CO'` em toda entidade que carrega regra ou valor. Nenhum `if (country === 'CO')` no domínio.
- Dinheiro: centavos em inteiro (`bigint`), moeda COP, sem ponto flutuante.
- Escritas financeiras exigem `Idempotency-Key`.
- Textos ao usuário em es-CO; identificadores em inglês.

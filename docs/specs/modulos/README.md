# Padrão de especificação de módulo (pronto para desenvolvimento)

Cada arquivo `M<n>-<slug>.md` segue esta estrutura. "Pronto para desenvolvimento" = documentação completa e sem lacuna técnica. Não significa liberação: a liberação de código depende do gate indicado em **Bloqueios**.

## Estados

| Estado de evidência | Significado |
| --- | --- |
| `real` | Código e testes no repo, com `path:line`. |
| `parcial` | Parte implementada, com `path:line`. |
| `fixture` | Só dados de fixture ou stub; não é produto. |
| `spec-only` | Sem código. |

| Estado de preparação | Critério |
| --- | --- |
| `documentado` | Todas as seções obrigatórias abaixo preenchidas; sem `TBD`; escopo completo do módulo (sem recorte de MVP). |
| `pronto` | `documentado`, debate de 15 papéis registrado na seção 11, e zero decisões pendentes bloqueantes. Só `pronto` é aceito para desenvolvimento por agentes. |
| `bloqueado` | `documentado`, mas com decisão CEO ou asesor legal pendente (listada com dono). |

## Regra de escopo: sistema completo, não MVP

- O GestiaPH é um sistema completo. Nenhum módulo ou funcionalidade é especificado como MVP, primeira fase ou "post-MVP".
- Uma spec só é aceita para desenvolvimento quando está `pronto`. Módulo incompleto ou sem documentação não entra em backlog de agentes.
- Recorte de escopo só existe como decisão `D-<n>` com dono e estado (`pendente CEO` ou `aceita`). Sem `D-<n>`, "fase", "MVP" e "fora de escopo nesta fase" são proibidos.
- Rótulos de fase de fontes antigas (`catalogo-modulos.md`, debates) são citados como fonte, não como limite de escopo.
- Toda funcionalidade nova passa pelo debate com a equipe completa (15 papéis, seção 11) antes de virar spec.

## Seções obrigatórias

1. **Escopo**: entra / não entra, público, épica.
2. **Bloqueios**: gates `G-*` e ADRs que impedem a liberação, com estado e link. O estado que a spec escreve é uma **cópia datada**; o estado vigente de cada gate está em [decisoes-autonomas.md](../../programa/gates/decisoes-autonomas.md). Se os dois divergirem, vale o registro canônico.
3. **Atores e permissões**: matriz papel × ação (`✔`, `✖`, `✔ própria unidade`).
4. **Histórias e regras de negócio**: `US-<n>` (quem, quer, para quê) e `RN-<n>` (regra com fonte). Regra jurídica marcada `[PENDENTE-ASESOR]`.
5. **Modelo de dados**: tabelas com colunas (nome, tipo, nulo, PII sim/não), chave de tenant (`coproperty_id` ou `management_company_id`), `country_code` (ISO 3166-1 alpha-2, em toda entidade que carrega regra ou valor de jurisdição), índices, restrições de unicidade e idempotência. Só nomes planejados; evidência de existência com `path:line`.
6. **API**: método, caminho, papel, corpo de entrada, resposta, erros (código HTTP e código de erro), exigência de `Idempotency-Key` quando houver escrita financeira ou de pagamento.
7. **Eventos**: nome do tópico, produtor, consumidores, payload mínimo, entrega (outbox ou MQTT).
8. **Requisitos não funcionais**: retenção, auditoría, fuso (`America/Bogota` na Colômbia; por país no futuro), locale `es-CO` para textos ao usuário, moeda e formatos fiscais por jurisdição, limites de taxa quando houver API pública.
9. **Estado real no repo**: evidência com `path:line`; `fixture` rotulado como fixture.
10. **Testes**: `T-<n>` mapeado a `US-`/`RN-`. Cada teste deve falhar com um defeito plausível de consumidor (isolamento de tenant, idempotência, permissão, valor monetário, limite legal).
11. **Debate e decisões**: debate simulado com a **equipe completa** (CEO, CTO, SD, SA, DP, CPO, CFO, COO, CMO, CHRO, CCO, CCS, CSO, Legal, Crítico). Tabela com uma linha por papel (posição e objeção/condição), tabela `D-<n>` (decisão, fonte, estado: `aceita` / `pendente CEO` / `pendente asesor`) e objeções do Crítico `C-<n>`. Papel sem posição no módulo registra "sem impacto" com motivo. Debates aqui não são decisões do CEO.
12. **Perguntas abertas**: pergunta exata, dono (CEO, asesor, operação, engenharia) e prazo quando existir.
13. **Riscos e dependências** (máximo 5).
14. **Fora de escopo**: itens fora do sistema, sem recorte de fase. Cada recorte cita `D-<n>` com dono e estado.
15. **Backlog**: IDs `<ID>-<n>`, épica, dependência de gate.

## Regras de redação

- Idioma: o arquivo mantém o idioma existente (pt-BR ou es-CO). Identificadores de tabela, rota e evento em inglês.
- Não emitir parecer jurídico. Perguntas exatas vão para o asesor.
- Não usar `TBD`, `a definir` ou `MVP` sem `D-<n>` pendente associado.
- Números de negócio (plazos, porcentajes, franjas horarias) vêm de fonte citada ou ficam `[PENDENTE-ASESOR]`.
- Não repetir valores de segredo.

## Jurisdição (multi-país)

Regra de plataforma: o GestiaPH deve se adequar à legislação de cada país. Fase atual: **Colômbia (`CO`)**. Expansão prevista: **países de América Latina distintos de Brasil** (`BR`, fora do sistema, D-O1). Brasil fica fora do escopo de produto, de dados e de design; nenhuma regra, integração ou campo fiscal brasileiro entra nas specs.

- Regra legal, fiscal, de prazo, de consentimento ou de documento é **dado por jurisdição**, não constante no código. Cada regra carrega `country_code` e fonte.
- Código de domínio não contém `if (country === 'CO')` espalhado: a variação passa por configuração ou tabela de regras por país, com `CO` como única implementação nesta fase.
- Cada spec declara: jurisdição aplicável (`CO`), o que é específico da Colômbia (Ley 675, Ley 2300, DIAN, Wompi COP, `America/Bogota`) e o que seria reaproveitado em outro país.
- Moeda, identificação fiscal, documento de cobrança e autoridade de proteção de dados são variáveis por país; nenhuma spec assume COP ou NIT como universais.
- Dados de residentes de outros países: residência de dados e transferência internacional entram como pergunta de asesor por país antes de cada expansão. Estado: `[PENDENTE-ASESOR]`.
- Expansão para país novo exige ADR própria e revisão de gates legais do país. Não é liberação automática.
- Arquitetura de referência (núcleo neutro, pacote de país, adaptadores por capacidade, pagamentos, fiscal, documento, banco): [docs/architecture/multi-pais-nucleo-y-adaptadores.md](../../architecture/multi-pais-nucleo-y-adaptadores.md). Países além de `CO` entram por pacote e adaptador, nunca por ramo no núcleo.
- **M64** Barramento e registro de agentes (spec-only, bloqueado): [M64-barramento-agentes.md](M64-barramento-agentes.md). Estende M42; sem código.

## Especificações de shells

- [M14 — Shells de dashboard DB-0 a DB-F](M14-shells-dashboards.md)

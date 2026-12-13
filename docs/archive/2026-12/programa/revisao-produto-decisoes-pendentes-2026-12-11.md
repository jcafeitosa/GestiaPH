---
title: Revisão de produto das decisões provisórias pendentes — 2026-12-11
status: revisão documental histórica (2026-12-11; não é decisão vigente)
locale: pt-BR
date: 2026-12-11
---

# Revisão de produto das decisões provisórias pendentes — 2026-12-11

> **Nota de publicação (2026-12-12, recorte do #640):** revisão histórica
> publicada como registro. Decisões posteriores do Julio (D6 Baileys sem
> WhatsApp oficial, D19 QR/NFC pelo app, D20 só pagamento do condomínio no
> app, D21 SAC canal único) e o plano mestre de execução prevalecem onde
> divergirem; os encaminhamentos abaixo só valem onde não foram
> superseded. Julio liberou o processamento do #640 em 2026-12-12 15:46 -05.

## Escopo e método

Comparei o TSV provisório de decisões (`all-drafts.tsv`, arquivo de trabalho fora do repo) com as 562 linhas de `docs/programa/decisoes-ceo-2026-12-10.tsv` e com as decisões, gates e resoluções de produto/jurídicas citadas abaixo. A comparação foi pela chave `(módulo, D-id)`, seguida de leitura contextual das fontes citadas; coincidência de chave, sozinha, não foi tratada como confirmação de compatibilidade.

**Reconciliação da contagem:** o TSV provisório tem 121 linhas físicas incluindo cabeçalho, portanto **120 decisões**, com 120 chaves distintas. Todas as 120 chaves aparecem no registro do CEO: 76 `pendente-asesor`, 26 `pendente-contador` e 18 `pendente-externo`. O pedido refere-se a 121 decisões; não há uma 121.ª linha de decisão no arquivo fornecido. A distribuição temática provisória é: Ley 1581/retenção 29 (inclui a grafia divergente `ley1581-retencion-auditoria`), dinero/fiscal 24, legal/asamblea/firma 13, comunicaciones 9, otro 9, RH 9, producto/UX 8, hardware 6, marketplace 6, arquitetura 5, IA 1 e papéis/RBAC 1.

Nenhuma das 120 linhas é classificada como `decidida` no TSV do CEO de 10/12; isso não torna as propostas automaticamente compatíveis com decisões posteriores registradas em outros documentos. Em particular, `docs/product/decisoes.md` contém decisões do CEO posteriores à consolidação do TSV. O registro do CEO diz que não altera specs nem gates; portanto, esta revisão aponta conflitos e lacunas, não aplica as propostas às especificações.

## Contradições e conflitos de decisão

### Contradições reais

1. **Unidade monetária — M8 D-1, M13 D-4, M49 D-8.** O rascunho usa `amount_cop bigint`, que representa COP inteiros, e proíbe frações. A decisão posterior do CEO em `docs/product/decisoes.md:106-109` determina unidade menor inteira, `amount_minor` (centavos de COP), e declara que reverte M13 D-4. A decisão de M8 D-1 sobre imputação explícita por `charge_id` é compatível; a unidade `amount_cop` acrescentada ao texto não é. M49 D-8 repete a incompatibilidade ao rejeitar frações de COP. **Classificação:** contradição direta com decisão do CEO posterior; corrigir unidade e mapear os valores antes de especificar implementação.

2. **Confirmação de pânico — M52 D-25 × M21 RN-05/RN-06.** M52 D-25 proíbe confirmação visível no dispositivo do residente e restringe a confirmação ao painel de staff. M21 RN-06 exige confirmação na UI antes do envio; RN-05 prevê push ao supervisor e relé MQTT opcional. A própria tabela M52 D-25 identifica conflito com as duas regras de M21 (`M52-equipo-operativo.md:610`; `M21-seguridad-conjunto.md:90-91`). O rascunho não identifica como harmonizar o fluxo nem o que “confirmação” significa para o usuário que aciona. **Classificação:** contradição entre contratos de módulos, não mero conflito de responsabilidade. **Esclarecer:** com CPO/CSO, definir quem aciona na v1 (residente ou staff), qual confirmação vê cada papel e se confirmação de envio pode existir sem sinal no dispositivo do residente; atualizar M21 e M52 em conjunto.

3. **Rótulo de patrocínio — M28 D-4, M29 D-9 e M30 D-5.** O rascunho prescreve `«Patrocinado»` em M28/M30, mas M29 D-9 exige como rótulo único cross-module `“Contenido patrocinado”`. O registro do CEO reproduz as mesmas variantes em M28 D-4/M30 D-5 e M29 D-9 (`decisoes-ceo-2026-12-10.tsv:341,352`; `M29-ads.md:326`). Não podem ser simultaneamente o texto único em todas as superfícies. **Classificação:** contradição de copy entre módulos e superfícies, não de gate. **Esclarecer:** escolher uma única string es-CO, revisar com asesor e propagar para M28–M30 antes de publicar patrocínio.

### Conflito com resolução provisória mais recente

4. **Crise fora da janela — M6 D-2.** O rascunho aplica a janela mais restritiva também a `crisis`, sem contornar opt-out até parecer. A resolução provisória de 11/12, `resolucoes-juridicas-destravadas-2026-12-11.md:89-90`, prevê `crisis` fora da janela com justificativa e aprovador, embora não permita contornar opt-out externo sem parecer. O registro do CEO de 10/12 ainda marcava a questão como pendente (`decisoes-ceo-2026-12-10.tsv:80-81`); logo, não é contradição com uma decisão CEO já fechada, mas é incompatibilidade entre o rascunho e a resolução provisória mais recente. **Esclarecer:** confirmar se a política provisória de 11/12 permanece vigente ou se a proposta de janela sem exceção a substitui; manter separado o bypass de horário do bypass de opt-out.

### Lacunas, escopo ou precedência documental — não são contradições comprovadas

- **Retenção M3 D-7 e M4 D-7.** O rascunho fixa 90 dias como padrão. A resolução de 10/12 apoiava esse padrão como escolha de produto, não como prazo legal (`resolucoes-juridicas-retencao-2026-12-10.md:24-29`); o registro do CEO continua indicando prazo sem número até aconselhamento (`decisoes-ceo-2026-12-10.tsv:269,271`). A resolução de 11/12 mais recente muda para TTL por finalidade, sem número (`resolucoes-juridicas-destravadas-2026-12-11.md:32,34`). Há precedência temporal/documental não explicitada, não evidência de que 90 dias seja prazo legal. **Esclarecer:** o dono deve ratificar ou retirar o default de 90 dias e alinhar M3/M4 e a política de retenção; não ativar purga com base apenas na resolução anterior.
- **Janela de chamadas M15 D-6.** O rascunho veda chamadas fora da janela, salvo exceção legal posteriormente confirmada. A resolução de 11/12 recomenda não criar exceção de portería por falta de norma verificada (`resolucoes-juridicas-destravadas-2026-12-11.md:93`). Como a exceção do rascunho depende de confirmação futura, não é conflito operacional imediato; falta explicitar que não há exceção ativa agora.
- **M51 D-7: conselho/asamblea vs. exploração de bem comum.** A proposta exige reglamento autorizador e asamblea para uso/exploração de bem comum. A resolução de 10/12 condiciona o consejo à delegação no reglamento e exige asamblea nos demais casos (`resolucoes-juridicas-traspaso-espacios-personal-2026-12-10.md:19`). O texto do rascunho é mais restritivo para a subclasse “bem comum”, mas não esclarece se todos os espaços ou todos os arrendatários não residentes caem nela. Não extrapolar a regra para espaço privado ou operação delegada. **Esclarecer:** definir a classe do ativo e como se comprova autorização no reglamento/ata antes de habilitar contrato.
- **M16 D-5 e M34 D-2: retenção.** Os valores de M16 (10 anos, 20 anos, permanente) aparecem como resoluções provisórias anteriores; as decisões do CEO seguem marcando validação jurídica pendente. Para M34, o rascunho corretamente não ativa os prazos 10/5 anos. A resolução de 11/12 ainda aponta bases não verificadas para algumas categorias (`resolucoes-juridicas-destravadas-2026-12-11.md:38,49`). Não classificar as propostas de M16 como prazos legais aprovados nem ativar expurgo sem o parecer/documentação exigidos.
- **M52 D-2 (cadastro de staff) e M53 D-KB-10 (benchmark entre tenants).** São escopos diferentes; o primeiro trata de vínculo e visibilidade de colaboradores entre conjuntos da administradora; o segundo de reutilização de dados entre tenants. O rascunho mantém ambos bloqueados por validação/consentimento, portanto não há contradição entre eles. As bases, papéis de responsável/encarregado e contratos ainda não estão confirmados.
- **M52 D-29 (retenção de pânico).** O rascunho propõe não expurgar automaticamente até parecer; a resolução de 10/12 sugere 5 anos e 10 anos em reclamação/processo, com confiança C no número (`resolucoes-juridicas-traspaso-espacios-personal-2026-12-10.md:34`). A proposta conservadora não contradiz o valor como resolvido-provisório, mas deixa retenção efetiva sem prazo e pode acumular PII. Definir prazo operacional e acesso restrito sem representar o número como obrigação legal.

## Itens sem contrato executável suficiente

“Não implementável como escrito” aqui significa ausência de parâmetro, condição verificável ou pré-requisito externo para uma fatia executável; decisões que expressamente mantêm algo bloqueado são tratadas como bloqueios intencionais, não como defeitos.

| Item | O que impede a implementação/validação | Próximo esclarecimento |
|---|---|---|
| M52 D-27 — rate limit do pânico | “Limite por usuário e unidade” não especifica quantidade, janela, escopo de contagem nem comportamento de reset. “Modo de treino” não define papéis, sinalização, efeitos ou isolamento de dados. A spec M52 D-27 também lista essas perguntas como pendentes (`M52-equipo-operativo.md:612`). | CSO/CPO definem limiares e fluxo de treino; Legal/CSO definem se alguma sanção é permitida. Até lá, não existe critério testável de 429/treino. |
| M53 D-KB-3 — k≥5 tenants e n≥10 transações | Há números propostos, mas não definição operacional de janela, unidade de célula, tenant elegível, consultas repetidas, supressão complementar ou proteção contra inferência por consultas. O registro do CEO marca a técnica sem análise como pendente (`decisoes-ceo-2026-12-10.tsv:320`); a resolução posterior diz que a lei não fixa k e que limites são política interna (`resolucoes-juridicas-traspaso-espacios-personal-2026-12-10.md:42`). | CTO/Legal documentam modelo de ameaça, especificação de supressão e testes de reidentificação antes de liberar agregados. Não tratar 5/10 como limiar validado. |
| M52 D-2 — cadastro central e assignações | A proposta escolhe `management_company` e RLS por conjunto, mas deixa empregador/NIT, contrato e base de circulação entre conjuntos para revisão. A própria RN-2 exige que cada conjunto veja somente suas assignações (`M52-equipo-operativo.md:183,587`). Sem delimitar os campos do registro central e os dados projetados a cada tenant, não há critério suficiente para validar a fronteira de privacidade. | Asesor/administradora confirmam controlador, operador, empregador e contrato; CTO especifica projeção mínima, permissões e testes de isolamento antes de implementação com PII ou GA. |
| M35 D-3 — ordem de piloto dos bancos | A ordem BCOL/DAV/BBOG não cria por si só um piloto executável: o registro CEO declara ausência de acesso a extrato/API e sandbox (`decisoes-ceo-2026-12-10.tsv:155`), e G-BANK-MCP está aberto (`gates/decisoes-autonomas.md:35`). | CFO/CTO obtêm acesso e evidência de sandbox; confirmar ordem como sequência operacional, sem apresentá-la como prioridade de mercado. |
| M31 D-13 e M47 D-2/D-4 | São `bloqueada-externa` por desenho: falta arquitetura de produção com região/shards, especificação/amostras de Siigo/Helisa e plano de contas validado. O texto corretamente proíbe inventar essas escolhas; não há como fechar a implementação sem os artefatos externos listados. | CTO/infra documentam topologia antes de implantar produção; fornecedores e CFO entregam formato e plano de contas antes de habilitar import/export. |

Também separar **M39 D-7**: a regra de idempotência por `(coproperty_id, device_id, vendor_event_id)` está especificada, mas a proposta depende do fechamento de G-RH-TIME-ENGINE e de prova de sincronização offline. É um bloqueio de gate/teste, não evidência de que a chave seja impossível. Não habilitar offline antes dessa prova, como diz o rascunho.

## Cinco decisões de maior risco de produto

| Prioridade | Decisão | Evidência no repositório | Por que é risco / próximo esclarecimento |
|---:|---|---|---|
| 1 | M8 D-1, M13 D-4 e M49 D-8 — unidade monetária | CEO determina `amount_minor` em centavos de COP e reverte M13 D-4 (`docs/product/decisoes.md:106-109`); propostas usam `amount_cop`/COP inteiro. | Erro de escala pode distorcer cobrança, liquidação, relatórios e reconciliação. CFO/CTO devem fixar unidade canônica, conversões e contrato com Wompi antes de novas decisões de dinheiro; preservar `charge_id` explícito de M8.
| 2 | M52 D-25 — confirmação do pânico | M21 RN-06 exige confirmação na UI e M52 D-25 a suprime no dispositivo do residente (`M21-seguridad-conjunto.md:90-91`; `M52-equipo-operativo.md:610`). | Ambiguidade no acionamento de emergência pode produzir duplicidade ou falsa percepção de que o pedido foi recebido. CPO/CSO definem personas autorizadas, recibo por papel, comportamento de retry e fallback staff; alinhar as duas specs.
| 3 | M6 D-2 — janela de crise e opt-out | O rascunho mantém `crisis` dentro da janela; a resolução de 11/12 a excetua da janela, mas não libera opt-out (`resolucoes-juridicas-destravadas-2026-12-11.md:89-90`). | Regras distintas por canal/categoria afetam comunicações urgentes e risco de contato indevido; Ley 2300 aplicada a PH continua explicitamente não confirmada. O CEO/asesor deve ratificar regra provisória, alcance de canal e precedência entre horário e consentimento antes de habilitar envio externo.
| 4 | M3 D-7 e M4 D-7 — retenção padrão de 90 dias | O rascunho/decisão anterior citam 90 dias; o CEO mantém período sem número (`decisoes-ceo-2026-12-10.tsv:269,271`) e a resolução mais recente deixa TTL por finalidade sem número (`resolucoes-juridicas-destravadas-2026-12-11.md:32,34`). | O default define exposição de documentos, fotos e metadados de visitantes/paquetes; a fonte de 11/12 não valida prazo numérico. CPO/asesor escolhem ou retiram o default e definem exceções de incidente; manter purga desabilitada enquanto houver divergência.
| 5 | M52 D-2 — cadastro de colaboradores compartilhado pela administradora | A proposta centraliza em `management_company`; RN-2 limita cada conjunto às próprias assignações; a resolução jurídica registra empregador e cessão entre conjuntos como não verificados (`M52-equipo-operativo.md:183,587`; `resolucoes-juridicas-traspaso-espacios-personal-2026-12-10.md:23`). | A fronteira entre empregador, administradora e copropiedad pode expor dados laborais entre tenants ou atribuir responsabilidades erradas. Confirmar empregador/NIT, contrato/base, campos mínimos por conjunto e testes RLS; não importar PII nem habilitar leitura cross-tenant antes disso.

**Risco adicional que exige bloqueio de publicação:** M53 D-KB-3 propõe agregação cross-tenant com k/n numéricos sem teste de reidentificação documentado. Embora não esteja entre as cinco decisões acima, não publicar benchmark ou agregado até a validação CTO/Legal indicada no quadro de itens sem contrato executável.

## Encaminhamento

1. Corrigir a unidade monetária para a decisão CEO vigente e reconciliar as referências M8/M13/M49.
2. Resolver em conjunto M21/M52 D-25 e ratificar a exceção de horário `crisis` em M6 D-2.
3. Designar precedência explícita para retenção M3/M4 (90 dias versus TTL sem número) e impedir purga até então.
4. Manter os itens classificados como bloqueados sem habilitar código, conteúdo público, integração ou GA antes dos artefatos e aprovações descritos.
5. Reconciliar a contagem da entrada: se eram esperadas 121 decisões de dados, fornecer a linha ausente; o arquivo recebido contém 120.

## Limitações

- O arquivo de entrada não contém 121 registros de decisão: contém 120, além do cabeçalho; não inferi uma linha ausente.
- A comparação não é parecer jurídico/contábil, teste de implementação nem aprovação de gate. As resoluções citadas marcam diversos fundamentos como provisórios, não verificados ou dependentes de assessor, CFO, fornecedor ou laboratório.
- `bun run graphify:check` não concluiu: faltam `vendor/graphify`, `.graphify/.venv` e a CLI Graphify local. A revisão foi documental e por chave direta; não usei grafo AST.

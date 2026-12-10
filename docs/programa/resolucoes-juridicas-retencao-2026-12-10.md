# Resoluções jurídicas provisórias: retenção, direitos do titular e receita de bens comuns (2026-12-10)

Todas as resoluções abaixo são `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`. Fontes: textos oficiais colombianos lidos em compilações públicas (conferir com o Diario Oficial antes de qualquer uso em copy ou contrato). Confiança: A = texto lido na íntegra, B = texto lido com lacuna ou número de artigo inferido, C = sem fonte primária.

Pedido: CPO, por decisão do CEO. Complementa [resolucoes-juridicas-provisorias-2026-12-10.md](resolucoes-juridicas-provisorias-2026-12-10.md). Nada deste documento entra em código ou copy sem validação humana; a purga por retenção permanece atrás de feature flag desligada até a revisão do Julio.

## Normas lidas

| Norma | O que diz (resumo) | Confiança |
| --- | --- | --- |
| Decreto 1377/2013 art. 11, compilado no Decreto 1074/2015 art. 2.2.2.25.2.8 | Responsável e encarregado só podem coletar, guardar, usar ou circular dados pelo tempo "razoável e necessário", considerando aspectos administrativos, contábeis, fiscais, jurídicos e históricos; cumprida a finalidade, devem suprimir, salvo dever legal ou contratual. Exige procedimentos documentados. | A |
| Ley 1581/2012 art. 14 | Consulta: 10 dias úteis, prorrogável por até 5 dias úteis, com motivo. | A |
| Ley 1581/2012 art. 15 | Reclamo: 15 dias úteis, prorrogável por até 8 dias úteis; legenda "reclamo en trámite" em até 2 dias úteis. | A |
| Código de Comercio art. 60 | Livros e papéis de comerciante: guardar "cuando menos por diez años". | A |
| Ley 791/2002 art. 8 (Código Civil art. 2536) | Ação executiva prescreve em 5 anos; ordinária em 10. | A |
| Decreto 1443/2014 art. 13 (conteúdo incorporado ao Decreto 1072/2015, art. 2.2.4.6.13) | Registros de SG-SST listados (exames médicos, perfis epidemiológicos, medições, capacitação, EPP): mínimo 20 anos contados do fim da relação de trabalho. | B (número do artigo no Decreto 1072 inferido pelo nome) |
| Ley 675/2001 arts. 47 e 51 num. 2 | Atas assinadas por presidente e secretário; o administrador mantém o livro de atas e o registro de proprietários e residentes. Nenhum prazo de guarda. | B |
| Ley 675/2001 art. 19 parágrafo 2 | Texto lido literalmente (PDF da SIC): os reglamentos podem autorizar a exploração econômica de bens comuns, sem negócio que transfira o domínio; a exploração não pode impedir a circulação, afetar a estrutura nem contrariar normas urbanísticas e ambientais; as contraprestações "serán para el beneficio común de la copropiedad" e se destinam a expensas comuns ou a gastos de investimento, conforme a asamblea. | A |
| Ley 675/2001 arts. 38, 50 e 51 num. 7 | Art. 38 não atribui à asamblea a aprovação geral de contratos; o administrador tem a representação legal e as faculdades de disposição fixadas no reglamento. | B |
| SIC, conceitos 25-167843 (mai/2025) e 25-584456 (jan/2026) | A copropiedad é responsável pelo tratamento de dados de residentes, visitantes e empregados; guardar imagens "só pelo tempo estritamente necessário". Nenhum prazo numérico. Não vinculantes. | B |

## Resoluções

### M3 D-7 e M4 D-7: retenção de visitante e de paquetes

- **Não existe prazo legal numérico** para documento, foto e metadados de visitante, nem para registros de paquetes. O que vale é o princípio de temporalidade (Decreto 1377 art. 11) e a finalidade (Ley 1581 art. 4 b).
- Provisório: prazo **por copropiedad**, definido na política de dados dela. Padrão do produto: 90 dias após a visita ou a entrega, igual a PA-34. O número é escolha de produto, não exigência legal (confiança C no número, B na regra).
- Registro ligado a incidente, reclamação ou processo fica no expediente até o encerramento mais o prazo de prescrição (5 ou 10 anos, Ley 791 art. 8), como defesa legal.
- Foto de paquete não persiste até G-DPA-BIO (M4 D-8). Biometria de visitante segue o G-DPA-BIO.

### M16 D-5: retenção por categoria

| Categoria | Resolução provisória | Base |
| --- | --- | --- |
| FIN | 10 anos | Cód. Comércio art. 60 como referência (a PH é civil sem ânimo de lucro, então por analogia e por prudência) e prescrição ordinária de 10 anos (Ley 791 art. 8). |
| LEG | vigência do contrato + **10 anos** | A proposta de +5 cobre só a ação executiva; +10 cobre a ordinária. Reduzir para +5 só com justificativa registrada. |
| SST | 20 anos após o fim do vínculo | Decreto 1443/2014 art. 13 (DUR 1072 art. 2.2.4.6.13), para os registros listados. Aplica se a copropiedad for empregadora. |
| GOV | atas e registro de proprietários: **sem prazo (permanente)** | Ley 675 art. 47 e art. 51 num. 2 não fixam prazo; o livro de atas é prova. |

Dados pessoais dentro de documentos retidos por dever legal ou contratual ficam sob a exceção do Decreto 1377 art. 11.

### M16 D-6: janela de soft-delete de 30 dias

- Sem fonte legal para os 30 dias; é regra de produto (confiança C).
- Para pedido de **supressão do titular** (reclamo, Ley 1581 art. 15), o prazo de resposta é 15 dias úteis, prorrogável por 8. Portanto a janela de 30 dias **não vale** para dado pessoal cuja supressão foi pedida: apagar ou anonimizar até o fim desse prazo, salvo dever legal de guarda (item acima).
- Soft-delete de 30 dias fica restrito à exclusão operacional de documentos sem pedido de supressão.

### M34 D-2: retenção de compliance e auditoria

- Financeiro e governança: 10 anos. Operativo: 5 anos, configurável. Base: Cód. Comércio art. 60 (referência) e Ley 791 art. 8 (10 anos ordinária, 5 anos executiva). Confiança B.
- `retention.ts` (PA-31): `access_auth_log` 12 meses não tem fonte legal; fica como escolha de segurança (finalidade), a documentar na política de dados (Decreto 1377 art. 11). `security_audit` 5 anos coincide com a prescrição executiva.
- Lacuna a notar: `retention.ts` só tem essas duas categorias; as trilhas financeiras e de governança do RN-7 do M34 (10 anos) ainda não têm categoria no código.
- O append-only e o hash (RN-5, RN-9) não dependem de parecer.

### M5 D-14: prazo de resposta ao titular e exportação

- Prazos legais: **consulta 10 dias úteis (+5)**; **reclamo 15 dias úteis (+8)**, com legenda "reclamo en trámite" em 2 dias úteis (Ley 1581 arts. 14 e 15). Confiança A.
- Exportação self-service e portabilidade **não são obrigação legal**: a Ley 1581 art. 8 não prevê portabilidade (lido em PA-64). Formato (ex. JSON e CSV) e SLA interno ≤ prazo legal são decisão de produto.

### M29 D-5: destino da comissão (parte jurídica, Q-7)

- Receita de **exploração econômica de bem comum físico** (cartelera, tela de elevador, fachada) pertence à copropiedad e vai para expensas comuns ou investimento, conforme a asamblea (Ley 675 art. 19 parágrafo 2). Exige autorização no reglamento.
- A comissão da plataforma só pode existir como **tarifa de serviço** em contrato escrito aprovado pelo órgão competente da copropiedad, com o valor visível. Não pode ser retida de forma implícita sobre a receita do bem comum.
- Inventário **digital** do app (sem uso de bem comum) não cai nesse artigo; a divisão da comissão nele segue sendo decisão comercial do CEO e do CFO.
- A divisão percentual continua `pendente CEO + CFO`. Confiança A para o destino da receita do bem comum (art. 19 par. 2 lido literalmente).

### M50 D-M50-1 e D-R2: alçada de contrato e destino da receita

- Não há regra legal geral de alçada por valor. O art. 38 não dá à asamblea a aprovação geral de contratos; o administrador tem a representação e as faculdades fixadas no reglamento (arts. 50 e 51 num. 7).
- Provisório: contrato que cede direito sobre bem comum (antena, rede, uso exclusivo, exploração econômica) exige a **asamblea**, e o reglamento precisa autorizar (art. 19 par. 2; arts. 22–23). A exploração também não pode impedir a circulação, afetar a estrutura nem contrariar normas urbanísticas ou ambientais. Contrato de fornecimento ordinário dentro do orçamento aprovado fica com o administrador, no limite do reglamento. Acima do limite do reglamento: consejo.
- D-R2: receita de bem comum vai para o fondo ordinario ou para investimento, conforme a asamblea (art. 19 par. 2), nunca para caixa da administradora.
- Contrato com operador de telecom ou energia pode exigir licença do operador (PA-109, Ley 1341); a Ley 1715 não foi lida.

## O que não foi verificado

- Estatuto Tributário art. 632 (conservação de informações e provas fiscais): **não verificado na fonte oficial**. As compilações da DIAN e da Cancillería ficam truncadas antes do art. 632 e o site do Senado bloqueia leitura automática; só apareceram fontes secundárias. Este documento não depende desse artigo (a base dos 10 anos é o art. 60 do Cód. de Comércio e o art. 8 da Ley 791).
- Ley 675: arts. 19 (literal), 47 e 51 lidos no PDF da SIC; arts. 38, 45, 46 e 50 lidos por resumo da mesma fonte.
- Aplicação do art. 60 do Cód. Comércio à PH: usada por analogia, sem fonte que a imponha.

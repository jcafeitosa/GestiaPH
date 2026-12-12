# DIAN Facturador Gratuito: fontes e desenho do provedor `manual-dian`

- Data da leitura: 2026-12-11
- Escopo: M13 (fiscal-contabilidade), provedor de factura electrónica para emisores da plataforma, administradoras e condomínios.
- Status jurídico: `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`. Não há asesor jurídico no projeto; os pontos abaixo vêm de fontes oficiais DIAN e devem ser revisados por Julio.
- Regra de leitura: quando a fonte não diz, o documento diz "não consta". Nada aqui foi inferido como fato sem marcação.

## 1. Fontes lidas

| # | Fonte | Link | O que foi lido |
|---|---|---|---|
| F1 | Guía de uso Facturación Gratuita DIAN, Versión 2 (07/2023) | https://micrositios.dian.gov.co/sistema-de-facturacion-electronica/guia-de-facturacion-gratuita-dian (página oficial) e cópia em https://www.ambitojuridico.com/sites/default/files/2025-07/Guia-de-Facturacion-Gratuita-DIAN.pdf | Texto completo do PDF (cópia). Páginas citadas pelo rodapé do guia. |
| F2 | Micrositio "Facturación Gratuita DIAN" (metadados de 2022-11-10) | https://micrositios.dian.gov.co/sistema-de-facturacion-electronica/guia-de-facturacion-gratuita-dian | Página HTML. Diz "de forma ilimitada" e descreve os passos de formulário. |
| F3 | Resolución DIAN 000165 de 2023 (texto normativo) | https://normograma.dian.gov.co/dian/compilacion/docs/resolucion_dian_0165_2023.pdf (cópia htm: https://normograma.dian.gov.co/dian/compilacion/docs/resolucion_dian_0165_2023.htm) | Leitura parcial: artigos 1, 9, 11, 19, 21, 22 e 23. Os artigos sobre algoritmo do CUFE e contingência detalhada (art. 37) não foram lidos. |
| F4 | Instructivo de registro y habilitación y página "Requerimientos para ser facturador electrónico" | https://micrositios.dian.gov.co/sistema-de-facturacion-electronica/instructivo-de-registro-y-habilitacion-en-factura-electronica-dian/ e https://micrositios.dian.gov.co/sistema-de-facturacion-electronica/?p=244 | Só localizadas. Não lidas. Pendente. |
| F5 | Anexo Técnico de Factura Electrónica de Venta, versão 1.9 (citado pela Res. 165, art. 11, n.º 17) | Não localizado no normograma durante a leitura | Não lido. Campos exatos e algoritmo do CUFE dependem dele. Pendente. |

Não lido nesta rodada: Resolução 119 de 2024 (que altera o calendário da Res. 165, citada no art. 23), notas de crédito e débito detalhadas, e o procedimento de contingência completo. Ficam como pendências no fim do documento.

## 2. Achados e como cada um afeta o desenho

### 2.1 Quem pode usar e limites

- F1 p. 2: o guia distingue **OFE** (obrigado a faturar eletronicamente) de **NO OFE** (não obrigado). Um emissor OFE precisa registrar-se no RUT e associar a Solução Gratuita como modo de operação para a Factura Electrónica de Venta (F1 pp. 2, 3, 5).
- F1 p. 6 e p. 2: o emissor só fica "Habilitado" depois de passar no conjunto de testes: duas facturas, uma nota débito e uma nota crédito, no ambiente de habilitação. Documentos de teste não têm valor legal (F1 pp. 2, 12, 28). A migração para produção exige estado "Aceptado" ou "Habilitado" (F1 p. 34).
- **Limite de volume:** F1 não diz nada sobre limite de documentos, renda ou faixas. F2 diz "de forma ilimitada". As duas fontes não são contraditórias (F1 não fala de limite), mas F2 é de 2022. `[não verificado: confirmar no micrositio atual]`
- **Desenho:** nenhum limite é fixado no código. O limite, se houver, entra como configuração do emissor, com valor padrão `null` (sem limite declarado).

### 2.2 Campos obrigatórios

- F1 pp. 13 e 16: campos com asterisco vermelho são obrigatórios. O guia remete o conteúdo ao Anexo Técnico (F1 p. 16).
- Seções do formulário de factura (F1 pp. 17–21): Datos del documento; Datos del Emisor/Vendedor; Datos del Adquiriente/Comprador; Detalles de producto/servicio; Datos totales. Para AIU, "Información Adicional" é obrigatória e descreve o objeto do contrato (F1 p. 22).
- Notas crédito e débito têm a mesma estrutura de seções (F1 pp. 24–27).
- F3 art. 11 lista 18 requisitos da factura de venta, incluindo identificação do vendedor e do comprador, numeração, CUFE, código QR e dados do software e do provedor. O detalhe de cada campo está no Anexo Técnico (F5), não lido.
- **Desenho:** o checklist pré-fatura cobre as cinco seções do F1 e os campos do art. 11. O conjunto exato fica marcado `[pendente: Anexo Técnico 1.9]` até F5 ser lido.

### 2.3 Numeração, resolução e prefixo

- F3 art. 11, n.º 4: numeração consecutiva, prefixo de até quatro caracteres alfanuméricos, número consecutivo, data e validade da autorização da DIAN.
- F1 p. 11: a numeração autorizada é gerida antes via MUISCA e usada só em documentos de produção. As notas e eventos usam numeração manual, com uma numeração separada por faixa e tipo de documento.
- F1 p. 35: as faixas são associadas no Catálogo, em produção.
- **Desenho:** cada emissor tem sua própria faixa autorizada (prefixo, número inicial e final, validade). Não há pool compartilhado entre emissores (RN-3). O número registrado pelo operador deve seguir o prefixo e a faixa do emissor.

### 2.4 CUFE

- F3 art. 1, n.º 8: o CUFE é requisito da factura electrónica de venta, com validação prévia à expedição.
- F3 art. 1, n.º 6: a clave técnica, emitida pelo serviço de numeração da DIAN quando a numeração é autorizada, entra na geração do CUFE.
- F1 não menciona o CUFE.
- O algoritmo e os insumos exatos do CUFE estão no Anexo Técnico (F5), não lido. `[não verificado]`
- **Desenho:** o sistema **não calcula** o CUFE. O operador o copia da tela do portal e registra no sistema. A validação local só confere formato: 96 caracteres hexadecimais minúsculos, pois é o tamanho esperado de um SHA-384 em hexadecimal. Esse tamanho é `[não verificado: confirmar no Anexo Técnico 1.9]`. Sem CUFE registrado, a cobrança não vira faturada.

### 2.5 Arquivos produzidos e envio

- F2 (passos de formulário): após a visualização prévia, assinar e salvar, o portal gera uma pasta com um XML e uma "representação gráfica"; a fatura também é enviada por e-mail.
- F1 p. 21 e p. 27: há botão de visualização prévia. F1 p. 31: a ação "Enviar" fica em "Documentos Enviados y Recibidos".
- F1 não diz quais arquivos são gerados, nem se o e-mail ao cliente é automático.
- **Desenho:** o registro pede o XML e o PDF (representação gráfica). Ambos guardam SHA-256 e ficam imutáveis (RN-4). `[não verificado: nome e formato exatos dos arquivos]`

### 2.6 API ou upload em lote

- F1 p. 13 e p. 16: documentos são criados por formulário e pelo botão "Crear nuevo +". F1 não cita API nem upload.
- **Desenho:** confirma o provedor `manual-dian`. A interface `FiscalDocumentProvider` continua sendo a única porta do núcleo, para trocar por um provedor com API sem alterar a fila nem o ledger.

### 2.7 Notas crédito e débito

- F3 art. 22, n.º 3: nota de ajuste de documento equivalente exige CUDE. F3 art. 19, n.º 11 também cita o CUDE.
- F3 art. 1, n.ºs 1, 2 e 9 citam notas de crédito e débito. O detalhe não foi lido.
- F1 pp. 24–27: notas crédito e débito têm a mesma estrutura de seções da factura, com referência à factura de origem (número e prefixo, F2).
- **Desenho:** anular uma factura faturada só é possível com nota crédito (RN-7). A nota crédito tem registro próprio: número, CUFE/CUDE e hashes, pelo mesmo fluxo da factura. `[não verificado: CUDE ou CUFE para nota crédito]`

### 2.8 Contingência

- F1 p. 16: o guia lista um "Formulario Factura Electrónica de Contingencia". F1 não explica quando usá-lo.
- F3 art. 21: em problemas tecnológicos, os documentos podem ser emitidos em papel, com os requisitos dos arts. 19 e 20.
- F3 art. 1, n.º 15 e arts. 3 e 10 (texto citado pela leitura): para faturas emitidas sem validação prévia por problemas da DIAN, a transmissão deve ocorrer em até 48 horas. O art. 37 não foi lido.
- **Desenho:** a fila tem um estado de contingência com motivo obrigatório. O prazo de 48 horas aparece como alerta para o operador. A regra exata fica `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` até o art. 37 ser lido.

### 2.9 Documento soporte

- F1 p. 35: aparece só como item de lista ("Documento Soporte Para No Obligados A Facturar"), sem explicação.
- **Desenho:** fora do escopo desta entrega. Fica registrado como pendência.

### 2.10 Atendimento DIAN

- F1 p. 36: DIAN Contact Center. Telefone no guia: +57 601 3078064. Não é usado no sistema.

## 3. Desenho decidido a partir das fontes

1. **Provedor configurável por emissor.** Cada emissor (plataforma, administradora, condomínio) tem: NIT, nome, condição OFE ou NO OFE, provedor escolhido, faixa de numeração e flag de produção. A escolha é por emissor, nunca global.
2. **Isolamento.** Fila "a emitir", numeração e registro de CUFE são por emissor, com RLS por `coproperty_id`. A plataforma não vê as faturas dos condomínios e administradoras, e vice-versa (CEO, 2026-12-11).
3. **Fila de estados.** `a_emitir` → `registrada` (número, CUFE, XML e PDF registrados pelo operador) → `faturada` (somente depois de `registrada`). Estados de desvio: `contingencia` (com motivo), `rechazada` (volta a `a_emitir` com motivo), `cancelada` (pré-fatura descartada antes da emissão no portal).
4. **Cobrança faturada só depois do registro** (RN-5 e a decisão do CEO). Rejeição ou ausência de registro nunca marca a cobrança como faturada.
5. **Checklist pré-fatura.** O sistema gera todos os campos do F1 e do art. 11 da F3, prontos para copiar, e a ordem de preenchimento no portal.
6. **Limites e prazos em configuração.** Limite de documentos, prazo de contingência e calendário de obrigatoriedade são parâmetros, nunca constantes no código.
7. **Cuota de administración sem FE.** Continua em cuenta de cobro, sem fatura eletrônica (CFO). A FE de condomínio cobre renda e outros serviços; a de administradora cobre honorários.

## 4. Pendências (não resolvidas nesta leitura)

- P-1: ler o Anexo Técnico 1.9 (F5): campos exatos, algoritmo do CUFE e tamanho do CUFE.
- P-2: ler a Resolução 119 de 2024 e o calendário de obrigatoriedade (art. 23 da F3).
- P-3: ler o instructivo de registro e habilitação (F4) e confirmar o passo de conjunto de pruebas.
- P-4: ler o art. 37 da F3 (contingência detalhada) e confirmar o prazo de 48 horas.
- P-5: confirmar no micrositio atual se o limite de documentos "ilimitado" continua valendo.
- P-6: confirmar CUDE ou CUFE para notas crédito e débito, e os detalhes da nota crédito.
- P-7: confirmar os arquivos gerados pelo portal (nome, formato, se o PDF é a representação gráfica).
- P-8: documento soporte para não obrigados (fora de escopo).
- Todas as pendências são revisão jurídica e precisam de Julio, sem asesor no projeto.

## 5. Atualização 2026-12-11: Anexo Técnico 1.9 e contingência

Fontes novas lidas:

| # | Fonte | Link | Resultado |
|---|---|---|---|
| F5 | Anexo Técnico de Factura Electrónica de Venta, versão 1.9 (DIAN) | https://www.dian.gov.co/impuestos/factura-electronica/Documents/Anexo-Tecnico-Factura-Electronica-de-Venta-vr-1-9.pdf | Lido até a p. 34 de 753. Seções 11 (CUFE/CUDE) e 12 (contingência) não estão no texto acessível. |
| F6 | Estatuto Tributario art. 616-1, citado nos considerandos da Res. 165/2023 | https://normograma.dian.gov.co/dian/compilacion/docs/resolucion_dian_0165_2023.htm | Lido: prazo de 48 h para transmitir quando a validação prévia não é possível por causa atribuível à DIAN. |
| F7 | Resolución 000042 de 2020 (cópia secundária, Universidad Nacional) | https://gerencia.unal.edu.co/fileadmin/Gestion-Financiera/Facturacion_electronica/DOCUMENTO_FACTURACION_ELECTRONICA-Nov_2022__1_.pdf | Secundária. Confirma que a fecha de expedição da contingência é a da geração. Não traz a fórmula do CUFE. |

Respostas às perguntas:

1. **Formato do CUFE (96 hex, SHA-384): não confirmado.** O Anexo 1.9 remete a fórmula à seção 11.2 (p. 15, "numeral 0"), e a seção não está no texto lido. A única menção a SHA-384 é a definição do CUDE para ApplicationResponse (§5.2.2). O tamanho de 96 hex é a saída esperada de SHA-384 em hexadecimal, mas isso é inferência, não fonte. Continua `[não verificado]`.
2. **CUDE das notas: não confirmado.** O Anexo 1.9 cita o CUDE para notas (campos FBH04 e FBI04), mas a fórmula está na seção 11.4, não lida. Continua `[não verificado]`.
3. **Contingência:** a factura de contingência é tipo `03` e exige o grupo de referência à factura de talonário (FAI01). Referencia o número (FAI02) e a data de geração da factura de talonário (FAI05). Isso muda o desenho: o registro de contingência precisa do talonário. Implementado em `contingencyReference`. O prazo de 48 h vem do ET art. 616-1 (F6). O art. 37 da Res. 165 só aparece como remissão; o texto não é reproduzido. Continua `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`.
4. **Notas crédito e débito:** mesmo fluxo manual, com referência obrigatória à factura de origem. Implementado em `manual-dian` com `documentType`.
5. **Habilitação por emissor:** implementado em `habilitacion.ts`. Produção só com portal em `Aceptado` ou `Habilitado`, RUT, Solução Gratuita e conjunto de testes completo (F1 p. 34 e p. 2). A flag de produção fica travada até lá.

Pendências que continuam abertas após a §6: campos obrigatórios completos (§§5–10 do anexo, após a p. 34) e o procedimento de contingência de talonário, cujo detalhe de transmissão e de referência (FAI01–FAI06) foi lido só em parte (ver §6.3).

## 6. Verificação 2026-12-11 (Anexo Técnico 1.9, §11 e §12)

Esta seção substitui as respostas 1 e 2 e a frase "seção não lida" da §5. Fonte: F5, Anexo Técnico de Factura Electrónica de Venta, versão 1.9, anexo da Resolución DIAN 000165 de 01/NOV/2023. PDF oficial: https://www.dian.gov.co/impuestos/factura-electronica/Documents/Anexo-Tecnico-Factura-Electronica-de-Venta-vr-1-9.pdf (753 páginas; texto extraído com poppler `pdftotext`). Páginas citadas são as do próprio documento ("Página N de 753"). Status: `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` para os pontos de contingência. A extração do texto foi feita pelo poppler, que não é a fonte; a fonte é o PDF oficial.

### 6.1 CUFE (factura de venta) — §11.2, pp. 655–656

- Algoritmo: SHA-384 ("función one-way hash"), p. 655.
- Composição, p. 656: `SHA-384(NumFac + FecFac + HorFac + ValFac + CodImp1 + ValImp1 + CodImp2 + ValImp2 + CodImp3 + ValImp3 + ValTot + NitOFE + NumAdq + ClTec + TipoAmbie)`, com `+` como concatenação de strings.
- Insumos: NumFac (prefijo + número), FecFac, HorFac (com GMT), ValFac (sin impuestos, 2 decimales truncados), CodImp1 = `01` fijo, ValImp1 (IVA; `0.00` se não houver), CodImp2 = `04` fijo, ValImp2 (INC; `0.00` se não houver), CodImp3 = `03` fijo, ValImp3 (ICA; `0.00` se não houver), ValTot, NitOFE (sem pontos, hífens nem DV), NumAdq (sem pontos, hífens nem DV), ClTec (clave técnica do rango de facturación), TipoAmbiente.
- Tamanho: o campo `cbc:UUID` tem tamanho 96 (FAD06, p. 29). Portanto o CUFE tem **96 caracteres**. A codificação hexadecimal minúscula é inferência a partir do tamanho e do SHA-384; o texto lido não a declara explicitamente.
- Ajuste no código: `FISCAL_CODE` em `manual-dian.ts` passa de 64–128 para exatamente 96 hex minúsculos.

### 6.2 CUDE (notas crédito e débito e transmissão) — §11.4, pp. 660–661

- Algoritmo: SHA-384, p. 660.
- Composição do CUDE de transmissão, p. 661: a mesma sequência do CUFE, com `Software-PIN` (PIN do software registrado no catálogo do participante, que não aparece no XML) no lugar de ClTec.
- Tamanho: `cbc:UUID` das referências de nota crédito e débito (FBH04, FBI04) tem tamanho 96 (FBH04 e FBI04, p. 32).
- Resposta ao pedido inicial: o CUDE das notas usa a fórmula do §11.4 (SHA-384, 96 chars). O CUDE de nota referenciada é verificado pela DIAN (FBH04/FBI04, "Rechazo: si el CUDE de la nota...").
- Modelos do §11.4: transmissão (§11.4.1), nota crédito e nota débito (§11.4.2–11.4.3). Fechado em §6.5.

### 6.3 Contingência — §12 (pp. 679–681) e campos FAI (pp. 33–34)

Tipo 03 (contingência por inconveniente tecnológico do facturador), §12.1, p. 679:

- Durante a contingência, emitir factura de talonario ou de papel, de forma manual ou por sistema.
- Enviar à DIAN carta assinada pelo representante legal declarando a contingência, para o e-mail `contingencia.facturadorvp@dian.gov.co` (com o NIT e o nome da empresa no assunto).
- Depois de superada a contingência, transcrever cada fatura de talonario em um documento de transmissão e enviá-lo pelo método **SendBillSync**. As notificações e rejeições devem ser emitidas **dentro de 48 horas** após a superação do inconveniente.
- Notas crédito, débito e ApplicationResponse não têm esquema de contingência: usam a numeração própria do facturador, depois de superado o inconveniente.

Tipo 04 (contingência por inconveniente da DIAN), §12.2, pp. 680–681:

- Após 3 tentativas de validação previa (5 s cada), emitir a factura com `InvoiceTypeCode = 04`, sem Application Response, em um AttachedDocument, mantendo prefixo e número.
- O facturador tem **48 horas** para transmitir essas faturas à DIAN depois que o serviço volta a responder. O envio usa SendBillSync e o SigningTime define se a fatura foi gerada em período de contingência.

Campos da referência de talonario (tipo 03), pp. 33–34 (FAI01–FAI06):

- FAI01: grupo `AdditionalDocumentReference`, obrigatório quando `InvoiceTypeCode = 03`.
- FAI02: prefijo e número do documento referenciado (até 20 caracteres).
- FAI03: CUFE ou CUDE do documento referenciado (96 caracteres).
- FAI04: `schemeName`, obrigatório para tipo 03.
- FAI05: data de emissão do documento referenciado, que corresponde à data de geração da factura de talonario ou de papel.
- FAI06: tipo do documento de referência, código próprio do facturador (opcional).

Consequência para o código: `contingencyReference` (prefixo, número, data) cobre FAI02 e FAI05. O campo FAI03 (CUFE/CUDE de referência) entra em `PaperReference` como `cufe`. Leitura do §6.6 abaixo: o valor é o CUFE do próprio documento de talonario, calculado pela §11.2. O código agora exige `cufe` (96 hex) em `PaperReference` (`provider.ts`), validado por `manual-dian`.

Resposta ao prazo de 48 horas: confirmado no Anexo 1.9 (§12.1 e §12.2), além do ET art. 616-1 citado em §5.

### 6.7 Pendências restantes

- P-1 (fechada): tamanho e fórmula do CUFE (§6.1).
- P-6 (fechada): CUDE das notas (§6.2) e ApplicationResponse (§6.5).
- P-4 (fechada): prazo de 48 h (§6.3).
- P-9 (fechada com leitura, a confirmar na habilitação): FAI03 de talonario (§6.6).
- P-10 (fechada): codificação hexadecimal minúscula de 96 caracteres, conferida pelos exemplos do Anexo (§6.4).

### 6.4 Conferência dos exemplos do próprio Anexo

Os exemplos trabalhados do Anexo foram recalculados localmente com SHA-384 (`shasum -a 384`), sem nenhuma biblioteca do projeto:

- Exemplo de CUFE, p. 662 (composição: `8110007871` + `2019-02-20` + `16:46:55-05:00` + `235.28` + `01` + `19.00` + `04` + `0.00` + `03` + `8.28` + `262.56` + `900373076` + `8355990` + `12345` + `2`). Resultado do anexo: `955327eb55f8bdf16d069358a063d87e1577a292cb088ec186ed60bbc38e750b7b3980659b278ead789b95f9c51a9ef7`. Recalculado: idêntico.
- Exemplo de CUDE de ApplicationResponse, p. 671 (composição `12019-04-3019:48:50-05:0099998888800197268030FE1230111111`). Resultado do anexo: `0d91ba25b01f5e7dbda870a11b274501d3a62a73e91932c473c86c93f12a142a2ac45876efcde3e679024a01c0be41f9`. Recalculado: idêntico, 96 caracteres.

Conclusão: a fórmula de SHA-384 concatenado está confirmada, e a saída é hexadecimal minúscula de 96 caracteres (a codificação deixa de ser inferência, porque os dois exemplos batem byte a byte).

### 6.5 CUDE do ApplicationResponse — §11.5, pp. 669–671

Fórmula, p. 670: `SHA-384(Num_DE + Fec_Emi + Hor_Emi + NitFE + DocAdq + ResponseCode + ID + DocumentTypeCode + Software-PIN)`. O Software-PIN fica na última posição e não aparece no XML. O participante sem registro de software no Catálogo-DIAN usa a exceção prevista no próprio §11.5. Não usamos ApplicationResponse no `manual-dian`; o modelo fica registrado para o provedor com API.

### 6.6 FAI03 de talonario — leitura do Anexo, pp. 33–34 e §12.1 p. 679

- FAI03 é o CUFE ou CUDE do documento referenciado, com 96 caracteres e obrigatório no grupo de contingência.
- O §12.1 manda transcrever cada fatura de talonario em um documento de transmissão. O anexo não traz um algoritmo separado para FAI03. O valor que resta é o CUFE da fatura de talonario, calculado pela §11.2 com os dados impressos nela (inclui ClTec e TipoAmbiente).
- Essa é uma leitura, não uma regra escrita. Confirmar com a DIAN no ambiente de habilitação antes de depender dela. Status: `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`.

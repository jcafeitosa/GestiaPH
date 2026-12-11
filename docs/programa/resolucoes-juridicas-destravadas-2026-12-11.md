---
title: Resoluções provisórias das decisões jurídicas e contábeis pendentes (2026-12-11)
status: provisório, revisão jurídica pendente
date: 2026-12-11
owner: CEO (coordenador), por delegação do dono do projeto
fontes:
  - docs/programa/decisoes-ceo-2026-12-10.tsv (classes pendente-asesor, pendente-contador, pendente-externo)
  - docs/product/decisoes.md (registro consolidado)
---

# Resoluções provisórias das decisões pendentes (2026-12-11)

> **[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]** Cada linha abaixo é uma resolução provisória de produto, baseada em fonte oficial colombiana quando há norma. Nada aqui é parecer jurídico nem contábil. Nada passa para código ou copy sem validação humana. Julio Cezar pode revogar qualquer linha.

## Escopo e método

- Cerca de 101 linhas de decisão foram separadas em cinco grupos, a partir do TSV: Ley 1581 e retenção (29 linhas de trabalho); assembleia, firma e marketplace (17); comunicações, IA e hardware (11); contabilidade e fiscal (27); contratos, labs e fornecedores (17). Algumas linhas agrupam mais de um D-n, por isso a contagem exata deve ser reconciliada no TSV.
- Pesquisa feita por workers haiku sobre fontes oficiais (normograma DIAN, alcaldiabogota sisjur, cancilleria normograma, sedeelectronica SIC, minvivienda conceptos). Funcionpublica e secretariasenado devolveram ROBOTS_UNREACHABLE; o texto do Decreto 398/2020 não foi lido.
- A confiança mede a fonte, não a decisão. Muitas linhas são escolha de produto com base legal de contexto.
- Confiança: **A** = texto literal lido em fonte oficial; **B** = lido em fonte oficial mas resumido, ou em fonte secundária oficial; **C** = não verificado no texto.
- Correções importantes encontradas nesta rodada:
  - **Decreto 398/2020: aplicação a PH não verificada (C). A Ley 222/1995 art. 19 (reuniões não presenciais de sociedades, "siempre que ello se pueda probar") foi lida no alcaldiabogota (B), e a página indica que é reglamentada em parte pelo Decreto 398/2020 (texto do decreto não aberto).** O normograma indica que o decreto acrescenta ao Decreto 1074/2015 um capítulo sobre reuniões não presenciais de sociedades (Ley 222/1995 art. 19), que o art. 3 estende a outras pessoas jurídicas, e que só o art. 2 é transitório. Um conceito do MinVivienda o trata no contexto da emergência COVID. Não se sabe se vale para PH: conferir. A base de PH verificada é a Ley 675 de 2001 art. 42 (B, via resumo). A spec M10 cita "Decretos 398/579" para PH: conferir antes de manter.
  - **Ley 2300/2023 art. 3** traz o horário (seg. a sex. 7:00–19:00; sáb. 8:00–15:00; sem domingos nem feriados) (B). O limite de frequência de contato não está confirmado (C). A lei trata de cobrança e oferta a consumidores; aplicá-la às comunicações da PH é escolha conservadora de produto, não obrigação verificada. O ADR-020 cita "arts. 3-4": o horário é o art. 3.
  - **Ley 675 art. 35** é o fondo de imprevistos (recargo mínimo de 1 %) (B). **Art. 46** trata de maiorias de 70 % para despesas extraordinárias acima de quatro vezes as expensas mensais (B). **Art. 59** limita as multas (B). **Art. 51** trata dos deveres do administrador (B). Algumas numerações do TSV estavam erradas.

## Grupo 1: Ley 1581 e retenção (29 linhas)

Regra geral: a Ley 1581 de 2012 não fixa prazo numérico de retenção. A limitação temporal está no Decreto 1377/2013 art. 11 (DUR 1074/2015, art. 2.2.2.25.2.8) — **B**. A letra e do art. 4 da Ley 1581 é o princípio de transparência, não a temporalidade; por isso não é citada como base de prazo. Quando a norma não dá número, o prazo é **parâmetro de produto** por finalidade, com supressão ao vencer, e não tem valor legal.

| D-n | Resolução provisória | Base legal | Conf. |
|---|---|---|---|
| M3 D-7 (documento, foto e metadados de visitante) | TTL configurável atrelado à finalidade de controle de acesso; sem número legal. | Dec. 1377 art. 11 | B |
| M3 D-13 (lista negra de visitantes) | Fica fora do produto até parecer do asesor (sem base legal explícita). | Ley 1581 arts. 4 e 9 | C |
| M4 D-7 (registros e fotos de pacotes) | TTL por finalidade de entrega, com supressão posterior. | Dec. 1377 art. 11 | B |
| M6 D-5 (12 meses ou 60 dias de comunicações) | Sem base legal; default conservador de 60 dias até parecer. | Dec. 1377 art. 11 (não fixa número) | B |
| M14 D-6 (uso de widgets, 24 meses) | Sem base legal; reduzir ao necessário e anonimizar o que não precisa de identificação. | Dec. 1377 art. 11 | B |
| M15 D-4 (base legal e consentimento de gravação) | Gravação de voz é dado pessoal (definição do art. 3, A); vira sensível se usada para identificar (art. 5). Gravar só com aviso e autorização prévia; retenção por finalidade. Uso e retenção: asesor. | Ley 1581 arts. 3 e 5 (A, normograma); art. 9 (C, texto não lido) | C |
| M16 D-5 (prazos FIN, LEG, SST, GOV) | FIN: 10 anos (CCo art. 60 / Ley 962/2005 art. 28, C, a verificar). Demais: ver a resolução de retenção anterior, `resolucoes-juridicas-retencao-2026-12-10.md`. SST: Res. MinTrabajo 1843/2025 art. 30 f (registros de SST por 20 anos), art. 15 (3 anos só em caso excepcional) e art. 36 (B, via resumo de fonte oficial). GOV: sem prazo verificado. | Código de Comércio art. 60 / Ley 962/2005 art. 28 (C, a verificar; aplicabilidade a PH: contador) | B/C |
| M16 D-6 (soft-delete de 30 dias) | Sem base legal; janela de recuperação, não prazo legal. Não se aplica a pedido de supressão do titular. | Ley 1581 art. 15 (C); Dec. 1377 art. 11 (B) | C |
| M18 D-5 (cupo, antelação, paz e salvo) | Retenção por finalidade; sem fonte legal no repositório. | Dec. 1377 art. 11 | B |
| M19 D-13 (residência e transferência internacional ao provedor de IA) | Não enviar dado pessoal a provedor fora da Colômbia sem contrato de transmissão e verificação do art. 26. | Dec. 1377 arts. 24-25 (B); Ley 1581 art. 26 (C) | B/C |
| M19 D-3 (base legal para enviar a provedor de IA por país) | Minimizar dados e assinar contrato de encargo antes do envio. Países sem nível adequado: parecer pendente. | Dec. 1377 art. 25 (B) | B |
| M19 D-4 (inbox, ai_run, delivery_attempt, ai_suggestion) | TTL curto por finalidade operacional; sem número legal. | Dec. 1377 art. 11 | B |
| M21 D-7 (incidentes, fotos e clipes CCTV, 60 dias) | 60 dias é proposta de produto, a validar por jurisdição; sem fonte. | Dec. 1377 art. 11 | B |
| M22 D-11 (expedientes judiciais e de convivência) | Custódia pela norma de arquivo; prazo sem verificar (Ley 594/2000 (B, via resumo): não fixa prazo numérico; as tabelas de retenção o definem, e os Decretos 4124/2004 e 1100/2014 regulam (a verificar). Sem prazo numérico na Ley 594/2000 (B): as tabelas de retenção definem o prazo. | Código de Comércio art. 60 / Ley 962/2005 art. 28 (C, a verificar; aplicabilidade a PH: contador) | C |
| M29 D-11 (limite de frequência por residente) | Sem base legal; regra de produto. Ley 1581 só se houver dado pessoal com finalidade de publicidade. | Ley 1581 art. 4 b (C) | C |
| M31 D-10 (PII e residência de dados no traspaso) | Traspaso como encargo com contrato; registros contábeis pelo prazo de guarda de libros (CCo art. 60, a verificar). | Dec. 1377 art. 25 (B); CCo art. 60 / Ley 962/2005 art. 28 (C, a verificar) | B |
| M33 D-10 (retenção de Habeas Data por tier) | O tier não muda a lei: o limite é a finalidade e a supressão a pedido. Diferença entre planos = produto. | Dec. 1377 art. 11; art. 8 (C) | B/C |
| M34 D-2 (10 e 5 anos por categoria) | 10 anos para livros e papéis de comércio (CCo art. 60 / Ley 962/2005 art. 28, C); 5 anos para informação tributária (ET art. 632, **não verificado**, C). Append-only e hash já valem. | CCo art. 60 / Ley 962/2005 art. 28 (C, a verificar); ET 632 (C) | B/C |
| M36 D-6 (PDF selado e evidência de assinatura) | Reter enquanto durar a finalidade probatória; sem prazo legal fixado. | Dec. 1377 art. 11 (B); regra probatória Ley 527/1999 (C) | B/C |
| M37 D-3 (evento de uso, 24 meses) | Sem base legal; mascarar dados de uso conforme G-OBS-DASHBOARD. | Dec. 1377 art. 11 | B |
| M38 D-6 (indexação de Gmail e DPA Google) | Não indexar correio pessoal sem autorização e contrato de encargo; parecer para transferência. | Dec. 1377 art. 25 (B); Ley 1581 art. 26 (C) | B/C |
| M39 D-3 (geofence) | Opt-in desligado por padrão em cada tenant; base legal continua pendente de parecer. | Ley 1581 arts. 5 e 9 | C |
| M39 D-4 (plantilla biométrica e TimeEntry) | Biométrico é dado sensível (art. 5, A): autorização expressa e finalidade estrita; prazo de SST segue Res. 1843/2025 art. 30 f (20 anos, B). A Res. 4272/2021 trata de horas de treinamento em trabalho em altura (art. 10, B), não de retenção de jornada; a verificar. | Ley 1581 art. 5 (A), art. 6 (C) | A/C |
| M47 D-3 (NIT de pessoa natural exportado ao ERP) | Retenção tributária e contábil; exportação como encargo. | ET 632 (C); CCo art. 60 / Ley 962/2005 art. 28 (C, a verificar) | C |
| M48 D-3 (arquivo com NIT pessoal, OCR) | Igual ao M47; acesso por papel segundo a spec. | ET 632 (C); CCo art. 60 / Ley 962/2005 art. 28 (C, a verificar) | C |
| M52 D-26 (consentimento e prazo de localização do residente) | Consentimento prévio e retenção por finalidade; prazo numérico é produto. | Dec. 1377 art. 11 (B); Ley 1581 art. 9 (C) | B/C |
| M52 D-29 (trilha de pânico) | Sem prazo legal; frequência de simulacro com o CSO. | Dec. 1377 art. 11 (B) | B |
| M53 D-KB-10 (benchmark entre tenants) | Opt-in por tenant se houver dado pessoal; agregado anonimizado fora da Ley 1581 (a confirmar). | Ley 1581 art. 9 (C); Dec. 1377 art. 11 (B) | C |
| M53 D-KB-3 (limites k e n de anonimização) | Sem base legal; proposta de produto para CTO e Legal. | — | C |
| M53 D-KB-8 (retenção de agregados e caso público) | Agregado não identificável fora da Ley 1581 (a confirmar); caso público com retenção por finalidade. | Dec. 1377 art. 11 (B); Ley 1581 art. 10 (C) | C |

## Grupo 2: assembleia, firma e marketplace (17 linhas)

| D-n | Resolução provisória | Base legal | Conf. |
|---|---|---|---|
| M10 D-11 (validade de assembleia, ata e voto) | GestiaPH não certifica validade; guarda trilha append-only e mostra o aviso RN-18. | Ley 675 arts. 45-47 (B) | B |
| M10 D-2 (versão do coeficiente) | Padrão de produto: voto grava `coefficient_version_id` e snapshot do quórum, sem recálculo retroativo. Qual versão vale juridicamente: asesor. | Ley 675 arts. 37 e 45 (B) | B |
| M10 D-4 (vigência de Decretos 398/579 e retenção) | Padrão de produto: voto e ata nunca são apagados; `retention_policy` parametrizável. **Decreto 398 não é base de PH** (ver correções). | Ley 675 arts. 37-51 (prazo não localizado na leitura feita; confirmar) | C |
| M10 D-6 (prazo de 48 h para revisão) | Parâmetro de produto em `jurisdiction_rule`, sem valor legal no copy. Não encontramos prazo de 48 h na Ley 675; o art. 47 dá 20 dias úteis para a cópia da ata (outro prazo). | Ley 675 art. 47 (B) | C |
| M25 D-2 (órgão e quórum da sanción) | Padrão de produto, o mais restritivo: ratificação do consejo mais ata de assembleia para multa. | Ley 675 arts. 59-60 (B) | B |
| M31 D-8 (quórum do traspaso da administradora) | Regra em `jurisdiction_rule`; cálculo de quórum reutiliza M10. Não há quórum legal achado. | Ley 675 arts. 37-51 (não localizado na leitura feita; confirmar) | C |
| M32 D-4 (instância que aprova a rendición) | Dois estados configuráveis por `jurisdiction_rule`; publicação só com M36 completo (RN-2). | Ley 675 art. 38 (B, sem item explícito) | C |
| M36 D-2 (copy de firma) | Assinatura eletrônica, não notarial: o produto já proíbe afirmar equivalência notarial. Copy final: asesor. | Dec. 2364/2012 arts. 1, 3, 5, 7 (B); Ley 527/1999 art. 7 (C) | B |
| M46 D-2 (texto final de ata e convocatória) | Sem texto aprovado, ata não vai à firma. Prazos de referência: convocatória com 15 dias calendário (art. 39) e cópia da ata em 20 dias úteis (art. 47). | Ley 675 arts. 39 e 47 (B) | B |
| M49 D-4 (órgão que aprova concesión) | `approval_act_id` genérico obrigatório (RN-9); órgão por `jurisdiction_rule`. | Ley 675 art. 38 (B, sem item explícito) | C |
| M50 D-M50-1 (órgão que aprova o contrato) | Fica aberto para o asesor; sem padrão achado no texto lido. | — | C |
| M51 D-7 (locação a terceiro não residente) | Padrão de produto: só ativa com aprovação do consejo ou da assembleia via M36. | Ley 675 arts. 38 e 45 (B, geral) | C |
| M53 D-8 (obrigatoriedade e aviso do resumo de assembleia) | Padrão: aviso fixo "Resumen operativo generado por GestiaPH. No constituye dictamen contable, auditoría ni concepto jurídico, y no sustituye el informe del administrador ni del revisor fiscal." Obrigatoriedade: asesor. | Ley 675 art. 47 (B) | B |
| M26 D-2 (comissão de corretagem) | Escolha de produto restritiva: nenhuma comissão registrada ou exibida; se existir, invisível aos residentes, append-only, com declaração de conflito. | Ley 1480 arts. 29-30 (B); base legal da declaração de conflito não verificada (C) | C |
| M28 D-4 (rótulo "Patrocinado") | Rótulo visível em todas as superfícies, por escolha de produto para evitar publicidade enganosa. Obrigação literal do rótulo: não verificada. Texto exato: asesor. | Ley 1480 art. 30 (B, proibição de publicidade enganosa) | C |
| M29 D-3 (patrocínio, menores e dados in-app) | G-LEGAL-MKT ampliado segue como pré-requisito de G-ADS. | Ley 1480 art. 28 (C, remete a regulamento); Ley 1581 (C) | C |
| M30 D-5 (patrocínio no conjunto) | Patrocínio sempre rotulado e nunca oculto; "Beneficio al conjunto" bloqueado até parecer. | Ley 1480 arts. 29-30 (B) | B |

## Grupo 3: comunicações, IA e hardware (11 linhas)

| D-n | Resolução provisória | Base legal | Conf. |
|---|---|---|---|
| M6 D-2 (janela de horário) | Até parecer, aplicar a janela da Ley 2300 a todos os canais externos: seg.–sex. 7–19 h, sáb. 8–15 h, sem domingos nem feriados. Só "crisis" sai fora da janela, com justificativa e aprovador (regra de produto). | Ley 2300/2023 art. 3 (B; aplicabilidade a PH não verificada) | B |
| M6 D-3 (conceito "crisis" e opt-out) | Conceito único "crisis" substitui `emergency_override`. `in_app` sempre. Furar opt-out em canal externo: espera o asesor. Opt-in de WhatsApp e de comercial nunca é furado. | Ley 2300 art. 3 parágrafo (B, alcance não verificado) | B/C |
| M6 D-8 (quem coleta o opt-in) | Padrão: o conjunto (responsável) coleta o opt-in pelo fluxo do GestiaPH (encarregado), registrado na tabela de consentimento. Papel jurídico final: asesor. | Circular Externa SIC 003/2025 (B); Ley 1581 art. 3 (C) | B/C |
| M15 D-18 (citofonia a provedores externos) | Sem citofonía a provedores externos na v1 até a política de jurisdição e a janela definidas pelo asesor. | Ley 1581 art. 26 (C); Circular 003/2025 (B) | B/C |
| M15 D-6 (janela de chamadas operativas) | Aplicar a janela mais restritiva da Ley 2300 art. 3. Sem exceção de portaria: não há norma verificada. | Ley 2300 art. 3 (B) | B |
| M19 D-11 (janela de cobrança e lembrete) | Cobrança segue a janela do ADR-019 (conferir que coincide com o art. 3); demais categorias externas, mesma janela até parecer. | Ley 2300 art. 3 (B) | B |
| M39 D-12 (impressão digital) | Não usar biometria de impressão digital até resolver G-DPA-BIO-STAFF; capacidade 1 segue com QR. | Ley 1581 art. 5 (A): biométrico é dado sensível | A |
| M52 D-37 (responsabilidade civil e penal por ato de agente de IA) | **Não resolvido.** Requer parecer jurídico externo. Nenhuma norma consultada responde (Código Civil arts. 2341 e 2347 não verificados). | — | C |
| M6 D-4 (SMS para urgentes) | Urgentes saem sem SMS até haver provedor. Escolha de provedor (short code CO) e custo: CFO. Parte legal: sujeita à janela da Ley 2300 e, se o provedor estiver no exterior, à Ley 1581 art. 26. | Ley 2300 art. 3 (B); Ley 1581 art. 26 (C) | C |
| M19 D-6 (provedor de e-mail) | Escolha de provedor e custo: CFO. Parte legal: janela Ley 2300 e transferência (art. 26). | Ley 2300 art. 3 (B) | C |
| M36 D-5 (OTP) | OTP por e-mail agora; SMS short code após G-COMMS-EMAIL-SMS e aprovação do CFO. WhatsApp Baileys não serve para OTP (decisão técnica, ADR-010). | Sem norma verificada que trate OTP (C) | C |

## Grupo 4: contabilidade e fiscal (27 linhas)

Resolvidas por norma (provisório):

| D-n | Resolução provisória | Base legal | Conf. |
|---|---|---|---|
| M48 D-5 (duplicidade de número de fatura) | Regra de produto: bloquear número duplicado nas faturas emitidas pela própria entidade. Checagem em faturas recebidas por OCR: juízo do contador. | Res. DIAN 165/2023 art. 11 trata de obrigações do faturador (B); a regra de bloqueio é de produto | B |
| M13 D-8 (NIT emissor da FE) | Não alterar a ata H3. Quem presta o serviço é o emissor (art. 11, num. 2); qual entidade da PH é esse sujeito: juízo do contador. | Res. DIAN 165/2023 art. 11 num. 2 (B) | B |
| M24 D-4 (umbrais em COP) | Limiar legal de 70 % é da Ley 675 art. 46 (assembleia), não o limiar de dupla aprovação do produto. Valores em COP: juízo do CFO e do asesor. Parametrizado por copropiedad. | Ley 675 art. 46 (B) | B |
| M32 D-10 (destino da receita de locação e multas) | Ley 675 não define destino; multas limitadas pelo art. 59. Produto: `jurisdiction_rule` sem regra fixa. | Ley 675 arts. 51 e 59 (B) | B |
| M45 D-R5 (rendimentos do fundo de reserva) | Ley 675 art. 35 é o fundo de imprevistos (1 %), não o fundo de reserva. Destino dos rendimentos: juízo do CFO e do contador. | Ley 675 art. 35 (B) | B |

Requerem juízo profissional (contador ou CFO), com o motivo e a norma que enquadra:

| D-n | Motivo | Norma de enquadramento | Conf. |
|---|---|---|---|
| M8 D-1 (ordem de imputação de pagos) | Não há regra de ordem em PH na lei lida. Até lá, alocação só explícita (`charge_id`). | Código Civil arts. 1653-1654 (a verificar) | C |
| M13 D-4 (arredondamento e formatos) | "COP inteiro" é decisão de produto, não norma. | Decreto 2649/1993 arts. 8 e 50 (vigência para o grupo do ente: contador) | C |
| — | Superada: decisão do CEO de 2026-12-10 (unidade menor inteira, `amount_minor`); arredondamento é regra de produto | — |
| M22 D-9 (honorários: base, moeda, teto) | Sem norma achada. | — | — |
| M30 D-3 (revenue share da Capa C) | Critério fiscal não consultado; Capa C fora até decisão. | ET (não consultado) | — |
| M31 D-9 (NIT emissor do corte) | Igual ao M13 D-8. | Res. 165/2023 art. 11 num. 2 (B) | B |
| M32 D-3 (UM_MENOR e UM_LICITACION) | Não está em norma consultada. | — | — |
| M35 D-1 (tolerâncias na conciliação) | Materialidade é princípio (Decreto 2649 art. 16, vigência a confirmar), sem número. | Decreto 2649/1993 art. 16 (vigência: contador) | C |
| M45 D-R2 (destino da receita de bem comum e multas) | Ley 675 não define; ver art. 51 e 59. | Ley 675 arts. 51 e 59 (B) | B |
| M47 D-4 (versão do plano de contas) | Decreto 2649 art. 53 exige plano próprio, sem versão fixada. | Decreto 2649/1993 art. 53 (vigência: contador) | C |
| M48 D-1 (limiar de dupla aprovação) | Parâmetro de produto/CFO. | — | — |
| M49 D-13 (FE da venda e causação da concessão) | Tratamento tributário da concessão. | Res. 165/2023 art. 11 (B) | B |
| M49 D-2 (destino da receita da concessão) | Ley 675 art. 51 não define destino. | Ley 675 art. 51 (B) | B |
| M49 D-8 (arredondamento) | Igual ao M13 D-4. | Decreto 2649 art. 8 (vigência: contador) | C |
| M50 D-R2 (destino da receita de bem comum) | Igual ao M45 D-R2. | Ley 675 arts. 51 e 59 (B) | B |
| M51 D-3 (destino da locação de bem comum) | Igual ao M45 D-R2. | Ley 675 arts. 51 e 59 (B) | B |
| M51 D-5 (locação por percentual) | Base de receita verificável e tratamento fiscal; faixa de 5–15 % é hipótese. | — | — |
| M53 D-3 (limiares de cruzamento) | Valores atuais são hipótese; sem norma. | — | — |
| rh M13 D-9, rh M52 D-34, rh M39 D-9 (nómina e PILA) | Nómina e PILA ficam fora do produto; catálogo validado pelo contador. Norma de nómina electrónica e PILA: não consultada. | ADR-007 (interno) | C |
| rh M26 D-11 (afiliação ARL) | Seguridade social: confirmação do contador. Norma não consultada. | — | C |

## Grupo 5: contratos, laboratórios e fornecedores (17 linhas)

Não são questões legais: dependem de contrato, de certificação de laboratório, de orçamento do CFO ou de especificação de fornecedor. **Não resolvíveis por fonte oficial colombiana.** Ficam abertas, com o dono indicado.

| D-n | Dono e pendência |
|---|---|
| M6 D-6 (teste de compatibilidade NATS sob Bun) | CTO: teste técnico G-NATS-BUN |
| M31 D-13 (região e shard em produção) | CTO e CFO: infraestrutura externa (D-J5) |
| M38 D-4 (DWD para L1) | Contrato enterprise com cliente e admin Google dele |
| M39 D-7 (marcação offline) | Depende de G-RH-TIME-ENGINE (aberto) |
| M40 D-5 (certificados de code signing) | CTO: contas e certificados de assinatura de build |
| M47 D-2 (formato Siigo e Helisa) | Especificação dos fornecedores e validação do CFO |
| M3 D-11 (certificação de fabricante) | Laboratório H1 (G-HW-OEM) |
| M3 D-17 e M12 D-15 (Dahua, HID, Suprema) | Certificação e contrato com o fabricante |
| M3 D-2 (latência evento→UI) | Medição no laboratório H1 |
| M20 D-10 (Capa B, hardware parceiro) | Contrato com parceiro e laboratório H1 |
| M15 D-7 (provedor CPaaS, tarifa em COP) | Contrato e aprovação do CFO |
| M35 D-3 (ordem de bancos) | Acesso a extrato ou API bancária (G-BANK-MCP, aberto) |
| M29 D-8 (anunciante externo) | Contrato (G-LEGAL-MSA) e G-ADS |
| M12 D-13 (QoS de access/health) | Verificação técnica pendente (não é legal) |
| M6 D-7 (WhatsApp Cloud API) | Decidido: Baileys é v1; Cloud API depende de G-LEGAL-WHATSAPP e custo do CFO |

## Ainda não resolvido, e por quê

1. **M52 D-37** (responsabilidade civil e penal por ato de agente): exige parecer jurídico externo. Não há norma oficial que responda no que foi lido.
2. **Todas as linhas de juízo contábil** (grupo 4, seção "requerem juízo profissional"): são decisões de contador ou CFO. Lei e DIAN só fixam o enquadramento.
3. **Grupo 5** (contratos, labs, fornecedores): não são questões legais.
4. **Verificações pendentes de texto literal**: ET art. 632 (prazo de 5 anos; a página do normograma acaba antes do art. 632, C), Ley 1581 arts. 6, 9 e 26 (no normograma, A só para o art. 5), Decreto 398/2020 (SUIN bloqueado, C), Código Civil arts. 2341, 2347 e 2349 (o normograma da Cancillería não alcança o Libro IV, C), Ley 527/1999 art. 7, Ley 2300 art. 3 (parágrafo) e aplicabilidade a PH. Verificado nesta rodada: Ley 594/2000 (B, sem prazo numérico), Res. 1843/2025 arts. 15, 30 f e 36 (B), Res. 4272/2021 art. 10 (B, horas de trabalho em altura, não de retenção), Ley 222/1995 art. 19 (B).
5. **Dados da empresa** (razão social, NIT, domicílio, contatos): dependem do dono do projeto; não foram usados.

## Efeito no produto

- Nenhum item provisório entra em código ou copy sem validação humana.
- A purga de dados segue atrás de feature flag desabilitada até o dono do projeto revisar.
- A lista de proibições de marketing (`docs/product/copy-marketing-interino-es-co.md`) já foi ampliada na #470.

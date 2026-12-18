---
title: Resoluções jurídicas provisórias (PA-01 a PA-144)
status: RESOLVIDO-PROVISÓRIO, revisão jurídica pendente
locale: pt-BR (conteúdo jurídico em es-CO quando citado)
owner: CEO (coordenador)
date: 2026-12-10
---

# Resoluções jurídicas provisórias

> **Não é parecer jurídico.** Não há asesor legal no momento. Cada item abaixo é uma **resolução provisória** pesquisada em fontes oficiais colombianas (Secretaría del Senado / Función Pública / Cancillería / DIAN), para ser revisada pelo asesor quando houver. Marcador: **[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]**.

## Como ler

- **Confiança**
  - **A**: texto primário verificado nesta sessão (link abaixo).
  - **B**: norma primária identificada, artigo citado de memória ou sem verificação literal. Conferir antes de uso jurídico.
  - **C**: sem norma primária verificada. Decisão de produto por regra interina mais restritiva (D-O3(6)). Alta prioridade de revisão.
- **Regra interina** (D-O3(6)): quando não há fonte, vale a regra mais restritiva para o comportamento do produto.
- Números de artigo marcados com *(a verificar)* não foram conferidos no texto.

## Fontes verificadas nesta sessão

Rodada 2 (2026-12-10 14:30): Ley 675 arts. 29, 30 (texto), Ley 1581 arts. 4 b/c e 9 (texto), Res. DIAN 165 art. 7 (texto). Ley 2300 art. 2 não obtido (site bloqueado). CCo 28 e ET 632 por fonte secundária.

Rodada 1:

| Norma | Link oficial | Usado para |
| --- | --- | --- |
| Ley 675 de 2001 (PH) | https://www.cancilleria.gov.co/sites/default/files/Normograma/docs/pdf/ley_0675_2001.pdf | PA-30, PA-79, PA-80, PA-100 |
| Ley 2300 de 2023 | https://normograma.mintic.gov.co/docs/pdf/ley_2300_2023.pdf | PA-73, PA-74, PA-65 |
| Ley 1755 de 2015 (art. 14) | https://www.cancilleria.gov.co/sites/default/files/Normograma/docs/pdf/ley_1755_2015.pdf | PA-23, PA-29 |
| Decreto 1377 de 2013 (art. 6) | https://www.cancilleria.gov.co/sites/default/files/Normograma/docs/pdf/decreto_1377_2013.pdf | PA-07, PA-54, PA-55 |
| Ley 1581 de 2012 | https://www.saludcapital.gov.co/Normo/gsp/ley_1581_de_2012.pdf | PA-04, PA-18, PA-31 (não lido literalmente) |
| Ley 527 de 1999 | https://normograma.dian.gov.co/dian/compilacion/docs/ley_0527_1999.htm | PA-05, PA-119 (não lido literalmente) |
| Resolución DIAN 000165 de 2023 | https://normograma.dian.gov.co/dian/compilacion/docs/resolucion_dian_0165_2023.htm | PA-124 (não lido literalmente) |

Notas de verificação:
- **Ley 2300, art. 3** (texto lido): contatos de cobrança só de lunes a viernes 7:00–19:00 e sábados 8:00–15:00, sem domingos nem festivos; no máximo um contato por dia e não por vários canais na mesma semana. **Art. 8** lista exceções (confirmação de operações, informação solicitada pelo consumidor, alertas de fraude). A lei não usa o termo "aviso operativo"; a aplicação a avisos operativos é interpretativa.
- **Ley 675, arts. 39, 45, 46 e 30** (texto lido): convocatória com antelação não inferior a 15 días calendario (art. 39); decisões pela metade más uno dos coeficientes (art. 45); mayoría calificada de 70% para casos como reforma de reglamento (art. 46); intereses de mora = 1,5 veces el interés bancario corriente (art. 30).
- **Ley 1755, art. 14** (texto lido): petições de documentos e informação: 10 días siguientes; consultas: 30 días siguientes. Regra geral de petição: 15 días siguientes à recepção (o texto lido não confirmou se é hábil ou calendário; ver PA-23).
- **Decreto 1377, art. 6** (texto lido): dado sensível exige informar que não é obrigatório autorizar, finalidade e consentimento expreso.

---

## Ondas de prioridade (bloqueiam módulos em "pronto")

### Onda 1 — G-LEGAL-COMMS-HORARIO (M6, M7, M44) e G-LEGAL-ESIGN (M43)

| ID | Tema | Resolução provisória | Base | Conf. |
| --- | --- | --- | --- | --- |
| PA-73 | Ley 2300 em avisos operativos | Ley 2300 regula cobrança (art. 3) e comercial (art. 5). Para avisos operativos e de crise **não há exceção expressa**. Provisório: **aplicar a janela do art. 3 a todo contato não emergencial**, e tratar alertas de transação/fraude como exceção do art. 8. | Ley 2300 arts. 3, 5, 8 | A/B |
| PA-74 | Franja e frequência | Janela provisória: seg–sex 7:00–19:00; sáb 8:00–15:00; **sem domingos nem festivos**; no máximo 1 contato por dia e não por vários canais na mesma semana (sem contato direto prévio). Vale para cobrança, lembretes de expensas, reservas e encuestas. | Ley 2300 art. 3 | A (regra) / B (escopo) |
| PA-75 | Exceção `crisis` / `emergency_override` | **Decisão CEO delegada (recomendação):** só para emergência de segurança física (pânico, emergência). Exige registro, aprovação automática do administrador de plantão, auditoria e não pode ser bloqueada por opt-out. Nenhuma outra categoria de crise tem exceção. Base: regra interina D-O3(6); Ley 2300 art. 8 (alertas). | C |
| PA-05 | Nível de firma para atas, contratos e poderes | Ley 527 art. 7 (texto lido): mensagem de dados atende exigência de firma se identifica o emissor, mostra aprovação e o método é confiável. Ley 527 art. 28 (texto lido): firma digital tem a força da manuscrita se for única, verificável, de controle exclusivo, ligada ao conteúdo e conforme regulamento. Provisório: **firma electrónica** com aceite registrado (identidade, hora, hash) vale para atos entre partes; firma digital certificada só quando a norma exigir. Atas de asamblea: manter Ley 675. | A |
| PA-119 | Validade de atas, contratos, poderes, comunicados e Drive | Mesma regra de PA-05 (Ley 527 arts. 7 e 28, texto lido). Documentos do Drive **não** têm valor de firma por si. | A/B |
| PA-118 | Validade de proposta recebida por portal (M43) | Provisório: proposta enviada pelo portal é **oferta com prazo de cierre definido pelo convocante** e tem validade enquanto o prazo estiver aberto; aceite formal exige ata ou ato do órgão competente. Não tratar como contrato até assinatura. | Código de Comercio (oferta) — a verificar; Ley 675 art. 50 (competência) — a verificar | C |
| PA-124 | Emissor da factura electrónica | **Atualizado em 2026-12-14 pela decisão vigente (M13 RN-23):** a cuota de administración segue em cuenta de cobro, sem FE; a FE cobre a renda do condomínio (emissor: NIT da copropiedad, quando ela presta o serviço) e os honorários da administradora (emissor: NIT da administradora). Em mandato, o CFO referencia o Decreto 1625/2016 art. 1.6.1.4.9 (a confirmar). A resolução antiga ("emissor default = NIT da copropiedad" para tudo) **não é regra vigente**. O **parecer jurídico segue pendente** (M13 Q-1/D-8; asesor) e o enquadramento da PH na Res. DIAN 000165/2023 art. 7 continua não confirmado. | C (pendente parecer) |
| PA-126 | Calendário tributário por tenant | Provisório: calendário por NIT do tenant, carregado do catálogo validado (já previsto em M44 RN-4). Sem cálculo automático de prazo legal pelo sistema. | M44 RN-4; calendário DIAN publicado anualmente | B |

### Onda 1 — M1 (coeficientes) e M44 (calendário)

| ID | Tema | Resolução provisória | Base | Conf. |
| --- | --- | --- | --- | --- |
| PA-81 | Coeficiente compartido e poder | Provisório: coeficiente compartido conta **uma vez**, vota por quem o titular indicar em documento escrito (poder). Poder de apoderado por escrito, com data e unidade identificada. | Ley 675 art. 37 (voto por coeficiente) — texto lido parcialmente; regra de poder — a verificar | B/C |
| M1 D-2/D-3 (RN-2/RN-4) | Tolerância da soma de coeficientes (100%) e unidade com coeficiente zero | Provisório: soma deve ser **100%** exatamente (tolerância de arredondamento de **0,0001%**, parametrizável por copropiedad); unidade com coeficiente zero **não vota nem integra quórum**, mas aparece no cadastro. Efeito de voto do residente: **não vota** (só copropietario titular), conforme Ley 675 art. 37/45 (voto por coeficiente de propietario). | Ley 675 arts. 37, 45 (texto lido) | B |
| PA-111 | Tipo de obrigação em M44 gerada pelo vencimento de contrato de bien común | Provisório: vencimento de contrato gera **obrigação de gestão** (renovação/resolução), não obrigação tributária. Não gera cobrança automática. | Regra interina | C |
| PA-30 (parte de retenção geral) | Retenção documental | **Código de Comercio art. 28** (livros e papéis do comerciante, 10 anos) e **ET art. 632** (soportes contábeis, 5 anos), por fonte secundária (Supersociedades, oficio 220-017568/2017 e análises publicadas). Texto literal não lido. Provisório: o maior prazo, por tenant. | B |

### Onda 1 — M7 (reservas) e M2 (acesso)

| ID | Tema | Resolução provisória | Base | Conf. |
| --- | --- | --- | --- | --- |
| PA-44 | Base legal do motivo de reserva e aviso a titular quando terceiro reserva | Ley 1581 art. 4 b/c e art. 9 (texto lido): finalidade e autorização prévia. Provisório: motivo livre não obrigatório; terceiro que reserva em nome de residente: notificar o titular pelo canal registrado. | C |
| PA-112 | Penalidade por no-show e política de cancelamento | **Decisão CEO delegada (recomendação):** sem penalidade padrão. Só existe se o reglamento de Ley 675 a prever e a asamblea aprovar; cobrança via M25 (sanção), nunca direta. Prazo de cancelamento parametrizável por copropiedad. | C |
| PA-31 | Retenção de logs de acesso e sessão | Ley 1581 art. 4, letras b (finalidade) e c (consentimento prévio): texto lido. Prazo de retenção **não** está no texto. Provisório: 12 meses para autenticação e acesso administrativo; trilha de fraude pelo prazo de prescrição (5 anos, provisório). | C |

---

## Demais itens (PA-01 a PA-144)

Resolução provisória e confiança. Itens sem norma primária verificada estão em **C** e devem ser revistos primeiro.

| ID | Tema | Resolução provisória | Conf. |
| --- | --- | --- | --- |
| PA-01 | Quórum do traspaso de administradora | Designação e remoção do administrador é da **asamblea** (Ley 675); quórum de **mayoría simple de coeficientes** (art. 45). Consejo não substitui. | B |
| PA-02 | Prazos e revogação de acesso no traspaso | Sem prazo legal encontrado. Provisório: SLA interno de 5 dias úteis para revogação, na data do acta de corte. | C |
| PA-03 | Validade do acta tipo tripartita | Válida como ato de asamblea/consejo; sem norma que a proíba. Assinatura conforme PA-05. | C |
| PA-04 | Retenção e transferência de dados no traspaso | Transferência à entrante como encarregado, com contrato de transmissão (Decreto 1377/2013). Retenção pela finalidade e supressão ao término. | B |
| PA-06 | Jornada, horas extra e recargos | Jornada máxima e recargos do CST (arts. 161, 168 — a verificar) e redução gradual de jornada da Ley 2101/2021 (a verificar fase de 2026). Parametrizar por rol. | B |
| PA-07 | Dados biométricos de colaboradores | Dado sensível (Ley 1581 art. 5; Decreto 1377 art. 6): autorização expressa, informação de não obrigatoriedade e finalidade. Reloj checador pode usar alternativa não biométrica. | A (decreto) |
| PA-08 | Retenção da plantilha biométrica | Até cumprir finalidade; excluir ao término do vínculo. | C |
| PA-09 | Rendição anual de contas | Obrigação da administração perante a asamblea (Ley 675); aprovação por mayoría simple. | B |
| PA-10 | Valores UM_MENOR e UM_LICITACION | **Decisão CEO delegada (recomendação):** parâmetro por copropiedad, **sem valor padrão legal**; o sistema exige preenchimento antes de publicar. Não há fonte oficial de valor. | C |
| PA-11 | Status do dictamen do portal M32 | Informativo, **não vinculante**, com disclaimer "no constituye concepto jurídico". | C |
| PA-12 | Itens críticos de compliance | Sem fonte oficial; regra interina: todo item de LEY675 e HABEAS marcado como crítico exige evidência e aprovação. | C |
| PA-13 | Copy de "cumplido" sem ISO | Sem certificação, usar "autoevaluación". Não afirmar certificação. | C |
| PA-14 | Base de actor_id e IP no audit_log | Segurança e prestação de contas; Ley 1581 interés legítimo; retenção conforme PA-31. | C |
| PA-15 | Honorários de cobrança | Judicial: **agencias en derecho** regidas pelo Acuerdo CSJ 1887/2003 (referência em fontes secundárias e decisões judiciais; texto literal não lido). Extrajudicial: contratual, sem tope legal encontrado. | B |
| PA-16 | Tributação de honorários | Retenção na fonte conforme ET (a verificar), por tipo de contribuinte. | C |
| PA-17 | Cláusulas do contrato L1→L2 | Sem norma; redação jurídica pendente. Limitar responsabilidade só dentro do permitido pelo Código Civil. | C |
| PA-18 | Advogado externo e encarregado | Encarregado de tratamento exige contrato de transmissão (Ley 1581 art. 25 / Decreto 1377) — a verificar. Acesso só ao expediente da cobrança. | B |
| PA-19 | Autorização para cobro judicial | Ato do administrador ou consejo conforme o reglamento; acta mínima = decisão de consejo. | C |
| PA-20 | Publicidade enganosa e comparativos | Ley 1480/2011 (estatuto do consumidor, art. 29 — a verificar) e SIC. Comparativos com fatos verificáveis apenas. | B |
| PA-21 | Badge/licença da administradora | Sem licença oficial exigida por Ley 675 encontrada. Não exibir "licença" sem comprovação documental. | C |
| PA-22 | Logos e nomes de concorrentes | Marcas registradas (Decisão CAN 486 — a verificar): uso comparativo com cuidado; sem logo sem permissão. | C |
| PA-23 | Plazo das PQRS por tipo | Ley 1755 art. 14: petição de documentos 10 días; consulta 30 días; demais petições 15 días (texto lido). Hábil ou calendário: **provisório = dias hábiles** (conservador). | A/B |
| PA-24 | Texto de legal_basis_hint | Sem garantia de validade; mostrar como orientação e não como parecer. | C |
| PA-25 | Feriados e horário hábil | Festivos colombianos (Ley 51/1989 — a verificar); horário hábil do conjunto. | B |
| PA-26 | Prazo de denúncia de 5 dias (vitrina) | Sem prazo legal. SLA interno. | C |
| PA-27 | Retenção de PQRS | **Ley 594/2000** (Ley General de Archivos) identificada como base da gestão documental; os prazos de guarda estão nas **tablas de retención documental (TRD)** de cada entidade, que não foram lidas. Provisório: 5 anos após resolução, até a TRD existir. | C |
| PA-28 | Denúncia gera radicado em M5 | Sim, copia de radicado em M5 para rastreabilidade. | C |
| PA-29 | Prazo de PQRS de manutenção | Mesmo regime de PA-23. | B |
| PA-32 | Retenção de dados de copropietarios/residentes | Ley 1581 art. 4 b/c (finalidade e consentimento) e art. 9 (autorização prévia e informada), texto lido. Prazo de retenção não consta do texto; provisório: duração do vínculo + 5 anos; supressão por pedido (art. 8 e). | C |
| PA-33 | Fotos e notas de OT; task_activity | Retenção pelo ciclo da OT + 1 ano; supressão de dados pessoais em notas livres mediante pedido. | C |
| PA-34 | Visitante, paquetes, clips, CCTV, incidentes | Visitante e paquetes: 90 dias; CCTV: 30 dias; incidentes: prazo de prescrição. Provisório, sem fonte. | C |
| PA-35 | Dados de terceiros (fornecedores PN, asegurados etc.) | Dados pessoais (Ley 1581). Base: contrato/obrigação legal. Retenção pelo prazo de guarda fiscal. | B |
| PA-36 | Registros de pagamento | Guarda de soportes 5 anos (ET art. 632, fonte secundária, B). PAN mascarado; sem dado de cartão no sistema. | B |
| PA-37 | Responsável por chargeback | Contratual, gateway e titular do contrato; provisório: conjunto. | C |
| PA-38 | PCI e Habeas Data do pagador | SAQ A (redirecionamento hospedado) como alvo; sem dados de cartão no sistema. | C |
| PA-39 | Retenção de comunicações e IA | Logs de entrega: 12 meses; conteúdo de IA: 90 dias; dados pessoais minimizados. | C |
| PA-40 | Uso de dashboards (24 meses) | Retenção de 24 meses **sem** base verificada; provisório: 12 meses, agregado após 12. | C |
| PA-41 | Consentimentos, denúncias, leads | Pelo prazo do vínculo + prescrição; consentimento registrado. | C |
| PA-42 | Heartbeats de dispositivos | 30 dias. | C |
| PA-43 | Metadados de citofonía | 90 dias; base: segurança e prestação do serviço. | C |
| PA-45 | Descargos de convivência | Pelo processo sancionatório + prescrição. Acesso restrito ao conselho e ao titular. | C |
| PA-46 | Votos e resultados de encuestas | Voto anônimo; resultado agregado; retenção de 1 ano. | C |
| PA-47 | Cache e dados no dispositivo | Limpar ao revogar sessão. Notificação de SO sem conteúdo pessoal. | C |
| PA-48 | Foto de mascota | Sem dado sensível; retenção pela mudança + 1 ano. | C |
| PA-49 | Indexação de Gmail e Google | Base: consentimento expresso (Ley 1581); DPA com Google; retenção de conexão enquanto ativa. | C |
| PA-50 | Cupo de mudança e paz e salvo | Parametrizar por conjunto; paz e salvo com base no reglamento. | C |
| PA-51 | Imagem em widgets e avisos | Consentimento ou aviso prévio; sem exibir rostos sem autorização. | C |
| PA-52 | Navegação in-app e frequência | Retenção 12 meses; agregado. | C |
| PA-53 | Menores e placas de veículo | Menores: Ley 1581 art. 7 — sem perfil de menores; placas: dado pessoal, retenção pela visita. | B |
| PA-54 | Texto de autorização habeas data | Conforme Decreto 1377 art. 6–7: finalidade, direitos e canal de exercício. | A |
| PA-55 | Biometria de visitante | Dado sensível: **provisório: desligada por padrão**; registro manual. Biometria só com consentimento expresso. | A/B |
| PA-56 | CCTV e DPIA | Ley 1581 e reglamento; DPIA não exigida pela lei colombiana encontrada, mas accountability (Decreto 1074) — a verificar. | B |
| PA-57 | Localização em pânico e número de emergência | Dado sensível; finalidade estrita; Colômbia: **123**. | B |
| PA-58 | Responsabilidade por agente e falso pânico | Civil e laboral do conjunto e do operador; GestiaPH não é prestador do serviço de vigilância. | C |
| PA-59 | Habilitação da vigilância | Decreto 356/1994 (estatuto de vigilância) e Supervigilancia — a verificar; terceirização via contrato. | B |
| PA-60 | SST e avaliação de desempenho | Resolução 0312/2019 (SG-SST) — a verificar; avaliação de desempenho com critérios objetivos. | C |
| PA-61 | Pessoal administrativo compartilhado | Contrato de prestação com a administradora. | C |
| PA-62 | Controlador ou encarregado | Conjunto = controlador; administradora e GestiaPH = encarregados, por contrato. | B |
| PA-63 | Agregado k/n | Dado anonimizado sem reidentificação não é dado pessoal; uso entre tenants exige contrato e base. | C |
| PA-64 | Envio a provedor de IA fora da Colômbia | Ley 1581 art. 26 (texto lido): transferência a país sem nível adequado só com **autorização expressa e inequívoca do titular (letra a)** ou contrato entre titular e responsável (letra e). Contrato com provedor (DPA) **não** é exceção por si. Provisório: **processamento na Colômbia ou região adequada**; sem nome nem identificador de residente. | A |
| PA-65 | WhatsApp sem opt-in | **Não permitido.** Opt-in registrado antes de qualquer envio. | B |
| PA-66 | Baileys e termos da Meta | Não usar cliente não oficial para produção. Riscos contratuais com Meta. Não prometer "WhatsApp incluído". | C |
| PA-67 | Região e transferência internacional | Ley 1581 art. 26 (texto lido, ver PA-64): armazenar na Colômbia por padrão; transferência internacional só com autorização expressa do titular ou exceções do art. 26. | A |
| PA-68 | Ocultar número do residente na citofonía | Permitido e recomendado (minimização). | C |
| PA-69 | Visibilidade de PQRS e exportação de diretório | Residente vê só as próprias PQRS; exportação só de administração, com auditoria. **Ley 1581 art. 8 (texto lido) não prevê direito de portabilidade**; prevê acesso gratuito (f) e supressão (e). Provisório: exportação ao titular a pedido, em formato legível. | A |
| PA-70 | Perfil profissional na vitrina | Consentimento prévio expresso e finalidade (Decreto 1377). | B |
| PA-71 | Listagem de administradoras | Autenticado para dados de contato; público só o nome e a cidade. | C |
| PA-72 | Categorias de publicidade restritas | Sem publicidade de bebida alcoólica ou jogos para menores; reglamento de cada conjunto. | C |
| PA-76 | Franjas em áreas comuns | Mesma janela de PA-74. | B |
| PA-77 | Notificação de visitante | Operacional, sem conteúdo comercial. | C |
| PA-78 | Bloqueio de visitante por mora | **Proibido** provisoriamente (M3 D-12). | C |
| PA-79 | Quórum e mayorias | Maioria simples de coeficientes (art. 45); 70% para reforma de reglamento e casos do art. 46. | A |
| PA-80 | Prazo de convocatória | **15 días calendario** para asamblea (art. 39) para ordinaria e extraordinária, provisório. | A |
| PA-82 | Votação virtual e gravação | Identificação do votante e consentimento para gravação; provisório: gravação só com aviso e consentimento de cada participante (Ley 1581). | B |
| PA-83 | Segunda convocatória | Retomada com o quórum da segunda convocatória, mesma data permitida se publicada — a verificar (art. 45). | B |
| PA-84 | Quórum de consejo | Maioria dos membros do consejo (provisório); waiver de conciliação assinado pelo presidente. | C |
| PA-85 | Disclaimers de validade e firmantes | Presidente e secretário conforme Ley 675. | B |
| PA-86 | Revisão de acta antes da firma | Consejero pode ver o borrador; revisão final pela presidência. | C |
| PA-87 | Agente redigindo texto jurídico | Não sem revisão humana. | C |
| PA-88 | Encuesta e voto do residente | Só copropietario vota (provisório, alinhado com M1 RN-4); anonimato; disclaimer "no vinculante". | C |
| PA-89 | Dictamen G-LEGAL-ASM | Sem dictamen. Publicar acta só com revisão humana. | C |
| PA-90 | Quem assina contratos | Consejo autoriza; administrador executa (Ley 675 art. 50 — a verificar). | B |
| PA-91 | Órgão que aprova cada ato por monto | Consejo acima do limite do reglamento; asamblea para bens comuns e reforma. | C |
| PA-92 | Sanção econômica de convivência e quórum | Ley 675 art. 59 (texto lido): cada multa sucessiva até **2 vezes as expensas mensais** do infrator e total até **10 vezes**. Quem aprova: asamblea (provisório, conforme reglamento). Multa de cartera não é sanção de convivência. | A |
| PA-93 | Prazos de descargos | Contraditorio com prazo do reglamento; provisório: 5 días hábiles para descargo. | C |
| PA-94 | Expedientes com prazo legal e "paquete probatorio" | Alerta para prazos legais; o nome "paquete probatorio" **não** é permitido; usar "expediente documental". | C |
| PA-95 | Saldo e aging por unidad na administradora | Ley 1581: finalidade de administração; visão agregada por conjunto para L1. | C |
| PA-96 | Receitas de bens comuns | Fondo ordinario, reduce cuota de administración (provisório; Ley 675 arts. 29–30 — a verificar). | C |
| PA-97 | Fundos extraordinários e rendimientos | Extraordinário para o fim aprovado; rendimentos no fondo de origem. | C |
| PA-98 | Destino de multas e depósitos | Fondo ordinario, salvo acta. | C |
| PA-99 | Receita de publicidade | Conjunto (titular do bem comum). | C |
| PA-100 | Juros de mora e multas | **Juros de mora: 1,5 vezes o interés bancario corriente** (Ley 675 art. 30, texto lido). **Multas**: até 2 expensas mensais por multa e 10 no total (art. 59, texto lido). | A |
| PA-101 | Faixas de mora | Provisório: 1–30, 31–60, 61–90, prejurídico, judicial. Conflito com M8 "31 días = mora" resolvido a favor das faixas. | C |
| PA-102 | Imputação de pagamentos | Ordem: mora, vigente, extraordinária (Código Civil imputação — a verificar); saldo a favor em cargos futuros. | B |
| PA-103 | Base de cuotas | **Ley 675 art. 25 num. 3** (cuotas de administración e extraordinarias, texto lido em resumo), **art. 29** (contribuição às expensas necessárias, solidariedade entre proprietário e tenedor, texto lido), **art. 3** (definição de expensas, citada). Regra de cálculo e aprovação: ver art. 25 e reglamento. | A |
| PA-104 | Scoring e centrais de risco | Ley 1266/2008 arts. 2 (ámbito), 4 b (finalidade legítima) e 13 (permanência; texto conforme Ley 2157/2021: negativo = dobro da mora, máximo 4 anos; caducidade em 8 anos, parágrafo 1), lidos na compilação cancilleria.gov.co (conferir com o texto oficial). Provisório: **não** entra no sistema; não consultar centrais de risco. | B |
| PA-105 | Contrato de uso de bien común | Forma escrita, prazo do reglamento, aprovação conforme PA-91. | C |
| PA-106 | Propriedade comum e privada | Conforme reglamento e escritura; Ley 675 art. 3 (bienes comunes) — a verificar. | B |
| PA-107 | Modelo econômico de locação | Canon fixo ou percentual; auditoria anual do faturamento. | C |
| PA-108 | Terceiros não residentes | Autorização do conjunto e contrato. | C |
| PA-109 | Telecom e energia | Ley 1341/2009 (TIC) e Ley 1715/2014 (autogeneración) — a verificar; contrato com operador exige licença. | C |
| PA-110 | Rateio de electroposto | Por consumo medido; regra no reglamento. | C |
| PA-113 | Retirada de pacote | Prazo do reglamento; notificação ao residente por canal registrado. | C |
| PA-114 | Apólices exigíveis | Responsabilidade civil e de imóvel conforme reglamento (Ley 675) e normas de ascensor/gás — a verificar. | C |
| PA-115 | Corretagem de seguros | Corretor registrado na SFC — a verificar. | C |
| PA-116 | Apólice vencida | Alerta e **bloqueio de nova OC** (provisório, conservador). | C |
| PA-117 | Certificação de equipamentos | Conforme RETIE/RETILAP e fabricante — a verificar por categoria. | C |
| PA-120 | Prazo de manutenção de zona comum | Sem prazo legal. Decisão da administração, com SLA interno. | C |
| PA-121 | Guarda 24×7 | Jornada e descanso conforme CST e Ley 2101 — a verificar. | B |
| PA-122 | Copy de SLA comercial | Sem garantia legal; sem promessa de tempo sem contrato. | C |
| PA-123 | Geofence de assistência | Dado de localização sensível: consentimento expresso, finalidade, retenção curta. | B |
| PA-125 | Documento soporte | Res. DIAN 000167/2021 — a verificar; obrigatório na compra a não obrigado. | B |
| PA-127 | Revisor fiscal | Não obrigatório por padrão; exigido conforme ativo e receita (Código de Comercio art. 203 — a verificar). | C |
| PA-128 | NIIF e PUC | Marco depende do tipo de propriedade horizontal: **CTCP concepto 25/2025** trata de propiedades horizontales comerciales o mixtas (fonte secundária). Residencial: marco a confirmar. Mapeamento por copropiedad, não plano único. Confirmar com contador. | B/C |
| PA-129 | OFX/CSV como prova | Não é prova contábil por si; conciliação com extrato oficial. | C |
| PA-130 | Tributação de locações e publicidade | Retenção e IVA conforme ET — a verificar. | C |
| PA-131 | Limite de pagamento em efetivo | ET art. 771-5 — a verificar (limite em UVT). | B |
| PA-132 | Encadramento penal | Não confirmado; alertas de fraude sem qualificação penal. | C |
| PA-133 | Responsabilidade do administrador | Ley 222/1995 (art. 23–24, a verificar); retenção de audit_log conforme PA-31. | B |
| PA-134 | SIC e Supersociedades sobre PH | SIC tem competência de consumo e Habeas Data; Chile não é referência. | C |
| PA-135 | Ley 1480 na plataforma | Aplica-se a contratos com residentes como consumidores. | B |
| PA-136 | Denúncias e defamação | Não publicar denúncia sem decisão; presunção de inocência. | C |
| PA-137 | Limiar de cruzamento (D-3) | Não é questão jurídica; decisão CFO + Legal, sem fonte. | C |
| PA-138 | Bloqueio preventivo por agente | Sem bloqueio automático sem revisão humana. | C |
| PA-139 | Argentina e México | Fora do escopo colombiano; ADR própria por país. | C |
| PA-140 | Captura de tela no Computer Use | Minimização; sem captura fora da tarefa; Ley 1581 se houver dado pessoal. | C |
| PA-141 | Licenças PolyForm, GPL e AGPL | Análise de uso comercial exige revisão; **sem decisão de produto** até revisão. | C |
| PA-142 | Reimplementar comportamento de upstream | Sem cópia de código, sem atribuição legal obrigatória (recomendação). | C |
| PA-143 | EventStoreDB comercial | Rejeitado nesta fase (ADR-024). | C |
| PA-144 | "auditoria de uso" sem SIEM | Não usar "SIEM"; copy "registro de auditoria". | C |

---

## Pendências

- Os itens **C** (sem fonte verificada) precisam de revisão antes de qualquer uso externo.
- Specs com marcadores `[PENDENTE-ASESOR]` (M1, M2, M6, M7, M43, M44 e outras) **não foram editadas nesta PR**, para não conflitar com PR #95. Edição das linhas dos specs depois do merge da #95, referenciando este documento.
- Julio pode revogar qualquer resolução.

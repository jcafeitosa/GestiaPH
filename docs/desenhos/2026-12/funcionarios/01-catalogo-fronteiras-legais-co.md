# GestiaPH — Funcionários e diaristas dos residentes · 01 Catálogo de quem entra + fronteiras legais CO

> Frente A (Security C + FDE C) · Diretriz do Julio, 2026-12-12 · Desenho/documentação, **não implementação**
> Produto es-CO, conversa pt-BR, código/identificadores em inglês. Módulo de referência: **M72 Control de trabajadores por unidad** (já existe no catálogo como proposta; ver §0.2).
> Base lida: `../ocupacao/01,02,03,04d,05a,05b` · `gestiaph-pontuacao-colaboradores-relatorio.md` (M52, 56 tipos, 4 regimes) · blueprint (folha/PILA externa, ADR-007) · clone `GestiaPH` HEAD `752e49da` (2026-12-12).
> **Aviso de método:** isto é desenho de produto com base legal pesquisada em fontes oficiais quando possível (§7). Não é parecer jurídico. Nenhuma promessa de validade, cálculo ou lembrete com efeito pode ser vendida antes do gate jurídico do §6.

## 0. Tese e números crus

### 0.1 Tese em uma página

Quem trabalha **para o residente, dentro da unidade**, não é colaborador do condomínio, não é staff M52 e não pontua no sistema de 1000 pontos. É uma relação de três naturezas possíveis — **trabalho doméstico dependente** (o residente é empregador, com todas as obrigações), **serviço de empresa** (a empresa é empregadora/contratista) ou **autônomo/profissional** (prestação por conta própria) — e o erro que o desenho precisa tornar impossível é misturar as três: tratar diarista como "prestadora de serviços" para fugir da afiliação, tratar empregada da unidade como staff do conjunto, ou deixar condomínio/administradora/plataforma agirem como empregador, intermediário ou folha de pagamento.

A Colômbia de dezembro de 2026 não é a de antes da reforma: a **Ley 2466/2025, art. 33**, exige **contrato de trabalho escrito** para o serviço doméstico em qualquer modalidade e registro na **PILA**; o **Decreto 0993 de 2026** (4-ago-2026, vigente desde 6-ago-2026) regulamentou o setor inteiro — conteúdo mínimo do contrato, jornada máxima de **42 h/semana** também para internas, descansos, cotização por semanas, múltiplos empregadores, inspeção no domicílio, devido processo disciplinar. Ou seja: o módulo nasce num momento em que formalizar deixou de ser recomendação e virou obrigação fiscalizável — e em que uma plataforma que "ajuda" do jeito errado (seleciona, fixa preço, paga, sanciona, retém documento, compartilha nota entre casas) cria exatamente o risco que promete evitar: **solidariedade, coadministração e intermediação laboral sem autorização**.

Desenho em uma frase: **o M72 é registro de acesso e memória do residente — quem entra, autorizado por quem, em que janela, com que credencial — mais lembretes informativos genéricos com fonte oficial; nunca é empregador, agência, folha, PILA, juiz disciplinar nem lista negra.**

### 0.2 Estado atual no clone (evidência, sem inventar)

| Medida | Valor | Evidência |
|---|---|---|
| Ocorrências de `domestica/diarista/empleada/trabajador_unidad/unit_worker` em código (`apps/`, `packages/`, *.ts/*.tsx) | **0** | grep no clone HEAD `752e49da` |
| Ocorrências de `domestic/diarista/empleada/niñera/housekeeper/servicio doméstico` em `apps+packages+docs` | **9, todas `domestic` = tipo de incidente de segurança** (violência doméstica), nenhuma é trabalhadora | `docs/product/modulo-seguridad-conjunto.md:47`; `docs/specs/modulos/M21-seguridad-conjunto.md:321,330,354`; debates CSO |
| M72 no catálogo | **Proposta P2, "spec em preparo", sem spec** | `docs/programa/catalogo-modulos.md:81` ("Control de trabajadores (empleados domésticos, contratistas) por unidad. Dona: F2") |
| Único código que antecipa o M72 | Chave de cifragem de documento `WORKER_DOC_MASTER_KEY` (validada no boot, sem uso de domínio) | `apps/api/src/env.ts:23,224,382`; `docs/ops/gestion-de-secretos.md:14` |
| Vínculo pessoa↔unidade hoje | Só `copropietario` e `residente` | `apps/api/src/db/schema.ts:612` (check) |
| Visitante hoje | `visitor_log` nome + hora de entrada, sem unidade/documento/saída/autorização | `schema.ts:1140-1152`; ocupação 01 §4 |
| Desenho prévio que este documento estende | `trabajador_unidad` fora de ramo (F2/S15), identidade no M79-ocupação, direitos laborais no M72; teste OCU-T07 "trabajador ≠ staff M52" | `../ocupacao/02` S15/S20; `03` §2.0.3, §3 linha 7, §4.1 |

**Leitura:** 0% implementado, ~5% desenhado (blueprint). Este documento é a spec de catálogo + fronteiras; fluxo/spec executável são das frentes seguintes.

### 0.3 Números crus desta entrega

**24 tipos catalogados** (§2) em 4 naturezas jurídicas · **16 partes** na matriz (§1) · **21 URLs** de fontes citadas (7 oficiais) em 16 referências F (§7) · **12 perguntas** de gate jurídico (§6) · **0** tipos pontuam no M52 (regime D; reputação só via marketplace classe R, §2.3) · clone: **0 ocorrências** do conceito em código.

---

## 1. Matriz de todas as partes do ecossistema (16)

Nenhuma parte é externa. "Paga" = quem arca com o custo; "Arrisca" = quem responde se der errado.

| # | Parte | Interesses | Direitos | Deveres | Vê / Decide / Paga / Arrisca / Contesta |
|---|---|---|---|---|---|
| 1 | **Trabalhador(a) da unidade** | Trabalhar com dignidade, salário e segurança social, não ser exposto nem vigiado | Contrato escrito, SMLMV proporcional, afiliação, descansos, devido processo, privacidade (Ley 1581), não reter documento, mesma portería sem discriminação | Cumprir o pactuado, regras de convivência/segurança do conjunto, devolver credencial/chave | Vê só sua credencial/janela e seus dados · Decide aceitar/recusar e contestar dado · Paga nada ao condomínio · Arrisca informalidade do empregador (sistema sinaliza ao empregador, **nunca pune o trabalhador**) · Contesta dado, acesso negado e nota |
| 2 | **Residente empregador** (copropietário ou arrendatário que contrata) | Casa cuidada, confiança, previsibilidade de custo | Contratar, definir tarefas/horário dentro da lei, encerrar com devido processo e liquidação | **É o empregador**: contrato escrito, afiliar e cotizar (PILA), prima/cesantías/vacaciones/dotación, jornada/descanso, SST no lar, registrar no Registro Único de Trabajadores | Vê seu vínculo e lembretes · Decide quem entra na sua unidade · Paga salário + aportes + prestações · Arrisca demanda/UGPP se informal · Contesta cobrança indevida do condomínio |
| 3 | **Outro morador da unidade** (cônjuge, familiar, coarrendatário) | Convivência, segurança dos seus | Ser informado de quem tem acesso; privacidade | Não dar ordens que criem coempregador de fato sem assumir; respeitar descanso do trabalhador interno | Vê quem está autorizado na unidade · Decide coautorizar se o responsável delegar · Paga só se também emprega · Arrisca virar coempregador pela realidade (primacía) · Contesta acesso |
| 4 | **Pessoa cuidada** (criança, idoso, pessoa com deficiência) | Cuidado contínuo e seguro | Proteção reforçada; não ser exposta em dado de saúde no app | — (não é parte contratante, salvo adulto capaz que contrata o próprio cuidador) | Vê nada do sistema · Decide conforme capacidade/apoio · Paga nada (ou é o empregador, linha 2) · Arrisca negligência/abuso — canal de alerta sem virar prontuário · Contesta via responsável/autoridade |
| 5 | **Agência de gestão e colocação de emprego** (autorizada SPE) | Colocar e cobrar do empregador | Cobrar tarifa **do empregador**; serviços básicos gratuitos ao trabalhador | Autorização SPE vigente, não cobrar do trabalhador, não ser empregadora disfarçada | Vê vaga/perfil com consentimento · Decide pré-seleção · Paga sua operação · Arrisca sanção se intermedia sem autorização ou cobra do trabalhador · Contesta exclusão do diretório |
| 6 | **Empresa empregadora/contratista** (aseo, salud en casa/IPS, EST, jardinería) | Prestar serviço recorrente com margem | Preço do serviço, autonomia técnica/diretiva | **É a empregadora** do seu pessoal: contrato, SS, SST, habilitação se saúde (REPS/ReTHUS) | Vê seus contratos/equipe · Decide escala/substituição · Paga folha do seu pessoal · Arrisca solidariedade do beneficiário e sanção setorial · Contesta glosa do serviço |
| 7 | **Marketplace classe residente** (GestiaPH ou terceiro) | Liquidez oferta×demanda na unidade | Comissão transparente de quem a lei permitir | Não virar agência de colocação sem autorização SPE, não fixar salário nem disciplinar, reputação com contraditório | Vê oferta/demanda consentida · Decide regras da vitrine · Paga sua operação · Arrisca ser lido como intermediário laboral (CST 35) · Contesta moderação |
| 8 | **Copropiedad (pessoa jurídica)** | Segurança e convivência sem assumir folha alheia | Regular acesso de terceiros pelo reglamento (Ley 675), exigir registro mínimo de quem entra | **Não é empregadora nem coempregadora** do trabalhador da unidade; não reter documento; não discriminar entrada | Vê agregado e registro de acesso · Decide política de acesso geral · Paga nada do vínculo da unidade · Arrisca solidariedade se contrata/ordena como se fosse dela · Contesta via órgãos |
| 9 | **Administradora / admin_ph** | Operar portería e cadastro sem virar RH das unidades | Pedir registro mínimo, aplicar reglamento com devido processo | Não selecionar, não pagar, não sancionar trabalhador alheio; guardar dado mínimo (1581) | Vê cadastro de acesso · Decide exceções operacionais · Paga nada do vínculo · Arrisca coadministração se gere a relação · Contesta instrução ilegal do consejo |
| 10 | **Portería / vigilância** | Saber quem entra, para onde, até quando | Credencial verificável, alternativa sem smartphone | Conferir e registrar entrada/saída; **exibir ≠ reter** documento; não julgar vínculo trabalhista | Vê nome/unidade/janela/foto se consentida · Decide negar só por regra objetiva (sem autorização/vencida) · Paga nada · Arrisca abuso de autoridade na porta · Contesta ordem discriminatória |
| 11 | **Consejo / asamblea** | Regras claras, custo comum controlado | Aprovar política de acesso no reglamento/manual | Não legislar sobre relação trabalhista alheia nem exigir dado excessivo | Vê agregado k≥5, sem lista nominal de trabalhadores por unidade · Decide política geral · Paga nada · Arrisca regra nula/discriminatória · Contesta via asamblea |
| 12 | **Vizinhos** | Tranquilidade e segurança | Convivência, PQRS | Não vigiar rotina alheia nem exigir saber quem trabalha em cada casa | Vê nada identificável · Decide nada sobre a unidade alheia · Paga nada · Arrisca exposição se vaza dado · Contesta por PQRS de fato concreto |
| 13 | **Plataforma GestiaPH** | Produto útil sem assumir risco trabalhista do cliente | Cobrar SaaS; recusar uso ilegal | Minimização 1581, segurança, lembrete informativo com fonte, **nunca** folha/PILA/pagamento/sanção | Vê dado do tenant sob contrato · Decide desenho e limites · Paga sua infra · Arrisca ser lida como intermediária/agência se cruza a linha (§4.4) · Contesta exigência de feature ilegal |
| 14 | **Autoridades** (MinTrabajo/inspeção, UGPP, ICBF, Migración, polícia) | Formalização e proteção | Inspecionar (no lar: consentimento escrito ou ordem judicial, salvo perigo iminente — Decreto 0993), sancionar empregador | Devido processo, intimidade do domicílio | Vê o que a lei mandar exibir · Decide sanção · Paga nada · Arrisca abuso se entra sem base · Contesta-se via recurso/juiz |
| 15 | **Sistema de seguridade social** (EPS, fundo de pensão, ARL, caja de compensación) | Afiliação e cotização corretas | Receber aportes via PILA | Cobertura conforme regime (contributivo/subsidiado por dias) | Vê afiliação/aportes do empregador · Decide cobertura · Paga prestações do sistema · Arrisca evasão · Contesta via empregador/trabalhador |
| 16 | **Profissional regulado de apoio** (advogado trabalhista, contador/operador PILA externo) | Prestar o serviço regulado que a plataforma não presta | Honorários, autonomia profissional | Assinar/responder pelo que faz; sigilo | Vê o que o residente compartilhar · Decide parecer/liquidação · Paga sua operação · Arrisca responsabilidade profissional · Contesta instrução do cliente |

**Regra de leitura:** se uma tela/fluxo der a uma parte poder que a matriz não dá (ex.: consejo vendo lista nominal, portería julgando PILA, plataforma fixando diária), a tela está errada.

---

## 2. Catálogo de quem entra (24 tipos)

### 2.1 Como ler

- **Natureza jurídica provável** (a realidade manda — primacía de la realidad, CST art. 23): **D** = trabalho doméstico dependente (residente empregador) · **E** = empresa empregadora/contratista · **A** = autônomo/profissional independente · **R** = regulado especial (saúde, vigilância, transporte). Um mesmo tipo pode cair em naturezas distintas conforme o arranjo real; o cadastro registra o arranjo declarado e sinaliza incoerência, sem "validar" a natureza.
- **Vínculo**: direto com o residente × via agência de colocação (só intermedia a contratação; empregador continua o residente) × via empresa (empregadora é a empresa) × marketplace classe residente (vitrine/reputação; não emprega).
- **Pontua?** Reconciliação com o M52 no §2.3. Resumo: **nenhum pontua nos 1000 pontos** (regime D). Empresa pode ter score de serviço agregado (regime B, M24); autônomo em marketplace pode ter reputação classe R (regime C) — nunca nota do condomínio sobre a pessoa.
- **Risco/acesso típico**: o que a portería e a chave precisam saber (detalhe de chaves: ocupação 04d).

### 2.2 Os 24 tipos

| # | Tipo (es-CO) | Natureza / vínculo típico | Mesma pessoa em várias unidades? | Frequência típica | Risco / acesso típico | Pontua? |
|---|---|---|---|---|---|---|
| 1 | **Empleada doméstica interna** (mora na unidade) | D — direto (ou colocada por agência; empregador = residente) | Não (mora numa só) | Diária, co-residência; jornada 42 h/sem mesmo interna | Alto: chave própria, acesso total, privacidade do seu quarto; encerramento com pertences dentro (S15) | Não (D) |
| 2 | **Empleada doméstica externa tiempo completo** | D — direto/agência | Raro (1 casa principal) | 5–6 dias/sem | Alto: chave ou entrada diária, sozinha na unidade | Não (D) |
| 3 | **Trabajadora por días / diarista** | D — direto/agência/marketplace R (mas vínculo continua laboral, não "prestação") | **Sim — caso central**: 2–6 casas, cada uma é um empregador | 1–3 dias/sem por casa | Alto por janela: chave emprestada/QR recorrente; rotina exposta se vazar agenda | Não (D); reputação C só se captada via marketplace e com consentimento |
| 4 | **Niñera / babá** (interna, externa ou por horas) | D — direto/agência | Por horas: sim | Diária a esporádica (noite/evento) | **Crítico**: criança sob cuidado, saída com menor exige autorização expressa de quem tem a guarda | Não (D) |
| 5 | **Cuidador(a) de adulto mayor / persona con discapacidad** (companhia, higiene, mobilidade — sem ato de saúde) | D — direto/agência | Turnos: pode atender 2 casas | Diária, turnos 12 h, interna | **Crítico**: pessoa vulnerável, medicação só como apoio lembrado, não ato clínico | Não (D) |
| 6 | **Auxiliar de enfermería domiciliaria** | D ou E (IPS/salud en casa) — direto, agência ou empresa de saúde | Sim, por turnos/pacientes | Turnos, visitas | Crítico: ato de saúde delegado, ReTHUS, dado de saúde fora do app | Não (D); empresa E → B agregado |
| 7 | **Enfermera profesional / profesional de salud a domicilio** (enfermagem, fisioterapia, terapia) | A, D ou E — direto, IPS, marketplace R | Sim | Visitas/turnos | Crítico: tarjeta profesional + ReTHUS; empresa/IPS com REPS; história clínica nunca no GestiaPH | Não (D); A via marketplace → C; E → B |
| 8 | **Cocinera del hogar / chef a domicilio** | D (fixa) ou A (por evento) | Por evento: sim | Diária a mensal/evento | Médio: cozinha, gás, compras com dinheiro do residente | Não (D); A evento → C se marketplace |
| 9 | **Conductor / chofer de servicio familiar** | D — direto (prima expressamente incluída, Ley 1788) | Raro | Diária, esperas longas | Alto: veículo, crianças/idosos a bordo, licença de condução, multas | Não (D) |
| 10 | **Jardinero de la unidad** (terraço/jardim privado) | D por dias, A ou E | **Sim** | Semanal/quinzenal | Médio: ferramentas, químicos, acesso a terraço sem entrar na unidade | Não (D); E → B; A marketplace → C |
| 11 | **Piscinero / técnico de piscina-jacuzzi privado** | A/E, raramente D | **Sim** | Semanal | Médio: químicos, área molhada, criança perto | Não; E → B; A → C |
| 12 | **Personal trainer / instructor a domicilio** (yoga, pilates, natação) | A — direto/marketplace R; E se academia | **Sim** | 2–5×/sem | Médio: zonas comuns (ginásio/piscina) com regra de uso; lesão corporal | Não; C se marketplace |
| 13 | **Profesor particular / tutor** (reforço, música, idiomas) | A — direto/marketplace R | **Sim** | 1–4×/sem | Alto se menor sozinho com adulto: janela e presença de responsável conforme política da família | Não; C se marketplace |
| 14 | **Terapeuta / profesional de bienestar a domicilio** (massagem, estética, barbearia) | A — direto/marketplace R | **Sim** | Semanal/mensal | Médio: intimidade corporal, produto químico | Não; C se marketplace |
| 15 | **Técnico recurrente del hogar** (plomero, electricista, aires, electrodomésticos, cerrajero) | A ou E (contratista) — direto/marketplace R/empresa | **Sim** | Sob demanda, recorrente | Alto por visita: entra, vê a unidade, obra menor; SS de contratista é dele/da empresa | Não; E → B; A → C |
| 16 | **Personal de aseo profundo / lavandería y planchado por servicio** | E (empresa de aseo) ou D por dias | Sim (equipe rotativa da empresa) | Semanal/mensal | Alto: equipe muda — credencial por pessoa, não "a empresa entra" | Não; E → B agregado, nunca nota individual do condomínio |
| 17 | **Paseador / cuidador de mascotas** (pet sitter, baño a domicilio) | A — direto/marketplace R; D se fixo da casa | **Sim** | Diária/semanal, férias | Médio: chave, animal em zona comum, fuga/mordida | Não; C se marketplace |
| 18 | **Au pair / intercambio de cuidado** | Zona cinzenta: programa de intercâmbio × trabalho doméstico disfarçado | Não | Co-residência temporária | Alto: menor cuidado + moradia + estrangeiro; risco de relação laboral encoberta | Não (D) — gate jurídico antes de qualquer fluxo |
| 19 | **Mayordomo / ama de llaves / administrador del hogar** | D — direto | Não | Diária/interna | **Crítico**: coordena outros trabalhadores, chaves, dinheiro, agenda da família — pode virar representante do empregador (CST 32) | Não (D) |
| 20 | **Escolta / seguridad personal del residente** | R/E — empresa de vigilância autorizada (SuperVigilancia); nunca "vigilante informal" | Não | Diária/evento | **Crítico**: arma, veículo, conflito com vigilância do conjunto; fronteira com M21 | Não; E → B |
| 21 | **Asistente personal / secretaria del hogar / mensajero recurrente** | D ou A | Mensajero: sim | Diária/semanal | Médio-alto: documentos, encomendas, dados da família | Não (D); A → C |
| 22 | **Profesional clase residente en la unidad** (abogado, contador, médico, veterinario a domicilio) | A — direto/marketplace R | **Sim** | Sob demanda | Médio: sigilo profissional; o app registra visita, nunca o conteúdo | Não; C se marketplace (reputação do profissional, não do condomínio) |
| 23 | **Todero / obrero de remodelación menor de la unidad** | E/A contratista de obra; D se fixo subordinado | Sim | Dias/semanas de obra | Alto: obra, ruído, escombro, acidente — SS e ARL do contratista, regra de obra do conjunto | Não; E → B; A → C |
| 24 | **Cuidador temporal de la vivienda** (house sitter, férias, unidade vazia) | A ou confiança familiar (sem remuneração pode não ser trabalho) | Sim | Episódica, pernoite | Alto: chave e pernoite sem ser morador; não confundir com hóspede (S19) nem arrendatário | Não; C se marketplace |

**Fora do catálogo, de propósito:** visitante social e hóspede (ocupação S19/S20, `unit_authorized`), prestador do **condomínio** em área comum (M24/M43/M52 — outro dono), domiciliário de entrega (visita momentânea), corretor em visita (S21). Se a pessoa também faz um desses papéis, são vínculos separados, sem fundir histórico.

### 2.3 Pontuação: reconciliação com os regimes do M52

O inventário de 56 tipos já colocava "trabalhador da unidade" no **regime D (sem pontuação)**, junto de moradores, consejo e visitantes. Este catálogo confirma e detalha:

1. **Nenhum dos 24 pontua nos 1000 pontos.** Pontuação é do vínculo com o condomínio/administradora (regime A) ou do contrato de fornecimento (B). O trabalhador da unidade não tem vínculo com nenhum dos dois; pontuá-lo seria o condomínio disciplinando empregado alheio — coadministração com gamificação.
2. **Empresa (E)** pode ter score de **serviço agregado** (regime B, `VendorScorecard` M24) quando o contrato é com o condomínio; quando o contrato é só com o residente, nem isso: o condomínio não é parte e não avalia.
3. **Autônomo via marketplace classe R** pode ter **reputação** (regime C): avaliação de quem contratou, com contraditório, visível na vitrine — nunca alimentada por portería, consejo ou vizinho, nunca exportável como "lista negra" entre condomínios.
4. **Feedback privado do residente-empregador** (anotação para si, checklist de tarefas da casa) é memória privada dele; não vira score da plataforma, não é compartilhado com outras unidades que a mesma diarista atende, e não pode ser vendido como referência. Referência entre empregadores é conversa entre eles, fora do sistema — o desenho não cria canal de "reputação oculta" de trabalhadora doméstica.
5. **Falta/ocorrência na portería** (chegou sem autorização, dano em área comum) é fato de acesso/convivência registrado como tal, com contestação — não débito de ponto.

### 2.4 Mesma pessoa, várias unidades (o caso diarista)

- Cada unidade é um **vínculo separado** com empregador próprio; cotização é **por empregador, proporcional aos dias** (Decreto 0993, art. 2.2.9.10.2.6: nenhum empregador transfere ao outro a responsabilidade de afiliar/pagar).
- Identidade da pessoa pode ser uma só no tenant (documento único por copropiedad, como `person` hoje), mas **agenda, janela, chave e lembretes são por vínculo**: a unidade A não vê que ela trabalha na B, nem em que dias. Vazamento de rotina é risco de segurança da trabalhadora.
- Encerrar um vínculo não encerra os outros nem apaga a pessoa; revogar credencial é por unidade.
- Se a mesma pessoa é staff do condomínio (M52) e diarista de uma unidade, são dois vínculos com donos distintos; horário/ordem de um não pode invadir o outro, e o score M52 não recebe fato do vínculo da unidade (nem vice-versa).

---

## 3. Fronteiras legais colombianas (com fontes)

Fontes numeradas em §7. Valores de 2026 são **parâmetro anual**, nunca constante no código: SMLMV 2026 = COP 1.750.905 (Decreto 1469/2025) e auxilio de transporte = COP 249.095 (Decreto 1470/2025) [F10] — o desenho guarda vigência e fonte de cada parâmetro.

### 3.1 O que é trabalho doméstico e quem é o empregador

- Trabalho doméstico = trabalho realizado **em um ou vários lares, ou para eles**, no marco de uma relação laboral (Convenio 189 OIT, Ley 1595/2012; Decreto 0993/2026, âmbito de aplicação) [F3][F4]. Inclui aseo, cozinha, lavanderia, cuidado de crianças/idosos, jardinería e **conductor de servicio familiar** [F1][F8].
- Havendo prestação pessoal, subordinação e remuneração, há contrato de trabalho (CST art. 23, presunção) — **não pode ser disfarçado de prestação de serviços**, nem por dias nem meio tempo (UGPP) [F8][F9]. A etiqueta que o residente escolher no app não muda a natureza; o app não pode oferecer "contrato de prestación de servicios" como opção para diarista.
- **Empregador é quem contrata para o seu lar**: o residente (copropietário ou arrendatário). Se quem contrata é empresa de aseo/saúde/EST, empregadora é a empresa. Se é agência de colocação, ela **não** emprega: só aproxima as partes (Ley 1636/2013) [F11].

### 3.2 Contrato escrito, registro e PILA (Ley 2466/2025 + Decreto 0993/2026)

- **Contrato de trabalho escrito obrigatório** em qualquer modalidade (interna, externa, por dias), art. 33 da Ley 2466/2025 [F2]. Conteúdo mínimo (Decreto 0993): identificação das partes, lugar(es) do serviço, tarefas, jornada com início/fim e descansos, salário e forma de pagamento (mensal/quinzenal/semanal/por dias) com valor do pagamento em espécie **≤ 30% do SMLMV**, período de prova ≤ 2 meses se pactuado, duração (fixo/indefinido/obra) [F3][F4].
- **Verbal continua válido para reconhecer a relação**: a exigência do escrito é de formalização/proteção, não requisito de existência do contrato [F3]. Desenho: ausência de contrato anexado gera lembrete ao residente, **nunca** bloqueio de acesso da trabalhadora nem selo de "ilegal".
- Registro do contrato e das novidades de trabalho suplementário no **Registro Único de Trabajadores** do MinTrabajo e aportes pelo **PILA**; o registro em PILA tem efeito de publicidade, não é requisito de validade do contrato [F2][F3]. Prazo de adequação de contratos antigos e estado real do sistema de registro: gate G2 (§6).
- Protocolo contra violência/assédio como anexo e devido processo disciplinar por escrito (CST art. 115, reescrito pela Ley 2466; Decreto 0993) [F3] — quem disciplina é o empregador, com processo; a plataforma não fornece "memorando" nem sanção pronta.

### 3.3 Jornada, descanso, salário e prestações

- **Jornada máxima 42 h/semana desde 15-jul-2026** (Ley 2101/2021), **também para interna** — acabou a exceção que deixava o serviço doméstico fora do teto [F3][F4]. Distribuição 5–6 dias, 4–9 h/dia sem suplementário se a média semanal não passar de 42 h [F3].
- Descanso diário mínimo de 1 h contínua para alimentação (tempo efetivo se não puder dispor livremente), **descanso semanal mínimo de 24 h remuneradas**, férias de **15 dias úteis remunerados/ano**; acompanhar a família nas férias dela **não** é férias da trabalhadora [F3].
- Jornada noturna **19h–6h** (recargo 35%); extras e dominical/festivo com recargo gradual da Ley 2466 (90% desde 1-jul-2026, 100% desde 1-jul-2027); registro de trabalho suplementário pelo empregador [F3][F10].
- **Salário ≥ SMLMV** para jornada completa ou **proporcional** ao tempo no trabalho por dias/jornada parcial [F3]. Auxilio de transporte se ganha até 2 SMLMV, salvo transporte fornecido ou proximidade que dispense [F3].
- **Prima de serviços**: 30 dias de salário/ano, metade até 30-jun e metade nos primeiros 20 dias de dez, proporcional ao tempo — inclui expressamente serviço doméstico, chofer familiar e trabalhadores por dias (Ley 1788/2016, CST art. 306) [F1].
- **Cesantías** consignadas no fundo escolhido pela trabalhadora até 14-fev do ano seguinte + **juros de 12%/ano** pagos até 30-jan [F3]. **Dotação** (calçado e vestido de labor) 3×/ano (abr/ago/dez) se salário ≤ 2 SMLMV e > 3 meses de serviço (CST art. 230) [F3][F8].

### 3.4 Segurança social: tempo completo × por dias

- Empregador afilia **desde o início** a saúde, pensão, ARL e caja de compensación familiar, e paga aportes via PILA [F3][F8]. Não se pagam SENA/ICBF por serviço doméstico; caja, sim (Decreto 721/2013) [F8]. Percentuais tempo completo sobre IBC ≥ 1 SMLMV: saúde 12,5% (8,5 empregador + 4 trabalhador), pensão 16% (12 + 4), ARL classe I 0,522% (empregador), caja 4% (empregador) [F8] — parâmetro versionado, não constante.
- **Por dias / tempo parcial com renda ≤ 1 SMLMV**: cotização flexível **por semanas** a pensão e caja — 1–7 dias/mês = 1 semana, 8–14 = 2, 15–21 = 3, >21 = 4 (mês completo) (Decreto 2616/2013, compilado no Decreto 1072/2015; Ley 2466 art. 34; Decreto 0993) [F3][F7]. **ARL sempre**, sobre base não inferior a 1 SMLMV, 100% do empregador [F3][F7].
- **Saúde por dias**: pode **permanecer no regime subsidiado** (Sisbén) ou como beneficiária do contributivo, sem traslado forçado (Ley 2466 art. 33 par. 1; Ley 1955/2019 art. 242) [F2][F3]. Tempo completo/meio tempo: regime contributivo [F8].
- **Vários empregadores**: cada um afilia e cotiza proporcional aos seus dias; ninguém transfere a responsabilidade ao outro [F3]. É exatamente o caso da diarista em várias unidades (§2.4).

### 3.5 Menor de idade

- Idade mínima geral **15 anos**; 15–17 só com **autorização escrita do inspetor de trabalho** (ou prefeito onde não houver), jornada reduzida (15–16: máx. 6 h/dia, 30 h/sem, até 18h; 17: 8 h/dia, 40 h/sem), sem trabalho perigoso/noturno, sem prejudicar estudo, salário nunca inferior ao mínimo proporcional (Ley 1098/2006 arts. 35, 113, 114; Sentencia C-250/19) [F12][F13]. Menor de 15: só atividade artística/cultural/recreativa/esportiva autorizada, ≤ 14 h/sem [F13].
- **Desenho (simples e seguro):** no piloto, o M72 **não cadastra menor de 18 como trabalhador da unidade** — nem niñera adolescente, nem "ajudante" de diarista. Se um residente alega autorização, é fluxo manual fora do produto até o gate G7 decidir. Criança acompanhando a mãe trabalhadora não é trabalhadora nem visita comum: é situação de proteção, tratada com a família e, se preciso, ICBF — nunca registro de acesso como "acompanhante" rotineiro que normalize trabalho infantil.

### 3.6 Estrangeiro / PPT

- Estrangeiro trabalha em igualdade de direitos (Const. art. 100); precisa de documento que autorize trabalhar: **PPT** (Permiso por Protección Temporal, Decreto 216/2021 — autoriza qualquer atividade legal, inclusive contrato de trabalho; vigência até 30-mai-2031) ou visa que habilite trabalho + cédula de extranjería [F14][F15]. Passaporte sozinho não autoriza trabalhar.
- Desenho: cadastro aceita CC, CE, PPT e passaporte como **tipo de documento de identidade para acesso** (reuso 05b), com validade declarada quando houver; a plataforma **não decide** status migratório, não reporta a Migración e não bloqueia porta por nacionalidade. Lembrar o residente-empregador de verificar autorização de trabalho e registros (SIRE/RUTEC conforme o caso) é lembrete informativo; se pessoa natural empregadora doméstica tem essas cargas, é gate G8.

### 3.7 Saúde, vigilância e outros regulados na unidade

- **Enfermagem domiciliar** é serviço de saúde: profissional com título e tarjeta (Ley 266/1996), auxiliar com formação e supervisão, inscrição no **ReTHUS**; empresa/IPS habilitada no **REPS** (Resolución 3100/2019) [F16]. Cuidadora sem formação em saúde acompanha e ajuda na vida diária — não faz ato clínico. O app pode registrar "perfil declarado + documento de verificação exibido ao residente"; não guarda história clínica, diagnóstico nem prescrição (dado sensível, Ley 1581).
- **Escolta/segurança pessoal** só via empresa de vigilância autorizada; não confundir com vigilância do conjunto (M21) nem criar "vigilante da unidade" informal.
- **Conductor**: licença vigente na categoria; o app registra validade declarada, não consulta RUNT sem convênio.
- **Documento na portería**: identificar-se é **exibir**, nunca entregar/reter — proibido reter cédula/CE/passaporte/licença para entrar em dependência pública ou privada (Decreto 2150/1995 art. 18, Ley 962/2005 art. 23) [F17]. Vale para trabalhador, visitante e técnico.

---

## 4. A fronteira central: condomínio e plataforma NÃO são empregadores

### 4.1 Por que o risco é real (não teórico)

1. **Primacía de la realidad**: quem dá ordens, fixa horário, paga e sanciona é lido como empregador, diga o contrato o que disser.
2. **Solidariedade do beneficiário** (CST art. 34, texto da Ley 2466): quem contrata obra/serviço responde solidariamente por salários/prestações dos trabalhadores do contratista, salvo labores estranhas às atividades normais da sua empresa/negócio [F5]. Para o **condomínio**, aseo/jardinería/piscina de área comum **são** sua atividade normal — por isso fornecedor do conjunto exige SS verificada (M24). Para a **unidade**, o lar não é empresa, mas o residente-beneficiário que contrata empresa de aseo continua exposto se a empresa não paga — lembrete útil, sem a plataforma virar garantidora.
3. **Simples intermediário** (CST art. 35): quem contrata serviços de outros para benefício e conta exclusiva de um empregador, ou agrupa/coordena trabalhadores usando meios do empregador, deve declarar essa qualidade e o nome do empregador; se não declara, responde solidariamente [F5]. Agência/marketplace/plataforma que "organiza as diaristas do conjunto" sem declarar pode cair aqui.
4. **Intermediação laboral regulada**: gestão e colocação de emprego exige autorização do MinTrabajo/SPE (Ley 1636/2013); serviços básicos são gratuitos para quem busca emprego [F11]. Empresa de serviços temporários (EST) é empregadora dos trabalhadores em missão — figura distinta, também regulada.
5. **Coadministração**: administradora que seleciona a diarista, negocia a diária, cobra do residente junto com a cuota, repassa pagamento ou aplica "multa" à trabalhadora virou gestora da relação — e arrasta condomínio e plataforma para dentro dela.

### 4.2 Como o desenho evita (invariantes testáveis)

| # | Invariante | Teste de aceite (frente de spec) |
|---|---|---|
| I1 | Empregador declarado é sempre residente ou empresa nomeada; condomínio/administradora/GestiaPH nunca aparecem como empregador, coempregador ou pagador | Nenhum fluxo cria vínculo com empregador = tenant/administradora/plataforma |
| I2 | Quem autoriza entrada é o residente responsável pela unidade; administradora só aplica política geral de acesso | Portería não cria autorização por unidade sem residente |
| I3 | Preço/salário/diária é pactuado entre as partes fora do sistema; marketplace R mostra oferta do prestador sem fixar tarifa de trabalho doméstico | Nenhum campo "diária oficial do conjunto" |
| I4 | Pagamento nunca transita por cuota, administradora ou GestiaPH; sem desconto, retenção ou "fundo" de prestações | Nenhuma rota de pagamento ligada ao vínculo M72 |
| I5 | Sanção disciplinar é só do empregador, com devido processo dele; condomínio sanciona fato de convivência do residente (Ley 675), nunca a trabalhadora | Nenhum botão "multar/suspender trabalhadora" |
| I6 | Acesso não é condicionado a prova de PILA/contrato/afiliação (isso é dever do empregador perante o Estado, não pedágio da porta) | Credencial emite com registro mínimo + declaração do residente |
| I7 | Dado do vínculo é privado da unidade; consejo/vizinhos veem só agregado; outras unidades da mesma pessoa não se veem | Teste cross-unit e cross-tenant |
| I8 | Sem score, ranking, lista negra ou referência oculta de trabalhador da unidade | Nenhuma tabela de nota ligada ao vínculo D |
| I9 | Documento se exibe, não se retém; foto/biometria nunca é única condição de entrada | Alternativa QR/PIN/registro manual sempre existe |
| I10 | Lembrete é informativo, genérico, com fonte e data; não afirma "você está em dia/irregular" | Copy aprovada no gate jurídico; sem selo de conformidade |

**Exceção que não quebra I6:** contratista de **obra** e fornecedor do **condomínio** (área comum) seguem regra própria (M24/M43): aí o condomínio é beneficiário/contratante e deve exigir SS/ARL. A fronteira é **para quem** o serviço é prestado, não o crachá da pessoa.

### 4.3 O que a plataforma PODE lembrar ao residente (sem virar folha)

Decisão anterior mantida: **folha/PILA externa por integração** (ADR-007, blueprint) — exporta novidades/dados que o residente inseriu para o contador/operador dele; não liquida nem paga.

Permitido (informativo, opt-in, com fonte oficial e data de vigência):
- Checklist de formalização: contrato escrito (conteúdo mínimo), registro, afiliação antes de começar, ARL desde o primeiro dia.
- Calendário genérico de obrigações do empregador doméstico: PILA mensal, prima (30-jun / 20-dez), cesantías (14-fev), juros (30-jan), dotação (abr/ago/dez), férias, reajuste anual do SMLMV.
- "Você declarou X dias/semana nesta unidade" → lembrete de que cotização por dias é por semanas e cada empregador cotiza a sua parte, com link oficial (UGPP/MinTrabajo).
- Exportar, a pedido do residente, os dados que **ele** cadastrou (dias declarados, janela) para o contador/operador PILA externo.
- Avisar vencimento de credencial/chave e de documento declarado (ex.: PPT/CE) **ao residente e à trabalhadora**, sem bloquear porta automaticamente por isso.
- Modelo de contrato **só** se o gate jurídico aprovar texto e disclaimer; até lá, link para fonte oficial/guia, sem gerar documento "válido".

### 4.4 O que a plataforma NUNCA pode fazer

1. Pagar salário/diária, repassar pagamento, cobrar do residente junto com a cuota ou reter valor para prima/cesantías.
2. Liquidar folha, gerar PILA, afiliar em nome do residente ou afirmar que ele está "em dia".
3. Descontar de salário, aplicar multa/sanção, suspender trabalhadora ou decidir demissão.
4. Selecionar, pré-selecionar ou recomendar diarista como agência sem autorização SPE; cobrar da trabalhadora por colocação, cadastro ou acesso ao conjunto.
5. Fixar diária/salário, impor jornada ou negociar condições em nome de qualquer parte.
6. Reter documento, exigir entrega de cédula/PPT/passaporte na portería, ou guardar imagem de documento fora do cofre e das regras do 05b.
7. Criar score/ranking/lista negra, compartilhar avaliação entre unidades/condomínios ou vender referência.
8. Vigiar jornada dentro da unidade (check-in/out de portería é registro de acesso do conjunto, **não** relógio de ponto do empregador — e não pode ser vendido como prova de horas extras nem usado para descontar).
9. Pedir exame de gravidez, estado de saúde, antecedentes como filtro de acesso, ou qualquer dado sensível sem finalidade e base legal (Ley 1581; 05b §5.4).
10. Bloquear entrada da trabalhadora por informalidade do empregador, mora do residente com a administração ou falta de contrato anexado — quem descumpre é o empregador; a porta não pune a trabalhadora.

---

## 5. Brainstorm com vereditos (o que entra, o que não entra)

| Ideia | Veredito | Motivo |
|---|---|---|
| Cadastro de trabalhador por unidade com janela recorrente e credencial QR/PIN | **Entra** (núcleo M72) | Resolve a porta sem julgar vínculo; reuso ocupação 03/04d/05b |
| Lembretes de formalização com fonte oficial | **Entra** (opt-in) | Decreto 0993 tornou formalizar obrigação fiscalizável; lembrete genérico não é folha |
| Checklist "contrato escrito? afiliação declarada?" autodeclarado pelo residente | **Entra** como declaração, sem selo | Memória do residente; plataforma não valida mérito |
| Calculadora de custo/prima/cotização por dias | **Expansão condicionada ao gate** | Número errado vira promessa; só estimativa rotulada, parâmetro versionado, sem "valor a pagar" |
| Modelo de contrato gerado pelo app | **Expansão condicionada ao gate** | Documento com efeito jurídico; exige texto aprovado por advogado CO |
| Integração/export para operador PILA/contador externo | **Entra** (ADR-007) | Folha externa é decisão anterior; exporta dado do residente, não liquida |
| Marketplace classe R para técnico/trainer/tutor/autônomo | **Entra** com reputação C | Autônomo de verdade; fronteira: não captar diarista como "autônoma" |
| Marketplace de diaristas com diária fixada e pagamento pelo app | **Recusado** nesta forma | Intermediação + fixação de preço + pagamento = risco CST 35/SPE e coempregador de fato |
| Agência de colocação própria da GestiaPH | **Fora do piloto** | Exige autorização SPE e operação regulada; parceria com agência autorizada é o caminho |
| Score de trabalhadora doméstica / referência entre casas | **Recusado** | Regime D; lista negra com outro nome |
| Check-in/out como controle de jornada para o empregador | **Recusado** | Acesso do conjunto ≠ ponto; vigilância encoberta (S15) |
| Exigir PILA para emitir passe permanente | **Recusado** | Pune a trabalhadora pela informalidade do empregador; dado excessivo na porta (I6) |
| Cadastro de menor trabalhador com autorização anexada | **Fora do piloto** | Proteção reforçada; fluxo manual até gate G7 |
| Alerta à administradora "unidade X tem diarista informal" | **Recusado** | Denúncia interna sem base; administradora não é inspetora do lar alheio |
| Canal da trabalhadora contestar dado/acesso e pedir correção | **Entra** | Titular Ley 1581; sem conta obrigatória (PIN/código) |

## 6. Gate jurídico — perguntas para advogado trabalhista CO

Antes de vender validade, cálculo ou lembrete com efeito. Nenhuma trava o núcleo de acesso (cadastro + credencial + lembrete genérico com fonte); todas travam o que está marcado.

- **G1 — Solidariedade do residente-beneficiário:** ao contratar empresa de aseo/saúde para a unidade, qual a exposição real do residente pelo CST art. 34 e que cláusula/garantia o lembrete pode sugerir sem virar assessoria?
- **G2 — Contrato escrito e registro:** prazo de adequação de vínculos antigos, estado operacional do Registro Único de Trabajadores e consequência prática de não registrar (multa? presunção?) após o Decreto 0993.
- **G3 — Lembrete × assessoria:** onde termina informação genérica e começa consultoria trabalhista regulada? Copy, disclaimer e trilha de fonte bastam para calendário/checklist?
- **G4 — Calculadora:** pode estimar prima/cotização por dias com parâmetro oficial versionado? Que rótulo e margem de erro evitam responsabilidade por liquidação errada?
- **G5 — Modelo de contrato:** texto mínimo seguro para interna/externa/por dias, anexo de protocolo de assédio e cláusula de pagamento em espécie ≤ 30% — quem assina a responsabilidade pelo modelo?
- **G6 — Marketplace classe R:** em que ponto vitrine + reputação + pagamento viram gestão/colocação de emprego (SPE) ou simples intermediário (CST 35)? Diarista pode estar na vitrine sem a plataforma virar agência?
- **G7 — Menor de idade:** existe fluxo de produto aceitável para 15–17 autorizado, ou manter fora do piloto é a única posição defensável? E criança que acompanha a mãe trabalhadora?
- **G8 — Estrangeiro/PPT:** pessoa natural empregadora doméstica deve reportar SIRE/RUTEC? O que o lembrete pode dizer sem a plataforma coletar status migratório além do documento de acesso?
- **G9 — Acesso condicionado:** o reglamento pode exigir registro prévio de trabalhador recorrente? Pode exigir algo além de identidade + autorização do residente (ex.: ARL de técnico de obra) sem discriminar?
- **G10 — Dado e retenção:** prazos Ley 1581 para registro de acesso de trabalhador, foto, documento no cofre (05b) e export do residente; direito de supressão quando há disputa trabalhista em curso.
- **G11 — Au pair e cuidador "voluntário":** quando intercâmbio/favor familiar vira relação laboral encoberta e o que o cadastro deve sinalizar?
- **G12 — Inspeção no domicílio:** se o MinTrabajo pede à administradora lista de trabalhadores por unidade, o que pode/deve ser entregue, com que ordem e registro (matriz linha 14)?

## 7. Fontes

**Oficiais / texto normativo**
- [F1] Ley 1788 de 2016 (prima de serviços, CST art. 306): http://www.secretariasenado.gov.co/senado/basedoc/ley_1788_2016.html
- [F2] Ley 2466 de 2025 (reforma laboral; art. 33 formalização do trabalho doméstico, art. 34 cotização por semanas), Gestor Normativo: https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=260676
- [F3] Decreto 0993 de 2026 (regulamenta o trabalho doméstico remunerado; adiciona cap. 10 ao Decreto 1072/2015), compilação oficial Bogotá: https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=193948&dt=S — idem normograma SuperSalud: https://normograma.supersalud.gov.co/compilacion/docs/decreto_0993_2026.htm
- [F5] Código Sustantivo del Trabajo (arts. 23, 32, 34, 35, 115, 230, 306), Secretaría del Senado: http://www.secretariasenado.gov.co/senado/basedoc/codigo_sustantivo_trabajo_pr001.html
- [F12] Sentencia C-250 de 2019 (trabalho de adolescentes, Ley 1098 arts. 35/113/114): http://www.secretariasenado.gov.co/senado/basedoc/c-250_2019.html
- [F17] Procuraduría — proibição de reter documentos (Decreto 2150/1995, Ley 962/2005): https://apps.procuraduria.gov.co/portal/Ante-denuncias_de_ciudadanos_boyacenses__Procuraduria_General_de_la_Nacion_se_pronuncia_sobre_retenci_n_de_documentos_de_identificaci_n_.news

**Guias secundárias usadas para cotejo (não substituem texto oficial)**
- [F4] Análise do Decreto 0993/2026 (contrato, jornada, SS por semanas): https://aceesabogados.com/2026/08/13/nuevas-reglas-de-formalizacion-seguridad-social-sst-inspeccion-laboral-y-prevencion-de-violencias-en-el-trabajo-domestico-analisis-practico-del-decreto-0993-de-2026-reglamentacion-del-trabajo-do/
- [F7] Cotização por dias/semanas e PILA (Decreto 2616/2013): https://www.misabogados.com.co/blog/como-pagar-la-seguridad-social-del-servicio-domestico-en-colombia
- [F8] Custo/afiliação tempo completo, caja, dotação, UGPP: http://celdamaestra.com/guias/cuanto-cuesta-una-empleada-domestica-2026 · https://www.tuayudadomestica.com/guias/contratar-empleada-domestica
- [F9] Contrato de trabalho no serviço doméstico (escrito, verbal válido, não prestação de serviços): https://www.gerencie.com/contrato-de-trabajo-con-trabajadores-del-servicio-domestico.html
- [F10] SMLMV/auxilio 2026, hora ordinária, recargos Ley 2466: https://siemprealdia.co/colombia/derecho-laboral/salario-minimo-en-colombia/ · https://ambitojuridico.com/noticias/laboral/conozca-los-valores-del-salario-minimo-con-las-modificaciones-que-aplican-partir
- [F11] Agência de gestão/colocação (Ley 1636/2013, SPE) × EST × contratação direta: https://trabajoexpress.com/consejos/colombia/agencias-de-empleo · https://domesticasdecolombia.com/agencia-de-empleadas-domesticas-o-contratacion-directa/
- [F13] Menor de idade (autorização, jornada): https://www.gerencie.com/menores-de-edad-requieren-autorizacion-para-trabajar.html
- [F14] PPT (Decreto 216/2021, autoriza trabalhar, vigência): https://trabajoexpress.com/consejos/colombia/permiso-de-proteccion-temporal
- [F15] Contratar estrangeiro (visa/CE, RUTEC, SIRE): https://www.gerencie.com/asi-se-debe-contratar-trabajadores-extranjeros.html
- [F16] Enfermagem domiciliar (ReTHUS, REPS, Ley 266/1996, Res. 3100/2019): https://domesticasdecolombia.com/enfermera-a-domicilio-bogota/ · https://enfermerosvital.com/como-elegir-enfermeria-confiable-en-medellin-guia-familiar/

**Base interna:** `../ocupacao/01–05b` (S15 trabalhador residente, S20 prestador recorrente, chaves 04d, documento/privacidade 05b) · `gestiaph-pontuacao-colaboradores-relatorio.md` (56 tipos, regimes A–D) · blueprint ADR-007 (folha/PILA externa) · clone GestiaPH HEAD `752e49da`.

> Verificação recomendada antes de cada release que toque regra jurídica: texto vigente no Gestor Normativo/Secretaría del Senado, estado do Registro Único de Trabajadores no MinTrabajo, parâmetro anual SMLMV/auxilio e respostas do gate §6.

---

**Assinado:** Security C + FDE C — frente A (catálogo + fronteiras legais CO), sob coordenação da Lume. Próximas frentes consomem: catálogo §2 (tipos/naturezas), invariantes I1–I10 (§4.2) e gate §6.

# GestiaPH — Funcionários/diaristas dos residentes (M72) · 04b Brainstorm de funcionalidades habilitadas pela integração

> **Reconciliação D20 (2026-12-12):** item #19 (trilho de pagamento no app residente→trabalhador) está recusado pela D20, junto com o escrow #20 já recusado; vale só dados de pagamento/comprovante/confirmação.


> Time System Designer C + FDE C · Diretriz do Julio, 2026-12-12 · Desenho/documentação, **não implementação**
> Base: relatório-mestre + anexos 01 (catálogo/fronteiras legais CO), 02 (cadastro/portería), 03 (spec executável) desta pasta; ocupação/Airbnb/check-in-out/chaves (`../ocupacao/`), marketplace classe residente, M74 notificações (WhatsApp Baileys opt-in, decisão D6), portería/check-points QR/NFC pelo app, manutenção preventiva, PQRS, pagamentos Wompi, dashboards 7 contextos.
> Produto em es-CO, conversa/documento em pt-BR, código em inglês. Não é parecer jurídico: itens marcados "gate" exigem o gate jurídico CO do anexo 01 §6 / 03 §3.10 antes de vender.

## 0. Tese e números crus

O M72 sozinho é registro de acesso e memória do residente. **Integrado**, ele vira a camada que conecta a pessoa que trabalha na unidade com tudo que já existe na plataforma — porta, chave, agenda, dinheiro registrado, cuidado, encomenda, reserva, emergência — **sem** cruzar as fronteiras que o anexo 01 fixou: condomínio nunca empregador/coempregador, plataforma nunca agência/folha/PILA/juiz disciplinar, sem score nem lista negra pública, privacidade do trabalhador (dado laboral classe B só empregador + trabalhador + grant classe R).

**62 ideias** em 10 clusters = **36 entra · 18 expansão · 8 recusado**. Das 36 que entram, 17 já estão desenhadas nos anexos 02/03 (marcadas †) e 19 são delta novo deste brainstorm. Esforço: **P** ≤0,5 sem-equipe · **M** 1–2 · **G** 3–5 · **XG** >5 ou depende de parceiro/gate. Risco: **baixo/médio/alto** com o tipo nomeado (legal, privacidade, coemprego, segurança, saúde, financeiro).

Regra de leitura de cada linha: se a ideia der a uma parte poder que a matriz do §1 não dá (consejo vendo nome, portería julgando PILA, plataforma fixando diária ou retendo salário), ela está recusada ou redesenhada até caber.

## 1. Matriz de partes (9) — quem ganha, quem decide, quem nunca vê

| Parte | Interesses | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|
| **Residente empregador** | Casa cuidada, custo previsível, não virar passivo laboral | Tudo da sua unidade (classe A+B) | Contratar, agenda, tarefas, encerrar | Salário/diária, aportes, compras | Registro, cobrança indevida |
| **Trabalhador(a)** | Dignidade, receber, não ser exposto nem vigiado | O próprio vínculo, agenda, pagamentos, o que há sobre si | Aceitar/recusar, consentir escopos, ack | Nada ao condomínio/plataforma | Dado, pagamento, acesso negado, nota |
| **Agência / empresa** (SPE colocação ou empresa empregadora) | Colocar/prestar com margem, escala previsível | Seus contratos e sua equipe nomeada | Pré-seleção (agência) / escala e substituição (empresa) | Sua operação; folha se é empregadora | Exclusão do diretório, glosa |
| **Portería / vigilância** | Saber quem entra, para onde, até quando — em segundos | Classe A da passagem (nome, unidade, janela, últimos 3 dígitos, chave) | Negar só por regra objetiva (sem autorização/vencida) | Nada | Ordem discriminatória ou contrária à credencial |
| **Administração** (admin_ph + administradora) | Porta regulada sem virar RH das unidades | Classe A + agregado classe C (k≥5) | Política de passe geral, exceções operacionais | Nada do vínculo da unidade | Instrução ilegal do consejo |
| **Consejo / asamblea** | Regras claras, custo comum controlado | Só agregado classe C, sem lista nominal | Política de acesso no reglamento | Nada | Via asamblea |
| **Plataforma GestiaPH** | Produto útil sem assumir risco trabalhista do cliente | Metadado e agregado anonimizado; classe B nunca | Desenho e limites do produto | Sua infra | Exigência de feature ilegal |
| **Hóspede Airbnb** | Estadia limpa e segura, privacidade | Só a sua estadia | Pedir serviço via anfitrião | Estadia (e extra se pactuado com anfitrião) | Via anfitrião/plataforma de reserva |
| **Criança / idoso cuidado** | Cuidado contínuo e seguro | Nada do sistema | Conforme capacidade/apoio | Nada (ou é o empregador, se adulto capaz contrata o próprio cuidador) | Via responsável/autoridade |

Vizinhos e autoridades seguem a matriz do anexo 01 §1 (vizinho vê nada identificável; autoridade vê só o requerido pelo canal legal). **Fronteiras duras (valem para as 62 ideias):** 0 sanções automáticas · 0 documento retido · 0 score/lista negra · acesso nunca condicionado a comprovação de PILA · saída do trabalhador sempre permitida · trabalhador sem smartphone/email continua entrando (QR/PIN/tag offline) · notificação só com opt-in por finalidade (M74/Baileys D6, fallback push/email, `SALIR` revoga) · nenhum template carrega documento completo nem PIN.

## 2. Mapa de integração (o que o M72 consome e o que ele habilita)

| Módulo/vizinho | M72 consome | M72 habilita |
|---|---|---|
| M79 ocupação / F2 | Identidade `trabajador_unidad`, autorizante, vigência | Pessoa identificada sem virar ocupante nem entrar no censo (interna: pernoite declarado) |
| Airbnb check-in/out | Evento de check-out, janela entre estadias, rotação de PIN | Limpeza acionada pelo fato, não por mensagem solta (§3B) |
| Chaves 04d | `key_loan`, custódia portería, devolução registrada | Chave por turno, encerramento que vence custódia (§3C) |
| M3 portería / check-points | Credencial QR/PIN/NFC offline, `access_event` | Passagem com qualidade real (trabalhadora ≠ visitante eterna) |
| Marketplace classe R | Vitrine, reputação com contraditório (autônomo/empresa) | Contratação que já nasce com acesso pronto (§3A) |
| M74 notificações | Templates es-CO, opt-in, Baileys D6 | Lembrete bilateral sem virar cobrança (Ley 2300 fora daqui) |
| Wompi / trilhos de pagamento | Link/registro de transferência | Comprovante + ack sem custódia do salário (§3D) |
| PQRS / M25 convivencia | Caso com fato e defesa | Ocorrência contra a unidade responsável, nunca sanção ao trabalhador |
| Manutenção preventiva / check-points | Ativo com QR, ordem de serviço | Trabalhador reporta novidade da unidade (§3J) |
| Dashboards 7 contextos | Contexto residente/portería/consejo/plataforma | Cada parte vê só a sua fatia (§3J #60) |
| M52 workforce/pontuação | **Nada** — anti-modelo | Regime D confirmado: 0 pontos, 0 faltas, 0 ranking |

## 3. As 62 ideias

† = já desenhada nos anexos 02/03; aqui entra o delta de integração. Valor = parte que ganha primeiro.

### A · Marketplace e contratação (classe residente)

| # | Ideia (integração) | Valor → parte | Esforço | Risco | Veredito |
|---|---|---|---|---|---|
| 1 | **Contratar diarista pelo marketplace já com acesso pronto**: aceita a oferta → engagement M72 pré-preenchido (tipo, dias, janela) → credencial QR/PIN nasce na mesma transação, portería já sabe | Residente (zero recadastro), trabalhador (entra sem constrangimento) | G | Legal alto: vitrine que seleciona/fixa preço/paga vira intermediação (CST 35) sem autorização SPE | **Expansão** — handoff desenhado agora (anexo 03 §1.4), vitrine é Onda 3 e exige gate; ocasional continua classe R sem M72 |
| 2 | **Diretório de agências SPE e empresas verificadas** (autorização vigente exibida, tarifa só do empregador, 0 cobrança do trabalhador) | Residente, trabalhador | M | Legal médio: diretório não pode virar colocação disfarçada | **Expansão** — depois do marketplace; verificação é documental, sem selo de "recomendada" que vire endosso |
| 3 | **Empresa de aseo/cuidado com escala nomeada**: credencial por pessoa, nunca "a empresa entra"; troca de pessoa é substituição registrada, não recadastro total † | Empresa, portería, residente | M | Privacidade baixo | **Entra** — regime `empresa` já na spec; delta é a tela da empresa |
| 4 | **Substituição quando falta**: trabalhador avisa (ou não chega na janela) → residente recebe oferta de substituto da agência/empresa/marketplace com credencial de validade única; sem aceite, nada entra | Residente (casa não para), trabalhador (falta registrada sem punição automática) | M | Coemprego médio se a PH montar o pool (ver #62) | **Entra** — fluxo e credencial única já no anexo 02 §3.5; oferta vem de agência/empresa/marketplace, nunca da administração |
| 5 | **Faixa informativa de diária por zona** (agregado anonimizado k≥5, fonte e data), sem a plataforma fixar preço nem sugerir abaixo do SMLMV proporcional | Residente, trabalhador | M | Legal alto: preço fixado = indício de intermediação; faixa mal feita ancora informalidade | **Expansão** — só com gate e piso legal exibido junto; nunca ranking de "mais barata" |
| 6 | **Visita de reconhecimento/entrevista agendada** como visitante autorizado com janela, antes de qualquer vínculo | Residente, trabalhador | P | Baixo | **Entra** — reusa visitante autorizado; não cria vínculo nem histórico laboral |

### B · Airbnb, ocupação e entre estadias

| # | Ideia (integração) | Valor → parte | Esforço | Risco | Veredito |
|---|---|---|---|---|---|
| 7 | **Limpeza entre estadias acionada pelo check-out**: check-out registrado → tarefa de turnover com janela (antes do próximo check-in), credencial e chave da diarista ativam só nessa janela; atraso escala ao anfitrião | Anfitrião-residente, hóspede seguinte, diarista (agenda certa) | M | Segurança médio: janela errada = diarista com hóspede dentro | **Entra** — é o caso de uso que justifica M72×Airbnb; depende do evento de check-out da ocupação |
| 8 | **Checklist de turnover com fotos antes/depois** (só da unidade, só anfitrião+diarista, retenção curta) | Anfitrião, diarista (prova do serviço), hóspede (disputa) | M | Privacidade médio: foto pode capturar pertence do hóspede | **Entra** — foto de ambiente vazio pós-check-out, nunca durante a estadia; classe B, portería/consejo não veem |
| 9 | **Reposição de insumos da estadia**: inventário mínimo (lençol, café, papel), diarista marca falta → alerta de compra ao anfitrião | Anfitrião | M | Baixo | **Expansão** — valor real, mas é gestão de hospedagem, não do vínculo; entra com o módulo de anfitrião |
| 10 | **Hóspede pede diarista/niñera durante a estadia**, sempre via anfitrião que autoriza e responde; trabalhador entra com janela própria, hóspede não contrata direto pelo app | Hóspede, anfitrião | G | Legal/segurança alto: quem emprega? quem responde pela criança? | **Expansão** — só com desenho de responsabilidade e gate; niñera para hóspede é o subcaso mais sensível |
| 11 | **Bloqueio de agenda por ocupação**: com hóspede dentro, credencial da diarista não valida como trabalhadora sem autorização dupla (anfitrião + registro); fora da janela entra, se autorizado, como visita — minuta registra a qualidade real † | Hóspede (privacidade), diarista (não é exposta), portería | P | Baixo | **Entra** — regra de janela do anexo 03 §2.4 aplicada à ocupação |

### C · Acesso, chaves, portería e check-points

| # | Ideia (integração) | Valor → parte | Esforço | Risco | Veredito |
|---|---|---|---|---|---|
| 12 | **Chave temporária por turno**: `key_loan` nasce com a janela, retirada/devolução registradas na portería, vencimento abre devolução esperada sem reter documento nem bagagem † | Residente, portería, trabalhador | M | Segurança médio (chave física fora) | **Entra** — custódia 04d derivada do vínculo; chave própria permanente é decisão do residente registrada, não padrão |
| 13 | **PIN de fechadura inteligente por turno/dia**, rotaciona sozinho no fim da janela e no encerramento | Residente, trabalhador (sem chave física) | G | Segurança médio: depende de hardware e de quem administra a fechadura | **Expansão** — fila de rotação já desenhada (03 §2.4); automação é integração IoT por marca |
| 14 | **Check-point QR/NFC em pontos de trabalho** (jardim, piscina privada, área de lavanderia) lido pelo app, como prova de passagem da tarefa | Residente, empresa | M | Privacidade alto se virar rastreio dentro da casa | **Expansão** — só fora da unidade ou em ativo compartilhado (padrão check-points), com consentimento; dentro da unidade, recusado por vigilância |
| 15 | **Fora de horário pede decisão em 1 toque**: portería solicita, residente aprova/recusa no app ou por citofonía registrada, trabalhador espera sem ser exposto † | Portería, residente, trabalhador | P | Baixo | **Entra** — já no anexo 02 §3.5; delta é o botão na tela da portería |
| 16 | **Acompanhante registrado** (filho, ajudante do dia) com credencial própria de validade única; menor acompanhando segue exceção com dono humano † | Trabalhador, portería | P | Segurança médio | **Entra** — anexo 02 §3.5/X; acompanhante nunca entra "na credencial" de outro |
| 17 | **Encerramento que revoga tudo numa transação**: credencial, chave, PIN, agenda e notificações param; checklist de encerramento e aviso ao trabalhador com como contestar † | Residente, trabalhador, portería | M | Baixo (risco é não fazer) | **Entra** — coração da spec 03 §2.4; ex-empregado com chave/PIN é o risco clássico |

### D · Dinheiro: diária, compras e reembolsos

| # | Ideia (integração) | Valor → parte | Esforço | Risco | Veredito |
|---|---|---|---|---|---|
| 18 | **Pagamento da diária registrado com comprovante e ack do trabalhador** (período, conceito, valor, método, comprovante no cofre; sem ack fica `sin_confirmar` visível aos dois) † | Trabalhador (prova), residente (prova) | M | Baixo se a plataforma não move o dinheiro | **Entra** — já na spec 03 §2.5; protege os dois lados sem virar folha |
| 19 | **Trilho de pagamento no app** (Wompi/PSE/Nequi) residente → trabalhador, sem custódia nem comissão da plataforma sobre salário | Residente, trabalhador | G | Legal/financeiro alto: mover salário aproxima de folha/intermediação; tarifa e chargeback sobre diária | **Expansão** — só com gate jurídico e desenho sem custódia; até lá, registro + comprovante (#18) |
| 20 | **Escrow: plataforma retém a diária e libera após checklist aprovado** | — | G | Legal alto: reter salário é exatamente o que a fronteira proíbe; checklist vira juiz do pagamento | **Recusado** — salário não é garantia de tarefa; disputa é entre as partes, com o registro como evidência |
| 21 | **Compras e reembolsos da unidade**: lista do residente, orçamento aprovado, foto do recibo, reembolso registrado com ack — separado do salário, nunca descontado dele | Residente, trabalhador (não tira do bolso) | M | Financeiro médio: mistura com salário gera desconto ilegal | **Entra** — conceitos separados no registro (#18); desconto de compra em salário é proibido no desenho |
| 22 | **Mesada digital limitada para compras** (cartão/conta com teto por categoria, extrato ao residente) | Residente, trabalhador | XG | Financeiro/legal alto: produto financeiro regulado, responsabilidade por uso | **Expansão** — só via parceiro financeiro; plataforma não emite meio de pagamento |
| 23 | **Adiantamento/préstamo ao trabalhador pela plataforma** (crédito contra diárias futuras) | — | XG | Legal alto: crédito + vínculo = endividamento do trabalhador e indício de empregador | **Recusado** como produto da plataforma; adiantamento entre as partes pode ser *registrado* (#18, conceito próprio), nunca financiado nem cobrado pela plataforma |
| 24 | **Rateio do custo entre co-responsáveis** (irmãos que pagam cuidador do pai, coarrendatários): quem pagou quanto, sem a plataforma cobrar ninguém | Família/residente | M | Baixo | **Expansão** — registro compartilhado classe B com consentimento; cobrança entre familiares fica fora |


### E · Formalização, PILA e seguro (lembrar e exportar — nunca executar)

| # | Ideia (integração) | Valor → parte | Esforço | Risco | Veredito |
|---|---|---|---|---|---|
| 25 | **Lembretes de formalização com fonte oficial**: afiliação, PILA, prima (Ley 1788), cesantías, vacaciones, dotação, contrato escrito (Ley 2466/2025, Decreto 0993/2026) — calendário genérico ao empregador, nunca cálculo vendido como válido † | Residente (não vira passivo), trabalhador (direitos) | M | Legal médio: lembrete com efeito exige gate | **Entra** — informativo com fonte; acesso do trabalhador nunca depende de comprovação |
| 26 | **Export de novidades para contador/operador PILA externo** com grant escopado e prazo (profissional classe R sem GUC de copropiedad) † | Residente, contador, trabalhador | M | Privacidade médio (classe B sai com grant) | **Entra** — ADR-007: folha/PILA externa; export primeiro, integração depois |
| 27 | **Plataforma calcula e paga PILA/folha/nómina electrónica** do residente | — | XG | Legal alto: vira folha e corresponsável; fora do ADR-007 | **Recusado** — quem liquida é o profissional do residente (#26); plataforma registra evidência |
| 28 | **Acidente de trabalho doméstico: registro do fato + orientação** (avisar residente/portería, checklist de EPP, evidência no cofre, sem juízo nem diagnóstico) † | Trabalhador, residente | P | Saúde/legal médio | **Entra** — novidade `accidente` da spec; SG-SST da unidade é do empregador, plataforma orienta com fonte |
| 29 | **Seguro/ARL via parceiro na vitrine** (residente contrata direto com seguradora/ARL, plataforma só apresenta) | Trabalhador (cobertura), residente | G | Legal médio: vender seguro é atividade regulada | **Expansão** — vitrine com parceiro licenciado e gate; nunca embutido no SaaS nem condição de acesso |
| 30 | **Alerta privado de incoerência de regime** (ex.: `independiente` com agenda fixa 6 dias/semana há 12 meses → aviso só ao empregador, com fonte) † | Residente, trabalhador | P | Legal baixo se privado; alto se vazar | **Entra** — primacía de la realidad sinalizada a quem decide; administração/consejo nunca veem |

### F · Agenda da casa, tarefas e checklist do dia

| # | Ideia (integração) | Valor → parte | Esforço | Risco | Veredito |
|---|---|---|---|---|---|
| 31 | **Agenda da casa** (quem vem, quando, para quê — só dentro da unidade; diarista em 5 casas tem 5 agendas que não se somam em tela nenhuma) † | Residente, trabalhador | M | Privacidade médio: rotina vazada é risco de segurança da trabalhadora | **Entra** — isolamento por vínculo é invariante, não preferência |
| 32 | **Tarefas e checklist do dia** definidos pelo residente, marcados pelo trabalhador, sem ponto, sem ranking, sem desconto por item não feito | Residente, trabalhador (expectativa clara) | M | Coemprego baixo se virar avaliação disciplinar da PH — não vira: é memória privada classe B | **Entra** — checklist é acordo entre as partes; portería/administração não veem |
| 33 | **Modelos de checklist por tipo** es-CO (aseo profundo, niñera, cuidador, cozinheira, turnover Airbnb) editáveis | Residente | P | Baixo | **Entra** — conteúdo, não código; modelo nunca impõe tarefa fora do pactuado |
| 34 | **Preferências e memória da casa** (produtos, alergias, onde fica cada coisa, como a criança dorme) compartilhadas só com quem trabalha na unidade | Trabalhador (não adivinha), residente | P | Privacidade médio: dado de saúde de criança/idoso | **Entra** — texto do residente, classe B, revogável no encerramento; sem campo estruturado de diagnóstico |
| 35 | **Lembrete de véspera bilateral** (amanhã 8h, janela, chave na portería) via M74 opt-in, com `SALIR` e fallback | Trabalhador, residente | P | Baixo (D6: número da administradora, ritmo conservador) | **Entra** — template novo sobre a base dos 11 do anexo 02; sem opt-in, tudo vai pelo residente |
| 36 | **Troca de dia/reagendamento bilateral registrado** (um propõe, outro aceita; agenda e credencial acompanham) | Trabalhador, residente | M | Baixo | **Entra** — evita o "vem amanhã" por WhatsApp solto sem janela na portería |
| 37 | **Alerta de jornada** (presenças somadas perto de 42 h/semana, descanso semanal, hora extra como novidade) só ao empregador | Trabalhador, residente | M | Legal médio: presença na portería ≠ jornada atestada | **Expansão** — com linguagem de estimativa e gate; portería nunca atesta jornada (03 §2.5) |

### G · Cuidado: criança, idoso, zonas comuns e emergência

| # | Ideia (integração) | Valor → parte | Esforço | Risco | Veredito |
|---|---|---|---|---|---|
| 38 | **Autorização de saída com criança/idoso** (quem sai, com quem, destino declarado, retorno esperado; portería confere a autorização, não julga a família) | Criança/idoso, residente, portería | M | Segurança alto se falhar; desenho é a mitigação | **Entra** — saída com menor exige autorização expressa de quem tem a guarda (anexo 01, tipo 4) |
| 39 | **Acesso a zonas comuns acompanhando criança/idoso** (parque, piscina, salão) vinculado à unidade e à janela, com regra de uso do conjunto | Criança/idoso, trabalhador | M | Segurança médio (piscina) | **Entra** — zona acessível já é campo da agenda; acompanhante não é morador nem visitante social |
| 40 | **Emergência e contato**: botão/contato rápido trabalhador → residente + portería; contacto de emergencia do trabalhador visível à portería só na emergência, com acesso registrado † | Trabalhador, criança/idoso, residente | M | Privacidade médio (dado de emergência) | **Entra** — campos C-03 do anexo 02; emergência não vira prontuário nem canal de vigilância |
| 41 | **Lembrete de medicação como apoio** (residente cadastra horário, cuidador marca "lembrado"; nunca ato clínico nem dose decidida pelo app) | Idoso, família | M | Saúde alto: fronteira com ato de saúde regulado | **Expansão** — só com gate de saúde e linguagem de apoio; auxiliar de enfermería segue regra própria (ReTHUS) |
| 42 | **Diário de cuidado compartilhado com a família** (refeição, sono, passeio, novidade) escrito pelo cuidador, lido por quem o residente autorizar | Família, criança/idoso | M | Privacidade alto: dado de menor/idoso | **Expansão** — consentimento e retenção próprios; nunca visível a administração/consejo, nunca foto obrigatória |

### H · Operação da PH: encomendas, visitantes, veículos, mascotas, reservas, PQRS

| # | Ideia (integração) | Valor → parte | Esforço | Risco | Veredito |
|---|---|---|---|---|---|
| 43 | **Autorização para receber encomendas/paquetería** por janela (portería entrega ao trabalhador autorizado da unidade, registro de quem recebeu) | Residente, portería | P | Segurança médio: encomenda de valor | **Entra** — escopo e janela explícitos; residente pode limitar por tipo/valor declarado |
| 44 | **Receber visitante ou técnico na ausência do residente** com autorização escopada (quem, quando, até onde) e aviso de entrada/saída | Residente, trabalhador | M | Segurança médio | **Entra** — trabalhador não vira anfitrião genérico: cada visita tem autorizante e janela |
| 45 | **Veículo**: placa do trabalhador/motorista, parqueadero de visitante por janela; saída com carro da família registrada com autorização | Residente, portería, motorista | M | Segurança médio (veículo e criança a bordo) | **Entra** — campo de veículo já na camada completa (anexo 02); multa é do condutor/empregador, não da PH |
| 46 | **Mascotas**: paseador/cuidador com saída e retorno do animal registrados, zona de mascotas, incidente (fuga/mordida) como fato contestável | Residente, vizinhos, trabalhador | M | Baixo/médio | **Entra** — tipo 17 do catálogo; animal em zona comum segue regra do conjunto, sem score do paseador |
| 47 | **Reserva de zona comum em nome da unidade** para aula/cuidado (personal, professor, terapeuta, piscina com niñera) debitando a cota da unidade | Residente, trabalhador autônomo | M | Baixo | **Expansão** — depende do módulo de reservas expor reserva por vínculo; trabalhador não ganha cota própria |
| 48 | **PQRS de fato concreto** envolvendo trabalhador (ruído, dano em área comum) vira caso contra a unidade responsável, com defesa e contestação dos dois lados; portería registra e não sanciona † | Vizinhos, residente, trabalhador | P | Legal baixo se o desenho segurar | **Entra** — M25 convivencia; ocorrência é fato de acesso/convivência, nunca débito de ponto |

### I · Documentos, avaliação privada, recomendação e reputação

| # | Ideia (integração) | Valor → parte | Esforço | Risco | Veredito |
|---|---|---|---|---|---|
| 49 | **Avaliação privada do residente** (nota e anotação para si, memória da casa) — nunca score da plataforma, nunca visível a outra unidade que a mesma diarista atende † | Residente | P | Privacidade alto se vazar entre casas | **Entra** — classe B com policy estreita; feedback privado ≠ referência entre empregadores (01 §2.3) |
| 50 | **Histórico para carta de recomendação do trabalhador**: tempo, tipo de serviço e tarefas geram rascunho que o trabalhador revisa, aprova e leva (PDF/link dele) | Trabalhador (ativo dele), residente | M | Baixo se o trabalhador aprova o texto | **Entra** — recomendação é do trabalhador, não da plataforma; sem nota numérica embutida |
| 51 | **Reputação portável no marketplace** com consentimento granular do trabalhador, avaliação de quem contratou e contraditório, visível só na vitrine classe R | Trabalhador autônomo/empresa, residente | G | Privacidade/discriminação alto | **Expansão** — regime C do M52; nunca alimentada por portería/consejo/vizinho, nunca exportável entre condomínios |
| 52 | **Score público, ranking ou lista negra** de trabalhadores entre casas/condomínios | — | M | Legal/privacidade alto: vigilância de empregada doméstica e risco de coemprego | **Recusado** — regime D já decidido; reabrir só com decisão do Julio + gate (anexo 03 W11) |
| 53 | **Cofre de documentos do trabalhador** (contrato, evidências de afiliação, comprovantes) que ele acessa, exporta e leva ao trocar de casa; documento exibido na portería nunca é retido † | Trabalhador, residente | M | Privacidade médio (cofre cifrado, OCR) | **Entra** — dado classe B, consentimento em 4 escopos (anexo 02 §1.5); foto do documento nunca aparece para a portería |
| 54 | **Verificação de antecedentes vendida pela plataforma** (screening de candidata a diarista/niñera) | — | G | Legal/discriminação alto: plataforma vira filtro de contratação | **Recusado** como produto; residente pede referência direto e fora do sistema, e o desenho não cria canal de reputação oculta |

### J · IoT, citofonía, IA/agente, dashboards e manutenção

| # | Ideia (integração) | Valor → parte | Esforço | Risco | Veredito |
|---|---|---|---|---|---|
| 55 | **Citofonía integrada**: residente autoriza entrada pelo citófono/app com registro; trabalhador interno pode atender citófono da unidade na janela, sem ramal próprio permanente | Residente, portería, trabalhador | M | Segurança médio: autorização telefônica é o elo fraco clássico | **Entra** — `autorizacion_telefonica` registrada com hora e confirmação posterior no app (anexo 02) |
| 56 | **IoT da unidade em modo trabalho** (luzes/AC/alarme com cena "limpeza", fechadura #13) acionada pela janela, sem câmera sobre o trabalhador | Residente, trabalhador | G | Privacidade/segurança médio | **Expansão** — por integração de marca; cena é da casa, não monitoramento da pessoa |
| 57 | **Vigilância contínua do trabalhador** (GPS, câmera interna, escuta, print de tela, tempo em cada cômodo) | — | M | Privacidade alto: intimidade do lar e do trabalhador; destrói confiança e o produto | **Recusado** — presença é entrada/saída na portería e checklist acordado (#32), nada além |
| 58 | **IA/agente assistente do residente e do trabalhador**: monta agenda, lembra vencimento, prepara checklist, rascunha carta (#50) e dossiê de encerramento; faixas A/B de autonomia, nunca sanciona, paga, demite ou calcula liquidação como ato | Residente, trabalhador | M | Legal médio se a IA decidir | **Entra** — autonomia já desenhada (03 §2.9): agente prepara, humano decide o irreversível |
| 59 | **IA que entrevista, seleciona ou classifica candidatas** a diarista/niñera | — | G | Legal/discriminação alto: intermediação + viés sobre trabalhadora doméstica | **Recusado** — seleção é do empregador/agência autorizada; IA organiza agenda de quem já foi contratado (#58) |
| 60 | **Dashboards por contexto**: residente vê a casa (agenda, pagamentos, checklist); portería vê a passagem; administração/consejo veem agregado k≥5; plataforma vê anonimizado; trabalhador vê o próprio — 7 contextos, nenhuma tela nova de vigilância † | Todas as partes, cada uma na sua fatia | M | Privacidade baixo se classe B segurar | **Entra** — cada linha da matriz §1 vira permissão/tela/teste; consejo sem lista nominal é teste, não promessa |
| 61 | **Trabalhador reporta novidade da unidade** (vazamento, eletrodoméstico, ativo com QR de check-point) → ordem para o residente decidir (manutenção preventiva/marketplace), sem a PH assumir obra da unidade | Residente, trabalhador | M | Baixo | **Expansão** — reusa ativo/check-point; quem paga e contrata é o residente |
| 62 | **Pool de diaristas substitutas empregadas pelo condomínio** para atender residentes | — | XG | Coemprego alto: PH vira empregadora de quem trabalha nas unidades | **Recusado** — substituição vem de agência/empresa/marketplace (#4); condomínio nunca empregador é a fronteira nº 1 |

## 4. Sequência recomendada (sem prometer slot)

1. **Corte vendável (já estimado em 5,0 sem-equipe no relatório-mestre):** cadastro + agenda/janela + credencial QR/PIN + portería mínima + encerramento que revoga. Deste brainstorm, entram junto por custo P: #6, #11, #15, #16, #43, #48, #49 e os lembretes #25/#35 sobre M74.
2. **Delta de integração Onda 2 (B2.7):** #3, #4, #7, #8, #12, #18, #21, #26, #28, #30–#34, #36, #38–#40, #44–#46, #50, #53, #55, #58, #60 — é onde o M72 deixa de ser cadastro e vira operação da casa.
3. **Expansões com gate ou dependência:** marketplace #1/#2/#5/#51 (Onda 3), trilho de pagamento #19, IoT #13/#56, saúde #41/#42, hospedagem #9/#10, parceiros #22/#29. Nenhuma trava o corte vendável.
4. **Recusadas (8):** #20 escrow de salário, #23 crédito da plataforma, #27 folha/PILA própria, #52 score/lista negra, #54 screening vendido, #57 vigilância contínua, #59 IA que seleciona, #62 pool empregador da PH. Reabrir qualquer uma exige decisão do Julio + gate jurídico nomeado.

## 5. Invariantes que este brainstorm não quebra (testáveis)

1. Credencial só valida com F2 ativo + engagement ativo + dentro da janela; encerramento revoga credencial, chave, PIN e agenda na mesma transação lógica.
2. Classe B (salário, contrato, avaliação, checklist, fotos, diário) sem policy de leitura para administração, consejo, portería, vizinho e plataforma — 0 linhas, nem sessão de suporte abre.
3. Mesma pessoa em N unidades = N vínculos isolados; nenhuma tela soma agenda, pagamento ou avaliação entre casas.
4. Plataforma não move, não retém e não cobra comissão sobre salário/diária; registro de pagamento sem ack fica visível aos dois.
5. Nenhuma ideia cria ponto, ranking, falta disciplinar ou sanção automática sobre trabalhador da unidade (regime D).
6. Acesso nunca é condicionado a comprovação de PILA/afiliação; informalidade gera aviso privado ao empregador, nunca bloqueio do trabalhador presente.
7. Notificação só com opt-in por finalidade (M74/Baileys D6); sem smartphone/email, QR/PIN/tag offline continua funcionando e a saída é sempre permitida.
8. Agente/IA só em faixas A/B (lembrar, preparar, revogar no encerramento registrado); encerrar vínculo, sancionar, pagar e selecionar são atos humanos.

## 6. Decisões do Julio (nenhuma trava o corte vendável)

1. Antecipar o delta Airbnb (#7/#8) junto do corte vendável se o piloto tiver muita estadia curta — recomendação: sim, é o diferencial visível.
2. Trilho de pagamento #19 entra no gate jurídico como pergunta explícita (sem custódia, sem comissão) ou fica só registro #18 — recomendação: perguntar no gate, não construir antes.
3. Reputação portável #51 só no marketplace classe R com consentimento do trabalhador — recomendação: manter expansão Onda 3.
4. As 4 decisões já abertas no relatório-mestre (par M79+M72, antecipar corte, política de passe, pagamento com ack no corte) continuam valendo e não são reabertas aqui.

## Números crus

- **62 ideias** = **36 entra · 18 expansão · 8 recusado** · 10 clusters (A–J)
- Das que entram: **17 já desenhadas** nos anexos 02/03 (†) + **19 delta novo** deste brainstorm
- Matriz: **9 partes** (§1) · fronteiras duras: **8** · invariantes testáveis: **8** (§5)
- Cobertura do pedido: marketplace com acesso pronto #1 · limpeza pós-check-out #7 · chave por turno #12 · diária com comprovante #18/#19 · lembretes PILA/prima/afiliação #25 · substituição #4 · avaliação privada #49 · seguro/acidente #28/#29 · compras/reembolsos #21 · agenda da casa #31 · tarefas/checklist #32 · encomendas #43 · zonas comuns com criança/idoso #39 · emergência #40 · carta de recomendação #50 · IoT #13/#56 · citofonía #55 · reservas #47 · visitantes #44 · mascotas #46 · veículos #45 · documentos #53 · IA/agente #58

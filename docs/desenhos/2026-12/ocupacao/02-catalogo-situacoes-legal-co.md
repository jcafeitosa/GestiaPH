# GestiaPH — Ocupação e vínculos: catálogo de situações e base legal (Colômbia)

> **Frente:** Ocupação e vínculos · **Time:** Jurídico/Campo (Security/FDE/Integrations-API C) · **Data:** 2026-12-12
> **Produto:** Colômbia, copy es-CO. **Documento de desenho:** pt-BR, com termos jurídicos e copy em es-CO.
> **Natureza:** especificação pronta para desenvolvimento, não parecer jurídico. Normas, POT municipal, regulamento de cada copropiedad e contrato concreto prevalecem; casos litigiosos exigem advogado colombiano. Onde a lei não resolve, este catálogo marca **lacuna de desenho** e propõe regra de produto — nunca sanção automática.

## 0. Resumo executivo (números crus)

- **40 situações catalogadas** (S01–S40) em **dois ramos** (correção de Julio, 2026-12-12): **Proprietários 13 + Inquilinos 13 + fora dos dois ramos 14** (nomeado e justificado: vínculo trabalhista, presença sem tenência, estado/evento/processo, condição transversal). Cobre os 24 mínimos pedidos + 16 situações reais adicionais (uso/habitação, cessão, coarrendatário/fiador, co-living/quarto, divórcio/medida de proteção, promessa/leasing, tempo compartilhado, parqueadero/depósito, embargo, insolvência, capacidade/apoio, contratos sucessivos de 29 dias, moradia do porteiro, entre outras).
- **3 perguntas que o sistema deve responder separadamente** para cada unidade, a qualquer data: (1) *quem é titular do domínio?* (2) *quem tem título para ocupar?* (3) *quem está fisicamente presente?* Confundir as três é a causa-raiz de quase todo erro (cobrar de quem saiu, dar voto a quem não é dono, barrar dono em mora, expor dado de hóspede a vizinho).
- **1 regra de ouro de expensas:** a obrigação nasce do domínio e **não depende de ocupação** (Ley 675, art. 29); para expensas ordinárias há **solidariedade proprietário × tenedor a qualquer título** — a copropiedad pode cobrar de qualquer um, e o acerto interno é do contrato entre eles.
- **1 linha divisória temporal:** **< 30 dias = vivienda turística/hospedaje** (turismo, RNT); **≥ 30 dias = arrendamiento de vivienda urbana** (Ley 820), salvo fraude por contratos sucessivos. A plataforma (Airbnb/Booking/direta) não muda a natureza; o prazo e a destinação mudam.
- **1 maioria qualificada crítica:** reformar o regulamento (incl. autorizar/proibir destinação turística) exige **70% dos coeficientes** (Ley 675, art. 46) + escritura pública registrada para oponibilidade. Decisão de assembleia com 51% ou circular do administrador **não** cria proibição válida de locação curta — nem autorização válida.
- **0 sanções automáticas:** multa, restrição de acesso, corte de serviço, exposição em lista e “despejo” pelo app são proibidos como automação. Toda consequência exige devido processo (Ley 675, arts. 59–62; C-318/2002) e, para retirar ocupante, ordem de autoridade competente.

## 1. Princípios permanentes aplicados

1. **Matriz de todas as partes do ecossistema** (§2): nenhuma parte é externa ao desenho — proprietário, ocupante, co-residente, hóspede, visitante, vizinho, portería/vigilância, administrador, consejo, assembleia, administradora, plataforma GestiaPH, fornecedores, seguradora, autoridades (polícia/inspeção, juiz, SIC, MinCIT/câmaras, Migración Colombia, DIAN/Fontur, município/POT).
2. **Nada fica só nomeado:** cada situação traz base legal, quem autoriza, evidência, vigência, direitos/deveres, dinheiro (expensas/danos/multas), acesso, voto, visibilidade de dados, riscos e lacuna → regra de produto testável (§5 e §7).
3. **Evidência proporcional:** o sistema registra *nível de evidência* (declarado → documentado → verificado em fonte oficial), nunca trata declaração como fato registral. Folio de matrícula, escritura e RNT são verificáveis; “é meu primo” não é.
4. **Temporalidade total:** todo vínculo tem início, fim previsto, fim real, prorrogação e estado (vigente, vencendo, vencido tolerado, em disputa, encerrado). Acesso e cobrança derivam da vigência, não de cadastro eterno.
5. **Privacidade por desenho (Ley 1581 de 2012):** finalidade, autorização, minimização, retenção limitada, acesso por papel. Biometria nunca é única via de entrada; documento físico nunca é retido na portería.
6. **Copy es-CO, sem promessa jurídica:** o app diz “Registre el vínculo de ocupación”, nunca “Su arrendamiento es legal”. Validação documental ≠ validação de legalidade.

## 2. Matriz do ecossistema (transversal a todas as situações)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Copropietário (titular) | uso, renda, valor do ativo | usar/gozar/dispor dentro da destinação; voto por coeficiente; petição | expensas (mesmo vazio), regulamento, responder por seus ocupantes | tudo da sua unidade; atas/orçamento | voto; autoriza ocupante (se título permite) | expensas ordinárias e extraordinárias; danos de seus ocupantes em regresso | multa, cobrança, decisão de assembleia (impugnação) |
| Ocupante com título (arrendatário, comodatário, usufrutuário…) | moradia estável, privacidade | uso conforme título; ser ouvido/peticionar (C-318/2002); devido processo | contrato, regulamento, convivência, cuidar da unidade | sua unidade, zonas comuns, suas cobranças | reservas/visitas dentro do título | o que o contrato lhe atribui; solidário nas ordinárias perante a copropiedad | multa/cobrança que lhe imputem; despejo só por juiz |
| Co-residente / familiar / empregado residente | morar/trabalhar com segurança | acesso, não discriminação, dados protegidos | convivência; vínculo derivado do titular do título | o que o responsável compartilhar | pouco ou nada | nada direto (salvo acordo) | exclusão arbitrária de acesso |
| Hóspede turístico / de residente | estadia curta, acesso ágil | hospedaje contratado; dados; segurança | regulamento, check-out, danos que causar | instruções da estadia | nada estrutural | tarifa ao anfitrião; danos | cobrança indevida, retenção de documento |
| Visitante / prestador domiciliar | entrar e sair | acesso autorizado, dados mínimos | identificar-se, respeitar áreas/horários | só seu destino | nada | nada | barreira discriminatória |
| Vizinhos / demais copropietários | convivência, segurança, expensas justas | petição, ser ouvidos, zonas comuns | não vigiar/expor terceiros; regulamento | atas, orçamento, **não** dados de ocupantes alheios | assembleia | suas expensas | uso irregular via administração/autoridade, não autotutela |
| Portería / vigilância | operar sem conflito | instruções claras, respaldo | verificar autorização vigente, registrar mínimo, não reter documento, não decidir mérito jurídico | lista de autorizados vigentes da unidade, foto se autorizada | admitir/negar conforme regra vigente (não conforme simpatia) | nada | ordem ilegal (ex.: barrar dono em mora) |
| Administrador da copropiedad | arrecadar, cumprir lei/regulamento | cobrar, sancionar com devido processo, reportar irregularidade turística | representar pessoa jurídica, contas, dados (responsável), não extrapolar | cadastro de vínculos/evidências da copropiedad | operacional; não reforma regulamento sozinho | nada pessoal (salvo responsabilidade) | decisões da assembleia/consejo |
| Consejo de administración | fiscalizar, convivencia | acompanhar, decidir no que regulamento lhe dá (ex.: sanções se previsto) | devido processo, sigilo | relatórios agregados e casos necessários | sanções/recursos se regulamento prevê | nada | — |
| Assembleia de proprietários | destinação, orçamento, obras | reformar regulamento (70%), aprovar orçamento/extraordinárias | respeitar lei imperativa, proporcionalidade | atas, coeficientes | destinação, regulamento, orçamento | via expensas | impugnação judicial de atas |
| Administradora (empresa) / inmobiliaria | operar carteira, comissão | mandato contratado | mandato, dados como encarregada/responsável conforme contrato | carteira autorizada | dentro do mandato | conforme contrato | — |
| Plataforma GestiaPH | adoção, confiança, receita | termos de uso, suspender conta por abuso comprovado | segurança, RLS/tenant, auditoria, não decidir mérito jurídico, não vazar entre copropiedades | metadados operacionais mínimos | regras de produto, não de direito | infraestrutura | — |
| Autoridades | ordem pública, turismo formal, tributo, migração | fiscalizar/sancionar na sua competência | devido processo | o que a lei manda reportar (RNT, TRA, SIRE) | sanção, restituição, fechamento | nada | — |
| Seguradora / fiadora | risco precificado | exigir condições da apólice | cobrir sinistro contratado | risco declarado | aceitar/recusar cobertura | indenização | fraude/omissão |

**Leitura da matriz:** quem *vê* não é quem *decide*; quem *paga* perante a copropiedad pode não ser quem *suporta* no acerto interno; quem *contesta* precisa de canal no app com prazo e prova — sem isso, o conflito vai para a portería, que é a parte com menos poder jurídico e mais exposição física.

## 3. Marco legal transversal (o que vale para quase tudo)

### 3.1 Ley 675 de 2001 — propriedade horizontal
- Regime nasce com escritura pública + regulamento registrados; cria pessoa jurídica sem fins lucrativos (arts. 4, 32–33). Regulamento fixa destinação das unidades (art. 5, num. 7); cláusula contra norma imperativa tem-se por não escrita (art. 5, par. 1); regulamento **não pode proibir enajenar/gravar nem limitar/proibir cessão a qualquer título** (art. 5, par. 4) — mas pode regular destinação e convivência com proporcionalidade (C-318/2002).
- Proprietário usa a unidade conforme natureza/destinação e regulamento (art. 18); responde por atos de ocupantes/visitantes no âmbito da convivência conforme regulamento e lei, sem que isso apague a responsabilidade direta do autor do dano.
- **Expensas:** proprietário contribui conforme coeficiente/módulos (arts. 25–29), **mesmo sem ocupar ou sem usar serviço comum** (art. 29, par. 2). Se unidade é de vários, cada um responde pelo todo perante a copropiedad e repete contra os demais. **Solidariedade proprietário × tenedor** nas expensas ordinárias; **solidariedade vendedor × comprador** pelas expensas não pagas na transferência (art. 29) — daí o *paz y salvo*. Mora: juros de 1,5× o bancário corrente, salvo assembleia fixar menor (art. 30). Cobrança executiva com título do administrador (art. 48, na prática).
- **Assembleia:** integrada por proprietários ou representantes/delegados; voto = coeficiente; decisões obrigam ausentes/dissidentes e, no pertinente, usuários/ocupantes (art. 37). Morador não proprietário tem petição e direito de ser ouvido quando afetado (C-318/2002), **não** voto por ser morador.
- **Maiorias:** regra geral e quóruns nos arts. 45–46; **70% dos coeficientes** para, entre outros, reformar regulamento e mudar destinação de bens privados/comuns (art. 46). Expensas não necessárias também exigem maioria qualificada.
- **Sanções:** só as previstas em lei/regulamento, proporcionais, com devido processo, direito de defesa e recurso (arts. 59–62). Multa por obrigação não pecuniária: teto de 2 quotas mensais por vez e 10 no acumulado (art. 59, conforme texto vigente). Restrição de uso de zonas comuns não essenciais pode existir se prevista; **impedir entrada à unidade, cortar serviços essenciais ou reter bens como pressão não é sanção válida**.
- Fundo de imprevistos ≥1% do orçamento (art. 35). Administrador representa a pessoa jurídica e executa cobrança/convivência dentro da lei/regulamento (arts. 50–51, em síntese).

### 3.2 Ley 820 de 2003 — arrendamiento de vivienda urbana
- Aplica-se a imóvel urbano destinado a moradia (arts. 1–2), contrato verbal ou escrito (art. 3; escrito é o que o produto deve exigir como evidência, sem afirmar que verbal é inválido). Partes, imóvel, preço, prazo e serviços devem constar quando escrito (art. 3).
- Obrigações do arrendador (entregar, manter gozo pacífico, não entrar sem autorização) e do arrendatário (pagar canon, cuidar, pagar serviços e **expensas comuns quando o contrato assim dispuser**, respeitar regulamento) — arts. 8–9. Não pagar expensas a seu cargo é causal de terminação (art. 22, num. 2).
- **Proibidos depósitos/cauções reais** em dinheiro para vivienda urbana (art. 16). Garantias pessoais/fiador e seguros são outra coisa; o app não deve sugerir depósito ilegal.
- **Subarriendo/cesión só com autorização expressa do arrendador** (art. 17); sem ela, arrendador pode terminar e exigir entrega ou contratar direto com usuário real. Subarrendar/ceder/mudar destinação sem autorização é causal de terminação (art. 22, num. 3).
- Canon, reajuste (IPC, tetos), prorrogação, terminação por vencimento com pré-aviso e indenizações: arts. 18–24. **Não se aplica** a hospedaje <30 dias nem a local comercial (Código de Comercio) nem a comodato gratuito.
- Matrícula de arrendador quando exerce atividade de arrendamento nos termos do art. 28 e normas municipais; inmobiliarias têm regime próprio. O produto registra, não fiscaliza como autoridade.

### 3.3 Turismo e locação curta (detalhe no §6)
Ley 300 de 1996 (geral de turismo), Ley 1101 de 2006, Ley 1558 de 2012 (art. 34: vivienda turística em PH exige regulamento que autorize), **Ley 2068 de 2020** (hospedaje <30 dias, TRA, plataformas, sanções) e **Decreto 1074 de 2015, modificado pelo Decreto 1836 de 2021** (RNT prévio/obrigatório/gratuito, renovação 1 jan–31 mar, declaração de autorização do regulamento, deveres de plataformas). POT/uso do solo municipal pode restringir além do regulamento.

### 3.4 Outros marcos
- **Código Civil:** domínio/comunidade, usufruto (arts. 823 ss.), uso/habitação (arts. 870 ss.), comodato (arts. 2200 ss.), arrendamento geral (arts. 1973 ss.), sucessão (Livro III), apoderado/mandato (arts. 2142 ss.), responsabilidade por danos (arts. 2341 ss.).
- **Código de Comercio:** arrendamento comercial e direito de renovação após 2 anos (arts. 518–524); fiducia mercantil (arts. 1226 ss.).
- **Código General del Proceso (Ley 1564 de 2012):** restituição de imóvel arrendado (art. 384) e de tenência por outro título (art. 385); entrega do tradente (art. 378); impugnação de atas (art. 382).
- **Ley 1801 de 2016 (convivência/polícia):** perturbação de posse/tenência, querella perante inspeção com caducidade de **4 meses** para bem privado (arts. 77–80); ruído/convivência. Medida policial é provisória, não decide domínio.
- **Ley 1581 de 2012 + Decreto 1074/2015 (dados):** autorização, finalidade, dados sensíveis/biometria, direitos do titular, responsável × encarregado, segurança. SIC fiscaliza.
- **Migração:** reporte de estrangeiros hospedados no **SIRE** (Resolução 1238 de 2018, Migración Colombia) por prestadores de hospedaje; TRA (MinCIT) para todo hóspede turístico.
- **Proteção de menores:** Ley 679 de 2001 / Ley 1336 de 2009 (prevenção de exploração sexual em turismo; código de conduta no RNT); Código de Infancia y Adolescencia (Ley 1098 de 2006).
- **Trabalho doméstico:** Código Sustantivo del Trabajo e Ley 1788 de 2016 (prima); empregado residente não vira “morador com voto” nem perde direitos trabalhistas por morar no local.
- **Tributos:** Estatuto Tributario — IVA em hospedaje, renda, retenções, ICA municipal; contribuição parafiscal de turismo (Fontur). Detalhe e cautelas no §6.5.

### 3.5 Convenções de leitura do catálogo
Para cada situação: **Base** · **Autoriza** (quem pode criar o vínculo) · **Evidência** (documento mínimo no produto) · **Vigência** · **Direitos/deveres** · **Dinheiro** (expensas/danos/multas) · **Acesso** (portería/zonas/reservas) · **Voto** · **Dados visíveis** · **Risco/lacuna → regra**.
Abreviaturas: **PH** propriedade horizontal · **RPH** regulamento de PH · **exp. ord./extr.** expensas ordinárias/extraordinárias · **TRA** Tarjeta de Registro de Alojamiento · **RNT** Registro Nacional de Turismo.

**Defaults transversais (valem salvo exceção expressa na situação):**
- *Acesso:* autorizado vigente entra; visitante/hóspede entra com autorização do responsável pela unidade e registro mínimo; ninguém é barrado da própria moradia por mora de expensas; zona comum não essencial pode ter regra de reserva/horário/capacidade igual para todos, e restrição sancionatória só com devido processo e previsão no RPH.
- *Voto:* só proprietário (por coeficiente) ou seu representante/delegado com poder válido. Ocupante, hóspede, familiar, empregado e administrador de imóvel **não votam por ocupar**.
- *Dados:* vizinhos veem **zero** dados pessoais de ocupantes alheios; portería vê nome, unidade, vigência e foto se autorizada; administrador vê evidência necessária; proprietário vê vínculos da sua unidade; ocupante vê os seus; plataforma vê metadados. Documento completo mascarado por padrão.
- *Multas/danos:* quem causa responde; proprietário responde perante a copropiedad pela conduta dos seus ocupantes/visitantes quando lei/RPH assim preveem, com regresso contra o autor; multa exige procedimento — o app registra fato, notifica, abre defesa, nunca debita sozinho.

## 4. Catálogo de situações — taxonomia em dois ramos (correção de estrutura, Julio 2026-12-12)

Todo o catálogo se organiza em **dois ramos**, conforme pedido:

- **Ramo 1 — Proprietários:** quem detém domínio ou direito real/posição de titular sobre a unidade (ou está em transição registral para ela) e responde estruturalmente perante a copropiedad. Subdivisões: residente/não residente, copropriedade múltipla, usufruto, uso/habitação, herança, fidúcia, pessoa jurídica, promessa/leasing, tempo compartilhado, bem acessório (parqueadero/depósito) e titular sob embargo/insolvência. **13 situações.**
- **Ramo 2 — Inquilinos:** quem ocupa por título derivado do proprietário — oneroso ou gratuito, longo ou curto prazo. “Inquilino” aqui é termo de produto (es-CO: *arrendatario/tenedor/ocupante con título*), não só o arrendatário da Ley 820: inclui subarrendamento, cessão, comodato, familiar ocupante, co-living, comercial e **temporário/Airbnb autorizado ou não**. **13 situações.**
- **Fora dos dois ramos — nomeado e justificado:** o que não é titularidade nem tenência derivada de moradia. Não é “resto”: cada item declara por que está fora. **14 situações**, em 4 motivos: (a) vínculo trabalhista/operacional (empregado doméstico residente S15, moradia do porteiro S40); (b) presença sem tenência (hóspede de residente S19, visitante/prestador S20, apoderado/representante S21 — representa, não ocupa); (c) estado/evento/processo da unidade, não pessoa (unidade vazia S23, ocupação irregular S24, restituição/despejo S25, mudança no meio do mês S26, morte do ocupante S36); (d) condição transversal que atravessa os dois ramos sem criar ramo próprio (menor S27, estrangeiro S28, capacidade/apoio S29, separação/medida de proteção S30 — um menor/estrangeiro pode ser proprietário *ou* inquilino; criar ramo separado duplicaria tudo).

| Ramo | Situações |
|---|---|
| **1. Proprietários (13)** | S01 residente · S02 não residente · S03 copropriedade múltipla · S04 usufruto · S05 uso/habitação · S06 herança/sucessão · S07 fidúcia · S08 pessoa jurídica · S31 promessa/leasing/comprador ocupante · S32 tempo compartilhado · S33 parqueadero/depósito/uso exclusivo · S34 embargo/depositário · S35 insolvência/liquidação do titular |
| **2. Inquilinos (13)** | S09 longo prazo vivienda · S10 coarrendatários/codeudor · S11 subarrendamento/quarto · S12 cessão · S13 comodato · S14 familiar ocupante · S16 temporário turístico autorizado · S17 temporário não autorizado · S18 co-living/roommates · S22 comercial/uso misto · S37 contratos sucessivos de 29 dias · S38 estudante/paciente/deslocado (título subjacente) · S39 alojamento institucional/empresa/ONG |
| **Fora dos dois ramos (14)** | S15 empregado doméstico/cuidador residente · S19 hóspede de residente · S20 visitante/prestador · S21 apoderado/representante/operador · S23 unidade vazia/reforma/venda · S24 ocupação irregular · S25 despejo/restituição · S26 mudança no meio do mês · S27 menor de idade · S28 estrangeiro · S29 deficiência/apoio/curatela · S30 separação/medida de proteção · S36 morte do ocupante · S40 moradia do porteiro/empregado da copropiedad |

**Regra de classificação para casos novos:** (1) tem domínio/direito real ou transição registral? → Proprietários. (2) ocupa por título derivado (pago ou gratuito, 2 noites ou 2 anos)? → Inquilinos. (3) nenhum dos dois? → Fora dos dois ramos, com motivo (a)–(d) registrado. Uma mesma pessoa pode estar nos dois ramos em unidades diferentes, e na mesma unidade em datas diferentes (inquilino que compra: S09 → S31 → S01) — por isso ramo é atributo do **vínculo temporal**, não da pessoa.

### Ramo 1 — Proprietários (13 situações)

#### S01. Copropietário residente (dono que mora)
- **Base:** Ley 675 arts. 1, 18, 29, 37. **Autoriza:** ninguém — nasce do domínio registrado. **Evidência:** folio de matrícula/escritura ou certificado de tradição; identidade. **Vigência:** enquanto titular; residência é fato, não prazo.
- **Direitos/deveres:** uso pleno conforme destinação; cumprir RPH; manter unidade; permitir inspeções previstas em lei/RPH com aviso (não entrada arbitrária).
- **Dinheiro:** exp. ord.+extr. pelo coeficiente; danos próprios e de seus visitantes; multas com devido processo.
- **Acesso/voto:** total; voto por coeficiente; pode ser consejo/administrador se RPH permite.
- **Dados:** administrador/portería veem contato e co-residentes declarados; vizinhos não veem documento/telefone.
- **Risco/lacuna → regra:** cadastro confundir “dono” com “residente” e apagar dono quando viaja. → Campos separados `titularidad` × `residencia_actual`, ambos temporais.

#### S02. Copropietário não residente (segunda moradia, ausente, expatriado)
- **Base:** Ley 675 art. 29 par. 2 (paga mesmo sem ocupar). **Autoriza:** o próprio dono designa ocupante/apoderado ou deixa vazia (S23). **Evidência:** título + endereço/correio de notificação + apoderado se houver. **Vigência:** titularidade contínua; ausência não suspende deveres.
- **Direitos/deveres:** voto direto/remoto se lei/RPH e convocatória permitem, ou por poder; manter canal de notificação; responder por unidade vazia (vazamento, pragas).
- **Dinheiro:** expensas integrais; juros de mora iguais; sem desconto por não uso salvo RPH/módulo válido.
- **Acesso/voto:** dono entra quando vier; quem ele autorizar entra como vínculo derivado com prazo; voto dele.
- **Dados:** portería não divulga ausência a terceiros (“está viajando” é dado de segurança). → Estado “ausente” visível só a administrador/portería, nunca a vizinhos nem em lista pública.
- **Risco:** notificação em endereço morto gera multa/cobrança à revelia. → Exigir canal eletrônico + confirmação anual; registrar tentativas.

#### S03. Copropriedade múltipla da mesma unidade (comunidade: cônjuges, irmãos, sócios informais)
- **Base:** Código Civil (comunidade), Ley 675 arts. 29 e 37. **Autoriza:** todos os comuneros para atos de disposição; administração/uso conforme acordo/maioria de quotas quando aplicável. **Evidência:** folio com percentuais; acordo de uso/representação se houver.
- **Vigência:** até divisão/venda. **Direitos/deveres:** cada um usa sem excluir os demais salvo acordo; um só pode residir por acordo dos outros — residência exclusiva não vira domínio exclusivo.
- **Dinheiro:** perante a copropiedad, cada comunero responde pelo todo das expensas e repete internamente; acerto interno por quota/acordo.
- **Acesso/voto:** todos entram como donos (salvo ordem judicial/acordo registrado no sistema com evidência); **voto da unidade é um só, pelo coeficiente total** — RPH/prática exige designar quem vota ou votar em bloco; votos fracionados contraditórios devem ser bloqueados pelo sistema com alerta.
- **Dados:** cada comunero vê cobranças da unidade; contato de um não é exposto ao outro além do necessário se houver conflito registrado.
- **Risco/lacuna:** um comunero aluga sem os demais; outro revoga acesso do inquilino. → Vínculo de ocupação criado por comunero exige declaração de faculdade e, acima de limiar de risco (ex.: locação curta), confirmação dos demais ou poder; conflito congela *mudanças*, não o acesso de quem já mora.

#### S04. Usufruto (usufrutuário ocupa; nu-proprietário é dono sem uso)
- **Base:** Código Civil arts. 823 ss.; usufruto sobre imóvel exige escritura/registro para oponibilidade. **Autoriza:** nu-proprietário constitui; usufrutuário pode arrendar o gozo dentro dos limites do usufruto, sem exceder seu prazo. **Evidência:** escritura registrada, prazo/vitalício, inventário/cautela se pactuados.
- **Vigência:** prazo certo ou vida do usufrutuário; extingue-se por morte, vencimento, renúncia, consolidação.
- **Direitos/deveres:** usufrutuário usa e percebe frutos, conserva substância, reparos ordinários; nu-proprietário não perturba gozo, suporta cargas extraordinárias salvo pacto.
- **Dinheiro:** perante a copropiedad o devedor estrutural continua ligado ao domínio; na prática, exp. ord. tendem ao usufrutuário (gozo) e extr./obras ao nu-proprietário, **conforme título/pacto** — o sistema deve registrar pagador pactuado sem apagar solidariedade legal aplicável. Danos por mau uso: usufrutuário.
- **Acesso/voto:** usufrutuário residente acessa como ocupante qualificado; **voto é do nu-proprietário**, salvo poder expresso ao usufrutuário.
- **Dados:** ambos veem unidade; nu-proprietário não vê rotina/visitas do usufrutuário.
- **Risco:** usufruto vitalício sem data de fim e morte não reportada. → Revisão periódica de vigência, evento de extinção com evidência (certidão de óbito/escritura), transição assistida.

#### S05. Direito de uso / habitação (familiar com habitação vitalícia, ex-cônjuge, pai/mãe)
- **Base:** Código Civil arts. 870 ss. **Autoriza:** proprietário constitui por escritura/testamento. **Evidência:** título registrado; alcance (só morar, com família ou não). **Vigência:** prazo/vida; personalíssimo, em regra intransferível e não arrendável.
- **Direitos/deveres:** morar; não alugar nem ceder; conservar. **Dinheiro:** expensas conforme título; silêncio do título → proprietário perante a copropiedad, acerto interno documentado. Danos do habitante: ele.
- **Acesso/voto:** acesso de residente; sem voto. **Dados:** como S04.
- **Risco:** confundir com comodato revogável e “desligar” idoso. → Tipo de vínculo próprio, alerta jurídico ao tentar encerrar sem evidência de extinção.

#### S06. Herança/sucessão (herdeiro ocupante, sucessão ilíquida, albacea, legatário)
- **Base:** Código Civil Livro III; sucessão se abre com a morte, mas domínio sobre imóvel se consolida com adjudicação/registro. **Autoriza:** herdeiros em conjunto/albacea conforme testamento e processo; um herdeiro ocupante não exclui os demais sem acordo/ordem. **Evidência:** certidão de óbito, testamento se houver, abertura de sucessão, adjudicação/escritura e registro quando concluir; enquanto ilíquida, declaração de herdeiros conhecidos.
- **Vigência:** transição — de óbito a adjudicação pode levar meses/anos. **Direitos/deveres:** preservar bem, pagar cargas da sucessão, não dispor sozinho.
- **Dinheiro:** expensas continuam correndo contra a unidade/sucessão; herdeiro ocupante pode ser cobrado como tenedor nas ordinárias e deve contas aos demais pelo uso exclusivo se assim se decidir. *Paz y salvo* e solidariedade importam na adjudicação/venda.
- **Acesso/voto:** herdeiro ocupante acessa; demais herdeiros não são barrados como “visitantes” sem ordem/acordo. Voto: quem represente a sucessão conforme evidência; voto disputado → registrar disputa, não inventar vencedor.
- **Dados:** óbito e parentesco são sensíveis na prática; visível só a administrador e partes da sucessão.
- **Risco/lacuna:** conta do falecido continua recebendo cobrança e “votando”. → Estado `sucesión_en_trámite`: congela voto até representação evidenciada, mantém cobrança à unidade, canal para herdeiros, prazos de revisão.

#### S07. Fidúcia (patrimônio autônomo administrado por fiduciária; fideicomitente/beneficiário ocupa)
- **Base:** Código de Comercio arts. 1226 ss. (fiducia mercantil); imóvel em patrimônio autônomo, fiduciária como titular formal/vocera. **Autoriza:** contrato de fidúcia define quem usa, quem paga, quem vota e quem pode arrendar. **Evidência:** contrato/extrato, certificado da fiduciária, identificação do beneficiário ocupante.
- **Vigência:** prazo do contrato/condição. **Direitos/deveres:** ocupante-beneficiário usa conforme contrato; fiduciária administra e responde nos termos do patrimônio autônomo.
- **Dinheiro:** expensas pagas pelo patrimônio/fideicomitente conforme contrato; sistema registra pagador e responsável, sem presumir que ocupante é dono. Danos: autor + regresso conforme contrato.
- **Acesso/voto:** ocupante acessa; voto de quem o contrato designar (fiduciária ou beneficiário com poder).
- **Dados:** beneficiários não ocupantes não veem rotina do ocupante.
- **Risco:** portería exigir escritura em nome do ocupante e barrar. → Evidência aceita: certificado fiduciário vigente com unidade e ocupante nomeados.

#### S08. Pessoa jurídica proprietária (empresa, fundo, entidade; sócio/empregado ocupa)
- **Base:** Ley 675 (proprietário pode ser PJ); representação legal no certificado de existência. **Autoriza:** representante legal dentro de suas faculdades. **Evidência:** certificado de câmara de comércio, NIT, representante, ato que designa ocupante. **Vigência:** titularidade da PJ; designação do ocupante com prazo próprio.
- **Direitos/deveres:** PJ responde como proprietária; ocupante designado cumpre RPH. Mudança de representante não muda dono.
- **Dinheiro:** expensas da PJ; ocupante solidário nas ordinárias como tenedor; danos do ocupante com regresso à PJ e vice-versa conforme vínculo (trabalho, comodato, arrendamento).
- **Acesso/voto:** ocupante designado acessa; voto do representante legal ou apoderado da PJ — **sócio ocupante não vota por morar**.
- **Dados:** empregados da PJ sem relação com a unidade não veem dados do ocupante.
- **Risco:** PJ liquidada/extinta com unidade “órfã”. → Verificação anual de existência; estado `titular_en_liquidación` com liquidante como contato.

#### S31. Promessa de compraventa com entrega antecipada, leasing habitacional, comprador ocupante, banco/adjudicatário
- **Base:** promessa (Código Civil art. 1611) não transfere domínio sem escritura/registro; leasing habitacional é contrato financeiro com opção de compra; hipoteca não dá posse ao banco sem processo/adjudicação.
- **Autoriza:** promitente vendedor/banco conforme contrato. **Evidência:** promessa com entrega, contrato de leasing, escritura quando houver. **Vigência:** até escritura, opção, resolução ou adjudicação.
- **Direitos/deveres:** ocupante-promitente usa conforme promessa; vendedor continua titular perante copropiedad até registro.
- **Dinheiro:** expensas perante copropiedad do titular registral, com solidariedade do tenedor nas ordinárias e acerto interno conforme promessa/leasing. Na transferência, solidariedade vendedor×comprador por saldos (Ley 675 art. 29) e paz y salvo.
- **Acesso/voto:** ocupante acessa como residente; **voto do titular registral** até transferência, salvo poder ao promitente.
- **Dados:** banco/vendedor veem contrato e saldos, não rotina.
- **Risco:** comprador ocupante “votar” e vendedor também. → Um voto por unidade, titular registral como fonte, poder expresso se delegar.

#### S32. Tempo compartilhado / multipropiedad / semanas de uso
- **Base:** Ley 300 de 1996 e normas de tiempo compartido turístico quando aplicável; em PH, RPH e título definem turnos. **Autoriza:** título/contrato de semanas. **Evidência:** certificado de semanas, calendário de turnos, operador.
- **Vigência:** turnos recorrentes. **Direitos/deveres:** usar no turno, entregar para próximo, cumprir RPH; fora do turno é visitante/hóspede se autorizado.
- **Dinheiro:** expensas/manutencão conforme título/operador; perante copropiedad responde titular/operador conforme estrutura. Danos do usuário do turno.
- **Acesso/voto:** credencial por turno com check-in/out; voto conforme título/estrutura (não cada usuário semanal vota inteiro).
- **Dados:** usuários de outros turnos não veem identidade/datas uns dos outros.
- **Risco:** sobreposição de turnos e “semana extra” informal. → Calendário como fonte, conflito bloqueia credencial duplicada.

#### S33. Parqueadero, depósito, terraço ou bem comum de uso exclusivo como unidade/vínculo separado
- **Base:** Ley 675 (bens privados, comuns essenciais/não essenciais, uso exclusivo quando RPH/lei permitem). Parqueadero pode ser bem privado com folio próprio ou bem comum atribuído. **Autoriza:** titular do bem privado ou assembleia/RPH para uso exclusivo de bem comum.
- **Evidência:** folio/RPH/atribuição, placa do veículo, prazo se arrendado a outro residente. **Vigência:** titularidade ou atribuição/arrendamento.
- **Direitos/deveres:** usar só para fim previsto (não morar em parqueadero, não oficina em depósito salvo destinação), não ceder a terceiro externo se RPH proíbe.
- **Dinheiro:** coeficiente/expensas próprios se bem privado; se comum de uso exclusivo, contribuição conforme RPH. Danos do usuário.
- **Acesso/voto:** acesso veicular derivado; voto só se bem privado com coeficiente e conforme RPH/lei — depósito não “dobra” voto da moradia.
- **Dados:** placa é dado pessoal; vizinhos não consultam placa por unidade.
- **Risco:** alugar parqueadero a não residente e virar porta de entrada permanente. → Vínculo separado com prazo, veículo e responsável; revogação sem afetar moradia.

#### S34. Embargo, sequestro, depositário judicial, unidade em processo executivo/sucessório litigioso
- **Base:** CGP (medidas cautelares, sequestro, depositário). **Autoriza:** juiz; depositário administra conforme ordem. **Evidência:** ordem/ofício, nomeação de depositário. **Vigência:** até levantamento/adjudicação.
- **Direitos/deveres:** ocupante atual pode permanecer conforme ordem; depositário conserva e presta contas; ninguém dispõe livremente.
- **Dinheiro:** expensas continuam; quem paga (depositário, proprietário, ocupante) conforme ordem/contrato — registrar pagador sem apagar dívida da unidade.
- **Acesso/voto:** acesso conforme ordem; voto do titular ou de quem juiz/designação indicar, com disputa registrada se houver.
- **Dados:** processo restrito; portería só instrução operacional.
- **Risco:** vender/alugar unidade embargada pelo app como se livre. → Flag jurídico restrito que bloqueia *novos vínculos de disposição* e alerta administrador, sem publicar embargo a vizinhos.

#### S35. Insolvência/falência de proprietário ou ocupante; PJ em liquidação; reorganização
- **Base:** Ley 1116 de 2006 (insolvência empresarial), CGP/Ley 1564 (insolvência pessoa natural não comerciante), liquidação de PJ. **Autoriza:** promotor/liquidante/juiz conforme processo. **Evidência:** auto de abertura, nomeação.
- **Vigência:** processo. **Direitos/deveres:** moradia e contratos têm proteções e regras próprias; copropiedad cobra como credora conforme ordem legal, sem autotutela.
- **Dinheiro:** expensas anteriores/posteriores têm tratamento concursal distinto — sistema separa períodos e não compensa sozinho.
- **Acesso/voto:** ocupação não termina só por insolvência; voto conforme titular/representante do processo.
- **Dados:** restrito a administrador e partes.
- **Risco:** cortar acesso por dívida em reorganização. → Estado jurídico com playbook e proibição de sanção automática.

### Ramo 2 — Inquilinos (13 situações)

#### S09. Arrendatário de longo prazo — vivienda urbana (≥30 dias, tipicamente meses/anos)
- **Base:** Ley 820; Ley 675 art. 29. **Autoriza:** proprietário (ou quem tenha faculdade: usufrutuário, fiduciária, apoderado com poder, arrendador não dono com título). **Evidência:** contrato escrito (partes, prazo, canon, quem paga expensas/serviços, codeudores), identidade, inventário/entrega. Contrato verbal é válido em lei, mas no produto entra como evidência fraca com alerta.
- **Vigência:** prazo pactuado + prorrogação legal/contratual; terminação antecipada só nas causais e com pré-avisos/indenizações da Ley 820 (arts. 22–24). Vencido e tolerado ≠ renovado automaticamente em qualquer condição — registrar estado.
- **Direitos/deveres:** gozo pacífico, privacidade (arrendador não entra sem autorização), usar conforme destinação/RPH, pagar canon e o que assumiu, devolver no estado pactuado salvo desgaste normal.
- **Dinheiro:** perante a copropiedad, ordinárias solidárias proprietário×arrendatário; extraordinárias, em regra, do proprietário salvo pacto válido — e pacto interno não apaga dever do dono perante a copropiedad. Danos/multas por conduta do arrendatário: ele, com responsabilidade do proprietário perante a copropiedad e regresso.
- **Acesso/voto:** acesso de residente, reservas e zonas conforme RPH igual a residentes; **sem voto**, com petição/ser ouvido (C-318/2002). Proprietário não residente mantém voto e acesso de dono, mas não entra na unidade alugada sem autorização do arrendatário/ordem.
- **Dados:** proprietário vê contrato/cobranças da unidade, não visitas/rotina; administrador vê contrato ou extrato necessário, não precisa de renda/fiador além do necessário; vizinhos, nada.
- **Risco/lacuna:** “inquilino” cadastrado sem prazo vira eterno e ex-inquilino continua entrando. → Fim previsto obrigatório, alerta de vencimento a ambas as partes, baixa de acesso só com entrega/evidência de saída ou ordem — nunca só porque o contrato venceu ontem.

#### S10. Coarrendatários, codeudor/fiador e garantias
- **Base:** Ley 820 art. 7 (solidariedade entre arrendadores e entre arrendatários); art. 16 (sem depósito em dinheiro). **Autoriza:** contrato. **Evidência:** quem assina como arrendatário (mora ou só garante?), codeudor solidário, apólice se houver.
- **Vigência:** a do contrato; codeudor não ganha direito de morar por garantir.
- **Direitos/deveres:** coarrendatário morador = S09; codeudor não morador responde economicamente, sem acesso de residente.
- **Dinheiro:** solidariedade conforme contrato/lei; expensas como S09.
- **Acesso/voto:** só coarrendatário morador acessa como residente; codeudor entra como visitante autorizado. Sem voto.
- **Dados:** codeudor vê sua obrigação, não rotina da unidade; sistema não expõe estudo de crédito a administrador/vizinhos.
- **Risco:** cadastrar fiador como “residente” infla ocupação e dá acesso indevido. → Papel separado `garante_no_residente`, sem credencial de portería.

#### S11. Subarrendamento (autorizado e não autorizado) e arrendamento por quarto
- **Base:** Ley 820 art. 17 (só com autorização expressa do arrendador); art. 22 num. 3. **Autoriza:** arrendador expressamente; arrendatário subarrenda dentro do seu prazo/destinação. Sem autorização: vínculo existe de fato, mas é descumprimento que pode terminar o contrato principal — o subarrendatário de boa-fé não vira invasor automaticamente.
- **Evidência:** autorização expressa + subcontrato (parte/total, prazo, preço). **Vigência:** nunca além do contrato principal.
- **Direitos/deveres:** subarrendatário usa o subarrendado, cumpre RPH; arrendatário principal continua obrigado perante arrendador e copropiedad.
- **Dinheiro:** exp. ord. solidárias na cadeia tenedor/proprietário perante a copropiedad; acertos internos por contrato. Danos: autor + cadeia de regresso.
- **Acesso/voto:** subarrendatário autorizado acessa como residente (parcial se quarto); não autorizado: administrador não “despeja” pela portería — registra, notifica proprietário/arrendatário, devido processo. Sem voto.
- **Dados:** proprietário vê existência e identidade do subarrendatário autorizado; não vê preço do subcontrato salvo se relevante a disputa e com base legal.
- **Risco/lacuna:** quarto alugado vira co-living de fato com 6 ocupantes em unidade de 2 quartos. → Ocupação parcial é tipo próprio (ver S18), com capacidade/convivência do RPH, sem moralismo sobre arranjo familiar.

#### S12. Cessão do contrato de arrendamento (troca de arrendatário)
- **Base:** Ley 820 art. 17. **Autoriza:** arrendador expressamente; cedente sai, cessionário assume. **Evidência:** cessão escrita + autorização + entrega/inventário + acerto de saldos.
- **Vigência:** restante do prazo, salvo novo contrato. **Direitos/deveres:** cessionário assume obrigações futuras; cedente responde pelo período dele salvo liberação expressa.
- **Dinheiro:** expensas/canon por período de cada um; solidariedade perante copropiedad conforme tenência em cada data — por isso o corte temporal importa (S26).
- **Acesso/voto:** credencial do cedente expira na entrega; cessionário entra na data pactuada. Sem voto.
- **Risco:** cessão informal “passo o apartamento” sem avisar. → Fluxo de cessão em 3 assinaturas (cedente, cessionário, arrendador) ou estado `ocupante_sin_cesión_registrada` com notificação, não bloqueio imediato de moradia.

#### S13. Comodatário (empréstimo gratuito: familiar, amigo, empregado, entidade)
- **Base:** Código Civil arts. 2200 ss. (comodato/uso gratuito, restituir ao fim/necessidade conforme pacto). **Autoriza:** proprietário ou quem pode emprestar o gozo. **Evidência:** comodato escrito recomendado (prazo, finalidade, quem paga expensas/serviços, proibição de subarrendar); verbal entra como evidência fraca.
- **Vigência:** prazo ou finalidade; comodato precário pode ser pedido de volta conforme lei/pacto, mas retirada forçada exige processo (CGP art. 385), não troca de fechadura.
- **Direitos/deveres:** usar sem pagar canon, conservar, não mudar destinação, restituir. Se paga “só administração e serviços”, continua podendo ser comodato com encargos — se paga valor de mercado disfarçado, risco de requalificação como arrendamento.
- **Dinheiro:** exp. ord. solidárias tenedor×proprietário perante copropiedad; interno conforme pacto. Danos: comodatário.
- **Acesso/voto:** residente; sem voto. **Dados:** como arrendatário.
- **Risco:** comodato eterno sem prazo usado para esconder arrendamento ou locação curta. → Prazo/revisão obrigatórios no produto; gratuidade declarada; alerta se houver pagamentos recorrentes registrados como “canon”.

#### S14. Familiar ocupante sem contrato (filho adulto, pai/mãe, cônjuge/companheiro, familiar de arrendatário)
- **Base:** depende do título de quem o acolhe: co-residência derivada de proprietário (S01), de arrendatário (uso familiar dentro do contrato) ou comodato tácito. Família não é título autônomo nem dispensa RPH. **Autoriza:** titular do título de ocupação, dentro dos limites dele (arrendatário não pode transformar moradia em pensão sem autorização).
- **Evidência:** declaração do responsável + identidade + parentesco declarado (não exigir prova íntima além do necessário). **Vigência:** enquanto durar o título principal e a co-residência; saída/morte/ruptura encerra ou transforma (S30).
- **Direitos/deveres:** morar com dignidade, acesso, privacidade; cumprir RPH. Não pode ser tratado como visitante eterno nem como invasor por não ter contrato.
- **Dinheiro:** sem obrigação direta perante copropiedad salvo se for tenedor/coarrendatário; responsável pelo título responde e repete internamente.
- **Acesso/voto:** residente derivado; sem voto (salvo se também comunero, S03).
- **Dados:** parentesco/estado civil são dados pessoais; vizinhos não veem; portería vê nome/unidade/vigência.
- **Risco/lacuna:** ex-companheiro continua com credencial após separação, ou familiar idoso é apagado por um herdeiro. → Revogação por quem autorizou com aviso e período de transição; conflito familiar congela revogação sumária e sugere mediação/ordem judicial.

#### S16. Locação temporária/turística autorizada (Airbnb, Booking, direta, operador)
- **Base:** vivienda turística/hospedaje <30 dias (Ley 2068 de 2020; Ley 1558 art. 34; Decreto 1074/1836 RNT); RPH autoriza destinação; POT permite. Detalhe completo no §6. **Autoriza:** RPH/assembleia quanto à destinação + proprietário/operador com faculdade + RNT ativo do prestador. Plataforma de reserva não autoriza nada perante a copropiedad.
- **Evidência:** cláusula do RPH registrado, RNT vigente (número e vencimento de renovação), identidade do anfitrião/operador, cada reserva com hóspedes, datas, TRA e SIRE quando aplicável.
- **Vigência:** por estadia (check-in/check-out); autorização de destinação é da unidade enquanto RPH não mudar; RNT renova 1 jan–31 mar.
- **Direitos/deveres:** hóspede usa unidade e zonas conforme oferta/RPH; anfitrião responde por registro, convivência, danos e tributos da atividade; copropiedad pode regular operação (horários de check-in, capacidade, uso de zonas) sem discriminar.
- **Dinheiro:** expensas continuam do proprietário (ordinárias solidárias com tenedor quando houver tenedor identificável; hóspede de 2 noites não é pagador estrutural de expensas). Tarifa/tributos são do anfitrião. Danos/multas por hóspede: anfitrião perante copropiedad, regresso ao hóspede. Cota extra por uso turístico só se RPH/assembleia válida a criar como módulo/expensa — não como “multa por Airbnb”.
- **Acesso/voto:** hóspede com credencial temporária que expira no check-out; reservas de zonas só se RPH/oferta permitem e com responsável identificado. Sem voto.
- **Dados:** portería vê nome, unidade, datas; administrador vê RNT/reservas necessárias; vizinhos não veem identidade, nacionalidade nem datas de hóspedes. TRA/SIRE são dever do prestador, não do vizinho curioso.
- **Risco/lacuna:** reserva em nome de um, entram seis; hóspede vira morador após 30 dias. → Ocupantes nomeados, capacidade máxima do RPH/oferta, alerta de estadia que cruza 30 dias e conversão assistida para arrendamento ou saída.

#### S17. Locação temporária não autorizada (RPH proíbe/silencia, sem RNT, ou arrendatário subaluga por dias)
- **Base:** mesma do S16, sem um ou mais requisitos. Silêncio do RPH não é autorização clara para RNT (declaração exige autorização); proibição válida exige RPH registrado com maioria de 70% quando reforma destinação. Arrendatário que aluga por dias sem autorização expressa descumpre Ley 820 art. 17 e destinação.
- **Autoriza:** ninguém — é irregularidade a regularizar ou cessar, não um “tipo de cliente”. **Evidência:** fatos (anúncio, reservas, entradas), RPH vigente, ausência de RNT — registrar prova sem expor hóspedes.
- **Vigência:** cada estadia é fato; reincidência agrava sanção dentro do devido processo.
- **Direitos/deveres:** hóspede de boa-fé não é despejado pela portería no meio da noite salvo risco/ordem; proprietário/anfitrião deve cessar ou regularizar; administrador pode sancionar conforme RPH e reportar a autoridades competentes (SIC/MinCIT/município conforme competência).
- **Dinheiro:** expensas do proprietário; multas só com procedimento e tetos da Ley 675; danos do anfitrião/hóspede. A copropiedad não cobra “comissão” da estadia ilegal.
- **Acesso/voto:** não criar credencial de “hóspede autorizado” para operação proibida; mas também não usar portería como polícia de costumes contra visitante legítimo. Sem voto.
- **Dados:** denúncia de vizinho é dado do denunciante; não publicar “lista de apartamentos Airbnb” com dados pessoais.
- **Risco/lacuna:** proibição inválida (circular, 51%) usada para barrar. → Sistema guarda *fonte da regra* (cláusula RPH registrada × ata × circular) e marca força jurídica; regra fraca gera alerta, não bloqueio automático.

#### S18. Co-living, quarto alugado, roommates, residência estudantil/profissional compartilhada
- **Base:** pode ser arrendamento parcial (Ley 820 se moradia ≥30 dias), subarrendamento (S11), hospedaje (se <30 dias) ou vários contratos sobre a mesma unidade. Nome comercial não decide; prazo, preço e serviços decidem.
- **Autoriza:** proprietário/arrendatário com faculdade; RPH pode regular capacidade/convivência, não a forma de família. **Evidência:** contrato de cada ocupante ou contrato único com co-residentes nomeados; áreas exclusivas/comuns internas.
- **Vigência:** por ocupante — entradas/saídas desencontradas são normais.
- **Direitos/deveres:** cada um usa seu espaço e comuns internos; respeito mútuo; responsável perante copropiedad identificado.
- **Dinheiro:** expensas perante copropiedad são da unidade (não multiplicam por quarto); divisão interna por contrato. Danos em área comum interna: autor; se indeterminado, regresso interno sem punir todos automaticamente.
- **Acesso/voto:** credencial individual por ocupante; visitante de um não é visitante de todos. Sem voto salvo dono morador.
- **Dados:** roommates não veem documento/contrato um do outro; administrador vê lista de ocupantes vigentes.
- **Risco:** superlotação real (segurança, ruído, parqueadero) disfarçada de “família grande”. → Capacidade baseada em RPH/norma de segurança e fatos de convivência, nunca em parentesco/estado civil/orientação.

#### S22. Inquilino comercial / uso misto / escritório, consultório, home office com atendimento
- **Base:** se local comercial, Código de Comercio arts. 518–524 (renovação após 2 anos, desahucio 6 meses nas causais); Ley 820 não rege local comercial. Em unidade residencial, RPH/destinação e POT limitam atividade com público, letreiros, horários, fluxo. Home office sem atendimento é, em regra, uso residencial compatível.
- **Autoriza:** proprietário + destinação do RPH/POT + licenças da atividade quando exigidas. **Evidência:** contrato comercial ou declaração de atividade, registro mercantil se comerciante, licenças setoriais (saúde, educação etc.).
- **Vigência:** contrato comercial e licenças. **Direitos/deveres:** operar sem perturbar, cumprir horários/carga de zonas comuns, parqueadero de clientes conforme RPH.
- **Dinheiro:** expensas por coeficiente/módulo comercial se RPH prevê; maior desgaste só vira cobrança se módulo válido o prevê. Danos de clientes/empregados: inquilino comercial, regresso interno.
- **Acesso/voto:** empregados/clientes como visitantes autorizados em fluxo; sem voto do inquilino; proprietário vota.
- **Dados:** clientes/pacientes não são cadastrados como residentes; sigilo profissional prevalece — portería registra mínimo sem motivo de consulta.
- **Risco:** consultório em apartamento residencial com fila na portería e RPH proibindo. → Tipo de uso declarado, fluxo de visitantes por unidade, alerta de incompatibilidade de destinação sem fechar atividade pelo app.

#### S37. Contratos sucessivos de 29 dias / “arrendamento” disfarçado e estadia que cruza 30 dias
- **Base:** substância sobre forma: vivienda turística é <30 dias; repetir 29+29 com mesmo ocupante, preço por noite e serviços pode ser fraude à Ley 820 ou, ao contrário, moradia real fatiada para evitar RNT/RPH. Também há estadia turística legítima que se estende e vira moradia.
- **Autoriza:** depende da natureza real. **Evidência:** sequência de reservas/contratos, mesmo ocupante, intervalos, preço, serviços, intenção de moradia.
- **Vigência:** contínua de fato. **Direitos/deveres:** ocupante de moradia real não perde proteções da Ley 820 por rótulo “hóspede”; turista real não ganha permanência por renovar no app.
- **Dinheiro:** conforme natureza real; tributos/RNT se turística; canon/expensas se moradia.
- **Acesso/voto:** credencial acompanha natureza real; sem voto salvo dono.
- **Dados:** padrão de estadia é dado pessoal; análise só para administrador/partes com finalidade de regularização.
- **Risco/lacuna:** plataforma ensinar a burlar (“renove a cada 29 dias”). → Detector de padrão com revisão humana, copy neutra es-CO: “Esta estadía supera 30 días. Revise si corresponde a arrendamiento de vivienda o a vivienda turística.” Nunca instrução de evasão.

#### S38. Estudante, paciente em tratamento, trabalhador deslocado, pessoa em proteção/deslocamento
- **Base:** título subjacente decide (arrendamento, comodato, hospedaje, alojamento institucional). Condição de estudante/paciente/deslocado não cria nem tira direitos de ocupação. **Autoriza:** titular do título; instituição pode ser arrendatária/comodante.
- **Evidência:** contrato/título; não exigir diagnóstico, matrícula detalhada ou condição de vítima além do necessário ao benefício que a própria pessoa invoca.
- **Vigência:** do título. **Direitos/deveres:** iguais ao título; acessibilidade e sigilo reforçados.
- **Dinheiro:** conforme título; subsídio institucional não é expensa da copropiedad.
- **Acesso/voto:** conforme título; acompanhante de saúde como S15/S20.
- **Dados:** saúde/vitimização sensíveis; nunca visíveis a vizinhos/portería além de instrução operacional autorizada.
- **Risco:** discriminação por origem/condição. → Campos de condição fora do cadastro de ocupação; só título, prazo e responsável.

#### S39. Ocupante por ordem/atribuição institucional (entidade pública, empresa que aloja empregados, ONG)
- **Base:** arrendamento/comodato institucional; ocupantes são beneficiários derivados. **Autoriza:** entidade titular do contrato + proprietário. **Evidência:** contrato institucional, lista rotativa de ocupantes autorizados, responsável 24h.
- **Vigência:** contrato; rotação de pessoas com altas/baixas individuais. **Direitos/deveres:** ocupante mora com dignidade; entidade responde por convivência e entrega.
- **Dinheiro:** entidade paga canon/expensas assumidas; ocupante não é devedor estrutural salvo pacto. Danos: autor + entidade conforme contrato.
- **Acesso/voto:** credencial individual por ocupante, não “chave da entidade” compartilhada. Sem voto.
- **Dados:** entidade vê sua lista; copropiedad vê ocupantes vigentes; motivo do alojamento (proteção, trabalho) sigiloso.
- **Risco:** rotação sem baixa vira acesso de ex-ocupantes. → Alta/baixa com data, responsável confirma lista mensalmente.

### Fora dos dois ramos — explícito e justificado (14 situações)

#### S15. Empregado doméstico residente, cuidador, enfermeiro, au pair (mora por trabalho)
- **Base:** relação trabalhista (CST; Ley 1788 de 2016) + co-residência derivada do empregador ocupante. Morar no local não é canon nem comodato comum; é condição do trabalho quando pactuado. **Autoriza:** empregador que tem título de ocupação. **Evidência:** contrato de trabalho ou declaração do empregador + identidade; não exigir detalhes de saúde do cuidado.
- **Vigência:** enquanto durar trabalho + moradia pactuada; término do trabalho não autoriza expulsão imediata sem devido processo e acerto trabalhista.
- **Direitos/deveres:** descanso, privacidade no seu espaço, acesso sem ser tratado como visitante, não ser obrigado a usar entrada de serviço se isso discrimina (regra de desenho: mesma portería, salvo fluxo operacional igual para todos).
- **Dinheiro:** expensas do titular; empregado não paga por morar salvo pacto trabalhista válido e transparente. Danos: responsabilidade conforme culpa e relação de trabalho, sem desconto automático ilegal de salário.
- **Acesso/voto:** credencial própria de residente-trabalhador, com horários se o trabalho exige, sem vigilância de rotina pelo empregador via app. Sem voto.
- **Dados:** empregador vê vigência; administrador/portería veem nome/unidade; vizinhos nada. App não vira controle de jornada encoberto.
- **Risco:** credencial revogada no dia da demissão com pertences dentro. → Encerramento com checklist de entrega de pertences e janela de saída; disputa vai a autoridade trabalhista/juiz.

#### S19. Hóspede de residente (gratuito: familiar/friend que fica dias ou semanas)
- **Base:** visita prolongada derivada do título do residente; sem preço, não é vivienda turística nem arrendamento. Se passa a morar, vira S14; se paga por noite, vira S16/S17.
- **Autoriza:** residente responsável. **Evidência:** declaração com datas previstas; identidade para portería. **Vigência:** curta e renovável com aviso; limiar de produto (ex.: >30 dias) dispara revisão de tipo, não expulsão.
- **Direitos/deveres:** acesso acompanhado ou credencial temporária conforme RPH; cumprir convivência; responsável responde por ele.
- **Dinheiro:** sem expensas próprias; danos do hóspede com regresso ao responsável.
- **Acesso/voto:** zonas comuns conforme RPH para hóspedes; reservas em nome do responsável. Sem voto.
- **Dados:** mínimo; vizinhos nada.
- **Risco:** “hóspede” permanente para burlar cadastro de residente, ou residente punido por receber família. → Revisão proporcional por duração/frequência, com opção de converter a co-residente em 1 fluxo.

#### S20. Visitante, prestador domiciliar, domicílio, técnico, corretor em visita
- **Base:** acesso derivado e momentâneo; RPH e segurança. **Autoriza:** residente/proprietário/administrador conforme finalidade. **Evidência:** nome, destino, autorizante, hora entrada/saída; documento anotado com finalidade e aviso, **sem reter cédula**.
- **Vigência:** horas; prestador recorrente (faxina semanal, terapeuta) pode ter autorização recorrente revogável com dias/horários.
- **Direitos/deveres:** entrar só ao destino, respeitar áreas; não ser fotografado/biometrizado como única condição sem alternativa.
- **Dinheiro:** nada; dano que causar responde ele e, conforme caso, quem o chamou.
- **Acesso/voto:** sem zonas de lazer salvo acompanhado e RPH permitindo; sem voto; sem reserva própria.
- **Dados:** retenção curta e finalidade de segurança (Ley 1581); placa de veículo só se entra veículo.
- **Risco:** portería virar arquivo eterno de visitas e vazar rotina. → Expiração automática de registros de visitante, acesso auditado, exportação restrita.

#### S21. Apoderado, representante, delegado de assembleia, administrador de imóvel/inmobiliaria, operador turístico
- **Base:** mandato (Código Civil arts. 2142 ss.); Ley 675 art. 37 (representantes/delegados); contrato de administração/operador. **Autoriza:** outorgante dentro de suas faculdades. **Evidência:** poder (geral/especial, com ou sem autenticação conforme ato e RPH), contrato de mandato, alcance e prazo. Poder para votar não é poder para alugar; poder para alugar não é poder para vender.
- **Vigência:** prazo/revogação/morte do outorgante conforme lei; revogação deve propagar em minutos para portería e assembleia.
- **Direitos/deveres:** agir no alcance, prestar contas, não exceder; administrador de imóvel não vira proprietário nem morador.
- **Dinheiro:** expensas continuam do proprietário/tenedor; apoderado paga como mandatário com fundos do outorgante, salvo assume obrigação própria. Danos por excesso de mandato: apoderado.
- **Acesso/voto:** acesso operacional à unidade se mandato inclui (mostrar imóvel, manutenção) com registro; **vota só com poder/delegação válida para aquela assembleia**, voto computado ao coeficiente do proprietário.
- **Dados:** vê o necessário ao mandato; ao revogar, perde acesso e histórico futuro, mantém-se auditoria do passado.
- **Risco/lacuna:** poder vencido/revogado usado em assembleia ou para entregar chaves. → Escopo granular (`votar`, `arrendar`, `recibir_expensas`, `entregar_unidad`), vencimento, verificação na convocatória e na portería.

#### S23. Unidade vazia, em reforma, em venda/arrendamento (corretor e interessados)
- **Base:** Ley 675 art. 29 (expensas mesmo vazia); obras em unidade conforme RPH/licenças. **Autoriza:** proprietário/apoderado. **Evidência:** estado vazio declarado, responsável por chaves, autorização de corretor com prazo, licença de obra se aplicável.
- **Vigência:** até ocupação/venda; revisão periódica. **Direitos/deveres:** manter unidade, evitar vazamento/praga/invasão, permitir acesso de emergência conforme lei/RPH.
- **Dinheiro:** expensas integrais; danos de reforma do proprietário/empreiteiro; multa por obra irregular com devido processo.
- **Acesso/voto:** corretor/interessados como visitantes autorizados com acompanhante definido; empreiteiros com lista e horário. Voto do proprietário.
- **Dados:** não anunciar vacância a vizinhos/terceiros; anúncio de venda é decisão do dono fora do app.
- **Risco:** unidade vazia ocupada irregularmente (S24) ou vazamento sem ninguém. → Contato de emergência, inspeção programada com autorização, alerta de consumo anômalo se houver medição integrada e consentimento.

#### S24. Ocupação irregular / invasão / poseedor sem título / “okupa” e ocupação por engano
- **Base:** Ley 1801 arts. 77–80 (querella policial em 4 meses), ações civis de posse/domínio, CGP. Poseedor de boa/má-fé e tempo podem gerar direitos que só juiz declara (prescrição aquisitiva é excepcional e não se decide em portería). Engano de unidade (entrou no 502 em vez do 503) é fato a corrigir, não crime presumido.
- **Autoriza:** ninguém. **Evidência:** relato, data de detecção, título de quem reclama, prova de ocupação — sem exposição pública do ocupante.
- **Vigência:** desde detecção até restituição/acordo/ordem. **Direitos/deveres:** ocupante tem devido processo e não pode ser retirado por força privada, corte de serviços ou troca de fechadura; proprietário deve agir rápido pelo canal certo (prazo policial de 4 meses).
- **Dinheiro:** expensas continuam do proprietário perante copropiedad (com regresso/reclamação contra ocupante conforme decisão); danos do ocupante.
- **Acesso/voto:** não criar credencial de residente; acesso físico existente não se resolve com “bloquear no app” se pessoa já está dentro — escalar a administrador/autoridade. Sem voto.
- **Dados:** caso restrito a administrador, proprietário e autoridade; vizinhos recebem, no máximo, comunicado de segurança sem identidade.
- **Risco/lacuna:** app rotular pessoa como “invasor” e vazar. → Estado neutro `ocupación_en_verificación`, trilha de evidência, relógio do prazo de 4 meses, playbook es-CO para administrador.

#### S25. Despejo/restituição em curso (mora, vencimento, descumprimento, ordem de lançamento)
- **Base:** Ley 820 arts. 22–24 (causais/pré-avisos), CGP arts. 384–385 (restituição), Ley 1801 quando couber. **Autoriza:** juiz/autoridade competente ordena; partes podem acordar entrega voluntária. **Evidência:** pré-avisos, demanda, sentença/ordem, ata de entrega.
- **Vigência:** fases — aviso, negociação, processo, ordem, lançamento, entrega. Cada fase tem acesso diferente; processo aberto não apaga moradia.
- **Direitos/deveres:** ocupante pode defender-se, pagar/consignar conforme processo, retirar pertences; arrendador não faz autotutela (fechadura, serviços, retenção de bens).
- **Dinheiro:** canon/expensas/danos até entrega conforme contrato/sentença; cobrança executiva separada quando necessário.
- **Acesso/voto:** credencial vigente até entrega/ordem cumprida; após lançamento, acesso só acompanhado para retirar pertences se ordem permitir. Sem voto do ocupante.
- **Dados:** existência de processo é dado sensível na prática; só partes/administrador necessário. Nunca lista pública de “inquilinos em despejo”.
- **Risco:** administrador virar executor de despejo. → Playbook: registrar fase, não bloquear serviços/acesso por conta própria, checklist de entrega com inventário e testemunhas.

#### S26. Mudança de ocupante no meio do mês (transição, sobreposição, saída antecipada, entrada antecipada)
- **Base:** contrato e acerto entre partes; expensas da copropiedad são mensais por unidade/coeficiente, não por noite de ocupação. **Autoriza:** quem entrega e quem recebe, com proprietário/arrendador quando título muda.
- **Evidência:** ata de entrega/saída com data-hora, leituras de medidores, inventário, chaves/credenciais devolvidas, saldos.
- **Vigência:** corte temporal exato; sobreposição autorizada (um sai dia 20, outro entra dia 18) exige responsáveis simultâneos nomeados.
- **Direitos/deveres:** quem sai responde até entrega; quem entra, desde recebimento; ninguém responde por dano preexistente registrado.
- **Dinheiro:** perante copropiedad, unidade deve o mês; divisão pro-rata é acerto interno (proprietário×arrendatários) que o sistema pode calcular e documentar, sem criar devedor novo perante copropiedad além da solidariedade legal. Serviços por consumo seguem leitura.
- **Acesso/voto:** credenciais com início/fim em data-hora; período de graça de mudança (elevador, parqueadero) reservável. Voto inalterado (proprietário).
- **Dados:** ex-ocupante perde acesso futuro; mantém comprovantes do seu período.
- **Risco/lacuna:** cobrança do mês inteiro ao que saiu e ao que entrou. → Livro-razão por período de vínculo, pro-rata configurável, paz y salvo parcial de saída.

#### S27. Menor de idade (residente, filho de ocupante, hóspede, titular por herança)
- **Base:** Ley 1098 de 2006; Ley 679/1336 em turismo; capacidade civil (menor não contrata sozinho como regra). **Autoriza:** pai/mãe/tutor/representante; hospedaje de menor desacompanhado exige autorização de pai/mãe/tutor conforme normas de turismo e código de conduta.
- **Evidência:** identidade/registro civil quando necessário, adulto responsável nomeado; não coletar escola/rotina/saúde sem finalidade.
- **Vigência:** derivada do adulto responsável ou da titularidade assistida. **Direitos/deveres:** morar, usar zonas conforme idade/RPH com supervisão definida por responsáveis, proteção reforçada de dados.
- **Dinheiro:** menor não é devedor de expensas; responsável/titular responde. Dano causado por menor: responsabilidade de pais/tutores conforme lei, sem multa automática à criança.
- **Acesso/voto:** credencial conforme idade e autorização dos responsáveis; criança não autoriza visitante sozinha salvo regra familiar registrada. Sem voto; se menor é proprietário por herança, vota representante legal.
- **Dados:** minimização máxima, sem foto pública, sem geolocalização por padrão; acesso de adulto responsável conforme guarda.
- **Risco:** portería entregar criança a adulto não autorizado em disputa de guarda. → Lista de pessoas autorizadas a retirar, definida por quem tem guarda evidenciada; conflito → não entregar e escalar a autoridade/família conforme protocolo.

#### S28. Estrangeiro (residente, arrendatário, turista, investidor ausente)
- **Base:** igualdade de direitos civis em regra, com regimes migratórios (visa, cédula de extranjería, PPT para venezuelanos conforme norma vigente) e reporte SIRE em hospedaje. Nacionalidade não muda voto nem expensas.
- **Autoriza:** mesmo título que colombiano; hospedaje reporta estrangeiro no SIRE pelo prestador. **Evidência:** passaporte/documento migratório conforme finalidade; não exigir visa para morar como familiar além do que a lei migratória exige — e app não é autoridade migratória.
- **Vigência:** título de ocupação e, quando relevante, permanência migratória são prazos distintos; vencimento migratório não apaga contrato nem autoriza despejo pela copropiedad.
- **Direitos/deveres:** mesmos de residente/hóspede; cumprir normas migratórias perante Migración Colombia.
- **Dinheiro:** igual; pagamentos do exterior e tributos conforme DIAN/banco, fora da copropiedad.
- **Acesso/voto:** igual ao título; voto só se proprietário/representante.
- **Dados:** nacionalidade/documento só para finalidade (SIRE, identidade); nunca visível a vizinhos nem usada para perfilamento.
- **Risco:** discriminação ou denúncia migratória como pressão em conflito de convivência. → Copy e permissões sem campo de “estrangeiro” visível; SIRE só no fluxo do prestador turístico.

#### S29. Pessoa com deficiência, apoio para tomada de decisões, curatela/medida judicial
- **Base:** Ley 1996 de 2019 (capacidade legal e apoios), Ley 1618 de 2013 (deficiência). **Autoriza:** a própria pessoa, com apoio designado se houver; curador só nos casos e alcance ordenados. **Evidência:** acordo/sentença de apoio quando a pessoa o apresentar; deficiência não se prova para morar.
- **Vigência:** do apoio/medida. **Direitos/deveres:** morar, contratar, votar se proprietária, acessibilidade razoável em zonas comuns.
- **Dinheiro:** como qualquer titular/ocupante; apoio não vira devedor salvo assume.
- **Acesso/voto:** credencial própria; acompanhante/cuidador como S15/S20. Voto da pessoa proprietária, com apoio se ela pedir.
- **Dados:** saúde/deficiência são dados sensíveis (Ley 1581); coletar só necessidade de acessibilidade com autorização.
- **Risco:** família/administrador tratar adulto como incapaz e revogar acesso. → Presunção de capacidade no produto; qualquer limitação exige evidência judicial e alcance exato.

#### S30. Separação/divórcio, atribuição de moradia, medida de proteção por violência intrafamiliar
- **Base:** direito de família; Ley 294 de 1996 e normas de violência intrafamiliar; medida de proteção pode ordenar saída/afastamento e atribuir uso da moradia. **Autoriza:** acordo dos cônjuges/companheiros ou juiz/comissaria conforme caso.
- **Evidência:** acordo, sentença/medida vigente — documento restrito. **Vigência:** da medida/acordo; pode ser temporária e revisável.
- **Direitos/deveres:** quem fica mora com segurança; quem sai retira pertences conforme ordem; filhos conforme guarda (S27).
- **Dinheiro:** expensas continuam da unidade/titular; acerto entre ex-cônjuges não paralisa cobrança da copropiedad. Danos conforme autor/ordem.
- **Acesso/voto:** credencial de quem deve sair é revogada **com base na ordem/acordo**, com protocolo seguro e sem revelar novo endereço/rotina da vítima. Voto segue titularidade/poder, não quem ficou na casa.
- **Dados:** sigilo máximo; portería recebe instrução operacional (“não autorizar X, chamar administrador/autoridade”) sem detalhes do caso.
- **Risco/lacuna:** app notificar agressor de cada entrada da vítima. → Modo de segurança: suprimir notificações cruzadas, mascarar unidade/horários, auditoria de quem consultou.

#### S36. Morte do ocupante (arrendatário/comodatário/hóspede), unidade com pertences e animais
- **Base:** contrato e sucessão do ocupante; Ley 820 e Código Civil conforme vínculo. **Autoriza:** herdeiros/família e arrendador/proprietário para entrega. **Evidência:** certidão de óbito quando disponível, inventário de pertences, responsável familiar.
- **Vigência:** transição curta e humana até entrega. **Direitos/deveres:** família retira pertences/animais, unidade é preservada, ninguém entra a vasculhar.
- **Dinheiro:** canon/expensas até terminação/entrega conforme contrato/lei; depósito de garantia não existe em vivienda (S10), acerto por danos provados.
- **Acesso/voto:** credencial do falecido expira; familiar autorizado entra acompanhado/registrado para retirada. Sem voto.
- **Dados:** óbito e família com sigilo; sem comunicado a vizinhos com detalhes.
- **Risco:** animal preso, pertences descartados, cobrança automática à família. → Checklist de emergência (animal, medicamentos, documentos), prazo de guarda de pertences, contato humano.

#### S40. Moradia do porteiro/administrador/empregado da copropiedad e unidade da pessoa jurídica
- **Base:** unidade pode ser bem comum/privado da pessoa jurídica ou arrendada para moradia de empregado; relação trabalhista + ocupação derivada. **Autoriza:** assembleia/administrador conforme RPH e contrato de trabalho. **Evidência:** título da unidade, contrato, designação.
- **Vigência:** enquanto durar função/moradia pactuada. **Direitos/deveres:** empregado mora com privacidade fora do turno; copropiedad mantém unidade; família co-residente conforme pacto.
- **Dinheiro:** expensas conforme estrutura (bem comum não gera “inquilino” fictício); serviços conforme pacto trabalhista transparente.
- **Acesso/voto:** credencial de residente + credencial laboral separadas; sem voto por morar/trabalhar.
- **Dados:** rotina familiar não é vigiada por consejo/vizinhos.
- **Risco:** demissão = expulsão no mesmo dia e conflito na portería. → Transição de moradia separada do término laboral, com prazo e entrega assistida.

## 5. Matriz resumida por ramo (leitura rápida para produto)

| Pergunta | Ramo 1 — Proprietários | Ramo 2 — Inquilinos | Fora dos dois ramos |
|---|---|---|---|
| Quem autoriza o vínculo? | Registro/título; assembleia só quanto a destinação/RPH | Proprietário ou quem tem faculdade de ceder gozo | Responsável pelo título, empregador, outorgante ou autoridade, conforme motivo (a)–(d) |
| Evidência-mãe | Folio/escritura/certificado (fidúcia, PJ, sucessão) | Contrato/título derivado + autorização de quem cede | Declaração do responsável, poder, ordem ou fato registrado |
| Expensas perante copropiedad | Devedor estrutural, mesmo vazio | Solidário nas ordinárias como tenedor; interno por contrato | Em regra não é devedor estrutural; responde por danos próprios |
| Voto em assembleia | Sim, por coeficiente (um por unidade) | Não por ocupar; só com poder do proprietário | Não, salvo apoderado com poder válido (vota pelo proprietário) |
| Acesso portería/zonas | Pleno conforme RPH | Residente conforme RPH e prazo do título | Temporário/operacional, com expiração |
| Encerramento | Transferência/extinção do direito, registrada | Fim do título + entrega; retirada forçada só por autoridade | Fim da visita/mandato/trabalho/evento, com transição humana |
| Erro típico a evitar | Apagar dono ausente; voto duplicado de comuneros | Tratar hóspede de 2 noites como devedor de expensas; inquilino eterno sem prazo | Tratar visitante como morador; empregado como inquilino; menor/estrangeiro como categoria de ocupação |

## 6. Locação curta / vivienda turística — seção específica e cuidadosa

### 6.1 O que é, em direito colombiano
Não existe “lei do Airbnb”. Existe **vivienda turística / hospedaje**: arrendar ou subarrendar imóvel, próprio ou de terceiro, **por períodos inferiores a 30 dias**, com ou sem serviços complementares, inclusive por intermediário (Ley 1101 de 2006, art. 3 par., na redação da Ley 2068 de 2020, art. 37). Presume-se prestador turístico quem aparece arrendando mais de um imóvel nessas condições. Contrato de hospedaje é distinto do arrendamiento de vivienda: não se aplicam teto de canon, reajuste por IPC nem pré-avisos da Ley 820; aplicam-se normas de turismo, consumidor, RPH e POT.
- **<30 dias:** turismo (RNT, TRA, SIRE, parafiscal/tributos). **≥30 dias destinados a moradia:** Ley 820, mesmo mobiliado, mesmo anunciado em plataforma. **Fatiar moradia em 29+29** é S37.
- Canal não decide: Airbnb, Booking, Vrbo, WhatsApp ou direta têm a mesma natureza jurídica. O que muda é dever da plataforma de reserva (exigir/exibir RNT e retirar anúncio sem RNT ativo, Ley 2068 art. 38 e Decreto 1836 de 2021).

### 6.2 Quando pode ser proibida ou limitada — e quando não pode
**Pode proibir/limitar validamente quando:**
1. **RPH registrado** fixa destinação exclusivamente residencial ou proíbe expressamente vivienda turística/hospedaje, ou a autoriza com condições (unidades/pisos específicos, capacidade, registro prévio de hóspedes, horários de check-in, uso de zonas, parqueadero, animais, ruído). Reforma do RPH para mudar destinação exige **70% dos coeficientes** (Ley 675 art. 46), escritura pública e registro para oponibilidade a terceiros/compradores.
2. **POT/uso do solo municipal** não permite uso turístico/comercial na zona ou exige uso misto/licença — regra municipal soma-se ao RPH, não é substituída por ele. Medellín, Cartagena, Bogotá etc. têm regras próprias: o produto deve guardar município + fonte, sem presumir regra nacional única de zoneamento.
3. **Título do ocupante não permite:** arrendatário/comodatário sem autorização expressa não pode subarrendar por dias (Ley 820 art. 17); usufrutuário/fiduciária/operador só dentro do seu título/contrato.
4. **Convivência e segurança:** RPH/assembleia pode regular operação com proporcionalidade (identificação de hóspedes, capacidade, silêncio, zonas), e sancionar descumprimento com devido processo e tetos da Ley 675.

**Não pode, ou é juridicamente frágil:**
1. Circular do administrador, ata com maioria simples (51%) ou decisão de consejo **criando** proibição de destinação sem reformar RPH com 70% e registro. Pode haver regra operacional de convivência válida sem 70%, mas não mudança de destinação disfarçada.
2. Proibir **arrendamento de longo prazo** ou cessão em geral: RPH não pode proibir enajenar/gravar nem limitar/proibir cessão a qualquer título (Ley 675 art. 5 par. 4). Regular destinação turística ≠ proibir alugar por meses/anos.
3. Aplicar proibição nova de forma retroativa e sumária a quem já operava com RPH que autorizava, sem transição/devido processo — reforma vale para frente conforme registro e direitos adquiridos discutíveis; produto deve versionar RPH com data de vigência e não reescrever passado.
4. Discriminar hóspedes por nacionalidade, família, deficiência etc., reter documento, barrar entrada com violência, cortar serviços ou expor lista de unidades/hóspedes como pressão.
5. Cobrar “multa por noite” ou taxa turística da copropiedad sem base em RPH/módulo de contribuição válido. Maior desgaste pode fundamentar módulo diferenciado aprovado corretamente; não fundamenta penalidade automática por reserva.

**Silêncio do RPH:** é o caso mais litigioso. Para RNT, o prestador em PH deve **declarar que o RPH autoriza** a vivienda turística (Decreto 1074 art. 2.2.4.1.2.2 num. 8, via Decreto 1836). Sem autorização expressa, declarar que ela existe é falso; sem proibição expressa, dizer que a assembleia “já proibiu” também é falso. Regra de produto: estado `destinación_turística: autorizada | prohibida | no_expresa_en_RPH`, com cláusula/fonte anexada. Estado “não expressa” gera fluxo de regularização (consulta ao RPH completo, proposta de reforma 70%), nunca selo de legalidade nem bloqueio de visitante legítimo.

### 6.3 RNT e obrigações do anfitrião/operador
1. **RNT prévio e obrigatório** antes de operar/anunciar, gratuito, perante câmara de comércio/Confecámaras, por prestador/estabelecimento conforme norma vigente; **renovação anual 1 jan–31 mar**, sob pena de suspensão automática e reativação onerosa (Decreto 1074 arts. 2.2.4.1.2.1, 2.2.4.1.3.1). Número de RNT exibido em anúncios.
2. **Declaração de autorização do RPH** quando em PH (acima) e cumprimento de uso do solo.
3. **Registro mercantil** quando o prestador é comerciante; código de conduta de prevenção de exploração sexual de menores (Ley 679/1336); capacidade técnica/operativa e demais requisitos do formulário RNT.
4. **TRA por hóspede** (Ley 2068 art. 22): registro de alojamento como prova do hospedaje e fonte estatística; e **SIRE** para hóspede estrangeiro (Migración Colombia). Menor desacompanhado só com autorização de pai/mãe/tutor.
5. **Informação verdadeira ao consumidor**, preço total, condições de cancelamento, segurança da unidade, atendimento de PQR; póliza de responsabilidade civil quando exigida por norma/contrato/RPH — produto registra vigência, sem afirmar cobertura.
6. **Convivência:** entregar RPH/regras ao hóspede antes do check-in, identificar ocupantes, respeitar capacidade, responder por danos/ruído e retirar hóspede só por meios legais.
7. **Plataformas de reserva** devem inscrever-se no RNT, exibir RNT do prestador, abster-se de publicar/retirar anúncios sem RNT ativo ou a pedido de autoridade, entregar informação a autoridades e pagar parafiscal sobre sua comissão (Ley 2068 art. 38; Decreto 1836). **GestiaPH não é plataforma de reserva** salvo se um dia vender reserva: se só faz gestão de copropiedad, não assume dever de Airbnb — mas também não deve facilitar operação que sabe proibida (ver 6.6).

### 6.4 Quem é o prestador quando há operador/inmobiliaria/arrendatário
Proprietário que aluga direto, arrendatário autorizado que subaluga por dias e operador profissional podem ser prestadores para RNT/tributos, conforme quem oferece e cobra. Contrato de operação deve dizer quem tem RNT, quem faz TRA/SIRE, quem recebe, quem responde perante copropiedad e quem paga tributos. Perante a copropiedad, **proprietário continua respondendo estruturalmente** e anfitrião/operador responde pela operação — sistema registra os três papéis separados.

### 6.5 Tributos e parafiscal (relevantes, sem virar consultoria fiscal)
- **Contribuição parafiscal de turismo (Fontur):** 2,5 por mil dos ingresos operacionales, liquidação trimestral, a cargo do prestador e **não transferível ao usuário** como rubrica; viviendas turísticas entram como aportantes nos termos da Ley 1101 art. 3, modificado pela Ley 2068 (e ajustes posteriores, ex.: Ley 2294 de 2023). Limiares/exceções e base exata devem ser confirmados na norma vigente à época da liquidação — produto não calcula parafiscal sem módulo fiscal validado.
- **IVA:** hospedaje/alojamento turístico é serviço gravado em regra (tarifa geral), enquanto arrendamento de vivienda por meses é excluído; responsabilidade de IVA da pessoa natural depende de condições do Estatuto Tributario (ingresos, estabelecimentos etc.). Plataforma/operador fatura IVA da sua comissão/gestão.
- **Renda/retenções/ICA:** ingresos de hospedaje são renda do prestador; retenções por plataformas/pagadores e ICA municipal conforme município/atividade. RUT e faturação eletrônica quando aplicável.
- **O que a copropiedad não é:** não arrecada tributo do anfitrião, não emite fatura da estadia, não retém parafiscal. Expensas da unidade são outra obrigação (S16).
- Copy es-CO segura: “Verifique sus obligaciones tributarias y de RNT con su contador o abogado. GestiaPH registra la evidencia; no certifica el cumplimiento.”

### 6.6 O que a plataforma GestiaPH pode / não pode exigir
**Pode (e deve) exigir para habilitar fluxo de hóspede turístico:**
- Declaração de destinação do RPH com fonte (cláusula/ata/escritura registrada) e estado autorizado/proibido/não expresso.
- Número de RNT, titular do RNT e data de renovação; alerta 1 jan–31 mar; suspender *credencial de hóspede turístico* se RNT vencido e RPH exige — com aviso e canal de regularização, sem barrar morador.
- Identidade dos hóspedes, datas, capacidade, responsável 24h, aceite de regras de convivência; registro para portería com expiração.
- Evidência de faculdade quando anfitrião não é proprietário (autorização expressa, contrato de operação).
- Trilha de auditoria, denúncia fundamentada e devido processo para sanção da copropiedad.

**Não pode:**
- Declarar legalidade (“Airbnb permitido en su edificio”) a partir de upload de RNT ou de silêncio do RPH; RNT não cura RPH que proíbe, e RPH que autoriza não cura falta de RNT/POT.
- Exigir documento/dado desproporcional do hóspede (renda, estado civil, motivo da viagem, biometria como única via), reter cédula/passaporte, ou expor hóspedes a vizinhos.
- Cobrar multa/taxa por reserva sem base em RPH válido, debitar automaticamente, cortar acesso/serviços como sanção, ou “despejar” hóspede.
- Reportar a autoridade com dados além do legalmente exigido, nem usar denúncia como ranking público de unidades.
- Ensinar evasão: contratos de 29 dias, RNT de outra unidade, hóspede cadastrado como “familiar” para burlar RPH.

### 6.7 Fluxo mínimo pronto para desenvolvimento (locação curta)
`Unidad → destinación_turística (fuente RPH + fecha vigencia) → anfitrión/operador (facultad) → RNT (número, titular, renovación) → reserva (huéspedes, fechas, capacidad) → credencial temporal → check-in/out → TRA/SIRE (responsable: prestador) → incidentes/daños con debido proceso → cierre y expiración de datos de huésped.`
Estados de bloqueio proporcionais: sem RPH autorizado ou sem RNT vigente, o fluxo turístico não emite credencial de hóspede; moradia do proprietário/inquilino de longo prazo **não** é afetada por esse bloqueio.

## 7. Desenho de produto derivado do catálogo (pronto para desenvolvimento)

### 7.1 Modelo conceitual mínimo
- `Persona` (natural/jurídica) ≠ `VínculoOcupación` (ramo, tipo S01–S40, unidade, início/fim previsto/fim real, estado) ≠ `Titularidad` (domínio/direito real, percentual, folio) ≠ `Presencia` (check-in/out, visita). Uma pessoa, vários vínculos; uma unidade, vários vínculos simultâneos com papéis distintos.
- `Evidencia` (tipo, fonte, data, validade, nível: declarado/documentado/verificado, arquivo restrito) ligada ao vínculo; `Autorización` (quem autorizou, alcance, revogação); `Responsable` por vínculo (quem responde perante copropiedad); `PagadorPactuado` separado de `DeudorLegal`.
- `ReglaCopropiedad` versionada: RPH, destinação turística, capacidade, zonas, sanções — sempre com fonte e vigência, nunca regra solta sem origem.
- Auditoria imutável de criação/revogação de acesso, consulta a documento e mudança de estado jurídico; RLS por copropiedad/tenant e por papel.

### 7.2 Estados e transições que não podem faltar
`vigente → por_vencer → vencido_tolerado | renovado | en_entrega → cerrado`; desvios: `en_disputa`, `en_verificación`, `sucesión_en_trámite`, `restitución_en_curso`, `medida_de_protección`. Vencimento **alerta**, não apaga moradia; encerramento exige entrega/ordem/extinção evidenciada conforme tipo.

### 7.3 Permissões (resumo testável)
- Portería: ver autorizados vigentes (nome, unidade, foto se autorizada, fim), registrar entrada/saída; **não** ver contrato, documento completo, dívida, processo, nacionalidade, parentesco.
- Vizinho: ver atas/orçamento/regras; **não** ver ocupantes, hóspedes, visitas, placas ou dívidas identificáveis além do que lei/RPH permitirem com devido processo.
- Proprietário: ver vínculos/evidências da sua unidade e cobranças; **não** ver rotina/visitas do inquilino.
- Inquilino/ocupante: ver seu vínculo, cobranças que lhe imputam, regras, canal de petição/defesa; **não** ver dados de outros ocupantes da unidade além do necessário à co-residência.
- Administrador: ver evidência necessária da copropiedad, com auditoria; consejo: casos necessários, sem navegação livre por documentos.
- Plataforma: metadados e suporte com acesso just-in-time auditado; sem leitura casual de documentos de ocupação.

### 7.4 Alertas e automações permitidas / proibidas
- **Permitidas:** vencimento de contrato/RNT/poder, renovação RNT 1 jan–31 mar, estadia cruzando 30 dias, credencial expirada, lista institucional sem confirmação mensal, prazo policial de 4 meses em ocupação irregular, revisão de sucessão/usufruto vitalício.
- **Proibidas:** multa automática, bloqueio de entrada de morador por mora, corte de serviço, exposição de moroso/hóspede, revogação de familiar/empregado sem transição quando há disputa, notificação cruzada em medida de proteção.

### 7.5 Copy es-CO de referência
- “Registre quién ocupa la unidad y con qué título. Propietario, arrendatario y huésped tienen derechos distintos.”
- “El voto en asamblea corresponde al propietario, según su coeficiente. Ocupar la unidad no otorga voto.”
- “Estadía menor de 30 días: vivienda turística. Verifique reglamento de propiedad horizontal, RNT y uso del suelo.”
- “No retenga documentos de identidad en portería. Registre solo los datos necesarios para el acceso.”
- “Vencido el plazo, el acceso no se cierra automáticamente. Registre la entrega o la orden de la autoridad competente.”

### 7.6 Lacunas que ficam como decisão de produto/jurídico (não escondidas)
1. Limiar de hóspede de residente que vira co-residente (proposta: revisão aos 30 dias, sem expulsão automática).
2. Capacidade máxima por unidade: depende de RPH, norma de segurança e POT — parametrizar por copropiedad, não fixar número nacional inventado.
3. Verificação automática de folio/RNT em fonte oficial: depende de integração/convênio; até lá, nível de evidência honesto.
4. Cota/módulo diferenciado para uso turístico: só com RPH válido; produto oferece cálculo, não cria a cobrança.
5. Retenção de registros de visitante/hóspede: definir por finalidade e norma, com expiração automática e exceções por incidente/processo.
6. Projeto de decreto de RNT em discussão (2025–2026) pode endurecer verificação documental e deveres de plataformas: monitorar MinCIT e versionar regra, sem tratar projeto como norma vigente.

## 8. Fontes principais (URLs)

**Oficiais / texto normativo**
- Ley 675 de 2001 (Secretaría del Senado): http://www.secretariasenado.gov.co/senado/basedoc/ley_0675_2001_pr001.html
- Sentencia C-318 de 2002 (moradores não proprietários, petição/ser ouvidos, limites do regulamento): http://www.secretariasenado.gov.co/senado/basedoc/c-318_2002.html
- Ley 820 de 2003 (Minvivienda, PDF): https://minvivienda.gov.co/sites/default/files/normativa/0820%20-%202003.pdf
- Ley 2068 de 2020 (Gestor Normativo, Función Pública): https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=172558&q
- Ley 1101 de 2006 (MinCIT): https://www.mincit.gov.co/ministerio/normograma-sig/procesos-misionales/facilitacion-del-comercio-y-defensa-comercial/leyes/ley-1101-de-2006-2.aspx
- Ley 1101 de 2006 (Gestor Normativo): https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=22241
- Decreto 1836 de 2021 — RNT e plataformas (PDF do Gestor Normativo): https://www.cchuila.org/wp-content/uploads/9.-Decreto_1836_de_2021-PUBLICADO.pdf
- MinCIT, resposta sobre renta corta/RNT e regulamento de PH (2026): https://www.mincit.gov.co/servicio-ciudadano/contactenos-y-pqrsd/informes-de-gestion/respuestas-a-derechos-de-peticion-anonimos/pqrsd-radicadas-como-anonimas-con-destinatario/vigencia-2026/2-2026-013436.aspx
- Ley 675 de 2001 (compilação distrital de Bogotá): https://compilacionjuridica.shd.gov.co/compilacion/docs/ley_0675_2001.htm

**Guias secundárias usadas só para cotejo (não substituem texto oficial)**
- Airbnb, informação para anfitriões na Colômbia (requisitos RNT, Decreto 1074 art. 2.2.4.1.2.2): https://es.airbnb.com/help/article/3112
- Andavo, edifício que não permite arriendo por dias (RPH, 70%, RNT): https://andavo.com.co/administrar-mi-propiedad/guias/si-tu-edificio-no-permite-arriendo-por-dias
- Asambleas.click, Airbnb em PH e maioria de 70%: https://asambleas.click/blog/airbnb-arriendo-por-dias-propiedad-horizontal.html
- Colombia House, renta corta e linha dos 30 dias: https://www.colombiahouse.com.co/blog/renta-corta-pereira/
- Colombia House, restituição de imóvel arrendado (CGP art. 384): https://www.colombiahouse.com.co/blog/restitucion-inmueble-arrendado-pereira/
- Gerencie, ocupação de fato e querella policial (Ley 1801, 4 meses): https://www.gerencie.com/como-sacar-a-una-persona-de-una-casa-que-no-es-suya.html
- Portea, dados pessoais, câmeras e visitantes em conjuntos (Ley 1581): https://www.portea.com.co/blog/datos-personales-camaras-visitantes-conjuntos/
- El Colombiano, projeto de decreto de RNT (projeto, não norma vigente): https://www.elcolombiano.com/negocios/reforma-registro-nacional-turismo-airbnb-hoteles-colombia-CK38546260

> Verificação recomendada antes de cada release que toque regra jurídica: texto vigente no Gestor Normativo/Secretaría del Senado, RPH registrado da copropiedad-piloto, POT do município-piloto e estado do projeto de decreto de RNT no MinCIT.

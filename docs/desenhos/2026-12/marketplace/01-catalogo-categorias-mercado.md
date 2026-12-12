# GestiaPH Marketplace de fornecedores — 01 · Catálogo, categorias e mercado

**Frente 1 (FDE C + System Designer C)** · Coordenação: Lume · Data: 2026-12-12 · Mercado: Colômbia, propiedad horizontal (Ley 675 de 2001)
**Base interna:** `gestiaph-time-papeis.md`, `gestiaph-administradoras-servicos-relatorio.md` (88 serviços, 0 completos, M43 portal de proveedor 70%, M27 marketplace 25%), `gestiaph-manutencao-preventiva-relatorio.md` (42 equipos, 554 eventos/ano num conjunto real), `gestiaph-top10-administradoras-relatorio.md` (mercado fragmentado, campeões regionais, preço quase nunca público).

> **Regra de honestidade deste documento:** preço só aparece com fonte citada. Onde não foi encontrada fonte pública auditável nesta rodada, o ticket está marcado **SF (sem fonte)** — não é estimativa disfarçada; é uma lacuna a preencher com cotações reais do piloto. O mesmo vale para licença: "sem licença setorial localizada" significa que a busca não encontrou regime específico, não que ele não exista em norma municipal.

## Resposta curta

O marketplace B2B de fornecedores não é uma loja: são **três mercados diferentes** sob um teto — (1) **consumíveis de reposição** (compra semanal/mensal, comparável por SKU, onde a compra coletiva ganha), (2) **contratos de gente e de sistema** (vigilância, aseo, ascensores: mensal, licenciado, troca rara e traumática) e (3) **projetos e emergências** (obras, impermeabilização, corretivas: cotação por escopo, garantia e evidência mandam). Misturar os três na mesma vitrine genérica é o caminho mais curto para o marketplace vazio. O catálogo abaixo tem **64 categorias (28 de insumos + 36 de serviços de empresa)**, cada uma com unidade de compra comparável, recorrência, ticket (com fonte ou SF) e gate legal colombiano. A estratégia FDE é: **uma cidade, uma administradora âncora, poucas categorias líquidas primeiro** — consumíveis + serviços frequentes de baixo gate — e só depois os contratos licenciados e os projetos.

## Princípios de desenho da taxonomia (System Designer)

1. **Categoria ≠ SKU ≠ serviço.** Categoria é a prateleira (ex.: I03 químicos de piscina); SKU é o item comparável (cloro granulado 45 kg, marca X); serviço é o contrato/ordem (S12 operação de piscina). O marketplace precisa dos três objetos, com unidades distintas.
2. **Toda categoria declara 5 atributos de transação:** tipo (spot / contrato recorrente / projeto / emergência), unidade comparável, raio de atendimento, evidência de fechamento (foto, certificado, acta) e **gate legal** (duro = sem licença não lista; médio = credencial do profissional/equipe; baixo = registro mercantil + SG-SST genérico).
3. **Gate duro bloqueia a listagem, não só avisa.** Vigilância sem licença SuperVigilancia, fumigação sem conceito sanitário, certificação de ascensor sem acreditação ONAC: a empresa nem aparece. É o que separa marketplace verificado de diretório.
4. **Unidade comparável é o produto.** Sem unidade (puesto 24h/mês, m²/mês, visita, galão, kg), não há comparação, não há compra coletiva, não há preço de referência futuro. A coluna "unidade" abaixo é requisito de dados, não enfeite.
5. **Recorrência manda na liquidez.** Categoria semanal/mensal gera transação e hábito; categoria anual (certificação, póliza) gera agenda e alerta. As duas valem, mas só a primeira sustenta o arranque.

**Âncoras de preço com fonte (usadas nas tabelas):**
- **SMMLV 2026 = COP 1.750.905** + auxilio de transporte COP 249.095 [F1]. Serve como *piso laboral* de qualquer serviço com gente em tempo integral — não é preço de mercado.
- **Vigilância:** tarifa mínima regulada, posto 24h/30 dias desde 15-jul-2026 = COP 19.306.879 sem arma / 19.664.414 com arma, antes de IVA e da prima de seguro de vida (Circular Externa 20251300000115CS da SuperVigilancia) [F2]. Abaixo disso é ilegal, inclusive para quem contrata.
- **Combustível (dez/2026, referência oficial):** ACPM médio COP 11.320/galão nas 13 cidades principais (Bogotá 11.616); gasolina corriente média COP 15.886/galão [F3].
- **Administração delegada:** sem percentual legal; único preço público entre as 10 maiores: 10% do orçamento, mínimo 1,5 SMMLV + IVA (Abelardo Yepes) [interno: top10]. Referência histórica de 5–10% citada no relatório de serviços [interno].
- **Software PH:** âncora publicada de ~COP 1.000–1.600/unidade/mês [interno: serviços].

---

## 1. Catálogo de insumos (28 categorias)

| ID | Categoria (escopo) | Unidade de compra | Recorrência típica | Ticket CO | Exigência legal / licença (CO) |
|---|---|---|---|---|---|
| I01 | Limpeza: químicos (desengraxante, desinfetante, cera, removedor) | Galão / caneca 20 L / kg | Semanal–mensal | SF | **Médio.** Registro sanitário INVIMA do produto de aseo de uso doméstico (Decreto 1545/1998) [F4]; ficha de segurança (SDS) e SG-SST no manuseio [F5] |
| I02 | Higiene e descartáveis (papel higiênico, toalha, sabão, sacos de lixo, luvas descartáveis) | Caixa / fardo / rolo | Semanal | SF | **Baixo.** Sem licença setorial localizada; registro mercantil, RUT, fatura eletrônica DIAN |
| I03 | Piscina: químicos e testes (cloro, pH, alguicida, floculante, kit DPD) | Kg / galão / kit | Semanal–quinzenal (uso) | SF | **Médio.** Água sob Ley 1209/2008 e regulamentação sanitária (parâmetros, registro de controle) [F6]; produto com registro sanitário; manuseio com EPP/SDS [F5] |
| I04 | Jardinería: insumos (plantas, grama, terra, fertilizante, ferramentas leves) | m² / unidade / bulto | Mensal–sazonal | SF | **Baixo–médio.** Fertilizante/plaguicida com registro (ICA/INVIMA conforme uso); poda/tala é serviço com permissão (S05) [F7] |
| I05 | Ferragens e cerraduras (fechaduras, dobradiças, parafusos, cadeados) | Unidade / kit | Spot (corretiva) | SF | **Baixo.** Sem licença setorial localizada |
| I06 | Elétrica e iluminação (lâmpadas, luminárias, cabos, breakers, tomadas) | Unidade / metro / rolo | Mensal + spot | SF | **Médio.** Produto elétrico sob RETIE: certificado de conformidade de produto por organismo acreditado ONAC quando o produto é objeto do regulamento [F8] |
| I07 | Hidráulica e sanitária (tubos, válvulas, grifería, bombas de descarga, vedantes) | Unidade / metro | Spot–mensal | SF | **Baixo.** Sem licença setorial localizada; instalação por pessoal competente (SG-SST) [F5] |
| I08 | EPP (luvas, botas, óculos, máscaras, arnês, capacete) | Unidade / par / kit por cargo | Mensal + reposição | SF | **Médio.** EPP conforme risco, sem custo ao trabalhador (Ley 9/1979 art. 122; SG-SST Decreto 1072/2015) [F5][F9]; trabalho em altura exige sistema certificado (Res. 4272/2021) [F5] |
| I09 | Uniformes e dotação (vestido de labor + calçado) | Kit por trabalhador | **3×/ano** (30-abr, 31-ago, 20-dez) | SF | **Médio.** Dotação obrigatória a quem ganha ≤2 SMMLV com >3 meses: par de sapatos + vestido de labor cada 4 meses (CST art. 230) [F9] |
| I10 | Papelaria e escritório (papel, tinta/toner, pastas, selos) | Resma / caixa / unidade | Mensal | SF | **Baixo.** Sem licença setorial localizada |
| I11 | Combustível e lubrificantes (ACPM planta, gasolina, óleo, graxa) | Galão | Mensal (teste planta) + emergência | **ACPM ~COP 11.320/galão médio dez/2026** [F3] | **Duro (distribuição).** Combustível só via distribuidor/estação autorizada; armazenamento e transporte sob normas de segurança e ambientais — verificar norma local antes de listar entrega a granel (SF normativo nesta rodada) |
| I12 | Peças de ascensor e portões (cabos, roldanas, placas, sensores, motores) | Unidade / kit por equipo | Spot + preventiva | SF | **Médio.** Peça original/compatível do fabricante; instalação e manutenção por empresa especializada; certificação anual é S08 [F10] |
| I13 | Peças de bombas e hidroneumático (selos, impulsores, tanques, pressostatos) | Unidade / kit | Spot + preventiva | SF | **Baixo–médio.** Sem licença de venda localizada; instalação competente + SG-SST [F5] |
| I14 | Sinalização e evacuação (placas, rotas, extintor signs, fotoluminescente) | Unidade / m² | Anual + projeto | SF | **Médio.** Sinalização faz parte do sistema de proteção contra incêndio (NSR-10 Título J; Ley 1575/2012) [F11] |
| I15 | Mobiliário de zonas comuns (salão, piscina, lobby, parque) | Unidade / conjunto | Projeto (anual+) | SF | **Baixo.** Sem licença setorial localizada; compra com garantia e inventário (M23) |
| I16 | Tecnologia: CCTV, citofonía, controle de acesso (câmeras, DVR/NVR, citófonos, leitores, torniquetes) | Unidade / ponto instalado | Projeto + reposição | SF | **Médio.** Imagem é dado pessoal: Ley 1581/2012, aviso de videovigilância, finalidade e retenção [F12]; se houver monitoramento por terceiros, ver S27/gate de vigilância [F13] |
| I17 | Tintas, impermeabilizantes e materiais de obra (cimento, areia, drywall, vedantes) | Galão / m² / bulto | Projeto | SF | **Baixo–médio.** SDS/SG-SST [F5]; resíduo de obra (RCD) com gestor autorizado (Res. 472/2017) [F14] |
| I18 | Vidro, alumínio e metalurgia (vidros, esquadrias, grades, corrimãos) | m² / unidade instalada | Spot + projeto | SF | **Baixo.** Sem licença setorial localizada; trabalho em altura quando aplicável [F5] |
| I19 | Extintores e peças RCI (extintores, mangueiras, gabinetes, sprinklers, detectores) | Unidade / ponto | Anual + reposição | SF | **Médio.** Sistema sob NSR-10 Título J, NFPA 10/25 como referência técnica e inspeção anual de bomberos (Ley 1575/2012 art. 42) [F11] |
| I20 | Parqueadero (demarcação, topes, espelhos, cones, barreiras) | m² / unidade / vaga | Anual + projeto | SF | **Baixo.** Sem licença setorial localizada; regulamento interno da copropiedade manda no uso |
| I21 | Amenidades: playground, ginásio, quadras (peças, redes, pisos) | Unidade / m² | Anual + spot | SF | **Baixo–médio.** Sem licença específica localizada; segurança do equipamento e SG-SST na instalação [F5] |
| I22 | Tratamento de água (filtros, membranas, sal, UV, dosadores) | Unidade / kg / cartucho | Mensal–trimestral | SF | **Médio.** Água potável sob Decreto 1575/2007; tanque lavado/desinfetado no mínimo cada 6 meses [F15] |
| I23 | HVAC: peças e refrigerante (filtros, compressores, gás) | Unidade / kg | Trimestral + spot | SF | **Médio.** Manuseio de refrigerante e trabalho elétrico por pessoal competente; RETIE quando aplicável [F8]; resíduo perigoso com gestor (RESPEL) [F14] |
| I24 | Ferramentas e maquinaria (compra e locação: andaimes, hidrolavadora, cortador) | Unidade / dia de locação | Spot–mensal | SF | **Médio.** Andaime/altura sob Res. 4272/2021 e SG-SST do contratista [F5] |
| I25 | Resíduos: contenedores, shut, reciclagem (bins por cor, compactador) | Unidade / litro | Projeto + reposição | SF | **Médio.** Separação por código de cores (Res. 2184/2019) e serviço público de aseo (Decreto 1077/2015) [F14] |
| I26 | Primeiros socorros e DEA (botiquín, desfibrilador, macas, oxigênio) | Kit / unidade | Semestral (reposição) | SF | **Médio.** Dotação de emergência ligada a piscina (Ley 1209) [F6] e plano de emergências SG-SST [F5]; DEA com manutenção e pessoal treinado — norma específica SF nesta rodada |
| I27 | Tecnologia de escritório (computadores, impressora, rede, UPS, licenças) | Unidade / licença-mês | Anual + spot | SF | **Baixo.** Sem licença setorial localizada; dados sob Ley 1581/2012 [F12] |
| I28 | Energia: painéis, baterias, carregador de veículo elétrico (hardware) | kWp / unidade instalada | Projeto | SF | **Duro (instalação).** Instalação elétrica sob RETIE com certificação plena nos casos exigidos e organismo acreditado ONAC [F8] |

## 2. Catálogo de serviços de empresa (36 categorias)

| ID | Categoria (escopo) | Unidade de compra | Recorrência típica | Ticket CO | Exigência legal / licença (CO) |
|---|---|---|---|---|---|
| S01 | Vigilância fixa/móvel (com/sem arma, canino) | **Puesto 24h/30 dias** (ou turno proporcional) | Contrato mensal (12 meses) | **COP 19.306.879/mês sem arma; 19.664.414 com arma** (desde 15-jul-2026, antes de IVA e prima) [F2] | **Duro.** Licença SuperVigilancia (Decreto Ley 356/1994 art. 3); tarifa mínima obrigatória [F13][F2] |
| S02 | Conserjería / portería-recepção (sem função de vigilância) | Puesto/mês ou turno | Contrato mensal | Piso laboral ≥1 SMMLV/pessoa-mês + encargos [F1]; preço final SF | **Médio.** Não pode exercer vigilância sem licença [F13]; contratação laboral/SG-SST [F5]. Fronteira conserje×vigilante é risco jurídico real — desenhar com Segurança |
| S03 | Aseo de zonas comuns (+ brigadas de aseo profundo) | Operário/mês ou m²/mês | Diário; contrato mensal | Piso laboral ≥1 SMMLV/operário-mês + encargos [F1]; preço final SF | **Médio.** Sem licença setorial localizada; SG-SST, dotação/EPP e seguridade social do pessoal [F5][F9] |
| S04 | Jardinería e rocería (corte, fertilização, irrigação) | m²/mês ou visita | Quinzenal–mensal | Piso laboral [F1] se equipe fixa; preço final SF | **Baixo–médio.** SG-SST [F5]; plaguicida só com registro e aplicador habilitado quando houver fumigação [F16] |
| S05 | Poda, tala e manejo de árvores | Árvore / intervenção | Anual + emergência | SF | **Duro (permissão).** Em Bogotá, autorização prévia da Secretaría Distrital de Ambiente para poda/tala em predio privado ou público (Decreto Distrital 646/2025, que substituiu o 531/2010); fora, autoridade ambiental local/CAR [F7] |
| S06 | Fumigação / controle de pragas | Visita / m² tratado | Mensal–trimestral | SF | **Duro.** Empresa aplicadora com licença/conceito sanitário da secretaria de saúde, assistente técnico profissional e carné de aplicador (Decreto 1843/1991) [F16] |
| S07 | Ascensores: manutenção preventiva/corretiva | Equipo/mês | Mensal | SF | **Médio.** Manutenção com periodicidade do fabricante/instalador; não substitui a revisão anual certificada [F10] |
| S08 | Certificação de transporte vertical e portas elétricas (inspeção) | Equipo/ano | **Anual** (Bogotá) | SF | **Duro.** Revisão geral anual com pessoa/empresa qualificada e acreditada ONAC, certificado visível (Acuerdo 470/2011 Bogotá; NTC 5926) [F10]. Fora de Bogotá, verificar norma municipal |
| S09 | Bombas e hidroneumático: manutenção | Sistema/mês ou visita | Mensal–trimestral | SF | **Baixo–médio.** Sem licença específica localizada; SG-SST e competência técnica [F5] |
| S10 | Planta elétrica e subestação: manutenção e provas | Equipo/visita ou contrato/ano | Mensal (teste) + anual | SF | **Duro (certificação).** RETIE (Res. 40117/2024, mod. 40284/2026): certificação plena e dictamen de organismo acreditado ONAC nos casos exigidos; revalidação 5/10/15 anos conforme tipo [F8] |
| S11 | RCI e extintores: inspeção, recarga, manutenção | Ponto/extintor/ano | Mensal (inspeção) + anual | SF | **Médio.** NSR-10 Título J + Ley 1575/2012 (inspeção/prova anual de bomberos); NFPA 10/25 como referência de frequência por componente [F11] |
| S12 | Piscina: operação e manutenção (química, filtros, registro) | Piscina/mês ou visita | Diária–semanal | Piso laboral [F1] se operador fixo; preço final SF | **Duro (operação).** Ley 1209/2008: água limpa/sã, parâmetros, registro, cerramento, alarmes; sanções incluem multa e fechamento [F6][interno: manutenção] |
| S13 | Salvavidas | Turno / dia / mês | Fins de semana, férias, eventos (conjuntos) | Piso laboral [F1]; preço final SF | **Duro (credencial).** Salvavidas certificado por instituição reconhecida/SENA, com RCP; em conjuntos, exigido fins de semana, férias escolares e eventos com menores [F6] |
| S14 | Tanques de água: lavado e desinfecção | Tanque/serviço | **Semestral** (mínimo) | SF | **Médio.** Decreto 1575/2007 art. 10: lavar/desinfetar no mínimo cada 6 meses em conjuntos; autoridade sanitária pode inspecionar [F15]. Em Bogotá, empresa com conceito sanitário (guia distrital citada em [F15]) |
| S15 | Gás: revisão periódica e manutenção de rede interna | Instalação/revisão | **Cada 5 anos** (revisão) + spot | SF (preço não regulado pela CREG) [F17] | **Duro.** Revisão periódica com organismo de inspeção acreditado ONAC ou distribuidora (Res. CREG 059/2012; regulamento técnico Res. MME 90902/2013) [F17] |
| S16 | Obras civis e reformas de zonas comuns | m² / projeto (AIU) | Projeto | SF | **Médio.** Licença de construção quando a obra exige; NSR-10; SG-SST risco V e alturas [F5]; RCD com gestor autorizado [F14] |
| S17 | Impermeabilização, cubiertas e fachadas | m² | Projeto (anual–quinquenal) | SF | **Médio.** Trabalho em altura certificado (Res. 4272/2021) [F5]; garantia escrita é requisito de marketplace, não de lei |
| S18 | Pintura (interior/exterior, demarcação) | m² | Projeto | SF | **Baixo–médio.** Alturas quando aplicável [F5]; resíduo de pintura/solvente como RESPEL [F14] |
| S19 | Contabilidade (PUC/NIIF, fecho, DIAN, exógena) | Conjunto/mês | Mensal | SF | **Duro (profissional).** Contador público com tarjeta profissional da Junta Central de Contadores para fe pública/dictamen (Ley 43/1990) [F18] |
| S20 | Revisoría fiscal | Conjunto/mês ou ano | Mensal/anual | SF | **Duro.** Obrigatória em uso comercial/misto; residencial potestativa salvo regulamento/assembleia (Ley 675 art. 56); deve ser contador público [F19][F18] |
| S21 | Jurídico (conceitos, tutelas, cobro jurídico, convivência) | Hora / caso / retainer-mês | Spot + retainer | SF | **Duro (profissional).** Advogado com tarjeta profissional do Consejo Superior de la Judicatura (Ley 1123/2007) [F20] |
| S22 | Seguros: intermediação, avalúo e gestão de sinistro | Póliza/ano (% prima) | Anual | SF (prima depende de valor segurado) | **Duro.** Póliza obrigatória incêndio/terremoto de bens comuns seguráveis (Ley 675 art. 15) [F19]; intermediação por intermediário autorizado/vinculado a seguradora vigiada — verificar registro SFC antes de listar (SF nesta rodada) |
| S23 | Administração delegada (empresa administradora) | Conjunto/mês | Contrato anual | **Exemplo público: 10% do orçamento, mín. 1,5 SMMLV + IVA** [interno: top10]; sem tarifa legal | **Médio.** Representação legal e funções do administrador (Ley 675 arts. 50–51) [F19]; sem licença nacional de administradora localizada — verificar registro municipal da copropiedade |
| S24 | HVAC e refrigeração: manutenção | Equipo/visita ou contrato | Trimestral | SF | **Médio.** Competência elétrica RETIE quando aplicável [F8]; refrigerante/RESPEL [F14] |
| S25 | Portões e portas elétricas: manutenção | Equipo/mês ou visita | Mensal–trimestral | SF | **Médio.** Manutenção do fabricante; revisão anual certificada entra em S08 (Bogotá) [F10] |
| S26 | CCTV/citofonía/acesso: instalação e manutenção | Ponto instalado / contrato-mês | Projeto + mensal | SF | **Médio.** Ley 1581/2012 (aviso, finalidade, acesso restrito) [F12]; instalação elétrica RETIE [F8] |
| S27 | Monitoramento remoto (alarmas/CCTV, central 24h) | Conjunto/mês | Mensal | SF | **Duro se for vigilância.** Serviço de vigilância/segurança privada só com licença SuperVigilancia [F13]; monitoramento puramente técnico sem função de vigilância: fronteira a validar com Segurança antes de listar |
| S28 | Resíduos: reciclagem, RESPEL, RCD, escombros | m³ / kg / viagem | Semanal–mensal + projeto | SF | **Duro (gestor).** RESPEL sob Decreto 1076/2015 (antes 4741/2005) e RCD sob Res. 472/2017: entrega a gestor/transportador autorizado com certificado [F14] |
| S29 | Desentupimento e redes (esgoto, caixas, gordura) | Visita / metro | Spot + semestral | SF | **Baixo–médio.** Sem licença específica localizada; espaço confinado/SG-SST quando aplicável [F5] |
| S30 | SG-SST, brigada e capacitação (plano, exames, cursos) | Conjunto/ano ou curso/pessoa | Anual + mensal | SF | **Duro (responsável).** SG-SST obrigatório (Decreto 1072/2015; padrões mínimos Res. 0312/2019: 7/21/60 conforme tamanho/risco); responsável com licença SST nos casos exigidos [F5] |
| S31 | Engenharia, arquitetura, interventoria e avalúos técnicos | Projeto / hora / m² | Projeto | SF | **Duro (profissional).** Tarjeta profissional da engenharia/arquitetura conforme atividade; obra sob NSR-10 quando estrutural [F11] — conselho específico SF nesta rodada |
| S32 | Assembleia: logística, votação eletrônica, ata | Evento | Anual + extraordinária | SF | **Médio.** Assembleia sob Ley 675 (convocação, quórum, coeficientes); dado pessoal sob Ley 1581 [F12][F19] |
| S33 | Software, telecom e internet (SaaS PH, conectividade) | Unidade/mês ou conjunto/mês | Mensal/anual | **Âncora publicada ~COP 1.000–1.600/unidade/mês** [interno: serviços] | **Baixo–médio.** Ley 1581/2012 [F12]; fatura/IVA conforme serviço |
| S34 | Energia solar, eficiência e carregamento VE (projeto+operação) | kWp / projeto / kWh | Projeto + mensal | SF | **Duro.** RETIE e certificação plena; autogeração conectada à rede exige certificação independentemente da potência (síntese em [F8]) |
| S35 | Locação para eventos do salão (mobiliário, som, catering) | Evento / dia | Spot | SF | **Baixo.** Sem licença setorial localizada; alimentos, se houver, sob regime sanitário — verificar antes de listar catering (SF) |
| S36 | Transporte e logística (trasteos autorizados, guincho, mensageria) | Viagem / serviço | Spot | SF | **Baixo–médio.** Sem licença específica localizada para trasteo interno; regulamento da copropiedade (horário, ascensor, depósito) manda |

---

## 3. FDE / mercado — o que o administrador compra de verdade

### 3.1 A cesta por cadência (a semana e o mês reais)

O administrador não "entra num marketplace"; ele resolve a semana. A foto de campo do preventivo (42 equipos, 554 eventos/ano, ~365 deles o controle diário da piscina) mostra onde o tempo vai: **rotina diária/semanal de gente e químico, contrato mensal de gente e sistema, e o resto é agenda anual e emergência** [interno: manutenção].

| Cadência | O que se compra / se cobra | Categorias | Implicação de produto |
|---|---|---|---|
| **Diária** | Gente no posto (vigilância, portería, aseo), controle químico da piscina, rondas, minuta | S01–S03, S12 | Não é compra: é **presença e evidência**. Marketplace ganha com escala, falta/relevo e registro, não com vitrine |
| **Semanal** | Reposição de limpeza/higiene, químico de piscina, sacos, papel; corretivas pequenas (lâmpada, fechadura, vazamento) | I01–I03, I05–I07 | **Cesta de reposição** com pedido em 2 toques e entrega programada; é aqui que o hábito nasce |
| **Quinzenal** | Jardinería/rocería, fumigação em conjuntos com pressão de pragas, revisão de bombas | S04, S06, S09 | Agenda recorrente com confirmação do fornecedor (M74) e foto de fechamento |
| **Mensal** | Faturas dos contratos (vigilância, aseo, ascensor, contabilidade, software), preventivo de equipos, combustível do teste da planta, papelaria | S01, S03, S07, S10, S19, S33, I10–I11 | **Fecho do mês**: cotação→contrato→evidência→fatura→pagamento num fluxo só; transparência para o conselho |
| **Trimestral/semestral** | Tanque (semestral legal), HVAC, dotação (3×/ano), extintores, fumigação de rotina | S14, S24, I09, S11, S06 | Alertas 60/30/15 com certificado anexado; categoria "agenda legal" |
| **Anual** | Póliza, certificação de ascensor (Bogotá), RCI/bomberos, assembleia, revisoría, orçamento | S22, S08, S11, S32, S20 | Calendário de vencimentos multi-conjunto = fila de exceções da administradora |
| **Projeto/emergência** | Impermeabilização, pintura, obra, bomba queimada, portão parado | S16–S18, I12–I13 | RFQ com 3 cotações, escopo comparável, garantia e retenção — fluxo diferente do spot |

**Leitura FDE:** o dinheiro grande está no mensal licenciado (um só posto de vigilância 24h custa ~COP 19,3M/mês [F2] — mais que qualquer cesta de insumos), mas a **frequência** está no consumível semanal. Marketplace que começa pelo contrato grande começa pela venda mais lenta e mais defendida (incumbente, conselho, assembleia). Marketplace que começa pela cesta semanal entra sem pedir troca de contrato a ninguém — e ganha o direito de cotar o resto depois.

### 3.2 Recrutamento dos primeiros fornecedores numa cidade (sequência e incentivo)

Princípio de marketplace: resolver primeiro o lado difícil e restringir o mercado até ele ficar líquido — uma cidade, poucas categorias, densidade antes de escala [F21]. Aqui o lado difícil **não** é o fornecedor genérico (há centenas), é a **demanda qualificada e pagadora**: administradoras com carteira e conselhos que aprovam. Por isso a sequência é demanda-âncora primeiro, oferta curada logo atrás — nunca vitrine aberta esperando cadastro.

**Escolha da cidade-piloto (critério, não chute):** onde já houver administradora parceira do GestiaPH com carteira concentrada. Pelos dados internos, Medellín é o mercado maduro (preço público, software, IA), Cali tem a maior operação (HGV, 14.500 unidades) e Bogotá tem escala sem transparência [interno: top10]. Sem parceiro, Medellín é a hipótese inicial; com parceiro em outra praça, o parceiro manda.

| Fase (meta de desenho, validar no piloto) | O que fazer | Incentivo ao fornecedor |
|---|---|---|
| **0. Âncora (semanas 1–2)** | Fechar 1 administradora (ou 5–10 conjuntos autoadministrados) que comprometa a cesta semanal/mensal de categorias da Onda 1; levantar fornecedores atuais e preços pagos (isso preenche os SF) | — (a âncora é o incentivo) |
| **1. Oferta curada Onda 1 (semanas 2–4)** | Recrutar à mão 3–5 fornecedores por categoria líquida: I01/I02 (limpeza/higiene), I03+S12 (piscina, se houver), S03/S04 (aseo/jardinería), S06 (fumigação), S14 (tanque). Verificar gate legal antes de listar | Demanda real desde o dia 1; cadastro assistido (nós montamos o catálogo); selo "verificado"; comissão zero na fase de arranque (prazo fechado, anunciado) |
| **2. Transação assistida (semanas 4–8)** | Pedidos e RFQs operados com concierge humano por trás (WhatsApp/telefone), plataforma registra tudo; medir liquidez: % de pedidos com ≥2 cotações em 48h e % fechados na plataforma | Pagamento pontual e previsível via fluxo da plataforma (desenho financeiro é de outra frente — não prometer escrow antes de existir); menos tempo cobrando administradora |
| **3. Onda 2 técnica (meses 3–6)** | S07/S09/S10/S11/S26 + I06/I12/I13: empresas de manutenção com certificado e agenda preventiva ligada ao módulo de manutenção | Agenda de preventivos multi-conjunto numa rota só (densidade geográfica = custo menor por visita) |
| **4. Onda 3 contrato e projeto (mês 6+)** | S01/S02, S16–S18, S19–S23: contratos licenciados e obras, só com histórico e avaliação acumulados | Acesso a licitações formais (pliegos) de vários conjuntos; reputação portável dentro da plataforma |

**Incentivos que não funcionam aqui:** desconto de comissão sem demanda, "visibilidade" genérica, cadastro self-service em massa. Fornecedor de conjunto vive de relação e de pagamento em dia; o que ele compra do marketplace é **cliente que paga e rota densa**, nessa ordem.

### 3.3 Risco de marketplace vazio e mitigação

| Risco | Sinal precoce | Mitigação desenhada |
|---|---|---|
| Vitrine sem transação (diretório disfarçado) | Cadastros sobem, pedidos não | Não abrir categoria sem demanda-âncora + ≥3 fornecedores verificados (meta); métrica-mãe é liquidez (pedido→cotação→fecho), não cadastro [F21] |
| Categoria certa, cidade errada (dispersão) | Fornecedor a 40 km do conjunto | Raio de atendimento como filtro duro; piloto numa zona metropolitana só |
| Desintermediação (fecham fora depois do primeiro contato) | Segundo pedido some da plataforma | Valor contínuo dentro: agenda, evidência, fatura, pagamento, histórico para o conselho — não só o match |
| Fornecedor informal sem gate (vigilância/fumigação ilegal) | Preço "bom demais" | Gate duro bloqueia listagem; preço abaixo da tarifa mínima de vigilância é rejeitado automaticamente [F2] |
| Conselho desconfia (kickback da administradora) | Pedido de "3 cotações no papel" | Trilha auditável: cotações, escolha e motivo visíveis ao conselho; regra de 3 cotações já é prática do setor [interno: serviços; F22] |
| Qualidade sem consequência | Reclamação sem registro | Avaliação ligada a ordem concluída com evidência; reincidência derruba ranking e, no limite, a listagem |
| Sazonalidade/anual (póliza, certificação) | Categoria "morta" 11 meses | Tratar como agenda legal com alerta, não como vitrine; sucesso = vencimento nunca perdido |

**Single-player antes de marketplace:** o portal de proveedor (M43, 70%) e a agenda de preventivo já dão valor a um lado só — fornecedor que recebe ordem, confirma e anexa certificado está dentro antes de existir "loja". É a rota OpenTable do nosso caso: ferramenta primeiro, mercado depois [F21].

### 3.4 Compra coletiva multi-conjunto

**Onde ganha:** SKU padronizável e recorrente — I01, I02, I03, I09, I10, I14 e serviços de rota (S06, S14, S11, S04). Vários conjuntos na mesma zona = um caminhão, uma rota, um lote. **Onde não ganha:** contrato de gente com tarifa mínima (vigilância: abaixo do mínimo é ilegal [F2]; o ganho possível é supervisão/qualidade, não preço), projeto sob medida (S16–S18) e categoria com especificação por equipo (I12).

Há alegação de mercado de até 15% de desconto em contratação coletiva de vigilância em Medellín e 12% em aseo após licitação transparente [F22] — **alegação de uma administradora, não média auditada**; e, para vigilância, qualquer desconto só pode sair da margem acima da tarifa mínima, nunca abaixo dela. Não prometer percentual ao Julio nem ao cliente sem medir no piloto.

**Desenho jurídico-operacional (não negociável):**
1. **Cada copropiedade é pessoa jurídica separada** (Ley 675): contrato, fatura e pagamento por NIT de cada conjunto. Compra coletiva é **acordo-marco com adesões individuais**, nunca caixa comum.
2. **Orçamento manda:** gasto dentro do orçamento aprovado em assembleia o administrador executa; fora dele, precisa de aprovação conforme regulamento [F19]. O lote coletivo não pula essa regra.
3. **Padronização antes do lote:** catálogo comum de SKUs/unidades (seção 1) é pré-condição; sem isso, "coletivo" vira soma de pedidos diferentes.
4. **Dois modelos:** (a) *intra-administradora* — a carteira dela agrega, mais rápido, risco de concentração e de percepção de kickback; (b) *inter-conjuntos* via plataforma — mais lento, mais defensável perante conselhos. Começar por (a) com transparência total, evoluir para (b).
5. **Anti-colusão e qualidade:** mínimo 3 cotações por lote, rodízio de convidados, especificação por desempenho (não por marca única salvo equipo), e cláusula de saída por conjunto sem penalizar os demais.

### 3.5 Ondas de lançamento (síntese para as outras frentes)

- **Onda 1 — liquidez:** I01, I02, I03, I10, S03, S04, S06, S12, S14 (frequente, gate baixo/médio, comparável).
- **Onda 2 — agenda técnica:** I06, I09, I12–I14, I19, S07–S11, S15, S24–S26, S28–S30 (certificado e vencimento como produto).
- **Onda 3 — contrato e projeto:** S01, S02, S16–S23, S31, S32, S34 + insumos de projeto I15, I17, I18, I28 (confiança acumulada antes de pedir a troca).

---

## Fontes

- **[F1]** SMMLV 2026 COP 1.750.905 + auxilio COP 249.095 (Decreto 1469/2025 e 1470/2025, síntese): https://siemprealdia.co/colombia/derecho-laboral/salario-minimo-en-colombia/
- **[F2]** Tarifa mínima de vigilância 2026 (Circular Externa 20251300000115CS, SuperVigilancia; síntese com valores por tramo): https://www.prismaseguridad.com.co/tarifas-de-vigilancia-2026/ · leitura complementar: https://www.portea.com.co/blog/tarifas-minimas-vigilancia-2026-colombia/
- **[F3]** Preços de referência de combustível dez/2026 (MinMinas/MinHacienda via imprensa): https://caracol.com.co/2026/12/01/minminas-los-precios-de-la-gasolina-y-el-acpm-se-mantendran-estables-durante-el-mes-de-diciembre/
- **[F4]** Decreto 1545/1998 — registro sanitário INVIMA de produtos de aseo: https://investigacionsanitaria.invima.gov.co/biblioteca/download/103002
- **[F5]** SG-SST (Decreto 1072/2015, Res. 0312/2019) e alturas (Res. 4272/2021), síntese: https://intersaludocupacional.com/normatividad-sst-2026-en-colombia/ · https://maestros.com.co/sg-sst-maestros-obra-pequenos-contratistas/
- **[F6]** Ley 1209/2008 piscinas (segurança, salvavidas, água): https://lacomunidad.co/noticias/ley-de-piscinas-en-la-propiedad-horizontal/ · regulamentação recente citada em: https://www.sifagent.co/blog/como-montar-empresa-mantenimiento-piscinas-colombia-ley-1209 — **conferir texto oficial das Res. 234/2026 e 929/2026 antes de virar regra dura no produto**
- **[F7]** Poda/tala Bogotá (Decreto Distrital 646/2025 ex-531/2010; SDA/CAR): https://rydjardineros.com/guias/permiso-poda-tala-arboles-conjunto · https://www.ambientebogota.gov.co/nosotros/servicios/servicios-ciudadania/permiso-o-autorizacion-para-aprovechamiento-forestal-de-arboles-aislados
- **[F8]** RETIE (Res. 40117/2024 mod. 40284/2026), certificação plena e ONAC, síntese: https://solarfox.com.co/certificacion-retie-costo/ · https://santanaingenieria.com/gestion-y-mantenimiento/cumple-su-sistema-electrico-con-retie-2024-y-ntc-2050/ · produto: https://tizagrp.com/blog/certificado-de-producto-retie/
- **[F9]** Dotação CST art. 230 (3×/ano, ≤2 SMMLV): https://www.buk.co/blog/dotacion-laboral-colombia
- **[F10]** Acuerdo 470/2011 Bogotá — revisão anual de transporte vertical com acreditado ONAC: https://cancilleria.gov.co/normograma/compilacion/docs/a_consbta_0470_2011.htm
- **[F11]** RCI: NSR-10 Título J, Ley 1575/2012 art. 42, NFPA 10/25, síntese: https://medinaempresarialsst.com/red-contra-incendios/ · https://ingefuller.com/blog/cada-cuanto-inspeccionar-sistema-contra-incendio.html
- **[F12]** Ley 1581/2012 e videovigilância (imagem = dado pessoal; SIC): https://segdecolombia.com.co/videovigilancia-datos-personales-colombia/
- **[F13]** Decreto Ley 356/1994 — licença SuperVigilancia: https://prod.ccbweb.cloud/content/download/4928/file/Decreto%20356%20de%201994.pdf · trâmite: https://www.supervigilancia.gov.co/web/content/7169?download=true
- **[F14]** Resíduos: RESPEL (Decreto 1076/2015), RCD (Res. 472/2017), cores (Res. 2184/2019), síntese: https://reco.com.co/gestion-de-residuos/residuos-solidos-segun-la-normativa-colombiana-y-cuales-son-las-obligaciones-de-su-empresa.html
- **[F15]** Decreto 1575/2007 art. 10 — tanque cada 6 meses: https://www1.funcionpublica.gov.co/eva/gestornormativo/norma_pdf.php?i=30007 · síntese: https://limpio.com.co/como-hacer-limpieza-de-tanques-de-agua/
- **[F16]** Decreto 1843/1991 — fumigação (licença/conceito sanitário, assistente técnico, carné): https://www.centralmip.com/decreto-1843-empresas-control-plagas-colombia/ · https://www.rupipest.com/normativa/control-de-plagas-colombia
- **[F17]** Revisão de gás cada 5 anos, organismo acreditado ONAC, preço não regulado (CREG): https://gestornormativo.creg.gov.co/gestor/entorno/docs/concepto_creg_0000129_2015.htm
- **[F18]** Ley 43/1990 — contador público e tarjeta da Junta Central: https://relatoria.colombiacompra.gov.co/normativa/ley-43-de-1990/
- **[F19]** Ley 675/2001 arts. 15 (seguro), 50–51 (administrador), 56 (revisor fiscal), síntese: https://cuotafy.com/blog/ley-propiedad-horizontal-colombia/ · https://sbasesoresyconsultores.com.co/industrias/propiedad-horizontal/
- **[F20]** Tarjeta profissional de advogado (Ley 1123/2007, Consejo Superior de la Judicatura): https://www.areandina.edu.co/blogs/como-sacar-la-tarjeta-profesional-de-abogado
- **[F21]** Cold start / liquidez / rede atômica (síntese de Andrew Chen): https://libraryofllm.com/concepts/marketplace-dynamics
- **[F22]** Contratação coletiva e 3 cotações (alegação de administradora de Medellín, não auditada): https://quantumadministraciones.com/como-reducir-costos-de-administracion-en-tu-copropiedad-sin-afectar-la-calidad-del-servicio/
- **Interno:** `gestiaph-administradoras-servicos-relatorio.md` · `gestiaph-manutencao-preventiva-relatorio.md` · `gestiaph-top10-administradoras-relatorio.md` · `gestiaph-time-papeis.md`

*Ressalvas: pesquisa de mercado/normativa, não assessoria jurídica. Normas municipais variam (ascensor e poda são exemplos de Bogotá). Resoluções de piscina de 2026 e o RETIE modificado em 2026 devem ser conferidos no texto oficial antes de virarem validação dura. Todo SF é lacuna declarada a preencher com cotação real do piloto.*

## Números crus

```
Categorias catalogadas        64  (28 insumos I01–I28 + 36 serviços S01–S36)
Piso dado pela ordem          11 insumos + 16 serviços  →  expandido para 28 + 36
Ticket com fonte/âncora        9/64  (I11 combustível; S01 vigilância; S02/S03/S04/S12/S13 piso SMMLV; S23 administração; S33 software)
Ticket SF (sem fonte)         55/64  →  preencher com cotações do piloto, não estimar
Gate legal duro               19/64  (licença/permissão/credencial bloqueia listagem)
Gate médio                    26/64  (credencial de equipe/produto/SG-SST)
Gate baixo                    19/64  (sem licença setorial localizada; inclui faixas baixo–médio)
Recorrência semanal/mensal    núcleo da Onda 1: 9 categorias
Âncoras                       SMMLV 2026 COP 1.750.905 · vigilância 24h COP 19.306.879/mês sem arma
                              ACPM COP 11.320/galão (média dez/2026) · administração 10% (1 preço público)
Base interna                  88 serviços de administradora · 42 equipos/554 eventos-ano · M43 70% · M27 25%
Fontes externas citadas       22 (F1–F22) + 4 relatórios internos
```

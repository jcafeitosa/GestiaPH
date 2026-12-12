# Pesquisa: fraudes na administração de propriedade horizontal (PH): tipologias, casos públicos e controles de prevenção e detecção

Status: pesquisa documental (rascunho para revisão). Escopo de produto: Colômbia (CO); Brasil fora do sistema (D-O1); demais países pendentes (D-J1). Fase atual: Colômbia (CO).
Idioma do corpo: pt-BR. Termo de produto: "administradora" (nunca "síndico" na UI). "Síndico" aparece aqui só como termo de pesquisa.
Base normativa de operação: ADR-019 (`docs/architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md`). Agentes operam os controles com as mesmas regras de um funcionário (cargo, permissões, segregação de funções).

Regras deste documento:
- Objetivo: prevenir e detectar. Descrevemos padrões de risco, sinais e controles. Não descrevemos técnicas de fraude passo a passo.
- Nenhuma pessoa física ou jurídica acusada aparece com nome, mesmo quando a fonte o nomeia. Usamos IDs de caso, cidade e ano.
- Denúncias e notícias são "presunto" ou "segundo denúncia". Só decisão judicial ou sancionatória é resultado.
- Nomes de conjuntos, endereços, valores de cota e dados de residentes ficam fora da parte compartilhável (seção 6).
- Assuntos jurídicos (penal, Lei 675/2001, Lei 21.442, normas de consumo) não recebem parecer: vão para `[PENDIENTE-ASESOR] Q-n` (seção 10).

---

## 0. Resumo executivo

- Colômbia: 9 casos com fato alegado ou decidido (CO-02 a CO-05 não verificados na fonte) + 1 decisão judicial sobre captura de conselho, sem achado de fraude (10 entradas). Meta da tarefa: 12 casos com fraude; faltam 3. Só 1 caso colombiano tem decisão penal (2013).
- Fontes latino-americanas (Brasil fora do sistema, D-O1): além dos 9 casos colombianos com fraude, 12 casos chilenos (CL-01 a CL-12; CL-13 é governança, não conta), 1 caso mexicano (MX-01) e 2 dados agregados (México e Argentina). Casos brasileiros: fora do sistema (D-O1).
- Sanções a administradoras PH: não encontramos sanção pública na Colômbia; não há registro público nacional de administradoras. No Chile, há sanções previstas e publicação no registro (Lei 21.442). No México (CDMX) há dados agregados de sanção.
- Padrões recorrentes: controle concentrado sem segregação; extratos e atas falsificados; pagamentos a terceiros e contas pessoais; alteração de canal bancário; apólices não verificadas; folha fantasma; captura por constructora; cobrança sem assembleia; movimentos em espécie; falta de prestação de contas.
- Uso pelos agentes: cada tipologia vira regra (R-01 a R-21, seção 7) com gatilho, agente, ação permitida e segregação.

---

## 1. Escopo e método

### 1.1 Buscas
- Período das fontes: 2013 a 2026. Idiomas: espanhol e inglês.
- Consultas executadas (amostra): "administrador conjunto residencial desfalco Colombia"; "administradora propiedad horizontal fraude Colombia Superintendencia"; "copropiedad apropiación recursos administrador condena"; "conjunto residencial desfalco 2024 cuotas de administración"; "copropiedad condena 2023 administrador"; "SIC sanción a administradora PH"; "comisión seguros administradora"; "revisoría fiscal denuncia administradora"; "Ley 21.442 sanciones administrador"; "administradores de edificios fraudes millonarios Chile"; "administración condominio desfalco México Prosoc"; "consorcios denuncias administradores Provincia de Buenos Aires".
- Leitura: fontes da seção 9 lidas, ou marcadas como snippet, metadados ou não lidas.

### 1.2 Critérios de inclusão
- Fonte pública: imprensa com denúncia, decisão judicial, ato sancionatório, relatório oficial ou pesquisa acadêmica.
- Sujeito: administradora PH ou operador PJ de copropriedade. Desenvolvedora e fiduciária entram só como contexto, marcado.
- Ano e país obrigatórios. Valor só quando a fonte informa; caso contrário "n.d." (não divulgado).

### 1.3 Limites
- A maioria dos casos colombianos vem de imprensa e é "presunto". Decisões penais ou sentenças: CO-01 (condenação, 2013) e CL-08 (sentença por acordo, 2025, segundo a fonte).
- SIC, Supersociedades e Superfinanciera não aparecem como autoridades que sancionam administradoras PH (seção 5.3).
- Dados do México e da Argentina não separam PF de PJ.
- Nenhum valor de fraude foi verificado de forma independente.

---

## 2. Tipologias com casos reais

Cada tipologia traz: (a) padrão; (b) casos; (c) três campos: **Compartilhável** (conhecimento genérico), **Não compartilhável** (dado específico), **Uso pelos agentes** (regra ou checklist).

Legenda: PF = pessoa física; PJ = pessoa jurídica; "PF/PJ n.d." = não separado na fonte.

### 2.0 Tabela de casos

| ID | Ano | País / cidade | Sujeito | Tipo de caso | Valor público | Descoberta | Status | Fonte |
|---|---|---|---|---|---|---|---|---|
| CO-01 | fatos 2009–2010; condenação 2013 | Colômbia / Bogotá | PF, administrador de conjunto | Desvio de cotas para jogo; cheques registrados e não depositados | n.d. | Auditoria especial interna, após reclamação de fornecedores e cheques devolvidos | Condenado: 2,5 anos com suspensão condicional (hurto agravado, acordo) | Fiscalía, 18-04-2013 (seção 9) |
| CO-02 | não verificado | Colômbia / Bogotá (vários conjuntos) | PF, administradora X | Extratos bancários falsificados; transferências a conta pessoal; recibo de seguro adulterado; vigilância não paga (alegado) | n.d. por conjunto; valores não verificados | não verificado | Presunto; captura e datas não verificadas | El Tiempo, 20-03-2021 (seção 9, restrita; URL completa não recuperada) |
| CO-03 | não verificado | Colômbia / Bogotá | PF (administradora) | Recusa em prestar contas; diferença não justificada apontada por auditor externo (alegado) | não verificado | Auditor externo (alegado); data não verificada | Presunto | El Tiempo (mesmo artigo de CO-02; restrito) |
| CO-04 | não verificado | Colômbia / Bogotá | Administração (PF n.d.) | "Atas falsas"; alteração de assinaturas bancárias (alegado) | não verificado | n.d. | Presunto | El Tiempo (mesmo artigo; restrito) |
| CO-05 | não verificado | Colômbia / Bogotá | Administração (PF n.d.) | Alteração de perfis de autorização bancária (alegada) | não verificado | Detectado a tempo (segundo a fonte) | Presunto; evitado | El Tiempo (mesmo artigo; restrito) |
| CO-06 | fatos 2025; denúncia dez/2025 | Colômbia / Medellín | Ex-administradora (PF) | Pagamentos a terceiros que se apresentavam como fornecedores; compra por PSE sem recebimento; fatura eletrônica falsa; extratos adulterados; ≥ 6 copropriedades alegadas | > 700 M (presunto) | Conselho, ao detectar inconsistências | Presunto; contas bloqueadas; denúncia por hurto, abuso de confiança e falsidade | Caracol Radio, 01-12-2025 (seção 9) |
| CO-07 | 2019–2023 | Colômbia / Ibagué | Conselho e constructora (PJ) | Captura do conselho alegada por vínculo com a constructora. **Decisão só sobre legitimidade; sem achado de fraude** | n.d. | Ação judicial | Corte Suprema SC395-2023 (18-12-2023) | Padrão de captura; não é caso de fraude |
| CO-08 | 2026 (artigo 28-02-2026) | Colômbia / Santa Marta | Administradora provisória PJ; constructora PJ em liquidação | Administração provisória sob controle da constructora; aumento de cotas sem assembleia; contrato de internet de 5 anos sem assembleia; alegado pagamento de folha de hotel com cotas | Dívida > 600 M (alegada pelo denunciante); contrato de 60–66 M/mês | Denúncia de residentes; ação judicial | Presunto. A empresa respondeu: contabilidade separada; contrato de estrutura preexistente | Semana, 28-02-2026 (seção 9, restrita) |
| CO-09 | 2024–2025 | Colômbia / Pereira | Interventor (PF); administradora provisória (PF); administrador delegado de constructora (PJ) | Pagamentos em efetivo sem rastro (atribuídos ao administrador delegado, segundo a fonte); contabilidade não entregue; dívida da constructora estimada em mais de 700 M (segundo a fonte); aumento de 34% das cotas (retirado em 13-08-2024) | n.d. | Denúncia à Procuradoria (art. 250-B CP) | Presunto; Resolução 1405 (18-02-2025) encerrou a intervenção (segundo o artigo) | Las2orillas, 31-03-2025 (seção 9, restrita) |
| CO-10 | 2026 (artigo 14-02-2026) | Colômbia / Bogotá | Operador PJ de edifício; fiduciária PJ | Renda de copropietários por fideicomisso com inspeção limitada; rentabilidade ~3% contra 7,92% prometido | n.d. | Copropietários; voto de 82% (maio/2025) | Denúncia penal pedida; operador nega; revisão da Superfinanciera prevista (segundo o artigo) | La Veintitrés, 14-02-2026 (seção 9, restrita) |
| CL-01 | 2026 | Chile / Providencia | Administrador (PF) | Pagamentos da conta do edifício em proveito pessoal | ≥ 29 M (CLP) | Denúncia | Querela no 8º Juzgado de Garantía | BioBioChile, 26-08-2026 (seção 9) |
| CL-02 | 2026 | Chile / Santiago | Administrador (PF) | Balanços falsos (declarado ~12 M vs real ~1 M); e-mail bancário institucional alterado | ~78 M (segundo o artigo) | Denúncia | Presunto | BioBioChile (mesmo artigo) |
| CL-03 | 2026 | Chile / Las Condes | Administrador (PF) | Desvio | 118 M | Denúncia | Status atual não informado; formalização de 2013 encerrada com acordo reparatório | BioBioChile (mesmo artigo) |
| CL-04 | 2019–2024 | Chile / Santiago | Administrador (PF) | 834 cobranças sem respaldo; contas pessoais e cartões | > 200 M | Denúncia | Presunto | BioBioChile (mesmo artigo) |
| CL-05 | 2026 | Chile / Santiago | Administrador (PF) | Previdência paga a cônjuge que nunca trabalhou no edifício | n.d. | Denúncia | Presunto | BioBioChile (mesmo artigo) |
| CL-06 | 2026 | Chile / Santiago | Administrador (PF) | Pagamentos a escritório jurídico de familiar por serviço não prestado (conflito de interesse) | n.d. | Denúncia | Presunto | BioBioChile (mesmo artigo) |
| CL-07 | 2026 | Chile / Santiago | Administrador (PF) | Contrato de limpeza com empresa própria não declarada; faturas factorizadas com risco de pagamento duplo | n.d. | Denúncia | Presunto | BioBioChile (mesmo artigo) |
| CL-08 | fatos n.d. no artigo; sentença 2025 | Chile / Copiapó | Administrador (PF) | Desvio de recursos de condomínio | > 250 M (total) | Denúncia | Sentença por acordo; libertad vigilada (jun/2025), segundo o artigo | BioBioChile (mesmo artigo) |
| CL-09 | fatos 2012–2015; notícia 2017 | Chile / Ñuñoa | Ex-administrador (PF) | Gastos não identificados (~120 M) e fundo de reserva ausente (27 M); formalização inicial de 7 M, depois ampliada | ~147 M (segundo o artigo) | Auditoria; investigação da PDI | Formalizado; perícia pendente (2017) | Emol, 03-04-2017 (seção 9) |
| CL-10 | 2016 (contexto de 15 casos na RM) | Chile / Santiago (condomínio céntrico) | Ex-assistente administrativa (PF) | Cheques cobrados em espécie e não depositados a fornecedores | n.d. | PDI | Investigação (2017) | Emol (mesmo artigo) |
| CL-11 | 2020 | Chile / La Florida | Empresa administradora PJ, "desde o dia 1" (segundo o artigo) | Despesas acima da arrecadação; seguridade social não paga | n.d. | Auditoria privada | Presunto; dado de auditor privado não verificado | Chilevisión, 05-02-2020 (seção 9) |
| CL-12 | 2017 (perícia); notícia 2020 | Chile / cidade n.d. (artigo não informa) | Administrador (PF; residente e administrador por 23 anos) | Egressos sem respaldo de ingresso de 156 M; reservas não explicadas (segundo a perícia citada) | ~156 M | Denúncia de vizinho; perícia | Presunto; administrador removido por assembleia (segundo a fonte) | Chilevisión (mesmo artigo) |
| MX-01 | 2025 (8 anos de gestão; não verificado) | México / CDMX | Pessoas não reconhecidas (PF/PJ n.d.) | Gestão por 8 anos sem reconhecimento; denúncia penal (não verificado) | n.d. | Denúncia de moradores (não verificado) | Não verificado; fonte com 403 na checagem | La Jornada, 04-08-2025 (seção 9) |
| CL-13 (governança; não conta) | 2024–2025 | Chile / Santiago | Administrador não inscrito | Não inscrição no registro; manipulação de quórum; acesso à plataforma retirado | n.d. | Reclamação ao MINVU | Reclamação rejeitada no procedimento; tribunal ordenou assembleia (24-04-2025) | MINVU, reclamação (seção 9, restrita) |

Obs.: CO-02 a CO-05 vêm do mesmo artigo de fonte restrita, sem URL completa; figuras não verificadas. CL-01 a CL-08 vêm do mesmo artigo. Cada caso é contado separadamente porque mecanismo e conjunto são diferentes; a fonte é única.

### T1. Desvio de cotas e receitas para conta pessoal ou de terceiros

Padrão: receitas (cotas, multas, aluguel de áreas comuns) são desviadas para conta pessoal, de terceiros ou para despesa sem relação com o condomínio.

Casos: CO-01, CO-02, CL-01, CL-04, CL-08.

- **Compartilhável:** o desvio acontece quando quem recebe e quem paga é a mesma pessoa, sem conferência. Sinal: pagamento a conta cujo titular não está no cadastro de fornecedores nem no de funcionários. Controle: conta bancária do condomínio com titular identificado, dupla assinatura e conciliação mensal por quem não recebe nem paga.
- **Não compartilhável:** nomes de conjuntos e de residentes; valores de cota por unidade; números de conta; nomes de administradoras e advogados.
- **Uso pelos agentes:** R-01 (conta de destino fora do cadastro → bloqueio até dupla aprovação); R-02 (transferência a titular pessoal de administrador ou funcionário → alerta à Auditoria e ao Jurídico). Quem recebe cotas (Cobrança) não aprova pagamentos (Tesouraria).

### T2. Extratos, saldos e relatórios falsificados

Padrão: extratos ou demonstrações apresentados ao conselho mostram saldos e movimentos que não batem com o banco.

Casos: CO-02 (extratos falsificados a partir de 2018); CO-04 (atas falsas); CL-02 (balanços falsos); CL-12 (reservas não explicadas); CO-09 (contabilidade não entregue).

- **Compartilhável:** o conselho e a revisoria precisam de fonte de verdade que a administração não controla. Sinal: saldo do relatório ≠ saldo do banco; extrato sem origem verificável; conta fora da conciliação. Controle: extrato obtido diretamente do banco; conciliação automática; diferença acima da tolerância bloqueia a publicação do relatório.
- **Não compartilhável:** saldos, bancos, números de conta e de unidade.
- **Uso pelos agentes:** R-03 (diferença entre relatório e extrato acima da tolerância → relatório "não publicável" e aviso à Auditoria); R-04 (extrato recebido fora do canal do banco → Auditoria solicita extrato direto). A plataforma não aceita PDF como única fonte de saldo.

### T3. Pagamento a fornecedor fictício, vinculado ou sem contrato; cobrança sem respaldo

Padrão: pagamento a empresa que não presta serviço, à empresa do próprio administrador ou a parente; ou cobrança de serviço não prestado.

Casos: CO-06 (pagamento a terceiros como fornecedores; compra por PSE sem recebimento; fatura eletrônica falsa); CL-04 (834 cobranças sem respaldo); CL-06 (escritório de familiar); CL-07 (empresa de limpeza própria não declarada); CO-08 (contrato de internet sem assembleia).

- **Compartilhável:** toda obrigação de pagamento exige fornecedor cadastrado, contrato ou ordem de compra, fatura válida e recebimento confirmado. Sinal: fornecedor sem contrato; empresa cujo sócio é parente do administrador; compra sem recebimento. Controle: cadastro com declaração de conflito; validação de fatura eletrônica; aprovação em assembleia acima da alçada.
- **Não compartilhável:** nomes de fornecedores e de parentes; valores contratuais de cada conjunto; identidade de quem recebe.
- **Uso pelos agentes:** R-05 (pagamento sem contrato ou ordem de compra ativa → bloqueio, Compras); R-06 (beneficiário com vínculo declarado ou detectado com administrador, conselho ou funcionário → bloqueio e revisão, Compliance de terceiros); R-07 (fatura não validada na fonte oficial, ex.: DIAN na Colômbia ou SII no Chile → alerta, Contabilidade). Pagamento e aprovação são de agentes diferentes.

### T4. Alteração de perfis bancários, assinaturas e canais de comunicação

Padrão: troca de assinatura autorizada, de e-mail bancário ou de perfil de autorização para movimentar ou ocultar movimentos.

Casos: CO-04 (troca de assinaturas bancárias); CO-05 (alteração de perfis de autorização, detectada a tempo); CL-02 (e-mail bancário institucional alterado).

- **Compartilhável:** mudança de titular, assinatura, e-mail ou telefone de banco ou fornecedor é evento de alto risco. Controle: confirmação fora de banda (contato no número já cadastrado), dupla aprovação, carência de 48 horas para canal novo e registro de quem alterou.
- **Não compartilhável:** nomes de bancos, e-mails, telefones e perfis.
- **Uso pelos agentes:** R-08 (alteração de canal ou assinatura → bloqueio dos pagamentos ao canal novo até confirmação fora de banda; Tesouraria e Segurança da informação); R-09 (perfil de autorização alterado sem ata ou solicitação registrada → alerta à Auditoria).

### T5. Apólices e recibos de seguro adulterados ou não verificados

Padrão: valor pago à seguradora menor que o declarado, recibo sem apólice verificável ou apólice inexistente. Argentina relata liquidação de expensas sem apólice, aseguradora ou factura (AR-01, dado agregado).

Casos: CO-02 (recibo de seguro adulterado; valores não verificados); AR-01.

- **Compartilhável:** o seguro obrigatório precisa ser verificado na seguradora, não só no recibo. Sinal: valor pago ≠ prêmio da apólice; recibo sem número de apólice verificável. Controle: consulta da apólice vigente na seguradora; conciliação prêmio × pagamento; alerta de vencimento.
- **Não compartilhável:** número de apólice, seguradora, valor do seguro de cada condomínio.
- **Uso pelos agentes:** R-10 (prêmio pago ≠ prêmio da apólice → alerta a Seguros e Auditoria); R-11 (apólice não verificável → Seguros solicita certificado direto à seguradora).

### T6. Folha fantasma ou de familiares; encargos sociais não pagos

Padrão: pessoa que não trabalha recebe salário ou contribuição paga; ou encargo social declarado não é pago, criando passivo para o condomínio.

Casos: CL-05 (previdência paga a cônjuge que nunca trabalhou no edifício); CL-11 (seguridade social não paga); CO-08 (folha de hotel paga com cotas — presunto).

- **Compartilhável:** cada pagamento de pessoal exige contrato, atividade registrada e contribuição paga. Sinal: funcionário sem contrato ou atividade; contribuição menor que a folha; pagamento a conta de familiar. Controle: folha conciliada com contrato; aviso de dívida previdenciária; verificação de vínculo.
- **Não compartilhável:** nomes de funcionários, salários, documentos de identidade, endereços.
- **Uso pelos agentes:** R-12 (funcionário sem contrato ativo ou sem registro de atividade → alerta, RH/Folha); R-13 (encargo social não pago ou pago a menor → alerta à Contabilidade e ao Jurídico; avaliação em [PENDIENTE-ASESOR]).

### T7. Captura do conselho, da intervenção ou da administração provisória por constructora ou pessoa vinculada

Padrão: constructora ou pessoa ligada a ela mantém o controle da administração após a entrega do edifício, sob intervenção, administração provisória ou conselho sem independência.

Casos: CO-07 (captura alegada; sem achado de fraude); CO-08 (administração provisória PJ sob controle da constructora — presunto); CO-09 (interventor e administrador delegado ligados à constructora — presunto); CO-10 (operador e fiduciária; inspeção limitada — presunto).

- **Compartilhável:** administração provisória ou de transição deve prestar contas à assembleia e publicar relatório de entrega. Sinal: constructora com dívida aberta com o condomínio; administração com vínculo societário com a constructora; contabilidade não entregue no prazo. Controle: declaração de vínculo obrigatória; contas do condomínio separadas das da constructora; relatório de transição auditado.
- **Não compartilhável:** nomes de constructoras, conselheiros e interventores; valor da dívida de cada edifício.
- **Uso pelos agentes:** R-14 (vínculo com constructora ou com a administração provisória → alerta a Compliance e marcação de "conflito"; decisão humana); R-15 (contabilidade de transição não entregue em 30 dias → alerta à Auditoria). O agente não decide captura.

### T8. Aumento de cotas, contratos e cobranças extraordinárias sem assembleia

Padrão: cotas aumentadas, contratos de longo prazo ou cobranças extraordinárias sem ata de assembleia.

Casos: CO-08 (aumento de cotas e contrato de 5 anos sem assembleia — presunto); CO-09 (aumento de 34% das cotas, retirado depois — presunto).

- **Compartilhável:** cota e contrato acima da alçada exigem ata registrada. Sinal: cobrança sem ata; contrato longo sem ata; aumento acima de índice. Controle: bloqueio de emissão de cota nova sem ata; quadro de alçadas; aviso aos residentes com prazo.
- **Não compartilhável:** valores de cota, nomes de fornecedores, texto de ata.
- **Uso pelos agentes:** R-16 (cobrança ou contrato acima da alçada sem ata → bloqueio de emissão e alerta a Assembleias); R-17 (aumento acima do índice de referência → alerta a Atendimento e Jurídico).

### T9. Efetivo, cheques e movimentos sem rastro

Padrão: dinheiro em espécie ou cheque ao portador, sem recibo ou depósito.

Casos: CO-09 (pagamentos em efetivo sem rastro — presunto); CL-10 (cheques cobrados em espécie e não depositados a fornecedores; ex-assistente administrativa, PF).

- **Compartilhável:** nenhum pagamento a fornecedor ou funcionário em espécie; cheque com beneficiário nominal e depósito conferido. Sinal: saque em espécie; cheque sem beneficiário; cheque não compensado. Controle: limite de espécie zero; conciliação de cheques.
- **Não compartilhável:** números de cheque, valores específicos, bancos.
- **Uso pelos agentes:** R-18 (movimento em espécie ou cheque ao portador → bloqueio e alerta à Tesouraria e à Auditoria).

### T10. Ausência de prestação de contas e de assembleia

Padrão: administração deixa de prestar contas, não convoca assembleia ou fica anos sem renovar mandato.

Casos: CO-03 (recusa em prestar contas; valor não verificado); AR-01 (mais de 5 anos sem assembleia — dado agregado); CO-09 (contabilidade não entregue); CL-13 (quórum manipulado; administrador não inscrito).

- **Compartilhável:** prestação de contas e assembleia periódica são obrigações de funcionamento. Sinal: relatório atrasado; mandato vencido; ausência de assembleia no ano. Controle: calendário de obrigações; alerta de vencimento; publicação do relatório aos residentes.
- **Não compartilhável:** datas de assembleia de cada conjunto; nomes de conselheiros.
- **Uso pelos agentes:** R-19 (relatório atrasado > 90 dias ou mandato vencido → alerta à Assembleias e ao Atendimento). A convocação é ato humano.

### T11. Administração exercida por quem não está registrado ou sem vínculo válido

Padrão: pessoa atua como administradora sem registro ou sem vínculo validado; ou o registro obrigatório é descumprido.

Casos: MX-01 (gestão por 8 anos por pessoas não reconhecidas; denúncia penal — não verificado); CL-13 (administrador não inscrito no registro nacional).

- **Compartilhável:** quem assina atos de administração deve ter vínculo válido. Sinal: assinante fora do cadastro de administradores; registro vencido ou não localizado (onde houver registro). Controle: cadastro de quem assina; verificação de registro quando existir; bloqueio de assinatura.
- **Não compartilhável:** nomes de assinantes, números de registro, condomínios.
- **Uso pelos agentes:** R-20 (assinante sem vínculo ativo → bloqueio do ato; Governança).

### T12. Factoring, cessão de crédito e pagamento duplicado

Padrão: fornecedor cede a fatura a terceiro; o pagamento é feito ao fornecedor e ao cessionário, ou a fatura é paga duas vezes.

Casos: CL-07 (faturas factorizadas; risco de pagamento duplo — presunto).

- **Compartilhável:** cessão de fatura muda o beneficiário e exige notificação formal. Sinal: fatura com cessionário; beneficiário diferente do fornecedor. Controle: validação de cessão; pagamento ao titular cadastrado; checagem de duplicidade.
- **Não compartilhável:** nomes de fornecedores e de factoras; valores.
- **Uso pelos agentes:** R-21 (fatura cedida ou com beneficiário diferente → bloqueio até confirmação; Compras e Contabilidade).

---

## 3. Padrões de risco recorrentes (agrupados)

| Padrão | Casos de referência | Sinal principal | Controle | Regras |
|---|---|---|---|---|
| Concentração de funções (quem recebe, paga, concilia e publica) | CO-01, CO-02, CL-09, CL-04 | mesmo usuário em mais de uma etapa | segregação e dupla aprovação | R-01, R-03 |
| Relatório ou extrato sem fonte independente | CO-02, CO-04, CL-02, CL-12 | diferença relatório × banco | extrato direto do banco; conciliação automática | R-03, R-04 |
| Pagamento a terceiro, parente ou conta pessoal | CO-02, CO-06, CL-06, CL-01 | beneficiário fora do cadastro ou vinculado | cadastro com conflito de interesse | R-02, R-05, R-06 |
| Alteração de canal ou assinatura bancária | CO-04, CO-05, CL-02 | troca de titular ou de e-mail | confirmação fora de banda; carência de 48 h | R-08, R-09 |
| Seguro não verificado | CO-02, AR-01 | prêmio pago ≠ apólice | consulta à seguradora | R-10, R-11 |
| Folha e encargos fantasmas | CL-05, CL-11, CO-08 | funcionário sem contrato ou atividade | folha conciliada com contrato e contribuição | R-12, R-13 |
| Captura por constructora ou administração de transição | CO-07, CO-08, CO-09, CO-10 | vínculo societário; contabilidade não entregue | declaração de vínculo; relatório de transição | R-14, R-15 |
| Decisão sem assembleia | CO-08, CO-09 | cobrança ou contrato sem ata | bloqueio de emissão sem ata | R-16, R-17 |
| Efetivo e cheque sem rastro | CO-09, CL-10 | saque em espécie; cheque sem beneficiário | proibição de espécie | R-18 |
| Ausência de prestação de contas | CO-03, AR-01, CO-09, CL-13 | relatório atrasado; mandato vencido | calendário de obrigações | R-19 |
| Exercício sem vínculo válido | MX-01, CL-13 | assinante sem vínculo | bloqueio de assinatura | R-20 |
| Factoring e pagamento duplicado | CL-07 | cessão de fatura | validação de cessão e de duplicidade | R-21 |

---

## 4. Sinais de alerta mensuráveis

O que a plataforma vê. Limiares marcados **[INFERENCIA]** são valores iniciais para piloto, a calibrar com dados reais. Nenhum limiar é fato verificado.

| ID | Sinal | Dado que a plataforma vê | Limiar inicial | Agente que cruza | Regra |
|---|---|---|---|---|---|
| S-01 | Pagamento sem contrato ou ordem de compra | pagamento × contrato ativo | qualquer caso [INFERENCIA] | Compras | R-05 |
| S-02 | Beneficiário com vínculo ao administrador, conselho ou funcionário | cadastro × declaração de conflito × identificação | qualquer coincidência [INFERENCIA] | Compliance de terceiros | R-06 |
| S-03 | Conta de destino de titular pessoal | conta de destino × cadastro de titular | qualquer caso fora do cadastro [INFERENCIA] | Tesouraria | R-01, R-02 |
| S-04 | Diferença relatório × extrato | conciliação | > 0,5% ou valor fixo por conta, mensal [INFERENCIA] | Contabilidade | R-03 |
| S-05 | Extrato sem fonte direta | origem do arquivo | qualquer extrato fora do canal do banco | Auditoria | R-04 |
| S-06 | Compra ou serviço sem recebimento | pedido × recebimento | > 5 dias sem confirmação [INFERENCIA] | Compras | R-05 |
| S-07 | Fatura não validada na fonte oficial | status da fatura | qualquer falha | Contabilidade | R-07 |
| S-08 | Alteração de banco, assinatura ou e-mail do fornecedor | log de cadastro | qualquer alteração | Tesouraria, Segurança | R-08 |
| S-09 | Perfil de autorização alterado | log de perfil | qualquer alteração sem solicitação | Auditoria | R-09 |
| S-10 | Prêmio pago ≠ prêmio da apólice | pagamento × apólice | diferença > 0 | Seguros | R-10 |
| S-11 | Apólice não verificável na seguradora | consulta | falha de verificação | Seguros | R-11 |
| S-12 | Funcionário sem contrato ou sem atividade | folha × contrato × registro | 1 mês sem atividade [INFERENCIA] | RH/Folha | R-12 |
| S-13 | Encargo social não pago ou pago a menor | guia × folha | qualquer diferença | Contabilidade, Jurídico | R-13 |
| S-14 | Vínculo com constructora ou administração provisória | cadastro × declaração | qualquer vínculo | Compliance | R-14 |
| S-15 | Relatório de transição não entregue | calendário | 30 dias após a data [INFERENCIA] | Auditoria | R-15 |
| S-16 | Cobrança ou contrato sem ata | ata × cobrança × contrato | qualquer caso | Assembleias | R-16 |
| S-17 | Aumento de cota acima do índice | cota × índice | acima do índice de referência do ano | Atendimento, Jurídico | R-17 |
| S-18 | Movimento em espécie ou cheque ao portador | movimento | qualquer caso | Tesouraria, Auditoria | R-18 |
| S-19 | Relatório atrasado ou mandato vencido | calendário | > 90 dias [INFERENCIA] | Assembleias | R-19 |
| S-20 | Assinante sem vínculo ativo | cadastro de assinantes | qualquer caso | Governança | R-20 |
| S-21 | Fatura cedida ou beneficiário diferente | cessão × fornecedor | qualquer caso | Compras, Contabilidade | R-21 |
| S-22 | Despesa acima da arrecadação no período | despesa × cota | > 100% do orçamento [INFERENCIA] | Contabilidade | alerta, sem bloqueio |

---

## 5. Administradoras PJ (pessoa jurídica)

Escopo: administradora ou operador PJ de copropriedade. Onde a fonte não separa PF e PJ, marcamos "PF/PJ n.d.".

### 5.1 Casos e lacunas com sujeito PJ (≥ 6)

| ID | Caso | Sujeito PJ | Fonte | Status | Tipologia |
|---|---|---|---|---|---|
| PJ-01 | Administração provisória sob controle da constructora (2026) | administradora provisória PJ; constructora PJ em liquidação | Semana, 28-02-2026 (= CO-08) | Presunto; empresa respondeu | T7, T8 |
| PJ-02 | Intervenção e administração delegada (2024–2025) | administrador delegado PJ de constructora; interventor PF | Las2orillas, 31-03-2025 (= CO-09) | Presunto; denúncia à Procuradoria; intervenção encerrada por Resolução 1405 (segundo o artigo) | T7, T8, T9 |
| PJ-03 | Fideicomisso e operação de edifício (2026) | operador PJ; fiduciária PJ | La Veintitrés, 14-02-2026 (= CO-10) | Presunto; negado pelo operador; revisão da Superfinanciera prevista (segundo o artigo) | T7, T10 |
| PJ-04 | Captação de recursos de 32 pessoas por contratos de associação e anticrese (2023) | sociedade constructora e imobiliária PJ; **não é administradora PH** | Superfinanciera, Resolução 0181, 09-02-2023 (seção 9) | Suspensão; cópia à Supersociedades (intervenção) e à Fiscalía. Usado só como referência de regulador PJ | Contexto |
| PJ-05 | Empresa administradora com despesas acima da arrecadação (2020) | empresa administradora PJ | Chilevisión, 05-02-2020 (= CL-11) | Presunto; dado de auditor privado | T10, T6 |
| PJ-06 | Pessoas e empresas sancionadas por gestão condominial (CDMX, 2019–2024) | "personas o empresas" (PF/PJ n.d.) | La Jornada, 04-08-2025 (seção 9) | Dado agregado: 398 expedientes; 71 sancionados; 138 resoluções e > 1 M de pesos em 2024 | Dado agregado |
| PJ-07 | Inscrição e sanção de empresas de administradores (Chile) | pessoa jurídica que presta serviço de administração | MINVU, FAQ, itens 11, 15 e 16 (seção 9) | Regra regulatória, não caso; ver 5.2 | Regulação |
| PJ-08 | Denúncias contra administradores (Província de Buenos Aires, 2024) | PF/PJ n.d. | realpolitik, 16-03-2024 (seção 9) | 350 denúncias de janeiro a meados de março de 2024; causas: liquidação sem apólice, sem prestação de contas, desvio, falta de pagamento a prestadores, sem assembleia > 5 anos | Dado agregado |

### 5.2 Sanções previstas para administradoras (Chile, Lei 21.442): referência

Fonte: MINVU, FAQ, item 15 (PJ-07). Pela FAQ, empresa que presta serviço de administradores deve se inscrever como PJ e declarar cada pessoa natural que presta o serviço (item 16).

| Infração | Sanção |
|---|---|
| Gravíssima | Eliminação do registro nacional e/ou multa de 5 a 10 UTM |
| Grave | Suspensão do registro por 1 a 3 anos e/ou multa de 5 a 10 UTM |
| Menos grave | Advertência escrita e/ou multa de 1 a 4 UTM |
| Leve | Advertência escrita |

Reclamação: pelo comitê de administração ou por percentual de copropietários/arrendatários definido em regulamento; prescrição de 2 anos (item 14). Sanções são publicadas no registro (item 11).

Lacuna: o MINVU declara que não tem competência para fiscalizar ou garantir os processos de administração (item 1). Não encontramos decisão pública de eliminação ou suspensão de PJ administradora.

### 5.3 Lacunas na seção PJ

- **SIC:** nenhuma sanção a administradora PH encontrada. Existe a Resolução 28367 (12-05-2022) sobre um conjunto residencial; lida só nos metadados, sem confirmar assunto nem infração. Não entra como caso.
- **Supersociedades:** o Ofício 220-001224 (20-01-2015) tem título (lido só em snippet) que indica que o regime de PH não é competência da Supersociedades; conteúdo não lido (erro de certificado). Ofício de 2020 (snippet: "conflitos de interesses do administrador"): número divergente (220-196254 no snippet; 220-196360 na URL de trabalho); conteúdo não lido; não usado como fonte. Não há sanção pública a administradora PH encontrada.
- **Registro na Colômbia:** não existe registro público nacional de administradoras PH; não encontramos cancelamento ou suspensão.
- **Comissões ocultas e seguros:** não encontramos caso colombiano de comissão oculta. AR-01 relata liquidação sem apólice (dado agregado).
- **Superfinanciera sobre administradora PH:** não encontrado. PJ-04 é constructora.
- **Fiscalía sobre PJ administradora:** não encontrado.
- **Chile:** não encontramos sanção pública a PJ administradora nem publicação de sanção de PJ no registro.
- **México:** dados de CDMX não separam PF de PJ.

---

## 6. Classificação para base compartilhada entre inquilinos

Regra: compartilha-se **padrão, sinal, controle e referência pública**. Não se compartilham **dados identificáveis** (pessoas, conjuntos, valores específicos, contas, endereços, URLs com nome).

| Tipo de dado | Compartilhável? | Exemplo |
|---|---|---|
| Tipologia e padrão de risco | Sim | "pagamento a conta de titular pessoal" |
| Sinal com regra e limiar | Sim; limiar marcado [INFERENCIA] | "alteração de banco do fornecedor → bloqueio" |
| Controle recomendado | Sim | "confirmação fora de banda" |
| Caso público (ID, ano, cidade, tipo de fonte) | Sim, sem nomes | "CO-02 (Bogotá, 2013–2018)" |
| Nome de pessoa acusada | Não, em nenhuma hipótese | — |
| Nome de empresa ou constructora | Não | — |
| Nome de conjunto, endereço, bloco | Não | — |
| Valor de caso vinculado a conjunto | Não; valor agregado por tipologia pode ser usado | "~122 M" só na base restrita |
| Dados de residentes (nome, unidade, cota, documento, telefone) | Não | — |
| Dados bancários (conta, banco, e-mail) | Não | — |
| URL de fonte com nome no caminho | Não | — |

Base restrita (acesso só à Auditoria e ao Compliance do tenant que originou o dado): nomes de conjunto, valores, documentos de origem e rastreio de decisão.

---

## 7. Uso pelos agentes: regras e checklists

Cada regra tem gatilho (dado), agente responsável, ação permitida e segregação. Ações: alerta, bloqueio preventivo (liberação só por humano com dupla aprovação), registro. Sanção, denúncia e destituição são sempre humanas (residual, ADR-019).

| Regra | Gatilho (dado) | Agente responsável | Ação permitida | Segregação |
|---|---|---|---|---|
| R-01 | Conta de destino fora do cadastro de fornecedores e funcionários | Tesouraria | bloqueio até dupla aprovação | quem paga ≠ quem aprova |
| R-02 | Transferência a titular pessoal de administrador ou funcionário | Auditoria, Jurídico | alerta; bloqueio | auditor não opera pagamentos |
| R-03 | Diferença entre relatório e extrato acima da tolerância | Contabilidade | relatório "não publicável"; alerta | quem concilia ≠ quem publica |
| R-04 | Extrato recebido fora do canal do banco | Auditoria | solicita extrato direto | — |
| R-05 | Pagamento sem contrato ou ordem de compra ativa | Compras | bloqueio | compras ≠ tesouraria |
| R-06 | Beneficiário com vínculo declarado ou detectado | Compliance de terceiros | bloqueio e revisão | — |
| R-07 | Fatura não validada na fonte oficial | Contabilidade | alerta | — |
| R-08 | Alteração de banco, assinatura ou e-mail de fornecedor | Tesouraria, Segurança | bloqueio do canal novo até confirmação fora de banda | quem altera ≠ quem confirma |
| R-09 | Alteração de perfil de autorização sem solicitação registrada | Auditoria | alerta | — |
| R-10 | Prêmio pago ≠ prêmio da apólice | Seguros | alerta | — |
| R-11 | Apólice não verificável | Seguros | solicita certificado à seguradora | — |
| R-12 | Funcionário sem contrato ativo ou sem registro de atividade | RH/Folha | alerta | quem lança folha ≠ quem aprova |
| R-13 | Encargo social não pago ou pago a menor | Contabilidade, Jurídico | alerta; Jurídico avalia com [PENDIENTE-ASESOR] | — |
| R-14 | Vínculo com constructora ou administração provisória | Compliance | marcação de "conflito"; decisão humana | — |
| R-15 | Relatório de transição não entregue em 30 dias | Auditoria | alerta | — |
| R-16 | Cobrança ou contrato acima da alçada sem ata | Assembleias | bloqueio de emissão | — |
| R-17 | Aumento de cota acima do índice de referência | Atendimento, Jurídico | alerta | — |
| R-18 | Movimento em espécie ou cheque ao portador | Tesouraria, Auditoria | bloqueio | — |
| R-19 | Relatório atrasado ou mandato vencido | Assembleias | alerta | convocação é humana |
| R-20 | Assinante de ato sem vínculo ativo | Governança | bloqueio do ato | — |
| R-21 | Fatura cedida ou beneficiário diferente do fornecedor | Compras, Contabilidade | bloqueio até confirmação | — |

Checklist mínimo por pagamento acima da alçada: fornecedor cadastrado e sem vínculo; contrato ou ordem de compra ativa; fatura validada; recebimento confirmado; conta de destino igual à cadastrada; aprovação de agente diferente do que executou; ata registrada quando exigido.

Checklist mínimo por relatório publicado: saldo conferido com extrato direto; conciliação sem diferença não justificada; apólices verificadas; folha conferida com contratos; movimentos em espécie = zero; prazo de prestação de contas cumprido.

---

## 8. Lacunas de fonte

- Colômbia: 9 casos com fato alegado ou decidido + 1 decisão judicial sem fraude (meta: 12 casos com fraude; faltam 3). Motivos: poucos casos de imprensa com decisão; sem base pública de denúncias administrativas; superintendências não publicam sanção a administradora PH.
- Colômbia: sem registro público de administradoras; sem dados de cancelamento ou suspensão; sem caso de comissão oculta com seguro.
- SIC: Resolução 28367 (2022) não confirmada (só metadados). Lead, não caso.
- Supersociedades: competência sobre PH não confirmada por ofício completo (só título em snippet; uma tentativa de leitura falhou por certificado).
- Argentina (CABA): Boletim Oficial (PE-DIS-SECGVC-DGDYPC-3359-24 e 3751-24) não lido (timeout). Não usado como caso.
- Argentina (PBA): dado agregado de imprensa (realpolitik) sem fonte oficial lida.
- México: dados de CDMX não separam PF de PJ. MX-01 vem de matéria jornalística.
- Chile: BioBioChile e Chilevisión são jornalismo baseado em denúncias ou auditoria privada não verificada. Emol (2017) é anterior à Lei 21.442.
- Peru, Equador, Panamá, Costa Rica: nenhum caso público encontrado nas buscas.
- Espanha: referência comparativa apenas. Brasil: fora do sistema (D-O1).
- Fontes de baixa verificação: Semana (alegações; a empresa respondeu), Las2orillas (jornalismo cidadão), La Veintitrés (denúncia de grupo de copropietários; operador nega), Caracol e El Tiempo (presunto).

---

## 9. Link check

Verificação por leitura (`read`) ou por snippet (marcado). URLs marcadas "restrita" têm nome de pessoa, empresa ou conjunto no caminho ou no conteúdo. Por regra da seção 6, o caminho completo fica só na lista restrita de fontes; aqui está registrado o domínio, a data e o status.

| Fonte | Tipo de verificação | Situação |
|---|---|---|
| Fiscalía, 18-04-2013: `https://www.fiscalia.gov.co/noticias/condenado-administrador-de-conjunto-residencial-por-robarse-las-cuotas-de-administracion` | lido | OK (CO-01) |
| El Tiempo, 20-03-2021 (CO-02 a CO-05): domínio eltiempo.com; URL completa não recuperada na lista de trabalho; caminho com nome de pessoa | não recuperada | Não verificado; figuras e datas marcadas como não verificadas |
| Caracol Radio, 01-12-2025: `https://caracol.com.co/2025/12/01/presunto-desfalco-de-700-millones-en-unidad-residencial-exadministradora-estaria-involucrada` | lido | OK (CO-06) |
| SIC Resolução 28367 (2022): domínio sedeelectronica.sic.gov.co; caminho com nome de conjunto | metadados | Restrita; não usada como caso |
| Corte Suprema SC395-2023: `https://cortesuprema.gov.co/corte/wp-content/uploads/2024/01/SC395-2023-2019-51790-01.pdf` | lido (resumo) | OK (CO-07) |
| Tese, Universidad Colegio Mayor de Cundinamarca, 2024: `https://repositorio.universidadmayor.edu.co/server/api/core/bitstreams/ecd51ad7-c23e-4d6d-9bd9-0caa08fa2d33/content` | lido | OK (contexto acadêmico; Q-1, Q-2) |
| Semana, 28-02-2026 (CO-08): domínio semana.com; caminho com nome de conjunto | lido | Restrita; figuras tratadas como alegação |
| Las2orillas, 31-03-2025 (CO-09): domínio las2orillas.co; caminho com nome de conjunto | lido | Restrita; figuras tratadas como alegação |
| Superfinanciera, Resolução 0181 (09-02-2023): domínio superfinanciera.gov.co; caminho com nome de empresa, omitido (URL completa na lista restrita de fontes) | lido | OK; Resolução 0181 confirmada (PJ-04; não é administradora PH) |
| Supersociedades, Ofício 220-001224 (2015) | snippet; leitura falhou (certificado) | Não verificado por leitura |
| Supersociedades, Ofício 220-196254 / 220-196360 (2020) | snippet | Não verificado por leitura; número divergente |
| La Veintitrés, 14-02-2026 (CO-10): domínio laveintitres.com; caminho com nome de edifício | lido | Restrita |
| La Jornada, 04-08-2025: `https://www.jornada.com.mx/2025/08/04/capital/027n1cap` | HTTP 403 (curl); não lido | Não verificado (MX-01) |
| realpolitik, 16-03-2024: `https://realpolitik.com.ar/nota/56428/consorcios-este-ano-ya-hubo-350-denuncias-contra-los-administradores` | lido | OK (PJ-08) |
| Boletim Oficial CABA (3359-24 / 3751-24) | não lido (timeout) | Não verificado |
| BioBioChile, 26-08-2026: `https://www.biobiochile.cl/especial/bbcl-investiga/noticias/articulos/2026/08/26/propietarios-en-pie-de-guerra-la-batalla-contra-administradores-de-edificios-por-fraudes-millonarios.shtml` | lido | OK (CL-01 a CL-08) |
| Emol, 03-04-2017: `https://www.emol.com/noticias/Nacional/2017/04/03/852404/PDI-investiga-denuncias-de-fraude-en-administracion-de-edificios-y-condominios.html` | lido (https; http falha de conexão) | OK (CL-09, CL-10) |
| Chilevisión, 05-02-2020: `https://www.chilevision.cl/noticias/reportajes/a-fondo/administradores-en-la-mira-irregularidades-que-hacen-subir-los-gastos-comunes-en-condominios` | lido | OK (CL-11, CL-12; figuras de auditor privado tratadas como alegação) |
| MINVU, reclamação (CL-13): domínio documentos.minvu.cl; conteúdo com nome de edifício | lido | Restrita (conteúdo) |
| MINVU, FAQ 2026: `https://www.minvu.gob.cl/wp-content/uploads/2026/06/Preguntas-frecuentes.pdf` | lido | OK (seção 5.2) |
| Pulzo, 13-09-2024: `https://www.pulzo.com/nacion/administradores-conjuntos-cerrados-estarian-extralimitando-funciones-PP3939251` | lido | OK; sem caso (contexto) |
| BCN, DS 5 (2024): `https://www.bcn.cl/leychile/navegar?idNorma=1202148` | snippet | Não usado como caso |

Conclusão do link check: lidas e OK: Fiscalía, Caracol, Corte Suprema, tese, realpolitik, BioBio, Emol (https), Chilevisión, MINVU FAQ, Pulzo, Superfinanciera. Restritas por nome no caminho ou conteúdo: El Tiempo (URL completa não recuperada), SIC, Semana, Las2orillas, La Veintitrés, MINVU reclamação. Não verificadas: CABA (timeout), Supersociedades ×2 (certificado; número divergente), La Jornada (403).

---

## 10. Pendências para assessoria jurídica (`[PENDIENTE-ASESOR]`)

- **Q-1 (penal, CO):** enquadramento de administradora PH como sujeito ativo de abuso de confiança (art. 249 CP), abuso de confiança qualificado (art. 250, n. 4) e administração desleal (art. 250-B). A tese de 2024 indica dúvida sobre o sujeito ativo qualificado do art. 250-B.
- **Q-2 (Lei 675/2001, CO):** natureza da responsabilidade da administradora PJ e de seus administradores (arts. 36, 38 n. 1, 50, 51, 55: leitura da tese, sem parecer). Há responsabilidade solidária?
- **Q-3 (Lei 21.442, Chile):** aplicação das sanções do item 15 a PJ administradora e publicação no registro; competência do MINVU e das SEREMI, já que o MINVU declara não ter poder de fiscalização (item 1).
- **Q-4 (competência, CO):** papel da SIC e da Supersociedades sobre PH; confirmar que não há sanção pública a administradora PH.
- **Q-5 (dados pessoais, CO):** compartilhamento de padrões entre inquilinos e de casos com nomes de terceiros (Lei 1581/2012). A regra de anonimização da seção 6 basta?
- **Q-6 (defamação e presunção):** uso de denúncias e de imprensa para gerar sinal ou regra automatizada sobre pessoa identificável.
- **Q-7 (consumo):** cobrança acima do índice e contratos sem assembleia; proteção ao consumidor (Lei 1480/2011) e competência da SIC.
- **Q-8 (Argentina, CABA):** Ley 941 e registro de administradores; uso da matrícula como controle.
- **Q-9 (México):** competência da Prosoc (CDMX) sobre PF e PJ; efeito das sanções.
- **Q-10 (agentes, ADR-019):** limite do bloqueio preventivo por agente (R-01, R-05, R-08, R-16, R-18) antes de decisão humana; responsabilidade do agente como "funcionário".

---

## Anexo: exemplo de uso pelos agentes (CO-08 e CO-09, presunto)

- CO-08: R-14 (vínculo com constructora) e R-16 (contrato sem ata) disparam; Compliance marca "conflito"; Assembleias bloqueia emissão de cota nova. Decisão sobre o contrato é humana.
- CO-09: R-15 (contabilidade de transição) e R-18 (efetivo) disparam; Auditoria solicita extrato direto e bloqueia movimentos em espécie.

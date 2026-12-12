# GestiaPH — Autonomia do agente: matriz completa por domínio

> **AUDITORIA-C (2026-12-12):** DIVERGÊNCIA NÃO RESOLVIDA de teto/faixas da pontuação: anexo 02/relatório/faltas/autonomia usam teto 1050/piso 0 (Excelente ≥1020); spec 03/backlog usam techo 1200/piso 400 (Destacado ≥1050, simulação 1177/1024/965). Não implementar faixas até decisão canônica registrada — ver achado C-05 da auditoria frente C.


**Frente 2/3 · 2026-12-12 · Assinatura: System Designer C + Architect C**
Coordenação: Lume (centro). Desenho/documentação pronto para codar — não é
implementação nem assessoria jurídica. Fontes: blueprint
(`../blueprint/`, 77 módulos, 36 épicos, 4 ondas), dashboards (7 contextos,
43/97 telas v1), marketplace de fornecedores (64 categorias), manutenção
preventiva (M11/M23/M44), check-points QR/NFC (95 tipos, 8 equipes), pontuação
(1000 pontos, M52), faltas (204, 4 níveis) e contestação (P1–P4, CST art. 115).

## Números crus

```
Domínios                       11
Ações concretas classificadas  139
  A agente decide e executa    49  (35%)
  B agente prepara, humano 1 toque aprova  46  (33%)
  C só humano, agente organiza evidência   44  (32%)
Domínio mais autônomo          PQRS / manutenção / Baileys / suporte (A=5)
Domínio menos autônomo         assembleia / financeiro / pontuação / SaaS (C=5)
Regra dura                     0 sanção, 0 voto, 0 débito bancário, 0 terminación automáticos
```

| # | Domínio | A | B | C | Total |
|---|---|---:|---:|---:|---:|
| 1 | Pontuação / faltas / contestação | 4 | 4 | 5 | 13 |
| 2 | Portería / acesso | 5 | 4 | 4 | 13 |
| 3 | PQRS | 5 | 4 | 3 | 12 |
| 4 | Financeiro / cartera / pagamentos | 4 | 5 | 5 | 14 |
| 5 | Assembleia / votação | 4 | 4 | 5 | 13 |
| 6 | Contratos / marketplace / compras | 4 | 5 | 4 | 13 |
| 7 | Manutenção preventiva/corretiva + check-points | 5 | 4 | 3 | 12 |
| 8 | Notificações Baileys (M74) | 5 | 4 | 3 | 12 |
| 9 | IoT / câmeras | 4 | 4 | 4 | 12 |
| 10 | Suporte / atendimento | 5 | 4 | 3 | 12 |
| 11 | Administração do SaaS (plataforma L0) | 4 | 4 | 5 | 13 |
| | **Total** | **49** | **46** | **44** | **139** |

## As três faixas

- **A — Agente decide e executa sozinho.** Ato reversível, sem efeito sobre
  direito de terceiro, sem mover dinheiro, sem risco físico, com trilha de
  auditoria (M34) e desfazer em 1 ação. O humano vê no feed/relatório, não
  aprova antes. Ex.: classificar, agendar, lembrar, registrar, estornar por
  silêncio no prazo.
- **B — Agente revisa, recomenda e prepara; humano aprova com um toque.**
  O agente monta o pacote completo (evidência, cálculo, texto, consequência,
  alternativa) e o humano decide com aprovar/recusar/ajustar. Sem toque, nada
  executa — e o silêncio nunca vira aprovação onde há direito/dinheiro em jogo.
  Ex.: débito de pontos contestado, ordem de compra acima do umbral, resposta
  PQRS sensível.
- **C — Só humano.** O agente nem propõe a decisão: organiza evidência, prazos
  e dossiê com hash, e para. A decisão exige assinatura/motivação de quem
  responde legalmente (empregador, consejo, assembleia, representante legal).
  Ex.: terminación con justa causa, voto, adjudicação de licitação formal,
  quebra de sigilo de câmera.

## Teste de classificação (5 perguntas, nesta ordem)

1. **Direito:** cria/altera/extingue direito, sanção, voto ou vínculo de
   terceiro? → C (ou B se for só preparar o ato formal).
2. **Dinheiro:** move, compromete ou perdoa dinheiro acima do umbral do tenant,
   ou toca conta bancária alheia? → B no mínimo; débito/pagamento final → C.
3. **Segurança física:** libera acesso, arma, chave, interdição ou equipamento
   de risco? → humano ordena (B/C); agente só alerta e registra.
4. **Responsabilidade:** a lei exige motivação/assinatura de pessoa nomeada
   (art. 115, Ley 675, DIAN, SuperVigilancia)? → C.
5. **Reversibilidade:** se errar, desfaz em minutos sem dano a terceiro e sem
   registro permanente contra alguém? → A. Se não, sobe uma faixa.

**Escalada automática de faixa** (qualquer gatilho sobe A→B ou B→C): autoria
disputada, cruzamento de faixa de pontos, reincidência em jogo, fuero/
estabilidade reforçada, alegação de acoso/discriminação, valor acima do umbral,
menor de idade, dado sensível (Ley 1581), confiança do modelo baixa, evidência
contraditória, tenant em modo sombra (gate jurídico não assinado).

**Guardrails transversais (valem nos 11 domínios):** toda ação A/B grava
audit hash-chain com autor `agent:<id>`, regra aplicada e evidência; toda ação
A tem desfazer visível; nenhum agente aprova o próprio ato (segregação);
limites por tenant configuráveis, nunca acima do teto legal; modo sombra por
padrão até o gate do domínio fechar (ex.: G-FAL advogado trabalhista CO);
notificação disciplinar/jurídica nunca por Baileys — só aviso sem conteúdo.

---

## 1. Pontuação / faltas / contestação (M52, ledger 1000, teto 1050)

Base: 204 faltas em 4 níveis (leve −1..−5, média −6..−15, grave −16..−40,
extremamente grave −41..−80); contestação P1–P4 nos 4 níveis; punição legal
nunca automática.

| # | Ação concreta | Faixa | Justificativa curta |
|---|---|---|---|
| 1.1 | Detectar fato por sensor/QR/escala, abrir registro `pendente` com evidência e hash | A | Registro reversível; sensor sozinho nunca debita |
| 1.2 | Calcular pontos propostos pela tabela do nível e congelar débito ao abrir contestação | A | Aritmética determinística; congelar protege direito |
| 1.3 | Estornar débito leve/médio via A por silêncio do líder no prazo de triagem (≤2 dias hábeis) | A | Regra pré-aprovada; reversível e a favor do colaborador |
| 1.4 | Agendar prazos (descargos ≥5 dias, impugnação ≥5 dias), lembrar partes, montar traslado das provas | A | Organização de prazo; sem decidir mérito |
| 1.5 | Validar na triagem débito leve/média via A com evidência objetiva (confirmar nível/pontos) | B | Efeito sobre histórico laboral; humano valida, 1 toque |
| 1.6 | Decidir contestação P1/P2 (leve/média via A) de quem não aplicou o débito | B | Contraditório exige julgador ≠ aplicador; agente recomenda |
| 1.7 | Propor agravante/atenuante que move um nível, com motivo escrito | B | Juízo de proporcionalidade; humano assume o motivo |
| 1.8 | Recomendar pedido de substituição de serviço terceirizado com dossiê anti-coadministração | B | Cobrar serviço ≠ disciplinar empregado alheio (art. 34) |
| 1.9 | Advertência formal (média via B em diante) após descargos art. 115 | C | Sanção legal: motivação e assinatura do empregador |
| 1.10 | Suspensão (≤8 dias/≤2 meses) ou multa (≤1/5 salário-dia) dentro do RIT | C | Sanção com teto legal; responsabilidade do empregador |
| 1.11 | Terminación con justa causa (CST art. 62/66), incl. baixo rendimento 62-9 | C | Extingue vínculo; agente nunca rotula justa causa |
| 1.12 | Medida imediata de segurança: retirar do posto, recolher arma/chave, revogar acesso | C | Segurança física; ordenada por humano, revisão ≤72h, 0 pontos |
| 1.13 | Glosa a empresa fornecedora após contraditório, nunca abaixo da tarifa mínima | C | Dinheiro + contrato; aprovação humana pós-contraditório |

## 2. Portería / acesso (M3/M4, M21, QR/NFC)

| # | Ação concreta | Faixa | Justificativa curta |
|---|---|---|---|
| 2.1 | Registrar entrada/saída de visitante autorizado, pacote e correspondência com foto | A | Registro reversível; autorização já dada pelo residente |
| 2.2 | Validar QR/NFC de check-point e de visitante pré-autorizado dentro da janela | A | Verificação determinística de credencial válida |
| 2.3 | Avisar residente da chegada (Baileys/push) e escalar visitante sem resposta em X min | A | Notificação; sem liberar acesso por silêncio |
| 2.4 | Marcar leitura duplicada/fora de janela/suspeita e abrir ocorrência para o supervisor | A | Classificação de evidência; não acusa ninguém |
| 2.5 | Gerar lista de pré-autorizados do dia e relevo de turno com pendências | A | Organização operacional reversível |
| 2.6 | Autorizar visitante sem pré-autorização após contato com residente | B | Acesso físico a terceiro; porteiro/residente aprova |
| 2.7 | Liberar técnico de fornecedor fora da janela agendada da OT | B | Segurança + contrato; supervisor aprova com evidência |
| 2.8 | Bloquear credencial de visitante/colaborador por ocorrência registrada | B | Restringe acesso; reversível mas afeta pessoa nomeada |
| 2.9 | Aprovar mudança de regra de acesso (horário, área restrita, vagas de visitante) | B | Regra do conjunto; administrador/consejo aprova |
| 2.10 | Entregar chave mestra / liberar acesso a unidade sem morador presente | C | Risco patrimonial máximo; só humano responsável, em acta |
| 2.11 | Revogar acesso de colaborador em medida de segurança ou desligamento | C | Vínculo laboral + segurança; ordem do empregador |
| 2.12 | Decidir entrada de autoridade/força pública e entrega de imagens | C | Responsabilidade legal; agente só preserva evidência |
| 2.13 | Autorizar porte de arma no posto e troca de vigilante armado | C | DL 356/1994, credencial; fora de qualquer automação |

## 3. PQRS (M5)

| # | Ação concreta | Faixa | Justificativa curta |
|---|---|---|---|
| 3.1 | Classificar PQRS (tipo, urgência, módulo dono), deduplicar e rotear à equipe certa | A | Triagem reversível; erro corrige sem dano |
| 3.2 | Acusar recebimento com radicado, prazo legal e canal de acompanhamento | A | Ato de registro; cumpre prazo sem decidir mérito |
| 3.3 | Converter PQRS de dano físico em OT corretiva (M11) com foto e localização | A | Encaminhamento operacional; OT segue fluxo próprio |
| 3.4 | Responder pergunta factual com dado do próprio solicitante (saldo, horário, reserva) | A | Dado do titular, fonte verificável, reversível |
| 3.5 | Escalar PQRS vencendo prazo: lembrete, depois fila L1 da administradora | A | Escalada de prazo; não decide conteúdo |
| 3.6 | Redigir resposta de mérito a reclamação de convivência/ruído com evidência anexa | B | Afeta vizinhos nomeados; humano aprova o texto |
| 3.7 | Propor acordo/mediação (horário, reparo, compensação sem dinheiro) | B | Compromisso entre partes; humano valida termos |
| 3.8 | Fechar PQRS como improcedente/duplicada com justificativa ao solicitante | B | Nega pedido de terceiro; exige aval humano |
| 3.9 | Responder PQRS com alegação de acoso, discriminação ou ameaça | B | Sensível e jurídico; agente prepara, humano assina |
| 3.10 | Impor multa/sanção de convivência prevista no regulamento interno | C | Sanção: devido processo e órgão competente (Ley 675) |
| 3.11 | Decidir PQRS que pede dado de outro residente/unidade | C | Ley 1581; divulgação é decisão humana fundamentada |
| 3.12 | Assumir responsabilidade civil do conjunto e oferecer indenização | C | Dinheiro + responsabilidade; consejo/administrador decide |

## 4. Financeiro / cartera / pagamentos (M8/M9/M13, DIAN)

| # | Ação concreta | Faixa | Justificativa curta |
|---|---|---|---|
| 4.1 | Gerar cuotas recorrentes pelo orçamento aprovado e emitir conta de cobrança | A | Execução de orçamento já aprovado em assembleia |
| 4.2 | Conciliar pagamento recebido (PSE/Wompi/Bre-B) com a unidade e baixar cartera | A | Casamento determinístico; estorno contábil reversível |
| 4.3 | Calcular juros de mora e desconto por pronto pago conforme regra do tenant | A | Aritmética de regra pré-aprovada, auditável |
| 4.4 | Enviar lembrete de vencimento e estado de conta ao titular | A | Notificação ao próprio devedor; sem exposição a terceiros |
| 4.5 | Propor acordo de pagamento de cartera vencida (parcelas, prazo) dentro da política | B | Compromete receita futura; administrador aprova |
| 4.6 | Aprovar nota de crédito / ajuste de saldo por erro de cobrança | B | Altera direito de crédito; humano confere evidência |
| 4.7 | Liberar CxP de fornecedor com fatura DIAN conferida e PILA do mês válida | B | Dinheiro saindo; 1 toque com pacote de conferência |
| 4.8 | Classificar gasto fora do orçamento e pedir remanejamento de rubrica | B | Desvio orçamentário; consejo aprova |
| 4.9 | Suspender benefício/serviço por mora onde o regulamento permite | B | Restringe direito do residente; humano valida caso a caso |
| 4.10 | Executar débito/pagamento na conta bancária da copropiedad | C | Dinheiro alheio sem custódia da plataforma; só titular |
| 4.11 | Perdoar dívida, juros ou multa acima do umbral da política | C | Renúncia de crédito do conjunto; órgão competente decide |
| 4.12 | Publicar lista de devedores / reportar a central de risco | C | Honra e dado pessoal; decisão humana com base legal |
| 4.13 | Assinar estados financeiros e declaração DIAN (contador/revisor fiscal) | C | Assinatura profissional regulada; agente só prepara |
| 4.14 | Abrir processo jurídico de cobrança / embargo de unidade | C | Ação judicial; advogado e representante legal decidem |


## 5. Assembleia / votação (Ley 675)

| # | Ação concreta | Faixa | Justificativa curta |
|---|---|---|---|
| 5.1 | Montar censo de coeficientes e lista de habilitados a partir do cadastro | A | Cálculo determinístico sobre dado já registrado |
| 5.2 | Enviar convocatória com ordem do dia, documentos e lembretes de quórum | A | Notificação de ato já decidido pelo convocante |
| 5.3 | Registrar presença/procuração, calcular quórum em tempo real e alertar falta | A | Contagem auditável; não valida poder disputado |
| 5.4 | Transcrever sessão, gerar rascunho de acta e lista de acordos com responsáveis | A | Rascunho reversível; acta vale após assinatura |
| 5.5 | Validar procuração com assinatura duvidosa ou poder amplo | B | Afeta direito de voto; mesa aprova com evidência |
| 5.6 | Habilitar voto de unidade em mora onde o regulamento condiciona | B | Direito político interno; humano aplica a regra ao caso |
| 5.7 | Propor texto de acordo (orçamento, cuota extraordinaria) para deliberação | B | Agente redige e simula impacto; assembleia decide |
| 5.8 | Certificar resultado parcial e recomendar recontagem por divergência | B | Integridade do processo; mesa decide recontar |
| 5.9 | Votar em nome de copropietário, mesmo com procuração genérica no sistema | C | Voto é ato pessoal do titular/apoderado humano |
| 5.10 | Declarar quórum, abrir/fechar votação e proclamar resultado | C | Ato formal da mesa; responsabilidade legal da acta |
| 5.11 | Aprovar orçamento, cuota extraordinaria ou reforma de regulamento | C | Decisão soberana da assembleia; agente só simula |
| 5.12 | Eleger/remover consejo, administrador ou revisor fiscal | C | Eleição de pessoas; nenhum agente propõe vencedor |
| 5.13 | Anular votação ou acordo por vício de convocatória/quórum | C | Juízo jurídico; consejo/advogado/juiz decide |

## 6. Contratos / marketplace / compras (M43 licitação, M24, 64 categorias)

| # | Ação concreta | Faixa | Justificativa curta |
|---|---|---|---|
| 6.1 | Verificar documento de fornecedor (NIT/RUT, cámara <30 dias, licença) e marcar vencimento | A | Conferência determinística; vencido suspende novo contrato |
| 6.2 | Normalizar cotação à unidade comparável e montar quadro comparativo cego | A | Organização de evidência; não escolhe vencedor |
| 6.3 | Emitir ordem de compra direta até o umbral, de catálogo já contratado | A | Execução de contrato-marco aprovado; valor limitado |
| 6.4 | Registrar recebimento de insumo com foto e conferir quantidade vs. OC | A | Registro físico reversível; divergência escala |
| 6.5 | Abrir RFQ comparável (motor M43) com critério de avaliação publicado antes | B | Compromete processo de compra; humano lança |
| 6.6 | Recomendar adjudicação de RFQ com score, preço e risco de gate legal | B | Dinheiro e fornecedor; consejo/administrador aprova |
| 6.7 | Aprovar compra acima do umbral ou fora de catálogo contratado | B | Compromisso financeiro; 1 toque com comparativo |
| 6.8 | Renovar contrato recorrente com reajuste dentro do índice pactuado | B | Continuidade com custo; humano confirma vigência |
| 6.9 | Trocar conta bancária de fornecedor (MFA + alerta ao consejo) | B | Fraude clássica; dupla conferência humana obrigatória |
| 6.10 | Assinar contrato, aditivo ou terminación de contrato de serviço | C | Vínculo jurídico; representante legal assina |
| 6.11 | Adjudicar licitação formal selada acima do umbral do regulamento | C | Ato formal com ata; órgão competente decide |
| 6.12 | Listar fornecedor de gate duro sem licença (vigilância, fumigação, ONAC) | C | Bloqueio legal absoluto; nem humano aprova no sistema |
| 6.13 | Aceitar presente/comissão de fornecedor ou indicar fornecedor com conflito | C | Conflito de interesse; agente só registra declaração |

## 7. Manutenção preventiva/corretiva + check-points (M11/M21/M23/M44)

| # | Ação concreta | Faixa | Justificativa curta |
|---|---|---|---|
| 7.1 | Gerar cronograma 13 meses dos planos (calendário/uso/IoT) e marcar vencido derivado | A | Derivação determinística; vencido nunca digitado |
| 7.2 | Criar OT preventiva, atribuir à equipe/fornecedor contratado e lembrar T-7/2/0 | A | Execução de plano aprovado; reversível |
| 7.3 | Escalar ponto de check-point não visitado: supervisor → administrador → fila L1 | A | Escalada de prazo; não pune ninguém |
| 7.4 | Abrir OT corretiva a partir de achado de ronda/PQRS com foto e criticidade sugerida | A | Registro de achado; aceite segue fluxo humano |
| 7.5 | Alertar certificação vencendo (60/30/15/7/0) e risco de cobertura de póliza | A | Alerta de prazo legal; sem fechar certificação |
| 7.6 | Aprovar aplazado de preventivo com motivo de catálogo e nova data dentro do teto | B | Adia obrigação; criticidade exige aval humano |
| 7.7 | Aceitar OT concluída com checklist, medições e fotos antes/depois | B | Aceite segregado de quem executou; humano confere |
| 7.8 | Autorizar corretiva urgente acima do umbral (bomba, ascensor, RCI) | B | Dinheiro + segurança; 1 toque com evidência do dano |
| 7.9 | Interditar área/equipamento (piscina, ascensor) por risco e avisar residentes | B | Segurança física; humano ordena, agente comunica |
| 7.10 | Fechar certificação legal (ascensor ONAC, RCI, tanque, RETIE) sem anexo válido | C | Certifica quem é credenciado; sistema bloqueia sem anexo |
| 7.11 | Declarar equipamento apto após falha de segurança e religar sistema crítico | C | Risco a pessoas; técnico responsável assina |
| 7.12 | Baixar ativo do patrimônio e aprovar fundo de reposição/substituição maior | C | Patrimônio do conjunto; consejo/assembleia decide |

## 8. Notificações Baileys (M74 — decisão D6: biblioteca não oficial)

Premissa de Julio: WhatsApp via Baileys, risco de ban assumido, mitigado com
número da administradora, opt-in, ritmo conservador, fallback email/push e
abstração de canal no M74. A autonomia aqui é limitada pelo risco do canal.

| # | Ação concreta | Faixa | Justificativa curta |
|---|---|---|---|
| 8.1 | Enviar lembrete transacional a quem deu opt-in (cuota, OT, visita, pacote) | A | Consentimento registrado; conteúdo de template aprovado |
| 8.2 | Escolher canal por fallback (Baileys → push → email) após falha de entrega | A | Roteamento técnico reversível |
| 8.3 | Aplicar ritmo conservador, janela horária e teto por número para evitar ban | A | Proteção do canal; regra pré-aprovada |
| 8.4 | Responder palavra-chave factual (saldo próprio, horário, estado da OT) | A | Dado do titular, template fechado |
| 8.5 | Registrar opt-in/opt-out e suprimir número que pediu saída | A | Cumprir consentimento é obrigatório, não discricionário |
| 8.6 | Enviar comunicado massivo do conjunto (corte de água, assembleia) | B | Alcance coletivo e risco de ban; humano aprova texto/lista |
| 8.7 | Iniciar conversa com residente sem opt-in prévio por urgência operacional | B | Sem consentimento; humano assume a exceção |
| 8.8 | Trocar número remetente da administradora após ban/restrição | B | Identidade do canal; humano valida novo número |
| 8.9 | Responder reclamação recebida por WhatsApp com texto livre gerado | B | Conversa aberta com terceiro; humano aprova antes de enviar |
| 8.10 | Enviar notificação disciplinar, jurídica ou de cobrança coativa por Baileys | C | Canal não oficial não prova entrega; só aviso sem conteúdo |
| 8.11 | Enviar dado de terceiro (devedor, colaborador, câmera) a grupo/lista | C | Ley 1581 + difamação; decisão humana fundamentada |
| 8.12 | Usar número pessoal de colaborador/residente como remetente da plataforma | C | Expõe pessoa e viola desenho D6; proibido no sistema |

## 9. IoT / câmeras (M21, sensores, CCTV)

| # | Ação concreta | Faixa | Justificativa curta |
|---|---|---|---|
| 9.1 | Registrar leitura de sensor (nível de tanque, vibração de bomba) e abrir OT por condição | A | Telemetria de equipamento; sem dado de pessoa |
| 9.2 | Detectar câmera offline / check-point sem leitura e abrir chamado técnico | A | Saúde do sistema; reversível |
| 9.3 | Marcar evento de movimento em área comum fora de horário e alertar portería | A | Alerta para humano olhar; não identifica pessoa |
| 9.4 | Aplicar retenção e expurgo automático de gravação vencida conforme política | A | Cumprir retenção Ley 1581 é regra, não escolha |
| 9.5 | Exportar clipe de incidente para dossiê interno com hash e cadeia de custódia | B | Evidência sensível; supervisor aprova a exportação |
| 9.6 | Ajustar zona de detecção / sensibilidade de alarme de área comum | B | Afeta vigilância de todos; administrador aprova |
| 9.7 | Compartilhar acesso temporário a câmera com técnico de manutenção | B | Acesso a imagem de terceiros; prazo e aval humano |
| 9.8 | Correlacionar evento IoT com colaborador de turno para abrir registro `pendente` | B | Aponta pessoa nomeada; humano valida antes de virar fato |
| 9.9 | Identificar pessoa por reconhecimento facial ou biometria | C | Dado biométrico sensível; fora do desenho, exige base legal |
| 9.10 | Entregar gravação a residente, empresa ou autoridade | C | Divulgação de imagem de terceiros; decisão humana legal |
| 9.11 | Instalar câmera em área privativa ou apontar para interior de unidade | C | Intimidade; proibido sem ordem/consentimento válido |
| 9.12 | Usar gravação como prova única para sanção disciplinar | C | Prova controvertida exige processo P3/P4, não automação |

## 10. Suporte / atendimento (residente, administradora L1, plataforma)

| # | Ação concreta | Faixa | Justificativa curta |
|---|---|---|---|
| 10.1 | Responder dúvida de uso com base na documentação (como pagar, reservar, votar) | A | Informação pública do produto; reversível |
| 10.2 | Resetar senha/PIN do próprio titular com verificação de identidade | A | Ato do titular autenticado; auditado |
| 10.3 | Classificar chamado, atribuir fila (L1 administradora/L2 plataforma) e SLA | A | Triagem interna reversível |
| 10.4 | Enviar estado do chamado e pedir evidência faltante (foto, radicado) | A | Comunicação de processo; sem decidir mérito |
| 10.5 | Fechar chamado resolvido com confirmação do solicitante ou silêncio no prazo | A | Regra pré-aprovada; reabre com 1 toque |
| 10.6 | Conceder crédito de serviço / compensação dentro da política do plano | B | Dinheiro/benefício; humano aprova valor |
| 10.7 | Acessar conta do tenant em sessão de suporte somente leitura (break-glass) | B | Dado de terceiro; aval + auditoria, sem impersonation |
| 10.8 | Responder reclamação pública / avaliação negativa em nome do conjunto | B | Reputação de terceiro; humano aprova texto |
| 10.9 | Escalar para humano caso com ameaça, menor, saúde ou violência | B | Agente prepara resumo; humano assume a conversa |
| 10.10 | Prometer prazo, desconto ou funcionalidade fora da política/roadmap | C | Compromisso comercial; só quem responde pela empresa |
| 10.11 | Alterar dado financeiro/laboral do tenant a pedido por chat sem processo | C | Fraude e direito de terceiro; fluxo formal obrigatório |
| 10.12 | Encerrar conta, apagar dados do tenant ou exportar base completa | C | Irreversível + Ley 1581; titular e plataforma decidem |

## 11. Administração do SaaS (plataforma L0, 7 contextos)

| # | Ação concreta | Faixa | Justificativa curta |
|---|---|---|---|
| 11.1 | Provisionar tenant novo a partir de template (papéis, catálogo workforce, check-points essenciais) | A | Idempotente e reversível; sem dado de terceiro ainda |
| 11.2 | Monitorar saúde (RLS, fila M74, jobs), alertar e reiniciar serviço degradado | A | Operação técnica reversível, sem tocar dado do tenant |
| 11.3 | Gerar relatório agregado anonimizado multi-conjunto (benchmark, KPI L1) | A | Agregado sem cruzar `coproperty_id` por baixo do RLS |
| 11.4 | Aplicar atualização/migration fora da fila viva em janela aprovada | A | Processo já aprovado; rollback ensaiado |
| 11.5 | Habilitar módulo/feature flag para um tenant piloto | B | Muda superfície e risco do tenant; humano libera |
| 11.6 | Suspender tenant por inadimplência do SaaS após avisos e carência | B | Corta serviço de muitos; humano confirma o caso |
| 11.7 | Conceder desconto, plano especial ou carência comercial | B | Receita da plataforma; aprovação comercial humana |
| 11.8 | Publicar mudança de termos, preço ou política de dados aos tenants | B | Efeito contratual coletivo; humano assina o texto |
| 11.9 | Ler dinheiro individual ou dado laboral de tenant fora de suporte auditado | C | Operador nunca lê tenant por curiosidade; break-glass ou nada |
| 11.10 | Impersonar usuário (act-as de escrita) em qualquer contexto | C | Proibido no desenho; só leitura auditada |
| 11.11 | Alterar regra de RLS, papel global ou permissão cross-tenant em produção | C | Segurança estrutural; revisão humana + fila de migrations |
| 11.12 | Vender/compartilhar dado de tenant ou treinar modelo com dado identificável | C | Ley 1581 e confiança; decisão da empresa, nunca do agente |
| 11.13 | Desligar tenant definitivamente, apagar base ou transferir titularidade | C | Irreversível; contrato e titular decidem |

---

## Leitura da matriz (síntese para implementação)

1. **A concentra operação e registro** (49): classificar, agendar, lembrar,
   conciliar, escalar prazo, gerar documento. É onde o agente paga o custo —
   volume alto, erro barato, desfazer fácil.
2. **B concentra juízo com pacote pronto** (46): o ganho é o humano decidir em
   segundos com evidência, cálculo e consequência na tela — fila de aprovação
   única por contexto (administradora L1, condomínio L2, plataforma L0), nunca
   aprovação por silêncio.
3. **C concentra assinatura e soberania** (44): sanção, voto, dinheiro saindo
   da conta, contrato, imagem de terceiro, RLS. O agente entrega dossiê com
   hash e prazo — e para. Quem assina, responde.
4. **Implementação por faixa:** A = regra determinística + audit + desfazer;
   B = `approval_request` com pacote, expiração e segregação (quem propõe ≠
   quem aprova); C = bloqueio de sistema (a rota nem existe para o agente),
   não apenas instrução de prompt.
5. **Modo sombra primeiro** nos domínios com gate aberto (faltas G-FAL,
   dinheiro/DIAN, Baileys): agente roda em A de registro e B de recomendação,
   sem efeito real, até o gate fechar e o tenant ligar a faixa.

**Assinado: System Designer C + Architect C** — frente 2/3 da autonomia do
agente GestiaPH, sob coordenação da Lume.

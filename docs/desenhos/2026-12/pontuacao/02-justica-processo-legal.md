# GestiaPH — Pontuação de colaboradores: justiça, processo humano e legalidade (Colômbia)

> **AUDITORIA-C (2026-12-12):** DIVERGÊNCIA NÃO RESOLVIDA de teto/faixas da pontuação: anexo 02/relatório/faltas/autonomia usam teto 1050/piso 0 (Excelente ≥1020); spec 03/backlog usam techo 1200/piso 400 (Destacado ≥1050, simulação 1177/1024/965). Não implementar faixas até decisão canônica registrada — ver achado C-05 da auditoria frente C.


**Frente:** Security C + FDE C, sob a Lume no centro. **Assinatura:** C (Segurança + FDE).
**Data:** 2026-12-12. **Insumos:** `gestiaph-time-papeis.md`, `gestiaph-checkpoints-relatorio.md`
(95 tipos de ponto, QR/NFC pelo app, anti-fraude proporcional, nenhuma sanção automática),
`../blueprint/07-decisoes.md` (D10 orquestrar físico, não executar; D6 Baileys; gates de asesor).
**Natureza:** desenho/documentação. Não é parecer jurídico; o gate da §11 exige asesor colombiano
antes de vender consequência trabalhista a partir do score.

## 0. Tese em uma frase

O score é **indício operacional com contraditório**, nunca sentença: ele ordena conversa,
capacitação e evidência; quem sanciona, substitui ou demite é **humano do empregador**, pelo
procedimento da lei colombiana, com a falta prevista antes no reglamento interno (RIT) ou no
contrato de prestação de serviços — a plataforma não impõe multa, suspensão, glosa, desconto nem
desligamento, e o código deve tornar isso impossível, não apenas desaconselhado.

Três invariantes de produto (hard, testáveis):

1. **Zero automação punitiva.** Nenhum limiar de score dispara sozinho: sanção, desconto em
   folha, glosa de fatura, remoção de escala, pedido de substituição ou mensagem ao trabalhador
   com tom disciplinar. Todo limiar dispara no máximo uma **tarefa humana** com prazo.
2. **Zero dado sensível no motor.** O score não coleta nem infere saúde, gravidez, filiação
   sindical, religião, política ou vida sexual (Ley 1581, art. 5). Verificação de fuero é do
   empregador, fora da plataforma (§5.3, §10).
3. **Zero coadministração.** Para terceirizado, a copropiedad/administradora cobra **resultado
   do serviço** da empresa contratada; ordem diária, escala, disciplina e substituição de pessoa
   são da empresa empregadora (§8). A UI não oferece botão "demitir/substituir esta pessoa".

## 1. Mapa legal colombiano (o que limita o desenho)

### 1.1 Devido processo disciplinar — CST art. 115, reescrito pela Ley 2466 de 2025

A reforma laboral (Ley 2466 de 2025, art. 7, Diario Oficial 53.160 de 25-jun-2025) codificou a
jurisprudência da Corte Constitucional (C-593/2014, C-636/2016): toda sanção disciplinar exige
princípios mínimos — dignidade, presunção de inocência, *in dubio pro disciplinado*,
proporcionalidade, defesa, contraditório e controvérsia das provas, intimidade, lealdade e boa-fé,
imparcialidade, bom nome e honra, *non bis in idem* — e procedimento mínimo de 7 passos:
(1) comunicação formal da abertura; (2) fatos/condutas/omissões por escrito; (3) traslado de
**todas** as provas; (4) prazo de defesa **não inferior a 5 dias**, com acta se a defesa for verbal;
(5) pronunciamento definitivo motivado; (6) sanção proporcional; (7) possibilidade de impugnar.
Parágrafos: inmediatez (prazo razoável), acompanhamento sindical (1–2 representantes; a exigência
de serem empregados da mesma empresa foi declarada inexequível pela C-372/2026), ajustes razoáveis
para pessoa com deficiência, atualização do RIT em 12 meses da vigência (prazo vencido em
jun-2026) e meios tecnológicos. Exceção do parágrafo 6: trabalhadores do lar e micro/pequenas
empresas com menos de 10 trabalhadores só devem ouvir previamente o trabalhador, com garantias de
defesa — **não** usar essa exceção como padrão do produto: empresa de vigilância/aseo e
administradora típicas têm mais de 10, e o desenho aplica o procedimento completo a todos.

Consequência para o score: alerta automático, memorando com efeito disciplinar e queda de faixa
**não** são sanção se forem só seguimento/coordenação; no instante em que viram chamado de atenção
formal, suspensão, multa ou antecedente para demissão, o art. 115 inteiro se aplica. O produto
separa os dois mundos com estados explícitos (§7) e nunca deixa um "alerta" migrar para o dossiê
disciplinar sem abertura formal.

Fontes: texto da Ley 2466/2025 (Secretaría del Senado) —
http://www.secretariasenado.gov.co/senado/basedoc/ley_2466_2025.html ; C-372/2026 —
https://www.medellin.gov.co/normograma/docs/astrea/docs/C-372_2026.htm ; guia do art. 115 —
https://adaletlegal.com/abogados-laboral-cucuta/ e https://www.buk.co/blog/art-115-cst-procedimiento-sanciones-laborales

### 1.2 Reglamento interno de trabajo (RIT) — CST arts. 104–120

O RIT é o conjunto de normas das condições de prestação do serviço (art. 104), faz parte do
contrato individual (art. 107) e é obrigatório para empregador com mais de 5 trabalhadores
permanentes em empresa comercial, mais de 10 em industrial/mista, mais de 20 em agrícola (art. 105).
O art. 108, num. 16, exige **escala de faltas e procedimento para comprová-las; escala de sanções
disciplinares e forma de aplicação**. Limites duros: sanção não pode ser pena corporal nem lesiva
à dignidade (art. 111); suspensão ≤ 8 dias na primeira vez e ≤ 2 meses em reincidência (art. 112);
multa só por atraso/falta sem escusa, ≤ 1/5 do salário de um dia, com destino a prêmios dos
trabalhadores (art. 113); **nenhuma sanção fora do previsto** em RIT, pacto/convenção, laudo ou
contrato (art. 114). Publicação em cartelera + circular interna, com 15 dias hábeis para os
trabalhadores pedirem ajustes (art. 119, redação da Ley 1429/2010, que derrogou a aprovação prévia
do Ministério, arts. 116–118).

Consequência: **score sem RIT atualizado não sustenta sanção**. Se a conduta pontuada (ronda não
feita, checklist falso, atraso) não está na escala de faltas do RIT do empregador — ou, para
terceirizado, no contrato de serviços + RIT da empresa — o evento pode gerar conversa e melhoria,
não punição. O onboarding exige o empregador declarar/mapear cada evento pontuável ao artigo do
seu RIT (§11, gate G2); evento sem mapeamento nasce como "informativo" no sistema.

Fonte: CST arts. 104–120 (Secretaría del Senado) —
http://www.secretariasenado.gov.co/senado/basedoc/codigo_sustantivo_trabajo_pr003.html ;
síntese — https://trabajoexpress.com/consejos/colombia/reglamento-interno-de-trabajo

### 1.3 Baixo rendimento como justa causa — CST art. 62 num. 9 + Decreto 1072/2015

"Deficiente rendimiento" só é justa causa em relação à **capacidade do trabalhador** e ao
**rendimento médio em labores análogas**, sem correção em prazo razoável apesar de requerimento.
Procedimento próprio (Decreto 1072/2015, art. 2.2.1.1.3, compilando o Decreto 1373/1966): dois
requerimentos escritos com intervalo ≥ 8 dias; quadro comparativo de rendimento médio em
atividades análogas; descargos escritos do trabalhador em 8 dias; resposta escrita do empregador
em 8 dias se inconforme. Causais 9–15 do art. 62 exigem ainda aviso prévio de 15 dias. A SU-449/2020
exige ouvir o trabalhador antes de qualquer demissão por justa causa, comunicar os motivos no ato
(art. 66: depois não se alegam outros) e inmediatez entre fato/conhecimento e decisão. Indicador
não socializado antes não é exigível depois.

Consequência: o score pode **alimentar** o quadro comparativo (coorte análoga normalizada, §4),
mas a demissão por baixo rendimento continua exigindo o rito inteiro do empregador. Substituir
pessoa terceirizada no posto ≠ demitir: §8.

Fontes: https://www.gerencie.com/despido-del-trabajador-por-rendimiento-deficiente.html ;
https://adaletlegal.com/2026/12/04/como-despedir-a-un-trabajador-con-justa-causa-en-colombia/ ;
conceito MinTrabajo sobre indicadores não socializados —
https://accounter.co/normatividad/despido-por-bajo-rendimiento-y-exigibilidad-de-indicadores-de-gestion-no-socializados-concepto-mintrabajo-48245-de-2026

### 1.4 Fuero e estabilidade laboral reforçada

Grupos que não podem ser desligados sem autorização prévia (Ministério do Trabalho, inspetor ou
juiz, conforme o caso) e causa objetiva não relacionada à vulnerabilidade, sob pena de
ineficácia/reintegro: gestante e lactante (CST art. 239; proteção de lactância estendida), pessoa
com deficiência ou debilidade manifesta por saúde (Ley 361/1997 art. 26 e jurisprudência
constitucional, ex. T-029/2016), aforado sindical (CST art. 406: fundadores, diretiva, subdiretiva
e comissão de reclamações, mandato + 6 meses), mãe/pai cabeça de família e pré-pensionado
(≤ 3 anos dos requisitos; SL-2600/2025 ampliou para quem já tem semanas e falta a idade).

Consequência: antes de qualquer decisão adversa (sanção grave, substituição, demissão), o
**empregador** atesta fora da plataforma que verificou fuero; a plataforma registra só
`fuero_check: {by, at, outcome: cleared|blocked}` **sem o motivo** — gravar "gestante" ou
"deficiência" no GestiaPH seria tratar dado sensível sem necessidade (Ley 1581) e criar prova de
discriminação. Se `blocked`, o fluxo para e o score da pessoa congela para fins adversos
(continua visível para ela e para melhoria).

Fontes: https://www.eltiempo.com/economia/sector-financiero/cinco-casos-en-los-que-un-trabajador-no-puede-ser-despedido-y-que-pasos-seguir-si-sucede-segun-las-normas-establecidas-por-la-legislacion-laboral-3502056 ;
https://redmas.com.co/colombia/Los-trabajadores-que-estan-blindados-por-la-ley-Empresas-no-pueden-hacer-despidos-por-estos-casos-del-derecho-laboral-20250218-0031.html ;
pré-pensionado — https://www.infobae.com/colombia/2026/02/03/estos-son-los-requisitos-clave-que-protegen-contra-despidos-a-empleados-prepensionados-tras-decision-de-la-corte-constitucional/

### 1.5 Ley 1581 de 2012 — dado pessoal do trabalhador

Score, ronda, foto, localização de perímetro e avaliação de residente são dado pessoal do
trabalhador (titular). Princípios (art. 4): finalidade legítima e informada, liberdade
(autorização prévia, expressa e informada, salvo exceção legal/contratual), veracidade, acesso e
circulação restrita, segurança, confidencialidade. Direitos do titular (art. 8): conhecer,
atualizar, retificar, pedir prova da autorização, saber o uso, reclamar à SIC, revogar/suprimir
quando não houver dever legal/contratual de permanência, acesso gratuito. Prazos: consulta
10 dias hábeis (+5), reclamo 15 dias hábeis (+8) (arts. 14–15); queixa à SIC após esgotar
consulta/reclamo (art. 16). Dado sensível (art. 5: saúde, biometria, origem racial/étnica,
política, religião, sindicato, vida sexual) tem tratamento proibido por regra, com exceções
taxativas — daí: **sem biometria** (já decidido nos check-points), sem inferência de saúde a
partir de faltas, sem campo de fuero com motivo.

Papéis: empregador (empresa de vigilância/aseo, copropiedad ou administradora, conforme o vínculo)
é **responsável** pelo tratamento do dado dos seus trabalhadores; GestiaPH é **encargado** (trata
por instrução documentada) e, para dado de residente que avalia, responsável/encargado conforme
contrato — isso se escreve no contrato e na política de tratamento, com finalidade declarada por
módulo, não genérica. Consentimento do trabalhador em relação de subordinação é frágil como base
única: a base deve ser execução do contrato de trabalho/serviço + dever legal + interesse
legítimo documentado, com autorização específica para o que exceder (ex.: foto para reconhecimento
público, §9). Revogação não apaga o que a lei trabalhista manda conservar, mas apaga uso
secundário (ranking, marketing, benchmark identificado).

Fontes: https://rulex.org/blog/habeas-data-ley-1581-colombia-2026-guia-empresas ;
https://www.geovictoria.com/es-co/blog/ley-habeas-data-proteccion-datos-laborales-colombia/ ;
https://verificacion.solverio.co/ley-1581-habeas-data

### 1.6 Terceirização, intermediación e coadministração

Contratista independente (CST art. 34, ampliado pela Ley 2466/2025 art. 44 com solidariedade de
contratistas/subcontratistas pelas obrigações trabalhistas) executa com autonomia técnica e
diretiva, meios próprios e risco próprio; simples intermediário (art. 35) apenas fornece pessoal e
o beneficiário responde como empregador real. Intermediación laboral para atividade misional
permanente via cooperativa/terceiro é proibida (Ley 1429/2010 art. 63; Decreto 2025/2011,
compilado no Decreto 1072/2015; projeto de decreto de 2025 sobre tercerización ilegal em discussão
— tratar como sinal de fiscalização mais dura, não como norma vigente). Empresas de serviços
temporais são a via regulada de fornecimento de pessoal (Ley 50/1990 arts. 71–94), com hipóteses
taxativas. Indícios de coadministração/simulação: beneficiário fixa horário e escala da pessoa,
dá ordem direta diária, disciplina, autoriza permissão/férias, avalia para demitir, fornece tudo
sem autonomia do contratado.

Consequência: o desenho cobra SLA da **empresa** (cobertura, ronda, qualidade) e devolve a gestão
da pessoa à empresa. Administradora que usa o score para mandar trocar "o vigilante X amanhã" está
fabricando prova de coadministração contra o cliente. O fluxo da §8 é desenhado para não gerar
essa prova: solicitação de correção de serviço, dossiê de fatos, decisão e prazo da empresa.

Fontes: projeto/norma de tercerización (MinTrabajo) —
https://www.ambitojuridico.com/sites/default/files/2025-11/PROYECTONORMA-Mintrabajo-2025%28tercerizacioneintermediacionlaboral%29.pdf ;
Conselho de Estado sobre Decreto 2025/2011 —
https://rulex.org/jurisprudencia/consejo-de-estado/11001-03-25-000-2011-00390-00-2110052 ;
solidariedade/intermediário na prática — https://abogados.colombia.com.co/docs-jurisprudencia/SL2730-2024.pdf

### 1.7 Vigilância privada — Decreto Ley 356 de 1994 (Estatuto)

Vigilância e segurança privada só com licença/credencial da Superintendencia de Vigilancia y
Seguridad Privada (art. 3); contratar empresa sem licença ou vencida expõe o contratante a multa
de 20–40 SMLMV (art. 91). Tarifa mínima regulada deve garantir salário mínimo, extras, recargos
noturnos, prestações e custos operacionais (art. 92; resolução/circular anual da SuperVigilancia —
usar sempre a vigente no site oficial). Conserje/porteiro **não** é vigilante: não faz ronda de
segurança, controle de acesso como vigilância nem opera câmeras como serviço de segurança
(Circular 20251000000085CS/2025 e CUOC 2023); desconto abaixo da tarifa e "valores agregados"/dádivas
à copropiedad são proibidos.

Consequência: (a) score de "segurança" só para pessoal de empresa licenciada, com credencial
vigente — o sistema valida licença da empresa e credencial do vigilante antes de pontuar ronda de
vigilância; (b) glosa/desconto derivado de score nunca pode empurrar a tarifa abaixo do mínimo
legal; (c) não pontuar conserje por função de vigilância que ele legalmente não pode exercer —
isso induz o cliente a prestar vigilância ilegal. Ressalva já registrada nos check-points:
validar juridicamente a minuta digital antes de vender validade plena; piloto roda papel+digital
30 dias.

Fontes: https://www.seguridadrohen.com.co/recursos/como-elegir-empresa-de-vigilancia ;
https://contodapropiedad.com/empresas-seguridad-no-pueden-ofrecer-descuentos-ni-equipos/

### 1.8 Acoso laboral — Ley 1010 de 2006

Conduta persistente e demonstrável para infundir medo, causar prejuízo laboral, desmotivar ou
induzir renúncia é acoso; **não** é acoso a avaliação de desempenho com indicadores objetivos e
gerais, memorando conforme RIT/contrato, nem exigência de cumprir obrigações — desde que
justificada, objetiva e não discriminatória (arts. 2, 7, 8). Mecanismo preventivo e procedimento
interno confidencial/conciliatório no RIT (art. 9) e Comité de Convivencia Laboral (Resolución
3461/2025). Ley 2466/2025 art. 18 amplia a garantia de trabalho livre de violência/acoso.

Consequência: ranking público humilhante, alerta em grupo de WhatsApp, meta impossível e
perseguição por score viram risco de acoso. Daí: sem ranking nominal público, sem faixa visível a
residente, comunicação individual e privada, meta calibrada por coorte (§4) e canal de queixa que
não passa pelo supervisor avaliado.

Fontes: https://www.litigiosac.com/blog/acoso-laboral-colombia ;
https://www.buk.co/blog/que-es-acoso-laboral-colombia-ley-1010

## 2. Princípios de justiça do desenho (antes dos números)

1. **Cumprir o esperado = 1000, não prêmio nem castigo.** Positivo é só acima do esperado;
   negativo é desvio comprovado. Quem faz o trabalho normal fica em 1000 para sempre — estável.
2. **Oportunidade antes de evento.** Ninguém perde ponto por tarefa que não teve chance, insumo,
   equipamento, acesso ou tempo de fazer. Sem denominador válido, evento não pontua.
3. **Uma fonte não condena.** Residente sozinho, sensor sozinho ou supervisor sozinho geram no
   máximo evento leve com teto baixo; evento grave exige corroboração independente ou confissão/
   prova documental.
4. **Proporcionalidade e teto.** Um dia ruim não destrói 90 dias; uma falta grave confirmada pesa,
   mas com teto e contraditório antes de contar como grave.
5. **Recuperação real.** O passado decai e o bom desempenho recente restaura; score não é ficha
   permanente nem lista negra entre conjuntos/empresas.
6. **Comparável ou não comparável.** Só compara quem tem turno, carga e dificuldade análogos;
   fora disso, mostra tendência da própria pessoa, não posição contra outros.
7. **Transparência total para o titular.** O trabalhador vê cada evento, a regra, o peso, a prova
   e o prazo para contestar — no app, sem pedir ao chefe (Ley 1581 + art. 115).
8. **Simetria de erro do sistema.** QR danificado, offline, placa trocada, escala errada:
   benefício da dúvida ao trabalhador (*in dubio pro disciplinado* aplicado ao dado).

## 3. O número: 1000, eventos, tetos, decaimento

### 3.1 Definição

```
score(t) = clamp( 1000 + Σ eventos_i · peso_i · decaimento_i(t) , 0 , 1050 )
janela móvel: 90 dias de eventos; snapshot diário; recálculo explicável evento a evento
```

- **Início:** 1000 ao entrar, estado `calibração` (§4.3) — não é "nota perfeita", é neutro.
- **Teto positivo:** +50 (1050). Excelência é reconhecível sem virar inflação nem corrida.
- **Piso:** 0, mas na prática < 850 já é crítico sustentado; piso existe só para não negativar.
- **Unidade:** ponto de score, inteiro exibido; cálculo interno com 1 casa, arredondamento
  bancário, e a tela mostra a decomposição que soma o inteiro exibido (sem "caixa-preta").

### 3.2 Catálogo de eventos (base, antes de normalização §4)

Positivos (acima do esperado; cumprir o plano = 0):

| Evento positivo | Base | Condição anti-inflação |
|---|---:|---|
| Ronda/rota completa dentro da janela, qualidade aprovada em amostragem | +1 | máx. 1/dia; só se rota era completa e verificada |
| Ocorrência real detectada e reportada com evidência (vazamento, porta, risco) | +3 | validada por supervisor/ordem gerada; máx. 2/semana |
| Tarefa concluída antes do prazo com qualidade aprovada | +1 | máx. 2/dia |
| Ajuda a colega/turno descoberto voluntária registrada | +2 | confirmada pelo supervisor; máx. 2/semana |
| Elogio de residente verificado (serviço identificável) | +2 | teto §3.3; sem elogio genérico repetido |
| Capacitação concluída e aplicada (avaliação prática) | +5 | 1×/curso; validade 180 dias |
| 30 dias sem evento negativo confirmado | +5 | 1×/mês; não acumula com recuperação §3.4 no mesmo mês |
| Sugestão de melhoria adotada | +3 | decisão registrada de quem adotou |

Negativos (desvio; todos exigem oportunidade válida e janela de justificativa §7 antes de
"confirmado"; até lá são `pendente` e **não** entram no score exibido a terceiros):

| Evento negativo | Base | Gravidade |
|---|---:|---|
| Atraso ≤ 15 min sem escusa | −2 | leve |
| Atraso > 15 min ou saída antecipada sem escusa | −5 | leve/média |
| Ponto de ronda perdido sem justificativa (por ponto, normalizado §4) | −1 a −4 | leve |
| Rota de ronda incompleta (< 80% dos pontos) sem justificativa | −10 | média |
| Checklist marcado sem executar (qualidade reprovada com prova) | −15 | grave* |
| Tarefa refeita por qualidade (retrabalho confirmado) | −5 | média |
| PQRS procedente de residente, corroborada | −5 | média |
| Trato desrespeitoso comprovado | −15 | grave* |
| Recusa injustificada de tarefa da função | −10 | média/grave* |
| Falta ao turno sem escusa | −20 | grave* |
| Dormir em posto / abandonar posto de vigilância | −30 | grave* |
| Falsificar registro (QR de outro, foto antiga, ponto sem presença provado) | −40 | gravíssima* |
| Violação de segurança (entregar chave/senha, deixar acesso aberto) provada | −40 | gravíssima* |

\* Grave/gravíssima só entra como tal após contraditório (§7) ou prova documental inequívoca
revisada por humano; antes, entra no máximo como média pendente. *Non bis in idem*: mesmo fato,
um evento — ronda perdida que vira PQRS e memorando continua sendo **um** débito, com referências
cruzadas, não três.

### 3.3 Tetos (caps) — o que impede destruição e inflação

| Teto | Valor | Razão |
|---|---:|---|
| Negativo por dia (sem grave confirmado) | −30 | um dia caótico ≠ incompetência |
| Negativo por dia com grave confirmado | −80 | grave pesa, mas não zera sozinho |
| Negativo por semana | −60 (−120 com gravíssima confirmada) | evita cascata de registro |
| Positivo por dia / por mês | +8 / +20 | anti-farming de elogio e ronda fácil |
| Fonte residente (negativo, 90 dias) | −20 | retaliação não derruba ninguém (§6.4) |
| Fonte residente (positivo, 90 dias) | +10 | elogio combinado não infla |
| Fonte supervisor único sem corroboração (negativo, 90 dias) | −40 | perseguição de chefe tem teto |
| Sensor/IoT/câmera sozinho (negativo) | −5/evento, −20/90 dias | máquina erra; corrobore |
| Mesmo tipo de evento leve repetido no dia | conta até 3×, depois 0 | não punir volume de registro |

Teto atingido não apaga o fato: o evento fica registrado como `capped` com valor cheio visível ao
titular e ao processo humano; só não move mais o número. Isso preserva evidência sem distorcer.

### 3.4 Decaimento e recuperação

- **Meia-vida:** leve 30 dias; média 45 dias; grave 90 dias; gravíssima 180 dias; positivo 60 dias.
  `decaimento = 0,5^(idade_dias / meia_vida)`. Depois de 2 meias-vidas o resíduo é < 25% e sai da
  janela de 90 dias (gravíssima sai aos 180, só para fins de score; dossiê segue §10).
- **Recuperação ativa:** semana completa sem negativo confirmado e com cumprimento ≥ 95% das
  oportunidades devolve **+3**, até o teto de voltar a 1000 (recuperação não cria positivo acima
  de 1000; acima disso só evento positivo real). Máx. +12/mês por recuperação.
- **Plano de melhoria cumprido** (§7): congela novos negativos leves do mesmo tipo durante o plano
  (viram acompanhamento, não débito) e, ao concluir, aplica **perdão de 50% do resíduo** dos
  eventos que motivaram o plano. Cumprir plano tem que valer mais que escondê-lo.
- **Retorno de licença/férias/incapacidade:** 7 dias de recalibração sem negativo leve; score
  anterior preservado, decaimento continua (não pune ausência legal nem congela vantagem).
- **Troca de posto/conjunto/empresa:** score **não** viaja como ficha. Nova relação começa em
  1000/calibração; histórico só com autorização do titular e finalidade nova (Ley 1581), exceto
  dever legal do empregador anterior de conservar o seu dossiê, que não se compartilha.

## 4. Normalização: turno, carga, dificuldade, amostra

### 4.1 Denominador de oportunidades

Cada evento negativo de execução é dividido pela exposição: pontos de ronda esperados, tarefas
atribuídas, horas de posto. Fórmula do evento de ronda:

```
débito_ponto = base_ponto × (pontos_referência_turno / pontos_esperados_do_turno)
pontos_referência_turno = mediana da coorte análoga (ex.: SEG noturno = 18)
```

Quem tem rota de 36 pontos não perde o dobro de quem tem 18 pelo mesmo percentual de falha; quem
tem rota de 9 não ganha vantagem. Tarefa: peso por tempo padrão da tarefa (catálogo M11/M52), não
por contagem bruta. Turno descoberto por falta de colega redistribui denominador — sobrecarga
registrada **reduz** débito e pode gerar positivo de ajuda, nunca débito extra.

### 4.2 Fatores de dificuldade (multiplicador do débito, nunca do positivo)

| Fator | Ajuste | Fonte do fator |
|---|---:|---|
| Turno noturno (22h–6h) | débito × 0,85 | recargo/fadiga reconhecidos; meta noturna é outra |
| Carga > 120% da mediana da coorte | débito × 0,8 | escala real vs. padrão |
| Ocupação/evento no conjunto (mudança, festa, obra) | débito × 0,85 no turno | registro do administrador |
| Emergência/incidente maior no turno | eventos leves do turno = 0 | ocorrência vinculada |
| Falta de insumo, equipamento quebrado, acesso bloqueado | evento excluído | justificativa + foto/ordem |
| Clima severo / falha de energia / offline prolongado | janela estendida; leve = 0 | log do sistema |
| Primeiro mês no posto | débito leve × 0,5 | curva de aprendizagem declarada |
| Ajuste razoável (deficiência) pactuado com empregador | meta individual registrada | empregador; plataforma guarda a meta, não o diagnóstico |

Multiplicadores empilham com piso de 0,5 (dificuldade não zera responsabilidade média/grave) e
são exibidos no evento: "−10 × 0,85 (noturno) = −8,5". Fator sem fonte registrada não aplica —
e ausência de registro do sistema favorece o trabalhador, não o contrário.

### 4.3 Amostra mínima e coorte

| Estado | Critério | O que pode acontecer |
|---|---|---|
| `calibração` | < 30 dias **ou** < 20 turnos **ou** < 100 oportunidades | score só para o titular e supervisor direto; sem faixa, sem ranking, sem consequência, sem dossiê |
| `válido` | ≥ 30 dias, ≥ 20 turnos, ≥ 100 oportunidades | faixa visível a quem tem acesso (§10); conversa e plano |
| `robusto` (p/ decisão adversa) | ≥ 60 turnos em 90 dias, ≥ 300 oportunidades, ≥ 2 fontes independentes | pode compor dossiê de substituição/baixo rendimento (§8) |

Coorte análoga = mesma função + mesmo tipo de turno + carga ±25% + mesmo nível de conjunto
(essencial/completo dos check-points). Coorte < 5 pessoas: não publica comparativo (identifica e
expõe); usa só tendência própria e meta absoluta. Quadro comparativo do art. 62 num. 9 sai da
coorte anonimizada (mediana, quartis), nunca com nome de colega.

### 4.4 Faixas

| Faixa | Score | Leitura | Consequência máxima automática |
|---|---:|---|---|
| Excelente | 1020–1050 | acima do esperado, sustentado | elegível a reconhecimento (§9) |
| Esperado | 980–1019 | cumpre o trabalho | nenhuma |
| Atenção | 930–979 | desvio a conversar | tarefa de conversa ao supervisor (7 dias) |
| Risco | 850–929 | padrão, não episódio | tarefa de plano de melhoria (§7) |
| Crítico | < 850 | padrão grave/sustentado | tarefa de revisão humana sênior; **não** substituição automática |

Histerese: faixa só muda com 3 dias consecutivos do outro lado do limiar (sem piscar por um
evento). Faixa é fotografia de 90 dias, não rótulo da pessoa: UI diz "faixa atual (90 dias)",
nunca "colaborador crítico" como identidade, e faixa não aparece em escala, portaria ou app do
residente.

## 5. O que o score nunca mede

Saúde, incapacidade, gravidez, sindicato, religião, política, origem, vida privada, localização
fora do turno/perímetro, conversa privada, produtividade em pausa legal, recusa de hora extra não
pactuada, exercício de direito (queixa, Comité de Convivencia, descargos). Evento cuja causa
provável seja um desses: excluído e registrado como exclusão auditável. Falta com incapacidade
médica não pontua; a plataforma registra "ausência justificada (empregador)" sem diagnóstico,
sem CID, sem anexo médico — documento de saúde fica com o empregador/ARL/EPS, não no GestiaPH.

## 6. Anti-gaming (dos dois lados)

### 6.1 Ronda rápida demais / presença sem verificação

- Tempo mínimo plausível entre pontos por distância/rota (check-points já desenham sequência e
  tempo mínimo): leitura abaixo do mínimo vira `suspeita`, não débito — exige foto condicional ou
  verificação do supervisor; 3 suspeitas corroboradas em 30 dias = 1 evento médio de qualidade.
- Checklist com tempo de preenchimento < 3 s em item que exige inspeção, foto repetida (hash),
  foto de galeria antiga (EXIF/hash conhecido), QR lido fora da janela de rota: mesmo tratamento —
  suspeita → amostragem humana → só então evento. Falsificação **provada** é gravíssima (§3.2),
  mas provar é do humano com contraditório, não do algoritmo.
- Rodízio de amostragem de qualidade: 5–10% das rotas/tarefas com verificação independente
  (supervisor ou par de outra equipe), sorteio auditável, igual para todos — amostragem só de quem
  está em faixa baixa é perseguição; amostragem universal é controle de qualidade.

### 6.2 Tarefa fechada sem qualidade

Fechar tarefa ≠ cumprir: tarefa só pontua zero/positivo após janela de qualidade (24–72 h conforme
tipo) sem reabertura procedente; reabertura dentro da janela gera retrabalho (§3.2) e anula
positivo de rapidez. Foto antes/depois obrigatória só onde o catálogo define (proporcionalidade);
avaliação de qualidade por quem pediu a tarefa quando for residente segue o teto de fonte (§3.3).

### 6.3 Avaliação combinada (conluio)

- Elogio/queixa em rajada (≥ 3 do mesmo grupo de unidades em 24 h, texto similar, contas novas):
  quarentena de 7 dias, peso 0 até revisão; padrão repetido perde peso da fonte por 90 dias.
- Supervisor que só pontua negativo em uma pessoa ou só positivo na equipe inteira: detector de
  viés de avaliador (distribuição vs. coorte de supervisores); avaliador fora de 2 desvios tem
  eventos rebaixados a `pendente` até calibração com segundo avaliador. Quem avalia também é
  avaliado — no processo, não em ranking público.
- Troca de favores (elogio mútuo entre equipes, validação cruzada sempre do mesmo par): grafo de
  validação com pares repetidos > 80% das validações gera amostragem externa.

### 6.4 Retaliação de residente contra quem cumpre a regra

Caso clássico: vigilante/porteiro que nega acesso, exige registro, faz cumprir regulamento de
convivência e recebe queixa/avaliação ruim. Defesas em camadas:

1. Queixa de residente **nunca** debita sozinha: teto −20/90 dias (§3.3) e exige corroboração
   (minuta, câmera, supervisor, outra fonte) para passar de leve.
2. Contexto de cumprimento: se no mesmo turno há registro de negativa de acesso/ocorrência
   envolvendo a unidade reclamante, a queixa nasce marcada `possível retaliação` e só conta se
   revisão humana afastar a hipótese com motivo escrito.
3. Residente com padrão de queixas improcedentes (≥ 3 em 90 dias) tem peso de avaliação reduzido
   a 0,25× e depois 0, com comunicação ao administrador (não ao trabalhador avaliado).
4. Avaliação de residente é sobre **serviço identificável** (data, posto, fato), nunca nota
   genérica de pessoa; sem fato, é opinião e não pontua.
5. Identidade do reclamante não é exposta ao trabalhador além do necessário à defesa; no
   contraditório formal, o empregador decide o traslado de provas (art. 115) protegendo dado de
   terceiro (Ley 1581 dos dois lados).

### 6.5 Gaming do empregador/supervisor

Meta impossível, denominador inflado, evento retroativo em massa, apagar positivo: metas e
catálogo são versionados com vigência futura (nunca retroativa); evento criado > 72 h depois do
fato nasce `pendente` com justificativa de atraso; edição de evento gera nova versão auditada
(hash-chain M34), nunca sobrescreve; trabalhador é notificado de todo evento novo em até 24 h
pelo app (e papel quando sem acesso), porque surpresa em dossiê é o oposto do devido processo.

## 7. Processo humano: alerta → decisão registrada

Estados do evento: `registrado → pendente (justificativa) → confirmado | excluído | capped`.
Estados da pessoa: `normal → conversa → plano → revisão → decisão`. Nenhum salto de estado por
algoritmo.

| Etapa | Gatilho | Prazo | Quem | Registro |
|---|---|---:|---|---|
| 0. Aprendizagem | entrada no posto/conjunto | 30 dias | supervisor + trabalhador | calibração; semana 1 sem débito leve (piloto check-points) |
| 1. Alerta privado | evento pendente ou faixa Atenção | notificação ≤ 24 h | sistema → trabalhador | evento, regra, prova, como justificar |
| 2. Justificativa | trabalhador responde no app/papel | 48 h (check-points) a 5 dias se virar formal | trabalhador | texto/áudio/foto; silêncio ≠ confissão, só segue p/ revisão |
| 3. Conversa | faixa Atenção 7 dias ou 3 leves/30 dias | 7 dias | supervisor direto | ata curta: fato, causa, apoio, acordo; **não** é sanção |
| 4. Plano de melhoria | faixa Risco ou conversa sem efeito em 30 dias | plano de 30–60 dias | supervisor + RH/empresa | meta objetiva, capacitação, recursos, revisão quinzenal, critério de saída |
| 5. Contraditório formal | fato grave ou plano falhado com intenção de sancionar/substituir | art. 115: defesa ≥ 5 dias | empregador | abertura, fatos por escrito, traslado de provas, descargos, acompanhamento sindical, ajustes razoáveis |
| 6. Decisão humana | fim do contraditório | inmediatez | empregador (não administradora p/ terceirizado) | decisão motivada, proporcional, impugnável; ou arquivamento |
| 7. Impugnação/apelação | trabalhador impugna | prazo do RIT, mín. 5 dias | instância distinta de quem decidiu | revisão por pessoa diferente; score corrige retroativamente se evento cair |

Regras que amarram as etapas:

- **Alerta não é memorando disciplinar.** Se a empresa quer efeito disciplinar, abre a etapa 5;
  conversa e plano são seguimento (Ley 1010 art. 8) e ficam fora da folha de antecedentes até
  virarem processo formal com ciência do trabalhador.
- **Causa antes de culpa:** conversa e plano investigam escala, carga, insumo, capacitação,
  saúde ocupacional (via empregador/SG-SST M76, sem dado médico na plataforma), conflito com
  residente e erro de sistema. Plano que só cobra sem dar recurso é inválido no desenho: o
  formulário exige campo "apoio/recursos entregues".
- **Proporcionalidade escalonada:** primeira ocorrência leve = conversa; reincidência = plano;
  sanção só na escala do RIT e após etapa 5; suspensão/multa dentro dos tetos dos arts. 112–113;
  demissão só por causal do art. 62 com rito próprio (§1.3) e fuero verificado (§1.4).
- **Correção retroativa:** evento excluído em justificativa/impugnação recalcula o score desde a
  origem e apaga a faixa derivada; quem viu a faixa errada recebe correção (bom nome, art. 115).
- **Sem exposição:** nenhuma etapa é comunicada a residente, consejo em nome individual ou grupo
  de mensagens. Consejo recebe agregado (§10). Baileys (D6) só para alerta operacional ao
  supervisor/administrador, nunca para notificação disciplinar ao trabalhador — isso é canal
  formal do empregador com prova de recebimento.

## 8. Substituição por baixo rendimento (terceirizado) e desligamento (direto)

### 8.1 Critérios combinados — todos, não qualquer um

Solicitação de substituição só é gerável pelo sistema quando **todos** valem (AND, sem exceção
configurável):

1. Amostra `robusto` (§4.3) e score < 850 sustentado por ≥ 30 dias (histerese §4.4);
2. Plano de melhoria de 30–60 dias cumprido pelo empregador (recursos entregues) e não atingido,
   ou fato gravíssimo confirmado em contraditório;
3. ≥ 2 fontes independentes (ex.: ronda/checkpoint + qualidade amostrada; residente sozinho nunca);
4. Normalização aplicada e coorte análoga mostrando desvio vs. mediana (quadro comparativo);
5. Justificativas e impugnações decididas; nenhum evento decisivo `pendente`;
6. `fuero_check = cleared` atestado pelo empregador (§1.4) e ajustes razoáveis considerados;
7. Conduta mapeada a RIT da empresa / cláusula de SLA do contrato de serviços.

Faltando um: o sistema mostra qual falta e bloqueia a geração. Isso é proteção do cliente, não
burocracia: dossiê incompleto é o que vira reintegro, solidariedade e multa.

### 8.2 Dossiê (pacote de evidência)

Gerado em PDF + dados, com hash e trilha de auditoria: identificação do serviço/posto (não ficha
pessoal além do necessário), período, denominadores e normalização, eventos confirmados com
provas e justificativas, conversas e plano com recursos e revisões, quadro comparativo anonimizado
da coorte, contraditório e decisão/impugnação, atestado de fuero (sem motivo), mapeamento
RIT/SLA. Sem dado sensível, sem avaliação de residente identificada além do necessário, sem
histórico de outros conjuntos/empresas.

### 8.3 Solicitação à empresa — linguagem que não coadministra

Quem pede é a copropiedad/administradora **à empresa contratada**, sobre o serviço:

> "Solicitamos correção do serviço de [vigilância/aseo] no posto [X], conforme cláusula [SLA] do
> contrato [N], pelos fatos e evidências do dossiê anexo referentes ao período [ ]. A empresa,
> como empregadora, definirá as medidas de pessoal cabíveis e nos informará o plano e o prazo de
> correção. Não solicitamos desligamento de pessoa determinada."

Proibido no fluxo: indicar substituto pelo nome, fixar data de saída da pessoa, entrevistar/
aprovar o substituto como se empregasse, dar ordem direta ao trabalhador durante a transição,
reter pagamento do trabalhador, glosar abaixo da tarifa mínima de vigilância (§1.7). Prazo de
correção é do contrato (sugerido: resposta em 5 dias hábeis, correção em 15–30 dias conforme
gravidade; risco imediato à segurança = reforço/troca de posto pela empresa, não demissão sumária
pedida pelo cliente). A empresa pode manter a pessoa com plano, remanejar, capacitar ou substituir
— e responde pelo resultado. Se a empresa não corrige o **serviço**, o remédio é contratual
(multa do contrato entre empresas, não desconto do trabalhador; rescisão; nova licitação), não
trabalhista contra a pessoa.

### 8.4 Trabalhador direto da copropiedad/administradora

Aí o empregador decide com rito completo: sanção pelo art. 115/RIT; baixo rendimento pelo art. 62
num. 9 + Decreto 1072 (§1.3: 2 requerimentos ≥ 8 dias, quadro comparativo, descargos 8 dias,
resposta 8 dias, aviso 15 dias); fuero verificado; motivos comunicados no ato (art. 66). O score
fornece o quadro comparativo e a cronologia; a carta é do empregador com asesor. Sem justa causa
provada, a saída é com indenização do art. 64 — o sistema não rotula "justa causa" por score.

## 9. Caminho positivo (metade do sistema, não enfeite)

- **Reconhecimento:** faixa Excelente sustentada 60 dias gera certificado no app e, **com
  autorização específica do trabalhador**, menção em comunicação do conjunto (sem ranking, sem
  foto sem consentimento). Reconhecimento privado é o padrão; público é opt-in revogável.
- **Bônus/prêmio:** prêmio em dinheiro é decisão e folha do empregador/empresa (multa do art. 113,
  se houver, tem destino legal a prêmios dos trabalhadores — nunca vira receita da copropiedad nem
  desconto disfarçado). A plataforma calcula elegibilidade; não paga, não desconta, não promete
  valor em nome de terceiro. Bônus nunca substitui salário, recargo noturno, hora extra ou
  prestação devida, nem pode ser retirado retroativamente por queda posterior de faixa.
- **Prioridade:** preferência — não garantia que puna outro — em escolha de turno de férias,
  capacitação paga, posto de maior responsabilidade e processo interno de promoção da empresa.
  Prioridade registrada com critério público interno para não virar favoritismo.
- **Capacitação:** evento positivo de curso (§3.2) e plano de melhoria com capacitação contam
  igual: aprender vale ponto nos dois caminhos. Catálogo mínimo por função (vigilância:
  credencial/reciclagem SuperVigilancia; aseo: químicos/SG-SST; portería: atendimento e
  emergência) com validade e renovação avisada ao empregador, não cobrada do trabalhador.
- **Equipe:** bônus/reconhecimento de equipe quando a rota/turno inteiro cumpre — reduz gaming
  individual e sabotagem de colega; score individual continua, mas prêmio pode ser coletivo.

## 10. Quem vê o quê; retenção

| Ator | Vê | Não vê |
|---|---|---|
| Trabalhador (titular) | tudo sobre si: eventos, provas, regra, peso, faixa, coorte anonimizada, dossiê | dado de colega identificado, identidade de reclamante além da defesa |
| Supervisor direto (empregador/empresa) | equipe própria: eventos, faixa, plano | outras empresas/conjuntos; dado sensível; fuero (motivo) |
| RH da empresa empregadora | dossiê, processo formal, fuero_check | — (é o empregador; fora da plataforma guarda o resto) |
| Administrador da copropiedad | serviço: SLA por posto/turno, agregado, dossiê de correção (§8) | score nominal de terceirizado como ranking; sanção interna da empresa |
| Consejo de administración | agregado mensal por serviço (cobertura, cumprimento %, ocorrências) | nome, score, faixa de pessoa |
| Residente | status do seu PQRS/serviço | score, faixa, sanção, escala interna |
| Administradora (multi-conjunto, L1) | agregado por conjunto/serviço; alerta de SLA | ranking nominal entre conjuntos; ficha que viaje com a pessoa |
| Plataforma GestiaPH (suporte) | metadado técnico, break-glass estreito auditado (D16) | conteúdo disciplinar por padrão; impersonation proibida |
| Auditor/asesor | trilha, versões, acessos | — sob contrato e finalidade |

Retenção (padrão configurável para cima só com base legal documentada):

| Dado | Retenção | Depois |
|---|---|---|
| Evento bruto com foto/localização de perímetro | 12 meses | anonimiza/agrega; foto apaga |
| Score snapshot e faixa | 24 meses | só agregado estatístico sem pessoa |
| Conversa/plano (seguimento) | 24 meses ou fim do vínculo + 12 | apaga da plataforma; empregador guarda o seu arquivo legal |
| Dossiê/processo formal | prazo do empregador (prescrição trabalhista) sob instrução dele | devolve/apaga como encargado ao fim do contrato |
| Avaliação de residente | 12 meses | anonimiza |
| Log de acesso/auditoria | 36 meses | arquivo frio |
| Dado sensível | não coletar | — |

Direitos Ley 1581 operáveis no app: baixar meus dados (consulta), pedir retificação de evento
(reclamo com prazo 15+8 dias hábeis), revogar autorização de uso secundário, saber quem acessou.
Exportação do titular é gratuita e completa; negar exportação "porque é da empresa" viola o art. 8.

## 11. Gate jurídico — antes de vender consequência

Nenhum cliente ativa faixa com consequência (plano formal, dossiê, substituição) sem passar:

- **G1 Asesor:** advogado trabalhista colombiano revisa catálogo de eventos, textos ao trabalhador
  (es-CO), modelo de solicitação §8.3 e cláusulas de contrato (serviço, dados, SLA) — assinatura e
  data registradas; revisão anual ou a cada reforma (Ley 2466 mudou o jogo em 2025).
- **G2 RIT/contrato mapeado:** cada evento negativo mapeado a artigo do RIT do empregador ou
  cláusula de SLA; evento sem mapa = informativo. RIT atualizado ao art. 115 e publicado (art. 119).
- **G3 Dados:** política de tratamento, papéis responsável/encargado, finalidade por módulo,
  autorização/base legal, canal de consulta/reclamo, segurança e registro de acessos; avaliar
  RNBD conforme ativos/obrigações do responsável.
- **G4 Vigilância:** licença da empresa e credencial dos vigilantes vigentes; tarifa ≥ mínimo
  SuperVigilancia; conserje fora de função de vigilância; minuta digital validada ou piloto
  papel+digital 30 dias.
- **G5 Terceirização:** contrato com autonomia da empresa, SLA de resultado, fluxo §8 sem
  coadministração; treinamento de administradores ("cobre serviço, não pessoa").
- **G6 Calibração piloto:** 30 dias em modo aprendizagem sem consequência (como check-points),
  metas conferidas contra coorte real, viés de avaliador e retaliação auditados antes de ligar
  faixa adversa; critério de saída: ≥ 90% de oportunidades válidas, < 5% de eventos excluídos por
  erro de sistema, zero sanção automática (por desenho).
- **G7 Comité/SG-SST:** canal de acoso (Ley 1010) e SG-SST (M76) do empregador conectados ao plano
  de melhoria; score não substitui nenhum dos dois.

Decisões que voltam ao Julio (com recomendação): (a) vender score só como SLA de serviço no
piloto, consequência pessoal só pós-gate — recomendado sim; (b) bônus via empregador, nunca via
plataforma — recomendado sim; (c) faixa nominal visível ao administrador para trabalhador direto,
só agregado para terceirizado — recomendado sim, é a fronteira anti-coadministração.

## 12. Números crus

```
Base / teto / piso                 1000 / 1050 / 0  (positivo máx. +50)
Janela móvel                       90 dias (gravíssima 180)
Meia-vida                          leve 30d · média 45d · grave 90d · gravíssima 180d · positivo 60d
Recuperação                        +3/semana limpa ≥95%, máx. +12/mês, até 1000
Plano cumprido                     perdão 50% do resíduo motivador
Tetos negativos                    dia −30 (−80 grave) · semana −60 (−120 gravíssima)
Tetos positivos                    dia +8 · mês +20
Teto fonte residente               −20 / +10 por 90 dias
Teto supervisor único s/ corrobor. −40/90 dias · sensor sozinho −20/90 dias
Faixas                             Excelente ≥1020 · Esperado 980–1019 · Atenção 930–979
                                   Risco 850–929 · Crítico <850 (histerese 3 dias)
Amostra                            calibração <30d/<20 turnos/<100 oport.
                                   robusto ≥60 turnos/90d, ≥300 oport., ≥2 fontes
Substituição                       AND de 7 critérios; crítico sustentado ≥30 dias
Prazos humanos                     justificativa 48h–5d · conversa 7d · plano 30–60d
                                   defesa formal ≥5d (art.115) · impugnação ≥5d
Baixo rendimento (art.62-9)        2 requerimentos ≥8d · descargos 8d · resposta 8d · aviso 15d
Sanção tetos CST                   suspensão ≤8d/≤2 meses · multa ≤1/5 salário-dia (só atraso/falta)
Vigilância ilegal                  multa contratante 20–40 SMLMV (DL 356 art.91)
Ley 1581                           consulta 10+5 dias hábeis · reclamo 15+8 dias hábeis
Retenção                           bruto/foto 12m · score/plano 24m · auditoria 36m
Automação punitiva                 0 (invariante de código)
Dado sensível no motor             0 campos
Ranking público nominal            0
```

## 13. Fontes (URLs citadas no texto)

- Ley 2466/2025 (reforma laboral, art. 7 = CST art. 115): http://www.secretariasenado.gov.co/senado/basedoc/ley_2466_2025.html
- CST arts. 104–120 (RIT): http://www.secretariasenado.gov.co/senado/basedoc/codigo_sustantivo_trabajo_pr003.html
- C-372/2026 (acompanhamento sindical): https://www.medellin.gov.co/normograma/docs/astrea/docs/C-372_2026.htm
- Art. 115 na prática: https://adaletlegal.com/abogados-laboral-cucuta/ · https://www.buk.co/blog/art-115-cst-procedimiento-sanciones-laborales
- RIT na prática: https://trabajoexpress.com/consejos/colombia/reglamento-interno-de-trabajo
- Baixo rendimento art. 62-9: https://www.gerencie.com/despido-del-trabajador-por-rendimiento-deficiente.html · https://adaletlegal.com/2026/12/04/como-despedir-a-un-trabajador-con-justa-causa-en-colombia/
- Fuero/estabilidade reforçada: https://www.eltiempo.com/economia/sector-financiero/cinco-casos-en-los-que-un-trabajador-no-puede-ser-despedido-y-que-pasos-seguir-si-sucede-segun-las-normas-establecidas-por-la-legislacion-laboral-3502056 · https://redmas.com.co/colombia/Los-trabajadores-que-estan-blindados-por-la-ley-Empresas-no-pueden-hacer-despidos-por-estos-casos-del-derecho-laboral-20250218-0031.html
- Ley 1581: https://rulex.org/blog/habeas-data-ley-1581-colombia-2026-guia-empresas · https://www.geovictoria.com/es-co/blog/ley-habeas-data-proteccion-datos-laborales-colombia/
- Terceirização/intermediación: https://www.ambitojuridico.com/sites/default/files/2025-11/PROYECTONORMA-Mintrabajo-2025%28tercerizacioneintermediacionlaboral%29.pdf · https://rulex.org/jurisprudencia/consejo-de-estado/11001-03-25-000-2011-00390-00-2110052
- Vigilância privada DL 356/1994: https://www.seguridadrohen.com.co/recursos/como-elegir-empresa-de-vigilancia · https://contodapropiedad.com/empresas-seguridad-no-pueden-ofrecer-descuentos-ni-equipos/
- Acoso laboral Ley 1010/2006: https://www.litigiosac.com/blog/acoso-laboral-colombia · https://www.buk.co/blog/que-es-acoso-laboral-colombia-ley-1010

---
**Assinado: C — Segurança + FDE** (times sob a Lume no centro). Desenho justo e legal; implementação
e gate jurídico (§11) são pré-condição para qualquer consequência trabalhista a partir do score.

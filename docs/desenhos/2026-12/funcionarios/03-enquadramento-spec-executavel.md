# GestiaPH — Funcionários e diaristas dos residentes · 03 Enquadramento + spec executável

**Time:** Architect C + Database C + Design Patterns C (assinando) · **Coordenação:** Lume (centro) · **Data:** 2026-12-12
**Diretriz (Julio, 2026-12-12):** módulo de controle de funcionários e diaristas **dos residentes**.
**Princípios:** matriz de todas as partes; tudo não coberto do brainstorm à documentação pronta; simples porém completo. Produto es-CO, conversa pt-BR, código/identificadores em inglês. Desenho/documentação, **não implementação**.
**Base lida:** `../ocupacao/03-desenho-matriz-spec.md` (M79 proposto, dois ramos, F2 `trabajador_unidad`), `04c-spec-delta.md` + `04d-controle-chaves.md` (credencial QR/PIN, custódia de chaves), `gestiaph-pontuacao-colaboradores-relatorio.md` (M52 workforce, regime D), `gestiaph-dashboards-relatorio.md` (7 contextos, classe R sem GUC), `../blueprint/06-backlog-ondas.md` (B2.7 já contém M72; backlog **não** editado aqui — só recomendação §5).

---

## 0. Números crus e tese

```
Enquadramento/spec desta entrega  ████████████████████  4/4 (enquadramento · spec · épicos · ondas)
Código hoje                       █░░░░░░░░░░░░░░░░░░░  ~5% (M72 nomeado no catálogo, sem spec, sem tabela)
Módulo                            M72 Trabajadores por unidad — EXISTENTE, materializar (não criar)
```

| Item | Número |
|---|---|
| Opções de enquadramento avaliadas (§1) | 5 (novo M80 · fatia M79 · fatia M52 · fatia portería M3 · **materializar M72**) |
| Tipos de trabalhador no catálogo (§2.1) | 12 tipos × 5 regimes de vínculo |
| Partes na matriz (§2.6) | 12 |
| Classes de dado por sensibilidade (§2.3) | 3 (A acesso · B laboral privado · C agregado) |
| Tabelas novas / estendidas (§3.1) | 10 novas · 5 estendidas |
| Invariantes de banco (§3.3) | 20 |
| Contratos Zod (§3.4) | 20 |
| Rotas (§3.5) | 28 |
| Telas (§3.6) | 14 (trabalhador sem conta: **0**, por desenho) |
| Cenários de seed es-CO (§3.7) | 12 |
| Testes nomeados (§3.8) | 48 |
| Épicos (§4) | 5 · 11,0 sem-equipe · corte vendável 5,0 |
| Fatias de migration (§3.9) | 4, sem slot prometido |

**Tese em 4 frases.** (1) O empregador é o residente, não a copropiedad: o dono do dado laboral é a unidade empregadora, e administração/consejo/vizinho/portería **não leem** salário, contrato, PILA, falta nem avaliação — leem, no máximo, "pessoa autorizada a entrar nesta unidade nesta janela" e agregados sem nome. (2) Identidade e acesso reusam o que já foi desenhado: vínculo F2 `trabajador_unidad` do M79 (fora de ramo) + credencial QR/PIN offline + custódia de chaves do 04d; o que falta — e é o M72 — é o **vínculo laboral com a unidade**: tipo, regime, agenda, evidência, assistência, pagamentos registrados, novidades e encerramento que revoga tudo. (3) Trabalhador do residente **não pontua** no M52 (regime D da pontuação), não é staff, não é membership, não ganha papel de tenant; mesma pessoa em N unidades = N vínculos isolados que não se enxergam. (4) A plataforma registra e lembra; não é empregadora, não faz folha, não custodia salário, não sanciona: pagamento é registro com ack do trabalhador, falta é novidade registrada, encerramento é ato do empregador com checklist — consequência laboral é humana e fora do agente.

---

## 1. Enquadramento: recomendação fundamentada

### 1.1 O fato que decide: M72 já existe

O catálogo do blueprint (01) já tem **M72 Trabajadores por unidad, 5%, onda W2, sem spec**; o papel `unit_worker` já está previsto no modelo de papéis; o backlog já o coloca em **B2.7 Censos/vida do conjunto** (Onda 2, depende de B1.8 portería); e a spec de ocupação 03 já desenhou a fronteira: *"Tipo `trabajador_unidad` do M79 é a identidade; direitos/registro laboral são M72"* (§4.1) e *"Identidade aqui, direitos laborais no M72; nunca punir o trabalhador pela informalidade do empregador"* (§2.0.3). Ou seja: a pergunta "módulo novo × fatia de X" já foi respondida pelo catálogo antes desta diretriz — falta a spec executável do M72, que é esta entrega. Criar M80 duplicaria um módulo nomeado; enfiar em M79/M52/M3 quebraria fronteiras já desenhadas.

### 1.2 Critérios × opções

Critérios do pedido: **dono do dado · isolamento · reuso de vínculo/chaves/QR · ciclo de vida**. Nota: ● atende · ◐ parcial · ○ quebra.

| Opção | Dono do dado | Isolamento (laboral não vaza p/ admin/consejo/vizinho) | Reuso vínculo/chaves/QR | Ciclo de vida | Veredito |
|---|---|---|---|---|---|
| **A. Módulo novo (M80)** | ● empregador-unidade | ● fronteira própria | ◐ consumiria M79/M3 igual ao M72 | ● próprio | **Recusado**: duplica o M72 catalogado (5%, B2.7) e viola o "zero módulo novo" da cobertura total sem ganho — o nome novo não compra isolamento que o M72 não tenha |
| **B. Fatia do M79 (ocupação)** | ○ dono vira a ocupação/PH | ○ admin lê ocupação por desenho (valida evidência, fila de aprovação); dado laboral herdaria essa leitura — vazamento estrutural | ● F2 já é a identidade | ○ ocupação ≠ laboral: diarista de 2 dias/semana não "ocupa"; contrato, PILA, pagamento e liquidação não são eixos do vínculo de ocupação | **Recusado como dono; aceito como camada**: M79/F2 é identidade+acesso, M72 é o vínculo laboral (§2.2) |
| **C. Fatia do M52 (workforce)** | ○ empregador seria a PH/empresa | ○ consejo vê agregado de staff, líder vê equipe, ledger de pontos — tudo errado para empregado de residente | ◐ escalas/assistência parecidas | ○ ciclo de staff (cargo, turno, avaliação, falta disciplinar art. 115) não é o ciclo do empregado doméstico | **Recusado, com risco nomeado**: misturar sugere coadministração/coemprego da PH, e a pontuação já decidiu regime D — trabalhador da unidade **não pontua**; M52 é o anti-modelo, não a casa |
| **D. Fatia da portería (M3)** | ○ dono vira a operação de acesso | ○ portería é quem **menos** pode ver dado laboral; dono errado inverte a minimização | ● QR/PIN/minuta nascem lá | ○ portería conhece passagem, não contrato/agenda/pagamento | **Recusado como dono; aceito como consumidor**: M3 valida credencial e emite `access_event`, nunca lê o vínculo laboral (§3.3 inv. 9) |
| **E. Materializar M72 (existente)** | ● empregador-unidade; plataforma encarregada | ● fronteira desenhada para isso: classe B só empregador+trabalhador (§2.3) | ● consome F2 + credencial 03 + chaves 04d sem duplicar | ● ciclo laboral próprio (admissão→agenda→assistência→pagamento→novidade→encerramento) | **Recomendado** |

### 1.3 Reconciliação com as duas decisões pendentes

1. **M79 pendente (módulo novo de ocupação vs. expandir M1+M18).** Esta spec **não depende do desfecho para existir, mas depende para o reuso**: o vínculo laboral M72 referencia `occupancy_bond` F2 quando o M79 existir (caminho recomendado, E-OCU-01 antes de E-FUN-01). Se Julio recusar o M79, o M72 cria a identidade mínima própria (`person` + projeção `unit_membership.role='residente'` **não** serve — seria mentir no censo) e o custo sobe ~1,5 sem-equipe (identidade, credencial e revogação duplicadas em miniatura), com dívida nomeada de fusão futura. Recomendação registrada: aprovar M79 e M72 como par — F2 sem M72 é trabalhador identificado sem direitos registrados; M72 sem F2 é contrato sem porta.
2. **"Zero módulo novo" da cobertura total.** Respeitado: M72 está dentro dos 77 módulos catalogados (M1–M78 sem M41); materializá-lo é fechar lacuna "só nomeada" (5%, sem spec), exatamente o que a cobertura total mandou fazer. Nenhum ID novo é reivindicado; se um dia o catálogo renumerar, o desenho não depende do número.

### 1.4 Fronteiras (o que M72 não é)

| Vizinho | Fronteira |
|---|---|
| M79 ocupação | Identidade F2 + autorizante + vigência de presença. M72 não decide quem mora; diarista não vira ocupante nem entra no censo de pernoite (interna que dorme na unidade: F2 com pernoite declarado, censo de emergência conta, sem virar inquilina) |
| M52 workforce/pontuação/faltas | Zero ponto, zero ranking, zero catálogo de faltas, zero processo art. 115 da PH. Avaliação aqui é registro privado do empregador (§2.5), nunca ledger |
| M3 portería / M4 paquetería | Consumidor de credencial; minuta única (`access_event`/`visitor_log` estendidos). Portería não cadastra contrato nem julga informalidade |
| Chaves 04c/04d | Custódia deriva do vínculo laboral ativo; encerramento vence custódia e abre devolução (§2.4). M72 não cria inventário paralelo |
| M27/marketplace classe R | Trabalhador contratado via marketplace é engagement classe R que **pode** gerar vínculo M72 quando recorrente; diarista ocasional de plataforma continua classe R sem M72. M72 não é vitrine nem cobra comissão |
| Folha/PILA/nómina electrónica | Fora (ADR-007, paridade): M72 registra evidência e lembra vencimento, exporta novidades para o contador do residente; não liquida folha nem paga PILA |
| M76 SG-SST | SST da PH empregadora é M76; risco do trabalho doméstico é do empregador-residente — M72 registra EPP/acidente como novidade e orienta, não assume o SG-SST da unidade |
| M25 convivencia | Ruído/conflito envolvendo trabalhador é caso M25 contra a **unidade responsável**, com defesa; M72 não sanciona trabalhador |

---

## 2. Desenho

### 2.1 Quem é: 12 tipos × 5 regimes

Catálogo fechado `unit_worker_kind` (migration de catálogo, rótulos es-CO), porque "funcionário do residente" não é um tipo só — agenda, pernoite, risco e evidência mudam por tipo:

| # | `kind` | Quem é | Agenda típica | Pernoite |
|---|---|---|---|---|
| 1 | `empleada_domestica_interna` | Mora na unidade | Jornada com descanso semanal | Sim (declarado) |
| 2 | `empleada_domestica_externa` | Mensalista que não mora | Seg–sáb / seg–sex | Não |
| 3 | `diarista_aseo` | Por dias (1–3/semana, várias casas) | Dias fixos ou por chamada | Não |
| 4 | `ninera` | Cuidado de crianças | Jornada / por horas | Às vezes |
| 5 | `cuidador_adulto_mayor` | Cuidado de idoso | Turnos, inclusive noite | Às vezes |
| 6 | `enfermera_cuidador_salud` | Cuidado em saúde domiciliar | Turnos 12h | Às vezes |
| 7 | `cocinera` | Cozinha (pode ser diarista) | Dias/jornada | Raro |
| 8 | `conductor` | Motorista da família | Jornada + disponibilidade | Não |
| 9 | `jardinero` | Jardim/áreas privadas da unidade | Dias | Não |
| 10 | `mayordomo_administrador_hogar` | Coordena a casa e outros empregados | Jornada | Às vezes |
| 11 | `lavandera_planchadora` | Lavanderia (em casa ou leva) | Dias | Não |
| 12 | `otro_servicio_hogar` | Residual com descrição obrigatória | Livre | Declarado |

Fora do catálogo, deliberadamente: professor particular, treinador, paseador de perros, técnico ocasional — são classe R/marketplace ou visitante autorizado, não vínculo laboral recorrente da unidade; se virarem recorrentes com agenda e subordinação de fato, o empregador os cadastra como tipo 12 com descrição (o sistema registra o fato, não classifica a relação por ele — gate §3.10).

**Regimes** (`regime`, quem emprega e como): `directo_interno` · `directo_externo` · `por_dias` (diarista — regime próprio porque afiliación/pagamento por dia é o caso colombiano clássico) · `independiente` (prestador recorrente sem subordinação declarada) · `empresa` (empresa de aseo/cuidado fornece a pessoa; vínculo é com a empresa, pessoa nomeada entra por credencial da empresa). Regime é **declarado pelo empregador** com orientação na tela; o sistema não reclassifica nem emite juízo — sinaliza inconsistência óbvia (ex.: `independiente` com agenda fixa 6 dias/semana há 12 meses → aviso privado ao empregador, nunca à administração).

### 2.2 Dois vínculos, um acesso (a decisão central)

```
occupancy_bond F2 trabajador_unidad   (M79: quem é, em qual unidade, autorizado por quem, presença)
        │ 1:1 enquanto ativo
unit_worker_engagement                (M72: tipo, regime, agenda, evidência, pagamento, novidades)
        │ deriva
access_credential (QR/PIN/NFC) + key_loan (04d)   (M3/04d: entrar e ter chave)
```

- **Acesso exige os dois ativos**: credencial só emite/vale com F2 `activo` **e** engagement `activo` **e** dentro da janela de agenda (§2.4). Vínculo de ocupação sem engagement = pessoa identificada sem autorização de trabalho (não entra como trabalhadora); engagement sem F2 = contrato sem porta (não emite credencial).
- **Empregador é um vínculo, não uma pessoa solta**: `employer_bond_id` aponta para o vínculo do proprietário/arrendatario responsável pela unidade. Troca de arrendatario não transfere empregados automaticamente: engagement encerra ou é **re-contratado** por novo empregador com novo vínculo (história não se reescreve, padrão M79 §2.0.2.1). Proprietário não residente que emprega para a unidade arrendada: empregador é ele, ocupante é notificado da agenda — os dois veem só o que lhes cabe (§2.6).
- **Mesma pessoa, N unidades = N pares (F2+engagement) isolados.** Diarista em 5 casas do mesmo conjunto tem 5 credenciais (ou 1 credencial com 5 escopos revogáveis separadamente — decisão de implementação registrada: escopo por engagement, revogar um não derruba os outros), 5 agendas, 5 históricos que **não se somam** em tela nenhuma da PH. Nem a portería vê "trabalha em 5 unidades": vê a passagem da vez.
- **Trabalhador também staff M52 da mesma PH** (porteiro que faz diarista no apto 301): permitido, sinalizado só ao próprio trabalhador e aos empregadores envolvidos quanto a conflito de horário; pontuação M52 não mistura, agenda M72 não alimenta escala M52 (padrão já previsto no 03 §2.5).

### 2.3 Três classes de dado (o isolamento em desenho)

| Classe | Conteúdo | Quem lê | Quem **nunca** lê |
|---|---|---|---|
| **A — Acesso/identidade mínima** | Nome, foto se fornecida, unidade, tipo em linguagem simples ("diarista autorizada"), janela de hoje, últimos 3 dígitos do documento, chaves a entregar/receber | Portería (view mínima), administrador, empregador, o próprio trabalhador | Vizinho, consejo nominal, outra unidade |
| **B — Laboral privado** | Contrato, salário/diária, forma e dia de pagamento, afiliaciones (EPS/pensión/ARL/caja) e evidências, faltas/permisos/incapacidades, avaliação/notas, liquidação de encerramento | Empregador da unidade, o próprio trabalhador, profissional classe R com grant do empregador (contador/abogado do residente, prazo e escopo) | **Administração, administradora, consejo, portería, vizinho, plataforma** — sem exceção de "só para conferir"; support session não abre classe B |
| **C — Agregado PH** | Contagens (trabalhadores ativos por tipo/regime, passagens/dia, credenciais vencidas, chaves fora do prazo) com k-anonimato (célula <5 suprimida) | Consejo, administrador, administradora L1 | — (não identifica pessoa nem unidade) |

Regra de ouro: **a PH regula a porta, não o contrato.** O que a copropiedad pode exigir para o passe (registro, documento, horário, zonas) é política versionada com `legal_basis_ref` (§2.7); o que ela não pode é transformar o passe em auditoria laboral do residente. Informalidade detectada (sem evidência de afiliación) gera **aviso privado ao empregador** e, no máximo, agregado classe C — nunca bloqueio de entrada do trabalhador nem denúncia automática (punir o trabalhador pela informalidade do empregador é proibido desde o 03 §2.0.3; bloquear a diarista na portería é sanção sobre quem não decidiu nada).

### 2.4 Ciclo de vida e encerramento que revoga

Estados do engagement (9): `borrador → pendiente_evidencia → activo ⇄ activo_condicionado → suspendido → terminado | vencido | revocado`, + `archivado_anonimizado` por retenção. Transições append-only em `unit_worker_event` com ator/motivo; vencimento por prazo é automático reversível (faixa A); suspensão/encerramento por conflito é ato humano do empregador (faixa C para o agente).

**Encerramento (o momento que o desenho protege):** ao passar a `terminado/vencido/revocado`, na mesma transação lógica: (1) credenciais QR/PIN/NFC do engagement revogam (offline vale na sincronização, janela curta mitiga — risco declarado padrão 03 §2.6); (2) custódia de chaves vence e abre devolução esperada com prazo (04d §7 análogo, sem reter documento/bagagem/salário); (3) PIN de fechadura inteligente da unidade entra em fila de rotação para o empregador confirmar; (4) agenda futura cancela e notificações param; (5) checklist de encerramento abre para o empregador (liquidação registrada, evidências entregues, paz y salvo laboral se houver — registro, não cálculo de folha); (6) trabalhador é notificado pelo canal que ele tiver (opt-in M74 ou via empregador) com resumo do que foi registrado sobre ele e como contestar dado. **Acesso sem vínculo ativo é impossível por construção**, não por boa vontade da portería: credencial vencida não valida nem offline além da janela.

Agenda e janela de acesso: `unit_worker_schedule` (dias da semana + faixa horária + tolerância configurável, ou datas avulsas para diarista por chamada). Fora da janela, credencial não valida como trabalhadora — a pessoa pode entrar como visitante se o ocupante autorizar na hora (minuta registra a qualidade real da passagem; não se finge jornada). Hora extra/pernoite eventual é novidade registrada pelo empregador, não extensão silenciosa da janela.

### 2.5 Assistência, pagamento registrado, novidades — sem virar folha nem ponto

- **Assistência** deriva do `access_event` (entrada/saída na portería) + confirmação simples do empregador/trabalhador quando não há portería (conjunto sem vigilância, entrada direta). É registro de presença para as partes, **não** relógio de ponto da PH: portería não atesta jornada, administração não vê assistência nominal.
- **Pagamento registrado** (`unit_worker_payment`): período, conceito (salario, diaria, prima, cesantías, vacaciones, dotación, transporte, otro), valor, método, comprovante opcional no cofre, **ack do trabalhador** (app, PIN presencial ou link com opt-in). A plataforma não move o dinheiro, não retém, não cobra comissão; registro sem ack fica `sin_confirmar` visível às duas partes — protege os dois lados sem virar folha. Lembrete de dia de pagamento e de vencimento de afiliación/prima vai ao empregador (M74 opt-in, janela Ley 2300 quando for cobrança — aqui é lembrete ao próprio empregador, não cobrança de terceiro).
- **Novidades** (`unit_worker_absence`): falta, permiso, incapacidad (só existência e dias, **diagnóstico nunca**), vacaciones, accidente (fato + evidência, sem juízo), reconocimiento. Falta aqui não é o catálogo de faltas do M52: é ausência registrada entre as partes, sem nível, sem ponto, sem processo da PH.
- **Avaliação**: nota privada opcional do empregador e auto-registro do trabalhador (cursos, referências que ele queira guardar). Nunca ranking, nunca score entre unidades, nunca visível a outro empregador — reputação portável, se um dia, é do trabalhador com consentimento dele (expansão, §2.8).

### 2.6 Matriz de todas as partes (12)

Cada linha vira permissão (`PW-*`), tela (`TW-*`, §3.6) ou teste (`FUN-T*`, §3.8).

| # | Parte | Interesses | Direitos | Deveres | Vê · Decide · Paga · Arrisca · Contesta | Destino |
|---|---|---|---|---|---|---|
| 1 | **Empregador residente** (proprietário/arrendatario) | Casa cuidada, acesso controlado, não virar passivo laboral por descuido | Contratar/encerrar, ver tudo da sua unidade (classe A+B), grant a seu contador/abogado | Registrar vínculo, afiliaciones e pagamentos conforme a lei, não expor o trabalhador | Vê A+B da unidade · Decide contratação/agenda/encerramento · Paga salário e afiliaciones · Arrisca demanda laboral · Contesta registro/ack | PW-01, TW-RES-01..05, FUN-T01 |
| 2 | **Trabalhador/diarista** | Trabalhar com acesso digno, receber, não ser exposto nem punido por informalidade alheia | Saber o que há registrado sobre si, ack de pagamento, contestar dado, privacidade classe B | Cumprir agenda, devolver chave, respeitar regulamento | Vê o próprio (A+B próprios) · Decide aceitar/encerrar pelo seu lado · Paga nada · Arrisca informalidade do empregador · Contesta dado, pagamento, encerramento | PW-02, TW-TRA-01..02, FUN-T02 |
| 3 | **Ocupante não empregador** (arrendatario quando dono emprega, familiar) | Saber quem entra na sua casa e quando | Ser notificado de agenda/encerramento, autorizar passagem fora da janela como visita | Não usar o trabalhador sem acordo com o empregador | Vê A da unidade (não B) · Decide visita fora de janela · Paga nada · Arrisca conflito de agenda · Contesta acesso indevido | PW-03, TW-RES-01, FUN-T03 |
| 4 | **Empresa de aseo/cuidado** (regime `empresa`) | Escala, pessoa nomeada substituível sem re-cadastro total | Gerir suas pessoas nos engagements da empresa | Afiliaciones da sua gente, substituição registrada | Vê A+B dos seus engagements · Decide escala/substituição · Paga sua folha · Arrisca glosa do cliente · Contesta registro | PW-04, TW-RES-02, FUN-T04 |
| 5 | **Portería/vigilância** | Decisão em segundos, não ser juiz de contrato | Ver mínimo classe A, escalar dúvida | Não cobrar, não reter documento/chave como garantia, não expor | Vê A da passagem · Decide entrada pela credencial · Paga nada · Arrisca agressão/erro · Contesta instrução contrária à credencial | PW-05, TW-POR-01..02, FUN-T05 |
| 6 | **Administrador** (`admin_ph`) | Porta regulada, censo de acesso confiável | Política de passe, agregado C, validar identidade para acesso | Não ler classe B, não bloquear por informalidade, sigilo | Vê A + C · Decide política de passe · Paga nada · Arrisca virar coempregador se extrapolar · Contesta ao consejo | PW-06, TW-CON-01..02, FUN-T06 |
| 7 | **Consejo** | Governar sem virar inspetor laboral | Política (propor), agregado C, N2 de contestação de acesso | Devido processo, não pedir nome/salário | Vê C · Decide política/exceção de acesso · Paga nada · Arrisca decisão sem base · Contesta como residente | PW-07, TW-GOB-01, FUN-T07 |
| 8 | **Administradora** (multi-conjunto) | Mesmo processo em N conjuntos | Agregado C comparável, operação delegada de passe | Isolamento entre tenants, traspaso sem derrubar vínculo | Vê C dos conjuntos com link · Decide operação delegada · Paga nada · Arrisca misturar tenants · Contesta via contrato | PW-08, TW-ADM-01, FUN-T08 |
| 9 | **Vizinho residente** | Sossego e segurança, regra igual | Política vigente, PQRS com fato | Não vigiar trabalhador alheio | Vê política + C · Decide via assembleia · Paga cuota · Arrisca convivência · Contesta omissão | PW-09, FUN-T09 |
| 10 | **Profissional classe R** (contador/abogado do residente) | Fechar PILA/liquidação do cliente | Ler classe B **só** com grant escopado e prazo, sem GUC de copropiedad | Sigilo, não atravessar para outro cliente/classe C | Vê B do grant · Decide classificação/orientação · Paga nada · Arrisca fecho errado · Contesta ao empregador | PW-10, TW-PRO-R-01, FUN-T10 |
| 11 | **Plataforma GestiaPH** | Produto vendável sem virar parte laboral | Operar SaaS, agregado anonimizado | RLS regra C, Ley 1581, nunca sanção/pagamento automático | Vê metadado/C anonimizado · Decide produto · Paga infra · Arrisca vazamento classe B · Contesta via contrato | PW-11, FUN-T11 |
| 12 | **Autoridade** (MinTrabajo, UGPP, EPS/ARL, juez, SIC) | Cumprimento laboral e de dado | Requerer pelo canal legal | Devido processo, proporcionalidade | Vê só o requerido, entrega registrada · Decide fora do sistema · Paga nada · Arrisca — · Contesta — | PW-12, TW-CON-02, FUN-T12 |

### 2.7 Política de passe da copropiedad

`unit_worker_policy` versionada (padrão `occupancy_policy`): exige registro para passe? documento exigido, zonas acessíveis, horário geral de entrada de trabalhadores, exige evidência de afiliación **para o passe** (sim/não — se sim, com `legal_basis_ref` e gate §3.10, e a consequência do não cumprimento é fluxo humano com o empregador, nunca bloqueio sumário do trabalhador presente), validade do passe, regra de substituição (empresa). Sem política publicada, registra e reporta, não bloqueia nem exige — mesma honestidade do `sin_regla_en_reglamento`.

### 2.8 Brainstorm com vereditos (12 = 7 entra · 3 expansão · 2 recusado)

| # | Ideia | Veredito | Motivo |
|---|---|---|---|
| W1 | Vínculo laboral M72 + F2 + credencial/chave derivadas | **entra** | É a lacuna: hoje diarista é visitante eterno ou invisível |
| W2 | Agenda/janela de acesso por engagement, diarista por dias e por chamada | **entra** | Sem janela, credencial de diarista é passe livre |
| W3 | Pagamento registrado com ack do trabalhador, lembretes ao empregador | **entra** | Protege os dois lados sem folha nem custódia |
| W4 | Evidência de afiliación no cofre + vencimento lembrado só ao empregador | **entra** | Formalidade sem exposição: aviso privado, não fiscalização da PH |
| W5 | Encerramento com revogação total + checklist + rotação de PIN | **entra** | Ex-empregado com chave/PIN é o risco clássico |
| W6 | Agregado classe C k≥5 para consejo/administradora | **entra** | Governança sem nome |
| W7 | Grant escopado ao contador/abogado do residente (classe R) | **entra** | Quem fecha PILA precisa ver B — com prazo, sem GUC |
| W8 | Reputação/referência portável do trabalhador, com consentimento dele | **expansão** | Valor real, mas exige contestação madura e consentimento granular |
| W9 | Integração PILA/planilla e export para software do contador | **expansão** | ADR-007: export primeiro, integração depois do gate |
| W10 | Contratação via marketplace classe R gerando engagement M72 | **expansão** | Encaixe desenhado (§1.4); vitrine é Onda 3 |
| W11 | Pontuar diarista/funcionário do residente (estilo M52) | **recusado** | Regime D já decidido; score de empregado doméstico visível à PH é vigilância e risco de coemprego. Reabrir só com decisão Julio + gate |
| W12 | Bloquear entrada / denunciar automaticamente por falta de afiliación | **recusado** | Punição sobre o trabalhador por fato do empregador; sanção automática proibida |

### 2.9 Contestação e autonomia

Contestável: dado pessoal, pagamento registrado/ack, assistência, encerramento e seu checklist, bloqueio de acesso, grant a profissional. Dois níveis adaptados: **N1** empregador ↔ trabalhador com registro (a plataforma medeia o registro, não julga o contrato); **N2** só para acesso/política de passe (administrador/consejo) — mérito laboral é autoridade/contador/abogado das partes, nunca consejo. Agente: faixa A = vencer credencial/agenda, lembrete, revogar no encerramento registrado; B = preparar checklist/dossiê; C = encerrar vínculo, declarar falta grave, calcular liquidação como ato, sancionar — nunca autônomo.

---

## 3. Spec executável

### 3.1 Tabelas: 10 novas, 5 estendidas, RLS regra C

Regra geral (todas): `coproperty_id` obrigatório, `ENABLE + FORCE ROW LEVEL SECURITY`, toda policy **`TO gestiaph_app`** (regra C, sem exceção), FK composta `(id, coproperty_id)`, grants mínimos, teste de policy por tabela. **Classe B tem policy mais estreita que o tenant**: leitura exige `unit_id = current_setting('app.unit_id')` **e** papel empregador daquela unidade, ou `worker_person_id = current_setting('app.person_id')`, ou grant classe R vigente (§3.2) — `admin_ph`, `porteria`, consejo e administradora **não têm policy de leitura** nas tabelas classe B (ausência de policy = 0 linhas, não filtro de aplicação). Portería lê só a view mínima classe A `unit_worker_porteria_view` (`security_invoker`, nome/unidade/janela/últimos 3 dígitos/chaves). Append-only sem `UPDATE`/`DELETE` para `gestiaph_app`, hash-chain ancorada em M34.

**Novas (10):**

| # | Tabela | Classe | Conteúdo essencial |
|---|---|---|---|
| 1 | `unit_worker_kind` | catálogo global | 12 tipos §2.1, rótulos es-CO, `allows_overnight`, evidências sugeridas por tipo |
| 2 | `unit_worker_engagement` | A (núcleo) + B (regime/detalhe)¹ | `unit_id`, `worker_person_id`, `employer_bond_id`, `occupancy_bond_id` (F2), `kind`, `regime`, `company_person_id` (regime empresa), `status` (9), `valid_from/valid_to`, `overnight_declared`, `created_by` |
| 3 | `unit_worker_schedule` | A | Engagement, dias da semana ou datas avulsas, faixa horária local, tolerância, zonas acessíveis |
| 4 | `unit_worker_event` | A/B² | Append-only: transição, ator, motivo, hash-chain |
| 5 | `unit_worker_evidence` | **B** | Tipo (`contrato/afiliacion_eps/afiliacion_pension/arl/caja_compensacion/identidad/otro`), metadados + hash + ref cofre M16, validade, estado de verificação pelo empregador |
| 6 | `unit_worker_payment` | **B** | Período, conceito, valor, método, comprovante ref, `ack_status` (`sin_confirmar/confirmado/contestado`), ack em/quem |
| 7 | `unit_worker_absence` | **B** | Tipo (`falta/permiso/incapacidad/vacaciones/accidente/reconocimiento/otro`), datas, dias, nota das partes — sem diagnóstico, sem nível, sem ponto |
| 8 | `unit_worker_access_grant` | B (controle) | Profissional classe R / delegado: beneficiário, escopo (`pagos/evidencia/cierre/lectura_total`), vigência, revogação, quem concedeu |
| 9 | `unit_worker_policy` | A/C | Versões da política de passe §2.7 com `legal_basis_ref` |
| 10 | `unit_worker_closure` | **B** | Checklist de encerramento: liquidação registrada (sim/não/ref), evidências entregues, chaves devolvidas (ref 04d), PIN rotado, paz y salvo ref, pendências nomeadas |

¹ Tabela mista é o ponto de risco: colunas classe B do engagement (ex.: detalhe de regime, nota do empregador) ficam fora da view classe A e fora de qualquer rota de administrador/portería — rota de leitura A usa projeção explícita, nunca `SELECT *`. ² Evento de transição é A; motivo detalhado de encerramento é B (coluna separada, mesma regra de projeção).

**Estendidas (5):** `occupancy_bond` (F2 ganha `unit_worker_engagement_id` — par 1:1 enquanto ativo); `access_credential` (+ `unit_worker_engagement_id`, janela derivada da agenda); `access_event` (+ `unit_worker_engagement_id` — assistência deriva da minuta única); `key_loan` do 04d (+ justificativa `unit_worker_engagement_id`); `person` (+ mascaramento de documento já previsto no M79, sem campo laboral novo — dado laboral mora no engagement, não na pessoa, para N vínculos não se misturarem).

### 3.2 GUCs e o profissional classe R sem GUC

GUCs transacionais: `app.coproperty_id`, `app.user_id`, `app.unit_id` (contexto unidade), `app.person_id` (o próprio trabalhador com conta), `app.role`. Trabalhador **sem conta não tem GUC nem sessão** (padrão huésped): credencial validada pela sessão da portería ou endpoint mínimo válido/inválido+janela. Profissional classe R **nunca é membership e não recebe GUC de copropiedad** (fronteira crítica dos dashboards): o acesso dele é uma sessão de grant — a policy classe B aceita `EXISTS (grant vigente para app.user_id com escopo cobrindo a tabela)` sem abrir o tenant; grant expirado/revogado = 0 linhas na hora, e toda leitura via grant é auditada em M34 com o engagement acessado.

### 3.3 Invariantes de banco (20)

1. Engagement `activo` exige F2 `trabajador_unidad` `activo` na mesma unidade e pessoa; par 1:1 enquanto ambos ativos (unique parcial).
2. Credencial de trabalhador só existe com engagement `activo/activo_condicionado` e janela ⊆ agenda ± tolerância; fora disso, não emite.
3. Encerramento/vencimento/revogação do engagement revoga credenciais e vence custódia de chaves na mesma transação lógica, com eventos registrados — acesso sem vínculo ativo é impossível, não apenas desaconselhado.
4. Mesma pessoa em N unidades = N engagements; nenhuma policy, view ou rota soma/expõe os N para terceiro (só o próprio trabalhador com conta vê os seus).
5. Classe B: sem policy para `admin_ph`/`porteria`/consejo/administradora/plataforma — leitura retorna 0 linhas mesmo com `coproperty_id` correto.
6. Cross-residente: empregador da unidade X lê classe A/B só de `unit_id = X` (IDOR intra-tenant fecha no banco).
7. Portería só lê `unit_worker_porteria_view`; grant direto nas tabelas base é negado ao papel de portería.
8. Agregado classe C só por view com k-anonimato (célula <5 suprimida) — sem rota de lista nominal para consejo/administradora.
9. `access_event` de trabalhador exige engagement ativo na janela ou registro presencial fundamentado como visita (qualidade real da passagem, §2.4).
10. Pagamento sem ack nunca vira `confirmado` por decurso de prazo; ack é ato do trabalhador (app/PIN/link), contestação congela o registro como `contestado` sem apagar.
11. Nenhuma tabela guarda diagnóstico médico, dado biométrico, senha/PIN em claro, nem score/ponto de trabalhador.
12. `regime='empresa'` exige `company_person_id`; substituição de pessoa é novo par F2+engagement (ou evento de substituição com novo F2), nunca troca silenciosa de pessoa no mesmo vínculo.
13. Empregador é vínculo ativo da unidade (`employer_bond_id` proprietário/arrendatario); engagement não sobrevive à troca de ocupante sem re-contratação registrada.
14. Pernoite (`overnight_declared`) só para tipos que o permitem no catálogo; interna conta no censo de emergência, não no de ocupação principal.
15. Política de passe sem `legal_basis_ref` não bloqueia nem exige evidência — registra e reporta (§2.7).
16. Grant classe R exige escopo e vigência, é revogável com efeito imediato e não concede GUC de copropiedad nem leitura fora do engagement concedido.
17. Eventos append-only com hash-chain; anonimização por retenção é transição registrada que mantém agregado classe C sem pessoa.
18. Chave entregue a trabalhador exige `key_loan` ligado ao engagement; encerramento com chave fora abre pendência nomeada, nunca retenção de pagamento/documento.
19. Trabalhador também staff M52: engagements M72 e vínculo M52 coexistem sem FK entre si e sem leitura cruzada de agenda/pontos.
20. Toda policy nova nasce `TO gestiaph_app` + `FORCE RLS`; policy sem o `TO` reprova no teste de regra C.

### 3.4 Contratos Zod (20) — `packages/contracts/src/trabajadores-unidad.ts`

`UnitWorkerKind` (12) · `UnitWorkerRegime` (5) · `EngagementStatus` (9) · `EngagementCreate` · `EngagementDetailEmployer` (A+B) · `EngagementDetailPorteria` (só A, projeção mínima) · `EngagementListItem` · `ScheduleUpsert` · `EvidenceRegister` · `PaymentRegister` · `PaymentAck` · `AbsenceRegister` · `AccessGrantCreate` · `ClosureChecklist` · `WorkerPolicyPublish` (exige `legal_basis_ref` para exigir/bloquear) · `CredentialIssueWorker` · `PorteriaTodayWorker` · `AggregateWorkers` (classe C, k≥5) · `MyEngagementsWorker` (o próprio trabalhador) · `ContestationWorker`. Erros tipados: `engagement_not_active`, `outside_schedule_window`, `bond_missing_or_inactive`, `grant_expired_or_out_of_scope`, `ack_required`, `key_not_returned`, `policy_without_legal_basis`. Campos es-CO na API do tenant; contrato de portería é tipo distinto do de empregador — vazar B por reuso de DTO é erro de compilação, não de revisão.

### 3.5 Rotas (28)

Base `/v1/coproperties/:copropertyId/trabajadores-unidad` (confirmar prefixo real na implementação, padrão 03 §4.5). Escopo sempre `PW-*` + RLS; rota classe B não existe para papel sem policy (§3.3.5).

| # | Rota | Quem |
|---|---|---|
| 1 | `POST /vinculos-laborales` · 2 `GET /vinculos-laborales?unitId&status&kind` · 3 `GET /vinculos-laborales/:id` | Empregador (sua unidade); admin só projeção A |
| 4 | `PATCH /vinculos-laborales/:id` · 5 `POST /vinculos-laborales/:id/suspender` · 6 `POST /vinculos-laborales/:id/terminar` | Empregador, com motivo; terminar abre closure |
| 7 | `PUT /vinculos-laborales/:id/agenda` · 8 `GET /vinculos-laborales/:id/agenda` | Empregador; trabalhador lê a sua |
| 9 | `POST /vinculos-laborales/:id/evidencia` · 10 `GET /vinculos-laborales/:id/evidencia` | **Classe B**: empregador, trabalhador, grant |
| 11 | `POST /vinculos-laborales/:id/pagos` · 12 `GET /vinculos-laborales/:id/pagos` · 13 `POST /pagos/:id/ack` | Classe B; ack só o trabalhador |
| 14 | `POST /vinculos-laborales/:id/novedades` · 15 `GET /vinculos-laborales/:id/novedades` | Classe B: empregador/trabalhador |
| 16 | `GET /vinculos-laborales/:id/asistencia` | Classe B derivada de `access_event` |
| 17 | `POST /vinculos-laborales/:id/credenciales` · 18 `POST /credenciales/:id/revocar` | Empregador/admin (emissão); revogar também portería supervisor |
| 19 | `GET /porteria/hoy` (trabalhadores esperados hoje, só A) · 20 `POST /porteria/validar` (reusa 03) | Portería |
| 21 | `POST /vinculos-laborales/:id/grants` · 22 `POST /grants/:id/revocar` | Empregador concede/revoga classe R |
| 23 | `GET /mis-vinculos` · 24 `GET /mis-pagos` | Trabalhador com conta (os seus N, só ele) |
| 25 | `GET /politica-pase` · 26 `POST /politica-pase/versiones` | Leitura ampla; escrita consejo/admin |
| 27 | `GET /agregado` (classe C, k≥5) | Consejo/admin/administradora |
| 28 | `POST /contestaciones` (dado/pago/acceso) | Trabalhador/empregador; N2 só acesso |

### 3.6 Telas por contexto (14; trabalhador sem conta: 0)

| Contexto | Telas |
|---|---|
| Residente empregador (5) | TW-RES-01 meus funcionários/diaristas (lista por tipo, agenda de hoje, alertas privados) · TW-RES-02 cadastrar/editar vínculo (tipo, regime, agenda, F2 automático) · TW-RES-03 contrato e afiliaciones (evidência, vencimentos) · TW-RES-04 pagamentos e novidades (registrar, ack pendente) · TW-RES-05 encerrar vínculo (revogação, chaves, checklist, rotação de PIN) |
| Portería (2) | TW-POR-01 esperados hoje e validação QR/PIN (só classe A) · TW-POR-02 entrega/devolução de chave do trabalhador (04d) |
| Condomínio/admin (2) | TW-CON-01 passes e credenciais de trabalhadores (só A, sem classe B na tela nem na API) · TW-CON-02 política de passe, agregado C e entregas a autoridade |
| Governo/consejo (1) | TW-GOB-01 política de passe + agregado C + contestação N2 de acesso |
| Administradora (1) | TW-ADM-01 agregado C comparável multi-conjunto (sem nome, sem unidade) |
| Trabalhador **com** conta, opcional (2) | TW-TRA-01 meus vínculos e agendas · TW-TRA-02 meus pagamentos (ack/contestar) e meus dados |
| Profissional classe R (1) | TW-PRO-R-01 engagements concedidos (escopo/prazo visíveis, leitura auditada) |
| **Trabalhador sem conta (0)** | Zero telas: QR/PIN + ack presencial/link opt-in. Conta é opção do trabalhador, nunca condição para trabalhar nem para receber |

Plataforma: 0 telas novas (adoção entra no agregado existente; classe B não tem tela de suporte).

### 3.7 Seed es-CO (12 cenários, conjunto demo "Conjunto Mirador del Parque")

1. Empleada interna com pernoite declarado, contrato e afiliaciones vigentes. 2. Empleada externa mensalista seg–sáb, pagamento com ack confirmado. 3. Diarista por dias em **3 unidades** do mesmo conjunto (3 engagements isolados, agendas distintas). 4. Diarista por chamada com datas avulsas e PIN (sem smartphone). 5. Niñera com agenda por horas e novidade de permiso. 6. Cuidador de adulto mayor em turnos noturnos. 7. Empresa de aseo com pessoa nomeada e substituição registrada. 8. Conductor com disponibilidade e hora extra registrada como novidade. 9. Vínculo encerrado com credencial revogada, chave devolvida e checklist completo. 10. Encerramento com chave não devolvida (pendência nomeada, sem retenção). 11. Pagamento `sin_confirmar` e outro `contestado` pelo trabalhador. 12. Grant vigente ao contador do residente + grant expirado (0 linhas) e agregado C com célula suprimida por k<5.

### 3.8 Testes (48)

**Por parte da matriz (12):** FUN-T01 empregador opera só sua unidade · T02 trabalhador vê o próprio e contesta · T03 ocupante não empregador vê A, nunca B · T04 empresa gere só seus engagements · T05 portería vê mínimo A, zero B · T06 admin sem leitura B (0 linhas, não 403 com dado) · T07 consejo só agregado C · T08 administradora sem link negada e sem nominal · T09 vizinho sem trabalhador identificável de outra unidade · T10 classe R só com grant, escopo e prazo · T11 plataforma sem B nem em support session · T12 entrega a autoridade registrada e pontual.
**Cross-tenant / cross-residente / isolamento (10):** T13 engagement de outro tenant invisível (RLS) · T14 empregador troca `unit_id` (IDOR) → 0 linhas · T15 diarista em 3 unidades: empregador A não descobre B/C · T16 portería não enumera unidades da diarista · T17 grant de um engagement não abre outro do mesmo empregador · T18 mesmo profissional classe C+R sem vazamento entre engagements · T19 trabalhador com conta vê os seus N; outro trabalhador não · T20 policy nova sem `TO gestiaph_app` reprova (regra C) · T21 DTO de portería não contém campo B (contrato) · T22 agregado com célula <5 suprimido.
**Domínio/acesso/encerramento (14):** T23 credencial sem engagement ativo não emite · T24 fora da janela não valida como trabalhador; visita registrada com qualidade real · T25 encerramento revoga QR/PIN/NFC e vence chave na mesma transação · T26 revogação offline vale na sincronização, janela curta mitiga · T27 PIN rate-limit/bloqueio · T28 troca de arrendatario não transfere engagement · T29 substituição de empresa gera novo par F2+engagement · T30 pernoite só em tipo permitido e conta no censo de emergência · T31 política sem `legal_basis_ref` não bloqueia nem exige · T32 informalidade gera aviso privado ao empregador, entrada do trabalhador não bloqueia · T33 trabalhador também staff M52 sem mistura de agenda/pontos · T34 chave não devolvida vira pendência sem reter pagamento/documento · T35 rotação de PIN de fechadura entra na fila no encerramento · T36 suspensão humana registrada; agente não encerra vínculo.
**Privacidade/dinheiro/contestação (12):** T37 pagamento sem ack não confirma por prazo · T38 ack pelo trabalhador confirma; contestação congela sem apagar · T39 incapacidad sem diagnóstico em nenhuma tabela/rota · T40 evidência B só no cofre, metadado mascarado fora dele · T41 lembrete de pagamento/afiliación só ao empregador, opt-in M74 · T42 sem opt-in, nenhum envio ao trabalhador por número raspado · T43 retenção anonimiza mantendo agregado C · T44 direitos Ley 1581 do trabalhador sem conta via empregador/admin com verificação proporcional · T45 contestação N1 empregador↔trabalhador registrada; N2 só acesso · T46 nenhum score/ponto/ranking de trabalhador existe em schema ou rota · T47 hash-chain de eventos íntegra, sem UPDATE/DELETE · T48 leitura via grant auditada em M34 com engagement e escopo.

### 3.9 Migration em fatias na fila viva (sem slot prometido)

Cada fatia um turno da fila viva, snapshot regenerado a partir da segunda, migration fora do journal até seu turno, policies `TO gestiaph_app` desde a primeira linha:

1. **F-FUN-1** Catálogo de tipos + `unit_worker_engagement` + `unit_worker_event` + `unit_worker_schedule` + policies classe A/B + view de portería. Depende de E-OCU-01 (F2); sem M79, ver custo do fallback §1.3.
2. **F-FUN-2** Extensões de credencial/`access_event`/`key_loan` + revogação em cascata no encerramento. Depende de E-OCU-02 e chaves 04d básico.
3. **F-FUN-3** Classe B completa: evidência, pagamento+ack, novidades, closure, grants classe R.
4. **F-FUN-4** Política de passe, agregado C k≥5, retenção/anonimização, índices de relatório.

Feature flag por copropiedad, desligada por padrão; ligar exige política de passe publicada (mesmo que permissiva declarada). Backfill: nenhum vínculo inventado — trabalhador existente entra por cadastro do empregador ou carga FDE assistida com confirmação do empregador; visitante recorrente pode ser **sugerido** para conversão, nunca convertido sozinho.

### 3.10 Gate jurídico CO (antes de prometer ao cliente)

Desenho de produto, **não assessoria jurídica**. Perguntas que mudam o desenho se a resposta for outra: (Q1) o que a PH pode exigir para o passe de trabalhador doméstico sem virar coempregadora/fiscalizadora; (Q2) afiliaciones do serviço doméstico e do diarista por dias — sujeito, planilla, prazos que os lembretes devem usar; (Q3) jornada/descanso da interna e registro de horas — o que registrar sem virar relógio de ponto obrigatório; (Q4) liquidação/encerramento — checklist mínimo e documentos que o sistema pode guardar; (Q5) Ley 1581: responsável/encargado por classe de dado, em especial classe B com grant classe R; (Q6) empresa de aseo/cuidado — responsabilidade solidária e o que exigir da empresa no passe; (Q7) menor de idade trabalhando / cuidador de menor — exigências específicas de registro. Até o gate, textos de tela orientam sem afirmar validade legal e nenhum lembrete se apresenta como obrigação certificada.

---

## 4. Épicos, donos C, estimativa e corte vendável

Estimativa em **sem-equipe** (semana de time completo C+B+A+Worker da disciplina dona, com testes/seed/docs; incremental sobre E-OCU-01/02 — sem vínculo F2 e credencial, M72 não se sustenta sozinho).

| Épico | Conteúdo | Dono C | Depende | Sem-equipe |
|---|---|---|---|---|
| E-FUN-01 Vínculo laboral + agenda + isolamento A/B | Tabelas 1–4, policies classe A/B, view portería, contratos/rotas 1–8/19–20, TW-RES-01/02 + TW-POR-01, seed 1–6 | Database (+Architect) | E-OCU-01 | 3,0 |
| E-FUN-02 Credencial, chave e encerramento que revoga | Extensões credencial/evento/chave, rotas 17–18, TW-RES-05 + TW-POR-02, seed 9/10 | Architect (+Design Patterns) | E-FUN-01, E-OCU-02, 04d básico | 2,0 |
| E-FUN-03 Classe B: evidência, pagamento+ack, novidades | Tabelas 5–7/10, rotas 9–16, TW-RES-03/04 + TW-TRA-02, seed 11 | Design Patterns (+Database) | E-FUN-01, M16 cofre, M74 | 2,5 |
| E-FUN-04 Grant classe R + conta opcional do trabalhador | Tabela 8, rotas 21–24, TW-PRO-R-01 + TW-TRA-01, seed 12 | Architect (+Database) | E-FUN-03 | 1,5 |
| E-FUN-05 Política de passe, agregado C e endurecimento | Tabelas 9 + view C k≥5, rotas 25–28, TW-CON/GOB/ADM, retenção, seed completo 12, testes cross-tenant | Database (+Design Patterns) | E-FUN-01 | 2,0 |
| **Total** | | | | **11,0** |

**Corte vendável = E-FUN-01 + E-FUN-02 = 5,0 sem-equipe**: cadastrar funcionário/diarista com tipo, regime e agenda; entrar por QR/PIN só na janela; portería vê o mínimo; encerrar revoga credencial e cobra a chave de volta — com classe B já isolada por policy desde o primeiro dia (isolamento não é incremento posterior). É a dor diária que o piloto sente: diarista deixa de ser visitante eterno e ex-empregado deixa de ter passe. Pagamento+ack (E-FUN-03) é o primeiro incremento pós-venda e o argumento de formalidade.

## 5. Onde entra nas ondas (recomendação — backlog não editado)

- **Casa atual já existe:** B2.7 Censos/vida do conjunto (Onda 2) já lista M72 ao lado de M18/M56, dependendo de B1.8 portería. Recomendação: **manter M72 em B2.7 para o completo (11,0)**, com esta spec como a spec executável que faltava (fecha o item "M72 sem spec" de B0.1).
- **Antecipação do corte vendável para o fim da Onda 1**, junto a B1.8 (portería/paquetería) e B1.9 (residente operar): o corte de 5,0 só precisa de E-OCU-01/02 (corte vendável do M79, 6,0) e resolve na primeira semana do piloto o acesso de diarista — que é também o que torna a portería crível. Se o piloto for conjunto com muita diarista, antecipar; se for administradora multi-conjunto, agregado C (E-FUN-05) sobe de prioridade dentro da Onda 2.
- **Texto sugerido para o backlog quando a coordenação publicar** (não aplicado aqui): em B2.7, trocar "M72" por "M72 Trabajadores por unidad materializado (spec `03`; corte E-FUN-01+02 = 5,0 antecipável à Onda 1 sobre E-OCU-01/02; completo 11,0; classe B isolada de admin/consejo/portería; zero ponto M52)".
- **Dependências duras:** E-OCU-01/02 (M79) → E-FUN-01/02; M74 para lembretes (sem M74 degrada para in-app/M6, não bloqueia o corte); M16 cofre para evidência (E-FUN-03); chaves 04d básico para custódia (sem ele, encerramento revoga credencial e registra chave como pendência manual nomeada).

## 6. Decisões que são do Julio (não travam o corte vendável)

1. Aprovar o par M79 (ocupação) + M72 materializado nesta fronteira — ou recusar M79 assumindo o fallback +1,5 sem (§1.3).
2. Antecipar o corte de 5,0 para a Onda 1 ou manter tudo em B2.7/Onda 2 (§5).
3. Política padrão de passe no piloto: registro simples (recomendado) vs. exigir evidência de afiliación para o passe (só com `legal_basis_ref` + gate Q1).
4. Pagamento registrado+ack no corte vendável (sobe para 7,5) ou como primeiro incremento (recomendado, §4).

---

*Assinado: **Architect C + Database C + Design Patterns C** · Coordenação Lume · 2026-12-12. Nenhum outro arquivo foi alterado; backlog apenas recomendado (§5), não editado.*

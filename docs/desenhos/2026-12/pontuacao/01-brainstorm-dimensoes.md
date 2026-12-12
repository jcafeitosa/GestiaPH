# GestiaPH — Pontuação de colaboradores: brainstorm de dimensões e inventário de integrantes

**Frente:** sistema de pontuação (inicia em 1000, ganha/perde) — etapa 01, dimensões.
**Assinatura:** FDE C + System Designer C (coordenação: Lume, centro do círculo).
**Data:** 2026-12-12.
**Base lida:** `gestiaph-time-papeis.md`, `gestiaph-checkpoints-relatorio.md`,
`gestiaph-manutencao-preventiva-relatorio.md`, `gestiaph-marketplace-fornecedores-relatorio.md`,
`gestiaph-dashboards-relatorio.md`, `../dashboards/papeis-permissoes-modelo.md`
(catálogo de 34 papéis, 7 contextos).

> **Tese (FDE C + System Designer C):** pontuação é do **vínculo/engagement**, não da
> pessoa no abstrato e nunca um ranking único de todo mundo. O mesmo humano pode ser
> residente num conjunto, consejero noutro e prestador classe R num terceiro; cada
> atuação tem avaliador, denominador e consequência próprios. Misturar morador,
> vigilante terceirizado, empresa fornecedora e suporte da plataforma numa escala só
> produz injustiça e risco jurídico. Por isso este brainstorm separa **quatro regimes**
> e só um deles é a pontuação 1000 do colaborador.

## Os quatro regimes (decisão de desenho desta etapa)

| Regime | Quem | O que é | Consequência permitida |
|---|---|---|---|
| **A — Pontuação do colaborador (1000)** | Pessoa com trabalho recorrente e tarefas atribuíveis no conjunto: vigilância, portería, aseo, manutenção, jardinería, piscina, todero, supervisor, equipe administrativa alocada | Score individual por engagement, ganha/perde por dimensão (D1–D12), com denominador de oportunidades | Reconhecimento, capacitação, plano de melhoria; disciplina só pelo empregador, com devido processo — nunca desconto/sanção automática |
| **B — Score de serviço/contrato** | Empresa fornecedora, administradora (como empresa), profissional classe C (autônomo ou empresa), contador/revisor contratado | Cumprimento de SLA/contrato por engagement: prazos, evidência, glosa com contraditório de 48h | Renovação, glosa contratual com teto, licitação futura — nunca punição direta ao empregado alheio |
| **C — Reputação de marketplace** | Profissional classe R (atende residente), prestador da vitrine | Avaliação do cliente contratante + cumprimento do serviço contratado, opt-in público | Visibilidade na vitrine, disputa; não é avaliação laboral |
| **D — Sem pontuação** | Moradores, consejo, visitantes, apoderados, trabalhador da unidade, equipe da plataforma, não-humanos, autoridades | Registro, transparência e accountability próprios de cada papel (ata, auditoria, SLA interno, telemetria) | Nenhuma gamificação; consequência é a do próprio instituto (assembleia, contrato, regulação) |

Regra de fronteira: **ninguém migra de regime por conveniência de tela.** Residente
insatisfeito não vira avaliador disciplinar do vigilante; administradora não pontua o
revisor fiscal que a audita; plataforma não pontua colaborador de tenant.

### Códigos de dimensão (usados em todo o documento)

| Código | Dimensão | Código | Dimensão |
|---|---|---|---|
| D1 | Pontualidade | D7 | Segurança / SG-SST |
| D2 | Frequência e ausência (justificada × injustificada) | D8 | Trato com pessoas |
| D3 | Rondas e check-points | D9 | Cuidado com ativos e insumos |
| D4 | Início, término e prazo de tarefas | D10 | Entrega de turno, comunicação e escalonamento |
| D5 | Qualidade do resultado (líder, residente, evidência, retrabalho) | D11 | Registro, documentação e evidência |
| D6 | Proatividade | D12 | Colaboração, cobertura e aprendizagem |

---

## 1. Inventário completo de integrantes da plataforma

Cruzamento com o catálogo de 34 papéis dos 7 contextos, **sem duplicar pessoa**:
onde o catálogo tem um papel-guarda-chuva (`staff`, `staff_operations`,
`vendor_member`), o inventário desdobra os tipos reais de integrante e marca o papel
compartilhado. Tipo operacional × vínculo são eixos distintos: um vigilante é um tipo;
ser terceirizado, direto da copropiedad ou da administradora é o vínculo dele — a
mesma linha de tipo vale para os três vínculos, com a consequência mudando (§4).

### 1.1 Contexto plataforma (L0) — regime D, nenhum entra na pontuação do tenant

| Integrante (papel) | Quem é | Vínculo | Pontua? Por quê | Quem avalia quem | Dimensões |
|---|---|---|---|---|---|
| Operador de plataforma (`platform_operator`) | Ops L0, onboarding, support session | Empregado/contratado GestiaPH | Não — avaliação interna da empresa, fora do produto; tenant não vê score de operador | GestiaPH avalia; tenant avalia o **serviço** (ticket), não a pessoa | SLA interno (regime D) |
| Soporte (`platform_support`) | SAC nível 3 | Idem | Não — idem; qualidade medida por ticket/CSAT agregado | Idem | SLA de ticket agregado |
| Finanzas plataforma (`platform_finance`) | Billing SaaS | Idem | Não — sem relação com operação do conjunto | Interno | — |
| Cumplimiento (`platform_compliance`) | Auditoria, habeas data | Idem | Não — quem audita não é pontuado pelo auditado | Interno + regulação | — |
| Equipo comercial (`platform_sales`) | CRM, leads | Idem | Não | Interno | — |
| Aprovador break-glass (`platform_breakglass_approver`, ○ proposto) | Segunda pessoa que aprova escrita emergencial em tenant | Capability sobre operator/compliance | Não — é controle, não desempenho | Compliance lê a trilha | — |

### 1.2 Administradora (empresa e equipe) — empresa regime B; pessoas alocadas regime A adaptado

| Integrante (papel) | Quem é | Vínculo | Pontua? Por quê | Quem avalia quem | Dimensões |
|---|---|---|---|---|---|
| **Administradora como empresa** (`management_company`) | Pessoa jurídica que gere N conjuntos | Contrato com a copropiedad | Score de serviço (B), não 1000: é o contrato que se avalia | Consejo/assembleia avaliam; residentes via PQRS agregada | SLA: rendição, prazos legais, cartera, PQRS, transparência |
| Director(a) (`director`, hoje preso à copropiedad) | Responsável pela carteira | Empregado/sócio da administradora | Não individual no tenant — entra no score da empresa (B) | Copropiedad avalia a empresa; administradora avalia a pessoa | B (agregado) |
| Gerente de cartera (`portfolio_manager`, ○) | Subconjunto de conjuntos atribuídos | Empregado da administradora | A adaptado **se alocado recorrente** a conjuntos nomeados; senão B agregado | Administradora (empregadora) com insumo do consejo; consejo não disciplina | D4, D5, D8, D10, D11 |
| Auxiliar administrativo (`management_assistant`, ○) | Operação multi-conjunto | Empregado da administradora | A adaptado quando alocado; tarefas atribuíveis | Administradora, insumo do administrador do conjunto | D1, D2, D4, D5, D8, D11 |
| Contador da administradora (`management_accountant`, ○) | Financeiro dos conjuntos atribuídos | Empregado da administradora | A adaptado/B: entregáveis com prazo legal | Administradora; revisor fiscal fiscaliza o produto, não pontua a pessoa | D4, D5, D11 (prazos DIAN/contábeis) |
| Agente SAC (`sac_agent`, ○) | Tickets níveis 1–2 | Empregado da administradora | A adaptado por ticket, sem exposição ao residente | Administradora; residente avalia o atendimento (insumo, não disciplina) | D4, D5, D8, D10 |
| Jurídico da administradora (`management_legal`, ○) | Jurídico dos conjuntos atribuídos | Empregado/contratado da administradora | B (entregável profissional), não 1000 operacional | Administradora; consejo avalia o serviço | B: prazo, qualidade técnica |
| **Administrador PH** (`admin_ph`) | Representante legal do conjunto; pode ser da administradora ou autogestão | Empregado da administradora, contratado direto da copropiedad, ou copropietario em autogestão | A adaptado **com escala própria** (não comparável a operacional): é o cargo de maior alavanca e maior risco de gaming | Consejo avalia (insumo: residentes agregado, revisor); se da administradora, ela é a empregadora | D4, D5, D6, D8, D9, D10, D11; D1–D3 só se houver jornada/ronda definida |

### 1.3 Condomínio — governo (regime D) e operação (regime A)

| Integrante (papel) | Quem é | Vínculo | Pontua? Por quê | Quem avalia quem | Dimensões |
|---|---|---|---|---|---|
| Presidente del consejo (`presidente_consejo`) | Governo eleito | Copropietario voluntário/eleito | **Não** — cargo eletivo; gamificar gera captura e retaliação. Accountability = ata, aprovação registrada, assembleia | Assembleia | Transparência (D-regime): presença em reunião e aprovações são registro, não ponto |
| Consejero (`consejero`) | Governo eleito | Idem | Não, idem | Assembleia | Idem |
| Tesorero (`tesorero_consejo`) | Fiscaliza dinheiro | Idem | Não — idem; segregação tesorero≠admin≠revisor é o controle | Assembleia/revisor | Idem |
| Secretario (`secretario_consejo`) | Atas | Idem | Não — prazo de ata é indicador de governo agregado, não score pessoal | Assembleia | Idem |
| Revisor fiscal (`revisor_fiscal`) | Fiscalização independente, só leitura | Contratado classe C (profissional/empresa) | B restrito: cumprimento de entregáveis do contrato. **Nunca pontuado pela administradora/admin que ele audita** (conflito) | Consejo/assembleia avaliam o serviço | B: prazo de ditames, presença, independência (binário, não escala) |
| Contador da copropiedad (`accountant`) | Escrita contábil | Direto, da administradora ou classe C externo | A adaptado se recorrente alocado; B se externo por contrato | Empregador/contratante; revisor fiscaliza produto | D4, D5, D11 |
| **Portería / conserjería** (`porteria`) | Controle de acesso, paquetería, citofonía, relevo | Terceirizado, direto ou administradora | **A — núcleo** | Líder/supervisor + administrador; residente só insumo de trato | D1, D2, D3◐, D4, D5, D7, D8, D9, D10, D11 |
| Supervisor de seguridad (`supervisor_seguridad`) | Coordena vigilância/portería, rondas, vídeo | Terceirizado (empresa) ou direto | **A** — e é avaliador dos outros: score dele inclui qualidade da avaliação que faz | Administrador + empresa empregadora | D1–D12, com peso em D3, D7, D10, D12 |
| **Vigilante** — ⚠️ **LACUNA: papel não existe** | Guarda de segurança (rondas, perímetro, reação) | Quase sempre terceirizado (empresa licenciada SuperVigilancia); raro direto | **A — núcleo**, mas hoje **irrepresentável**: não há papel `vigilancia` em `roles.ts` nem no catálogo workforce (check-points), e `supervisor_seguridad` nem persiste (P0-1 dashboards). Sem papel, sem score — criar papel é pré-requisito | Supervisor + administrador; empresa é empregadora | D1, D2, D3, D4, D5, D7, D8, D9, D10, D11 |
| **Aseo / servicios generales** (`staff_operations` ○, guarda-chuva) | Limpeza de áreas comuns, resíduos | Terceirizado ou direto | **A — núcleo** | Líder de aseo/supervisor + administrador; residente insumo amostral | D1, D2, D3, D4, D5, D6, D7, D8◐, D9, D11◐ |
| **Manutenção / técnico interno** (`staff_maintenance` ○) | Corretiva e preventiva, OT | Direto ou terceirizado | **A — núcleo** | Administrador/líder de manutenção; residente insumo quando entra na unidade | D1, D2, D3◐, D4, D5, D6, D7, D8◐, D9, D10, D11 |
| **Jardinería** (`staff_operations` ○) | Áreas verdes, poda, riego | Terceirizado, direto ou por visita programada | **A** se recorrente; B se empresa por visita | Administrador/líder; residente insumo amostral | D1, D2, D3, D4, D5, D7, D9 |
| **Piscina / salvavidas** (`staff_operations` ○) | Operação da piscina, parâmetros da água, segurança de banhistas | Direto ou terceirizado | **A — núcleo**, com dimensão legal dura (Ley 1209) | Administrador + inspeção; residente insumo de trato | D1, D2, D3, D4, D5, D7, D8, D9, D11 |
| Todero / multiuso (`staff_operations` ○) | Faz-tudo operacional | Direto ou terceirizado | **A** — risco: tarefa difusa vira denominador injusto; exige catálogo de tarefas | Administrador | D1, D2, D4, D5, D6, D7, D9, D10 |
| Personal genérico (`staff`) | Guarda-chuva atual | — | Não é pessoa: é o papel que os tipos acima desdobram. Score nunca no guarda-chuva | — | — |

### 1.4 Unidade / moradores (regime D — morador não é colaborador)

| Integrante (papel) | Quem é | Vínculo | Pontua? Por quê | Quem avalia quem | Dimensões |
|---|---|---|---|---|---|
| Copropietario residente (`copropietario`) | Dono que mora | Morador/proprietário | **Não** — relação de propriedade, não de trabalho. Mora e convivência têm institutos próprios (cartera M8, sanciones M25, score de morosidad M58 é outro sistema, com contestação própria) | — (assembleia, devido processo M25) | Nenhuma D |
| Copropietario não residente / arrendador | Dono que aluga | Proprietário ausente | Não, idem | — | Nenhuma |
| Residente / arrendatario (`residente`) | Mora sem ser dono | Morador | Não, idem. É **avaliador-insumo** de trato/qualidade percebida, nunca avaliador disciplinar | — | Nenhuma (avalia D5/D8 como insumo amostral) |
| Familiar / habitante (`household_member`, ○) | Mora sem titularidade | Morador | Não | — | Nenhuma |
| Autorizado da unidade (`unit_authorized`, ○) / visitante / repartidor | Acesso temporário | Visitante | Não — só registro de acesso (portería) | Portería registra | Nenhuma |
| Apoderado (delegação, não papel) | Age pelo copropietario (assembleia) | Mandato com prazo | Não — poder é binário e revogável, não desempenho | Mandante revoga | Nenhuma |
| Trabalhador da unidade (`unit_worker`, ○, M72) | Empregada doméstica, niñera fixa, cuidador | Empregado **do residente** | **Não na plataforma** — empregador é o residente; pontuar criaria subordinação aparente da copropiedad e exposição de dado laboral (M72: admin lê só nome/unidade/vigência). Residente avalia privadamente, fora do score | Residente empregador | Nenhuma na plataforma |
| Locatário comercial / concessionário | Loja, concessão de área comum | Contrato classe C na prática | B (contrato), mesmo se também residente | Administrador/consejo | B: cumprimento contratual |

### 1.5 Profissionais classe C — atendem o condomínio (regime B; pessoa recorrente pode ter A adaptado)

| Integrante (papel) | Quem é | Vínculo | Pontua? Por quê | Quem avalia quem | Dimensões |
|---|---|---|---|---|---|
| **Empresa fornecedora** (`vendor`) | Vigilância, aseo, ascensores, insumos etc. (64 categorias marketplace) | Empresa contratada | B — score de contrato/SLA, alimenta glosa com contraditório e licitação; não é 1000 de pessoa | Administrador/consejo; check-points e OT são evidência | B: cumprimento, prazo, evidência, PILA/licenças vigentes |
| Representante/gestor do fornecedor (`vendor_member`, ○) | Pessoa dentro da empresa | Empregado da fornecedora | Não individual no tenant — entra no B da empresa | Empresa; tenant avalia o serviço | B agregado |
| Supervisor externo (`service_supervisor`, ○) | Escala e supervisiona equipe contratada | Empregado da fornecedora | A adaptado visível à empresa e, agregado, ao tenant; é avaliador da equipe | Empresa empregadora + administrador (insumo) | D1, D3, D4, D5, D7, D10, D12 |
| **Empregados da fornecedora alocados** (vigilante, aseo, jardineiro, técnico…) | Quem executa no conjunto | Terceirizado | **A — núcleo** (linhas de tipo em §1.3), com consequência via empregadora (§4) | Supervisor da empresa + administrador (evidência/insumo); residente insumo amostral | Conforme tipo (§2) |
| Técnico externo (`external_technician`, ○) | OT pontual/programada (ascensor, bombas, RCI) | Empregado de fornecedora ou autônomo | B por ordem/engagement; A adaptado só se recorrente alocado | Administrador (aceite segregado da OT) | D4, D5, D7, D8◐, D11; certificação é gate, não ponto |
| Abogado del conjunto (`coproperty_legal`, ○) | Jurídico da copropiedad | Autônomo/empresa classe C | B — entregável profissional; resultado de litígio **não** pontua (depende de juiz/terceiro) | Consejo/administrador | B: prazo, comunicação, qualidade técnica |
| Contador externo/auditor (`accountant` via engagement) | Contabilidade contratada | Autônomo/empresa | B (ou A adaptado se alocado) | Consejo/administrador; revisor fiscaliza | D4, D5, D11 |
| Corredor de seguros / aseguradora (`insurance_broker`, ○) | Apólices e sinistros | Empresa/autônomo | B | Administrador/consejo | B: prazo de renovação, sinistro acompanhado |
| Certificador/inspector externo (ONAC, bomberos) | Inspeção legal de ascensor, RCI etc. | Autoridade/organismo acreditado | **Não** — é gate legal; resultado é certificado, não score | Regulação | Nenhuma |

### 1.6 Profissionais classe R — atendem o residente (regime C)

| Integrante (papel) | Quem é | Vínculo | Pontua? Por quê | Quem avalia quem | Dimensões |
|---|---|---|---|---|---|
| Abogado del residente (`resident_legal`, ○) | Defesa/negociação do cliente | Autônomo contratado pelo residente | C restrito: reputação só com consentimento; condomínio **nunca** vê nem pontua (fronteira F1) | Residente cliente | C: comunicação, prazo combinado |
| Contador del residente (`resident_accountant`, ○) | Cartera/documentos do cliente | Idem | C restrito, idem | Residente cliente | C |
| Corredor imobiliário (`real_estate_agent`, ○) | Venda/aluguel da unidade | Autônomo/empresa | C | Residente cliente | C: cumprimento, trato |
| Prestador da vitrine (`marketplace_provider`, M27) | Plomero, electricista, paseador etc. | Autônomo/empresa | C — reputação de marketplace é o produto | Residente contratante; plataforma modera disputa | C: prazo, qualidade, trato, retrabalho |
| Profissional domiciliar (`home_professional`, ○) | Saúde, cuidado, aulas | Autônomo | C, com cuidado redobrado (dado sensível de saúde/cuidado nunca vira dimensão) | Residente/família | C: pontualidade combinada, trato |

### 1.7 Não-humanos e externos sem login (regime D)

| Integrante | Quem é | Vínculo | Pontua? Por quê | Quem avalia | Dimensões |
|---|---|---|---|---|---|
| Agente IA (`agent`) | Age em nome de vínculo humano, escopo ⊆ mandante | Credencial própria | Não — mede-se qualidade do sistema (acerto, escalonamento) em telemetria interna, nunca como "colaborador" comparável a pessoa | Plataforma + mandante | Métricas de sistema |
| Dispositivo edge/IoT (`edge_device`) | Câmera, sensor, controlador | Equipamento do conjunto | Não — uptime é saúde de ativo (M23/M68), não desempenho de pessoa; falha de sensor não desconta de quem rondava | Administrador/plataforma | Saúde de ativo |
| Integração externa (`integration`) | DIAN, Wompi, Bre-B, ERP | Serviço externo | Não | Plataforma | SLA técnico |
| Autoridades (SuperVigilancia, DIAN, alcaldía, polícia) | Regulador/fiscal | Estado | Não — são fonte de norma e gate | — | Nenhuma |

**Lacunas de representação nomeadas (pré-requisito do score):**
1. **Vigilante sem papel** (acima) — o tipo mais pontuável é o menos representado.
2. **`supervisor_seguridad` não persiste** (P0-1): existe no catálogo, fora do check SQL.
3. **`staff_operations` mistura aseo, jardinería, piscina e todero** num sub-papel só —
   denominadores e dimensões diferem; score exige cargo M52 distinto por tipo.
4. **Fronteira portería × vigilante** (conserje × guarda licenciado) segue pendente de
   validação (marketplace): pontuar ronda de quem não é vigilante licenciado, ou
   exigir reação de segurança de conserje, é injusto e possivelmente ilegal.
5. `service_supervisor`, `vendor_member`, `management_membership` são propostos (○),
   não existem: hoje terceirizado e equipe da administradora não têm vínculo
   representável para pendurar score.
6. Staff sem email (PIN/dispositivo) ausente: identidade individual é pré-condição —
   login compartilhado de portería torna qualquer ponto atribuível à pessoa errada.

---

## 2. Matriz tipo operacional × dimensão (regime A)

● núcleo · ◐ adaptado/amostral · ○ não se aplica ou é exceção justificada

| Dimensão | Vigilância | Portería | Aseo | Manutenção | Jardinería | Piscina | Administração |
|---|---|---|---|---|---|---|---|
| D1 Pontualidade | ● | ● | ● | ● | ● | ● | ◐ (jornada/reunião) |
| D2 Frequência/ausência | ● | ● | ● | ● | ● | ● | ● |
| D3 Rondas/check-points | ● | ◐ (pontos de portería) | ● | ◐ (inspeção de ativo) | ● | ● (casa de máquinas/área) | ○ (supervisão amostral ≠ ronda) |
| D4 Início/término/prazo | ● (reação/ocorrência) | ● | ● | ● | ● | ● | ● (prazos legais/financeiros) |
| D5 Qualidade | ● | ● | ● | ● | ● | ● | ● |
| D6 Proatividade | ◐ (reportar risco) | ● | ● | ● | ◐ | ● | ● |
| D7 Segurança/SG-SST | ● | ● | ● | ● | ● | ● | ◐ (gestão do SG-SST) |
| D8 Trato | ● | ● | ◐ | ◐ | ◐ | ● | ● |
| D9 Ativos/insumos | ● (rádio, lanterna, arma se houver) | ● (chaves, paquetería) | ● (químicos, equipamentos) | ● (ferramentas, peças) | ● (máquinas, insumos) | ● (químicos, equipamentos) | ◐ (orçamento/patrimônio como gestão) |
| D10 Entrega de turno/comunicação | ● (minuta/relevo) | ● (relevo) | ◐ | ● (OT aberta) | ○/◐ | ● (parâmetros) | ● |
| D11 Registro/evidência | ● (minuta) | ● | ◐ (foto amostral) | ● (OT/foto) | ◐ | ● (medição da água) | ● |
| D12 Colaboração/cobertura | ● | ● | ● | ● | ◐ | ◐ | ● |

Leitura FDE: vigilância e portería são os tipos de **presença** (D1–D3, D10 mandam);
aseo/jardinería/piscina são de **resultado visível** (D5 com evidência); manutenção é
de **ordem e retrabalho** (D4/D5); administração é de **prazo e documento** (D4/D11) e
não deve herdar dimensão de presença só porque a tela é a mesma.

---

## 3. Dimensões em detalhe

Para cada dimensão: o que conta, fonte de evidência no sistema, quem avalia,
frequência, risco de injustiça e mitigação. Princípio transversal: **toda dimensão
tem denominador de oportunidades** (turnos escalados, pontos atribuídos, tarefas
recebidas) — ponto sem denominador premia quem recebeu mais tarefa fácil e pune
turno da noite, fim de semana e conjunto grande.

### D1 — Pontualidade
- **Conta:** chegada ao posto/turno dentro da tolerância; relevo no horário (quem
  sai só sai com substituto em posto de presença). Atraso com aviso prévio e cobertura
  ≠ atraso silencioso.
- **Evidência:** M39 controle de assistência + escala M52; primeira leitura de
  check-point do turno (M21) como corroboração, não como relógio único; registro de
  relevo na minuta.
- **Avalia:** sistema registra o fato; líder/supervisor valida justificativa;
  administrador só vê agregado e exceção.
- **Frequência:** por turno; fechamento mensal.
- **Risco de injustiça:** transporte público, distância, turno que começa antes do
  primeiro ônibus, relógio do celular offline, fila no registro. **Mitigação:**
  tolerância por posto, justificativa em 48h (padrão check-points), atraso causado
  pela escala (dobra anterior) não conta contra, nunca biometria como condição.

### D2 — Frequência e ausência
- **Conta:** ausência **injustificada** e falta de cobertura avisada; ausência
  justificada (incapacidade, licença, luto, calamidade, férias, folga) **não perde
  ponto** — no máximo sai do denominador. Presenteísmo doente não ganha ponto.
- **Evidência:** escala M52 × assistência M39; justificativa/documento anexado;
  registro de quem cobriu (D12 de quem cobriu).
- **Avalia:** empregador (empresa/copropiedad/administradora) valida justificativa;
  sistema só classifica pendente/justificada/injustificada.
- **Frequência:** por evento; fechamento mensal.
- **Risco:** punir doença/maternidade é ilegal e destrói confiança; documento médico
  é dado sensível (Ley 1581) — sistema guarda **categoria** da justificativa, não
  diagnóstico. **Mitigação:** ausência justificada neutra por desenho, não por
  exceção manual; padrão repetido vira conversa de gestão fora do score.

### D3 — Rondas e check-points
- **Conta:** pontos críticos visitados na janela, sequência plausível, checklist
  curto respondido, ocorrência registrada quando há achado. Ponto fora de janela com
  ocorrência em andamento ≠ ponto perdido.
- **Evidência:** motor de check-points M21 (95 tipos de ponto por equipe; conjunto
  essencial ≈46 pontos, completo ≈173 placas); leitura offline sincronizada com
  estado válida/duplicada/fora de janela/suspeita; QR do ativo compartilhado com
  manutenção preventiva.
- **Avalia:** sistema mede cobertura; supervisor audita amostra e suspeita;
  administrador vê cumprimento por equipe/turno, não trilha individual contínua.
- **Frequência:** por ronda/turno; tendência semanal.
- **Risco:** virar vigilância do trabalhador (trilha contínua, geolocalização fora de
  perímetro), placa danificada, celular sem bateria, ronda impossível por ocorrência
  simultânea. **Mitigação:** anti-fraude proporcional já desenhado (assinatura do QR,
  tempo mínimo entre pontos, foto condicional/amostral, sem biometria, sem trilha
  contínua); ponto não visitado é indício com justificativa em 48h, nunca sanção
  automática; denominador = pontos atribuídos àquele turno, não o catálogo inteiro.

### D4 — Início, término e prazo de tarefas
- **Conta:** começar no prazo, concluir no prazo, ou **reprogramar com motivo antes
  de vencer** (aplazado com motivo + nova data, padrão manutenção preventiva).
  Emergência que desloca tarefa programada não é atraso.
- **Evidência:** `work_task`/OT M11 com eventos; plano preventivo e cronograma;
  PQRS M5 para administração; prazos legais M44; ticket SAC M33.
- **Avalia:** sistema mede prazo; líder/administrador valida motivo de atraso;
  residente confirma conclusão quando é na unidade (aceite, não nota).
- **Frequência:** por tarefa; fechamento mensal por tipo de tarefa.
- **Risco:** prazo irreal definido por quem não executa; dependência de insumo/peça/
  terceiro; tarefa maior que o turno. **Mitigação:** prazo por catálogo de tarefa com
  dificuldade; relógio pausa em espera externa registrada; atraso de fornecedor vai
  para o score B da empresa, não para a pessoa que esperava a peça.

### D5 — Qualidade do resultado
Quatro fontes, nenhuma sozinha decide:
- **Líder/supervisor:** inspeção amostral com checklist por tipo (área limpa, ronda
  bem feita, OT bem executada, piscina dentro do parâmetro).
- **Residente:** qualidade percebida e trato, **amostral e agregada** — nunca nota
  individual pública, nunca com nome do avaliador exposto ao avaliado.
- **Foto/evidência:** antes/depois em OT e tarefa de área; medição (cloro/pH da
  piscina, leitura de medidor) vale mais que foto bonita.
- **Retrabalho/reincidência:** mesma falha reaberta em janela definida (ex.: OT
  corretiva do mesmo ativo, área refeita, pacote extraviado) conta contra a qualidade
  original — e a favor de quem corrige.
- **Evidência:** inspeção registrada, foto da OT M11, PQRS M5 classificada e
  validada, reabertura vinculada à tarefa original, parâmetro de piscina registrado.
- **Avalia:** líder (principal), residente (insumo), sistema (retrabalho/medição).
- **Frequência:** amostral contínua; fechamento mensal; retrabalho em janela móvel.
- **Risco:** residente avaliando por simpatia/preconceito ou retaliando regra cumprida
  (vigilante que barrou visita sem autorização fez o certo); foto encenada; líder
  com viés. **Mitigação:** PQRS bruta não pontua — só PQRS validada; cumprir regra
  nunca perde ponto de trato; amostra mínima antes de a dimensão mover o score;
  inspeção cruzada periódica entre líderes.

### D6 — Proatividade
- **Conta:** reportar risco/achado antes de virar incidente (vazamento, lâmpada,
  portão), sugerir melhoria que é adotada, antecipar tarefa sazonal. **Não** conta:
  volume de reporte vazio, hora extra, estar sempre disponível no WhatsApp pessoal.
- **Evidência:** ocorrência aberta a partir de check-point/OT com origem no
  colaborador; sugestão registrada e destino dela (adotada/não).
- **Avalia:** líder/administrador valida o achado (era real e relevante?).
- **Frequência:** por evento validado; revisão mensal (dimensão de teto baixo —
  é bônus, não obrigação disfarçada).
- **Risco:** premiar quem tem posto com mais achado possível (portería × jardinería)
  e incentivar reporte fabricado. **Mitigação:** só achado validado conta, com teto
  por período; ausência de proatividade nunca desconta — só não soma.

### D7 — Segurança e SG-SST
- **Conta:** uso de EPP, procedimento seguro (trabalho em altura, químico, elétrico,
  piscina), reporte de condição insegura, participação em inspeção/brigada quando
  escalado. Recusar tarefa insegura ou ilegal **ganha proteção, nunca perde ponto**.
- **Evidência:** check-points SST (12 tipos), inspeções M76 SG-SST, OT com
  pré-condição de risco, registro de EPP entregue × usado em inspeção amostral,
  certificação vigente M44 (gate).
- **Avalia:** líder/SG-SST; sistema só registra fato e vencimento.
- **Frequência:** por inspeção/evento; fechamento mensal.
- **Risco:** punir quem reporta acidente/quase-acidente (some o reporte, fica o
  risco); EPP não fornecido pelo empregador virar falta do trabalhador.
  **Mitigação:** reporte de boa-fé é neutro/positivo por desenho; falta de EPP
  pontua contra o empregador (B), não contra a pessoa; acidente não é dimensão —
  conduta insegura comprovada, com devido processo, é.

### D8 — Trato com pessoas
- **Conta:** cordialidade, clareza, firmeza sem grosseria ao aplicar regra,
  atendimento a residente/visitante/colega. Para administração: resposta a PQRS com
  conteúdo, não só velocidade.
- **Evidência:** avaliação amostral de residente/visitante, PQRS validada de trato,
  observação do líder, elogio registrado (elogio também é evidência).
- **Avalia:** residente (insumo agregado), líder (principal). Consejo não avalia
  trato individual de terceirizado.
- **Frequência:** amostral contínua; fechamento mensal com amostra mínima.
- **Risco:** o maior viés de todos — preconceito, retaliação por regra cumprida,
  diferença cultural/de sotaque, residente agressivo. **Mitigação:** amostra mínima,
  agregação, validação de PQRS, regra cumprida protegida (D5), dimensão com peso
  limitado e nunca decisiva sozinha.

### D9 — Cuidado com ativos e insumos
- **Conta:** ferramenta/equipamento devolvido e conservado, insumo usado na dose
  (químico de piscina/aseo), chave e paquetería sob controle, desperdício evitado,
  dano reportado na hora (reportar dano não é confessar culpa).
- **Evidência:** M23 patrimônio/ativo com QR, empréstimo/devolução, estoque e
  consumo por tarefa/área (marketplace/M24), divergência de recebimento, registro
  de paquetería M4.
- **Avalia:** líder/administrador; sistema sinaliza consumo fora do padrão.
- **Frequência:** por empréstimo/tarefa; inventário mensal.
- **Risco:** insumo de má qualidade ou dose errada no catálogo virar culpa de quem
  aplicou; desgaste natural cobrado como dano; furto de terceiro atribuído ao posto.
  **Mitigação:** consumo comparado à dose do catálogo e a pares do mesmo posto;
  divergência é indício para apurar, não desconto; responsabilidade por ativo só
  com entrega formal registrada.

### D10 — Entrega de turno, comunicação e escalonamento
- **Conta:** minuta/relevo completo (ocorrência aberta, chave, pacote pendente,
  parâmetro da piscina, OT em andamento), escalonar cedo o que não resolve sozinho,
  avisar atraso/ausência com antecedência.
- **Evidência:** minuta digital, registro de relevo, ocorrência transferida e aceita
  pelo próximo turno, alerta M74 respondido.
- **Avalia:** quem recebe o turno (confirma completude), líder audita amostra.
- **Frequência:** por turno.
- **Risco:** minuta longa premiada sobre minuta útil; problema herdado cobrado de
  quem recebeu. **Mitigação:** checklist curto de relevo por posto; defeito
  registrado na entrega protege quem entrega e quem recebe — pune só a omissão.

### D11 — Registro, documentação e evidência
- **Conta:** registro no prazo e verdadeiro (minuta, OT, medição, ata, documento),
  foto quando exigida, dado completo para o próximo decidir. Para administração é
  dimensão central (rendição, atas, prazos DIAN).
- **Evidência:** completude e pontualidade do registro no próprio sistema; audit
  hash-chain; documento anexado M16; certificado M44 (gate, não ponto).
- **Avalia:** sistema (completude/prazo), líder/administrador (veracidade amostral).
- **Frequência:** por registro; fechamento mensal.
- **Risco:** burocracia premiada, registro duplicado papel+digital no piloto,
  dificuldade digital punida em vez de treinada. **Mitigação:** registro nasce do
  fluxo (<30s/ponto nos check-points, ≈55s na OT), não é formulário extra;
  semana de aprendizagem sem desconto (padrão implantação check-points);
  falsificação comprovada é falta grave fora do score, com devido processo —
  não é "perder uns pontos".

### D12 — Colaboração, cobertura e aprendizagem
- **Conta:** cobrir colega ausente quando escalado/aceito, ajudar em emergência fora
  do posto, concluir capacitação obrigatória, ensinar novato. Cobertura **recusada
  fora da jornada** não perde ponto — descanso é direito, não falta de espírito.
- **Evidência:** escala M52 (cobertura registrada), capacitação M76/M44, registro do
  líder.
- **Avalia:** líder/supervisor; colega coberto pode confirmar.
- **Frequência:** por evento; revisão trimestral (tendência, não microgestão).
- **Risco:** premiar disponibilidade infinita e punir quem tem cuidado familiar/
  segundo vínculo; capacitação fora do horário sem pagamento. **Mitigação:** só
  conta cobertura dentro de jornada/acordo e capacitação em horário pago;
  dimensão de bônus com teto, como D6.

---

## 4. Vínculo muda a consequência, não a dimensão

As dimensões D1–D12 descrevem o trabalho; **quem pode fazer o quê com o score**
depende do vínculo. Errar isso cria subordinação aparente, glosa indevida ou
responsabilidade trabalhista para quem não é empregador.

| | Terceirizado (empresa de vigilância/aseo/serviço) | Direto da copropiedad | Da administradora (alocado) | Autônomo classe C / empresa |
|---|---|---|---|---|
| Empregador/contratante | Empresa fornecedora | Copropiedad (admin é preposto) | Administradora | Copropiedad/administradora por contrato |
| Score individual visível para | Pessoa, supervisor/empresa, administrador (evidência do serviço) | Pessoa, administrador, consejo agregado | Pessoa, administradora, consejo agregado do serviço | Não há 1000; score B do engagement |
| Quem disciplina | Só a empresa | Copropiedad, devido processo e reglamento interno | Só a administradora | Ninguém: é contrato (multa/glosa com teto) |
| Uso pelo conjunto | Evidência para SLA/glosa **da empresa**, com contraditório 48h e teto contratual; pedir troca de pessoa é pedido à empresa, não sanção | Gestão direta: reconhecimento, capacitação, plano de melhoria | Avaliar o **serviço** da administradora; não dar ordem direta ao empregado dela | Renovação/licitação |
| Rotação entre conjuntos | Score por engagement (conjunto+empresa); histórico acompanha a pessoa só com consentimento e contexto (denominador muda) | Score do vínculo; desligamento encerra, não exporta ranking | Idem, por conjunto alocado | Reputação B por contrato |
| Risco específico | Glosa automática sobre ponto individual; tarifa mínima de vigilância furada via "desconto por desempenho" — proibido | Desconto salarial automático por ponto — proibido; score não substitui processo disciplinar | Subordinação direta aparente cria vínculo com a copropiedad | Pontuar resultado que depende de terceiro (juiz, autoridade) |

Regras comuns aos três vínculos do regime A: score nunca desconta salário, nunca
gera sanção automática, toda perda relevante tem justificativa em 48h e revisão
humana, a pessoa vê o próprio score e a evidência, e dado de score é dado pessoal
(Ley 1581): finalidade declarada, acesso por papel, retenção definida, nada de
ranking público no conjunto nem exposição a residente.

**Comparação justa:** score compara a pessoa **com o esperado do posto/turno/tipo**,
não vigilante da noite contra aseo do dia nem conjunto de 80 unidades contra um de
500. Ranking entre tipos diferentes é proibido por desenho; dentro do mesmo tipo,
só com denominador comparável e amostra mínima.

---

## 5. Quem avalia quem (resumo e conflitos)

| Avaliador | Avalia | Como | Nunca |
|---|---|---|---|
| Sistema (fato) | D1, D2, D3, D4, D11 e retrabalho D5 | Registro com denominador | Julgar justificativa ou trato |
| Líder/supervisor direto | D5, D6, D7, D9, D12 + valida justificativas | Inspeção amostral, validação | Ser único avaliador sem auditoria cruzada |
| Administrador PH | Equipe do conjunto e serviço terceirizado (evidência) | Agregado, exceção, aceite de OT | Disciplinar empregado de empresa/administradora |
| Empresa empregadora | Seu empregado terceirizado | Score completo do seu vínculo | Ver score de outro vínculo da pessoa sem consentimento |
| Administradora | Sua equipe alocada; serviço de fornecedor | Score da sua equipe; B do fornecedor | Pontuar revisor fiscal |
| Consejo | Administradora (B), administrador (serviço), fornecedor (B) | Relatório agregado de cumprimento | Nota individual de terceirizado/operacional |
| Residente | Trato e qualidade percebida (D5/D8), prestador classe R contratado | Amostral, agregado, sem exposição | Disciplina, ranking, avaliação de quem não o atendeu |
| Par de turno | D10 (recebeu o relevo completo?) | Confirmação curta | Nota geral do colega |
| A própria pessoa | Autoavaliação e justificativa | Contexto anexado à evidência | Mover o próprio score |
| Plataforma | Qualidade do sistema, SLA próprio | Telemetria agregada | Pontuar colaborador de tenant |

---

## 6. O que NÃO pontua (com motivo)

1. **Ausência justificada** (incapacidade, licença maternidade/paternidade, luto,
   calamidade, férias, folga, citación legal) — direito; pontuar é ilegal e punitivo.
2. **Doença, diagnóstico, deficiência, idade, gênero, raça/etnia, religião, origem,
   orientação, filiação sindical ou política** — atributo protegido/sensível
   (Ley 1581); sistema nem coleta para score.
3. **Reclamar direito, denunciar risco de boa-fé, recusar tarefa insegura/ilegal,
   cumprir a regra contra vontade de residente** — proteger isso é o que faz o
   sistema de segurança funcionar.
4. **Pausas legais, descanso, amamentação, capacitação em horário pago, tempo de
   colocar EPP** — jornada legal não é improdutividade.
5. **Falta de insumo, peça, ferramenta, EPP ou pessoal de cobertura** — falha de
   gestão/empregador; pontua no B de quem devia prover, não na pessoa.
6. **Equipamento/ativo quebrado, sensor/câmera offline, placa QR danificada, falha
   do app/sem rede** — evidência ausente por falha do sistema não é falta da pessoa;
   leitura offline sincroniza sem rejeitar (check-points).
7. **Clima e força maior** (chuva que impede poda/piscina, emergência no conjunto que
   desloca a ronda) — fora de controle; reprogramação com motivo é o comportamento
   certo (D4).
8. **Volume bruto** (nº de tarefas, nº de rondas, horas extras, mensagens
   respondidas) — sem denominador/dificuldade premia tarefa fácil e presenteísmo.
9. **Velocidade sozinha** — ronda rápida demais e limpeza rápida demais são
   anti-qualidade; tempo mínimo entre pontos já é anti-fraude, não meta.
10. **PQRS bruta ou nota de residente isolada** — sem validação e amostra mínima é
    retaliação/preconceito com interface bonita.
11. **Resultado de terceiro** (decisão judicial, certificado da autoridade, mora de
    residente, venda do imóvel) — não está na mão do avaliado.
12. **Erro de outro turno/outra equipe** — responsabilidade é de quem tinha o posto
    e a informação; relevo registrado protege (D10).
13. **Popularidade, gorjeta, venda de produto/marketplace, uso de WhatsApp pessoal,
    disponibilidade fora da jornada** — não é desempenho do cargo e cria incentivo
    perverso.
14. **Localização fora do turno, trilha contínua, biometria, conteúdo de conversa**
    — vigilância desproporcional; anti-fraude proporcional já desenhado.
15. **Certificação/licença como ponto** (vigilante licenciado, salvavidas, tarjeta
    profesional) — é gate binário de elegibilidade; vencida suspende alocação com
    devido processo, não "perde pontos".
16. **Salário, tarifa do contrato, tamanho do conjunto** — contexto, não mérito;
    entra como denominador, nunca como dimensão.
17. **Score de morador, consejo, visitante, trabalhador da unidade, plataforma**
    (§1) — regime errado; cada um tem accountability própria.
18. **Falta grave comprovada** (furto, falsificação, agressão) — não é perda de
    pontos: é processo disciplinar/penal com devido processo, fora da gamificação.
    Score não pode virar pena menor que substitui apuração, nem acusação sem apuração.

---

## 7. Dependências para o score existir (estado real)

- Check-points: **0% no código** (só `work_task` manual); desenho pronto (95 tipos).
- Manutenção preventiva: ≈10% no código; OT com evidência é a fonte de D4/D5/D11.
- M74 notificações é gargalo (alerta de ponto não visitado, justificativa, relevo).
- Papel `vigilancia` inexistente; `supervisor_seguridad` não persistível (P0);
  `staff_operations` guarda-chuva; `service_supervisor`/`vendor_member`/
  `management_membership` propostos. **Sem vínculo representável, não há score.**
- Identidade individual de staff sem email (PIN/dispositivo) é pré-condição.
- Semana de aprendizagem sem desconto e piloto papel+digital (check-points) valem
  também para o score: primeiro medir e mostrar, depois mover ponto.

## Números crus

```
Regimes de avaliação          4 (A colaborador 1000 · B serviço/contrato · C reputação · D sem pontuação)
Dimensões regime A            12 (D1–D12; D6/D12 só somam, com teto)
Tipos operacionais regime A   7 (vigilância, portería, aseo, manutenção, jardinería, piscina, administração)
                              + supervisor, todero, equipe administradora alocada (adaptados)
Matriz tipo × dimensão        84 células (7×12)
Vínculos regime A             3 (terceirizado · direto copropiedad · administradora) + autônomo classe C = B
Integrantes inventariados     7 contextos do catálogo de 34 papéis, desdobrados sem duplicar pessoa
                              (plataforma 6 · administradora 8 · governo/operação 15 · unidade 9
                               · classe C 9 · classe R 5 · não-humanos/externos 4 = 56 linhas)
Lacunas de papel nomeadas     6 (vigilante sem papel é a nº 1)
Avaliadores                   10 (sistema, líder, administrador, empregadora, administradora,
                              consejo, residente-insumo, par de turno, autoavaliação, plataforma)
O que NÃO pontua              18 itens com motivo
Fontes de evidência citadas   M3/M4 portería-paquetería · M5 PQRS · M11 OT · M21 check-points
                              · M23 ativos · M24/M43 fornecedor · M39 assistência · M44 obrigações
                              · M52 equipe/escala · M74 alertas · M76 SG-SST · audit
Hoje no código                check-points 0% · preventiva ≈10% · papel vigilancia 0
```

— FDE C + System Designer C, sob a Lume (centro do círculo).

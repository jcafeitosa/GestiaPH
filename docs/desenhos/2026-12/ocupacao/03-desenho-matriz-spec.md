# GestiaPH — Ocupação e vínculos · 03 Desenho, matriz do ecossistema e spec executável

**Time:** System Designer / Architect / Database / Design Patterns / Security / FDE (C assinando) · **Coordenação:** Lume (centro) · **Data:** 2026-12-12
**Pedido (Julio, 2026-12-12):** analisar como o sistema identifica inquilinos, proprietários e inquilinos temporários (Airbnb e outros, **se autorizado**), prevendo todas as situações.
**Princípios permanentes aplicados:** matriz de todas as partes do ecossistema; tudo não coberto passa do brainstorm à documentação pronta para desenvolvimento; SaaS multi-tenant CO, PostgreSQL + Drizzle com RLS, **regra C: toda policy nova nasce `TO gestiaph_app`**; 7 contextos de dashboard; cobrança cuota fija/variable pelo coeficiente; M74 notificações WhatsApp via Baileys com opt-in; check-points QR/NFC só pelo app; agente só fecha reversível verificável, **sanção nunca automática**.

**Base consultada em ``:** `../dashboards/papeis-permissoes-modelo.md`, `../blueprint/01-visao-papeis-modulos.md` (+ backlog/ondas), `../cobranca/02-desenho-modelos.md`, `../checkpoints/02-desenho-integracoes-spec.md`, `../autonomia/{02,03}`, `../pontuacao/`, `../contestacao/`, `../faltas/`, `gestiaph-fila-migrations-viva.md` e o código em `GestiaPH/apps/api/src/db/schema.ts` + `packages/contracts/src/`.
**Anexos 01/02 de ``:** incorporados — `01-estado-atual-evidencia.md` (0 rotas/telas de vínculo hoje; 26 situações: 0 suportadas, 8 parciais, 5 só spec, 13 ausentes) e `02-catalogo-situacoes-legal-co.md` (40 situações S01–S40 + base legal CO). O mapeamento S01–S40 → ramo/subdivisão está no Apêndice A; os pontos legais do 02 que mudam o desenho estão marcados **[02]** ao longo do texto.
**Correção de estrutura (Julio, 2026-12-12 14:35 -05):** todo o desenho está organizado em **dois ramos — Proprietários e Inquilinos** — com subdivisões dentro de cada ramo (§2.0–§2.2). A categoria existe no **modelo de dados** (`branch` + `subdivision`, §4.3) e nas **telas** (navegação/filtros por ramo, §4.6), não só neste documento. O que não cabe nos dois ramos está nomeado e justificado em §2.0.3.

---

## 0. Números crus e tese

### 0.1 Barra de progresso da frente

```
Desenho/spec desta entrega   ████████████████████  4/4  (brainstorm · desenho · matriz · spec)
Código de ocupação hoje      ██░░░░░░░░░░░░░░░░░░  ~10% (person + unit_membership 2 papéis + visitor_log)
Módulo proposto              M79 Ocupación y vínculos (próximo ID livre do blueprint; M41 lacuna permanente)
```

### 0.2 Números crus

| Item | Número |
|---|---|
| Ideias no brainstorm (§1) | 24 = 14 entra · 6 expansão · 4 recusado |
| Eixos separados do vínculo (§2.1) | 5 (titularidade · ocupação · acesso físico · responsabilidade financeira · representação) |
| Ramos do vínculo (§2.0) | 2 (Proprietários · Inquilinos) + 1 residual justificado (fora de ramo) |
| Subdivisões (§2.2) | 24 = 9 proprietários · 10 inquilinos · 5 fora de ramo |
| Situações do anexo 02 mapeadas (Apêndice A) | 40 (S01–S40) |
| Estados do vínculo (§2.3) | 11 |
| Partes na matriz do ecossistema (§3) | 16 |
| Tabelas novas / estendidas (§4.3) | 10 novas · 5 estendidas |
| Contratos Zod nomeados (§4.4) | 18 |
| Rotas (§4.5) | 25 |
| Telas por contexto (§4.6) | 26 nos 7 contextos |
| Cenários de seed es-CO (§4.7) | 18 |
| Testes nomeados (§4.8) | 46 |
| Épicos (§4.9) | 6 · 15,5 sem-equipe no total · corte vendável 6 sem-equipe |
| Fatias de migration (§4.10) | 5, sem slot prometido |
| Perguntas do gate jurídico CO (§4.11) | 10 |

### 0.3 Pressupostos e evidência incorporada (anexos 01/02)

1. **Estado atual do código** (lido em `schema.ts`): `person` é por copropiedad (`coproperty_id`, documento único por tenant, `user_id` opcional); `unit_membership` só aceita `role IN ('copropietario','residente')`, com `valid_from/valid_to` e um copropietario ativo por unidade (RN-4); `visitor_log` existe sem vínculo com unidade/pessoa estruturada; `memberships.roles` tem 13 valores e **não** distingue arrendatario, huésped, familiar nem trabajador de unidade. Ou seja: hoje o sistema **não identifica** inquilino vs. proprietário residente vs. temporário — só sabe "dono" e "mora".
2. **Head de migrations observado no repo: `0108_fix_rls_policies_to_app_role.sql`** — a fila viva documentada (`gestiaph-fila-migrations-viva.md`, snapshot 2026-12-11) está defasada em relação ao repo. Esta spec **não promete slot**; entra na fila viva no turno dela (§4.10).
3. **Próximo ID de módulo livre = M79** (blueprint 01: catálogo 77 módulos M1–M78 sem M41). Se outro time reivindicar M79 antes, renumerar o rótulo — o desenho não depende do número.
4. **Locação curta não é presumida lícita nem ilícita**: depende do regulamento de PH (destinação), do RNT e da norma turística vigente. O sistema modela **autorização como dado versionado** (§2.7), nunca como constante de código.
5. Pessoa jurídica pode ser proprietária/arrendatária (empresa, fundo, fiduciária); pessoa natural pode não ter email nem smartphone (huésped, familiar idoso, empregado doméstico) — identidade não exige conta.
6. Fuso canônico `America/Bogota`; vigências de ocupação são **datas locais** (check-in/out têm hora), cobrança é por **mês de liquidação** da unidade.

### 0.4 Tese em uma página

1. **O erro a corrigir é de modelagem, não de tela.** `unit_membership.role` mistura cinco perguntas distintas: quem é dono (coeficiente, voto, dívida), quem mora, quem pode entrar pela portería, quem paga a cuota e quem representa quem. Um Airbnb autorizado, um arrendatario com contrato de 12 meses, uma filha que mora com a mãe proprietária e um apoderado para a assembleia são hoje o mesmo `residente` — ou invisíveis. A entidade central nova é o **vínculo de ocupação** (`occupancy_bond`): tipo + unidade + pessoa/empresa + vigência + evidência + estado + origem/autorização + responsáveis financeiros, com os 5 eixos separados (§2.1).
1b. **Dois ramos, sempre (correção Julio 14:35).** Toda pessoa/empresa ligada a uma unidade está no ramo **Proprietários** (titularidade/direito real sobre a unidade), no ramo **Inquilinos** (ocupa por título derivado de outrem — oneroso, gratuito, longo ou temporário) ou, excepcionalmente e com justificativa registrada, **fora de ramo** (visitante, trabajador de unidade, apoderado, ocupante de fato, depositário judicial). Ramo não é etiqueta de relatório: é coluna com invariantes (§4.3) e é a navegação principal das telas (§4.6).
2. **A unidade é a devedora; a pessoa é a pagadora designada.** A cuota (fija ou variable) continua nascendo do coeficiente da unidade (Ley 675, desenho de cobrança) — troca de ocupante no meio do mês **nunca** reparte coeficiente nem cria duas cuotas; reparte, no máximo, a **responsabilidade interna de pagamento** por dias, com o proprietário respondendo solidariamente perante a copropiedad (§2.5). Quem o sistema cobra primeiro é configurável; quem responde em última instância, não é escolha de produto.
3. **Huésped temporário não ganha conta, ganha credencial efêmera.** QR assinado com expiração ou PIN de 6 dígitos, emitidos pelo anfitrião autorizado, verificáveis **offline** na portería pelo app (mesma regra dos check-points: leitura só pelo app da plataforma), sem email, sem senha, sem acesso a nenhum dashboard (§2.6). Check-in/out é evento de portería, não cadastro de usuário.
4. **Teto e taxa só existem se o regulamento/assembleia os criou.** Capacidade, noites/mês e taxa de uso são **política versionada da copropiedad com referência à ata/regulamento**; sem essa referência, o sistema registra e reporta, mas não bloqueia nem cobra — inventar taxa em código é criar sanção sem devido processo (§2.7).
5. **Detecção de locação curta não autorizada é sinalização explicável, nunca vigilância.** Sinais agregados e contestáveis (frequência de huéspedes declarados, PQRS de vizinhos, anúncio público apontado por humano) geram um **caso** para humano decidir; reconhecimento facial, rastreio dentro da unidade e scraping de plataformas estão recusados (§1, §2.8). Agente sinaliza; consejo/administrador decide; sanção só pelo processo M25 com contestação (§2.10).
6. **Minimização Ley 1581 por desenho:** portería vê nome + unidade + vigência + últimos dígitos do documento, nunca o documento inteiro, nunca cartera, nunca o contrato. Documento de huésped expira e é anonimizado por retenção programada; menor de idade só existe como contagem + responsável, sem documento próprio salvo exigência legal confirmada no gate (§2.9).
7. **Cada parte da matriz vira permissão, tela ou teste** (§3): 16 partes × (interesses, direitos, deveres, vê/decide/paga/arrisca/contesta) mapeadas para códigos `P-*` (permissão/policy), `T-*` (tela) e `OCU-T*` (teste). Linha sem destino é lacuna nomeada, não decoração.

---

## 1. Brainstorm com vereditos

Critério: valor para o ecossistema inteiro (não só para quem paga o SaaS) × risco jurídico/privacidade × esforço. **Entra** = nesta spec, pronto para desenvolvimento. **Expansão** = desenhado o encaixe, construção depois do corte vendável. **Recusado** = não construir, com motivo e condição de reabertura.

| # | Ideia | Veredito | Motivo / encaixe |
|---|---|---|---|
| B1 | Vínculo de ocupação como entidade própria (`occupancy_bond`), separando os 5 eixos | **entra** | É a lacuna: sem ela, inquilino/temporário/familiar são indistinguíveis (§0.3.1) |
| B2 | Evoluir `unit_membership` para projeção derivada do vínculo (compatibilidade) em vez de apagá-la | **entra** | M1/M10/M8 já consomem `unit_membership`; quebrar consumidores por pureza é risco sem ganho (§4.3) |
| B3 | Huésped sem conta: QR assinado efêmero + PIN sem email, offline na portería | **entra** | Airbnb real não cria conta em SaaS de condomínio; fricção mata o registro e empurra para a informalidade |
| B4 | Check-in/out de huésped como evento de portería (minuta digital), com tolerância de horário configurável | **entra** | É o fato probatório de quem estava; reusa M3/minuta do E-SD-06 |
| B5 | Política de ocupação versionada por copropiedad (permite curta? teto? taxa?) com referência a regulamento/ata | **entra** | Sem isso, teto/taxa viram regra inventada pelo software (§0.4.4) |
| B6 | Rateio interno de responsabilidade por dias na transição meio do mês, coeficiente intacto | **entra** | Mudança dia 15 é o caso comum; hoje vira discussão manual com a administradora |
| B7 | Evidência documental com metadados + hash, arquivo no cofre M16, retenção e mascaramento | **entra** | Contrato/poder/RNT precisam existir sem virar vazamento Ley 1581 |
| B8 | Detecção de curta não autorizada por sinais agregados explicáveis + caso humano | **entra** | Demanda real de consejo/vizinhos; só é legítima se contestável e sem vigilância (§2.8) |
| B9 | Contestação do vínculo/sinalização/taxa em 2 níveis, reusando o desenho de contestação existente | **entra** | Direito de defesa não é feature opcional (arts. 59–62 Ley 675 por analogia de processo; gate §4.11) |
| B10 | Notificações M74/Baileys com opt-in por parte (anfitrião, arrendatario, propietario no residente) | **entra** | Vencimento de contrato, huésped chegou, caso aberto — sem opt-in, não envia (D6) |
| B11 | Pessoa jurídica como titular/arrendatária (empresa, fiduciária) com representante nomeado | **entra** | Unidade comercial e fundo imobiliário existem no piloto; `person` sozinha não representa |
| B12 | Sucessão/herdeiro e ocupante de fato como estados representáveis (sem decidir direito) | **entra** | Morte do proprietário e ocupação informal acontecem; sistema registra e sinaliza, não julga |
| B13 | Censo de ocupação para assembleia/emergência (quem dorme na unidade hoje) derivado dos vínculos ativos | **entra** | M18 censos 0%; derivado, não formulário paralelo que ninguém atualiza |
| B14 | Paz y salvo e estado de conta da unidade na entrega (handover) com leitura de medidores/inventário M18 | **entra** | Transição sem handover gera disputa de dívida e de dano; reusa B2 do blueprint |
| B15 | Integração com plataformas de reserva (Airbnb/Booking) via iCal/API para pré-registrar huéspedes | **expansão** | Valor alto, mas depende de termos das plataformas e de autorização do anfitrião; encaixe: origem `plataforma_externa` já prevista (§2.4) |
| B16 | Registro turístico automático (TRA/RNT) a partir do check-in | **expansão** | Obrigação pode ser do anfitrião, não da PH; só automatizar após gate jurídico confirmar sujeito obrigado (§4.11 Q3) |
| B17 | Score de anfitrião/huésped interno (cumprimento de regras) | **expansão** | Útil, mas score de pessoa exige contestação madura (como M58); depois do processo provado |
| B18 | Subarrendamento e cessão de contrato como fluxo guiado com consentimento do proprietário | **expansão** | Representável já como tipo (§2.2); fluxo guiado depois do corte vendável |
| B19 | Credencial NFC/cartão para arrendatario e familiar (além de QR do app) | **expansão** | Decisão Julio: QR padrão, NFC vale, leitura pelo app; hardware por conjunto é implantação FDE |
| B20 | Marketplace de arrendamento/venda dentro da plataforma (imobiliária) | **expansão** | Blueprint B22 descartou do núcleo; vitrine M27 cobre demanda. Reabrir só com decisão Julio — aqui fica o encaixe (vínculo nasce de anúncio), não o produto |
| B21 | Reconhecimento facial de huésped/visitante na portería | **recusado** | Dado biométrico sensível (Ley 1581), desproporcional para identificar quem o anfitrião já autorizou; QR/PIN resolve. Reabrir só com base legal específica + decisão Julio |
| B22 | Scraping/monitoramento contínuo de anúncios Airbnb para "pegar" infrator | **recusado** | Vigilância sobre residente fora da copropiedad, termos das plataformas, falso positivo (anúncio ≠ ocupação). Humano pode apontar anúncio público como evidência de caso (§2.8) |
| B23 | Bloqueio automático de acesso/cobrança de multa ao detectar padrão de curta | **recusado** | Sanção automática é proibida pelo princípio de autonomia; agente sinaliza, humano decide (§2.10) |
| B24 | Exigir documento completo + selfie de todo visitante/huésped "por segurança" | **recusado** | Minimização Ley 1581: coleta sem finalidade proporcional vira passivo da copropiedad e da plataforma |

**Placar: 14 entra · 6 expansão · 4 recusado = 24.**

---

## 2. Desenho

### 2.0 Taxonomia de dois ramos (estrutura que organiza todo o desenho)

#### 2.0.1 Os dois ramos

| Ramo (`branch`) | Definição | Pergunta que responde | Consequências automáticas do ramo |
|---|---|---|---|
| `propietario` — **Proprietários** | Titular de domínio ou direito real sobre a unidade (pleno, copropriedade, usufruto/uso, sucessão, fidúcia, PJ) | "De quem é a unidade?" | Coeficiente e voto (M10); expensa nasce do domínio e não depende de ocupação **[02: Ley 675 art. 29]**; solidariedade perante a copropiedad; autoriza inquilinos da sua unidade |
| `inquilino` — **Inquilinos** | Ocupa/pernoita por título derivado do proprietário ou de outro inquilino (arrendamento longo, temporário/Airbnb, subarrendamento, comodato, familiar, comercial) | "Quem mora/usa, com que título e até quando?" | Sem voto sem mandato; vigência e autorização rastreáveis; paga o que assumiu e responde solidariamente pelas expensas ordinárias perante a copropiedad **[02: art. 29]**; credencial de acesso deriva do vínculo |

A linha divisória temporal do ramo inquilino **[02]**: **< 30 dias = vivienda turística/hospedaje** (turismo, RNT — subdivisão temporário); **≥ 30 dias = arrendamiento de vivienda urbana** (Ley 820 — subdivisão longo prazo), salvo fraude por contratos sucessivos (S37 → flag §2.8). A plataforma de reserva (Airbnb, Booking, direta) não muda o ramo nem a subdivisão; prazo e destinação mudam.

#### 2.0.2 Regras de ramo

1. **Um vínculo, um ramo, uma subdivisão.** Trocar de ramo é **novo vínculo** (inquilino que compra a unidade: fecha o vínculo de inquilino com handover, abre o de proprietário) — nunca `UPDATE` de ramo, para a história financeira e de acesso não se reescrever.
2. **Mesma pessoa, ramos distintos em unidades distintas** é normal (proprietária no apto 301, inquilina no local comercial). **Mesma unidade, dois ramos simultâneos** para a mesma pessoa é proibido por invariante, salvo exceções nomeadas: multipropiedad/tempo compartilhado (proprietário de fração que também é huésped fora da sua semana) e fidúcia (beneficiário ocupante com título derivado) — exceção exige motivo registrado.
3. **Todo inquilino aponta para quem o autorizou** (`authorized_by_bond_id` → vínculo de proprietário, ou de inquilino quando subarrendamento/co-living). Inquilino sem autorizante rastreável não ativa — é assim que "Airbnb se autorizado" vira dado, não opinião.
4. **Proprietário não precisa morar; inquilino não precisa pagar arriendo** (comodato/familiar são inquilinos gratuitos). O que separa os ramos é a **natureza do título**, não residência nem preço — preço de arriendo continua fora do sistema (§2.4).
5. Filtros, relatórios, filas de aprovação e seed são sempre **por ramo primeiro, subdivisão depois** (§4.5–§4.7). Relatório que mistura proprietário e inquilino sem dizer o ramo está errado por desenho.

#### 2.0.3 O que não cabe nos dois ramos — nomeado e justificado (residual `fuera_de_rama`, 5 subdivisões)

| Subdivisão residual | Por que não é proprietário nem inquilino | Como o sistema trata |
|---|---|---|
| `visitante` | Não pernoita nem tem título de ocupação; é presença autorizada por horas | Credencial efêmera, dado mínimo (§2.6) |
| `trabajador_unidad` | Mora/acessa por relação laboral com a unidade, não por título de ocupação próprio | Identidade aqui, direitos laborais no M72; nunca punir o trabalhador pela informalidade do empregador |
| `apoderado` | Representa; não ocupa nem é dono | Mandato com escopo/prazo (§2.1 eixo 5) |
| `ocupante_de_hecho` | Ocupa **sem título reconhecido** — colocá-lo como inquilino legitimaria o que está em disputa | Registro do fato + caso M22/M25; sistema não decide direito |
| `depositario_judicial` | Guarda a unidade por ordem de autoridade (embargo, sequestro — S34) | Origem `orden_autoridad`, acesso conforme a ordem, sem voto nem ocupação própria |

Residual não é gaveta: cada vínculo `fuera_de_rama` exige `branch_exception_reason` e aparece em filtro próprio nas telas — se o residual crescer, é sinal de subdivisão faltando nos ramos, e o catálogo (§4.3) é revisto.

### 2.1 Os 5 eixos (dentro de cada ramo) (a decisão central)

| Eixo | Pergunta | Dono do dado | Quem consome | Erro que evita |
|---|---|---|---|---|
| 1. Titularidade | Quem é dono da unidade (e em que %)? | `occupancy_bond` tipo `propietario_*` + coeficiente da unidade | M10 voto, M8 cartera, assembleia | Arrendatario votando; huésped recebendo cuota extraordinaria |
| 2. Ocupação | Quem mora/pernoita, em que qualidade e período? | `occupancy_bond` (todos os tipos) | M3 portería, M18 censo, M7 reservas, M25 convivencia | Familiar invisível na emergência; temporário tratado como morador |
| 3. Acesso físico | Quem pode passar pela portería, quando, com que credencial? | `access_credential` derivada do vínculo | M3, check-points, M70 Wi-Fi | Credencial eterna de ex-inquilino; huésped com acesso a áreas comuns sem regra |
| 4. Responsabilidade financeira | Quem paga cuota/arriendo/taxa de uso, em que ordem? | `bond_financial_responsibility` | M8/M9/M45/M54, cobrança fija/variable | Cobrar do huésped a cuota; perder o proprietário solidário |
| 5. Representação | Quem age por quem, com que alcance e prazo? | `representation_mandate` (poder/apoderado) | M10, M36 aprovações, M22 jurídico | Apoderado de assembleia virando "morador"; empregado doméstico com poder implícito |

Regra de ouro: **nenhum eixo implica outro**. Ser ocupante não dá voto; ser proprietário não dá acesso irrestrito se a unidade está arrendada (acesso do proprietário não residente é credencial própria, revogável e registrada); pagar a cuota não torna ninguém proprietário; ter poder para assembleia não autoriza pernoitar.

### 2.2 Subdivisões por ramo (24 = 9 + 10 + 5)

Identificadores es-CO (código `subdivision`), semântica PT. `branch` é derivado da subdivisão pelo catálogo (§4.3) e gravado no vínculo — nunca digitado livre.

**Ramo Proprietários (`branch = propietario`, 9):**

| # | `subdivision` | Quem é | Vigência | Evidência mínima |
|---|---|---|---|---|
| P1 | `propietario_residente` | Dono que mora | Indeterminada | Escritura / certificado de tradición |
| P2 | `propietario_no_residente` | Dono que não mora (arrenda, empresta, vazia, expatriado — S02/S23) | Indeterminada | Idem |
| P3 | `copropietario` | Co-dono com % (cônjuges, irmãos, sócios — S03) | Indeterminada | Escritura com % (soma da unidade = 100%) |
| P4 | `usufructuario` | Usufruto, uso ou habitação vitalícia; nu-proprietário é P2 com gravame (S04/S05) | Prazo/vitalício | Escritura do direito real |
| P5 | `heredero_sucesion` | Herdeiro/legatário/albacea em sucessão aberta (S06) | Até adjudicação | Abertura da sucessão; estado `en_revision` jurídico |
| P6 | `fiducia` | Patrimônio autônomo/fiduciária titular; beneficiário ocupante entra como inquilino autorizado (S07) | Do contrato de fidúcia | Contrato/certificado fiduciário |
| P7 | `propietario_pj` | Empresa, fundo, entidade proprietária; sócio/empregado que mora é inquilino autorizado (S08) | Indeterminada | Existência/representação da PJ (`party_kind=juridica`) |
| P8 | `comprador_promesa_leasing` | Promessa com entrega antecipada / leasing habitacional, ainda sem escritura (S31) | Do contrato | Promessa/leasing; voto conforme contrato e gate |
| P9 | `multipropiedad` | Tempo compartilhado/semanas de uso (S32) | Fração recorrente | Título da fração; ocupação fora da semana = inquilino temporário |

**Ramo Inquilinos (`branch = inquilino`, 10):**

| # | `subdivision` | Quem é | Vigência típica | Evidência mínima |
|---|---|---|---|---|
| I1 | `arrendatario_vivienda` | Inquilino longo prazo ≥30 dias (S09) | Meses–anos | Contrato (Ley 820); autorizante = proprietário |
| I2 | `arrendatario_comercial` | Inquilino comercial/misto, consultório, home office com atendimento (S22) | Meses–anos | Contrato + destinação da unidade |
| I3 | `coarrendatario` | Co-inquilino solidário no mesmo contrato (S10; fiador/codeudor é garantia registrada, não ocupante) | Do contrato | Contrato com todos os coarrendatários |
| I4 | `subarrendatario` | Ocupa por contrato com o inquilino, total ou por quarto (S11) | ≤ contrato-mãe | Contrato + consentimento do proprietário quando exigido |
| I5 | `comodatario` | Empréstimo gratuito: familiar, amigo, entidade (S13) | Prazo obrigatório | Autorização escrita do proprietário |
| I6 | `familiar` | Cônjuge/filho/pai que mora sem título próprio (S14; menor = contagem §2.9, S27) | Indeterminada ou prazo | Declaração do responsável (proprietário ou inquilino) |
| I7 | `huesped_temporal` | Inquilino temporário <30 dias: Airbnb/Booking/direta, huésped de residente gratuito (S16/S19) | Noites | Reserva/autorização do anfitrião; documento mascarado |
| I8 | `anfitrion_operador_corta` | Quem opera a curta autorizada (proprietário, inquilino ou empresa operadora — S16/S21) | Período de operação | Autorização conforme política (§2.7) + RNT quando exigível |
| I9 | `coliving_roommate` | Quarto alugado, roommates, residência compartilhada (S18) | Meses | Contrato/autorização; capacidade por unidade |
| I10 | `ocupante_institucional` | Empresa/ONG/entidade que aloja empregados ou protegidos; estudante/paciente deslocado (S38/S39) | Prazo | Convênio/autorização + responsável nomeado |

**Fora de ramo (`branch = fuera_de_rama`, 5):** F1 `visitante` (S20) · F2 `trabajador_unidad` (S15) · F3 `apoderado` (S21) · F4 `ocupante_de_hecho` (S24/S25) · F5 `depositario_judicial` (S34) — justificativas em §2.0.3.

Exclusividade de ocupação principal (§2.5) vale **dentro do ramo inquilino** (um I1/I2/I4/I5/I9 principal por unidade/período) e a titularidade exclusiva vale **dentro do ramo proprietários** (P1/P2/P7 somando com P3 = 100%). Huésped (I7) e familiar (I6) coexistem com o ocupante principal conforme política/capacidade.

Fora da lista, deliberadamente: **proveedor/prestador** (é engagement classe C/R e credencial de acesso, não ocupação — matriz §3 linha 15 trata via portería), **staff da copropiedad** (M52, vínculo laboral com a PH), **administradora** (link de gestão, não ocupação).

### 2.3 Estados e ciclo de vida (11)

```
borrador → pendiente_evidencia → pendiente_aprobacion → activo ⇄ activo_condicionado
                                      │                    │  ↘ suspendido → activo
                                      └→ rechazado         ├→ vencido (fim da vigência)
                                                           ├→ terminado (acordo/fim antecipado)
                                                           ├→ revocado (autorização retirada)
                                                           └→ en_disputa → (volta a activo | terminado)
qualquer estado final → archivado_anonimizado (retenção §2.9)
```

| Estado | Significado | Acesso físico | Cobrança |
|---|---|---|---|
| `borrador` | Sendo montado pelo solicitante | Não | Não |
| `pendiente_evidencia` | Falta documento obrigatório do tipo | Não | Não |
| `pendiente_aprobacion` | Evidência completa, aguardando quem aprova (§2.4) | Não² | Não |
| `activo` | Vigente e regular | Sim, pela credencial | Conforme responsabilidade (§2.5) |
| `activo_condicionado` | Vigente com condição (ex.: RNT a renovar em 30d, taxa em aberto) | Sim | Sim + condição visível |
| `suspendido` | Pausado por decisão humana registrada (ex.: disputa judicial, risco) | Não (credencial revogada) | Unidade continua devedora |
| `en_disputa` | Contestação/caso aberto sobre o vínculo | Mantém o anterior até decisão³ | Mantém; taxa contestada não vira mora |
| `vencido` | Vigência acabou sem renovação | Não (credencial expira sozinha) | Responsabilidade histórica preservada |
| `terminado` | Encerrado antes do fim, com handover | Não | Acerto pro-rata (§2.5) |
| `revocado` | Autorização retirada por quem a deu (ex.: dono revoga comodato) | Não, imediato | Idem terminado |
| `rechazado` / `archivado_anonimizado` | Não aprovado / retenção cumprida | Não | — |

² Exceção desenhada: huésped com reserva confirmada pode receber credencial **futura** (válida só a partir do check-in) ainda em `pendiente_aprobacion` quando a política da copropiedad é de registro (não de aprovação prévia por estadia) — §2.7. Aprovação prévia por estadia é configuração, não padrão, porque portería não pode virar gargalo de hotel.
³ Suspender acesso de quem mora por mera contestação seria sanção antecipada; só decisão humana fundamentada move para `suspendido`.

Transições são **eventos append-only** (`bond_event`) com ator, motivo e evidência — nunca update silencioso de estado. Vencimento é transição automática **reversível e verificável** (agente pode fechar: §2.10); suspensão/revogação por infração, não.

### 2.4 Origem e autorização (quem cria, quem aprova)

`origin`: `propietario` · `arrendatario` · `administrador` · `administradora` · `consejo` · `porteria` (só visitante/huésped presencial) · `plataforma_externa` (expansão B15) · `migracion` (carga inicial FDE) · `orden_autoridad` (judicial/administrativa).

Matriz de aprovação (quem aprova o quê — detalhe por parte em §3):

| Vínculo criado por | Aprovado por | Automático quando |
|---|---|---|
| Proprietário cria arrendatario/huésped/familiar da **sua** unidade | Administrador valida evidência (não mérito do contrato) | Política = registro e evidência completa → `activo` com validação posterior amostral |
| Arrendatario cria familiar/visitante/huésped | Proprietário é **notificado**; aprova só se contrato/política exigir | Visitante e familiar: sim, dentro do teto |
| Arrendatario cria subarrendatario | Proprietário (consentimento) + administrador valida | Nunca |
| Administrador cria qualquer vínculo | Outro humano com papel (segregação: quem cria não aprova o próprio) | Nunca |
| Portería registra visitante/huésped presencial | Ocupante responsável confirma (app/WhatsApp opt-in/citofonía M15) | Visitante com autorização prévia vigente |
| `ocupante_de_hecho` | Ninguém "aprova": administrador registra fato + abre caso | — |

Princípio: **a copropiedad valida regularidade perante o regulamento, não julga o contrato privado** entre proprietário e inquilino (preço do arriendo, por exemplo, **não é campo do sistema** — minimização e fronteira de negócio B20).

### 2.5 Múltiplos vínculos, conflitos e transição no meio do mês

**Simultâneos legítimos (exemplos que o modelo aceita):** proprietário não residente + arrendatario + 2 familiares + 1 trabajador_unidad + apoderado; proprietário residente + huésped em quarto (se política permite "quarto em unidade ocupada" como sub-tipo de curta); arrendatario + huéspedes de curta **se** contrato e política autorizam (anfitrião = arrendatario); copropietarios 50/50, um residente e outro não; mesma pessoa arrendataria numa unidade e proprietária noutra (e noutra copropiedad — `person` é por tenant, identidade global é do `user` quando há conta).

**Conflitos (constraint ou caso, nunca silêncio):**

| Conflito | Tratamento |
|---|---|
| Dois `arrendatario` exclusivos sobrepostos | Constraint de exclusão no banco rejeita o segundo `activo`; fica `pendiente_aprobacion` com alerta |
| Huésped sobreposto a arrendatario sem autorização de curta | Não ativa; caso de sinalização se houver check-in tentado (§2.8) |
| Capacidade excedida (pessoas/noite > política) | Bloqueia credencial excedente; anfitrião pode pedir exceção humana registrada |
| Titularidade somando ≠ 100% | Alerta de qualidade de dado; voto/coeficiente não mudam (coeficiente é da unidade) |
| Vigência de subarrendatario > contrato-mãe | Rejeita na validação Zod + constraint |
| Trabalhador de unidade também staff M52 da mesma PH | Permitido com sinalização (dois vínculos laborais distintos; pontuação M52 não mistura) |
| Apoderado = administrador da mesma copropiedad | Sinaliza conflito de interesse; consejo decide (padrão D3 dos dashboards) |

**Transição meio do mês e dinheiro (sem quebrar coeficiente):**

1. A cuota do mês nasce **uma vez, para a unidade**, pelo coeficiente (fija ou variable — desenho de cobrança). Troca de ocupante não reemite cuota.
2. `bond_financial_responsibility` diz quem é o **pagador primário** em cada período (`propietario` / `arrendatario` / `ambos` com % / `empresa`), quem recebe o aviso (M74 opt-in) e quem responde por taxa de uso, parqueadero, multas de convivencia (estas, do infrator identificado, com processo M25 — nunca do huésped por débito automático).
3. Saída dia 15 / entrada dia 16: o sistema propõe **acerto interno pro-rata por dias** entre pagadores (15/30 e 15/30, ou dias reais do mês — regra configurável, padrão dias reais), como lançamento de responsabilidade, **não** como duas cuotas. Humano (administrador) aprova a emissão do acerto; agente só prepara (autonomia faixa B/C para dinheiro).
4. Perante a copropiedad, **o proprietário responde solidariamente** pela cuota da unidade (gate jurídico confirma alcance exato — §4.11 Q5); o desenho nunca apaga o proprietário da cadeia de cobrança (M54 Ley 2300: contato respeitando canal/horário de cada parte).
5. Handover (`occupancy_handover`): data/hora, leitura de medidores, inventário/fotos (M18), chaves/credenciais revogadas, paz y salvo da unidade naquele corte, pendências nomeadas. Sem handover, vínculo novo pode ativar, mas o anterior fica `terminado` com pendência visível — não trava a vida de quem entra pelo descuido de quem saiu.
6. Depósito de arriendo, fiador e seguro de arriendo são do contrato privado: o sistema registra **existência** (sim/não + seguradora) se as partes quiserem, nunca custodia dinheiro de depósito.

### 2.6 Identificação na portería: QR temporário, PIN sem email, offline, check-in/out

**Credencial (`access_credential`), derivada do vínculo, nunca solta:**

| Tipo | Para quem | Validade | Revogação |
|---|---|---|---|
| `qr_app` | Residente/arrendatario/familiar com app | Rotativa (janela curta), vinculada ao vínculo ativo | Fim/suspensão do vínculo |
| `qr_temporal` | Huésped/visitante sem conta | Janela da estadia + tolerância (ex.: −2h/+4h, configurável), nº de usos configurável | Anfitrião/administrador, imediata online |
| `pin` | Huésped/visitante sem smartphone, familiar idoso, trabajador | Janela definida; 6 dígitos, hash + rate-limit + bloqueio por tentativas | Idem |
| `nfc` (expansão B19) | Residente/trabalhador | Enquanto vínculo ativo | Idem |
| `documento_manual` | Fallback presencial | Registro único na minuta | — |

- **QR assinado**: payload mínimo (id da credencial, unidade, janela, escopo de áreas) assinado com chave da copropiedad; portería valida assinatura **offline** com chave pública em cache no app. Sem dado pessoal no QR (nada de nome/documento — quem lê o QR alheio não aprende nada).
- **PIN sem email**: gerado pelo anfitrião/administrador, entregue por canal do anfitrião (WhatsApp dele, papel, verbal). O sistema guarda só hash; PIN nunca é enviado pela plataforma a quem não deu opt-in.
- **Offline-first (padrão E-SD-06)**: app da portería guarda credenciais vigentes da janela (ex.: 72h), lista de revogações e chave pública; eventos de entrada/saída são append-only locais com idempotência e sincronizam depois. Revogação feita online com portería offline vale na próxima sincronização — risco declarado, mitigado por janela curta do QR e tolerância configurável; **não** se promete revogação instantânea offline.
- **Check-in/out de huésped**: evento `access_event` (entrada/saída, credencial, porteiro, hora, acompanhantes contados) que abre/fecha a estadia; check-out ausente após tolerância gera lembrete ao anfitrião, não multa automática. No-show não consome noite do teto (só noite efetivamente pernoitada conta — §2.7).
- **O que a portería vê**: foto opcional só se a pessoa a forneceu para essa finalidade; nome, unidade, tipo de vínculo em linguagem simples ("huésped autorizado hasta el domingo"), vigência, últimos 3 dígitos do documento para conferência presencial. **Não vê**: cartera, contrato, documento completo, histórico de outras unidades, motivo de caso/disputa.
- Visitante que vira pernoite recorrente: sistema sugere ao ocupante converter em inquilino `familiar` (I6), `comodatario` (I5) ou `huesped_temporal` (I7) conforme padrão — sugestão, não reclassificação automática.

### 2.7 Política de ocupação da copropiedad: teto, noites e taxa de uso

`occupancy_policy` **versionada**, uma vigente por copropiedad, cada versão com: `short_stay_mode` (`prohibida` / `permitida_con_autorizacion` / `permitida_con_registro` / `sin_regla_en_reglamento`), `max_guests_per_night`, `max_nights_per_month` e/ou `max_nights_per_year` por unidade, `max_consecutive_nights`, `guest_fee` (valor, natureza, periodicidade), áreas comuns acessíveis a huésped, horário de check-in, exigências documentais por tipo, e **`legal_basis_ref`** obrigatória (artigo do regulamento / ata de assembleia / norma) + vigência da versão.

Regras duras:

1. `sin_regla_en_reglamento` é estado válido e honesto: sistema registra vínculos e huéspedes, reporta uso, mas **não bloqueia por teto nem cobra taxa** — não há base para isso. A tela do consejo mostra a lacuna e o caminho (reforma de regulamento/assembleia), sem o software decidir pela copropiedad.
2. Taxa de uso, quando aprovada, tem **natureza declarada** (cobro por uso de zonas comunes / cuota extraordinaria / outro conforme gate jurídico) e segue o desenho de cobrança: lançamento na unidade, pagador conforme responsabilidade, fatura/IVA conforme natureza (M13), **nunca** disfarçada de multa nem de cuota ordinaria.
3. Teto estourado **antes** da estadia: credencial não emite, anfitrião vê o porquê e pode contestar/pedir exceção. Teto descoberto **depois** (check-in presencial): registra, sinaliza, caso humano — ninguém é expulso pela portería por regra de software.
4. Mudança de política não retroage sobre estadia já autorizada; vale para autorizações futuras (versão da política fica gravada no vínculo).
5. Curta temporada em unidade comercial/hotelera da PH segue a destinação do regulamento daquela unidade (`unit_kind`), não a regra residencial genérica.

### 2.8 Detecção de locação curta não autorizada, sem vigilância abusiva

**Sinais permitidos** (agregados, explicáveis, contestáveis), cada um com peso e janela configuráveis:

- Huéspedes/visitantes com pernoite declarados acima do padrão da unidade (dados que a própria portería já registra).
- Check-ins de pessoas distintas em rotatividade alta sem vínculo de curta autorizado.
- PQRS de vizinhos nomeando unidade e fatos (ruído, rotatividade) — fato relatado, não boato anônimo pontuado.
- Anúncio público apontado por humano (link/foto trazidos por consejo/administrador como evidência de caso).
- Uso de áreas comuns/parqueadero por credenciais de visitante em padrão de estadia.

**Sinais proibidos** (recusados B21/B22/B24): reconhecimento facial, análise de câmera por pessoa, rastreio dentro da unidade, leitura de correspondência/entregas, scraping de plataformas, compra de dados, inferência por nacionalidade/origem do huésped.

**Fluxo:** sinais → `occupancy_flag` com explicação legível ("6 huéspedes distintos em 20 días sin vínculo de corta autorizado; política vigente: prohibida") → administrador/consejo revisa → arquiva, pede esclarecimento ao proprietário/arrendatario (canal M74 opt-in ou oficial M6), ou abre caso M25/M22 → decisão humana registrada → sanção, se houver, só pelo processo de convivencia com defesa e contestação (§2.10). O flag **nunca** bloqueia acesso, nunca cobra, nunca aparece para vizinhos nem para a portería como "infrator" — portería só vê credencial válida/inválida.

Falso positivo é esperado (família grande visitando, obra com trabalhadores pernoitando): por isso o primeiro passo é sempre pedido de esclarecimento, e o histórico de flags arquivados não vira score público da unidade.

### 2.9 Privacidade Ley 1581 e minimização

| Dado | Finalidade | Quem vê | Retenção (padrão, configurável com piso legal do gate) |
|---|---|---|---|
| Nome + tipo de vínculo + vigência | Identificação na portería, censo de emergência | Portería, administrador, consejo (agregado) | Enquanto vínculo ativo + arquivo |
| Documento (tipo/número) | Conferência presencial, obrigação legal quando houver | Administrador; portería só últimos 3 dígitos | Huésped: anonimizar 12 meses após check-out; arrendatario/proprietário: vida do vínculo + prazo legal |
| Contrato/poder/RNT (arquivo) | Evidência de regularidade | Administrador, consejo sob demanda registrada, a própria parte | Vida do vínculo + prazo legal; cofre M16 com acesso auditado |
| Telefone/email | Notificação com opt-in | Quem notifica (M74), nunca diretório público | Enquanto opt-in vigente |
| Eventos de acesso | Minuta/segurança | Portería (turno), administrador, a própria pessoa | 24 meses, depois agregado |
| Menor de idade | Contagem de capacidade/emergência | Só contagem + responsável | Sem documento próprio salvo exigência do gate; nome opcional pelo responsável |
| Estrangeiro (pasaporte) | Idem documento | Idem | Idem huésped; sem compartilhamento externo salvo obrigação confirmada (B16) |

- **Autorização de tratamento** registrada por finalidade (identificação, notificação, evidência), revogável onde a lei permite; revogar notificação não apaga o vínculo nem a obrigação legal de registro.
- **Direitos do titular** (conhecer, atualizar, retificar, suprimir quando cabível): rota própria (§4.5) e tela na conta da pessoa; huésped sem conta exerce via administrador com verificação proporcional.
- **Plataforma GestiaPH é encarregada/responsável conforme contrato** (gate Q8): dado de ocupação de um tenant nunca alimenta benchmark identificável de outro; analytics M75 só agregado e anonimizado.
- Diretório de residentes (M1) **não** lista huéspedes nem arrendatarios por padrão; quem aparece para vizinhos é escolha do ocupante (nome da unidade, não da pessoa).

### 2.10 Contestação e autonomia do agente

Contestável: rejeição de vínculo, condição imposta, taxa de uso, contagem de noites, flag de curta não autorizada, suspensão, dado pessoal incorreto. Dois níveis (reuso do desenho `../contestacao/`): **N1** administrador revisa com evidência nova; **N2** consejo/comité de convivencia decide; prazos e efeito suspensivo configuráveis, padrão: taxa contestada não gera mora nem bloqueio enquanto N1/N2 pendente; acesso de quem mora não cai por contestação (§2.3³).

| Ação | Faixa de autonomia | Quem fecha |
|---|---|---|
| Vencer vínculo/credencial por prazo, lembrete de renovação, sugerir conversão visitante→familiar | A (reversível verificável) | Agente, auditado |
| Preparar acerto pro-rata, dossiê de flag, minuta de pedido de esclarecimento | B (aprovação humana do lote/item) | Humano aprova, agente executa |
| Emitir cobrança de taxa, suspender/revogar por infração, aplicar sanção, decidir disputa, bloquear anfitrião | C (nunca autônoma) | Humano com papel decide e assina; agente só prepara |

---

## 3. Matriz de TODAS as partes do ecossistema (16)

Agrupamento por ramo: linhas 1–2 = **Proprietários** · linhas 3, 4 e 6 = **Inquilinos** (arrendatario, huésped temporário, familiar) · linhas 5, 7 e 8 = **fora de ramo** (visitante, trabajador, apoderado) · linhas 9–16 = governança/operação/plataforma/autoridade (não são vínculos de ocupação). Leitura: cada linha vira **permissão/policy (`P-*`)**, **tela (`T-*`, §4.6)** ou **teste (`OCU-T*`, §4.8)** — coluna "Destino" é o contrato de implementação. "Vê / Decide / Paga / Arrisca / Contesta" resume o desenho; onde a matriz e uma tela divergirem, a matriz manda e a tela está errada.

| # | Parte | Interesses | Direitos | Deveres | Vê · Decide · Paga · Arrisca · Contesta | Destino |
|---|---|---|---|---|---|---|
| 1 | **Proprietário residente** | Morar, votar, não pagar pelo vizinho, receber visitas/huéspedes se permitido | Voto por coeficiente, cartera da unidade, autorizar ocupantes da sua unidade, contestar taxa/flag | Cuota, regulamento, declarar ocupantes, responder por seus huéspedes | Vê sua unidade inteira · Decide quem ocupa/autoriza · Paga cuota (+taxa se anfitrião) · Arrisca sanção por huésped · Contesta tudo da unidade | P-01, T-RES-01..04, OCU-T01/T13 |
| 2 | **Proprietário não residente** | Rentabilizar sem perder controle nem virar devedor surpresa | Saber quem ocupa, ser notificado, aprovar subarrendo/curta, paz y salvo | Cuota solidária, manter contato, autorizar por escrito, RNT se anfitrião | Vê ocupação e cartera da unidade (não a vida do inquilino) · Decide autorizações estruturais · Paga se inquilino falha · Arrisca mora/dano · Contesta cobrança e flag | P-02, T-RES-02, OCU-T02/T14 |
| 3 | **Inquilino / arrendatario** | Morar com estabilidade, privacidade, serviços, não ser tratado como dono nem como estranho | Uso da unidade e áreas comuns conforme contrato/regulamento, PQRS, reservas, contestar | Arriendo (fora do sistema), cuota se contrato assim diz, declarar familiares/huéspedes, regulamento | Vê serviços/cartera conforme responsabilidade · Decide visitas/familiares no teto · Paga o que assumiu · Arrisca não renovação/rescisão (fora do sistema) · Contesta taxa, flag, dado | P-03, T-RES-01..04, OCU-T03/T15 |
| 4 | **Huésped temporário** (Airbnb e outros) | Entrar sem burocracia, privacidade, saber regras da casa | Acesso na janela autorizada, informação de regras/emergência, direitos Ley 1581 | Respeitar regulamento, horários, capacidade; sair no check-out | Vê só regras + sua credencial (sem conta) · Decide nada na PH · Paga ao anfitrião (fora) · Arrisca perder acesso ao violar · Contesta dado e bloqueio indevido via anfitrião/admin | P-04, T-POR-02, OCU-T04/T16 |
| 5 | **Visitante** | Entrar rápido, sem entregar a vida em documento | Acesso autorizado, minimização de dado | Identificar-se proporcionalmente, sair no prazo | Vê nada do sistema · Decide nada · Paga nada · Arrisca espera se não autorizado · Contesta coleta excessiva | P-05, T-POR-01, OCU-T05 |
| 6 | **Familiar / household** | Morar como família, não como "autorizado" de segunda classe | Acesso e serviços como ocupante, privacidade | Regulamento; responsável declara sua presença | Vê serviços da unidade conforme permissão do responsável · Decide visitas próprias no teto · Paga nada direto · Arrisca depender do vínculo do responsável · Contesta dado próprio | P-06, T-RES-03, OCU-T06 |
| 7 | **Empregado doméstico / trabajador de unidade** | Trabalhar com acesso digno, sem exposição | Acesso no horário, direitos laborais (do empregador-unidade), privacidade | Horário/regras; empregador registra vínculo | Vê só sua credencial/horário · Decide nada · Paga nada · Arrisca informalidade do empregador (sistema sinaliza ausência de registro, não pune o trabalhador) · Contesta dado | P-07, T-POR-01, OCU-T07 |
| 8 | **Apoderado** | Agir pelo mandante sem virar dono/morador | Exercer o poder no alcance e prazo escritos | Não exceder o poder; prestar contas ao mandante | Vê só o escopo do poder (ex.: assembleia) · Decide pelo mandante nesse escopo · Paga nada próprio · Arrisca nulidade se exceder · Contesta recusa do poder | P-08, T-GOB-02, OCU-T08 |
| 9 | **Consejo** (presidente, consejeros, tesorero, secretario) | Governar sem virar porteiro nem cobrador; proteger convivencia e patrimônio | Política de ocupação (propor à assembleia), decidir N2, ver agregados e casos | Devido processo, não expor nomes, decidir com ata | Vê agregados + casos (nome só onde o papel exige) · Decide política/exceções/N2 · Paga nada · Arrisca responsabilidade por decisão sem processo · Contesta como proprietário também | P-09, T-GOB-01..03, OCU-T09/T17 |
| 10 | **Administrador** (`admin_ph`) | Operar sem conflito, com evidência e fila clara | Validar evidência, aprovar/rejeitar com motivo, abrir caso | Segregação (não aprovar o próprio), prazos, sigilo | Vê vínculos/evidências do tenant · Decide validação e N1 · Paga nada · Arrisca erro de validação auditado · Contesta decisão do consejo pelo canal interno | P-10, T-CON-01..04, OCU-T10 |
| 11 | **Administradora** (empresa, multi-conjunto) | Escala: mesmo processo em N conjuntos, sem misturar dados | Operar conjuntos vinculados, relatórios comparáveis agregados | Isolamento entre tenants, traspaso sem derrubar residente | Vê só conjuntos com link ativo · Decide operação delegada · Paga nada da unidade · Arrisca perder link (acesso cai, residente fica) · Contesta via contrato | P-11, T-ADM-01..02, OCU-T11/T18 |
| 12 | **Portería / vigilância** | Turno seguro, decisão em segundos, não ser juiz de contrato | Ver o mínimo para decidir entrada, registrar minuta, escalar dúvida | Não cobrar, não reter documento, não expor dado, seguir credencial | Vê nome/unidade/vigência/últimos dígitos · Decide entrada pela credencial · Paga nada · Arrisca agressão/erro — desenho tira dele o julgamento · Contesta instrução contrária à credencial pelo supervisor | P-12, T-POR-01..03, OCU-T12/T19 |
| 13 | **Residentes vizinhos** | Sossego, áreas comuns utilizáveis, regra igual para todos | PQRS com fato, saber a política vigente, não ser vigiado | Não vigiar/harassar vizinho; relatar fato, não boato | Vê política e agregados (nunca quem é huésped de quem) · Decide via assembleia · Paga cuota · Arrisca convivência degradada · Contesta omissão da administração | P-13, T-RES-04, OCU-T20 |
| 14 | **Plataforma GestiaPH** | Produto vendável, dado íntegro, não virar parte do conflito | Operar SaaS, suporte com sessão auditada, agregado anonimizado | RLS/regra C, Ley 1581, nunca impersonar residente, nunca sanção automática | Vê metadado/agregado; dado de tenant só via support session · Decide produto, não casos · Paga infra · Arrisca vazamento/responsabilidade de encarregado · Contesta via contrato | P-14, T-PLA-01..02, OCU-T21/T22 |
| 15 | **Contador / revisor fiscal** | Fechar mês auditável: taxa de uso e acertos com natureza certa | Ler lançamentos de ocupação/taxa, trilha completa | Sigilo, não alterar lançamento (compensatório) | Vê financeiro da ocupação (não documento de huésped) · Decide classificação contábil · Paga nada · Arrisca fecho errado · Contesta lançamento ao administrador | P-15, T-PRO-C-01, OCU-T23 |
| 16 | **Autoridade** (alcaldía, MinCIT/RNT, DIAN, juez, SIC) | Cumprimento de norma turística/fiscal/proteção de dado, ordem judicial | Requerer informação pelo canal legal, ordenar medida | Devido processo; pedido proporcional | Vê só o requerido, com registro da entrega · Decide fora do sistema · Paga nada · Arrisca — · Contesta — (sistema cumpre e registra; vínculo `orden_autoridad`) | P-16, T-CON-04, OCU-T24 |

**Notas de fronteira (para não reabrir depois):**

- **Profissional classe C/R** (abogado/contador do conjunto ou do residente) não é parte da ocupação: entra por engagement/mandato (dashboards §3) e enxerga vínculo só se o mandato disser — teste OCU-T25 garante que classe R não lê ocupação de terceiros.
- **Anfitrião** não é parte separada: é um papel momentâneo de proprietário (linha 1/2) ou arrendatario (linha 3) com subdivisão de inquilino `anfitrion_operador_corta` (I8). Quem opera muitas unidades como empresa é I8 pessoa jurídica (B11) — continua devendo as mesmas autorizações por unidade.
- **Menor de idade** não é linha própria porque não decide nem paga: aparece como contagem sob responsável (§2.9), com direitos de dado protegidos pela linha do responsável + P-04/P-06.

---

## 4. Spec executável

### 4.1 Enquadramento em módulos: novo M79, com fronteiras

**Decisão: módulo novo `M79 Ocupación y vínculos`** (próximo ID livre do blueprint; se reivindicado por outra frente, renumerar o rótulo). Justificativa: o vínculo de ocupação é **espinha de identidade consumida por todos** (M3 portería, M7 reservas, M8 cartera, M10 voto, M18 censo/mudanzas, M25 convivencia, M54 cobrança, M70 Wi-Fi, M72 trabajadores) — colocá-lo dentro de M1 Directorio repetiria o erro atual de misturar diretório com direito de ocupação, e dentro de M18 (mudanzas/censos, 0%) esconderia uma entidade permanente num módulo de eventos. M79 é dono da entidade; os demais consomem por contrato/evento:

| Módulo existente | Relação com M79 |
|---|---|
| M1 Directorio y onboarding | `person` continua lá; M79 referencia pessoa/empresa, não duplica cadastro |
| M2 Acceso y roles | Papéis RBAC continuam lá; M79 **não** cria papel para huésped/visitante (credencial ≠ conta) |
| M3 Portería y acceso / M4 Paquetería | Consome credencial e emite `access_event`; minuta é a mesma |
| M7 Reservas / M70 Wi-Fi | Elegibilidade por vínculo ativo + política (huésped só se política disser) |
| M8 Cartera / M9 Pagos / M45 Presupuesto / M54 Cobranza | Consome responsabilidade financeira; cuota continua por coeficiente |
| M10 Asambleas | Voto = titularidade ou mandato vigente; ocupante sem poder não vota |
| M16 Documentos | Cofre da evidência; M79 guarda metadado + hash + referência |
| M18 Mudanzas, censos y obras | Handover e censo derivados do vínculo; mudança física é evento M18 |
| M22 Jurídico / M25 Convivencia | Caso e sanção moram lá; M79 só sinaliza (`occupancy_flag`) |
| M72 Trabajadores por unidad | Tipo `trabajador_unidad` do M79 é a identidade; direitos/registro laboral são M72 |
| M74 Notificaciones | Avisos com opt-in por parte; sem opt-in, canal oficial M6 ou nada |
| Check-points QR/NFC | Mesma regra: leitura só pelo app; credencial de acesso ≠ check-point de ativo |

### 4.2 Permissões (`P-*`, uma por linha da matriz)

Modelo: RBAC existente (`memberships.roles`) **+ escopo de unidade/pessoa no banco** (correção P0-3 dos dashboards: policy só por `coproperty_id` não separa residente de cartera alheia). GUCs transacionais: `app.coproperty_id`, `app.user_id`, `app.unit_id` (quando contexto residente), `app.role`. Huésped/visitante **não têm GUC nem sessão**: a credencial é validada pela portería (sessão dela) ou por endpoint público de validação que só responde válido/inválido + janela.

| Código | Permissão-resumo (detalhe = linha da matriz §3) |
|---|---|
| P-01/P-02 | Proprietário lê/escreve vínculos e cartera **da sua unidade**; não residente não lê dado íntimo do ocupante (só tipo, vigência, regularidade) |
| P-03 | Arrendatario opera serviços/visitas da unidade; cartera só se for pagador designado; sem voto sem mandato |
| P-04/P-05 | Huésped/visitante: zero leitura de sistema; só validação da própria credencial |
| P-06 | Familiar: serviços conforme permissão concedida pelo responsável, revogável |
| P-07 | Trabajador de unidade: só própria credencial/horário |
| P-08 | Apoderado: só escopo do mandato vigente; expirou, caiu |
| P-09 | Consejo: agregados + casos + N2; nome de mora/ocupante só papel que exige (tesorero/presidente/revisor) |
| P-10 | Administrador: valida/aprova com segregação; acesso a evidência auditado |
| P-11 | Administradora: só tenants com link `ACTIVE`; traspaso não derruba residente/consejo |
| P-12 | Portería: leitura mínima de credencial; zero financeiro, zero evidência, zero flag |
| P-13 | Vizinho: política vigente + agregados; nunca ocupação identificável de outra unidade |
| P-14 | Plataforma: sem leitura de tenant fora de support session auditada; impersonation de residente proibida |
| P-15 | Contador/revisor: leitura financeira da ocupação, sem documento de pessoa |
| P-16 | Autoridade: nenhuma credencial permanente; entrega pontual registrada pelo administrador |

### 4.3 Tabelas: 10 novas, 5 estendidas, RLS regra C e invariantes

**Catálogo de ramos:** `occupancy_bond_kind` (global, sem `coproperty_id`, somente leitura para `gestiaph_app`): `branch`, `subdivision`, rótulos es-CO, `requires_valid_to`, `requires_authorizer`, `can_vote`, `is_primary_occupancy_candidate` — é onde a taxonomia do Julio vive como dado, e subdivisão nova entra por migration de catálogo, não por texto livre.

**Novas** (todas com `coproperty_id`, `ENABLE + FORCE ROW LEVEL SECURITY`, policies **`TO gestiaph_app`** — regra C, sem exceção; grants mínimos por tabela; FK composta `(id, coproperty_id)` no padrão do schema atual):

| # | Tabela | Conteúdo essencial |
|---|---|---|
| 1 | `occupancy_bond` | `unit_id`, `person_id` (pessoa ou empresa via `person.party_kind`), `branch` (`propietario|inquilino|fuera_de_rama`) + `subdivision` (24, §2.2) validados contra o catálogo `occupancy_bond_kind` (FK composta `(branch, subdivision)`); `branch_exception_reason` obrigatório se `fuera_de_rama`, `status` (11, §2.3), `valid_from/valid_to` (datas locais), `origin`, `authorized_by_bond_id` (quem autorizou), `policy_version_id`, `ownership_pct` (só titularidade), `is_primary_occupancy`, `created_by`, timestamps |
| 2 | `bond_event` | Append-only: transição, ator, motivo, evidência ref, hash-chain ancorada em M34 `audit_log` |
| 3 | `bond_evidence` | Tipo de documento, metadados, hash, referência ao cofre M16, validade, estado de verificação, retenção/anonimização programada |
| 4 | `bond_financial_responsibility` | Por período: pagador primário, % se ambos, quem recebe aviso, responsável por taxa de uso/parqueadero |
| 5 | `representation_mandate` | Mandante, apoderado, escopo (`asamblea`/`tramites`/`cobro`/`judicial`), vigência, evidência (poder) |
| 6 | `occupancy_policy` | Versões da política (§2.7) com `legal_basis_ref` obrigatória e vigência |
| 7 | `access_credential` | Vínculo, tipo (`qr_app/qr_temporal/pin/nfc`), hash do segredo/PIN, janela, usos, escopo de áreas, revogação |
| 8 | `access_event` | Append-only: entrada/saída, credencial, porteiro, hora, acompanhantes, origem online/offline, idempotency key |
| 9 | `occupancy_flag` | Sinalização §2.8: sinais, explicação, estado (`abierto/en_revision/archivado/caso_abierto`), decisão humana |
| 10 | `occupancy_handover` | Entrega §2.5.5: medidores, inventário ref M18, chaves, paz y salvo ref, pendências |

**Estendidas:** `person` (+ `party_kind: natural|juridica`, NIT/representante quando jurídica, mascaramento derivado); `unit_membership` (+ `bond_id`, vira **projeção** mantida por trigger/serviço a partir de vínculos `propietario_*/copropietario/arrendatario/familiar` ativos — consumidores atuais não quebram; escrita direta passa a ser proibida por grant); `visitor_log` (+ `bond_id`, `credential_id`, `unit_id` — minuta única); `unit` (+ destinação para curta conforme regulamento, quando distinta do padrão); cofre de documentos M16 (+ tipo de evidência de ocupação e retenção).

**Invariantes (banco, não só código):**

1. Exclusão temporal: no máximo 1 vínculo `activo/activo_condicionado` com `is_primary_occupancy` por unidade em períodos sobrepostos (`EXCLUDE USING gist` sobre `tstzrange`/daterange).
2. Titularidade ativa soma ≤ 100% por unidade (trigger de validação; = 100% é alerta de qualidade, não trava, por sucessão em curso).
3. `valid_to >= valid_from`; `huesped_temporal` (I7), `comodatario` (I5), `visitante` (F1) e `apoderado` (F3) exigem `valid_to` não nulo.
4. Subarrendatario dentro da vigência do contrato-mãe; huésped dentro da autorização do anfitrião.
5. Credencial só existe para vínculo `activo/activo_condicionado` (ou futura de huésped §2.3²) e morre com ele (trigger de revogação em cascata lógica, evento registrado).
6. `bond_event`/`access_event`: sem `UPDATE`/`DELETE` para `gestiaph_app` (grant), hash-chain verificável.
7. Policy nova **sempre** `TO gestiaph_app` + `FORCE RLS` + teste de policy por tabela (regra C; o helper `copropertyIsolation` precisa emitir o `TO` — conferir contra a migration 0108 já no repo).
8. Escopo de unidade: policy de leitura do residente exige `unit_id = current_setting('app.unit_id')` quando `app.role` é de unidade — IDOR intra-tenant fecha no banco, não só na rota.
9. Nenhuma tabela de M79 guarda preço de arriendo, depósito, dado biométrico ou documento em claro fora do cofre.
10. **Invariantes de ramo:** par `(branch, subdivision)` só existe se estiver no catálogo; `propietario` exige `ownership_pct` (exceto P5/P8 em revisão, com alerta) e pode votar; `inquilino` exige `authorized_by_bond_id`, `ownership_pct IS NULL` e nunca vota sem mandato; `fuera_de_rama` exige `branch_exception_reason`; mesma pessoa não tem vínculo ativo nos dois ramos na mesma unidade salvo exceção §2.0.2.2 registrada; `branch`/`subdivision` são imutáveis após `activo` (troca = novo vínculo).
11. Anonimização por retenção é transição registrada, não delete silencioso; vínculo anonimizado mantém agregados (noites, taxa) sem pessoa.

### 4.4 Contratos Zod (18) — `packages/contracts/src/ocupacion.ts`

`BondBranch` (`propietario|inquilino|fuera_de_rama`) · `BondSubdivision` (24, discriminada por ramo: `z.discriminatedUnion('branch', …)`) · `BondStatus` · `BondOrigin` · `CreateBond` · `BondDetail` · `BondListItem` · `EvidenceUpload` · `FinancialResponsibility` · `MandateCreate` · `OccupancyPolicy` · `PolicyVersionPublish` · `CredentialIssue` · `CredentialValidate` (resposta mínima) · `AccessEventSync` (lote offline idempotente) · `FlagReview` · `ContestationCreate`. Erros tipados reusando `errors.ts` (`bond_conflict`, `policy_forbids_short_stay`, `capacity_exceeded`, `evidence_missing`, `credential_expired/revoked`, `segregation_violation`). Nomes de campo es-CO na API pública do tenant, como o restante dos contratos.

### 4.5 Rotas (25)

Base `/v1/coproperties/:copropertyId/ocupacion` (padrão das rotas atuais; confirmar prefixo real na implementação):

| # | Rota | Quem |
|---|---|---|
| 1 | `POST /vinculos` | Proprietário/arrendatario/admin conforme §2.4 |
| 2 | `GET /vinculos?unitId&branch&subdivision&status` | Escopo por P-*; **ramo é o filtro primário** |
| 2b | `GET /catalogo-ramos` | Catálogo ramo→subdivisões para navegação/filtros das telas |
| 3 | `GET /vinculos/:id` | Idem |
| 4 | `POST /vinculos/:id/evidencia` | Solicitante/admin |
| 5 | `POST /vinculos/:id/aprobar` · 6 `POST /vinculos/:id/rechazar` | Aprovador §2.4, segregação |
| 7 | `POST /vinculos/:id/terminar` · 8 `POST /vinculos/:id/revocar` · 9 `POST /vinculos/:id/suspender` | Humano com papel + motivo |
| 10 | `POST /vinculos/:id/responsabilidad-financiera` | Admin/proprietário |
| 11 | `POST /vinculos/:id/handover` | Admin + partes |
| 12 | `POST /mandatos` · 13 `POST /mandatos/:id/revocar` | Mandante/admin |
| 14 | `GET /politica` · 15 `POST /politica/versiones` | Leitura ampla no tenant; escrita consejo/admin com `legal_basis_ref` |
| 16 | `POST /vinculos/:id/credenciales` (QR/PIN) | Anfitrião/responsável/admin |
| 17 | `POST /credenciales/:id/revocar` | Emissor/admin/portaría supervisor |
| 18 | `POST /porteria/validar` (online) · 19 `POST /porteria/sincronizar` (lote offline) | Portería |
| 20 | `GET /porteria/hoy` (chegadas/saídas do dia, leitura mínima) | Portería |
| 21 | `GET /flags` · 22 `POST /flags/:id/revisar` | Admin/consejo |
| 23 | `POST /contestaciones` · 24 `GET /mis-datos` (direitos Ley 1581 da própria pessoa) | Parte afetada |

### 4.6 Telas por contexto (26) — navegação por ramo

Toda tela de vínculos (T-CON-01/02, T-ADM-01, T-RES-01/02, T-GOB-01) tem a mesma estrutura: **abas/filtro primário `Propietarios | Inquilinos | Fuera de rama`**, filtro secundário por subdivisão do ramo, depois status/vigência. Criar vínculo começa escolhendo o ramo ("¿Es propietario o inquilino?") e só então a subdivisão — o formulário de inquilino pede autorizante e vigência; o de proprietário pede % e evidência de titularidade; o residual pede a justificativa. Contadores por ramo aparecem no cabeçalho da unidade (ex.: "1 propietario · 3 inquilinos · 1 fuera de rama").

| Contexto | Telas |
|---|---|
| Plataforma (3) | T-PLA-01 adoção M79 por tenant (agregado) · T-PLA-02 support session com escopo ocupação · T-PLA-03 retenção/anonimização global |
| Administradora (3) | T-ADM-01 fila de validações multi-conjunto · T-ADM-02 ocupação comparada agregada · T-ADM-03 traspaso: vínculos que sobrevivem ao link |
| Condomínio/admin (5) | T-CON-01 vínculos por unidade · T-CON-02 fila de aprovação/evidência · T-CON-03 política de ocupação versionada · T-CON-04 casos/flags e entregas a autoridade · T-CON-05 handover e acertos pro-rata |
| Portería (role no contexto condomínio) (3) | T-POR-01 validar QR/PIN/documento · T-POR-02 chegadas/saídas de hoje · T-POR-03 minuta e sincronização offline |
| Governo/consejo (3) | T-GOB-01 política e lacunas do regulamento · T-GOB-02 mandatos/apoderados de assembleia · T-GOB-03 contestação N2 e casos |
| Residente/unidade (5) | T-RES-01 minha unidade: quem ocupa · T-RES-02 autorizar arrendatario/huésped/familiar · T-RES-03 credenciais e visitas · T-RES-04 política vigente + meus avisos opt-in · T-RES-05 contestar / meus dados |
| Profissional-condomínio classe C (2) | T-PRO-C-01 contador/revisor: taxa e acertos · T-PRO-C-02 abogado do conjunto: caso com dossiê |
| Profissional-residente classe R (2) | T-PRO-R-01 abogado do residente: defesa no caso do cliente · T-PRO-R-02 contador do residente: responsabilidade do cliente |

Huésped/visitante: **zero telas** (credencial + regras impressas/QR informativo) — é decisão de desenho, não esquecimento.

### 4.7 Seed es-CO (18 cenários, um conjunto demo)

1. Propietario residente solo. 2. Propietario no residente + arrendatario vivienda 12 meses. 3. Copropietarios 50/50, um residente. 4. Arrendatario + familiar + trabajador_unidad. 5. Curta autorizada com RNT, huésped estrangeiro com pasaporte. 6. Curta em copropiedad com política `prohibida` (flag, não bloqueio). 7. Copropiedad `sin_regla_en_reglamento` (registra, não cobra taxa). 8. Transição meio do mês com acerto pro-rata e handover completo. 9. Transição sem handover (pendência visível). 10. Subarrendatario com consentimento. 11. Comodatario (I5) revogado. 12. Empresa arrendataria pessoa jurídica com representante. 13. Apoderado de assembleia vigente + um vencido. 14. Heredero en sucesión. 15. Ocupante de hecho com caso aberto. 16. Visitante recorrente sugerido para conversão. 17. Huésped sem smartphone com PIN, check-in offline sincronizado. 18. Taxa de uso aprovada em ata + contestação N1 pendente sem mora. Cobertura por ramo do seed: proprietários P1/P2/P3/P5/P7 · inquilinos I1/I4/I5/I6/I7/I8 · fora de ramo F1/F2/F3/F4 — subdivisões restantes entram por fixture de teste, não por seed demo.

### 4.8 Testes (46)

**Por parte da matriz (16):** OCU-T01 proprietário residente autoriza e revoga · T02 não residente notificado e solidário · T03 arrendatario sem voto/cartera alheia · T04 huésped sem conta entra e expira · T05 visitante dado mínimo · T06 familiar revogável pelo responsável · T07 trabajador ≠ staff M52 · T08 apoderado fora de escopo negado · T09 consejo agregado sem nome indevido · T10 segregação criar≠aprovar · T11 traspaso mantém residente · T12 portería sem financeiro/evidência/flag · T13 vizinho sem ocupação identificável · T14 plataforma sem leitura fora de support session · T15 contador sem documento de pessoa · T16 entrega a autoridade registrada.
**Cross-tenant / cross-role (10):** T17 vínculo de outro tenant invisível (RLS) · T18 administradora sem link ativo negada · T19 portería de outro conjunto não valida credencial · T20 residente troca `unit_id` (IDOR) → 0 linhas na policy · T21 support session expirada negada · T22 policy nova sem `TO gestiaph_app` falha no teste de regra C · T23 classe C não lê defesa classe R · T24 classe R não lê ocupação de terceiros · T25 mesmo profissional C+R sem vazamento entre engagements · T26 huésped com QR de outra unidade negado.
**Domínio/dinheiro/offline (16):** T27 exclusão de ocupação principal sobreposta · T28 titularidade >100% rejeitada · T29 subarrendo além do contrato-mãe rejeitado · T30 cuota única por coeficiente na transição · T31 acerto pro-rata dias reais · T32 taxa sem `legal_basis_ref` não emite · T33 teto bloqueia credencial, não expulsa presente · T34 no-show não consome noite · T35 QR offline válido + revogação na sincronização · T36 PIN rate-limit/bloqueio · T37 flag não bloqueia acesso nem cobra · T38 contestação suspende mora da taxa · T39 vencimento automático auditado e reversível · T40 anonimização de huésped por retenção mantém agregado · T41 `unit_membership` projeção consistente com vínculo · T42 hash-chain de `bond_event`/`access_event` íntegra e sem UPDATE/DELETE.
**Ramos (4):** T43 par `(branch, subdivision)` fora do catálogo rejeitado no banco e no Zod · T44 inquilino sem autorizante não ativa; proprietário sem % alerta · T45 mesma pessoa nos dois ramos na mesma unidade rejeitada, em unidades distintas aceita · T46 troca de ramo gera novo vínculo e preserva história (inquilino que compra).

### 4.9 Épicos, donos C, estimativa e corte vendável

Estimativa em **sem-equipe** (semana de um time completo C+B+A+Worker da disciplina dona, incluindo testes/seed/docs; não é prazo de calendário nem promessa de slot).

| Épico | Conteúdo | Dono C | Sem-equipe |
|---|---|---|---|
| E-OCU-01 Fundação do vínculo | Tabelas 1–4, RLS regra C + escopo unidade, contratos, rotas 1–11, projeção `unit_membership`, seed 1–4/12 | Database (+SD) | 3,5 |
| E-OCU-02 Portería e credencial | Tabelas 7–8, QR/PIN offline, rotas 16–20, telas T-POR-*, seed 5/17 | FDE (+SEG) | 2,5 |
| E-OCU-03 Política, teto e taxa | Tabela 6, rotas 14–15, taxa no desenho de cobrança, telas T-CON-03/T-GOB-01, seed 6/7/18 | System Designer (+DB) | 3,0 |
| E-OCU-04 Mandato, handover e transição | Tabelas 5/10, rotas 12–13, acerto pro-rata, seed 8/9/13 | Architect (+DP) | 2,0 |
| E-OCU-05 Flag, caso e contestação | Tabela 9, rotas 21–24, integração M25/M22/M74 opt-in, seed 6/15 | Security (+SD) | 2,5 |
| E-OCU-06 Telas dos 7 contextos + privacidade | 26 telas, retenção/anonimização, direitos Ley 1581, seed completo 18 | Design Patterns (+FDE) | 2,0 |
| **Total** | | | **15,5** |

**Corte vendável = E-OCU-01 + E-OCU-02 = 6,0 sem-equipe**: identificar proprietário/arrendatario/huésped com evidência, credencial QR/PIN offline na portería e projeção compatível — é o que um piloto sente na primeira semana. Política/taxa (E-OCU-03) é o primeiro incremento pós-venda porque depende do regulamento de cada conjunto (implantação FDE, não só código).

### 4.10 Migration em fatias na fila viva (sem prometer slot)

Head observado no repo: `0108` (§0.3.2); a fila viva documentada está defasada e **precisa ser reconciliada pela coordenação antes de qualquer slot** — esta spec não reivindica número. Fatias, cada uma um turno da fila, regenerando snapshot a partir da segunda, migration fora do journal até seu turno (vermelho esperado, padrão da fila):

1. **F1** `person.party_kind` + `occupancy_bond` + `bond_event` + RLS regra C + backfill de `unit_membership` existente para vínculos (copropietario→titularidade, residente→`arrendatario` ou `familiar`? — **não presumir**: backfill marca `pendiente_evidencia` com tipo provisório a confirmar pelo administrador; inventar tipo no backfill é falsificar o censo).
2. **F2** Evidência + responsabilidade financeira + projeção `unit_membership` (escrita direta proibida por grant).
3. **F3** Credencial + `access_event` + `visitor_log` estendido.
4. **F4** Política + mandato + handover.
5. **F5** Flag + retenção/anonimização + índices de relatório.

Cada fatia nasce com policies `TO gestiaph_app` (regra C desde a primeira linha, decisão Julio 2026-12-12 sobre o #634) e teste OCU-T22; nenhuma fatia depende de slot específico, só da ordem F1→F5 e de M74 para avisos (sem M74, aviso degrada para canal oficial M6 — não bloqueia F1–F3).

### 4.11 Gate jurídico CO (10 perguntas — antes de prometer ao cliente)

O anexo 02 já fundamenta parte disto (art. 29 solidariedade, linha <30/≥30 dias, 70% para reformar regulamento/destinação turística **[02]**) — o gate abaixo é o que resta confirmar com advogado CO antes de prometer. Isto é desenho de produto, **não assessoria jurídica**. Nenhuma resposta abaixo está presumida no código; onde a resposta muda o desenho, o ponto de variação está nomeado.

| # | Pergunta | Se a resposta for X, muda |
|---|---|---|
| Q1 | Curta temporada em PH residencial: o que decide — regulamento/destinação, norma turística, ou ambos? Sentenças aplicáveis? | `short_stay_mode` e texto de orientação ao consejo |
| Q2 | RNT: quem é o sujeito obrigado (anfitrião, operador, PH?) e a PH pode exigir comprovante? | Evidência obrigatória do tipo 5 |
| Q3 | Registro de huéspedes (TRA ou sucessor): obrigação de quem, quais dados, qual prazo? | B16 sai de expansão; retenção §2.9 |
| Q4 | Taxa de uso por huésped: natureza jurídica válida (uso de zona comum? cuota?) e tetos? | Natureza/IVA da taxa §2.7.2 |
| Q5 | Alcance exato da solidariedade do proprietário pela cuota com unidade arrendada (Ley 675 + Ley 820) | Ordem de cobrança §2.5.4 / M54 |
| Q6 | O que a PH pode exigir do arrendatario (cópia do contrato? dados?) sem invadir o contrato privado | Evidência mínima do tipo 4 |
| Q7 | Sanção por curta não autorizada: processo, tetos (arts. 59–62) e quem decide | Fluxo flag→caso M25 §2.8 |
| Q8 | GestiaPH como responsável/encarregado Ley 1581 por finalidade; registro de bases de dados | Contratos e §2.9 |
| Q9 | Documento de menor/estrangeiro: alguma exigência específica de registro? | Minimização §2.9 |
| Q10 | Empregado doméstico: o que a PH pode/deve registrar sem virar empregadora | Tipo 10 × M72 |

### 4.12 Decisões que são do Julio (não travam o corte vendável)

1. M79 como módulo novo vs. expansão de M1+M18 (recomendação: M79, §4.1).
2. Política padrão de aprovação de huésped: registro com validação posterior (recomendado) vs. aprovação prévia por estadia.
3. B20 imobiliária continua fora do núcleo (blueprint) — confirmar que ocupação não vira porta de entrada dela.
4. B15 integração Airbnb/iCal: prioridade pós-corte vendável ou expansão distante.

---

---

## Apêndice A — Mapeamento das 40 situações do anexo 02 → ramo/subdivisão

| Situações (02) | Ramo → subdivisão |
|---|---|
| S01 dono residente · S02 dono ausente · S03 copropriedade · S04 usufruto · S05 uso/habitação · S06 herança · S07 fidúcia · S08 PJ proprietária | Proprietários → P1 · P2 · P3 · P4 · P4 · P5 · P6 · P7 |
| S09 arrendatario ≥30d · S10 coarrendatários/fiador · S11 subarrendamento/quarto · S12 cessão (= fecha I1, abre I1 novo) · S13 comodato · S14 familiar · S16 curta autorizada · S17 curta não autorizada (= I7/I8 sem autorização → flag §2.8) · S18 co-living · S19 huésped gratuito · S22 comercial · S26 transição meio do mês (§2.5) · S37 contratos de 29 dias (flag) · S38 estudante/paciente · S39 institucional | Inquilinos → I1 · I3 · I4/I9 · I1 · I5 · I6 · I7+I8 · I7/I8 · I9 · I7 · I2 · — · I7 · I10 · I10 |
| S15 empregado residente/cuidador · S20 visitante/prestador · S21 apoderado/operador · S24 ocupação irregular · S25 despejo em curso · S34 embargo/depositário | Fora de ramo → F2 · F1 · F3 (operador = I8) · F4 · F4+caso · F5 |
| S23 unidade vazia/reforma/venda · S27 menor · S28 estrangeiro · S29 deficiência/apoio · S30 divórcio/medida de proteção · S31 promessa/leasing · S32 tempo compartilhado · S33 parqueadero/depósito como unidade · S35 insolvência · S36 morte do ocupante · S40 moradia do porteiro | P2 sem inquilino · I6 contagem · qualquer ramo (documento) · qualquer ramo + mandato/apoio · vínculo conforme ordem judicial · P8 · P9 · vínculo sobre a unidade-parqueadero · estado `en_disputa` · término + handover · F2/staff M52 conforme empregador |

Nenhuma das 40 situações fica sem ramo/subdivisão ou sem regra nomeada — as que são **estado** (S23, S35, S36) ou **atributo da pessoa** (S27–S30) não viram subdivisão nova, para o catálogo não explodir.

*Fim da entrega 03. Nenhum outro arquivo foi alterado. Anexos 01/02 incorporados (Apêndice A); taxonomia de dois ramos do Julio aplicada ao desenho, ao modelo de dados e às telas.*

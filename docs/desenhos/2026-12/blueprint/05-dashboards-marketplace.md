# GestiaPH — Blueprint 05: Dashboards (7 contextos) + Marketplace (2 classes)

> **Reconciliação D20/D21 (2026-12-12):** pagamento protegido com retenção, comissão 10–15% e dispersão a prestador classe residente estão supersedidos pela D20. Chat residente↔prestador permanece na plataforma; contato com o condomínio/administradora é SAC (D21).
> **Decisões D22/D23 (Julio, 2026-12-13):** classe residente sem comissão transacional — lead fee/assinatura fora do app, pagamento por fora com comprovante + confirmação (D23); comissão de insumo B2B só como fatura declarada plataforma→fornecedor, declarada ao consejo, nunca retenção/split sobre pagamento/CxP do condomínio, 0% sobre contrato recorrente, faixa 2–5% "a testar" (D22). Wompi/checkout só para pagamento do condomínio (cuota/fundos/taxas).


**Assinatura:** Design Patterns **C** + FDE **C** (chefes dos times; níveis C/A ativados na leitura, B na síntese)
**Coordenação:** Lume (centro do círculo — `gestiaph-time-papeis.md`)
**Data/base:** 2026-12-12 · `gestiaph-dashboards-relatorio.md` + `../dashboards/` (5 specs) ·
`gestiaph-modulos-relatorio.md` (74 módulos M1–M75 sem M41, 0 completos, ≈27%) ·
`gestiaph-administradoras-servicos-relatorio.md` (88 serviços, 0% completo, 27% parcial operável).
**Idioma:** documento pt-BR; rotas e copy de UI em **es-CO**; código/identificadores em inglês.
**Natureza:** blueprint executável local, pronto para publicar como specs/PRs quando a organização definir
onde as specs vivem. Nenhum PR aberto por esta frente.

> **Tese (DP+FDE):** o GestiaPH não precisa de sete produtos nem de um motor de widgets — precisa de
> **um shell, sete contextos, um padrão de tela/contrato que todo módulo obedece** e das telas que faltam
> sobre o backend que já existe. Hoje há um dashboard de condomínio razoável e quase nada ao redor:
> quem compra (administradora) não se vê no produto, quem opera o SaaS trabalha por SQL/curl sobre
> ~28 rotas prontas, o residente não paga a cuota nem registra visita, e o profissional não tem conta
> em nenhuma das duas classes. Marketplace é a segunda receita, não a primeira: nasce depois de
> residente pagando (M8/M9) e de conta profissional classe condomínio reusando a licitação M43.

## 0. Números crus (barra de progresso)

```
Contextos desenhados     ██████████ 7/7 (plataforma, administradora, condomínio, consejo,
                                      residente, profissional-condomínio, profissional-residente)
Telas v1 vendável        █████░░░░░ 43/97 rotas (≈44%) · ≈36 com backend real · falta 54
Plataforma (alvo total)  █░░░░░░░░░ 2/24 · 12 telas sobre API pronta, zero migration*
Administradora L1        ░░░░░░░░░░ 0/12 (v1: 0/8)
Condomínio L2            ███████░░░ 23/34 (68%) — admin+directorio+documentos+consejo+portería
Consejo/governo          ██████░░░░ 5/8 (2 são shell 501/null)
Residente                █░░░░░░░░░ ~10% do desenho (5 nav, 2 escritas, 0 pagar/visitas/asamblea)
Profissional-condomínio  ███░░░░░░░ ~30% (licitação M43 pronta; conta/contrato/pagamento não)
Profissional-residente   █░░░░░░░░░ ~10% (contrato+cliente M27; backend 0)
Contador multi (sub-shell) ░░░░░░░░ 0/6 · Portería operável: 1 tela de leitura, 0 escrita
Módulos com alguma tela  ██░░░░░░░░ ~17/74 · M74 notificações = gargalo de UX de todos os shells
```

\* Reconciliação honesta: a spec da plataforma conta "11 telas API"; recontando a tabela dela são
**12** (ficha cliente, pipeline, ficha lead, cola onboarding, detalhe corrida, facturas, ingresos/MRR,
incidentes, trabajos, banderas, salud, auditoría de sesiones) + 2 reais + 6 shell + 4 proposta = 24.
Este blueprint usa 12. **Alvo completo ≠ v1:** as specs somam mais que 97 telas (plataforma 24,
administradora 12, residente 14 seções, profissional A/B 9+9); 97 é o recorte **v1 vendável** e é ele
que as ondas (§8) entregam. O resto é expansão nomeada, não dívida escondida.

---

## 1. Brainstorm UX / marketplace — valor × esforço × risco × veredito

Escala: valor/esforço/risco = A alto, M médio, B baixo. Veredito: **AGORA** (onda 0–2), **DEPOIS**
(onda 3+, com gatilho), **NUNCA** (não fazer; registrar para não reabrir sem fato novo).

| # | Ideia | Valor | Esforço | Risco | Veredito e porquê (FDE/DP) |
|---|---|:-:|:-:|:-:|---|
| 1 | Sino + centro de notificações M74 no shell (in-app → push web → WhatsApp oficial opt-in) | A | M | M | **AGORA.** Sem M74 nenhum dashboard "avisa": visita, paquete, cuota e PQRS vencida morrem na tela. É pré-requisito de UX, não enfeite. WhatsApp só oficial (template+opt-in por finalidade, janela Ley 2300); não-oficial arrisca banir o número da administradora. |
| 2 | Contexto explícito no topbar (`escopo + papel ativo`) + troca auditada + banner "viendo conjunto X" | A | B | B | **AGORA.** Quem é admin num conjunto e residente noutro precisa saber "em que chapéu está"; gerente editando o conjunto errado em dinero é o erro clássico multi-sede. Reusa `switch-coproperty` existente. |
| 3 | Bottom-nav móvel (residente: Inicio/Pagar/Visitas/PQRS/Más; prestador B: Inicio/Solicitudes/Agenda/Ingresos/Perfil) | A | B | B | **AGORA.** Residente e plomero vivem no celular Android barato, uma mão, dados pré-pagos. Sidebar de back-office no móvel é o anti-padrão atual. |
| 4 | Modo campo portería: alvos ≥48px, alto contraste, busca de unidade em 1 toque, PIN de staff sem email, minuta offline-first | A | M | M | **AGORA.** Guarda terceirizado, turno 12h, fila de domiciliarios: registrar visita em **<60s** ou continua na minuta de papel. PIN resolve quem não tem email corporativo. |
| 5 | Semáforo de carteira L1 (conjunto saudável some, problema sobe) + drill-down com troca de contexto | A | M | M | **AGORA (onda operativa).** É a tela que vende para a administradora (3–10 conjuntos no piloto). Agregado por conjunto; saldo por unidade fora do L1 por padrão (Ley 1581). |
| 6 | Busca global Cmd-K (`ui/command.tsx` já existe, sem uso) sobre rotas + entidades do escopo | M | B | B | **AGORA.** Barato, mata navegação por tentativa. Em portería/residente a busca é o elemento primário da home. |
| 7 | BFF tipado por shell (`GET /v1/dashboards/{shell}/summary`) aposentando KPI agregado no cliente | A | M | B | **AGORA.** Hoje `/admin` baixa listas e conta no browser; `/plataforma` conta sobre `limit=50` — KPI errado em escala e vazamento de lista nominal. Generaliza o único BFF existente (consejo, com `null` honesto). |
| 8 | Motor de dashboard M14 completo (layout/grants persistidos, widget arrastável) | M | A | M | **DEPOIS.** Layout customizável só depois de existir o que customizar. Fase 1 = catálogo de widgets em código no servidor. Gatilho: demanda real de customização de ≥3 administradoras. |
| 9 | Benchmark entre conjuntos (M75) opt-in, anonimizado com k-mínimo | M | M | A | **DEPOIS.** Valor comercial alto, risco Ley 1581/concorrência idem. Só com projeção revisada por Segurança e opt-in do consejo. |
| 10 | White-label da administradora (marca, plantillas) | M | M | B | **DEPOIS (parcial agora).** Plantillas de comunicação e logo no onboarding: sim, barato. Tema completo por cliente: depois do piloto — cada tema é uma superfície de teste de acessibilidade. |
| 11 | Copiloto IA do administrador (resumo do dia, rascunho de resposta PQRS, acta assistida M57) | M | M | A | **DEPOIS.** Agentes hoje são 100% mock na UI — sair do mock ou sair da nav primeiro (teatro em demo destrói confiança). IA escreve rascunho, humano assina; nunca decide dinero/voto. |
| 12 | QR/enlace de visita compartilhável por WhatsApp (visitante não instala nada), uso único com expiração | A | B | M | **AGORA.** É o fluxo que o residente sente toda semana. QR eterno da unidade: nunca. |
| 13 | Pagamento classe B fora do app (D20/D23): campo de dados de pagamento do prestador + comprovante do residente + confirmação do prestador; disputa registrada sem custódia | A | A | A | **DEPOIS, com a vitrine.** Sem retenção/custódia não há garantia sobre valor retido — a confiança vem de identidade, reseña documentada e mediação com evidência. Wompi/checkout só para pagamento do condomínio. |
| 14 | **Sem comissão transacional classe B** (D23); lead fee/assinatura fora do app; **zero % sobre contrato classe A**, comissão de insumo B2B só fatura declarada (D22) | A | B | M | **Decidido (D22/D23, 2026-12-13), código depois.** % sobre contrato da copropiedad cria incentivo perverso e o consejo rejeita pedágio sobre a cuota; % sobre serviço ao residente/honorário gera resistência ética. Monetizar classe A = plano de conta profissional (+ fatura declarada de insumo). |
| 15 | Reseña só com serviço documentado/concluído (comprovante + confirmação, RN-9) + avaliação mútua + direito de resposta | A | M | M | **AGORA como regra do desenho.** Reseña de vizinho do mesmo conjunto é o ativo de confiança; reseña sem serviço é difamação esperando processo (Ley 1480). Nota só com mínimo de reseñas. |
| 16 | Ranking pago disfarçado / exclusividade de prestador | B | B | A | **NUNCA.** Destaque só rotulado "Patrocinado" (M29). Exclusividade sem volume é promessa vazia e risco de concorrência. |
| 17 | Chat na plataforma residente↔prestador (trilha p/ disputa), contato pessoal só pós-aceite | A | M | M | **DEPOIS (com B2).** Protege os dois lados e é a evidência da disputa (junto do comprovante/confirmação do pagamento por fora, D20/D23); sem trilha, vira só mais um WhatsApp. |
| 18 | Vitrine pública aberta (fora do conjunto, SEO) / catálogo de parceiros M30 / diretório de administradoras M28 | M | M | M | **DEPOIS.** Reusam o padrão opt-in da vitrine B1. M28 quem busca é o consejo, não o residente. Abrir vitrine antes de oferta verificada = prateleira vazia. |
| 19 | Ads dentro do dashboard do residente (M29) | B | M | A | **NUNCA no v1; rever pós-piloto.** Residente já paga cuota; publicidade na home de pagar destrói a confiança que o marketplace precisa. Se um dia, só rotulada e fora dos fluxos de dinero/segurança. |
| 20 | Score de morosidade visível / lista de devedores no dashboard | M | B | A | **DEPOIS e restrito.** Dado sensível: residente vê e contesta o próprio; consejo vê agregado conforme reglamento; nunca ranking público de devedor. |
| 21 | Onboarding assistido com Excel real Siigo/Helisa (.xlsx, mapeo de columnas, quarentena de linhas) | A | M | M | **AGORA.** Import só-CSV reprova no primeiro piloto: a administradora chega com planilha, coeficientes que não somam 100 e parqueaderos como unidades. |
| 22 | Export limpio a Siigo/Helisa (M47) antes do livro interno completo (M13) | A | M | B | **AGORA.** O contador externo não abandona o Siigo por decreto; export que fecha o mês vale mais que livro interno pela metade. Livro vem em seguida recebendo M8/M9. |
| 23 | Tour/checklist de ativação do residente (<5 min no celular, código impresso na portería p/ quem não tem email) | A | B | B | **AGORA.** Adoção do residente é o gargalo silencioso: sem ele, PQRS e cuota continuam no WhatsApp pessoal do admin. |
| 24 | App nativo já (lojas, FCM/APNs, Apple/Google Pay) | M | A | M | **DEPOIS — PWA agora** (§6). Nativo tem zero código e bloquearia pagar/visitas por meses. Gatilho de revisão: citofonía tocando com app fechado / push iOS provados como gargalo em piloto. |
| 25 | Impersonation livre do operador "para ajudar" | B | B | A | **NUNCA.** Act-as somente-leitura, com motivo, TTL, banner no tenant e auditoria que nem o superadmin lê (segregação já no código). Escrita só break-glass estreito e auditado. |

---

## 2. Blueprint dos 7 contextos — um shell, sete contextos

Princípio DP: **não são sete apps**. Um registry de rotas, um `AppShell`, uma biblioteca de componentes;
o que muda por contexto é escopo, papel ativo, densidade e navegação primária. Hierarquia:
plataforma (L0) → administradora (**vínculo**, não pai) → condomínio (tenant RLS) → unidades/residentes;
profissionais transversais em duas classes. Catálogo de 34 papéis e matriz papel × 74 módulos vivem em
`../dashboards/papeis-permissoes-modelo.md` e mandam sobre qualquer tela deste blueprint:
se a tela pede mais que a célula da matriz, a célula vence até decisão registrada.

| # | Contexto | Rota | Quem / pergunta em 10s | Nav primária · densidade |
|---|---|---|---|---|
| 1 | Plataforma | `/plataforma/*` | Operador GestiaPH (5 papéis `platform_*`, MFA): "o SaaS está saudável e vendendo?" | Sidebar própria · desktop, tabelas densas |
| 2 | Administradora | `/administradora/*` | Gerente/contador/soporte L1: "como vai minha carteira e onde intervenho?" | Sidebar portfolio · desktop |
| 3 | Condomínio | `/admin/*` (+`/directorio`, `/documentos`, `/porteria`) | Admin PH/staff/portería: "o que o conjunto precisa hoje?" | Sidebar por departamento; portería = bottom-nav de campo |
| 4 | Consejo | `/consejo/*` | Presidente/consejeros/tesorero/secretario/revisor: "posso aprovar/fiscalizar com confiança?" | Sidebar leitura+voto · linguagem não-técnica |
| 5 | Residente | `/residente/*` | Owner/tenant/household/delegate: "quanto pago, quem vem, onde está meu paquete?" | Bottom-nav móvel-first (5 destinos) |
| 6 | Profissional-condomínio (A/C) | `/profesional/*` (+`/contador/*`) | Advogado/contador/técnico/vigilância da copropiedad: "meus contratos e prazos?" | Sidebar curta por engagement · desktop |
| 7 | Profissional-residente (B/R) | `/prestador/*` | Liberal/serviços do lar/cuidado: "solicitações, agenda e quanto recebo?" | Bottom-nav móvel-first |

Regras transversais de contexto (valem para os 7): topbar mostra `escopo + papel ativo`; trocar
copropiedad/papel/contexto é ação **auditada** e reseta queries (cache isolado por contexto — dado do
conjunto anterior não aparece nem por um frame); deep-link carrega contexto e **nunca troca em silêncio**;
landing por papel para **todo** papel (hoje `sales` cai em `noDashboard`); nenhuma consulta L1 cruza
`coproperty_id` por baixo do RLS (agregado via projeção/views KPI estreitas + drill-down com troca de
contexto); classe B/R **nunca** é membership do condomínio (engagement com a unidade, sem GUC de
copropiedad — a fronteira de isolamento mais crítica do desenho).

### 2.1 Plataforma — telas alvo × existentes (24)

Existentes reais: **2** (`/plataforma` suporte, `/plataforma/clientes`). Backend: ~28 rotas
`/v1/platform/*` testadas (M59 clientes 65%, M60 billing 55%, M61 CRM 70%, M62 onboarding 65%,
M63 ops 60%) sem UI em 5 de 7 seções. O gargalo é frontend + contratos + seed, não backend.

| Grupo | Telas alvo | Estado |
|---|---|---|
| Inicio | Resumen del operador | Shell (agregação M59–M63; `/plataforma` vira redirect p/ `/plataforma/inicio`) |
| Clientes | Lista · Ficha 360° | **Real** · API pronta |
| Ventas | Pipeline · Ficha lead+propuestas (reveal auditado) | API pronta ×2 |
| Provisionamiento | Cola de onboarding · Detalle corrida/checklist | API pronta ×2 (falta rota de lista) |
| Facturación | Facturas/notas crédito · Planes y precios · Ingresos/MRR | API · Shell (preço é placeholder no código) · API |
| Soporte | Sesiones de soporte · Casos/cola | **Real** · Proposta (cruza SAC M33 por link, não funde) |
| Operaciones | Incidentes · Trabajos/colas · Banderas | API pronta ×3 (flags sem consumo evidenciado — auditar antes de dar tela bonita) |
| Observabilidad | Salud · Uso/adopción (M75) · Integraciones (DIAN/Wompi/WA/MQTT) | API · Shell · Shell (mostrar estado honesto do adaptador) |
| Marketplace | Verificación de profesionales · Catálogo/categorías | Proposta ×2 (M27 spec-only; só após decisões §5) |
| Cumplimiento | Auditoría de sesiones · Datos personales/Ley 1581 | API (só `platform_compliance` — nem superadmin lê) · Proposta (depende M34) |
| Sistema | Operadores y roles · Auditoría L0 | Shell ×2 (grant hoje é SQL/seed manual) |

**Fluxos:** venda→provisionamento (`intake piloto → lead → propuesta → won → conta → corrida onboarding
→ shell do tenant com catálogos default → ready → primeira fatura`); faturamento/inadimplência
(plano como dado → fatura → cobrança → grace → suspensão só pelo operator, refletida no cliente como
somente-leitura com caminho de regularização, nunca tela quebrada); suporte auditado (motivo 10–500,
TTL 4h, banner + somente-leitura no tenant, break-glass de escrita separado ≤1h com 2º motivo);
incidentes (health/RED → incidente → status page → retry auditado); verificação marketplace (§5);
cumprimento (trilha append-only → DSAR Ley 1581). Segregação preservada: quem impersona não audita a
própria impersonação; finance fatura e não suspende; sales revela contato (auditado) e não vê billing.

### 2.2 Administradora L1 — telas alvo × existentes (12; v1 = 8)

Existentes: **0**. O papel `director` cai nas telas de um único condomínio. É o maior risco comercial:
quem compra/implanta na Colômbia é a administradora (traz 5–50 conjuntos). Correção = **camada de
carteira** (agregados + drill-down auditado) sobre os shells L2 existentes, não um segundo produto.
Papéis: `director`, contador multi, e papel novo `management_support` (coordinador; reusar `staff`
vazaria operação interna e mistura empregadores). Autoadministrado: camada L1 invisível (1 conjunto,
sem papel L1 → pouso direto em `/admin`, sem seletor).

| # | Rota | Tela | Onda |
|---|---|---|---|
| A1 | `/administradora` | Resumen de cartera (KPIs + semáforo por conjunto) | Operativa |
| A2 | `/administradora/copropiedades` | Mis copropiedades (vínculo, administrador asignado, "Entrar") | Operativa |
| A3 | `/administradora/copropiedades/nueva` | Incorporar copropiedad (wizard + import Excel) | Operativa |
| A6 | `/administradora/operacion` | Operación y escalaciones (PQRS vencidas, OT, plantón) | Operativa |
| A7 | `/administradora/equipo` | Equipo (cobertura, altas/bajas com revogação imediata) | Operativa |
| A4 | `/administradora/finanzas` | Finanzas de cartera (recaudo vs presupuesto, aging, honorarios) | Financeira (pós M8) |
| A5 | `/administradora/contabilidad` | Cierres y obligaciones (matriz conjunto×mês) | Financeira (pós M13/M44) |
| A8–A12 | `proveedores` · `asambleas` · `reportes` · `soporte` · `configuracion` | Contratos marco, temporada ene–mar, transparencia, tickets/integraciones, políticas default | Expansão v1→alvo |

Nenhuma tela L1 edita dado de um conjunto direto — editar é entrar no contexto (banner + auditoria com
`actor_scope=management_company`). Exceções: atribuir equipe (A7) e políticas default (A12), que são
dados da empresa. **Fluxo-chave:** onboarding de condomínio (Excel Siigo/Helisa → mapeo → coeficientes
somando 100 → saldos iniciais assinados pelo contador → convites com opt-in WhatsApp → primeira cuota
em rascunho → go-live). Se a cartera nasce errada, o conjunto volta ao Excel e nunca confia.

### 2.3 Condomínio L2 — telas alvo × existentes (23/34)

Existentes reais (todas leem API, 0 mock no escopo): `/admin` (KPIs PQRS/SAC agregados **no cliente**),
reservas, tareas, plantón, PQRS detalhe, equipo (só convida), intranet, proveedores
invitaciones/ofertas (M43), directorio ×5 (unidades/coeficientes/personas/importar/configuración),
documentos ×2, consejo ×5, portería leitura + intercomunicador LiveKit.
Faltam: `/admin/cartera`, `/admin/pagos`, `/admin/comunicaciones`, `/admin/asambleas`,
`/admin/configuracion`, lista PQRS própria com SLA, remover/suspender membership, e **operar** a
portería (registrar visita/QR/check-in, paquetes registrar/entregar, minuta digital, rondas/pánico).
Personal/mantenimiento: 4 visões filtradas sobre rotas existentes (mis tareas, fechar OT com foto,
reportar novedad, mi plantón) — sem rota nova, com layout de campo.

**Fluxos:** mês financeiro (cuotas por coeficiente × presupuesto → pronto pago/mora configuráveis →
recaudo Wompi na conta **da copropiedad** → settlement → livro → cierre → rendición; cinco mãos:
admin solicita → consejo aprova → tesorero libera → contador registra → revisor dictamina);
portería <60s (§7.4); PQRS com radicado+prazo (§7.4); contratación classe A (§5.1).
Apertar `staff`: hoje vê `/admin` inteiro com KPI de PQRS/SAC — terceirizado vê o mínimo.

### 2.4 Consejo/governo — telas alvo × existentes (5/8)

Existentes: resumen (1 widget real de aprovações M36 + **3 widgets `null`** honestos), aprobaciones
(vota, **não cria** — #536), calendario de obligaciones, rendición (**501**), finanzas/cierre (**501**).
Faltam: `/consejo/asambleas` (convocatoria, quórum por coeficiente, acta), `/consejo/transparencia`
(portal M32), `/consejo/auditoria` (trilha M34 p/ presidente/revisor). Revisor fiscal compartilha o
shell com escrita só em dictamen — independência: nunca empregado da administradora, nunca contador e
revisor da mesma copropiedad. Regra que vende: **consejo fiscaliza e aprova, não opera; admin opera e
solicita, não vota.** Widget `null`≠zero e 501 honesto estão corretos como engenharia e inaceitáveis
como demo comercial — preencher M32/M35 ou esconder da demo, nunca maquiar com fixture.

### 2.5 Residente — telas alvo × existentes (~10%)

Existentes: 5 itens de nav, 2 escritas (criar PQRS; contact-request M27 sem backend). `/residente`
hoje é formulário de PQRS, não home. Zero: pagar, estado de cuenta, visitas, paquetes, asamblea.
Fundação que falta antes da tela: **vínculo com a unidade** (`owner` múltiplos com shares somando
10.000 / `tenant` com vigência e `tenant_pays_fees` / `household` / `delegate` com escopos /
`assembly_proxy` / `unit_worker`) — hoje 1 owner ativo/unidade bloqueia o caso mais comum (pareja
propietaria) e residente depende do vínculo de gestão (traspaso da administradora derruba o condomínio;
autogestão irrepresentável). Capacidade derivada no servidor; sem escopo = sem tela (fail-closed).

| Seção (es-CO) | Rota | Estado |
|---|---|---|
| Inicio (saldo/vencimento, visitas hoje, paquetes, reserva, PQRS, aviso) | `/residente` | ⚠️ existe como formulário PQRS — vira home |
| Mi unidad (coeficiente, pessoas, convidar household/delegate/worker) | `/residente/mi-unidad` | ❌ nem lê a própria unidade (403) |
| Pagos (estado de cuenta, pagar, comprobantes, acuerdo, paz y salvo) | `/residente/pagos` | ❌ M8 sem tabela, M9 sem criar intent |
| Visitas y accesos (pré-registro, QR, autorizados, citofonía) | `/residente/visitas` | ❌ M3 só lista log na portería |
| Paquetes (por recoger com código, histórico) | `/residente/paquetes` | ❌ M4 só bloco na portería |
| Zonas comunes (disponibilidade, reservar, depósito) | `/residente/zonas` | ⚠️ lista sem reservar; backend M7 já cria/aprova/cancela |
| Solicitudes PQRS (radicado, prazo, resposta, satisfação) | `/residente/pqrs` | ⚠️ só cria; **não lê a própria** (invendável) |
| Novedades / Documentos | `/residente/novedades` · `/documentos` | ✅ feed M69 / M16 (audiência deve virar vínculo, não role) |
| Asamblea (convocatoria, poder digital, voto por coeficiente, acta) | `/residente/asamblea` | ❌ M10 só domínio; gate legal p/ voto vinculante |
| Encuestas | `/residente/encuestas` | ❌ backend pronto, tela não — desbloqueio mais barato |
| Prestadores (vitrine B, contratar, avaliar) | `/residente/prestadores` | ⚠️ lista+ficha existem, backend 0 → "no disponible" |
| Notificaciones / Mi cuenta | `/residente/notificaciones` · `/cuenta` | ❌ / ⚠️ só 2FA, sem perfil/preferências/habeas data |

**Fluxos:** onboarding em 3 portas (carga inicial com convite WhatsApp; owner convida com escopos;
código impresso + OTP sem email) com meta <5 min; pagar cuota (pronto pago/mora do reglamento,
comprobante ≠ factura DIAN, saldo só após settlement, lembrete dentro da Ley 2300); visitas/QR;
zonas; PQRS; documentos por audiência de vínculo; asamblea/poder; contratar classe B (§5.2);
paquetes/citofonía diária. Copy que protege: tenant vê "cuota de tu unidad", nunca "tu deuda" quando
a obrigação legal é do owner.

### 2.6 Profissional-condomínio (classe A/C) — telas alvo × existentes (~30%)

Existente: licitação M43 madura (convite por token no fragmento `#`, sobre cerrado, abertura em dupla,
233 testes) — mas **sem conta**: 1 proposta por token, sem histórico, resultado nem volta ao proveedor.
Contador cai no dashboard do consejo (remendo declarado); advogado nem papel tem (M22 0%).
Subtipos com desenho próprio: **A1 jurídico** (expedientes atribuídos, nunca cartera inteira),
**A2 contábil** (contador/revisor, sub-shell `/contador` 0/6: resumen fiscal, cartera, libros,
conciliación, facturación DIAN, exportar Siigo/Helisa), **A3 operação técnica** (OT, preventivo,
evidência foto), **A4 vigilância/aseo** (turnos, novedades, cumplimiento; licença obrigatória).
Alvo `/profesional/*`: Inicio (prazos/pendências), Mis copropiedades (engagements), Convocatorias
(M43 logado), Contratos, Trabajo por subtipo, Facturación y pagos (CxP, retenções, PILA),
Documentos, Mi perfil profesional, Notificaciones/Cuenta (2FA obrigatório A1/A2).
Quem contrata/paga: a copropiedad (admin propõe, consejo aprova por umbral M36, asamblea elege
revisor); paga via CxP/tesouraria com 3 vias (contrato/OT × factura × aprovação) — nunca checkout da
conta de recaudo de cuotas. Contrato marco da administradora: cada conjunto adere com contrato/acta
próprios, **nunca** guarda-chuva misturando NITs.

### 2.7 Profissional-residente (classe B/R) — telas alvo × existentes (~10%)

Existente: contrato Zod + cliente da vitrine M27; backend **0 rotas**; prestador sem conta, perfil,
leads ou reseñas. Subtipos: **B1 liberal pessoal** (abogado/contador pessoal), **B2 lar/reparos**
(plomero, electricista, cerrajero…), **B3 cuidado/rotina** (empleada por días, niñera, cuidador).
Alvo `/prestador/*` móvel-first: Inicio, Solicitudes (sem endereço exato antes do aceite),
Mis servicios (+chat, disputa/mediação), Agenda, Ingresos (comprovantes/confirmações do pagamento por fora; lead fee/assinatura fora do app),
Mi vitrine, Reseñas, Verificación, Notificaciones/Cuenta. A copropiedad não é parte, não aprova e
não responde — mas a portería registra o ingresso e o reglamento pode exigir registro de prestador
recorrente (M72). Telefone/email pessoais nunca públicos: contato só pela plataforma até o aceite.

---

## 3. Padrões de UI/contrato que todo módulo segue (Design Patterns C)

Isto é a parte que impede 74 módulos de virarem 74 produtos. Módulo novo que não passa neste checklist
não está pronto, mesmo com teste verde. Dono da conformidade: DP; dono do contrato: Integrações/API.

### 3.1 Shell, navegação e componentes (UI)

1. **Registry é a fonte única**: toda rota app declara `shell`, `roles` explícitos, `nav{group, order
   único}` em `features/registry.ts`; sidebar, breadcrumb, SectionTabs e gate derivam dele. Mata as
   listas paralelas atuais (`sections.ts` ×3, uma omitindo rota existente) e a colisão de `order`
   (4 itens `order:5` em administracion). Teste de unicidade de `order` por grupo + todo papel tem landing.
   Rota sem `roles` = aberta a qualquer logado no cliente — proibido; backend continua sendo a autoridade.
2. **Um componente por conceito**: um `StatCard` (com `scope`, `as_of`, drill-down), um `ChartCard`
   ECharts (presets já têm tema/formatadores es-CO), `DataTable`, `PageHeader`, `StateMessage`.
   Hoje: 3 componentes de KPI, ECharts **e** Recharts no bundle — promover um, remover os outros.
   Gráfico sempre com tabela alternativa/resumo textual (acessibilidade).
3. **Estados honestos, vocabulário único**: `loading | empty | error | forbidden | not-available |
   pending`. Widget sem dado = `null`/`unavailable`, **nunca zero nem fixture**. Mock rotulado não vai
   para demo comercial (agentes M42: sair do mock ou sair da nav). Erro de API traduzido por **código**
   em es-CO, nunca texto do servidor.
4. **Densidade por contexto**: desktop denso (plataforma/administradora/contador), leitura+voto
   (consejo), campo ≥48px alto contraste (portería/staff), móvel-first bottom-nav (residente/prestador B).
   Mesmo componente, densidade parametrizada — não fork de componente por shell.
5. **i18n es-CO sem exceção**: tudo em `locales/es-CO/<area>.ts` (migrar `proveedor/strings.ts` e
   `auth/strings.ts`); moeda/data via `Intl` es-CO + `America/Bogota`; sem COP hardcoded; rotas es-CO
   congeladas (`/administradora`, `/contador`, `/plataforma` — corrigir docs DB-A/DB-B invertidos e
   rotas em inglês `/director|/platform`).
6. **Acessibilidade como aceite**: skip-link, foco visível, alvos ≥44px (≥48px campo), `aria-current`,
   axe no e2e por shell, PQRS em cards no móvel (não tabela larga), fonte grande e 1 ação por tela no
   pagamento (residente idoso).
7. **Ação destrutiva = diálogo + `reason`** (10–500 chars, padrão já existente em suspend/support);
   escrita que afeta cliente/tenant sempre com motivo auditável. Confirmação nunca é só cor.
8. **Busca e notificações são do shell, não da feature**: Cmd-K por escopo + sino M74 com deep-link
   para a tela dona; feature não inventa sino próprio nem busca própria.

### 3.2 Contrato, dados e eventos (contrato)

1. **Contrato Zod antes da rota** em `packages/contracts`, consumido por API **e** web (hoje a web
   importa 12/27 módulos e redefine schema local em 3 features — proibido). OpenAPI catalogado no mesmo
   PR; ratchet de inventário sem regressão. Drift de papel é P0: `supervisor_seguridad` fora de
   `COPROPERTY_ROLE_IDS` quebra o parse da sessão inteira — teste de paridade de todos os papéis.
2. **BFF por shell, não agregação no cliente**: `GET /v1/dashboards/{shell}/summary` +
   `.../widgets/{widgetId}`, envelope `{widget_id, scope, value, currency?, as_of, drilldown_href,
   state: ok|pending|unavailable}`. Grant por (shell, widget, papel, escopo) **no servidor** —
   esconder na UI não é controle. Motor M14 persistido é fase 2 (§1 #8).
3. **Dinheiro e coeficiente**: centavos `bigint`, coeficiente em micro-unidades/shares bp; preço,
   comissão B2B declarada (D22; classe residente sem comissão transacional, D23), pronto pago, mora e umbrais são **dado configurável** (por copropiedad/categoria/país),
   nunca constante no código (preço placeholder M60 é o anti-exemplo).
4. **Criação idempotente** (`Idempotency-Key`) em toda escrita que pode repetir (intent de pago,
   visita, paquete, contact-request, webhook) — retry com rede ruim não duplica. Paginação/filtro
   server-side em toda lista; lista nominal nunca alimenta KPI.
5. **Evento só com consumidor nomeado**: outbox M73 `modulo.entidade.acao.v1`; consumidor padrão é
   M74. Evento sem consumidor e domínio órfão (testado sem tabela/rota/tela/seed) são o padrão de
   falha dominante da auditoria — módulo novo nasce com a fatia vertical inteira ou não nasce.
6. **RLS regra C sem exceção**: tabela tenant com `coproperty_id`, `ENABLE+FORCE`, policy nova já
   `TO gestiaph_app` (helper corrigido — hoje gera `TO public`, 156/160 fora da regra, varredura #634),
   PK/FK compostas `(coproperty_id, id)`, cross-tenant probe por tabela nova. Tabelas de
   unidade/dinheiro/PII ganham predicado de papel/unidade/engagement em policy, não só GUC de
   copropiedad. Classe B/R: transação **sem** GUC de copropiedad.
7. **Seed demo idempotente no mesmo PR** (rodar 2× sem mudar), es-CO, IDs estáveis, parecendo
   copropiedad real (mora, PQRS vencida, conjunto saudável × em problema) — tela sem seed não está
   pronta; demo com "Dev A/B/C" e tela vazia de plataforma é inaceitável para vender.
8. **Testes do padrão**: contract tests, DB gated cross-tenant/cross-papel (403 p/ papel errado +
   `mfa_required` em L0), e2e Playwright do fluxo ponta a ponta, axe. Aceite por tela = rota + papel +
   contrato + seed + teste + copy es-CO + estado vazio/erro.
9. **Realtime com parcimônia**: SSE por shell p/ evento operacional (visita chegou, paquete, PQRS
   vencida) alimentado por M73→M74; polling curto só em portería como ponte; LiveKit cobre
   citofonía/asamblea; widget de integração mostra `ok|degraded|not_configured`, nunca número inventado.
10. **Doc viva**: quem muda comportamento atualiza spec/ADR no mesmo PR; spec §9/status defasado
    (≥15 specs dizem `spec-only` onde já há código) é defeito, não detalhe.

### 3.3 Estrutura de feature (onde o código mora)

`apps/web/src/features/<contexto>/` com `routes.ts` (registry), `pages/`, `api.ts` por seção
(consumindo `@gestiaph/contracts/*`), locales próprios; API em `apps/api/src/modules/<modulo>/` com
contrato → rota → policy → seed → teste na mesma fatia. Um dono por arquivo/PR por vez; fila de
migrations um turno por vez (0106 #514 → #659 → #634 ~0107 → núcleo M74 → …), slot confirmado no
journal, snapshot regenerado a partir do segundo da fila.

---

## 4. Marketplace — desenho comum

Marketplace não é um módulo: são **três superfícies** sobre o mesmo padrão de catálogo opt-in —
vitrine classe B (M27, residente contrata), contratação classe A (M43/M24, copropiedad contrata) e,
depois, diretório de administradoras (M28) e catálogo de parceiros (M30). A fronteira que manda é
**quem contrata, quem paga, quem responde e que dados o profissional pode ver** — opostos nas duas
classes. Misturar num "marketplace de proveedores" genérico é como nascem vazamento e conflito.

| Dimensão | Classe A/C — atende condomínios | Classe B/R — atende residentes |
|---|---|---|
| Contratante / pagador | Copropiedad (NIT), via admin+consejo; CxP, factura DIAN, retenções fiscais, PILA | Pessoa/unidade; residente paga o prestador **por fora do app** (dados de pagamento + comprovante + confirmação, D20) |
| Descoberta | Licitação/convite M43, diretório B2B, indicação da administradora | Vitrine M27 no conjunto + busca por zona |
| Vínculo | Contrato com vigência, pólizas, SLA; ou nomeação/eleição | Serviço pontual/recorrente; sem vínculo laboral com a plataforma |
| Dados | Escopado à copropiedad e à função (engagement) | Só o que o residente compartilhar; **zero** dado da copropiedad |
| Comissão | **0%** sobre o contrato/CxP; insumo B2B só fatura declarada plataforma→fornecedor 2–5% "a testar" (D22); plano de conta profissional | **Sem comissão transacional** (D23); lead fee/assinatura fora do app |
| Reputação | Avaliação institucional (admin+consejo), agregada opt-in B2B | Reseñas de vizinhos, só com serviço documentado (RN-9) |
| Disputa | Contratual: admin→consejo→cláusula; plataforma registra, não arbitra | Mediação da plataforma com evidência (chat/comprovante), sem custódia nem valor retido |
| Receita GestiaPH | SaaS + plano profissional + fatura declarada de insumo | Lead fee/assinatura fora do app (segunda receita, pós-piloto) |

## 5. Marketplace — comissão, verificação, reputação, disputa, conflito

### 5.1 Classe A/C (profissional-condomínio)

- **Comissão (D22, Julio 2026-12-13):** zero % sobre o contrato recorrente e nunca
  retenção/split sobre pagamento/CxP do condomínio. Comissão de insumo B2B só como
  **fatura declarada plataforma→fornecedor**, declarada ao consejo, faixa 2–5% "a testar".
  A plataforma pode cobrar do prestador um plano de conta (licitações, perfil, alertas de
  vencimento) — nunca % escondido do contrato da copropiedad. Sem exclusividade; destaque
  só rotulado.
- **Verificação documental por tipo, com validade** (`verified_until`, alerta 30/15/5 dias via M44):
  pessoa jurídica (NIT/RUT, cámara de comercio <30 dias, representante legal, póliza de
  cumplimiento/RC, aportes PILA/parafiscales, antecedentes); advogado (tarjeta profesional vigente,
  sem sanção disciplinar); contador/revisor (tarjeta Junta Central de Contadores); vigilância
  (licença Superintendencia); ascensores (certificação técnica). Documento vencido suspende novos
  contratos. Validação inicial **manual assistida** com fila na plataforma (tela L0 §2.1); automação
  em registros oficiais é expansão. Fonte, data e revisor de cada verificação ficam auditados (M34).
- **Contratação:** 3 vias, 1 trilha — licitação M43 (sobre cerrado → abertura em dupla → avaliação →
  adjudicação → contrato M24/M16), direta abaixo do umbral com cotizações registradas, nomeação com
  acta. Contrato com vigência, SLA, pólizas, confidencialidade e habeas data (encargado de
  tratamiento); renovação com comparativo; terminación com acta de entrega (livros, expedientes e
  senhas DIAN são da copropiedad).
- **Reputação:** avaliação institucional ao fechar contrato/OT relevante; visível a outras
  copropiedades só agregada e com consentimento (opt-in B2B); negativa exige contraditório (resposta
  anexada). **Disputa:** canal dentro da plataforma (não WhatsApp do admin); escala contratual;
  plataforma dá trilha, não é parte nem árbitro.

### 5.2 Classe B/R (profissional-residente)

- **Comissão e pagamento (D20/D23, Julio 2026-12-12/2026-12-13):** pagamento de terceiro
  **nunca pelo app** — sem checkout, sem Wompi com retenção, sem escrow/custódia nem dispersão
  ao prestador. Fica só o campo de dados de pagamento informado pelo prestador (Nequi,
  Daviplata, chave Bre-B, conta ou QR); o residente paga por fora, registra o comprovante e o
  prestador confirma. **Sem comissão transacional** sobre serviço ao residente (B1/B2/B3);
  monetização da classe residente = **lead fee/assinatura fora do app**, sem % de honorários.
  Prestador emite factura/cuenta de cobro conforme regime; tratamento fiscal do lead
  fee/assinatura validado com contador antes do lançamento (gate fiscal).
- **Verificação proporcional ao risco:** base p/ todos (identidade cédula+selfie/liveness ou assistida,
  telefone/WhatsApp verificado, antecedentes com consentimento Ley 1581, termos/conduta no conjunto);
  B1 exige tarjeta vigente sem exceção; B2 certificação quando existir (ex. RETIE) + seguro RC opcional
  com selo; B3 antecedentes reforçados + 2 referências (entra em casa com crianças/idosos). Empregada
  doméstica: plataforma **não** é empregadora — guia/calculadora de obrigações do residente (PILA,
  prima) como conteúdo, não folha na v1. Re-verificação anual; denúncia grave suspende a vitrine
  preventivamente com devido processo (aviso, descargos, decisão registrada).
- **Contratação:** solicitação (descrição/fotos/data) → cotização fechada (valor, alcance, prazo,
  garantia) → aceite → agendamento → código de ingresso na portería (visita tipo servicio) → execução
  → confirmação bilateral. Cancelamento/no-show com política exibida antes. Recorrente vira assinatura
  pausável. Copy obrigatória: "GestiaPH conecta; el contrato es entre tú y el prestador; el pago
  es directo entre ustedes, fuera de la app" (D20/D23) — a plataforma não assume custódia nem
  garantia sobre o valor pago por fora.
- **Reputação:** reseña só após serviço documentado/concluído com comprovante + confirmação (RN-9), avaliação mútua (residente também é
  avaliado), nota agregada só com mínimo de reseñas, moderação com direito de resposta, ranking por
  relevância+reseñas documentadas (pago só rotulado "Patrocinado").
- **Disputa sem custódia:** chat na plataforma como trilha; mediação com evidência (fotos
  antes/depois, comprovante, confirmação) e acordo registrado (refazer, desconto ou reembolso
  **direto do prestador ao residente, por fora do app**) — não há valor retido para congelar
  nem liberar, e a plataforma não garante o valor pago por fora, dito antes do aceite.
  Estados mínimos: `solicitado → cotizado → aceptado → en_curso → completado | en_disputa →
  resuelto(acordo registrado)`, toda transição auditada e notificada via M74.

### 5.3 Mesmo profissional nas duas classes — sim, identidade única, vínculos isolados

Vai acontecer toda semana (contador do conjunto faz a renta de 20 residentes; empresa de mantenimiento
atende o conjunto e os apartamentos). Proibir gera conta duplicada e WhatsApp. Desenho:

```
person_identity (1 por pessoa/empresa, verificada 1 vez)
├── professional_profile A (institucional) → engagement A × N copropiedades (contrato, role escopado)
├── professional_profile B (vitrine)       → service_job B × N residentes (pagamento por fora, D20/D23)
└── resident_link × N unidades             (ele também pode morar num conjunto)
```

Regras invioláveis (dono: Segurança): **(1)** contexto ativo explícito na UI ("Actúas como: Contador —
Conjunto X" × "Prestador — tu vitrine" × "Residente — Apto 501"), trocar troca o dashboard inteiro;
**(2)** dados não atravessam (cartera/expedientes A invisíveis em B; reseñas B não alimentam avaliação A;
copropiedad não vê clientes pessoais; residente não sabe que ele é advogado do conjunto salvo declaração
no perfil B); **(3) conflito de interesse declarado e bloqueado onde importa** — advogado da
copropiedad não é contratado via plataforma por residente **contra** essa copropiedad (sistema bloqueia
o match e sugere outro); contador ≠ revisor da mesma copropiedad (constraint); quem avalia licitação
não é prestador dela; declaração renovada por contrato; **(4)** verificação reaproveitada, autorização
não (cada engagement concede acesso novo, escopado, revogável, com `valid_to` obrigatório);
**(5)** dinheiro separado (CxP A × pagamento direto residente→prestador fora do app B, nunca compensar nem passar pela plataforma); **(6)** suspensão por classe
(sanção de tarjeta suspende as duas; disputa B grave suspende a vitrine sem derrubar automaticamente o
contrato A, com alerta à copropiedad só se fato relevante — desenho com asesor, habeas data).
Tecnicamente: identidade/perfil cross-tenant com leitura pública só de campos de vitrine opt-in;
engagement/job escopados com RLS regra C; classe B **sem** `memberships` e sem GUC de copropiedad —
admin vê o ingresso na portería, não preço/chat do job.

---

## 6. PWA vs nativo — decisão e gatilhos

**Recomendação DP+FDE: PWA instalável agora** (manifest + service worker + Web Push/VAPID, que a API já
tem) para residente, prestador B e campo (portería/staff); desktop web para plataforma/administradora/
contador/consejo. Apps nativas têm **zero código** e bloqueiam M15/M66/M74 — esperar loja atrasa
pagar/visitas por meses sem mudar o desenho: shell, contextos, contratos e componentes são os mesmos,
muda o contêiner.

| Critério | PWA agora | Nativo depois |
|---|---|---|
| Time-to-piloto | Sem loja, atualização imediata, 1 codebase | Revisão de loja, 2 pipelines, versionamento lento |
| Push | Web Push onde suportado; WhatsApp oficial cobre o resto | FCM/APNs confiável, incl. iOS |
| Citofonía (M15) | Atende com app aberto; tocar fechado é o ponto fraco | Push de chamada (CallKit/ConnectionService) |
| Pagamento (só do condomínio: cuota/fundos/taxas, D20) | Wompi/PSE/Nequi/Bre-B no fluxo web | + Apple/Google Pay |
| Campo/offline | Service worker + fila local p/ minuta/OT | Offline mais robusto, sensores M66 |
| Custo de manutenção | 1 superfície | +1–2 superfícies p/ sempre |

**Gatilhos objetivos para abrir o épico nativo** (wrapper Capacitor ou RN, decisão então): citofonía
perdida com app fechado medida em piloto; push iOS como causa comprovada de não-adoção; exigência de
loja de uma administradora âncora. Nunca bloquear residente pagando/operando esperando nativo.
Pré-requisitos da PWA que não podem ficar para depois: ícones/manifest es-CO, tela de instalação
contextual (após 1º pagamento/visita, não no 1º acesso), cache de shell sem cachear dado de tenant,
fila offline só para escrita de campo idempotente (minuta, OT, visita) com resolução de conflito visível.

---

## 7. Specs resumidas das lacunas P0/P1 de tela

Ordem interna respeita: higiene sem migration → fila #514/#659/#634 → fundação de papéis/vínculos →
M74 núcleo → telas. Slot de migration é ordem relativa, renumerar no turno, um por vez.

### 7.1 P0 — Plataforma sobre backend pronto (maior valor/esforço do blueprint)

- **Escopo:** 12 telas API (§2.1) + Inicio/resumo + seed L0 + modo suporte completo (banner,
  somente-leitura, encerrar sessão, break-glass). Fora: motor M14, agentes M64, vitrine pública,
  planos com migration (onda seguinte), verificação marketplace e DSAR (dependem decisões/M34).
- **Contratos:** completar `platform-clients`, criar `platform-billing|onboarding|compliance|system`
  (hoje só `platform-ops|sales`); rotas sem migration: `GET /onboarding/runs`, `GET /ops/incidents`,
  `GET /ops/flags`, `GET /platform/summary` (filtrado por papel), `GET /support-sessions/active`,
  `POST /support-sessions/:id/end`. UI consome `platform_roles[]` (hoje ignora 4/5).
- **Permissões:** matriz por seção da spec da plataforma; MFA sem exceção; escrita que afeta cliente
  exige `reason`; testes cross-role (403 p/ 4 papéis errados + `mfa_required`); compliance lê auditoria,
  operator não lê a própria.
- **Seed:** 5 operadores (1/papel), 6 clientes (ativo/trial/suspenso/inadimplente), pipeline em cada
  estágio, 2 corridas (1 travada), faturas pagas/vencidas + nota crédito, 1 incidente, flags, sessões
  encerradas p/ compliance.
- **Aceite:** operador vende→provisiona→fatura sem SQL/curl; suporte entra em tenant só com banner +
  somente-leitura e compliance vê a trilha; nenhuma tela mostra KPI agregado no cliente.
- **Dono:** DP (telas/padrão) + INT (contratos) + SEG (break-glass) + FDE (seed). **Dependência:** nenhuma migration.

### 7.2 P0 — Administradora L1 (operativa já, financeira depois do dinheiro)

- **Escopo onda operativa:** A1/A2/A3/A6/A7 + papel `management_support` + fundação de vínculos
  (`management_membership`, atribuição de conjuntos, desacoplar residente/consejo do vínculo de gestão,
  autogestão representável, check de papéis incl. `supervisor_seguridad`, remover/suspender membership).
  **Onda financeira:** A4/A5 só depois de M8/M13 — L1 financeiro antes do dinheiro é dashboard bonito
  sobre `null`.
- **Dados/contratos:** sem tabela de negócio nova no MVP operativo; projeções agregadas por
  `(management_company_id, coproperty_id, período)` populadas dentro do contexto de cada copropiedad e
  lidas com escopo L1 (views KPI estreitas `SECURITY DEFINER` revisadas por Segurança — superfície
  cross-tenant mais sensível do desenho); `contracts/portfolio.ts` (`GET /v1/portfolio/coproperties|summary`)
  + BFF `dashboards.ts`. Agregado por conjunto; saldo por unidade fora do L1 por padrão.
- **Seed:** `director` na administradora demo com 2 conjuntos (1 saudável, 1 com mora/PQRS vencida/
  cierre atrasado) + `management_support` só num deles — a demo mostra o semáforo, não 3 conjuntos iguais.
- **Aceite:** gerente vê A1 correto, entra no conjunto em problema com banner, volta à carteira;
  gerente da administradora X não vê conjunto da Y nem por widget (cross-tenant); troca limpa cache.
- **Dono:** SD+DB (modelo/RLS) + SEG (views KPI) + DP (telas) + FDE (onboarding Excel/piloto 3–10 conjuntos).

### 7.3 P0 — Residente pagar/visitas (o dashboard que vende)

- **Escopo:** fundação `unit_link` (§2.5) → Inicio real → Pagos completo (estado de cuenta itemizado,
  pronto pago/mora configuráveis, pagar Wompi/Bre-B, acuerdo, paz y salvo) → Visitas/QR + Paquetes +
  Mis PQRS com leitura própria. Encuestas (tela sobre backend pronto) e reservar zonas pela web entram
  na mesma onda por serem baratas.
- **Dados/contratos:** M8 persistido (`billing_charge|ledger_allocation|payment_agreement` +
  `billing_policy`), M9 criar intent/settlement sobre `payment_intents` existente (estender rail, não
  tabela paralela); `contracts/cartera.ts|payments.ts|unit-links.ts`; `GET /v1/me/units`,
  `GET /v1/me/units/:id/statement`, `POST /v1/payments/intents` (valor derivado dos cargos,
  Idempotency-Key), webhook→settlement→alocação idempotente. M3 `visit|visit_event`, M4 `parcel` com
  estado+OTP. Lembrete de cobrança só via M54 (janela Ley 2300 + log) e M74 (opt-in).
- **Permissões:** statement só owner/delegate `view_statement`/tenant com `tenant_pays_fees`; terceiro
  pagando por outro não vê statement; revogar vínculo corta acesso na requisição seguinte (sessões e
  QRs derivados revogados).
- **Seed:** unidade com 2 owners 60/40, tenant que paga cuota, household, delegate só `pay_fees`,
  unit_worker; 3 meses de cuotas (paga/pronto pago/mora), extraordinaria com acta, acordo vigente,
  visita hoje, paquete por recoger, PQRS em curso com prazo.
- **Aceite FDE:** residente ativa <5 min, vê "cuota vence el 10, pronto pago hasta el 5", paga e o
  saldo só muda após settlement ("pago en verificación" honesto); webhook duplicado não aloca 2×;
  visita pré-registrada entra em <60s; PQRS mostra radicado+prazo sem ligar para a administração.
- **Dono:** DB+INT (M8/M9) + SD (vínculo/telas) + FDE (fluxo/copy) + DP (padrão móvel).

### 7.4 P0/P1 — Portería operável + PQRS completa

- **Portería (P0):** transformar `/porteria` de leitura em operação — registrar visita (pré-registro
  QR ou na hora: documento/placa/foto opcional, unidade, anúncio por intercom/WhatsApp, check-in/out),
  paquetes (registrar com foto da etiqueta → aviso → entrega com código/firma → lembrete 72h),
  minuta digital (novedades, passagem de turno assinada pelos dois guardas, imutável após fecho,
  exportável), pânico→plantón, rondas M21 (P1), PIN de staff + sessão de dispositivo revogável.
  Contratos `porteria.ts|paqueteria.ts`, criação idempotente, leitura de personas mínima (nome+unidade),
  consejo/gerente só estatística (nunca quem visita quem). **Aceite:** visitante sem pré-registro em
  <60s cronometrado em dispositivo modesto; pacote gera aviso M74; turno exige as duas assinaturas.
  Dono: SD+FDE (+SEG no PIN/minuta).
- **PQRS (P0 leitura própria; P1 SLA/resposta):** solicitante+unidade no modelo, residente lê/acompanha
  a própria, radicado + **fecha de vencimiento visível** por tipo, histórico append-only, resposta
  dentro do sistema (resposta no WhatsApp pessoal destrói o expediente), anexos/foto, reabertura,
  satisfação ao fechar, escalação automática admin→soporte L1→gerente, export do expediente p/
  alcaldía/Inspección de Policía, PQRS de manutenção vira OT sem perder o radicado, denunciante de
  convivencia protegido. Escrita de soporte L1 com `actor_scope` auditado. **Aceite:** vencimento à
  vista em `/admin/pqrs` e na home do residente; export completo em 1 clique; nenhuma PQRS fecha sem
  resposta fundamentada. Dono: SD (+DB no modelo, FDE no prazo/export).

### 7.5 P1 — Restante nomeado (não esquecer, não antecipar)

Plataforma: planos/assinatura como dado + inadimplência completa, CRUD de grants auditado, observabilidad
de uso M75, integraciones honesto. Condomínio/consejo: comunicaciones M6 com entrega/recibo, asambleas
M10 (pós-gate legal), transparencia M32, auditoria M34 em tela, criar aprovação M36, agentes sair do
mock. Profissional A: conta+engagement reusando M43 → trabalho por subtipo (M22 jurídico, M13 contador,
M11 OT/CxP) após M34/M36. Profissional B: vitrine com backend (ligar telas existentes, tirar
"no disponible") em paralelo à conta A; contratação com pagamento por fora (comprovante + confirmação, D20/D23) e disputa sem custódia.
Transversal: M74 WhatsApp oficial + preferências, busca Cmd-K, unificar KPI/ECharts/tabs/order,
strings p/ locales, landing p/ todo papel, seed realista por papel/classe.

---

## 8. Épicos, ondas, dono e aceite

Telas contam **rotas novas ou refeitas** do recorte v1 (97); "refeita" = home do residente, portería
operável e PQRS, que existem como casca. Ondas respeitam dependências e a fila de migrations; onda não
começa com a anterior vermelha em aceite.

| Onda | Épico | Telas | Dono (C assina) | Aceite (resumo mensurável) |
|---|---|---:|---|---|
| **0 — Higiene** (sem migration) | E1 Padrão DP: drift `supervisor_seguridad`, KPI/ECharts/tabs/order únicos, `roles` em toda rota, landing p/ todo papel, strings→locales, tela M17 encuestas (residente+admin), criar aprovação M36 | 3 novas + correções | DP + INT | Paridade de papéis testada; 1 KPI, 1 lib de gráfico; sales/support/finance/compliance têm landing; encuesta votável ponta a ponta |
| **1 — Plataforma + fundação** | E2 Plataforma sobre backend pronto (§7.1; recorte v1 de 10 das 13 telas API+Inicio, 3 restantes na onda 5) · E3 Fundação papéis/vínculos (check, desacoplar residente da gestão, `management_membership`, `unit_link`, revogar membership) · E4 M74 núcleo (in-app+push web+preferências) | 10 plataforma · 2 conta/preferências | DP+INT+SEG · SD+DB+SEG · INT | Operar SaaS sem SQL; traspaso não derruba residente; sino funciona nos shells existentes |
| **2 — Operação diária** | E5 Portería/PQRS (§7.4) · E6 Residente operar (Inicio, visitas, paquetes, mis PQRS, zonas reservar) · E7 Administradora operativa A1/A2/A3/A6/A7 (§7.2) | 6 portería/campo · 6 residente · 5 administradora | SD+FDE · SD+FDE+DP · SD+DB+SEG | Visita <60s; PQRS com prazo visível; gerente vê semáforo e entra com banner; import `.xlsx` real no piloto |
| **3 — Dinheiro** | E8 Residente pagar (§7.3) + admin cartera/pagos · E9 Administradora financeira A4/A5 + contador C1–C4/export Siigo · E10 Consejo preencher (widgets M32/M35, transparencia) | 4 residente/admin · 2 L1 + 4 contador · 2 consejo | DB+INT+FDE · DB+INT · SD+DB | Cuota→pago→settlement→estado de cuenta sem duplicar; contador fecha/exporta sem Excel paralelo; nenhum 501/null em demo |
| **4 — Profissionais** | E11 Conta+engagement classe A (M43 logado, contratos, facturación, perfil; contador C5/C6) · E12 Vitrine B com backend + prestador básico (inicio/solicitudes/vitrine/verificación) | 6 prof-A · 4 prestador B (+2 vitrine ligadas) | SD+SEG+INT · INT+FDE | Resultado de licitação volta ao proveedor; documento vencido suspende; residente vê só quem optou pelo conjunto; contato sem consentimento não revela telefone |
| **5 — Marketplace completo + expansão** | E13 Contratação B + pagamento por fora c/ comprovante/confirmação + reputação/disputa sem custódia (§5.2) · E14 Expansão alvo (plataforma planos/sistema/marketplace-verificação, L1 A8–A12, asambleas, M75 uso, M28/M30) | 5 prestador B completo · restante do alvo (>97) | INT+FDE+SEG · donos por seção | Nenhum pagamento a terceiro no app; comprovante + confirmação registrados; sem comissão transacional (D23); e2e solicitar→cotizar→pagar por fora→executar→avaliar |

**Leitura das ondas (telas v1, só rotas novas; refeitas como home do residente e portería operável
não contam como rota nova):** 43 existentes → onda 0: +3 = 46 → onda 1: +12 = 58 → onda 2: +17 = 75 →
onda 3: +12 = 87 → onda 4: +10 = 97 (**v1 vendável completa**, falta 54 entregue) → onda 5: alvo completo das specs (plataforma 24, L1 12,
residente 14 seções, profissional A/B 9+9) + marketplace transacional. Se uma onda atrasar, corta-se
expansão da onda 5, nunca fundação (E3), M74 (E4) ou dinheiro (E8) — são os três gargalos que a
auditoria e o FDE apontam em todas as frentes.

**Decisões só do Julio que este blueprint pressupõe** (recomendação entre parênteses, detalhe nas specs):
planos/preço da plataforma (por unidad activa/mes com mínimo, trial 30d) · administradora no piloto
(sim, 3–10 conjuntos, agregado L1 por padrão) · **decidido D22/D23 (2026-12-13): classe B sem
comissão transacional, lead fee/assinatura fora do app; zero % sobre contrato A, insumo B2B só
fatura declarada** ·
verificação manual assistida sem exclusividade, garantia limitada · PWA agora, nativo por gatilho ·
WhatsApp oficial no piloto (custo transacional no plano da copropiedad) · BFF antes do motor M14 ·
rotas es-CO · export Siigo antes do livro interno · break-glass de escrita estreito e auditado.
Gates de asesor (não do Julio): voto virtual/poder, Ley 2300 × cuotas, teto de mora, tratamento
fiscal do lead fee/assinatura B e da fatura declarada de insumo (D22), antecedentes/habeas data
de prestadores, responsabilidade da plataforma na verificação.

---

**Design Patterns C** — padrão de shell/componente/contrato (§3), BFF, higiene e conformidade dos módulos.
**FDE C** — realidade da copropiedad colombiana: fluxos de campo, marketplace e verificação, PWA,
seed e aceites cronometráveis (<60s portería, <5 min ativação do residente).
Handoffs via coordenação (Lume): Segurança (isolamento classe B, break-glass, views KPI L1),
Banco de Dados (vínculos, M8, RLS regra C), Integrações/API (M74/WhatsApp, Wompi só recaudo do
condomínio — sem retenção/dispersão a terceiro, D20/D23 —, contratos), System Designer/Arquitetura (fronteiras, identidade cross-tenant, M14/M75).
Material local pronto para publicar; nenhum PR aberto por esta frente.

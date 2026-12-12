# GestiaPH — Manutenção preventiva: desenho completo + integrações + spec executável (frente B)

> **AUDITORIA-C (2026-12-12):** D21 (SAC canal único) não estava aplicada neste documento: todo contato residente↔condomínio e condomínio↔administradora passa pelo SAC no app; todo contato de saída do condomínio gera registro no SAC antes/junto do envio (M74 transporta, SAC registra); voz 100% transcrita com áudio vinculado. Avisos/escalonamentos/chat descritos aqui devem nascer como registro SAC, não como canal paralelo.


**Data:** 2026-12-12 · **Coordenação:** Lume (centro) · **Assinam:** System Designer C + Integrações/API C
**Módulo dono:** M11 Mantenimiento (45%, W2 no blueprint) expandido; consome M23 Patrimonio (0%), M44 Calendario de obligaciones (40%), M24 Proveedores (20%), M43 Portal proveedor (70%), M74 Notificaciones (gargalo W0), M73 Eventos de dominio, M34 audit hash-chain.
**Fontes:** quadro de campo Puerta Dorada Cristalina (~42 equipos), `../blueprint/` (01 catálogo 77 módulos, 03 §3.5/E10, 04 §5 M74, 06 backlog, 07 D6), `gestiaph-dashboards-relatorio.md` (7 contextos), `gestiaph-administradoras-servicos-relatorio.md` (88 serviços), `gestiaph-paridade-concorrentes-relatorio.md`, carta `gestiaph-time-papeis.md`.
**Regras inegociáveis:** RLS regra C — toda policy nova `TO gestiaph_app` + `FORCE ROW LEVEL SECURITY` + FK composta com tenant; D6 — WhatsApp via Baileys (não oficial, risco de ban assumido, número da administradora/condomínio, opt-in, ritmo conservador, fallback email/push, abstração de canal no M74); seed demo es-CO idempotente; copy de produto es-CO, documento em PT; **backlog não é editado aqui** — coordenador integra os épicos do §6.

## 0. Números crus e tese

```
Quadro de campo          ~42 equipos/sistemas · 7 frequências (diario/mensual/trimestral/
                         cuatrimestral/semestral/anual/no aplica) · 3 estados + EJEC
                         (programado/realizado/aplazado + ejecutado) — papel hoje
M11 hoje                 45% · preventivo certificado incompleto · OT sem foto/SLA/campo
M23 patrimônio           0% · M24 fornecedores 20% · M44 agenda genérica 40%
Serviços admin.          preventivo/corretivo/ascensor/bombas/tanque/piscina/fumigação:
                         8 linhas "parcial" de 88 (relatório de serviços §D)
Desenho alvo             16 tabelas novas/estendidas · ~38 rotas · 14 contratos Zod ·
                         21 integrações módulo a módulo · 7 contextos · 9 épicos
Cronograma tipo          conjunto médio (42 equipos): ~380–520 ocorrências/ano geradas
                         (diário piscina/portería domina; sem diário: ~140–190/ano)
```

**Tese:** o quadro de papel já é o produto — linhas = equipos, colunas = meses, célula = estado. O GestiaPH digitaliza exatamente essa matriz (cronograma anual) e pendura nela o que o papel não tem: evidência (foto/checklist/assinatura/certificado), dinheiro (orçamento vs. custo real → CxP), gente (fornecedor verificado, técnico na portería, residente avisado) e prova (audit hash-chain). Quem vende é a administradora: semáforo legal multi-conjunto (ascensor/tanque/RCI/extintor vencendo em qualquer conjunto) é a tela que fecha contrato; o residente só vê o que o afeta (corte, interdição, realizado).

**Fronteiras (o que M11 não é):** não é patrimônio contábil/avalúo (M23 dono do inventário; M11 consome o ativo), não é agenda genérica (M44 consome vencimentos daqui, não o contrário), não é SG-SST (M76 dono da obrigação empregadora; M11 exige verificação SST do contratista), não é licitação (M43 dono da cotação/contratação; M11 origina a necessidade), não é contabilidade (M13/M45/M35 donos do dinheiro; M11 origina custo e CxP), não é canal (M74 dono do envio; M11 emite evento).

---

## 1. Desenho

### 1.1 Ativos / equipos

Um **ativo** (`maintenance_asset`, estende o `common_asset` do M23 — mesmo registro, faceta de manutenção) por equipo físico ou sistema. O quadro mistura três naturezas e o desenho as separa sem quebrar a matriz:

| Natureza | Exemplos do quadro | Tratamento |
|---|---|---|
| `equipo` (físico, série) | ascensor torre A, motobomba 1/2, planta, subestación, portón, talanquera, CCTV/DVR, extintor nº 7 | ficha completa, garantia, vida útil, horas de uso |
| `sistema` (rede/instalação) | RCI, red hidráulica, alcantarillado, manjoles, cerramiento eléctrico, instalaciones eléctricas, luminarias, citofonía, pararrayos | ficha por sistema + pontos de inspeção no checklist |
| `zona/servicio` (área ou serviço recorrente) | piscina, gimnasio, cancha, salón social, parque infantil, jardines, shut, cuarto de aseo, fumigación, SGSST | ativo-zona ligado à M67 (espaço) / M7 (reserva); serviço sem ativo físico usa ativo virtual do conjunto |

**Cadastro (ficha do ativo):** código interno + QR imprimível (etiqueta na casa de máquinas), nome es-CO, categoria (taxonomia §4.3), localização estruturada (torre/bloque, piso, zona M67, texto livre), marca/modelo/serial, fornecedor/instalador, data de instalação/compra, **garantia** (início/fim, quem cobre, condições — OT dentro da garantia roteia ao garantidor e custo esperado = 0 com alerta se faturarem), **vida útil** (anos esperados, ano de reposição projetado, valor de reposição estimado → alimenta fundo de imprevistos/reserva M45 e plano plurianual), **criticidade** (`critica|alta|media|baja` — crítica = segurança/vida/lei: ascensor, RCI, planta, tanque, piscina; define SLA e escalonamento §1.9), estado (`operativo|degradado|fuera_de_servicio|dado_de_baja`), documentos (manual, ficha técnica, fotos do ativo), responsável interno, vínculo com póliza (M26) e com contrato de manutenção vigente.

Regras: baixa de ativo exige motivo + aprovação consejo se valor de reposição > limiar configurável; ativo crítico fora de serviço gera aviso residente (M74) e bloqueia reserva da zona (M7) automaticamente; QR do ativo abre a ficha/OT em campo sem login de escritório (sessão de campo do técnico/staff, escopo só aquele ativo).

### 1.2 Planos de manutenção

Um **plano** (`maintenance_plan`) = regra recorrente sobre 1 ativo (ou 1 categoria, instanciada por ativo). É o que transforma o quadro em sistema:

- **Gatilho:** `calendario` (frequência do quadro: `diaria|semanal|mensual|trimestral|cuatrimestral|semestral|anual|quinquenal|no_aplica` + dia âncora), `uso` (horas de operação / ciclos / km — leitura registrada na OT ou via IoT M12/M68; ex.: planta por horas, ascensor por viagens se o controlador expõe), `condicion` (limiar de sensor: vibração, nível de tanque, pressão RCI), `mixto` (o que vencer primeiro: calendário OU horas — padrão para planta/motobombas).
- **Janela e tolerância:** data alvo, janela de execução (`ventana_dias_antes/despues`), tolerância legal vs. operacional separadas — passar da tolerância operacional = `vencido` amarelo; passar da legal (certificação) = vermelho + escalonamento consejo. Ex.: preventivo mensal ascensor janela ±5 dias; certificación anual tolerância legal 0.
- **Conteúdo:** checklist template versionado (itens com tipo: ok/no-ok, medição com unidade e faixa esperada — cloro/pH piscina, presión, voltaje —, foto obrigatória, texto), duração estimada, perfil exigido (interno staff / proveedor especializado / entidad certificadora), materiais típicos, custo estimado, exige certificado? (sim → não fecha sem anexo, §1.5), exige interdição/corte? (pré-aviso residente obrigatório com antecedência mínima configurável, padrão 48h; corte de água/energia 72h salvo emergência).
- **Responsável padrão:** contrato/fornecedor vigente ou equipe interna (M52); plano sem responsável = alerta de cobertura (buraco do quadro de papel que ninguém vê).
- Versionamento: editar plano não reescreve ocorrências passadas; ocorrências futuras regeneram (§1.3).

### 1.3 Cronograma anual gerado automaticamente

O coração — a matriz do quadro, gerada, não digitada:

- **Geração:** job idempotente materializa **ocorrências** (`maintenance_occurrence`) dos próximos 13 meses a partir dos planos ativos (regenera ao criar/editar plano, ao virar o mês, e sob demanda). Ocorrência = célula do quadro: ativo × período.
- **Estados** (superset do quadro, mapeamento 1:1 visível): `programado` → `confirmado` (fornecedor aceitou data) → `en_ejecucion` → `realizado` (= EJEC do quadro, com evidência) | `aplazado` (com motivo e nova data, §1.8) | `vencido` (passou janela+tolerância sem realizar — estado derivado, nunca digitado) | `cancelado` (motivo; ex.: equipo dado de baja) | `no_aplica` (período sem obrigação — célula cinza do quadro).
- **Visões:** matriz anual ativo × mês com semáforo (réplica digital do quadro — administradora imprime/PDF para consejo), calendário mensal/semanal, lista por vencimento, Kanban por estado, semáforo legal (só certificações), carga por fornecedor.
- **KPIs crus por conjunto e multi-conjunto:** % cumprido no prazo, vencidos por criticidade, aplazamentos por motivo/fornecedor, custo preventivo vs. corretivo (razão-alvo ≥ 70/30), MTBF/MTTR por ativo crítico, dias para próximo vencimento legal.

### 1.4 Ordens de trabalho (OT)

Ocorrência vira **OT** (`work_order`) quando entra na janela (ou nasce direta: corretiva §2, emergência). Uma OT pode agrupar ocorrências do mesmo fornecedor/visita (ex.: visita mensal cobre ascensores A+B+citofonía) — agrupamento explícito, evidência por ocorrência.

- **Execução em campo (PWA offline-first):** checklist item a item, **fotos antes/depois** (obrigatórias se o template pede; timestamp+geo do dispositivo, hash da foto no audit), medições com validação de faixa (fora da faixa = achado automático → corretiva sugerida), materiais usados, horas, **assinatura** de quem executa e de quem recebe (staff/administrador; assinatura em tela ou PIN staff), evidência documental (certificado/informe/fatura via OCR §2).
- **Fechamento:** quem executa não aprova o próprio fechamento em ativo crítico ou custo acima do limiar — aceite por administrador/supervisor (segregação). Fechamento gera: próxima ocorrência confirmada no cronograma, custo real (§1.7), certificado se aplicável (§1.5), evento M73.
- **Corretiva:** mesma OT, origem `correctiva|emergencia|inspeccion|pqrs|iot`, severidade, SLA próprio; achado de preventivo gera corretiva vinculada (não se perde no informe em PDF do fornecedor — dor nº 1 do papel).

### 1.5 Certificações com vencimento

Objeto próprio (`compliance_certificate`), não anexo solto — é a lacuna registrada nos serviços ("certificado/vencimento legal sem objeto próprio"):

- Tipos do quadro: certificación ascensores, puertas eléctricas (portón/talanqueras), RCI, tanque agua potable + prueba microbiológica, piscina (parâmetros diarios + concepto sanitario), extintores, planta/subestación (RETIE), pararrayos, cerramiento, fumigación, SGSST, medidores de gas (revisão quinquenal), gimnasio/parque infantil (inspeção de segurança). Cada tipo: norma de referência (campo editável por template, validado pelo FDE — o sistema não inventa norma), periodicidade, entidad emisora, exige entidad acreditada?
- Ciclo: emitido em → vence em → alertas 60/30/15/7/0 dias (M74, §2) → renovação = ocorrência+OT geradas automaticamente antes do vencimento. **Bloqueio:** ocorrência de certificação não fecha sem certificado anexado e válido (data de vencimento futura); certificado vencido em ativo crítico = semáforo vermelho L1 + aviso consejo + registro em M44.
- Verificação: OCR extrai emisor/fecha/vencimiento/activo (humano confirma, IA não decide), hash do documento, quem subiu, quem validou.

### 1.6 Fornecedores e contratos

- **Fornecedor** = M24/M43 (não duplicar cadastro): M11 consome perfil verificado — RUT, tarjeta/licença quando aplica, pólizas vigentes, PILA/SST de contratistas (M76), especialidades por categoria de ativo, conjuntos atendidos, desempenho (cumprimento %, aplazamentos, custo vs. estimado, avaliação pós-OT).
- **Contrato de manutenção** (`maintenance_contract`, documento em M16): escopo por ativo/plano, valor mensual/por visita, SLA contratado, vigencia + alertas de renovação 90/60/30, cláusulas de penalidade por incumplimiento (registradas; cobrança é M22/jurídico), garantia de serviço. Plano coberto por contrato vigente herda fornecedor e custo; contrato vencido = planos órfãos alertados.
- **Contratação nova/renovação:** necessidade nasce em M11 (plano sem cobertura, corretiva acima do limiar, reposição) → licitação/cotação em M43 (proposta selada, profissionais classe condomínio) → adjudicação volta e cria contrato+planos. Compra coletiva multi-conjunto da administradora (blueprint B9) reusa o mesmo fluxo com escopo L1.

### 1.7 Orçamento vs. custo real

- Cada plano/ocorrência carrega **custo estimado**; cada OT fechada carrega **custo real** (mano de obra + materiales + repuestos, fatura vinculada). Rollup: por ativo, categoria, fornecedor, mês/ano, preventivo vs. corretivo.
- **Presupuesto (M45):** rubrica anual de manutenção por categoria gerada a partir dos planos (soma das ocorrências do ano) — orçamento deixa de ser chute; execução mensal vs. orçado com desvio %; desvio > limiar (padrão 15%) exige justificativa ao consejo.
- **CxP (M13/M35):** OT aceita + fatura validada (OCR + conferência OT↔fatura↔contrato, anti-fraude M53: fatura sem OT aceita não vira CxP; valor divergente do contrato bloqueia) → conta a pagar com vencimento do contrato. Pagamento em si é M35/M9 — M11 nunca move dinheiro.
- **Fundo de reposição:** vida útil + valor de reposição por ativo crítico → projeção plurianual (5/10 anos) para assembleia aprovar cuota extraordinária/fundo (M45) antes da emergência, não depois.

### 1.8 Aprovações e reprogramação com motivo

- **Aprovações (M36):** limiares configuráveis por conjunto — corretiva acima de X COP, reposição de ativo, contrato novo/renovação, aplazamento de certificação legal: fluxo administrador → consejo (→ assembleia se cuota extraordinária). Emergência de segurança executa primeiro, ratifica depois com registro (nunca bloquear ascensor preso/RCI por aprovação).
- **Reprogramação (`aplazado`):** motivo obrigatório de catálogo (`proveedor_no_asistio|sin_repuestos|clima|sin_acceso|decision_consejo|sin_presupuesto|emergencia_otra|otro` + texto), quem pediu, nova data obrigatória (aplazar sem data = proibido pelo sistema; máximo de aplazamentos consecutivos por criticidade — crítico: 1, depois escala consejo), histórico visível na matriz (célula mostra nº de aplazamentos). Aplazamento repetido do mesmo fornecedor alimenta desempenho M43.

### 1.9 SLA e escalonamento

| Criticidade | Preventivo vencido escala | Corretiva: resposta / solução | Aviso residente |
|---|---|---|---|
| crítica (ascensor, RCI, planta, tanque, piscina, portón) | dia 1 admin → dia 3 consejo → dia 7 administradora L1 | emergência 2h/24h · alta 8h/72h | imediato se interdição/corte |
| alta (motobombas, subestación, CCTV, cerramiento) | dia 3 → dia 7 → dia 15 | 24h/5d | 48h antes se afeta uso |
| media/baja (jardines, luminarias, áreas comunes) | dia 7 → dia 15 → mensal | 72h/15d | só se interdição |

Escalonamento = evento M73 → M74 (Baileys/push/email por papel) + tarefa no dashboard do próximo nível; relógio SLA pausa só com motivo registrado (espera de repuesto com ordem de compra vinculada). SLA contratado do fornecedor pode ser mais estrito que o padrão — vale o menor.


---

## 2. Integrações módulo a módulo

Direção: `→` M11 emite para o módulo · `←` M11 consome do módulo · `↔` bidirecional. Transporte padrão: evento de domínio M73 via outbox na mesma transação; notificação sempre via M74 (módulo nenhum envia mensagem direto); leitura síncrona só por API interna tipada (contratos Zod §3.2).

| # | Módulo | Evento / dado | Dir. | Detalhe executável |
|---|---|---|---|---|
| 1 | M23 Patrimonio y activos | ativo, baixa, avalúo, inventário | ↔ | M23 é dono do inventário/valor; M11 lê ativo e escreve faceta manutenção (estado operativo, vida útil, próximo preventivo). Baixa/reposição sincroniza os dois lados; inventário físico (QR) atualiza localização |
| 2 | M11 corretiva / OS (interno) | achado de preventivo → OT corretiva; emergência | ↔ | mesma tabela `work_order`, origem distinta; achado fora de faixa/foto de dano cria corretiva vinculada com severidade sugerida; corretiva repetida no mesmo ativo (≥3/90d) sugere revisar plano/frequência |
| 3 | M43 Portal proveedor / licitação + profissionais classe condomínio | necessidade de contratação, cotação selada, adjudicação, desempenho | ↔ | M11 emite `maintenance.procurement.needed` (plano sem cobertura, corretiva > limiar, contrato vencendo 90d); M43 devolve adjudicação → cria contrato+responsável dos planos; desempenho (cumprimento/aplazamento/custo) volta como insumo de avaliação. Profissional classe condomínio (técnico/empresa) tem engagement com a copropiedad — nunca acesso a outro conjunto |
| 4 | M24 Proveedores + M16 Documentos/contratos | cadastro verificado, contrato, certificado, manual, fatura | ↔ | fornecedor único (M24); documentos versionados em M16 com hash; M11 referencia `document_id`, nunca guarda blob próprio; contrato vencido bloqueia nova OT faturável daquele fornecedor |
| 5 | M45 Presupuesto/tesorería + M13 contabilidade/DIAN + M35 CxP/conciliação | rubrica anual, custo real, fatura→CxP, fundo de reposição | → | rubrica gerada dos planos; OT aceita+fatura conferida emite `maintenance.cost.accrued` → CxP; M11 lê estado de pagamento (pago/vencido) para não reprogramar por "sin_presupuesto" fantasma; projeção de reposição alimenta fundo M45 |
| 6 | M74 Notificaciones (Baileys D6 + push/email) | lembrete fornecedor/admin, aviso residente corte/interdição, escalonamento, certificado vencendo | → | eventos §3.2; M74 decide canal/template/opt-in/janela. Baileys: número da administradora/condomínio, ritmo conservador, fallback email/push se sessão cair/ban; lembrete fornecedor T-7/T-2/T-0 com confirmação de presença (resposta vira `confirmado`); residente: corte água/energia, interdição piscina/gimnasio/ascensor, retorno do serviço. Nunca dado financeiro individual no WhatsApp |
| 7 | M3 Portería y acceso (+M21 Seguridad) | acesso de técnico, janela de visita, minuta | ↔ | OT confirmada gera pré-autorização de acesso (técnico identificado, empresa, janela, zonas permitidas) → portería valida QR/documento, registra entrada/saída na minuta; técnico sem OT/pré-autorização não entra como "mantenimiento"; saída sem fechamento de OT alerta admin. CCTV (M21/M71) é ativo mantido aqui, vídeo continua no edge |
| 8 | M7 Reservas / zonas comunes (+M67 espacial) | interdição de zona, bloqueio de reserva | ↔ | OT com interdição cria bloqueio em M7 (piscina/gimnasio/salón/cancha) no período, cancela/remarca reservas afetadas com aviso M74; reserva confirmada impede interdição não emergencial no mesmo horário (conflito detectado na programação); ativo-zona referencia espaço M67 |
| 9 | M5 PQRS → corretiva | queixa de residente vira OT | ← | PQRS classificada manutenção (manual ou triagem IA M19 com handoff) cria corretiva vinculada à unidade/zona, residente acompanha estado sem ver custo/fornecedor; fechamento da OT responde a PQRS automaticamente com evidência resumida |
| 10 | M76 SG-SST | verificação SST de contratista, trabalho em altura/elétrico, EPP, incidente | ↔ | OT de risco (altura, elétrico, espaço confinado — manjoles/tanque) exige verificação SST vigente do contratista (PILA, pólizas, EPP, permiso de trabajo) como pré-condição de confirmação; incidente durante OT registra em M76 e pausa SLA; plano anual SG-SST do conjunto aparece como linha do cronograma (quadro já traz SGSST) |
| 11 | M26 Seguros y riesgos | póliza do ativo, sinistro, exigência da seguradora | ↔ | ativo crítico sem póliza vigente = alerta; sinistro (dano) abre corretiva vinculada e custo vai à reclamação, não ao presupuesto; exigência da seguradora (ex.: certificado RCI) vira plano/certificação obrigatória |
| 12 | M10 Asamblea + consejo/governo (M36 aprovações, M32 rendición) | aprovação > limiar, informe de gestão, plano plurianual | ↔ | consejo aprova contrato/reposição/aplazamento legal (M36, assinatura); informe mensal/anual gerado do cronograma (cumprido/vencido/custo) entra na rendición M32 e no pacote de assembleia; reposição plurianual vira ponto de assembleia com projeção |
| 13 | L1 Administradora multi-conjunto (M28/M59–M63 vínculo) | semáforo legal, vencidos, custo, desempenho fornecedor entre conjuntos | → | agregados por views KPI estreitas (nunca cruzar `coproperty_id` por baixo do RLS); drill-down troca contexto auditada; compra coletiva B9 agrupa necessidades iguais de N conjuntos numa licitação M43; benchmark de custo por categoria entre conjuntos (anonimizado) |
| 14 | Plataforma L0 (M59–M63, M14/M75, M37) | métricas de uso, templates globais, suporte | ↔ | plataforma vê só agregados de produto (nº conjuntos com cronograma ativo, % cumprimento médio) e publica templates de plano/catálogo (§4.3); dado de conjunto só via support session auditada, sem dinheiro individual; health de jobs (geração de cronograma, alertas) em M37 |
| 15 | M12 IoT/MQTT + M68 Sensores + M50 energía | horas de uso, condição, alarme | ← | leitura de horas (planta/motobomba) dispara plano por uso; limiar (pressão RCI, nível tanque, vibração ascensor) cria corretiva/inspeção; sensor offline > X vira OT do próprio sensor (ativo); sem IoT, leitura manual na OT cobre o mesmo fluxo — IoT é acelerador, não pré-requisito |
| 16 | M48 OCR + M19/M42 IA | certificado/fatura/informe do fornecedor | ← | OCR extrai emisor, datas, vencimento, valor, ativo → humano confirma antes de gravar (IA nunca decide dinheiro nem validade legal); informe em PDF do fornecedor vira achados estruturados sugeridos; toda extração com confiança < limiar vai para fila de revisão |
| 17 | M34 Compliance/audit hash-chain | toda mutação relevante | → | criar/aplazar/fechar OT, subir certificado, aprovar custo, mudar plano: evento append-only encadeado por hash (quem, quando, antes/depois, hash de foto/documento); trilha consultável pelo consejo/revisor; adulteração de evidência quebra a cadeia e é detectável |
| 18 | M44 Calendario de obligaciones | vencimentos legais | → | certificações e contratos publicam vencimento em M44 (uma agenda só para o administrador); M44 não duplica estado — lê daqui |
| 19 | M52 Equipo operativo + M39 asistencia | staff interno executa preventivo | ↔ | OT interna atribuída a staff (todero/jardinero/piscinero) entra na jornada; conclusão registra horas; plano diário (piscina, aseo, jardines) vira rotina do staff, não OT pesada (§3.1 `routine_log`) |
| 20 | M6 Comunicaciones / M69 intranet residente | aviso oficial, transparência | → | interdição/corte longo vira comunicado oficial M6 além do push/WhatsApp; residente vê quadro resumido do mês (realizados do conjunto, sem custo) — transparência que reduz PQRS |
| 21 | M18 obras en unidades + M78 ambiental | obra de residente afeta ativo comum; shut/resíduos/fumigación | ↔ | obra autorizada que toca red hidráulica/elétrica comum gera inspeção vinculada; shut, cuarto de aseo, fumigación e jardinería executam aqui, indicadores ambientais (resíduos/reciclagem) reportam a M78 |

**Eventos M73 publicados (consumidor declarado, senão é defeito):** `maintenance.occurrence.scheduled|confirmed|postponed|overdue|completed`, `maintenance.work_order.created|accepted|completed|rejected`, `maintenance.certificate.issued|expiring|expired`, `maintenance.asset.out_of_service|returned`, `maintenance.contract.expiring|expired`, `maintenance.cost.accrued`, `maintenance.procurement.needed`, `maintenance.zone.interdicted|released`. Consumidores: M74 (todos os de aviso), M44 (certificado/contrato), M7 (interdição), M3 (acesso), M45/M35 (custo), M14/L1 (KPIs), M34 (audit).


---

## 3. Spec executável

### 3.1 Tabelas, colunas, índices, RLS

Convenção da casa: `id uuid PK`, `coproperty_id uuid NOT NULL` (tenant) em **toda** tabela, `created_at/updated_at timestamptz`, `created_by/updated_by`, soft-delete só onde indicado. FK composta `(coproperty_id, x_id) → x(coproperty_id, id)` — referência cross-tenant impossível por construção. Migration só no slot confirmado da fila viva (coordenador atribui; este documento não reserva número).

| Tabela | Colunas-chave (além da convenção) | Índices / constraints |
|---|---|---|
| `maintenance_asset` (faceta M23; se `common_asset` já existir, estender em vez de duplicar) | `code, name, category, nature(equipo\|sistema\|zona), space_id→M67?, location_text, tower, floor, brand, model, serial, installed_on, warranty_start/end, warranty_provider_id?, useful_life_years, replacement_year (derivado), replacement_cost_cop, criticality, status, responsible_user_id?, insurance_policy_id?→M26, qr_token unique` | `unique(coproperty_id, code)`; `idx(coproperty_id, category, status)`; `idx(coproperty_id, criticality) where status<>'dado_de_baja'` |
| `maintenance_plan` | `asset_id, name, trigger_type(calendario\|uso\|condicion\|mixto), frequency, anchor_day, usage_threshold_hours, condition_metric/threshold?, window_before_days, window_after_days, legal_tolerance_days, checklist_template_id, estimated_cost_cop, estimated_minutes, executor_type(interno\|proveedor\|certificadora), supplier_id?→M24, contract_id?, requires_certificate bool, certificate_type?, requires_interdiction bool, resident_notice_hours, active bool, version int` | `idx(coproperty_id, asset_id, active)`; check frequência obrigatória se trigger calendário/mixto |
| `checklist_template` + `checklist_template_item` | `name, category, version, active` · item: `position, label, kind(ok_no_ok\|medicion\|foto\|texto\|firma), unit?, expected_min/max?, required bool` | `unique(coproperty_id, name, version)`; template global da plataforma copiado por tenant (sem FK cross-tenant) |
| `maintenance_occurrence` (célula do cronograma) | `plan_id, asset_id, period_start, due_on, window_start/end, status(programado\|confirmado\|en_ejecucion\|realizado\|aplazado\|vencido*\|cancelado\|no_aplica), work_order_id?, postponements int, original_due_on, completed_on?, idempotency_key` (*vencido derivado por view/job, gravado só para KPI histórico) | `unique(coproperty_id, idempotency_key)` (plan+período); `idx(coproperty_id, due_on, status)`; `idx(coproperty_id, asset_id, due_on)` |
| `work_order` | `code (OT-AAAA-####), origin(preventiva\|correctiva\|emergencia\|inspeccion\|pqrs\|iot\|obra), asset_id?, space_id?, unit_id? (PQRS), title, description, severity, status(borrador\|programada\|confirmada\|en_ejecucion\|en_revision\|aceptada\|rechazada\|cancelada), scheduled_start/end, supplier_id?, assignee_user_id? (staff/técnico), contract_id?, estimated_cost_cop, actual_cost_cop, sla_response_due_at, sla_resolve_due_at, sla_paused_reason?, pqrs_id?, parent_work_order_id? (achado→corretiva), interdicts_zone bool, approval_id?→M36` | `unique(coproperty_id, code)`; `idx(coproperty_id, status, scheduled_start)`; `idx(coproperty_id, supplier_id, status)` |
| `work_order_occurrence` | `work_order_id, occurrence_id` (visita agrupa ocorrências) | PK composta; `unique(coproperty_id, occurrence_id)` |
| `work_order_checklist_result` | `work_order_id, template_item_id, result, measured_value numeric?, unit?, within_range bool (derivado), note, photo_document_ids uuid[], recorded_by, recorded_at` | `idx(coproperty_id, work_order_id)` |
| `work_order_evidence` | `work_order_id, kind(foto_antes\|foto_despues\|certificado\|informe\|factura\|firma_ejecutor\|firma_recibe\|otro), document_id→M16, sha256, captured_at, geo_lat/lng?, captured_by` | `idx(coproperty_id, work_order_id, kind)`; hash entra no audit M34 |
| `compliance_certificate` | `asset_id, certificate_type, norm_ref?, issuer, issuer_accredited bool, issued_on, expires_on, document_id→M16, status(vigente\|por_vencer*\|vencido*\|reemplazado), occurrence_id?, verified_by?, verified_at?, ocr_confidence?` | `idx(coproperty_id, expires_on)`; `idx(coproperty_id, asset_id, certificate_type, expires_on desc)` |
| `maintenance_contract` | `supplier_id→M24, document_id→M16, scope_text, billing(cop_mensual\|por_visita\|por_evento), amount_cop, starts_on, ends_on, sla_hours?, penalty_text?, status, auto_renew bool` + `maintenance_contract_asset(contract_id, asset_id, plan_id?)` | `idx(coproperty_id, ends_on, status)` |
| `maintenance_postponement` | `occurrence_id?/work_order_id?, reason_code, reason_text, requested_by_type(admin\|proveedor\|consejo), previous_due_on, new_due_on, approved_by?` | `idx(coproperty_id, occurrence_id)`; append-only (sem update/delete) |
| `asset_usage_reading` | `asset_id, metric(horas\|ciclos\|km\|presion\|nivel\|vibracion), value numeric, source(manual\|iot), read_at, read_by?/device_id?` | `idx(coproperty_id, asset_id, metric, read_at desc)` |
| `routine_log` (diário leve: piscina/aseo/jardines) | `plan_id, asset_id, log_date, measurements jsonb (cloro, ph…), checklist_ok bool, staff_user_id, photo_document_id?, note` | `unique(coproperty_id, plan_id, log_date)` — 1 registro/dia, idempotente |
| `maintenance_cost` | `work_order_id, kind(mano_obra\|materiales\|repuestos\|certificacion\|otro), amount_cop, invoice_document_id?, invoice_number?, budget_rubric_id?→M45, cxp_ref?→M35, status(registrado\|conferido\|en_cxp\|pagado)` | `idx(coproperty_id, work_order_id)`; `unique(coproperty_id, invoice_number, supplier_id)` anti-duplicidade |
| `supplier_performance_snapshot` | `supplier_id, period_month, scheduled int, on_time int, postponed int, avg_cost_deviation_pct, rating_avg` (materializado mensal p/ M43/L1) | `unique(coproperty_id, supplier_id, period_month)` |
| `maintenance_template_catalog` (plataforma, sem tenant — exceção declarada) | `slug, conjunto_type, asset_category, plan defaults jsonb, checklist jsonb, norm_ref?, version` | leitura pública autenticada; escrita só plataforma; cópia para o tenant na aplicação do template |

**RLS (regra C, sem exceção):** em cada tabela com tenant: `ENABLE` + `FORCE ROW LEVEL SECURITY`; policies `SELECT/INSERT/UPDATE/DELETE … TO gestiaph_app USING (coproperty_id = current_setting('app.coproperty_id')::uuid)` (INSERT/UPDATE com `WITH CHECK` idêntico); nenhuma policy `TO public`; papel de leitura L1/plataforma **não** ganha policy ampla — agregado multi-conjunto só via views KPI estreitas `security_invoker` + troca de contexto auditada para drill-down. `maintenance_postponement` e evidências: sem policy de DELETE (append-only). Job de geração/alertas roda com GUC por tenant, um tenant por transação.

### 3.2 Contratos Zod (`packages/contracts`, parse runtime na API)

Nomes e campos mínimos (tipos: `uuid, date, datetime, cop = int ≥0, pct`):

- `MaintenanceAssetCreate/Update/Response` — campos §3.1; `criticality: enum`, `category: enum` (§4.3), validação `warranty_end ≥ warranty_start`, `replacement_year` derivado no servidor.
- `MaintenancePlanCreate/Update` — trigger/frequência/janela/tolerância; refine: calendário exige frequência; uso exige `usage_threshold_hours`; `requires_certificate ⇒ certificate_type`.
- `OccurrenceResponse` — inclui `effective_status` (vencido derivado) e `postponements`.
- `WorkOrderCreate` (corretiva manual/PQRS), `WorkOrderSchedule` (data, fornecedor/staff, interdição), `WorkOrderConfirm` (fornecedor aceita/recusa com motivo), `WorkOrderExecute` (checklist results + evidências + medições), `WorkOrderAccept/Reject` (aceite segregado, motivo na rejeição).
- `PostponeRequest` — `reason_code enum, reason_text, new_due_on > hoje`; regra de máximo de aplazamentos no servidor.
- `CertificateRegister` — tipo, emisor, emissão/vencimento, `document_id`; refine `expires_on > issued_on`; resposta inclui `days_to_expire`.
- `MaintenanceContractCreate` — fornecedor, vigência, valor, ativos/planos cobertos.
- `CostRegister` — itens, fatura; servidor confere OT aceita + contrato antes de `en_cxp`.
- `RoutineLogCreate` — medições por tipo (piscina: `cloro_ppm, ph, temperatura` com faixas de alerta, não de bloqueio).
- `CronogramaAnualResponse` — matriz: `assets[] × months[12] {status, occurrence_id, postponements}` + KPIs do ano (é a resposta que a tela-matriz e o PDF consomem).
- `SemaforoLegalResponse` — certificações por conjunto (L1: lista por conjunto com pior estado).
- Eventos M73 versionados `maintenance.*.v1` com `coproperty_id, entity_id, occurred_at, actor, payload` mínimo (sem dado pessoal além de ids).

### 3.3 Rotas API (método / path / papel)

Papéis abreviados: `ADM` administrador do conjunto · `DIR` director administradora L1 · `CON` consejo · `STF` staff/todero · `POR` portería · `PRO-C` profissional classe condomínio (engagement) · `RES` residente · `PLT` plataforma (support session). Toda rota exige GUC de tenant do contexto ativo; PRO-C só enxerga OT/ativo do próprio engagement.

| Método | Path | Papel |
|---|---|---|
| GET/POST | `/v1/maintenance/assets` · GET/PATCH `/v1/maintenance/assets/:id` | ADM,DIR leitura multi via contexto / ADM escrita; CON leitura; PRO-C leitura escopada |
| POST | `/v1/maintenance/assets/:id/decommission` (baixa c/ aprovação se > limiar) | ADM (+CON aprova) |
| GET | `/v1/maintenance/assets/:id/history` (OTs, certificados, custo, MTBF) | ADM,CON,DIR |
| GET/POST | `/v1/maintenance/plans` · PATCH `/v1/maintenance/plans/:id` · POST `.../:id/deactivate` | ADM |
| POST | `/v1/maintenance/schedule/regenerate` (13 meses, idempotente) | ADM, job |
| GET | `/v1/maintenance/schedule/annual?year=` (matriz) · `/v1/maintenance/schedule/calendar?from&to` | ADM,CON,DIR; RES só versão resumida `/v1/maintenance/public-summary?month=` |
| GET | `/v1/maintenance/occurrences?status&due_before&criticality` | ADM,DIR,CON |
| POST | `/v1/maintenance/occurrences/:id/postpone` | ADM (PRO-C solicita, ADM decide) |
| GET/POST | `/v1/maintenance/work-orders` · GET `/v1/maintenance/work-orders/:id` | ADM,STF(atribuídas),PRO-C(próprias),CON leitura |
| POST | `/v1/maintenance/work-orders/:id/schedule` · `/confirm` · `/start` · `/execute` · `/accept` · `/reject` · `/cancel` | ADM agenda/aceita · PRO-C/STF confirma/executa · aceite ≠ executor |
| POST | `/v1/maintenance/work-orders/:id/evidence` (upload → M16 + hash) | executor, ADM |
| GET/POST | `/v1/maintenance/certificates` · POST `/v1/maintenance/certificates/:id/verify` | ADM; PRO-C sobe, ADM verifica |
| GET | `/v1/maintenance/certificates/expiring?days=60` (semáforo) | ADM,CON,DIR (multi-conjunto agregado) |
| GET/POST | `/v1/maintenance/contracts` · PATCH `.../:id` | ADM,DIR; CON leitura |
| POST | `/v1/maintenance/work-orders/:id/costs` · GET `/v1/maintenance/costs?period&group_by` | ADM; CON/DIR leitura agregada |
| GET | `/v1/maintenance/budget-vs-actual?year=` · `/v1/maintenance/replacement-projection?years=10` | ADM,CON,DIR |
| POST/GET | `/v1/maintenance/routine-logs` (diário piscina/aseo) | STF,ADM |
| POST | `/v1/maintenance/assets/:id/usage-readings` | STF,PRO-C,IoT (chave de dispositivo) |
| POST | `/v1/maintenance/import/preview` · `/v1/maintenance/import/apply` (§4.2) | ADM,DIR |
| GET | `/v1/maintenance/kpis?period=` · `/v1/admin/maintenance/semaforo` (L1) | ADM,CON / DIR |
| GET | `/v1/platform/maintenance/templates` · POST `.../templates/:slug/apply` | PLT publica / ADM aplica no tenant |

### 3.4 Telas por contexto (7) — quem vê o quê

| Contexto | Telas | Vê / não vê |
|---|---|---|
| **Plataforma** | catálogo de templates por tipo de conjunto; adoção (% conjuntos c/ cronograma, cumprimento médio agregado); health de jobs | agregados de produto; conjunto individual só support session auditada; **nunca** custo individual |
| **Administradora L1** | semáforo legal multi-conjunto (vermelho primeiro); vencidos/aplazados de todos os conjuntos; contratos vencendo 90d; desempenho de fornecedores; compra coletiva; custo/categoria benchmark | agregados + drill-down com troca de contexto; sem cruzar tenant por baixo do RLS |
| **Condomínio (ADM/STF)** | matriz anual (réplica do quadro, imprimível); calendário; ativos+ficha+QR; planos; OT lista/detalhe/campo offline; certificados; contratos; orçamento vs. real; importação | tudo do conjunto; STF só OT atribuídas + rotinas diárias |
| **Governo/consejo** | semáforo legal; aprovações pendentes (contrato/reposição/aplazamento legal); informe mensal/anual; projeção de reposição p/ assembleia; trilha de auditoria | leitura + aprovar; não edita plano/OT; vê custo agregado e por contrato |
| **Residente** | avisos (corte/interdição/retorno); resumo mensal do realizado; estado da sua PQRS→OT; reserva bloqueada por manutenção com motivo | **não** vê custo, fornecedor, contrato nem OT de outro; vê o que afeta o uso |
| **Profissional-condomínio** | minhas OT (confirmar, executar c/ checklist/fotos/assinatura, subir certificado/fatura); meus contratos e vencimentos; avaliação recebida | só engagement próprio; sem acesso a residente além do necessário à visita; sem outro conjunto |
| **Profissional-residente** | — (sem acesso: manutenção do bem comum não é engagement com unidade) | se o mesmo profissional também é classe condomínio, entra pelo outro contexto, dados não atravessam |


---

## 4. Seed demo, templates e importação

### 4.1 Seed demo es-CO idempotente (catálogo do quadro)

Seed no conjunto demo existente (upsert por `unique(coproperty_id, code)`, rodar 2× = mesmo estado; datas relativas a `CURRENT_DATE` para nunca nascer vencido em massa, exceto 2 vencidos de propósito para demonstrar semáforo). Catálogo = as ~42 linhas do quadro Puerta Dorada Cristalina, deduplicadas (shut e jardines/jardinería aparecem 2× no quadro → 1 ativo + planos distintos):

| Código | Activo (es-CO) | Cat. | Criticidade | Plano(s) seed (frequência) |
|---|---|---|---|---|
| ASC-01/02 | Ascensor Torre A / B | elevacion | crítica | preventivo mensual · certificación anual |
| MOT-01/02 | Motobomba de presión 1/2 | hidraulico | alta | preventivo mensual (mixto horas) |
| BOM-PIS | Bomba de piscina | piscina | alta | mensual |
| BOM-RED | Bombas red hidráulica | hidraulico | alta | mensual |
| RCI-01 | Red contra incendio (RCI) | incendio | crítica | inspección mensual · certificación anual |
| MAN-01 | Manjoles | alcantarillado | media | trimestral |
| ALC-01 | Alcantarillado | alcantarillado | media | semestral |
| TAN-01 | Tanque de agua potable | hidraulico | crítica | lavado semestral · prueba microbiológica semestral |
| PIS-01 | Piscina | piscina | crítica | prueba diaria (cloro/pH, routine_log) · mantenimiento mensual |
| PLA-01 | Planta eléctrica | electrico | crítica | prueba mensual (mixto horas) · preventivo semestral |
| SUB-01 | Subestación eléctrica | electrico | alta | semestral |
| PAR-01 | Pararrayos | electrico | alta | anual |
| CER-01 | Cerramiento eléctrico | seguridad | alta | mensual |
| CCTV-01 | CCTV / DVR | seguridad | alta | mensual |
| CIT-01 | Citofonía de ascensores | comunicaciones | media | mensual |
| POR-01 | Portón vehicular | accesos | crítica | mensual · certificación puertas eléctricas anual |
| TAL-01/02 | Talanquera entrada / salida | accesos | alta | mensual |
| ELE-01 | Instalaciones eléctricas | electrico | alta | trimestral |
| LUM-01 | Luminarias zonas comunes | electrico | media | mensual |
| COM-01 | Equipos de cómputo (administración/portería) | tecnologia | baja | trimestral |
| AAI-01 | Aire acondicionado (salón/administración) | climatizacion | media | trimestral |
| ACO-01 | Áreas comunes | zonas | media | mensual |
| LOC-01 | Reparaciones locativas (bolsa mensual) | zonas | media | mensual |
| PIN-01 | Parque infantil | zonas | alta | inspección mensual de seguridad |
| GIM-01 | Gimnasio | zonas | alta | mensual |
| CAN-01 | Cancha múltiple | zonas | media | mensual |
| SAL-01 | Salón social | zonas | media | mensual |
| CUB-01 | Terrazas / techos (cubiertas) | estructura | alta | semestral (antes de lluvias) |
| EXT-01..12 | Extintores (12 unidades) | incendio | crítica | inspección mensual · recarga/certificación anual |
| PME-01 | Puertas metálicas | accesos | media | trimestral |
| SHU-01 | Shut de basuras + puertas del shut | ambiental | media | lavado mensual · fumigación según plan |
| GAS-01 | Medidores de gas (red común) | gas | alta | revisión quinquenal (certificado) |
| BAR-01 | Barandas | estructura | media | trimestral |
| PFI-01 | Puntos fijos (escaleras) | estructura | media | mensual |
| VID-01 | Vidrio / fachada en vidrio | estructura | media | semestral |
| FUM-01 | Fumigación / control de plagas | ambiental | alta | cuatrimestral (certificado) |
| JAR-01 | Jardines / jardinería | ambiental | baja | mensual (rutina semanal staff) |
| ASE-01 | Cuarto de aseo | zonas | baja | mensual |
| SST-01 | SG-SST (plan anual del conjunto) | cumplimiento | alta | mensual (actividad del plan, M76) |

Seed também cria: 3 fornecedores demo (ascensores, bombas/planta, fumigación) com contrato vigente, 1 contrato vencendo em 45d, certificados vigentes + 1 vencendo em 20d + 1 vencido (extintores), ocorrências de 13 meses geradas pelo job (não inseridas à mão), histórico de 3 meses realizados com evidência fictícia, 1 aplazado com motivo, 1 corretiva aberta originada de PQRS, usuários por papel (admin, consejo, staff, portería, residente, profissional-condomínio). Contagens esperadas assertadas em teste de seed.

### 4.2 Importação do quadro / Excel

O piloto real chega com o quadro em papel/Excel — importação é feature de venda, não favor:

1. **Upload** `.xlsx/.csv` (e foto do quadro → OCR/tabela assistida, revisão humana obrigatória) em `/import/preview`: parser reconhece linhas=equipos, colunas=meses, células=estado (`programado/realizado/aplazado/EJEC/no aplica`, sinônimos es-CO), coluna de frequência quando houver.
2. **Mapeamento assistido:** cada linha casa com categoria/ativo existente ou propõe ativo novo; frequência ausente é inferida do padrão de células e confirmada pelo ADM; conflitos (duplicado shut/jardines) sinalizados, nunca mesclados em silêncio.
3. **Preview com diff** (cria/atualiza/ignora por linha) → `apply` transacional e idempotente (reimportar o mesmo arquivo = 0 mudanças); histórico importado vira ocorrência realizada **sem evidência** marcada `origen=importado` (não fingir prova que não existe); futuro vira plano+ocorrências geradas.
4. Relatório de importação auditado (quem, arquivo hash, linhas aceitas/rejeitadas com motivo).

### 4.3 Templates por tipo de conjunto

Catálogo da plataforma (`maintenance_template_catalog`), aplicado por cópia ao tenant e editável depois — frequências/normas são **defaults editáveis validados pelo FDE por cidade**, não verdade legal embutida:

| Template | Ativos típicos | Diferença vs. base |
|---|---|---|
| `residencial-vertical` (base = quadro Puerta Dorada) | §4.1 completo | — |
| `residencial-horizontal` (casas) | portón/talanqueras, CCTV, jardines, cancha, salón, RCI zonas, luminarias | sem ascensor/tanque/piscina típicos; vias internas e cerramiento ganham peso |
| `mixto-comercial` | + aire acondicionado central, planta maior, medidores, parqueaderos | frequências elétricas mais curtas; horário de interdição restrito |
| `pequeno-sin-amenidades` | extintores, portón, luminarias, shut, fumigación, SGSST | ~10 ativos; plano enxuto vendável para conjunto pequeno |
| `con-piscina-y-amenidades` | base + piscina/gimnasio/cancha reforçados | rotina diária piscina + salvavidas (registro) |

Categorias fechadas (`category enum`): `elevacion, hidraulico, piscina, incendio, electrico, seguridad, accesos, comunicaciones, tecnologia, climatizacion, estructura, zonas, ambiental, gas, alcantarillado, cumplimiento`.

---

## 5. Testes cross-tenant / cross-role e aceite verificável

**Cross-tenant (RLS regra C):** (1) usuário do conjunto A não lê/edita ativo, plano, OT, certificado, custo do B por id direto (404, não 403 vazando existência); (2) FK composta rejeita OT do A apontando ativo/fornecedor do B; (3) job de cronograma/alertas com GUC de A não gera ocorrência em B; (4) L1 agregado não expõe linha de conjunto fora do vínculo da administradora; (5) PRO-C com engagement em A não acessa OT de B nem com id conhecido; (6) nenhuma policy `TO public` nas tabelas novas (teste de catálogo `pg_policies`); (7) importação em A não toca B; reimportação idempotente.

**Cross-role:** residente não vê custo/fornecedor/contrato (payload sem os campos, não só UI escondida); staff só OT atribuídas; portería só pré-autorizações da janela; consejo aprova mas não edita plano; executor não aceita a própria OT crítica; profissional-residente sem nenhum acesso; plataforma sem support session não lê conjunto; aplazamento de certificação legal sem aprovação consejo é rejeitado; OT de risco sem verificação SST vigente (M76) não confirma.

**Regras de domínio:** ocorrência de certificação não fecha sem certificado válido anexado; aplazar sem motivo/data nova falha; 2º aplazamento consecutivo em crítico escala e exige consejo; fatura sem OT aceita não vira CxP; valor de fatura ≠ contrato bloqueia conferência; interdição conflita com reserva confirmada (M7) e avisa; plano por horas dispara ao cruzar limiar (leitura manual e IoT); regenerar cronograma 2× = mesmas ocorrências (idempotência); seed 2× = mesmo estado; foto/evidência adulterada quebra verificação hash-chain M34; lembrete Baileys respeita opt-in e janela, com fallback registrado quando a sessão cai (mock do canal M74).

**Aceite verificável (frente pronta quando):**
1. Conjunto demo com os ~42 ativos do quadro, cronograma de 13 meses gerado, matriz anual renderiza e exporta PDF legível para consejo.
2. Fluxo completo em teste E2E: plano → ocorrência → OT → confirmação fornecedor → execução campo offline com checklist+fotos+assinatura → aceite segregado → certificado → custo→CxP → evento M74 registrado → audit verificável.
3. Semáforo legal L1 mostra o certificado vencido e o vencendo em 20d do seed, ordenado por gravidade, com drill-down auditado.
4. Importação do Excel do quadro (fixture) cria ativos/planos/histórico com diff correto e reimportação sem mudanças.
5. Suíte cross-tenant/cross-role acima verde; checks do repo verdes; zero policy `TO public` nova.

---

## 6. Épicos fatiados por onda (dono C + estimativa)

Estimativa em semanas-equipe (1 B + 1 Worker + revisão C), sem contar espera de fila de migrations. Coordenador integra ao backlog — **este documento não edita o backlog**.

| # | Épico | Onda | Dono C | Est. | Depende de |
|---|---|---|---|---|---|
| E-MAN-1 | Ativos+planos+cronograma: tabelas/RLS, geração idempotente 13m, matriz anual+PDF, seed §4.1 | W1 (piloto vendável: digitaliza o quadro) | System Designer | 3 sem | slot migration; M23 faceta |
| E-MAN-2 | OT de campo: checklist, fotos antes/depois, assinatura, offline PWA, aceite segregado, corretiva/PQRS→OT | W1 | System Designer (+FDE campo) | 3 sem | E-MAN-1; M5 |
| E-MAN-3 | Certificações+semáforo legal+alertas 60/30/15 via M74/Baileys, bloqueio sem certificado, M44 | W1–W2 | Integrações/API | 2 sem | E-MAN-1; núcleo M74 |
| E-MAN-4 | Fornecedores/contratos/custo: contrato, orçamento vs. real, fatura→CxP anti-fraude, desempenho→M43 | W2 | Integrações/API | 3 sem | E-MAN-2; M24/M43/M45/M35 |
| E-MAN-5 | Integrações de operação: portería (acesso técnico), reservas (interdição), aviso residente corte/interdição, M6 | W2 | Integrações/API | 2 sem | E-MAN-2/3; M3/M7 |
| E-MAN-6 | L1 administradora: semáforo multi-conjunto, vencidos, contratos, benchmark, compra coletiva B9 | W2 | System Designer | 2 sem | E-MAN-3/4; vínculo L1 |
| E-MAN-7 | Importação quadro/Excel+OCR assistido, templates por tipo de conjunto, catálogo plataforma | W2 | FDE (+SD) | 2 sem | E-MAN-1; M48 |
| E-MAN-8 | Aprovações/SLA/escalonamento completos, projeção de reposição p/ assembleia, informe rendición M32 | W2–W3 | System Designer | 2 sem | E-MAN-4; M36/M10 |
| E-MAN-9 | IoT condição/horas (M12/M68), IA OCR certificado/fatura com revisão, rotina diária piscina completa | W3 | Integrações/API | 3 sem | E-MAN-2/3; edge IoT |

Total: **9 épicos, ~22 semanas-equipe**; corte vendável mínimo = E-MAN-1+2+3 (**8 semanas**) — quadro digital + OT com evidência + semáforo legal, que é exatamente a dor dos 8 serviços "parciais" do relatório de administradoras.

**Riscos/decisões registradas (sem travar W1):** frequências/normas por cidade precisam de validação FDE/jurídico antes de virar template público (defaults editáveis mitigam); Baileys pode cair/ser banido (D6 — fallback email/push e abstração M74 são requisito do E-MAN-3, não opcional); OCR de quadro fotografado é assistido, nunca automático; limiares de aprovação/SLA são configuração por conjunto com defaults deste desenho.

**Assinatura:** System Designer C (desenho, fronteiras, telas, épicos) · Integrações/API C (eventos, contratos, rotas, M74/Baileys, IoT/OCR) — via coordenação Lume.

---
modulo: M78
estado: planejado
completude: 0
dono: SD
prioridade: P3
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---

# M78 Gestión ambiental, residuos y sostenibilidad: especificação técnica

> **Estado (2026-12-12):** `planejado` · 0% · P3 · dono SD (+FDE) — módulo novo
> do catálogo final do blueprint (B20, onda W3;
> [01-visao-papeis-modulos.md](../../desenhos/2026-12/blueprint/01-visao-papeis-modulos.md)
> §1.5/§2.4). Status de preparação: `documentado` com debate de 15 papéis
> registrado (§11); **não é `pronto`** enquanto os gates legais da §2 estiverem
> abertos. Jurisdição: `CO` (regras por `country_code`, nunca constante de
> código; Brasil fora do sistema, D-O1). Idioma da spec: pt-BR; textos ao
> usuário, rótulos e seed em es-CO; identificadores em inglês.

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> **Jurisdição aplicável:** `CO` (implementação atual). Os demais países entram pelo pacote `country_packs/<CC>/`, conforme a [arquitetura multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md).

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: Ley 1581, COP, America/Bogota, es-CO; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

## 1. Escopo

**Entra** — operação ambiental diária da copropiedad, orquestrada (não
executada fisicamente pela plataforma):

- **Resíduos e reciclagem:** pontos de coleta/shut por torre/zona, frações
  (orgânicos, recicláveis, ordinários, perigosos/RESPEL, volumosos, óleo de
  cozinha, eletrônicos, pilhas), calendário de coleta por fração, registro de
  entrega/retirada com peso estimado ou medido, gestor de resíduos contratado
  (empresa recolectora/recicladora) com certificado de disposição quando houver.
- **Shut e cuartos de basuras:** inventário do ponto (M23 patrimônio), rondas de
  verificação com check-point QR/NFC lido pelo app (D19), estado
  (limpo/saturado/contaminado/danificado), ocorrência e ordem de serviço (M11).
- **Consumo do bem comum:** leituras de medidores de água/energia/gás das áreas
  comuns (manual, foto do medidor ou integração M12 IoT quando existir), metas
  por período, alertas de desvio, rateio informativo por coeficiente — sem
  virar cobrança (cobrança é M8/M45).
- **Campanhas e educação:** campanhas de separação/reciclagem com adesão por
  unidade, material es-CO via M6/M74, indicadores de participação agregados.
- **Cumprimento ambiental:** obrigações recorrentes (ex.: plano de gestão de
  resíduos quando exigível, certificados) como itens do calendário M44 com
  evidência no cofre M16; relatório ambiental do período para consejo/asamblea.
- **Incidentes ambientais:** derramamento, shut obstruído, resíduo perigoso
  abandonado, praga associada — registro, responsável, prazo, encerramento com
  evidência; contato residente↔condomínio sempre via SAC (D21).

**Não entra:** infraestrutura/receita de energia e telecom (M50 — fronteira
fechada no blueprint §2.4); manutenção corretiva do shut/medidor (M11, este
módulo só abre e acompanha a ordem); contratação/licitação do gestor de
resíduos (M24/M32/M43); pagamento ao gestor (M8/M9/M35, só pagamento do
condomínio no app, D20); folha/PILA do pessoal de aseo (externo, M52 exporta
novedades); medição individual de consumo por unidade para faturar serviço
público (a empresa de serviço público fatura; aqui só bem comum e leitura
informativa agregada); SG-SST do pessoal exposto a resíduos (M76); venda de
material reciclável como receita (se houver, lançamento é M45/M8 com natureza
declarada — este módulo registra o fato físico e o certificado).

**Público:** admin_ph e administradora (operam), personal de aseo/mantenimiento
(registra rondas e entregas), consejo (metas e relatório), residente (calendário,
campanhas, reporte via SAC), gestor de resíduos externo (confirma retirada e
sobe certificado pelo portal M43), plataforma L0 (agregado anonimizado).

**Épica:** B3.4 Ambiental M78 + expansão (blueprint 06-backlog-ondas, onda 2/3,
dono System Designer). Dependências de fundação: M74 (notificação), M73
(eventos), M34 (audit_log), M16 (cofre), M44 (obrigações), check-points D19.

## 2. Bloqueios

Cópia datada de 2026-12-12; estado vigente em
[decisoes-autonomas.md](../../programa/gates/decisoes-autonomas.md).

| Gate/decisão | Estado | Efeito |
|---|---|---|
| G-M78-LEGAL-RESIDUOS | aberto `[PENDENTE-ASESOR]` | Quais obrigações de separação/plano de resíduos/certificado valem para PH residencial vs. mista/comercial em CO (nacional e municipal, ex. Bogotá) antes de prometer cumprimento ao cliente; até lá, obrigação é configurável por tenant com fonte citada, nunca regra embutida |
| G-M78-LEGAL-DATOS-CONSUMO | aberto `[PENDENTE-ASESOR]` | Leitura de consumo por unidade (se um dia entrar) e retenção Ley 1581; nesta spec só bem comum agregado |
| D6 (Julio, 2026-12-12) | decidida | WhatsApp não oficial via Baileys (M74) para avisos de coleta/campanha, opt-in e ritmo anti-ban; sem número pessoal de residente exposto ao gestor |
| D19 (Julio, 2026-12-12) | decidida | Check-point do shut/ponto: QR padrão, NFC também vale, leitura só pelo app da plataforma |
| D20 (Julio, 2026-12-12) | decidida | Só pagamento do condomínio no app; venda de reciclável e pago ao gestor nunca viram pagamento de terceiro no app |
| D21 (Julio, 2026-12-12) | decidida | Contato residente↔condomínio sobre resíduos via SAC, com registro de saída e transcrição de voz |
| Migration | sem slot | Entra na fila viva um turno por vez; nenhuma policy nova nasce `TO public` (regra C) |

## 3. Atores, permissões e matriz de partes

### 3.1 Permissões (papel × ação)

| Ação | platform_operator | administradora | admin_ph | consejo | staff aseo/mant. | residente | gestor resíduos (M43) |
|---|---|---|---|---|---|---|---|
| Configurar pontos/frações/calendário | ✖ | ✔ conjuntos vinculados | ✔ | lê | lê | lê calendário | lê próprias coletas |
| Registrar ronda/entrega/peso | ✖ | ✔ | ✔ | ✖ | ✔ | ✖ | ✔ confirma retirada |
| Lançar leitura de medidor comum | ✖ | ✔ | ✔ | lê | ✔ | ✖ | ✖ |
| Definir meta e publicar relatório | ✖ | propõe | ✔ | aprova meta | ✖ | lê relatório | ✖ |
| Reportar incidente | ✖ | ✔ | ✔ | ✔ | ✔ | ✔ via SAC (D21) | ✔ próprio âmbito |
| Subir certificado de disposição | ✖ | ✔ | ✔ | lê | ✖ | lê agregado | ✔ próprio |
| Ver dado de outra unidade | agregado anonimizado | ✖ | agregado | agregado | ✖ | ✖ | ✖ |

### 3.2 Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente (proprietário/inquilino) | shut limpo, coleta previsível, não pagar pelo vizinho | calendário e regras claras, reporte via SAC, dado próprio protegido | separar conforme regulamento, horários do shut | calendário, campanhas, relatório agregado | adesão a campanha | cuota (D20) | SAC/PQRS (M5) |
| Personal de aseo/mantenimiento | ronda simples, sem culpa automática por saturação | registro com evidência, EPP/SST via M76 | ronda no horário, reportar novidade | seus pontos e tarefas | marcar estado do ponto | — | via supervisor/SAC interno |
| Admin_ph | operação comprovável, custo sob controle | configurar calendário/metas, cobrar evidência do gestor | manter calendário, fechar incidentes, relatório ao consejo | tudo do tenant | operação diária | — | decisão do consejo pelo canal interno |
| Administradora (multi-conjunto) | mesmo processo em N conjuntos, comparável | operar conjuntos vinculados, agregado comparado | isolamento entre tenants, traspaso sem perder histórico | só conjuntos com link ativo | processo delegado | — | via contrato |
| Consejo | metas, custo e cumprimento sem virar operador | aprovar meta, ler relatório e certificados | decidir com ata, não expor unidade | agregados, metas, incidentes | meta e política ambiental | — | apontar omissão da administração |
| Gestor de resíduos/reciclador | rota clara, confirmação rápida, certificado aceito | ver suas coletas, subir certificado | retirar no horário, certificado verdadeiro | próprias coletas | confirmar retirada | recebe do condomínio fora daqui (M8) | via portal M43/contrato |
| Empresa de serviço público (água/energia) | leitura do medidor comum correta | — | faturar o bem comum | nada do sistema (integração futura M12/M50) | tarifa fora do sistema | recebe do condomínio (M8) | canal próprio |
| Autoridade ambiental/municipal | cumprimento de separação e disposição | requerer informação pelo canal legal | devido processo | só o requerido, com registro de entrega | fora do sistema | — | — (sistema cumpre e registra) |
| Profissional classe C (contador/revisor) | custo/receita de reciclável classificado | ler lançamentos ligados ao fato físico | sigilo, não alterar lançamento | financeiro do fato, sem dado de residente | classificação contábil | — | lançamento ao administrador |
| Plataforma GestiaPH | produto vendável, dado íntegro | agregado anonimizado, support session auditada | RLS regra C, Ley 1581, nenhuma sanção automática | metadado/agregado | produto, não casos | infra | via contrato |
| Agente IA (M19/M42) | propor alerta/campanha dentro do mandato | intenção registrada | contato de saída registrado no SAC (D21), humano aprova sanção/cobrança | escopo do mandante | propor, nunca multar | orçamento LLM | humano revisa |

### 3.3 Telas por contexto (7 contextos)

| Contexto | Telas |
|---|---|
| Plataforma L0 | Adoção M78 por tenant (agregado); support session com escopo ambiental |
| Administradora | Calendário e incidentes multi-conjunto; comparativo agregado de resíduos/consumo |
| Condomínio/admin | Pontos e frações; calendário de coleta; rondas e entregas; medidores do bem comum e metas; incidentes; relatório ambiental |
| Governo/consejo | Metas e relatório do período; certificados e obrigações (M44) |
| Residente | Calendário de coleta e regras do shut; campanhas; reportar via SAC; relatório agregado |
| Profissional-condomínio (C) | Custo/receita do fato ambiental para classificação (leitura) |
| Profissional-residente (R) | Sem tela própria: residente compartilha o relatório agregado; nenhum dado de terceiros |

## 4. Histórias e regras de negócio

- **US-1** Como admin_ph, quero configurar pontos de coleta/shut, frações e
  calendário por torre, para que residente e aseo saibam onde e quando dispor.
  **Aceite:** ponto criado com frações e janelas aparece no calendário do
  residente (es-CO) e na ronda do staff; alteração de calendário gera evento e
  aviso M74 aos afetados com opt-in.
- **US-2** Como personal de aseo, quero registrar a ronda do shut lendo o
  QR/NFC pelo app (D19) e marcar estado/foto, para comprovar a verificação sem
  papel. **Aceite:** leitura fora do ponto ou repetida em <5 min é rejeitada
  com erro tipado; estado `saturado/contaminado` abre incidente e notifica
  admin_ph; registro offline sincroniza idempotente.
- **US-3** Como gestor de resíduos, quero confirmar a retirada por fração com
  peso e subir o certificado, para fechar a coleta sem telefonema.
  **Aceite:** confirmação sem coleta agendada ou de outro tenant falha;
  certificado fica no cofre M16 ligado à coleta; peso fora da faixa histórica
  gera alerta, não bloqueio.
- **US-4** Como admin_ph, quero lançar leituras dos medidores do bem comum e
  comparar com a meta, para detectar vazamento/consumo anômalo cedo.
  **Aceite:** leitura menor que a anterior sem troca de medidor registrada é
  rejeitada; desvio acima do limiar configurado gera alerta e incidente
  opcional; nenhuma leitura gera cobrança automática.
- **US-5** Como residente, quero ver calendário, regras de separação e
  reportar shut sujo pelo SAC, para resolver sem ligar para a portería.
  **Aceite:** reporte nasce como caso SAC (D21) ligado ao ponto; residente não
  vê reporte nem dado de outra unidade; resposta do condomínio fica registrada
  no SAC.
- **US-6** Como consejo, quero relatório do período (kg por fração, % reciclado,
  consumo comum vs. meta, incidentes, certificados), para prestar contas à
  asamblea. **Aceite:** relatório reproduzível a partir dos registros (sem
  número digitado); período sem dado mostra ausência explícita, nunca zero
  inventado.
- **US-7** Como administradora, quero comparar conjuntos vinculados em
  agregado, para replicar o que funciona sem misturar tenants.
  **Aceite:** comparativo só inclui conjuntos com link ativo; remover o link
  retira o conjunto do comparativo na mesma transação de leitura.

**Regras:**

- **RN-1** Fração, janela e obrigação são dado configurável por tenant com
  `country_code` e fonte citada; nenhuma regra municipal/nacional é constante
  de código `[PENDENTE-ASESOR]` (G-M78-LEGAL-RESIDUOS).
- **RN-2** Nenhuma sanção, multa ou cobrança nasce automática de ronda,
  incidente ou desvio de consumo: agente sinaliza, humano decide com base no
  regulamento (M25 convivência quando aplicável).
- **RN-3** Peso é estimado ou medido com método declarado
  (`estimado|bascula|gestor`); relatório declara o método, não finge precisão.
- **RN-4** Check-point só é lido pelo app da plataforma (D19); QR impresso sem
  leitura no app não comprova ronda.
- **RN-5** Contato residente↔condomínio e condomínio↔administradora sobre o
  módulo é via SAC com registro de saída e transcrição de voz (D21); aviso
  massivo é M6/M74 com opt-in (D6 Baileys quando WhatsApp).
- **RN-6** Dinheiro: só pagamento do condomínio no app (D20); receita de
  reciclável e pago ao gestor são lançamentos M45/M8 ligados ao fato, nunca
  pagamento de terceiro pelo app nem take-rate oculto.
- **RN-7** Dado por unidade só existe como adesão a campanha e reporte SAC;
  ranking público de unidade por resíduo/consumo é proibido (exposição sem base).
- **RN-8** Certificado de disposição é evidência no cofre M16 com hash e
  retenção; certificado vencido/ausente vira obrigação vencida no M44, não
  bloqueio da coleta.

## 5. Modelo de dados

Planejado; migration no slot da fila viva. **Toda tabela:** `id uuid PK`,
`coproperty_id uuid NOT NULL` (tenant), `country_code char(2) NOT NULL`
(ISO 3166-1 alpha-2, `CO` nesta fase), `created_at/updated_at timestamptz`,
FK composta `(id, coproperty_id)` no padrão do schema, `ENABLE + FORCE ROW
LEVEL SECURITY`, policies **`TO gestiaph_app`** (regra C, sem exceção; helper
de RLS deve emitir o `TO`), grants mínimos, teste de policy por tabela.
Leitura de residente exige escopo de unidade/agregado no banco, não só na rota.
Append-only sem `UPDATE`/`DELETE` para `gestiaph_app`, hash-chain ancorada em
M34 `audit_log`.

| Tabela | Colunas essenciais (tipo, nulo, PII) |
|---|---|
| `waste_point` | `name text NN`, `kind text NN` (`shut|cuarto_basuras|punto_reciclaje|punto_peligroso|otro`), `location_ref text`, `asset_id uuid` (M23), `checkpoint_code text NN` único por tenant, `status text NN`; PII: não |
| `waste_fraction_config` | `waste_point_id uuid NN`, `fraction text NN` (`organicos|reciclables|ordinarios|peligrosos|voluminosos|aceite|electronicos|pilas`), `windows jsonb NN` (dias/horas locais), `legal_basis_ref text` (fonte da regra, RN-1), `active bool NN`; PII: não |
| `waste_collection` | `waste_point_id NN`, `fraction text NN`, `scheduled_for timestamptz NN`, `provider_id uuid` (M24/M43), `status text NN` (`programada|retirada|no_realizada|cancelada`), `weight_kg numeric(10,2)`, `weight_method text` (RN-3), `certificate_ref uuid` (cofre M16), `confirmed_by uuid`, `idempotency_key text NN` único por tenant; PII: não |
| `waste_round` (append-only) | `waste_point_id NN`, `staff_person_id uuid NN` (PII: sim, interna), `checkpoint_read_at timestamptz NN`, `read_method text NN` (`qr|nfc`, D19), `state text NN` (`limpo|saturado|contaminado|danificado`), `photo_ref uuid` (M16), `offline_idempotency_key text NN` único |
| `common_meter` | `kind text NN` (`agua|energia|gas`), `label text NN`, `asset_id uuid` (M23), `unit text NN` (`m3|kwh`), `iot_ref text` (M12, opcional); PII: não |
| `common_meter_reading` (append-only) | `common_meter_id NN`, `read_at timestamptz NN`, `value numeric(14,3) NN`, `source text NN` (`manual|foto|iot`), `photo_ref uuid`, `reader_person_id uuid` (PII: sim, interna), `meter_replaced bool NN default false` |
| `environmental_goal` | `period text NN` (`YYYY-MM`), `metric text NN` (`kg_reciclados|pct_reciclaje|agua_comun_m3|energia_comun_kwh`), `target numeric(14,3) NN`, `approved_by uuid` (consejo), `status text NN`; PII: não |
| `environmental_incident` | `waste_point_id uuid`, `kind text NN`, `description text NN`, `status text NN` (`abierto|en_revision|resuelto|archivado`), `sac_case_ref uuid` (D21), `work_order_ref uuid` (M11), `responsible_person_id uuid`, `due_at timestamptz`, `closed_at`, `closure_evidence_ref uuid`; PII: descrição pode conter — tratar como sim |
| `environmental_campaign` + `campaign_adhesion` | campanha: `title_es_co text NN`, `fraction text`, `starts_on/ends_on date NN`, `status`; adesão: `campaign_id NN`, `unit_id NN`, `adhered_by uuid` (PII: sim), único `(campaign_id, unit_id)` |
| `environmental_obligation` | vínculo M44: `obligation_ref uuid NN`, `kind text NN` (`plan_residuos|certificado|informe`), `legal_basis_ref text`, `evidence_ref uuid`, `due_on date NN`, `status text NN` |

Índices: `(coproperty_id, waste_point_id, scheduled_for)`,
`(coproperty_id, fraction, scheduled_for)`, único
`(coproperty_id, checkpoint_code)`, único `(coproperty_id, idempotency_key)`
nas tabelas de escrita sincronizável, `(coproperty_id, common_meter_id, read_at)`.

**Seed es-CO (obrigatório, um conjunto demo):** "Conjunto Mirador del Parque"
com 2 torres, 4 shuts + 1 cuarto de basuras + 1 punto de reciclaje, frações
orgánicos/reciclables/ordinarios com janelas, 8 coletas (6 retiradas com peso e
1 certificado, 1 no realizada, 1 programada), 12 rondas (1 saturado → incidente
resuelto via SAC), medidores de agua/energia comunes com 6 leituras e 1 desvio,
meta do mês aprovada por consejo, 1 campanha "Separa en la fuente" com adesões.
Textos es-CO, fuso `America/Bogota`, sem dado pessoal real.

## 6. API

Base `/v1/coproperties/:copropertyId/ambiental` (padrão das rotas atuais).
Erros tipados reusando `errors.ts`: `403 forbidden_role`, `404 not_found`
(cross-tenant é 404, nunca vaza existência), `409 collection_conflict`,
`422 checkpoint_invalid|reading_regression|fraction_not_configured`,
`429 rate_limited`. Escrita financeira não existe aqui (RN-6); escrita
sincronizável (ronda, confirmação) exige `Idempotency-Key`.

| Método e caminho | Papel | Entrada → resposta |
|---|---|---|
| `GET /puntos` · `POST /puntos` · `PATCH /puntos/:id` | leitura ampla no tenant; escrita admin | ponto+frações → ponto; `422 fraction_not_configured` |
| `GET /calendario?desde&hasta` | residente/staff/admin | → coletas e janelas do período |
| `POST /rondas` (QR/NFC, offline) | staff | leitura+estado+foto → ronda; `422 checkpoint_invalid`, idempotente |
| `GET /recolecciones` · `POST /recolecciones/:id/confirmar` | admin/gestor M43 | peso+método+certificado → coleta retirada |
| `GET /medidores` · `POST /medidores/:id/lecturas` | admin/staff | valor+fonte → leitura; `422 reading_regression` |
| `GET /metas` · `POST /metas` · `POST /metas/:id/aprobar` | admin propõe, consejo aprova | meta do período |
| `GET /incidentes` · `POST /incidentes` · `POST /incidentes/:id/cerrar` | conforme §3.1; residente via SAC | incidente com evidência de cierre |
| `GET /campanas` · `POST /campanas/:id/adherir` | residente própria unidade | adesão idempotente |
| `GET /informe?periodo=YYYY-MM` | admin/consejo/residente agregado | relatório reproduzível (US-6) |

Contratos Zod em `packages/contracts/src/ambiental.ts` (planejado):
`WastePoint`, `WasteFraction`, `CollectionConfirm`, `RoundCreate`,
`MeterReadingCreate`, `EnvironmentalGoal`, `IncidentCreate`,
`EnvironmentalReport`.

## 7. Eventos

Outbox M73 (produtor M78; payload mínimo sem PII: `coproperty_id`, IDs,
fração/métrica, timestamp):

| Evento | Consumidores |
|---|---|
| `ambiental.recoleccion_confirmada` | M74 (aviso), M14/M75 (KPI), M45 (fato p/ lançamento se houver receita/custo) |
| `ambiental.recoleccion_no_realizada` | M74 → admin_ph, M44 se virar obrigação |
| `ambiental.ronda_novedad` (saturado/contaminado) | M74, M11 (orden), SAC M33 |
| `ambiental.consumo_desvio` | M74 → admin_ph/consejo, M14 |
| `ambiental.incidente_abierto` / `ambiental.incidente_cerrado` | SAC M33, M74, M25 se virar caso |
| `ambiental.certificado_vencido` | M44, M74 |
| `ambiental.campana_publicada` | M6/M74 (opt-in, D6) |

## 8. Requisitos não funcionais

- Fuso `America/Bogota` (CO); janelas de coleta em hora local do tenant.
  Locale `es-CO` em todo texto ao usuário; moeda COP só como referência de
  lançamento M45/M8, nunca calculada aqui.
- Retenção: rondas/coletas/leituras 5 anos para relatório e auditoria;
  foto de ronda/incidente 12 meses no cofre M16 e depois expurgo registrado;
  dado pessoal mínimo (Ley 1581) — staff identificado só internamente.
- Auditoria: toda escrita gera `audit_log` M34; append-only com hash-chain.
- Offline: ronda e leitura manual funcionam offline no app e sincronizam
  idempotente; conflito vira registro sinalizado, nunca sobrescrita silenciosa.
- Rate-limit na confirmação do gestor (M43) e na leitura de check-point;
  QR do ponto não contém dado pessoal nem segredo reutilizável fora do app.
- Acessibilidade: calendário e regras legíveis em PWA, contraste e texto
  alternativo nas fotos de campanha.

## 9. Estado real no repo (2026-12-12)

**Zero código.** Conferido no worktree original (main `ec9cb33b`, antes da
limpeza de `/tmp`): nenhuma ocorrência de `waste_collection`, `recycling` ou
módulo ambiental em `apps/`/`packages/`; sem spec anterior, sem tabela, sem
rota, sem tela, sem seed. O módulo existe só como linha de catálogo no
blueprint (B20; §2.4 M78, dono SD+FDE, onda W3) e épico B3.4 no backlog.
Completude honesta: **0%**. Fronteiras já decididas: M78 × M50
(energia/telecom), M78 × M11 (ordem de serviço), M78 × M76 (SST).

## 10. Testes

Cada teste falha com defeito plausível de consumidor; cross-tenant, role e
parte são obrigatórios.

| ID | Mapeia | Caso |
|---|---|---|
| T-1 | US-1/RN-1 | Fração sem `legal_basis_ref` configura mas não bloqueia nem cobra; calendário es-CO visível ao residente |
| T-2 | US-2/RN-4 | Ronda com QR de outro tenant/ponto → `422`; repetida <5 min rejeitada; offline sincroniza 1 vez (idempotência) |
| T-3 | US-3 | Gestor confirma coleta de outro tenant → 404; certificado ligado no M16; reenvio com mesma `Idempotency-Key` não duplica |
| T-4 | US-4/RN-2 | Leitura regressiva sem troca → `422`; desvio alerta e **não** gera lançamento M8 |
| T-5 | US-5/RN-5/RN-7 | Reporte residente nasce no SAC; residente B não lê reporte/unidade de A (role+parte) |
| T-6 | US-6/RN-3 | Informe reproduz kg/% a partir dos registros e declara método de peso; mês sem dado ≠ zero |
| T-7 | US-7 | Administradora sem link ativo não vê o conjunto no comparativo (cross-tenant) |
| T-8 | §5 regra C | Policy de cada tabela é `TO gestiaph_app` + FORCE RLS; `gestiaph_app` sem UPDATE/DELETE nas append-only |
| T-9 | RN-6/D20 | Nenhuma rota aceita pagamento de terceiro; receita de reciclável só como fato para M45 |
| T-10 | D6/D21 | Aviso WhatsApp só com opt-in via M74/Baileys; contato de saída registrado no SAC |

## 11. Debate e decisões

Debate simulado da equipe completa (2026-12-12), resumido — não é decisão do CEO.

| Papel | Posição / objeção-condição |
|---|---|
| CEO | Entra no catálogo; não trava piloto vendável (P3/W3) |
| CTO | Reusar M73/M74/M16/M44; nenhum serviço novo |
| SD | Dono; fronteira M78×M50×M11×M76 fechada nesta spec |
| SA | Medidor comum manual primeiro; IoT M12 é fonte opcional, não pré-requisito |
| DP (design patterns) | Fato físico append-only + projeção de relatório; sem número digitado |
| CPO | Calendário e shut limpo são o valor visível ao residente |
| CFO | Sem take-rate; receita de reciclável declarada em M45 |
| COO | Ronda <1 min no app ou staff não usa; offline obrigatório |
| CMO | Campanha es-CO reaproveita M6; sem ranking de unidade (RN-7) |
| CHRO | Sem impacto direto; exposição do aseo é M76 |
| CCO | Vendável como cumprimento + relatório à asamblea, sem prometer norma |
| CCS | Reporte só via SAC (D21) reduz ligação à portería |
| CSO | QR sem segredo; foto de ronda com retenção curta |
| Legal | Gate G-M78-LEGAL-RESIDUOS antes de prometer cumprimento `[PENDENTE-ASESOR]` |
| Crítico | C-1: risco de virar "planilha de lixo" sem gestor confirmando — mitigado por confirmação M43 + alerta de não realizada; C-2: peso estimado vendido como exato — RN-3 declara método |

| ID | Decisão | Fonte | Estado |
|---|---|---|---|
| D-M78-1 | Módulo novo M78 (não expansão de M11/M50) | blueprint B20/§2.4 | aceita |
| D6 | WhatsApp Baileys não oficial, opt-in | Julio 2026-12-12 | aceita |
| D19 | QR padrão, NFC vale, leitura só no app | Julio 2026-12-12 | aceita |
| D20 | Só pagamento do condomínio no app | Julio 2026-12-12 | aceita |
| D21 | SAC canal único + registro de saída + transcrição | Julio 2026-12-12 | aceita |
| D-M78-2 | Obrigações ambientais CO por tenant com fonte | §2 | pendente asesor |

## 12. Perguntas abertas

| Pergunta exata | Dono | Prazo |
|---|---|---|
| Quais obrigações de separação/plano de resíduos/certificado se aplicam a PH residencial, mista e comercial em CO, por município? | asesor | antes de vender cumprimento |
| Retenção legal de certificado de disposição e de foto de ronda/incidente? | asesor | antes da migration |
| Meta ambiental aprovada por consejo basta ou exige asamblea quando implica custo? | asesor/CEO | antes de US-6 em produção |
| Gestor de resíduos confirma pelo M43 existente ou precisa conta leve própria? | engenharia/operação | desenho da fatia 2 |

## 13. Riscos e dependências

1. Norma municipal variável vendida como regra única → RN-1 + gate legal.
2. Gestor não confirma coleta → alerta de não realizada e relatório honesto.
3. Peso estimado sem método → RN-3 e T-6.
4. Dependência de M74/M44/M16 prontos; sem eles, aviso/obrigação/cofre degradam.
5. Foto de ronda virando vigilância de staff/residente → retenção curta, sem
   reconhecimento facial, acesso por papel.

## 14. Fora de escopo

Sem recorte de fase; cada item com dono de decisão: infraestrutura/receita de
energia (M50, D-M78-1), manutenção corretiva (M11), contratação do gestor
(M24/M32), folha/PILA (externo, blueprint B26), faturamento de serviço público
por unidade (empresa prestadora), ranking público de unidade (RN-7, proibido),
reconhecimento facial em shut/ponto (recusado no desenho de ocupação e aqui).

## 15. Backlog

| ID | Item | Épica | Dependência |
|---|---|---|---|
| M78-1 | Tabelas + RLS regra C + contratos Zod + seed es-CO | B3.4 | slot de migration |
| M78-2 | Pontos/frações/calendário + telas admin/residente | B3.4 | M78-1 |
| M78-3 | Rondas QR/NFC offline + incidentes via SAC | B3.4 | D19, M33 |
| M78-4 | Coletas + confirmação gestor M43 + certificado M16 | B3.4 | M43, M16 |
| M78-5 | Medidores do bem comum, metas, alertas de desvio | B3.4 | M74 |
| M78-6 | Campanhas, informe ao consejo/asamblea, obrigações M44 | B3.4 | G-M78-LEGAL-RESIDUOS para prometer cumprimento |

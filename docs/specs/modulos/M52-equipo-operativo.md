---
modulo: M52
estado: parcial
completude: 30
dono: DB
prioridade: P1
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---

# M52 Equipo operativo y administrativo del conjunto: especificación técnica

> **Estado auditado (2026-12-12):** `parcial` · 30% · P1 · dono DB — [índice único de módulos](../../modulos/README.md). Staff core 0101 + seed demo do catálogo; tenant real nasce sem catálogo (backfill #686); sem criar equipes/cargos por API. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

> Revisão DoR 2026-12-11: correções de evidência e gates aplicadas; estado de preparação segue bloqueado até parecer do qa-spec.

Status de evidência: `spec-only` (nenhuma tabela, rota ou contrato de pessoal de M52 existe; exceção: `oncall_contact`, configuração de plantão já implementada fora de pessoal; ver seção 9).
Status de preparação: `bloqueado` (gates G-RH-LABORAL, G-RH-TIME-ENGINE, G-RH-PAYROLL-EXPORT, G-DPA-GEO, G-DPA-BIO-STAFF e decisões D-1 a D-39 pendentes CEO/asesor).
Jurisdição: `CO` (única implementação). Brasil fora do sistema (D-O1). Demais países não decididos (D-J1). Regras de país são dado por `country_code` (`jurisdiction_rule`/`country_pack`), nunca constante de código.
Épica: `pendente CEO` (D-1; o catálogo já lista M52 como `Provisório`, linha M52 de [catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md)).
Producto fonte: [modulo-personal-colaboradores.md](../../product/modulo-personal-colaboradores.md). Departamento: [departamento-rh-recursos-humanos.md](../../product/departamento-rh-recursos-humanos.md) (DPT-05).

Convenção: "planeado" = não existe no código. Valor ou regra sem fonte = `[PENDENTE-ASESOR]` ou D-n/Q-n. Termos de produto em es-CO; identificadores em inglês.

---

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> **Jurisdição aplicável:** `CO` (implementação atual). Os demais países entram pelo pacote `country_packs/<CC>/`, conforme a [arquitetura multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md).

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: Ley 2101, Ley 1581, DIAN, America/Bogota, NIT, es-CO; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

## 1. Escopo

**Entra (planeado):**
- Cadastro do pessoal do conjunto com quatro tipos de vínculo (`employment`):
  - `direct`: empregado direto do conjunto (NIT do conjunto; contratante = copropiedad).
  - `management_company`: colaborador da empresa administradora com assignação a um ou mais `coproperty_id` (produto, linhas 46 e 51).
  - `vendor`: pessoal de proveedor, identificado por `vendor_id`. Só vínculo e leitura; sem avaliação individual (ver RN-6).
  - `agent`: agente com expediente de colaborador (`employment = agent`): cargo, função, área, supervisor humano responsável e `coproperty_id`. Mesmas regras e permissões de humano de mesmo cargo, operando 24/7; sem marcação (M39 não se aplica). Seção 3.4 e RN-13 a RN-21.
- **Grupos de primeira classe** (`team_code`), cada um com catálogo de roles configurável por conjunto:
  - `operativo`: vigilancia/portería, aseo y aseos, mantenimiento, jardinería, piscina, jefe de mantenimiento, otros.
  - `administrativo_conjunto`: atención al residente, recepción/secretaría operativa, contabilidad de apoyo, cartera de apoyo, compras de apoyo.
- Escala planejada: requisitos de cobertura por puesto (`coverage_requirements`), cuadrante semanal planejado (`shift_plans`) e alerta de hueco de cobertura.
- Competencias por role e país (`competency_requirements`, `staff_competencies`), com vencimento e exclusão automática da cobertura quando vencidas (RN-5).
- Supervisão: `supervisor_staff_id` em cada assignação; cadeia de aprovação de avaliação (RN-7).
- Avaliação de desempenho para `direct` e `management_company` (ciclo, rubrica, fluxo supervisor → admin PH), conforme produto e `G-RH-EVAL`.

- **Operación por agente (ADR-019):** cada função de equipe declara o que o agente executa sozinho, o que escala por `ApprovalRequest` e o que é `HUMAN_ONLY` (seção 4.3). Expediente, permissões, segregação, afastamento e desligamento: seção 3.4. Mandato, trilha e kill switch: seções 3.3 e 4.4. Inclui a equipe administrativa de conjunto.
- **Botão de pânico (seguridade):** atendimento humano, plantão 24/7, escalonamento e simulacros do grupo de segurança (seção 8.4). Acionamento, incidente, rondas e trilha são de M21; painel da portaria é de M3.

**Não entra (fronteira com outros módulos; ver tabela na seção 3.2):**
- Tarefas e ordens de trabajo: M11.
- Incidentes, rondas, acionamento de pânico, CCTV: M21. Atendimento humano do pânico, plantão e simulacros: M52 (seção 8.4).
- Marcación, relojes, turno realizado, excepciones e export de novedades: M39.
- Contrato, orden de compra, factura e evaluación de proveedor: M24. Portal y token de proveedor: M43.
- Minuta de portería e acesso de visitante: M3.
- Ata, convocatoria, quórum e secretaría de asamblea: M46 (catálogo, fila M46) e M10.
- Cuotas, estados de cuenta e cobranza de cartera: M8. Processo de cobranza jurídica e expedientes: M22.
- Libro contable, DIAN e NIIF: M13.
- Ativo e EPP como bem: M23 (ver D-8).

**Público:** admin PH (cadastro e escala), director de la administradora (cadastro de `management_company`, sujeito a D-2), consejo (reportes agregados), porteria (leitura do turno ativo), staff (perfil e turno próprios).

**Multi-país:** a estrutura de vínculo, equipo, role, escala e avaliação é a mesma em qualquer `country_code`. Jornada, festivos, competências obrigatórias, retenção e modelo de avaliação entram por `jurisdiction_rule`.

---

## 2. Bloqueos

| ID | Bloqueio | Efecto en M52 | Fuente | Estado |
|---|---|---|---|---|
| G-TENANT | Cumprido na etapa 1/E0.2 por ADR-036 ([DECIDIDO-CEO 2026-12-11, revogável], assinatura CISO sobre `8d9152ed`); isso não é GO de produção. B' continua gate de go-live. RLS e testes cross-tenant das tabelas M52 são critérios próprios de implementação, não pendências que reabram G-TENANT | Não declara tabelas M52 concluídas; B' bloqueia o go-live e cada tabela exige prova própria de isolamento | [decisoes-autonomas.md](../../archive/2026-12/programa/gates/decisoes-autonomas.md) L19; [ADR-036](../../architecture/adr/ADR-036-modelo-confianca-guc-tenant.md), seção "Fechamento do gate G-TENANT" | `cumplido` na etapa 1/E0.2; não é GO de produção |
| G-RH-LABORAL | Copy de UI e exports sem prometer nómina ou PILA substituta | Bloqueia GA de DPT-05 e de M52 | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) (gate G-RH-LABORAL); [debate-chro](../../archive/2026-12/programa/debates/debate-chro.md) R5 | `abierto` |
| G-RH-EVAL | Sem copy comercial de "evaluación" até documento de copy aprovado (P3 da fonte de produto) | Bloqueia GA da avaliação (RN-6, RN-7) | `critico-consolidado.md` (gate G-RH-EVAL) | `abierto` |
| G-RH-TIME-ENGINE | Motor de tempo laboral (pack CST + Ley 2101) aprovado por Legal | Bloqueia qualquer cálculo de jornada usado para cobertura | [decisoes-autonomas.md](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (linha G-RH-TIME-ENGINE); [ADR-007](../../architecture/adr/ADR-007-colombian-labor-time-engine.md) | `abierto` (corrigido na revisão DoR: a spec dizia `en progreso`) |
| G-RH-PAYROLL-EXPORT | Export para nómina de partner CO; não "nómina certificada" | M52 não exporta; export é de M39 | `critico-consolidado.md` (gate G-RH-PAYROLL-EXPORT) | `abierto` |
| G-DPA-GEO | Geolocalização de colaborador: opt-in, só turno ativo, default off | M52 não coleta localização | `critico-consolidado.md` (gate G-DPA-GEO); sem linha no registro canônico | `abierto` |
| G-DPA-BIO-STAFF | Biometria de colaborador (reloj): política do empregador e retenção de template | M52 não armazena biometria | [decisoes-autonomas.md](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (linha G-DPA-BIO-STAFF) | `abierto` (corrigido na revisão DoR: a spec dizia `en progreso`) |
| ADR-001 | RLS em todas as tabelas de domínio; `coproperty_id` como chave de tenant | Base de isolamento, inclusive de `management_company` (C-4) | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) | `accepted` |
| D-1 | ID M52 e colisões de catálogo | Nome de tabela e de módulo | Seção 11.2 | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): M52 mantém o ID; o catálogo já tem a entrada M52 (`Provisório`); IDs repetidos viram tarefa de limpeza do CTO: evita renumerar sem fonte |
| D-2 | Dono do cadastro do administrativo de administradora | Modelo de `staff_members` e RBAC | Seção 11.2 | `pendente CEO` + `pendente asesor` |
| G-AGENT-OPS | Mandato, `ApprovalRequest` de agente e kill switch por módulo e tenant não implementados | Bloqueia qualquer agente de M52 (seção 3.3) | [decisoes-autonomas.md](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (linha G-AGENT-OPS); [ADR-019](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md) | `abierto` (registro canônico; coincide com `critico-consolidado.md`, que também diz `abierto`) |
| G-AGENT-OS | Sem `AiRun` nem `ToolCall` em código | Bloqueia a trilha de agente (seção 4.4) | [decisoes-autonomas.md](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (linha G-AGENT-OS); [M42-agent-os.md](M42-agent-os.md) | `abierto` |
| ADR-019 §3 | Ações HUMAN_ONLY: firma com validez legal (G-LEGAL-ESIGN), presencia física (G-OPS), queja formal (G-SAC-TIER), contratación de terceros (CFO) | Limita o que o agente executa (seção 4.3) | [ADR-019](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md) | `accepted` |
| D-16 | Proposta de ADR "Agentes como colaboradores" (não accepted): modelo de agente como colaborador, RBAC e expediente | Modelo de `staff_members` (`employment = agent`), RBAC e fluxo de afastamento e desligamento | Seção 11.2 | `pendente CEO` + CHRO + Legal + CTO |
| G-PANICO-HUMANO | Atendimento humano em tempo real do pânico; ADR-019 §3 não lista pânico (D-20) | Bloqueia GA do botão (§8.4) e de RN-22 | [ADR-019](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md) §3 (seção "HUMAN_ONLY") | `propuesto` (emenda, D-20); sem linha no registro canônico |
| G-DPA-GEO-RES | Geolocalização de residente no acionamento: consentimento, uso só no acionamento, retenção (D-26) | Bloqueia envio de `location_ref` | `critico-consolidado.md` (gate G-DPA-GEO) cobre só colaborador | `propuesto`; sem linha no registro canônico |
| G-LEGAL-COMMS-HORARIO | Franja horária de aviso ao residente sobre pânico (M3 RN-10) | Bloqueia aviso a residente fora de horário | `critico-consolidado.md` (gate G-LEGAL-COMMS-HORARIO) | `abierto` (sem linha no registro canônico) |
| G-OPS | Runbook de portaria 24/7 e plantão de pânico (D-22, D-23) | Bloqueia níveis 1 e 2 de escalonamento | [decisoes-autonomas.md](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (linha G-OPS) | `en progreso` |
| G-COMMS-PLATFORM | Canal push ao residente e plano B offline (D-28) | Bloqueia aviso ao residente | [decisoes-autonomas.md](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (linha G-COMMS-PLATFORM) | `propuesto` |
| D5 (MQTT) | Conexão anônima: `infra/mqtt/mosquitto.conf` já tem `allow_anonymous false`, listener TLS 8883, `password_file` e `acl_file`; a ACL por `coproperty_id` é gerada por `infra/mqtt/provision-agent.sh` fora do git e não foi verificada no repo | Bloqueia dispositivo físico de pânico (RN-28) até verificar ACL por tenant e credencial por dispositivo | M3 L194; ADR-004 | `abierto` (corrigido na revisão DoR: a spec dizia `allow_anonymous true`) |

Sem gate próprio para a cobertura planejada: depende de G-TENANT e de D-4 (interface com M39).

---

## 3. Atores e permissões e matriz de partes

### 3.1 Matriz (planeada)

Roles reais: const `Role` em `apps/api/src/auth/roles.ts` (18 papéis): `platform_operator`, `platform_support`, `platform_finance`, `platform_compliance`, `platform_sales`, `director`, `admin_ph`, `accountant`, `presidente_consejo`, `consejero`, `tesorero_consejo`, `secretario_consejo`, `revisor_fiscal`, `porteria`, `supervisor_seguridad`, `staff`, `residente`, `copropietario`.

Roles de domínio (`role_code` em `staff_assignments`) **não são RBAC**. Não concedem acesso a outro módulo (D-5).

| Ação | admin_ph | director (administradora) | accountant | consejo (presidente/consejero) | porteria | staff (próprio) | residente / copropietario | Outros roles reais |
|---|---|---|---|---|---|---|---|---|
| Ver roster do conjunto (nombre, rol, turno) | ✔ | ✔ (sob D-2) | ✖ | ✖ | ✔ (turno ativo, mínimo) | ✖ | ✖ | ✖ |
| Criar staff e assignação `direct` | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Criar assignação `management_company` | ✖ | ✔ (sob D-2) | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Editar role, supervisor, equipo | ✔ | ✔ (sob D-2) | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Desligar assignação (`valid_to`) | ✔ | ✔ (sob D-2) | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Publicar cuadrante (`shift_plans`) | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Ver cobertura e huecos (agregado) | ✔ | ✔ | ✖ | ✔ | ✖ | ✖ | ✖ | ✖ |
| Registrar competência | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Ver perfil e turno próprios | ✔ | ✖ | ✖ | ✖ | ✖ | ✔ | ✖ | ✖ |
| Criar e fechar avaliação | ✔ (fecha) | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Supervisor avalia subordinado | supervisor (`supervisor_staff_id`) propõe; admin fecha | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Ver avaliação individual | ✔ | ✖ | ✖ | ✖ | ✖ | ✔ (própria, após fechamento) | ✖ | ✖ |
| Ver avaliação de proveedor (scorecard) | ✔ (via M24) | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Ver indicadores agregados de RH | ✔ | ✔ | ✔ (apoyo, agregado) | ✔ (agregado, sem nome) | ✖ | ✖ | ✖ | ✖ |

Regras:
- `residente` e `copropietario` não veem nenhum dado de pessoal (nem a 360 de vigilancia; produto, "sin 360 público de residentes para vigilancia").
- `platform_operator` não lê dados de pessoal de conjuntos (suporte com sessão auditada; G-PLATFORM-ADMIN).
- Decisão de quem vê o quê entre `admin_ph` e `director` depende de D-2.
- Agente (`employment = agent`) recebe Role de `roles.ts` pelo mesmo modelo de humano de mesmo cargo (RN-14). Nunca `platform_operator`; sem superusuário. Roles fora de `roles.ts` viram D-n (D-17).

### 3.2 Tabela de responsabilidade (fronteiras obrigatórias)

| Capacidade | Dono | M52 faz | M52 não faz |
|---|---|---|---|
| Ordem de trabalho, tarefa, status de tarefa | M11 | Referencia `staff_id` como ator | Cria, altera ou fecha OT |
| Incidente, ronda, pânico, CCTV | M21 | Lê `staff_id` do turno para cobertura | Registra rondas ou incidentes |
| Marcación, turno realizado, excepciones, novedades | M39 | Publica `shift_plans` (planejado) como entrada | Cria `TimeEntry` ou calcula jornada real |
| Contrato, OC, factura, evaluación de proveedor | M24 | Guarda `vendor_id` e liga `vendor` a assignação | Gerencia contrato ou pagamento |
| Portal, token e propuesta de proveedor | M43 | Nada | Emite token ou recebe propuesta |
| Minuta de portería e acesso de visitante | M3 | Expõe turno ativo de portería | Registra visita |
| Ativo e EPP como bem patrimonial | M23 (D-8) | Registra entrega de EPP como requisito de competência (`[PENDENTE-ASESOR]`) | Cadastra ativo |
| Ata, convocatoria, quórum, secretaría de asamblea | M46 (e M10) | Nada | Redige ou arquiva ata |
| Cuotas, estados de cuenta, cobranza de cartera | M8 | Atribui `staff` ao papel `cartera_apoyo` (sem acesso a cuentas) | Lê ou altera cuenta de residente |
| Proceso jurídico, expedientes, plazos de cobranza jurídica | M22 | Nada | Abre expediente ou plazo |
| Libro contable, DIAN, NIIF | M13 | Nada | Registra asientos; `contabilidad_apoyo` não escreve no libro |
| Compras de apoyo (solicitud, OC) | M24 | Atribui `staff` ao papel `compras_apoyo` | Emite OC |
| Documento do colaborador (arquivo) | M16 (ID duplicado, D-10) | Guarda metadados e vínculo (`StaffDocument`) | Guarda o arquivo binário |
| Expediente e execução de agente (cargo, permissões, afastamento, desligamento) | M52 (expediente); M42 (runtime) | Mantém cargo, permissões, supervisor e `status` do agente (RN-13 a RN-20) | Executa ação de negócio fora de mandato; aprova o que executou (RN-15) |
| Atendimento humano de pânico (plantão, escalonamento, simulacros) | M52 (seção 8.4) | Mantém plantão 24/7 e escala de pânico; agente de triagem sem ack (RN-22, RN-23) | Aciona, cria ou fecha incidente de pânico (M21); contata autoridade (M21 RN-04) |

### 3.3 Agentes operativos (ADR-019)

Agentes são colaboradores (`employment = agent`, seção 3.4): recebem Role de `roles.ts` pelo mesmo modelo de humanos, atuam em um `coproperty_id` por run e têm supervisor humano responsável. Trilha e limites: seção 4.4.

| Agente | Supervisor humano responsável | Âmbito | Escreve (planejado) | Lê | Kill switch |
| --- | --- | --- | --- | --- | --- |
| `agente-personal` | admin PH do conjunto; em `management_company`, director da administradora (sob D-2) | um `coproperty_id` por run | `shift_plans` (draft; publish condicional); `staff_members` só em `pre_registrado`; reatribuição de `assignee` em M11 (mesmo `team_code`); avisos via outbox | `staff_assignments`, `staff_competencies`, `coverage_requirements`; turno realizado de M39 (somente leitura); cargas de M11 | admin PH do conjunto; director (D-2); `platform_operator` (G-PLATFORM-ADMIN) |
| `agente-admin-conjunto` | admin PH do conjunto | um `coproperty_id` por run | roteamento de PQRS a M5 para `atencion_residente` do turno; agenda de recepción | roster e turno de `administrativo_conjunto` | idem |
| `agente-seguridad-triaje` | supervisor_seguridad (M21) ou admin PH do conjunto (D-20) | um `coproperty_id` por run | nota de triagem e escalonamento em incidente de pânico (`POST /v1/security/incidents/:id/escalations`, M21 §6); nunca ack nem fechamento | incidente, `panic_events`, última ronda e `location_ref` de M21; sem visualização de CCTV (RN-10 de M21 registra cada visualização) | admin PH do conjunto; supervisor de seguridad; `platform_operator` (G-PLATFORM-ADMIN) |

### 3.4 Agente como colaborador (proposta D-16)

Proposta de ADR "Agentes como colaboradores" (D-16, não accepted). Até decisão, o agente não é contratado no produto; o desenho abaixo é a referência do M52 e não cria ADR aceito.

| Atributo do expediente | Regra |
| --- | --- |
| Identificação | `employment = agent`, `agent_id` (registro do runtime, M42) e `full_name` como nome de exibição; sem `document_*`, telefone ou e-mail (RN-13) |
| Cargo e função | Cargo = `role_code` do catálogo do conjunto (RN-4); função = `funcion` em es-CO |
| Área | `team_code`: `operativo` ou `administrativo_conjunto` |
| Supervisor humano responsável | `supervisor_staff_id` obrigatório, apontando a humano ativo com Role `admin_ph` (ou director sob D-2). Agente não supervisiona agente (D-16) |
| Âmbito | `coproperty_id` por assignação; mais de um conjunto só em `management_company` (D-2) |
| Permissões | Role de `roles.ts` e `role_code` por assignação, pelo mesmo RBAC do humano de mesmo cargo. Sem superusuário, sem role especial (RN-14) |
| Situação | `status`: `active`, `suspended` (afastamento), `revoked` (desligamento) (RN-19, RN-20) |
| Histórico | `AiRun` e `ToolCall` (seção 4.4) e métricas de execução; revisão humana periódica pelo supervisor (RN-18) |

---

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Colaborador humano (direct/management_company/terceirizado) | vínculo claro, pontuação justa | ver própria ficha/pontuação, contestar falta nos 4 níveis | função e turno; sanção legal nunca automática, só com avaliação/assinatura do responsável | própria ficha | contestar | salário fora do app (D20) | contestação com devido processo/SAC |
| Admin_ph | equipe completa e coberta | cadastrar equipes/cargos, avaliar | catálogo base sem apagar histórico | equipe do conjunto | atribuir/avaliar | — | via administradora |
| Administradora | padrão de equipe da carteira | colaborador management_company em vários conjuntos | traspaso não derruba residente nem equipe do conjunto | carteira agregada | política com consejo | assinatura (M60) | via SAC/contrato |
| Consejo | custo e cobertura transparentes | agregado de equipe/pontuação | não ver dado pessoal nominal sem necessidade | agregado | orçamento | — | apontar avaliação injusta |
| Residente | serviço prestado e avaliável | avaliar qualidade quando atendido | avaliação verdadeira | cobertura publicada | avaliar | cota que financia equipe (D20) | PQRS/SAC |
| Agente (employment=agent) | cargo e supervisor como humano | mandato M42/M64 | sem TimeEntry/folha; registro AiRun/ToolCall | mandato | dentro do mandato | orçamento LLM | supervisor revisa |
| Plataforma (GestiaPH) | catálogo base em todo tenant novo | — | tenant real não nasce sem catálogo (backfill) | métricas de equipe | — | custo da operação | — |

## 4. Histórias e regras de negócio

### 4.1 Histórias

| ID | História | Fonte | Estado |
|---|---|---|---|
| US-1 | Como admin PH, quero cadastrar a un empleado directo con su rol y supervisor, para saber quién cubre cada puesto. | [modulo-personal-colaboradores.md](../../product/modulo-personal-colaboradores.md) (tipos de personal) | planeado |
| US-2 | Como director de la administradora, quiero asignar a un colaborador mío a varios conjuntos, para que cada conjunto vea solo su asignación. | produto, `management_company` (linhas 46 e 51) | planeado (D-2) |
| US-3 | Como admin PH, quiero definir requisitos de cobertura por puesto y ver huecos, para no quedar sin vigilancia en un turno. | produto (escala, cobertura mínima por puesto); [debate-coo](../../archive/2026-12/programa/debates/debate-coo.md) | planeado |
| US-4 | Como admin PH, quiero publicar el cuadrante semanal, para que el personal vea su turno. | produto (cuadrante, Tabla de Turnos) | planeado |
| US-5 | Como admin PH, quiero registrar competencias y su vencimiento, para no asignar a alguien sin habilitación vigente. | produto (catálogo de roles); RN-5 | planeado (Q-2, Q-4) |
| US-6 | Como administrador de apoyo, quiero ver quién atiende a cada residente y quién cubre cartera de apoyo, sin ver cuentas. | produto (administrativo de conjunto) | planeado |
| US-7 | Como supervisor, quiero proponer la evaluación de mi equipo, para que el admin PH la cierre. | produto (fluxo supervisor → admin) | planeado (D-7) |
| US-8 | Como personal de proveedor, quiero ver mi tarea y contrato, sin ver evaluación de otros. | produto (acesso limitado de `vendor`) | planeado (M24/M43) |
| US-9 | Como admin PH, quero dar a um agente cargo, função, área, permissões e supervisor como a um humano, para que cada ação tenha responsável e fique auditável. | pedido de modelo (irc); seção 3.4 | planeado (D-16) |
| US-10 | Como supervisor humano, quero receber do agente o pacote de contexto quando ele não puder atuar, para continuar a tarefa sem repetir ações. | ADR-019 §2 (degradação); RN-21 | planeado |
| US-11 | Como residente, quero um botão de pânico que envie um sinal silencioso à segurança, para pedir ajuda sem alertar quem me ameaça. | [produto](../../product/modulo-seguridad-conjunto.md) (linhas 146–147); [M21](M21-seguridad-conjunto.md) RN-05 | planeado (D-25, D-30) |
| US-12 | Como porteiro, quero ver o pânico no painel da portaria com prioridade máxima, sem trocar de tela, para atender em segundos. | [M3](M3-porteria.md) L244 (CPO, "portaria primeiro") | planeado (D-24) |
| US-13 | Como supervisor de segurança, quero que cada pânico vire incidente crítico com ronda e localização, para coordenar a resposta e fechar com evidência. | [M21](M21-seguridad-conjunto.md) RN-05, RN-07 | planeado (D-32) |

### 4.2 Reglas de negocio

| ID | Regra | Fonte | Estado |
|---|---|---|---|
| M52-R001 (RN-1) | Toda assignação tem `coproperty_id`, `staff_id`, `team_code`, `role_code` e `valid_from`. Sem `valid_to`, a assignação está ativa. | produto (`StaffAssignment`); ADR-001 | planeado |
| M52-R002 (RN-2) | `employment = management_company` exige assignação a pelo menos um `coproperty_id`; cada conjunto vê apenas as suas assignações. Nenhum conjunto lê dados de outro conjunto da mesma administradora. | produto (linhas 46, 51); ADR-001 | planeado (D-2, C-4) |
| M52-R003 (RN-3) | `employment = vendor` exige `vendor_id` e não cria `staff_members` com salário ou contrato de trabalho. O vínculo contratual é de M24. | produto (linha 52–53); seção 3.2 | planeado |
| M52-R004 (RN-4) | `role_code` deve existir no catálogo do conjunto (`staff_role_catalog`) e pertencer ao `team_code` indicado. Role fora do catálogo: 400 `role_not_in_catalog`. | produto (catálogo configurável, linha 55) | planeado |
| M52-R005 (RN-5) | Competência vencida (`expires_at < hoje` no `country_code`) remove o staff do cálculo de cobertura, sem apagar o registro. Prazos e competências obrigatórias por role vêm de `jurisdiction_rule`. | produto (catálogo); seção 8.1 | planeado (Q-2, Q-4; `[PENDENTE-ASESOR]`) |
| M52-R006 (RN-6) | Personal de `vendor` não recebe `PerformanceReview`. A avaliação é `VendorScorecard`, de M24/M43. | produto (linha 52, `VendorScorecard`); [debate-chro](../../archive/2026-12/programa/debates/debate-chro.md) | planeado |
| M52-R007 (RN-7) | A avaliação segue: supervisor propõe → admin PH fecha. Nenhum supervisor fecha a própria avaliação. A avaliação individual não é visível ao consejo nem a residentes. | produto (ciclos, rubricas, fluxo); `G-RH-EVAL` | planeado (D-7, Q-5) |
| M52-R008 (RN-8) | Não existe 360 público de residentes para vigilancia. | produto ("sin 360 público de residentes para vigilancia") | planeado |
| M52-R009 (RN-9) | Cuadrante planejado não cria registro de marcación. Turno realizado vem de M39. | seção 3.2; [M39-asistencia.md](M39-asistencia.md) | planeado (D-4) |
| M52-R010 (RN-10) | Aviso de hueco de cobertura sai por evento via outbox; nunca por publicação direta de canal. | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md); [plataforma…eventos.md](../../engineering/plataforma-comunicaciones-notificaciones-eventos.md) | planeado |
| M52-R011 (RN-11) | Jornada, festivos, horas extra e máximos de turno são dados de `jurisdiction_rule` (CO: `[PENDENTE-ASESOR]`; ver G-RH-TIME-ENGINE). M52 não calcula jornada legal. | `critico-consolidado.md` (gate G-RH-TIME-ENGINE) | planeado (bloqueado) |
| M52-R012 (RN-12) | `country_code` é obrigatório em `staff_members`, `staff_assignments`, `competency_requirements`, `shift_plans`. Sem ele: 400 `country_code_required`. | [multi-pais-nucleo-y-adaptadores.md](../../architecture/multi-pais-nucleo-y-adaptadores.md); [README de módulos](README.md) (Jurisdição) | planeado |
| M52-R013 (RN-13) | `employment = agent` exige `agent_id`, `full_name` (nome de exibição), `funcion`, `role_code` (cargo), `team_code` (área), `supervisor_staff_id` apontando a humano ativo, `coproperty_id` e `country_code`. Sem um deles: 400 `agent_profile_incomplete`. | pedido de modelo (irc); seção 3.4 | planeado (D-16) |
| M52-R014 (RN-14) | Agente recebe permissões pelo mesmo RBAC do humano de mesmo cargo: Role de `roles.ts` e `role_code` do catálogo. Sem superusuário; `platform_operator` é proibido para agente. Role fora de `roles.ts` não é atribuído: vira D-17 e, até decisão, a atribuição retorna 400 `role_not_in_rbac`. | `apps/api/src/auth/roles.ts` (const `Role`); ADR-019 §2 | planeado (D-16, D-17) |
| M52-R015 (RN-15) | Segregação de funções: agente não aprova pagamento, OC ou ação que ele criou ou executou (`approver_id` diferente do ator em `AiRun`/`ToolCall`). Aprovador de `ApprovalRequest` é sempre humano. Mesma regra do humano: sem auto-aprovação (RN-7). Violação: 403 `segregation_of_duties`. | ADR-019 §2; RN-7; T-5 | planeado |
| M52-R016 (RN-16) | HUMAN_ONLY (ADR-019 §3) e `ApprovalRequest` valem para agente com a mesma regra do humano de mesmo cargo. Ação HUMAN_ONLY por agente: 403 `human_only_action` e a tarefa vai à fila humana. Excepções da seção 4.3 geram `ApprovalRequest`. | ADR-019 §3; seção 4.3 | planeado |
| M52-R017 (RN-17) | Escala 24/7: `coverage_requirements.coverage_mode = continuous` cobre o posto sem cuadrante de marcación. M39 não se aplica a agente: sem `TimeEntry`, reloj, folha ou jornada. O registro de horas do agente é log de execução (`AiRun` início e fim, `ToolCall`). Sem cálculo de jornada legal (RN-11). | seção 3.2; RN-9; ADR-019 §2 | planeado (G-RH-TIME-ENGINE para humanos) |
| M52-R018 (RN-18) | Expediente do agente: cargo, função, permissões (assignação ativa), histórico de `AiRun`/`ToolCall`, métricas (execuções, erros, handoffs, excepções, tempo de resposta) e revisão humana periódica pelo supervisor. Métricas não substituem revisão humana. Sem 360 de residentes (RN-8). | seção 4.4; RN-6, RN-8 | planeado (D-16) |
| M52-R019 (RN-19) | Afastamento = suspensão: `staff_assignments.status = suspended` aciona o kill switch (4.4). Sem novo `AiRun`; pendências vão à fila humana (RN-21). Reativação só por `ApprovalRequest` aprovada por humano diferente do solicitante. | seção 4.4; M19 RN-16 | planeado (G-AGENT-OPS) |
| M52-R020 (RN-20) | Desligamento do agente = revogação de todas as permissões: Roles e assignações fechadas (`status = revoked`, `valid_to`), mandato encerrado e `ApprovalRequest` pendentes transferidas ao supervisor humano. Registro preservado (append-only). Executado por admin PH; agente nunca revoga a si mesmo. Retenção do registro: Q-1. | RN-7; seção 5.7; D-19 | planeado (D-19) |
| M52-R021 (RN-21) | Handoff ao humano: quando o agente não pode atuar (suspensão, fora de mandato, sem permissão, erro repetido ou excepção sem resposta no prazo D-15), a tarefa vai ao supervisor humano ou ao humano de plantão do `team_code`, com pacote de contexto: `run_id`, tarefa, último `ToolCall`, motivo, prazo e ações já executadas (para não duplicar). Sem pacote, não há handoff. | ADR-019 §2 (degradação); M19 RN-16 | planeado |
| M52-R022 (RN-22) | Pânico exige atendimento humano em tempo real. Agente não confirma recebimento, não fecha e não substitui o atendimento. Sem humano no prazo D-21, o incidente sobe ao nível seguinte (D-22, D-23). | [ADR-019](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md) §2 e §3; D-20 | proposto (D-20) |
| M52-R023 (RN-23) | Agente de triagem: pode ler incidente, `location_ref`, última ronda, registrar nota e escalonar (M21 §6, L211). Ack ou fechamento por agente: 403 `human_only_action`; tarefa vai à fila humana. | RN-16; M21 §6 (L211) | planeado (D-20) |
| M52-R024 (RN-24) | Accionamiento del residente (**propuesta bloqueada, #390**): un gesto, sin pantalla de confirmación, sin sonido y sin relé ni sirena en la app. Cada toque genera su propia `Idempotency-Key`; repetir con la misma clave no crea un segundo incidente. Hasta que D-10 (M21) + D-30 (abajo) decidan, rige M21 RN-06: confirmación obligatoria y `residente` fuera del endpoint `POST /v1/security/panic`. | [debate-cso](../../archive/2026-12/programa/debates/debate-cso.md) Rodada 1; M21 RN-06 (conflicto, D-25) | propuesto (D-25 `[PENDENTE-CEO]` + CSO) |
| M52-R025 (RN-25) | Cada acionamento cria `security_incidents` com `source = panic`, severidade `critical` (M21 RN-05) e `panic_events` com `coproperty_id`, `unit_id`, `triggered_by_user_id` (campo proposto em M21, D-30) e `location_ref` se consentido. | [M21](M21-seguridad-conjunto.md) §5 (L106–152) | planeado |
| M52-R026 (RN-26) | Painel da portaria: o acionamento aparece no topo, sem navegação, com unidade, torre e localização. O nome do residente não aparece para a portaria. | [M3](M3-porteria.md) L244 (portaria primeiro); [INFERÊNCIA] na exclusão do nome (privacidade) | proposto (D-24) |
| M52-R027 (RN-27) | Ronda: o incidente indica o checkpoint mais próximo de `location_ref`; o desvio aparece na ronda ativa do vigilância (`patrol_runs`). M52 não cria nem fecha ronda. | [M21](M21-seguridad-conjunto.md) §5 (L154–162), RN-08 (L93) | planeado |
| M52-R028 (RN-28) | Botão físico (apartamento ou torre), opcional: publica em `gestiaph/{coproperty_id}/security/alarm/{device_id}` com `type = panic`; mesma trilha de RN-25. Sem TLS, credencial por dispositivo e ACL por tenant, não entra em produção. TLS já configurado em `infra/mqtt/mosquitto.conf`; credencial e ACL por dispositivo ainda não verificadas. | M12 (tópico); `infra/mqtt/mosquitto.conf`; [ADR-004](../../architecture/adr/ADR-004-access-oem-adapters.md); M3 L194 (D5) | bloqueado (D5) |
| M52-R029 (RN-29) | Trilha imutável: `security_incident_events` (append-only) registra quem acionou (ID visível só a supervisor e admin PH), hora, localização, primeiro ack humano, tempo até ack, ações e fechamento. Retenção em D-29. | [M21](M21-seguridad-conjunto.md) §5 (L130–140); RN-11 (L96) | planeado (D-29) |
| M52-R030 (RN-30) | Fechamento de `critical`: exige os campos de M21 RN-07 (ações, autoridades contatadas sim/não, responsável, hora). Contato com autoridade é registro manual; a plataforma não liga. | [M21](M21-seguridad-conjunto.md) RN-04 (L89), RN-07 (L92) | planeado |
| M52-R031 (RN-31) | Falso acionamento e abuso: limite por usuário e unidade; excesso retorna 429 e não cria incidente; `is_drill` fica fora de KPI e de incidente real. | [M21](M21-seguridad-conjunto.md) §6 (L210, 429); D-27, D-29 | proposto (D-27) |
| M52-R032 (RN-32) | Número de emergência e contato externo vêm de `country_pack` (CO hoje); nenhuma constante de país no código. Copy aprovada: "Registro de gestión del despacho externo (123). GestiaPH no realiza la llamada." | [M21](M21-seguridad-conjunto.md) RN-15 (L100); D-31 | pendente G-LEGAL-MKT |

### 4.3 Operación por agente: qué ejecuta, qué escala, qué es HUMAN_ONLY

Regra (ADR-019 §1): o agente age por default. Escala por `ApprovalRequest` (dono e prazo; D-14, D-15) em excepções. `HUMAN_ONLY` vem da lista do ADR-019 §3 ou, quando marcado como proposta, depende de emenda (D-n, CEO). O agente com `employment = agent` segue a mesma linha de HUMAN_ONLY e de ApprovalRequest que o humano de mesmo cargo (RN-16).

| Función | (1) Agente ejecuta sozinho, dentro de mandato | (2) Excepción → ApprovalRequest | (3) HUMAN_ONLY |
| --- | --- | --- | --- |
| Escala y cuadrante (operativo) | Gera borrador semanal a partir de `coverage_requirements`; publica quando a cobertura mínima fecha, sem competência vencida e sem sobreposição (`overlaps_same_staff`) | Hueco de cobertura; horas acima de `shift_max_hours` (RN-11); staff sem competência exigida → admin PH (D-15) | — |
| Recordatorios (turno publicado, competencia por vencer, capacitación) | Envia aviso ao staff via outbox (`shift_plan.published.v1`, `staff.competency_expiring.v1`), no horário de `jurisdiction_rule` | Falha de entrega repetida; aviso com dado sensível → revisão humana | — |
| Reatribuição de tarea (M11) | Reatribui OT ao staff do mesmo `team_code` e `role_code`, com turno disponível e sem sobrecarga | Reatribuição entre `team_code` (operativo ↔ administrativo_conjunto) ou sem candidato → admin PH | — |
| Checklist de puesto | Gera checklist por `post_id` a partir do role e registra cumprimento como tarefa em M11 | Item crítico não cumprido em puesto de vigilancia → admin PH. Incidente real vai a M21 | — |
| Alerta de cobertura mínima | Emite `coverage.gap_detected.v1` e avisa admin PH; um aviso por hueco (dedupe) | Hueco sem resolução no prazo D-15 → director da administradora | Contratar terceiro para cubrir hueco (ADR-019 §3, "contratación de terceros", CFO) |
| Relatório de habilitaciones vencidas | Gera relatório semanal por staff e role; retira da contagem de cobertura quem tem competência vencida (RN-5) | Retirar pessoa de puesto ou pedir substituição → admin PH | — |
| Pré-cadastro de staff | Cria `staff_members` em `pre_registrado` a partir de carga do admin PH; valida `country_code`, campos e duplicidade (RN-12) | Ativar assignação (`valid_from` efetivo) → admin PH; em `management_company`, director (D-2) | Assinar contrato de trabalho com validez legal (ADR-019 §3, G-LEGAL-ESIGN) |
| Atención al residente (administrativo) | Roteia PQRS e solicitudes a M5 para `atencion_residente` do turno; registra SLA | Solicitud fora de SLA → admin PH | Queja formal que exige decisión de administración (ADR-019 §3, G-SAC-TIER) |
| Recepción y secretaría operativa | Agenda turno de recepción e avisa cobertura | Mudança de turno com cobertura abaixo do mínimo → admin PH | Entrega física de llaves e inspección (ADR-019 §3, G-OPS) |
| Contabilidad, cartera y compras de apoyo | Nada além de atribuição de pessoa e relatório de cobertura; fluxos de M13, M8 e M24 têm seus próprios agentes | Pessoa de apoyo sem competência de sistema → revisão humana | Dictamen y cambio de texto de cobranza (ADR-019 §3, G-LEGAL-COBRANZA); decisión de precio y contratación de terceros (CFO) |
| Desligamiento de colaborador | Nada: M52 não encerra assignação por agente | Encerrar `valid_to` → admin PH com Legal | Proposta de emenda ADR-019 §3 (D-11) |
| Sanción disciplinaria | Nada | Qualquer registro de falta → revisão humana | Proposta de emenda ADR-019 §3 (D-12) |
| Dictamen laboral | Nada; agente só lê regra de país | Pergunta laboral → Legal (asesor) | Proposta de emenda ADR-019 §3 (D-13) |
| Operação 24/7 de agente (cobertura contínua) | Cobre o posto com `coverage_mode = continuous`; registra execução em `AiRun`/`ToolCall`; não registra marcación (RN-17) | Sem cobertura (suspensão, falha ou sem permissão) → handoff ao humano de plantão (RN-21) | — |
| Pânico do residente: triagem | Lê incidente, `location_ref` e última ronda; registra nota; escalona ao plantão (RN-23) | Sem humano no prazo D-21 → nível seguinte (`panic_escalation_steps`) | — |
| Pânico: atendimento, contato externo e fechamento | Nada | Nada | Atender, confirmar recebimento, decidir contato externo e fechar `critical` (ADR-019 §3 não lista pânico; emenda proposta em D-20) |

### 4.4 Mandato, trilha y kill switch

- **Trilha:** cada run gera `AiRun` (`coproperty_id`, agente, supervisor humano responsável, status, início, fim, custo); cada chamada de ferramenta gera `ToolCall` (run, ferramenta, parâmetros sem PII, resultado, timestamp). Ambos append-only, com actor = agente (ADR-019 §2; [ADR-013](../../architecture/adr/ADR-013-agent-os-platform-runtime.md) `:28`).
- **ApprovalRequest:** cada excepção da seção 4.3 gera `ApprovalRequest` ligada ao `run_id`, com dono, prazo (D-15) e decisão da persona, registrada no mesmo run.
- **Estado:** `spec-only`. Sem `AiRun`, `ToolCall` nem kill switch de agente em `apps/` nem `packages/` (grep). `ApprovalRequest` existe só como fluxo de assinatura em `apps/api/src/modules/approvals-signature/domain.ts` (`assertApprovalRequestOwner`), não como o mandato de agente desta seção. Modelo proposto em [M42-agent-os.md](M42-agent-os.md), não implementado.
- **Limites do mandato:** escrita só no `coproperty_id` do run; sem leitura de dados de M8, M13, M22 ou M24; sem alteração de `staff_assignments` (role, equipo, supervisor, `valid_to`), `performance_reviews` ou `staff_competencies`; ferramentas por registro do agente (ADR-013), sem shell; umbrales em D-15 `[PENDENTE-ASESOR]`.
- **Kill switch:** por agente, por módulo (M52) e por `coproperty_id`. Efeito igual ao M19 RN-16: nenhum `AiRun` novo; pendências vão a `dead` ou revisão humana. Depende de G-AGENT-OPS.
- **Handoff:** se o agente não pode atuar, aplica-se RN-21 (pacote de contexto ao humano responsável).


---

## 5. Modelo de dados

Hoje não existe tabela de pessoal no Postgres. `apps/api/db/migrations/` tem 67 arquivos `.sql`, de `0000_better_auth_core.sql` a `0098_m16_m53.sql`, sem tabela de pessoal (`oncall_contact`, de `0029_oncall_contacts.sql`, é de outro módulo). Todas as tabelas abaixo são **planejadas**. Chave de tenant: `coproperty_id` (ADR-001). Dados de identificação são PII. Tabelas 5.2, 5.4, 5.5, 5.6 e 5.9 ainda não têm tipo, nulidade, PII nem índices: `[PENDENTE-ASESOR]` (Q-13).

### 5.1 `staff_members` (planeada)

| Coluna | Tipo | Nulo | PII | Nota |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| employment | enum (`direct`, `management_company`, `vendor`, `agent`) | não | não | RN-1 a RN-3; `agent` por RN-13 a RN-21 |
| employer_coproperty_id | uuid | sim | não | Preenchido em `direct` |
| employer_company_id | uuid | sim | não | Administradora, em `management_company` (D-2) |
| vendor_id | uuid | sim | Indireto | Só em `vendor` (M24) |
| agent_id | uuid | sim | não | Só em `agent` (RN-13); registro do runtime (M42) |
| funcion | text | sim | não | Só em `agent`; texto em es-CO (RN-13) |
| country_code | char(2) | não | não | `CO` (dado, sem constante) |
| full_name | text | não | sim | |
| document_type | text | sim | sim | Valores por `country_code` (`[PENDENTE-ASESOR]`) |
| document_number | text | sim | sim | Cifrado em repouso |
| phone / email | text | sim | sim | Mínimo necessário |
| active | boolean | não | não | |
| created_at / updated_at | timestamptz | não | não | |

Sem salário, conta bancária ou dado de saúde nesta tabela. Campos de nómina ficam fora do M52 (G-RH-PAYROLL-EXPORT).

### 5.2 `staff_teams` e `staff_role_catalog` (planejadas)

| Tabela | Colunas-chave | Nota |
|---|---|---|
| `staff_teams` | `coproperty_id`, `team_code` (`operativo`, `administrativo_conjunto`), `name_es` | Grupo de primeira classe |
| `staff_role_catalog` | `coproperty_id`, `role_code`, `team_code`, `name_es`, `competency_profile_id?` | Catálogo configurável; roles de domínio (seção 3.1) |

Roles iniciais por `team_code` (configuráveis): `operativo` → `portero`, `aseadora`, `mantenimiento`, `jardinero`, `piscinero`, `jefe_mantenimiento`, `otro_operativo`. `administrativo_conjunto` → `atencion_residente`, `recepcion`, `contabilidad_apoyo`, `cartera_apoyo`, `compras_apoyo`.

### 5.3 `staff_assignments` (planeada)

| Coluna | Tipo | Nulo | PII | Nota |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | Tenant, RLS |
| staff_id | uuid | não | não | FK `staff_members` |
| team_code | text | não | não | FK lógica a `staff_teams` |
| role_code | text | não | não | RN-4 |
| supervisor_staff_id | uuid | sim | Indireto | Obrigatório para `agent` (RN-13) |
| valid_from | date | não | não | |
| valid_to | date | sim | não | Nulo = ativa |
| status | enum (`active`, `suspended`, `revoked`) | não | não | Padrão `active`. Suspensão = afastamento (RN-19); revogação = desligamento (RN-20) |

Índice: `(coproperty_id, staff_id, valid_from)`; unicidade de assignação ativa por `(coproperty_id, staff_id, role_code)`.

### 5.4 Escala e cobertura (planejada)

| Tabela | Colunas-chave | Nota |
|---|---|---|
| `staff_posts` | `coproperty_id`, `name_es`, `zone` | Puesto (portería torre 1, ronda sótano…) |
| `coverage_requirements` | `coproperty_id`, `post_id`, `role_code`, `weekday`, `time_from`, `time_to`, `min_headcount`, `coverage_mode` (`shift`, `continuous`), `country_code` | Cobertura mínima por puesto (US-3); `continuous` = 24/7 de agente (RN-17) |
| `shift_plans` | `coproperty_id`, `staff_id`, `post_id`, `plan_date`, `time_from`, `time_to`, `status` (`draft`, `published`, `cancelled`), `published_at`, `country_code` | Cuadrante planejado. Não é `TimeEntry` (RN-9) |

### 5.5 Competências (planejadas)

| Tabela | Colunas-chave | Nota |
|---|---|---|
| `competency_requirements` | `country_code`, `role_code`, `competency_code`, `required`, `jurisdiction_rule_ref` | Dado de país; CO sem fonte = `[PENDENTE-ASESOR]` |
| `staff_competencies` | `coproperty_id`, `staff_id`, `competency_code`, `issued_at`, `expires_at`, `evidence_document_id?` | RN-5; evidência em M16 |

### 5.6 Avaliação (planejada; só `direct` e `management_company`)

| Tabela | Colunas-chave | Nota |
|---|---|---|
| `review_cycles` | `coproperty_id`, `period_from`, `period_to`, `status` | Ciclo |
| `review_rubrics` | `coproperty_id`, `role_code`, `criteria` (JSON com pesos) | Rubrica por role; não contém dado de residente |
| `performance_reviews` | `coproperty_id`, `staff_id`, `cycle_id`, `supervisor_staff_id`, `score`, `status` (`draft`, `proposed`, `closed`) | RN-6, RN-7 |

Índice: unicidade `(coproperty_id, staff_id, cycle_id)`. Escrita de `closed` só por `admin_ph`.

### 5.7 `staff_documents` e auditoria

- `staff_documents`: `staff_id`, `doc_type`, `file_ref` (ID em M16), `expires_at?`. PII indireta. Arquivo em M16 (D-10).
- `staff_change_log`: append-only (`INSERT`/`SELECT`, sem `UPDATE`/`DELETE` para a role da aplicação). Registra mudanças de assignação, role, supervisor e status.

### 5.8 Regras por país (`jurisdiction_rule`)

`jurisdiction_rule` (`country_code`, `rule_key`, `value`, `source_ref`, `estado`). Chaves previstas: `staff_document_types`, `competency_required_by_role`, `competency_validity_months`, `shift_max_hours`, `holiday_calendar_ref`, `review_model`, `staff_retention_months`. Todos os valores de CO ficam `[PENDENTE-ASESOR]` até Q-2 a Q-5.

### 5.9 Pânico (planejadas)

| Tabela | Colunas-chave | Nota |
|---|---|---|
| `panic_on_duty` | `coproperty_id`, `country_code`, `post_id`, `staff_id`, `time_from`, `time_to` | Plantão 24/7 do pânico; `staff_id` de M52; sem documento |
| `panic_escalation_steps` | `coproperty_id`, `country_code`, `level` (1 portaria; 2 central externa ou supervisor), `responder_role_code`, `ack_deadline_seconds`, `valid_from`, `valid_to` | Ordem de atendimento; valores em D-21, D-22, D-23 |
| `panic_drills` | `coproperty_id`, `country_code`, `scheduled_at`, `closed_at`, `result` (`ok`, `failed`, `partial`), `closed_by_staff_id` | Simulacro periódico (D-29) |

Acionamento, incidente e trilha ficam em M21 (`security_incidents`, `panic_events`, `security_incident_events`). Extensões propostas em M21 (dono M21, sem edição aqui): `panic_events.triggered_by_user_id` (D-30), `panic_events.is_drill` (D-29) e o endpoint `POST /v1/security/panic/:id/ack`.

---

## 6. API

Estado real: somente `GET /v1/workforce/tasks` e `PATCH /v1/workforce/tasks/:id` existem (`apps/api/src/app.ts`, rotas `.get`/`.patch` de `/v1/workforce/tasks`; `apps/web/src/api/operations.ts`). Plantão de conjunto já tem rotas `/v1/oncall-contacts` (módulo `apps/api/src/modules/oncall/`), fora do escopo de pessoal. Todo o restante é **planejado**.

| Método | Caminho | Papel | Entrada | Resposta | Erros | Estado |
|---|---|---|---|---|---|---|
| GET | `/v1/workforce/teams` | admin_ph, director (D-2), porteria | — | 200 equipos e roles do conjunto | 403 | planeado |
| POST | `/v1/workforce/staff` | admin_ph | `employment` (`direct`, `management_company`, `vendor`, `agent`), `country_code`, `full_name`, `document_type?`, `document_number?`, `team_code`, `role_code`, `supervisor_staff_id?`, `valid_from`; para `agent`: `agent_id`, `funcion`, `supervisor_staff_id` obrigatório | 201 staff + assignação | 400 `country_code_required` (RN-12); 400 `role_not_in_catalog` (RN-4); 400 `agent_profile_incomplete` (RN-13); 400 `role_not_in_rbac` (RN-14); 403 | planeado |
| POST | `/v1/workforce/staff/:id/assignments` | admin_ph; director (sob D-2 para `management_company`) | `coproperty_id`, `team_code`, `role_code`, `valid_from` | 201 | 409 `assignment_overlap`; 403 | planeado |
| PATCH | `/v1/workforce/staff/:id/assignments/:aid` | admin_ph | `valid_to?`, `role_code?`, `supervisor_staff_id?` | 200 | 400 `invalid_role`; 404 fora do tenant; 403 | planeado |
| PUT | `/v1/workforce/coverage-requirements` | admin_ph | lista de requisitos por puesto | 200 | 400 validação | planeado |
| GET | `/v1/workforce/coverage?from=&to=` | admin_ph, director, consejo | intervalo | 200 agregado (`gaps[]`, sem nome) | 403 | planeado |
| PUT | `/v1/workforce/shift-plans?week=` | admin_ph | cuadrante em `draft` | 200 | 400 `overlaps_same_staff`; 403 | planeado |
| POST | `/v1/workforce/shift-plans/publish` | admin_ph | `week` | 202 | 409 `already_published`; 403 | planeado |
| POST | `/v1/workforce/staff/:id/competencies` | admin_ph | `competency_code`, `issued_at`, `expires_at?`, `evidence_document_id?` | 201 | 400 `competency_not_required_for_role`; 403 | planeado |
| POST | `/v1/workforce/reviews` | supervisor (propõe); admin_ph (fecha) | `staff_id`, `cycle_id`, `score`, `status` | 201 | 409 `vendor_staff_not_reviewable` (RN-6); 409 `self_review` (RN-7); 403 | planeado |
| GET | `/v1/workforce/staff/me` | staff | — | 200 próprio perfil e turno | 403 | planeado |
| GET | `/v1/workforce/agents/:id/file` | admin_ph; supervisor humano responsável | — | 200 cargo, função, área, permissões, `status`, métricas e últimos `AiRun`/`ToolCall` (sem PII) | 403; 404 fora do tenant | planeado |
| POST | `/v1/workforce/agents/:id/suspend` | admin_ph; supervisor humano responsável | `reason` | 200 (kill switch, RN-19) | 409 `already_suspended`; 403 (agente não suspende a si mesmo) | planeado |
| POST | `/v1/workforce/agents/:id/reinstate` | admin_ph, via `ApprovalRequest` aprovada por humano diferente do solicitante | `approval_id` | 200 | 409 `approval_required`; 403 | planeado |
| POST | `/v1/workforce/agents/:id/revoke` | admin_ph | `reason` | 200 (desligamento, RN-20) | 409 `already_revoked`; 403 | planeado |
| GET | `/v1/workforce/panic/on-duty` | admin_ph, supervisor_seguridad, porteria (só o próprio posto) | `post_id?`, `from=`, `to=` | 200 plantão 24/7 (sem documento) | 403 | planeado |
| PUT | `/v1/workforce/panic/escalation-steps` | admin_ph | níveis, `responder_role_code`, `ack_deadline_seconds` (D-21), `country_code` | 200 | 400 `level_out_of_order`; 400 `country_code_required` (RN-12); 403 | planeado (D-21 a D-23) |
| POST | `/v1/workforce/panic/drills` | admin_ph | `scheduled_at` | 201 | 403 | planeado (D-29) |
| POST | `/v1/workforce/panic/drills/:id/close` | admin_ph, supervisor_seguridad | `result`, `notes?` | 200 + `panic_drill.closed.v1` | 409 `already_closed`; 403 | planeado |

Notas:
- `Idempotency-Key` não se aplica (sem escrita financeira). `publish` usa a chave do próprio recurso (`week`).
- Leituras de turno para `porteria` retornam somente turno ativo e nome, sem documento.
- Acionamento e ack do pânico: `POST /v1/security/panic`, `POST /v1/security/incidents/:id/escalations` são de M21 (§6); `POST /v1/security/panic/:id/ack` é a incluir em M21 §6. M52 não expõe endpoint de acionamento.

---

## 7. Eventos

Todos **planeados**, por outbox (ADR-020). Consumidores escrevem só nas suas tabelas e em `processed_event`, com dedupe por `event_id`.

| Evento | Produtor | Consumidores | Payload mínimo | Entrega |
|---|---|---|---|---|
| `staff.assignment.changed.v1` | M52 | M3 (turno de portería), M11 (candidatos a OT por role), M14 (indicadores) | `event_id`, `coproperty_id`, `country_code`, `staff_id`, `team_code`, `role_code`, `occurred_at` | outbox |
| `staff.competency_expiring.v1` | M52 | comunicaciones (aviso ao admin PH) | `event_id`, `coproperty_id`, `staff_id`, `competency_code`, `expires_at` | outbox (RN-5) |
| `coverage.gap_detected.v1` | M52 | comunicaciones (admin PH), M14 | `event_id`, `coproperty_id`, `post_id`, `time_from`, `time_to`, `missing_headcount` | outbox (RN-10) |
| `shift_plan.published.v1` | M52 | M39 (plano esperado para marcación) | `event_id`, `coproperty_id`, `week`, `plan_version` | outbox (RN-9) |
| `performance_review.closed.v1` | M52 | M14 (agregado, sem nome) | `event_id`, `coproperty_id`, `cycle_id`, `closed_at` | outbox |
| `staff.agent_suspended.v1` | M52 | M42 (kill switch), M11 (reatribuição de OT), comunicaciones (admin PH) | `event_id`, `coproperty_id`, `staff_id`, `reason`, `suspended_at` | outbox (RN-19) |
| `staff.agent_revoked.v1` | M52 | M42 (revoga mandato), M11, comunicaciones (admin PH) | `event_id`, `coproperty_id`, `staff_id`, `revoked_at` | outbox (RN-20) |
| `security.panic.triggered.v1` (consumido) | M21 | M3 (painel da portaria), M52 (agente de triagem) | `event_id`, `coproperty_id`, `incident_id`, `unit_id`, `location_ref?`, `occurred_at` (sem nome) | outbox (dono M21) |
| `panic_on_duty.changed.v1` | M52 | M21 (quem recebe pânico), M3 (painel da portaria) | `event_id`, `coproperty_id`, `country_code`, `post_id`, `staff_id`, `time_from`, `time_to` | outbox |
| `panic_drill.closed.v1` | M52 | M14 (agregado), comunicaciones (admin PH) | `event_id`, `coproperty_id`, `drill_id`, `result`, `closed_at` | outbox (fora de KPI real) |

---

## 8. Requisitos não funcionais

### 8.3 Operação e segurança

- Disponibilidade, latência, RPO/RTO: herdados de M11 §8.3 (proposta SD, [debate-sd](../../archive/2026-12/programa/debates/debate-sd.md)); sem NFR próprio aprovado.
- RLS por `coproperty_id` (ADR-001); teste de fuga cruzada em CI como bloqueio de merge (G-TENANT), incluindo `management_company` (RN-2).
- Sem PII em logs; trazas com `X-Request-Id`.
- `staff_change_log` append-only (5.7).
- Exportação de roster: somente `admin_ph`; registrada em auditoria (M34 / G-COMPLIANCE-AUDIT).
- Retenção de dados de colaborador: `[PENDENTE-ASESOR]` (Q-1); nenhum prazo assumido.
- Trilha e kill switch de agente: seção 4.4 (`AiRun`, `ToolCall`, `ApprovalRequest`; planejado; G-AGENT-OPS).
- Auditoria por amostragem: admin PH revisa semanalmente amostra de `ToolCall` de cada agente; tamanho da amostra em D-15.
- Agente 24/7: sem NFR de disponibilidade próprio (herda de M42); suspensão (kill switch) testada em T-16 e T-22. Valor de tempo para efeito: D-15.

### 8.4 Botão de pânico (seguridade)

Estado: `spec-only`. Preparação: `bloqueado` (D-20, D-21, D-22, D-23, D-25, G-PANICO-HUMANO). Acionamento, incidente e trilha são de M21; painel da portaria é de M3; M52 define plantão, escalonamento, agente de triagem e simulacros.

**Fluxo ponta a ponta (residente → M3/M21 → humano → registro → fechamento):**

1. **Accionamiento.** El residente toca el botón en la app. Sin pantalla de confirmación, sin sonido y sin relé ni sirena en la app (RN-24; D-25) — **flujo propuesto y bloqueado (#390)**: mientras D-25/D-30 (`[PENDENTE-CEO]` + CSO) y D-10 de M21 no decidan, rige M21 RN-06 (confirmación obligatoria; el rol `residente` solo entra al endpoint si D-10 lo aprueba). La app envía `POST /v1/security/panic` (M21 §6) con su propia `Idempotency-Key` y `location_ref` solo con consentimiento (D-26).
2. **Incidente.** M21 cria em uma transação o incidente `critical` (`source = panic`), o `panic_events` e o `security_incident_events` com `opened` (RN-25). Emite `security.panic.triggered.v1` por outbox (ADR-020).
3. **Painel da portaria.** M3 mostra o acionamento no topo do painel do posto, com unidade, torre e localização, sem navegação. Visita em check-in não é bloqueada (RN-26; D-24).
4. **Triagem.** O agente de triagem (seção 3.3) lê localização e última ronda, registra nota e escalona ao plantão (RN-23). Não confirma nem fecha.
5. **Atendimento humano.** O primeiro humano confirma recebimento com `POST /v1/security/panic/:id/ack` (endpoint a incluir em M21 §6). Sem ack no prazo D-21, `panic_escalation_steps` aciona o nível seguinte: nível 1 = portaria 24/7 onde houver posto (D-22); nível 2 = central externa contratada ou supervisor (D-23). Cada nível gera um evento (dedupe por `event_id`).
6. **Ronda.** O vigilância ativo recebe o checkpoint mais próximo de `location_ref` (RN-27). Sem ronda ativa, o supervisor designa.
7. **Contato externo.** Se o humano decidir, registra-se o contato manual (RN-30). A plataforma não liga para autoridades (M21 RN-04); o número vem de `country_pack` (RN-32; D-31).
8. **Fechamento.** O humano fecha o `critical` com os campos de M21 RN-07. O residente recebe aviso de atendimento; o horário do aviso segue G-LEGAL-COMMS-HORARIO (`[PENDENTE-ASESOR]`).
9. **Registro.** Cada etapa vai a `security_incident_events`, append-only (RN-29). Retenção em D-29.

**Falha de canal.** Push offline ou MQTT fora (`iot.broker.down`, M3 L175): o plano B é ligação telefônica ao plantão de `panic_on_duty`, com registro manual de horário e pessoa (D-28).

**Dispositivo físico (opcional).** Botão de apartamento ou torre publica em `gestiaph/{coproperty_id}/security/alarm/{device_id}` com `type = panic` (M12, L172) e segue do passo 2 em diante. Sem relé nem sirena por padrão (D-25). Sem TLS, credencial por dispositivo e ACL por tenant, não entra (D5; ADR-004).

**Integração**

| Módulo | Papel no pânico | Estado |
|---|---|---|
| M3 Portaria | Painel do posto com prioridade máxima; consome `security.panic.triggered.v1`; não confirma nem fecha. Visita segue por `VisitorEscalated` (M3 L171). | planeado (M3-3, M3-4) |
| M21 Incidentes e rondas | Dono de acionamento, incidente, ronda, fechamento e trilha (§5 e §6 de M21). | planeado; D-10 de M21 |
| M12 IoT | Botão físico opcional e estado do dispositivo. | spec-only; D5 aberto |
| M52 | Plantão, escalonamento, agente de triagem, simulacros e cargos. | planeado (M52-10 a M52-13) |

**Cargos do grupo de segurança no pânico**

| Cargo | role_code / RBAC | Responsabilidade no pânico | Estado |
|---|---|---|---|
| Portero | `porteria` (`Role.PORTERIA` em `apps/api/src/auth/roles.ts`) | Nível 1 em posto 24/7 (D-22); ack; registra contato manual | existe |
| Vigilante | `vigilancia` (M21 §3) | Atendimento no local; recebe desvio de ronda | ausente em `roles.ts` (D-5) |
| Supervisor de seguridad | `supervisor_seguridad` (M21 §3); existe em `Role.SUPERVISOR_SEGURIDAD` de `apps/api/src/auth/roles.ts` | Recebe, escala e fecha `critical` | existe (corrigido na revisão DoR); cargo de M21 sem permissão de domínio validada (D-5) |
| Admin PH | `admin_ph` | Define plantão, níveis e simulacros; recebe resumo | existe |
| Central ou guarda externa | `vendor` (RN-3) | Nível 2 (D-23); contrato em M24 | proposta (D-23) |
| Agente de triagem | `agente-seguridad-triaje` (seção 3.3) | Triagem e escalonamento; sem ack | proposta (D-17, D-20) |

**Localização, copy e país**

- Localização: só no acionamento, com consentimento por residente e retenção curta; Ley 1581 `[PENDENTE-ASESOR]` (Q-9). Sem rastreamento contínuo. G-DPA-GEO cobre só colaborador (gate G-DPA-GEO em `critico-consolidado.md`).
- Textos ao usuário em es-CO: "Botón de pánico" e "Señal enviada a seguridad". Copy de atendimento segue RN-32.
- Número de emergência e canal externo: `country_pack`. "123" é dado de CO, não constante (D-31).
- Horário: aviso ao residente e à portaria em madrugada segue G-LEGAL-COMMS-HORARIO (`abierto`; sem linha no registro canônico).

## Jurisdição (multi-país)

Jurisdição aplicável: `CO`.

**Específico da Colômbia (não reaproveitável):**

- Ley 1581 de 2012 (Habeas Data): finalidade, autorização, retenção e borrado de dados de colaborador: `[PENDENTE-ASESOR]` (Q-1).
- Jornada, horas extra, festivos e descanso: `[PENDENTE-ASESOR]`; motor sob G-RH-TIME-ENGINE (ADR-007). Nenhum artigo citado sem fonte.
- Habilitação e credencial de vigilancia, e órgão de supervisão: `[PENDENTE-ASESOR]` (Q-2). Dado de `country_pack` CO.
- SST (EPP, exames, capacitación, prazos): `[PENDENTE-ASESOR]` (Q-4).
- Modelo de avaliação e uso de dados de desempenho (incluindo 360 e riscos trabalhistas): `[PENDENTE-ASESOR]` (Q-5).
- Identificação fiscal de conjunto e de administradora (NIT): `[PENDENTE-ASESOR]` para o contrato de cada `employment`.
- `America/Bogota`; textos de UI em es-CO. `apps/web/src/locales/es-CO.ts` não tem textos de pessoal (os textos atuais são de visitantes e novedades, corrigido na revisão DoR); copy de roster, cuadrante e avaliação é `[PENDENTE-ASESOR]` (Q-13).
- Agente como colaborador: nenhum artigo citado; base trabalhista, responsabilidade do supervisor humano e de quem contrata o agente: `[PENDENTE-ASESOR]` (Q-8).

**Reaproveitável em outros países (D-J1; Brasil fora do sistema, D-O1):**

- Modelo `staff_members`, `staff_assignments`, `staff_teams`, `staff_role_catalog`, escala, competências e avaliação: sem constante de país.
- Catálogo de roles, requisitos de cobertura, competências e rubricas: dado por `country_code`.
- Regras de jornada, documento, retenção, competência e modelo de avaliação: `jurisdiction_rule`.
- Dados de empregador (`employer_company_id`, `employer_coproperty_id`) e moeda: fora de M52. D-39 (pendente CEO + CFO).

---

## 9. Estado real no repo

| Elemento | Path:line | Evidência |
|---|---|---|
| Roles reais | `apps/api/src/auth/roles.ts` (const `Role`: `PORTERIA`, `SUPERVISOR_SEGURIDAD`, `STAFF`, ...) | real (18 papéis; corrigido na revisão DoR) |
| Papéis de domínio `vigilancia`, `jefe_mantenimiento`, `administrativo_conjunto`, `cartera_apoyo` | ausentes em `roles.ts` | ausente (D-5); `supervisor_seguridad` já existe, por isso removido desta lista |
| Rotas de tarefas (workforce) | `apps/api/src/app.ts`: `.get("/v1/workforce/tasks")`, `.patch("/v1/workforce/tasks/:id")` | fixture |
| Cliente web de tarefas | `apps/web/src/api/operations.ts` | fixture |
| Contrato de tarefa | `packages/contracts/src/workforce.ts` | real (tarefa, não pessoal) |
| Teste de tarefas | `apps/api/src/modules/e2-operations-slice.test.ts` | fixture |
| Tabelas de pessoal | `apps/api/db/migrations/` (67 `.sql`) sem `staff_*`, `shift`, `vendor`, `coverage`, `competency` | ausente |
| Schema Drizzle | `apps/api/src/db/schema.ts`: `managementCompanies` (`management_companies`), `coproperties`, `memberships` | real; sem pessoal |
| Helper de sessão por tenant | `apps/api/src/db/schema.ts` (`copropertyIsolation`) | real; RLS ativo em 21 tabelas com `coproperty_id` (registro G-TENANT); falta teste cross-tenant ao vivo no MQTT |
| Grep por `staff_shift`, `time_entry`, `coverage`, `certification`, `competenc`, `vendor_id`, `staff_assignment`, `StaffMember` em `apps/api/src`, `packages/contracts/src`, `apps/web/src` | somente `workforce/tasks` | ausente |
| Modelo de agente como colaborador (`employment = agent`, cargo de agente, Role de agente) | `apps/api/src/auth/roles.ts` (sem Role de agente) | ausente |
| Botão de pânico no app e web | `apps/web/src/` (grep `panic`, `pánico`: vazio) | ausente |
| Alerta de pânico no backend | `security_alert` em `apps/api/src/db/schema.ts` (M65 slice 11, "a panic press"); `apps/api/src/security/alert-rules.ts` (`ALERT_KINDS` com `panic`, `PANIC_COOLDOWN_SECONDS`); `alert-handlers.ts`; `packages/contracts/src/security.ts` | parcial (corrigido na revisão DoR): existe alerta de pânico próprio do M65, não o `panic_events` de M21 |
| Rota `POST /v1/security/panic`; tabelas `security_incidents`, `panic_events` | `apps/api/src/app.ts` tem só `/v1/security/incidents` (`.get`/`.post`) | planeado (M21); rota de pânico não encontrada |
| Plantão de conjunto (`oncall_contact`, `oncall_contact_audit`) | `apps/api/src/db/schema.ts` (`oncall_contact`, `oncall_contact_audit`); `apps/api/db/migrations/0029_oncall_contacts.sql`; `apps/api/src/modules/oncall/`; rotas `/v1/oncall-contacts` em `apps/api/src/app.ts` | real (corrigido na revisão DoR); base de M52-14 com RLS e audit; `panic_on_duty` (M52-10) segue planejado |
| Painel de portaria com alerta | `apps/web/src/` | ausente |
| Broker MQTT | `infra/mqtt/mosquitto.conf` (`listener 8883`, `allow_anonymous false`, `password_file`, `acl_file`) | real (corrigido na revisão DoR: o conf não tem mais `allow_anonymous true`); ACL e credencial por dispositivo não verificadas no repo |

Lacunas: sem tabela, rota, contrato ou componente de pessoal; sem catálogo de equipos; sem RBAC de domínio para os cargos da seção 3.1; sem escala; sem competências; sem avaliação. Plantão de conjunto já existe e é mapeado em M52-14 (seção 15).

---

## 10. Testes

Testes planejados; nenhum criado até a implementação.

| ID | Teste | Cobre | Defeito que captura |
|---|---|---|---|
| T-1 | `admin_ph` cria staff `direct` com assignação; `residente` faz GET e recebe 403 | US-1, seção 3 | Exposição de pessoal a residente |
| T-2 | Staff de `coproperty` A não aparece na lista nem no detalhe de B | RN-2, ADR-001 | Fuga cross-tenant |
| T-3 | Colaborador `management_company` com assignação em A e B: A não lê assignação nem `valid_to` de B | RN-2, US-2 | Vazamento entre conjuntos da mesma administradora (C-4) |
| T-4 | `POST /v1/workforce/reviews` com staff `vendor` retorna 409 `vendor_staff_not_reviewable` | RN-6 | Avaliação individual de terceiro |
| T-5 | Supervisor tenta fechar a própria avaliação: 409 `self_review` | RN-7 | Auto-aprovação |
| T-6 | Requisito de cobertura sem staff suficiente emite `coverage.gap_detected.v1` uma vez (dedupe) | US-3, RN-10 | Hueco não avisado ou aviso duplicado |
| T-7 | Competência vencida retira o staff da contagem de cobertura, sem apagar o registro | RN-5 | Cobertura com habilitação vencida |
| T-8 | Publicar cuadrante não cria `TimeEntry` (tabela de M39 não é escrita) | RN-9 | Duplicação de marcación |
| T-9 | `role_code` fora do catálogo retorna 400 `role_not_in_catalog` | RN-4 | Role sem definição |
| T-10 | `POST` sem `country_code` retorna 400 `country_code_required` | RN-12 | Pessoal sem regra de país |
| T-11 | `consejero` lê indicador agregado (200) e avaliação individual (403) | seção 3.1 | Avaliação exposta ao consejo |
| T-12 | `porteria` lê turno ativo sem `document_number` | seção 6 (`porteria`) | PII em turno de portería |
| T-13 | `cartera_apoyo` não lê cuentas de M8 (403 no endpoint de M8) | seção 3.2 | Atribuição de papel vira acesso a cartera |
| T-14 | `agente-personal` tenta alterar `role_code` ou `valid_to` em `staff_assignments`: 403 e `ToolCall` com resultado negado | 4.4 (limites) | Agente escrevendo pessoal além do mandato |
| T-15 | Reatribuição de OT entre `team_code` distintos cria `ApprovalRequest` e não altera a tarefa | 4.3 | Agente cruzando equipos sem aprovação |
| T-16 | Kill switch do conjunto A: nenhum `AiRun` novo em A; pendências vão a `dead` ou revisão; B segue operando | 4.4; M19 RN-16 | Kill switch sem efeito ou com efeito entre conjuntos |
| T-17 | `agente-admin-conjunto` recebe queja formal: não gera resposta; vai à cola humana (G-SAC-TIER) | 4.3; ADR-019 §3 | Resposta automática a queja formal |
| T-18 | Pré-cadastro em `pre_registrado` não vira ativo sem `ApprovalRequest` aprovada | 4.3 | Ativação silenciosa de colaborador |
| T-19 | `POST /v1/workforce/staff` com `employment = agent` sem `supervisor_staff_id` humano retorna 400 `agent_profile_incomplete` | RN-13 | Agente sem responsável humano |
| T-20 | Agente tenta aprovar pagamento ou `ApprovalRequest` que ele executou: 403 `segregation_of_duties` | RN-15 | Auto-aprovação de agente |
| T-21 | Agente tenta ação HUMAN_ONLY (ex.: assinar contrato de trabalho): 403 `human_only_action`; tarefa vai à fila humana | RN-16; ADR-019 §3 | Agente executando ação HUMAN_ONLY |
| T-22 | Suspensão do agente: nenhum `AiRun` novo; `ApprovalRequest` pendentes e pacote de contexto vão ao supervisor humano | RN-19, RN-21 | Agente sem kill switch ou handoff sem contexto |
| T-23 | Desligamento (`revoked`) fecha Roles e assignações; reativação sem nova `ApprovalRequest` é 409 `approval_required`; registro preservado | RN-20 | Agente desligado com permissão residual |
| T-24 | Agente com `platform_operator` ou Role fora de `roles.ts` é rejeitado (400 `role_not_in_rbac`) | RN-14 | Superusuário ou role especial de agente |
| T-25 | Agente em `coverage_mode = continuous` não cria `TimeEntry` nem jornada; horas vêm de `AiRun` | RN-17 | Marcación ou folha aplicada a agente |
| T-26 | Acionamento do residente cria incidente com um toque: 201; app não abre diálogo nem toca som. | RN-24; M21 RN-06 (conflito, D-25) | Confirmação que atrasa o pedido de socorro |
| T-27 | Agente chama `POST /v1/security/panic/:id/ack` ou fecha `critical`: 403 `human_only_action`; tarefa vai à fila humana. | RN-22, RN-23 | Agente como atendente de emergência |
| T-28 | Sem ack no prazo D-21: escalonamento ao nível seguinte, um evento por nível (dedupe por `event_id`). | RN-22; `panic_escalation_steps` | Pânico sem resposta e sem escalada |
| T-29 | Mesma `Idempotency-Key` duas vezes: um incidente e um `panic_events`. | M21 RN-06 | Pânico duplicado e dois atendimentos |
| T-30 | MQTT fora (`iot.broker.down`): plano B por ligação ao plantão é registrado com horário e pessoa. | D-28; M3 L175 | Pânico sem canal de reserva |
| T-31 | Localização sem consentimento não é gravada; cada leitura de `location_ref` gera registro. | D-26; `[PENDENTE-ASESOR]` | Rastreamento sem base |
| T-32 | Pânico da unidade A não aparece no painel de portaria de B. | RN-2; G-TENANT | Fuga cross-tenant |
| T-33 | Acionamentos acima do limite retornam 429 e não criam incidente. | RN-31; M21 §6 | Abuso e fadiga de alarme |
| T-34 | Simulacro (`is_drill`) não entra em KPI nem em incidente real. | RN-31; D-29 | KPI e relatório contaminados |
| T-35 | Dispositivo sem credencial ou com tópico de outro `coproperty_id` é rejeitado. | RN-28; D5; ADR-004 | Alarme de um conjunto acionando outro |
| T-36 | Com visita em check-in, o pânico aparece no topo do painel da portaria e não bloqueia a visita. | RN-26; D-24 | Pânico escondido por visitante |

Cada teste deve falhar com defeito plausível: fuga entre conjuntos, auto-aprovação, avaliação de terceiro, cobertura com habilitação vencida, marcación duplicada ou PII em turno.

---

## 11. Debate y decisiones

### 11.1 Debate por papel

Simulação com as 15 funções, uma linha por papel: posição sobre M52 e sobre o botão de pânico. Não é decisão do CEO nem aprovação. `[INFERÊNCIA]` quando a posição não tem fonte no repo. As divergências ficam em D-n (seção 11.2) e D-20 a D-32.

| Papel | Posição (M52; botão de pânico) | Fonte | Impacto |
|---|---|---|---|
| CEO | M52: decide D-1 a D-19. Define se administrativo é grupo de primeira classe (D-3), dono do cadastro da administradora (D-2), emenda ao ADR-019 §3 (D-11 a D-13) e a proposta de ADR "Agentes como colaboradores" (D-16, não accepted). Pânico: aprova o pânico como funcionalidade de residente com atendimento humano; decide D-20 (emenda ao ADR-019), D-22 e D-23. Risco: prometer resposta de emergência sem humano 24/7. Condição: nenhuma copy de promessa antes de D-20 e D-22. | [catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md); [ADR-019](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md) §3 (sem pânico); [M21](M21-seguridad-conjunto.md) §1 | Alto |
| CTO | M52: RLS por `coproperty_id` com teste de fuga em CI, incluindo assignações `management_company` (RN-2). Agente como colaborador usa o mesmo RBAC de humano (RN-14); sem Role de agente em `roles.ts` até D-17. Mandato de agente, `ApprovalRequest` e kill switch antes de GA (G-AGENT-OPS; ADR-019 §2). `StaffShift` × `ShiftPlan` (D-4). Papéis de domínio sem RBAC (D-5). Pânico: acionamento pelo endpoint de M21 com `Idempotency-Key`; publicação por outbox; M12 MQTT só depois de TLS, credencial por dispositivo e ACL por tenant. Risco: broker sem ACL e credencial por dispositivo verificadas (`infra/mqtt/mosquitto.conf`) e canal offline sem plano B. Condição: D5 fechado antes de dispositivo; D-28 decidido. | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md); [ADR-013](../../architecture/adr/ADR-013-agent-os-platform-runtime.md); [debate-cto](../../archive/2026-12/programa/debates/debate-cto.md) (R4, via M3 L240); `infra/mqtt/mosquitto.conf` | Alto |
| SD | M52: NFR herdados de M11; contexto de pessoal separado; M52 publica eventos e não escreve em M39 ou M11. Pânico: contexto de segurança (M21) escreve o incidente; M3 e M52 consomem por evento; latência medida em lab. Risco: latência de 3 s × 5 s sem medição. Condição: nenhum número de latência em copy antes da ata (D-21). | [debate-sd](../../archive/2026-12/programa/debates/debate-sd.md) (pânico via M3 L241, L260) | Médio |
| SA | M52: escrita única de pessoal em M52; M39 e M11 leem por evento (outbox). Sem escrita direta de outro contexto em `staff_*`. Pânico: escrita única: M21 é dono de incidente e de `panic_events`; M3 e M52 só leem por evento. Risco: painel da portaria escrevendo no incidente. Condição: contrato de evento `security.panic.triggered.v1` em M21. | [plataforma…eventos.md](../../engineering/plataforma-comunicaciones-notificaciones-eventos.md); [M3](M3-porteria.md) L242 (pânico) | Médio |
| DP | M52: sem fila síncrona para evento de cobertura (RN-10). Testes de fuga com dois conjuntos no mesmo banco. Pânico: acionamento fora de request path síncrono de MQTT; testes de broker isolados. Risco: teste de MQTT instável e falha silenciosa. Condição: broker de teste isolado (T-35). | [debate-dp](../../archive/2026-12/programa/debates/debate-dp.md); [M3](M3-porteria.md) L243, L173 (pânico) | Médio |
| CPO | M52: roster e cuadrante no mesmo painel para admin PH; administrativo de conjunto como grupo visível. Tela de `staff` com turno próprio. Avaliação sem copy comercial até documento de copy aprovado (G-RH-EVAL). Pânico: um gesto, sem diálogo; portaria primeiro (demo); copy sem promessa. Risco: falso acionamento e fadiga de alarme. Condição: D-24 e D-27 fechados; NPS de portaria acompanhado (M3 L244). | [modulo-personal-colaboradores.md](../../product/modulo-personal-colaboradores.md); `critico-consolidado.md` (gate G-RH-EVAL); [M3](M3-porteria.md) L244 (pânico) | Alto |
| CFO | M52: não calcula nómina, custo de pessoal nem provisão. Custo de `management_company` é rateio fora do módulo (D-2). Export de nómina é G-RH-PAYROLL-EXPORT, não M52. Co-define umbrales dos agentes (D-15); contratação de terceiros para cobertura é HUMAN_ONLY (ADR-019 §3). Custo do agente é de runtime (M42), não de nómina. Pânico: sem receita direta. Custo de posto 24/7, central externa e dispositivo entra em D-23 e no custo total. Risco: custo de plantão 24/7 não previsto. Condição: CFO define custo do nível 2 antes de GA. | `critico-consolidado.md` (gate G-RH-PAYROLL-EXPORT); [ADR-019](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md); [INFERÊNCIA] (sem fonte de custo de pânico); [M3](M3-porteria.md) L245 (custo de edge) | Médio |
| COO | M52: cobertura mínima por puesto e alerta de hueco são o valor operacional. Administrativo de conjunto (atención, recepción, cartera de apoyo) tem fila própria, separada de M8 e M22. Sugere SLA de cobertura `[PENDENTE-ASESOR]` / D-n. Excepções de cobertura e reatribuição vão a admin PH com prazo (4.3). Cobertura 24/7 por agente é contínua (RN-17); handoff ao humano de plantão com contexto (RN-21). Pânico: portaria 24/7 como nível 1 quando houver posto; SLA em cifra de operação (4 h × 30 min); runbook de plantão. Risco: SLA de escalado de 30 min no runbook × 4 h no debate. Condição: D-21, D-22, D-23 e G-OPS. | [debate-coo](../../archive/2026-12/programa/debates/debate-coo.md); produto (escala); [M3](M3-porteria.md) L246, L266 (D-8) | Alto |
| CMO | M52: sem impacto; M52 não tem copy de marketing. Nenhuma promessa de "gestión de talento" antes de G-RH-LABORAL. Pânico: copy "Botón de pánico" e "Señal enviada a seguridad" sem promessa de resposta; nenhum claim de "24/7" antes de D-22. Risco: marketing prometendo resposta. Condição: G-LEGAL-MKT (RN-32). | `critico-consolidado.md` (gate G-RH-LABORAL); [M3](M3-porteria.md) L247; [M21](M21-seguridad-conjunto.md) RN-15 | Baixo |
| CHRO | M52: proposta: `management_company` e `direct` em roster único com `employment` visível; avaliação de administrativo com a mesma rubrica por role; vendor só por scorecard. Questiona o dono do cadastro de administrativo de administradora (D-2) e a separação administrativo × operativo (D-3). Desligamento, sanción e dictamen laboral não são executados por agente (D-11 a D-13). Agente tem cargo, função e supervisor humano; expediente com métricas e revisão humana (RN-18); desligamento de agente é revogação, não desligamento de humano (RN-20). Pânico: quem atende pânico tem turno e descanso; plantão de madrugada é escala real; agente sem marcação (RN-17). Risco: fadiga do plantão noturno sem limite de jornada. Condição: jornada por `jurisdiction_rule` (RN-11; G-RH-TIME-ENGINE). | [debate-chro](../../archive/2026-12/programa/debates/debate-chro.md); [departamento-rh-recursos-humanos.md](../../product/departamento-rh-recursos-humanos.md) (DPT-05); [M3](M3-porteria.md) L248 (turno × visita); RN-11, RN-17 de M52 | Alto |
| CCO | M52: sem impacto comercial direto; `vendor_id` aponta a M24, sem marketplace. Pânico: sem impacto comercial; pânico não é argumento de venda sem G-MEDIA. Risco: claim comercial de segurança. Condição: G-MEDIA antes de qualquer copy. | [catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md); [M3](M3-porteria.md) L249 | Baixo |
| CCS | M52: administrativo de conjunto atende residente (recepción, atención). Cobertura de atención por turno entra no SLA de SAC: `[PENDENTE-ASESOR]` / D-n. Sem ticket de residente dentro de M52. Handoff de atención ao humano com contexto (RN-21). Pânico: exige equipe humana 24/7 e fila própria; residente acionado recebe retorno. SLA de 4 h sem equipe on-call é papel (L250). Risco: residente sem resposta. Condição: D-21, D-23; aviso de atendimento (G-LEGAL-COMMS-HORARIO). | [modelo-departamentos-perfil-cliente.md](../../product/modelo-departamentos-perfil-cliente.md); [debate-ccs](../../archive/2026-12/programa/debates/debate-ccs.md); [M3](M3-porteria.md) L250 (pânico) | Médio |
| CSO | M52: vigilancia: credencial e competência como dado de país; sem 360 de residentes (RN-8). Acesso de administrativo a cartera e jurídica não é concedido por role (D-5). Ferramentas de agente com escopo mínimo e log sem PII. Agente sem superusuário nem role fora de `roles.ts` (RN-14, D-17). Pânico: silencioso; sem relé ou sirena para residente; agente só triagem; localização só no acionamento; limite de falsos. Risco: coação não detectada; abuso; fadiga. Condição: D-25, D-26, D-27; copy de confirmação neutra. | [debate-cso](../../archive/2026-12/programa/debates/debate-cso.md) (L46–47, L55, pânico); [M21](M21-seguridad-conjunto.md) RN-05, RN-06; produto | Alto |
| Legal | M52: sem parecer. Ley 1581, jornada, competências de vigilancia, SST e avaliação de desempenho: `[PENDENTE-ASESOR]`. G-RH-LABORAL e G-RH-TIME-ENGINE antes de GA. Contrato de administrativo de administradora: asesor (Q-6). Propõe-se emendar ADR-019 §3 com desligamento, sanción e dictamen laboral (D-11 a D-13); sem emenda, seguem como ApprovalRequest com Legal. Base trabalhista de agente e responsabilidade do supervisor humano: `[PENDENTE-ASESOR]` (Q-8); D-16 com Legal. Pânico: sem parecer. Localização de residente, Ley 1581, horário de aviso (G-LEGAL-COMMS-HORARIO) e copy com 123 são `[PENDENTE-ASESOR]`. Risco: dado de localização sem base; chamada externa sem contrato. Condição: Q-9, Q-10, Q-11 e G-DPA-GEO-RES. | [debate-legal](../../archive/2026-12/programa/debates/debate-legal.md); `critico-consolidado.md` (gates G-RH-LABORAL, G-RH-TIME-ENGINE, G-LEGAL-COMMS-HORARIO); [M3](M3-porteria.md) L188, L252 (pânico) | Alto |
| Crítico | M52: junta pessoal, cobertura, avaliação, administrativo e agentes: multiplica gates de RH (C-1 a C-8). Duas entidades com mesmo nome de ID (M22, M24, M16) geram implementação errada. Não entrar em GA sem D-2 e sem G-AGENT-OPS. Agente como colaborador sem RBAC próprio, sem segregação ou sem handoff vira superusuário de fato (C-7, C-8). Pânico: junta M21, M3, M12 e ADR-019: multiplica gates; MQTT aberto bloqueia dispositivo; agente sem humano vira falsa cobertura. Risco: sistema "funciona" sem atendimento humano. Condição: sem GA sem G-PANICO-HUMANO (D-20), D5 e G-OPS. | [debate-critic](../../archive/2026-12/programa/debates/debate-critic.md); seção 11.4; [M3](M3-porteria.md) L253, C-1 (L275) | Alto |

Conclusão: divergências em D-20 (atendimento humano), D-22 e D-23 (horário e posto), D-24 (prioridade), D-25 (silêncio), D-26 (localização), D-30 (origem) e D-32 (ordem de atendimento), todas `pendente CEO`. Este debate não aprova nenhuma delas.

### 11.2 Decisões D-n

| ID | Decisão | Fonte | Estado |
|---|---|---|---|
| D-1 | ID M52 e colisões de catálogo: o catálogo já lista M52 como `Provisório`; IDs repetidos (M3, M10, M15, M16, M22, M24, M26). M52 usa nome e ID provisórios. | [catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md) (`:44`/`:47` M10; `:52`/`:267` M15; `:53`/`:268` M16; `:59`/`:252` M22; `:61`/`:254` M24; `:63`/`:256` M26); [M3-porteria.md](M3-porteria.md) (D-5) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): M52 mantém o ID; o catálogo já tem a entrada M52; IDs repetidos viram tarefa de limpeza do CTO: evita renumerar sem fonte |
| D-2 | Dono do cadastro quando o administrativo (ou qualquer colaborador) pertence à administradora (`management_company`): (a) registro único na administradora, com assignação por conjunto; (b) registro por conjunto, com vínculo à administradora; (c) registro somente na administradora, sem visibilidade de conjunto. Escolha afeta RLS, custo e cesión de dados. | [modulo-personal-colaboradores.md](../../product/modulo-personal-colaboradores.md) (linhas 46, 51); ADR-001 | `pendente CEO` + `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` (contrato e NIT; [resolução](../../archive/2026-12/programa/resolucoes-juridicas-traspaso-espacios-personal-2026-12-10.md#equipe-operativa-m52)) |
| D-3 | Administrativo de conjunto como grupo de primeira classe (`team_code = administrativo_conjunto`), separado de `operativo`. O produto lista administrativo de conjunto como role operativo (linha 55). Escolha: grupo separado (esta spec) ou role dentro de `operativo`. | [modulo-personal-colaboradores.md](../../product/modulo-personal-colaboradores.md) (linhas 49, 55); pedido de escopo do usuário | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): administrativo de conjunto como grupo separado de operativo: papel distinto com permissões próprias |
| D-4 | Nome e dono do turno: `StaffShift` (produto e M39) × `ShiftPlan` planejado (M52). Proposta: M52 = `shift_plans` (planejado), M39 = turno realizado e marcación. | [M39-asistencia.md](M39-asistencia.md); [modulo-personal-colaboradores.md](../../product/modulo-personal-colaboradores.md) | `pendente CEO` + CTO |
| D-5 | Papéis de domínio (`vigilancia`, `jefe_mantenimiento`, `administrativo_conjunto`, `cartera_apoyo`) não existem em `roles.ts`. `supervisor_seguridad` existe (corrigido na revisão DoR). Não concedem acesso a outro módulo até RBAC próprio. | `apps/api/src/auth/roles.ts` (const `Role`); [M23](M23-patrimonio.md) (D-9) | `pendente CEO` + CTO |
| D-6 | Competências obrigatórias por role, validades e documentos de habilitação de vigilancia e SST. Sem fonte. | produto (catálogo de roles); seção 8.1 | `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` em parte (exames e altura lidos; vigilância por relato de worker; [resolução](../../archive/2026-12/programa/resolucoes-juridicas-traspaso-espacios-personal-2026-12-10.md#equipe-operativa-m52)) |
| D-7 | Escopo da avaliação: quais roles entram, se administrativo entra na mesma rubrica, e se supervisor pode propor sem aprovar. Sem 360 de residentes (RN-8). | produto (ciclos, rubricas, fluxo); `G-RH-EVAL` | `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` (sem norma encontrada) + `pendente CEO` ([resolução](../../archive/2026-12/programa/resolucoes-juridicas-traspaso-espacios-personal-2026-12-10.md#equipe-operativa-m52)) |
| D-8 | EPP: registro de entrega como competência de M52 ou como ativo de M23. | seção 3.2; [M23-patrimonio.md](M23-patrimonio.md) | `pendente CEO` + COO |
| D-9 | Cadastro de personal de proveedor (`vendor`): só vínculo em M52 (proposta) ou registro completo de pessoa em M24. | produto (linhas 47, 52–53); [M24-proveedores.md](M24-proveedores.md) | `pendente CEO` + CTO |
| D-10 | IDs de módulo nas fronteiras de M52: M16 (documentos `:53` × proveedores `:268`), M24 (proveedores `:61` × WhatsApp `:254`), M22 (jurídica `:59` × pasarela `:252`). Arquivo de documento de colaborador (M16) depende da resolução. | [catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md); [M24-proveedores.md](M24-proveedores.md) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): referências de fronteira resolvidas pelo nome do módulo no catálogo: evita dependência de ID repetido |
| D-11 | Emenda proposta ao ADR-019 §3: desligamento de colaborador (encerramento de assignação e vínculo) como `HUMAN_ONLY`. Não está na lista aceita; M52 não o executa até decisão. | [ADR-019](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md) §3; seção 4.3 | `pendente CEO` + Legal |
| D-12 | Emenda proposta ao ADR-019 §3: sanción disciplinar (registro e aplicação) como `HUMAN_ONLY`. Não está na lista aceita. | [ADR-019](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md) §3; seção 4.3 | `pendente CEO` + Legal |
| D-13 | Emenda proposta ao ADR-019 §3: dictamen laboral (jornada, competencias, avaliação, vínculo) como `HUMAN_ONLY`. Sem emenda, pergunta laboral vai a ApprovalRequest com Legal. | ADR-019 §3 (lista não inclui dictamen laboral); Q-3, Q-5 | `pendente CEO` + `pendente asesor` |
| D-14 | Dono da ApprovalRequest e do kill switch dos agentes de M52: admin PH do conjunto; em `management_company`, director (D-2) ou admin PH. | ADR-019 §2; [M19-ia-canales.md](M19-ia-canales.md) RN-16 | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): dono da ApprovalRequest e do kill switch é o admin PH do conjunto; na administradora, o director: quem tem o contrato decide. `[DECIDIDO-CEO 2026-12-13]` (M42 D-3) `admin_ph_e_plataforma`: aprovador de `ApprovalRequest` de agente é o supervisor humano ou o admin_ph, nunca o agente; kill switch: admin_ph no escopo do tenant, operador da plataforma no escopo global |
| D-15 | Umbrales de excepción dos agentes de M52: horas fora de jornada, tempo máximo de hueco de cobertura, tamanho de lote de reatribuição, prazo de ApprovalRequest e tamanho de amostra de auditoria. | ADR-019 consequências (umbrales definidos por CFO e Legal) | `pendente CEO` + CFO + Legal |
| D-16 | Proposta de ADR "Agentes como colaboradores" (não accepted): agente é colaborador com `employment = agent`, cargo, função, área, supervisor humano responsável e `coproperty_id`; mesmas regras e permissões de humano de mesmo cargo, operando 24/7 (RN-13 a RN-21). Não cria ADR aceito. | Pedido de modelo (irc, parent); ADR-019 §1, §2, §3; seção 3.4 | `[DECIDIDO-CEO 2026-12-13]` (M42 D-1) sim: hierarquia circular; humanos e agentes podem ocupar os mesmos papéis e ter as mesmas permissões no RBAC; decisões que não podem ser tomadas só pelo agente exigem supervisor humano responsável, sempre o superior hierárquico. Pendente CHRO + Legal + CTO; ADR continua não accepted |
| D-17 | Roles de agente: quais Role de `roles.ts` um agente pode receber. Proposta: só nível `staff`/`porteria`; nunca `platform_operator`, `director`, `admin_ph`, `accountant`, consejo ou `revisor_fiscal`. Role inexistente para cargo de agente vira D-n. | `apps/api/src/auth/roles.ts` (const `Role`); RN-14 | `[DECIDIDO-CEO 2026-12-13]` (M42 D-2) `papel_proprio`: agentes têm papéis próprios no RBAC, podem espelhar papéis e permissões humanos, mas são identificados como papéis de agente; capacidades `HUMAN_ONLY` são negadas a eles. Pendente CTO + CSO: a lista de Role de agente e a mudança em `roles.ts` seguem aguardando essa revisão |
| D-18 | Cargos e funções de agente sem role de domínio em `roles.ts` (`agente-personal`, `agente-admin-conjunto` e cargos futuros): `role_code` no catálogo, sem RBAC de domínio até D-5. | Seção 3.3; D-5 | `pendente CTO` + CHRO |
| D-19 | Afastamento e desligamento do agente: quem suspende e revoga (admin PH do conjunto; director sob D-2) e se a revogação exige `ApprovalRequest` com Legal (RN-19, RN-20). | RN-19, RN-20; D-11 (desligamento humano) | `pendente CEO` + Legal |
| D-20 | Atendimento humano obrigatório em tempo real para pânico; agente só triagem. Proposta de emenda ao ADR-019 §3, que não lista pânico (lista atual: firma, presença física, queja formal, contratação). | [ADR-019](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md) §2, §3 (`:37-51`) | `pendente CEO` + Legal + CTO |
| D-21 | Prazos: tempo máximo de acionamento até painel humano, e de ack humano antes do nível seguinte. Sem número em fonte. M3 propõe 3 s p95 (SD) ou 5 s (produto e M12) para evento → UI, não para ack humano. | [M3](M3-porteria.md) L186, D-2 (L260); [INFERÊNCIA] no escopo do ack | `pendente CEO` + CTO + COO |
| D-22 | Portaria fora do expediente: posto 24/7 com turno noturno, ou pânico vai a plantão de segurança fora do posto. Hoje M3 não define horário de posto. | [M3](M3-porteria.md) L193, D-8 (L266), L250 | `pendente CEO` + COO + CSO |
| D-23 | Posto sem humano 24/7: segundo nível (central ou guarda externa contratada, `vendor` em M24, ou supervisor) e seu custo. | [M3](M3-porteria.md) L250 (CCS); [M21](M21-seguridad-conjunto.md) RN-04 | `pendente CEO` + COO + CFO + CSO |
| D-24 | Prioridade entre pânico e visita: pânico no topo do painel da portaria, sem bloquear visita em andamento. Alerta sonoro no posto (lado staff): permitido ou não. | [M3](M3-porteria.md) L244 (CPO); [INFERÊNCIA] no som | `pendente CEO` + CPO + CSO |
| D-25 | Silêncio do residente: sem confirmação na UI (conflita com M21 RN-06) e sem relé ou sirena no app (conflita com M21 RN-05 e produto L147). | [M21](M21-seguridad-conjunto.md) RN-05, RN-06 (L90–91); [produto](../../product/modulo-seguridad-conjunto.md) L146–147 | `pendente CEO` + CSO + Legal + CPO |
| D-26 | Localização do residente: consentimento por residente, uso só no acionamento, retenção curta. G-DPA-GEO cobre só colaborador; entrada nova G-DPA-GEO-RES. Ley 1581 `[PENDENTE-ASESOR]` (Q-9). | `critico-consolidado.md` (gate G-DPA-GEO); [M3](M3-porteria.md) L188 | `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` + CPO + CSO ([resolução](../../archive/2026-12/programa/resolucoes-juridicas-traspaso-espacios-personal-2026-12-10.md#equipe-operativa-m52)) |
| D-27 | Falso acionamento e abuso: limite por usuário e unidade, modo treino, confirmação posterior e penalidade como regra de convivência. Sem sanção sem decisão. | [debate-cso](../../archive/2026-12/programa/debates/debate-cso.md) L46; [M21](M21-seguridad-conjunto.md) §6 (429) | `pendente CEO` + CSO + Legal |
| D-28 | Plano B de canal offline (push, MQTT): ligação ao plantão com registro manual; runbook. | [M3](M3-porteria.md) L192 (libreta física como modo degradado); `iot.broker.down` (L175) | `pendente CTO` + COO + CSO |
| D-29 | Simulacro periódico e retenção da trilha de pânico: frequência, `is_drill` e prazo de retenção. Prazo `[PENDENTE-ASESOR]`. | [M21](M21-seguridad-conjunto.md) RN-11 (L96); Q-2 de M21 | `pendente CSO` + dono de M21; prazo `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`: 5 anos, 10 com reclamação ([resolução](../../archive/2026-12/programa/resolucoes-juridicas-traspaso-espacios-personal-2026-12-10.md#equipe-operativa-m52)) |
| D-30 | Origem e acionamento do pânico: residente (M21 `POST /v1/security/panic`, com residente se D-10 de M21) × "pânico só no app de Campo" × "Botón pánico" como serviço externo de M3. Decide quem pode acionar e se o residente entra no app. | [M21](M21-seguridad-conjunto.md) D-10 (L336); `departamento-seguridad-fisica.md:15`; `modulo-apps-moviles-nativas.md:47` | `pendente CEO` + CSO |
| D-31 | Número e contato de emergência por país via `country_pack`; "123" é dado de CO. Copy de RN-32 depende de G-LEGAL-MKT. | [M21](M21-seguridad-conjunto.md) RN-04, RN-15 (L89, L100); [debate-cso](../../archive/2026-12/programa/debates/debate-cso.md) L263 | `pendente CEO` + Legal + asesor |
| D-32 | Ordem de atendimento: portaria primeiro (M3) × supervisor primeiro (M21 RN-05 envia push ao supervisor). Decide o nível 1 de `panic_escalation_steps`. | [M3](M3-porteria.md) L244 × [M21](M21-seguridad-conjunto.md) RN-05 (L90) | `pendente CEO` + CSO + CPO |
| D-33 | Fronteiras com outros módulos (M39, M11, M21, M3, M24, M43, M46, M10, M8, M22, M13): cada item da seção 14 é de outro módulo; M52 não implementa. | seção 1 (Não entra) e seção 3.2 | `pendente CEO` + CTO |
| D-34 | Nómina, liquidação, PILA e export certificado: fora do produto nesta spec. | `critico-consolidado.md`; G-RH-PAYROLL-EXPORT | `pendente CEO` + CFO |
| D-35 | Reclutamento e seleção: sem fonte no produto; fora de M52 até decisão de produto. | ausência de fonte no produto | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): reclutamento e seleção ficam fora do M52 até decisão de produto: sem fonte no produto |
| D-36 | Biometria, geolocalização e reconhecimento facial de colaborador e no pânico: fora de M52. | G-DPA-BIO-STAFF, G-DPA-GEO, G-DPA-BIO; M21 | `pendente CEO` + DP + CSO |
| D-37 | Marcação e folha de agente; responsabilidade civil e penal de agente: fora de M39 e de M52. | RN-17; Q-8 | `pendente CEO` + CHRO + Legal; `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`: sem norma específica de IA ([resolução](../../archive/2026-12/programa/resolucoes-juridicas-traspaso-espacios-personal-2026-12-10.md#equipe-operativa-m52)) |
| D-38 | Despacho automático de autoridades e chamada direta a 123 ou polícia pela plataforma. | M21 RN-04 | `pendente CEO` + CSO + Legal |
| D-39 | Dados de empregador (`employer_company_id`, `employer_coproperty_id`) e moeda: fora de M52. | seção 5 | `pendente CEO` + CFO |

### 11.3 Conflitos de fonte

- **Administrativo:** produto lista-o como role operativo (linha 55); pedido de escopo o trata como grupo de primeira classe. Registrado como D-3; sem escolha silenciosa.
- **Turno:** `StaffShift` (produto e M39) × `ShiftPlan` (M52). D-4.
- **Dono do cadastro de `management_company`:** produto (linhas 46, 51) não define quem cadastra. D-2.
- **Avaliação:** produto define `PerformanceReview` (linha 52) e `VendorScorecard` para vendor. Fronteira com M24: RN-6.
- **Gates:** G-TENANT cumprido somente na etapa 1/E0.2 pela decisão [DECIDIDO-CEO 2026-12-11, revogável] de ADR-036, assinada pelo CISO sobre `8d9152ed`; isso não declara M52 completo nem GO de produção. B' segue gate de go-live; requisitos de RLS e testes próprios de cada tabela M52 continuam necessários. Ver C-5.
- **Produto:** o documento `modulo-personal-colaboradores.md` repete linhas (ex.: linhas 44–45, 50–53) e declara "Tabla de Turnos … festivos CO" sem fonte; tratados como `[PENDENTE-ASESOR]`.
- **Agentes:** G-AGENT-OPS `abierto` no registro canônico e em `critico-consolidado.md`; sem divergência. D-14 e D-15.
- **HUMAN_ONLY:** desligamento, sanción e dictamen laboral não estão no ADR-019 §3. D-11 a D-13 (propostas de emenda).
- **Agente × roles.ts:** o pedido trata agente como colaborador com cargo e Role; `roles.ts` não tem Role de agente, e a versão anterior de §3.3 dizia que agente não é Role. Atualizado para colaborador; D-16, D-17. Sem escolha silenciosa.
- **Agente × M39:** produto e M39 tratam todo colaborador como marcação; agente 24/7 não tem marcação (RN-17). M39 não se aplica a agente; depende de M39 atualizar o escopo (D-16).
- **Pânico: quem atende primeiro.** M3 põe a portaria como primeira resposta (`M3-porteria.md` L244, CPO) e envia escalado a M21 em fila (L171); M21 RN-05 (L90) envia push ao supervisor, e a matriz de M21 (L51–60) dá o pânico a `porteria`, `vigilancia` e `staff`. D-32, D-22.
- **Pânico: origem e quem aciona.** `departamento-seguridad-fisica.md:15` lista "Botón pánico | M3 ext."; M21 e produto (`modulo-seguridad-conjunto.md` L146) dão o acionamento ao residente; `modulo-apps-moviles-nativas.md:47` limita pânico ao app de Campo. D-30.
- **Pânico: silêncio × confirmação e relé.** M21 RN-06 (L91) exige confirmação na UI; M21 RN-05 e produto L147 citam relé e sirena. Pedido: silêncio e sem relé pelo residente. D-25.
- **Pânico: copy.** `debate-cso.md` L55 ("El conjunto gestiona el despacho externo") × M21 RN-15 (L100, "GestiaPH no realiza la llamada"). Vale RN-15 até G-LEGAL-MKT. D-31.
- **Pânico: "123".** `debate-cso.md` L263 (R4, "Ligação 123 opcional") × M21 RN-04 (L89, sem despacho). D-31.
- **Pânico: tópico MQTT.** M12 `gestiaph/{coproperty_id}/security/alarm/{device_id}` (L172) × debate-cto R4 `porteria/{gate_id}` (M3 D-3). Usa-se o tópico de M12 até D-3.
- **MQTT anônimo.** Resolvido no conf: `allow_anonymous false` com TLS 8883 (`infra/mqtt/mosquitto.conf`). D5 segue aberto até verificar ACL por `coproperty_id` e credencial por dispositivo (ADR-004; M3 L194). Bloqueia o dispositivo (RN-28).
- **Status do debate.** `debate-cso.md` tem front matter `draft`. D-O3: debate é rascunho; M21 RN-05 e RN-06 não o citam como `accepted`.

### 11.4 Crítico (C-n)

| ID | Achado | Fonte | Ação |
|---|---|---|---|
| C-1 | Pessoal, cobertura, avaliação e administrativo juntos multiplicam os gates de RH (G-RH-LABORAL, G-RH-EVAL, G-RH-PAYROLL-EXPORT, G-RH-TIME-ENGINE, G-DPA-GEO, G-DPA-BIO-STAFF). | `critico-consolidado.md` (gates de RH) | GA por fatia; não juntar gates |
| C-2 | Cuadrante e marcación podem ser lidos como a mesma coisa. | seção 3.2; RN-9 | D-4 e teste T-8 |
| C-3 | Administrativo com acesso a cartera (M8) ou jurídica (M22) por atribuição de role seria concessão de fato. | seção 3.2; RN-4; D-5 | Teste T-13; RBAC de cada módulo |
| C-4 | `management_company` cria leitura entre conjuntos se RLS não isolar assignações e salários de outro conjunto. | RN-2; ADR-001 | T-3; D-2 |
| C-5 | Divergência histórica de estado G-TENANT entre fontes; a ata E0.2 de 08/12 registra o estado daquele momento, e ADR-036 registra o fechamento posterior em 11/12 para a etapa 1/E0.2. B' continua gate de go-live; a ata antiga não reabre G-TENANT. | `decisoes-autonomas.md`; ADR-036; ata E0.2 | Manter o histórico datado e o estado atual separados |
| C-6 | Agentes de M52 sem `AiRun`, `ToolCall`, `ApprovalRequest` ou kill switch em código; operar sem eles seria execução sem trilha. | G-AGENT-OPS; G-AGENT-OS; grep sem ocorrência em `apps/` e `packages/` | Agentes bloqueados até G-AGENT-OPS; T-14 a T-18 |
| C-7 | Agente com cargo sem RBAC próprio, com role fora de `roles.ts` ou com `platform_operator` vira superusuário de fato ou acesso a outro módulo. | RN-14; D-17 | T-24; D-17 |
| C-8 | Agente sem segregação de funções aprova o que executou ou o próprio pagamento. | RN-15; ADR-019 §2 | T-20 |
| C-9 | Pânico sem humano 24/7 em posto vira promessa falsa de resposta; M3 já registra SLA de 4 h sem equipe on-call como "papel" (L250). | `M3-porteria.md` L250 (CCS) | D-22, D-23; G-OPS |
| C-10 | Agente de triagem que confirma recebimento ou fecha substitui o humano na emergência. | ADR-019 §3; RN-22, RN-23 | T-27 |
| C-11 | Acionamento com confirmação de UI ou com relé atrasa ou expõe o residente (M21 RN-06; produto L147). | M21 RN-06 (L91); produto L147 | D-25; T-26 |
| C-12 | Localização de residente sem consentimento e sem retenção curta. | G-DPA-GEO (só colaborador); M3 L188 (Ley 1581) | D-26; T-31 |


---

## 12. Perguntas abiertas

| ID | Pregunta | Dueño | Plazo |
|---|---|---|---|
| Q-1 | ¿Qué finalidad, autorización y plazo de retención aplican a datos de colaboradores (Ley 1581)? `[PENDENTE-ASESOR]` | asesor legal + DP | Antes de `staff_members` |
| Q-2 | ¿Qué habilitaciones y credenciales exige la vigilancia en CO, y qué órgano de supervisión las verifica? (dato de `country_pack`) `[PENDENTE-ASESOR]` | asesor legal | Antes de `competency_requirements` |
| Q-3 | ¿Qué jornada, horas extra, festivos y máximos de turno aplican por role en CO? `[PENDENTE-ASESOR]` (G-RH-TIME-ENGINE) | asesor legal + CHRO | Antes de `shift_plans` |
| Q-4 | ¿Qué exigencias de SST (EPP, exámenes, capacitación) y plazos aplican por role? `[PENDENTE-ASESOR]` | asesor legal (SST) | Antes de `staff_competencies` |
| Q-5 | ¿La evaluación de desempeño y el 360 (si existe) tienen base y límites laborales en CO? `[PENDENTE-ASESOR]` (G-RH-EVAL) | asesor legal + CHRO | Antes de `performance_reviews` |
| Q-6 | ¿Qué contrato y qué NIT firma el administrativo de administradora, y cómo se rateia su costo entre conjuntos? (D-2) | CEO + asesor | Antes de `management_company` |
| Q-7 | ¿Vigilancia outsourcada entra en M52 como `vendor` completo o solo como vínculo? (riesgo del producto) (D-9) | CEO + asesor | Antes de M52-4 |
| Q-8 | ¿Qué responsabilidad laboral, de supervisión y civil recae sobre el supervisor humano y sobre el conjunto por actos de un agente con cargo? `[PENDENTE-ASESOR]` | asesor legal + CEO | Antes de aceitar D-16 |
| Q-9 | ¿Qué base, finalidad y plazo de retención aplican a la localización de un residente en el acto de pánico (Ley 1581)? `[PENDENTE-ASESOR]` | asesor legal + CSO | Antes de enviar `location_ref` (D-26) |
| Q-10 | ¿Quién responde por demora en atender y por falso acionamiento: el conjunto, la administradora o el proveedor de la central externa? `[PENDENTE-ASESOR]` | asesor legal + CEO | Antes de D-23 |
| Q-11 | ¿Qué franja horaria aplica para avisar al residente y a la portaría de un pánico de madrugada? (G-LEGAL-COMMS-HORARIO) | asesor legal | Antes de M3-4 y de §8.4, paso 8 |
| Q-12 | ¿Qué número y canal de emergencia aplican por país en `country_pack` y cuál es el texto aprobado? (D-31) | asesor legal + CEO | Antes de copy de pânico |
| Q-13 | Lacunas de DoR: (a) seções 8.1 e 8.2 são citadas (RN-5, D-6) e não existem; (b) tipo, nulidade, PII e índices das tabelas 5.2, 5.4, 5.5, 5.6 e 5.9; (c) `country_code` ausente em `staff_assignments`, `staff_teams`, `staff_role_catalog`, `review_*` e `staff_documents`, apesar de RN-12 exigir só 4 tabelas; (d) métrica de produto própria (seção 1 só tem NFR herdados de M11); (e) "Jurisdição" sem número, fora da numeração 1 a 15. Preencher ou confirmar que não se aplicam. | autor da spec + CTO | Antes do parecer do qa-spec |
| Q-15 | A fonte "pedido de modelo (irc)" está fora do repo (US-9, RN-13 e D-16). Anexar o pedido ao repo ou trocar por referência do repo. | autor do pedido + CEO | Antes de aceitar D-16 |

---

## 13. Riscos e dependências (máx. 5)

1. Duplicação de escala com M39 (marcación) e M11 (turnos de staff): mitigar com D-4, RN-9 e T-8.
2. Vazamento entre conjuntos da mesma administradora (`management_company`): mitigar com RLS (ADR-001), RN-2 e T-3; depende de G-TENANT.
3. Avaliação individual sem base laboral em CO: mitigar com G-RH-EVAL e Q-5; sem copy comercial até documento de copy aprovado.
4. Atribuição de papel `cartera_apoyo` ou `compras_apoyo` virar acesso de fato a M8/M24: mitigar com D-5 e T-13.
5. Agente com cargo e permissões sem segregação, sem handoff ou sem revisão humana executa ou aprova o que não deveria: mitigar com RN-15, RN-18, RN-21, T-20 e T-22; depende de G-AGENT-OPS e D-16.

**Dependência do botão de pânico (não numerada, ver §8.4):** G-TENANT, D-20 (atendimento humano), D5 (MQTT) e G-LEGAL-COMMS-HORARIO. Sem D-20 decidido, o pânico não entra em GA.

---

## 14. Fora de escopo

- Marcação, reloj, turno realizado, excepciones e novedades: M39. D-33.
- Ordens de trabajo e tarefas: M11. Incidentes, rondas, pânico e CCTV: M21. D-33.
- Visitas e minuta de portería: M3. D-33.
- Contrato, OC, factura e pagamento de proveedor: M24. Portal de proveedor: M43. D-33.
- Ata, convocatoria, quórum e secretaría de asamblea: M46 e M10. D-33.
- Cuotas, estados de cuenta e cobranza de cartera: M8. Expedientes e processo jurídico: M22. Libro contable, DIAN e NIIF: M13. D-33.
- Nómina, liquidação, PILA e export certificado para nómina: fora do produto (G-RH-PAYROLL-EXPORT). D-34.
- Reclutamento e seleção: sem fonte no produto; fora de M52. D-35.
- Biometria de colaborador e geolocalização: G-DPA-BIO-STAFF e G-DPA-GEO. D-36.
- Desligamento, sanción e dictamen laboral: não executados por agente; HUMAN_ONLY proposto (D-11 a D-13).
- Marcación e folha de agente: fora de M39 e de M52 (RN-17). Responsabilidade civil e penal de agente: fora de M52 (Q-8). D-37.
- Despacho automático de autoridades e ligação a 123 ou polícia pela plataforma: fora de produto (M21 RN-04). D-38.
- Sirena, relé e alarme audível no apartamento do residente: fora de M21 e M52 até D-25.
- Rastreamento contínuo de residente: fora; só localização no acionamento (D-26).
- Reconhecimento facial ou biometria no pânico: fora (G-DPA-BIO). D-36.
- Central de monitoramento externa e seu contrato: M24 (`vendor`); D-23 decide o modelo.

---

## 15. Backlog

Épica: `pendente CEO` (D-1). Todos dependem de G-TENANT e dos D-n indicados.

- M52-1: catálogo de equipos e roles por conjunto (`staff_teams`, `staff_role_catalog`), com `team_code` de primeira classe. Depende de D-3, D-5.
- M52-2: `staff_members` e `staff_assignments` para `direct` e `management_company` com RLS e teste de fuga cruzada. Depende de D-2, G-TENANT.
- M52-3: `coverage_requirements`, `shift_plans` e `coverage.gap_detected.v1`. Depende de D-4 e da interface com M39.
- M52-4: competências e `jurisdiction_rule` de CO (`competency_requirements`, `staff_competencies`). Depende de Q-2, Q-4 (`[PENDENTE-ASESOR]`).
- M52-5: ciclo de avaliação e rubricas (`review_cycles`, `review_rubrics`, `performance_reviews`). Depende de Q-5, D-7, G-RH-EVAL.
- M52-6: vínculo `vendor` com M24 e `VendorScorecard` (sem avaliação individual). Depende de D-9, D-10.
- M52-7: visão de cobertura e roster para M14 (agregado, sem nome). Depende de G-OPS (COO) e de M52-3.
- M52-8: mandato dos agentes `agente-personal` e `agente-admin-conjunto` (seção 3.3), com `AiRun`, `ToolCall`, `ApprovalRequest` e kill switch. Depende de G-AGENT-OPS, D-14 e D-15.
- M52-9: agente como colaborador (`employment = agent`): expediente, RBAC de agente, afastamento, desligamento e handoff (RN-13 a RN-21). Depende de D-16 (ADR aceito), D-17, D-19, G-AGENT-OPS e M42.
- M52-10: plantão 24/7 do pânico e escada de atendimento (`panic_on_duty`, `panic_escalation_steps`). Depende de D-20, D-21, D-22, D-23 e G-OPS.
- M52-11: simulacros periódicos (`panic_drills`) e evento `panic_drill.closed.v1`. Depende de D-29 e de `is_drill` em M21.
- M52-12: agente de triagem `agente-seguridad-triaje`, só triagem e escalonamento, sem ack. Depende de D-20, D-17, G-AGENT-OPS e M42.
- M52-13: plano B de canal e dispositivo físico (M12). Depende de D-28, D5 e G-HW-OEM.
- M52-14: configuração de plantão por copropiedade. Admin PH cadastra contatos de plantão do conjunto (nome, telefone, horário, ordem de escalonamento) como configuração do tenant, com `coproperty_id` e RLS. Só `admin_ph` escreve; cada alteração registra quem mudou e quando (audit). Telefones ficam no banco do tenant, nunca no repositório ou em atas. Plantão da plataforma GestiaPH é outro cadastro, em `/platform`, com Julio como plantão provisório. Depende de M52-10 e G-TENANT. Teste: um tenant não lê nem altera o plantão de outro. Estado: `oncall_contact` e `oncall_contact_audit` já existem (seção 9); o alinhamento a este texto (escrita só por `admin_ph`, `country_code`, audit) é verificação pendente.

## Critérios de aceite (verificação 2026-12-12)

- [ ] **US-1/US-4/US-5, RN-1/RN-4/RN-5/RN-9 (T-1/T-7/T-8/T-9):** `admin_ph` cadastra colaborador `direct` com `team_code`, `role_code` do catálogo do conjunto e supervisor; `role_code` fora do catálogo retorna 400 `role_not_in_catalog`, competência vencida retira da contagem de cobertura sem apagar o registro e publicar o cuadrante não cria `TimeEntry` em M39.
- [ ] **US-2/RN-2 (T-3):** colaborador `management_company` pode ter assignação em vários conjuntos, mas cada conjunto vê só a própria assignação (nem `valid_to` da outra); `director` cria assignação da administradora e `admin_ph` a do conjunto, sem um invadir o âmbito do outro (D-2).
- [ ] **US-3/RN-10 (T-6):** requisito de cobertura sem staff suficiente emite `coverage.gap_detected.v1` uma única vez por hueco (dedupe via outbox) para `admin_ph`, sem publicação direta de canal.
- [ ] **US-6/US-8, RN-3/RN-6 (T-4/T-13):** `vendor` exige `vendor_id`, não cria vínculo salarial nem recebe `PerformanceReview` (409 `vendor_staff_not_reviewable`; scorecard é M24/M43) e papel de apoio (`cartera_apoyo`, `compras_apoyo`, `contabilidad_apoyo`) não concede acesso a cuentas de M8, OC de M24 nem livro de M13.
- [ ] **US-7/RN-7/RN-8 (T-5/T-11):** avaliação segue supervisor propõe → `admin_ph` fecha, ninguém fecha a própria (409 `self_review`), avaliação individual não é visível a consejo nem residente (consejo vê só agregado sem nome) e não existe 360 público de residentes para vigilancia.
- [ ] **US-9/US-10, RN-13–RN-16 (T-14/T-15/T-17–T-21/T-24):** agente (`employment = agent`) exige cargo, função, área, `supervisor_staff_id` humano ativo e o mesmo RBAC do humano de mesmo cargo — sem `platform_operator` nem role fora de `roles.ts` (400 `role_not_in_rbac`); agente não aprova o que executou (403 `segregation_of_duties`), não executa ação HUMAN_ONLY (403 `human_only_action`, fila humana), não altera `role_code`/`valid_to` além do mandato e queja formal vai à cola humana sem resposta automática.
- [ ] **RN-17–RN-21 (T-16/T-22/T-23/T-25):** agente em cobertura contínua não cria `TimeEntry`, jornada nem folha (horas são `AiRun`/`ToolCall`); suspensão aciona kill switch sem novo `AiRun` e entrega pacote de contexto ao supervisor (handoff RN-21); desligamento (`revoked`) fecha Roles e assignações preservando o registro, e kill switch do conjunto A não para o conjunto B.
- [ ] **US-11–US-13, RN-22–RN-32 (T-26–T-35):** pânico do residente é um gesto silencioso e idempotente que cria incidente `critical` em M21; atendimento, ack e fechamento são humanos — `agente-seguridad-triaje` só lê, anota e escalona (403 `human_only_action` ao dar ack/fechar); sem ack no prazo, escalona nível a nível com dedupe; painel de `porteria` mostra unidade/torre/localização sem nome do residente, simulacro (`is_drill`) fora de KPI e localização só com consentimento e leitura registrada.
- [ ] **Cross-role (T-1/T-11/T-12):** `residente`/`copropietario` não veem dado de pessoal (403); `porteria` vê só turno ativo mínimo sem `document_number`; `staff` vê o próprio perfil/turno e a própria avaliação após fechamento; `accountant` e consejo veem só indicadores agregados; `platform_operator` não lê dados de pessoal do conjunto.
- [ ] **RLS regra C (RN-2/RN-12, T-2/T-10/T-32):** tabelas de equipe nascem com `ENABLE` + `FORCE ROW LEVEL SECURITY` e policy `TO gestiaph_app` (nunca `TO public`), com `country_code` obrigatório (sem ele, 400 `country_code_required`) e isolamento por `coproperty_id`; staff, assignação e pânico da copropiedade A não aparecem na B (404).
- [ ] **Seed demo es-CO:** conjunto colombiano fictício com catálogo de cargos em es-CO (portería, vigilancia, aseo, administración), cuadrante semanal com um hueco de cobertura, competência vencida, colaborador `management_company` em dois conjuntos, agente com supervisor humano e simulacro de pânico `is_drill`, sem dado pessoal real.

> **Nota — pontuação e faltas (2026-12-12):** a pontuação de colaboradores é base 1000 sobre o **vínculo** (assignação), não sobre a pessoa — o mesmo colaborador em dois conjuntos/vínculos tem pontuações separadas — compondo pontualidade, frequência, tarefas, qualidade avaliada por residente/líder e proatividade, sem criar `PerformanceReview` para `vendor` (scorecard M24/M43). As faltas seguem o catálogo em 4 níveis (extremamente grave, grave, média e leve), com contestação do colaborador nos 4 níveis e devido processo; **punição prevista em lei nunca é automática** — só após o processo, com avaliação e assinatura do responsável humano, e agente nunca sanciona, desliga ou aplica consequência sozinho.

> **Nota D20/D21/D6:** salário do colaborador é pago fora do app e a cota do residente que financia a equipe é cargo do condomínio (D20), sem retenção sobre pagamento de terceiro; contestação de falta/avaliação e contato residente↔condomínio entram pelo SAC, canal único (D21), com saída registrada e voz transcrita com áudio vinculado; aviso por WhatsApp ao staff/residente (ex.: turno publicado) só via Baileys pela abstração do M74, número da administradora, opt-in, ritmo conservador e fallback (D6), nunca pela API oficial.

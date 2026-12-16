---
modulo: M40
estado: planejado
completude: 3
dono: SEG
prioridade: P3
---

# M40 Cliente de escritorio (GestiaPH Escritorio): especificação técnica

> **Estado auditado (2026-12-12):** `planejado` · 3% · P3 · dono SEG — [índice único de módulos](../../modulos/README.md). `apps/desktop/` não existe; spec-only. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status de evidência: `spec-only`. `apps/desktop/` não existe (`find apps -iname "*desktop*"` vazio). `apps/` contém `api`, `marketing` e `web`. Sem tela de login desktop: `DesktopLoginPage` não existe em `apps/web/src/pages/`.
Status de preparação: `bloqueado` (G-DESKTOP-CLIENT, G-DESKTOP-NIGHTLY-SYNC e G-AGENT-OS abertos; G-IA em progresso ou aberto; D-1 a D-7 e D-9 a D-12 pendentes; D-8 aceita).
Jurisdição aplicável: `CO` (interface e dados locais). Ver "## Jurisdição (multi-país)".

Evidência verificada:
- Sessão web por cookie `gestiaph`: `apps/api/src/auth/auth.ts:28`.
- Rotas de sessão e auth: `apps/api/src/app.ts:117` (`GET /v1/session/memberships`), `:120` (`POST /v1/session/active-coproperty`), `:177` (`/api/auth/*`).
- Tabelas `session` e `user` de Better Auth: `apps/api/src/db/auth-schema.ts`.
- Sem role de desktop em `apps/api/src/auth/roles.ts:6-19`.

## 1. Escopo

Entra (GA objetivo): cliente desktop para DB-A e DB-B com login na mesma conta da web, copropiedad ativa, notificações de escritório (PQRS, visitas, aprovações de M36) e abertura de vista web embebida (DSK-05, RN-8, D-7).

Painel "Asistente" (M19) lateral: fora do GA até G-AGENT-OS e G-IA (RN-4). Quando liberado, segue as regras de M42.

Não entra: remote desktop (fora do escopo; Computer Use não roda no cliente, D-O2); conta cloud OpenBot e billing upstream (D-9); agentes CLI de terceiros (Codex, Claude Code) para P-ADM (D-10); substituir o app GestiaPH Campo na tablet de portaria (D-11). Computer Use entra no escopo (D-O2, ADR-023): execução só no contêiner do fork OpenBot no servidor (ADR-021), nunca no cliente; controles em §2 (G-CU-SEC, G-CU-LEGAL).

Público: P-ADM e P-COP (desktop). Shell: DB-A (`/director`) e DB-B (`/admin`), ambos sem rota no `apps/web/src/App.tsx` (ver M14).

Duas vias de produto:
- Via A: cliente nativo `apps/desktop/` (ADR-014, `accepted`), ligado ao GAOS (M42).
- Via B: OpenBot com plugin oficial GestiaPH (ADR-015, emendado por ADR-021).
O negócio sempre fica em `apps/api`. Nenhuma das vias move regra de negócio para o cliente.

Numeração: o catálogo não tem M41 (`docs/programa/catalogo-modulos.md`). Salto de M40 para M42. Registrado, não reutilizado.

Conflito de stack (D-1): `catalogo-modulos.md:77` diz "Tauri/Electron"; `docs/product/modulo-cliente-escritorio.md` diz `apps/desktop/` (ADR-014, `accepted`). Por D-O3 (ADR accepted > catálogo), o local `apps/desktop/` vale; a escolha Tauri ou Electron dentro dele não é decidida por regra e fica em D-1 (`pendente CEO` + CTO). G-DESKTOP-CLIENT (`critico-consolidado.md:52`) cita fork nightly-labs (ADR-012, superseded por ADR-014): citação trocada para ADR-014 (registro M40-03).

Fraude: não movimenta dinheiro nem altera registro de pessoal, contrato ou assembleia. Notificações e aprovações de M36 que tocam esses temas herdam os controles de [M53](M53-anti-fraude.md) e C-9/C-11 do `docs/programa/mapa-superficies-fraude.md`.

Base de conhecimento compartilhada: nada é global. Cache local é por tenant ativo e é limpo ao trocar de copropiedad.

Receitas M49–M51: não aplica.

## 2. Bloqueios

| Gate | Estado | Efeito em M40 | Evidência |
| --- | --- | --- | --- |
| G-DESKTOP-CLIENT | `abierto` | Bloqueia GA Windows, macOS e Linux. Exige spikes S1–S5, assinatura de build e pentest leve. Cita ADR-012 (superseded por ADR-014) | `docs/programa/critico-consolidado.md:52` |
| G-DESKTOP-NIGHTLY-SYNC | `abierto` | Bloqueia manutenção de fork (via B). Exige política de sync e testes de IPC em CI | `critico-consolidado.md:53` |
| G-AGENT-OS | `abierto` | Bloqueia GAOS G1–G2 e Asistente no escritório | `critico-consolidado.md:36` (único registro do gate) |
| G-IA | `en progreso` (`:35`) × `abierto` (`:90`) | Bloqueia GA de IA. Sem dossiê datado: vale `abierto` (D-O3) | `critico-consolidado.md:35`, `:90` |
| ADR-021 | `accepted` (front-matter); pendências no corpo | Via B depende de CEO, licença PolyForm Noncommercial 1.0.0 (risco mais alto) e parecer GPL-3.0/AGPL-3.0 | `docs/architecture/adr/ADR-021-fork-openbot-servidor-contenedor.md` (itens 8 e 59–60) |
| G-CU-SEC | `abierto` | Bloqueia Computer Use em qualquer ambiente. Dono CSO + CTO. Controles: ApprovalRequest humano em ação sensível (ADR-019 §3); escopo por tenant; kill switch por tenant e global (M42) com efeito ≤ 60 s; log imutável (M37) com alvo, ação e hash da captura; sem credenciais no contexto do agente (vault via M42) | Decisão D-O2; ADR-023 (ausente no repo, ver registro) |
| G-CU-LEGAL | `abierto` | Bloqueia captura de tela com pessoas fora da tarefa. Dono Legal/asesor. `[PENDENTE-ASESOR]` Q-n (Ley 1581) | Decisão D-O2 |

Liberação: GA depende de G-DESKTOP-CLIENT e G-DESKTOP-NIGHTLY-SYNC (via B). Spike e desenvolvimento com build de teste podem começar após D-1.

## 3. Atores e permissões e matriz de partes

| Ação | P-ADM / director | P-COP (consejo) | Admin de conjunto | Agente (M52) |
| --- | --- | --- | --- | --- |
| Login com conta da web | ✔ | ✔ | ✔ | ✖ (agente não tem sessão de desktop) |
| Listar copropiedades (memberships) | ✔ | ✔ | ✔ | ✖ |
| Receber notificações de PQRS e visitas | ✔ | ✔ (leitura) | ✔ | ✖ |
| Aprovar em M36 pelo desktop | ✔ (conforme M36) | ✖ | ✔ (conforme M36) | ✖ (HUMAN_ONLY, M42) |
| Usar Asistente (M19) | ✔ quando liberado | ✖ | ✔ quando liberado | ✖ (fica no M42) |

RBAC real: herda de M2. Sem role específico de desktop em `apps/api/src/auth/roles.ts:6-19`. Sessão desktop não definida: hoje só existe sessão web por cookie (`auth.ts:28`).

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Director/administradora (DB-A) | trabalhar no desktop com a mesma conta | login, copropiedad ativa, notificações | cache local por tenant limpo ao trocar de conjunto | carteira autorizada | trocar de conjunto | assinatura (M60) | via SAC/contrato |
| Admin_ph/consejo (DB-B) | aprovações e PQRS sem abrir o navegador | notificações de M36/PQRS/visitas, vista web embebida | regra de negócio fica na API, nunca no cliente | conjunto autorizado | aprovar (M36, humano) | — | via consejo |
| Residente | — | sem cliente desktop nesta spec | — | app/web | — | cota (D20) | SAC |
| Portería/tablet de campo | não ser substituída | app Campo segue canônico | — | turno | — | — | via supervisor |
| Agente/assistente (M19/M42) | ajudar no painel lateral quando liberado | só após G-AGENT-OS/G-IA, regras M42 | Computer Use só no contêiner do servidor, nunca no cliente | contexto autorizado | — | — | humano decide |
| Plataforma (GestiaPH) | cliente sem regra duplicada | — | sem remote desktop; licença do fork é risco jurídico (#124 fora) | métricas de cliente | — | custo da operação | — |

## 4. Histórias e regras de negócio

Capacidades (IDs mantidos):

1. DSK-01: login com a mesma conta da web (`/api/auth/*`, `apps/api/src/app.ts:177`).
2. DSK-02: listar copropiedades do usuário via `GET /v1/session/memberships` (`apps/api/src/app.ts:117`).
3. DSK-03: notificações do sistema para PQRS, visitas e aprovações de M36 (planejado; sem canal de push no repo).
4. DSK-04: painel Asistente PH (M19) lateral (planejado; quando liberado, regras de M42).
5. DSK-05: abrir vista web embebida para módulos não nativos, com allowlist `*.gestiaph` (D-7).
6. Atualizações assinadas e política de canal documentada (requisito não funcional).
7. Nenhum segredo Wompi ou DIAN armazenado localmente, exceto token de sessão padrão.
8. UI em es-CO; identificadores de API em inglês.

Histórias:
US-1: Como director (P-ADM), quero entrar no escritório com a mesma conta da web, para não gerir duas credenciais.
US-2: Como administrador ou consejo, quero trocar de copropiedad ativa sem sair do desktop, para ver só o tenant escolhido.
US-3: Como administrador, quero notificação de PQRS e de visita, para responder sem abrir o navegador.

Regras de negócio:

RN-1: Login usa a sessão de `/api/auth/*`. Não cria segunda fonte de credencial. Fonte: `apps/api/src/auth/auth.ts:28`.
RN-2: Lista de copropiedades é o conjunto de memberships. Sem membership, a copropiedad não aparece. Fonte: `app.ts:117`.
RN-3: Notificação traz só o tenant ativo e não traz conteúdo de PQRS (ex.: "Tiene una PQRS nueva"). [INFERÊNCIA] a validar com DP e Legal (Ley 1581).
RN-4: Asistente (M19) fica desligado enquanto G-AGENT-OS e G-IA estiverem abertos. Sem IA GA no escritório.
RN-5: Build sem assinatura válida não é publicada. Fonte: G-DESKTOP-CLIENT.
RN-6: Build do cliente não contém binário de Computer Use. Computer Use roda só no contêiner do fork OpenBot no servidor (ADR-021), sob G-CU-SEC e G-CU-LEGAL (D-O2; ADR-023).
RN-7: Sem segredo Wompi ou DIAN em disco. Só token de sessão.
RN-8: Vista web embebida só para domínios da allowlist `*.gestiaph` (D-7).
RN-9: Agente não tem sessão de desktop. Ação HUMAN_ONLY não é executada por agente em nenhuma via (M42, ADR-019 §3).
RN-10: Atualização automática só com assinatura verificada e canal declarado.
RN-11: Troca de copropiedad limpa cache local do tenant anterior.

## 5. Modelo de dados

Sem tabela nova. Reuso de `session` e `user` de Better Auth (`apps/api/src/db/auth-schema.ts`).

Planejado (não implementado):

| Tabela | Coluna | Tipo | Nulo | PII | Nota |
| --- | --- | --- | --- | --- | --- |
| `desktop_devices` | `id` | uuid | não | não | PK |
| | `user_id` | uuid FK `user` | não | sim | |
| | `device_label` | text | sim | sim | nome do equipo, opcional |
| | `platform` | enum `windows` \| `macos` \| `linux` | não | não | |
| | `app_version` | text | não | não | |
| | `last_seen_at` | timestamptz | sim | não | |
| | `revoked_at` | timestamptz | sim | não | revogação por usuário ou administração |
| | `country_code` | char(2) | não | não | `CO` |

Índices: `(user_id)`; único `(user_id, device_fingerprint)` quando ativo. A fila de tarefas depende de M42 e não existe.

## 6. API e contratos

Reuso (existente):
- `/api/auth/*` (`apps/api/src/app.ts:177`).
- `GET /v1/session/memberships` (`app.ts:117`).
- `POST /v1/session/active-coproperty` (`app.ts:120`).

Planejado (não implementado; depende de D-2):

| Método | Caminho (proposto) | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| POST | `/v1/desktop/devices` | usuário autenticado | `{ platform, app_version }` | 201 `desktop_device` | 401; 403 `role_not_allowed` |
| DELETE | `/v1/desktop/devices/:id` | próprio usuário ou administração | — | 204 | 404 `device_not_found` |
| GET | `/v1/desktop/update-manifest` | cliente | `platform`, `channel` | 200 `{ version, sha256, signature }` | 404 `channel_not_found` |

Não há contrato em `packages/contracts/src/` para desktop.

## 7. Eventos

Nenhum evento novo. O cliente consome eventos de M5 (PQRS) e M36 (aprovações) conforme as specs desses módulos. Sem payload de conteúdo de PQRS no push (RN-3).

## 8. Requisitos não funcionais

- Fuso: `America/Bogota`. Idioma de UI: `es-CO`. Identificadores de API: inglês.
- Moeda: não aplica. Formatos fiscais: não aplica. Sem emissão de documento fiscal no cliente; sem segredo DIAN local (RN-7).
- Segurança: build assinada (RN-5); sem segredo em disco (RN-7); IPC restrito e testado em CI (G-DESKTOP-NIGHTLY-SYNC); pentest leve antes de GA (G-DESKTOP-CLIENT).
- Atualização: canal declarado, assinatura verificada, rollback documentado (RN-10).
- Dados locais: cache mínimo por tenant; limpeza ao trocar de copropiedad (RN-11); Ley 1581 para dados em dispositivo (Q-2).
- Desempenho: notificação chega sem polling contínuo (canal conforme D-2).

## 9. Estado real no repo (evidência)

- Existe: `docs/product/modulo-cliente-escritorio.md`; `docs/engineering/desktop-nightly-openbot-viabilidad.md`; ADR-011 (`superseded` por ADR-012), ADR-012 (`superseded` por ADR-014), ADR-014 (`accepted`), ADR-021 (`accepted` no front-matter).
- Existe no backend, reutilizável: sessão web e memberships (`apps/api/src/auth/auth.ts:28`; `app.ts:117,120,177`).
- Não existe: `apps/desktop/`; código Tauri ou Electron; fork OpenBot; `DesktopLoginPage` em `apps/web/src/pages/`; rota `/director` ou `/admin` (ver M14); canal de push; contrato de dispositivo.
- Fixture: nenhuma.

## 10. Testes

- T-1 (US-1, RN-1): login desktop usa a sessão de `/api/auth/*`; não existe segundo caminho de credencial. Defeito: credencial paralela sem controle.
- T-2 (US-2, RN-2): copropiedad sem membership não aparece na lista de `GET /v1/session/memberships`. Defeito: vazamento de conjunto não contratado.
- T-3 (RN-11): trocar de copropiedad limpa o cache local do tenant anterior. Defeito: dado de um conjunto visível no outro.
- T-4 (US-3, RN-3): notificação de PQRS não contém texto do conteúdo. Defeito: conteúdo de PQRS na tela de bloqueio.
- T-5 (RN-5): instalador sem assinatura válida é recusado no pipeline. Defeito: build adulterado publicada.
- T-6 (RN-6): artefato de build do cliente não contém binário de Computer Use nem dependência de captura de tela. Defeito: Computer Use entregue no cliente, fora do contêiner de servidor.
- T-7 (RN-7): nenhum segredo Wompi ou DIAN é gravado em disco. Defeito: segredo exposto no dispositivo.
- T-8 (RN-4): Asistente não é exposto enquanto G-AGENT-OS estiver aberto. Defeito: IA GA sem gate.
- T-9 (RN-9): sessão de agente não obtém sessão de desktop (403). Defeito: agente operando como humano pelo cliente.

## 11. Debate e decisões

Debate simulado com os 15 papéis. Não é aprovação do CEO. Não há debate registrado específico de M40. As posições vêm de ADR-011/012/014/021, de `modulo-cliente-escritorio.md`, de `desktop-nightly-openbot-viabilidad.md` e de `critico-consolidado.md`. Papel sem fonte: [INFERÊNCIA].

| Papel | Posição | Objeção ou condição | Fonte |
| --- | --- | --- | --- |
| CEO | Via A (nativo) e via B (OpenBot em contêiner) em análise; ADR-021 aceito no front-matter, aprovação no corpo pendente | Sem GA antes de G-DESKTOP-CLIENT e decisão de via (D-1, D-2) | ADR-014; ADR-021 (itens 59–60) |
| CTO | Negócio sempre em `apps/api`; cliente thin | Stack em aberto (D-1); spike S1–S5 antes de escolher | ADR-014; `desktop-nightly-openbot-viabilidad.md` |
| SD | Cliente sem regra de negócio; reuso de sessão | Sem cache de dados de outro tenant (RN-11) | `auth.ts:28` |
| SA | Build assinada; IPC restrito; auto-update verificado | Política de assinatura antes de GA (RN-5, RN-10) | G-DESKTOP-CLIENT |
| DP | Dados em dispositivo sob Ley 1581 | Notificação sem conteúdo (RN-3); Q-2 | [INFERÊNCIA] |
| CPO | Desktop é atalho de operação, não produto separado | Asistente só após G-IA (RN-4) | `modulo-cliente-escritorio.md` |
| CFO | Custo de manutenção de fork (via B) | Decisão de via considera custo de sync (D-4) | `desktop-nightly-openbot-viabilidad.md` |
| COO | Desktop reduz trocas de janela de administración | Sem substituir app de portaria (Campo) | `modulo-cliente-escritorio.md` |
| CMO | Sem claim de "IA automática" em copy | Copy de Asistente segue G-LEGAL-MKT | [INFERÊNCIA] |
| CHRO | Sem impacto direto | Sem dado de colaborador no cliente | [INFERÊNCIA] |
| CCO | Sem impacto direto | Sem cobrança pelo cliente | [INFERÊNCIA] |
| CCS | Notificação de PQRS ajuda SLA | Sem conteúdo no push (RN-3) | [INFERÊNCIA] |
| CSO | Superfície nova: binário, IPC, auto-update, licença | Pentest leve; ADR-021 risco de licença | G-DESKTOP-CLIENT; ADR-021 |
| Legal | Licença PolyForm Noncommercial 1.0.0 bloqueia uso comercial do código herdado | Via B bloqueada até licença comercial ou decisão de não usar (D-3) | ADR-021 (itens 8, 51) |
| Crítico | Duas stacks e três ADRs em conflito sem decisão | C-1 a C-3 abaixo | `catalogo-modulos.md:77`; G-DESKTOP-CLIENT |

D-n:

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Stack: Tauri/Electron, `apps/desktop/` nativo, ou fork | `catalogo-modulos.md:77`; ADR-014; G-DESKTOP-CLIENT | `pendente CEO` + CTO |
| D-2 | Via A (nativo) ou via B (OpenBot em contêiner), ou ambas | ADR-014; ADR-015; ADR-021 | `pendente CEO` + Legal |
| D-3 | Licença do código herdado do OpenBot (PolyForm Noncommercial 1.0.0) e separação de código próprio | ADR-021 (itens 8, 51, 59) | `pendente CEO` + Legal |
| D-4 | Custo de sync de fork (G-DESKTOP-NIGHTLY-SYNC) | `critico-consolidado.md:53` | `pendente CTO` |
| D-5 | Política de assinatura de build e canal de auto-update | G-DESKTOP-CLIENT; RN-5, RN-10 | `pendente CTO` + COO |
| D-6 | Sessão desktop: cookie `gestiaph` reutilizado ou token de dispositivo | `auth.ts:28`; §6 | `pendente CTO` |
| D-7 | Allowlist `*.gestiaph` para vista embebida | Doc de produto; RN-8 | `pendente CTO` + CSO |
| D-8 | Computer Use entra no escopo (D-O2, revoga exclusão de ADR-021 §36 via ADR-023). Execução só no contêiner do fork OpenBot (ADR-021), nunca no cliente. Controles e gates: §2 (G-CU-SEC, G-CU-LEGAL). Remote desktop segue fora do escopo | D-O2 (`aceita`); ADR-023 (ausente, registro M40-05) |
| D-9 | Exclusão de cloud OpenBot e billing upstream | ADR-014; ADR-021 | `pendente CEO` + CTO |
| D-10 | Exclusão de agentes CLI de terceiros (Codex, Claude Code) no cliente de P-ADM | ADR-014; §1 | `pendente CEO` + CTO |
| D-11 | Exclusão de substituição do app GestiaPH Campo na tablet de portaria | `modulo-cliente-escritorio.md` (COO) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): app Campo continua na tablet de portaria; sem substituição na v1: não há decisão para substituir |
| D-12 | Web client opcional além do cliente desktop | [INFERÊNCIA] sem fonte de produto no repo; rótulo "(v2)" do §14 anterior | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): sem web client adicional; o cliente é o desktop: escopo mínimo |

Objeções do Crítico:
- C-1: duas stacks (catálogo e doc de produto) e três ADRs (011, 012, 014) sem decisão. NO-GO até D-1.
- C-2: via B com código herdado sob PolyForm Noncommercial. NO-GO comercial até D-3.
- C-3: Asistente no escritório antes de G-AGENT-OS e G-IA. NO-GO até RN-4 e T-8.

## 12. Perguntas abertas

- Q-1 (asesor): notificação de PQRS no sistema operativo e tratamento de dado pessoal (Ley 1581). Antes de DSK-03.
- Q-2 (asesor): retenção e limpeza de cache e de dispositivo revogado. Antes de GA.
- Q-3 (asesor): pareceres de GPL-3.0 e AGPL-3.0 do fork (ADR-021). Antes de GA da via B.
- Q-4 (CEO): decisão de numeração sem M41 (registrar como reservado ou remover do catálogo). Antes do próximo ciclo de catálogo.

## 13. Riscos e dependências

1. Conflito de stack e de ADRs (011, 012, 014, 021): decidir antes do spike (D-1, D-2).
2. Licença PolyForm Noncommercial 1.0.0 do código herdado: bloqueia uso comercial da via B (D-3).
3. Sync de fork (G-DESKTOP-NIGHTLY-SYNC): custo de manutenção (D-4).
4. Assinatura de build e auto-update sem política no repo (D-5).
5. Dependência de M42 (fila e Asistente) e de M19: sem GAOS, a IA do escritório não existe (G-AGENT-OS, G-IA).

## 14. Fora de escopo do sistema

Remote desktop (D-8); cloud OpenBot e billing upstream (D-9); agentes CLI de terceiros no cliente (D-10); substituição do app GestiaPH Campo na tablet de portaria (D-11); web client opcional (D-12). Computer Use não está aqui: está no escopo (D-8, §2).

## 15. Backlog

- M40-1: decidir stack e ADR definitivo (D-1, D-2). E5 ext. Depende de G-DESKTOP-CLIENT.
- M40-2: spikes S1–S5. E5 ext. Depende de G-DESKTOP-CLIENT e D-1.
- M40-3: login desktop sobre `/api/auth/*` (DSK-01). E5 ext. Depende de M2 e G-TENANT.
- M40-4: seleção de copropiedad e memberships (DSK-02, RN-2, RN-11). E5 ext. Depende de M2.
- M40-5: notificações do sistema para PQRS, visitas e M36 (DSK-03, RN-3). E5 ext. Depende de G-DESKTOP-CLIENT.
- M40-6: assinatura, pentest leve e política de auto-update (RN-5, RN-10). E5 ext. Depende de G-DESKTOP-CLIENT e D-5.
- M40-7: política de sync do fork, se via B (D-3, D-4). E5 ext. Depende de G-DESKTOP-NIGHTLY-SYNC.
- M40-8: painel Asistente (M19) e fila GAOS (DSK-04). E5 ext. Depende de G-AGENT-OS e G-IA.

## Jurisdição (multi-país)

- Jurisdição aplicável: `CO`.
- Específico da Colômbia: Ley 1581/2012 (dados em dispositivo e notificação, Q-1, Q-2); `America/Bogota`; es-CO. Sem DIAN no cliente.
- Reaproveitável em outro país: shell desktop, login por sessão, troca de copropiedad, notificações. Trocar só textos por `country_pack` e idioma.
- Sem ramo de país no núcleo (ADR-017; `docs/architecture/multi-pais-nucleo-y-adaptadores.md`).
- Residência de dados em dispositivo por país: `[PENDENTE-ASESOR]` antes de expansão.

## Critérios de aceite (verificação 2026-12-12)

Aceite do GA desktop só com evidência automatizada dos itens abaixo; Asistente M19 continua fora do GA até G-AGENT-OS/G-IA e nenhuma regra de negócio migra para o cliente.

- **US/RN/T sob medida:** US-1+RN-1/T-1/DSK-01 (login com a mesma conta/sessão `/api/auth/*` da web, sem segunda fonte de credencial); US-2+RN-2/RN-11/T-2/T-3/DSK-02 (lista só memberships via `GET /v1/session/memberships`; copropiedad sem membership não aparece; trocar de copropiedad ativa limpa o cache local do tenant anterior antes de mostrar dado do novo); US-3+RN-3/T-4/DSK-03 (notificação de PQRS/visita/aprovação M36 só do tenant ativo e sem conteúdo — ex. «Tiene una PQRS nueva» —, sem texto na tela de bloqueio). RN-4/T-8: Asistente desligado enquanto os gates estiverem abertos. RN-5/RN-10/T-5: build/atualização sem assinatura válida e canal declarado não publica nem instala, com rollback documentado. RN-6/T-6: artefato do cliente sem binário de Computer Use nem captura de tela; Computer Use só no contêiner do servidor. RN-7/T-7: nenhum segredo Wompi/DIAN em disco, só token de sessão. RN-8/DSK-05: vista web embebida só para allowlist `*.gestiaph`. RN-9/T-9: agente sem sessão de desktop (403) e ação `HUMAN_ONLY` nunca executada pelo cliente. UI es-CO, identificadores de API em inglês, fuso `America/Bogota`.
- **Cross-tenant / RLS regra C:** sem tabela de negócio nova; `desktop_devices` (planejada) nasce com dono/escopo, RLS fail-closed e toda policy nova `TO gestiaph_app` (regra C; nunca `TO public`), e toda leitura de negócio continua filtrada por `coproperty_id` na API sob as policies dos módulos donos. Dispositivo, sessão, notificações e cache da copropiedade A não aparecem ao ativar B; revogar dispositivo de um usuário não revoga nem lista o de outro; membership removida some da lista e invalida o cache daquele tenant no próximo uso.
- **Cross-role (§3):** director (DB-A) e `admin_ph`/consejo (DB-B) logam, listam memberships e recebem notificações conforme o papel herdado de M2; aprovação M36 pelo desktop só para quem M36 autoriza e como humano (consejo sem alçada → 403 da API, não do cliente); residente e portería/tablet de campo sem cliente desktop nesta spec (app Campo segue canônico); agente sem login, sem notificação e sem Asistente fora das regras M42.
- **Seed es-CO, 2 copropiedades:** «Conjunto Residencial Los Cedros» (Bogotá) e «Conjunto Residencial Altos del Río» (Medellín) na mesma conta de director e contas separadas de `admin_ph`/consejo por conjunto, com PQRS nova, visita e aprovação M36 pendente em cada um, dispositivo desktop registrado e revogado, e uma copropiedad sem membership para o mesmo usuário; textos es-CO e notificações sem conteúdo para provar troca de tenant sem vazamento de cache.
- **Matriz de partes testada (§3):** director trabalha na carteira autorizada e troca de conjunto pagando assinatura M60, contestando via SAC (D21); `admin_ph`/consejo decide aprovação humana M36 com regra na API; residente segue no app/web e contesta via SAC, sem desktop; portería não é substituída; agente/assistente só após gates e regras M42, com humano decidindo; plataforma entrega cliente sem regra duplicada, sem segredo local e com build assinada.
- **D21 onde relevante:** notificação desktop é transporte/alerta, não canal paralelo de contato — responder PQRS/visita/aprovação pelo desktop gera o mesmo registro SAC/PQRS do módulo dono (D21), sem conversa residente↔condomínio fora do SAC; o push em si não carrega conteúdo nem substitui o registro.

## 11. Debate e decisões - D-5

| Aspecto | Requisito | Fonte | Observação |
| --- | --- | --- | --- |
| Build signed por SO | Windows: Microsoft Authenticode/MSIX; macOS: `codesign --sign` assinado por Apple; Linux: `gpgsign` com chave RSA/ECDSA | RN-5; G-DESKTOP-CLIENT; Apple Developer Program; Microsoft Authenticode; OpenSpec Linux signing | Build sem assinatura válida não publica (RN-5). Apple notarization requerida para macOS App Store/distribuição. Microsoft Authenticode/MSIX para Windows installer. Linux gpgsign para pacotes AppImage/Flatpak assinados. |
| Canal de auto-update | Declarado no manifest como `channel: "stable"|"beta"|"dev"` | RN-10; G-DESKTOP-CLIENT; `docs/architecture/adr/ADR-020.md` | Canal deve ser declarado antes de qualquer atualização automática. Rollback via mudança de canal. |
| Rollback documentado | Rollback documentado como requisito RN-/T-: mudança de canal no manifest (`channel: "stable"|"beta"|"dev"`) e re-deploy. Execução depende da existência de `apps/desktop/`. | RN-10; D-5 | Rollback descrito como requisito RN-/T-, não como comando inventado. A execução real depende da existência de `apps/desktop/`. |
| Manifest assinado | SHA-256 e hash da imagem; contém versão, canal e hash assinado | RN-5; G-DESKTOP-CLIENT | Manifest deve conter versão, SHA-256 e hash da imagem. Assinatura verificada antes de instalar atualização. |
| RN-/T- testáveis | Via `bun run docs:check` com `DOCS_CHECK_STRICT_REFS=1` emitindo 0 avisos | RN-5/T-5; docs:check | O docs:check falha no head por causa do órfão M76 já existente em main (não relacionado a esta mudança). Branch deve ser atualizada após merge da #1060/#1061. |

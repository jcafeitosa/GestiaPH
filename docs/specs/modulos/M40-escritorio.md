# M40 Cliente de escritorio (GestiaPH Escritorio): spec técnica
Status: `spec-only`. Evidência: `apps/desktop/` não existe (`find apps -iname "*desktop*"` vazio). `apps/` contém só `api`, `marketing` e `web`. Não há tela de login desktop. As referências a `DesktopLoginPage` não se confirmam em `apps/web/src/pages/`.

Gates:
- G-DESKTOP-CLIENT: `abierto` (`docs/programa/critico-consolidado.md:52`). Bloqueia GA Windows, macOS e Linux. Exige spike S1–S5, assinatura de build e pentest leve. Cita ADR-012, que está superseded por ADR-014.
- G-DESKTOP-NIGHTLY-SYNC: `abierto` (l.53). Bloqueia manutenção de fork. Exige política de sync e testes de IPC em CI.
- G-AGENT-OS: `abierto` (l.36). Bloqueia IA GA do escritório (GAOS G1–G2 antes de M40 IA).
- G-IA: `en progreso` (l.35) ou `abierto` (l.90). Bloqueia GA IA.

Fontes:
- [cliente de escritorio](../../product/modulo-cliente-escritorio.md) (front-matter: `status: accepted`, `adr: ADR-014`)
- [ADR-014 runtime nativo sem Orca/OpenBot](../../architecture/adr/ADR-014-runtime-nativo-sem-orca-openbot.md) (`status: accepted`)
- [ADR-011 fork OpenBot](../../architecture/adr/ADR-011-desktop-openbot-fork.md) (`status: superseded` por ADR-012)
- [viabilidade nightly OpenBot](../../engineering/desktop-nightly-openbot-viabilidad.md)
- [catálogo de módulos](../../programa/catalogo-modulos.md) (M40: l.77, E5 ext.)

Caminhos de código relativos à raiz do repo.

## Escopo
Entra (v1, GA objetivo): cliente desktop para DB-A e DB-B com login na mesma conta da web, copropiedad ativa, notificações de escritório (PQRS, visitas, aprovações M36), painel "Asistente" (M19) lateral e abertura de vista web embebida.

Não entra: Computer Use e remote desktop; cuenta cloud OpenBot e billing upstream; agentes CLI de terceiros (Codex, Claude Code) para P-ADM; substituir a app GestiaPH Campo na tablet de portaria.

Público: P-ADM e P-COP (desktop). Shell: DB-A (`/director`) e DB-B (`/admin`). Ambos ainda sem rota (ver M14).

Duas vias (produto): A, cliente nativo `apps/desktop/` (ADR-014) ligado ao GAOS; B, OpenBot com plugin oficial GestiaPH (ADR-015). O negócio sempre em `apps/api`.

Numeração: o catálogo não contém M41. Salto de M40 para M42. Registrado, não reutilizado.

Conflito de stack: `catalogo-modulos.md:77` diz "Tauri/Electron". O doc do módulo diz `apps/desktop/` (ADR-014). A gate G-DESKTOP-CLIENT (l.52) diz fork nightly-labs (ADR-012, superseded). Esta spec não escolhe a stack.

## Atores e permissões
- P-ADM e director: login, portafolio, alertas, asistente.
- P-COP (consejo): leitura de alertas e aprovações (planejado).
- RBAC real: herda de M2. Não há role específico de desktop em `apps/api/src/auth/roles.ts`.
- Sessão desktop: não definida. Hoje só existe sessão web por cookie `gestiaph` (`apps/api/src/auth/auth.ts:28`).

## Capacidades
1. DSK-01: login com a mesma conta da web (`/api/auth/*`, `apps/api/src/app.ts:177`).
2. DSK-02: listar copropiedades do usuário via `GET /v1/session/memberships` (`apps/api/src/app.ts:117`).
3. DSK-03: notificações do sistema para PQRS, visitas e aprovações M36 (planejado, sem canal de push no repo).
4. DSK-04: painel Asistente PH (M19) lateral (planejado; ver M42 para as rotas MCP existentes).
5. DSK-05: abrir vista web embebida para módulos não nativos, com allowlist de domínios `*.gestiaph` (v2 no doc).
6. Atualizações assinadas e política de canal documentada (requisito não funcional).
7. Nenhum segredo Wompi ou DIAN armazenado localmente, exceto token de sessão padrão.
8. UI em es-CO; identificadores de API em inglês.

## Modelo de dados
Sem tabela. Reuso de `session` e `user` de Better Auth (`apps/api/src/db/auth-schema.ts:4,16`). Estado de fila de tarefas (v2) depende de M42 e não existe.

## API e contratos
Reuso previsto (existente): `/api/auth/*` (`apps/api/src/app.ts:177`), `GET /v1/session/memberships` (l.117), `POST /v1/session/active-coproperty` (l.120).

Não implementado: rota ou contrato específico de desktop (ex.: registro de dispositivo, canal de notificação).

## Integrações e eventos
- M14 (DB-A/DB-B): shells de dashboard (ver spec M14).
- M19 (assistente) e M42 (GAOS): ver spec M42.
- M2: sessão e roles (ver spec M2).
- Eventos de notificação: nenhum definido em código.

## Estado real no repo (evidência)
- Não existe: `apps/desktop/`, código Tauri ou Electron, fork OpenBot, `DesktopLoginPage` em `apps/web/src/pages/`.
- Existe: docs de viabilidade (`docs/engineering/desktop-nightly-openbot-viabilidad.md`), ADR-014.
- Existe no backend: sessão web e memberships (`apps/api/src/app.ts:117,177`), reutilizáveis.

## Critérios de aceite para desenvolvimento
1. Login desktop usa a mesma sessão de `/api/auth/*` e não cria segunda fonte de credencial (teste de integração).
2. Lista de copropiedades reflete membership; sem membership não aparece (teste com `GET /v1/session/memberships`).
3. Build assinada: instalador sem assinatura válida é recusado no pipeline (G-DESKTOP-CLIENT).
4. Build não contém binários de Computer Use (teste de artefato).
5. Nenhum segredo Wompi ou DIAN é gravado em disco (teste de armazenamento local).

## Riscos e dependências
1. Conflito de stack e ADR (ADR-011 → ADR-012 → ADR-014) em G-DESKTOP-CLIENT: decidir antes do spike.
2. Fork OpenBot e sync (G-DESKTOP-NIGHTLY-SYNC): custo de manutenção.
3. Assinatura de build e auto-update sem política definida no repo.
4. Dependência de M42 para a fila de tarefas (v2) e de M19 para o Asistente.
5. Numeração sem M41: risco de confusão em backlog e gates.

## Fora de escopo nesta fase
Computer Use, remote desktop, cloud OpenBot e billing upstream, agentes CLI de terceiros, app de portaria, web client opcional (v2).

## Backlog
- M40-1 Decidir stack e ADR definitivo (Tauri/Electron ou fork). E5 ext. Depende de G-DESKTOP-CLIENT.
- M40-2 Spike S1–S5 conforme viabilidade. E5 ext. Depende de G-DESKTOP-CLIENT.
- M40-3 Login desktop sobre `/api/auth/*`. E5 ext. Depende de M2 e G-TENANT.
- M40-4 Seleção de copropiedad e memberships. E5 ext. Depende de M2.
- M40-5 Notificações do sistema (PQRS, visitas, M36). E5 ext. Depende de G-DESKTOP-CLIENT.
- M40-6 Assinatura, pentest leve e política de auto-update. E5 ext. Depende de G-DESKTOP-CLIENT.
- M40-7 Política de sync do fork, se houver fork. E5 ext. Depende de G-DESKTOP-NIGHTLY-SYNC.
- M40-8 Painel Asistente (M19) e fila GAOS (v2). E5 ext. Depende de G-AGENT-OS e G-IA.

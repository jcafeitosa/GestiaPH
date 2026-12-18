---
snapshot: auditoria-2026-12
---

> **Snapshot imutável da auditoria de módulos 2026-12** (publicado 2026-12-12, dono C:
> Arquiteto). Fotografia datada: não editar — auditoria nova = pasta nova. Estado vivo
> mora no [índice único de módulos](../README.md) e no §9/frontmatter de cada spec.
> Caminhos `~/workspace/...` citados no texto são as fontes locais da auditoria.

# Auditoria de módulos GestiaPH — grupo M15–M30

- **Data/base:** snapshot local `~/workspace/GestiaPH` (2026-12-11, `main` até migration `0100_payment_intents.sql`); merges posteriores informados pelo orquestrador: 0101 M52, 0102 M69, 0103 M75, 0104 #524, 0105 M11. Próximo slot livre: **0106** (fila: #514 ~0106 → #659 → #634 ~0107; módulos deste grupo entram **depois**, um turno por vez, renumerando no turno).
- **Método:** só leitura, sem executar código. Fontes: `AGENTS.md`, `docs/programa/catalogo-modulos.md`, `docs/programa/matriz-spec-codigo-2026-12-10.md`, `~/workspace/gestiaph-analise-completa.md`, `docs/specs/modulos/M15..M30-*.md` e grep/leitura de `apps/api/src`, `apps/web/src`, `packages/contracts/src`, `apps/api/db/migrations`.
- **Lente:** especialista em **integrações/API** (contratos Zod, OpenAPI, webhooks, LiveKit/VoIP, MQTT, marketplace, email/push). Cada lacuna tem **papel dono** entre os seis do time: `system-designer`, `arquiteto-soluções`, `design-patterns`, `banco-de-dados`, `segurança`, `integrações/API`. Cada módulo tem subseção **Design patterns** (padrões do repo e desvios).
- **Aviso central:** as specs M15–M30 existem (259–462 linhas cada) e são a referência de escopo, mas o §9 "estado real" da maioria é **fotografia antiga** (escrito quando só havia migrations 0000/0001) e hoje **subestima** o código: M15, M16, M17, M21, M24 (parcial) e M27 (contrato+cliente) têm código real na `main` do snapshot. A matriz spec×código de 2026-12-10 só cobre 16 módulos com código e, deste grupo, só detalha M21. Percentuais abaixo são **honestos contra o escopo completo da spec**, não contra um slice demo. Nenhum módulo do grupo está completo; nenhum tem seed demo próprio (seed atual só tem `memberships/residents/spatial/tenants/users` em `apps/api/src/db/seed/modules/`), o que viola a regra do `AGENTS.md` ("todo PR que cria tabela/tela/fluxo atualiza o seed") para M15/M16/M17/M21/M24/M27.

## Padrões do repo (régua da auditoria)

1. **Contrato primeiro:** Zod compartilhado em `packages/contracts/src/*.ts`, consumido por API e web; OpenAPI derivado em `apps/api/src/openapi/catalog.ts`; rotas registradas em `apps/api/src/app.ts` dentro de `runInRequestTx`.
2. **Camadas por módulo:** `rules.ts` puro (sem I/O) → `store.ts`/service (Drizzle) → `handlers.ts` (auth/roles/HTTP). Ex.: `modules/polls/{poll-rules,store,handlers}.ts`, `modules/documents/{rules,service,handlers,storage}.ts`.
3. **Multi-tenancy:** toda tabela de tenant com `coproperty_id`, RLS `ENABLE+FORCE`, policy de isolamento por GUC `app.coproperty_id`, PK/FK compostas `(coproperty_id, id)`. Policies legadas são `TO public`; decisão C (2026-12-12): **policy nova nasce `TO gestiaph_app`**, varredura no #634 (~0107).
4. **Eventos:** event store/outbox transacional, nome de 4 segmentos + `.vN` (M73), relay at-least-once; notificações são do M74 sobre esse catálogo.
5. **Idempotência e fail-closed:** `Idempotency-Key` em POSTs críticos (vendor bids, contact-requests, door unlock); gate fechado ⇒ erro explícito (501/403), nunca sucesso falso.
6. **Roles canônicos** em `apps/api/src/auth/roles.ts:6-24` (18 papéis; sem papel jurídico, compras, seguros, comité ou profissional) e labels es-CO no mesmo arquivo; copy de UI em `apps/web/src/locales/es-CO/*`, código/comentários em inglês.
7. **Seed idempotente** por módulo em `apps/api/src/db/seed/modules/` com IDs estáveis e dados es-CO (regra do AGENTS.md; CI `demo-seed` roda 2×).
8. **Testes colocalizados:** `*.test.ts` ao lado do código (rules, http, rls, cross-tenant); suíte cross-tenant é gate de merge.

## Tabela-resumo

| Módulo | Nome (catálogo) | Spec | Estado | % | Código na main (snapshot) | PR aberto relevante | Prioridade |
|---|---|---|---|---|---|---|---|
| M15 | Citofonía y VoIP | 320 l., `spec-only`/`bloqueado` (defasada) | parcial | 45% | LiveKit token/walkie/gravação/webhook + página intercom | — | P2, mas base M65 pronta |
| M16 | Documentos y contratos | 390 l., `parcial`/`bloqueado` | parcial avançado | 75% | 8 tabelas 0098, 14 rotas, web admin+residente, S3 | #224 superseded (fechar após recorte #466/#467) | P1 (destrava M23/M26) |
| M17 | Encuestas | 298 l., `parcial`/`bloqueado` | parcial (backend) | 55% | 4 tabelas 0053, 8 rotas, eventos | — | P2 |
| M18 | Mudanzas y censos | 259 l., `spec-only` | planejado | 0% main | nenhum | #243 draft saudável (+12.380, 79 testes) | P2 |
| M19 | IA y canales | 431 l., `spec-only` | planejado (stub) | 5% | OpenBot MCP stub | #244 draft (LlmProvider/orçamento) | P2, fronteira M42 |
| M20 | Medios indoor | 317 l., `spec-only` | planejado | 0% | nenhum | — | P2 |
| M21 | Seguridad del conjunto | 410 l., `parcial` | parcial | 35% | incidentes 0013, alertas 0042, regras CCTV | — | P1 slice |
| M22 | Gestión jurídica | 310 l., `spec-only` | planejado | 0% | nenhum | — | P2 |
| M23 | Patrimonio y activos | 338 l., `spec-only` | planejado | 0% main | nenhum (só `document_asset` M16) | #466 draft completo sobre #224 | P2 |
| M24 | Proveedores | 322 l., `spec-only` (defasada) | parcial | 20% | domínio puro + portal M43 adjacente (0092) | #583 draft slice 1 (+15.996) | P2 |
| M25 | Convivencia y sanciones | 275 l., `spec-only` | planejado | 0% main | só roteamento PQRS-DEN→M25 | #232 draft due-process | P2 |
| M26 | Seguros y riesgos | 264 l., `spec-only` | planejado | 0% main | nenhum | #467 draft completo sobre #224 | P2 |
| M27 | Vitrine de profissionais | 462 l., `spec-only` (defasada) | parcial (contrato+cliente) | 25% | contratos Zod + cliente web; **sem backend** | — (rotas "F5" inexistentes) | P2 |
| M28 | Administradoras licenciadas | 349 l., `spec-only` | planejado | 0% | nenhum | — | P2 |
| M29 | Publicidad (Ads) | 381 l., `spec-only` | planejado | 0% | nenhum (banner Wi-Fi adjacente) | — | P2 |
| M30 | Catálogo de parceiros | 268 l., `spec-only` | planejado | 0% | nenhum | — | P2 |

**Números do grupo:** 16 módulos; 0 completos, 6 parciais na main (M15, M16, M17, M21, M24, M27), 10 só planejados na main — dos quais 5 têm PR draft substancial aguardando slot/recorte (M18 #243, M19 #244, M23 #466, M25 #232, M26 #467) e 1 tem slice (M24 #583). Média ponderada simples ≈ **17%** do escopo das specs. Seed demo: **0/16**. Specs vigentes como escopo: 16/16, mas §9 defasado em pelo menos 6 (M15, M16, M17, M21, M24, M27).

---

> **Lente FDE (Forward Deployed Engineer):** cada módulo tem subseção **Campo (FDE)** separada das lacunas técnicas — fluxo real por persona numa copropiedad colombiana (administrador PH, portero/vigilante, residente/copropietario, consejo, contador, proveedor), regulamentação local (Ley 675 PH, Ley 1581 habeas data, Ley 2300 cobranza/contacto, Ley 1480 consumidor, normas DIAN/SST quando aplicável), implantação/onboarding (carga inicial de datos, capacitación), seed demo realista, operação diária e pedidos prováveis da primeira semana. Lacunas de campo têm dono **FDE**.

## M15 — Citofonía y VoIP · parcial · 45%

**Evidência.** Spec `docs/specs/modulos/M15-citofonia-voip.md` (320 l.) diz `spec-only`, mas está defasada: existe integração LiveKit real — `apps/api/src/livekit/` (2.685 l. com testes: `handlers.ts` mint de token com `CALLER_ROLES` portería, `walkie-channels.ts`/`walkie-members.ts`, `recording-consent/policy/retention/storage.ts`, `webhooks.ts`, `cross-tenant.test.ts`), rotas `POST /v1/calls/token`, `GET|POST /v1/calls/walkie/channels[/:id/members]`, `POST /v1/calls/recording/{consent,start}`, `POST /v1/livekit/webhook` (`apps/api/src/app.ts:404-415,635`), contratos `packages/contracts/src/calls.ts:15-69`, OpenAPI `catalog.ts:464-549`, tabelas `walkie_channel` (migration 0038, RLS+FORCE) e `walkie_channel_member` (0099), `recordingConsents` (`schema.ts:334`), tela `apps/web/src/features/intercom/pages/IntercomPage.tsx` (LiveKitRoom, copy es-CO inline, token 10 min) registrada em `registry.ts:10,26` na rota `/intercomunicador/:unitId`. É a base M65 (tiempo real) servindo M15; walkie é comunicação staff, não citofonía residente.
**Lacunas técnicas.** Sem tabela de chamada/`call_session` nem histórico/bitácora de llamadas [banco-de-dados]; sem ringing/push de entrada (existe web-push em `apps/api/src/push/`, mas nenhum disparo de chamada; sem FCM/APNs para app residente) [integrações/API]; sem discador/diretório por unidade na portería (só URL com `unitId`) nem tela do residente recebendo [system-designer]; sem PSTN/SIP/trunk nem fallback telefônico, sem integração com citófono físico/hardware [arquiteto-soluções]; webhook LiveKit sem reconciliação com sessão persistida (eventos de sala não viram registro de chamada) [integrações/API]; sem seed [FDE]; decisões D-1..D-20 e gates (G-MOBILE-STORE) pendentes na spec [system-designer].
**Design patterns.** Segue o repo: contrato Zod + OpenAPI, handler com `requireTenantContext`, grant por role fail-closed (`livekit/handlers.ts:101-102`), RLS nas tabelas walkie. Desvios: copy es-CO inline na página (fora de `locales/es-CO/*`); M15 não tem módulo próprio (`modules/citofonia/`) — vive dentro de `livekit/` (infra M65), o que mistura domínio e transporte; sem eventos de domínio `call.*.v1` no outbox.
**Campo (FDE).** Na copropiedad real, o portero liga para o apartamento dezenas de vezes/dia (visitante, domiciliario, paquete); residente espera tocar no celular mesmo com app fechado — sem push nativo, a chamada "não chega" e o cliente volta ao citófono físico na primeira semana [FDE]. Onboarding exige mapear unidades→residentes→teléfonos e decidir quem atende quando há arrendatario vs propietario [FDE]. Gravação de chamada exige consentimento e aviso (Ley 1581; interceptação é tema sensível na CO) — política existe no código, falta fluxo de aviso ao residente e retenção comunicada [FDE]. Pedido semana 1: "que suene en el celular del residente y quede registro de quién autorizó el ingreso" — liga M15+M3 (bitácora) [FDE]. Seed demo realista: 2 torres, portería llamando a 3 unidades com estados (contestada/perdida) [FDE].
**Expansões.** Videoportero, apertura de puerta desde la llamada (com M12/M3, `POST /v1/access/doors/:id/unlock` já existe sem publish MQTT, `app.ts:259`), llamada a administración, buzón de voz.
**Prioridade/dependências:** P2 no catálogo, mas é o módulo parcial mais "vendável" do grupo; depende de M65 (pronto), push M74, app residente (G-MOBILE-STORE), M3.

## M16 — Documentos y contratos · parcial avançado · 75%

**Evidência.** O módulo mais completo do grupo. Tabelas `document_folder/asset/version/publication/access_log/signature_request/approval_use/download_grant` (`schema.ts:1811-2071`, migration `0098_m16_m53.sql`, RLS em todas), 14 rotas `/v1/documents/*` (`app.ts:532-557`: folders, assets CRUD, versions, submit-review/return-draft/approve/publish/archive, download, access-log, signature-requests, drive-links, download grant), contratos `packages/contracts/src/documents.ts`, OpenAPI `catalog.ts:96`, módulo `apps/api/src/modules/documents/` (4.509 l.: rules/service/handlers/storage S3 + testes db/rules/storage), web admin+residente (`features/documentos/`, 1.705 l., rotas `/documentos`, `/documentos/:id`, `/residente/documentos` com roles staff/residente, `routes.ts:8-22`), URL assinada + access log. O PR #224 (base de #466/#467) está **superseded** pela implementação mergeada via 0098 — fechar após recorte dos filhos.
**Lacunas técnicas.** Firma: `handleSignatureRequest` retorna 501 fail-closed — gate G-LEGAL-ESIGN fechado e fluxo de envelope M36 inexistente (`handlers.ts:414-433`) [integrações/API]; ponte Google Drive M38 é stub (`handleDriveLink` → `googleNotConnected`, `handlers.ts:436-442`) [integrações/API]; "contratos" como entidade (vigência, partes, renovação, alerta de vencimento) não existe — documento genérico não cobre contrato de proveedor/administración [system-designer]; sem OCR/indexação full-text nem busca por conteúdo [arquiteto-soluções]; sem seed [FDE]; policies `TO public` entram na varredura #634 [segurança]; Q-5 (nome do módulo) e gates G-LEGAL-ASM/MSA abertos [system-designer].
**Design patterns.** Exemplar do repo: rules puro + service + storage adapter (S3 atrás de interface, testável), máquina de estados draft→in_review→approved→published→superseded→archived, download por grant de uso único, access log append-only, fail-closed em gate. Desvio: nenhum relevante além de `document_asset` colidir semanticamente com "activo" de M23 (risco de confusão de vocabulário) [design-patterns].
**Campo (FDE).** O administrador chega com pastas no Drive/PC: actas de asamblea, reglamento de propiedad horizontal, manual de convivencia, contratos (vigilancia, aseo, ascensores), pólizas, RUT/cámara de comercio. Sem importação em lote com metadados (tipo, vigencia, torre), o onboarding vira upload manual um a um e o módulo nasce vazio [FDE]. Residente quer: reglamento, manual, actas y estados financieros — com aviso quando publica nova versão (push/email M6/M74) [FDE]. Consejo pede trilha de quem baixou o acta e retenção mínima (Ley 675: actas e libros são de conservação obrigatória) [FDE]. Pedido semana 1: "subir el reglamento y que los residentes lo vean" + alerta de vencimento de contratos [FDE]. Seed: reglamento, manual, acta asamblea 2026, contrato vigilancia com vencimento próximo [FDE].
**Expansões.** Plantillas com variáveis, firma M36, OCR M48, centro documental na intranet M69 (já mergeada 0102 — conectar).
**Prioridade/dependências:** P1 prático; destrava recorte de #466 (M23) e #467 (M26); depende de M36 (firma), M38 (Drive), M74 (avisos).

## M17 — Encuestas · parcial (backend) · 55%

**Evidência.** Backend completo: tabelas `poll/poll_option/poll_vote/poll_ballot` (`schema.ts:1608-1709`, migration `0053_m17_polls.sql`, RLS+FORCE nas 4), 8 rotas `/v1/polls*` incl. publish/close/votes/results/export (`app.ts:431-438`), contratos `packages/contracts/src/polls.ts`, OpenAPI com roles importados de `poll-rules.ts` (`catalog.ts:9,85`), eventos `poll.poll.published.v1`/`poll.poll.closed.v1` no event store, testes rules/http/rls (`modules/polls/`, 1.785 l.). Spec confirma o desenho e o limite: não substitui asamblea M10, sem efeito legal.
**Lacunas técnicas.** **Sem nenhuma tela web** (grep `poll|encuesta` em `apps/web/src` sem feature) — módulo invisível para admin e residente [system-designer]; sem aviso por M6 nem recordatorio 24 h (gates G-COMMS-PLATFORM, Ley 2300 para horário de push) [integrações/API]; sem seed [FDE]; anonimato vs voto identificado e quórum mínimo de participação dependem de decisão D-* [system-designer]; export sem formato definido para acta/anexo [integrações/API].
**Design patterns.** Segue o repo à risca (rules/store/handlers, roles como constantes exportadas e reusadas no OpenAPI, eventos 4 segmentos). Desvio: é o único módulo parcial sem camada web — quebra o padrão full-stack do programa e o DoD de eventos analíticos (M75) ainda não tem consumidor de resultados [design-patterns].
**Campo (FDE).** Encuesta real na PH: horario de piscina, mascotas en zonas comunes, color de fachada, aprobación de cuota extraordinaria exploratoria. Administrador precisa criar em 2 minutos, residente vota do celular, resultado com % de participação por torre — e disclaimer es-CO "encuesta no vinculante, no reemplaza la asamblea" visível (G-LEGAL-ASM) [FDE]. Sem tela, o cliente segue usando Google Forms/WhatsApp e os dados ficam fora [FDE]. Pedido semana 1: encuesta de satisfacción post-mudanza de administradora [FDE]. Seed: 1 encuesta abierta (zonas comunes) + 1 cerrada com resultados [FDE].
**Expansões.** Encuestas segmentadas por torre/coeficiente, NPS pós-serviço (M5/M33), plantillas.
**Prioridade/dependências:** P2; tela web é o desbloqueio barato (backend pronto); depende de M6/M74 para aviso, M10 para fronteira legal.

## M18 — Mudanzas y censos · planejado na main · 0% (PR #243)

**Evidência.** Nenhuma tabela/rota/contrato/tela na main (grep `mudanza|moving|census|mascota|pet|vehicle` só falsos positivos). Spec 259 l. `spec-only`, gate G-LEGAL-OPS. PR **#243** draft saudável: +12.380/−1.021, 79 testes novos, HMAC/hash bem tratados, migration 0070 defasada aguardando slot (análise completa) — ou seja, o núcleo existe fora da main.
**Lacunas técnicas.** Tudo na main: tabelas `move_request/pet/vehicle/occupancy` [banco-de-dados], rotas+contratos [integrações/API], telas admin/residente/portería [system-designer], integração com parqueadero (módulo pendente D-2) e com M3 (ingreso de camión) [arquiteto-soluções], seed [FDE]. Risco: #243 envelhecer contra a main (conflito já registrado) [design-patterns].
**Design patterns.** No PR, pelo relato: HMAC/hash para autorizações — alinhar com padrão de grant de uso único de M16 e token de invitación M43 em vez de inventar terceiro mecanismo [design-patterns]. Na main, desvio é ausência total.
**Campo (FDE).** Mudanza é evento semanal: residente agenda, administración autoriza, portería controla camión y ascensor, se cobra depósito/uso de ascensor según reglamento, paz y salvo del inmueble. Censo: mascotas (raza, vacunas — Ley 1774 y normas distritales), vehículos y parqueadero asignado, arrendatarios vs propietarios (actualización de datos Ley 1581). Sem isso, a administração mantém Excel e a portería não sabe quem pode entrar com camión el sábado [FDE]. Onboarding: carga inicial de vehículos/mascotas desde la planilla del conjunto [FDE]. Pedido semana 1: "que el residente registre su mascota y su carro desde la app" [FDE]. Seed: 2 mudanzas programadas, censo de 10 mascotas/vehículos [FDE].
**Expansões.** Reserva de ascensor de carga (M7), cobro de depósito (M8/M9), censo de arrendatarios para asamblea M10.
**Prioridade/dependências:** P2 (E1 ext.); depende de M1 (unidades/personas), M3, M7; #243 é candidato a entrar na fila após #514/#659/#634.

## M19 — IA y canales · planejado (stub) · 5% (PR #244)

**Evidência.** Na main só o stub OpenBot: `apps/api/src/integrations/openbot/tools.ts` (fixture `delinquent_units: 0`, `draft_pqrs_reply` → `not_implemented`), rotas MCP `/v1/integrations/openbot/*`, `packages/openbot-plugin`. Nenhuma tabela inbox/consentimento, nenhum canal WhatsApp/email/Telegram, nenhum contrato. Spec 431 l., gates G-IA/G-LEGAL-WHATSAPP abertos. PR **#244** draft: LlmProvider + orçamento por tenant, fail-closed, sem chamada real, migration 0071 defasada; sobrepõe M42 (#348) — fronteira AiRun por alinhar.
**Lacunas técnicas.** Inbox multicanal e `channel_consent` [banco-de-dados]; adaptadores WhatsApp (oficial vs Baileys — decisão legal), email, Telegram com webhooks assinados e idempotência [integrações/API]; RAG sobre documentos M16 com citações e grounding (nunca fixture como dado real) [arquiteto-soluções]; orçamento/rate-limit por tenant e trilha de auditoria de respostas [segurança]; handoff humano para M33/M5 [system-designer]; seed [FDE].
**Design patterns.** Stub rotulado como fixture é o padrão correto (não fingir dado). Desvio grave a evitar: tool retornando número inventado (`delinquent_units: 0`) sem marca de fixture no payload — em produção isso é dado falso para agente [design-patterns]. Provider atrás de interface (#244) segue o padrão de adapter do repo.
**Campo (FDE).** O residente colombiano resolve tudo por WhatsApp: "¿cuánto debo?", "reservar el salón", "se dañó el ascensor". A administradora recebe 200 chats/dia no número pessoal da administradora. Sem consentimento por canal e horário (Ley 2300 para mensagens comerciais/cobrança; Ley 1581 para dados), o bot vira risco jurídico [FDE]. Implantação realista: começar por FAQ com fontes (reglamento/manual M16) + radicación PQRS M5, humano no loop, espanhol CO coloquial ("parqueadero", "administración", "cuota") [FDE]. Pedido semana 1: bot que responda saldo y horarios sin inventar [FDE]. Seed: conversas demo com consentimento registrado [FDE].
**Expansões.** Portero IA (com M15), clasificación PQRS, resumen de asamblea (M57), voz.
**Prioridade/dependências:** P2 mas estratégico; depende de M42 (Agent OS), M16 (fontes), M6/M74, decisão WhatsApp oficial.

## M20 — Medios indoor · planejado · 0%

**Evidência.** Zero código: grep `indoor|signage|playlist|screen|cartel` sem resultado em api/web/contracts/migrations. Spec 317 l. `spec-only`, gates G-MEDIA/G-ADS/G-HW-OEM. Adjacências reais: avisos M6 (`announcement`, migration 0094), MQTT/edge (M12, `edge_announce` 0087), banner do portal Wi-Fi (`modules/wifi/portal-banner.ts`).
**Lacunas técnicas.** Inventário de pantallas, playlists, CMS e player kiosk [system-designer]; manifest + heartbeat MQTT do player e modo offline [integrações/API]; whitelist de fontes e moderação de peças [segurança]; vínculo aviso M6→pantalla (UX-D9) [integrações/API]; tabelas com RLS [banco-de-dados]; seed [FDE].
**Design patterns.** Nada a desviar; reusar padrão edge (enrollment/pairing de `apps/api/src/edge/`) para parear player em vez de login humano no kiosk [design-patterns].
**Campo (FDE).** Lobby com TV desligada ou com USB desatualizado é o estado real; administración quer publicar aviso ("corte de agua mañana") e que apareça na tela sem ir ao lobby. Hardware: TV Android barata, internet instável — player precisa cache offline e ligar sozinho [FDE]. Conteúdo: avisos, normativa, cumpleaños, publicidad local (liga M29) com aprovação do consejo [FDE]. Pedido semana 1: 1 pantalla demo no lobby [FDE]. Seed: 2 pantallas, playlist com 3 peças es-CO [FDE].
**Expansões.** Widgets agregados M7/M8, emergência M21 na tela, ads M29.
**Prioridade/dependências:** P2; depende de M6, M12/MQTT, hardware OEM.

## M21 — Seguridad del conjunto · parcial · 35%

**Evidência.** Incidentes persistidos: `security_incident` (`schema.ts:1082-1106`, PK composta, CHECKs de kind/severity/status, RLS; migration 0013 + FORCE em 0020), rotas `GET|POST /v1/security/incidents` (`app.ts:486-489`), contratos `packages/contracts/src/security.ts`, alertas `security_alert` (migration 0042, RLS+FORCE; `POST /v1/security/alerts`, `app.ts:415`; `apps/api/src/security/alert-{rules,handlers}.ts` + testes http/rls), regras de câmera `apps/api/src/cctv/camera-rules.ts` (131 l. com teste), tabela `cameras` (`schema.ts:460`), papel `supervisor_seguridad` (`roles.ts:21`), isolamento coberto por `operations/tenant-isolation.test.ts`. Matriz 2026-12-10 confirma o que falta.
**Lacunas técnicas.** Sem pânico (`panic_events`), rondas/checkpoints, CCTV references/view-logs, planes de emergencia, escalamento, minuta, export, KPIs, `PATCH /v1/security/incidents/:id` nem evento `security.device.door_forced` [system-designer]; incidente é registro raso (7 colunas, sem responsável, evidência, localização, vínculo M22/M26) [banco-de-dados]; sem tela web própria (só lista na portería) [system-designer]; sem seed próprio (fixture antiga `seedOperationsFixtures` não é o seed modular atual) [FDE]; integração MQTT/edge para sensores de porta existe como base M12 mas sem evento de segurança consumido [integrações/API].
**Design patterns.** Segue RLS/PK composta/CHECKs no banco e rules puros de alerta. Desvios: M21 espalhado em três lugares (`modules/operations`, `security/`, `cctv/`) sem módulo dono — fronteira difusa [design-patterns]; status em espanhol no CHECK (`radicado/en_investigacion`) vs inglês em outras tabelas — inconsistência de vocabulário [design-patterns].
**Campo (FDE).** Vigilancia na CO é terceirizada (empresa de vigilancia privada, Superintendencia de Vigilancia): o portero/vigilante registra novedad no livro físico de minuta; supervisor revisa rondas com reloj de marcación. O sistema precisa aceitar registro rápido no turno da noite, foto como evidência, entrega de turno e leitura pelo consejo sem expor dados de residentes (Ley 1581; CCTV com aviso e retenção limitada) [FDE]. Botão de pânico só vale se alguém responde: protocolo de escalamento para administración/policía (123) é processo, não botão [FDE]. Pedido semana 1: minuta digital + rondas com QR nos pontos [FDE]. Seed: incidentes de ejemplo (ruido, puerta forzada) e 1 ronda [FDE].
**Expansões.** Frigate/MediaMTX M71, analítica de video, integração com empresa de vigilancia.
**Prioridade/dependências:** P1 slice no catálogo; depende de M3, M12/edge, M71, M74 (alerta push).

## M22 — Gestión jurídica · planejado · 0%

**Evidência.** Nada implementado: sem tabela/rota/contrato/tela (grep `juridic|legal_case|expediente` só falsos positivos); único vizinho é `area: "LEGAL"` em obligations M44 e `radicado` de M21. Spec 310 l. `spec-only`, gates G-LEGAL-OPS/COBRANZA/MSA sem dictamen; produto `accepted` (centro jurídico, modos A/B/C, cobranza L1/L2). Sem papel jurídico em `roles.ts`.
**Lacunas técnicas.** Expedientes, prazos processuais com calendário CO, contratos e centro jurídico [system-designer]; papel `abogado` convidado com acesso escopado por expediente (não por copropiedad inteira) [segurança]; integração cobranza M8→jurídico com Ley 2300 (janelas/frequência de contacto — proposta M54) [integrações/API]; documentos do expediente sobre M16 com sigilo reforçado [arquiteto-soluções]; seed [FDE].
**Design patterns.** Nada implementado; reusar máquina de estados + access log de M16 e approvals M36; prazo legal nunca hard-coded — `jurisdiction_rule`/country_pack CO como nas outras specs [design-patterns].
**Campo (FDE).** O jurídico real da PH: cartera morosa que vira proceso ejecutivo, tutela de residente, demanda contra constructora por vicios, conceptos del consejo. Administrador quer saber "¿en qué va el proceso del apartamento 502?" sem ligar para o abogado; abogado externo quer subir actuaciones sem ver o resto do conjunto [FDE]. Cobranza pré-jurídica mal feita viola Ley 2300 e gera queja na SIC [FDE]. Onboarding: cargar procesos activos desde la hoja del abogado [FDE]. Pedido semana 1: lista de morosos en jurídico com estado [FDE]. Seed: 2 expedientes (cobranza, tutela) anonimizados [FDE].
**Expansões.** Plantillas de demanda, cálculo de intereses de mora (Ley 675), integração Rama Judicial (consulta de procesos).
**Prioridade/dependências:** P2; depende de M8, M16, M25, M54, dictamen legal.

## M23 — Patrimonio y activos · planejado na main · 0% (PR #466)

**Evidência.** Na main, nenhum ativo de bem comum (hits de `asset` são `document_asset` M16). Spec 338 l. `spec-only` (produto ainda com `module_id: M15` desalineado, D-1). PR **#466** draft: módulo completo (+16.329) sobre o #224, migration provisória 0116, CI 14/15 (MQTT alheio) — precisa recorte sobre a main atual (M16 já mergeado via 0098) antes de fechar o #224.
**Lacunas técnicas.** Recorte/rebase do #466 e renumeração de migration no slot [banco-de-dados]; vínculo ativo↔M11 (órdenes preventivas), M24 (proveedor mantenedor), M26 (póliza), M44 (obligaciones) [arquiteto-soluções]; depreciação/vida útil e valor referencial para contabilidade M13 [system-designer]; seed [FDE].
**Design patterns.** PR segue FK composta e sem DELETE (padrão do #583/M24); risco é duplicar vocabulário `asset` com M16 — nomear `common_asset` [design-patterns].
**Campo (FDE).** Inventário real: ascensores, planta eléctrica, bombas, piscina, gimnasio, salón social, CCTV. Na troca de administradora (M31), o inventário é a ata de entrega — sem ele, some equipamento. Consejo quer saber vida útil e quando trocar a bomba antes que quebre [FDE]. Onboarding: recorrido físico com fotos e códigos QR nas etiquetas [FDE]. Pedido semana 1: "lista de equipos con su mantenimiento al día" [FDE]. Seed: ascensor, planta, bomba com garantías [FDE].
**Expansões.** QR por activo, sensores de uso (M12), plan de reposición con fondo (M45).
**Prioridade/dependências:** P2; depende de M16 (recorte), M11, M24, M26.

## M24 — Proveedores · parcial · 20% (PR #583)

**Evidência.** Na main: domínio puro `apps/api/src/modules/proveedores/domain/vendors.ts` (1.327 l. com teste; dinheiro bigint, thresholds/tax-id como input do country_pack, marcadores de decisão CEO) **sem I/O nem rotas** — nenhum import fora do teste. Adjacente real é o portal do proveedor M43: tabelas `vendor_accounts/invitations/bids`, `bid_openings/approvals/index`, `vendor_bid_integrity_alerts`, `vendor_bid_seal_keys` (`schema.ts:1244-1518`, migration 0092, RLS incl. policy restritiva "hidden until opened" e lookup por token hash), rotas públicas e de abertura (`app.ts:617-624`), web `features/proveedor/` (1.548 l.). Isso é licitación, não cadastro/gestão de proveedores. PR **#583** draft slice 1 (+15.996, FK composta, sem DELETE, migration 0097 defasada).
**Lacunas técnicas.** Cadastro `vendors` por copropiedad, órdenes de compra, facturas/CxP, avaliação, contratos com vigência [system-designer]; contratos Zod `vendors.ts` inexistentes [integrações/API]; leitura de póliza M26/obligaciones M44 para alerta [integrações/API]; papel `purchasing` inexistente [segurança]; seed [FDE]; fronteira M24×M43×M32-B por documentar [arquiteto-soluções].
**Design patterns.** Domínio puro exemplar (sem vocabulário de provedor, regras como dado). Desvio: domínio órfão sem store/handlers — padrão do repo é entregar vertical completa; M43, ao contrário, é vertical completa mas de outro módulo [design-patterns].
**Campo (FDE).** Proveedores típicos: vigilancia, aseo, ascensores, piscina, jardinería, contador, abogado. Administrador controla: RUT, cámara de comercio, póliza de cumplimiento, aportes a seguridad social (planilla PILA) antes de pagar — sem isso, risco laboral solidário. Consejo aprova compras acima de umbral com acta [FDE]. Onboarding: cargar proveedores actuales con contratos y vencimientos [FDE]. Pedido semana 1: alerta "se vence el contrato de vigilancia en 30 días" [FDE]. Seed: 4 proveedores com documentos por vencer [FDE].
**Expansões.** OCR de facturas M48, portal proveedor completo M43, vitrine M27 a partir daqui, evaluación post-servicio.
**Prioridade/dependências:** P2 (E4 ext.); depende de M13/M35 (CxP), M26, M36 (aprovação), M44.

## M25 — Convivencia y sanciones · planejado na main · 0% (PR #232)

**Evidência.** Na main só o roteamento `PQRS-DEN` → `M25` (`modules/operations/routing.ts`, `contracts/operations.ts:21`); copy es-CO menciona convivencia, sem feature. Spec 275 l. `spec-only`, gates G-LEGAL-OPS/PQRS. PR **#232** draft due-process (+9.965) empilhado na família #231/#233.
**Lacunas técnicas.** Manual versionado (sobre M16), expediente/comparendo com descargos, sanción/multas via acta, comité de convivencia [system-designer]; papel de comité inexistente [segurança]; multa→cartera M8 só com acta (Ley 675 exige debido proceso) [arquiteto-soluções]; notificação formal ao residente com prova de entrega [integrações/API]; seed [FDE].
**Design patterns.** Roteamento PQRS→M25 já segue o padrão de eventos/roteamento; o fluxo sancionatório deve reusar máquina de estados com trilha imutável (padrão M16/M36), nunca edição de decisão [design-patterns].
**Campo (FDE).** Conflitos reais: ruido de fiesta, mascota sin correa, parqueo en zona común, basuras. O manual de convivencia é o documento mais citado e menos lido; sanción sem debido proceso (notificación, descargos, decisión del consejo/comité) é anulável e gera tutela [FDE]. Administrador quer plantilla de comparendo e registro de reincidencia sem expor o denunciante [FDE]. Pedido semana 1: publicar manual y registrar comparendo de ruido [FDE]. Seed: manual v1 + 2 casos (uno en descargos) [FDE].
**Expansões.** Mediación, evidencia de ruido M66, escalada a M22.
**Prioridade/dependências:** P2; depende de M5, M16, M8, M10 (acta), dictamen legal.

## M26 — Seguros y riesgos · planejado na main · 0% (PR #467)

**Evidência.** Na main nada (só obligation fixture `area: SEGURO` M44). Spec 264 l. `spec-only`; D-2 comissão de corretagem pendente. PR **#467** draft completo (+18.607) sobre o #224, migration provisória 0117, CI 14/15 — mesmo recorte do #466.
**Lacunas técnicas.** Recorte/rebase + slot [banco-de-dados]; pólizas/siniestros/renovações e vínculo M23/M24/M21 [system-designer]; alertas de vencimento via M44/M74 [integrações/API]; comissão de corretagem bloqueada até D-2 [system-designer]; seed [FDE].
**Design patterns.** Idem M23: FK composta, sem DELETE; documento da póliza deve ser `document_asset` M16, não upload próprio [design-patterns].
**Campo (FDE).** Toda PH tem póliza de áreas comunes (todo riesgo) obrigatória na prática para crédito hipotecário dos residentes; vencimento esquecido = conjunto descoberto e administrador responsável. Siniestro típico: daño por agua entre apartamentos, robo en parqueadero [FDE]. Consejo quer comparativo de cotizaciones na renovação (liga M32/M43) [FDE]. Onboarding: cargar póliza vigente con aseguradora, vigencia y valor asegurado [FDE]. Pedido semana 1: alerta de renovación a 60/30 días [FDE]. Seed: póliza todo riesgo + 1 siniestro en trámite [FDE].
**Expansões.** Cotización con aseguradoras, matriz de riesgos, seguros de residentes (M30).
**Prioridade/dependências:** P2; depende de M16 (recorte), M23, M24, M44.

## M27 — Vitrine de profissionais · parcial (contrato+cliente) · 25%

**Evidência.** Contratos reais `packages/contracts/src/vitrine.ts:6-58` (professional/page, review, contact-request com canais/origens) + teste; cliente web `apps/web/src/features/intranet/marketplace-api.ts` chamando `GET /v1/coproperties/:id/vitrine/professionals[/:profileId/reviews]` e `POST .../contact-requests` com `Idempotency-Key`, telas `IntranetProveedoresPage/IntranetProveedorFichaPage` (M69). **Backend inexistente:** nenhuma rota vitrine em `app.ts`/OpenAPI, nenhuma tabela — o cliente trata 404/501 como "no disponible" (`marketplace-api.ts:25-27`). Spec 462 l. (a maior do grupo), G-MARKETPLACE aberto, reseñas/contacto decididos 2026-12-10.
**Lacunas técnicas.** Tabelas de perfil opt-in, consentimento habeas data, reseñas com serviço documentado (RN-9), denúncia/moderação [banco-de-dados]; rotas F5 + OpenAPI [integrações/API]; origem dos profissionais: M24 vendors + técnicos M11, que ainda não têm cadastro completo [arquiteto-soluções]; anti-spam/rate-limit de contact-requests e revelação de contacto [segurança]; seed [FDE].
**Design patterns.** Contrato-primeiro levado ao extremo: cliente e contrato prontos, servidor ausente — desvio do padrão vertical; o fallback 404 elegante mascara módulo não entregue em demo [design-patterns]. Idempotência e parse Zod no cliente seguem o repo.
**Campo (FDE).** Residente pede indicação no grupo de WhatsApp: plomero, electricista, cerrajero, niñera, paseador de perros. Vitrine só funciona com oferta local real e confiança (reseñas de vizinhos do mesmo conjunto), opt-in do prestador e cuidado com Ley 1581 (telefone pessoal) e Ley 1480 (publicidad engañosa) [FDE]. Onboarding: convidar proveedores atuais do conjunto (M24) e técnicos conhecidos [FDE]. Pedido semana 1: "los proveedores de confianza del conjunto en la app" [FDE]. Seed: 6 profissionais com reseñas [FDE].
**Expansões.** Agendamento/pagamento (M9), destaque pago (M29), selo verificado.
**Prioridade/dependências:** P2; depende de M24, M11, M69 (pronto), G-MARKETPLACE.

## M28 — Administradoras licenciadas · planejado · 0%

**Evidência.** Zero código (grep `licensed_admin|admin_directory` vazio; `management_companies` é tenant, não diretório). Spec 349 l. `spec-only`, gates G-MARKETPLACE/MSA/MKT/ADS.
**Lacunas técnicas.** Diretório B2B opt-in, verificação documental de administradora, estado LICENSED, busca por cidade/especialidade [system-designer]; dados cross-tenant por desenho — exceção controlada ao isolamento, com RLS de leitura pública escopada [segurança]; lead/contacto com consentimento [integrações/API]; seed [FDE].
**Design patterns.** Único módulo do grupo inerentemente cross-tenant: exige padrão novo de "catálogo público opt-in" reusável por M27/M30, sem furar RLS de tenant [design-patterns].
**Campo (FDE).** Consejo insatisfeito procura administradora nova por indicação; administradora quer captar conjuntos. Confiança exige verificar RUT, cámara de comercio, referencias de conjuntos actuales e não vender ranking disfarçado (Ley 1480) [FDE]. Onboarding: administradora completa perfil e documentos; validação manual inicial [FDE]. Pedido semana 1 (lado administradora): "que los conjuntos nos encuentren" [FDE]. Seed: 5 administradoras fictícias verificadas [FDE].
**Expansões.** RFP de administración (M32-B), traspaso M31 a partir do diretório.
**Prioridade/dependências:** P2; depende de M27/M30 (padrão marketplace), M31, jurídico MSA.

## M29 — Publicidad (Ads) · planejado · 0%

**Evidência.** Zero código de campanhas; adjacente: banner do portal Wi-Fi (`modules/wifi/portal-banner.ts` + testes) e M20 (superfície física) também inexistente. Spec 381 l. `spec-only`, G-ADS/G-LEGAL-MKT abertos.
**Lacunas técnicas.** Campanhas, inventário por superfície (app, intranet M69, pantalla M20, portal Wi-Fi), aprovação do consejo, métricas e faturamento [system-designer]; consentimento e segmentação sem perfilamento de residente (Ley 1581) [segurança]; ad serving sem redes programáticas (vedado pelo cluster) [arquiteto-soluções]; seed [FDE].
**Design patterns.** Reusar whitelist/moderação de M20 e padrão de campanha com estados; métricas como eventos M73→M75, não contadores mutáveis [design-patterns].
**Campo (FDE).** Comércio do bairro quer anunciar para o conjunto (restaurante, gimnasio, veterinaria); consejo quer receita sem transformar a app em spam nem endossar anunciante. Regra de ouro de campo: aprovação prévia, frequência baixa, saída fácil [FDE]. Onboarding: pacote local simples com preço fechado, sem leilão [FDE]. Pedido semana 1: nenhum — é receita posterior, não dor inicial [FDE]. Seed: 1 campanha demo aprovada [FDE].
**Expansões.** Cupones M30, patrocínio de zonas comunes, relatórios para anunciante.
**Prioridade/dependências:** P2 tardio; depende de M20/M69, M27/M30, G-ADS.

## M30 — Catálogo de parceiros · planejado · 0%

**Evidência.** Zero código (grep `parceiro|partner_catalog|coupon` vazio). Spec 268 l. `spec-only`; D-1 identidade, D-2 comissão, D-7 pré-requisito M24 pendentes. Absorveu "ofertas y cupones" do catálogo COO.
**Lacunas técnicas.** Ficha de parceiro, ofertas/cupones com vigência e resgate, comissão e conciliação [system-designer]; anti-fraude de cupom (código único, expiração) [segurança]; vínculo com M29 (publicidade) e M27 (profissionais) sem duplicar catálogo [arquiteto-soluções]; seed [FDE].
**Design patterns.** Terceiro catálogo marketplace do grupo (M27/M28/M30): um único padrão de listing opt-in + moderação + eventos, três superfícies [design-patterns].
**Campo (FDE).** Benefícios que residente entende: desconto na veterinaria, gimnasio, seguros, internet. Parceiro local quer resgate mensurável; conjunto quer benefício sem custo operacional. Cupom que não funciona na loja destrói confiança na primeira semana [FDE]. Onboarding: 5 parceiros do bairro com oferta simples [FDE]. Seed: 5 ofertas vigentes [FDE].
**Expansões.** Cashback, benefícios por administradora (portfolio), integração M49/M51.
**Prioridade/dependências:** P2 tardio; depende de M24, M27/M29, decisão de comissão.

---

## Plano executável para os incompletos (todos os 16)

Regras comuns de aceite para cada item: contrato Zod em `packages/contracts` + OpenAPI em `catalog.ts`; tabela com `coproperty_id`, RLS `ENABLE+FORCE`, policy nova **`TO gestiaph_app`** (decisão C), PK/FK compostas; eventos `modulo.entidade.acao.v1` no outbox; roles em `roles.ts` + labels es-CO; telas com copy em `locales/es-CO/*`; **seed demo idempotente** do módulo (IDs estáveis, es-CO, rodar 2× sem mudar); testes rules+http+rls/cross-tenant; spec §9 atualizada no mesmo PR; CI verde. Fila de migrations: **0106 #514 → #659 → ~0107 #634**; os slots abaixo (0108+) são **ordem proposta**, renumerar no turno, um por vez, snapshot/journal regenerados pelo dono do turno.

| Ordem | Módulo/PR | Escopo do turno | Dados (slot proposto) | Contratos/telas | Seed/testes/aceite | Dono |
|---|---|---|---|---|---|---|
| 0 | Higiene specs M15–M30 | Atualizar §9/status defasados (M15, M16, M17, M21, M24, M27) e `module_id` M23 | sem migration | — | grep confere cada afirmação | design-patterns |
| 1 | M17 tela web | Admin cria/publica/fecha, residente vota/vê resultado, disclaimer não-vinculante | sem migration (0053 pronta) | consome `/v1/polls*`; aviso M6 quando M74 existir | seed encuesta aberta+cerrada; e2e votar 1× | system-designer |
| 2 | M16 fechar | Entidade contrato (vigência/partes/alerta), importação em lote, aviso de publicação; firma só após M36/gate | 0108 `contract` + alerta | `contracts.ts`; telas contratos | seed reglamento/acta/contrato; teste alerta 30d | integrações/API |
| 3 | M23 recorte #466 | Rebase sobre main (M16 0098), fechar #224 depois | 0109 (era 0116) | rotas/contratos do PR revisados | seed activos; cross-tenant | banco-de-dados |
| 4 | M26 recorte #467 | Idem; sem comissão até D-2 | 0110 (era 0117) | idem | seed póliza+siniestro | banco-de-dados |
| 5 | M18 #243 | Resolver conflito, renumerar, ligar M3/M7 | 0111 (era 0070) | contratos mudanzas/censos; telas 3 personas | seed mudanzas/censo; 79 testes verdes | integrações/API |
| 6 | M24 #583 + domínio | Vertical vendors/OC/CxP ligando domínio puro e M43 | 0112 (era 0097) | `vendors.ts`; telas admin | seed proveedores; teste umbral/aprobación | arquiteto-soluções |
| 7 | M25 #232 | Due-process completo, manual sobre M16, multa→M8 com acta | 0113 | contratos convivencia; papel comité | seed manual+casos; teste descargos | segurança |
| 8 | M21 completar | Pânico, rondas QR, CCTV view-log, PATCH incidente, KPIs/export, tela supervisor | 0114 | `security.ts` estendido; eventos door_forced | seed incidentes/ronda; teste escalamento | system-designer |
| 9 | M15 completar | `call_session`+bitácora, discador portería, tela residente, push de chamada (M74/FCM), webhook→sessão | 0115 | `calls.ts` estendido; evento `call.session.ended.v1` | seed llamadas; teste cross-tenant token | integrações/API |
| 10 | M27 backend | Perfis opt-in M24/M11, reseñas RN-9, contact-requests, moderação — rotas F5 já contratadas | 0116 | OpenAPI vitrine; telas M69 já existem | seed profesionales; teste consentimento | integrações/API |
| 11 | M19 #244 + inbox | Fronteira M42/AiRun, consentimento, canal WhatsApp oficial, RAG M16 com citações, handoff M33 | 0117 (era 0071) | `ai-channels.ts`; webhooks assinados | seed conversas; teste fail-closed orçamento | arquiteto-soluções |
| 12 | M22 jurídico | Expedientes, papel abogado escopado, prazos CO, cobranza Ley 2300 (M54) | 0118 | `legal.ts`; centro jurídico | seed expedientes; teste acesso escopado | segurança |
| 13 | M20 indoor | Pantallas/playlist/player kiosk, manifest+heartbeat MQTT, aviso M6→tela | 0119 | `indoor-media.ts`; CMS admin | seed pantallas; teste offline | integrações/API |
| 14 | M28 diretório | Catálogo público opt-in (padrão novo), verificação documental | 0120 | `directory.ts`; busca pública | seed administradoras; teste RLS público | segurança |
| 15 | M30 parceiros | Ofertas/cupones resgatáveis sobre padrão M27/M28 | 0121 | `partners.ts`; tela residente | seed ofertas; teste resgate único | system-designer |
| 16 | M29 ads | Campanhas aprovadas, inventário M69/M20/Wi-Fi, métricas por evento | 0122 | `ads.ts`; tela anunciante/admin | seed campanha; teste aprovação | system-designer |

**Decisões pendentes que bloqueiam (voltar ao Julio/asesor com recomendação):** M15 partner vs build VoIP/PSTN e app residente; M16 Q-5 nome + gates esign/ASM/MSA; M17 anonimato da encuesta; M18 módulo de parqueadero (D-2); M19 WhatsApp oficial vs não-oficial e fronteira M42; M20 hardware OEM; M22/M25 dictamen legal CO; M24 umbrales de aprovação; M26 D-2 comissão; M27/M28/M30 G-MARKETPLACE e comissões; M29 G-ADS. Nenhuma bloqueia os turnos 0–1.

## Handoffs (achados fora do papel integrações/API, com evidência)

- **→ banco-de-dados:** policies `TO public` nas tabelas do grupo (0013, 0038, 0042, 0053, 0092, 0098, 0099) entram na varredura #634; recortes #466/#467 e renumerações #243/#244/#583/#232 conforme tabela acima.
- **→ segurança:** papel abogado escopado (M22), comité (M25), purchasing (M24) inexistentes em `roles.ts:6-24`; catálogo cross-tenant M28 precisa desenho de RLS pública; revelação de contacto M27.
- **→ design-patterns:** §9 das specs defasado (6 módulos); vocabulário `asset` M16×M23 e status es/en em `security_incident` (`schema.ts:1100-1103`); copy inline em `IntercomPage.tsx`; stub OpenBot retornando dado sem marca de fixture (`integrations/openbot/tools.ts:35`).
- **→ system-designer:** fronteiras M15×M65, M24×M43×M32, M19×M42, M27×M28×M30 (um padrão de catálogo), M17 sem web.
- **→ arquiteto-soluções:** ordem da fila 0108+ e dependências M36/M38/M74/M12; padrão player kiosk M20 sobre edge pairing.
- **→ FDE:** seed demo ausente em 16/16 módulos (viola AGENTS.md); onboarding de carga inicial (documentos M16, censo M18, proveedores M24, póliza M26, inventário M23) é o gargalo de implantação do grupo.
- **→ coordenação (Lume):** fechar #224 após recorte #466/#467; nenhum módulo do grupo completo; média ≈17%; desbloqueio mais barato = tela M17 (backend pronto) e higiene de specs.

## Veredito do grupo

M15–M30 é o grupo "paridade + áreas do conjunto + marketplace": **6 parciais na main, 5 PRs draft substanciais aguardando slot/recorte, 5 módulos só no papel** (M20, M22, M28, M29, M30). O risco não é falta de spec — é spec defasada, seed ausente e cliente sem backend (M27) mascarando incompletude. Com a fila 0106–0107 ocupada (#514/#659/#634), o grupo entra a partir de ~0108 na ordem proposta, começando pelo que já tem código (M17 web, M16 contratos) e pelos recortes que destravam o #224 (M23/M26).

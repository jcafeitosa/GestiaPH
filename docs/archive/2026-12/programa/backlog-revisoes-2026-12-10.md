---
title: Backlog consolidado dos achados das revisões de liderança (2026-12-10)
status: draft
locale: pt-BR
last_updated: 2026-12-10
owner: CTO
---

# Backlog consolidado das revisões de liderança, 2026-12-10

Um único backlog rastreável para todos os achados das revisões de 2026-12-10. Cada linha tem ID (RF-nnn), severidade, fontes (todas as revisões que citam o achado), frente dona, status e a issue do GitHub (rótulos `review-finding`, `p0`/`p1`/`p2` e `front:<nome>`). Achados repetidos entre revisões foram fundidos e todas as fontes ficam registradas. P2 de baixo risco do mesmo tema foram agrupados em uma linha.

## Fontes

Na main: [CTO](../revisao/2026-12-10-cto.md) ([arquitetura](../revisao/2026-12-10-cto/arquitetura.md), [migrações e RLS](../revisao/2026-12-10-cto/migracoes-rls.md), [performance](../revisao/2026-12-10-cto/performance.md), [integração](../revisao/2026-12-10-cto/integracao.md), [segurança](../revisao/2026-12-10-cto/seguranca.md)), [CISO](../revisao/2026-12-10-ciso.md), [CFO](../revisao/2026-12-10-cfo.md), [COO](../revisao/2026-12-10-coo.md), [CMO](../revisao/2026-12-10-cmo.md), [SRE](../revisao/2026-12-10-sre.md), [QA](../revisao/2026-12-10-qa.md), [CPO](../revisao/2026-12-10-cpo.md), [design/UX](../revisao/2026-12-10-design.md) e [privacidade da portería M3](../../../seguranca/revisao-privacidade-m3-porteria.md).

Também entram os pareceres do CISO nos PRs #241 e #273 e as issues #257 a #262.

Abreviações na coluna Fonte: CTO-arq, CTO-int, CTO-mig, CTO-perf e CTO-seg são os cinco relatórios do CTO; PRIV-M3 é a revisão de privacidade da portería; DSG é a revisão de design.

Não ingeridos: `docs/programa/critico-consolidado.md`, `critico-revisao-*.md` e `red-team-wave-c-critico.md` são registros de gates e de debates de rodadas anteriores (sem achados datados de 2026-12-10); os gates seguem rastreados lá e nas issues #1 a #6.

## Resumo

Total: **190 achados** (status na fotografia de 2026-12-10: 146 open, 35 in progress, 9 done; não reconciliados depois dessa data).

| Severidade | Achados |
| --- | --- |
| P0 | 51 |
| P1 | 109 |
| P2 | 30 |

| Frente dona | P0 | P1 | P2 | Total |
| --- | --- | --- | --- | --- |
| F1 CTO core/auth/pool/RLS | 6 | 14 | 13 | 33 |
| F2 acesso e convivência | 5 | 5 | 0 | 10 |
| F3 finanças e cartera | 5 | 8 | 1 | 14 |
| F4 governança, assembleias e relay | 1 | 5 | 2 | 8 |
| F5 fornecedores e marketplace | 0 | 1 | 0 | 1 |
| F6 comunicações e IA | 1 | 8 | 3 | 12 |
| F7 docs, dados e compliance | 1 | 5 | 0 | 6 |
| F8 pessoal e operações | 2 | 11 | 0 | 13 |
| Plataforma | 9 | 14 | 1 | 24 |
| Wi-Fi | 0 | 1 | 1 | 2 |
| Vídeo-segurança | 0 | 1 | 1 | 2 |
| QA | 7 | 4 | 1 | 12 |
| SRE | 6 | 7 | 4 | 17 |
| CMO | 6 | 11 | 1 | 18 |
| CPO | 2 | 4 | 1 | 7 |
| Design | 0 | 10 | 1 | 11 |

Legenda de status (fotografia de 2026-12-10; um merge posterior não marca um RF como resolvido sem nova verificação): `open` sem trabalho identificado; `in progress (#PR)` com PR aberto ou parcialmente na main; `done (#PR)` corrigido na main (verificado no código ou nos workflows). Itens concluídos não têm issue própria, exceto os que já estavam cobertos por #257 a #262. Frentes: F1 a F8 conforme o plano de execução; itens de operação e runbooks de negócio do COO ficam em Plataforma com coordenação do COO.

Itens com dependência de decisão do CEO ou de parecer jurídico externo estão marcados no texto da issue. Conclusões jurídicas: [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente].

## Backlog

| ID | Sev | Fonte (revisão e seção) | Achado | Frente | Status | Issue |
| --- | --- | --- | --- | --- | --- | --- |
| RF-001 | P0 | CTO P0-1; CTO-perf P0-1, P1-7 | Pool trava: getSession dentro de runInRequestTx | F1 | open | #288 |
| RF-002 | P0 | CTO P0-2; CTO-perf P0-2 | Chamadas LiveKit sem timeout dentro de transação | F6 | done (#227) | n/a (concluído) |
| RF-003 | P0 | CTO P0-3; CTO-int P0-1; CTO-arq F14 | Outbox sem relay e sem consumidor; duas outboxes | F4 | in progress (#273) | #289 |
| RF-004 | P0 | CTO P0-4; CTO-int P0-2, P2-1; CTO-seg 4; CTO-arq F3 | unit_id em texto livre sem FK (reservation, parcel, visitor_log) | F2 | open | #290 |
| RF-005 | P0 | CTO P0-5; CTO-int P0-3; CTO-mig P1-4 | Duas fontes de tenant/papel e tabelas operacionais sem FK para coproperties | F1 | open | #291 |
| RF-006 | P0 | QA P0 (#229); CTO-mig P1-5; CISO (comentário #241); CTO-mig P1-2 | Vínculo administradora↔copropiedad e escopo da administradora | F1 | in progress (#241, #277) | #292 |
| RF-007 | P0 | CPO P0-11; CTO-int P1-2; CFO P1-5 | Cobrança e pagamento sem ponta a ponta | F3 | open | #293 |
| RF-008 | P0 | CFO-P0-6; CPO P0-1; CFO decisão 5 (CEO) | Convenção monetária única (amount_minor bigint) | F3 | open | #294 |
| RF-009 | P0 | CFO-P0-7; CFO decisão 6 (CEO) | Billing SaaS usa integer (teto ~COP 21,4 milhões) | Plataforma | open | #295 |
| RF-010 | P0 | CFO-P0-1; CFO-P0-2; CFO decisão 1 (CEO) | M13: factura electrónica só para ingreso gravado; emissor correto | F3 | open | #296 |
| RF-011 | P0 | CFO-P0-3; CPO P0-7; CFO decisão 2 (CEO) | FE da GestiaPH (SaaS, marketplace e ads) com split Wompi | Plataforma | open | #297 |
| RF-012 | P0 | CFO-P0-4; CFO decisão 3 (CEO) | Juros de mora sem regra parametrizada | F3 | open | #298 |
| RF-013 | P0 | CFO-P0-5; CFO decisão 4 (CEO) | Fundos ordinario, extraordinario e imprevistos fora de billing_charges | F3 | open | #299 |
| RF-014 | P0 | COO ONB-1; CPO P0-9; CTO-int P2-4 | Onboarding M62: apenas account_linked funciona | Plataforma | in progress (#276) | #300 |
| RF-015 | P0 | COO ONB-2 | admin_accepted marcado pelo operador, sem aceitação real do cliente | Plataforma | open | #301 |
| RF-016 | P0 | COO ONB-3 | Importação de unidades fora do wizard e sem proprietários, residentes e coeficientes | F1 | open | #302 |
| RF-017 | P0 | COO SUP-1/RUN-1 | Roster on-call P0 24x7 é placeholder | Plataforma | open | #303 |
| RF-018 | P0 | COO SUP-2 | Isolamento de tickets SAC L0/L1/L2 | F2 | in progress (#233) | #304 |
| RF-019 | P0 | COO SUP-3 | PQRS sem received_at/due_at nem relógio de prazos | F2 | in progress (#231) | #305 |
| RF-020 | P0 | COO RUN-2 | Sem runbook de incidente de privacidade (Ley 1581/SIC) | Plataforma | open | #306 |
| RF-021 | P0 | COO RUN-3 | Sem runbook de offboarding e exportação de dados do cliente | Plataforma | open | #307 |
| RF-022 | P0 | COO OPS-1; CPO P0-10 | Portería sem idempotência offline; jornada J1 impossível | F2 | in progress (#219, #220) | #309 |
| RF-023 | P0 | COO OPS-2 | Parâmetros do motor laboral divergem entre docs | F8 | open | #310 |
| RF-024 | P0 | COO OPS-4 | Vigilância privada (Supervigilancia) sem tratamento | F8 | open | #311 |
| RF-025 | P0 | COO MET-1 | Quase nenhum KPI operativo é computado em código | Plataforma | open | #312 |
| RF-026 | P0 | CPO P0-5; CPO P1 | event_store append-only recebe PII sem caminho de supressão | F1 | open | #313 |
| RF-027 | P0 | CPO P0-6 | Retenção em código antes do parecer jurídico | F7 | open | #314 |
| RF-028 | P0 | CPO P0-2 | G-TENANT com quatro estados nas specs | CPO | open | #315 |
| RF-029 | P0 | CPO P0-3 | Rota de abertura de porta com dois contratos (M3 vs M12) | F2 | open | #316 |
| RF-030 | P0 | CPO P0-4 | Specs com D-n pendente CEO que o registro marca decidida | CPO | open | #317 |
| RF-031 | P0 | CPO P0-8 | Operador de plataforma sem membership não chega a /plataforma | Plataforma | open | #318 |
| RF-032 | P0 | CPO P0-12 | Troca de administradora sem implementação nem RBAC | F1 | open | #319 |
| RF-033 | P0 | CMO P0-1; CMO P0-2; CMO P0-3; CMO P0-4; CMO P0-5 | Site: copy para administradora, CTA de piloto, sem tiers, claims alinhados ao código | CMO | done (#239, #255) | n/a (concluído) |
| RF-034 | P0 | CMO P0-6 | Site sem páginas legais | CMO | in progress (#266) | #321 |
| RF-035 | P0 | CMO P0-7 | Gate G-LEGAL-MKT aberto e comentários de bloqueio no HTML | CMO | open | #322 |
| RF-036 | P0 | CMO P0-8; CMO P1-12 | Marketing: sem cabeçalhos de segurança, robots e sitemap | CMO | in progress (#268) | #323 |
| RF-037 | P0 | CMO P0-9 | Risco de indexação indevida (PUBLIC_SITE_URL e noindex) | CMO | in progress (#268) | #324 |
| RF-038 | P0 | CMO P0-10 | Battlecards afirmam capacidades inexistentes | CMO | open | #325 |
| RF-039 | P0 | SRE P0-1; CTO-seg 9 | .env.example conecta como superusuário (anula FORCE RLS) | SRE | in progress (#211) | #326 |
| RF-040 | P0 | SRE P0-2 | Backup e restore de Postgres (RPO 24 h / RTO 4 h prometidos) | SRE | in progress (#236, #221) | #327 |
| RF-041 | P0 | SRE P0-3; CISO P1-9 (parte) | Publicação de imagens sem gate, scan, SBOM, assinatura | SRE | done (#213) | n/a (concluído) |
| RF-042 | P0 | SRE P0-4 | release-please com GITHUB_TOKEN não dispara CI nem publish | SRE | in progress (#213) | #328 |
| RF-043 | P0 | SRE P0-5 | Sem staging, produção nem fluxo de deploy; ADR-029 proposed | SRE | in progress (#221, #246) | #329 |
| RF-044 | P0 | SRE P0-6 | Sem graceful shutdown | SRE | in progress (#212) | #330 |
| RF-045 | P0 | QA P0-1 | Testes de RLS/isolamento pulados em silêncio | QA | done (#206) | n/a (concluído) |
| RF-046 | P0 | QA P0-2; QA P0-5 | Testes de toda tabela de tenant são vazios; tabelas sem teste A→B | QA | in progress (#229) | #331 |
| RF-047 | P0 | QA P0-3; CTO-mig P1 | Inventário de RLS não valida a policy | QA | in progress (#229) | #332 |
| RF-048 | P0 | QA P0-4 | Sem teste A→B em nível de rota | QA | open | #333 |
| RF-049 | P0 | QA P0-6 | Testes web não rodam na CI | QA | done (#206) | n/a (concluído) |
| RF-050 | P0 | QA P0-7 | Sem E2E, axe nem build do marketing na CI | QA | in progress (#230) | #334 |
| RF-051 | P0 | QA P0-8; CTO-arq F17 | Rotas sensíveis sem teste HTTP | QA | in progress (#279) | #335 |
| RF-052 | P1 | CTO P0-6 (latente); CTO-seg 8; CFO-P1-7; QA P1; CTO-arq F18 | checkout-signature público (latente, hoje 501) | F3 | open | #336 |
| RF-053 | P1 | CTO P1; CTO-arq F1 | Alerta de pânico perdido sob concorrência (StreamVersionConflictError) | F8 | open | #337 |
| RF-054 | P1 | CTO P1; CTO-arq F2 | currentStreamVersion copiada 4 vezes e countryCode CO fixo | F4 | open | #338 |
| RF-055 | P1 | CTO P1; CTO-arq F4; CTO-seg 3; SRE P1 | Sem limite de corpo nem rate limit em /v1 | F1 | open | #339 |
| RF-056 | P1 | CISO P1-13; CTO P1; CTO-seg 1; SRE P1 | Logs com PII e parâmetros SQL | F1 | done (#199) | #260 |
| RF-057 | P1 | CISO P1-3; CISO P1-4; CTO P1; CTO-seg 2; CTO-arq F12 | RADIUS: segredo global e sem rate limit | Wi-Fi | done (#189) | #258 |
| RF-058 | P1 | CTO P1; CTO-seg 6; CISO P2 | Better Auth: rate limit depende de X-Forwarded-For e faltam regras | F1 | open | #340 |
| RF-059 | P1 | CTO-mig P1-1; CTO P1 | INSERT em platform_support_session sem checar papel de plataforma | F1 | in progress (#234) | #341 |
| RF-060 | P1 | CTO-mig P1-2; CTO P1; QA P1 | gestiaph_app com INSERT/UPDATE/DELETE em coproperties, management_companies e memberships | F1 | in progress (#237) | #342 |
| RF-061 | P1 | CTO-mig P1-3; CTO P1; CISO P2 | two_factor e rate_limit sem RLS | F1 | open | #343 |
| RF-062 | P1 | CTO-int P1-5; CPO P1 | Papéis exigidos pelas specs ausentes de roles.ts; web e API desalinhados | F1 | open | #344 |
| RF-063 | P1 | CFO-P1-5; CFO-P1-6; QA P1 | Webhook Wompi: sem janela de timestamp, environment nem idempotência de liquidação | F3 | open | #345 |
| RF-064 | P1 | CTO-int P1-6; CTO P1 | API sem cliente MQTT: edge_event sem escritor | F8 | open | #346 |
| RF-065 | P1 | CTO-int P1-7; CISO P1-6; CTO P1 | Webhook do LiveKit: fechar o estado da gravação | F6 | in progress (#227) | #259 |
| RF-066 | P1 | CTO-int P1-1 | PQRS roteia por rótulo e não cria trabalho | F2 | open | #347 |
| RF-067 | P1 | CTO-int P1-3 | Contrato finance/month-close diverge da rota | F3 | open | #349 |
| RF-068 | P1 | CTO-int P1-4; CTO-arq F9; CTO P2 | Contratos zod cobrem parte das rotas e a API não os usa | F8 | in progress (#279) | #350 |
| RF-069 | P1 | CTO-perf P1-4; CTO-perf P1-5; CTO P1 | Listagens sem paginação nem limite | F8 | open | #351 |
| RF-070 | P1 | CTO-perf P1-2; CTO P1 | N+1 em GET /v1/session/memberships | F1 | open | #352 |
| RF-071 | P1 | CTO-perf P1-3 | Overhead fixo por request: sessão sem cache e 5-6 statements de contexto | F1 | open | #353 |
| RF-072 | P1 | CTO-perf P1-1; CTO P1 | Envio de e-mail sem timeout e aguardado na requisição | F1 | open | #354 |
| RF-073 | P1 | CTO-perf P1-6 | Import e coeficientes em lotes grandes dentro de uma tx | F1 | open | #355 |
| RF-074 | P1 | CTO P1; CTO-arq F7 | council/dashboard-summary e governance/rendicion-status respondem 501 em produção | F4 | open | #356 |
| RF-075 | P1 | CTO-arq F6 | Dois modelos de uma transação por request em convivência | F1 | open | #357 |
| RF-076 | P1 | CTO-arq F5 | Transações de banco abertas para rotas não autenticadas | F1 | open | #358 |
| RF-077 | P1 | CTO-arq F3 | Entrada de reservas e tarefas sem validação de tipo e limites | F2 | open | #359 |
| RF-078 | P1 | CTO-arq F14; CTO-int P0-1 | Mutações de domínio sem evento nem auditoria | F8 | open | #360 |
| RF-079 | P1 | CISO P1-5; CTO-seg 5; CTO-arq F13 | LiveKit assembly aceita qualquer UUID | F4 | done (#202) | #259 |
| RF-080 | P1 | CISO P1-1 | MQTT sem mTLS | F6 | open | #257 |
| RF-081 | P1 | CISO P1-2; CTO-seg 7 | MQTT: ACL readwrite no prefixo do tenant e prefixos divergentes | F6 | in progress (#245) | #257 |
| RF-082 | P1 | CISO P1-7 | Borda Frigate/MediaMTX só especificada | Vídeo-segurança | open (#251) | #261 |
| RF-083 | P1 | CISO P1-8; SRE P1; CTO P2 | Actions por tag móvel (31 de 39 usos sem SHA) | SRE | open | #262 |
| RF-084 | P1 | CISO P1-9 | Sem auditoria de dependências nem dependabot | SRE | in progress (#213) | #262 |
| RF-085 | P1 | CISO P1-10 | Intercom grava áudio sem consentimento nem indicador | F6 | done (#207) | #260 |
| RF-086 | P1 | CISO P1-11 | recording_consent não admite revogação | F6 | open | #260 |
| RF-087 | P1 | CISO P1-12 | Sem fluxo de direitos do titular (DSAR) nem política de tratamiento | F7 | open | #260 |
| RF-088 | P1 | CISO P1-14 | Retenção só como função pura, sem job de expurgo | F7 | open | #260 |
| RF-089 | P1 | CISO P1-15 | Sensores M66: spec se contradiz | F6 | open | #361 |
| RF-090 | P1 | CISO P1-16 | App Store: consentimento, privacy manifest e rótulos indefinidos | F6 | open | #362 |
| RF-091 | P1 | PRIV-M3 (docs/seguranca) | Leitura de cédula na portería: payload bruto nunca sai do dispositivo | F2 | open | #363 |
| RF-092 | P1 | SRE P1 (CI/CD) | CI/CD: merge_group, ci-ok, gate CodeQL frágil, jobs duplicados, caches, divergência do ci-local | SRE | open | #364 |
| RF-093 | P1 | SRE P1 (contêineres); CTO-seg 16 | Compose: sem profiles, restart, healthchecks, redes separadas, segredos e volumes protegidos | SRE | open | #365 |
| RF-094 | P1 | SRE P1 (observabilidade) | ADR-027 não implementado: sem OTel, request_id, SLOs, alertas, /livez e /readyz | SRE | open | #366 |
| RF-095 | P1 | SRE P1 (borda); SRE P1 (migrações) | Edge de produção: TLS/HSTS, domínios ADR-029, rotação de segredos e política de migração | SRE | open | #367 |
| RF-096 | P1 | SRE P1 (status); COO SUP-6 | Status page e playbook de crise em draft; sem endpoint de status | Plataforma | open | #368 |
| RF-097 | P1 | CISO (próximos passos); COO RUN-2 | Entregáveis de segurança ausentes em docs/seguranca | SRE | open | #369 |
| RF-098 | P1 | CISO (comentário #273) | Condições do CISO para o relay (#273): lock advisory, ordem monotônica, colunas fixas, CODEOWNERS | F4 | in progress (#273) | #370 |
| RF-099 | P1 | QA P1 (flakiness) | Flakiness: sleeps fixos, TOTP em Date.now, datas fixas já passadas | QA | open | #371 |
| RF-100 | P1 | QA P1 (fixtures) | Fixtures compartilhados e ~20 arquivos de banco sem afterAll | QA | open | #372 |
| RF-101 | P1 | QA P1 (guardas); CISO P2 | Guardas estáticas por regex e allowlists de G-TENANT | QA | open | #373 |
| RF-102 | P1 | QA P1 (web) | Web: deep link sem next, 401 sem teste, papel errado só no cliente, cache entre copropiedades | QA | open | #374 |
| RF-103 | P1 | QA P1 (a11y) | A11y: foco e título ao navegar, anúncio do tema, gráficos sem alternativa, aria-describedby, alvos de 40 px | Design | open | #375 |
| RF-104 | P1 | DSG P1-1; CMO P1-6; QA P1; CPO P2 | Rota /cadastro em português | Design | in progress (#203) | #376 |
| RF-105 | P1 | DSG P1-2 | Dashboards fora do dashboard-01 | Design | open | #377 |
| RF-106 | P1 | DSG P1-3 | Sem home da administradora com várias copropiedades | Design | open | #378 |
| RF-107 | P1 | DSG P1-4 | Estados de carregamento e erro soltos | Design | in progress (#203) | #379 |
| RF-108 | P1 | DSG P1-5 | /proveedor/:token sem noindex nem no-referrer | Design | in progress (#203) | #380 |
| RF-109 | P1 | DSG P1-6 | Anel de foco com contraste insuficiente (WCAG 1.4.11) | Design | in progress (#203) | #381 |
| RF-110 | P1 | DSG P1-7 | Fonte de título ausente no app web | Design | in progress (#203) | #382 |
| RF-111 | P1 | DSG P1-8; QA P1 (tema) | Dois componentes de tema e lógica duplicada | Design | in progress (#203) | #383 |
| RF-112 | P1 | DSG P1-9 | Docs de design desatualizados | Design | in progress (#203) | #384 |
| RF-113 | P1 | CPO P1 | Ecossistema da administradora ausente no web | Plataforma | open | #385 |
| RF-114 | P1 | CPO P1 | Suspender cliente não tem efeito; closing/closed sem offboarding | Plataforma | open | #386 |
| RF-115 | P1 | CPO P1 | PQRS: residente só cria | F2 | open | #387 |
| RF-116 | P1 | CPO P1 | Lacunas ponta a ponta por ator (M6, M43, M36, M7, M33) | CPO | open | #388 |
| RF-117 | P1 | CPO P1 | Onboarding do residente: sem lote por unidade e beco sin membresías | F1 | open | #389 |
| RF-118 | P1 | CPO P1 | Pânico: M21 e M52 se contradizem | F8 | open | #390 |
| RF-119 | P1 | CPO P1 | M65 (LiveKit) contradiz M10 e M21 e não está no catálogo | F6 | open | #391 |
| RF-120 | P1 | CPO P1 | Retenção e biometria com números e posições espalhados | F7 | open | #392 |
| RF-121 | P1 | CPO P1 | Donos duplicados e itens sem dono entre specs | CPO | open | #393 |
| RF-122 | P1 | CPO P1 | Sem dono: faturas de fornecedor/CxP e consumidor da multa de M25 | F5 | open | #394 |
| RF-123 | P1 | CPO P1 | Voto: M10 D-3 diz voto da unidade, constraint é por pessoa | F4 | open | #395 |
| RF-124 | P1 | CPO P1 | M16 D-1 contra M38 D-13: fonte canônica do arquivo oficial | F7 | open | #396 |
| RF-125 | P1 | CPO P1 | Higiene documental: evidências quebradas, D-n sem linha, catálogo desatualizado, /v1 ausente | CPO | open | #397 |
| RF-126 | P1 | CFO-P1-1 | Retenciones: M13 só diz motor de retenção | F3 | open | #398 |
| RF-127 | P1 | CFO-P1-2; CFO-P1-3; CFO-P1-4 | Bases normativas DIAN desatualizadas | F3 | open | #399 |
| RF-128 | P1 | CFO-P1-8 | Nota de crédito com invoice_id UNIQUE impede estorno parcial | Plataforma | open | #400 |
| RF-129 | P1 | CFO-P1-9 | Cargos, alocações, fundos e journal não são append-only | F3 | open | #401 |
| RF-130 | P1 | CFO-P1-10 | Ordem de aplicação de pagos diverge; month-close é 501 | F3 | open | #402 |
| RF-131 | P1 | CFO-P1-11 | Titular da conta Wompi: decisões pendentes em M45 D-4 e M9 D-2 | F3 | open | #403 |
| RF-132 | P1 | CFO-P1-12 | Metering inexistente (saas_plan, saas_subscription, contadores) | Plataforma | open | #404 |
| RF-133 | P1 | CFO unit economics; CFO decisão 7 | Pricing: hipótese do GTM não fecha | CMO | open | #405 |
| RF-134 | P1 | CFO (o que exige o Julio) | Pré-requisitos do CEO para produção fiscal e de pagamentos | Plataforma | open | #406 |
| RF-135 | P1 | COO ONB-4 | Sem UI do wizard nem spec M62 em main | Plataforma | open | #407 |
| RF-136 | P1 | COO ONB-5 | Run do wizard sem failed/cancelled/rollback | Plataforma | open | #408 |
| RF-137 | P1 | COO ONB-6; COO ONB-7; COO ONB-8 | Wizard sem Wompi/DIAN, convite de usuários e migração M31 | Plataforma | open | #409 |
| RF-138 | P1 | COO ONB-9 | playbook-onboarding-cliente.md corrompido | Plataforma | open | #410 |
| RF-139 | P1 | COO SUP-4; COO RUN-11 | Matriz de SLA contraditória | Plataforma | in progress (#215) | #411 |
| RF-140 | P1 | COO SUP-5; COO OPS-6; COO OPS-10 | Plantón: três ecossistemas sem horário, plantón L2 desconectado do SAC, é só diretório | F8 | open | #412 |
| RF-141 | P1 | COO SUP-7; COO MET-2; COO MET-3; COO MET-5 | KPIs e SLAs sem instrumentação nem dicionário | Plataforma | open | #413 |
| RF-142 | P1 | COO MET-4 | Dois mapas incompatíveis de DB-A/DB-B | CPO | open | #414 |
| RF-143 | P1 | COO SUP-8 | Mascaramento de PII em tickets L0 não implementado | F2 | open | #415 |
| RF-144 | P1 | COO RUN-4; COO RUN-5; COO RUN-6; COO RUN-7; COO RUN-8; COO RUN-9 | Runbooks de negócio ausentes | Plataforma | open | #416 |
| RF-145 | P1 | COO RUN-10 | Comunicação de crise sem plantillas nem tabletop | Plataforma | open | #417 |
| RF-146 | P1 | COO OPS-3 | Ley 2101: briefing 40 h vs ADR-007 46/44/42 h | F8 | open | #418 |
| RF-147 | P1 | COO OPS-5 | G-DPA-BIO-STAFF com estado inconsistente | F8 | open | #419 |
| RF-148 | P1 | COO OPS-7 | Cadeia de comando e SLA em conflito; supervisor_seguridad ausente | F8 | open | #420 |
| RF-149 | P1 | COO OPS-9 | Retenção de dados de visitantes e colaboradores pendente de asesor | F7 | open | #421 |
| RF-150 | P1 | COO OPS-12 | Sem requisitos SG-SST nem checklist de ingresso e retiro | F8 | open | #422 |
| RF-151 | P1 | CMO P1-1; CMO P1-2; CMO P1-3; CMO P1-4 | Claims e termos do site | CMO | open | #423 |
| RF-152 | P1 | CMO P1-5 | Actors e Profiles duplicados | CMO | open | #424 |
| RF-153 | P1 | CMO P1-7; CMO P1-8 | Tagline e tratamento inconsistentes; marca-gestiaph.md cita facturación DIAN | CMO | open | #425 |
| RF-154 | P1 | CMO P1-9; CMO P1-10 | Claim de painel multi-conjuntos e programa de contadores ativo | CMO | open | #426 |
| RF-155 | P1 | CMO P1-11; CMO P1-12; CMO P1-13 | SEO técnico: layout, clusters, OG, JSON-LD, robots e sitemap | CMO | in progress (#268) | #427 |
| RF-156 | P1 | CMO P1-14 | Imagens sem otimização | CMO | open | #428 |
| RF-157 | P1 | CMO P1-15 | Analytics self-hosted não instalado | CMO | open | #429 |
| RF-158 | P1 | CMO P1-16 | Piloto sem explicação completa nem FAQ de compra | CMO | in progress (#239) | #430 |
| RF-159 | P1 | CMO P1-17; CMO P1-18 | Fontes de concorrência e docs de mercado desatualizados | CMO | open | #431 |
| RF-160 | P1 | CMO P1-19 | Navegação e acessibilidade do site | CMO | open | #432 |
| RF-161 | P2 | CTO-mig P2-18; CISO P2; QA P1 | FORCE RLS em coproperties, management_companies, platform_role_grant e wompi_webhook_events | F1 | open | #433 |
| RF-162 | P2 | CTO-mig P2-10; CTO-mig P2-11; CISO P2; QA P1 | SECURITY DEFINER sem pg_temp e policy de convite TO public | F1 | open | #434 |
| RF-163 | P2 | CTO-mig P2-12 | Policies *_support_session_read não cobrem tabelas pós-0025 | F1 | open | #435 |
| RF-164 | P2 | CTO-mig P2-13; CTO P2 | Índices faltando em FKs e coproperty_id | F1 | open | #436 |
| RF-165 | P2 | CTO-mig P2-6..9; CTO P2 | Higiene de migrações | F1 | open | #437 |
| RF-166 | P2 | CTO-mig P2-14; CTO-seg 19 | Ids de usuário e PII no tenant sem validação de vínculo | F1 | open | #438 |
| RF-167 | P2 | CTO-mig P2-15; CTO-arq F11 | Sequências globais vazam volume entre tenants | F1 | open | #439 |
| RF-168 | P2 | CTO-arq F8; CTO P2 | Quatro formatos de erro | F1 | open | #440 |
| RF-169 | P2 | CTO-arq F10; CTO P2 | Fixtures e resets em bundles de produção | F1 | open | #441 |
| RF-170 | P2 | CTO-arq F15; CTO-int P2-2 | Matriz de permissões central e separação de tipos de papel | F1 | open | #442 |
| RF-171 | P2 | CTO-arq F16; CTO P2 | Arquivos grandes e ROUTE_LIST manual | F1 | open | #443 |
| RF-172 | P2 | CTO-seg 10; CTO-seg 11; CTO-seg 13; CTO-seg 14 | Hardening de API e auth | F1 | open | #444 |
| RF-173 | P2 | CTO-perf P2 | Performance P2 | F1 | open | #445 |
| RF-174 | P2 | CTO-int P2-3 | Aprovações M36 não se ligam ao objeto aprovado | F4 | open | #446 |
| RF-175 | P2 | CISO (comentário #273) | Relay em login próprio gestiaph_relay (NOBYPASSRLS) | F4 | open | #447 |
| RF-176 | P2 | CISO P2; CTO-seg 17; COO OPS-8 | MQTT hardening e docs | F6 | open | #448 |
| RF-177 | P2 | CTO-seg 12 | Agentes/MCP com privilégios totais e SSE sem teto | F6 | open | #449 |
| RF-178 | P2 | CISO P2 | Privacidade P2: push com conteúdo mínimo, composição de privacidade diferencial do M66, acesso excepcional | F6 | open | #450 |
| RF-179 | P2 | CISO P2; CTO-mig P2-16 | Vídeo: SSRF no isValidRtspUrl, plate_hash e retenção de snapshots | Vídeo-segurança | open | #451 |
| RF-180 | P2 | CISO P2 | Wi-Fi: raddb próprio, senha de convidado, master key | Wi-Fi | open | #452 |
| RF-181 | P2 | CISO P2; CTO-seg 15; CTO-seg 16; SRE P2 | Imagens e nginx: HSTS, usuário não root, digests, chaves LiveKit por serviço, egress S3 TLS | SRE | open | #453 |
| RF-182 | P2 | CTO-seg 18; CTO-seg 20; CTO P2 | .env.example fail-open, APP_ENV=development, .mcp.json @latest | SRE | open | #454 |
| RF-183 | P2 | SRE P2 | SRE P2: timeouts de jobs, limites de recursos, runbooks, CODEOWNERS | SRE | open | #455 |
| RF-184 | P2 | CFO-P2-4 | Reavaliar LiveKit self-hosted vs Cloud | SRE | open | #456 |
| RF-185 | P2 | CFO-P2-1; CFO-P2-2; CFO-P2-3 | CFO P2: integrações, ADR-003, NIIF | F3 | open | #457 |
| RF-186 | P2 | QA P2 | QA P2 | QA | open | #458 |
| RF-187 | P2 | DSG P2 | Design P2 | Design | open | #459 |
| RF-188 | P2 | COO P2 | COO P2 | Plataforma | open | #460 |
| RF-189 | P2 | CMO P2 | CMO P2 | CMO | open | #461 |
| RF-190 | P2 | CPO P2 | CPO P2 | CPO | open | #462 |

## Como manter

Cada frente dona atualiza a coluna Status quando o PR entra na main. Uma issue só é fechada quando todos os RF que a citam estão resolvidos; issues compartilhadas por várias linhas (por exemplo #257, #259, #260 e #262) ficam abertas até a última linha coberta ser concluída. O CTO reconcilia este arquivo a cada revisão de liderança. Achado novo ganha o próximo RF e uma issue com os rótulos `review-finding`, severidade e `front:<nome>`.

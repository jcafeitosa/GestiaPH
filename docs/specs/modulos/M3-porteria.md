# M3 Portería: especificação técnica

Status de evidência: `parcial`. Listagem de visitantes persistida em Postgres (migration `apps/api/db/migrations/0013_operations_tenant_tables.sql:90`, tabela `visitor_log` com RLS por `coproperty_id`; acesso via `apps/api/src/modules/operations/store.ts:619` em transação de tenant; isolamento coberto por `apps/api/src/modules/operations/tenant-isolation.test.ts`). Seed de desenvolvimento em `seedOperationsFixtures` (`store.ts:705`). A apertura remota existe como PR 1 em `apps/api/src/access/` (`door-unlock-handlers.ts`). Sem as regras de negócio das visitas: ver seções 4 e 9.
Status de preparação: `bloqueado` (gates G-OPS `en progreso`, G-DPA-BIO `abierto` e G-HW-OEM `abierto`, conforme o registro canônico `docs/programa/gates/decisoes-autonomas.md`; G-TENANT está `cumplido` desde 2026-12-11, ADR-036, L19 do registro). As decisões D-n do CEO de 2026-12-10 e 2026-12-11 foram aplicadas nesta revisão e já não bloqueiam a redação (seção 11); permanecem provisórias as que dependem de asesor, Integrações ou fornecedor.
Épica: E1 (portería e visitantes, GO condicionado) e E2 (integração de hardware de acceso via M12, NO-GO para escritura até G-HW-OEM).
Catálogo: M3 aparece uma vez em `docs/programa/catalogo-modulos.md` (L22, "App Campo nativa + web demo"); as linhas duplicadas M3–M11 foram removidas pelo CEO em 2026-12-08 (L98). D-5: App Campo nativa (Swift/Kotlin) é a superfície Capa B; PWA Campo só como demo Capa A e fallback.
Jurisdição: `CO` (implementação atual). Expansão prevista: toda a América Latina exceto Brasil, que está fora do sistema (D-O1, `docs/programa/decisoes-do-dono-2026-12-09.md`). Regras de país são dado por `country_code`, não constante de código. Dinheiro: não se aplica a M3 (sem valores monetários; cobrança é M8).

## 1. Escopo

Entra (escopo completo; E1 e E2 são épicas de entrega, não recorte):
- E1: autorização de visita pelo residente para a própria unidade, com janela `valid_from`/`valid_to`.
- E1: registro de visitante walk-in pela portería (nome e documento obrigatórios).
- E1: check-in, check-out, revogação (pelo admin ou pelo residente na própria visita) e expiração automática da autorização por job (RN-2).
- E1: lista do turno e bitácora inmutable de ingresso/saída.
- E1: timeline compartilhado com paquetes de M4 e aviso ao residente via M6, por evento de domínio.
- E1: shell de portería na App Campo nativa (Swift/Kotlin, Capa B), com PWA Campo apenas como demo Capa A e fallback (D-5), e fila offline idempotente (`client_event_id`, D-14).
- E1: exportação de visitantes pelo admin PH, com auditoria (US-11, RN-15).
- E2: ingestão de eventos de lector e cerradura via M12 (`access/event`, `access/health`); gated por G-HW-OEM e D5. Adaptadores: um `VendorAdapter` por fabricante (ADR-004, D-11); ZKTeco e Hikvision são "candidatos" até acta H1 assinada (provisório, confirmar com Integrações e CSO).
- E2: credencial de visitante (QR ou credencial OEM) com TTL e revogação, entidade `visit_credentials` (seção 5) e rotas da seção 6; gated por G-HW-OEM e D5.
- E2: apertura remota com motivo obrigatório; gated por G-HW-OEM e D5.

Não entra (módulo dono; não é recorte deste módulo):
- CCTV e escalado de seguridad: M21 (M3 só envia `VisitorEscalated`).
- Paquetes: M4.
- Cobros: M8. Portería não bloqueia visitante por mora e não existe vínculo M8→M3 (D-12, RN-7).
- WhatsApp de pré-registro sem opt-in: M6 e ADR-020.
- Biometria de colaborador: G-DPA-BIO-STAFF (fora de M3).
- Biometria de visitante, placas de veículo, lista negra, OEM Dahua/HID/Suprema: ver seção 14 (D-6, D-16, D-13, D-17).

Público: porteria (operador de turno), admin PH, residente, vigilancia (lectura de turno), supervisor de seguridad.

## 2. Bloqueios

| Gate / ADR | Estado | Efeito em M3 | Evidência |
| --- | --- | --- | --- |
| G-TENANT | `cumplido` (2026-12-11, ADR-036) | RLS real em `visitor_log` (`apps/api/src/db/schema.ts:1126`, migration `0013_operations_tenant_tables.sql:90`, prova de isolamento em `operations/tenant-isolation.test.ts`). Já não bloqueia GA E1; as tabelas `visits` e `visit_events` planejadas ainda precisam entrar com RLS e teste A→B próprio (T-2) | [decisoes-autonomas.md](../../programa/gates/decisoes-autonomas.md) (L19) |
| G-OPS | `en progreso` | Runbook de portería e acta Ops; escalado a SAC L2 (M33) após 30 min sem resposta (D-8) já está decidido; bloqueia GA E1 até a acta | [decisoes-autonomas.md](../../programa/gates/decisoes-autonomas.md) (L45); [runbook-porteria-mqtt.md](../../ops/runbook-porteria-mqtt.md) |
| G-DPA-BIO | `abierto` (D-9: sem dossiê datado vale o estado mais restritivo). SEM LINHA CANÔNICA: `docs/programa/gates/decisoes-autonomas.md:43` só lista G-DPA-BIO-STAFF; confirmar com CEO/CPO (M3-20) | Biometria off por padrão (D-6); avisos de portería e base legal pendentes do asesor; retenção com padrão provisório (D-7) [PENDENTE-ASESOR] | [critico-consolidado.md](../../programa/critico-consolidado.md) (L67); [debate-legal.md](../../programa/debates/debate-legal.md) R2 |
| G-HW-OEM | `abierto` | Escritura de visitante QR e apertura remota para produção só após lab físico H1 datado (GA E2/E6) | [decisoes-autonomas.md](../../programa/gates/decisoes-autonomas.md) (L34); [acta-lab-h1-hardware.md](../../programa/acta-lab-h1-hardware.md) (L7: laboratório não montado) |
| D5 MQTT sem anônimo + ACL | `aprobado` no julgamento citado; SEM LINHA CANÔNICA em `decisoes-autonomas.md` (confirmar com CEO/CPO, M3-20). Implementado no repo (`infra/mqtt/mosquitto.conf:5-10`: TLS 8883, `allow_anonymous false`, ACL deny-by-default; `apps/api/src/tenant/mqtt-isolation.test.ts`, `mqtt-cross-tenant.test.ts`); restam o CA de produção e o consumidor MQTT na API | O broker de produção não pode aceitar conexão anônima nem tópico sem ACL | [judge-avaliacao-decisoes.md](../../programa/judge-avaliacao-decisoes.md) (L137–158); [decisoes-pendentes-integracoes.md](../../programa/decisoes-pendentes-integracoes.md) (L14) |
| G-LEGAL-COMMS-HORARIO | `abierto`. SEM LINHA CANÔNICA em `decisoes-autonomas.md` (confirmar com CEO/CPO, M3-20) | Avisos ao residente sobre visitante fora de horário dependem de franja aprovada (RN-10) | [critico-consolidado.md](../../programa/critico-consolidado.md) (L73) |
| G-LEGAL-PQRS | `abierto` (linha de grupo "G-LEGAL-ASM, G-LEGAL-PQRS, G-LEGAL-COBRANZA, G-DPA-BIO-STAFF") | Exigido para o GA E1 (C-3: visitante acoplado a PQRS); bloqueia o GA E1 | [decisoes-autonomas.md](../../programa/gates/decisoes-autonomas.md) (L43) |
| G-LEGAL (parecer do asesor sobre mora) | SEM GATE CANÔNICO com este nome; a validade legal de RN-7 depende do parecer do asesor (Q-9); confirmar com CEO/CPO (M3-20) | RN-7 segue como regra provisória até o parecer | D-12 (decidida, 2026-12-10) |
| ADR-001 | `accepted` | RLS em todas as tabelas de domínio; `coproperty_id` como chave de tenant | [ADR-001-multi-tenant-rls.md](../../architecture/adr/ADR-001-multi-tenant-rls.md) (L39) |
| ADR-020 | `proposed` (`docs/architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md:3`) | RN-8 e os eventos por outbox da seção 7 seguem o padrão desse ADR; enquanto ele não for `accepted`, o padrão outbox de M3 é a regra de ADR-001/`event_store`, e a RN-8 só se fecha com o aceite do ADR-020 | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) (L19) |
| ADR-004 | `accepted` (aceite em 2026-12-08 pela acta; o campo Data 2026-12-09 do ADR é data de revisão, D-10) | Adaptadores OEM, tópicos MQTT por `coproperty_id`, credencial por agente. O ADR-004 L13 diz "H1 certificado: ZKTeco PUSH + Hikvision ISAPI (tras acta lab)"; o rótulo só vale após a acta, e até lá D-11 manda "candidatos" | [ADR-004-access-oem-adapters.md](../../architecture/adr/ADR-004-access-oem-adapters.md) |

## 3. Atores e permissões

Código existente: `apps/api/src/auth/roles.ts:20` (`PORTERIA: "porteria"`). Demais papéis são planejados.

| Ação | Residente | Portería | Admin PH | Vigilancia (staff) | Consejo (lectura) | Administradora |
| --- | --- | --- | --- | --- | --- | --- |
| Criar visita para a própria unidade | ✔ própria unidade | ✔ (walk-in) | ✔ | ✖ | ✖ | ✖ |
| Listar visitas do conjunto | ✔ própria unidade | ✔ | ✔ | ✔ (turno ativo, D-M3-8) | ✖ | ✖ |
| Check-in e check-out | ✖ | ✔ | ✔ | ✖ (Q-11 aberta: a matriz assume só leitura) | ✖ | ✖ |
| Escalar incidente de visitante (US-7) | ✖ | ✔ (motivo) | ✖ | ✖ | ✖ | ✖ |
| Revogar autorização | ✔ própria visita, só em `planned` (RN-16) | ✖ | ✔ (motivo) | ✖ | ✖ | ✖ |
| Apertura remota (E2) | ✖ | ✔ (motivo; estado atual do código: só `supervisor_seguridad`, seção 6) | ✔ (motivo; idem) | ✖ | ✖ | ✖ |
| Emitir / revogar credencial de visitante (E2, US-9) | ✔ / ✔ própria visita | ✔ / ✖ (D-M3-14) | ✔ / ✔ | ✖ | ✖ | ✖ |
| Ver bitácora | ✔ própria unidade | ✔ | ✔ | ✖ | ✔ só agregado (`GET /v1/porteria/visits/summary`, seção 6) | ✖ |
| Exportar visitantes (US-11) | ✖ | ✖ | ✔ (RN-15) | ✖ | ✖ | ✖ |
| Biometria de visitante | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |

Evidência parcial: `apps/api/src/modules/operations/handlers.ts:601-611` (`handleListVisitors`) permite a listagem só para `PORTERIA` ou `ADMIN_PH`; a matriz acima amplia a leitura ao residente e ao staff. Essas extensões são proposta, não código.

## 4. Histórias e regras de negócio

| ID | História | Fonte |
| --- | --- | --- |
| US-1 | Como residente, quero autorizar uma visita para uma data e horário, para que a portería a reconheça. | [modulo-control-acceso-hardware.md](../../product/modulo-control-acceso-hardware.md) (fluxo "Residente — invitar visitante") |
| US-2 | Como portero, quero registrar um visitante walk-in, para que a entrada fique na bitácora. | produto (fluxo "Portería — ingreso walk-in"); debate-cpo UX-D2 |
| US-3 | Como portero, quero registrar ingresso e saída, para que a bitácora reflita a presença. | debate-coo (bitácora OPS-WF02) |
| US-4 | Como portero, quero ver a lista do meu turno, para atender rapidamente. | código existente: `apps/web/src/features/porteria/pages/PorteriaPage.tsx:52-53` (colunas) e `apps/web/src/api/operations.ts:70-71` (`fetchVisitors`) |
| US-5 | Como admin PH, quero revogar um acesso, para encerrar uma autorização indevida. | produto (fluxo "Administrador — revocar acceso") |
| US-6 | Como residente, quero ver a timeline de visitas e paquetes da minha unidade. | [modulo-paqueteria-correspondencia.md](../../product/modulo-paqueteria-correspondencia.md); debate-coo R2 |
| US-7 | Como portero, quero escalar um incidente de visitante a seguridad, para que o caso vá à cola de M21. | debate-cso R5 (handoff "Escalar seguridad") |
| US-8 | Como portero, quero abrir a porta remotamente com motivo (E2), para atender emergência. | produto (capacidade "apertura remota con motivo" P1); [M12-iot-mqtt.md](M12-iot-mqtt.md) |
| US-9 | Como residente, quero emitir um QR para o visitante (E2), com TTL e revogação, para que ele entre sem chamar a portería. | produto; [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md); entidade `visit_credentials` (seção 5) |
| US-10 | Como portero offline, quero registrar entradas sem perder dados, para que a sincronização não duplique visitantes. | debate-coo R5 (sync offline duplica visitantes) |
| US-11 | Como admin PH, quero exportar a lista de visitantes, para atender auditoria, com trilha do que foi exportado. | produto (matriz §3); C-4; revisão de privacidade do CISO (exportação restrita a `admin_ph`) |

Regras de negócio:
- RN-1: nome e documento do visitante são obrigatórios em walk-in; sem eles, a API retorna 400 `document_required` e o banco recusa a linha por CHECK (seção 5). O registro é manual (documento e nome), sem leitura biométrica (D-6). Leitura da cédula no dispositivo (PDF417, MRZ, QR) está proposta na revisão de privacidade do CISO ([revisao-privacidade-m3-porteria.md](../../seguranca/revisao-privacidade-m3-porteria.md), achado P1) e não é habilitada por esta spec: depende da decisão do CEO sobre leitura opcional (Q-16). Se habilitada, vale a regra do CISO: o payload bruto nunca sai do dispositivo, a API rejeita com 400 qualquer campo fora do esquema (`raw`, `rh`, `minutiae`, `birth_date`) e a digitação manual segue como alternativa. Tipo de documento aceito por `country_code` (CO: [PENDENTE-ASESOR]); texto de autorização do visitante (Ley 1581) e base legal do registro: provisório, confirmar com asesor [PENDENTE-ASESOR] (D-6). Fonte: debate-cso R4.
- RN-2: toda autorização tem `valid_to`. REGRA ÚNICA DE REFERÊNCIA (D-M3-15): a janela de autorização, a aceitação do check-in e a expiração usam todas o mesmo instante, `occurred_at` do pedido (relógio do dispositivo, aceito se `occurred_at` <= `recorded_at` do servidor; senão 400 `validation`; sem o campo vale o relógio do servidor), e o resultado do check-in depende só de `occurred_at` e do estado `revoked`/`checked_in`/`checked_out`, nunca do momento em que o job `visit-expiry` rodou. Um visitante só faz check-in se `valid_from <= occurred_at < valid_to`: antes de `valid_from` o check-in é recusado com 409 `visit_not_yet_valid` (nada é gravado e a visita segue como está); em `occurred_at >= valid_to` é recusado com 409 `visit_expired`. O estado `expired` é uma projeção gravada pelo job com o relógio do servidor (evento `expired` e `VisitExpired` via outbox) e NÃO impede um check-in cujo `occurred_at` esteja na janela: visita `expired` com `occurred_at` em `[valid_from, valid_to)` aceita o check-in (transição `expired` → `checked_in`, seção 5), mantendo o evento `expired` na timeline. Se o job ainda não rodou e `occurred_at >= valid_to`, a tentativa de check-in grava `expired` em transação própria que FAZ COMMIT antes de responder 409 `visit_expired` (única exceção a "nada é gravado" da RN-14). Visita `revoked` recusa o check-in com 409 `visit_invalid_state` mesmo que `occurred_at` seja anterior à revogação (a revogação vence). Fonte: produto (capacidade "visitante temporal auto-expira" P1). Duração padrão não definida (Q-8, aberta).
- RN-3: revogação e escalado exigem motivo textual (400 `reason_required`); apertura remota exige motivo textual (400 `reason_required`, `apps/api/src/access/door-unlock-rules.ts:37,40`; asserido em `door-unlock-http.test.ts:119`). Todos os códigos de erro de M3 são snake_case, como o wire do código existente. Fonte: [M12-iot-mqtt.md](M12-iot-mqtt.md) (critério de aceite) e produto ("con motivo").
- RN-4: a bitácora é append-only. Correção é evento compensatório, nunca UPDATE ou DELETE. Fonte: produto ("bitácora inmutable").
- RN-5: biometria de visitante desligada por padrão; nenhum template biométrico é armazenado no PostgreSQL do GestiaPH; só registro manual de documento e nome (D-6, decidida). Base legal: provisório, confirmar com asesor [PENDENTE-ASESOR]. Fonte: produto ("Biometría: off por defecto (G-DPA-BIO)"); debate-cso R4 (templates on-device).
- RN-6: o `client_event_id` (uuid gerado no dispositivo, inclusive offline) é a chave de idempotência dos eventos de acesso de M3 (criar visita, walk-in, check-in, check-out, revogar, escalar, criar e liberar expediente, emitir e revogar credencial) e é a chave de idempotência por tenant: unicidade em `(coproperty_id, client_event_id)` em `visit_events`, que é a FONTE ÚNICA de replay (nenhuma outra tabela guarda `client_event_id`). Como `event_store.event_id` é UNIQUE global (`apps/api/db/migrations/0004_event_store.sql:15`), o `event_id` gravado é derivado do par: UUID v5 com namespace literal `b3f6a4c2-7e19-4d58-a1c0-5f2e9d8b6a37` e nome = `coproperty_id` + `:` + `client_event_id`, ambos em minúsculas no formato canônico com hífens, codificação UTF-8, sem espaços (D-M3-5); vetor de teste: coproperty `11111111-1111-4111-8111-111111111111` e client `22222222-2222-4222-8222-222222222222` resultam em `ec73a0df-bfe3-506d-ab20-d49cc346c765`; de modo que o mesmo `client_event_id` em outro tenant não colide nem revela existência (D-14). O mesmo `client_event_id` com o mesmo payload gera um único registro e devolve o original (200; 202 em escalar). Precedência em toda rota de escrita de visita (criar, check-in, check-out, revoke, escalate, emitir e revogar credencial): o servidor consulta `(coproperty_id, client_event_id)` ANTES de validar a transição e compara com o evento gravado: ação (`type`), `visit_id` alvo (o `:id` do path), `target_id` (o `:hold_id` ou `:credential_id` do path, quando houver) e `request_hash`. O `action` é o valor do campo `type` do evento (`created`, `checked_in`, `checked_out`, `revoked`, `escalated`, `hold_placed`, `hold_released`, `credential_issued`, `credential_revoked`); `visit_id` e `target_id` ausentes entram no objeto como JSON `null` (`visit_id` é `null` só em `created`, que ainda não tem visita; `target_id` é `null` sem alvo de hold ou credencial). O `request_hash` é o SHA-256 (hex) da serialização JSON canônica (chaves em ordem lexicográfica, sem espaços, UTF-8) do objeto `{"action", "visit_id", "target_id", "body"}`, em que `body` contém só os campos de entrada da rota, com os opcionais ausentes omitidos (não `null`) e `client_event_id` excluído. Ordem de avaliação em toda rota de escrita: (1) autenticação e tenant; (2) papel, 403 `forbidden_role`; (3) existência e escopo do alvo, 404; (4) validação do corpo, 400; (5) consulta de replay, 200 ou 409 `client_event_id_conflict`; (6) regra de estado e janela, 409. Assim um replay de quem perdeu a permissão recebe 403 e um replay com corpo inválido recebe 400. Replay idêntico (mesma ação, mesmo `visit_id`, mesmo `target_id`, mesmo hash) = resultado original, sem novo evento e sem 409 de estado; qualquer diferença (corpo, ação, `visit_id` ou `target_id`) com o mesmo `client_event_id` = 409 `client_event_id_conflict` sem nenhum efeito sobre o novo alvo; só um `client_event_id` novo em estado inválido gera 409 `visit_invalid_state`. Isso permite que o sync offline (US-10) reenvie um check-in já aplicado sem erro. Exceção: o replay da emissão de credencial devolve 200 SEM `qr_payload`, porque o segredo nunca é gravado (RN-17); o resultado "original" é só `credential_id` e `expires_at`. Limite: a apertura remota NÃO usa `client_event_id`; ela exige `Idempotency-Key` por decisão do CEO (M12 D-11, 2026-12-10), que D-14 não revoga. `Idempotency-Key` também permanece obrigatória na escrita financeira. Fonte: debate-coo R5.
- RN-7: a portería não bloqueia visitante por mora de unidade; não existe vínculo M8→M3 (D-12, decidida: padrão mais seguro). Validade legal: provisório, confirmar com asesor [PENDENTE-ASESOR] (sem gate canônico próprio, §2). Fonte: debate-coo R1 (decisão 4).
- RN-8: aviso de chegada ao residente sai por evento `VisitorArrived` via outbox, nunca por publicação direta de canal. Fonte: [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) (L19).
- RN-9 (fonte do padrão: [resolucoes-juridicas-retencao-2026-12-10.md](../../programa/resolucoes-juridicas-retencao-2026-12-10.md) L24-29): retenção de documento e metadados de visitante (D-7 fala também em foto; M3 não coleta foto, ver seção 5) é configurável por `coproperty_id`, com padrão de 90 dias contados do check-out (ou, se a visita nunca teve check-out, de `valid_to` ou da revogação), marco proposto pela revisão do CISO e por D-M3-7; registros vinculados a incidente, reclamação ou processo ficam retidos ("expediente", implementado como `visit_legal_holds`, seção 5) até o encerramento mais o prazo de prescrição aplicável (D-7). O job de retenção consulta `visit_legal_holds`: não anula a visita que tenha retenção aberta (`released_at` nulo) nem com `retain_until` no futuro. O `retain_until` é um instantâneo calculado no `release` (`released_at` + `hold_prescription_days` vigente nesse momento); mudar `hold_prescription_days` depois não altera holds já liberados. Hold em visita já anulada (`anonymized_at` preenchido) não é aceito: 409 `visit_anonymized`. A anulação também troca por `[anonimizado]` o `reason` dos `visit_events` da visita, porque o motivo é texto livre e pode conter dado pessoal; a UI e a validação orientam a não digitar nome nem documento (máximo de 280 caracteres, 400 `validation` acima). Essa é a única exceção a RN-4, feita pela função `visits_anonymize` (seção 5). O padrão de 90 dias é escolha provisória de produto, não exigência legal: provisório, confirmar com asesor [PENDENTE-ASESOR] (política, exceções e prazos). O job ANULA nome e documento e mantém a linha anônima (seção 5; `visit_events.visit_id` impede o delete). A revisão do CISO propõe ainda faixa de 30 a 180 dias por copropiedad e número de documento cifrado com AES-256-GCM e blind index HMAC; são propostas pendentes de decisão do CEO, não regras desta spec.
- RN-10: a franja horária de aviso ao residente fora do horário comercial é regra por `country_code`, guardada como dado em `jurisdiction_rule` (`docs/specs/data-model.md:60`); o valor da franja é [PENDENTE-ASESOR] (Q-6, G-LEGAL-COMMS-HORARIO). Enquanto não houver franja configurada para o `country_code`, o aviso fora do horário comercial não é enviado (comportamento restritivo).
- RN-11: placas de veículo em visita estão fora do escopo; nenhuma coluna, campo ou rota de placa (D-16, minimização; regra mais restritiva até o asesor). Menores de idade: [PENDENTE-ASESOR] (Q-7, aberta). Validade legal: provisório, confirmar com asesor [PENDENTE-ASESOR].
- RN-12: regras de documento, retenção, aviso e fuso são dado por `country_code`; `CO` é a única implementação hoje. Fonte: [README de módulos](README.md) (seção Jurisdição). Expansão LatAm exceto Brasil (fora do sistema, D-O1) exige ADR própria.
- RN-13: lista negra de visitantes não é implementada; o recurso fica desativado e fora da produção até validação expressa de base legal, finalidade, acesso e prazo de revisão (D-13, provisório, confirmar com asesor [PENDENTE-ASESOR]).
- RN-14: transições de estado da visita seguem a tabela da seção 5; qualquer outra transição retorna 409 `visit_invalid_state` e nada é gravado, exceto a gravação de `expired` da RN-2 (que faz commit antes do 409 `visit_expired`). O estado `expired` é a única exceção a "estado final": só admite `checked_in` pela regra de `occurred_at` da RN-2.
- RN-15: exportação de visitantes é só do `admin_ph`, gera evento de auditoria, mostra só os 4 últimos dígitos do documento e inclui apenas linhas ainda dentro do prazo de retenção (RN-9: nunca linhas já anuladas, `anonymized_at` não nulo) (C-4; revisão do CISO).
- RN-16: o residente revoga só a própria visita (`host_user_id` = ele) e só em `planned`; o `admin_ph` revoga qualquer visita em `planned`. Visita em `checked_in` não se revoga: faz-se check-out.
- RN-17: credencial de visitante (E2): `expires_at` = o menor entre `visits.valid_to` e `issued_at` + `ttl_seconds` pedido; só se emite para visita `planned` ou `checked_in`; revogar ou expirar a visita revoga as credenciais ativas; o segredo do QR nunca é gravado, só `token_hash`; o QR é exibido uma vez na emissão. Gated por G-HW-OEM.
- RN-18 (US-1): o residente só autoriza visita para unidade em que tem `unit_membership` ativo (`docs/specs/data-model.md:25`); em `unit_id` alheia a API retorna 403 `forbidden_role` e nada é gravado.
- RN-19 (US-4): a lista do turno devolve as visitas `planned` cuja janela `valid_from`–`valid_to` cruza a janela de turno (`shift_start`–`shift_end` de `coproperty_visit_settings`, no fuso do `country_code`, D-M3-8) e as `checked_in`; `porteria` e `admin_ph` leem sempre (sem janela configurada a lista é a dos estados `planned` e `checked_in` do dia); `vigilancia` lê só dentro da janela e, sem janela configurada, recebe 403 `forbidden_role`.
- RN-20 (US-6): a timeline do residente cobre só as visitas das unidades em que ele tem `unit_membership` ativo e lista eventos sem documento completo nem `reason` de outro autor além do próprio; visita fora do escopo (outra unidade ou outro tenant) devolve 404 `visit_not_found`, idêntico a inexistente. `porteria` e `admin_ph` leem a timeline de qualquer visita do tenant.
- RN-21: a lista `GET /v1/porteria/visits` do residente devolve só as visitas das unidades em que ele tem `unit_membership` ativo, nos estados e período pedidos, sem documento completo; `porteria` e `admin_ph` veem o tenant inteiro; `vigilancia` segue RN-19; visitas de outra unidade ou tenant nunca aparecem (0 itens, sem erro).

## 5. Modelo de dados

Todas as tabelas abaixo são planejadas: `visits`, `visit_events` e as de E2 não existem em `apps/api/db/migrations/` (a migration `0013_operations_tenant_tables.sql` cria só `visitor_log`; a role da aplicação tem só SELECT em `visitor_log`, `apps/api/src/tenant/cross-tenant-probes-g3.test.ts:7`). Chave de tenant: `coproperty_id` em todas. RLS obrigatória conforme ADR-001 (L39).

`visits` (planejada)

| Coluna | Tipo | Nulo | PII | Observação |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| country_code | char(2) | não | não | ISO 3166-1 alpha-2; `CO` hoje; chave de regra de documento, retenção e fuso |
| unit_id | uuid | não | não | unidade anfitriã |
| host_user_id | uuid | sim | não | residente anfitrião; obrigatório em `pre_registered` (o próprio residente, ou o residente da `unit_id` informado pelo `admin_ph`, validado contra a unidade); nulo em walk-in |
| visitor_name | text | não | sim | registro manual (D-6); após a retenção recebe o texto fixo `[anonimizado]` |
| visitor_document_type | text | sim | sim | obrigatório em walk-in (RN-1) |
| visitor_document_number | text | sim | sim | cifrado em repouso (proposta CSO) |
| kind | enum (`pre_registered`, `walk_in`) | não | não | |
| status | enum (`planned`, `checked_in`, `checked_out`, `expired`, `revoked`) | não | não | |
| valid_from | timestamptz | não | não | `America/Bogota` na exibição |
| valid_to | timestamptz | não | não | RN-2 |
| checked_in_at | timestamptz | sim | não | |
| checked_out_at | timestamptz | sim | não | |
| anonymized_at | timestamptz | sim | não | instante da anulação de nome e documento pelo job de retenção (RN-9); nulo enquanto os dados existem |
| started_at | timestamptz | sim | não | só walk-in: instante em que a portería abre o registro, no relógio do dispositivo (aceito se <= `recorded_at`; relógio do SLA de D-1; vale offline) |
| created_at | timestamptz | não | não | |

Restrição de documento (RN-1): `CHECK (kind <> 'walk_in' OR anonymized_at IS NOT NULL OR (visitor_document_type IS NOT NULL AND visitor_document_number IS NOT NULL))`, `CHECK (kind <> 'walk_in' OR started_at IS NOT NULL)` e `CHECK (kind <> 'pre_registered' OR (started_at IS NULL AND host_user_id IS NOT NULL))`, para que nenhum caminho fora do handler crie walk-in sem documento. Em walk-in, `valid_from` é igual a `started_at` e `valid_to` é enviado pela portería, com teto de 24 h após `valid_from` (D-M3-1); acima disso, 400 `valid_to_too_far`. `started_at` é obrigatório em walk-in.

Transições de estado (RN-14):

| De | Para | Gatilho | Quem |
| --- | --- | --- | --- |
| `planned` | `checked_in` | check-in com `valid_from <= agora < valid_to` | `porteria`, `admin_ph` |
| `planned` | `revoked` | revogação com motivo (RN-16) | `admin_ph`; residente na própria visita |
| `planned` | `expired` | `agora >= valid_to` | job `visit-expiry` ou tentativa de check-in (RN-2) |
| `checked_in` | `checked_out` | check-out | `porteria`, `admin_ph` |
| `checked_in` | `expired` | não existe; permanência em `checked_in` até o check-out | |
| `expired` | `checked_in` | check-in com `valid_from <= occurred_at < valid_to` (RN-2, D-M3-15); evita que o momento do job mude o resultado | `porteria`, `admin_ph` |
| `checked_out`, `revoked` | qualquer | proibido, estados finais | |
| `expired` | outros | proibido | |

Check-out de `planned`, check-in duplicado e revogação de `checked_in` retornam 409 `visit_invalid_state`.

Sem coluna de placa de veículo (D-16) e sem coluna de template biométrico (D-6). Retenção: `retention_days` mora em `coproperty_visit_settings` (abaixo; `integer`, padrão 90, D-7; provisório, confirmar com asesor [PENDENTE-ASESOR]). A retenção ANULA, não apaga: o job zera `visitor_document_type` e `visitor_document_number`, troca `visitor_name` por `[anonimizado]` e grava `anonymized_at`; a linha de `visits` permanece porque `visit_events.visit_id` a referencia por FK e a bitácora é append-only (RN-4); `DELETE` de `visits` não existe. Por isso a role da aplicação tem `GRANT UPDATE` em `visits` somente nas colunas `status`, `checked_in_at`, `checked_out_at`, `visitor_name`, `visitor_document_type`, `visitor_document_number` e `anonymized_at` (nunca em `id`, `coproperty_id`, `country_code`, `unit_id`, `host_user_id`, `kind`, `valid_from`, `valid_to`, `started_at`, `created_at`), e um gatilho `visits_guard` rejeita (exceção) qualquer mudança de `visitor_*` que não seja a anulação (`anonymized_at` passa de nulo para preenchido, com os valores da anulação) e qualquer `status` fora da tabela de transições (RN-14). A anulação roda pela função `visits_anonymize(visit_id)` (SECURITY DEFINER), que atualiza `visits` e troca o `reason` dos `visit_events` da visita; ela é o único caminho que altera `visit_events`. Fora dela, nenhum `UPDATE` nem `DELETE` em `visit_events`, e nenhum `DELETE` em `visits`. M3 não coleta foto de visitante nem cópia do documento (revisão do CISO; não há coluna de foto); se algum dia houver, o mesmo prazo se aplica; registro vinculado a incidente, reclamação ou processo é protegido por `visit_legal_holds` e não expira até encerramento mais prescrição (D-7).

Índices e unicidade: `visits (coproperty_id, status, valid_to)`; `visit_events` unicidade `(coproperty_id, client_event_id)` quando não nulo (fonte única de replay, RN-6) e índice `(coproperty_id, visit_id, occurred_at)`; `visit_legal_holds` unicidade `(coproperty_id, visit_id, case_type, case_ref)`; `visit_credentials` unicidade `(coproperty_id, token_hash)` e índice `(coproperty_id, visit_id, status)`. O `event_id` gravado no `event_store` é o UUID v5 derivado de `(coproperty_id, client_event_id)` (RN-6, D-M3-5). A consulta de repetição roda sob RLS do tenant: um `client_event_id` de outro tenant é tratado como inexistente.

`coproperty_visit_settings` (planejada; uma linha por copropiedad)

| Coluna | Tipo | Nulo | PII | Observação |
| --- | --- | --- | --- | --- |
| coproperty_id | uuid | não | não | PK, tenant, RLS |
| country_code | char(2) | não | não | ISO 3166-1 alpha-2; define fuso da janela de turno |
| retention_days | integer | não | não | padrão 90 (D-7), `CHECK (retention_days > 0)`; provisório, confirmar com asesor [PENDENTE-ASESOR] |
| hold_prescription_days | integer | sim | não | dias de retenção adicional após o encerramento de um expediente (`visit_legal_holds.released_at` + este valor = `retain_until`); nulo = o expediente não expira (restritivo) até o asesor fixar o prazo de prescrição [PENDENTE-ASESOR] |
| shift_start | time | sim | não | início da janela de turno (D-M3-8); nulo = sem janela configurada |
| shift_end | time | sim | não | fim da janela de turno (D-M3-8); pode ser menor que `shift_start` para turno que cruza a meia-noite |
| updated_at | timestamptz | não | não | |

Sem `shift_start` e `shift_end`, `vigilancia` não lê visitas (403 `forbidden_role`). A role da aplicação tem `SELECT`, `INSERT` e `UPDATE` só nas colunas `retention_days`, `hold_prescription_days`, `shift_start`, `shift_end` e `updated_at` (nunca em `coproperty_id` nem `country_code`); a escrita vem da rota `PUT /v1/porteria/settings` (seção 6, só `admin_ph`). Mudar `retention_days` vale para a contagem dali em diante (o job lê o valor vigente na execução).

`visit_legal_holds` (planejada; "expediente" da RN-9)

| Coluna | Tipo | Nulo | PII | Observação |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| country_code | char(2) | não | não | ISO 3166-1 alpha-2 |
| visit_id | uuid | não | não | FK `visits.id` |
| case_type | enum (`incident`, `claim`, `process`) | não | não | |
| case_ref | text | não | não | referência do caso, sem dado pessoal: em `incident`, o `visit_events.id` do evento `escalated` que originou o hold (conhecido no momento da escrita); em `claim` e `process`, a referência informada pelo `admin_ph` |
| placed_by | uuid | não | não | usuário que registrou |
| placed_at | timestamptz | não | não | |
| released_at | timestamptz | sim | não | encerramento do caso |
| retain_until | date | sim | não | instantâneo calculado no `release`: `released_at` + `hold_prescription_days` vigente; nulo com `released_at` preenchido e settings sem prazo = não expira |

O `escalate` cria automaticamente um hold `incident` com `case_ref` = `visit_events.id` do evento `escalated`; o id que M21 devolve em `VisitorEscalationAcknowledged` não é usado como chave. O `admin_ph` registra `claim` ou `process` e encerra qualquer hold pelas rotas da seção 6.

Permissões: `INSERT` e `SELECT`; `UPDATE` só nas colunas `released_at` e `retain_until`; nenhum `DELETE`. O gatilho `holds_guard` rejeita `released_at` que não passe de nulo para preenchido uma única vez e `retain_until` diferente de `released_at` + `hold_prescription_days` (ou nulo sem prazo).

`visit_credentials` (E2, planejada; US-9, RN-17)

| Coluna | Tipo | Nulo | PII | Observação |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| country_code | char(2) | não | não | ISO 3166-1 alpha-2 |
| visit_id | uuid | não | não | FK `visits.id` |
| kind | enum (`qr`, `oem_credential`) | não | não | |
| vendor | text | sim | não | fabricante, só em `oem_credential` (ADR-004) |
| token_hash | text | não | não | hash do segredo; o segredo nunca é gravado |
| status | enum (`active`, `expired`, `revoked`) | não | não | |
| issued_at | timestamptz | não | não | |
| expires_at | timestamptz | não | não | RN-17 |
| revoked_at | timestamptz | sim | não | |

Permissões: `INSERT` e `SELECT`; `UPDATE` só nas colunas `status` e `revoked_at`; nenhum `DELETE`. O gatilho `credentials_guard` aceita apenas `active` → `revoked` ou `active` → `expired` (estados finais), exige `revoked_at` preenchido se e somente se `status` = `revoked`, e rejeita qualquer mudança de `token_hash`, `expires_at`, `visit_id` ou `kind`.

`visit_events` (planejada, append-only)

| Coluna | Tipo | Nulo | PII | Observação |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| country_code | char(2) | não | não | ISO 3166-1 alpha-2; `CO` hoje |
| visit_id | uuid | não | não | FK `visits.id` |
| type | enum (`created`, `checked_in`, `checked_out`, `revoked`, `expired`, `escalated`, `hold_placed`, `hold_released`, `credential_issued`, `credential_revoked`) | não | não | |
| target_id | uuid | sim | não | `hold_id` ou `credential_id` alvo da ação, quando houver (RN-6) |
| request_hash | text | sim | não | SHA-256 hex da serialização canônica `{action, visit_id, target_id, body}` (RN-6); base da comparação de replay |
| actor_user_id | uuid | sim | não | |
| reason | text | sim | sim | texto livre até 280 caracteres, obrigatório em `revoked` e `escalated` (RN-3; a apertura remota não é evento de visita, vai para o `event_store` como `access.door_command.requested.v1`, seção 7); pode conter dado pessoal digitado, por isso a anulação o troca por `[anonimizado]` (RN-9) |
| client_event_id | uuid | sim | não | RN-6; nulo nos eventos dos jobs; unicidade com `coproperty_id` quando não nulo |
| occurred_at | timestamptz | não | não | relógio do dispositivo quando enviado (<= `recorded_at`), senão do servidor (D-M3-15) |
| recorded_at | timestamptz | não | não | relógio do servidor |

Permissão planejada: `INSERT` e `SELECT`; sem `UPDATE` e sem `DELETE` para a role da aplicação (RN-4), com a única exceção da função `visits_anonymize` (RN-9).

`access_devices`, `access_events`, `access_sync_jobs` (E2, planejadas; RLS e teste cross-tenant em T-2 d, detalhe em [M12-iot-mqtt.md](M12-iot-mqtt.md) e [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md)): `access_events` com unicidade `(device_id, vendor_event_id)`; `access_sync_jobs` com estados `pending`, `in_progress`, `succeeded`, `failed`, `dead_letter`. Todas carregam `coproperty_id` e `country_code`.

Tabla existente: `visitor_log` (`apps/api/src/db/schema.ts:1126`) con `id`, `coproperty_id`, `visitor_name`, `checked_in_at` y RLS; tipo `VisitorLog` en `apps/api/src/modules/operations/store.ts:105`. No tiene documento, ventana de validez ni estado; no sirve de modelo para la tabla final.

## 6. API e contratos

Existente (fixture):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/porteria/visitors` | `porteria`, `admin_ph` | nenhuma | `200 {items}` | `403 forbidden_role` (`handlers.ts:607-609`) |

Evidência: rota em `apps/api/src/app.ts:451-452`; descoberta em `app.ts:248`; handler `handleListVisitors` em `apps/api/src/modules/operations/handlers.ts:601-611`.

Planejado (E1):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| POST | `/v1/porteria/visits` | residente (própria unidade), `porteria`, `admin_ph` | `unit_id`, `visitor_name`, `document_type?`, `document_number?`, `kind?`, `started_at?`, `valid_from?`, `valid_to`, `host_user_id?`, `client_event_id`. `kind` é derivado do papel: residente = `pre_registered` (`host_user_id` = o residente), `porteria` = `walk_in`; `admin_ph` envia `kind` obrigatório e, em `pre_registered`, `host_user_id` (residente da `unit_id`; senão 400 `validation`); qualquer outra combinação é 403 `forbidden_role`. `started_at` é obrigatório em `walk_in` e proibido em `pre_registered`. `valid_from` omitido = `started_at` em walk-in e o instante do servidor em `pre_registered`; `started_at` é do relógio do dispositivo, aceito se <= `recorded_at` (senão 400 `validation`) | `201` visita; repetição idêntica: `200` com o original | `400 document_required` (walk-in sem documento, RN-1); `400 valid_to_too_far` (walk-in com `valid_to` acima de `valid_from` + 24 h, D-M3-1); `400 validation` (inclui `started_at` ausente em walk-in, `valid_to` <= `valid_from`, campo de placa, biometria ou payload bruto, D-16, D-6, RN-1); `403 forbidden_role` (inclui residente em unidade alheia); `409 client_event_id_conflict` (RN-6) |
| POST | `/v1/porteria/visits/:id/check-in` | `porteria`, `admin_ph` | `occurred_at?`, `client_event_id` | `200` visita | `404 visit_not_found`; `409 visit_not_yet_valid` (`occurred_at` < `valid_from`, RN-2); `409 visit_invalid_state` (`client_event_id` novo e visita já `checked_in`, `checked_out` ou `revoked`; `expired` só dá este erro se `occurred_at` estiver fora da janela, caso em que o erro é `visit_expired`); `409 visit_expired` (RN-2; a gravação de `expired` faz commit); `409 client_event_id_conflict` (corpo, ação ou `:id` diferentes do gravado); replay idêntico: `200` com o resultado original, sem novo evento (RN-6) |
| POST | `/v1/porteria/visits/:id/check-out` | `porteria`, `admin_ph` | `occurred_at?`, `client_event_id` | `200` visita | `404 visit_not_found`; `409 visit_invalid_state` (`client_event_id` novo e origem diferente de `checked_in`); `409 client_event_id_conflict`; replay idêntico: `200` com o original |
| POST | `/v1/porteria/visits/:id/revoke` | `admin_ph`; residente (só a própria visita, RN-16) | `reason`, `occurred_at?`, `client_event_id` | `200` visita | `400 reason_required` (RN-3); `403 forbidden_role` (porteria, vigilancia); `404 visit_not_found` (inclui residente em visita de outra unidade, mesma resposta da timeline, sem revelar existência); `409 visit_invalid_state` (`client_event_id` novo e origem diferente de `planned`); `409 client_event_id_conflict`; replay idêntico: `200` com o original |
| POST | `/v1/porteria/visits/:id/escalate` | `porteria` | `reason`, `occurred_at?`, `client_event_id` | `202`; replay idêntico: `202` com o original | `400 reason_required`; `403 forbidden_role`; `404 visit_not_found`; `409 visit_anonymized` (visita já anulada, RN-9); `409 client_event_id_conflict`; grava `escalated`, cria o hold `incident` (`case_ref` = id desse evento) e emite `VisitorEscalated` para a cola de M21 (US-7) |
| GET | `/v1/porteria/visits/:id/timeline` | residente (própria unidade), `porteria`, `admin_ph` | nenhuma | `200` eventos de `visit_events` | `404 visit_not_found` (fora do tenant ou fora da própria unidade do residente; a resposta é idêntica nos dois casos, sem revelar existência) |
| POST | `/v1/porteria/visits/:id/legal-holds` | `admin_ph` | `case_type` (`claim` ou `process`), `case_ref`, `client_event_id` | `201` hold; replay idêntico: `200` | `400 validation`; `403 forbidden_role`; `404 visit_not_found`; `409 visit_anonymized` (RN-9); `409 client_event_id_conflict` (corpo, ação ou `:id` diferentes do gravado) |
| POST | `/v1/porteria/visits/:id/legal-holds/:hold_id/release` | `admin_ph` | `client_event_id` | `200` hold com `released_at` e `retain_until` | `403 forbidden_role`; `404 visit_not_found` (visita ou `:hold_id` inexistente no tenant); `409 hold_already_released`; `409 client_event_id_conflict` (corpo, ação, `:id` ou `:hold_id` diferentes do gravado); replay idêntico: `200` com o original |
| GET | `/v1/porteria/visits/summary` | `consejero` (`apps/api/src/auth/roles.ts:16`), `admin_ph` | período | `200` contagens por dia e `status`, sem nome nem documento | `403 forbidden_role` |
| GET | `/v1/porteria/visits/export` | `admin_ph` | filtros de período | `200` arquivo | `403 forbidden_role`; gera evento de auditoria |
| GET | `/v1/porteria/settings` | `admin_ph` | nenhuma | `200` `retention_days`, `hold_prescription_days`, `shift_start`, `shift_end` | `403 forbidden_role` |
| PUT | `/v1/porteria/settings` | `admin_ph` | `retention_days`, `hold_prescription_days?`, `shift_start?`, `shift_end?` | `200` settings | `400 validation` (`retention_days` <= 0, horas inválidas); `403 forbidden_role` |
| GET | `/v1/porteria/visits` | residente (própria unidade), `porteria`, `admin_ph`, `vigilancia` (turno ativo, D-M3-8) | período, `status` | `200 {items}` | `403 forbidden_role` (vigilancia fora do turno) |

Planejado (E2, gated por G-HW-OEM e D5):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| POST | `/v1/access/doors/:id/unlock` | `supervisor_seguridad` (PR 1, `apps/api/src/access/door-unlock-handlers.ts`; `porteria` e `admin_ph` pendentes, M12 Q-3) | `reason`; header `Idempotency-Key` (obrigatório, M12 D-11) | `201` `{ command_id, status: "queued" }`; repetição com a mesma chave: `200` com o mesmo corpo | `400 idempotency_key_required` (`door-unlock-rules.ts:25`); `400 invalid_idempotency_key` (`:26`); `400 reason_required` (RN-3); `403 forbidden_role`; `404 door_not_found` (id que não é UUID); `409 idempotency_key_reused` (mesma chave, outra porta ou outro motivo). `503 device_unreachable` fica para a PR do broker |
| POST | `/v1/porteria/visits/:id/credentials` | residente (própria visita), `porteria`, `admin_ph` | `kind`, `ttl_seconds?`, `client_event_id` | `201` `{ credential_id, expires_at, qr_payload }` (payload exibido uma vez); replay idêntico: `200` `{ credential_id, expires_at }` sem o payload (exceção da RN-6) | `400 ttl_invalid` (`ttl_seconds` <= 0); `403 forbidden_role`; `404 visit_not_found`; `409 visit_invalid_state` (visita fora de `planned` ou `checked_in`); `409 client_event_id_conflict` (corpo, ação ou `:id` diferentes do gravado) |
| POST | `/v1/porteria/visits/:id/credentials/:credential_id/revoke` | residente (própria visita), `admin_ph` | `client_event_id` | `200` credencial `revoked` | `403 forbidden_role` (`porteria`); `404 visit_not_found` (visita ou `:credential_id` inexistente ou alheia ao residente); `409 credential_not_active`; `409 client_event_id_conflict` (corpo, ação, `:id` ou `:credential_id` diferentes do gravado); replay idêntico: `200` com o original |
| POST | `/v1/webhooks/access/:vendor` | fornecedor (assinatura) | evento do OEM | `202` | `401` assinatura inválida; `200` se duplicado (dedupe) |

Limite de idempotência (D-14 e M12 D-11, ambas do CEO, 2026-12-10, sem contradição): os eventos de acesso de M3 (visitas e bitácora) usam `client_event_id`, com `event_id` derivado por tenant no `event_store` (D-M3-5); a apertura remota é ação com efeito físico e exige `Idempotency-Key`, como decide M12 D-11 e como o código já faz (`apps/api/src/access/door-unlock-http.test.ts`). D-14 não substitui nem revoga a chave da apertura remota. O comando fica registrado no event store como `access.door_command.requested.v1`; nenhuma publicação MQTT nesta PR. Não há rota de lista negra (D-13), de placa (D-16) nem de template biométrico (D-6).

## 7. Eventos

| Evento / tópico | Produtor | Consumidores | Payload mínimo | Entrega |
| --- | --- | --- | --- | --- |
| `VisitorArrived` | M3 | M6 (aviso), M4 (timeline), M14 (painel) | `visit_id`, `coproperty_id`, `unit_id`, `occurred_at` (sem nome ou documento) | outbox ([ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) L19) |
| `VisitorCheckedIn`, `VisitorCheckedOut`, `VisitorRevoked`, `VisitExpired` | M3 | M4, M14 | `visit_id`, `coproperty_id`, `occurred_at` | outbox |
| `VisitorEscalated` | M3 | M21 (cola de seguridad) | `visit_id`, `coproperty_id`, `reason` | outbox |
| `WalkinSlaExceeded` (proposta, D-M3-4) | M3 (job `walkin-sla-monitor`) | M14 (painel por sede) | `visit_id`, `coproperty_id`, `elapsed_seconds` (de `started_at` até `checked_in_at`, ou até agora se ainda sem check-in; limite de alerta de 3 min, D-1) | outbox |
| `VisitEscalationUnanswered` (proposta, D-M3-4) | M3 (job `escalation-monitor`) | fila SAC L2 de M33 (`runbook-porteria-mqtt.md`) | `visit_id`, `coproperty_id`, `waited_minutes` (30, D-8) | outbox |
| `VisitorEscalationAcknowledged` (proposta, D-M3-4) | M21 (cola de seguridad, ao assumir o caso) | M3 | `visit_id`, `coproperty_id`, `acknowledged_at` | outbox |
| `VisitsExported` (proposta, D-M3-12) | M3 (rota de export) | M34 (audit) | `coproperty_id`, `actor_user_id`, `period`, `row_count` (sem dado pessoal) | outbox |
| `VisitCredentialIssued`, `VisitCredentialRevoked`, `VisitCredentialExpired` (E2, proposta, D-M3-10) | M3 | M12 (sincroniza a credencial com o edge) | `credential_id`, `visit_id`, `coproperty_id`, `expires_at` | outbox |
| `access.door_command.requested.v1` (stream `access.door_command:{Idempotency-Key}`) | API de apertura remota (`apps/api/src/access/door-unlock-rules.ts:8,48`) | worker de M12 (publicação MQTT na PR do broker) | `command_id`, `door_id`, `reason` | `event_store`, sem MQTT na PR 1; chave `Idempotency-Key` (M12 D-11) |
| `gestiaph/{coproperty_id}/access/event/{device_id}` | edge (lector) | M12 | `vendor_event_id`, `door_id`, `occurred_at` | MQTT, ACL por tenant (E2) |
| `gestiaph/{coproperty_id}/access/command/{door_id}` | API (via worker; dono: M12/M3-7; nenhuma publicação MQTT na PR 1) | edge | comando e `command_id` | MQTT, publicado fora do request path (debate-dp) |
| `gestiaph/{coproperty_id}/access/health/{device_id}` | edge | M12 | estado do dispositivo | MQTT |
| `iot.broker.down` (dono: M12; M3 só consome o alerta) | monitor | M34 (audit), operação | `coproperty_id`, `occurred_at` | runbook P2 ([runbook-porteria-mqtt.md](../../ops/runbook-porteria-mqtt.md)) |

Tópicos MQTT (D-3, decidida): o tópico canónico é `gestiaph/{coproperty_id}/access/{event|command|health}/{id}`; `porteria/{gate_id}` está descartado porque quebra a ACL por prefixo `coproperty_id` (`infra/mqtt/provision-agent.sh:48`; ADR-004). Fonte: [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md) (L134-136).

Integrações (D-4): edge e ACL MQTT ficam sob INT-M25 e INT-M26; M25 (Convivencia) e M26 (Seguros) são domínio e o plano de integrações cita INT-*.

## 8. Requisitos não funcionais

- G-TENANT cumplido com ressalva do registro canônico (L19): ainda falta o teste A→B em `event_store`, de que depende a idempotência de M3 (T-6 e) cobre esse caso para M3).
- Tenant: `coproperty_id` em toda linha; RLS (ADR-001 L39); prefixo de tenant em tópicos MQTT (ADR-004); teste de fuga cruzada em CI como bloqueio de merge (job `tenant-rls`, `.github/workflows/ci.yml:199`).
- Auditoria: `visit_events` append-only (RN-4); toda apertura remota e export gera evento de auditoria (`iot.broker.down` e M34 para falhas).
- Retenção: configurável por `coproperty_id`, padrão de 90 dias contados do check-out (ou de `valid_to`/revogação sem check-out; D-M3-7), com exceção para registros em incidente, reclamação ou processo (D-7); provisório, confirmar com asesor [PENDENTE-ASESOR].
- Fuso: `America/Bogota` é valor de configuração da jurisdição `CO`, lido por `country_code`; armazenamento em `timestamptz`.
- Locale: textos ao usuário em es-CO (mensagens de erro da listagem em `apps/web/src/locales/es-CO.ts:91-92`; os demais textos de portería são planejados); locale também por `country_code`.
- Latência evento → UI: 5 s é meta de produto, não SLA nem promessa comercial (D-2). Nenhum p95 é declarado até medição reproduzível no lab H1 (evento→UI, modelo e firmware registrados) e acta assinada; provisório, confirmar com Integrações e CTO (C-2).
- Registro de visitante walk-in: meta de produto de menos de 2 min; 3 min é o limite operacional de alerta por sede (D-1).
- Jurisdição (`country_code = CO`, implementação atual):
  - Específico da Colômbia: Ley 1581 (autorização, finalidade, retenção e borrado do visitante; [PENDENTE-ASESOR]); tipos de documento aceitos (RN-1); horário de aviso (RN-10, G-LEGAL-COMMS-HORARIO); `America/Bogota`; es-CO.
  - Reaproveitável em outro país: modelo de visitas e bitácora append-only, RLS por tenant, outbox e contratos de evento, ACL MQTT por tenant, matriz de permissões e estados da visita.
  - Por país, como dado de regra (nunca constante no código): fuso, locale, tipos de documento, prazo de retenção, texto de autorização e franja de aviso. Esta spec não propõe código com constante de país.
  - Residência de dados e transferência internacional: `[PENDENTE-ASESOR]` por país (Q-14).
- Disponibilidade: SaaS 99,5 % mensal (debate-sd). Portería precisa de modo degradado: libreta física se o app não sincroniza (runbook P1).
- Escalado: sem resposta em 30 min, escala para SAC L2 (D-8, decidida; `docs/ops/runbook-porteria-mqtt.md:22`). A cifra de 4 h do debate-ccs está descartada.
- MQTT: sem conexão anônima em produção; TLS; credencial por edge agent; ACL deny-by-default (D5, ADR-004). Estado atual: `infra/mqtt/mosquitto.conf:5-10` escuta só na 8883 com TLS 1.2 e `allow_anonymous false`; credenciais por agente em `infra/mqtt/provision-agent.sh`; certificados de desenvolvimento em `infra/mqtt/gen-tls.sh` (não é a CA de produção).
- RPO 24 h e RTO 4 h (debate-sd, valores de proposta).

## 9. Estado real no repo (evidência)

| Item | Estado | Evidência |
| --- | --- | --- |
| Listagem de visitantes (`GET /v1/porteria/visitors`) | `parcial` | rota com checagem de papel e consulta ao banco em transação de tenant: `apps/api/src/app.ts:248,451-452`; `apps/api/src/modules/operations/handlers.ts:601-611`; `apps/api/src/modules/operations/store.ts:619-622` (`withTenantContext`) |
| Listado de visitantes persistido | `parcial` | `apps/api/src/db/schema.ts:1126` (`visitor_log`), `apps/api/src/modules/operations/store.ts:619` (`listVisitors`); semilla en `seedOperationsFixtures` (`store.ts:705-828`; inserta `visitor_log` en `:814` y también otras tablas de operaciones) |
| Store de dev E0 in-memory | `fixture` | `apps/api/src/tenant/dev-store.ts:3`; usuário de dev com papel `porteria` em `:43` |
| Papel `porteria` | `real` | `apps/api/src/auth/roles.ts:20` |
| Tela de visitantes | `parcial` | `apps/web/src/features/porteria/pages/PorteriaPage.tsx:52-53`; `apps/web/src/api/operations.ts:70-71` |
| Teste de listagem por `porteria` | `parcial` | `apps/api/src/modules/p0-p1-routes.test.ts:58-68` |
| Incidente de segurança por `porteria` (não é visitante) | `parcial` | `apps/api/src/modules/e2-operations-slice.test.ts:101` |
| Registro de visita, check-in/out, revogação | `spec-only` | sem rota em `apps/api/src/app.ts` |
| Tabelas `visits`, `visit_events` | `spec-only` | migrações em `apps/api/db/migrations/` (até `0100_payment_intents.sql`) não as criam; só `0013_operations_tenant_tables.sql:90` cria `visitor_log` |
| Broker MQTT com TLS, auth e ACL | `parcial` | `infra/mqtt/mosquitto.conf:5-10`; `infra/mqtt/provision-agent.sh:48`; `apps/api/src/tenant/mqtt-isolation.test.ts`, `apps/api/src/tenant/mqtt-cross-tenant.test.ts`; `compose.yaml:94` (`MQTT_BROKER`) não é lido por `apps/api/src/env.ts` |
| Origem `mqtt` em tarefas de trabalho | `fixture` | `packages/contracts/src/workforce.ts:11` (enum `source_type` de `workTask` aceita `"mqtt"`); não é mensagem de acesso e não há consumidor MQTT no código da API |
| Apertura remota PR 1 (`POST /v1/access/doors/:id/unlock`, `Idempotency-Key`, sem MQTT) | `parcial` | `apps/api/src/access/door-unlock-handlers.ts`, `door-unlock-rules.ts`, `door-unlock-http.test.ts`, `door-unlock-rules.test.ts` |
| `apps/access-agent/` | `spec-only` | não existe no repo |

## 10. Testes

Testes planejados; nenhum foi criado até esta spec.

| ID | Teste | Mapeia | Defeito que captura |
| --- | --- | --- | --- |
| T-1 | walk-in sem documento retorna 400 `document_required` | US-2, RN-1 | visitante sem identificação na bitácora |
| T-2 | (a) com `SET LOCAL` do tenant B, `SELECT` em `visits` e `visit_events` do tenant A retorna 0 linhas e `INSERT` com `coproperty_id` de A falha; (b) a API do tenant A não devolve nada do tenant B em nenhuma rota de leitura ou escrita: lista, timeline, `summary`, `export`, `legal-holds`, `release`, credenciais e `settings` (404 `visit_not_found` ou 0 itens, sem diferença observável entre id inexistente e id de outro tenant); (c) residente da unidade X não vê visita da unidade Y do mesmo tenant; (d) com `SET LOCAL` do tenant B, `SELECT`, `INSERT` e `UPDATE` em `coproperty_visit_settings`, `visit_legal_holds`, `visit_credentials`, `access_devices`, `access_events` e `access_sync_jobs` do tenant A retornam 0 linhas ou falham | ADR-001, US-6 | fuga cross-tenant e vazamento entre unidades ou entre tabelas de configuração e de acesso |
| T-3 | com relógio simulado: check-in com `occurred_at` em `valid_from - 1 s` retorna 409 `visit_not_yet_valid` e a visita segue `planned` sem evento; em `valid_from` exato é aceito; em `valid_to - 1 s` é aceito; em `valid_to` exato e depois retorna 409 `visit_expired` e a gravação de `expired` permanece após a resposta (commit); o horário é avaliado em `timestamptz`, independente do fuso de exibição; entrada que aceite check-in fora de `[valid_from, valid_to)` falha o teste | US-3, RN-2 | entrada fora da janela de autorização, nos dois extremos, ou erro de fronteira e de fuso |
| T-4 | visita revogada recusa check-in e gera `revoked` em `visit_events` | US-5, RN-4 | revogação sem rastro |
| T-5 | (a) `UPDATE` e `DELETE` em `visit_events` são negados à role da aplicação; só a função `visits_anonymize` altera `reason`; (b) `UPDATE` em `visits` das colunas `valid_to`, `valid_from`, `unit_id`, `kind`, `coproperty_id` e `host_user_id` falha (42501); `UPDATE` de `visitor_name` fora da anulação falha pelo gatilho `visits_guard`; `UPDATE` de `status` para transição fora de RN-14 falha; `DELETE` em `visits` é negado; (c) em `visit_legal_holds`, `UPDATE` de `case_ref`, `visit_id` ou `placed_at` falha, segundo `release` falha pelo `holds_guard`, `retain_until` diferente de `released_at` + `hold_prescription_days` falha, `DELETE` é negado; (d) em `visit_credentials`, `UPDATE` de `token_hash`, `expires_at` ou `visit_id` falha, `revoked` → `active` falha pelo `credentials_guard`, `DELETE` é negado; (e) em `coproperty_visit_settings`, `UPDATE` de `coproperty_id` ou `country_code` falha; (f) para cada tabela o teste enumera `information_schema.column_privileges` e falha se uma coluna fora da lista da seção 5 aceitar `UPDATE` | RN-4, RN-14, RN-9 | bitácora alterável, autorização estendida, hold ou credencial reescrito, ou identidade trocada sem rastro |
| T-6 | (a) dois envios com o mesmo `client_event_id` e o mesmo payload geram um único registro e o segundo devolve 200 com o original; (b) duas requisições simultâneas com o mesmo `client_event_id` geram um único registro; (c) o mesmo `client_event_id` com payload diferente devolve 409 `client_event_id_conflict`; (d) o `event_id` no `event_store` é o UUID v5 do par: para coproperty `11111111-1111-4111-8111-111111111111` e client `22222222-2222-4222-8222-222222222222`, com namespace `b3f6a4c2-7e19-4d58-a1c0-5f2e9d8b6a37`, o valor é `ec73a0df-bfe3-506d-ab20-d49cc346c765`; (e) o mesmo `client_event_id` enviado pelos tenants A e B cria dois registros independentes, ambos 201, sem erro de unicidade e sem que B receba o registro de A nem sinal de que o id já existe; (f) reenvio idêntico de check-in, check-out e revoke devolve 200 com o original, sem segundo evento em `visit_events`, inclusive depois de uma transição posterior (check-in reenviado após o check-out); reenvio de escalate devolve 202; reenvio de `POST legal-holds` devolve 200 e de `release` devolve 200 com o original; reenvio da emissão de credencial devolve 200 sem `qr_payload`; reenvio da revogação de credencial devolve 200 com o original, sem segundo evento `credential_revoked`; (g) o `client_event_id` já aplicado ao check-in da visita A, reenviado para o `:id` da visita B, devolve 409 `client_event_id_conflict` e a visita B não muda de estado nem ganha evento; idem para o `release` do hold H1 reenviado para o `:hold_id` H2 e para a revogação da credencial C1 reenviada para `:credential_id` C2; idem para a mesma chave usada em ação diferente (check-in e depois revoke); (h) o `request_hash` é o mesmo para o mesmo corpo com chaves em ordem diferente e com campos opcionais ausentes, e o vetor `{"action":"checked_in","body":{},"target_id":null,"visit_id":"33333333-3333-4333-8333-333333333333"}` resulta em `972092af9154c0505987a422a367c09797815a5b234116e0f2591b3f66080390`; (i) a ordem de avaliação é a da RN-6: um replay enviado por papel sem permissão devolve 403, e um replay com corpo inválido devolve 400, antes de qualquer consulta de replay | US-10, RN-6, D-14, D-M3-5 | visitante duplicado após sync offline; colisão e oráculo de existência entre tenants; 200 sem efeito para alvo errado; 409 indevido em replay |
| T-7 | apertura remota sem motivo retorna 400 `reason_required` (cobertura existente: `door-unlock-http.test.ts:119`, `door-unlock-rules.test.ts:45-47`); revogação e escalado sem motivo retornam 400 `reason_required` | US-5, US-7, US-8, RN-3 | ação sem justificativa |
| T-8 | camada estática (roda sempre no CI): `mosquitto.conf` com `allow_anonymous false` e geração de ACL deny-by-default (`apps/api/src/tenant/mqtt-isolation.test.ts`, partes estáticas); camada viva (roda só quando `MQTT_TEST_HOST` está definido, no job `mqtt-tenant` do CI, `.github/workflows/ci.yml:395`): CONNECT anônimo recusado e acesso a tópico de outro tenant negado (`mqtt-isolation.test.ts` parte B e `mqtt-cross-tenant.test.ts`); os casos de device e agent do M12 são pulados no CI porque o job não provisiona esses usuários (`mqtt-cross-tenant.test.ts:12-14`) | D5, ADR-004, M12 | conexão indevida ou fuga por MQTT |
| T-9 | evento duplicado `(device_id, vendor_event_id)` é ignorado | M12, E2 | evento de acesso duplicado |
| T-10 | biometria desligada: payload de visita com `template`, `biometric`, `fingerprint` ou `face` retorna 400 `validation` e nada é gravado; o catálogo do banco (`information_schema.columns`) não tem coluna de template em `visits` | RN-5, D-6 | template biométrico em PostgreSQL |
| T-11 | com cliente MQTT substituído por dublê que nunca responde, check-in e revogação respondem 2xx sem nenhuma chamada ao dublê (zero chamadas) e o evento fica no outbox | RN-8, debate-dp | falha do broker bloqueia a portería |
| T-12 | `vigilancia` não cria, revoga nem faz check-in (403 `forbidden_role` em todos); `admin_ph` não escala (403 em `/escalate`); `porteria` não revoga | seção 3 | permissão excessiva no botão "autorizar" (C-5) |
| T-13 | visitante de unidade em mora faz check-in normalmente; teste de arquitetura falha se o código de M3 importar código de M8 | RN-7, D-12 | bloqueio indevido por mora |
| T-14 | payload com campo de placa de veículo retorna 400 `validation` e nenhuma coluna de placa existe | RN-11, D-16 | coleta de placa fora do escopo |
| T-15 | job de retenção, com `retention_days` do `coproperty_visit_settings` (30, 90 e 180 como casos), chama `visits_anonymize`: nome vira `[anonimizado]`, documento nulo, `anonymized_at` preenchido, `reason` dos `visit_events` da visita vira `[anonimizado]`; a linha e os eventos permanecem; fixtures com `visit_legal_holds`: hold aberto (`released_at` nulo) e hold com `retain_until` futuro NÃO são anulados; hold liberado com `retain_until` passado é anulado; o CHECK de walk-in aceita a linha anulada | RN-9, D-7 | retenção excessiva, delete que quebra a FK, PII residual no `reason` ou perda de expediente |
| T-16 | nenhuma rota ou flag habilita lista negra; recurso desativado | RN-13, D-13 | lista negra sem base legal |
| T-17 | dois `POST /v1/access/doors/:id/unlock` com a mesma `Idempotency-Key` geram um único comando, inclusive em concorrência; mesma chave com outro motivo retorna 409 `idempotency_key_reused`; sem a chave retorna 400 `idempotency_key_required` (cobertura existente: `apps/api/src/access/door-unlock-http.test.ts:104,111`) | RN-6 (limite), M12 D-11 | dupla apertura de porta |
| T-18 | tópico fora do padrão `gestiaph/{coproperty_id}/access/{event\|command\|health}/{id}` é negado pela ACL | D-3, ADR-004, M12 | tópico `porteria/{gate_id}` quebrando ACL |
| T-19 | com relógio simulado: (a) walk-in com `started_at` há 3 min 1 s e sem check-in, ou com `checked_in_at` 3 min 1 s após `started_at`, faz `walkin-sla-monitor` emitir `WalkinSlaExceeded` uma única vez; com 2 min 59 s não emite; (b) `VisitorEscalated` sem `VisitorEscalationAcknowledged` (a "resposta" é esse evento de M21) por 30 min faz `escalation-monitor` emitir `VisitEscalationUnanswered`; aos 29 min não emite; com o evento de resposta aos 10 min nunca emite | D-1, D-8, D-M3-4 | escalado tardio, duplicado ou sem alerta |
| T-20 | `VisitorArrived` é publicado via outbox, sem nome nem documento no payload, e nenhum código chama canal de notificação direto | RN-8 | aviso fora do outbox ou PII no evento |
| T-21 | sem franja em `jurisdiction_rule` para o `country_code`, o aviso fora do horário comercial não é enviado; com franja de fixture (valor de teste, não regra legal), só dentro dela | RN-10 | aviso fora de horário permitido |
| T-22 | com `country_code` de fixture diferente de `CO`, tipo de documento aceito, fuso e prazo de retenção mudam só por dado de regra; varredura falha se houver constante `"CO"` em regra de visitas | RN-12 | regra de país fixa no código |
| T-23 | residente cria visita na própria unidade (201) e recebe 403 `forbidden_role` ao criar em unidade alheia do mesmo tenant, sem gravar nada (RN-18) | US-1, RN-18 | autorização indevida em outra unidade |
| T-24 | `porteria` lista as visitas do turno (`planned` que cruzam a janela e `checked_in`, RN-19); `vigilancia` dentro de `shift_start`–`shift_end` lê, fora da janela ou sem janela configurada recebe 403 `forbidden_role`; a janela que cruza a meia-noite (`shift_start` > `shift_end`) é tratada | US-4, RN-19, D-M3-8 | lista do turno vazada ou inacessível |
| T-25 | timeline do residente mostra os eventos das visitas da própria unidade, sem documento completo e sem `reason` de outro autor; visita de outra unidade ou de outro tenant devolve o mesmo 404 `visit_not_found` de uma inexistente | US-6, RN-20 | vazamento de PII ou oráculo de existência na timeline |
| T-26 | `escalate` grava `escalated` em `visit_events`, cria o hold `incident` com `case_ref` = id desse evento e emite `VisitorEscalated` ao outbox; sem motivo retorna 400 | US-7, RN-3 | incidente que não chega à cola de M21 |
| T-27 | (E2) credencial emitida com `ttl_seconds` menor que o tempo até `valid_to` expira em `issued_at` + TTL (`expired`, evento `VisitCredentialExpired`); sem `ttl_seconds`, expira em `valid_to`; `ttl_seconds` <= 0 retorna 400 `ttl_invalid`; revogar a credencial dá `revoked` e `VisitCredentialRevoked`; revogar ou expirar a visita revoga as credenciais ativas; `porteria` emite mas recebe 403 `forbidden_role` ao revogar (D-M3-14); o banco não contém o segredo, só `token_hash` | US-9, RN-17 | QR vivo após expirar ou revogar; segredo gravado |
| T-28 | o job `visit-expiry` marca `planned` vencida como `expired`, grava o evento e emite `VisitExpired` uma única vez, mesmo rodando duas vezes | RN-2 | expiração automática sem rastro ou duplicada |
| T-29 | export só para `admin_ph` (demais papéis 403 `forbidden_role`), emite o evento `VisitsExported` (M34 audit) com `row_count` e sem dado pessoal, mostra só 4 últimos dígitos e não inclui visita já anulada (`anonymized_at` não nulo) | US-11, RN-15, C-4 | exportação de PII sem controle ou de dado já expurgado |
| T-30 | residente revoga a própria visita `planned`; na visita alheia (outra unidade, mesmo tenant) recebe 404 `visit_not_found`, idêntico a inexistente, e a visita não muda; `porteria` recebe 403 `forbidden_role` | RN-16, seção 3 | revogação por papel indevido e oráculo de existência |
| T-31 | com `client_event_id` NOVO: check-out de `planned`, check-in de visita já `checked_in` e revogação de `checked_in` retornam 409 `visit_invalid_state` e não gravam evento; com o `client_event_id` de uma ação já aplicada o mesmo pedido retorna 200 (precedência da RN-6, par de T-6 f) | RN-14, RN-6 | estado inválido aceito, ou replay tratado como erro |
| T-32 | `INSERT` direto no banco de `kind = 'walk_in'` sem documento falha por CHECK (23514); `walk_in` sem `started_at` e `pre_registered` com `started_at` ou sem `host_user_id` também falham | RN-1, D-M3-1 | walk-in ou pré-registro inválido fora do handler |
| T-33 | teste canário: payload com `raw`, `rh`, `minutiae` e `birth_date` retorna 400 e esses valores não aparecem no banco, nos logs, no outbox nem na resposta | RN-1, revisão do CISO | dado sensível da cédula persistido ou logado |
| T-34 | walk-in com `valid_to` em `valid_from + 24 h` é aceito; com `valid_from + 24 h + 1 s` retorna 400 `valid_to_too_far`; walk-in sem `started_at` retorna 400 `validation` | D-M3-1, D-1 | walk-in com autorização de duração indevida ou sem marco de SLA |
| T-35 | com `retention_days` = 30 e com 180 (valores configurados, não o padrão), a contagem parte de `checked_out_at`; sem check-out, de `valid_to` ou da revogação; a fronteira N-1 dias não é anulada e N+1 é, para cada valor; uma implementação com 90 fixo falha | RN-9, D-7, D-M3-7 | anulação precoce ou tardia, prazo fixo no código |
| T-36 | `POST /legal-holds` cria hold e grava `hold_placed`; `release` grava `released_at`, `retain_until` = `released_at` + `hold_prescription_days` (instantâneo: mudar o prazo depois não altera o hold liberado) e `hold_released`; segundo `release` retorna 409 `hold_already_released`; `escalate` cria hold `incident` com `case_ref` = `visit_events.id` do evento `escalated`; com `hold_prescription_days` nulo o hold liberado não expira; hold ou escalate em visita anulada retorna 409 `visit_anonymized` | RN-9, D-7 | expediente sem regra, sem origem ou sem rastro |
| T-37 | `GET /v1/porteria/visits/summary` com `consejero` retorna só contagens (sem nome nem documento); `porteria` e residente recebem 403 `forbidden_role` | seção 3 | leitura agregada do consejo vazando PII |
| T-38 | rodar o seed de portería duas vezes não muda nada (idempotente), usa IDs estáveis e dados em español (Colombia), sem credenciais no código | AGENTS.md (regra de seed) | seed duplicado ou fora do padrão |
| T-39 | emitir credencial para visita `revoked` ou `expired` retorna 409 `visit_invalid_state`; residente não emite nem revoga em visita de outra unidade (404 `visit_not_found`) | US-9, RN-17 | credencial para visita inválida ou alheia |
| T-40 | `GET` e `PUT /v1/porteria/settings` só para `admin_ph` (demais papéis 403 `forbidden_role`); `retention_days` <= 0 retorna 400 `validation`; o valor gravado é o que o job de retenção lê na execução seguinte | RN-9, D-M3-13 | retenção configurada por papel indevido ou com valor inválido |
| T-41 | regra única de referência, independente do job: o mesmo check-in offline com `occurred_at` em `[valid_from, valid_to)` é sincronizado depois de `valid_to` em dois cenários, (i) o job `visit-expiry` ainda NÃO rodou e (ii) o job JÁ marcou a visita `expired`; nos dois o resultado é o mesmo, 200, evento `checked_in` com `occurred_at` do dispositivo e `recorded_at` do servidor, estado `checked_in` (no cenário ii a transição `expired` → `checked_in`); com `occurred_at` >= `valid_to` os dois cenários dão 409 `visit_expired`; visita `revoked` dá 409 `visit_invalid_state` nos dois; `occurred_at` > `recorded_at` retorna 400 `validation`; sem `occurred_at` vale o relógio do servidor | RN-2, RN-14, US-10, D-M3-15 | resultado que depende do momento do job, sync offline recusado, ou relógio de dispositivo no futuro aceito |
| T-42 | `GET /v1/porteria/visits` com residente da unidade X devolve só visitas da unidade X (nunca Y nem de outro tenant), sem documento completo; filtro por `status` e período respeitado | US-1, RN-21 | listagem do residente vazando visitas alheias |
| T-43 | `POST /v1/webhooks/access/:vendor` com assinatura inválida retorna 401 e não grava nada; com assinatura válida retorna 202 e grava o evento; o mesmo `vendor_event_id` repetido retorna 200 sem novo registro | M12, E2 | webhook aceito sem assinatura ou duplicado |

## 11. Debate e decisões

Debate simulado com a equipe completa (CEO, CTO, SD, SA, DP, CPO, CFO, COO, CMO, CHRO, CCO, CCS, CSO, Legal, Crítico). Não é decisão do CEO. Origem: [debate-coo.md](../../programa/debates/debate-coo.md), [debate-cso.md](../../programa/debates/debate-cso.md), [debate-legal.md](../../programa/debates/debate-legal.md), [debate-critic.md](../../programa/debates/debate-critic.md), [debate-integracoes.md](../../programa/debates/debate-integracoes.md), [debate-cto.md](../../programa/debates/debate-cto.md), [debate-chro.md](../../programa/debates/debate-chro.md), [debate-cpo.md](../../programa/debates/debate-cpo.md), [debate-sd.md](../../programa/debates/debate-sd.md), [debate-dp.md](../../programa/debates/debate-dp.md), [debate-ccs.md](../../programa/debates/debate-ccs.md), [debate-sa.md](../../programa/debates/debate-sa.md).

| Papel | Posição | Objeção / condição |
| --- | --- | --- |
| CEO | Autoridade de decisão. Não decidiu no debate; as D-n foram decididas depois em `docs/programa/decisoes-ceo-2026-12-10.tsv` e `docs/programa/decisoes-ceo-2026-12-11-pendentes.tsv` (ainda não está em `main`: PR [#647](https://github.com/jcafeitosa/GestiaPH/pull/647), branch `claude/decisoes-pendentes-2026-12-11`). | Provisórias: D-2, D-7, D-11, D-13, D-17 |
| CTO | MQTT só com TLS, ACL por tenant e credencial por agente; publicação via outbox e worker; RLS em todas as tabelas (ADR-001). Nuvem com fila offline no PWA (debate-cto R4). | Tópico (D-3); sem conexão anônima em produção (D5) |
| SD | Contextos `porteria` e `integrations`; MQTT só para `access` e `iot`; outbox por contexto. Latência evento → UI (3 s) é hipótese sem lab. | Conflito de latência (D-2); RPO 24 h / RTO 4 h |
| SA | Núcleo "Capa A" inclui portería. MQTT compartilhado com isolamento lógico por `coproperty_id`. Escrita única por contexto. | Sem escrita direta de outro contexto na tabela de visitas |
| DP | Publicação MQTT síncrona no request path é lista vermelha. Testes de MQTT são instáveis (flaky). | T-11; teste de broker em isolamento |
| CPO | "Portería primero" no demo P0. Fluxo residente → portería em menos de 60 s (UX-D2). Troca de papel portería/staff por PIN (UX-D6). Se NPS de portería ficar abaixo de 40, abrir app nativa (debate-cpo). | Botão "autorizar" sem RBAC estrito (C-5); estrutura de app (D-5) |
| CFO | Sem impacto direto de receita. Custo de edge e fornecedor de portería entra no critério de custo total (debate-integracoes). | Custo de operação do edge (D-17) |
| COO | Bitácora de portería ligada ao runbook OPS-WF02. Visitante ≤ 3 min (proposta do COO, mantida como limite de alerta, D-1). Offline duplica visitantes: `client_event_id` obrigatório. Sem bloqueio por mora (D-12). Runbook G-OPS-01/02 antes de GA. | SLA (D-1); RN-7; PWA offline não fechada |
| CMO | Copy "portería digital"; sem promessa de integração "cuando el conjunto lo necesite" sem lab. Sem "Soportado" para marca de hardware sem acta. | G-HW-OEM antes de qualquer claim de marca (D-11) |
| CHRO | Minuta e turno do guarda ligados a `staff_id` e turno (RH-M3). Marcação offline sem outbox gera registro órfão. | Vínculo turno ↔ visita (Q-11) |
| CCO | Sem impacto direto: M3 não é canal de venda. Publicidade em tela de portería exige G-MEDIA e fica fora de M3. | Nenhuma no M3 |
| CCS | Piloto portería + PQRS em até 30 dias. SLA 4 h de bloqueio de portería sem equipe L3 on-call é papel. Métrica `first_visitor_checkin`. | D-8; equipe 24/7 de IoT |
| CSO | Biometria off (G-DPA-BIO). Visitante: documento e nome; foto só se existisse, com retenção configurável (padrão de 90 dias, D-7; M3 não coleta foto). Templates on-device. Escalado para M21 (OPS-WF01). Apertura remota com motivo. ACL MQTT é do CTO (ADR-001 e ADR-004). | RN-5; D-7; C-5 |
| Legal | Sem parecer. Texto de autorização do visitante, menores, placas, CCTV e RNBD dependem de asesor. Ley 1581: finalidade, retenção e borrado programado. | RN-9 a RN-11; Q-4 a Q-7 |
| Crítico | Portería + visitantes + Ley 1581 acoplados a PQRS multiplicam os gates de E1. MQTT aberto em 1883 bloqueava qualquer edge real (superado, ver C-1). | C-1 a C-5 |

Decisões (aplicadas em 2026-12-11 a partir de `docs/programa/decisoes-ceo-2026-12-10.tsv` e o TSV de 12-11 do PR #647; D-4 alinhada ao TSV):

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Meta de produto: walk-in em menos de 2 min (doc de produto vence debate, D-O3(4)); 3 min fica como limite operacional de alerta por sede. | [modulo-control-acceso-hardware.md](../../product/modulo-control-acceso-hardware.md) L135 | `decidida` (CEO, 2026-12-10) |
| D-2 | 5 s é meta de produto, não SLA nem promessa comercial; sem p95 declarado até medição reproduzível no lab H1 (evento→UI, modelo e firmware). Reabrir após acta assinada e resultado medido. | [acta-lab-h1-hardware.md](../../programa/acta-lab-h1-hardware.md) L7, L20-26; [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md) L18, L49 | `decidida-provisoria` (CEO, 2026-12-11); provisório, confirmar com Integrações e CTO |
| D-3 | Tópico canónico `gestiaph/{coproperty_id}/access/{event\|command\|health}/{id}`; `porteria/{gate_id}` descartado porque quebra a ACL por prefixo `coproperty_id`. | [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md) L134-136; `infra/mqtt/provision-agent.sh:48` | `decidida` (CEO, 2026-12-10) |
| D-4 | M25 (Convivencia) e M26 (Seguros) são domínio; edge e ACL MQTT ficam sob INT-M25 e INT-M26; o plano de integrações deve citar INT-*. | [acta-g0-1-renumeracion-catalogo.md](../../programa/acta-g0-1-renumeracion-catalogo.md) L24, L39; [catalogo-modulos.md](../../programa/catalogo-modulos.md) L44, L248-249 | `decidida` (CEO, 2026-12-10) |
| D-5 | App Campo nativa (Swift/Kotlin) é a superfície Capa B; PWA Campo só como demo Capa A e fallback. Duas apps por plataforma, não seis. | [catalogo-modulos.md](../../programa/catalogo-modulos.md) L10, L22; `docs/product/modulo-apps-moviles-nativas.md` L13-18 | `decidida` (CEO, 2026-12-10) |
| D-6 | Biometria de visitante desligada por padrão; nenhum template no PostgreSQL; só registro manual de documento e nome. Base legal segue com asesor. | `docs/programa/decisoes-ceo-2026-12-10.tsv` (linha M3 D-6, L268) | `decidida` (CEO, 2026-12-10); base legal: provisório, confirmar com asesor [PENDENTE-ASESOR] |
| D-7 | Retenção configurável por `coproperty_id`, padrão de 90 dias após a visita (marco do prazo: D-M3-7); registros vinculados a incidente, reclamação ou processo ficam no expediente até encerramento mais prescrição aplicável. O padrão é escolha de produto, não exigência legal. | [resolução](../../programa/resolucoes-juridicas-retencao-2026-12-10.md#m3-d-7-e-m4-d-7-retenção-de-visitante-e-de-paquetes) L24-29 | `decidida-provisoria` (CEO, 2026-12-11); provisório, confirmar com asesor [PENDENTE-ASESOR] |
| D-8 | Escalar para SAC L2 após 30 min sem resposta; a cifra de 4 h do debate está descartada. | [runbook-porteria-mqtt.md](../../ops/runbook-porteria-mqtt.md) L22 | `decidida` (CEO, 2026-12-10) |
| D-9 | G-DPA-BIO vale como `abierto`: sem dossiê datado, D-O3 §3 manda o estado mais restritivo; a linha do Crítico citada pelo TSV (L133) já não trata G-DPA-BIO; o estado vigente está na L67 do Crítico (`abierto`). | [critico-consolidado.md](../../programa/critico-consolidado.md) L67; `docs/programa/decisoes-do-dono-2026-12-09.md` L34 | `decidida` (CEO, 2026-12-10) |
| D-10 | A data de aceite do ADR-004 é 2026-12-08 (acta); o campo Data 2026-12-09 do ADR é data de revisão. Sem mudança de conteúdo. | [acta-adr-aceite-documental.md](../../programa/acta-adr-aceite-documental.md) L5, L15; [ADR-004-access-oem-adapters.md](../../architecture/adr/ADR-004-access-oem-adapters.md) L4 | `decidida` (CEO, 2026-12-10) |
| D-11 | Um `VendorAdapter` por fabricante (ADR-004). Até acta H1 assinada, ZKTeco e Hikvision aparecem como "candidatos", não "certificados" nem "Soportado". Reabrir após sessão física H1, acta assinada e evidência de modelo/firmware. | [ADR-004-access-oem-adapters.md](../../architecture/adr/ADR-004-access-oem-adapters.md) L12-13, L27-28; [acta-lab-h1-hardware.md](../../programa/acta-lab-h1-hardware.md) L7, L41-48 | `decidida-provisoria` (CEO, 2026-12-11); provisório, confirmar com Integrações e CSO (o ADR-004 L13 fala em "H1 certificado" só após a acta, sem conflito com "candidatos") |
| D-12 | Portería não bloqueia visitante por mora; nenhum vínculo M8→M3. Validade legal segue com asesor (sem gate canônico próprio, §2). | `docs/programa/decisoes-ceo-2026-12-10.tsv` (linha M3 D-12, L98) | `decidida` (CEO, 2026-12-10); validade legal: provisório, confirmar com asesor [PENDENTE-ASESOR] |
| D-13 | Não implementar lista negra; recurso desativado e fora da produção até validação expressa de base legal, finalidade, acesso e prazo de revisão. | `docs/programa/decisoes-ceo-2026-12-11-pendentes.tsv` (ainda não está em `main`: PR [#647](https://github.com/jcafeitosa/GestiaPH/pull/647), branch `claude/decisoes-pendentes-2026-12-11`) (D-13) | `decidida-provisoria` (CEO, 2026-12-11); provisório, confirmar com asesor [PENDENTE-ASESOR] |
| D-14 | Escrita de acesso usa `client_event_id` (uuid gerado no dispositivo, inclusive offline) gravado como `event_store.event_id` único; `Idempotency-Key` fica para escrita financeira. Refinamento desta spec (D-M3-5, a confirmar com CEO e CPO): o `event_id` gravado é derivado por UUID v5 de `(coproperty_id, client_event_id)` para não colidir entre tenants. Limite: não revoga M12 D-11 (CEO, 2026-12-10), que exige `Idempotency-Key` na apertura remota; o código já faz isso (D-M3-6). | `apps/api/db/migrations/0004_event_store.sql:3,15`; `docs/specs/modulos/README.md:35`; `docs/programa/decisoes-ceo-2026-12-10.tsv` (M12 D-11) | `decidida` (CEO, 2026-12-10); derivação e limite: proposta, confirmar com CEO |
| (D-15) | Não existe D-15 para M3: o D-15 dos TSVs pertence a M31. A numeração pula de D-14 a D-16 por isso. | `docs/programa/decisoes-ceo-2026-12-10.tsv` | sem decisão |
| D-16 | Placas de veículo em visita fora do escopo (minimização; regra mais restritiva até o asesor). Validade legal segue pendente do asesor. | `docs/programa/decisoes-ceo-2026-12-10.tsv` (linha M3 D-16, L267) | `decidida` (CEO, 2026-12-10); validade legal: provisório, confirmar com asesor [PENDENTE-ASESOR] |
| D-17 | Dahua, HID e Suprema ficam fora do GA E2 e do material de "Soportado"; entram como novos adaptadores ADR-004 só após certificação de modelo/firmware, acta de laboratório e contrato aplicável. | [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md) L25-29; ADR-004 L12, L23 | `decidida-provisoria` (CEO, 2026-12-11); provisório, confirmar com Integrações e fornecedor |

Decisões provisórias de produto desta spec (sem D-n do CEO; cada uma é proposta do redator e deve ser confirmada pelo dono indicado):

| ID | Decisão provisória | Base | Estado |
| --- | --- | --- | --- |
| D-M3-1 | Teto de `valid_to` do walk-in: 24 h após `valid_from`; acima disso 400 `valid_to_too_far`. Conservador, porque Q-8 (duração padrão) está aberta. | Q-8; D-6 (minimização) | proposta, confirmar com CPO |
| D-M3-2 | Visita em `checked_in` não se revoga: faz-se check-out; só `planned` é revogável (RN-16). | RN-14, RN-16 | proposta, confirmar com CPO |
| D-M3-3 | Expiração por job `visit-expiry`, com check-in "lazy" que grava a transição se o job ainda não rodou (RN-2). | produto ("visitante temporal auto-expira") | proposta, confirmar com CPO |
| D-M3-4 | Eventos novos `WalkinSlaExceeded`, `VisitEscalationUnanswered` e `VisitorEscalationAcknowledged` (seção 7), para operar D-1 e D-8. | D-1, D-8 | proposta, confirmar com CPO |
| D-M3-5 | `event_id` do `event_store` derivado por UUID v5 de `(coproperty_id, client_event_id)`, porque `event_id` é UNIQUE global (`0004_event_store.sql:15`). Desvia do texto literal de D-14 ("gravado como `event_store.event_id` único"), embora preserve a intenção (idempotência por `client_event_id`, único por tenant, sem mudar a chave de cliente). | `0004_event_store.sql:15`; D-14; ADR-001 | proposta, confirmar com CEO (dono de D-14) e CPO; viabilidade técnica a confirmar com CTO |
| D-M3-6 | D-14 não se aplica à apertura remota, que mantém `Idempotency-Key`. Interpretação do redator, apoiada em M12 D-11 (decidida, 2026-12-10, mesma data) e no código; o texto de D-14 só diz que `Idempotency-Key` fica para escrita financeira. | M12 D-11; `door-unlock-http.test.ts` | apoiada em M12 D-11, confirmar com CEO |
| D-M3-7 | Marco da retenção de 90 dias: check-out; sem check-out, `valid_to` ou o instante da revogação. | D-7 ("após a visita"); revisão do CISO (após o check-out) | proposta, confirmar com asesor [PENDENTE-ASESOR] |
| D-M3-8 | "Turno ativo": janela `shift_start`–`shift_end` configurada por `coproperty_id`, no fuso do `country_code`; `vigilancia` só lê dentro dela. Vínculo turno↔visita segue em Q-11. | CHRO (RH-M3); Q-11 | proposta, confirmar com COO |
| D-M3-9 | Tabela `visit_legal_holds` e rotas `legal-holds` e `release` para o "expediente" da retenção, com `case_ref` do escalado = `visit_events.id` (RN-9, seção 5, T-36). | D-7 (expediente até encerramento mais prescrição) | proposta, confirmar com CPO |
| D-M3-10 | Entidade `visit_credentials`, rotas de emissão e revogação, RN-17 e eventos `VisitCredentialIssued`, `VisitCredentialRevoked` e `VisitCredentialExpired` para US-9 (E2). | US-9; produto (QR com TTL e revogação) | proposta, confirmar com CPO |
| D-M3-11 | Garantias de banco: `GRANT UPDATE` por coluna em `visits`, `visit_legal_holds`, `visit_credentials` e `coproperty_visit_settings`, gatilhos `visits_guard`, `holds_guard` e `credentials_guard`, função `visits_anonymize` como única exceção de RN-4 (troca `reason` por `[anonimizado]`) e limite de 280 caracteres em `reason`. | RN-4, RN-9, ADR-001 | proposta, confirmar com CPO e CISO |
| D-M3-12 | Rota `GET /v1/porteria/visits/summary` (agregado para `consejero`) e evento `VisitsExported` (M34) na exportação. | seção 3 ("✔ agregado"); RN-15; C-4 | proposta, confirmar com CPO |
| D-M3-13 | Tabela `coproperty_visit_settings` (retenção, prazo de prescrição do expediente e janela de turno) e rotas `GET` e `PUT /v1/porteria/settings` para `admin_ph`. | D-7; D-M3-8 | proposta, confirmar com CPO |
| D-M3-14 | Credencial: `porteria` emite e não revoga; residente e `admin_ph` emitem e revogam (seção 3). | US-9; C-5 (RBAC estrito) | proposta, confirmar com CPO |
| D-M3-15 | Regra única de referência temporal: o dispositivo envia `started_at` e `occurred_at` (aceitos se <= `recorded_at` do servidor, que é sempre do servidor); a janela de autorização, o aceite do check-in e a expiração (RN-2) usam `occurred_at`; o estado `expired` gravado pelo job é projeção e não bloqueia check-in cujo `occurred_at` esteja na janela (transição `expired` → `checked_in`); revogação vence. É regra técnica de determinismo para o sync offline (US-10), não fixa duração nem política de produto. | US-10; RN-2 | proposta, confirmar com CPO e CTO |

Objeções do Crítico (C-n):
- C-1 (superado no broker; resta o consumidor): a configuração anterior com 1883 anônima foi substituída por TLS na 8883, `allow_anonymous false` e ACL deny-by-default (`infra/mqtt/mosquitto.conf:5-10`). Permanece como condição de E2: o CA de produção e o consumidor MQTT da API (`spec-only`) e o lab H1 (G-HW-OEM).
- C-2: SLA de latência (3 s ou 5 s) sem lab físico é hipótese. Nenhuma copy de desempenho antes da acta.
- C-3: visitante + PQRS + avisos multiplicam gates de E1. Não entrar em GA E1 sem G-OPS e G-LEGAL-PQRS (G-TENANT já `cumplido`; critico E1 GO condicionado).
- C-4: export de visitantes antes de GA E1 sem RN-9 aprovada é exposição de PII.
- C-5: botão "autorizar visitante" sem RBAC estrito permite autorização indevida (debate-cpo).

## 12. Perguntas abertas

| # | Pergunta exata | Dono |
| --- | --- | --- |
| Q-1 | Resolvida por D-1: meta de produto < 2 min walk-in; 3 min é limite operacional de alerta por sede. | CEO + COO |
| Q-2 | Resolvida parcialmente por D-2: 5 s é meta de produto, não SLA. ¿Quién registra evento→UI, modelo y firmware en el lab H1 para declarar p95? | Integraciones + CTO |
| Q-3 | Resolvida por D-3: `gestiaph/{coproperty_id}/access/{event\|command\|health}/{id}`. | CTO |
| Q-4 | Resolvida provisoriamente por D-7 (90 dias, configurável). ¿El asesor legal confirma el plazo por defecto, las excepciones y los plazos de prescripción aplicables? | asesor legal |
| Q-5 | Resolvida por D-6: solo registro manual. ¿Qué base legal confirma el asesor para el registro de documento y nombre? | asesor legal |
| Q-6 | ¿Qué franja horaria de aviso al residente por visitante aplica? (RN-10, G-LEGAL-COMMS-HORARIO) | asesor legal |
| Q-7 | ¿Qué texto de autorización se muestra al visitante y qué tratamiento tienen los menores? (RN-1, RN-11; placas ya fuera de alcance por D-16) | asesor legal |
| Q-8 | ¿Cuál es la duración por defecto de una autorización de visita y de un walk-in? (sin decisión datada hasta hoy) | CEO + CPO |
| Q-9 | Resolvida por D-12: no se bloquea por mora. ¿El asesor legal confirma la validez legal de esta regla (sin gate canónico propio, §2)? | asesor legal |
| Q-10 | Resolvida por D-8: escala a SAC L2 tras 30 min sin respuesta; la cifra de 4 h está descartada. ¿Qué SLA de portería se compromete en contrato, si alguno? | CEO + COO (G-OPS) |
| Q-11 | ¿El guarda de vigilancia puede hacer check-in, o solo leer el turno? | CEO + COO |
| Q-12 | Resolvida por D-11: ZKTeco y Hikvision se comunican como "candidatos" hasta la acta H1 firmada. ¿Cuándo se firma la acta del lab H1? | Integraciones + CSO |
| Q-13 | Resuelta por D-14 con límite: `client_event_id` en eventos de acceso de M3 (con `event_id` derivado por tenant, D-M3-5) ; `Idempotency-Key` en apertura remota (M12 D-11) y en escritura financiera. ¿El CEO confirma la derivación UUID v5 y el límite de la apertura remota (D-M3-5, D-M3-6)? | CEO + CPO |
| Q-14 | ¿Qué residencia de datos y transferencia internacional aplican a visitantes en cada país de expansión (LatAm, sin Brasil, fuera del sistema D-O1)? | asesor legal (por país, antes de cada expansão) |
| Q-15 | ¿El asesor legal valida una base legal, finalidad, acceso y plazo de revisión para habilitar lista negra? (D-13) | asesor legal |
| Q-16 | ¿El CEO habilita la lectura opcional de la cédula en el dispositivo (PDF417, MRZ, QR) con digitación manual como alternativa, como propone la revisión de privacidad del CISO? | CEO + asesor legal |

## 13. Riscos e dependências (máx 5)

1. Fuga cross-tenant em portería ou MQTT nas tabelas novas `visits` e `visit_events` (RLS e teste A→B ainda por escrever, T-2); o broker já tem ACL por tenant (`mqtt-cross-tenant.test.ts`).
2. Broker com certificados de desenvolvimento: sem CA de produção (`infra/mqtt/gen-tls.sh`) e sem consumidor na API, a apertura remota de E2 não tem caminho seguro até o lab H1 (C-1).
3. PII de visitante com retenção provisória (90 dias, D-7) sem confirmação do asesor expõe o conjunto à Ley 1581 (RN-9).
4. Sync offline duplica visitantes e deixa marcações órfãs (COO R5; CHRO RH-M3).
5. Hardware não validado: a medição de latência (D-2) e a certificação OEM (D-11, D-17) dependem do lab H1 (G-HW-OEM).

## 14. Fora de escopo

Itens que não entram no sistema nesta spec (ver Escopo, "Não entra", para itens de outros módulos).

- Brasil (`BR`) fora do sistema (D-O1): nenhum módulo, dado, rota ou campo brasileiro entra no sistema. Dono: CEO. Estado: `aceita` (dono CEO, decisão D-O1 do dono; não é uma D-n de M3).
- Biometria de visitante: desligada por padrão (RN-5); nenhum template biométrico no PostgreSQL. Dono: CEO + asesor. Estado: `decidida` (D-6); base legal: provisório, confirmar com asesor [PENDENTE-ASESOR].
- Placas de veículo em visita: fora do escopo por minimização (RN-11). Dono: CEO + asesor. Estado: `decidida` (D-16); validade legal: provisório, confirmar com asesor [PENDENTE-ASESOR].
- Lista negra de visitantes: não implementada; desativada até parecer do asesor (RN-13). Dono: asesor. Estado: `decidida-provisoria` (D-13).
- OEM Dahua, HID e Suprema: fora do GA E2 e do material de "Soportado" até certificação, acta de laboratório e contrato. Dono: Integrações e fornecedor. Estado: `decidida-provisoria` (D-17).
- Mais de duas apps nativas (uma por plataforma) e PWA Campo como superfície de produção: fora do escopo (D-5). Dono: CEO + CPO. Estado: `decidida`.

## 15. Backlog (IDs `<ID>-<n>`)

- M3-1: tabelas `visits`, `visit_events`, `coproperty_visit_settings`, `visit_legal_holds` e (E2) `visit_credentials` com RLS por `coproperty_id`, GRANT de UPDATE por coluna, gatilhos `visits_guard`, `holds_guard` e `credentials_guard`, função `visits_anonymize`, append-only em `visit_events` e CHECKs. Épica E1. Cobre T-2 (a a d, parte E1), T-5, T-10, T-32. Depende de G-TENANT (cumplido).
- M3-2: API de visita (criar, check-in, check-out, revogar, listar) com `client_event_id`, `event_id` derivado por tenant (D-M3-5), teto de walk-in (D-M3-1), tabela de transições, rotas de expediente (`legal-holds`), `summary` do consejo, `settings`, `occurred_at` e regras RN-18 a RN-20. Épica E1. Cobre US-1, US-2, US-3, US-4, US-5, US-6, US-10; RN-21; T-1, T-3, T-4, T-6, T-10, T-12, T-13, T-14, T-23, T-24, T-25, T-30, T-31, T-34, T-36, T-37, T-40, T-41, T-42. Gate: G-OPS (GA E1); depende de M3-1; `client_event_id` conforme D-14.
- M3-3: shell de portería na App Campo nativa (Swift/Kotlin) com fila offline idempotente; PWA Campo como demo e fallback (D-5). Épica E1. Cobre US-4, US-10; T-6, T-24, T-41. Depende de G-OPS.
- M3-4: evento `VisitorArrived` via outbox até M6 (aviso). Épica E1. Cobre RN-8, RN-10; T-11, T-20, T-21. Depende de ADR-020, G-LEGAL-COMMS-HORARIO (franja, Q-6).
- M3-5: timeline compartilhado de visitas e paquetes com M4, endpoint e tela do residente. Épica E1. Cobre US-6; T-2, T-25. Gate: G-OPS (GA E1); depende de M4.
- M3-6: exportação de visitantes com trilha de auditoria (`VisitsExported`, D-M3-12). Épica E1. Cobre US-11; T-29. Gate: G-DPA-BIO; depende de RN-9 configurada (D-7 provisório, confirmar com asesor [PENDENTE-ASESOR]).
- M3-7: apertura remota por porteria e admin_ph (as credenciais de visitante ficam em M3-17). Épica E2. Cobre US-8; T-7, T-8, T-17. Depende de G-HW-OEM, D5; adaptadores por fabricante, ZKTeco e Hikvision como candidatos (D-11).
- M3-8: restrição, sem tarefa de implementação: lista negra de visitantes não é implementada e fica desativada até parecer do asesor (D-13, RN-13; [PENDENTE-ASESOR]). Épica E2. Gate: G-DPA-BIO. Cobre T-16.
- M3-9: documentar o limite de idempotência: eventos de acesso de M3 com `client_event_id` (D-14) e apertura remota com `Idempotency-Key` (M12 D-11), na spec, no OpenAPI e no runbook; sem mudança de código. Épica E2. Cobre RN-6; T-6, T-17. Gate: G-HW-OEM (E2); depende de M12.
- M3-10: job de retenção por `coproperty_id` (`retention_days`, padrão 90) com exceção de expediente e marco de D-M3-7 (D-7). Épica E1. Cobre T-15, T-35. Gate: G-DPA-BIO; depende de M3-1; confirmar com asesor [PENDENTE-ASESOR].
- M3-11: jobs `walkin-sla-monitor` e `escalation-monitor` com os eventos propostos `WalkinSlaExceeded`, `VisitEscalationUnanswered` e `VisitorEscalationAcknowledged` (D-1, D-8, D-M3-4). Épica E1. Cobre T-19. Depende de G-OPS e da confirmação do CPO sobre os eventos novos.
- M3-12: job `visit-expiry` e evento `VisitExpired`. Épica E1. Cobre RN-2; T-3, T-28. Gate: G-OPS (GA E1); depende de M3-1.
- M3-13: escalar incidente de visitante a M21 (`/escalate`, `VisitorEscalated`). Épica E1. Cobre US-7; T-26. Gate: G-OPS (GA E1); depende de M3-1 e M21.
- M3-14: tabelas `access_devices`, `access_events`, `access_sync_jobs` e webhook `/v1/webhooks/access/:vendor`. Épica E2. Cobre T-2 (d, tabelas de acesso), T-9, T-18, T-43. Depende de G-HW-OEM, M12, D-3.
- M3-15: regras por `country_code` (documento, fuso, retenção, franja) e janela de turno em `coproperty_visit_settings` como dado. Épica E1. Cobre RN-12; T-22, T-24. Gate: G-OPS (GA E1); depende de M3-1.
- M3-16: leitura opcional da cédula no dispositivo conforme a revisão do CISO. Épica E1. Cobre RN-1; T-33. Gate: G-DPA-BIO; depende de Q-16 (CEO) e do asesor [PENDENTE-ASESOR].
- M3-17: credenciais de visitante (QR e OEM): rotas de emissão e revogação, job de expiração e eventos `VisitCredential*` (D-M3-10, D-M3-14). Épica E2. Cobre US-9, RN-17; T-27, T-39. Depende de G-HW-OEM, D5, M3-1, M3-7.
- M3-18: seed do módulo em `apps/api/src/db/seed/modules/porteria.ts`, registrado em `apps/api/src/db/seed/index.ts`, com dados em español (Colombia), IDs estáveis e sem credenciais (AGENTS.md, regra de seed). Épica E1. Cobre T-38. Gate: G-OPS (GA E1); depende de M3-1.
- M3-19: emissão dos eventos de domínio `VisitorCheckedIn`, `VisitorCheckedOut`, `VisitorRevoked`, `VisitorArrived` e `VisitsExported` por outbox. Épica E1. Cobre T-20, T-29. Gate: G-OPS (GA E1); depende de M3-1 e ADR-020 (`proposed`).
- M3-20: divergência de registro para o dono de `docs/programa/gates/decisoes-autonomas.md`: G-DPA-BIO, G-LEGAL-COMMS-HORARIO, D5 e o gate "G-LEGAL" (validade legal de RN-7) são usados por M3 como gates e não têm linha canônica (só G-DPA-BIO-STAFF, L43); o dono (CEO/CPO) registra cada um com estado ou confirma que M3 os trate como condições externas. Épica E1 e E2. Sem gate (tarefa de governança). Cobre §2.

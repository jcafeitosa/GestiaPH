# Registro de conflitos — lote M10–M19

Aplicação: decisões do dono (`decisoes-do-dono-2026-12-09.md`) e regra D-O3. Escopo: 10 specs em `docs/specs/modulos/`.
Computer Use (D-O2): sem ocorrência no lote; exclusões de ADR-012 §45, ADR-013 §53 e ADR-021 §36 não aparecem nestes arquivos.
Brasil (D-O1): ocorrências convertidas para "fora do sistema (D-O1)" em M12, M14, M17, M18, M19.
Contagem: 87 conflitos (41 resolvidos, 45 pendentes, 1 defeito-código). Pendentes: 41 pendente-CEO, 4 pendente-asesor.

Nota de revisão: as citações `critico-consolidado.md L<n>` foram feitas sobre uma versão anterior (~330 linhas). O arquivo atual tem 269 linhas e uma linha por gate; ao confrontar, use o ID do gate, não o número da linha. Citações de catálogo `catalogo-modulos.md L<n>` também estão defasadas: confrontar pelo módulo.

Correções desta revisão (2026-12-09 em diante):
- 20 linhas que estavam `resolvido (abierto)` com fontes contraditórias (`en progreso` vs `abierto`) voltaram para `pendente-CEO`. Nenhuma fonte datada resolve o estado do gate; D-1 de M2 (G-TENANT) já está pendente CEO.
- M12-05 fechado: `infra/mqtt/mosquitto.conf` já tem `allow_anonymous false` (LF-40, `f74f9b2`).
- M17-04: catálogo L86 diz "Extensão de M14; sem ID novo". A resolução foi alinhada ao catálogo.
- Premissas corrigidas: M15-10 (G-DPA-REC existe em `critico-consolidado.md`, `abierto`); M15-12 e M19-04 (ADR-008 é `accepted`, não `proposed`); M18-06 (`M3-porteria.md` não existe).

| ID | Arquivo:linha | Fontes em conflito | Regra D-O3 aplicada | Resolução | Status (resolvido / pendente-CEO / pendente-asesor / defeito-código) |
| --- | --- | --- | --- | --- | --- |
| M10-01 | M10-asambleas.md:32 (G-LEGAL-ASM) | critico-consolidado (`abierto`); decisoes-autonomas.md:43 | §3 (sem dossiê datado → mais restritivo) | `abierto` | resolvido |
| M10-02 | M10-asambleas.md:34 (G-TENANT) | critico-consolidado.md:21 `en progreso`; decisoes-autonomas.md:19 `en progreso`; cluster-plataforma.md:17 `en progreso`; registro anterior `abierto` sem fonte | §3 não resolve: fontes conflitam | G-TENANT = `abierto` (decisão do dono, decisoes-do-dono-2026-12-09.md § Decisões de gates) | resolvido |
| M10-03 | M10-asambleas.md:35 (G-COMPLIANCE-AUDIT) | critico-consolidado.md:75 `en progreso`; cluster-operacao-soporte.md:17 `en progreso`; decisoes-autonomas.md:45 `en progreso`; registro anterior `abierto` (cluster) falso | §3 não resolve | Estado do gate: decisão do dono | pendente-CEO |
| M10-04 | M10-asambleas.md:268 (D-7) | catálogo L44 e critico-consolidado (E6) vs critico-consolidado ("GA E5") e debate-critic.md:29 | §3 e §5 (épica não é estado de gate) | E6 mantida; "GA E5" tratado como nota. Texto "GA E5" ainda no critico-consolidado.md:25 a corrigir por quem edita o critico | resolvido |
| M10-05 | M10-asambleas.md:269 (D-8); catalogo-modulos.md:29,47 | catálogo: M10 único em L29; duplicata citada (L47) não existe mais (L47 = M28) | §5 (catálogo é fonte de IDs) | M10 canônico; citação de duplicata removida | resolvido |
| M10-06 | M10-asambleas.md:263 (D-2) | M1 RN-8 (snapshot na convocatória) vs M10 AC-4/RN-12 (snapshot no voto) | Sem regra: ambos são spec/produto | Não escolhido | pendente-CEO |
| M10-07 | M10-asambleas.md:264 (D-3) | modulo-asambleas (copropietario habilitado) vs personas-consejo-roles-rbac.md:44 (consejo R*) | §4 (ambos produto) | Não escolhido | pendente-CEO |
| M10-08 | M10-asambleas.md:266 (D-5) | integracion-firma-actas-rendicion-m10-m32.md:34 (publicação de voto/PII) vs risco 5 | §6 (jurídico: mais restritivo) | Não publicar até parecer | pendente-asesor |
| M10-09 | M10-asambleas.md:270 (D-9) | `assembly.*` (spec antiga) vs `governance.assembly.*.v1` (plataforma §3.1) | Convenção de engenharia já aceita | Sem mudança (`aceita`) | resolvido |
| M10-10 | M10-asambleas.md:271 (D-10) | debate-cpo.md:34 (P1/P2/P3) vs catálogo (escopo completo) | §4 (debate é rascunho) — ordem de fases não é escopo | Não escolhido | pendente-CEO |
| M11-01 | M11-mantenimiento.md:266 (D-1) | submodulo-enrutamiento-novedades-m5-m21-m11.md:44 (5 estados) vs debate-coo (3) vs spec OT (6) | §4 (produto > debate) | 5 estados de produto; `packages/contracts/src/workforce.ts:7-13` confere | resolvido |
| M11-02 | M11-mantenimiento.md:268 (D-3) | submodulo l.35 (PQRS → OT) vs código sem WorkTask (`apps/api/src/modules/operations/handlers.ts:95-107`, `dev-fixtures.ts:370-387`) | §4 (produto) + D-O4 (lacuna de código não se corrige editando código) | PQRS → OT é o comportamento fixado; lacuna vira item de gate | defeito-código |
| M11-03 | M11-mantenimiento.md:269 (D-4) | catálogo L42 (M23 Patrimonio) vs debate-coo (M15) | §5 | Patrimônio = M23; M15 é citofonía | resolvido |
| M11-04 | M11-mantenimiento.md:270 (D-5) | catálogo: M15, M16, M24, M26 uma vez cada (L34,35,43,45); "Fundidos" em L85 | §5 | Catálogo prevalece; duplicatas já removidas | resolvido |
| M11-05 | M11-mantenimiento.md:267 (D-2) | modulo-personal-colaboradores.md:193 (WorkTask) vs debate-coo L91–111 | Sem regra para modelo de entidades | Não escolhido | pendente-CEO |
| M12-01 | M12-iot-mqtt.md:5 | Brasil como escopo/futuro | D-O1 | "Brasil fora do sistema (D-O1)" | resolvido |
| M12-02 | M12-iot-mqtt.md:36 (G-HW-OEM) | critico-consolidado.md:30 `abierto`; decisoes-autonomas.md:34 | §3 | `abierto` | resolvido |
| M12-03 | M12-iot-mqtt.md:37 (G-TENANT) | critico-consolidado.md:21 `en progreso`; cluster-plataforma.md:17 `en progreso`; registro anterior `abierto` | §3 não resolve | G-TENANT = `abierto` (decisão do dono, decisoes-do-dono-2026-12-09.md § Decisões de gates) | resolvido |
| M12-04 | M12-iot-mqtt.md:39 (G-OPS) | critico-consolidado.md:29 `en progreso`; cluster-operacao-soporte.md:15 `en progreso`; decisoes-autonomas.md:45 | §3 não resolve | Estado do gate: decisão do dono | pendente-CEO |
| M12-05 | M12-iot-mqtt.md:302 (D-1); infra/mqtt/mosquitto.conf:4 | Política: sem anônimo. Código tinha `allow_anonymous true` | §1 | Corrigido em `f74f9b2` (LF-40): `allow_anonymous false`, ACL por coproperty | resolvido |
| M12-06 | M12-iot-mqtt.md:306 (D-5) | integracion-hardware-acceso.md:22–23 (ZKTeco "Certificado" duplicado) vs acta-lab-h1-hardware.md:5–9 (lab não montado) | §3 (acta H1 datada) | Lab `aguardando_lab`; matriz de Integrações corrigida | resolvido |
| M12-07 | M12-iot-mqtt.md:304 (D-3) | modulo-control-acceso-hardware.md:58 (P1) vs :59–60 (P2) | Sem regra de fase | Não escolhido | pendente-CEO |
| M12-08 | M12-iot-mqtt.md:305 (D-4) | catálogo L58–63 vs L249–256 (IDs M21–M26) | §5 (catálogo; numeração não decidida na fonte) | Não escolhido. Catálogo já fixa IDs (`catalogo-modulos.md:6,40-45,87` "Não renumerar") | pendente-CEO |
| M12-09 | M12-iot-mqtt.md:307 (D-6) | ADR-004 data 2026-12-09 (`ADR-004-access-oem-adapters.md:4`) vs programa 2026-12-08 | Sem regra (metadado) | Não escolhido | pendente-CEO |
| M12-10 | M12-iot-mqtt.md:308 (D-7) | integracion-hardware-acceso.md l.65 (remete a ADR-001) vs ADR-001 (não trata MQTT) | §2 (sem ADR aplicável) | Confirmado: ADR-001 não menciona MQTT. Dono CTO | pendente-CEO |
| M13-01 | M13-fiscal-contabilidad.md:36 (B-4); :416 (D-5) | ADR-003 `accepted` vs debate-cfo `proposed` | §2 (ADR accepted > debate) | `accepted` (ADR-003) | resolvido |
| M13-02 | M13-fiscal-contabilidad.md:33 (B-1); :417 (D-6) | critico-consolidado.md:27 `en progreso`; decisoes-autonomas.md:23 `en progreso`; cluster-financeiro-fiscal-pagos.md:11 | §3 não resolve | Estado do gate: decisão do dono | pendente-CEO |
| M13-03 | M13-fiscal-contabilidad.md:412 (D-1) | Referência a ADR-022 (ausente no repo) vs D-J1 (pendente) | Sem regra; D-J1 não decidido | Referência removida | pendente-CEO |
| M13-04 | M13-fiscal-contabilidad.md:413 (D-2) | `FiscalDocumentProvider` (§3, §5) vs `ElectronicInvoiceProvider` (judge D2; integracion-dian §3); nenhum dos dois no código | Sem regra de nome de contrato | Dono CTO | pendente-CEO |
| M13-05 | M13-fiscal-contabilidad.md:418 (D-7); catálogo L32 vs duplicata | M13 uma vez no catálogo (L32); duplicata inexistente | §5 | M13 canônico | resolvido |
| M13-06 | M13-fiscal-contabilidad.md:46,48,80,96,271–280 | `accountant_reviewer` (spec, `proposto`) vs `apps/api/src/auth/roles.ts:6–19` (ausente) | Sem regra; papel novo | Não criado | pendente-CEO |
| M14-01 | M14-dashboards.md:5, :247, :357 (T-10, M14-10) | Brasil (`country_code = 'BR'` como jurisdição) | D-O1 | "Brasil fora do sistema (D-O1)" | resolvido |
| M14-02 | M14-dashboards.md:31 (G-OPS) | critico-consolidado.md:29 `en progreso`; cluster-operacao-soporte.md:15 `en progreso`; registro anterior `abierto` | §3 não resolve | Estado do gate: decisão do dono | pendente-CEO |
| M14-03 | M14-dashboards.md:34 (G-COMPLIANCE-AUDIT) | critico-consolidado.md:75 `en progreso`; decisoes-autonomas.md:45 `en progreso` | §3 não resolve | Estado do gate: decisão do dono | pendente-CEO |
| M14-04 | M14-dashboards.md:35 (G-FISC/G-PAY) | critico-consolidado.md:27–28 `en progreso`; decisoes-autonomas.md:23 | §3 não resolve | Estado do gate: decisão do dono | pendente-CEO |
| M14-05 | M14-dashboards.md:311 (G-TENANT) | critico-consolidado.md:21 `en progreso`; decisoes-autonomas.md:19 | §3 não resolve | G-TENANT = `abierto` (decisão do dono, decisoes-do-dono-2026-12-09.md § Decisões de gates) | resolvido |
| M14-06 | M14-dashboards.md:277 (D-2); catálogo L48–49, L90 | Catálogo funde M29/M30 em M14 (L90 "Fundidos em M14") | §5 | Catálogo canônico; dashboards perdem ID | resolvido |
| M14-07 | M14-dashboards.md:276 (D-1) | wireframes l.10 / modelo l.154 ("fase 2") vs dashboards-personas (/consejo P1) | §4 (ambos produto) | Não escolhido | pendente-CEO |
| M14-08 | M14-dashboards.md:278 (D-3) | dashboard-plataforma-saas.md:42 / dashboards-personas.md:26 (`superadmin` vs `platform_operator`) vs `apps/api/src/auth/roles.ts:7` (`platform_operator`); `superadmin` aparece em `apps/api/src/modules/platform/guard.ts` e `db/schema.ts` | Sem regra | Não escolhido | pendente-CEO |
| M14-09 | M14-dashboards.md:279 (D-4) | dashboard-plataforma-saas.md:44–45 vs modulo-auditoria.md:96–100 vs `roles.ts` | Sem regra | Não escolhido | pendente-CEO |
| M14-10 | M14-dashboards.md:310 | dashboards-personas.md duplicado (M1–M30 repetido) | Defeito de documento | Só uma citação mantida | resolvido |
| M15-01 | M15-citofonia-voip.md:28 (G-HW-OEM) | critico-consolidado.md:30 `abierto` | §3 | `abierto` | resolvido |
| M15-02 | M15-citofonia-voip.md:30 (G-DPA-BIO) | critico-consolidado.md:67 `abierto` | §3 | `abierto` | resolvido |
| M15-03 | M15-citofonia-voip.md:33 (G-TENANT) | critico-consolidado.md:21 `en progreso`; decisoes-autonomas.md:19; registro anterior `abierto` | §3 não resolve | G-TENANT = `abierto` (decisão do dono, decisoes-do-dono-2026-12-09.md § Decisões de gates) | resolvido |
| M15-04 | M15-citofonia-voip.md:34 (G-PAY) | critico-consolidado.md:28 `en progreso`; decisoes-autonomas.md:22 | §3 não resolve | Estado do gate: decisão do dono | pendente-CEO |
| M15-05 | M15-citofonia-voip.md:35 (G-LEGAL-MKT) | critico-consolidado.md:23 `en progreso`; cluster-juridico-privacidade.md:22 | §3 não resolve | Estado do gate: decisão do dono | pendente-CEO |
| M15-06 | M15-citofonia-voip.md:36 (G-OPS) | critico-consolidado.md:29 `en progreso` | §3 não resolve | Estado do gate: decisão do dono | pendente-CEO |
| M15-07 | M15-citofonia-voip.md:251 (D-1); catálogo L34, L42 | Citofonía = M15 vs patrimônio com `module_id` M15 | §5 | Citofonía = M15; patrimônio = M23 | resolvido |
| M15-08 | M15-citofonia-voip.md:252 (D-2) | auditoria-sipho GAP-SIPHO-03 (Modo C primário) vs modulo-citofonia l.19 (partner primeiro) | Sem regra de precedência entre produtos | Não escolhido | pendente-CEO |
| M15-09 | M15-citofonia-voip.md:253 (D-3) | modulo-citofonia l.19 (partner) vs debate-critic.md:392 (build) | §4 (produto > debate) — aponta partner | Dono CEO confirma | pendente-CEO |
| M15-10 | M15-citofonia-voip.md:254 (D-4) | modulo-citofonia l.77 (G-DPA-REC) vs `critico-consolidado.md:78` (G-DPA-REC `abierto`, existe) | §6 (jurídico) + §3 | G-DPA-REC existe e está `abierto`; gravação off até fechar | pendente-asesor |
| M15-11 | M15-citofonia-voip.md:256 (D-6) | plataforma-comunicaciones-notificaciones-eventos.md:140–141 ("Aplicado no desenho") vs G-LEGAL-COMMS-HORARIO `abierto` (`critico-consolidado.md:73`) | §6 (mais restritivo; Q-5) | `abierto`; `[PENDENTE-ASESOR]` Q-5 | pendente-asesor |
| M15-12 | M15-citofonia-voip.md:258 (D-8) | modulo-citofonia l.91 (`ADR-008-voip-citofonia`) vs `ADR-008-ia-assistants.md` (`accepted`, não `proposed`); não há ADR-008-voip | §2 (numeração) | Não escolhido | pendente-CEO |
| M15-13 | M15-citofonia-voip.md:262 (D-12) | ADR-020 frontmatter `proposed` vs critico `propuesto` | §2 (equivalentes) | `propuesto` = `proposed` | resolvido |
| M15-14 | M15-citofonia-voip.md:263 (D-13) | critico-consolidado.md:28 (G-PAY `en progreso`), :23 (G-LEGAL-MKT `en progreso`); G-HW-OEM :30 e G-DPA-BIO :67 `abierto` | §3 não resolve para G-PAY e G-LEGAL-MKT | Estado do gate: decisão do dono | pendente-CEO |
| M16-01 | M16-documentos-contratos.md:28 (G-TENANT) | critico-consolidado.md:21 `en progreso`; registro anterior `abierto` | §3 não resolve | G-TENANT = `abierto` (decisão do dono, decisoes-do-dono-2026-12-09.md § Decisões de gates) | resolvido |
| M16-02 | M16-documentos-contratos.md:29 (G-LEGAL-ASM); :304 (D-4) | critico-consolidado.md:25 `abierto` (única linha) | §3 | `abierto` | resolvido |
| M16-03 | M16-documentos-contratos.md:301 (D-1) | modulo-documentos-contratos (custódia GestiaPH) vs ADR-018 `accepted` (titularidade no Drive) | §2 (ADR accepted > produto), mas a custódia é decisão de produto/dono | Dono CEO decide; ADR-018 é o padrão até a decisão | pendente-CEO |
| M16-04 | M16-documentos-contratos.md:302 (D-2) | M36 (`borrador`, `en_firma`, `completado`, `rechazado`, `vencido`) vs produto M16 (`draft`…`archived`) | §4 (produto vs produto) | Não escolhido | pendente-CEO |
| M16-05 | M16-documentos-contratos.md:303 (D-3) | ADR-005-firma-electronica-esign.md:39 cita ADR-002 para Wompi; ADR-002 menciona outbox 1x; outbox canônico em ADR-020 (`proposed`) | §2 (citação factual) | Correção de citação pendente | pendente-CEO |
| M16-06 | M16-documentos-contratos.md:307 (D-7) | Referência a ADR-022 (ausente) vs D-J1 (pendente) | Sem regra | Referência removida; depende de D-J1 | pendente-CEO |
| M16-07 | M16-documentos-contratos.md:308 (D-8) | M36 cita papel `legal_external` vs `roles.ts:6–19` (ausente) | Sem regra | Não criado | pendente-CEO |
| M16-08 | M16-documentos-contratos.md:310 (D-10) | ADR-006 (`accepted`, L3) vs estado `proposed` no registro | §2 (ADR accepted > proposed) | `accepted` (ADR-006 L3) | resolvido |
| M17-01 | M17-encuestas.md:20 (G-LEGAL-ASM); :199 (Q-7) | critico-consolidado.md:25 `abierto` | §3 | `abierto` | resolvido |
| M17-02 | M17-encuestas.md:21 (G-TENANT) | critico-consolidado.md:21 `en progreso`; registro anterior `abierto` | §3 não resolve | G-TENANT = `abierto` (decisão do dono, decisoes-do-dono-2026-12-09.md § Decisões de gates) | resolvido |
| M17-03 | M17-encuestas.md:26 (G-LEGAL-MKT) | critico-consolidado.md:23 `en progreso`; cluster-juridico-privacidade.md:22 | §3 não resolve | Estado do gate: decisão do dono | pendente-CEO |
| M17-04 | M17-encuestas.md:179 (D-1); catálogo L36, L86 | catálogo L86: "Extensão de M14; sem ID novo"; M17 em L36 | §5 | Multi-sede = extensão de M14, sem ID novo (catálogo) | resolvido |
| M17-05 | M17-encuestas.md:180 (D-2) | spec `poll_vote` vs produto `PollResponse` / `voter_person_id` | Sem regra spec vs produto | Não escolhido | pendente-CEO |
| M17-06 | M17-encuestas.md:181 (D-3) | produto (padrão por unidade) vs RBAC do consejero | §4 (produto), mas mudança de comportamento é do dono | Não escolhido | pendente-CEO |
| M17-07 | M17-encuestas.md:182 (D-4) | produto `allow_change: true` vs spec (rejeita segundo voto) | §4 (produto > spec); mudança é do dono | Dono CEO confirma `allow_change` | pendente-CEO |
| M17-08 | M17-encuestas.md:183 (D-5) | catálogo (P2) vs produto (P1) | Sem regra de fase | Não escolhido | pendente-CEO |
| M17-09 | M17-encuestas.md:118 | "no Brasil" em §8.2 | D-O1 | "Brasil fora do sistema, D-O1" | resolvido |
| M18-01 | M18-mudanzas-censos.md:4, :146 | Brasil (plataforma / exceto Brasil) | D-O1 | "Brasil fora do sistema (D-O1)" | resolvido |
| M18-02 | M18-mudanzas-censos.md:206 (D-1) | produto P1 vs catálogo L37 (P2) | Sem regra de fase | Não escolhido | pendente-CEO |
| M18-03 | M18-mudanzas-censos.md:207 (D-2); catálogo L26, L41 | M7 = Reservas (catálogo L26) vs M7 no parqueadero (produto) | §5 | M7 = Reservas; parqueadero recebe ID novo livre (LotFontes) | resolvido |
| M18-04 | M18-mudanzas-censos.md:26 (G-TENANT); :208 (D-3) | critico-consolidado.md:21 `en progreso`; registro anterior `abierto` | §3 não resolve | G-TENANT = `abierto` (decisão do dono, decisoes-do-dono-2026-12-09.md § Decisões de gates) | resolvido |
| M18-05 | M18-mudanzas-censos.md:27 (G-DPA-BIO); :209 (D-4) | critico-consolidado.md:67 `abierto` | §3 | `abierto` | resolvido |
| M18-06 | M18-mudanzas-censos.md:28 (G-HW-OEM) | critico-consolidado.md:30 `abierto`; `M3-porteria.md` inexistente (há `docs/product/departamento-operaciones-porteria.md`) | §3 | `abierto`; fonte do produto corrigida | resolvido |
| M19-01 | M19-ia-canales.md:27 (G-IA) | critico-consolidado.md:31 `abierto`; decisoes-autonomas.md:37 | §3 | `abierto` | resolvido |
| M19-02 | M19-ia-canales.md:29 (G-TENANT) | critico-consolidado.md:21 `en progreso`; registro anterior `abierto` | §3 não resolve | G-TENANT = `abierto` (decisão do dono, decisoes-do-dono-2026-12-09.md § Decisões de gates) | resolvido |
| M19-03 | M19-ia-canales.md:30 (G-LEGAL-MKT) | critico-consolidado.md:23 `en progreso` | §3 não resolve | Estado do gate: decisão do dono | pendente-CEO |
| M19-04 | M19-ia-canales.md:357 (D-2); RN-4 :71 | ADR-008-ia-assistants.md:3,11 (`accepted`) vs ADR-019 (`accepted`, ApprovalRequest) para ação não sensível | §2 (ADR accepted) para não sensível; HITL baseline até ratificação | HITL mantido como baseline; ratificação CEO | pendente-CEO |
| M19-05 | M19-ia-canales.md:362 (D-7) | ADR-010-whatsapp-baileys.md:3 (`accepted`) vs proposta anterior de BSP | §2 (ADR accepted) | Baileys (ADR-010) | resolvido |
| M19-06 | M19-ia-canales.md:364 (D-9); catálogo L60 | etapas A/B/C (produto) vs M42 P1 (catálogo) | §4/§5 (fase não é ID) | Não escolhido | pendente-CEO |
| M19-07 | M19-ia-canales.md:365 (D-10); catálogo L57 | "Email M38" (spec) vs M38 = Google Workspace (catálogo L57) | §5 | M38 = Google Workspace; e-mail/SMS sem ID (G-COMMS-EMAIL-SMS); texto a corrigir | resolvido |
| M19-08 | M19-ia-canales.md:366 (D-11) | ADR-019 (default de horário) vs dictamen pendente | §6 (jurídico: mais restritivo) | `[PENDENTE-ASESOR]` Q-3 | pendente-asesor |
| M19-09 | M19-ia-canales.md:5, :374 (D-19), :411 | Brasil (LATAM exceto Brasil) | D-O1 | "fora do sistema (D-O1)" | resolvido |

## Conflitos que D-O3 não cobre

- Alocação de IDs novos para módulos perdedores (parqueadero, e-mail/SMS, dashboards M29/M30): D-O3 §5 só diz que o perdedor ganha ID novo; quem atribui não está definido. Encaminhado a LotFontes. Multi-sede (M17-04) não recebe ID novo, por decisão do catálogo.
- Decisões de produto que mudam comportamento (M17-06, M17-07): D-O3 §4 favorece o produto, mas a mudança de regra pertence ao dono.
- Citações factuais erradas (M16-05 ADR-005 cita ADR-002; M12-09 data do ADR-004): não há regra para correção de citação.
- HITL versus ADR-019 para ação não sensível (M19-04): ADR accepted vence proposed, mas o baseline de segurança não tem regra própria.
- Modelo de entidades (M11-05, M13-04) e nomes de contrato (M13-04): sem regra de precedência entre produto e código.
- Defeito de código com dono (M11-02): aplicado pela D-O4 (sem edição de código); dono e prazo não estão no registro.
- Estado de gate com fontes contraditórias (M10-02, M10-03, M12-03, M12-04, M13-02, M14-02…05, M15-03…06, M15-14, M16-01, M17-02, M17-03, M18-04, M19-02, M19-03): D-O3 §3 não resolve quando o dossiê datado e o consolidado divergem. Decisão do dono.

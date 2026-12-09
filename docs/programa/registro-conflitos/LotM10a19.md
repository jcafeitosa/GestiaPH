# Registro de conflitos — lote M10–M19

Aplicação: decisões do dono (`decisoes-do-dono-2026-12-09.md`) e regra D-O3. Escopo: 10 specs em `docs/specs/modulos/`.
Computer Use (D-O2): sem ocorrência no lote; exclusões de ADR-012 §45, ADR-013 §53 e ADR-021 §36 não aparecem nestes arquivos.
Brasil (D-O1): ocorrências convertidas para "fora do sistema (D-O1)" em M12, M14, M17, M18, M19.
Contagem: 87 conflitos (52 resolvidos, 33 pendentes, 2 defeito-código).

| ID | Arquivo:linha | Fontes em conflito | Regra D-O3 aplicada | Resolução | Status (resolvido / pendente-CEO / pendente-asesor / defeito-código) |
| --- | --- | --- | --- | --- | --- |
| M10-01 | M10-asambleas.md:32 (G-LEGAL-ASM) | critico-consolidado L29,132 (`en progreso`) vs L84,111,331 (`abierto`) | §3 (sem dossiê datado → mais restritivo) | `abierto` | resolvido |
| M10-02 | M10-asambleas.md:34 (G-TENANT) | critico L25 (`en progreso`) vs L327 (`abierto`) | §3 | `abierto` | resolvido |
| M10-03 | M10-asambleas.md:35 (G-COMPLIANCE-AUDIT) | critico L79 vs cluster-operacao-soporte (`abierto`) | §3 | `abierto` | resolvido |
| M10-04 | M10-asambleas.md:268 (D-7) | catálogo L44 e critico L154 (E6) vs critico L84,331 e debate-critic L29 ("GA E5") | §3 e §5 (épica não é estado de gate) | E6 mantida; "GA E5" tratado como nota | resolvido |
| M10-05 | M10-asambleas.md:269 (D-8); catalogo-modulos.md:44,47 | catálogo L44 (M10 canônico) vs L47 (duplicata, gate `—`) | §5 (catálogo é fonte de IDs) | L44 canônica; L47 é defeito de catálogo → LotFontes | resolvido |
| M10-06 | M10-asambleas.md:263 (D-2) | M1 RN-8 (snapshot na convocatória) vs M10 AC-4/RN-12 (snapshot no voto) | Sem regra: ambos são spec/produto | Não escolhido | pendente-CEO |
| M10-07 | M10-asambleas.md:264 (D-3) | modulo-asambleas (copropietario habilitado) vs personas l.44 (consejo R*) | §4 (ambos produto) | Não escolhido | pendente-CEO |
| M10-08 | M10-asambleas.md:266 (D-5) | integracion-firma l.34 (publicação de voto/PII) vs risco 5 | §6 (jurídico: mais restritivo) | Não publicar até parecer | pendente-asesor |
| M10-09 | M10-asambleas.md:270 (D-9) | `assembly.*` (spec antiga) vs `governance.assembly.*.v1` (plataforma §3.1) | Convenção de engenharia já aceita | Sem mudança (`aceita`) | resolvido |
| M10-10 | M10-asambleas.md:271 (D-10) | debate-cpo l.34 (P1/P2/P3) vs catálogo l.44 (escopo completo) | §4 (debate é rascunho) — ordem de fases não é escopo | Não escolhido | pendente-CEO |
| M11-01 | M11-mantenimiento.md:266 (D-1) | submodulo-enrutamiento-novedades-m5-m21-m11.md:44 (5 estados) vs debate-coo L232 (3) vs spec OT (6) | §4 (produto > debate) | 5 estados de produto; se `workforce.ts:7-13` divergir, abrir defeito-código (CTO) | resolvido |
| M11-02 | M11-mantenimiento.md:268 (D-3) | submodulo l.35 (PQRS → OT) vs código sem WorkTask (`handlers.ts:97-106`, `dev-fixtures.ts:370-387`) | §4 (produto) + D-O4 (lacuna de código não se corrige editando código) | PQRS → OT é o comportamento fixado; lacuna vira item de gate | defeito-código |
| M11-03 | M11-mantenimiento.md:269 (D-4) | catálogo L60 (patrimônio = M23) vs debate-coo L103 (M15) | §5 | Patrimônio = M23; M15 é citofonía | resolvido |
| M11-04 | M11-mantenimiento.md:270 (D-5) | catálogo L52/267, 53/268, 61, 63/256 (IDs duplicados) | §5 | Catálogo prevalece; módulos perdedores ganham ID novo livre (LotFontes) | resolvido |
| M11-05 | M11-mantenimiento.md:267 (D-2) | modulo-personal-colaboradores l.193 (WorkTask) vs debate-coo L91–111 | Sem regra para modelo de entidades | Não escolhido | pendente-CEO |
| M12-01 | M12-iot-mqtt.md:5 | Brasil como escopo/futuro | D-O1 | "Brasil fora do sistema (D-O1)" | resolvido |
| M12-02 | M12-iot-mqtt.md:36 (G-HW-OEM) | critico L34,115,137 (`en progreso`) vs L89,336 (`abierto`) | §3 | `abierto` | resolvido |
| M12-03 | M12-iot-mqtt.md:37 (G-TENANT) | critico L25,80,109,127 vs L327 | §3 | `abierto` | resolvido |
| M12-04 | M12-iot-mqtt.md:39 (G-OPS) | critico L33,88,114,136 vs L335 | §3 | `abierto` | resolvido |
| M12-05 | M12-iot-mqtt.md:302 (D-1); infra/mqtt/mosquitto.conf:2 | Política (decisão/Judge): sem anônimo vs código `allow_anonymous true` | §1 + D-O4 (não editar `infra/`) | Política fixada; defeito de código, dono CTO | defeito-código |
| M12-06 | M12-iot-mqtt.md:306 (D-5) | integracion-hardware-acceso L22–23 (ZKTeco "Certificado" duplicado) vs acta-lab-h1 L5–9 (lab não montado) | §3 (acta H1 datada) | Lab `aguardando_lab`; matriz de Integrações corrigida | resolvido |
| M12-07 | M12-iot-mqtt.md:304 (D-3) | modulo-control-acceso L58 (P1) vs L59–60 (P2) | Sem regra de fase | Não escolhido | pendente-CEO |
| M12-08 | M12-iot-mqtt.md:305 (D-4) | catálogo L58–63 vs L249–256 (IDs M21–M26) | §5 (catálogo duplicado; numeração não decidida) | Não escolhido | pendente-CEO |
| M12-09 | M12-iot-mqtt.md:307 (D-6) | ADR-004 data 2026-12-09 vs programa 2026-12-08 | Sem regra (metadado) | Não escolhido | pendente-CEO |
| M12-10 | M12-iot-mqtt.md:308 (D-7) | integracion-hardware-acceso l.65 (remete a ADR-001) vs ADR-001 (não trata MQTT) | §2 (sem ADR aplicável) | Dono CTO | pendente-CEO |
| M13-01 | M13-fiscal-contabilidad.md:36 (B-4); :416 (D-5) | ADR-003 `accepted` (2026-12-08) vs debate-cfo `proposed` (2026-12-07) | §2 (ADR accepted > debate) | `accepted` (ADR-003) | resolvido |
| M13-02 | M13-fiscal-contabilidad.md:33 (B-1); :417 (D-6) | critico L31,113,134 (`en progreso`) vs L86,333 (`abierto`) | §3 | `abierto` | resolvido |
| M13-03 | M13-fiscal-contabilidad.md:412 (D-1) | Referência a ADR-022 (ausente no repo) vs D-J1 (pendente) | Sem regra; D-J1 não decidido | Referência removida | pendente-CEO |
| M13-04 | M13-fiscal-contabilidad.md:413 (D-2) | `FiscalDocumentProvider` (§3, §5) vs `ElectronicInvoiceProvider` (judge D2; integracion-dian §3) | Sem regra de nome de contrato | Dono CTO | pendente-CEO |
| M13-05 | M13-fiscal-contabilidad.md:418 (D-7); catalogo L50 vs L92 | Catálogo L50 (canônico) vs L92 (duplicata) | §5 | L50 canônica; L92 → LotFontes | resolvido |
| M13-06 | M13-fiscal-contabilidad.md:46,48,80,96,271–280 | `accountant_reviewer` (spec, marcado `proposto`) vs `roles.ts` (ausente) | Sem regra; papel novo | Não criado | pendente-CEO |
| M14-01 | M14-dashboards.md:5, :247, :357 (T-10, M14-10) | Brasil (`country_code = 'BR'` como jurisdição) | D-O1 | "Brasil fora do sistema (D-O1)" | resolvido |
| M14-02 | M14-dashboards.md:31 (G-OPS) | critico L33,88,114,136 vs L335 | §3 | `abierto` | resolvido |
| M14-03 | M14-dashboards.md:34 (G-COMPLIANCE-AUDIT) | critico L79 vs cluster-operacao-soporte | §3 | `abierto` | resolvido |
| M14-04 | M14-dashboards.md:35 (G-FISC/G-PAY) | critico L31–32 (`en progreso`) vs L86–87 (`abierto`) | §3 | `abierto` | resolvido |
| M14-05 | M14-dashboards.md:311 (G-TENANT) | critico L25,80 (`en progreso`) vs L109,127,327 (`abierto`) | §3 | `abierto` | resolvido |
| M14-06 | M14-dashboards.md:277 (D-2); catálogo L66–67 vs L301–302 | Catálogo L66–67 (M29 Publicidad, M30 Parceiros) vs IDs dos dashboards | §5 | Catálogo canônico; dashboards perdem ID → LotFontes | resolvido |
| M14-07 | M14-dashboards.md:276 (D-1) | wireframes l.10 / modelo l.154 ("fase 2") vs dashboards-personas (/consejo P1) | §4 (ambos produto) | Não escolhido | pendente-CEO |
| M14-08 | M14-dashboards.md:278 (D-3) | dashboard-plataforma-saas l.42 / dashboards-personas l.26 (`superadmin` vs `platform_operator`) vs `roles.ts:7` | Sem regra | Não escolhido | pendente-CEO |
| M14-09 | M14-dashboards.md:279 (D-4) | dashboard-plataforma-saas l.44–45 vs modulo-auditoria l.96–100 vs `roles.ts` | Sem regra | Não escolhido | pendente-CEO |
| M14-10 | M14-dashboards.md:310 | dashboards-personas.md duplicado (M1–M30 repetido) | Defeito de documento | Só uma citação mantida | resolvido |
| M15-01 | M15-citofonia-voip.md:28 (G-HW-OEM) | critico L34,89,115,137,336 (conflito interno) | §3 | `abierto` | resolvido |
| M15-02 | M15-citofonia-voip.md:30 (G-DPA-BIO) | critico L71,92,123 (`abierto`) vs L133 (`en progreso`) | §3 | `abierto` | resolvido |
| M15-03 | M15-citofonia-voip.md:33 (G-TENANT) | critico L25,80,109,127 vs L327 | §3 | `abierto` | resolvido |
| M15-04 | M15-citofonia-voip.md:34 (G-PAY) | critico L32,135 (`en progreso`) vs L87,334 (`abierto`) | §3 | `abierto` | resolvido |
| M15-05 | M15-citofonia-voip.md:35 (G-LEGAL-MKT) | critico L27,129 vs L82,110,329 | §3 | `abierto` | resolvido |
| M15-06 | M15-citofonia-voip.md:36 (G-OPS) | critico L33,88,114,136 vs L335 | §3 | `abierto` | resolvido |
| M15-07 | M15-citofonia-voip.md:251 (D-1); catálogo L52, L60 | Citofonía = M15 (catálogo L52) vs patrimonio com `module_id` M15 | §5 | Citofonía = M15; patrimônio = M23 (L60) | resolvido |
| M15-08 | M15-citofonia-voip.md:252 (D-2) | auditoria-sipho GAP-SIPHO-03 (Modo C primário) vs modulo-citofonia l.19 (partner primeiro) | Sem regra de precedência entre produtos | Não escolhido | pendente-CEO |
| M15-09 | M15-citofonia-voip.md:253 (D-3) | modulo-citofonia l.19 (partner) vs debate-critic l.392 (build) | §4 (produto > debate) — aponta partner | Dono CEO confirma | pendente-CEO |
| M15-10 | M15-citofonia-voip.md:254 (D-4) | modulo-citofonia l.77 (G-DPA-REC) vs critico (sem linha) | §6 (jurídico) + §3 | G-DPA-REC não registrado; gravação off | pendente-asesor |
| M15-11 | M15-citofonia-voip.md:256 (D-6) | plataforma-comunicaciones L140–141 ("Aplicado no desenho") vs G-LEGAL-COMMS-HORARIO `abierto` (critico L77) | §6 (mais restritivo; Q-5) | `abierto`; `[PENDENTE-ASESOR]` Q-5 | pendente-asesor |
| M15-12 | M15-citofonia-voip.md:258 (D-8) | modulo-citofonia l.91 (`ADR-008-voip-citofonia`) vs `ADR-008-ia-assistants.md` (`proposed`) | §2 (sem ADR aceito em conflito; numeração) | Não escolhido | pendente-CEO |
| M15-13 | M15-citofonia-voip.md:262 (D-12) | ADR-020 frontmatter `proposed` vs critico L75 `propuesto` | §2 (equivalentes) | `propuesto` = `proposed` | resolvido |
| M15-14 | M15-citofonia-voip.md:263 (D-13) | estados internos do critico (G-HW-OEM, G-PAY, G-LEGAL-MKT, G-DPA-BIO) | §3 | `abierto` | resolvido |
| M16-01 | M16-documentos-contratos.md:28 (G-TENANT) | critico L25 (`en progreso`) vs L327 (`abierto`) | §3 | `abierto` | resolvido |
| M16-02 | M16-documentos-contratos.md:29 (G-LEGAL-ASM); :304 (D-4) | critico L29 (`en progreso`) vs L84 (`abierto`) | §3 | `abierto` | resolvido |
| M16-03 | M16-documentos-contratos.md:301 (D-1) | modulo-documentos-contratos (custódia GestiaPH) vs ADR-018 (titularidade no Drive) | Sem regra explícita entre produto e ADR | Dono CEO | pendente-CEO |
| M16-04 | M16-documentos-contratos.md:302 (D-2) | M36 (`borrador`, `en_firma`, `completado`, `rechazado`, `vencido`) vs produto M16 (`draft`…`archived`) | §4 (produto vs produto) | Não escolhido | pendente-CEO |
| M16-05 | M16-documentos-contratos.md:303 (D-3) | ADR-005 L39 cita ADR-002 (Wompi); outbox em ADR-020 (`proposed`) | §2 (citação factual) | Correção de citação pendente | pendente-CEO |
| M16-06 | M16-documentos-contratos.md:307 (D-7) | Referência a ADR-022 (ausente) vs D-J1 (pendente) | Sem regra | Referência removida; depende de D-J1 | pendente-CEO |
| M16-07 | M16-documentos-contratos.md:308 (D-8) | M36 cita papel `legal_external` vs `roles.ts:6–19` (ausente) | Sem regra | Não criado | pendente-CEO |
| M16-08 | M16-documentos-contratos.md:310 (D-10) | ADR-006 (`accepted`, L3) vs estado `proposed` no registro | §2 (ADR accepted > proposed) | `accepted` (ADR-006 L3) | resolvido |
| M17-01 | M17-encuestas.md:20 (G-LEGAL-ASM); :199 (Q-7) | critico L29,132 (`en progreso`) vs L84,111 (`abierto`) | §3 | `abierto` | resolvido |
| M17-02 | M17-encuestas.md:21 (G-TENANT) | critico L25,80,127 (`en progreso`) vs L327 (`abierto`) | §3 | `abierto` | resolvido |
| M17-03 | M17-encuestas.md:26 (G-LEGAL-MKT) | critico L27 (`en progreso`) vs L82,110,129 (`abierto`) | §3 | `abierto` | resolvido |
| M17-04 | M17-encuestas.md:179 (D-1); catálogo L54, L261–269 | Encuestas = M17 (L54) vs multi-sede com mesmo ID | §5 | M17 mantido; multi-sede novo ID (LotFontes) | resolvido |
| M17-05 | M17-encuestas.md:180 (D-2) | spec `poll_vote` vs produto `PollResponse` / `voter_person_id` | Sem regra spec vs produto | Não escolhido | pendente-CEO |
| M17-06 | M17-encuestas.md:181 (D-3) | produto (padrão por unidade) vs RBAC do consejero | §4 (produto), mas mudança de comportamento é do dono | Não escolhido | pendente-CEO |
| M17-07 | M17-encuestas.md:182 (D-4) | produto `allow_change: true` vs spec (rejeita segundo voto) | §4 (produto > spec); mudança é do dono | Dono CEO confirma `allow_change` | pendente-CEO |
| M17-08 | M17-encuestas.md:183 (D-5) | catálogo (P2) vs produto (P1) | Sem regra de fase | Não escolhido | pendente-CEO |
| M17-09 | M17-encuestas.md:118 | "no Brasil" em §8.2 | D-O1 | "Brasil fora do sistema, D-O1" | resolvido |
| M18-01 | M18-mudanzas-censos.md:4, :146 | Brasil (plataforma / exceto Brasil) | D-O1 | "Brasil fora do sistema (D-O1)" | resolvido |
| M18-02 | M18-mudanzas-censos.md:206 (D-1) | produto P1 vs catálogo L55 (P2) | Sem regra de fase | Não escolhido | pendente-CEO |
| M18-03 | M18-mudanzas-censos.md:207 (D-2); catálogo L33, L39, L41 | M7 = Reservas (catálogo) vs M7 no parqueadero (produto) | §5 | M7 = Reservas; parqueadero recebe ID novo livre (LotFontes) | resolvido |
| M18-04 | M18-mudanzas-censos.md:26 (G-TENANT); :208 (D-3) | critico L25 (`en progreso`) vs L327 (`abierto`) | §3 | `abierto` | resolvido |
| M18-05 | M18-mudanzas-censos.md:27 (G-DPA-BIO); :209 (D-4) | critico L71,92,123 (`abierto`) vs L133 (`en progreso`) | §3 | `abierto` | resolvido |
| M18-06 | M18-mudanzas-censos.md:28 (G-HW-OEM) | M3-porteria.md:16 (`en progreso`) vs critico (`abierto` em gate sem dossiê) | §3 | `abierto` | resolvido |
| M19-01 | M19-ia-canales.md:27 (G-IA) | critico L35,90,116,138 (`en progreso` e `abierto`) | §3 | `abierto` | resolvido |
| M19-02 | M19-ia-canales.md:29 (G-TENANT) | critico L25,80,109,127 (`en progreso`) vs L327 (`abierto`) | §3 | `abierto` | resolvido |
| M19-03 | M19-ia-canales.md:30 (G-LEGAL-MKT) | critico L27,82,110,129 (`abierto` / `en progreso`) | §3 | `abierto` | resolvido |
| M19-04 | M19-ia-canales.md:357 (D-2); RN-4 :71 | ADR-008 (`proposed`, HITL) vs ADR-019 (`accepted`, ApprovalRequest) para ação não sensível | §2 (ADR accepted > proposed) para não sensível; HITL baseline até ratificação | HITL mantido como baseline; ratificação CEO | pendente-CEO |
| M19-05 | M19-ia-canales.md:362 (D-7) | ADR-010 (`accepted`) vs proposta anterior de BSP | §2 (ADR accepted) | Baileys (ADR-010) | resolvido |
| M19-06 | M19-ia-canales.md:364 (D-9); catálogo L56, L78 | etapas A/B/C (produto) vs M42 P1 (catálogo) | §4/§5 (fase não é ID) | Não escolhido | pendente-CEO |
| M19-07 | M19-ia-canales.md:365 (D-10); catálogo L75 | "Email M38" (spec) vs M38 = Google Workspace (catálogo L75) | §5 | M38 = Google Workspace; e-mail/SMS sem ID (G-COMMS-EMAIL-SMS); texto a corrigir | resolvido |
| M19-08 | M19-ia-canales.md:366 (D-11) | ADR-019 (default de horário) vs dictamen pendente | §6 (jurídico: mais restritivo) | `[PENDENTE-ASESOR]` Q-3 | pendente-asesor |
| M19-09 | M19-ia-canales.md:5, :374 (D-19), :411 | Brasil (LATAM exceto Brasil) | D-O1 | "fora do sistema (D-O1)" | resolvido |

## Conflitos que D-O3 não cobre

- Alocação de IDs novos para módulos perdedores (parqueadero, multi-sede, e-mail/SMS, dashboards M29/M30): D-O3 §5 só diz que o perdedor ganha ID novo; quem atribui não está definido. Encaminhado a LotFontes.
- Decisões de produto que mudam comportamento (M17-06, M17-07): D-O3 §4 favorece o produto, mas a mudança de regra pertence ao dono.
- Citações factuais erradas (M16-05 ADR-005 cita ADR-002; M12-09 data do ADR-004): não há regra para correção de citação.
- HITL versus ADR-019 para ação não sensível (M19-04): ADR accepted vence proposed, mas o baseline de segurança não tem regra própria.
- Modelo de entidades (M11-05, M13-04) e nomes de contrato (M13-04): sem regra de precedência entre produto e código.
- Defeitos de código com dono (M11-02, M12-05): aplicados pela D-O4 (sem edição de código); dono e prazo não estão no registro.

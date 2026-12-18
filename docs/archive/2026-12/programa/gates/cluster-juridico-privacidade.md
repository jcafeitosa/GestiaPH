# Cluster Jurídico-Privacidade: dossiê e debate

> Status: documentação de trabalho. Debate simulado por papel (não é decisão do CEO nem parecer jurídico). Nenhum item deste arquivo autoriza GA de E1–E6 nem código fora de E0 (mandato CEO, `critico-consolidado.md`).
> Idioma: pt-BR. Identificadores e nomes de arquivo em inglês. Textos de copy citados em es-CO.
> Data de referência: 2026-12-08 (data das fontes mais recentes do repo).

Gates do cluster (13): G-LEGAL-MKT, G-LEGAL-MSA, G-LEGAL-ASM, G-LEGAL-PQRS, G-LEGAL-OPS, G-LEGAL-COBRANZA, G-LEGAL-ESIGN, G-LEGAL-WHATSAPP, G-LEGAL-COMMS-HORARIO, G-COMMS-RETENCION, G-DPA-BIO, G-DPA-BIO-STAFF, G-DPA-GEO.

Regra de estado canônico usada neste dossiê (proposta, a aprovar pelo CEO):
- `abierto`: não existe dictamen, nem artefato enviado a asesor externo. Evidência: `docs/programa/debates/brief-revision-asesor-legal-co.md:110` marca "Envío a firma externa — Pendiente".
- `en progreso`: existe artefato redigido **e** decisão do CEO interina vigente, ou envio formal ao asesor.
- Nenhum gate legal passa a `cumplido` sem dictamen escrito do asesor externo.

---

## Escopo e gates

Tabela-fonte: `docs/programa/critico-consolidado.md` (linhas citadas abaixo). "Estado na tabela fonte" informa a linha exata. Onde a própria fonte não tem conflito, a coluna diz "sem conflito intra-tabela".

| Gate | Dimensão | Estado canônico proposto | Estado na tabela fonte (conflitos) | Dono | Dependência externa |
| --- | --- | --- | --- | --- | --- |
| G-LEGAL-MKT | Copy público, claims Ley 675/DIAN | `en progreso` (copy interino aceito pelo CEO; dictamen pendente; interino vencido) | `en progreso` (L33). Sem outra linha de estado. Conflito cross-doc: `copy-marketing-interino-es-co.md` frontmatter `valid_until: … 2026-03-31` já vencido | CMO + Legal ext. | Asesor CO: dictamen do copy |
| G-LEGAL-MSA | MSA es-CO, anexo 1581, subencargados | `abierto` | `abierto` (L34). Sem conflito intra-tabela. `acta-engagement` E4 diz MSA "externally drafted" (sem revisão) | Legal ext. + CFO | Asesor CO: MSA + anexo |
| G-LEGAL-ASM | Assembleias virtuais, acta, disclaimers | `abierto` (mudança: fonte diz `en progreso`) | `en progreso` (L35). Conflito: não há dictamen nem envio; disclaimers em `modulo-asambleas-copropiedad.md` são borrador | Legal + CPO | Asesor CO: Decretos 398/579 e validade da acta |
| G-LEGAL-PQRS | Plazos PQRS, matriz tipo→plazo | `abierto` (mudança: fonte diz `en progreso`) | `en progreso` (L36). Conflito cross-doc: `matriz-pqrs-tipos-plazos.md:3` `draft_pending_counsel` com dias default (ver Debate R1) | Legal + CPO | Asesor CO: prazos por tipo |
| G-LEGAL-OPS | Expedientes, comparendos, multas a cartera | `abierto` | `abierto` (L49). Sem conflito intra-tabela | Legal + CPO | Asesor CO: tipos de expediente e convivência |
| G-LEGAL-COBRANZA | L1 proveedor vs L2 directo, honorarios, judicial | `abierto` (mudança: fonte diz `en progreso`) | `en progreso` (L50). Plantilla R35 com campos em branco; CFO validação pendente | Legal + CFO + CPO | Asesor CO: modelo L1/L2 e honorarios |
| G-LEGAL-ESIGN | Firma electrónica M36, Ley 527 | `abierto` | `abierto` (L56). Sem conflito. ADR-005:18 já reserva validação de copy a G-LEGAL-ESIGN | Legal + CPO | Asesor CO: niveles de firma |
| G-LEGAL-WHATSAPP | WhatsApp Baileys, ToS Meta, Habeas | `abierto` | `abierto` (L57). Sem conflito intra-tabela. ADR-010:23 chama de "nuevo criterio" | Legal + CTO | Asesor CO: ToS Meta e opt-in |
| G-LEGAL-COMMS-HORARIO | Franjas Ley 2300 além de cobrança, excepción `crisis` | `abierto` | `abierto` (L83). Conflito cross-doc: `plataforma-comunicaciones-…md:140-141` diz "Aplicado no desenho (ADR-019)" para art. 3 e 4, e `critico-consolidado` tem G-AGENT-OPS "base legal Ley 2300 arts. 1–5 verificada" | Legal | Asesor CO: aplicabilidade Ley 2300 |
| G-COMMS-RETENCION | Retención de eventos, entregas, logs | `abierto` | `abierto` (L84). Sem conflito. Spec §13 (`plataforma-comunicaciones-…md:206-207`) | Legal + CTO | Asesor CO: prazo de retenção |
| G-DPA-BIO | Biometria visitante (portería, paquete) | `abierto` | `abierto` (L77). Sem conflito intra-tabela | Legal + CPO | Asesor CO: avisos e base legal |
| G-DPA-BIO-STAFF | Biometria colaborador (reloj) | `abierto` (mudança: fonte diz `en progreso`) | `en progreso` (L68). Anexo B1–B3 todos ⬜ (`anexo-biometria-colaborador-habeas.md:68-71`) | Legal + CPO | Asesor CO: texto B1; MSA anexo B2 |
| G-DPA-GEO | Geolocalização para marcación | `abierto` | `abierto` (L66). Sem conflito. Acordado no CHRO R6 (`debate-chro-detalle-es-co.md`, "Legal añade G-DPA-GEO") | Legal + CPO | Asesor CO: opt-in e retenção |

Mudanças de estado propostas (4) exigem decisão do CEO: G-LEGAL-ASM, G-LEGAL-PQRS, G-LEGAL-COBRANZA, G-DPA-BIO-STAFF passam de `en progreso` para `abierto`, porque não há envio ao asesor (brief:110). Mantém-se `en progreso` apenas no G-LEGAL-MKT, que tem decisão do CEO interina.

Observação de honestidade: não encontrei linhas duplicadas com estados diferentes para os gates deste cluster dentro de `critico-consolidado.md` (busca por `G-LEGAL-(MKT|ASM|PQRS)`, `G-DPA-BIO`, `G-LEGAL-MSA` retornou uma linha de tabela por gate; as demais menções são em listas de épicas, ADR e hallazgos). Os conflitos reais são entre documentos, citados na coluna.

---

## Evidência verificada

Legenda: **[código]** existe no repo; **[doc]** só documentação; **não encontrado no repo** quando a busca não achou nada.

### Documentos do cluster

- `docs/programa/critico-consolidado.md:33–36, 49–50, 56–57, 66, 68, 77, 83–84` — linhas de gate com estado e critérios GO (ver Dossiê).
- `docs/programa/critico-consolidado.md:97, 100` — gates bloqueando E2 e E5 (G-LEGAL-PQRS, MKT, MSA em E2; ASM e MKT em E5).
- `docs/programa/critico-consolidado.md:174, 180–181` — ADR-018 e pilares externos referenciam G-LEGAL-MSA, MKT/PQRS, e G-DPA-BIO-STAFF em CEO M39.
- `docs/programa/acta-engagement-asesor-legal-co.md:30, 38` — PQRS "draft_pending_counsel"; "Firmar contrato asesoría — CEO — PDF fora do repo" (pendente).
- `docs/programa/debates/brief-revision-asesor-legal-co.md:110` — "Envío a firma externa — Pendiente".
- `docs/programa/debates/debate-legal.md:45` — "no hay un solo temporizador universal".
- `docs/programa/debates/debate-legal.md:47` — copy que diga "cumple los plazos de la Ley 675" é risco de mala orientação.
- `docs/programa/debates/debate-legal.md:79` — biometria sem base legal e sem aviso = risco SIC.
- `docs/programa/debates/debate-legal.md:170` — Rodada 5 item 2: "¿Fijamos un número de días como 'plazo legal' por defecto en PQRS?" (sem resposta).
- `docs/product/copy-marketing-interino-es-co.md:6` — `valid_until: dictamen externo o 2026-03-31 (lo que ocurra primero)`. **Vencido** frente à data de referência.
- `docs/product/matriz-pqrs-tipos-plazos.md:3` — `status: draft_pending_counsel`.
- `docs/product/matriz-pqrs-tipos-plazos.md:15` — "SLA do SaaS ≠ plazo legal".
- `docs/product/modulo-asambleas-copropiedad.md` — "plazo mínimo configurable (no sustituye Ley 675)"; "Certificar validez legal del acta" fora de v1.
- `docs/product/plantilla-contrato-servicios-juridico-cobranza-l1-l2.md` — status draft; R35; honorarios em branco; "Porcentaje recuperación … tope".
- `docs/product/modulo-convivencia-sanciones.md` — "No automatizar multas sin revisión legal".
- `docs/product/modulo-gestion-juridica.md` — expedientes; alertas 90/60/30 dias; firma electrónica como roadmap.
- `docs/product/anexo-biometria-colaborador-habeas.md:32` — plantilla biométrica preferencialmente só no dispositivo.
- `docs/product/anexo-biometria-colaborador-habeas.md:46` — "Retención sugerida (configurable por conjunto)" — sem base legal documentada.
- `docs/product/anexo-biometria-colaborador-habeas.md:68–71` — B1–B4 todos ⬜.
- `docs/product/modulo-control-asistencia-ponto-colombia.md:88–90, 212–213` — modos `mobile_gps` (G-DPA-GEO), `biometric_face` (G-DPA-BIO-STAFF); "Opt-in; solo turno activo; coordenada puntual".
- `docs/product/modulo-control-asistencia-ponto-colombia.md:46` — "Geolocalización continua" fora de GA.
- `docs/product/disclaimers-m39-asistencia-laboral-ui.md:4` — gates G-RH-TIME-ENGINE, G-RH-LABORAL; `status: draft`; checklist T1 abogado ⬜.
- `docs/architecture/adr/ADR-005-firma-electronica-esign.md:18` — Ley 527/1999; "copy e níveis validados por advogado (G-LEGAL-ESIGN)"; "GestiaPH não é notaria".
- `docs/architecture/adr/ADR-005-firma-electronica-esign.md:37` — sello SHA-256; "não substitui firma qualificada DIAN sem processo legal próprio".
- `docs/architecture/adr/ADR-010-whatsapp-baileys.md:23` — "Riesgo ToS Meta … gate G-LEGAL-WHATSAPP (nuevo criterio) antes de GA comercial masivo".
- `docs/engineering/integracion-comunicaciones-whatsapp.md:45` — gate G-LEGAL-WHATSAPP: ToS Meta, Habeas, copy consentimiento.
- `docs/engineering/integracion-comunicaciones-whatsapp.md:123–124` — opt-in/opt-out; janelas horárias Ley 2300 no scheduler.
- `docs/engineering/integracion-comunicaciones-whatsapp.md:137` — retenção do histórico "não decidido".
- `docs/engineering/plataforma-comunicaciones-notificaciones-eventos.md:136–146` — §7: tabela Ley 2300 art. 3/4 "Aplicado no desenho (ADR-019)"; exceção `crisis` depende de G-LEGAL-COMMS-HORARIO; "canais externos só se a categoria for operativa e houver base legal verificada".
- `docs/engineering/plataforma-comunicaciones-notificaciones-eventos.md:201–212` — §13: G-LEGAL-COMMS-HORARIO, G-COMMS-RETENCION, G-WA-TEMPLATE (Legal + CTO).
- `docs/engineering/plataforma-comunicaciones-notificaciones-eventos.md:58` — `max_age` e réplicas dependem de G-COMMS-RETENCION.
- `docs/programa/debates/debate-cso-detalle-es-co.md:113–126` — R4: biometría off; visitantes sem template no PostgreSQL; "Retención metadatos incidente default 60 días (subir solo con asesoría)" — valor sem base legal.
- `docs/programa/debates/debate-coo.md` (R2, "Crítico") — foto de paquete = G-DPA-BIO; WhatsApp de paquetes sem opt-in.
- `docs/programa/debates/debate-chro-detalle-es-co.md` (R6, "Decisão Crítico" e Crítico bullet 2) — GPS só com política de conjunto, toggle colaborador e checklist legal.
- `docs/programa/debates/debate-chro-m39-asistencia.md` (R4) — facial sem G-DPA-BIO-STAFF; QR no MVP; huella após gate.
- `docs/programa/debates/debate-chro-detalle-es-co.md:341` — "Habeas primero: ningún geofence/GPS en producción sem política de conjunto firmada".

### Código e UI (busca em `apps/`)

- **[código]** `apps/api/src/app.ts:142–143` — `GET/POST /v1/pqrs` existem.
- **[código]** `apps/api/src/modules/operations/handlers.ts:46–118` — `handleCreatePqrs`: campos `subject`, `type_code`, roteamento; **sem campo de prazo/plazo** no payload nem na criação.
- **[código]** `apps/api/src/modules/operations/routing.ts:1–30` — 9 códigos PQRS; roteamento DEN→M25, ACC→M5; sem plazo.
- **[código]** `apps/api/src/modules/domain/dev-fixtures.ts:193–198` — fixture `PqrsRecord` sem campo de prazo legal.
- **[código]** `apps/api/src/integrations/openbot/tools.ts:18–44, 74–76` — `gestiaph_list_pqrs_open` e `gestiaph_draft_pqrs_reply` são stubs ("Stub E5: sin datos PQRS en E0").
- **[código]** `apps/api/src/integrations/agents/agent-card.ts:16` — card com "PQRS, cartera, portal" (risco de claim em G-LEGAL-MKT).
- **[código]** `apps/api/src/app.ts:147–148` — `GET /v1/porteria/visitors` existe, lista `VisitorLog` sem campos biométricos (`dev-fixtures.ts:109–112`).
- **[código]** `apps/api/src/payments/wompi-routes.ts:33–35` — aceite de tratamento de dados pessoais presigned (Wompi); fora dos gates deste cluster.
- **[código]** `apps/marketing/src/pages/index.astro:22` — "Marketing E0.3 — copy interino hasta dictamen Legal (G-LEGAL-MKT)." Aviso interno; não é claim, mas precisa sair antes de público.
- **[código]** `apps/web/src/locales/es-CO.ts:88, 95` — rótulos "PQRS (M5)".
- **Não encontrado no repo** (`apps/api/src`, `apps/web/src`, `apps/marketing/src`): biometria (`biometr`, `huella`, `facial`), geofence/geocerca/GPS de marcação, WhatsApp/Baileys, firma electrónica (`esign`, `firma electrónica`), assembleia virtual, horário de contato Ley 2300, retenção (`retention` com regra), consentimento/Habeas (`consent`, `opt_in`), expedientes/comparendos/multas.
- **Não encontrado no repo**: `docs/programa/brief-revision-asesor-legal-co.md`, `docs/programa/debate-legal.md`, `docs/programa/copy-marketing-interino-es-co.md` (caminhos reais: `docs/programa/debates/…` e `docs/product/…`).
- **Não encontrado no repo**: `ADR-019` referenciado como fonte da base legal Ley 2300 — existe como arquivo `docs/architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md`, mas a validação de texto da lei é citada como "verificada (secretariasenado)" em `critico-consolidado.md` (G-AGENT-OPS). Verificar texto ≠ parecer de aplicabilidade.

---

## Debate

Debate simulado por papel. Papéis: Legal (asesor interno simulado), CPO, CMO, CFO, Crítico. Não é decisão do CEO. Cada decisão marcada: **[CEO]** exige decisão do CEO; **[EXTERNO]** exige asesor ou outro externo; **[INTERNO]** pode ser decidida pelo time com base na fonte.

### Rodada 1 — Estados canônicos e regra de PQRS

**Proposta (Legal):** adotar a regra "abierto = sem artefato enviado ao asesor". Assim ASM, PQRS, COBRANZA e BIO-STAFF voltam a `abierto`. Não fixar dias default de PQRS na UI até dictamen (alinhado a `debate-legal.md:45` e checklist R5 item 2, linha 170).

**Crítica (Crítico):**
1. A regra deixa só um gate `en progreso` (MKT). Isso pode parecer retrocesso para o time, mas o CEO precisa decidir isso explicitamente, não por inércia.
2. `matriz-pqrs-tipos-plazos.md` atribui dias default (PQRS-PET 15 dias úteis; SUG 30; DEN 10; ACC 5; PAG 10; ASM 20; DAT 10) como "plazo orientativo default". Isso contradiz `debate-legal.md:45` ("no hay un solo temporizador universal") e a checklist R5. Não é consistente manter os números na matriz e dizer que não há default.
3. Não encontrei campo de prazo em `handleCreatePqrs` (`handlers.ts:46–118`). Se o plazo for implementado depois, precisa de parametrização obrigatória (ex.: `response_days_business` por conjunto), não default embutido.
4. O estado `en progreso` do PQRS na fonte pode justificar desbloquear E2 (`critico-consolidado.md:97`). Trocar para `abierto` bloqueia E2 de forma correta; o CEO deve saber disso.

**Decisão:**
- Estados: aprovar mudança de ASM, PQRS, COBRANZA e BIO-STAFF para `abierto`. **[CEO]**
- Matriz PQRS: remover números default da UI e de qualquer copy; manter como proposta a validar. **[EXTERNO]** para confirmar prazo por tipo.
- Regra de estado documentada no topo deste arquivo. **[INTERNO]**

### Rodada 2 — Copy público e claims (G-LEGAL-MKT)

**Proposta (CMO):** manter o copy interino aceito pelo CEO (`copy-marketing-interino-es-co.md`) até dictamen. Usar apenas as frases aprovadas da tabela do próprio copy.

**Crítica (Legal):**
5. O frontmatter diz `valid_until: … 2026-03-31`. Esta data já passou em relação à data de referência 2026-12-08. O copy não pode continuar em uso público sem decisão expressa do CEO renovando a validade. Isso é **[CEO]**, não do CMO.
6. A landing (`apps/marketing/src/pages/index.astro:22`) tem aviso interno "copy interino hasta dictamen". Esse texto não pode ir a produção público sem dictamen; é risco de vazamento.
7. `agent-card.ts:16` lista "PQRS, cartera, portal". É claim de capacidade que o copy P1–P6 pode proibir; precisa ser checado pelo asesor junto do copy.
8. Ley 675 e DIAN aparecem como claim proibido na fonte (L33). Não cabe ao time afirmar o que a Ley 675 exige; essa avaliação é do asesor. **[EXTERNO]**

**Decisão:**
- Renovar copy interino, retirar do público, ou aguardar dictamen. **[CEO]**
- Lista de frases aprovadas: perguntar ao asesor (ver Dossiê G-LEGAL-MKT). **[EXTERNO]**
- Revisar `agent-card.ts:16` e textos de landing contra a lista P1–P6. **[INTERNO]** (apenas para doc; código fora de E0 não se altera agora).

### Rodada 3 — Assembleias, cobrança e MSA (G-LEGAL-ASM, G-LEGAL-COBRANZA, G-LEGAL-MSA)

**Proposta (Legal):** assembleia virtual e acta: manter disclaimers "no sustituye Ley 675" e "no certifica validez legal" fora da v1 (`modulo-asambleas-copropiedad.md`). COBRANZA: L1 proveedor e L2 directo como modelos separados, honorarios com tope, judicial só com acta. MSA: enviar ao asesor antes do primeiro pagador.

**Crítica (CFO e Crítico):**
9. Os disclaimers de assembleia citam Ley 675 e Decretos 398/579 (`debate-legal` R3). Nenhum deles tem texto verificado no repo; o Crítico não aceita "vigência" sem confirmação do asesor.
10. Modelo de cobrança L2 direto implica GestiaPH ou o administrador receber honorários. Isso pode configurar intermediação; o CFO não pode validar honorarios antes da resposta do asesor.
11. MSA está `abierto` (L34), mas `acta-engagement` (E4) já diz "externally drafted". Se o MSA foi redigido externamente e não revisado, o gate continua aberto; não usar "externo" como sinônimo de revisado.

**Decisão:**
- ASM: `abierto`; disclaimers ficam como rascunho; nenhuma acta vinculante antes de dictamen. **[EXTERNO]** + **[CEO]** para GA E5.
- COBRANZA: `abierto`; contrato R35 não enviado; campos de honorarios permanecem em branco até dictamen e validação CFO. **[EXTERNO]** + **[CFO interno]**.
- MSA: `abierto`; enviar pacote MSA + anexo 1581 ao asesor. **[EXTERNO]**.

### Rodada 4 — Comunicações: horário Ley 2300, retenção, WhatsApp, e-signature (G-LEGAL-COMMS-HORARIO, G-COMMS-RETENCION, G-LEGAL-WHATSAPP, G-LEGAL-ESIGN)

**Proposta (CPO e CTO):** tratar `plataforma-comunicaciones…md §7` como fonte de horário. Exceção `crisis` (M6) fica bloqueada até G-LEGAL-COMMS-HORARIO. WhatsApp: só com opt-in registrado (ADR-010), GA comercial bloqueado até ToS Meta revisado. Retenção: não fixar número até G-COMMS-RETENCION.

**Crítica (Legal e Crítico):**
12. A spec §7 escreve "Aplicado no desenho (ADR-019)" para Ley 2300 art. 3 e 4 (`plataforma-comunicaciones…md:140–141`). Ao mesmo tempo o gate G-LEGAL-COMMS-HORARIO está `abierto`. Isso é contradição: aplicar a regra no desenho não substitui dictamen de aplicabilidade. Pedir ao CEO que a spec troque "aplicado" por "desenhado, pendente de dictamen".
13. `integracion-comunicaciones-whatsapp.md:124` diz que as janelas horárias da Ley 2300 se aplicam ao scheduler. O mesmo doc deixa a retenção do histórico como "não decidido" (L137). Se o asesor disser que a janela não se aplica a alguma categoria, o scheduler precisa de outra regra; não definir isso agora.
14. ADR-010 manda manter opt-in e Habeas, mas o `debate-coo` R2 diz que "WhatsApp paquetes sem opt-in" é risco não tratado. Nenhum dos dois documentos diz quem é responsável pelo consentimento (conjunto, administrador ou GestiaPH). Pergunta para o asesor.
15. ESIGN: ADR-005:37 diz que o sello SHA-256 e firma PDF não substituem firma qualificada DIAN. Copy que prometa "firma válida" fica proibido. O gate exige o texto validado, não só a arquitetura.
16. Retenção: não encontrei número de retenção legal em nenhuma fonte. `debate-cso-detalle-es-co.md:120` propõe "60 dias" para metadados de incidente "(subir solo con asesoría)". Isso é um default sem base; deve sair de qualquer doc de produto até dictamen.

**Decisão:**
- Horário: manter `abierto`; spec §7 deve trocar "aplicado" por "pendente de dictamen". **[INTERNO]** + **[EXTERNO]** (Legal).
- Retenção: manter `abierto`; remover "60 dias" de qualquer copy; não definir número. **[EXTERNO]**.
- WhatsApp GA: bloqueado até dictamen ToS. **[CEO]** decide o bloqueio; **[EXTERNO]** emite o parecer.
- ESIGN: copy de "firma válida" proibido até dictamen. **[EXTERNO]**.

### Rodada 5 — Biometria, geolocalização e checklist de dictamen (G-DPA-BIO, G-DPA-BIO-STAFF, G-DPA-GEO)

**Proposta (CPO, Legal):** biometria off por default em todos os tenants; visitante: documento e nome, foto com TTL configurável, template on-device; colaborador: QR no MVP, huella e facial só após B1–B3; geolocalização só com opt-in e turno ativo, default off.

**Crítica (Crítico e Legal):**
17. Biometria de visitante (`debate-cso-detalle-es-co.md:118`) fica "off por default", mas não há aviso aprovado (G-DPA-BIO "falta avisos aprobados", L77). Não pode existir feature de biometria em produção sem aviso em portería.
18. `debate-cso` R4 (`:124–126`) alerta que TTL curto destrói evidência pós-delito sem política de conjunto. Não há política escrita. O TTL "configurável" é uma decisão de conjunto, não de produto.
19. Bookmark CCTV sem auditoría de quem vê (`:124`) habilita abuso interno. Não é gate deste cluster, mas fica como risco de M21 para o CEO.
20. `anexo-biometria` B4 diz "facial staff não GA até B1–B3", e os três estão ⬜. G-DPA-BIO-STAFF deve estar `abierto` (ver Rodada 1).
21. G-DPA-GEO: `modulo-control-asistencia…:46` já exclui geolocalização contínua fora de GA; o `debate-chro` R6 aceitou opt-in + turno ativo. Falta o texto de consentimento e a política do conjunto. Sem isso, o toggle não pode ir a GA.
22. `debate-chro-detalle-es-co.md:341`: "Habeas primero — ningún geofence/GPS en producción". Esse é o critério GO real; não há registro de que o asesor o validou.
23. Sobre dados de visitante (placas, nomes, horários): `debate-legal.md:79` lista filtração como vetor de acoso. Nenhuma fonte define retenção de visitantes. Não encontrado no repo.

**Decisão:**
- G-DPA-BIO: `abierto`; biometria off; avisos de portería e política de conjunto antes de qualquer feature. **[EXTERNO]** + **[CEO]** para liberar biometria (fora de E0).
- G-DPA-BIO-STAFF: `abierto`; QR no MVP; facial/huella fora de GA. **[EXTERNO]** (B1–B3).
- G-DPA-GEO: `abierto`; default off; texto de consentimento e política do conjunto. **[EXTERNO]**.

---

## Dossiê por gate

Campos por gate: Critério GO (cópia da fonte); Falta para cumprido; Decisão CEO necessária; Ação externa; Pronto para desenvolver; Riscos abertos (máx. 3).

Cada pergunta numerada abaixo é para o asesor externo (CO) e não é parecer jurídico. Não há resposta ainda; todas estão pendentes.

### G-LEGAL-MKT

- **Critério GO:** "Checklist debate-legal R5; sin claims Ley 675/DIAN" (`critico-consolidado.md:33`). Owner CMO + Legal ext.
- **Falta para cumprido:** dictamen firmado do copy público; lista de frases aprovadas e proibidas; renovação ou retirada do copy interino vencido (`copy-marketing-interino-es-co.md:6`); remoção de aviso interno da landing (`index.astro:22`) antes de publicação; revisão de `agent-card.ts:16`.
- **Decisão CEO necessária:** sim. Pergunta exata: "Renovar a validade do copy interino (`valid_until` vencida em 2026-03-31) até dictamen, ou retirá-lo de marketing público agora?"
- **Ação externa (asesor CO, CMO):** enviar o copy interino e a tabela P1–P6 e pedir:
  1. Quais frases do copy interino são compatíveis com a legislação aplicável ao PH?
  2. Quais claims de Ley 675 ou DIAN devem sair do material público?
  3. Cabe comparar GestiaPH com concorrentes em público? Em que termos?
  4. A frase "Gestión inteligente para tu copropiedad" (es-CO, `index.astro`) tem risco de claim?
  5. A card de agente (`agent-card.ts:16`) e a landing podem afirmar "PQRS, cartera, portal" antes de E2/E5?
  6. O copy interino pode seguir em uso até o dictamen, ou precisa ser retirado agora?
- **Pronto para desenvolver quando liberado:** critérios de aceitação: (a) nenhuma frase de P1–P6 aparece em material público, verificada por lista; (b) landing sem aviso interno; (c) toda peça traz data de validade do copy. Testes: revisão manual com checklist, nenhum teste automatizado de texto. ADR necessário: nenhum (não é decisão de arquitetura).
- **Riscos abertos:** (1) copy vencido em uso; (2) claim de capacidade (PQRS, cartera) antes de E2/E5; (3) comparação com concorrentes sem dados.

### G-LEGAL-MSA

- **Critério GO:** "MSA es-CO + anexo 1581 antes 1.er pagador" (`critico-consolidado.md:34`). Owner Legal ext. + CFO.
- **Falta para cumprido:** MSA revisado (hoje só redigido externamente, `acta-engagement`); anexo de encargo de tratamento Ley 1581; lista de subencargados; cláusulas de responsabilidade, término, exportação e borrado; ley aplicável; separação multi-copropiedade (`coproperty_id`).
- **Decisão CEO necessária:** sim. Pergunta exata: "Autorizar o envio do pacote MSA + anexo 1581 ao asesor e aceitar que o primeiro pagador só entra após dictamen?"
- **Ação externa (asesor CO, CFO):** perguntas numeradas:
  1. O MSA e o anexo 1581 cumprem a normativa de encargo de tratamento para dados de residentes e colaboradores?
  2. Quem é responsável e quem é encargado: GestiaPH, administrador, conjunto?
  3. Quais subencargados devem constar (hosting, e-mail, WhatsApp, Wompi)? Precisam de contrato próprio?
  4. Limites de responsabilidade e indenização são válidos? Quais exigem cláusula específica?
  5. Quais condições de término, exportação e borrado de dados são obrigatórias?
  6. Como separar dados entre copropiedades no contrato?
  7. Qual lei e foro se aplicam ao contrato?
- **Pronto para desenvolver quando liberado:** critérios: (a) MSA e anexo assinados pelo cliente antes de qualquer cobrança; (b) cláusula de borrado testável; (c) lista de subencargados atualizada. Testes: aceitação manual. ADR necessário: nenhum novo; referenciar `ADR-001` (multi-tenant RLS) se o contrato descrever isolamento.
- **Riscos abertos:** (1) venda sem MSA revisado; (2) subencargado não listado; (3) cláusula de responsabilidade inválida.

### G-LEGAL-ASM

- **Critério GO:** "Disclaimers acta/modalidad; checklist abogado" (`critico-consolidado.md:35`). Owner Legal + CPO.
- **Falta para cumprido:** dictamen sobre assembleia virtual; disclaimers aprovados; validade da acta; checklist de gravação e identificação do votante.
- **Decisão CEO necessária:** sim. Pergunta exata: "Mudar G-LEGAL-ASM de `en progreso` para `abierto` e manter GA E5 bloqueado até dictamen?"
- **Ação externa (asesor CO, CPO):** perguntas:
  1. Qual é a situação normativa vigente das assembleias virtuais (Decretos 398 e 579, como citados em `debate-legal` R3, sem ano confirmado no repo)? Continuam vigentes para ordinárias e extraordinárias?
  2. Como deve ser identificado quem vota em assembleia virtual?
  3. Gravação de assembleia exige consentimento? De quem?
  4. Quais disclaimers de validade devem aparecer na acta?
  5. Como calcular quórum e coeficientes na modalidade virtual?
  6. A acta de borrador (M36) pode ser enviada a condóminos antes de aprovação?
- **Pronto para desenvolver quando liberado:** critérios: (a) acta traz disclaimer aprovado; (b) GA bloqueado sem checklist; (c) nenhuma frase "certifica validez". Testes: checklist de conteúdo. ADR necessário: nenhum novo.
- **Riscos abertos:** (1) acta usada como prova sem validade; (2) gravação sem consentimento; (3) quórum mal calculado.

### G-LEGAL-PQRS

- **Critério GO:** "Plazos configurables; matriz tipos→plazo firmada" (`critico-consolidado.md:36`). Owner Legal + CPO.
- **Falta para cumprido:** matriz revisada pelo asesor (`draft_pending_counsel`); decisão sobre dias default; parametrização por conjunto; copy de "não é garantia".
- **Decisão CEO necessária:** sim. Pergunta exata: "Aceitar que a UI não mostre dias default de PQRS até dictamen, e que a matriz fique como proposta?"
- **Ação externa (asesor CO, CPO):** perguntas:
  1. Qual é o fundamento legal de cada tipo PQRS (queja, reclamo, sugerencia, denuncia, acceso, pago, asamblea, datos)?
  2. Os dias da matriz (PQRS-PET 15, QUE 15, REC 15, SUG 30, DEN 10, ACC 5, PAG 10, ASM 20, DAT 10 dias úteis) podem ser default? Se não, qual regra aplica?
  3. Qual prazo vale para PQRS-DAT (derechos de titulares, Ley 1581)?
  4. Prórrogas: quando e como se documentam?
  5. Notificação válida fora da app: o que é obrigatório?
  6. Qual copy de "não é garantia de resposta" é necessário?
- **Pronto para desenvolver quando liberado:** critérios: (a) `handleCreatePqrs` aceita `response_days_business` obrigatório por conjunto, sem default embutido; (b) UI não mostra prazo sem parametrização; (c) matriz versionada com aprovação. Testes: payload sem prazo é rejeitado; prazo configurado aparece na listagem. ADR: a criar, se o prazo virar campo de contrato de API (não criar agora).
- **Riscos abertos:** (1) default legal errado gera mora do administrador; (2) SLA do SaaS confundido com plazo legal (`matriz:15`); (3) PQRS-DAT com prazo sem base.

### G-LEGAL-OPS

- **Critério GO:** "Tipos expediente, comparendos, plantillas sin sobrepromesa; multas a cartera solo con acta" (`critico-consolidado.md:49`). Owner Legal + CPO.
- **Falta para cumprido:** revisão do asesor de tipos de expediente (M22); processo de comparendos (M25); plantillas sem sobrepromesa; regra de multa a cartera com acta.
- **Decisão CEO necessária:** sim. Pergunta exata: "Confirmar que multas a cartera ficam bloqueadas (não automatizadas) até acta e revisão jurídica?"
- **Ação externa (asesor CO, CPO):** perguntas:
  1. Quais tipos de expediente são obrigatórios pela normativa de PH?
  2. Como deve ser o processo de comparendo e convivência (advertência, sanción)?
  3. Multa a cartera pode ser aplicada? Com quais garantias de contradicción?
  4. Os calendários de alerta (90/60/30 dias, `modulo-gestion-juridica.md`) geram obrigação para o administrador?
  5. As plantillas podem prometer resultado?
- **Pronto para desenvolver quando liberado:** critérios: (a) nenhuma multa gerada automaticamente; (b) todo comparendo exige revisão humana; (c) plantilla sem palavras de garantia. Testes: teste de fluxo de bloqueio de multa sem acta. ADR: nenhum novo.
- **Riscos abertos:** (1) multa automática sem garantias; (2) alertas tomados como prazo legal; (3) plantilla com promessa de resultado.

### G-LEGAL-COBRANZA

- **Critério GO:** "Modos L1 proveedor vs L2 directo; honorarios y % con tope; judicial con acta; sin «recuperación garantizada»" (`critico-consolidado.md:50`). Owner Legal + CFO + CPO.
- **Falta para cumprido:** modelo de contrato L1/L2 revisado (R35 em branco); tope de honorarios; regra de judicial com acta; copy sem "recuperación garantizada".
- **Decisão CEO necessária:** sim. Pergunta exata: "Mudar G-LEGAL-COBRANZA de `en progreso` para `abierto` e aceitar que L2 direto não entra em venda antes de dictamen?"
- **Ação externa (asesor CO, CFO):** perguntas:
  1. O modelo L2 (GestiaPH ou plataforma recebe honorarios) configura intermediação ou outra figura que exige licença?
  2. Modelo L1 (proveedor de abogado) é válido? Que cláusulas são obrigatórias?
  3. Qual tope de honorarios e porcentagem é aceitável?
  4. Cobrança judicial exige acta? Qual?
  5. Quais limites de comunicação de cobrança (Ley 2300) aplicam? (a aplicabilidade já está no gate de horário)
  6. "Recuperación garantizada" deve ser evitado? Que outras frases são proibidas?
- **Pronto para desenvolver quando liberado:** critérios: (a) campo de honorarios com tope e validação; (b) judicial bloqueado sem acta anexa; (c) L1/L2 como modos separados. Testes: validação de tope; bloqueio judicial sem acta. ADR: a criar se houver modelo de pagamento a terceiro (não criar agora).
- **Riscos abertos:** (1) L2 pode ser intermediação não licenciada; (2) honorarios sem tope; (3) "recuperación garantizada" em copy.

### G-LEGAL-ESIGN

- **Critério GO:** "Ley 527 copy; niveles firma; retención 1581 custodia GestiaPH; no notaría" (`critico-consolidado.md:56`). Owner Legal + CPO.
- **Falta para cumprido:** texto validado de níveis de firma; copy de validade (Ley 527); política de retenção de custódia (1581); aviso "GestiaPH não é notaría" em UI.
- **Decisão CEO necessária:** não (decisão interna: copy de firma só após dictamen). Confirmar se o CEO quer manter o bloqueio de copy "firma válida" até dictamen.
- **Ação externa (asesor CO, CPO):** perguntas:
  1. Quais níveis de firma o sistema pode oferecer sem ser firma cualificada? Qual copy de validade é permitido?
  2. Hash SHA-256 e certificado de plataforma (`ADR-005:37`) são suficientes como prova? Qual disclaimer é necessário?
  3. Qual é o prazo de retenção de custódia de firma (1581)? Quem é responsável?
  4. Como deve ser o aviso "não é notaría"?
  5. Actas assinadas em PDF com certificado de tenant têm validade?
- **Pronto para desenvolver quando liberado:** critérios: (a) nenhuma frase "firma válida" sem dictamen; (b) aviso "não é notaría" visível no fluxo; (c) hash e registro imutável (M34) testáveis. Testes: verificação de hash e de copy. ADR: ADR-005 existente (aceito); nenhum novo.
- **Riscos abertos:** (1) copy de validez sem base; (2) custódia sem prazo; (3) acta assinada tratada como firma qualificada.

### G-LEGAL-WHATSAPP

- **Critério GO:** "ToS Meta; Habeas opt-in; runbook QR/sesión" (`critico-consolidado.md:57`). Owner Legal + CTO; GA "WhatsApp incluido" MSA.
- **Falta para cumprido:** análise de ToS Meta para cliente não oficial (Baileys, ADR-010:23); texto de consentimento Habeas; runbook de QR e sessão; regra de quem coleta o opt-in.
- **Decisão CEO necessária:** sim. Pergunta exata: "Bloquear GA comercial de WhatsApp (Baileys) e 'WhatsApp incluido' no MSA até dictamen de ToS Meta?"
- **Ação externa (asesor CO, CTO):** perguntas:
  1. O uso de cliente não oficial (Baileys) viola os ToS de Meta? Qual é o risco para o cliente e para GestiaPH?
  2. Qual consentimento Habeas é necessário para envio de mensagens? Quem o coleta?
  3. O opt-out precisa ser registrado e respeitado de que forma?
  4. Pode incluir WhatsApp no MSA como "incluído"?
  5. Pode enviar mensagens de paquete (debate-coo R2) sem opt-in? Em que condições?
- **Pronto para desenvolver quando liberado:** critérios: (a) envio bloqueado sem opt-in registrado em `contact_preference`; (b) opt-out respeitado no mesmo tick; (c) runbook de QR e sessão. Testes: envio sem opt-in é rejeitado; opt-out bloqueia envio. ADR: ADR-010 existente; nova decisão se o risco ToS mudar a arquitetura (não criar agora).
- **Riscos abertos:** (1) bloqueio da conta WhatsApp por ToS; (2) envio sem opt-in; (3) "WhatsApp incluido" prometido sem gate.
- **Nota 2026-12-09 (decisão do dono, comunicada pelo Main):** o dono mantém Baileys (ADR-010) e aceita o risco de cliente não oficial. G-LEGAL-WHATSAPP segue `abierto` para parecer do asesor (perguntas 1–5 acima). Esta decisão ainda não consta em `decisoes-do-dono-2026-12-09.md`.

### G-LEGAL-COMMS-HORARIO

- **Critério GO:** "Dictamen sobre extensão de franjas y excepción `crisis`" (`critico-consolidado.md:83`). Owner Legal. Bloqueia avisos de crise M6.
- **Falta para cumprido:** dictamen sobre aplicabilidade de Ley 2300 art. 3 e 4 a categorias além de cobrança; regra da exceção `crisis`; copy de justificativa.
- **Decisão CEO necessária:** não para o dictamen; sim para decidir se a spec §7 troca "aplicado no desenho" por "pendente". Pergunta exata: "Autorizar a troca de 'aplicado' por 'pendente de dictamen' em `plataforma-comunicaciones…md:140–141`?"
- **Ação externa (asesor CO):** perguntas:
  1. Qual é a franja de contato da Ley 2300 aplicável, e para quais categorias (cobrança, expensas, avisos operativos, crise)?
  2. A exceção `crisis` (emergência) é válida? Que registro e aprovador são exigidos?
  3. Avisos de assembleia ou de agua/gas cortado entram na franja?
  4. Quem responde por envio fora da franja: administrador, conjunto ou GestiaPH?
- **Pronto para desenvolver quando liberado:** critérios: (a) regra de horário testada por categoria; (b) `crisis` exige justificativa e aprovador (campo obrigatório); (c) template fora de franja bloqueado. Testes: envio fora da franja bloqueado; `crisis` sem aprovador rejeitado. ADR: nenhum novo; reafirmar ADR-020.
- **Riscos abertos:** (1) aviso de crise bloqueado por regra errada; (2) `crisis` usado como brecha; (3) contradição entre spec e gate.

### G-COMMS-RETENCION

- **Critério GO:** "Prazo verificado com fonte legal" (`critico-consolidado.md:84`). Owner Legal + CTO; GA CM-2.
- **Falta para cumprido:** prazo de retenção de eventos, entregas, logs e dead letter; fonte legal verificada; decisão sobre histórico WhatsApp (`integracion-comunicaciones-whatsapp.md:137`).
- **Decisão CEO necessária:** não (decisão técnica depois do dictamen). Confirmar: "Remover o valor '60 dias' de qualquer copy até dictamen?"
- **Ação externa (asesor CO, CTO):** perguntas:
  1. Qual é o prazo de retenção de eventos, entregas e logs de comunicação?
  2. Quais obrigações de retenção (Ley 1581, tributária, contábil) se aplicam a cada tipo de registro?
  3. Logs de entrega de WhatsApp e e-mail contam como dado pessoal?
  4. Quem é responsável pela eliminação: GestiaPH ou conjunto?
  5. O histórico de inbound WhatsApp pode ser apagado a pedido do titular?
- **Pronto para desenvolver quando liberado:** critérios: (a) retenção por tipo de registro configurada e documentada; (b) borrado após prazo testado; (c) nenhum valor default sem dictamen. Testes: job de borrado com janela; teste de retenção por tipo. ADR: a criar se a retenção mudar `max_age` do NATS (não criar agora).
- **Riscos abertos:** (1) retenção indefinida contrária à minimização; (2) apagar log necessário; (3) default "60 dias" sem base.

### G-DPA-BIO

- **Critério GO:** "Bio off default; retención; avisos portería" (`critico-consolidado.md:77`). Owner Legal + CPO. Fonte: `debate-legal` R2, `debate-coo` R2, `debate-cso` R4–R5.
- **Falta para cumprido:** avisos de portería aprovados; política de retenção de foto e TTL; política de conjunto; registro RNBD (se aplicável, a verificar); decisão sobre foto de paquete.
- **Decisão CEO necessária:** sim. Pergunta exata: "Manter biometria visitante fora de GA até dictamen e avisos aprovados?"
- **Ação externa (asesor CO, CPO):** perguntas:
  1. Foto e nome de visitante são dado sensível? Qual base legal?
  2. Qual aviso de portería é obrigatório (físico e digital)?
  3. Qual retenção é válida para foto de visitante? TTL?
  4. Foto de paquete (debate-coo R2) é dado pessoal? Quais limites?
  5. Precisa de registro em RNBD? Quando?
  6. Qual é a responsabilidade do conjunto frente à GestiaPH?
- **Pronto para desenvolver quando liberado:** critérios: (a) biometria off por default em todo tenant; (b) aviso de portería exibido antes de captura; (c) TTL configurável com default aprovado. Testes: captura bloqueada com biometria off; aviso exibido antes da captura. ADR: a criar se houver template biométrico (on-device) — não criar agora.
- **Riscos abertos:** (1) filtração de visitantes; (2) TTL curto destrói evidência; (3) facial de terceiro sem DPIA.

### G-DPA-BIO-STAFF

- **Critério GO:** "Política empleador + finalidad marcación; enrolamiento; retención plantilla" (`critico-consolidado.md:68`). Owner Legal + CPO; GA huella/facial staff.
- **Falta para cumprido:** B1 (texto consentimento abogado), B2 (anexo MSA), B3 (distinção visitante vs colaborador). Todos ⬜.
- **Decisão CEO necessária:** sim. Pergunta exata: "Mudar G-DPA-BIO-STAFF de `en progreso` para `abierto` e manter facial e huella fora de GA?"
- **Ação externa (asesor CO, CPO):** perguntas:
  1. O consentimento do colaborador para biometria é válido (livre) dada a relação de trabalho?
  2. A finalidade de marcación justifica biometria, ou há método alternativo obrigatório?
  3. Retenção da plantilla: quanto e onde?
  4. Enrolamento: quem coleta e com que aviso?
  5. Biometria no dispositivo (on-device) reduz a obrigação? Em que medida?
- **Pronto para desenvolver quando liberado:** critérios: (a) QR como método padrão sem biometria; (b) facial/huella só com B1–B3 e consentimento registrado; (c) retenção documentada. Testes: marcación sem biometria funciona; biometria sem consentimento rejeitada. ADR: a criar se houver plantilla fora do dispositivo (não criar agora).
- **Riscos abertos:** (1) consentimento não livre em relação de trabalho; (2) plantilla em nuvem sem política; (3) substituição de método sem alternativa.

### G-DPA-GEO

- **Critério GO:** "Opt-in colaborador; solo turno activo; default off tenant" (`critico-consolidado.md:66`). Owner Legal + CPO; GA geofence RH / M39-D.
- **Falta para cumprido:** texto de consentimento; política de conjunto; toggle por colaborador; registro de auditoria; decisão sobre retenção de coordenada.
- **Decisão CEO necessária:** não (decisão de produto default off já aceita pelo CEO via CHRO R6). Confirmar: "Manter geofence fora de GA até dictamen?"
- **Ação externa (asesor CO, CPO):** perguntas:
  1. Geolocalização de colaborador para marcación é válida com opt-in? O opt-in é livre na relação de trabalho?
  2. Quanto tempo pode ser guardada a coordenada?
  3. Pode ser coletada só no turno ativo? Qual aviso é exigido?
  4. Quem é responsável pelo dado: empleador ou GestiaPH?
- **Pronto para desenvolver quando liberado:** critérios: (a) default off no tenant; (b) coordenada só no turno ativo; (c) opt-in registrado com versão. Testes: geofence bloqueado com default off; coordenada fora do turno não é gravada. ADR: nenhum novo.
- **Riscos abertos:** (1) geolocalização contínua fora do turno; (2) opt-in não livre; (3) retenção de coordenada sem prazo.

---

## Backlog de desenvolvimento preparado

Todos os itens estão **bloqueados**: código fora de E0 não é permitido (mandato CEO). Os itens descrevem entregáveis de documentação e critérios para quando forem liberados. Épica indica onde o item entra quando liberado.

| ID | Gate | Entregável | Dependência | Épica |
| --- | --- | --- | --- | --- |
| JUR-1 | Todos | Regra de estado canônico aprovada e aplicada na tabela-fonte | CEO | E0 (doc) |
| JUR-2 | Todos legais | Pacote de revisão externa (brief A–F) enviado com contrato assinado | CEO assina contrato | E0 (doc) |
| JUR-3 | G-LEGAL-MKT | Copy com data de validade renovada ou retirado; lista P1–P6 atualizada | CEO + dictamen | E0 (doc) |
| JUR-4 | G-LEGAL-MSA | MSA e anexo 1581 revisados pelo asesor | JUR-2 | Pré-venda |
| JUR-5 | G-LEGAL-PQRS | Matriz PQRS revisada; regra de parametrização `response_days_business` por conjunto | JUR-2, dictamen | E2 |
| JUR-6 | G-LEGAL-ASM | Checklist de assembleia virtual e disclaimers aprovados | JUR-2 | E5 |
| JUR-7 | G-LEGAL-OPS | Tipos de expediente e regra de multa com acta | JUR-2 | M22/M25 |
| JUR-8 | G-LEGAL-COBRANZA | Modelo L1/L2 e honorarios com tope; judicial com acta | JUR-2, CFO | M22/M8 |
| JUR-9 | G-LEGAL-ESIGN | Copy de níveis de firma e aviso "não é notaría" | JUR-2 | M36 |
| JUR-10 | G-LEGAL-WHATSAPP | Análise ToS Meta e texto de consentimento Habeas | JUR-2, CEO | WA-0 |
| JUR-11 | G-LEGAL-COMMS-HORARIO | Regra de franja e de exceção `crisis` por categoria | JUR-2 | CM-3 |
| JUR-12 | G-COMMS-RETENCION | Prazo de retenção por tipo de registro | JUR-2 | CM-2 |
| JUR-13 | G-DPA-BIO | Avisos de portería e TTL de foto aprovados | JUR-2, CEO | M3/M21/M12 |
| JUR-14 | G-DPA-BIO-STAFF | Textos B1–B3 aprovados | JUR-2 | M39 |
| JUR-15 | G-DPA-GEO | Consentimento de geolocalização e política de conjunto | JUR-2 | M39-D |

---

## Pendências para o CEO

1. **Assinar contrato com o asesor CO e liberar o envio do pacote de revisão** (acta E1: "PDF fora do repo"; brief:110 "Pendiente"). Sem isso, nenhum gate legal avança.
2. **Renovar ou retirar o copy interino de marketing** (`copy-marketing-interino-es-co.md:6`, vencido em 2026-03-31).
3. **Aprovar a regra de estado e as 4 mudanças** (ASM, PQRS, COBRANZA, BIO-STAFF para `abierto`).
4. **Bloquear GA de WhatsApp (Baileys) e "WhatsApp incluido" no MSA até dictamen de ToS Meta** (ADR-010:23).
5. **Confirmar que a UI não mostra dias default de PQRS até dictamen** (contradição com `debate-legal` R1 e R5, e com a matriz).
6. **Manter biometria visitante e facial/huella staff fora de GA até dictamen.**

Três pendências mais críticas para o orquestrador: (1) contrato e envio ao asesor; (2) copy vencido; (3) WhatsApp GA.

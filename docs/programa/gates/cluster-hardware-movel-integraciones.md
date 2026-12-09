# Cluster Hardware, móvel e integrações: dossiê e debate

**Fonte de verdade:** [critico-consolidado.md](../critico-consolidado.md), tabela 2026-12-09 (linhas 20–95), tabela 2026-12-08 (linhas 107–138) e plantilla (linhas 323–342).
**Data de referência:** 2026-12-09.
**Natureza:** debate simulado por papel (CTO, Integrações, CSO, CFO, Legal, Crítico). Não é decisão do CEO. Decisões que exigem CEO ou externo estão marcadas com **[CEO]** ou **[EXTERNO]**.
**Mandato vigente:** sem código fora da Épica E0 (ADR-001, `apps/api`); sem GA de E1–E6 até os gates fecharem. Este dossiê não emite parecer jurídico.

---

## Escopo e gates

Regra de estado usada aqui (proposta para o Crítico validar):

- `abierto`: critério GO operacional não cumprido.
- `en progreso`: trabalho operacional iniciado, com evidência parcial no repo.
- `doc cumplido`: só quando o critério GO é documental.
- Estados válidos da fonte: `abierto` | `en progreso` | `cumplido` | `waived` (`waived` só com CEO e risco aceito). Crítico registra evidência; o owner fecha com prova operativa (critico-consolidado.md:12).

| Gate | Dimensão | Estado canônico proposto | Estado na tabela fonte (conflitos) | Dono | Dependência externa |
| --- | --- | --- | --- | --- | --- |
| **G-HW-OEM** | Hardware de acesso (ZKTeco, Hikvision, mTLS, MQTT) | `abierto` | **Conflito interno:** `en progreso` (linha 34, tabela 12-09; linhas 115 e 137, tabela 12-08) vs `abierto` (linha 89, tabela 12-09; linha 336, plantilla). Judge D4/D5 e decisoes-pendentes-integracoes.md:32 usam `en progreso` só como estado de planejamento. | Integrações + CTO | Lab físico ZKTeco + Hikvision (não montado, acta-lab-h1-hardware.md:7); fabricantes (licença SDK/ISAPI para integrador) |
| **G-MOBILE-STORE** | Apps nativas na loja | `abierto` | Consistente: `abierto` (linha 56). Plantilla (linha 82) não traz estado distinto. | CPO + CTO (CPO não está no roster deste cluster) | Contas Apple Developer e Google Play; asesor legal (privacy policy es-CO); G-PAY (wallets) |
| **G-GOOGLE-WORKSPACE** | Gmail, Calendar, Drive (M38) | `abierto` | Consistente: `abierto` (linha 55). Conflito de **documento**: ADR-006 `status: proposed` (ADR-006:3) vs `accepted CEO` (acta-adr-aceite-documental.md:19). ADR-018 `accepted` (2026-12-08) emenda ADR-006. | Legal + CTO | DPA Google; revisão OAuth Google para escopos `gmail.*` (ADR-018:97, "não decidido"); asesor legal |
| **G-FIN-RECON** | Conciliação multicapa (M35) | `en progreso` | **Conflito:** `doc cumplido` (linha 45, tabela 12-09) vs "G-FIN-RECON doc" (debate-cfo-m35-m36-finanzas-aprobaciones.md:21) vs "G-FIN-RECON en progreso" (debate-cfo:75). Critério GO inclui match Wompi↔banco↔M13, que não existe no código. | CFO + CTO | Piloto com banco (extratos reais); contador externo (validação NIIF do match); settlement Wompi (G-PAY, modulo-finanzas-conciliacion-multicapa.md:93) |
| **G-BANK-MCP** | Adapters MCP bancos CO (Top 3) | `abierto` | **Conflito de critério:** `doc cumplido` (linha 46). O critério GO é operacional ("Top 3 … lectura; vault; sin pagos salientes v1") e o checklist tem 7 itens ⬜ e 0 ✅ (checklist-piloto-bancos-mcp.md:22). `doc cumplido` vale só para os documentos ADR-017 e engenharia. | CFO + CTO | Contrato/sandbox de desarrollador com Bancolombia, Davivienda e Banco de Bogotá; asesor legal (perguntas sobre dados bancários) |

---

## Evidência verificada

Legenda: **[código]** = existe no repo; **[doc]** = só documentação; **NÃO ENCONTRADO** = verificado por busca, sem ocorrência.

### Código (`apps/`, `packages/`, `infra/`)

- **[código]** `apps/api/src/modules/finance/handlers.ts:36–45`: endpoint de fechamento que devolve `bank_reconciled`, `wompi_matched`, `ledger_closed`; default `false` (l.45). Não há importador nem matcher.
- **[código]** `apps/api/src/payments/wompi-routes.ts`: rotas Wompi existentes; não é conciliação bancária.
- **[código]** `apps/api/src/integrations/agents/` e `apps/api/src/integrations/openbot/`: MCP de agentes (ADR-016), **não** adapters bancários.
- **[código]** `packages/contracts/` e `packages/openbot-plugin/` (usa `@modelcontextprotocol/sdk`, `packages/openbot-plugin/package.json:12`): nenhum adapter bancário.
- **[código]** `infra/mqtt/mosquitto.conf:1–2`: `listener 1883` e `allow_anonymous true`. Configuração de broker com anônimo ligado, no repo. Contraria D5 (judge-avaliacao-decisoes.md:147–158) e ADR-004 se usada em staging/prod. Não está em `apps/`.
- **NÃO ENCONTRADO:** cliente MQTT em `apps/api` (a única ocorrência de `mqtt` é um literal de tipo em `apps/api/src/modules/domain/dev-fixtures.ts:79`).
- **NÃO ENCONTRADO:** `apps/api/src/access/`, `apps/access-agent/`, adaptadores ZKTeco ou Hikvision.
- **NÃO ENCONTRADO:** `apps/api/src/integrations/google/` (catálogo, mcp-adapters-catalog.md, lista INT-GOOGLE em `integrations/google/`).
- **NÃO ENCONTRADO:** `packages/mcp-adapters/` (paquete de INT-BANK-*, mcp-adapters-catalog.md).
- **NÃO ENCONTRADO:** importador OFX/CSV (busca `ofx|csv` em `apps/api/src` e `apps/web/src`, sem resultado).
- **NÃO ENCONTRADO:** apps móveis. `apps/` contém só `api`, `marketing`, `web`. Os alvos `ios-resident`, `ios-field`, `android-resident`, `android-field` de apps-mobile-ios-android.md:17 não existem.
- **NÃO ENCONTRADO:** `supported_models[]` como código ou dado; o termo aparece só em docs (integracion-hardware-acceso.md, acta-lab-h1-hardware.md, acta-lab-h1-plan-ejecucion-ceo.md).

### Documentação (só doc)

**G-HW-OEM**
- ADR-004 `status: accepted (CEO)` (ADR-004:3). Lab ZKTeco + Hikvision obrigatório antes de "Soportado" (integracion-hardware-acceso.md:18, 22–24).
- acta-lab-h1-hardware.md:7 "laboratorio no montado"; :15–18 equipos `_pending_`; :62–71 casos H1-T1…T6; :101–109 bloco de front-matter duplicado (`status: aguardando_lab`, 2026-12-07); :59 referencia `brain/research/…` (`brain/` NÃO ENCONTRADO).
- acta-lab-h1-plan-ejecucion-ceo.md:5 aprovação 2026-12-08; :23–29 cronograma: H1-P0 2026-12-22, **H1-P1 2026-01-15** e **H1-P2 2026-01-22 a 2026-01-24** (datas anteriores à aprovação e ao P0).
- integracion-hardware-acceso.md:22–23 ZKTeco aparece duas vezes ("ref. #1" e "ref. #1 candidato"); :29 e :31 regra duplicada; :43 matriz de modelos "no en este doc" (ver NÃO ENCONTRADO acima); :61–69 checklist G-HW-1…G-HW-7; :71 e :74 NO-GO GA E2 escrita; :57–59 e :72–74 blocos duplicados; :44 "cloud-direct" coexiste com D4 (agente único, judge-avaliacao-decisoes.md:188); :140–142 ACL duplicada, "dev actual es solo scaffold".
- judge-avaliacao-decisoes.md:126–133 (D4): "G-HW-OEM continua aberto até acta lab". :147–158 (D5): gate fecha com teste de fuga, não com data.
- decisoes-pendentes-integracoes.md:32: `En progreso`, "falta lab".
- critico-consolidado.md:150 E2 NO-GO GA OEM; :310 E6 NO-GO G-HW-OEM; :174 R36 (marketing "5 OEM" proibido).
- debate-integracoes.md:203–238 (Rodada 5): critérios de saída (acta H1 com modelos, firmware, latência; Dahua/HID/Suprema em backlog). :298–342 síntese.
- red-team-wave-c-critico.md:25: colisão de IDs G-PAY, G-HW-OEM e G-OPS com significados distintos.

**G-GOOGLE-WORKSPACE**
- modulo-google-workspace-conjunto.md:26 OAuth próprio por ámbito; :19 titularidade do cliente (L1/L2); :142 "DPA Google + anexo GestiaPH (G-GOOGLE-WORKSPACE)"; :148 gate; :154 exclusão de OAuth misto.
- integracion-google-workspace.md:3 `status: draft`; :24 Domain-wide delegation ("L1 manages many coproperties"); :33–35 escopos indicativos; seção "Verification checklist" (pré-GA).
- ADR-018 `accepted` (2026-12-08), :97 "Revisão OAuth Google e DPA … (G-LEGAL-MSA, G-GOOGLE-WORKSPACE)". DWD não usada para conjuntos (resumo ADR-018).
- ADR-006:3 `status: proposed`; acta-adr-aceite-documental.md:19 `accepted CEO`.

**G-MOBILE-STORE**
- apps-mobile-ios-android.md:1–4 `status: accepted`; :17 layout alvo `ios-resident`; :31–32 Keychain e PassKit; :45 Google Pay API; :60 sem secretos Wompi no binário; :63–66 PWA deprecated após GA nativo.
- modulo-apps-moviles-nativas.md:62 E3 Residente com wallets + Wompi; :69 D13 wallets; :77 risco "review App Store / Play: sem pagos in-app fora de guidelines"; :82 G-MOBILE-STORE (privacidade, conta demo, screenshots es-CO); :83 G-PAY (wallets).
- critico-consolidado.md:56 "falta binaries".

**G-FIN-RECON e G-BANK-MCP**
- integracion-open-banking-conciliacion.md:3–4 `status: draft`; :14–20 fases C1 (CSV/OFX, gate G-FIN-RECON doc), C2 (MCP bancos, gate G-BANK-MCP + piloto), C2b (agregador, CFO avalia), C3.
- integracion-bancos-colombia-top3-mcp.md (lido): Top 3 CO; ADR-017.
- mcp-adapters-catalog.md, tabela: INT-BANK-BCOL/DAV/BBOG com estado `doc I1`; tools `bank_list_accounts`, `bank_fetch_movements`, `bank_get_balance`, `bank_connection_health`; onboarding com "ADR ou anexo si maneja dinero/PII".
- checklist-piloto-bancos-mcp.md:10 "Doc-only hasta credenciales sandbox"; :22 "Contrato desarrollador / sandbox activo ⬜" (7 ⬜, 0 ✅).
- ADR-017 `accepted`; :72 fase I2 (Bancolombia sandbox, 1 conjunto); :82 "Sin contrato sandbox banco → NO-GO promesa GA".
- modulo-finanzas-conciliacion-multicapa.md:93 "Sin prometer open banking día 1; CSV/OFX documentado".
- debate-cfo-m35-m36-finanzas-aprobaciones.md:21 "G-FIN-RECON doc; open banking post GA piloto"; :75 "G-FIN-RECON en progreso".
- critico-consolidado.md:45 (`doc cumplido`), :46 (`doc cumplido`), :183 R45 (DPT-03 sem M35).

---

## Debate

Papéis: **CTO**, **Integrações**, **CSO**, **CFO**, **Legal** (não emite parecer; formula perguntas ao asesor), **Crítico** (objeções numeradas C1…C15).

### Rodada 1: estados canônicos

**Proposta (CTO):** adotar a regra de estado da seção "Escopo e gates". Estado baseado em evidência com caminho:linha. Os cinco gates ficam: G-HW-OEM `abierto`, G-MOBILE-STORE `abierto`, G-GOOGLE-WORKSPACE `abierto`, G-FIN-RECON `en progreso`, G-BANK-MCP `abierto`.

**Crítica (Crítico):**
- **C1.** `doc cumplido` em G-BANK-MCP (critico-consolidado.md:46) não cabe: o critério GO é operacional ("Top 3 … lectura; vault"), e o checklist está em 0 ✅ de 7 itens.
- **C2.** G-FIN-RECON tem três estados no repo (linha 45 `doc cumplido`; debate-cfo:21 "doc"; debate-cfo:75 "en progreso"). O match Wompi↔banco↔M13 não existe (handlers.ts:45 devolve `false` por padrão). Proposta de `doc cumplido` só para o documento C1, e não para o gate.
- **C3.** G-HW-OEM aparece em `en progreso` e `abierto` na mesma tabela 12-09 (linhas 34 e 89). Não se pode ter dois estados para um gate na mesma data.

**Decisão (CTO + Crítico):** aceitar a proposta. Adotar a regra `doc cumplido` só para critério documental. Alterar a tabela fonte **[CEO]**, porque o estado é decisão de programa. Owner fecha com prova operativa.

### Rodada 2: G-HW-OEM (escopo H1 e lab)

**Proposta (Integrações):** H1 com ZKTeco (PUSH HTTP) e Hikvision (ISAPI), em duas fases. Fase 2a: leitura de eventos (H1-T2), filas e ACL (H1-T5, H1-T6), sem apertura remota. Fase 2b: escrita (visitante H1-T3, apertura H1-T4) só após acta GO.

**Crítica (CSO e Crítico):**
- **C4.** Cronograma do plano de lab tem H1-P1 em 2026-01-15 e H1-P2 em 2026-01-22 a 24, anteriores à aprovação de 2026-12-08 (acta-lab-h1-plan-ejecucion-ceo.md:5, :23–29). A sessão não pode ser "Ene/2026" (critico-consolidado.md:34) se o plano é de 2026-12. Datas precisam ser reemitidas.
- **C5.** `infra/mqtt/mosquitto.conf:2` tem `allow_anonymous true`. D5 e ADR-004 exigem sem anônimo antes do primeiro edge real. A decisão de como isolar o dev dessa config é do CTO (e não consta em ADR-001, que trata de RLS).
- **C6.** A matriz firmware/modelo (G-HW-2, integracion-hardware-acceso.md:64) não existe no repo: `supported_models[]` só aparece em docs. Sem ela, o copy "certificado" é promessa sem base (R36).
- **C7.** Reconhecimento facial no kiosco (integracion-hardware-acceso.md:179) é tratamento de dado biométrico. "Sem dados reais de copropietarios" (acta-lab-h1-hardware.md:39) não resolve a base legal. Pergunta ao asesor, não parecer.

**Decisão (Integrações + CTO + CSO):** aceitar o split 2a/2b. Reemitir datas do cronograma **[CEO]**. Decidir a política de broker dev/staging **[CTO]**. Perguntas de biometria ao asesor **[EXTERNO]**.

### Rodada 3: G-GOOGLE-WORKSPACE (modelo e escopos)

**Proposta (Integrações + CTO):** T1 (Gmail próprio), T2 (Workspace próprio) e T3 (conta gerida, add-on pago), conforme ADR-018. `drive.file` como padrão. Admin SDK só em T3.

**Crítica (Legal e Crítico):**
- **C8.** Escopos `gmail.*` dependem de revisão OAuth do Google e DPA (ADR-018:97 "não decidido"). Sem isso não há GA. Verificar na documentação oficial vigente se escopos restritos exigem avaliação de segurança de terceiros (INFERÊNCIA; não confirmado nesta rodada).
- **C9.** ADR-006 é `proposed` no arquivo (ADR-006:3), mas a acta registra `accepted CEO` (acta-adr-aceite-documental.md:19). Quem governa o gate depende do status real. Não resolvido no repo.
- **C10.** Não há conflito de fato: integracion-google-workspace.md:24 e ADR-006:20 limitam DWD a L1 empresa; ADR-018:42 proíbe DWD para conjuntos. O risco é uso indevido de DWD em um conjunto. Pergunta de documento: ADR-006 segue `status: proposed` (ADR-006:3).

**Decisão (CTO + Legal):** usar ADR-018 como referência. Fechar status de ADR-006 e a DWD **[CEO]**. DPA e revisão OAuth **[EXTERNO]**: Google e asesor legal, com perguntas (titularidade, base legal para indexação de correo residente, retenção conforme G-LEGAL-OPS). Sem parecer deste cluster.

### Rodada 4: G-BANK-MCP e G-FIN-RECON

**Proposta (CFO):** piloto Bancolombia em 1 conjunto (ADR-017 I2), somente leitura, credenciais no vault, C1 (CSV/OFX) antes de C2 (MCP). Pagos salientes fora do v1.

**Crítica (Crítico e CTO):**
- **C11.** Nenhum adapter bancário existe (`packages/mcp-adapters/` NÃO ENCONTRADO). Todas as tools `bank_*` são só contrato em doc.
- **C12.** Checklist: 0 ✅ e 7 ⬜, incluindo "Contrato desarrollador / sandbox activo" (checklist-piloto-bancos-mcp.md:22). ADR-017:82 diz NO-GO para promessa GA sem sandbox.
- **C13.** Sem importador OFX/CSV (NÃO ENCONTRADO). O fechamento (handlers.ts:45) devolve `bank_reconciled: false` sem nenhuma conciliação, o que pode ser lido como cumprimento se o estado for `doc cumplido`.
- **C14.** Legal não tem como validar o regime aplicável a extratos de terceiros sem asesor. A proposta do CFO assume consentimento e leitura de cuenta de recaudo, mas isso é pergunta jurídica, não premissa.

**Decisão (CFO + CTO):** G-FIN-RECON `en progreso` **[CEO]**. G-BANK-MCP `abierto` **[CEO]**. Escolha do banco piloto e pedido de sandbox **[CEO]** (ADR-017 I2 já indica Bancolombia). Sandbox e contrato **[EXTERNO]** com os bancos. Perguntas de regime ao asesor **[EXTERNO]**.

### Rodada 5: G-MOBILE-STORE e síntese

**Proposta (CTO):** duas apps nativas (Swift e Kotlin), `co.gestiaph.resident` (E3) e `co.gestiaph.field` (E5). PWA como fallback até o GA. Wallets (Apple Pay e Google Pay) entram no E3.

**Crítica (Crítico e Legal):**
- **C15.** O owner de G-MOBILE-STORE é "CPO + CTO" (critico-consolidado.md:56), e não há CPO no roster deste cluster. Owner precisa de decisão **[CEO]**. Além disso, as wallets dependem de G-PAY (modulo-apps-moviles-nativas.md:62, :69, :82–83), e o risco de review de loja (:77) não foi testado contra as diretrizes vigentes (não verificado nesta rodada).

**Decisão (CTO + Crítico):** G-MOBILE-STORE `abierto`. Owner **[CEO]**. Contas de loja e política de privacidade es-CO **[EXTERNO]** (Apple, Google e asesor legal). Wallets ficam atrás de feature flag até G-PAY **[CEO]** (confirmar a ordem).

---

## Dossiê por gate

### G-HW-OEM

- **Critério GO (fonte):** "1 OEM ref certificado; mTLS; firmware cerrado" (critico-consolidado.md:34). Versão de 12-09 linha 89: "1 OEM ref; mTLS sin wildcards". Checklist operativo G-HW-1…G-HW-7 em integracion-hardware-acceso.md:61–69.
- **Falta para cumprido:**
  1. Lab montado (acta-lab-h1-hardware.md:7, NO montado) com ZKTeco e Hikvision reais (:15–18 `_pending_`).
  2. Sessão H1-T1…T6 com métricas medidas (acta-lab-h1-hardware.md:62–71 e :24–26, `—`).
  3. Matriz firmware/modelo publicada (G-HW-2; integracion-hardware-acceso.md:43; `supported_models[]` NÃO ENCONTRADO no código).
  4. mTLS e ACL deny-by-default (G-HW-3) implementados: NÃO ENCONTRADO em `apps/`; `infra/mqtt/mosquitto.conf:2` ainda tem `allow_anonymous true`.
  5. Pentest lógico tenant A/B (G-HW-4): NÃO ENCONTRADO.
  6. Runbook de apertura remota e revogação < 60 s (G-HW-5): NÃO ENCONTRADO.
  7. Credenciais factory trocadas (G-HW-6): checklist acta-lab-h1-hardware.md:37 ainda não marcado.
  8. Cronograma H1 reemitido (C4).
- **Decisão CEO necessária:** **sim.**
  - Pergunta 1 (exata): "Autoriza aquisição ou locação do lab H1 (1 ZKTeco com PUSH HTTP, 1 Hikvision com ISAPI, switch VLAN isolada e host edge) conforme acta-lab-h1-hardware.md:54–56?"
  - Pergunta 2 (exata): "Aprova `abierto` como estado canônico de G-HW-OEM na tabela fonte e reemite as datas H1-P1/P2, que hoje estão em 2026-01, antes da aprovação de 2026-12-08?"
- **Ação externa:**
  - Integrações e Ops: procurement (H1-P0) e montagem de VLAN (H1-P1). Responsável: Integrações + Ops; orçamento é do owner financeiro interno (fora do repo).
  - Fabricantes: confirmar se SDK/ISAPI podem ser usados por integrador SaaS (debate-integracoes.md, Rodada 5, pergunta 3). Responsável: Integrações.
  - Asesor legal: perguntas sobre reconhecimento facial no kiosco (C7). Responsável: Legal.
- **Pronto para desenvolver quando liberado:**
  - Critérios de aceitação testáveis: H1-T1…T6 com `pass`; latência apertura < 3 s; evento → timeline < 5 s; revogação < 60 s (acta-lab-h1-hardware.md:24–26).
  - Testes: contrato por adaptador com fixtures HTTP gravadas, sem credencial real (integracion-hardware-acceso.md:226); teste de isolamento MQTT (agente A não publica no `coproperty_id` B, H1-T6); verificação de ausência de `allow_anonymous` em staging e prod.
  - ADR: **ADR-004** existe (accepted). **Política de broker MQTT multi-tenant: a criar** (hoje atribuída a ADR-001 em integracion-hardware-acceso.md:140–142, mas ADR-001 trata de RLS). Não criar agora.
- **Riscos abertos (máx 3):**
  1. Cronograma com datas passadas leva a relatório de lab falso ou sem rastro.
  2. Broker de dev com anônimo (`infra/mqtt/mosquitto.conf:2`) pode ser levado a staging.
  3. Reconhecimento facial no kiosco sem base legal validada.

### G-MOBILE-STORE

- **Critério GO (fonte):** "Privacy es-CO; cuenta demo review; 2 apps/OS; wallets según G-PAY" (critico-consolidado.md:56).
- **Falta para cumprido:**
  1. Duas apps por OS (`ios-resident`, `ios-field`, `android-resident`, `android-field`): NÃO ENCONTRADO em `apps/`.
  2. Contas Apple Developer e Google Play em nome da empresa: NÃO VERIFICADO (sem evidência no repo).
  3. Política de privacidade em es-CO: NÃO ENCONTRADO; depende de asesor.
  4. Conta demo para review e screenshots es-CO: NÃO ENCONTRADO.
  5. Wallets dependem de G-PAY (modulo-apps-moviles-nativas.md:82–83).
- **Decisão CEO necessária:** **sim.**
  - Pergunta 1 (exata): "Confirma o owner de G-MOBILE-STORE (critico-consolidado.md:56 diz CPO + CTO, e o CPO não está no roster deste cluster) e autoriza a criação das contas Apple Developer e Google Play em nome da empresa?"
  - Pergunta 2 (exata): "As wallets (Apple Pay e Google Pay) ficam fora do E3 até G-PAY fechar, ou entram com feature flag?"
- **Ação externa:**
  - Apple e Google: contas, revisão de app. Responsável: CTO + owner.
  - Asesor legal: texto de privacidade es-CO e declarações de dados. Responsável: Legal.
  - PSP (Wompi) e G-PAY: wallets. Responsável: CFO + CTO.
- **Pronto para desenvolver quando liberado:**
  - Critérios: login com tokens em Keychain (iOS; apps-mobile-ios-android.md:31) e armazenamento criptografado Android (não verificado no doc); nenhum segredo Wompi no binário (apps-mobile-ios-android.md:60); demo account com credenciais de review.
  - Testes: verificação de build de que nenhuma chave privada está no binário; teste de feature flag das wallets desligada por padrão até G-PAY.
  - ADR: nenhum novo. apps-mobile-ios-android.md (accepted) cobre a arquitetura.
- **Riscos abertos (máx 3):**
  1. Rejeição na revisão de loja (modulo-apps-moviles-nativas.md:77), não verificada contra diretrizes vigentes.
  2. Wallets bloqueiam E3 porque dependem de G-PAY.
  3. PWA vira produto permanente se o GA nativo atrasar.

### G-GOOGLE-WORKSPACE

- **Critério GO (fonte):** "Scopes mínimos; CRUD matriz; DPA Google; titularidad cliente; tabla T1/T2/T3 y dominio (ADR-018)" (critico-consolidado.md:55).
- **Falta para cumprido:**
  1. Escopos mínimos verificados na documentação oficial (integracion-google-workspace.md:31–35 "indicative").
  2. Matriz CRUD com E2E de dois papéis (seção "Verification checklist" de integracion-google-workspace.md): NÃO ENCONTRADO.
  3. DPA Google e revisão OAuth de `gmail.*` (ADR-018:97).
  4. Status de ADR-006 reconciliado (C9).
  5. Modelo DWD esclarecido (C10).
  6. Código `apps/api/src/integrations/google/`: NÃO ENCONTRADO (correto para o mandato atual).
- **Decisão CEO necessária:** **sim.**
  - Pergunta 1 (exata): "Confirma que ADR-006 (accepted segundo acta-adr-aceite-documental.md:19) prevalece sobre o `status: proposed` do próprio arquivo, e que DWD não será usada para conjuntos (ADR-018)?"
  - Pergunta 2 (exata): "Aprova o custo e o prazo do DPA Google e da revisão OAuth dos escopos `gmail.*` antes do GA E5?"
- **Ação externa:**
  - Google: DPA e procedimento de revisão OAuth. Responsável: Legal + CTO.
  - Asesor legal: titularidade L1/L2, base legal para indexação de correo residente (modulo-google-workspace-conjunto.md:141), retenção conforme Ley 675 (G-LEGAL-OPS). Perguntas apenas; sem parecer.
- **Pronto para desenvolver quando liberado:**
  - Critérios: escopos por role template; tokens por `tenant_key` criptografados (integracion-google-workspace.md:60); revogação em M31 (:61); copy de titularidade L1 vs L2 em es-CO (modulo-google-workspace-conjunto.md:148).
  - Testes: E2E da matriz CRUD com dois papéis (seção "Verification checklist"); audit log em alteração de permissão e tentativa de delete em `/Oficial` (mesma seção); L1 não vê pasta L2 de outro conjunto sem permissão (modulo-google-workspace-conjunto.md:78).
  - ADR: **ADR-006 e ADR-018** existem. Nenhum novo.
- **Riscos abertos (máx 3):**
  1. DWD (integracion-google-workspace.md:24; ADR-006:20) pode ser usada por engano em um conjunto (ADR-018:42 proíbe).
  2. Revisão OAuth externa atrasa GA E5 sem prazo conhecido (INFERÊNCIA).
  3. Indexação de correo residente sem base legal documentada (modulo-google-workspace-conjunto.md:141).

### G-FIN-RECON

- **Critério GO (fonte):** "Libros L0/L1/L2; match Wompi↔banco↔M13; CSV/OFX C1 + MCP bancos C2" (critico-consolidado.md:45).
- **Falta para cumprido:**
  1. Importador CSV/OFX: NÃO ENCONTRADO.
  2. Match Wompi↔banco↔M13: NÃO ENCONTRADO; o fechamento devolve `false` por padrão (`apps/api/src/modules/finance/handlers.ts:45`).
  3. Livros L0/L1/L2: só em doc (modulo-finanzas-conciliacion-multicapa.md). NÃO ENCONTRADO em código.
  4. Validação NIIF por contador externo.
  5. Settlement Wompi idempotente antes de fechar a conciliação (modulo-finanzas-conciliacion-multicapa.md:93, G-PAY).
- **Decisão CEO necessária:** **sim.**
  - Pergunta 1 (exata): "Aprova `en progreso` como estado canônico de G-FIN-RECON, em vez de `doc cumplido`, e separa o documento C1 do gate operativo?"
  - Pergunta 2 (exata): "Confirma que open banking (C2b e C3) fica fora do GA até existir piloto com banco?"
- **Ação externa:**
  - Banco piloto: extratos reais e contrato. Responsável: CFO.
  - Contador externo: validação do match e NIIF. Responsável: CFO.
  - Settlement Wompi: G-PAY. Responsável: CFO + CTO.
- **Pronto para desenvolver quando liberado:**
  - Critérios: fixture OFX ou CSV gera `BankMovement` sem duplicar; match Wompi↔extrato idempotente; fechamento só com `bank_reconciled: true` após match real.
  - Testes: importação com fixture; idempotência por movimento; fechamento não aceita `false` como estado final.
  - ADR: **ADR-017** existe. Anexo por banco quando houver manejo de dinheiro (mcp-adapters-catalog.md, passo 2 de onboarding), a criar depois.
- **Riscos abertos (máx 3):**
  1. `doc cumplido` infla o status comercial (C2).
  2. Match sem settlement G-PAY gera conciliação incorreta.
  3. Extrato com PII sem base legal (perguntas ao asesor).

### G-BANK-MCP

- **Critério GO (fonte):** "Top 3: BCOL, DAV, BBOG lectura; vault; sin pagos salientes v1" (critico-consolidado.md:46).
- **Falta para cumprido:**
  1. Contrato de desarrollador e sandbox com os três bancos (checklist-piloto-bancos-mcp.md:22, ⬜).
  2. Adapters `packages/mcp-adapters/*`: NÃO ENCONTRADO.
  3. Tools `bank_*` implementadas: NÃO ENCONTRADO (só contrato em mcp-adapters-catalog.md).
  4. Vault para credenciais bancárias: NÃO VERIFICADO no código (busca por vault não executada nesta rodada).
  5. Testes com fixtures mock (checklist, passo 3 de onboarding).
  6. Ausência de tool de pagamento saliente (integracion-open-banking-conciliacion.md; integracion-bancos-colombia-top3-mcp.md:37).
- **Decisão CEO necessária:** **sim.**
  - Pergunta 1 (exata): "Confirma o banco piloto (ADR-017 I2 indica Bancolombia) e autoriza o pedido de sandbox aos três bancos (BCOL, DAV, BBOG)?"
  - Pergunta 2 (exata): "Aprova `abierto` como estado canônico de G-BANK-MCP, em vez de `doc cumplido`?"
- **Ação externa:**
  - Bancolombia, Davivienda e Banco de Bogotá: contrato de desarrollador, sandbox, credenciais. Responsável: CFO.
  - Asesor legal: regime de dados bancários, consentimento e termos de leitura de extratos. Perguntas; sem parecer. Responsável: Legal.
- **Pronto para desenvolver quando liberado:**
  - Critérios: tools `bank_list_accounts`, `bank_fetch_movements`, `bank_get_balance`, `bank_connection_health` com contrato do mcp-adapters-catalog.md; idempotência por `connection_id+account_id+from+to+cursor`.
  - Testes: contratos com fixtures mock; teste de ausência de tool de pagamento; credenciais só no vault; logs sem credenciais.
  - ADR: **ADR-017** existe. Anexo por banco a criar quando houver contrato (não agora).
- **Riscos abertos (máx 3):**
  1. Promessa GA sem sandbox (ADR-017:82).
  2. Tool de escrita entrar no adapter por engano.
  3. Credencial ou dado de extrato em log.

---

## Backlog de desenvolvimento preparado

Sem código. Épicas: E0 (ADR-001, `apps/api`, única permitida agora); "doc" (sem código); E2, E3, E4, E5 e E6 (futuras, bloqueadas pelo gate). IDs usam o prefixo `HW-`.

| ID | Gate | Entregável | Dependência | Épica |
| --- | --- | --- | --- | --- |
| HW-01 | G-HW-OEM | Tabela fonte com estado `abierto` e owner validados | CEO | doc |
| HW-02 | G-HW-OEM | Cronograma H1 reemitido; blocos duplicados de integracion-hardware-acceso.md e acta-lab-h1-hardware.md limpos | Integrações | doc |
| HW-03 | G-HW-OEM | Lab físico: procurement (H1-P0) e VLAN (H1-P1) | HW-01, CEO (orçamento) | fora de código (Ops) |
| HW-04 | G-HW-OEM | Sessão H1-T1…T6 e acta com métricas medidas | HW-03 | fora de código (lab) |
| HW-05 | G-HW-OEM | Matriz firmware/modelo publicada (`supported_models[]`) | HW-04 | doc |
| HW-06 | G-HW-OEM | Política de broker MQTT multi-tenant e separação dev/prod de `allow_anonymous` | CTO | E0 (ADR a criar) |
| HW-07 | G-HW-OEM | Teste de isolamento de tópico entre `coproperty_id` (H1-T6) | HW-06 | E2 |
| HW-08 | G-HW-OEM | Perguntas ao asesor sobre reconhecimento facial no kiosco | Legal | doc |
| HW-09 | G-MOBILE-STORE | Contas Apple Developer e Google Play em nome da empresa | CEO | fora de código |
| HW-10 | G-MOBILE-STORE | Política de privacidade es-CO e declaração de dados | HW-09, asesor legal | doc |
| HW-11 | G-MOBILE-STORE | Feature flag das wallets, desligada até G-PAY | G-PAY | E3 |
| HW-12 | G-GOOGLE-WORKSPACE | Reconciliação de status de ADR-006 e esclarecimento de DWD | CEO | doc |
| HW-13 | G-GOOGLE-WORKSPACE | DPA Google e revisão OAuth de `gmail.*` | HW-12, Legal | fora de código (externo) |
| HW-14 | G-GOOGLE-WORKSPACE | Matriz de escopos por role template | HW-12 | E5 |
| HW-15 | G-FIN-RECON | Estado `en progreso` e separação entre documento C1 e gate operativo | CEO | doc |
| HW-16 | G-FIN-RECON | Contrato de importação CSV/OFX (formato e validação) | HW-15, CFO | E4 |
| HW-17 | G-BANK-MCP | Sandbox e contrato com BCOL, DAV e BBOG | CEO (escolha de piloto), CFO | fora de código (externo) |
| HW-18 | G-BANK-MCP | Checklist piloto preenchido com evidência | HW-17 | doc |
| HW-19 | G-BANK-MCP | Contrato de tools `bank_*` com fixtures mock | HW-17 | E4 |

---

## Pendências para o CEO

1. **[CEO]** Autorizar lab H1 (ZKTeco e Hikvision) e reemitir o cronograma de 2026-01, que está anterior à aprovação de 2026-12-08 (acta-lab-h1-plan-ejecucion-ceo.md:23–29).
2. **[CEO]** Aprovar os estados canônicos: G-HW-OEM `abierto`; G-FIN-RECON `en progreso`; G-BANK-MCP `abierto`; G-GOOGLE-WORKSPACE e G-MOBILE-STORE `abierto`. Alterar a tabela fonte.
3. **[CEO]** Escolher o banco piloto (ADR-017 I2 indica Bancolombia) e autorizar pedido de sandbox a BCOL, DAV e BBOG.
4. **[CEO]** Confirmar o status de ADR-006 (proposed no arquivo vs accepted na acta) e a decisão sobre DWD.
5. **[CEO]** Definir o owner de G-MOBILE-STORE (CPO não está no cluster) e autorizar contas de loja e custo do DPA Google e da revisão OAuth.

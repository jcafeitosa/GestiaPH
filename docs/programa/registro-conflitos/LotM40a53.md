# Registro de conflitos — Lote M40–M53

Fonte de regras: `decisoes-do-dono-2026-12-09.md` (D-O1–D-O4). Lote: `docs/specs/modulos/M40…M53` (M41 não existe).

| ID | Arquivo:linha | Fontes em conflito | Regra D-O3 aplicada | Resolução | Status |
| --- | --- | --- | --- | --- | --- |
| M40-01 | M40-escritorio.md:19, :89, :159, :197, :225 | D-O2 × ADR-012 §45 / ADR-013 §53 / ADR-021 §36 (exclusão de Computer Use) | Decisão do dono > ADR | Computer Use no escopo; execução só no contêiner do fork OpenBot (ADR-021); cliente sem binário CU; D-8 `aceita` citando ADR-023; exclusão retirada de §14 | resolvido |
| M40-02 | M40-escritorio.md:30 | catálogo-modulos.md:77 (stack) × ADR-014 (accepted) | ADR accepted > catálogo | Stack conforme ADR-014; escolha Tauri/Electron segue D-1 | pendente-CEO (Tauri/Electron, D-1 + CTO) |
| M40-03 | M40-escritorio.md:30 | G-DESKTOP-CLIENT citado em ADR-012 | Fonte citada errada | Citação trocada para ADR-014 | resolvido |
| M40-04 | M40-escritorio.md §2 | G-IA `en progreso` × `abierto` (critico) | Sem dossiê → mais restritivo | `abierto` | resolvido |
| M40-05 | M40-escritorio.md §2 | G-CU-SEC / G-CU-LEGAL ausentes do gate list | D-O2 | Linhas adicionadas (CSO+CTO; Legal/asesor) | resolvido |
| M40-06 | M40-escritorio.md §2 | G-AGENT-OS citado em `:90` (linha de G-IA) | Evidência | Citação corrigida para `:36` | resolvido |
| M40-07 | ADR-021 (header `accepted` 2026-12-08) × corpo "aprovação do CEO pendente" | ADR accepted > corpo | Header vale; corpo a corrigir no próprio ADR | `pendente-CEO` (texto do ADR), fora do lote | pendente-CEO |
| M42-01 | M42-agent-os.md:7–11, §2 | G-AGENT-OS / G-IA / G-TENANT (estado e citação) | Sem dossiê → `abierto` | `abierto`; citação de G-AGENT-OS corrigida | resolvido |
| M42-02 | M42-agent-os.md §2 | G-CU-SEC / G-CU-LEGAL ausentes | D-O2 | Linhas adicionadas | resolvido |
| M42-03 | M42-agent-os.md:265 (D-11), :294 (§14) | Exclusão de Computer Use (M40 D-8, ADR-012/013/021) | D-O2 | D-11 `aceita`; CU no escopo, só contêiner; exclusão removida | resolvido |
| M42-04 | M42-agent-os.md:117 (RN-10) | Kill switch sem escopo global | D-O2 (kill switch M42) | Global, efeito ≤ 60 s | resolvido |
| M43-01 | M43-portal-proveedor.md:20 | G-TENANT `en progreso` (`:25`) × `abierto` (`:327`) | Sem dossiê → `abierto` | `abierto` | resolvido |
| M43-02 | M43-portal-proveedor.md:99, :101, :184 | Rota singular (doc) × plural (`apps/api/src/app.ts:174-175`, `:96`) | Código é implementação atual; decisão de rota é do dono | Doc adota plural; linha singular removida; D-1 mantido | pendente-CEO (confirmar D-1) |
| M43-03 | `apps/api/src/modules/procurement/handlers.ts:3` + `app.ts:174` | Stub retorna `coproperty_id` (dado a remover em GA) | D-O4: defeito de código não se corrige editando código | Gate G-VENDOR-PII (dono CTO) criado na spec | defeito-código |
| M44 | M44-*.md D-6 (prazos legais), D-7 (revisor fiscal) | Prazos legais sem fonte | Legal → `[PENDENTE-ASESOR]` Q-1 | Sem alteração de texto | pendente-asesor (Q-1) / pendente-CEO (D-7) |
| M46-01 | M46-secretaria-asamblea.md:40, :43, :45 | G-LEGAL-ASM `en progreso` (`:29`, `:132`) × `abierto` (`:84`, `:111`, `:331`); G-TENANT; G-AGENT-OPS | Sem dossiê → `abierto` | `abierto` | resolvido |
| M49-01 | M49-concesiones-autoservicio.md:39–41, :44 | G-TENANT / G-PAY / G-FISC / G-SCOPE (`en progreso`, `cumplido` × `abierto`) | Sem dossiê → `abierto` | `abierto` | resolvido |
| M49-02 | M49-concesiones-autoservicio.md:59, :123 | Matriz deixa accountant carregar e aprovar relatório; regra `:66` e RN-4 (`:124`) proíbem | Regra do próprio doc + segregação | accountant removido de "carregar" (`:59`, `:123`); aprova ✔ | resolvido |
| M49-03 | M49-concesiones-autoservicio.md:171, :240, :272 | Brasil como escopo | D-O1 | "fora do sistema (D-O1)" | resolvido |
| M51-01 | M51 D-R4 (D-6 tarifas, :359) × D-R5 (rendimentos, D-18 :371); numeração (:375) | Numeração de decisões divergente entre seções | Dossiê de análise é a fonte primária | Mantido sem escolha silenciosa | pendente-CEO |
| M52-01 | M52-equipo-operativo.md:53 | G-TENANT `en progreso` (`:25`, `:109`) × `abierto` (`:327`) | Sem dossiê → `abierto` | `abierto` | resolvido |
| M52-02 | M52-equipo-operativo.md:63, :630 | G-AGENT-OPS `en progreso` (`critico:74`) × `aberto` (`cluster-agentes-integracoes.md:13`) | Sem dossiê → `abierto` | `abierto` | resolvido |
| M52-03 | M52-equipo-operativo.md:582 (D-1) | IDs repetidos no catálogo (M3, M10, M15, M16, M22, M24, M26) e M52 ausente | Catálogo é fonte de IDs (D-O3 #5) mas tem colisões | Mantido | pendente-CEO |
| M52-04 | M52-equipo-operativo.md:585 (D-4) | `StaffShift` × `ShiftPlan` | Produto × proposta, sem decisão | Mantido | pendente-CEO + CTO |
| M52-05 | M52-equipo-operativo.md:641 | `debate-cso.md` `draft` × uso como `accepted` (M21 RN-05/06) | D-O3: debate é rascunho | Citação tratada como rascunho | resolvido |
| M52-06 | M52 §11.3 (`:632`, `:633`) × roles.ts / M39 RN-17 | Agente como colaborador × ausência de Role de agente; agente 24/7 × M39 | Produto/decisões pendentes | Mantido | pendente-CEO (D-16, D-17) |
| M52-07 | M52 §11.3 (`:634`–`:639`) | Pânico: quem atende, origem, silêncio/relé, copy, "123", tópico MQTT | Produto × debate (debate é rascunho) | RN-15 de M21 vale até G-LEGAL-MKT; tópico de M12 até D-3 | pendente-CEO (D-22, D-25, D-30, D-31, D-32) / pendente-asesor (copy) |
| M52-08 | M52 §11.3 (`:640`) | MQTT anônimo (corrigido: `infra/mqtt/mosquitto.conf:4` `allow_anonymous false`, `f74f9b2`) × D5 / ADR-004 | Decisão/ADR accepted | Resolvido | defeito-código |
| M53-01 | M53-anti-fraude.md:39, :41, :43, :44, :46 | G-AGENT-OPS, G-TENANT, G-FISC, G-PAY, G-LEGAL-ASM (estados divergentes) | Sem dossiê → `abierto` | `abierto` | resolvido |
| M53-02 | M53-anti-fraude.md:463–465 (CF-1 a CF-3) | Conflitos de estado e matriz M49 | Ver M49-01, M49-02 | CF-1/CF-2 → `abierto`; CF-3 corrigido em M49 | resolvido |
| M53-03 | M53 D-15 (Brasil) | Brasil como escopo | D-O1 | `aceita` | resolvido |
| GAP-01 | `docs/architecture/adr/ADR-023-computer-use.md` | Existe (`accepted`); implementação `bloqueada` até G-CU-SEC/G-CU-LEGAL | D-O2 | Citado como revogador de exclusões | resolvido |
| GAP-02 | `critico-consolidado.md` (fora do lote) | G-AGENT-OS, G-IA, G-TENANT, G-SCOPE, G-LEGAL-ASM, G-FISC, G-PAY com estados divergentes; G-DESKTOP-CLIENT l.52 com critério "sin Computer Use GA" (conflita D-O2) | D-O3 | Dono do crítico deve alinhar | pendente-CEO |

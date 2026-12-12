# Cluster comercial-marketplace-ads-media: dossiê e debate

Estado: borrador de dossiê para o orquestrador. Debate **simulado por papel**; não é decisão do CEO nem parecer jurídico. Itens marcados **[CEO]** ou **[EXTERNO]** não podem ser fechados pelo cluster.

Fontes primárias: [critico-consolidado.md](../critico-consolidado.md) (tabela 2026-12-09, linhas 20–95; co-requisitos 97–105; hallazgos 107–138; mapa de épicas 297–310; mandato 315–317; template 323–342), [debate-cco.md](../debates/debate-cco.md), [debate-cco-detalle-es-co.md](../debates/debate-cco-detalle-es-co.md) (duplicado de debate-cco, `status: accepted`), [modulo-ecossistema-marketplace.md](../../../../product/modulo-ecossistema-marketplace.md), [modulo-plataforma-publicidad-ads.md](../../../../product/modulo-plataforma-publicidad-ads.md), [modulo-medios-indoor.md](../../../../product/modulo-medios-indoor.md).

## Escopo e gates

Gates do cluster: **G-MARKETPLACE**, **G-ADS**, **G-MEDIA**. Dependência transversal tratada aqui: **G-LEGAL-MKT** (marketing e patrocínio). G-TENANT, G-LEGAL-MSA e G-HW-OEM são dependências de outros clusters; seus estados aparecem só como pré-requisito.

**Regra de ordem (proposta do cluster, confirmada pelo mapa de co-requisitos de critico-consolidado.md:101–104):** nenhum destes três gates abre antes de **G-TENANT** e **G-LEGAL-MSA**. Cadeia: G-TENANT + G-LEGAL-MSA → G-MARKETPLACE → G-ADS e G-MEDIA. G-ADS também exige G-LEGAL-MKT ampliado (critico-consolidado.md:104). Ver conflito C-3 sobre G-MEDIA e G-HW-OEM.

| Gate | Dimensão | Estado canônico proposto | Estado na tabela fonte (conflitos) | Dono | Dependência externa |
| --- | --- | --- | --- | --- | --- |
| G-TENANT (pré-requisito) | Segurança multi-tenant | `abierto` | `en progreso` (critico-consolidado.md:21); `abierto` (:80, :109, :127, :327) | CTO (outro cluster) | Nenhuma; CI e staging internos |
| G-LEGAL-MSA (pré-requisito) | Contratos SaaS | `abierto` | `abierto` (:28, :83, :130, :330) — sem conflito | Legal + CFO | Asesor CO redige MSA (acta-engagement-asesor-legal-co.md E4) |
| G-LEGAL-MKT (dependência) | Marketing, claims, patrocínio, menores | `en progreso` (engagement autorizado; sem dictamen) | `en progreso` (:27, :129); `abierto` (:82, :110, :329) | Legal + CMO | [EXTERNO] asesor CO; escopo atual não cobre patrocínio nem menores (C-1) |
| G-MARKETPLACE | Vitrine, directorio, catálogo (M27, M28, M30) | `abierto` | Dono: "CCO + Legal" (:93, :340) vs "Legal + CPO" (:67, :120). GA: "M27–M28" (:67, :120) vs "M27 + M30 listados" (:93); debate-cco:147 exclui M28 | CCO (dono), CPO, Legal | [EXTERNO] asesor CO; G-LEGAL-MSA |
| G-ADS | Publicidad, patrocinio, M29 | `abierto` | Dono: "Legal + CMO + CPO" (:68, :121) vs "CCO + CMO + Legal" (:94, :341). GA: "M29–M30" (:121) vs "M29; patrocinio M6/M28/M30" (:94) | CCO (dono), CMO, Legal | [EXTERNO] asesor CO (G-LEGAL-MKT ampliado); [CEO] escopo |
| G-MEDIA | Medios indoor (M20) | `abierto` | Dono: "CCO + Legal + CPO" (:42) vs "CCO + Integrações" (:95, :342) vs "Legal + CPO" (:118). Critério: "M20 prod" (:95) vs "GA M20 / slots comerciales" (:118); (:118) "acta si slots comerciales" vs "anexo reglamento + aprobación legal" (modulo-medios-indoor.md:165) | CCO (dono), CPO, Legal | [EXTERNO] partner hardware (G-HW-OEM, outro cluster); asesor (contrato de pantalla) |

Notas de estado: "cumplido" para G-TENANT exige implementação (critico-consolidado.md:16). Este cluster não declara G-TENANT cumplido. G-MARKETPLACE, G-ADS e G-MEDIA não têm implementação no repo (ver Evidência).

## Evidência verificada

Legenda: **existe** = código ou artefato encontrado; **só doc** = descrito em documentação; **não encontrado no repo** = busca sem resultado.

### Código e CI (apps/api, apps/web)

- Busca `marketplace|advert|ads|sponsor|patrocin|indoor|signage|playlist|rtb|vitrine|directorio|partner` em `apps/api/src` e `apps/web/src`: **não encontrado no repo**, exceto `apps/api/src/integrations/agents/constants.ts:7` (URL de marketplace de agentes, sem relação com este cluster).
- Redis/MQTT com prefixo tenant: **não encontrado no repo**. Busca `redis|mqtt` em `apps/api/src` só retorna `apps/api/src/modules/domain/dev-fixtures.ts`.
- RLS Postgres: **existe**. `apps/api/db/migrations/0001_tenant_rls.sql:1–9` (ENABLE ROW LEVEL SECURITY + policies com `current_setting('app.coproperty_id')` em `coproperties`, `management_companies`, `memberships`).
- Migração duplicada: **existe** `apps/api/db/migrations/0001_tenant_rls_skeleton.sql` (33 linhas, 2 policies), não listada em `apps/api/db/migrations/meta/_journal.json` (a entrada é `0001_tenant_rls`, linha 16). Resíduo a limpar; fora do escopo deste cluster.
- Contexto de transação com `SET LOCAL ROLE gestiaph_app`: **existe** `apps/api/src/tenant/rls.ts:11–45` (`withUserContext`, `withTenantContext`).
- Teste RLS contra Postgres real: **existe** `apps/api/src/tenant/tenant-rls.test.ts:1–10` (`describe.skipIf(!TEST_DATABASE_URL)`).
- Teste de fuga cross-tenant (guard): **existe** `apps/api/src/tenant/tenant-guard.test.ts`.
- CI: **existe** `.github/workflows/ci.yml:47` (job "API tests", `bun test`) e `.github/workflows/ci.yml:63` (job `tenant-rls`, Postgres service, aplica migrações e roda testes com TEST_DATABASE_URL).
- ADR de tenant: **existe** `docs/architecture/adr/ADR-001-multi-tenant-rls.md` (status `accepted`; implementação "in progress", linha 5).
- Acta de gate 4: **existe** `docs/programa/acta-gate-4-e0-codigo.md`. E0.1 entregue (tabela de linhas ~10–22). E0.2 "em progresso" (linhas 26–36), incluindo "Drizzle schema tenant", "SET LOCAL RLS", "Testes cross-tenant (CI)" marcados OK.
- Web (`apps/web/src`): **não encontrado no repo** para marketplace, ads ou M20. `apps/marketing` é stub com copy interino (acta-gate-4-e0-codigo.md:37).
- Estado de código dos módulos M20, M27–M30: **não encontrado no repo**. Por mandato (critico-consolidado.md:315–317), código só em E0 (ADR-001, apps/api); E2/E6 ext. estão fechados para GA.

### Documentação de produto e pricing

- Hub marketplace: `docs/product/modulo-ecossistema-marketplace.md` — tabela de ola (linhas 38–42: M20 Ola 5; M27 Ola 5; M28 Ola 5; M29 "Ola 5+"; M30 Ola 5); tabelas de gate duplicadas (61–74); pricing Capa B/C (80–88); fee de pantalla em Capa B (linha 85); exclusões (90–101).
- Ads: `docs/product/modulo-plataforma-publicidad-ads.md` — checklist 112–121; Capa C only; front matter duplicado (137+).
- Medios indoor: `docs/product/modulo-medios-indoor.md` — prohibición programática 18–33 (filas duplicadas); límite v1 1 slot/10 piezas (linha 28); E2 ext. + E6 ext. (155–156); G-MEDIA (161–165); veredito "ACEPTAR M20".
- Vitrine: `docs/product/modulo-vitrine-profissionais.md` — "prestadores M24" (linha 5); M24 como comunicaciones (linha 13); sin activar sin M24 (18); sin menores (23); G-MARKETPLACE (44–46).
- Directorio: `docs/product/modulo-directorio-administradoras-licenciadas.md` — badge `LICENSED` "Administradora verificada" (34); patrocinio con etiqueta "Patrocinado" (76–78); G-LEGAL-MKT en "Partner verificado" (98) y co-requisito G-LEGAL-MKT (104).
- Catálogo de parceiros: `docs/product/modulo-catalogo-parceiros-app.md` — Capa B sin revenue share, máx N ofertas (28); banner home sólo tras adopción ≥60 % (40); revenue share requiere criterio CFO (44); co-requisitos G-ADS, G-MARKETPLACE, G-LEGAL-OPS (95).
- Catálogo de módulos: `docs/programa/catalogo-modulos.md` — M20 E2 ext./E6 ext. (57; 105–106); M24 = **Proveedores**, E4 ext. (61; 107) vs M24 = **WhatsApp / comunicaciones**, E1–E2, G-OPS (254); M27–M30 E6 ext. (64–67); sección obsoleta "Marketplace y dashboards (M27–M30)" con M27 "Marketplace conjunto", M28 "Ofertas y cupones", M29 "Dashboard Director", M30 "Dashboard Admin", M31 "Transferencias" (274–283).
- GTM: `docs/programa/gtm-es-co.md` — Capa B/C marketplace (108–122): M27 Capa B incluida (116); M30 Capa B incluida (117); M20 Capa B "HW + fee mensual pantalla" (119); prohibición de CPM programático (122); capas A/B/C (187–191); banners M30 sólo Capa C (211).
- Debates: `docs/programa/debates/debate-cco.md` — G-MARKETPLACE criterios (147), checklist adopción ≥40 % (193), Capa B banner >60 % (135), "Ninguna venta de ingresos por pantallas hasta G-MEDIA" (175), "riesgo reputacional bajo" (169), Ola 5 documental (285); riesgos R-CCO-1..4 (197–200). `debate-cco-detalle-es-co.md` duplica el contenido.
- Debate legal: `docs/programa/debates/debate-legal.md` — checklist rodada 5 (151–171, 10 ítems); MSA placeholder interno (146); mapa de módulos a gate (207–214: M27–M28 G-MARKETPLACE; M29–M30 G-ADS + G-MARKETPLACE; M20 G-MEDIA).

### Legal, escopo do asesor

- `docs/programa/acta-engagement-asesor-legal-co.md` — E2: escopo único = ítems 1–7 do paquete + matriz PQRS; E3: NO-GO ads pagos; E4: MSA redactado externamente; repo guarda sólo checklist de cláusulas.
- `docs/programa/paquete-revision-legal-externa.md:14–22` — ítems: 7 = competencia-ph-colombia.md (G-LEGAL-MKT, claims); 9 = MSA SaaS B2B (fuera repo). **Não há item para patrocinio pagado, menores em publicidad, opt-in de vitrine/directorio ni contrato de pantalla M20.** Linha 24: "No incluye: implementación código".
- `docs/programa/debates/brief-revision-asesor-legal-co.md` — status `engagement_authorized` (front matter).

### Financeiro

- `docs/programa/debates/debate-cfo.md` — menções a ads/ingresos: sem regra específica de revenue share de marketplace (busca de "ads/ingresos" retorna proscrição de frases em ads, linha 182). **Criterio fiscal de revenue share: não encontrado no repo** (catálogo parceiros:44 exige, sem documento CFO).

### Itens não encontrados no repo

- Política de moderação de vitrine/directorio com SLA: **não encontrado no repo** (debate-cco:200 define SLA 5 días hábiles, sem runbook).
- Contrato-tipo de pantalla M20 com cláusula RTB: **não encontrado no repo** (só prohibición em modulo-medios-indoor).
- ADR de marketplace, ads ou medios: **não encontrado no repo**. ADR-002 (pagos) e ADR-004 (OEM/MQTT) são citados como futuros (catalogo-modulos.md:258).
- Criterio fiscal CFO para revenue share: **não encontrado no repo**.
- Relatório de adopção residente (≥40 % / ≥60 %): **não encontrado no repo**.

## Debate

Papéis: **CCO** (proponente), **CMO**, **Legal** (simulado, não é parecer), **CPO**, **CFO**, **Crítico** (≥10 objeções numeradas, O1–O14). Cada rodada: Proposta → Crítica → Decisão.

### Rodada 1 — Ordem e arquitetura de gates

**Proposta (CCO):** cadeia G-TENANT + G-LEGAL-MSA → G-MARKETPLACE → G-ADS e G-MEDIA; G-ADS também com G-LEGAL-MKT ampliado. Nenhum GA comercial antes do gate anterior.

**Crítica:**

- **O1 (Crítico):** debate-cco.md:169 classifica "abrir G-MARKETPLACE antes de G-TENANT/RLS" como "riesgo reputacional bajo". É erro de redação: exposição de dados cross-tenant é risco alto. Corrigir antes de usar como argumento.
- **O2 (Crítico):** o mapa de co-requisitos (critico-consolidado.md:101–104) omite G-HW-OEM como pré-requisito de G-MEDIA, embora o detalhe (debate-cco-detalle-es-co, Crítico simulado) o exija para ACL MQTT por tela. Ou o gate entra no mapa, ou fica explícito que o risco é aceito.
- **O3 (Crítico):** "G-TENANT en progreso" (:25) e "abierto" (:80, :109, :127) coexistem. Se G-TENANT é `abierto`, a cadeia inteira está bloqueada; a decisão de ordem depende do estado canônico. Hoje a implementação de RLS e teste de fuga existe (Evidência), mas não há prefixo Redis/MQTT e não há prova de CI verde registrada. Não é "cumplido".

**Decisão:**
- Aceitar a cadeia. Estado canônico G-TENANT = `en progreso` (justificativa: RLS, `SET LOCAL` e job `tenant-rls` existem; falta prefixo Redis/MQTT, falta evidência de CI verde e falta cobertura "ningún endpoint de dominio sin RLS").
- Adicionar G-HW-OEM como pré-requisito de G-MEDIA no mapa. **[CEO]** confirmar.
- Corrigir debate-cco.md:169 para "alto". Owner: CCO (editar só se o CEO autorizar mudança em debate accepted).

### Rodada 2 — Escopo do asesor legal (G-LEGAL-MKT ampliado)

**Proposta (Legal, simulado):** G-ADS exige G-LEGAL-MKT ampliado com patrocínio pago, menores e Habeas Data in-app. O escopo atual do asesor é ítems 1–7 + matriz PQRS.

**Crítica:**

- **O4 (Crítico):** acta-engagement-asesor-legal-co.md (E2) limita o escopo a ítems 1–7 + matriz PQRS. paquete-revision-legal-externa.md:14–22 não contém patrocínio, menores, vitrine/directorio ou pantalla M20. Logo, G-ADS, G-MARKETPLACE e G-MEDIA não têm dictamen previsto. Ampliar exige change order CEO (a própria acta diz "Sem ampliação scope salvo change order CEO").
- **O5 (Crítico):** critico-consolidado.md:94 e :104 exigem "G-LEGAL-MKT ampliado (patrocinio, menores)" sem registrar que esse ítem não existe no paquete. Sem change order, o gate fica sem caminho de fechamento.
- **O6 (Crítico):** debate-legal.md:214 atribui M29–M30 a G-ADS + G-MARKETPLACE, mas não a G-LEGAL-MKT. A dependência só aparece em critico:94 e em modulo-directorio:104. Escolher um só caminho.

**Decisão:**
- **[CEO] Pergunta exata:** "Autoriza change order ao asesor CO para incluir, além dos ítems 1–7: (a) patrocínio pago e rotulagem de publicidade em M28/M29/M30; (b) tratamento de dados de menores em vitrine, directorio e campanhas; (c) opt-in Habeas Data in-app de vitrine e directorio; (d) contrato-tipo de pantalla M20 sem RTB? Qual data de dictamen registrada?"
- **[EXTERNO]** asesor CO: quando autorizado, perguntar (a)–(d) acima; não pedir parecer sobre a ordem de gates.
- Até o change order, G-ADS e G-MARKETPLACE permanecem `abierto` sem data de dictamen.

### Rodada 3 — Critérios do marketplace (M24, adopção, moderação, badges)

**Proposta (CCO/CPO):** G-MARKETPLACE abre piloto com M27 vitrine e M30 catálogo em Capa B; M24 Capa B operativo; moderador PH; política de datos; adopção residente ≥40 % no piloto (debate-cco:147, :193).

**Crítica:**

- **O7 (Crítico):** "M24" tem dois significados no próprio repo: Proveedores, E4 ext. (catalogo-modulos.md:61, :107; modulo-vitrine:5) e comunicaciones transaccionales, E1–E2 (catalogo-modulos.md:254; modulo-vitrine:13; debate-cco R2). O critério "M24 Capa B" é ambíguo, e a dependência de épica muda (E4 ext. vs E1–E2). **[CEO]** decidir.
- **O8 (Crítico):** o umbral de adopção é 40 % para abrir piloto (debate-cco:147, :193) e 60 % para banner home (debate-cco:135; modulo-catalogo-parceiros-app.md:40; gtm-es-co.md:55, :281). São métricas distintas, mas o documento não diz qual é o gate. Sem definição, o piloto abre sem banner e o banner depende de 60 % sem medição definida (não encontrado no repo: relatório de adopção).
- **O9 (Crítico):** modulo-directorio-administradoras-licenciadas.md:34 usa badge "Administradora verificada" para estado `LICENSED`. Isso contradiz o critério "no certificación falsa" (critico:67) se o badge não tiver documento verificado por humano. Vitrine (:23) já exige documento verificado; directorio não define o mesmo requisito no mesmo texto.

**Decisão:**
- Estado canônico de adopção (proposta do cluster): **40 %** para abrir piloto de listagens; **60 %** para banner home; ambos medidos sobre unidades activas (não em 90 dias sem definição). **[CEO]** confirmar.
- M24 para G-MARKETPLACE: propor identidade **comunicaciones** (já é pré-requisito de vitrine:18 e de Capa B em critico:93), e renumerar a referência de Proveedores para outro ID. **[CEO]** confirmar.
- Badge "Administradora verificada" só com `verified_doc` e documento anexado; senão "Listado no verificado". Owner: CPO.

### Rodada 4 — Publicidade (G-ADS): patrocínio, menores, sem ad server

**Proposta (CMO):** M29 apenas Capa C; patrocínio rotulado; templates separados de mora/PQRS; sem remarketing cross-tenant; sem ad server em produção na v1; checklist de campanha (R40).

**Crítica:**

- **O10 (Crítico):** modulo-plataforma-publicidad-ads.md:112–121 define checklist, mas não define o que é "restricción sectorial". Sem lista, o critério de G-ADS não é testável.
- **O11 (Crítico):** M28 patrocinado aparece em modulo-directorio:76–78 com etiqueta "Patrocinio", em modulo-medios-indoor e em gtm-es-co.md:191 com outro sentido ("M28 patrocinio B2B"). Conflito de ID: no catálogo M28 é Ofertas/Directorio conforme a fonte. **[CEO]** fixar IDs.
- **O12 (Crítico):** o eixo de ingresos (revenue share Capa C, catalogo-parceiros:44) exige criterio fiscal CFO. debate-cfo.md não contém esse criterio (não encontrado no repo). G-ADS não pode fechar com receita sem parecer fiscal do CFO.

**Decisão:**
- Estado de G-ADS: `abierto`; depende de G-MARKETPLACE e de change order legal (Rodada 2).
- Restrições sectoriais: **[EXTERNO]** asesor CO deve listar categorias proibidas ou restritas. Não criar lista interna.
- Remarketing cross-tenant e ad server em produção: **proibidos na v1** (critico:94). Não reabrir sem CEO.
- Revenue share: **[CFO]** entregar criterio fiscal antes de G-ADS. Owner: CFO.

### Rodada 5 — Medios indoor (G-MEDIA): código, Capa B e consentimento

**Proposta (CCO):** M20 Capa B editorial (1 slot/10 piezas, playlist 2 semanas sem RTB); consejo informado por escrito; contrato de pantalla com prohibición RTB; piloto com partner de hardware.

**Crítica:**

- **O13 (Crítico):** M20 exige código E2 ext. (player, heartbeat MQTT) e E6 ext. (CMS) (catalogo-modulos.md:105–106; modulo-medios-indoor.md:155–156). O mandato (critico-consolidado.md:315–317) só permite código em E0. O piloto de pantalla não pode ser construído sem mudar o mandato ou usar kiosco externo sem código GestiaPH. **[CEO]** decidir.
- **O14 (Crítico):** gtm-es-co.md:119 vende "HW + fee mensual pantalla" em Capa B, e modulo-ecossistema-marketplace.md:85 põe "fee pantalla + soporte" em Capa B. debate-cco.md:175 proíbe "ingresos por pantallas" antes de G-MEDIA. Os três documentos são incompatíveis. Além disso, G-MEDIA está escrito como "consejo informado" (critico:42, :95) e como "acta si slots comerciales" (critico:118), e modulo-medios-indoor.md:165 pede "anexo reglamento + aprobación legal". São três regras para a mesma pergunta.

**Decisão:**
- Fee mensual de pantalla em Capa B **antes** de G-MEDIA: **não** (alinha com debate-cco:175). **[CEO]** confirmar e corrigir gtm-es-co.md:119 e modulo-ecossistema:85.
- Consejo informado: registrar aviso por escrito com data; se houver slot comercial, acta de consejo (consolidar critico:118 com medios-indoor:165). **[EXTERNO]** asesor define se basta aviso ou acta.
- Código M20 antes de GA: **[CEO]** decidir (Pergunta exata na seção Pendências).
- Partner de hardware: contrato com cláusula RTB proibido. **[EXTERNO]** partner; G-HW-OEM é outro cluster.

## Dossiê por gate

### G-MARKETPLACE

- **Critério GO (fonte):** critico-consolidado.md:67 — "Opt-in Habeas Data; no certificación falsa; patrocinio etiquetado". critico-consolidado.md:93 — "M24 Capa B piloto; moderador PH; política datos; adopción residente ≥40 %; G-TENANT + G-LEGAL-MSA".
- **Falta para cumprido:**
  1. G-TENANT cumplido (hoje `en progreso`).
  2. G-LEGAL-MSA cumplido (`abierto`).
  3. Identidade de M24 fixada pelo CEO (Rodada 3).
  4. Dictamen G-LEGAL-MKT sobre opt-in Habeas Data in-app e patrocínio rotulado (depende de change order, Rodada 2).
  5. Moderador PH nomeado e runbook de moderação (SLA 5 dias úteis, debate-cco:200). Runbook: não encontrado no repo.
  6. Política de datos da vitrine/directorio publicada: não encontrado no repo.
  7. Medição de adopção ≥40 % em unidades activas (regra de cálculo não definida).
- **Decisão CEO necessária:** **sim**.
  - Pergunta exata 1: "¿M24 en G-MARKETPLACE es comunicaciones transaccionales (E1–E2, G-OPS) o Proveedores (E4 ext.)?"
  - Pergunta exata 2: "¿Confirmar umbrales: 40 % para abrir piloto de listados y 60 % para banner home, ambos sobre unidades activas?"
- **Ação externa:**
  - [EXTERNO] asesor CO (via change order): opt-in Habeas Data in-app, rotulagem de patrocinio, claims de "verificado" — owner Legal.
  - [EXTERNO] G-LEGAL-MSA: asesor redige MSA; cláusula de responsabilidad sobre listados — owner Legal + CFO.
- **Pronto para desenvolver quando liberado:**
  - Critérios de aceitação testáveis:
    - A1: tenant sem opt-in: vitrine e directorio retornam 0 registros para outros tenants (teste de integração contra Postgres, estendendo `apps/api/src/tenant/tenant-rls.test.ts`).
    - A2: listado com patrocínio sem campo de etiqueta "Patrocinado" é rejeitado na validação do contrato de API.
    - A3: badge "Administradora verificada" aparece apenas com `verified_doc` e documento anexado; caso sem documento retorna estado "no verificado".
    - A4: denúncia de perfil entra em fila de moderação com prazo de 5 dias úteis (teste com relógio fixo).
    - A5: cálculo de adopção é função pura sobre unidades activas; teste com fixture fixa: 39 % não abre piloto, 40 % abre.
    - A6: consentimento Habeas Data guarda timestamp e versão do texto; revogação remove da vitrine.
  - Testes que devem existir: os seis acima, mais teste negativo de menores (perfil de menor não publicável; vitrine:23).
  - ADR necessário: **a criar** (ADR de marketplace e consentimento), não criado agora. ADR-001 cobre tenant.
- **Riscos abertos (máx 3):**
  1. Cadeia de gates bloqueada se G-TENANT permanecer `abierto` na tabela oficial.
  2. Badge "verificado" pode virar certificação falsa se não houver processo humano de verificação.
  3. Sem moderador nomeado, a vitrine expõe PH a denúncias sem canal.

### G-ADS

- **Critério GO (fonte):** critico-consolidado.md:68 — "Contenido patrocinado; aprobación conjunto; restricciones sectoriales". critico-consolidado.md:94 — "G-MARKETPLACE + G-LEGAL-MKT ampliado (patrocinio, menores); DPT-16; sin ad server prod v1".
- **Falta para cumprido:**
  1. G-MARKETPLACE cumprido.
  2. Change order do asesor e dictamen sobre patrocínio, menores e rotulagem (Rodada 2).
  3. Lista de restrições sectoriais (não encontrado no repo; [EXTERNO]).
  4. Criterio fiscal CFO para receita de M29 (Rodada 4).
  5. Templates separadas de mora/PQRS e toggle M6 patrocínio `off` por padrão (debate-cco:197).
  6. Checklist de campanha R40 aprovado.
- **Decisão CEO necessária:** **sim**.
  - Pergunta exata: "¿Mantener la regla v1 de sin ad server en producción y sin remarketing cross-tenant, y confirmar que M29 sólo se activa en Capa C?"
- **Ação externa:**
  - [EXTERNO] asesor CO: restrições sectoriais, menores, rotulagem — owner Legal.
  - [EXTERNO] contrato de anunciante: cláusula de aprovação conjunta — owner Legal + CMO.
- **Pronto para desenvolver quando liberado:**
  - Critérios de aceitação testáveis:
    - B1: campanha sem aprovação conjunta registrada não é publicada (teste de estado).
    - B2: query de audiência sobre dados de outro tenant retorna vazio (integração RLS).
    - B3: público com menores é rejeitado (teste de validação).
    - B4: toggle de patrocínio em M6 vem `false` por padrão (teste de default).
    - B5: nenhum endpoint de tracking programático existe em produção v1 (teste de rotas: lista esperada vazia).
  - Testes que devem existir: B1–B5.
  - ADR necessário: **a criar** (ADR de publicidad), não criado agora.
- **Riscos abertos (máx 3):**
  1. Patrocínio em M6 misturado com mora ou PQRS (R-CCO-1, debate-cco:197).
  2. Receita de M29 sem criterio fiscal.
  3. Conflito de IDs M28 (Directorio vs Ofertas vs patrocinio B2B) pode confundir o escopo legal.

### G-MEDIA

- **Critério GO (fonte):** critico-consolidado.md:42 — "Pantalla piloto; 2 semanas playlist editorial; anexo hardware prohibición RTB; consejo informado; límite v1 1 slot / 10 piezas". critico-consolidado.md:95 — "Pantalla piloto; playlist editorial 2 semanas; contrato sin RTB; consejo informado".
- **Falta para cumprido:**
  1. G-HW-OEM cumprido (outro cluster; pré-requisito adicionado na Rodada 1).
  2. G-TENANT cumprido (ACL MQTT por tela, depende de prefixo Redis/MQTT ausente no repo).
  3. Mudança de mandato para permitir código M20 (E2/E6 ext.) ou decisão de kiosco externo (Rodada 5).
  4. Contrato de pantalla com cláusula RTB proibido e modelo de consentimiento do consejo (asesor).
  5. Decisão sobre fee mensual Capa B (Rodada 5).
- **Decisão CEO necessária:** **sim**.
  - Pergunta exata 1: "¿Autorizar código de player y CMS de M20 (E2/E6 ext.) para el piloto, o el piloto usa kiosco externo sin código GestiaPH hasta cumplir G-MEDIA?"
  - Pergunta exata 2: "¿Confirmar que no se vende fee mensual de pantalla (Capa B) antes de G-MEDIA cumplido?"
- **Ação externa:**
  - [EXTERNO] partner de hardware: contrato com cláusula RTB proibido — owner CCO + Legal.
  - [EXTERNO] asesor CO: se slots comerciais exigem acta de consejo ou basta aviso por escrito — owner Legal.
- **Pronto para desenvolver quando liberado:**
  - Critérios de aceitação testáveis:
    - C1: playlist aceita no máximo 1 slot comercial por 10 piezas (teste de validação).
    - C2: playlist editorial tem janela de 14 dias (teste de datas).
    - C3: campo `programmatic_allowed` é `false` e não editável por API (teste de contrato).
    - C4: aviso ao consejo fica registrado com data e destinatário antes de ativar slot comercial (teste de estado).
    - C5: tela só recebe playlist do próprio tenant (ACL MQTT; teste de integração após G-TENANT).
  - Testes que devem existir: C1–C5.
  - ADR necessário: ADR-004 (OEM/MQTT) citado como futuro em catalogo-modulos.md:258; **não encontrado no repo**. ADR de medios a criar, não criado agora.
- **Riscos abertos (máx 3):**
  1. Venda de receita de pantallas antes do gate (conflito gtm-es-co.md:119 vs debate-cco:175).
  2. ACL MQTT sem prefixo de tenant permite que uma tela receba conteúdo de outro condomínio.
  3. Piloto depende de código fora do mandato E0.

## Backlog de desenvolvimento preparado

Todos são documentais ou de decisão. Nenhum item autoriza código. Épicas conforme catalogo-modulos.md:105–108 e :61–67.

| ID | Gate | Entregável | Dependência | Épica |
| --- | --- | --- | --- | --- |
| CCO-1 | G-LEGAL-MKT | Change order do asesor CO com itens (a)–(d) da Rodada 2 | [CEO] autorização | Gate (sem épica) |
| CCO-2 | G-MARKETPLACE | Fixar identidade de M24 e reescrever critérios que a citam | [CEO] Pergunta 1 | Doc (corrige E4 ext./E1–E2) |
| CCO-3 | G-MARKETPLACE | Definição de adopção: 40 % piloto, 60 % banner, métrica sobre unidades activas | [CEO] Pergunta 2 | E6 ext. (M27/M30) |
| CCO-4 | G-MARKETPLACE | Runbook de moderação PH (moderador nomeado, SLA 5 dias úteis) | CCO-2 | E6 ext. |
| CCO-5 | G-MARKETPLACE | Política de datos de vitrine e directorio (Habeas Data, versión de texto) | CCO-1 | E6 ext. (M27, M28) |
| CCO-6 | G-MARKETPLACE | Matriz de rótulos: "Patrocinado", "Verificado con documento", textos proibidos | CCO-1 | E6 ext. (M28, M29) |
| CCO-7 | G-ADS | Spec de campanha: templates separadas mora/PQRS, toggle M6 off, checklist R40 | CCO-6, G-MARKETPLACE | E6 ext. (M29) |
| CCO-8 | G-ADS | Criterio fiscal CFO para receita M29 (Capa C) | CFO | Gate (sem épica) |
| CCO-9 | G-MEDIA | Contrato-tipo de pantalla com cláusula RTB proibido e consentimento do consejo | CCO-1, G-HW-OEM | E2 ext. / E6 ext. (M20) |
| CCO-10 | G-MEDIA | Spec de playlist editorial (1 slot/10 piezas, janela 14 dias) | CEO (código) | E6 ext. (M20) |
| CCO-11 | G-MEDIA | Decisão de mandato: código de player/CMS ou kiosco externo | [CEO] Pergunta 1 | Gate (sem épica) |
| CCO-12 | G-MEDIA | Corrigir fee de pantalla em Capa B (gtm-es-co.md:119; modulo-ecossistema:85) | [CEO] Pergunta 2 | Doc |
| CCO-13 | Todos | Corrigir debate-cco.md:169 ("bajo" → "alto") | CEO (debate accepted) | Doc |
| CCO-14 | Todos | Consolidar duplicados: debate-cco vs debate-cco-detalle, bloques repetidos em modulo-ecossistema e modulo-medios-indoor, front matter duplicado em modulo-plataforma-publicidad-ads | CEO | Doc |
| CCO-15 | Todos | Retirar seção obsoleta "Marketplace y dashboards (M27–M30)" e reconciliar M31 (catalogo-modulos.md:274–283) | [CEO] merge | Doc |

## Pendências para o CEO

1. **Change order do asesor legal:** incluir patrocínio pago, menores em publicidad, opt-in Habeas Data in-app de vitrine e directorio, e contrato de pantalla M20. Sem isso, G-ADS e G-MARKETPLACE não têm dictamen previsto. Data de dictamen a registrar.
2. **Identidade de M24 e umbrais de adopção:** M24 = comunicaciones (E1–E2) ou Proveedores (E4 ext.); adopção 40 % para piloto e 60 % para banner home.
3. **Código e venda de M20 antes de G-MEDIA:** autorizar código E2/E6 ext. para piloto de pantalla, ou kiosco externo; confirmar que não há fee mensual de pantalla em Capa B antes de G-MEDIA.
4. **Estado canônico de G-TENANT:** confirmar `en progreso` (proposta) e aprovar G-HW-OEM como pré-requisito de G-MEDIA.
5. **Ola de M29:** "Ola 5+" (modulo-ecossistema-marketplace.md:41) vs "Ola 5" (debate-cco:285). Fixar.

## Conflitos de estado registrados (síntese)

- **C-1 G-TENANT:** `en progreso` (critico:25) vs `abierto` (:80, :109, :127, :327). Proposta: `en progreso`.
- **C-2 G-LEGAL-MKT:** `en progreso` (:27, :129) vs `abierto` (:82, :110, :329). Proposta: `en progreso` (engagement autorizado, sem dictamen).
- **C-3 G-MEDIA:** dono em três versões (:42, :95, :118); critério "M20 prod" vs "GA M20"; G-HW-OEM ausente do mapa de co-requisitos (:101–104).
- **C-4 G-MARKETPLACE:** dono "CCO + Legal" vs "Legal + CPO"; GA M27–M28 vs M27 + M30.
- **C-5 G-ADS:** dono "Legal + CMO + CPO" vs "CCO + CMO + Legal"; GA "M29–M30" vs "M29 + patrocínio M6/M28/M30".
- **C-6 M24:** Proveedores (catalogo-modulos.md:61) vs comunicaciones (:254, debate-cco R2).
- **C-7 Umbral de adopção:** 40 % (debate-cco:147, :193) vs 60 % (debate-cco:135; catalogo-parceiros:40; gtm:55).
- **C-8 Fee de pantalla Capa B:** sim (gtm:119; ecossistema:85) vs não (debate-cco:175).
- **C-9 M28:** Directorio (modulo-ecossistema-marketplace.md:40; catalogo-modulos.md:65 "Administradoras licenciadas") vs Ofertas e cupones (catalogo-modulos.md:281, seção obsoleta) vs patrocínio B2B (gtm-es-co.md:191).
- **C-10 M29 Ola:** "5+" (ecossistema:41) vs "5" (debate-cco:285).
- **C-11 Seção obsoleta** catalogo-modulos.md:274–283 (M27–M31 com nomes antigos).
- **C-12 Duplicados** de debate-cco / debate-cco-detalle e de blocos em ecossistema e medios-indoor.

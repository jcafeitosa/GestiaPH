# GestiaPH — Cobertura total, Frente C · Plataforma, integrações, organização e checagem cruzada de partes

**Assinatura:** times de Integrações/API C + Arquiteto de Soluções C + Segurança C +
Banco de Dados C + Design Patterns C + FDE C (C assinam), coordenação Lume (centro do
círculo). **Data:** 2026-12-12. **Natureza:** anexo de cobertura — não edita backlog nem
relatório-mestre; onde falta desenho, este anexo **completa** com spec executável
(tabelas/contratos/rotas/telas/testes/aceite), dono C, onda e estimativa.
**Idiomas:** time pt-BR · produto/copy es-CO · código EN.

**Fontes lidas:** blueprint 01/02/04/05/06/07 + `spec-b0` e `spec-b1-m74/porteria/
assembleia/dashboards` (stubs de 17 linhas que apontam para o blueprint — ver lacuna
G-C31), relatório de organização + 7 inventários `inventario-*.md`,
top-10 administradoras, `../dashboards/papeis-permissoes-modelo.md` (34 papéis),
`../pontuacao/` (56 tipos de integrantes, 4 regimes), `../autonomia/`
(139 ações, 11 domínios), `gestiaph-arquitetura.md`. Estado = snapshot 2026-12-12
(journal até 0105, próximo slot 0106 #514 → #659 → #634); re-checar head vivo antes
de executar qualquer épico. Nenhum slot de migration é prometido neste anexo.

> **Correção de rumo registrada (vale sobre blueprint 04/05):** a decisão **D6 do
> Julio** substitui o "WhatsApp oficial via BSP" desenhado em 04 §4.2/§5 e 05 §1:
> canal WhatsApp é **Baileys (biblioteca não oficial)**, risco de banimento assumido,
> com número da administradora/condomínio (nunca pessoal), opt-in por finalidade,
> ritmo conservador, sessão persistida/monitorada, fallback push/email/SMS e
> abstração de canal no M74. Toda linha abaixo já nasce nessa regra. Quem ler
> "oficial, nunca Baileys" nos blueprints está lendo texto superseded.

## Números crus (barra de progresso)

```text
Módulos                 ██████░░░░░░░░░░░░░░ 27% completude média · 0/74 completos (catálogo final 77)
Telas v1 vendável       █████████░░░░░░░░░░░ 43/97 (≈44%) · administradora 0/12 · plataforma 2/24
Integrações             ████░░░░░░░░░░░░░░░░ 5 reais (Wompi, LiveKit, Web Push, RADIUS, Better Auth)
                                             + 5 parciais/internas · ~14 só documento (de ~24)
M74 notificações        █████░░░░░░░░░░░░░░░ 25% fragmentado — gargalo de M6/M54/M65/M71/M75
Fundação isolamento     ██░░░░░░░░░░░░░░░░░░ ~10% (RLS tenant sim; papel/unidade/classe/audit/seed não)
Policies                ~159 TO public × 3 TO gestiaph_app → varredura #634 (regra C já em vigor)
Organização             inventários 7/7 · 4 PRs temáticos verdes aguardando merge (#691–#694)
                        docs ~573 md · 42% registro de processo · docs-check 12 warnings stale
Checagem de partes      68 partes (56 tipos + 12 externos) × 5 dimensões = 340 células
                        × 10 fluxos principais → 34 lacunas (G-C01…G-C34), 0 só nomeadas
Specs completadas aqui  12 épicos E-C01…E-C12 · ~46 sem-equipe · 41 tabelas novas/estendidas
                        ~74 contratos Zod · ~96 rotas · 38 telas/superfícies · 112 testes nomeados
Recusadas com motivo    14 (seção 5) — nenhuma reabre sem fato novo registrado
```

**Legenda de partes (coluna "Partes" das matrizes):** `PLT` plataforma L0 ·
`ADM` administradora (empresa+equipe L1) · `CON` condomínio/admin_ph ·
`GOV` consejo/revisor/tesorero · `RES` residente/unidade · `OPE` operação
(portería/vigilância/staff) · `PC` profissional classe condomínio ·
`PR` profissional classe residente · `EXT` externos sem conta (visitante,
comércio, construtora, autoridade, banco, seguradora…) · `NH` não-humanos
(agente IA, dispositivo, integração). Matriz de partes por linha = quem
**vê / decide / paga / contesta** naquele item, resumido nos códigos; o detalhe
parte a parte está na seção 3.

**Legenda de estado:** ✅ real em código · ⚠️ parcial/manual/infra sem produto ·
❌ zero código (só documento) · 📐 desenhado executável, aguardando onda.

---

## 1. Matriz — fundação, M74, integrações, IA, IoT, operação, privacidade, organização, comercial

### 1.1 Fundação (papéis, vínculos, RLS, audit, seed, BFF)

| # | Item | Estado | Dono C | Onda | Partes (vê/decide/paga/contesta) |
|---|---|---|---|---|---|
| F-01 | Identidade única (Better Auth, MFA plataforma) + 1 login/muitos contextos, troca auditada | ⚠️ login sim; contexto tipado `X-Context` não | Segurança+DB | 0 (B0.5) | todos; PLT decide grant, titular contesta acesso |
| F-02 | 34 papéis RBAC (18 hoje, 1 não persistível `supervisor_seguridad`, 16 novos) + matriz papel×74 módulos | 📐 02 §2.2 / papeis §1.2 | SD+Segurança | 0 | PLT/ADM/CON/GOV/RES/PC/PR; papel novo só com escopo+matriz+policy+teste+seed |
| F-03 | Vínculos com ciclo de vida (`management_membership`, `unit_membership` expandido, `professional_engagement` C/R, `vendor_member`, `delegation`) | ❌ só `memberships` sem ciclo; classe R inexistente (P0-4) | DB+Segurança | 0 | ADM/CON/RES/PC/PR; traspaso não derruba RES/GOV (T-11/T-12) |
| F-04 | RLS regra C `TO gestiaph_app` + helper corrigido + gate CI + varredura #634 (~159 policies) | ⚠️ helper gera `TO public` hoje (P0-5) | Segurança+DB | 0 (B0.3/B0.4) | todos (isolamento); CON é o tenant, ADM é vínculo |
| F-05 | Policy de papel/unidade nas tabelas sensíveis (dinheiro/PII) + 4 fronteiras F1–F4 + 24 testes T-01…T-24 | ❌ só GUC de tenant + ~70 `forbiddenRole` em rota (P0-3) | Segurança+DB | 0–1 | RES×RES, PC×unidade, PR×condomínio, PLT×tenant |
| F-06 | `audit_log` M34 append-only hash-chain, dupla identidade, log de leitura de PII, negações | ❌ domínio órfão (P0-6) | Segurança+DB | 0 (B0.6) | GOV/RES veem o seu; PLT compliance vê L0; quem opera não audita a si |
| F-07 | Seed demo canônico (2 administradoras, autogestão, traspaso, todas as personas) + catálogo provisionado p/ tenant real | ❌ ausente na maioria; fixtures em tenant órfão; 0 seed L0/profissional | FDE+DP | 0 (B0.7) | todos; demo ≠ dado real, provisionamento ≠ seed |
| F-08 | BFF por shell (9 shells, envelope por widget, grant no servidor, `null≠zero`, busca Cmd-K) | ⚠️ 1 BFF real (consejo, 3/4 widgets null); KPI agregado no cliente | DP+Integrações | 0–1 (B0.8) | 7 contextos; ADM agregado sem lista nominal |
| F-09 | Padrão de módulo (contrato Zod runtime, tabela+RLS, rota, tela, seed, evento com consumidor, idempotência) | 📐 02 §9; violado sistematicamente (domínio órfão) | DP | 0 | todos; PR sem checklist = incompleto |
| F-10 | Support session/break-glass (motivo, TTL, mascaramento, aprovador, notificação ao tenant; impersonation proibida) | ⚠️ sessão existe; escopo/notificação/mascaramento faltam | Segurança | 0–1 | PLT opera, CON/GOV veem e contestam, compliance audita |
| F-11 | Principais especiais: credencial de agente IA, PIN+dispositivo staff sem email, catálogo público opt-in | ❌ agente sem credencial; login compartilhado de portería é o risco real | Segurança+INT+FDE | 1 | OPE/RES/PC/PR; NH nunca com sessão humana |
| F-12 | Fila viva de migrations (um turno por vez, snapshot regenerado, guard órfão/regra C/fila×journal) | ⚠️ fila em draft/memória; 1 `.sql` órfão; guards não cobrem regra C | DB | 0 | PLT/time; CON não paga migration, sofre downtime se errar |

### 1.2 M74 — canais de notificação (espinha dorsal)

| # | Canal/item | Estado | Dono C | Onda | Partes |
|---|---|---|---|---|---|
| N-01 | Núcleo M74: in-app (sino+centro), preferência, consentimento por categoria, template es-CO versionado, retry/DLQ, idempotência | ❌ 25% fragmentado; sem preferência/template/fila | Integrações | 1 (B1.1) | todos recebem; CON/ADM decidem categoria; titular revoga |
| N-02 | WhatsApp via **Baileys (D6)**: sessão por administradora/condomínio, opt-in por finalidade, ritmo conservador, monitor de sessão/ban, fallback | ❌ zero código | Integrações+FDE+Segurança | 1 | RES/OPE/PC recebem; ADM é dona do número e do risco; EXT visitante só transacional |
| N-03 | Web Push VAPID ligado ao M74 (preferência, entrega/leitura) | ✅ canal solto, sem M74 | Integrações | 1 | RES/OPE; permissão pedida no contexto, não no login |
| N-04 | Email transacional de verdade (SPF/DKIM/DMARC, bounce webhook; Gmail SMTP fora de produção) | ⚠️ só auth | Integrações | 0–1 | GOV/RES/ADM — canal de registro (ata, estado de conta, rendição) |
| N-05 | FCM/APNs + push de chamada VoIP (citofonía com app fechado) | ❌ apps nativas zero código; PWA primeiro (D5) | Arquiteto+INT | 3 (gatilho piloto) | RES/OPE; iOS PWA limitado é assumido e compensado |
| N-06 | SMS último recurso (código/crítico sem WhatsApp, teto de custo) | ❌ | Integrações | 2 | RES/OPE sem smartphone; CON paga, teto por tenant |
| N-07 | Ley 2300 no M74: janela/frequência configurável, `contact_log` append-only, bloqueio fora da janela | ⚠️ regra pura testada, sem log/canal | FDE+INT | 1 (B1.5) | RES devedor contesta; CON/ADM respondem perante autoridade |
| N-08 | Custo por canal/tenant (`integration_usage`, teto, attach transparente) | 📐 04 §5.2 | Integrações+DB | 1 | PLT mede, ADM/CON pagam com teto, contestam fatura com extrato |

### 1.3 Integrações externas (~24 — catálogo 04 §4, estado conferido)

| # | Integração | Estado | Dono C | Onda | Partes |
|---|---|---|---|---|---|
| I-01 | Wompi (PSE/Nequi/cartão): intent de cargo M8, settlement→M8, credencial por NIT, tela pagar, reembolso/chargeback | ⚠️ cliente+webhook reais; nenhuma rota cria intent | INT+DB | 1 (B1.4) | RES paga, CON recebe no próprio NIT, GOV fiscaliza, PLT nunca custodia |
| I-02 | Bre-B via provedor (intent agnóstico de trilho `rail`, QR/chave por unidade) | ❌ zero código; decisão D9 | INT | 2 | RES/CON; chave nunca é de pessoa natural do admin |
| I-03 | Nequi/Daviplata (via Wompi/provedor, paridade) | ⚠️ só via checkout Wompi | INT | 1–2 | RES paga; CON concilia igual a PSE |
| I-04 | Bancos/extrato: import CSV/Excel + conciliação M35; PSE direto e open banking recusados (seção 5) | ❌ | INT+DB | 1–2 | ADM/CON/contador; credencial bancária nunca pedida |
| I-05 | DIAN facturación electrónica via PT (sandbox→prod, numeração, contingência, notas, RADIAN) | ⚠️ provider manual, sem API, PT não assinado (D7) | INT+Segurança | 2 (B2.1) | CON emite (zona comum/serviço tributável), contador opera, EXT DIAN valida |
| I-06 | DIAN exógena/retenções (cálculo+export 12 formatos antes de transmitir) | ❌ | DB+INT | 2 | contador/GOV; erro fiscal é do CON, plataforma mostra fonte |
| I-07 | Siigo/Helisa/SISCO: export de período + import dry-run (sync viva depois, se API estável) | ❌ zero código; amostra real é pré-requisito FDE | INT+FDE | 1 (import) / 2 (export) | ADM/contador PC; CON é dono do dado, ERP é espelho |
| I-08 | Import/export Excel genérico (directorio, cartera inicial, coeficientes, proveedores, inventário) | ⚠️ onboarding parcial | INT+FDE | 1 | ADM/CON migram; dry-run obrigatório, diff aprovado |
| I-09 | Seguros: póliza/sinistro como registro+alerta 60/30/15; cotação via corretor parceiro, comissão declarada | ❌ só spec M26 | SD+INT | 2 (B2.4) | CON contrata, PC corretor, EXT seguradora decide sinistro; PLT não é seguradora |
| I-10 | PILA/folha: export de novedades + import de comprovante de contratista (folha própria fora, D11) | ❌ por decisão | DB | 2 (B2.9) | empregador (CON/ADM/PC) paga; OPE contesta novidade |
| I-11 | LiveKit (citofonía, walkie, assembleia híbrida, gravação com fluxo jurídico) | ✅ real (tokens/rooms/webhooks); produto incompleto | INT+Segurança | 1 (B1.8/B1.6) | RES↔OPE, GOV assembleia; gravação com aviso/retenção/acesso auditado |
| I-12 | MQTT/Mosquitto + gateway IoT (ACL por tenant/dispositivo, comando com ack, pentest) | ⚠️ broker no compose, nenhum cliente MQTT na API | INT+Segurança+FDE | 1–2 | CON/OPE operam, NH dispositivo executa; credencial vazada abre porta |
| I-13 | Câmeras Frigate/MediaMTX (evento→alerta, clipe sob demanda auditado, LPR depois) | ⚠️ infra edge, sem UI/clipe | INT+FDE | 2–3 | OPE/GOV veem com permissão; RES/EXT filmados têm direito Ley 1581 |
| I-14 | Controle de acesso OEM (torniquete/fechadura/biometria de terceiro, 1 OEM validado em bancada por vez) | ⚠️ unlock enfileirado sem confirmação | INT+FDE | 2 | OPE/RES/EXT; QR+manual <60s é fallback, nunca "enfileirou=abriu" |
| I-15 | RADIUS/Wi-Fi áreas comuns (credencial por reserva/visita com expiração) | ✅ real, falta admin+equipamento piloto | INT | 2 | RES/EXT usam; CON decide SSID/limite |
| I-16 | Sensores (água/bomba/energia/ambiente, limiar→OT) | ❌ catálogo sem driver/bancada | INT+FDE | 2–3 | CON/OPE; falso alarme mata confiança — debounce/severidade |
| I-17 | OCR/extração documental (fatura→CxP, póliza, certificado, RUT) com conferência humana | ❌ provedor não escolhido (D8) | INT+FDE | 2 | contador/ADM confirmam; dado sai do tenant com contrato e retenção curta |
| I-18 | Assinatura eletrônica interna (trilha+hash+MFA) + provedor certificado p/ poder/contrato | ⚠️ domínio interno; M36 sem rota de criar aprovação | INT+Segurança | 1–2 | GOV/RES/PC assinam; nível por ato definido por asesor |
| I-19 | Mapas/geocodificação (conjunto, ronda, proveedor próximo) | ❌ não catalogado | INT | 2 | CON/PC; sem rastrear residente |
| I-20 | Objetos SeaweedFS/S3 (URL assinada curta, antivírus/quarentena, retenção por tipo) | ✅ infra; contrato interno único falta | Arquiteto+INT | 1 | todos; upload malicioso e link vazado são os riscos |
| I-21 | OpenBot/MCP agentes externos (catálogo único de tools, OAuth/PAT, read-only primeiro) | ⚠️ MCP parcial, OAuth não funcional, UI mock | INT+Arquiteto | 1–3 | ADM/CON invocam; NH age ⊆ mandante; tool ampla = exfiltração |
| I-22 | Centrais de risco/reporte de mora | ❌ fora do piloto (recusado, seção 5) | — | pós-piloto c/ gate | RES devedor; base legal+contestação antes de qualquer API |
| I-23 | Autoridades (alcaldía/registro, SuperVigilancia, bomberos): registro documental+alerta, export p/ autoridade | ❌ sem módulo (M77 nasce p/ isso) | Segurança+SD | 2 (B2.6) | CON cumpre, EXT autoridade decide; não desenhar contra portal imaginário |
| I-24 | Google (login social, calendário ICS, Drive) | ❌/⚠️ docs sem produto | INT | 3 | RES/ADM; escopo OAuth mínimo, documento oficial fica no tenant |
| I-25 | Adaptador padrão: porta interna + inbox (webhook) + outbox (efeito) + `provider_config` por tenant + estado `ok/degraded/not_configured` | 📐 04 §0; hoje 1 `fetch` externo na API | INT+Arquiteto | 0 | PLT opera, ADM/CON veem estado honesto, ninguém vê sucesso fingido |

### 1.4 IA e agentes

| # | Item | Estado | Dono C | Onda | Partes |
|---|---|---|---|---|---|
| A-01 | Gateway de IA (roteador por tarefa, teto custo/tenant, redação PII, registro uso) | ⚠️ esboçado ADR-052 | INT+Arquiteto | 1 (B1.11) | PLT opera; ADM/CON pagam com teto; dado não treina modelo |
| A-02 | Casos assistidos onda 1: triagem PQRS, RAG regulamento com citação, mapeamento de import, ata rascunho | ❌ M19 5%, M42 UI 100% mock | INT+FDE | 1 | CON/ADM aprovam saída; RES contesta resposta; LLM nunca calcula saldo/voto |
| A-03 | Autonomia do agente: policy engine determinístico, faixas A/B/C/C⊘, 139 ações/11 domínios, modo sombra S0–S3, kill-switch | 📐 `../autonomia/03` (14 tabelas, ~28 rotas) | Arquiteto+DB+DP | 1–2 | afetado contesta/reverte; 0 sanção/voto/débito/terminación automáticos |
| A-04 | Copiloto leitura multi-conjunto + conciliação assistida + anomalia/fraude M53 como alerta | ⚠️ M53 40% sem tela/enforcement | INT+Arquiteto | 2–3 | ADM/GOV; falso positivo vira acusação — explicável ou não entra |
| A-05 | Agente residente WhatsApp (fluxos determinísticos primeiro, identidade verificada, handoff humano) | ❌ depende M74+Baileys+M8 | INT+FDE+Segurança | 2 | RES; Baileys não prova identidade — código/confirm. p/ dado sensível |
| A-06 | Eval es-CO por caso + viés monitorado sem coletar atributo sensível + prompt injection (PQRS/WhatsApp/anexo = dado, nunca instrução) | 📐 autonomia §5–6 | INT+Segurança | 1 | todos os afetados; sem eval numérico, é demo |

### 1.5 IoT/edge

| # | Item | Estado | Dono C | Onda | Partes |
|---|---|---|---|---|---|
| T-01 | Edge como appliance gerenciado (pairing zero-touch existe; falta kit, spare, UPS, runbook, update assinado) | ⚠️ pairing/ingest reais | INT+FDE | 2 | CON paga hardware, PLT/PC instala, OPE opera |
| T-02 | Check-points QR (padrão) / NFC pelo app (D19), offline, anti-fraude proporcional | 📐 spec 95 tipos/8 equipes | INT+FDE | 2 (B2.12) | OPE escaneia, PC responde SLA, colaborador contesta leitura |
| T-03 | Vídeo no edge, clipe/evento sob demanda; nunca stream contínuo p/ nuvem | ⚠️ infra | INT+Segurança | 2 | OPE/GOV; filmado (RES/EXT) com aviso/finalidade/retenção |
| T-04 | Saúde do parque (último-seen, firmware, bateria) como widget DB-0/DB-B | ❌ | INT | 2 | PLT/ADM/CON; falha de sensor não desconta de quem rondava |
| T-05 | Catálogo de compatibilidade publicado (o que conecta, o que não) | ❌ | FDE+INT | 1 | ADM/CON compram sem promessa falsa; PLT não suporta parque heterogêneo infinito |

### 1.6 Observabilidade, DR, backup

| # | Item | Estado | Dono C | Onda | Partes |
|---|---|---|---|---|---|
| O-01 | RED + tracing OpenTelemetry + log estruturado sem PII com `request_id`/contexto | ⚠️ RED existe; propagação/correlação faltam | DB+INT | 0–1 (F8) | PLT opera; log nunca carrega documento/telefone/corpo de PQRS |
| O-02 | Alertas por sintoma de tenant (outbox parado, projector atrasado, fila M74 morta, sessão Baileys caída) + runbook linkado | ❌ | DB+INT | 1 | PLT age; ADM/CON veem estado, não silêncio |
| O-03 | SLO por jornada (portería <60s, pago refletido, PQRS no SLA, notificação entregue) + status page/M63 | 📐 02 §11 | Arquiteto+FDE | 1 | ADM/CON/RES cobram promessa; error budget decide freeze |
| O-04 | Backup PITR + snapshot, objetos versionados, RPO ≤15min/RTO ≤4h, restore drill trimestral | ⚠️ script de drill existe; drill provado não consta | DB | 1 | PLT executa; CON/GOV têm direito a export restaurável |
| O-05 | Custo por tenant (queries, storage, mensagens, IA) p/ pricing e abuso | 📐 B-O8 | DB+PLT finance | 1 | PLT mede; ADM contesta fatura com extrato |
| O-06 | Feature flags com consumo auditado; flag sem leitura em 90d é removida | ⚠️ flags sem consumo evidenciado | Arquiteto | 1 | PLT; CON não é cobaia silenciosa de flag |

### 1.7 Ley 1581 / privacidade (e Ley 2300)

| # | Item | Estado | Dono C | Onda | Partes |
|---|---|---|---|---|---|
| P-01 | Papéis de tratamento: copropiedad responsável, administradora encargada, GestiaPH encargado/sub, cláusula no engagement PC/PR | 📐 02 §12; contrato sem cláusula não ativa | Segurança+FDE | 1 | CON decide finalidade; RES titular; PLT não é dono do dado |
| P-02 | Consentimento granular versionado (transacional×comercial×WhatsApp×catálogo×biometria) com prova | ❌ | Segurança+INT | 1 | titular concede/revoga; sem registro, M74 não envia comercial |
| P-03 | DSAR (acesso/retificação/supressão/portabilidade/revogação) assistido com fila, SLA legal, trilha | ❌ desenho F10 | Segurança+FDE | 1–2 (B2.6 M77) | titular inclusive **não-usuário** (visitante filmado) — ver G-C07 |
| P-04 | Catálogo de dados + retenção por classe (job relatório→execução assinada) + RNBD | ❌ | Segurança+DB | 2 | CON/ADM respondem; apagar o que a lei manda guardar é proibido |
| P-05 | Incidente de dados: playbook, notificação autoridade/titulares, vazamento cross-tenant = Sev1 | 📐 02 §11–12 | Segurança | 1 | afetados são notificados mesmo se "ninguém viu" |
| P-06 | Subprocessadores públicos (Wompi, PT DIAN, Meta/Baileys, LiveKit, IA, hospedagem) + transferência internacional | ⚠️ lista desenhada, não publicada | Segurança+PLT | 1 | CON/RES sabem p/ onde o dado vai; opt-out de IA/benchmark |
| P-07 | Minimização por tela (mora agregada p/ consejero, L1 agregado, PR só unidade do cliente, PLT metadado) | 📐 matriz papel×módulo | Segurança+DP | 0–1 | tela acima da célula = defeito de compliance |

### 1.8 Organização, docs, Graphify, OpenKnowledge

| # | Item | Estado | Dono C | Onda | Partes |
|---|---|---|---|---|---|
| G-01 | Índice único por tarefa + AGENTS enxuto + carta do time (#692) | ⚠️ PR verde aguardando merge | Arquiteto | 0 | time/agentes; Julio aprova merge ou Write=Allow |
| G-02 | Arquivamento em massa (programa/revisao 229 docs; 42% do doc é processo) + fundir `product/modulo-*` nas specs | ❌ deliberadamente por último | System Designer | 0 pós-merges | time; mover sem script de reescrita quebra 4.961 links |
| G-03 | Specs: 3 camadas/4 contagens de módulos → catálogo único 77 com status/dono/onda; ≥15 specs com status defasado | ⚠️ B0.1 desenhado | System Designer | 0 | time; spec que mente é defeito, não cosmética |
| G-04 | `docs-check`: 12 warnings stale → erro; âncoras `#seção` verificadas; refs `arquivo:linha` | ⚠️ verde com warnings (warning não bloqueia = dívida não anda) | DP | 0 | time |
| G-05 | OpenKnowledge/brain: bootstrap gerava 5 links quebrados; brain local/gitignored como "fonte da verdade" | ⚠️ #691 corrige links; fonte local não compartilhada segue — G-C31 | DP | 0 | agentes; conhecimento que só existe numa máquina não é do time |
| G-06 | Graphify em clone limpo (falhava em silêncio/`undefined`) | ⚠️ #691 erro claro | DP | 0 | agentes; exploração em massa sem grafo = leitura cega |
| G-07 | ADRs: 38–39, índice omite ADR-026, ADR-034 citado e inexistente, INT-M25/M26 colidem com módulos | ⚠️ | Arquiteto+SD | 0 | time; referência fantasma proibida |
| G-08 | Quickstart/personas/implantação FDE (23 lacunas; quickstart quebrava em `BETTER_AUTH_SECRET`) | ❌ frente bloqueada na checagem de risco | FDE | 0–1 | ADM/CON implantam; CS novo executa checklist sem adivinhar |
| G-09 | Segurança org: SECURITY.md, `.gitleaks.toml`, CODEOWNERS (#693); #124 fora (licença/workflow) | ⚠️ PR verde; #124 bloqueado jurídico | Segurança | 0 | PLT/time; risco jurídico sinalizado, não executado no automático |

### 1.9 Comercial (preço, freemium, migração, SEO, suporte)

| # | Item | Estado | Dono C | Onda | Partes |
|---|---|---|---|---|---|
| C-01 | Preço público por faixa/unidad activa/mes com mínimo (âncora COP 1.000–1.600/un/mês) + attach transparente com teto | ❌ preço é placeholder no código; 9/10 administradoras não publicam — publicar é arma | FDE+PLT finance | 1 (B1.12) | ADM/CON comparam; PLT fatura; attach nunca oculto |
| C-02 | Freemium/trial 30d (D1) com limites anti-abuso e conversão medida | ❌ | FDE+DP | 1 | ADM/CON testam; PLT mede trial→piloto |
| C-03 | Migração assistida (importadores Siigo/SISCO/Helisa/Excel, coeficientes que não somam 100, parqueaderos como unidades) <14d | ⚠️ import parcial | FDE+INT | 1 | ADM traz carteira; CON valida saldos; contador confere |
| C-04 | Exportar dados ao sair (anti-lock-in vendável p/ consejo) + traspaso M31 inventariado | 📐 B-D8/F10 | Segurança+FDE | 1–2 | CON sai com dado+documentos+trilha; ADM não refém, PLT não refém |
| C-05 | SEO comparativo honesto + `llms.txt` + calculadora de cuota/preço + assembleia operada por evento (cunha) | ❌ portea domina SEO da categoria | FDE+DP | 1 | EXT prospect compara; comparativo desonesto é recusado (seção 5) |
| C-06 | Demo pública/capacitação/ajuda es-CO + suporte (WhatsApp da plataforma, SLA por plano, SAC multinível M33) | ⚠️ M33 20% | FDE | 1 | ADM/CON/RES pedem ajuda; PLT responde com SLA, não favor |
| C-07 | Faturação SaaS da própria plataforma (fatura DIAN do GestiaPH, grace, suspensão só-leitura com caminho de regularização) | ⚠️ M60 55% backend, sem UI | PLT finance+INT | 1 | ADM/CON pagam; suspensão nunca é tela quebrada nem sequestro de dado |
| C-08 | Canal/parceria: white-label/integração p/ fronteira concorrente-parceiro (HSG/Klova/Gaona), canal imobiliário (Coninsa), assembleia p/ não-cliente | 📐 top-10 leitura de mercado | FDE+Arquiteto | 2–3 | EXT parceiro vende/opera; RES não paga pedágio oculto |

**Leitura da matriz (Frente C):** 86 linhas — ✅ 4 · ⚠️ 34 · ❌ 34 · 📐 14.
Nenhuma integração está completa ponta a ponta com o módulo dono. A ordem não é
"assinar provedor": é espinha primeiro (F-03/F-04/F-06 → N-01 → I-25 → provedores),
porque cada provedor plugado sem vínculo/audit/M74 reproduz domínio órfão e evento
sem consumidor. Comercial (C-01…C-08) não é enfeite pós-produto: preço público,
migração e export-ao-sair são o que o mercado opaco (top-10: 1/10 com preço
público) não oferece — e são vendáveis antes de o marketplace existir.

---

## 2. Todas as partes do ecossistema (68)

Base: 56 tipos de integrantes (`../pontuacao/01`, 7 contextos/34 papéis,
4 regimes de pontuação A/B/C/D) **+ 12 externos** que o inventário de pontuação
não precisava, mas a cobertura total precisa — porque têm direito, dado, dinheiro
ou poder de contestar mesmo sem conta. Princípio do Julio (2026-12-12): nenhuma
parte é externa ao desenho; cada uma entra com interesses, direitos, deveres e
o que vê/decide/paga/contesta.

### 2.1 Os 56 tipos (resumo fiel ao inventário; detalhe lá)

| Grupo | Tipos (n) | Regime |
|---|---|---|
| Plataforma L0 | operador, soporte, finanzas, cumplimiento, comercial, aprovador break-glass (6) | D |
| Administradora | empresa, director, gerente de cartera, auxiliar, contador da administradora, agente SAC, jurídico da administradora, admin_ph (8) | B empresa; A adaptado alocados |
| Condomínio governo/operação | presidente, consejero, tesorero, secretario, revisor fiscal, contador da copropiedad, portería, supervisor de seguridad, **vigilante (sem papel hoje)**, aseo, manutenção, jardinería, piscina/salvavidas, todero, staff genérico (15) | D governo; A operação |
| Unidade/moradores | copropietario residente, copropietario não residente/arrendador, arrendatario, familiar/habitante, autorizado/visitante, apoderado, trabalhador da unidade, locatário comercial/concessionário (8 linhas, 9 contando copropietario ×2) | D (locatário comercial B) |
| Profissional classe C | empresa fornecedora, representante/gestor do fornecedor, supervisor externo, empregados alocados da fornecedora, técnico externo, abogado del conjunto, contador externo/auditor, corredor de seguros, certificador/inspector (9) | B (certificador D — gate legal) |
| Profissional classe R | abogado del residente, contador del residente, corredor imobiliário, prestador da vitrine, profissional domiciliar (5) | C reputação |
| Não-humanos/externos do inventário | agente IA, dispositivo edge/IoT, integração externa, autoridades (4) | D |

### 2.2 Os 12 externos que faltavam no desenho (novos nesta frente)

| # | Parte externa | Interesse/direito | Dever/limite | Hoje |
|---|---|---|---|---|
| X-01 | **Visitante ocasional / domiciliário / repartidor** (sem pré-autorização) | entrar e sair sem exposição desnecessária de documento/foto; contestar registro errado | identificar-se, respeitar janela/área | registro na minuta; sem canal de contestação nem de DSAR |
| X-02 | **Comércio local / anunciante / patrocinador** (parceria, ADS, permuta) | visibilidade contratada, métrica honesta, fatura | não comprar dado de residente; rotular publicidade | aparece em parcerias/M29, sem conta nem tela próprias |
| X-03 | **Construtora / desarrollador** (administração provisória, entrega, garantia de vícios, unidades não vendidas) | entregar, responder garantia, pagar cuota das unidades próprias | coeficiente e cuota como qualquer copropietario; não governar além do provisório | citada no top-10 (HSG/ASAI provisória); zero desenho de conta/fluxo |
| X-04 | **Comprador prospectivo / herdeiro / sucessor** | paz y salvo verificável, estado da unidade antes de comprar/herdar | provar interesse legítimo; não ver dado de terceiros | paz y salvo desenhado (B2); herdeiro/sucessão não |
| X-05 | **Vizinho externo afetado** (ruído, obra, parqueo, mascota que foge) | reclamar e receber resposta sem ser residente | não acessar dado interno | nenhum canal; PQRS é só de residente |
| X-06 | **Banco / gateway / pasarela** (Wompi, banco do recaudo, Bre-B) | conciliar, estornar, cumprir regulação | não reter além do contrato; webhook íntegro | integração técnica sim; parte com direito/dever, não |
| X-07 | **Seguradora** (empresa, ≠ corretor PC) | avaliar risco/sinistro com evidência | decidir sinistro com motivo e prazo | póliza como registro; seguradora sem superfície |
| X-08 | **PT DIAN / ERP do contador / subprocessador** (Siigo/Helisa/SISCO, OCR, IA, hospedagem) | processar no escopo contratado | confidencialidade, retenção, não treinar com dado do cliente | contrato citado; inventário vivo de subprocessador, não |
| X-09 | **Autoridade por tipo** (DIAN, alcaldía/registro PH, SuperVigilancia, bomberos/ONAC, polícia, juiz, SIC dados) | fiscalizar, receber export/denúncia, decidir | devido processo; não é usuária do SaaS | "autoridades" genérico; cada uma pede formato/prazo distinto |
| X-10 | **Parceiro de canal / white-label / revendedor** (administradora-tech, imobiliária-canal) | vender/operar com marca e margem declaradas | não esconder take-rate; dado do cliente não é do canal | leitura de mercado sim; desenho de conta/margem, não |
| X-11 | **Menor de idade / pessoa idosa ou com deficiência / sem smartphone** (titular vulnerável, pode ser RES/OPE/EXT) | acesso equivalente, consentimento válido, canal não-digital | — (dever é da plataforma: acessibilidade) | PIN staff citado; acessibilidade e canal papel/telefone, não |
| X-12 | **Público / imprensa / comunidade** (catálogo, comparativo, status page, incidente) | informação verdadeira sem dado pessoal | — | SEO/status citados; regra do que é público, não |

---

## 3. Checagem cruzada: conta × tela × direito × canal × contestação

**Método:** 68 partes × 5 dimensões = **340 células**, conferidas nos **10 fluxos
principais**: (1) onboarding/migração · (2) cuota→pago→conciliação ·
(3) cobrança/mora/acordo · (4) assembleia/governo/aprovações ·
(5) portería/visita/paquete/citofonía · (6) PQRS/convivência/sanção ·
(7) manutenção/OT/fornecedor/compra · (8) pessoal/pontos/faltas/contestação ·
(9) marketplace/profissional/reputação · (10) saída/traspaso/DSAR/incidente.
Célula só passa se a parte tem, naquele fluxo: **conta** (ou acesso sem conta
desenhado), **tela/superfície**, **direito** nomeado (ver/decidir/pagar),
**canal** que a alcança de verdade e **contestação** com prazo e julgador ≠ autor.
Resultado: **34 lacunas** (G-C01…G-C34). Nenhuma fica só nomeada: cada uma aponta
para o épico E-C01…E-C12 da seção 4, onde está completada em spec executável.

### 3.1 Lacunas por dimensão

**Conta / identidade (quem não consegue entrar, ou entra errado)**

| # | Lacuna | Partes/fluxos | Fecha em |
|---|---|---|---|
| G-C01 | Vigilante sem papel; `supervisor_seguridad` não persistível; `staff_operations` mistura 4 cargos | OPE · 5,8 | E-C01 |
| G-C02 | Sem `management_membership`/`vendor_member`/`service_supervisor`/engagement C-R: equipe da administradora, terceirizado e profissional não têm vínculo representável | ADM/PC/PR · todos | E-C01 |
| G-C03 | Staff/portería sem email: login compartilhado torna ponto, minuta e acesso atribuíveis à pessoa errada; PIN+dispositivo só desenhado | OPE · 5,8 | E-C01 |
| G-C04 | Sucessão de identidade não desenhada: venda da unidade, morte/herdeiro, divórcio, menor que atinge maioridade, troca de telefone, perda de acesso, funcionário demitido, `vendor_member` que sai da empresa, profissional que perde licença | RES/OPE/PC/PR/X-04 · 1,2,4,9,10 | E-C02 |
| G-C05 | Construtora (X-03) sem conta nem fluxo: provisória, entrega de áreas/ativos/documentos, garantia, cuota de unidade não vendida | X-03/CON/GOV · 1,2,4,7 | E-C03 |
| G-C06 | Comércio local/anunciante (X-02) e parceiro de canal (X-10) sem conta, contrato-tela nem extrato de margem/métrica | X-02/X-10 · 7,9 | E-C03 |

**Tela / superfície (quem decide no escuro ou por SQL/Excel/WhatsApp pessoal)**

| # | Lacuna | Partes/fluxos | Fecha em |
|---|---|---|---|
| G-C07 | Não-usuário sem superfície: visitante filmado (DSAR), vizinho externo (reclamação), comprador (paz y salvo) dependem de favor do admin | X-01/X-04/X-05 · 5,6,10 | E-C04 |
| G-C08 | Administradora L1 0/12 e plataforma 2/24: quem compra e quem opera o SaaS não se veem no produto (~28 rotas sem UI) | ADM/PLT · todos | E-C05 (consome B1.2/B1.10) |
| G-C09 | Estado de integração sem tela por parte afetada: sessão Baileys caída, PT DIAN em contingência, Wompi degradado, sensor offline — quem sofre não vê, quem opera vê tarde | ADM/CON/RES/OPE · 2,3,5,7 | E-C06 |
| G-C10 | Acessibilidade e canal não-digital ausentes: idoso/deficiência/sem smartphone (X-11) não paga, não autoriza visita, não contesta | X-11/RES/OPE · 2,5,6 | E-C04 |
| G-C11 | Seguradora (X-07), banco/gateway (X-06) e autoridade por tipo (X-09) sem superfície de evidência/export no formato que cada um exige | X-06/X-07/X-09 · 2,7,10 | E-C06 |

**Direito (ver/decidir/pagar mal distribuído)**

| # | Lacuna | Partes/fluxos | Fecha em |
|---|---|---|---|
| G-C12 | Credencial e número sem dono claro no traspaso: quem é dono do número Baileys, da conta Wompi por NIT, do certificado PT, das chaves MQTT — e o que revoga quando a administradora sai | ADM/CON/PLT · 1,2,3,10 | E-C06 |
| G-C13 | Conflito C×R mesma pessoa no mesmo condomínio: sinalizar desenhado, bloquear no mesmo caso/processo não especificado | PC/PR/RES · 3,6,9 | E-C01 |
| G-C14 | Revisor fiscal/contador avaliados por quem auditam (conflito), consejo vendo ponto nominal de terceirizado, residente como avaliador disciplinar — fronteiras nomeadas, trava no banco não | GOV/OPE/RES · 4,8 | E-C01 |
| G-C15 | Menor de idade como titular (foto, acesso, dado em PQRS/assembleia) sem regra de consentimento/representação | X-11/RES · 5,6 | E-C07 |
| G-C16 | Dado de residente como inventário (ADS, benchmark, treino de IA) recusado em tese, sem trava técnica de opt-in/k-mínimo/uso | RES/PLT/X-02 · 9 | E-C07 |

**Canal (a mensagem não chega, ou chega pelo canal errado)**

| # | Lacuna | Partes/fluxos | Fecha em |
|---|---|---|---|
| G-C17 | Baileys sem desenho operacional completo: pareamento, rotação de número, banimento (detecção, troca, comunicação às partes), ritmo anti-spam, prova de entrega/leitura, identidade fraca (número ≠ pessoa) | ADM/RES/OPE · 3,5,6 | E-C08 |
| G-C18 | Quem não tem WhatsApp/smartphone/email (X-11, parte de OPE/RES) fora de convocação, cobrança e contestação — canal papel/telefone/portería não desenhado como canal de registro | X-11 · 3,4,6,8 | E-C04 |
| G-C19 | Notificação disciplinar/jurídica por Baileys: autonomia proíbe conteúdo, mas o desenho de "aviso sem conteúdo + canal formal" não está especificado ponta a ponta | OPE/RES · 6,8 | E-C08 |
| G-C20 | Idioma e letramento: copy só es-CO pressupõe espanhol e leitura fluente; estrangeiro e baixo letramento sem alternativa (áudio, linguagem simples) | RES/X-01/X-11 · todos | E-C04 |

**Contestação (decisão adversa sem caminho de defesa)**

| # | Lacuna | Partes/fluxos | Fecha em |
|---|---|---|---|
| G-C21 | Contestação universal ausente: cobrança, sanção, ponto, glosa, reputação, verificação profissional, suspensão SaaS, bloqueio de acesso, score de mora, decisão de IA, comissão/preço — cada frente desenhou a sua, sem agregado comum (prazo, congelamento, julgador ≠ autor, silêncio, reversão) | todas · 2,3,6,8,9,10 | E-C09 |
| G-C22 | Visitante/domiciliário barrado ou registrado errado sem contestação; vizinho externo sem resposta com prazo | X-01/X-05 · 5,6 | E-C04 |
| G-C23 | Profissional reprovado/suspenso na verificação e fornecedor glosado: contraditório citado, procedimento e prazo não unificados | PC/PR · 7,9 | E-C09 |
| G-C24 | Fatura SaaS/attach contestada pela administradora sem extrato de uso nem fluxo de disputa (custo de integração é repassado, logo contestável) | ADM/PLT · 10 | E-C09 |
| G-C25 | DSAR negado/parcial sem recurso nem explicação estruturada; export de saída negado sem instância | RES/X-01/CON · 10 | E-C07 |

**Plataforma, integração e organização (a parte que sustenta as outras)**

| # | Lacuna | Partes/fluxos | Fecha em |
|---|---|---|---|
| G-C26 | Subprocessador sem inventário vivo (X-08): quem processa o quê, onde, retenção, troca de provedor com aviso prévio ao cliente | PLT/CON/RES · 10 | E-C07 |
| G-C27 | Ciclo de vida do dispositivo IoT incompleto: compra, instalação, firmware, calibração, spare, descarte, transferência no traspaso, relógio/energia offline | CON/OPE/PC · 5,7 | E-C10 |
| G-C28 | Falha de integração sem reconciliação desenhada: webhook perdido/duplicado, settlement divergente, documento DIAN rejeitado, leitura QR offline duplicada — quem detecta, quem corrige, quem paga o erro | CON/ADM/RES · 2,5,7 | E-C06 |
| G-C29 | IA sem opt-out por tenant/titular, sem explicação da decisão ao afetado, sem eval público interno por caso | ADM/CON/RES/OPE · 6,8 | E-C11 |
| G-C30 | Comercial incompleto: freemium sem anti-abuso, preço placeholder, demo pública sem reset/sandbox, capacitação/certificação sem desenho, churn/winback sem fluxo, fatura DIAN da plataforma sem tela | ADM/CON/PLT/X-12 · 1,10 | E-C12 |
| G-C31 | Organização: `spec-b*` são stubs de 17 linhas; brain local não compartilhado; docs-check warning não bloqueia; ADR fantasma; quickstart/personas bloqueados; onboarding de agente/time novo sem trilha única | time/PLT · todos | E-C12 |
| G-C32 | Suporte sem SLA desenhado por parte (RES × ADM × CON), sem status page ligada a incidente, sem changelog p/ cliente, sem versionamento/deprecação de API p/ parceiro | RES/ADM/X-10 · 10 | E-C12 |
| G-C33 | Backup só de banco: objetos, sessão Baileys, configuração de edge e chaves fora do drill; RPO/RTO sem prova | PLT/CON · 10 | E-C10 |
| G-C34 | Carga/escala sem prova: assembleia de 1.000 unidades, broadcast M74, pico de portería — sem teste de carga nem limite declarado por plano | CON/ADM/PLT · 4,5 | E-C10 |

### 3.2 O que já passa na checagem (não regredir)

- Isolamento por copropiedad (RLS+GUC desde `0001`, FORCE, fail-closed) e testes
  cross-tenant g1–g6: a célula "conta" do tenant é a mais forte do sistema.
- Proposta selada M43 (vendor não vê proposta alheia), convite com token hasheado,
  support session com TTL/motivo/append-only, MFA de plataforma.
- Regras de fronteira já decididas e corretas: classe R nunca é membership;
  administradora é vínculo, não dona; impersonation proibida; residente é insumo
  amostral, nunca avaliador disciplinar; consejo só agregado k≥5 em pontos;
  0 sanção/voto/débito automáticos; dado de residente nunca vendido.
- Pontuação/faltas/contestação (M52) e autonomia (139 ações) são o desenho mais
  completo de contestação que existe — E-C09 generaliza esse padrão, não o substitui.

---

## 4. Specs executáveis que completam as lacunas (E-C01…E-C12)

Regras que valem para todos: tabela de tenant com `coproperty_id NOT NULL`, PK
UUIDv7, FK composta, `ENABLE+FORCE RLS`, policy regra C `TO gestiaph_app` via
helper, grants mínimos; contrato Zod em `packages/contracts` parseado em runtime;
copy es-CO, código EN; seed demo no mesmo PR; audit M34 onde move dinheiro/direito;
migration só no turno da fila viva; teste em banco **e** rota (só rota = vermelho).

### E-C01 — Vínculos representáveis e fronteiras no banco (G-C01, G-C02, G-C03, G-C13, G-C14)
**Dono C:** Segurança + Banco de Dados · **Onda:** 0 (B0.5/F2–F5) · **Est.:** 6 sem-equipe
- **Tabelas:** evoluir `memberships` (ciclo de vida, `management_company_id` nullable,
  check com `supervisor_seguridad` e novo cargo `vigilancia` como sub-papel M52, fora
  `platform_operator`/`director`); novas `management_membership`,
  `management_membership_coproperty`, `professional_profile`,
  `professional_engagement` (classe C/R, capabilities, prazo), `vendor_member`,
  `delegation` (tipos `assembly_proxy|household|professional_mandate|unit_access`),
  `staff_device_credential` (PIN hash + dispositivo vinculado + lockout).
- **Contratos:** `contracts/roles.ts` (34 papéis, fonte única), `contracts/links.ts`,
  `contracts/delegations.ts`; paridade papéis código×check SQL×matriz em CI.
- **Rotas:** `POST /v1/links/invitations` (teto do convidante, token nunca na resposta),
  `POST /v1/links/:id/revoke|suspend`, `GET /v1/me/contexts`, `POST /v1/me/context/switch`
  (auditado), `POST /v1/staff/pin-login` (rate-limit+lockout), conflito C×R:
  `GET /v1/engagements/conflicts` — mesmo caso/processo bloqueia, mesmo condomínio sinaliza.
- **Telas:** seletor de contexto no topbar (7 contextos), gestão de vínculos por
  contexto, PIN de campo portería/staff, banner de conflito C×R.
- **Testes:** T-01…T-24 aplicáveis + vigilante persiste e pontua; revisor não é
  pontuado por auditado (policy); consejo sem ponto nominal de terceirizado (k≥5);
  login compartilhado impossível (PIN é por pessoa+dispositivo).
- **Aceite:** traspaso não derruba RES/GOV; autogestão opera ponta a ponta; classe R
  sem nenhum `memberships` e sem GUC de tenant (T-03).

### E-C02 — Sucessão e ciclo de vida da identidade (G-C04)
**Dono C:** Segurança + FDE · **Onda:** 1 · **Est.:** 3 sem-equipe
- **Tabelas:** `identity_lifecycle_event` (tipo: `unit_sale|death|divorce|majority|
  phone_change|access_loss|employment_end|license_loss`, estado, evidência M16,
  aprovador), `unit_ownership_transfer` (de/para, paz y salvo anexo, coeficiente
  congelado), revogação em cascata registrada em `audit_log`.
- **Contratos/rotas:** `contracts/identity-lifecycle.ts`;
  `POST /v1/units/:id/transfer`, `POST /v1/me/recovery` (prova por canal alternativo,
  nunca só WhatsApp), `POST /v1/engagements/:id/license-check` (vencida suspende).
- **Telas:** transferência de unidade (admin+presidente aprovam), recuperação de
  acesso assistida na portería com registro, fila de licenças vencendo (PC/PR).
- **Testes:** vendedor perde acesso na data do ato e mantém histórico próprio;
  herdeiro só entra com evidência aprovada; demitido/`vendor_member` desligado perde
  acesso na requisição seguinte; troca de telefone exige re-verificação de canal.
- **Aceite:** nenhum acesso órfão em auditoria de vínculos; toda sucessão com dupla
  identidade no audit.

### E-C03 — Construtora, comércio local e parceiro de canal como partes (G-C05, G-C06)
**Dono C:** System Designer + FDE · **Onda:** 2 · **Est.:** 4 sem-equipe
- **Tabelas:** `developer_engagement` (provisória: início/fim, unidades próprias,
  garantia por sistema com prazo), `handover_act` (áreas/ativos/documentos entregues,
  assinado CON+GOV+construtora), `local_business_profile` (comércio/anunciante,
  opt-in, categoria), `channel_partner` (white-label/revenda, margem declarada %,
  escopo), reusa `extra_revenue_*`/fundos p/ ADS/permuta.
- **Contratos/rotas:** `contracts/developer.ts`, `contracts/local-business.ts`,
  `contracts/channel.ts`; `GET /v1/developer/units|warranties`,
  `POST /v1/handover/acts/:id/sign`, `GET /v1/local-business/metrics` (agregado, sem
  dado de residente), `GET /v1/channel/statement`.
- **Telas:** contexto construtora (unidades próprias, garantias, entrega), vitrine do
  comércio local com métrica honesta, extrato do parceiro de canal.
- **Testes:** construtora paga cuota de unidade não vendida como copropietario e não
  vota além do coeficiente; garantia vencida não reabre sem ato; comércio não recebe
  lista de residentes em nenhuma rota; margem do canal visível ao CON.
- **Aceite:** provisória→entrega→governo eleito sem troca de sistema nem de tenant.

### E-C04 — Superfície do não-usuário e canal equivalente (G-C07, G-C10, G-C18, G-C20, G-C22)
**Dono C:** FDE + Design Patterns · **Onda:** 1 · **Est.:** 4 sem-equipe
- **Tabelas:** `public_intake` (tipo: `visitor_contest|neighbor_claim|dsar|paz_y_salvo`,
  token de acompanhamento hasheado, prazo de resposta, estado), `assisted_channel_log`
  (papel/telefone/portería como canal de registro com foto do documento e operador).
- **Contratos/rotas:** `contracts/public-intake.ts`; rotas públicas com rate-limit/WAF:
  `POST /v1/public/intakes`, `GET /v1/public/intakes/:token` (só estado, sem dado de
  terceiro), `GET /v1/public/paz-y-salvo/:code` (QR verificável, hash+vigência).
- **Telas:** página pública es-CO linguagem simples + áudio (TTS) dos textos críticos,
  WCAG 2.2 AA nos fluxos RES/OPE/público, fluxo assistido na portería (operador
  registra em nome, com dupla identidade), recibo impresso com código de acompanhamento.
- **Testes:** visitante contesta registro e recebe resposta no prazo; vizinho externo
  não vê dado interno em nenhuma resposta; convocação/cobrança/contestação têm caminho
  papel/telefone com mesmo prazo legal; leitor de tela completa pagar/autorizar/contestar.
- **Aceite:** nenhuma parte precisa de smartphone/WhatsApp/email para exercer direito
  com prazo; canal assistido tem o mesmo valor de registro que o digital.

### E-C05 — Plataforma e administradora operáveis (G-C08)
**Dono C:** Arquiteto + Design Patterns · **Onda:** 1 (B1.2/B1.10) · **Est.:** 5 sem-equipe
- **Tabelas:** nenhuma nova de domínio (consome M59–M63); `dashboard_widget_registry`
  em código + projectors M75 mínimos (cartera, PQRS SLA, vencimentos).
- **Contratos/rotas:** `contracts/dashboards.ts`; `GET /v1/dashboards/{shell}/summary`
  e `/widgets/:id` p/ `plataforma|administradora|admin|contador|consejo|residente|
  porteria|proveedor|profesional`, envelope `{value,as_of,state,source,drilldown_href}`.
- **Telas:** 10–12 da plataforma sobre API pronta; L1 semáforo+exceções+drill-down
  auditado; landing por papel p/ os 34 papéis (ninguém cai em `noDashboard`).
- **Testes:** KPI igual entre shells (mesmo projector); L1 sem lista nominal;
  widget sem módulo = `null` honesto, nunca zero inventado; cache isolado por contexto.
- **Aceite:** operar o SaaS e uma carteira de 3–10 conjuntos sem SQL/curl/Excel.

### E-C06 — Integração com dono, estado e reconciliação (G-C09, G-C11, G-C12, G-C28)
**Dono C:** Integrações/API + Segurança · **Onda:** 0–2 · **Est.:** 5 sem-equipe
- **Tabelas:** `provider_config` (dono: copropiedad/administradora/plataforma,
  credencial cifrada por referência, estado, rotação), `webhook_inbox`
  (append-only, checksum, dedupe), `integration_reconciliation` (divergência,
  causa, correção, quem paga o erro), `credential_handover` (traspaso: o que
  transfere, o que revoga, ato assinado).
- **Contratos/rotas:** `contracts/integrations.ts`;
  `GET /v1/integrations/health` por contexto, `POST /v1/integrations/:id/rotate`,
  `GET /v1/admin/reconciliations`, export por autoridade/seguradora/banco em
  `GET /v1/exports/:audience` (formato por destinatário, auditado).
- **Telas:** saúde de integração no shell de quem sofre (ADM/CON/OPE), fila de
  divergências com correção assistida, ato de entrega de credenciais no traspaso.
- **Testes:** replay de webhook não duplica dinheiro/mensagem; settlement divergente
  gera divergência, não ajuste silencioso; ex-administradora perde número/conta/chave
  no ato; documento DIAN rejeitado volta com motivo legível es-CO.
- **Aceite:** toda integração tem dono nomeado, estado visível e caminho de correção;
  nenhum erro de integração é pago em silêncio pelo residente.

### E-C07 — Privacidade operável e subprocessadores (G-C15, G-C16, G-C25, G-C26)
**Dono C:** Segurança + FDE · **Onda:** 1–2 (M77/B2.6) · **Est.:** 4 sem-equipe
- **Tabelas:** `data_catalog` (PII/sensível, dono, base legal, retenção),
  `consent_record` (granular, versão, prova, revogação com cascata),
  `dsar_request` (inclusive não-usuário, SLA, decisão motivada, recurso),
  `subprocessor_registry` (quem, finalidade, país, retenção, aviso de troca),
  `minor_guardian_link` (representação e consentimento de menor).
- **Contratos/rotas:** `contracts/privacy.ts`; `POST /v1/privacy/dsar`,
  `GET /v1/privacy/subprocessors` (público), `PUT /v1/me/consents`,
  `POST /v1/privacy/dsar/:id/appeal`.
- **Telas:** habeas data no `/cuenta`, página pública de subprocessadores, fila DSAR
  do cumplimiento, regra de menor na portería/PQRS (foto mínima, responsável).
- **Testes:** revogar consentimento bloqueia envio comercial e catálogo na hora;
  benchmark sem opt-in+k≥10 não publica; DSAR negado explica e admite recurso;
  troca de subprocessador avisa cliente antes de valer.
- **Aceite:** Ley 1581 demonstrável em staging ponta a ponta, com trilha.

### E-C08 — Baileys operacional (D6) e canal formal (G-C17, G-C19)
**Dono C:** Integrações + FDE + Segurança · **Onda:** 1 (B1.1) · **Est.:** 4 sem-equipe
- **Tabelas:** `whatsapp_session` (dono ADM/CON, número, estado
  `paired|degraded|banned|rotating`, último heartbeat), `channel_identity` com
  opt-in por finalidade, `delivery` com prova e fallback, fila com ritmo
  conservador por número (teto/hora configurável, jitter, janela Ley 2300).
- **Contratos/rotas:** `contracts/notificaciones.ts`;
  `POST /v1/admin/whatsapp/pair|rotate`, `GET /v1/admin/whatsapp/health`,
  aviso sem conteúdo p/ ato formal: template `aviso_formal` sem dado sensível +
  canal formal (in-app/email/papel) como registro.
- **Telas:** saúde da sessão no L1/L2, pareamento guiado, comunicação de banimento/
  rotação às partes afetadas, opt-in/opt-out do titular.
- **Testes:** ban simulado → fallback push/email sem perder notificação crítica;
  ritmo nunca excede teto; número pessoal não pareia; notificação disciplinar/
  jurídica nunca carrega conteúdo por Baileys; identidade sensível exige código.
- **Aceite:** sessão monitorada com alerta antes do silêncio; trocar de provedor
  (inclusive oficial, se um dia) é adaptador novo, não redesenho do M74.

### E-C09 — Contestação universal (G-C21, G-C23, G-C24)
**Dono C:** System Designer + Segurança · **Onda:** 1–2 · **Est.:** 4 sem-equipe
- **Tabelas:** agregado único `contestation` (domínio, fato, nível de profundidade
  P1–P4 reusando contestação M52, congelamento do efeito, prazo, julgador ≠ autor,
  decisão motivada, reversão append-only), `contestation_evidence` com reserva de
  identidade de testemunha; domínios: cobrança, sanção, ponto, glosa, reputação,
  verificação, suspensão SaaS, bloqueio de acesso, score, IA, fatura/attach.
- **Contratos/rotas:** `contracts/contestations.ts`;
  `POST /v1/contestations`, `POST /v1/contestations/:id/decide|appeal`,
  `GET /v1/me/contestations`, extrato de uso p/ disputa de fatura
  `GET /v1/billing/usage-statement`.
- **Telas:** "contestar" em toda decisão adversa (mesmo componente nos 7 contextos +
  público E-C04), fila do julgador, extrato que explica 100% do valor contestado.
- **Testes:** efeito congelado ao contestar no prazo; silêncio da gestão decide a
  favor onde a regra manda, mas **sanção/dinheiro nunca nascem do silêncio**;
  julgador = autor é recusado no banco; reversão avisa o afetado e não apaga história.
- **Aceite:** nenhuma decisão adversa do sistema sem botão, prazo e julgador —
  invariante varrida por teste de catálogo de decisões.

### E-C10 — Edge, DR e escala provados (G-C27, G-C33, G-C34)
**Dono C:** Arquiteto + Banco de Dados + FDE · **Onda:** 1–2 · **Est.:** 4 sem-equipe
- **Tabelas:** `device_lifecycle` (compra, instalação, firmware, calibração, spare,
  descarte, dono no traspaso), `dr_drill` (escopo: banco+objetos+sessão Baileys+
  config edge+chaves; RPO/RTO medidos), limites por plano em `plan_limit`.
- **Contratos/rotas:** `contracts/devices.ts`; `GET /v1/admin/devices/health`,
  `POST /v1/ops/dr-drills` (registro), fila offline do edge com reconciliação
  idempotente e relógio monotônico (leitura duplicada não pontua nem cobra 2×).
- **Telas:** saúde do parque DB-0/DB-B, resultado do drill p/ GOV/ADM, limite do
  plano visível antes de estourar (assembleia/broadcast).
- **Testes:** restore drill trimestral restaurando os 5 escopos e logando por
  persona; carga: assembleia 1.000 unidades, broadcast 5.000 entregas, pico
  portería — p95 publicado; dispositivo transferido no traspaso sem credencial antiga.
- **Aceite:** RPO/RTO e limite de escala são números medidos, não promessa de venda.

### E-C11 — IA com opt-out, explicação e eval (G-C29)
**Dono C:** Integrações + Arquiteto · **Onda:** 1 (B1.11) · **Est.:** 3 sem-equipe
- **Tabelas:** `ai_case_registry` (caso, eval es-CO, critério numérico, kill-switch),
  `ai_decision_log` (entrada resumida sem PII, fonte citada, confiança, humano que
  aprovou), opt-out por tenant e por titular em `consent_record` (E-C07).
- **Contratos/rotas:** `contracts/ai.ts`; `GET /v1/ai/cases/:id/eval` (interno PLT +
  resumo p/ ADM), `POST /v1/ai/decisions/:id/explain|contest` (liga E-C09).
- **Telas:** rascunho editável com fonte/confiança, "por que recebi isto" p/ afetado,
  painel de eval/custo por tenant.
- **Testes:** sem citação, sem resposta (RAG); prompt injection em PQRS/WhatsApp/anexo
  não vira instrução; opt-out desliga o caso no tenant; confiança baixa cai p/ formulário.
- **Aceite:** nenhum caso de IA em produção sem eval aprovado, teto de custo e
  contestação — autonomia só nas faixas A/B/C/C⊘ já desenhadas.

### E-C12 — Comercial e organização fechando o ciclo (G-C30, G-C31, G-C32)
**Dono C:** FDE + Design Patterns + Arquiteto · **Onda:** 1 (B1.12) · **Est.:** 5 sem-equipe
- **Tabelas:** `plan`/`price_book` como dado (faixa por unidad activa, mínimo, attach
  com teto), `trial` com anti-abuso (NIT/documento/dispositivo), `support_sla`
  por parte/plano, `api_version` com deprecação anunciada.
- **Contratos/rotas:** `contracts/billing.ts`; `GET /v1/public/pricing`,
  `POST /v1/public/trials`, `GET /v1/public/status`, changelog p/ cliente;
  demo pública sandbox com reset agendado e dado sintético.
- **Telas:** preço público + calculadora + comparativo honesto + `llms.txt`,
  capacitação/certificação de administradora (trilha es-CO), status page ligada ao
  M63, ajuda contextual por contexto.
- **Organização:** `spec-b*` deixam de ser stub (conteúdo ou link com dono/status
  conferido por `docs-check` como **erro**, não warning); brain/OpenKnowledge com
  fonte compartilhada versionada (local é cache, não verdade); Graphify em clone
  limpo no CI; ADR fantasma corrigido; trilha única de onboarding de agente/time.
- **Testes:** preço da página = preço faturado (mesma fonte); trial abusivo bloqueado
  sem bloquear legítimo; suspensão SaaS = somente-leitura com export disponível;
  `docs-check` vermelho com spec stale/âncora quebrada.
- **Aceite:** preço publicado, trial→piloto medido, migração real <14d, saída com
  export provada — e agente novo produtivo só com o repo, sem conhecimento tribal.

**Total E-C01…E-C12:** ~46 sem-equipe · 41 tabelas novas/estendidas · ~74 contratos ·
~96 rotas · 38 telas/superfícies · 112 testes nomeados. Ondas: 0 → E-C01/E-C06(parte);
1 → E-C02/E-C04/E-C05/E-C07/E-C08/E-C11/E-C12; 2 → E-C03/E-C09/E-C10. Nada aqui cria
módulo novo: tudo estende M2/M34/M52/M59–M63/M73/M74/M75/M77 ou é superfície pública.

---

## 5. Recusadas com motivo (14 — não reabrir sem fato novo)

| # | Recusada | Motivo | Reabre se |
|---|---|---|---|
| R-01 | WhatsApp oficial/BSP como canal | Decisão D6 do Julio: Baileys, risco assumido e mitigado (E-C08) | banimento recorrente medido ou exigência de cliente enterprise |
| R-02 | Impersonation ("entrar como residente") | destrói trilha de quem pagou/votou/assinou | nunca; act-as leitura + break-glass cobrem |
| R-03 | Venda/uso publicitário de dado de residente; ranking pago disfarçado | Ley 1581 + confiança é o produto | nunca |
| R-04 | Lista/ranking público de devedores; score de mora no piloto; reporte a centrais de risco | constrangimento, discriminação, devido processo | pós-piloto com asesor, explicação e contestação (E-C09) |
| R-05 | Reconhecimento facial de residente no piloto | dado sensível, viés, custo jurídico > valor; QR/PIN primeiro | desenho jurídico próprio + alternativa equivalente |
| R-06 | Folha/PILA própria; executar vigilância/aseo | regulado sem diferencial (D10/D11); orquestrar, parceiro executa | mudança de tese do Julio |
| R-07 | Scraping de home banking; pedir credencial bancária | segurança e responsabilidade inaceitáveis | API bancária oficial p/ PH |
| R-08 | Bitcoin/cripto como trilho de recaudo | sem demanda, risco sem retorno (paridade) | demanda medida de cliente |
| R-09 | Warehouse/lakehouse e CDC agora; soft-delete universal | PII replicada sem RLS; dado "apagado" que fica é passivo | >500 conjuntos ou query analítica >5s p95 |
| R-10 | App nativo já; motor de dashboard M14 completo já | PWA primeiro (D5); customizar exige o que customizar | citofonía/push iOS provados gargalo; ≥3 administradoras pedindo layout |
| R-11 | Conta/login permanente p/ visitante, autoridade e banco | parte externa precisa de superfície e export, não de membership (E-C04/E-C06) | autoridade oferecer API/portal real de integração |
| R-12 | Agente autônomo que paga, sanciona, vota ou termina contrato | ato jurídico/financeiro exige humano nomeado (faixas C/C⊘) | nunca nas faixas C/C⊘ |
| R-13 | Comparativo SEO desonesto / preço "desde" enganoso | transparência é o diferencial contra mercado opaco | nunca |
| R-14 | Sync viva Siigo/Helisa antes do export provado; trilho Bre-B próprio agora | layout sem amostra vira retrabalho; oferta B2B imatura (D9/D18) | export aceito pelo contador; pasarela por NIT confirmada |

---

## 6. Fechamento da Frente C

```text
Matriz seção 1          86 linhas (fundação 12 · M74 8 · integrações 25 · IA 6 ·
                        IoT 5 · obs/DR 6 · privacidade 7 · organização 9 · comercial 8)
Partes checadas         68 (56 tipos + 12 externos) × 5 dimensões = 340 células × 10 fluxos
Lacunas                 34 (G-C01…G-C34) · 0 só nomeadas · 34/34 completadas em spec
Épicos de fechamento    12 (E-C01…E-C12) · ~46 sem-equipe · ondas 0–2
Recusadas               14 com motivo e gatilho de reabertura
Módulos novos           0 (estende M2/M34/M52/M59–M63/M73/M74/M75/M77)
Decisões só do Julio    0 novas travando onda 0–1 (D6/D19 já decididas e aplicadas)
Gates de asesor         Ley 2300×Baileys, nível de assinatura por ato, menor de idade,
                        SARLAFT/RNBD, responsabilidade por falha de sensor/IoT
```

**Tese da frente:** o GestiaPH não sofre de falta de desenho de módulo — sofre de
partes sem vínculo representável, canal sem dono operacional, decisão adversa sem
contestação comum e externo tratado como se não existisse. Fechar E-C01 (vínculos),
E-C08 (Baileys operável), E-C09 (contestação universal) e E-C04 (não-usuário e canal
equivalente) é o que transforma 77 módulos desenhados em ecossistema onde **todas**
as 68 partes têm conta ou superfície, direito nomeado, canal que alcança e caminho
de defesa — que é o princípio do Julio aplicado à plataforma inteira.

*Frente C — desenho/documentação pronto para desenvolvimento; nenhum código
executado, nenhum PR aberto, backlog e mestre intocados. Normas citadas
(Ley 675/2001, Ley 1581/2012, Ley 2300/2023, CST) são referência de desenho,
não assessoria jurídica.*

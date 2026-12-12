---
title: Plano de desenvolvimento full-stack dos módulos M1–M53
status: draft
locale: pt-BR
last_updated: 2026-12-10
owner: CEO
---

# Plano de desenvolvimento full-stack dos módulos (M1–M53, sem M41)

Rascunho para o CEO. Não é decisão nem parecer jurídico. Não muda estado de gate.

Fontes lidas:

- [docs/specs/README.md](../../../specs/README.md): status de evidência e gates de cada módulo.
- [catalogo-modulos.md](catalogo-modulos.md): IDs, épicas e grafo de dependências.
- [gates/decisoes-autonomas.md](gates/decisoes-autonomas.md): estado canônico dos gates (fonte).
- [gates/README.md](gates/README.md) e `gates/cluster-*.md`: estado dos gates fora da tabela canônica.
- [critico-consolidado.md](critico-consolidado.md): só para gates que não estão em `decisoes-autonomas.md`.
- Cabeçalhos de `docs/specs/modulos/M*.md`.

## 1. Escopo e regra de classificação

Os 52 módulos estão em `parcial`, `fixture` ou `spec-only`. Nenhum está `real` (`docs/specs/README.md:12`). Por isso todos entram no plano.

Regra usada para cada módulo:

- **Núcleo**: API, persistência com RLS por `coproperty_id`, tela es-CO e testes, sem efeito legal, sem dinheiro real, sem hardware e sem canal externo.
- **Onda A**: o núcleo só depende de gates técnicos (G-TENANT, G-PLATFORM-ADMIN, G-OBS-DASHBOARD) ou de gates já com documento aceito. Os gates jurídicos, de negócio e de infra bloqueiam só funções separáveis, que ficam desligadas.
- **Onda B**: o núcleo depende de uma decisão do dono (ADR, provedor, modelo, ID, orçamento). Dá para construir a parte técnica com um padrão configurável, marcando o ponto que espera a decisão.
- **Onda C**: o núcleo é o próprio efeito jurídico, ou exige hardware, conta externa ou ambiente. Só documentar e manter o bloqueio.

Regras que valem para todas as ondas:

- Regra legal, prazo, percentual ou horário sem fonte entra como dado em `jurisdiction_rule`, marcado `[PENDENTE-ASESOR]`, sem valor padrão que pareça legal.
- O que o gate proíbe fica atrás de feature flag desligada por padrão e fora da copy (es-CO) da tela.
- `D-n` de cada spec que fique sem resposta vira padrão configurável documentado na própria spec, não constante de código.
- G-STAGING (`abierto`, INFRA) não bloqueia código. Bloqueia deploy fora do ambiente local. Nenhum módulo chega a GA sem ele.
- Nova biblioteca segue [agent-stack-policy.md](../../../sop/agent-stack-policy.md): linha no `stack-catalog.md` antes do uso.

## 2. Estado e tipo de cada gate citado

Estado canônico de [decisoes-autonomas.md](gates/decisoes-autonomas.md) quando existe. Caso contrário, a fonte está indicada. "Sem estado" = gate citado em spec sem linha de estado (registro LF-11 em `registro-conflitos/LotFontes.md:18`).

| Gate | Estado | Fonte do estado | Tipo | O que falta (resumo da fonte) |
| --- | --- | --- | --- | --- |
| G-TENANT | cumplido en ramas, pendiente de merge (PRs #101, #104–#107) | decisoes-autonomas (CEO 2026-12-10) | TÉCNICO | Teste cross-tenant MQTT, teste A→B em M1/M2/`event_store`, padrão único de transação |
| G-STAGING | abierto | decisoes-autonomas | INFRA | Ambiente espelho; hospedagem é decisão CEO + Ops |
| G-PLATFORM-ADMIN | abierto | decisoes-autonomas | TÉCNICO (política de acesso L0: NEGÓCIO) | G-TENANT nas tabelas de plataforma |
| G-OBS-DASHBOARD | abierto | cluster-plataforma.md:21 | TÉCNICO + JURÍDICO (retenção 24 meses) | ADR OTel a criar; retenção e mascaramento com Legal |
| G-DOC-E0 | cumplido | critico-consolidado.md:36 | resolvido | — |
| G-COUNCIL-SHELL | doc cumplido | critico-consolidado.md:43 | resolvido (doc) | GA UI |
| G-VENDOR-PORTAL | doc cumplido | critico-consolidado.md:44 | resolvido (doc) | GA extranet E4 |
| G-OBLIGATIONS-CAL | doc cumplido; GA abierto | cluster-produto-escopo.md:115 | JURÍDICO (só GA) | Revisão de copy/disclaimer pelo asesor; jobs E5 |
| G-ACCOUNTABILITY | doc cumplido (sem GO de GA) | decisoes-autonomas | JURÍDICO (só GA) | Dictamen |
| G-SCOPE | abierto | decisoes-autonomas | NEGÓCIO | Fechamento formal de escopo por capas |
| G-COMMS-PLATFORM | propuesto | decisoes-autonomas | NEGÓCIO | ADR-020 com 9 itens não decididos |
| G-COMMS-EMAIL-SMS | abierto | decisoes-autonomas | NEGÓCIO + INFRA | Orçamento e provedor; nada no stack-catalog |
| G-PAY | en progreso | decisoes-autonomas | INFRA + NEGÓCIO | Mapeio a PaymentIntent/ledger, `WOMPI_ENV` obrigatório, contrato/KYC piloto |
| G-FISC | en progreso | decisoes-autonomas | NEGÓCIO + INFRA | Nomes PT-A/PT-B; sem sandbox DIAN |
| G-FIN-RECON | en progreso | decisoes-autonomas | TÉCNICO + INFRA | Conciliação operativa; depende de G-PAY e G-BANK-MCP |
| G-BANK-MCP | abierto | decisoes-autonomas | INFRA | Sem sandbox bancário |
| G-MIGRATION-ADMIN | en progreso | decisoes-autonomas | JURÍDICO | Sem tabela de consentimento nem parecer externo |
| G-HW-OEM | abierto | decisoes-autonomas | INFRA | Lab H1; datas a reemitir |
| G-MOBILE-STORE | abierto | decisoes-autonomas | INFRA | Sem dono; contas de loja |
| G-GOOGLE-WORKSPACE | abierto | decisoes-autonomas | INFRA | Sem DWD nem dono |
| G-IA | abierto | decisoes-autonomas | NEGÓCIO | ADR de provedor; ADR-008 `proposed` |
| G-AGENT-OS | abierto | decisoes-autonomas | TÉCNICO + NEGÓCIO | Pré-requisito de GA de M40 e M42 |
| G-AGENT-OPS | abierto | decisoes-autonomas | JURÍDICO | Parecer Ley 2300 externo |
| G-DESKTOP-CLIENT | abierto | decisoes-autonomas | NEGÓCIO | Tauri vs Electron (ADR-014) |
| G-DESKTOP-NIGHTLY-SYNC | abierto | decisoes-autonomas | NEGÓCIO | ADR-014 vs ADR-021 |
| G-OPS | en progreso | decisoes-autonomas | NEGÓCIO (operação) | Runbooks, roster, drill com datas vencidas sem evidência |
| G-OPS-04 | sub-item de G-OPS | registro-conflitos/LotM1a9.md:27 | NEGÓCIO (operação) | Reporte de pacote > 72 h |
| G-OPS-02 | sem estado | specs/modulos/M12-iot-mqtt.md:45 | não verificado | Citado sem registro |
| G-SAC-TIER | en progreso | decisoes-autonomas | NEGÓCIO (operação) | Acta de roster L0; mecanismo de acesso L0 |
| G-COMPLIANCE-AUDIT | en progreso | decisoes-autonomas | NEGÓCIO + TÉCNICO | CEO: único mecanismo L0 e auditor canônico |
| G-LEGAL-ASM | abierto | decisoes-autonomas | JURÍDICO | Sem envio ao asesor |
| G-LEGAL-PQRS | abierto | decisoes-autonomas | JURÍDICO | Sem envio ao asesor |
| G-LEGAL-COBRANZA | abierto | decisoes-autonomas | JURÍDICO | Sem envio ao asesor |
| G-DPA-BIO-STAFF | abierto | decisoes-autonomas | JURÍDICO | Sem envio ao asesor |
| G-LEGAL-MKT | en progreso | decisoes-autonomas | JURÍDICO | Copy interino com `valid_until` 2026-03-31 vencido |
| G-LEGAL-MSA | abierto | cluster-juridico-privacidade.md:23 | JURÍDICO | MSA + anexo 1581 revisados |
| G-LEGAL-OPS | abierto | cluster-juridico-privacidade.md:26 | JURÍDICO | Tipos de expediente e convivência |
| G-LEGAL-ESIGN | abierto | cluster-juridico-privacidade.md:28 | JURÍDICO | Níveis de firma, Ley 527 |
| G-LEGAL-WHATSAPP | abierto | cluster-juridico-privacidade.md:29 | JURÍDICO | ToS Meta e opt-in; dono mantém Baileys (nota 2026-12-09, L311) |
| G-LEGAL-COMMS-HORARIO | abierto | cluster-juridico-privacidade.md:30 | JURÍDICO | Franjas Ley 2300 e exceção `crisis` |
| G-COMMS-RETENCION | abierto | cluster-juridico-privacidade.md:31 | JURÍDICO | Prazo de retenção |
| G-DPA-BIO | abierto | cluster-juridico-privacidade.md:32 | JURÍDICO | Avisos e base legal; biometria off |
| G-DPA-REC | abierto | critico-consolidado.md:78 | JURÍDICO | Critério de tratamento; dono CEO |
| G-DPA-GEO | abierto | cluster-produto-escopo.md:15 | JURÍDICO | Nenhum código de geofence até política assinada |
| G-DPA-GEO-RES | propuesto (só na spec) | specs/modulos/M52-equipo-operativo.md:68 | JURÍDICO | Consentimento de localização do residente |
| G-RH-TIME-ENGINE | abierto | decisoes-autonomas | JURÍDICO | Motor de tempo só após T1 com asesor |
| G-RH-LABORAL / G-RH-EVAL / G-RH-PAYROLL-EXPORT | abierto | cluster-rh-talento.md:12-14 | JURÍDICO | Critérios GO pendentes CEO + asesor laboral |
| G-MARKETPLACE | abierto | cluster-comercial-marketplace-ads-media.md:18 | JURÍDICO + NEGÓCIO | Sem dictamen previsto (change order) |
| G-ADS | abierto | cluster-comercial-marketplace-ads-media.md:19 | JURÍDICO + NEGÓCIO | Sem dictamen previsto (change order) |
| G-MEDIA | abierto | cluster-comercial-marketplace-ads-media.md:20 | NEGÓCIO | Dono e critério divergentes |
| G-COMMS-LIMITES, G-NATS-BUN, G-WA-TEMPLATE, G-PANICO-HUMANO | sem estado | LotFontes.md:18 (LF-11) | não verificado | Citados em specs sem linha de estado |

## 3. Tabela por módulo

Legenda de tipo: J = JURÍDICO, N = NEGÓCIO, T = TÉCNICO, I = INFRA. O tipo listado primeiro é o que bloqueia o núcleo. Gates = seção 2 de cada spec, conforme `docs/specs/README.md:32-83`.

| Módulo | Status atual | Gates bloqueantes | Tipo de bloqueio | Construível agora (e o que fica de fora) | Dependências | Onda |
| --- | --- | --- | --- | --- | --- | --- |
| M1 Directorio | spec-only no README; `parcial` no cabeçalho da spec (schema, RLS, rotas `/v1/units`, `/v1/persons`) | G-DOC-E0, G-LEGAL-OPS, G-STAGING, G-TENANT | T; J (regra de coeficiente, D-2/D-3 asesor); I (staging) | Sim. UI de onboarding, carga de unidades/pessoas, teste A→B. Fora: cálculo legal de coeficiente (entra manual, com versão) | M2 | A |
| M2 Acceso y roles | parcial | G-COMPLIANCE-AUDIT, G-OBS-DASHBOARD, G-PLATFORM-ADMIN, G-STAGING, G-TENANT | T; N (D-1, D-2, D-4 CEO; acesso L0) | Sim. RBAC, feature flags por plano, teste A→B. Fora: console L0 com PII até política de acesso | — (base de todos) | A |
| M3 Portería | parcial (`visitor_log`) | G-DPA-BIO, G-HW-OEM, G-LEGAL-COMMS-HORARIO, G-OPS, G-TENANT | T; J (bio, horário); I (hardware) | Sim. Pré-registro, QR, bitácora, lista negra por documento. Fora: biometria, abertura de porta, aviso ao residente fora de horário | M1, M2; M12 (hardware) | A |
| M4 Paquetería | parcial (`parcel`, só leitura) | G-DPA-BIO, G-LEGAL-MKT, G-MOBILE-STORE, G-OPS, G-OPS-04, G-TENANT | T; N (estados D-1, D-2 CEO); J (foto); I (app nativa) | Sim. Escrita, estados configuráveis, entrega, reporte > 72 h. Fora: foto/biometria, app nativa de loja | M1, M3; M6 (aviso) | A |
| M5 PQRS | parcial (`pqrs`) | G-AGENT-OPS, G-COMMS-RETENCION, G-IA, G-LEGAL-PQRS, G-OPS, G-TENANT | T; J (matriz `draft_pending_counsel`); N (IA) | Sim. Radicado, prazos configuráveis por tipo (sem valor legal padrão), histórico, roteamento M11/M21/M25/M33. Fora: triagem por IA, prazos legais "Ley 1755" na copy | M1, M2; M6 | A |
| M6 Comunicaciones | spec-only | G-COMMS-EMAIL-SMS, G-COMMS-LIMITES, G-COMMS-PLATFORM, G-COMMS-RETENCION, G-LEGAL-COMMS-HORARIO, G-LEGAL-MKT, G-LEGAL-PQRS, G-LEGAL-WHATSAPP, G-NATS-BUN, G-OPS, G-TENANT, G-WA-TEMPLATE | N (ADR-020, provedor); J (horário, retenção, WhatsApp) | Parcial. Outbox, envelope, `dedupe_key`, aviso in-app e push web. Espera: decisões ADR-020, provedor e-mail/SMS. Fora: WhatsApp, envio fora de franja, retenção fixa | M3, M5 | B |
| M7 Reservas | parcial (`common_area`, `reservation`) | G-COMMS-PLATFORM, G-FISC, G-HW-OEM, G-LEGAL-COMMS-HORARIO, G-LEGAL-MKT, G-OPS, G-PAY, G-TENANT | T; N (D-1 cobro, CEO + CFO); I (hardware, pagamento) | Sim. Calendário, regras de uso, aprovação. Fora: cobro da reserva, liberação de acesso, notificação | M1; M9 (cobro); M12 | A |
| M8 Cartera | spec-only | G-LEGAL-COBRANZA, G-PAY, G-TENANT | N (D-1 modelo, CEO + contador); J (cobrança) | Parcial. Ledger de cuotas e estado de conta só leitura (UX-D7). Espera: D-1. Fora: ações de cobrança, juros de mora, avisos de cobrança | M1; M25 | B |
| M9 Pagos en línea | parcial (webhook persiste em `wompi_webhook_events`, LF-41) | G-FISC, G-LEGAL-MKT, G-PAY, G-TENANT | I (contrato/KYC Wompi); N (titular D1) | Parcial. `payment_intents`, mapeio webhook → ledger M8, sandbox. Fora: dinheiro real, recibo como factura | M8 | B |
| M10 Asambleas | spec-only | G-COMPLIANCE-AUDIT, G-LEGAL-ASM, G-LEGAL-ESIGN, G-TENANT | J (quórum, maiorias, voto virtual) | Não como produto. Só documentar. O efeito do módulo é legal | M1 (coeficiente), M16, M36, M32 | C |
| M11 Mantenimiento | parcial (`work_task`) | G-HW-OEM, G-OPS, G-TENANT | T; I (MQTT) | Sim. OT completas, preventivos, App Campo web. Fora: gatilho por sensor MQTT | M1, M2; M12 | A |
| M12 IoT / MQTT | spec-only | G-DPA-BIO, G-HW-OEM, G-OPS, G-OPS-02, G-STAGING, G-TENANT | I (hardware OEM, staging) | Não. Só documentar. Adaptador simulado só se o CEO pedir | M3 | C |
| M13 Fiscal y contabilidad | spec-only | G-FISC (seção 2 sem tabela) | N (D-1 modelo de país, PT DIAN, ADR-003); I (sandbox DIAN) | Parcial. PUC + comprobante manual (1.º incremento E4, `catalogo-modulos.md:102`). Fora: FE/RADIAN/exógena, promessa de factura DIAN | M8, M24 | B |
| M14 Dashboards | fixture (`council/handlers.ts:19-50`) | G-COMPLIANCE-AUDIT, G-COUNCIL-SHELL, G-FISC, G-LEGAL-COBRANZA, G-LEGAL-COMMS-HORARIO, G-OBS-DASHBOARD, G-OPS, G-PLATFORM-ADMIN, G-TENANT | T | Sim. Registro de widgets, layout por papel, widgets sobre M3/M5/M7/M11/M21/M33/M44. Fora: widgets fiscais e de cobrança, DB-0 com PII | M2, M3, M5; M8 (mock), M39 | A |
| M15 Citofonía y VoIP | spec-only | G-COMMS-PLATFORM, G-DPA-BIO, G-DPA-REC, G-HW-OEM, G-LEGAL-COMMS-HORARIO, G-LEGAL-MKT, G-MOBILE-STORE, G-OPS, G-PAY, G-TENANT | I (voz, hardware, lojas); J (gravação); N (partner vs build) | Não. Só documentar | M3, M12 | C |
| M16 Documentos | spec-only | G-GOOGLE-WORKSPACE, G-LEGAL-ASM, G-LEGAL-ESIGN, G-LEGAL-MSA, G-TENANT | N (storage de arquivo não está no `stack-catalog.md`; D-1 a D-4 CEO); J (firma) | Parcial. Repositório por categoria, metadados, permissões. Espera: provedor de storage. Fora: Drive, firma, atas com efeito | M1, M2 | B |
| M17 Encuestas | spec-only | G-COMMS-PLATFORM, G-COMMS-RETENCION, G-LEGAL-ASM, G-LEGAL-COMMS-HORARIO, G-LEGAL-MKT, G-LEGAL-OPS, G-TENANT | N (D-1 a D-9 CEO; ADR-020); J (só disclaimer) | Parcial. Enquete, voto único por unidade, resultado agregado, sem efeito de assembleia. Fora: disclaimer final, notificação | M1, M6; limite com M10 | B |
| M18 Mudanzas y censos | spec-only | G-DPA-BIO, G-HW-OEM, G-LEGAL-COBRANZA, G-LEGAL-OPS, G-TENANT | T; J (só checagem de mora); N (D-1 a D-6) | Sim. Solicitação com janela, censo de mascotas e vehículos. Fora: bloqueio por mora, biometria, acesso | M1, M3; M8 | A |
| M19 IA y canales | spec-only | G-AGENT-OPS, G-AGENT-OS, G-COMMS-EMAIL-SMS, G-COMMS-PLATFORM, G-COMMS-RETENCION, G-IA, G-LEGAL-COMMS-HORARIO, G-LEGAL-MKT, G-LEGAL-WHATSAPP, G-TENANT | N (ADR provedor IA); J (WhatsApp) | Parcial. Inbox unificado só com canal interno. Espera: G-IA, ADR-020. Fora: IA, WhatsApp, Telegram | M6, M42 | B |
| M20 Medios indoor | spec-only | G-ADS, G-HW-OEM, G-LEGAL-MKT, G-MEDIA, G-TENANT | N (G-MEDIA); I (player); J (ads) | Parcial. CMS de listas e player web com manifest. Fora: anúncio pago, player em hardware | M6, M12 | B |
| M21 Seguridad | parcial (`security_incident`) | G-COMMS-PLATFORM, G-COMPLIANCE-AUDIT, G-DPA-BIO, G-HW-OEM, G-LEGAL-COMMS-HORARIO, G-LEGAL-MKT, G-OBS-DASHBOARD, G-OPS, G-PLATFORM-ADMIN, G-SAC-TIER, G-TENANT | T; J (bio); N (pánico humano) | Sim. Incidentes, rondas, checkpoints, planes de emergencia. Fora: GA do botão de pânico, CCTV, biometria | M3, M11; M12 | A |
| M22 Gestión jurídica | spec-only | G-AGENT-OPS, G-LEGAL-COBRANZA, G-LEGAL-COMMS-HORARIO, G-LEGAL-MSA, G-LEGAL-OPS, G-TENANT | J (núcleo) | Não. Só documentar | M5, M21, M8 | C |
| M23 Patrimonio | spec-only | G-DPA-BIO, G-FISC, G-OPS, G-TENANT | T; N (D-2 a D-12) | Sim. Ficha de ativo, vida útil, preventivos ligados a M11. Fora: depreciação contábil | M11; M24 | A |
| M24 Proveedores | spec-only | G-ACCOUNTABILITY, G-COMPLIANCE-AUDIT, G-FISC, G-PAY, G-TENANT | T; N (D-2 a D-15) | Sim. Cadastro por `country_pack`, contratos, OC, avaliação. Fora: CxP fiscal, pagamento | M23; alimenta M13, M32, M43 | A |
| M25 Convivencia | spec-only | G-AGENT-OPS, G-COMMS-PLATFORM, G-LEGAL-COMMS-HORARIO, G-LEGAL-OPS, G-LEGAL-PQRS, G-TENANT | J (sanções e multas) | Não. Só documentar | M5, M8, M10 | C |
| M26 Seguros | spec-only | G-ACCOUNTABILITY, G-COMMS-PLATFORM, G-COMPLIANCE-AUDIT, G-FISC, G-LEGAL-OPS, G-OBLIGATIONS-CAL, G-TENANT | T; N (D-2 comissão de corretagem); J (Q-2 exigências) | Sim. Pólizas, sinistros, vencimentos no M44. Fora: comissão, exigência legal de cobertura | M21, M44 | A |
| M27 Vitrine | spec-only | G-ADS, G-LEGAL-MKT, G-LEGAL-MSA, G-MARKETPLACE, G-TENANT | J (sem dictamen previsto); N | Não. Só documentar | M24, M11 | C |
| M28 Directorio administradoras | spec-only | G-ADS, G-LEGAL-MKT, G-LEGAL-MSA, G-MARKETPLACE, G-TENANT | J; N | Não. Só documentar | M31 | C |
| M29 Ads | spec-only | G-ADS, G-COMPLIANCE-AUDIT, G-LEGAL-MKT, G-LEGAL-MSA, G-MARKETPLACE, G-PAY, G-TENANT | J; N | Não. Só documentar | M9, M20 | C |
| M30 Parceiros | spec-only | G-ADS, G-LEGAL-MKT, G-LEGAL-MSA, G-LEGAL-OPS, G-MARKETPLACE, G-TENANT | J; N | Não. Só documentar | M24 | C |
| M31 Cambio de administradora | spec-only | G-FISC, G-LEGAL-OPS, G-MIGRATION-ADMIN, G-PAY | J (consentimento tripartito) | Não. Só documentar | M1, M9, M13 | C |
| M32 Rendición y licitaciones | fixture | G-ACCOUNTABILITY, G-COMPLIANCE-AUDIT, G-FISC, G-LEGAL-ASM, G-LEGAL-ESIGN, G-TENANT | T; J (só GA e firma) | Sim. Períodos e plantillas Parte A/C, portal de transparência, licitação B com M43. Fora: firma, aprovação em assembleia, números fiscais oficiais | M13, M24, M43; M10, M36 | A |
| M33 SAC | parcial (`sac_ticket` L2) | G-COMPLIANCE-AUDIT, G-LEGAL-PQRS, G-LEGAL-WHATSAPP, G-OPS, G-PLATFORM-ADMIN, G-SAC-TIER, G-TENANT | T; N (roster L0, mecanismo L0) | Sim. Tickets L1/L2, SLA configurável, escalamento, KB. Fora: operação L0 24×7, canal WhatsApp | M5; M34 | A |
| M34 Compliance | spec-only | G-AGENT-OPS, G-COMPLIANCE-AUDIT, G-DPA-BIO, G-LEGAL-ASM, G-OBS-DASHBOARD, G-PLATFORM-ADMIN, G-TENANT | N (auditor canônico e mecanismo L0); J (programas LEY675/1581) | Parcial. `audit_log` append-only e subscriber (prerrequisito da onda A). Espera: decisão de mecanismo. Fora: programas de cumprimento com conteúdo legal | M32, M33; consumido por M43, M44, M53 | B |
| M35 Finanzas y conciliación | fixture (`/v1/finance/month-close`) | G-AGENT-OPS, G-BANK-MCP, G-FIN-RECON, G-FISC, G-PAY, G-TENANT | I (banco); N (D-1, D-2) | Parcial. Importação de extrato por arquivo, match com eventos Wompi, cierre. Fora: conexão bancária, lançamento contábil oficial | M9, M13 | B |
| M36 Firma y aprobaciones | parcial (`approval`, `approval_vote`) | G-AGENT-OPS, G-LEGAL-ASM, G-LEGAL-ESIGN, G-LEGAL-OPS | T; J (firma) | Sim. Motor SINGLE/DUAL/TRIPLE/BOARD_*, ordem de assinatura, UI. Fora: envelope de firma Ley 527, quórum de assembleia | M2; M10 (BOARD_QUORUM) | A |
| M37 Observabilidad | spec-only | G-AGENT-OPS, G-COMPLIANCE-AUDIT, G-OBS-DASHBOARD, G-PLATFORM-ADMIN | T (ADR OTel); J (retenção) | Sim. Eventos de uso de shell/widget, métricas técnicas, retenção configurável, PII mascarada. Fora: retenção fixa, SIEM | M14; alimenta M34, M53 | A |
| M38 Google Workspace | spec-only | G-COMPLIANCE-AUDIT, G-GOOGLE-WORKSPACE, G-LEGAL-MSA, G-OBS-DASHBOARD | I (DWD, conta Google) | Não. Só documentar | M16, M44 | C |
| M39 Asistencia | spec-only | G-AGENT-OPS, G-DPA-BIO-STAFF, G-DPA-GEO, G-HW-OEM, G-RH-LABORAL, G-RH-PAYROLL-EXPORT, G-RH-TIME-ENGINE | J (motor de tempo, bio, geo); I (relógio) | Não. Só documentar | M11, M12 | C |
| M40 Escritorio | spec-only | G-AGENT-OS, G-DESKTOP-CLIENT, G-DESKTOP-NIGHTLY-SYNC, G-IA | N (Tauri vs Electron; ADR-014 vs ADR-021) | Não antes da decisão. Depois: casca desktop sobre sessão existente | M42, M2 | B |
| M42 Agent OS | spec-only | G-AGENT-OPS, G-AGENT-OS, G-IA, G-PLATFORM-ADMIN, G-TENANT | N (provedor IA, credencial PAT vs OAuth); J (Ley 2300) | Parcial. Fila, worker, `AiRun`/`ToolCall` auditados, kill switch por tenant. Fora: chamada a modelo, agente com cliente | M2; base de M19, M40 | B |
| M43 Portal proveedor | fixture (`/v1/public/vendor-bids/:token`) | G-COMPLIANCE-AUDIT, G-FIN-RECON, G-LEGAL-ESIGN, G-TENANT, G-VENDOR-PORTAL | T; J (só firma de contrato) | Sim. Convocatória por token, sobre cerrado, abertura pelo consejo com registro. Fora: firma, dados bancários | M24, M32 (B), M34 | A |
| M44 Calendario obligaciones | parcial (`obligation`) | G-COMPLIANCE-AUDIT, G-LEGAL-COMMS-HORARIO, G-OBLIGATIONS-CAL, G-OBS-DASHBOARD, G-TENANT | T; J (só GA/copy e horário de lembrete) | Sim. CRUD, responsável, evidência, fechamento. Fora: cálculo de prazo legal, lembrete fora de franja | M16, M6, M34; M38 | A |
| M45 Tesorería consejo | spec-only | G-FIN-RECON, G-FISC, G-PAY, G-TENANT | N (D-1 a D-6, D-R1/R2/R5; doc de produto é stub) | Não antes de fechar o produto. Depois: sub-ledger por fundo | M10, M35, M36 | B |
| M46 Secretaría de asamblea | spec-only | G-AGENT-OPS, G-COMPLIANCE-AUDIT, G-COUNCIL-SHELL, G-GOOGLE-WORKSPACE, G-LEGAL-ASM, G-LEGAL-ESIGN, G-TENANT | J (convocatória e acta) | Não. Só documentar | M10, M16, M36, M38 | C |
| M47 ERP Siigo / Helisa | spec-only | G-COMPLIANCE-AUDIT, G-FISC, G-TENANT | N (D-1 a D-3); dependência técnica de M13 | Não antes de M13 ter `journal_*`. Depois: export de período | M13 | B |
| M48 OCR facturas | spec-only | G-COMPLIANCE-AUDIT, G-FISC, G-IA, G-TENANT | N (provedor OCR via G-IA); I (RADIAN) | Não antes da decisão de provedor. Depois: CxP borrador manual | M13, M24 | B |
| M49 Concesiones (provisório) | spec-only | G-COMMS-PLATFORM, G-COMPLIANCE-AUDIT, G-FISC, G-PAY, G-SCOPE, G-TENANT | N (ID e escopo D-1/D-R1); J (regime de bens comuns `[PENDIENTE-ASESOR]`) | Não. Só documentar | M4, M7, M8, M9, M16, M23 | C |
| M50 Infraestructura y energía (provisório) | spec-only | G-FISC, G-LEGAL-OPS, G-PAY, G-TENANT | N (ID D-R1); J (Q-1 a Q-8 telecom/energia) | Não. Só documentar | M23 | C |
| M51 Locación espacios (provisório) | spec-only | G-COMPLIANCE-AUDIT, G-FIN-RECON, G-FISC, G-LEGAL-ASM, G-LEGAL-COBRANZA, G-LEGAL-ESIGN, G-MARKETPLACE, G-PAY, G-TENANT | J; N (ID D-R1) | Não. Só documentar | M7, M8, M9, M36 | C |
| M52 Equipo operativo (provisório) | spec-only | 14 gates (RH, DPA-GEO, DPA-GEO-RES, PANICO-HUMANO, AGENT-*, …) | J (laboral, geo, bio) | Não. Só documentar | M3, M21, M39, M42 | C |
| M53 Anti-fraude (provisório) | spec-only | 17 gates (ver `docs/specs/README.md:83`) | N (ID e épica D-1); depende de módulos não construídos | Não agora. Depois de M34–M37: regras R-01…R-21 sobre eventos | M34, M35, M36, M37 | B |

## 4. Ondas

Contagem: **Onda A 19**, **Onda B 16**, **Onda C 17** (total 52).

### Onda A: construir agora (19)

M1, M2, M3, M4, M5, M7, M11, M14, M18, M21, M23, M24, M26, M32, M33, M36, M37, M43, M44.

Ordem sugerida, conforme o grafo de `catalogo-modulos.md:136-174`:

1. Base: M2 e M1 (fechar os testes A→B que faltam no G-TENANT) e o `audit_log` mínimo de M34, que M43, M44 e M33 consomem.
2. Operação do conjunto, sobre tabelas que já existem: M3, M4, M5, M7, M11, M21, M33, M44.
3. Ativos e terceiros: M23 → M24 → M43 → M32 (Parte A/C e licitação B).
4. Governança sem efeito legal: M36 (motor de aprovação), M26, M18.
5. Leitura: M14 (widgets sobre os módulos acima) e M37 (eventos de uso).

Condição de cada entrega: RLS por `coproperty_id`, teste de isolamento, estados de carga/vazio/erro na tela, copy es-CO, flag desligada para tudo que o gate proíbe.

### Onda B: parte técnica sem a decisão (16)

M6, M8, M9, M13, M16, M17, M19, M20, M34, M35, M40, M42, M45, M47, M48, M53.

Cada uma marca no código e na spec o ponto que espera a decisão:

- M6, M17, M19, M20: outbox e aviso in-app; canais externos esperam ADR-020 e provedor.
- M8 → M9 → M35 → M13: ledger só leitura, PaymentIntent em sandbox, conciliação por arquivo, PUC manual. Dinheiro real e DIAN esperam G-PAY e G-FISC.
- M34: `audit_log` vai na onda A; programas de cumprimento esperam a decisão de auditor.
- M16: espera a escolha de storage de arquivo.
- M42 → M19, M40, M48: fila e auditoria sem modelo; provedor espera G-IA.
- M45, M47, M53: só começam depois que M10/M36, M13 e M34–M37 existirem.

### Onda C: só documentar e manter o bloqueio (17)

M10, M12, M15, M22, M25, M27, M28, M29, M30, M31, M38, M39, M46, M49, M50, M51, M52.

- Jurídico no núcleo: M10, M22, M25, M31, M46, M39, M52, M27–M30, M49–M51.
- Infra no núcleo: M12 (lab OEM), M15 (voz e lojas), M38 (conta Google com DWD).
- Ação: perguntas ao asesor já estão em `gates/cluster-juridico-privacidade.md`. Nenhum parecer foi enviado (`decisoes-autonomas.md:43`). G-ADS e G-MARKETPLACE não têm dictamen previsto (`gates/README.md:48`).

## 5. Divergências encontradas nas fontes

- M1: `docs/specs/README.md:32` diz `spec-only`; o cabeçalho de `M1-directorio.md` diz `parcial`, com schema, RLS e rotas.
- M9: o cabeçalho de `M9-pagos-en-linea.md` diz que o webhook "responde 200 sin persistir"; `gates/README.md:57` e `M8-cartera.md` dizem que persiste em `wompi_webhook_events` (LF-41).
- M35: o cabeçalho diz G-FISC e G-PAY `abierto`; o registro canônico diz `en progreso`.
- Várias specs (M9, M42) citam G-TENANT `abierto`; o canônico é `en progreso` desde 2026-12-10.
- G-OPS-02, G-COMMS-LIMITES, G-NATS-BUN, G-WA-TEMPLATE e G-PANICO-HUMANO são citados sem estado. G-DPA-GEO-RES só tem estado na spec M52.
- Storage de arquivos (M16) não aparece em `docs/engineering/stack-catalog.md`.

## 6. Decisões que o dono precisa tomar

As três primeiras destravam mais trabalho.

1. **Código fora de E0** (`decisoes-autonomas.md:51`): o código de council, finance, operations, `/v1/obligations`, Wompi e SAC em `apps/api/src` deve ser aceito, isolado ou removido? A onda A inteira (M3, M4, M5, M7, M11, M14, M21, M32, M33, M36, M43, M44) cresce sobre ele. Pergunta junto: o CEO autoriza construir a onda A com os `D-n` em aberto virando padrões configuráveis?
2. **Enviar o pacote ao asesor e aprovar o change order**: autorizar o envio das perguntas de G-LEGAL-ASM, -PQRS, -COBRANZA, -OPS, -ESIGN, -COMMS-HORARIO, G-COMMS-RETENCION e G-DPA-*, e contratar o dictamen de G-ADS e G-MARKETPLACE. Destrava a onda C jurídica (14 módulos) e o GA da onda A.
3. **ADR-020 e provedor de e-mail/SMS** (G-COMMS-PLATFORM, G-COMMS-EMAIL-SMS): decidir os 9 itens do ADR-020 e o orçamento/provedor. Destrava M6, M17, M19, M20 e as notificações de M3, M4, M5, M7, M21, M44.

Demais perguntas:

4. G-IA: qual provedor de modelo (ADR-008 está `proposed`)? E a credencial do agente: PAT `gpt_*`, OAuth PKCE ou ambos? Destrava M42, M19, M40, M48.
5. G-STAGING: onde hospedar o staging e com qual orçamento? Sem isso nenhum módulo chega a GA.
6. G-COMPLIANCE-AUDIT / G-SAC-TIER: qual é o único mecanismo de acesso L0 e quem é o auditor canônico? Quem assina o roster L0 (acta humana)?
7. G-PAY: quando sai o contrato/KYC piloto da Wompi com titular NIT da copropiedad?
8. G-FISC: quais são os PT-A/PT-B e quando há sandbox DIAN? Qual é o modelo de país do M13 (D-1) e o estado do ADR-003 (D-5)?
9. M8 D-1 (com contador): qual modelo de ledger de cartera?
10. M16: qual provedor de storage de arquivos entra no `stack-catalog.md`?
11. G-DESKTOP-CLIENT: Tauri ou Electron? ADR-014 ou ADR-021 para sync noturno?
12. G-HW-OEM: novas datas do lab H1 (a de 2026-01 é anterior à aprovação)?
13. G-GOOGLE-WORKSPACE e G-MOBILE-STORE: quem é o dono de cada conta?
14. M49–M53: confirmar IDs, épica e entrada no catálogo (D-1, D-R1). M45: fechar o documento de produto (hoje stub).
15. G-SCOPE: fechar formalmente o escopo por capas A/B/C.
16. G-LEGAL-MKT: o copy interino venceu em 2026-03-31. Renovar ou retirar?
17. G-OPS: as datas O1 (2026-01-25), roster (fev/2026) e drill (2026-02-15) são erro de ano ou precisam ser recalculadas?
18. G-MEDIA: quem é o dono e qual é o critério de GA do M20?

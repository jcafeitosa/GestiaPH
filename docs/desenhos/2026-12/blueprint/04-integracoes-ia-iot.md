# GestiaPH — Blueprint 04: Integrações externas, IA/agentes, IoT e dados

**Assinatura:** Integrações/API C + Arquiteto de Soluções C (C assinam), sob coordenação da Lume — carta em `gestiaph-time-papeis.md` (hierarquia circular, autonomia total dentro da missão, decisão de produto só do Julio volta com recomendação).
**Data/base:** 2026-12-12. Fontes lidas: `gestiaph-time-papeis.md`, `gestiaph-modulos-relatorio.md` (74 módulos, 0 completos, ≈27%), `../dashboards/estado-atual-padroes-contratos.md` (44 rotas, 163 endpoints `/v1`, 1 BFF), `gestiaph-arquitetura.md` (Bun+Elysia, Vite+React, Astro, `packages/contracts` Zod, Postgres+Drizzle+RLS, Redis/MQTT/LiveKit/SeaweedFS no compose), `gestiaph-administradoras-servicos-relatorio.md` (88 serviços, 0 completos, 27% parcial operável). Evidência de fronteira conferida também no inventário de Integrações/API e nos planos por grupo de módulos em `` e ``. Snapshot de referência: main até migration 0105; **re-checar head vivo, journal e fila de migrations antes de executar cada épico** — nenhum slot abaixo é número garantido.
**Língua:** documento do time em pt-BR; produto, templates e copy ao usuário em es-CO; código em inglês.

```text
Módulos                 ██████░░░░░░░░░░░░░░ 27% completude média · 0/74 completos
Integrações c/ código   █████░░░░░░░░░░░░░░░ 5 reais (Wompi, LiveKit, Web Push, RADIUS, Better Auth)
                        + 5 parciais/internas (email-auth, DIAN manual, OpenBot/MCP, CCTV-infra, firma/IA internas)
                        resto = só documento (WhatsApp, FCM/APNs, Bre-B, bancos, Siigo/Helisa…)
M74 notificações        █████░░░░░░░░░░░░░░░ 25% fragmentado — gargalo de M6/M54/M65/M71/M75
Dashboards/BFF          ██████░░░░░░░░░░░░░░ 43/97 telas v1 · 1 BFF (consejo, 3/4 widgets null)
Serviços administradora ░░░░░░░░░░ 0/88 completos · 24 parciais · 38 só spec/domínio
```

## 0. Tese e regras que mandam em tudo abaixo

**Tese:** o GestiaPH não tem um problema de "falta de integrações desenhadas" — tem 88+ docs, ~17 ADRs de integração e specs para quase tudo. Tem um problema de **fronteira não conectada e sem espinha dorsal**: um único `fetch` externo na API (cliente Wompi), WhatsApp/FCM/APNs/Bre-B/Siigo com zero código, DIAN manual sem API, MQTT no compose sem cliente na API, email só de autenticação e notificações fragmentadas em três canais soltos. Conectar provedor a provedor, módulo a módulo, reproduz o padrão dominante da auditoria (domínio órfão, evento sem consumidor). A ordem certa é inversa: **primeiro a espinha (M73 eventos → M74 notificações + padrão de adaptador + inbox/outbox + BFF por shell), depois os provedores plugados nela**, cada um com fallback honesto quando o provedor não está configurado ou cai.

Regras não negociáveis (valem para todo épico deste documento):

1. **Adaptador atrás de porta interna.** Nenhum módulo de domínio importa SDK/tipo de provedor. Cada integração expõe uma porta em inglês (`PaymentProvider`, `FiscalDocumentProvider` — já existe para DIAN —, `NotificationChannel`, `SignatureProvider`, `OcrProvider`, `DeviceGateway`) com adaptadores por provedor e um adaptador `manual`/`not_configured` que degrada com estado honesto (`ok | degraded | not_configured`), nunca número inventado nem sucesso fingido.
2. **Webhook = inbox, não handler.** Todo webhook externo (Wompi, WhatsApp, LiveKit, PT DIAN, firma) grava primeiro em tabela inbox append-only com checksum/assinatura verificada, dedupe por id do provedor e só então processa de forma idempotente; replay não duplica efeito (o padrão Wompi atual — persistir antes do 200, checksum unique, 500 para redelivery — é o modelo). Sem inbox, sem integração nova.
3. **Efeito externo = outbox.** Quem emite para fora (notificação, comando IoT, lançamento para ERP, documento para PT) grava intenção na mesma transação do fato de domínio e um relay entrega at-least-once com idempotência no destino. É o M73 (event_store + relay, 55%, o ativo mais forte desta frente) generalizado; os dois outboxes atuais (tenant × platform M61) convergem para um contrato único.
4. **Contrato Zod valida em runtime na API, não só na web.** Hoje `safeParse` de entrada existe em 4 arquivos; o resto valida à mão. Toda rota nova deste blueprint nasce com schema de `packages/contracts` parseado no handler, entrada no catálogo OpenAPI e teste — e todo contrato novo (M8/M9/M13/M74/dashboards) entra no pacote antes da rota.
5. **RLS regra C desde a primeira policy.** Tabela nova nasce `TO gestiaph_app`, FORCE RLS, FK composta `(id, coproperty_id)` quando referencia entidade do tenant, probe cross-tenant em CI. Credencial de provedor por copropiedad (Wompi, PT, WhatsApp) é cifrada, nunca em log, nunca devolvida por API; segredo de plataforma vive fora do banco de tenant.
6. **Consentimento e janela legal são dados, não if solto.** Opt-in/opt-out (Ley 1581/2012), janela de contato de cobrança (Ley 2300/2023), horário silencioso e categoria da mensagem (transacional × cobrança × comercial) são tabelas/registros auditáveis consumidos pelo M74 — nenhum módulo chama provedor de mensagem por fora dele.
7. **IA nunca decide dinheiro, sanção ou ato jurídico sozinha.** Agente propõe, humano com papel aprova, sistema registra (quem, modelo, prompt/versão, fontes, decisão). Sem trilha em M34 `audit_log` persistido, recurso de IA não vai a produção — vale também para score de mora (M58) e anti-fraude (M53).
8. **Fallback é produto, não erro.** Cada integração declara o que o usuário vê sem ela: fila manual DIAN, export Excel para o contador, aviso in-app sem WhatsApp, portería com minuta digital sem IoT. Piloto vende com fallback explícito; não vende com promessa de provedor não assinado.
9. **Custo por tenant é medido desde o dia 1.** Toda chamada paga (conversa WhatsApp, transação, OCR, token, minuto LiveKit, SMS) grava `integration_usage` (tenant, provedor, unidade, custo estimado) — sem isso não há pricing de attach nem teto anti-abuso, e a receita do SaaS colombiano está no attach (relatório de administradoras), não na mensalidade por unidade.
10. **Seed demo e tela de estado acompanham.** PR de integração atualiza seed (regra do `AGENTS.md`) e expõe estado do adaptador no shell dono (DB-0 para plataforma, DB-B para copropiedad); integração invisível é integração que o suporte descobre pelo cliente.

---

## 1. Brainstorm — IA e agentes

Estado atual honesto: M42 agentes ≈28% com **UI 100% mock** (`AGENTES_DATA_IS_MOCK=true`) sobre API MCP/OAuth parcial (`integrations/agents/`, OpenBot plugin com OAuth não funcional/501); M19 atendimento IA 5%; roteador de provedores interno esboçado (ADR-052, Claude/Codex/NIM); M53 anti-fraude 40% sem tela/enforcement; M64 Agent OS só spec, dependente de M42; runtime de agente (fork × plugin, ADR-026/032/053) ainda disputado. Ou seja: há andaime de protocolo (MCP) e nenhuma experiência de IA ligada a dado real do tenant. O brainstorm abaixo ordena por valor para administradora/residente, não por novidade.

Escala: valor/esforço/risco = Alto/Médio/Baixo. Veredito: **AGORA** (onda piloto), **DEPOIS** (pós-espinha/pós-piloto), **NÃO** (não fazer / não prometer).

| # | Ideia | Para quem / dor | Valor | Esforço | Risco | Veredito |
|---|---|---|---|---|---|---|
| IA-1 | **Copiloto da administradora sobre dados do tenant** (perguntas em es-CO: "¿qué conjuntos tienen PQRS vencidas?", "resumen de cartera por edades") via tools MCP read-only com grant por papel/escopo | Administradora multi-conjunto (DB-A inexistente); substitui relatório manual | A | M | M — vazamento cross-tenant se tool não respeitar RLS/escopo | **AGORA**, mas só leitura, só sobre BFF/projectors M75, com citação da fonte e `as_of` |
| IA-2 | **Triagem e rascunho de resposta PQRS** (classifica tipo/urgência, sugere área responsável e rascunho; humano envia) | Admin PH; M5 sem SLA/resposta | A | B–M | B — rascunho revisado | **AGORA** (primeiro caso: barato, mensurável, sem ato jurídico) |
| IA-3 | **Agente residente no WhatsApp oficial** (saldo, pagar, visita, paquete, reserva, PQRS) com identidade verificada e handoff humano | Residente: WhatsApp é o canal real (FDE) | A | A | A — identidade, Ley 2300/1581, alucinação sobre saldo | **DEPOIS** do M74+WhatsApp+M8; começar com fluxos determinísticos (botões/templates), LLM só para intenção livre |
| IA-4 | **Ata de assembleia assistida** (transcrição LiveKit → minuta estruturada: quórum, votos por coeficiente conferidos contra M10, acordos) | Consejo/admin; assembleia é cunha comercial | A | M | M — ata tem valor probatório; humano assina | **AGORA** como rascunho; voto/quórum nunca vêm do LLM, vêm do M10 |
| IA-5 | **OCR + extração de faturas/documentos** (M48: factura proveedor → CxP, póliza, certificado ascensor/tanque, RUT) com conferência humana e RADIAN quando existir | Contador/admin; papel é o gargalo de onboarding | A | M | M — dado sai do tenant p/ provedor; erro vira lançamento | **AGORA** em modo assistido (extrai, humano confirma); provedor = decisão do Julio (§6) |
| IA-6 | **Conciliação assistida** (sugestão de match extrato×cartera×Wompi/Bre-B com score e explicação; humano aprova lote) | Contador; M35 é motor puro + 501 | A | M | M — dinheiro | **DEPOIS** de M8/M9/M35 persistidos; regra determinística primeiro, IA só no resíduo ambíguo |
| IA-7 | **Cobrança persuasiva personalizada** dentro da janela Ley 2300 (tom/conteúdo por histórico, acordo de pagamento sugerido) | Administradora; mora é a dor nº 1 | A | M | A — Ley 2300, assédio, discriminação | **DEPOIS**; template aprovado + log M54 primeiro, personalização limitada e auditada |
| IA-8 | **RAG do regulamento/manual/documentos** ("¿puedo tener mascota grande?", "¿horario de la piscina?") citando artigo/documento M16 vigente | Residente/consejo; reduz PQRS repetida | M–A | M | M — responder com regulamento revogado | **AGORA** se indexar só documento vigente versionado, com citação e "no consta" honesto |
| IA-9 | **Detecção de anomalia/fraude** (M53: pagamento duplicado, proveedor recorrente sem cotação, ajuste manual de cartera) como alerta, não bloqueio automático | Consejo/revisor fiscal; desconfiança gera mora e troca de administradora | A | M | M — falso positivo vira acusação | **DEPOIS** de M34 audit_log + M8; começar com regras explicáveis, ML depois |
| IA-10 | **Manutenção preditiva leve** (bomba/ascensor/planta: horas de uso, vibração/temperatura IoT, histórico de OT M11 → alerta antes da falha) | Admin/operación | M | A | M — sensor sem bancada, falso alarme | **DEPOIS** de IoT provado num conjunto; sem sensor real, é slide |
| IA-11 | **Portería assistida** (LPR placa visitante, leitura de documento, pacote por foto/etiqueta OCR) | Portero; meta <60s substituindo minuta | A | M | A — biometria/dado pessoal Ley 1581, erro barra morador | **DEPOIS**, e **NÃO** reconhecimento facial de residentes no piloto (consentimento, viés, custo jurídico > valor) |
| IA-12 | **Narrativa de rendición/transparencia** (M32/M75: texto mensal legível a partir de números fechados, com links p/ fonte) | Consejo/residente | M | B | B se número vem do fechamento | **AGORA** depois que M32 sair do 501; LLM redige, nunca calcula |
| IA-13 | **Score de morosidade explicável** (M58) para priorizar cobrança | Administradora | M | M | A — discriminação, reporte a centrais, devido processo | **NÃO no piloto** (já é pós-piloto na auditoria); se voltar, com asesor, explicação e contestação |
| IA-14 | **Agentes autônomos que executam** (pagam proveedor, sancionam, aprovam gasto) via OpenBot/MCP | — | ? | A | A — ato jurídico/financeiro sem humano | **NÃO**. Agente prepara e propõe; aprovação M36 humana executa. MCP de escrita só com grant estreito, idempotência e audit |
| IA-15 | **Voz na citofonía** (transcrição/resumo de chamada portería↔residente, tradução) | Portería/residente | M | M | M — gravação, privacidade | **DEPOIS**; primeiro chamada que toca (push M74), depois transcrição com aviso e retenção curta |
| IA-16 | **Classificação de incidente CCTV** (Frigate já detecta pessoa/veículo; IA resume evento e prioriza alerta M21/M71) | Seguridad | M | M | M — vigilância de residente | **DEPOIS**; evento e clipe com acesso auditado antes de "IA de câmera" |
| IA-17 | **Copiloto do contador** (sugere conta PUC, retenção, explicação de diferença de fecho) | DB-C contador externo | M | M | M — erro fiscal | **DEPOIS** de M13 livro real; sugestão com fonte normativa, nunca lançamento automático |
| IA-18 | **Onboarding assistido** (Excel Siigo/Helisa bagunçado → mapeamento de colunas/unidades/coeficientes sugerido, dry-run) | FDE/administradora na implantação | A | M | B — dry-run + confirmação | **AGORA**: ataca o gargalo de implantação sem tocar produção |

**Arquitetura de IA (decisão, não lista de desejos):**

- **Um gateway de IA interno** (`integrations/ai/`): roteador de provedor/modelo por tarefa (ADR-052), teto de custo por tenant/dia, timeout, retry, registro de uso/custo, redação de PII antes de sair (nome/documento/telefone fora do prompt quando a tarefa não precisa), e cache de resposta determinística. Módulo nenhum chama provedor de LLM direto.
- **Tools = MCP com o mesmo RBAC da API.** Tool de leitura herda papel+escopo+RLS do usuário que invocou; tool de escrita exige grant explícito, idempotência e, para dinheiro/jurídico, aprovação humana M36. O plugin OpenBot e a UI `/agentes` consomem o mesmo catálogo — fim do mock e das tools duplicadas fora de `contracts/agents.ts`.
- **RAG por tenant, nunca global.** Índice vetorial particionado por `coproperty_id` (e portfolio só agregado), documento com versão/vigência, citação obrigatória, eval com perguntas-armadilha cross-tenant em CI. Sem citação, sem resposta.
- **Eval antes de feature.** Cada caso IA-1..18 nasce com conjunto de avaliação es-CO (perguntas reais do FDE), critério de aceite numérico (precisão de triagem, % rascunho aceito sem edição, custo/conversa) e kill-switch por tenant. Sem eval, é demo.
- **Humano no circuito por desenho de UI:** sugestão aparece como rascunho editável com fonte e confiança; aceitar/editar/rejeitar alimenta eval e audit. Confiança baixa = formulário normal, não chute.

## 2. Brainstorm — IoT, edge e hardware

Estado atual: M12 IoT/acesso ≈35% (unlock enfileirado, sem comando confirmado no edge; nenhum cliente MQTT na API — health reporta `mqtt: "not_configured"`); M71 vídeo edge 35% (pairing/enrollment/ingest de eventos reais, Frigate/MediaMTX só no compose, sem clipes/LPR/UI); M68 sensores fixos 5% (catálogo de 398 linhas, zero código/driver, nenhum sensor validado em bancada); M70 Wi-Fi/RADIUS é o mais real do grupo (authorize, portal, FreeRADIUS no compose, 14 testes); M15/M65 citofonía sobre LiveKit real sem app do residente nem push de chamada. Hardware que o conjunto já tem (citófono, câmeras, torniquete, ascensor) é a restrição do FDE: vender kit fechado antes de provar interoperabilidade é o erro clássico.

| # | Ideia | Valor | Esforço | Risco | Veredito |
|---|---|---|---|---|---|
| IOT-1 | **Acesso/portería conectado** (QR/biometria de terceiro via controlador existente, abertura confirmada, evento M3) | A | M | M — segurança física | **AGORA** via adaptador OEM/MQTT com confirmação; nunca "enfileirou = abriu" |
| IOT-2 | **Câmeras existentes → eventos e clipes** (ONVIF/RTSP → MediaMTX/Frigate no edge, clipe sob demanda, LPR visitante) | A | M–A | A — privacidade/retenção | **AGORA** o encanamento (UI+clipe+acesso auditado); LPR **DEPOIS** |
| IOT-3 | **Sensores de inundação/tanque/bomba** (nível, vazamento quarto de máquinas, falha de bomba → OT M11 + alerta M74) | A | M | B–M | **AGORA** como piloto de bancada→1 conjunto: dor clara, sensor barato, sem dado pessoal |
| IOT-4 | **Planta elétrica/energia** (M50: consumo, gerador, subestação RETIE, alerta de corte) | M–A | M | M | **DEPOIS**; primeiro leitura de medidor existente, não retrofit |
| IOT-5 | **Ascensor** (estado, aprisionamento, horas/viagens p/ manutenção e certificado anual) | A | A | M — OEM fechado | **DEPOIS** por parceria OEM; no piloto, agenda/certificado M11/M44 sem telemetria |
| IOT-6 | **Gás/CO/fumaça** em áreas comuns | A (segurança) | M | A — responsabilidade se falhar | **DEPOIS** com equipamento certificado e disclaimer; nunca substituir sistema normado |
| IOT-7 | **Parqueadero** (ocupação, placa, tarifa visitante M56) | M | M | M | **DEPOIS** de M56 sair de 5% e da decisão de piloto |
| IOT-8 | **Wi-Fi de áreas comuns/visitante** (RADIUS já real; SSID por área M70, credencial por reserva/visita) | M | B | B | **AGORA** completar admin+equipamento real; é o IoT mais perto de pronto |
| IOT-9 | **Medidores individuais** (água/energia por unidade, rateio) | M | A | M — metrologia, disputa de cobrança | **NÃO no piloto**; leitura manual/foto OCR assistida cobre a dor sem hardware |
| IOT-10 | **Fechadura inteligente por unidade / domótica do residente** | M | A | A — suporte, invasão, responsabilidade | **NÃO** como produto GestiaPH; marketplace/vitrine pode indicar terceiro |
| IOT-11 | **Botão de pânico / rondas com checkpoint** (M21: NFC/QR + geolocalização do guarda) | A | B–M | B | **AGORA** com celular+QR/NFC, sem hardware proprietário |
| IOT-12 | **Qualidade do ar / ruído / piscina** (parâmetros sanitários Ley 1209, ruído de salão) | M | M | B | **DEPOIS**; registro manual estruturado primeiro, sensor quando houver demanda paga |

**Arquitetura IoT (decisão):** edge é um **appliance gerenciado, não um PC esquecido no quarto de máquinas** — pairing zero-touch já existe (M71), falta kit de instalação, spare, UPS, runbook de troca e atualização assinada (dono FDE+INT). Transporte: MQTT com TLS e ACL por tenant/dispositivo para comando/telemetria leve; HTTP ingest assinado para evento de edge (já existe); vídeo nunca sobe contínuo para a nuvem — fica no edge, sobe clipe/evento sob demanda com retenção e acesso auditados. Todo comando físico é **confirmado** (ack do dispositivo ou timeout honesto na UI), idempotente e auditado (quem abriu, quando, por quê). Dispositivo tem dono, lugar (M67 espaço), firmware e último-seen; saúde do parque é widget DB-0/DB-B, não surpresa do suporte. Redis: ou entra como fila/cache de verdade do M74/jobs, ou sai do compose — decisão registrada, não limbo.

## 3. Brainstorm — dados e analytics

Estado: M75 ≈30% (core mergeado, catálogo de ~110 métricas, projectors/predição/benchmark/tela faltando); M73 eventos 55% sem spec/ADR-034 nem catálogo por módulo; dashboards agregando no cliente sobre lista truncada (`limit=50` na plataforma). Sem evento-fonte, métrica vira SQL ad hoc e número de dashboard diverge entre telas.

| # | Ideia | Valor | Esforço | Risco | Veredito |
|---|---|---|---|---|---|
| DAD-1 | **Projectors M75 por módulo aderente ao DoD de eventos** (carteira primeiro: aging, recaudo, mora por conjunto) | A | M | B | **AGORA** — alimenta BFF, DB-A e IA-1 com o mesmo número |
| DAD-2 | **Fila de exceções da administradora** (vencimento legal, PQRS vencendo, cartera crítica, sensor offline) em vez de 20 relatórios | A | M | B | **AGORA** como desenho do DB-A sobre BFF+M74 |
| DAD-3 | **Benchmark entre conjuntos opt-in e anonimizado** (mora, custo por unidade, PQRS) | A comercial | M | A — reidentificação, consentimento | **DEPOIS**, só com opt-in, mínimo de conjuntos por coorte e revisão SEG |
| DAD-4 | **Previsão de recaudo/fluxo** (sazonalidade, pronto pago, acordos) | M–A | M | M — número errado vira orçamento | **DEPOIS** de 6+ meses de cartera real; mostrar intervalo, não ponto |
| DAD-5 | **Saúde operacional do SaaS** (adoção por persona, integração degradada, custo por tenant, churn de administradora) no DB-0 | A | B–M | B | **AGORA** sobre M59–M63 que já têm backend sem UI |
| DAD-6 | **Export BI/warehouse** (parquet/CSV agendado por tenant, API de leitura) | M | B | M — PII em export | **DEPOIS**; export auditado e mascarado, nunca dump do banco |
| DAD-7 | **Venda de dados / publicidade sobre dado de residente** (M20/M29 mídia indoor é outra coisa: espaço comum, não perfil) | ? | — | A — Ley 1581, confiança | **NÃO**. Dado de residente não é inventário |

Regra de dados: **um número, uma definição, um dono** — catálogo de métricas M75 com fórmula, fonte (evento/projector), `as_of` e escopo; BFF, IA e export consomem a mesma definição. Métrica sem evento-fonte não entra no catálogo.

---

## 4. Catálogo completo de integrações externas

Legenda de estado: ✅ real · ⚠️ parcial/manual/infra sem API · ❌ zero código (só documento). Custo é modelo de cobrança a cotar com o provedor (sem preço inventado); todo custo variável entra em `integration_usage` (regra 9). "Contrato" = porta interna + contrato Zod/OpenAPI quando há superfície nossa.

### 4.1 Dinheiro e fiscal

| Integração | Estado atual | Plano | Contrato (porta / superfície) | Fallback | Custo / risco |
|---|---|---|---|---|---|
| **Wompi** (PSE, Nequi, cartão, etc. via checkout) — M9 40% | ✅ Cliente, integrity, webhook com dedupe, merchant-config, checkout-signature, `payment_intents` (0100). ❌ Nenhuma rota cria intent; sem settlement→M8; credencial global, não por copropiedad; sem tela pagar | 1) `POST /v1/payments/intents` com valor derivado de cargo M8 + `Idempotency-Key`; 2) settlement: webhook aprovado → transição → evento p/ M8 aplicar → M35 conciliar; 3) credencial por NIT da copropiedad cifrada + onboarding guiado; 4) tela residente pagar + comprovante (não-FE); 5) reembolso/chargeback com papel e audit | `PaymentProvider` (createIntent, getStatus, refund) · `contracts/pagos.ts` novo · webhook inbox | Pagamento manual registrado + conciliação por extrato; checkout hospedado Wompi sem nossa UI | % por transação do provedor, repassável/configurável por copropiedad. Risco: titularidade (NIT da copropiedad, sem conta guarda-chuva — decisão já recomendada), chargeback, replay de webhook |
| **Bre-B** (pagos instantâneos, chave/QR) — M55 10% | ❌ Zero código; Wompi hoje só desembolso no desenho | Não construir trilho próprio no piloto: entrar **via provedor** (Wompi ou banco parceiro) quando houver oferta B2B estável p/ recaudo PH; desenhar intent agnóstico de trilho (`rail: wompi\|bre_b\|pse\|manual`) já agora p/ não refazer M9 | Mesmo `PaymentProvider`, método `bre_b` · QR/chave por unidad como dado, nunca chave pessoal do admin | PSE/Wompi e transferência com referência conciliável | Custo por transação tende a ser menor que cartão (cotar). Risco: maturidade da oferta p/ pessoa jurídica PH, conciliação por chave, decisão do Julio pendente |
| **Bancos / PSE direto / open banking / extrato** | ❌ Zero código; só docs/checklist MCP | Ordem: 1) import de extrato (CSV/Excel dos bancos comuns) + conciliação M35; 2) PSE via Wompi (não direto); 3) open banking só quando houver API bancária real p/ PH — não prometer | `BankStatementImporter` por formato · `contracts/conciliacion.ts` | Extrato manual + match assistido (IA-6 depois) | Import = custo zero de provedor. Risco: formato muda sem aviso; credencial bancária **nunca** pedida ao cliente (sem scraping de home banking) |
| **DIAN — facturación electrónica via PT** (proveedor tecnológico) — M13 25% domínio | ⚠️ Provider `manual-dian` (portal gratuito, fila, CUFE/CUDE, talonario), nenhuma chamada externa, nenhuma rota fiscal no OpenAPI; PT não assinado. Nota de domínio: quota de administração não gera IVA nem fatura — fatura nasce na exploração de zonas comuns (M49–M51) e serviços tributáveis | C1 (sem PT): livro interno PUC/journal/período + fila manual assistida. C2 (com PT): adaptador PT sandbox→produção com flag por copropiedad, numeração sem reuso, contingência, notas crédito/débito, RADIAN quando aplicável, exógena/retenções como cálculo+export antes de transmissão | `FiscalDocumentProvider` já existe · `contracts/fiscal.ts` novo · webhook/polling de estado DIAN p/ inbox | Portal gratuito DIAN manual com fila e checklist (estado atual, assumido na venda) | PT cobra por documento/assinatura (cotar 2–3, incl. suporte es-CO e sandbox). Risco: **jurídico/fiscal alto** — sem PT assinado não há FE em produção; habilitação por NIT, certificado, resolução de numeração |
| **Siigo / Helisa / ERP contábil do contador** — M47 5% | ❌ Zero código (`siigo\|helisa` = 0 arquivos); spec bloqueada, sem amostra oficial | Piloto = **export de período fechado + import com dry-run** (decisão já fechada D-1 do grupo): export de lançamentos/cartera/terceiros em Excel/CSV no layout validado com contador real; import de saldos iniciais/cartera com mapeamento assistido (IA-18) e relatório de diferenças. Sync viva via API só pós-piloto e só se o ERP oferecer API estável p/ terceiro | `AccountingExchange` (exportPeriod, importDryRun, applyImport) · `contracts/erp-exchange.ts` · arquivo versionado com hash e trilha | Excel genérico documentado + modelo nosso; contador lança manual | Sem custo de provedor no export. Risco: layout sem amostra oficial vira retrabalho — **amostra real do contador do piloto é pré-requisito** (dono FDE); NIT de pessoa natural = dado pessoal (SEG) |
| **Import/export Excel genérico** (directorio, cartera inicial, coeficientes, proveedores, inventário) — M67/M1 | ⚠️ Import de onboarding existe parcial; Excel real de Siigo/Helisa é lacuna de campo nº 1 | Um motor único de importação: upload → mapeamento de colunas (sugerido) → dry-run com erros por linha → aplicar idempotente → relatório. Templates es-CO por entidade. Export sempre auditado e mascarado por papel | `ImportJob` genérico · `contracts/imports.ts` | CSV simples + carga assistida pelo FDE | Custo zero. Risco: import destrutivo — dry-run obrigatório, nunca sobrescrever sem diff |
| **Seguros** (póliza incêndio/terremoto art. 15 Ley 675, complementares, sinistro) — M26 0% | ❌ Só spec | Piloto: objeto póliza (seguradora, vigência, valor segurado vs. reconstrução, documento M16) + alerta M74 60/30/15 + fluxo de sinistro como caso com documentos. Cotação/contratação via parceiro/corretor (marketplace) só depois, com comissão declarada | `InsurancePolicy` interno · sem API de seguradora no piloto; `contracts/seguros.ts` quando M26 nascer | Planilha do admin substituída por registro+alerta (já é ganho) | Receita futura por comissão (declarar). Risco: vender seguro exige intermediação licenciada — **não** virar seguradora/corretor sem desenho jurídico |
| **PILA / folha / nómina electrónica** | ❌ Não cobre por decisão (ADR-007: externo) | Manter externo: export de novedades (assistência M39, turnos, horas extras) p/ operador PILA/contador; import de comprovante de pagamento de seguridade social de contratistas (verificação M43). Nómina electrónica DIAN é do empregador/operador, não nossa no piloto | `PayrollNoveltyExport` (arquivo) | Export Excel p/ contador | Sem custo. Risco: assumir folha muda o negócio e a responsabilidade trabalhista — decisão recomendada: manter fora |

### 4.2 Comunicação (todas passam pelo M74 — §5)

| Integração | Estado atual | Plano | Contrato | Fallback | Custo / risco |
|---|---|---|---|---|---|
| **WhatsApp oficial (Cloud API via BSP/Meta)** — INT-WA | ❌ Zero código; só ADR-010/docs. Baileys (não-oficial) consta em doc antigo | **Oficial, nunca Baileys em produção** (banimento do número da copropiedad, sem template aprovado, risco jurídico). Número por administradora ou por copropiedad (decisão §6), templates es-CO aprovados por categoria (utilidade: paquete/visita/cobro; autenticação: código; marketing: só opt-in explícito), janela de 24h respeitada, opt-in registrado com origem, opt-out imediato, log Ley 2300 p/ cobrança | `NotificationChannel: whatsapp` · webhook de estado/leitura/resposta p/ inbox · `contracts/notificaciones.ts` | In-app + push web + email; aviso impresso/portería p/ quem não tem WhatsApp | Por conversa/mensagem do BSP+Meta (cotar; utilidade ≠ marketing). Risco: qualidade do número, template reprovado, custo explodir com broadcast — teto por tenant e categoria |
| **Ley 2300/2023 (cobrança)** — M54 15% | ⚠️ `contact-window` regra pura testada (19 casos), horários provisórios hardcoded, sem log/canal/plantilla | Janela e frequência como `jurisdiction_rule` configurável, **log append-only de todo contato de cobrança** (canal, hora, plantilla, resultado), bloqueio automático fora da janela, consentimento de canal, relatório p/ autoridade/consejo | Regra consumida pelo M74 antes de qualquer envio categoria `cobranza` | Cobrança só in-app/email dentro da janela | Sem custo de provedor. Risco: **jurídico** — contato fora da norma é infração da copropiedad/administradora; asesor valida horários/canais |
| **FCM / APNs (push móvel)** | ❌ Zero; apps nativas zero código (decisão PWA × nativo pendente) | Piloto PWA: Web Push VAPID (já existe) cobre Android/desktop; iOS PWA push é limitado — assumir e compensar com WhatsApp/email p/ crítico. Nativo pós-piloto: FCM+APNs atrás do mesmo `NotificationChannel: push`, token por dispositivo, push silencioso p/ chamada LiveKit (VoIP/CallKit no iOS) | `push.ts` existe · registro de dispositivo no M74 | WhatsApp utilidade + email p/ evento crítico (visita, paquete, chamada perdida) | FCM/APNs sem custo direto; custo é loja/conta dev e manutenção nativa. Risco: prometer citofonía móvel sem nativo+push de chamada = "o sistema não funciona" (FDE) |
| **Web Push (VAPID)** | ✅ `src/push/` subscribe/unsubscribe (0050), contrato `push.ts` | Ligar ao M74 (hoje canal solto): preferência, template, entrega/leitura, retry | Canal M74 | In-app | Custo zero. Risco: permissão negada pelo usuário — pedir no contexto certo, não no login |
| **Email transacional** | ⚠️ Só auth via nodemailer/Gmail SMTP; ADR-020 comunicações `proposed` | Provedor transacional de verdade (domínio autenticado SPF/DKIM/DMARC, bounce/complaint webhook, template es-CO versionado); Gmail SMTP sai de produção. Email é canal de registro (acta, estado de cuenta, rendición), não de urgência | `NotificationChannel: email` · webhook bounce p/ inbox | Fila manual de reenvio; documento no portal M16 | Por milhar de envios (cotar). Risco: deliverability, domínio queimado por broadcast — separar transacional de comercial |
| **SMS** | ❌ Não existe | Só como último recurso p/ código de acesso/crítico sem WhatsApp, atrás do M74, com teto. Não é canal de comunicado | `NotificationChannel: sms` (opcional) | Chamada/portería | Por mensagem, o mais caro por unidade. Risco: custo e spam; uso estreito |
| **LiveKit** (citofonía, walkie, assembleia virtual, gravação) — M15/M65/M10 | ✅ Real: tokens, rooms, walkie, recording, webhooks (30 arquivos), SDK servidor, infra própria | Completar produto: chamada residente↔portería a partir da home DB-E/F com push M74, assembleia híbrida M10 (áudio/voto separado do vídeo), gravação com fluxo jurídico (aviso, retenção, acesso auditado), egress/clipe CCTV quando M71 pedir. Escala: SFU gerenciado × próprio = decisão por custo/operação pós-piloto | `contracts/` de calls existente · webhook LiveKit p/ inbox | Citófono físico existente; chamada telefônica registrada na minuta | Infra por minuto/banda (próprio) ou por minuto (gerenciado). Risco: qualidade em rede do conjunto, gravação sem base legal |
| **Google** (login, calendário, Drive) — M38 5% | ❌/⚠️ Docs e ADR-006/018, sem produto | Login social só se não enfraquecer MFA/papel; calendário = export ICS de obrigações/reservas antes de sync OAuth; Drive não substitui M16 (documento oficial fica no tenant) | OAuth atrás de porta `IdentityProvider`/`CalendarExport` | Email/senha+MFA (Better Auth real), ICS | Custo zero. Risco: escopo OAuth amplo, dado fora do tenant — escopo mínimo |

### 4.3 Edge, IoT, vídeo e acesso

| Integração | Estado atual | Plano | Contrato | Fallback | Custo / risco |
|---|---|---|---|---|---|
| **MQTT (Mosquitto) / gateway IoT** — M12/M68 | ⚠️ Broker+TLS no compose/infra, edge pairing/ingest HTTP; **nenhum cliente MQTT na API**, unlock sem publish/confirmação | Cliente MQTT na API (ou serviço bridge) com ACL por tenant/dispositivo, tópico versionado `gestiaph/v1/{coproperty}/{device}/…`, comando com ack/timeout, telemetria → evento M73, último-seen e saúde. Pentest MQTT antes de cliente real (handoff SEG já registrado) | `DeviceGateway` (command, telemetry) · `contracts/dispositivos.ts` | Ingest HTTP assinado do edge (já existe) p/ evento; operação manual registrada | Infra própria barata. Risco: **segurança física** — credencial de dispositivo vazada abre porta; rotação e revogação obrigatórias |
| **Câmeras / Frigate / MediaMTX** — M71 35% | ⚠️ Infra edge + pairing/enrollment/ingest + regras CCTV; sem cliente, clipes, LPR ou UI | UI de câmeras por espaço M67, evento pessoa/veículo → M21/M74, clipe sob demanda com retenção curta e acesso auditado, LPR visitante depois. Vídeo contínuo fica no edge | `CameraGateway` via edge · evento `seguridad.camara.evento.v1` | DVR/NVR existente do conjunto, sem integração, registrado como ativo M23 | Hardware edge + disco por conjunto. Risco: privacidade Ley 1581 (aviso, finalidade, retenção, quem vê), banda de upload |
| **Controle de acesso OEM** (torniquete, fechadura, biometria de terceiro, placa) — M12/M3 | ⚠️ Unlock enfileirado sem confirmação | Adaptador por OEM/protocolo (Wiegand/RS-485 via controlador, API local, MQTT) — **um OEM validado em bancada por vez**, catálogo de compatibilidade publicado p/ venda não prometer o que não conecta | `AccessController` (grant, revoke, open, event) | QR de visita + abertura manual do portero registrada (<60s) | Hardware do conjunto ou kit. Risco: suporte a parque heterogêneo; biometria = dado sensível, preferir QR/cartão no piloto |
| **RADIUS / Wi-Fi** — M70 | ✅ Real (authorize, credenciais de evento, FreeRADIUS, 14 testes) | Admin completo + equipamento real em piloto, SSID por área, credencial ligada a reserva/visita com expiração | `wifi-nas.ts` existe | Senha visitante manual na portería (já existe tela parcial) | Infra própria. Risco: abuso de rede do conjunto — limite por credencial e log |
| **Sensores** (água, bomba, energia, ambiente) — M68 5% | ❌ Catálogo sem driver/bancada | Piloto IOT-3: 2–3 tipos de sensor, driver MQTT/LoRaWAN via gateway, limiar por espaço, alerta→OT. Catálogo só cresce com bancada aprovada | Telemetria genérica `device_reading` + limiar | Inspeção manual registrada M11 | Sensor+gateway por conjunto. Risco: falso alarme mata confiança — debounce e severidade |

### 4.4 Documento, identidade e terceiros

| Integração | Estado atual | Plano | Contrato | Fallback | Custo / risco |
|---|---|---|---|---|---|
| **OCR / extração documental** — M48 5% | ❌ Provedor não escolhido (decisão pendente); bloqueada também por RADIAN | Extração assistida (IA-5): factura proveedor, póliza, certificado, documento de identidade p/ cadastro — sempre com tela de conferência lado a lado, confiança por campo e descarte/retenção definida. Começar por provedor com API e residência/termos aceitáveis p/ dado colombiano; avaliar modelo próprio só com volume | `OcrProvider` (extract, confidence) · `contracts/ocr.ts` | Digitação assistida com modelo; foto anexada M16 | Por página/documento (cotar). Risco: dado pessoal/fiscal sai do tenant — contrato, minimização, sem treino com dado do cliente |
| **Assinatura digital/eletrônica** (acta, contrato, poder, aprovação) — M36 45%, firma interna | ⚠️ Domínio interno `approvals-signature` + ADR-005; sem provedor externo; M36 sem rota de criar aprovação | Dois níveis: 1) assinatura eletrônica interna com trilha (quem, quando, hash do documento, IP/dispositivo, MFA) p/ aprovação/acta interna; 2) provedor externo certificado quando o ato exigir (poder p/ assembleia, contrato) — integração por API com webhook de estado. Criar aprovação (#536) é pré-requisito de produto | `SignatureProvider` (request, status, evidence) · `contracts/aprobaciones.ts` | Assinatura manuscrita digitalizada anexada + registro (valor probatório menor, declarado) | Por assinatura do provedor certificado (cotar). Risco: **jurídico** — nível de assinatura por tipo de ato exige asesor; não prometer "firma digital" genérica |
| **Mapas / geocodificação** | ❌ Não catalogado | Uso estreito: localização do conjunto, ronda/checkpoint M21, proveedor próximo (vitrine). Provedor com tiles/API e cache; endereço normalizado p/ directorio. Sem rastrear residente | `GeoProvider` (geocode, reverse) atrás de cache | Endereço texto + link externo de mapa | Por requisição após cota gratuita (cotar). Risco: custo por uso e privacidade de localização |
| **Armazenamento de objetos (SeaweedFS/S3)** | ✅ Infra no compose; recording LiveKit | Contrato interno único de objeto (documento M16, foto OT/pacote, clipe, export) com URL assinada curta, antivírus/quarentena de upload, retenção por tipo | `ObjectStore` interno | Disco local só em dev | Infra própria; S3 gerenciado se escala pedir. Risco: upload malicioso, link vazado |
| **OpenBot / MCP / agentes externos** — M42/M64 | ⚠️ Servidor MCP HTTP + plugin stdio; OAuth do plugin não funcional; UI mock | Um catálogo de tools em `contracts/agents.ts`, OAuth/PAT funcional ou rebaixar plugin a dev-only na doc, tools read-only primeiro (IA-1), escrita com grant+aprovação. Fim do mock: UI mostra agente real ou sai da nav | MCP sobre a mesma API/RBAC | Sem agente externo; copiloto interno | Custo de token do gateway IA. Risco: tool ampla = exfiltração cross-tenant; escopo mínimo e audit por chamada |
| **Centrais de risco / reporte de mora** | ❌ Só discussão (D-10/11, asesor) | Fora do piloto. Se entrar: base legal, autorização, devido processo e contestação antes de qualquer API | — | Cobrança interna Ley 2300 + acordo | Risco jurídico/reputacional alto |
| **Alcaldía / registro de copropiedad, SuperVigilancia, autoridades** | ❌ Sem módulo/fluxo (certificado de representação, licença de vigilância) | Registro documental + vencimento/alerta (como seguros); integração eletrônica com autoridade só se existir API pública real — não desenhar contra portal imaginário. Export PQRS p/ autoridade (lacuna M5) é arquivo, não API | Documento M16 + obrigação M44 | Trâmite manual registrado | Sem custo. Risco: prometer trâmite que é presencial/municipal e varia por cidade |

**Leitura do catálogo:** das ~24 integrações acima, 5 têm fronteira real e nenhuma está completa ponta a ponta com o módulo dono (Wompi sem intent/settlement é o exemplo). O gargalo não é escolher provedor — é M74, inbox/outbox, credencial por tenant, contrato em runtime e tela de estado. Quem inverter a ordem (assinar BSP/PT antes da espinha) compra custo fixo sem onde plugar.

---

## 5. M74 Notificações — espinha dorsal (spec executável resumida)

Estado: 25% fragmentado — Web Push VAPID real, announcements M6 (0094), email só auth, `contact-window` isolado; sem spec, sem preferência/template/fila/retry, sem WhatsApp/FCM/APNs, sem registro de entrega/leitura. Bloqueia M6 (entrega por canal), M54 (cobrança), M65 (push de chamada), M71 (alerta), M75 (alerta precoce), M3/M4 (visita/pacote), M10 (convocação), M44 (vencimento). **É o P0 de integração; tudo no §4.2 pluga aqui.**

### 5.1 Princípios

1. **Módulo nenhum envia mensagem.** Módulo emite evento de domínio (M73) ou pede notificação por API interna tipada; M74 decide canal, template, janela, consentimento, retry e registra entrega. Chamada direta a provedor fora do M74 é defeito de revisão.
2. **In-app é o canal de registro; externo é alcance.** Toda notificação nasce no centro in-app (sino em todos os shells) e é espelhada para push/WhatsApp/email conforme preferência e criticidade. Sem WhatsApp, o fato continua visível e auditável.
3. **Categoria manda na regra:** `transaccional` (visita, paquete, pago, código), `operativa` (PQRS, OT, vencimento, assembleia), `cobranza` (Ley 2300, log obrigatório), `comercial` (só opt-in explícito, nunca misturada com cobrança). Categoria errada = envio bloqueado.
4. **Consentimento por canal e por categoria**, com origem (app, portería, importação) e revogação imediata. Importar lista de telefones do Excel **não** é opt-in de WhatsApp comercial.
5. **Idempotência de ponta a ponta:** mesma intenção (evento + destinatário + template) não envia duas vezes, nem em retry, nem em replay de outbox.

### 5.2 Modelo de dados (migration própria na fila, após 0106/#514 e varredura #634; policies `TO gestiaph_app`)

| Tabela | Conteúdo essencial |
|---|---|
| `notification` | id, coproperty_id, recipient_person_id, categoria, template_key+versão, payload tipado (sem PII além do necessário), deep_link (shell/rota), prioridade, estado (`pending\|sent\|read\|expired`), origem (evento M73/módulo), idempotency_key unique, created/expires |
| `notification_delivery` | notification_id, canal (`in_app\|web_push\|whatsapp\|email\|sms\|fcm\|apns`), provedor, estado (`queued\|sent\|delivered\|read\|failed\|blocked`), motivo de bloqueio (janela/consentimento/teto), provider_message_id, tentativas, próximo retry, custo estimado |
| `notification_preference` | pessoa × categoria × canal (on/off), horário silencioso, idioma es-CO |
| `channel_identity` | pessoa × canal × destino (telefone E.164, email, push subscription, device token), verificado em, opt-in/out com origem e data |
| `notification_template` | chave, versão, categoria, canal, corpo es-CO com variáveis tipadas, estado de aprovação do provedor (WhatsApp), ativo |
| `contact_log` (M54) | append-only: todo contato de cobrança (tentado/bloqueado/enviado), janela aplicada, plantilla, resultado — grants só SELECT/INSERT p/ app |
| `integration_usage` | tenant, provedor, canal/unidade, quantidade, custo estimado, período — base de teto e pricing |
| `provider_config` | por copropiedad/administradora: provedor, credencial cifrada (referência), estado `ok\|degraded\|not_configured`, último erro/saúde |

Redis entra aqui ou sai: fila de entrega com retry/backoff/DLQ pode ser Postgres (jobs com `SKIP LOCKED`, padrão já no repo) no piloto — **recomendação: Postgres primeiro**, Redis só com evidência de volume; o que não pode é Redis no compose sem uso nem dono.

### 5.3 Fluxo

```text
Módulo ──evento M73 (outbox, mesma transação)──▶ Relay ──▶ M74 intake
M74: resolve destinatários (papel/unidad) → categoria → consentimento/preferência
     → janela (Ley 2300 se cobranza; silencioso se operativa/comercial)
     → teto de custo/tenant → cria notification + deliveries (idempotente)
     → workers por canal (retry exponencial, DLQ, circuit breaker por provedor)
     → webhook de estado do provedor (inbox) atualiza delivery
     → sino in-app (SSE/polling curto) + centro de notificações + deep-link
Falha de provedor: delivery failed + fallback de canal p/ crítico
     (WhatsApp→push/email; push→in-app destacado) + estado degraded no shell
```

Prioridades: `critica` (chamada citofonía, pânico, segurança — fura horário silencioso, nunca fura consentimento/Ley 2300), `alta` (visita/pacote/pago vencido), `normal` (PQRS, reserva, vencimento), `baja` (comunicado, encuesta). Digest diário opcional para `baja/normal` — administradora não quer 40 push, quer fila de exceções.

### 5.4 Contratos e API

- `packages/contracts/notificaciones.ts`: enums de categoria/canal/estado (fonte única p/ API, web e CHECKs), schemas de preferência, centro in-app, template.
- Leitura: `GET /v1/notifications` (cursor, não-lidas), `POST /v1/notifications/:id/read`, `GET/PUT /v1/notifications/preferences`, `POST /v1/notifications/channel-identities` (verificação de telefone/email).
- Admin: `GET /v1/admin/notifications/deliveries` (estado por canal, bloqueio, custo), templates e estado do provedor por copropiedad; plataforma DB-0: saúde/custo agregado por provedor sem conteúdo de mensagem.
- Interno (não HTTP público): `notify(intent)` tipado por template — payload validado por Zod do template; template sem schema não envia.
- Tempo real: SSE por shell para sino/evento operacional alimentado pelo outbox; polling curto só em DB-F como ponte (padrão já recomendado nos dashboards).

### 5.5 Templates iniciais es-CO (onda piloto)

Visita registrada/llegó, paquete recibido/recordatorio 72h, PQRS radicada/respuesta/vencimiento, cuota generada/pago confirmado/mora (cobranza, Ley 2300), reserva confirmada, convocatoria asamblea, aprobación pendiente (consejo), vencimiento póliza/certificado/contrato, OT asignada/cerrada, llamada perdida citofonía, código de acceso. Cada template: dono (módulo), categoria, variáveis, canal primário/fallback, texto aprovado — template é produto jurídico quando é cobrança, revisão FDE+asesor.

### 5.6 Aceite do núcleo M74 (sem WhatsApp ainda)

Sino + centro in-app em todos os shells; push web e email transacional ligados; preferência e opt-out funcionando; janela Ley 2300 bloqueando e logando; retry/DLQ provados por falha injetada; replay de evento não duplica; probe cross-tenant em todas as tabelas; seed com notificações demo por persona; métrica de entrega por canal no DB-0/DB-B; custo registrado. **Só então WhatsApp pluga como canal** — provedor novo entra em semanas, não em redesenho.

---

## 6. BFF por shell (contratos de dashboard e leitura)

Estado: 163 endpoints `/v1`, OpenAPI catalogado com ratchet, 27–28 módulos de contrato; mas KPI agregado **no cliente** sobre lista (admin baixa PQRS+SAC e conta no browser; plataforma conta sobre `limit=50`; portería monta histograma no cliente) e um único BFF real (`GET /v1/council/dashboard-summary`, com 3/4 widgets `null` honestos). Drift conhecido: `supervisor_seguridad` falta em `COPROPERTY_ROLE_IDS` e derruba o parse da sessão — correção P0 de horas, pré-requisito de qualquer BFF novo.

### 6.1 Padrão

```text
GET /v1/dashboards/{shell}/summary            → home do shell em 1 chamada
GET /v1/dashboards/{shell}/widgets/{widgetId} → drill/refresh de 1 widget
Envelope por widget: { widget_id, scope, value, currency?, as_of,
                       drilldown_href, state: ok|pending|unavailable, source }
```

- **Shells:** `plataforma` (DB-0), `administradora` (DB-A portfolio), `admin` (DB-B), `contador` (DB-C), `consejo` (DB-D), `residente` (DB-E), `porteria` (DB-F), `proveedor`, `profesional`. Rotas web em es-CO (`/administradora`, `/contador`) conforme congelado nos dashboards.
- **Grant no servidor** por (shell, widget, papel, escopo) — esconder na UI não é controle; `DashboardWidgetViewed/Denied` → M37/M34. DB-A nunca mistura lista nominal de conjuntos: agregado + drill-down que fixa copropiedad com banner (RN-2/RN-3 M14). RLS de portfolio é policy nova regra C, desenho SEG+DB.
- **Catálogo de widgets em código primeiro** (registry no servidor espelhando o registry de rotas da web), tipado em `packages/contracts/dashboards.ts`; motor M14 completo (tabelas shell/widget/grant/layout persistido, layout customizável) é fase 2, só com demanda real de customização.
- **Número vem de projector/agregação no servidor** (M75), com `as_of` e definição do catálogo de métricas; widget de integração mostra estado do adaptador, nunca número inventado; `null ≠ zero` (o consejo atual acerta nisso — generalizar).
- **Cache e tempo real:** summary com cache curto por (shell, escopo, papel) e invalidação por evento; SSE por shell para evento operacional (visita, paquete, PQRS vencida, incidente) via M73→M74; `staleTime` global de 30s não é estratégia de tempo real.
- **Busca global por shell** (Cmd-K, `ui/command.tsx` já existe sem uso): `GET /v1/dashboards/{shell}/search?q=` sobre rotas visíveis + entidades do escopo (unidad, persona, PQRS, documento), com o mesmo grant.

### 6.2 O que cada shell consome (e o que falta atrás)

| Shell | Summary v1 (widgets) | Falta atrás do BFF |
|---|---|---|
| DB-0 Plataforma | MRR/billing, clientes, onboarding, ops/health, custo de integração, estado Wompi/DIAN/WhatsApp | UI sobre M59–M63 (backend pronto); agregados de integração; `platform_roles` na UI (hoje booleano) |
| DB-A Administradora | Ranking de conjuntos, cartera/mora consolidada, PQRS vencendo, vencimentos legais, fila de exceções | **Tudo**: contexto portfolio na sessão, RLS portfolio, projectors cross-copropiedad sem misturar NIT/PUC |
| DB-B Admin PH | PQRS/SAC, reservas, tareas, portería/paquetes, cartera, pagos, comunicaciones | BFF aposenta agregação no cliente; contratos `cartera.ts`/`pagos.ts`/`comunicaciones.ts`/`asambleas.ts` |
| DB-C Contador | Libro, comprobantes, cola DIAN, cierre, exportes Siigo/Helisa | M13 persistido + `fiscal.ts`; PT p/ FE |
| DB-D Consejo | Aprovações, rendición, tesorería, transparencia | Preencher 3 widgets null (M32/M45), criar aprovação M36 |
| DB-E Residente | Saldo/pagar, visitas, paquetes, mis PQRS, encuestas, notificaciones | M8/M9/M3/M4/M5 operáveis; tela M17 (backend pronto); sino M74 |
| DB-F Portería | Visitas do turno, paquetes pendientes, incidentes, plantón | Transições M3/M4 (registrar/QR/check-in/entregar), polling/SSE |
| Proveedor/Profesional | Licitações/leads, perfil, documentos, reviews | Conta+papel de marketplace (M27 backend inteiro; M43 portal) |

Ordem: higiene de contrato (drift de papel, Zod em runtime) → BFF DB-B/DB-D provando o padrão → DB-0 sobre backend pronto → M74 sino em todos → DB-E/F operáveis → DB-A portfolio → DB-C com M13. BFF sem M74 avisa ninguém; M74 sem BFF não tem onde pousar — os dois são a mesma onda.

---

## 7. Épicos (dono, dependência, aceite)

Donos usam a carta do time (C assina; INT=Integrações/API, ARQ=Arquiteto, SD=System Designer, DB=Banco de Dados, SEG=Segurança, DP=Design Patterns, FDE=campo). Slot de migration = posição na fila viva confirmada no journal na hora de executar (0106 #514 → #659 → #634 ~0107 já ocupam a frente; épico com tabela entra depois, um turno por vez). Aceite é verificável; "funciona na demo" não é aceite.

### Onda 0 — higiene e espinha (sem provedor novo)

| Épico | Dono | Depende de | Aceite |
|---|---|---|---|
| **E-INT-01 Padrão de adaptador + inbox/outbox** (portas, `provider_config`, `integration_usage`, webhook inbox genérico, estado `ok\|degraded\|not_configured` no shell) | INT C + ARQ C | #634 regra C p/ tabela nova | Wompi e LiveKit migrados p/ o padrão sem regressão; replay de webhook provado; custo registrado; doc `docs/integrations/` única com estado real por integração |
| **E-INT-02 Contrato em runtime** (Zod parseado no handler, drift `supervisor_seguridad`, paridade de papéis, contratos faltantes M8/M9/M13/M74/dashboards) | INT + DP | — | Teste de paridade dos 18 papéis; rota nova sem schema falha no CI; web sem Zod local duplicado nas áreas tocadas |
| **E-INT-03 M74 núcleo** (§5.6: in-app, push web, email transacional, preferência, Ley 2300 log, retry/DLQ) | INT C + DB + SEG | M73 relay; migration na fila | Aceite §5.6 completo, incl. falha injetada e probe cross-tenant |
| **E-INT-04 BFF por shell fase 1** (DB-B/DB-D summary+widgets, envelope, grant servidor, fim da agregação no cliente) | INT + DP | E-INT-02; projectors mínimos | `/admin` e `/consejo` sem contar lista no browser; KPI igual entre telas; widget null honesto onde falta módulo |
| **E-INT-05 Email transacional de verdade** (provedor, SPF/DKIM/DMARC, bounce webhook, templates) | INT | E-INT-03 | Gmail SMTP fora de produção; bounce atualiza `channel_identity`; acta/estado de cuenta entregues com registro |

### Onda 1 — piloto vendável (dinheiro, canal, portería)

| Épico | Dono | Depende de | Aceite |
|---|---|---|---|
| **E-INT-06 WhatsApp oficial** (BSP, templates, opt-in, janela 24h, webhook estado, teto de custo) | INT C + FDE + SEG | E-INT-03; decisão número/BSP (§8) | Template utilidade aprovado; opt-out imediato provado; cobrança só dentro Ley 2300 com log; custo/conversa no DB-0; fallback in-app testado com provedor desligado |
| **E-INT-07 Wompi ponta a ponta** (criar intent de cargo M8, settlement→M8, credencial por NIT, tela pagar, conciliação M35) | INT + DB | M8 tabelas; E-INT-01 | Cuota→pago sandbox→aplicação→estado de cuenta→lançamento, idempotente em replay; credencial de um tenant não paga outro (probe) |
| **E-INT-08 Import/export Excel + Siigo/Helisa piloto** (motor de import dry-run, export período, amostra real do contador) | INT + FDE | M13 livro C1; amostra oficial | Contador do piloto importa export sem ajuste manual; import de cartera inicial com diff aprovado; erro por linha legível es-CO |
| **E-INT-09 LiveKit produto** (chamada home DB-E/F com push M74, assembleia híbrida, gravação com fluxo jurídico) | INT + SEG | E-INT-03 (push); M10 | Chamada toca no residente (PWA) ou cai p/ WhatsApp/telefone registrado; gravação com aviso/retenção/acesso auditado |
| **E-INT-10 MQTT/IoT confirmado** (cliente MQTT, ACL, ack de comando, saúde de dispositivo, pentest) | INT + SEG + FDE | Bancada 1 controlador + 1 sensor (IOT-1/3) | Abrir porta confirma ou falha honesto em <5s; credencial revogada não comanda; sensor de inundação gera OT+alerta em conjunto piloto |
| **E-INT-11 Câmeras UI+clipe** (espaço M67, evento→alerta, clipe sob demanda auditado) | INT + FDE | M71 edge; E-INT-03 | Portero/consejo vê evento e clipe com permissão; acesso registrado; retenção aplicada; sem vídeo contínuo na nuvem |
| **E-INT-12 IA assistida onda 1** (IA-2 triagem PQRS, IA-8 RAG regulamento, IA-18 mapeamento import, gateway IA com custo/PII/eval) | INT + ARQ + FDE | E-INT-02; M16 vigente; M34 audit p/ produção | Eval es-CO com critério numérico aprovado; citação obrigatória; custo/tenant com teto; kill-switch por tenant; humano aprova toda saída |

### Onda 2 — completar a administradora

| Épico | Dono | Depende de | Aceite |
|---|---|---|---|
| **E-INT-13 DIAN PT** (adaptador sandbox→prod, numeração, contingência, RADIAN/exógena export) | INT C + SEG | PT assinado (decisão Julio); M13 C1 | FE de zona comum em sandbox aceita; contingência provada; nenhum documento sem CUFE/estado; fila manual continua como fallback |
| **E-INT-14 Bre-B via provedor** (rail novo no intent, QR/chave, conciliação) | INT | Oferta B2B estável; decisão Julio | Pago Bre-B concilia igual a Wompi no M8/M35; chave nunca é de pessoa natural do admin |
| **E-INT-15 Assinatura externa certificada** (poder/contrato) + criar aprovação M36 | INT + SEG | #536; asesor define nível por ato | Poder de assembleia assinado e verificável; evidência arquivada M16; trilha completa em M34 |
| **E-INT-16 OCR documentos** (factura→CxP, póliza, certificado, conferência humana) | INT + FDE | Provedor escolhido (decisão Julio); M24/M26 | Precisão por campo medida em amostra real; nenhum lançamento sem confirmação; dado descartado conforme retenção |
| **E-INT-17 DB-A portfolio + projectors M75** (RLS portfolio, ranking, fila de exceções, métricas carteira) | ARQ C + DB + SEG + INT | E-INT-04; M8/M75 | Administradora vê 2+ conjuntos sem misturar lista nominal; drill-down auditado; número bate com DB-B do conjunto |
| **E-INT-18 Agente residente WhatsApp** (fluxos determinísticos + intenção livre, identidade, handoff) | INT + FDE + SEG | E-INT-06/07; M8 | Saldo/pagar/visita/paquete resolvidos sem humano em eval; identidade verificada; handoff com contexto; nenhuma resposta de saldo sem fonte M8 |
| **E-INT-19 Seguros/póliza+sinistro, PILA export, mapas** (registros+alertas, sem API de terceiro) | INT + SD | M26/M39; E-INT-03 | Alerta 60/30/15 de póliza; export novedades aceito pelo contador; sinistro como caso documentado |

### Onda 3 — diferenciação (só com piloto operando)

| Épico | Dono | Depende de | Aceite |
|---|---|---|---|
| **E-INT-20 Nativo + FCM/APNs + VoIP** (se decisão for nativo) | ARQ + INT | Decisão PWA×nativo do Julio | Push de chamada acorda app; lojas publicadas; mesmo BFF/M74, sem fork de regra |
| **E-INT-21 IA onda 2** (IA-1 copiloto leitura, IA-4 ata, IA-6 conciliação assistida, IA-9 anomalia) | INT + ARQ | Projectors, M10, M35, M34 | Eval por caso; proposta nunca executa dinheiro/jurídico; explicação e fonte em toda sugestão |
| **E-INT-22 IoT onda 2** (energia M50, parqueadero M56, ascensor OEM, LPR) | INT + FDE | Piloto IOT-1/3 provado; decisões M56–M58 | Cada sensor/OEM com bancada, kit, spare e runbook antes de vender |
| **E-INT-23 Benchmark opt-in + previsão recaudo** (DAD-3/4) | ARQ + SEG | 6+ meses dado real; opt-in | Coorte mínima anti-reidentificação; intervalo de previsão validado contra realizado |

Fora de épico, por veredito **NÃO**: Baileys em produção, agente autônomo que executa dinheiro/sanção, reconhecimento facial de residente no piloto, score de mora/reporte a centrais no piloto, folha/PILA própria, venda de dado de residente, scraping de home banking, sync viva Siigo/Helisa antes do export provado.

---

## 8. Decisões só do Julio (com recomendação)

| # | Decisão | Recomendação INT+ARQ |
|---|---|---|
| D-INT-1 | WhatsApp: BSP e titularidade do número (administradora × copropiedad × plataforma) | **Oficial via BSP, número da administradora** (é quem o residente conhece; copropiedad direta usa número próprio). Plataforma não empresta número — qualidade e opt-in são do dono da relação. Cotar 2 BSPs com template es-CO e suporte local |
| D-INT-2 | PT DIAN: assinar agora ou vender piloto com fila manual? | **Piloto com manual declarado + negociação PT em paralelo**; FE só é promessa depois de sandbox aceito. Não travar venda de cartera/assembleia por FE de zona comum |
| D-INT-3 | Bre-B no piloto? | **Não como trilho próprio**; intent agnóstico já, Bre-B via provedor quando oferta B2B amadurecer. PSE/Wompi cobrem o piloto |
| D-INT-4 | PWA × apps nativas (pendente da auditoria; decide FCM/APNs e citofonía móvel) | **PWA agora** (Web Push + WhatsApp p/ crítico), nativo pós-piloto com evidência de uso. Shell/BFF/M74 idênticos nos dois |
| D-INT-5 | Provedor OCR/IA e residência de dado | Provedor com API, **sem treino com dado do cliente**, retenção curta e contrato de tratamento Ley 1581; gateway interno permite trocar. Decidir com amostra real, não com demo do fornecedor |
| D-INT-6 | Runtime de agentes (OpenBot fork × plugin × MCP próprio) e UI `/agentes` mock | **MCP próprio sobre a API** como catálogo único; plugin vira cliente dele ou dev-only. UI mock sai da nav até mostrar agente real — demo não pode vender mock como produto |
| D-INT-7 | Redis: fila de verdade ou sai do compose? | **Postgres jobs no piloto, Redis fora** até volume provar; menos peça móvel no edge/nuvem |
| D-INT-8 | LiveKit próprio × gerenciado em escala | Próprio no piloto (já existe), reavaliar com custo/minuto e operação medidos no DB-0 |
| D-INT-9 | Custo de integração repassado como attach (WhatsApp, transação, OCR, assinatura) × incluído | **Attach transparente com teto incluído** por plano; `integration_usage` desde o dia 1 torna isso possível sem retrabalho |

---

## 9. Riscos que este blueprint não esconde

1. **Assinar provedor antes da espinha** (BSP/PT/OCR) cria custo fixo e pressão comercial para prometer o que não pluga. Ordem das ondas é a mitigação.
2. **WhatsApp mal usado queima o número** e a relação com o residente; categoria, opt-in e Ley 2300 são controle de produto, não burocracia.
3. **IoT sem bancada/kit/runbook** vira suporte de hardware em cada conjunto; catálogo de compatibilidade é documento comercial, não só técnico.
4. **IA sem eval/audit** alucina saldo, regulamento revogado ou ata errada — e o erro é da administradora perante o consejo. Humano no circuito até prova contrária medida.
5. **Credencial por tenant mal guardada** (Wompi/PT/WhatsApp/dispositivo) é o incidente que mata a confiança; cifragem, rotação, probe e pentest MQTT/webhook são parte do aceite, não fase posterior.
6. **Número divergente entre shells** (agregação no cliente, métrica sem dono) destrói a tese de transparência; BFF+projector+catálogo de métricas é a correção estrutural.

---

*Integrações/API C + Arquiteto de Soluções C — frente de blueprint, coordenação Lume. Documento de desenho a partir das fontes citadas no cabeçalho; nenhum código executado, nenhum PR aberto, nenhum provedor contratado. Preços de provedor são modelo de cobrança a cotar, não cotação. Normas citadas (Ley 675/2001, Ley 1581/2012, Ley 2300/2023) são referência de desenho, não assessoria jurídica — atos fiscais/jurídicos exigem asesor e contador do piloto.*

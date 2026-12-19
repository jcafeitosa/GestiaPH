# Dashi taskboard — GestiaPH (épicos do blueprint 06)

Fonte: `docs/desenhos/2026-12/blueprint/06-backlog-ondas.md`, tabelas formais de Onda 0 a 3.
Gerado por script a partir da fonte, não à mão. `verified: no` significa que ainda não foi checado contra a spec do módulo nem contra o código.
Extensões (seções fora das tabelas formais, a partir da linha 68 da fonte) **não estão nesta lista**; ver a seção no fim.

Total de épicos extraídos: 37. O README do blueprint diz 36 (com 11 na Onda 1); a linha B1.12 foi acrescentada depois da contagem do README ("novo, paridade 2026-12-12"). Decidido pelo advisor por delegação do usuário, 2026-12-16: vale 37; revogável pelo CTO.

| ID | Onda/seção | Dono | Escopo | Depende | Est. | Aceite | Spec | verified | fonte (linha) |
|---|---|---|---|---|---|---|---|---|---|
| B0.1 | Higiene catálogo/specs (Onda 0) | System Designer | Índice 77 módulos, M62/INT resolvidos, status ≥15 specs, specs M59–63/M72–74 | Organização repo | M | docs-check confere frontmatter; 77/77 com dono/onda | 01 §3 E-SD-01 | no · ref=yes (conferido 2026-12-16: seção existe) | 12 |
| B0.2 | Higiene papéis/UI (Onda 0) | Design Patterns | supervisor_seguridad, KPI/lib únicos, locales, tela M17, criar aprovação M36 | — | M | Paridade papéis testada; encuesta ponta a ponta | 05 §8 E1 | no · ref=yes | 13 |
| B0.3 | Helper RLS regra C (Onda 0) | Segurança+DB | Helper gera `TO gestiaph_app`, gate CI policy nova | — | S | Policy nova errada reprova CI | 02 §4 | no · ref=yes | 14 |
| B0.4 | Fila migrations (Onda 0) | Banco de Dados | #514 (0106) → #659 → #634 varredura | Liberação Julio (dada 12:18) | M | 17/17 cada; 0 policy TO public nova | 02 §5 | no · ref=yes | 15 |
| B0.5 | Fundação vínculos/papéis (Onda 0) | SD+DB+Segurança | Check papéis, desacoplar residente da gestão, management_membership, unit_link, 24 testes cross-papel | B0.4 | L | Traspaso não derruba residente; 24/24 testes | 02 §2/§7, 05 E3 | no · ref=yes | 16 |
| B0.6 | Audit log M34 (Onda 0) | Segurança+DB | audit_log persistido hash-chain | B0.5 | M | Quem/quando/antes/depois consultável | 02 §6 | no · ref=yes | 17 |
| B0.7 | Seed demo completo (Onda 0) | FDE+DP | Seed todos módulos c/ tabela, director/consejo/profissional, 2 conjuntos realistas | B0.5 | M | Demo sem SQL manual; seed idempotente | 02 §10 | no · ref=yes | 18 |
| B0.8 | Padrão módulo/BFF (Onda 0) | DP+Integrações | Padrão tela/contrato Zod runtime, BFF por shell, adaptador/inbox/outbox | — | M | KPI só via BFF; contrato parseado na API | 04 §0/§6, 05 §3 | no · ref=yes (conferido 2026-12-16: seção existe) | 19 |
| B1.1 | M74 notificações núcleo (Onda 1) | Integrações | In-app+push web+email, preferências, opt-in, templates es-CO; **WhatsApp via Baileys (D6, sem oficial)** c/ abstração de canal, confirmação leitura, chat | B0.5/B0.6 | L | Aviso chega c/ recibo; Ley 2300 imposto; sessão Baileys monitorada/fallback | 04 §5 | no · ref=yes | 24 |
| B1.2 | Plataforma sobre backend (Onda 1) | Arquiteto+DP | 10-12 telas API pronta, operar SaaS sem SQL | B0.8 | M | Operador sem SQL/curl | 05 §7.1 | no · ref=yes | 25 |
| B1.3 | Orçamento/cartera M8+M45 (Onda 1) | Banco de Dados | Presupuesto, liquidação coeficiente, aging, paz y salvo, fundo 1% | B0.5 | XL | Mês fecha sem Excel (c/ B1.4) | 03 E01 | no · ref=yes | 26 |
| B1.4 | Recaudo/conciliação M9+M35 (Onda 1) | Integrações | Intent pagamento, Wompi/PSE, conciliação, tesouraria | B1.3 | L | Cuota→pago→settlement sem duplicar | 03 E02 | no · ref=yes | 27 |
| B1.5 | Cobrança Ley 2300 M54 (Onda 1) | FDE | Régua, log contato, acordos | B1.1/B1.3 | M | Contato fora janela bloqueado | 03 E03 | no · ref=yes | 28 |
| B1.6 | Assembleia M10+M46 (Onda 1) | System Designer | Convocação, poder digital, quórum coeficiente, voto único, ata hash | B1.1, M36 | L | Assembleia real c/ ata publicada | 03 E04 | no · ref=yes | 29 |
| B1.7 | Rendição/aprovações M32+M36 (Onda 1) | System Designer | Rendição legível, aprovação conselho | B1.3/B1.4 | M | Conselho aprova na plataforma | 03 E05 | no · ref=yes | 30 |
| B1.8 | Portería/paqueteria M3+M4 (Onda 1) | FDE | Visita QR check-in, minuta digital, encomenda foto/assinatura, PIN staff | B1.1 | L | Visita <60s campo | 03 E15, 05 §7.4 | no · ref=yes | 31 |
| B1.9 | Residente operar+pagar (Onda 1) | SD+FDE | Inicio, pagar, visitas, paquetes, PQRS SLA, reservas | B1.1/B1.4 | L | Residente paga e registra visita | 05 E6/E8 | no · ref=yes | 32 |
| B1.10 | Administradora operativa (Onda 1) | SD+FDE | Semáforo L1, fila exceções, drill-down auditado, import xlsx Siigo | B0.5/B0.8 | L | Gerente 3–10 conjuntos sem cair em tela única | 05 §7.2 | no · ref=yes | 33 |
| B1.11 | IA assistida 1 (Onda 1) | Integrações+Arq | Triagem PQRS, RAG regulamento, mapeamento import, gateway custo/PII/eval | B0.6/B1.1 | M | Eval numérico; humano aprova saída | 04 §1 | no · ref=yes (conferido 2026-12-16: seção existe) | 34 |
| B1.12 | Paridade comercial/go-to-market (novo, paridade 2026-12-12) (Onda 1) | FDE+Design Patterns | Preço público por faixa, freemium/trial (D1), demo/capacitação/ajuda, migração assistida c/ importadores Siigo/SISCO/Helisa, suporte WhatsApp, SEO comparativo/llms.txt/calculadora, assembleia operada por evento, exportar dados ao sair | B1.6/B1.9/B1.10 | L | Preço publicado; trial→piloto medido; migração Excel real <14d; comparativo honesto publicado | paridade §5 | no · ref=manual | 35 |
| B2.1 | Contábil/DIAN M13+M47 (Onda 2) | Banco de Dados | PUC, journal, fecho, retenções/exógena, sync Siigo/Helisa, PT DIAN | B1.3/4 | XL | Contador fecha/exporta sem Excel paralelo | 03 E07 | no · ref=yes | 41 |
| B2.2 | Jurídico M22 (Onda 2) | FDE | Cobro jurídico, dossiê, advogado parceiro PC | B1.5 | L | Título executivo gerado | 03 E08 | no · ref=yes | 42 |
| B2.3 | Convivência M25 (Onda 2) | System Designer | Manual versionado, devido processo, sanção→charge | B1.3 | M | Sanção legítima auditável | 03 E09 | no · ref=yes | 43 |
| B2.4 | Seguros/patrimônio/preventivo (Onda 2) | System Designer | M26 póliza/sinistro, M23 inventário, agenda legal certificados, **manutenção preventiva completa M11+M23+M24+M44 (quadro Puerta Dorada: ativos, planos, cronograma programado/realizado/aplazado, OT c/ evidência, certificações, orçamento×real — spec `../manutencao/`)** | B1.1 | L→XL | Alerta 60/30/15 c/ certificado; cronograma anual gerado; realizado c/ foto <60s | 03 E10 + manutencao | no · ref=yes | 44 |
| B2.5 | SG-SST M76 (novo) (Onda 2) | FDE | Perigos, plano anual, exames/EPP, SST contratistas | M52/M43 | L | Plano anual operável | 03 E11 | no · ref=yes | 45 |
| B2.6 | Cumplimiento M77 (novo) (Onda 2) | Segurança | Alcaldía, SARLAFT triagem, RNBD, direitos Ley 1581 | B0.6 | M | Certificado e DSAR operáveis | 01 §2 | no · ref=yes | 46 |
| B2.7 | Censos/vida conjunto (Onda 2) | FDE | M18 mascotas/veículos/trasteos/obras, M56 parqueadero, M72 | B1.8 | L | Censo completo seed+real | 03 E12 | no · ref=yes | 47 |
| B2.8 | Traspaso/revisor (Onda 2) | System Designer | M31 entrega inventariada, revisor dictamen leitura | B2.1/B2.4 | M | Troca administradora sem trauma | 03 E13 | no · ref=yes | 48 |
| B2.9 | Pessoal sem folha (Onda 2) | Banco de Dados | M52 CRUD, M39 marcação, export novedades, credenciais vigilância, **pontuação de colaboradores (ledger contínuo no M52, sem módulo novo — ver seção abaixo) e catálogo de faltas (4 níveis, processo disciplinar no M52 — ver seção abaixo)** | #514 | L | Export nómina conferido; extrato de pontos explica 100% do saldo; falta grave/extremamente grave abre processo sem depender de faixa | 03 E14 + pontuacao + faltas | no · ref=yes | 49 |
| B2.10 | Administradora financeira+contador (Onda 2) | DB+Integrações | L1 financeiro, contador multi C1–C6 | B1.3/B2.1 | L | 12/12 L1; contador multi operável | 05 E9 | no · ref=yes | 50 |
| B2.11 | Profissional classe condomínio + marketplace fornecedores B2B (Onda 2) | SD+Segurança | Conta, engagement, M43 logado, contratos, verificação, **empresas fornecedoras de insumos e serviços (64 categorias, verificação V0–V3, catálogo comparável, RFQ/compra direta/contrato recorrente/coletiva L1, OC×recebimento QR×fatura DIAN, CxP sem custódia, SLA/glosa — spec `../marketplace/`)** | B0.5 | L→XL | Resultado licitação volta; doc vencido suspende; compra insumo e2e c/ match 3 vias | 05 E11 + marketplace | no · ref=yes | 51 |
| B2.12 | Segurança/emergências + check-points QR (Onda 2) | Integrações | M21 rondas/pânico, plano/brigada/simulacro, **check-points QR por equipe (95 tipos de ponto, 1 placa vários checklists, QR do ativo M11/M23 reusado, rondas offline anti-fraude proporcional, SLA/glosa fornecedor — spec `../checkpoints/`)** | B1.8/B2.7 | M→L | Simulacro registrado, ronda auditável, ponto <30s offline | 03 E16 + checkpoints | no · ref=yes | 52 |
| B3.1 | Marketplace classe residente (Onda 3) | Integrações+FDE | Vitrine, contratação, reputação/disputa sem custódia — **pagamento fora do app (D20, 2026-12-12) e sem comissão transacional (D23, Julio 2026-12-13): sem Wompi retenção nem checkout de terceiro; só dados de pagamento + comprovante + confirmação; monetização lead fee/assinatura fora do app** | B1.9/B2.11 | XL | e2e solicitar→avaliar; nenhum pagamento a terceiro no app | 05 §5/E13 (reconciliar) | no · ref=yes | 58 |
| B3.2 | Receita acessória (Onda 3) | FDE | M49–51 exploração zonas+IVA, seguros embedded, cobrança êxito | B2.1 | L | Attach declarado repartido | 03 E17 | no · ref=yes | 59 |
| B3.3 | IA/IoT onda 2 (Onda 3) | Integrações+Arq | Copiloto leitura, ata IA, conciliação assistida, energia/parqueadero/LPR | Piloto provado | XL | Eval por caso; bancada/kit/runbook IoT | 04 §7 | no · ref=yes (conferido 2026-12-16: seção existe) | 60 |
| B3.4 | Ambiental M78 + expansão (Onda 3) | System Designer | Resíduos/reciclagem, M20/M28/M29/M30, M33 SAC, M37/M75 | Onda 2 | L | Cobertura serviços 81/88 | 01 §2 | no · ref=yes | 61 |
| B3.5 | Motor dashboard M14 (Onda 3) | Arquiteto | Layout/grants (só c/ demanda ≥3 administradoras) | B0.8 | L | Customização sem quebrar BFF | 05 §1 | no · ref=yes | 62 |

## Extensões (seções de prosa do blueprint 06, linha 68 em diante)

Estas seções não são tabelas de épicos. Cada linha abaixo registra a seção, a linha de origem e os identificadores de épico que ela cita. **Não são épicos novos nem verificados**: `verified: no` para todas.

| seção | linha | épicos citados | verified |
|---|---|---|---|
| Extensões de paridade competitiva (2026-12-12, matriz 79 funcionalidades) | 68 | B1.11, B1.3, B1.4, B1.6, B1.8, B1.9, B2.1, B2.10, B2.11, B2.12, B2.4, B2.7, B2.9, B3.1, B3.3, B3.4 | no |
| Manutenção preventiva (2026-12-12, foto Puerta Dorada Cristalina) | 83 | B2.4, E-MAN-1 | no |
| Check-points QR por equipe (2026-12-12, ordem do Julio) | 92 | B2.12, E-CP-1 | no |
| Marketplace de fornecedores B2B — insumos e serviços (2026-12-12, ordem do Julio) | 104 | B2.11, B3.1, E-MKT-1 | no |
| Pontuação de colaboradores (2026-12-12, pergunta direta do Julio) | 125 | B2.9, E-PUN-1 | no |
| Catálogo de faltas e processo disciplinar (2026-12-12, ordem do Julio) | 145 | B2.9, E-FAL-1 | no |
| Contestação de pontos e avaliação do responsável (2026-12-12, ordem do Julio) | 173 | B2.9, E-CON-1 | no |
| Autonomia do agente — salvaguardas e policy engine (2026-12-12, frente 3/3) | 195 | B0.6, B1.11, E-AUT-1, E-AUT-3, E-AUT-5 | no |
| Cobrança a residentes — cuota fija e cuota variable por costos (2026-12-12) | 233 | B1.3, B1.4, E-COB-1 | no |
| Parcerias, permuta e contrapartidas em contratos (2026-12-12, ordem do Julio) | 267 | B1.3, B2.1, B2.11, E-PAR-1 | no |
| Inadimplência — gestão de mora (2026-12-12, ordem do Julio 14:22 -05) | 300 | B1.1, B1.3, B1.4, B1.5, B2.2, E-MOR-1 | no |
| Cobertura total — varredura de ecossistema (2026-12-12, diretriz Julio 14:27/14:29 -05) | 333 | B0.1, B0.8, B1.3, E-MOR-10, E-MOR-11, E-MOR-12, E-MOR-13, E-MOR-14, E-MOR-15, E-MOR-16, E-MOR-9 | no |
| Ocupação e vínculos — proprietários × inquilinos (2026-12-12, ordem do Julio 14:31/14:35 -05) | 378 | B2.7, B3.1, E-AIR-02, E-FUN-01, E-FUN-06, E-FUN-11 | no |
| SAC canal único (D21, 2026-12-12) | 581 | B1.10, B1.9, B3.4 | no |

## Achados de integração e testes (2026-12-17)

Fonte: suíte completa da API no banco limpo com cluster Compose (7.140 pass, 0 fail, 24 skip, 1 todo), matriz `docs/desenhos/2026-12/blueprint/08-matriz-integracoes.md` e QA de spec.

| Item | Tipo | Evidência | Dono | verified |
| --- | --- | --- | --- | --- |
| Rodar os 24 testes pulados de integração real: broker MQTT TLS (M12 RN-1 e G-TENANT), NATS, S3 compatível, role de login e M43 superuser | teste | skip em `in-net-suite4.log`: exigem serviços não provisionados na suíte padrão | DevSecOps + QA | no |
| Resolver `todo` "batch-by-unit denies director" (M1 gap conhecido) | teste | `read-roles`/route auth todo "KNOWN GAP" | SD | no |
| Ligar 344 eventos órfãos (de 361) a consumidores reais, por emissor | integração | `docs/desenhos/2026-12/blueprint/08-matriz-integracoes.md` | Arquiteto + Integrações | no |
| Corrigir drift de status: cabeçalhos M8, M10, M33, M34, M36 (`completo · 100%`) alinhados ao índice em 2026-12-17; linhas de matriz de permissão marcadas `implementado` sem rota (M8, M10, M34) seguem para revisão | spec | matriz, achados 1 a 4 | Arquiteto | partial |
| M2: 17 itens faltantes no template; RN sem ID `M2-R<nnn>`; RN-2, RN-8, RN-9, RN-11, RN-12 sem teste | spec | QA de spec (agente qa-spec, 2026-12-17) | SD | no |
| M65: §10 a §15 ausentes; D-LK-8 citado e não definido; drift de webhook/gravação | spec | QA de spec | SD | no |
| Nomes de evento divergentes (spec `policy.*`/`sign.*` vs código `insurance.policy.*.v1`/`governance.approval.*.v1`) | integração | matriz, achado 5 | Arquiteto | no |
| M33 SAC: rotas e handlers existem (`operations/handlers.ts`); achado de "sem código" retirado em 2026-12-17 | módulo | matriz, achado 4 | Integrações | yes |
| OpenAPI: check em dia; lint 0 erro / 141 avisos (fora da M1) | openapi | `bun run openapi:check` e `openapi:lint` | API | yes |
| Rotas públicas: todas no OpenAPI; `/v1/status/summary` oculta de propósito (`detail.hide`) | openapi | `app.ts:683` | API | yes |
M18-1: MoveRequest com solicitud, aprovacao e cupo diario, com RLS (E1 ext.; depende de G-TENANT e D-1).
M18-2: QR de mudança validado em portaria via M3-2 (E1 ext.; depende de M3-2 e G-HW-OEM).
M73-1: Event store schema + outbox relay + event catalog, migration no slot da fila); M73-2 UI admin (visualizacao de eventos, filtros por produtor, estado consumidor); M73-3 integracao M74/M75 (relay configuracao, consumo de eventos); M73-4 migracao RLS policies TO gestiaph_app em todas tabelas. Seed demo: eventos demo es-CO (sem PII real) no tenant demo, no mesmo PR do nucleo.
M74-1: nucleo (request/delivery/preference/template + push/email sobre relay M73, migration no slot da fila); M74-2: worker Baileys + sesion QR + anti-ban + fallback; M74-3: UI admin (sessoes, entregas, templates) y preferencias del residente; M74-4: FCM/APNs quando houver app. Seed demo: preferencias + template + entrega de ejemplo en el tenant demo, en el mismo PR del nucleo.
M74-1: nucleo (request/delivery/preference/template + push/email sobre relay M73, migration no slot da fila); M74-2: worker Baileys + sesion QR + anti-ban + fallback; M74-3: UI admin (sessoes, entregas, templates) y preferencias del residente; M74-4: FCM/APNs quando houver app. Seed demo: preferencias + template + entrega de ejemplo en el tenant demo, en el mismo PR do nucleo.
M20-1: Script de teste para validação de cupo diario RN-1; dois pedidos concorrentes com um único lugar: apenas um passa.
M21-1: Solicitacao fora do cupo diario responde 409 e nao cria registro; dois pedidos concorrentes com um unico lugar: apenas um passa.
M22-1: Autonomia do agente — salvaguardas e policy engine (frente 3/3); Politics D-AUT-1, D-AUT-3, D-AUT-5; Politics B0.6.
M25-1: Solicitacao em data de blackout e rejeitada.
M27-1: M73-1 nucleo (event store schema + outbox relay + event catalog, migration no slot da fila); M73-2 UI admin (visualização de eventos, filtros por produtor, estado consumidor); M73-3 integracao M74/M75 (relay configuracao, consumo de eventos); M73-4 migracao RLS policies TO gestiaph_app em todas tabelas.
M29-1: Script de teste para validacao de broadcast ADN; mesma Idempotency-Key nao cria duas broadcast; mesma chave com payload diferente retorna 409.
M30-1: Script de teste para validacao de broadcast ADN; mesma Idempotency-Key nao cria duas broadcast; mesma chave com payload diferente retorna 409.
M31-1: Script de testes para migracao de administrativa; check de change de administradora; validacao de conflito de IDs.
M32-1: Script de testes para rendicao de licitacoes; validacao de campos Obrigatorios; check de conflitos de IDs.
M33-1: Script de testes para SAC multinivel; validacao de flow L0>L1>L2; teste cross-tenant Postgres; 9 testes.
M34-1: Script de testes para compliance e pista de auditoria; validacao de hash-chain no audit_log; Politica D-M34-1 a D-M34-11.
M35-1: Script de testes para financas y conciliacion multicapa; validacao de campos de reconcilia; teste de drift de status.
M36-1: Script de testes para firma y aprobaciones; validacion de firmas digitales; check de politicas D-36.
M37-1: Script de testes para auditoria de uso, observabilidade e dashboards; validacao de metricas de monitoramento; Politica D-37.
M38-1: Script de testes para Google Workspace L1/L2; validacao de integracao de APIs Google; Politica D-38.
M39-1: Script de testes para asistencia laboral; validacao de marcacao de ponto; Politica D-39.
M40-1: Script de testes para escritorio; validacao de configuracao de espaco de trabalho; Politica D-40.
M42-1: Script de testes para Agent OS plataforma; validacao de funcionalidades GAOS; Politica D-42.
M43-1: Script de testes para portal proveedor; validacao de rotas /v1/portal-proveedor; Politica D-43.
M44-1: Script de testes para calendario de obligaciones; validacao de campos de agenda; Politica D-44.
M45-1: Script de testes para tesoreria conselho; validacao de campos de reconcilia; Politica D-45.
M46-1: Script de testes para secretaria assembleia; validacao de campos de votacao; Politica D-46.
M47-1: Script de testes para ERP Siigo Helisa; validacao de integracao; Politica D-47.
M48-1: Script de testes para OCR faturas; validacao de reconhecimento; Politica D-48.
M49-1: Script de testes para concessoes auto-servico; validacao de campos; Politica D-49.
M50-1: Script de testes para infraestrutura energia telecom; validacao de campos; Politica D-50.
M51-1: Script de testes para locacao espacos ociosos; validacao de campos; Politica D-51.
M52-1: Script de testes para equipo operativo; validacao de campos; Politica D-52.
M53-1: Script de testes para anti-fraude; validacao de campos; Politica D-53.
M59-1: Script de testes para administracao clientes L0; validacao de flow L0>L1>L2; Politica D-59.
M60-1: Script de testes para facturacao SaaS L0; validacao de campos; Politica D-60.
M61-1: Script de testes para vendas CRM L0; validacao de campos; Politica D-61.
M62-1: Script de testes para onboarding clientes L0; validacao de flow onboarding; Politica D-62.
M63-1: Script de testes para operacoes plataforma L0; validacao de flow; Politica D-63.
M64-1: Script de testes para barramento agentes; validacao de flow; Politica D-64.
M65-1: Script de testes para comunicacao tempo real Livekit; validacao de flow; Politica D-65.
M72-1: Script de testes para trabalhadores por unidade; validacao de flow; Politica D-72.
M75-1: Script de testes para SG-SST; validacao de campos D-75; Politica D-75.
M76-1: Script de testes para SG-SST; validacao de campos D-76; Politica D-76.
M77-1: Script de testes para cumplimiento registral; validacao de fields; Politica D-77.
M78-1: Script de testes para gestao ambiental; validacao de campos D-78; Politica D-78.
M79-1: Script de testes para ocupacao y vinculos; validacion de fields D-79; Politica D-79.

## Contrato de spec_ready (2026-12-17)

Checagem: [spec-ready-2026-12-17.md](../docs/desenhos/2026-12/blueprint/anexos/spec-ready-2026-12-17.md). Resultado: 0/66 specs (anexos excluídos) passam no contrato do template, já no HEAD.

- Falha em todas: nenhuma spec tem IDs `M<n>-R<nnn>`. O M2 em disco não tem RN, backlog nem AC no formato do template, apesar do relato de reescrita. Verificado em 2026-12-17.
- M1: passa frontmatter e seções; falha só por falta de IDs `M1-R<nnn>` (o texto usa `RN-1..RN-14`). Decisão: IDs novos como alias ao lado de `RN-n`, sem renomear texto, testes nem citações do M10.
- Pendente: aplicar o template de forma reprodutível, uma onda por vez, cada spec com crítico antes de aceitar.
- Pendente: M65 foi revertido ao HEAD às 07:04 por outra sessão ("GestiaPH especificações e M65 pendente", 1ccfb2). Dono a definir.

## Fechamento de pendências (2026-12-17)

| Item | Estado | Evidência |
| --- | --- | --- |
| Crítico da matriz 08 | feito: BLOQUEADA | Relatório do crítico; cabeçalho da matriz atualizado |
| D-EV-1 nos módulos da matriz | parcial | M36 §7: `document.signing.completed` marcado como não emitido; `governance.approval.created.v1` incluído. M8, M10 e M33 já estão como planejados na §7; M34 §7 não tem status (corrigido pelo crítico), e as declarações de sessão de suporte e break-glass foram corrigidas em 2026-12-17 |
| Frontmatter das specs | feito | `sync-frontmatter` alinhou 67 specs ao índice; gates verdes; decisão em 07-decisoes.md |
| M1 decisões D-M1-5/6/7 | feito | Restauradas em §11 com código de suporte |
| Scratch DB no host | feito | `gestiaph_openapi_test` removido, confirmado 0 |
| Runner da suíte no repo | feito | `scripts/run-api-tests-gestiaph-stack.sh` (sintaxe ok, sem credencial literal) |
| Reescrita das specs para `M<n>-R<nnn>` | pendente | 0/66 passam; exige conteúdo de RN por módulo e revisão do crítico por onda |
| Matriz 08 regerada | feito; crítico em revisão | `scripts/event-matrix.mjs` (v4 (análise de sintaxe): 27 emissores, 7 nomes divergentes, 195 sem emissão localizada de 229 linhas; 45 emitidos sem declaração; v1 a v3 reprovadas pelo crítico) |
| M65 §11 com anexo | pendente | M65 atual não tem §11 numerada; decisão D-M65-1 mantém versão atual |
| Campo `verified` do taskboard | pendente | só marcar com evidência por item; a maioria segue `no` |
| `mt-*` e `gestiaph_test` no stack | registrar | usuários MQTT provisionados e banco de teste no stack padrão, sem senhas no repo |

## Evidência da revisão final (2026-12-17)

| Item | Tipo | Evidência | Dono | verified |
| --- | --- | --- | --- | --- |
| Suíte completa da API no stack padrão do OrbStack: 7163 pass, 1 todo (gap `batch-by-unit`), 0 fail; sem linha de skip no log | teste | `docs/desenhos/2026-12/blueprint/anexos/evidencia-suite-api-2026-12-17.md`; runner `scripts/run-api-tests-gestiaph-stack.sh` | API | yes |
| Alias `M<n>-R<nnn>` em definições de RN das specs; verificação de que é puramente aditivo (0 alterações não aditivas) | spec | `scripts/spec-rn-alias.mjs`, `scripts/spec-rn-alias-verify.mjs` | SD | yes |
| Pendência de produto onde a spec não define RN: M65 (sem RN e sem §10–§15) | spec | M65 §9, `dono: ARQ` | ARQ | yes |
| Decisões D-EV-1 corrigidas: M36 (`governance.approval.created.v1` com payload e consumidores do código), M34 (`access.support_session.*`, `access.break_glass.read.v1`), M33 (nomes do código) | integração | `governance/store.ts:244`, `platform/sac-l0.ts:17`, `platform/handlers.ts:166` | Integrações | yes |
| Matriz 08 v4 regerada por script (duas camadas, sem comentários); revisão do crítico da v4: FAIL | integração | `scripts/event-matrix.mjs`; `08-matriz-integracoes.md` | Arquiteto | no |
| Consumidores de evento classificados um a um (hoje só ficam em \"referenciado\") | integração | limite declarado em 08 | Integrações | no |
| Template completo (tabela de RN com 10 colunas, IDs de AC, backlog `M<n>-B<nnn>`) em todas as specs | spec | `scripts/spec-template-conformance.mjs`: 0/66 passam. `spec-ready` mede só presença de ID de RN (65/66) | SD | no |
| Campo `verified` dos epics de §1 (37 linhas) | processo | apenas as linhas acima têm evidência nesta sessão | Arquiteto | no |

## Observação de integridade (2026-12-17, 07:36)

- Todas as specs de módulo foram reescritas em 07:36:47 (campos `estado`/`completude` do frontmatter voltaram a `auditado`/100). Os aliases de RN continuam presentes e o conteúdo não bate com o HEAD, então não foi `git checkout`. Autor da escrita não identificado: nenhum processo de spec está ativo. Gate `docs-check` vermelho por essa causa, não pela matriz (0 erros da matriz). Ação pendente do CTO: identificar a sessão ou processo que escreve nas specs.

## Divergências semânticas entre spec e código (2026-12-17, da matriz v5)

Nomes que se parecem mas não casam por texto. Cada um é decisão de dono do módulo, não correção automática.

| Módulo | Spec declara | Código emite | Dono | verified |
| --- | --- | --- | --- | --- |
| M9 | `payment.settled` | `finance.payment.confirmed` (`payments/settlement.ts:206`) | Integrações | no |
| M24 | `vendor.status_unblocked` | sem emissão localizada (desbloqueio pode usar `vendor.status.changed.v1`) | SD | no |
| M19 | `ai.kill_switch.activated.v1` | `ai.kill_switch.changed` (`agent-os/service.ts:1273`) | Arquiteto | no |
| M53 | `fraud.kill_switch.changed.v1` | sem emissão localizada | Segurança | no |

## Verificação da matriz de eventos v6 (2026-12-17)

Histórico: a v5 foi reprovada pelo crítico em três verificações (cabeçalho impreciso; regra de `collectEmit` descrita de forma falsa; fixtures). A v6 revisão 2 foi reprovada pelo crítico em 11 itens (`none` descartado sem listagem; bullets da §7 não lidos; direção `consumes` tratada como emissão; contadores que diziam "linhas" e contavam entradas; afirmações sobre M2, M36–M38 e cobertura). A revisão 3 corrige esses pontos. Nenhuma revisão foi aprovada pelo crítico. A matriz **não está verificada**.

| Item | Status | verified |
| --- | --- | --- |
| Regra de `collectEmit` (conta `type`/`topic` só em evento ou contêiner) | corrigida no script (v6 rev1) | no |
| Regressões causadas pela correção: `appendParcelDomainEvents` não reconhecido; ternário em constante não resolvido (`mainType` em `store.ts:1917`, que emite `porteria.parcel.notified/delivered/returned` em `store.ts:1922`, sem declaração) | corrigidas no script (v6 rev2); o crítico confirmou o ternário | no |
| Regra de auditoria: `appendAuditEntry(db.insert({type}))` contava `type` como emissor pela chamada mais próxima | corrigida na rev3 (auditoria acima, sem emissão entre); saída do repositório idêntica antes e depois da troca | no |
| Parser da §7 lia só tabelas com crase. 15 linhas de M1, M2 e M34 (reescritas sem crase pelo workflow da Onda 0) ficavam fora sem aviso | corrigido: tabelas com ou sem crase, bullets, separadores `/`, `,`, `·` e PascalCase; o que não vira evento aparece no fim | no |
| `none` era descartado sem listagem (M2:265) | corrigido na rev3: listado como "linha sem evento" | no |
| Bullets com nome de evento na §7 (M12, M20, M30, M33, M41, M54–M58 e outros) não eram lidos | corrigido na rev3 | no |
| Linha com direção `consumes` (M34, `act.blocked`) contava como emissão sem produtor | corrigido na rev3: "consumidor declarado (não classificado)" | no |
| Abreviações expandidas (ex.: `ads.campaign.finished.v1` de M29; `dian.supplier_invoice.matched` de M13; `unit_worker.payout_destination.revoked.v1` de M72) | expansão listada no fim da matriz; dono do módulo deve conferir | no |
| Tópicos MQTT (`gestiaph/...`) e células de direção de M9 não são eventos de domínio | listados à parte no fim da matriz | no |
| Fixture de 8 casos (`scratchpad/v6/root/apps/api/src/fixture.ts`) confirma a regra da rev3: `f.six`, `g.seven`, `h.eight` contam; `a.one`, `b.two`, `c.three`, `d.four` e `e.five` não | verificado no fixture; `e.five` deixou de contar pela regra nova | no |
| Revisão do crítico da matriz: 11 itens reprovados na revisão 2 | reverificação da rev3 pendente | no |
| Frontmatter de M36, M37 e M38 voltou a `estado: auditado` e `completude: 100` (mtime 08:18:10). Sincronizado ao índice (`parcial` 55, `parcial` 30, `planejado` 5); backup em `scratchpad/specs-before-frontmatter-2026-12-17-v6` | corrigido; autor do rewrite não identificado (CTO) | no |
| Arquivos de spec novos e não rastreados, sem linha no índice, com `estado: auditado` e `completude: 100`: M41 (08:19), M54 (08:22), M55 (08:25), M56 (08:27), M58 (08:31) e M57 (08:33). Números colidem com as propostas do índice. Nenhum agente desta sessão nem do workflow os referencia nos transcritos. `docs-check` está vermelho por eles (órfãos e links quebrados para `docs/product/decisoes.md`) | pendente: decisão do CTO (manter, mover ou remover); não apagados | no |
| M2: o frontmatter tem um bloco só, mas mistura chaves de template com chaves do índice: `status: vigente` (linha 6) e `estado: parcial` (linha 22); `owner_role: "SD-C"` (linha 11) e `dono: SD` (linha 24). Conflito de conceito, não de bloco duplicado | pendente: escolher um padrão após o workflow `wf_b5f80d97-e3e` terminar | no |
| Cobertura: 78 módulos no índice; 66 com spec rastreada em `docs/specs/modulos`, mais os 6 arquivos não rastreados da linha acima; 10 só com proposta (M54–M56 e M66–M71 e M75, menos M57 e M58, que agora têm arquivo); M41 riscado no índice e "número aposentado" em `docs/specs/modulos/README.md:86`; reservar ou remover pendente (M40 Q-4) | pendência aberta | no |
| Pendência de decisão para o CEO e o dono: (a) se consumidores (`consumes`) entram na matriz como evento declarado; (b) se bullets de §7 são declarações; (c) se `type` dentro de chamada de auditoria com emissão no meio é auditoria (regra da rev3) | pendente | no |

## Onda 0: conversão de M1, M2 e M34 ao template (2026-12-17): FAIL, revertida

Workflow `wf_b5f80d97-e3e`: 18 agentes, 2 rodadas de QA e crítico por módulo. Resultado: M1 FAIL (17 falhas), M2 FAIL (16), M34 FAIL (16). Nenhum módulo passou no critério de aceite. Pela regra de duas rodadas, não há terceira rodada automática.

Falhas que o crítico registrou (não são formatação):
- M1: semântica de bloqueio de M1-Q02 e M1-Q03 alterada em relação ao backup; dependências D-M1-1, D-M1-2 e D-6 removidas de M1-B003 e M1-B006; D-5 com estado `applied` contradizendo o texto da linha; citação de US-1 apontando para trecho que não contém o texto citado; coeficiente sem a validação transacional RN-2; mitigação de risco 5 perdida; M1-R004 com teste que cobre outra regra; T-1 a T-15 sem "defeito que pega"; citações de `service.test.ts` com linha desatualizada.
- M2 e M34: falhas do mesmo tipo (fidelidade ao conteúdo anterior e citações), 16 a 17 cada.

Ação tomada: M1, M2 e M34 restaurados byte a byte do backup de antes do workflow (`scratchpad/onda0-backup-2026-12-17/`). As versões convertidas foram guardadas em `scratchpad/onda0-converted-FAILED-2026-12-17/` para a próxima tentativa, sem uso como estado do repositório. O gate `docs-check` não aponta erro nesses três arquivos.

Próxima tentativa: converter um módulo por vez, com regra explícita de não alterar semântica de bloqueio, dependências nem citações sem fonte, e com o critério de fidelidade do crítico antes da escrita. | pendente | no

## Escritor externo de specs de módulo (2026-12-17, atualização)

Arquivos não rastreados em `docs/specs/modulos`, todos com `estado: auditado` e `completude: 100`, criados depois da sessão começar: M41 (08:19:58), M54 (08:22:30), M55 (08:25:08), M56 (08:27:13), M58 (08:31:51), M57 (08:33:36), M66 (08:36:38), M67 (08:38:39), M68 (08:41:01), M69 (08:43:47). São 10, e a lista cresceu durante a sessão.

Verificação: nenhum subagente desta sessão gravou esses nomes. A busca por Write e Edit em todos os transcritos mostra que as gravações em `docs/specs/modulos` são de M1, M2, M34 (Onda 0) e de um agente anterior em M65. Os dois workflows de inventário e de conversão não chamaram nenhuma ferramenta de escrita nesses arquivos. O crítico é só leitura. A origem é um processo ou sessão externa, não identificada. | pendente: decisão do CTO e identificação do processo que escreve | no

## Revisão 4 da matriz de eventos (2026-12-17)

O crítico (agente a63be02315e423e6d) reprovou a revisão 3 nos itens 1, 2, 3, 5 e 7. Estado de cada item após a revisão 4:

| Item do crítico | Correção na revisão 4 | Estado |
|---|---|---|
| 1. script (linhas de direção sem motivo; links; walkNode; auditoria) | motivo explícito nas linhas de direção; links saem de todas as listas; definição de constante com chamada é percorrida (caso `y.two`: agora emissor); `type`/`topic` de auditoria não vira referência (caso `a.one`/`b.two`: agora sem emissão localizada) | corrigido; crítico rev4 pendente |
| 2. corpo do documento = saída do script | corpo regenerado a partir de entrada congelada (sha256 `2daced6fcdefe142`, 76 arquivos) | corrigido; crítico rev4 pendente |
| 3. números do cabeçalho | cabeçalho reescrito sem números de execuções antigas; números vêm da saída | corrigido |
| 5. linhas "sem nome de evento" | M2 `none`: a linha não existe mais em M2 (a revisão 3 listava uma linha já removida); M27 `event_store.event_id`: coluna de tabela (pgTable), agora listada como referência de banco | corrigido |
| 7. taskboard | correções abaixo | corrigido aqui |

Correções às linhas da verificação v6 que o crítico desmentiu:
- "none em M2:265": obsoleta. A linha não existe mais.
- "M34 act.blocked consumes": `M34-compliance.md:164` agora é `| act.blocked | M53 | M34 (registro), M36 |`, sem `consumes`. Não é consumidor declarado.
- "6 não rastreados": são 13 em `docs/specs/modulos` (agora): M41, M54, M55, M56, M57, M58, M66, M67, M68, M69, M70, M71, M75. Eram 10 no congelamento (M41, M54–M58, M66–M69); M70 e M71 apareceram depois dele, e M75 depois das 08:52.
- "66 rastreados e 10 só com proposta" (anexo de cobertura): errado. `git ls-files` lista 67 `M*.md` rastreados em `docs/specs/modulos`, incluindo o anexo `M1-anexo-alta-copropiedad-catalogo.md` (sem anexo, são 66). M66, M67 e M68 têm arquivo lá (não rastreado). Anexo a corrigir.
- "M41 riscado em `docs/modulos/README.md`": não encontrado. Correção: o índice tem `~~M41~~` riscado nas linhas 64, 86, 102, 112 e 131. O que não bate é `docs/specs/modulos/README.md:86` ("M41 não existe"), porque existe o arquivo M41 (não rastreado).

Matriz, números do snapshot (revisão 4, saída em `docs/desenhos/2026-12/blueprint/08-matriz-integracoes.md`): 395 entradas de §7 (contadas por nome); 377 nomes distintos; 103 linhas sem nome de evento; 38 emissores; 1 nome divergente; 0 referenciado; 356 sem emissão localizada; 0 consumidor declarado; 40 emitidos sem declaração (35 confirmados e 5 de chave dinâmica). Conferência: 38 + 1 + 0 + 356 = 395. Os números de 402 e 384 são da árvore viva (comparação com a revisão 3) e não entram no documento. Não verificado pelo crítico até agora.

Inventário dos 78 módulos (workflow wf_39e831c1-957): crítico reprovou (FAIL, 9 itens). Não aceito. Causa verificada: o inventário leu os arquivos da Onda 0 enquanto estavam convertidos e reprovados. Os números de M1 (26 RN, 35 AC, 16 backlog), M2 (22, 17, 20) e M34 (32 RN, 32 AC) batem com `scratchpad/onda0-converted-FAILED-2026-12-17/`. Os originais restaurados têm 8 RN em M1, 13 em M2 e 13 em M34. Não foi estimativa do agente: foi entrada velha. Itens:
- M1: RN 26 no inventário; o arquivo tem 8 (M1-R001 a M1-R008). AC 35; o arquivo tem 10 itens de checklist sem ID. Backlog 16; o arquivo tem 11. Rotas e OpenAPI: confere.
- M8: backlog "0, sem IDs M8-B"; o arquivo tem 6 IDs no formato M8-1 a M8-6. Erro de método: a busca só procurou o padrão M8-B.
- M26: 14 rotas; são 17 operações (7 policies, 7 claims, 3 risk items). Convenção de contagem (caminho ou método), não erro de leitura.
- M34: RN 32 e AC 32; o arquivo tem 13 RN (M34-R001 a R013) e nenhum AC.
- M42: 22 rotas; são 23 operações e 22 caminhos.
Os demais 69 módulos não foram verificados pelo crítico. Antes de usar o inventário, recontar com script: IDs literais de RN, AC e backlog por grep, e rotas por leitura de `apps/api/src/app.ts` no HEAD. Gaps qualitativos dos agentes: só depois de conferidos.

Gate `docs-check`: FAIL, 31 linhas de erro na rodada viva (13 órfãos e 18 links quebrados para `docs/product/decisoes.md` e `docs/modulos/README.md`). Todas vêm de arquivos não rastreados em `docs/specs/modulos` (M41, M54–M58, M66–M71, M75). Os 67 rastreados não geram erro.

Colisão de IDs (decisão do CTO): M54–M58 e M66–M71 existem em `docs/specs/propostas/` (rastreados, 14 arquivos) com títulos diferentes dos arquivos não rastreados em `docs/specs/modulos/`. Exemplos: M54 proposta "cobranza-ley-2300", spec não rastreada "conformidad-registral"; M66 proposta "sensores-celular-residentes", spec não rastreada "operaciones-mantenimiento". O índice `docs/modulos/README.md` também usa esses números para propostas.

Escritor externo: os 13 arquivos não rastreados foram criados entre 08:19 e 08:43 (M70 e M71 depois de 08:47). Nenhum subagente desta sessão os escreveu. Continuam chegando.

Pendências para o CTO:
(a) manter, mover ou remover os 13 arquivos não rastreados; sem remoção sem decisão;
(b) qual número vale para cada colisão entre `propostas/` e `modulos/`;
(c) identificar o processo que escreve em `docs/specs/modulos/`;
(d) regra de auditoria, consumidores e as 6 abreviações da §7 (conferência com o dono de cada módulo).

Atualização 08:52: são 13 arquivos não rastreados em `docs/specs/modulos`. Novo: `M75-cobranza-multas.md`, criado depois do congelamento. M75 também tem duas propostas rastreadas em `docs/specs/propostas` (`M75-catalogo-metricas.md` e `M75-vision-360-analytics-prediccion.md`). Anexo `anexos/cobertura-modulos-2026-12-17.md` recalculado (linhas de spec e observação sobre M41).

Verificação do crítico da revisão 4 (agente a7164e6db09bd73ed): script e documento passaram (corpo idêntico à saída, fixtures, sem erro de gate no documento da matriz). Reprovado só no taskboard; correções acima. Pendências que não são deste taskboard: `docs/specs/modulos/M27-vitrine.md:291` cita `apps/api/src/db/schema.ts:680` para `event_store.event_id`; a linha correta é `schema.ts:883` (`eventId: uuid("event_id")`), e o dono de M27 deve corrigir. Não editei a spec, por ser de outra sessão.

## Banco de teste, paridade de rotas e IPv4/IPv6 (2026-12-17, tarde)

Requisito do usuário: o sistema deve funcionar com IPv4 e IPv6 (memória `project-ipv4-ipv6-dual-stack`).

Causa do "Failed to connect" no `scripts/test-db.sh`: a rede `backend` do compose é `internal: true` (isolamento de DB, no HEAD). Neste engine Docker (29.8.2), porta publicada em rede interna é descartada: `NetworkSettings.Ports` fica `null`. Validado com `docker network create --internal` e `docker run -p`. O `db` do stack principal também não publica 5432 no host (`docker inspect`; a primeira leitura estava errada). Não é regressão recente: o HEAD tem o mesmo `internal`. Correção: `compose.test-db.yaml` (novo) põe `db` também na rede `edge` (não interna), usado só por `test-db.sh`. `internal` de produção não muda. Validado: `127.0.0.1:<porta>` aberta e Postgres aceita conexão.

Resultado verificado: `scripts/test-db.sh src/openapi/` → 1343 pass, 1 todo, 0 fail (7 arquivos, com `route-parity.test.ts`).

Correções a conclusões anteriores desta sessão:
- As falhas de `src/openapi/` sem banco são de ambiente: sem `TEST_DATABASE_URL` os 401 viram 500. No HEAD limpo (`git archive`, crítico rodada 2): 158 pass, 93 todo, 312 fail, 6 arquivos. Na árvore de trabalho sem banco: 161 pass, 93 todo, 314 fail, 7 arquivos. As 2 falhas a mais são de `GET /v1/units/export` (route-auth.test.ts:240, esperado 403, recebido 500 sem banco): rota nova, não commitada (apps/api/src/app.ts:812, catalog.ts:1277, ausente no HEAD). Com banco (`scripts/test-db.sh`) a pasta passa com 0 fail.
- "Porta do host fechada, TCP recusado" em testes anteriores foi falso negativo: `/dev/tcp` é recurso do bash e o shell é zsh. Usar `nc -z`.
- O baseline `inventory-baseline.json` tem 5 rotas sem teste (`missingTest`), não 11. `missingSchema` é 0.
- `/v1/dev/auth-status` não é drift: `devOnly` fica fora do OpenAPI de propósito (`build-spec.ts:137`).

Paridade rotas registradas x catálogo: `apps/api/src/openapi/route-parity.test.ts` (novo). Compara o que o Elysia registra com `ROUTE_CATALOG` nos dois sentidos. Exceções explícitas com motivo (`UNDOCUMENTED`): `GET /livez`, `GET /readyz`, `GET /metrics` (todos `detail.hide: true`) e `GET /v1/status/summary` (`hide: true`, decisão pendente: documentar ou manter oculta). Rotas da especificação sem código (para o dono da spec; não editado aqui): M4 `/v1/parcels/mine`; M3 check-in, timeline e webhook de acesso.

Pendência de ambiente de escritor: 13 processos `omp` em `/Users/jcafeitosa/orca/workspaces/GestiaPH/<worker>`. Nenhum transcrito local tem os nomes dos arquivos não rastreados. A busca em workspaces por `find` ainda não foi feita.


## IPv4 + IPv6 (dual-stack), 2026-12-17 (noite)

Requisito do CTO: o sistema deve funcionar com IPv4 e IPv6. Publicações do host seguem só em loopback (`127.0.0.1` e `[::1]`), nunca `0.0.0.0` ou `::` do lado do host.

Feito no repo:
- `compose.yaml`: 19 publicações `[::1]:` ao lado das `127.0.0.1:` (postgres, mqtt, nats, radius, api, seaweedfs, livekit, mediamtx, frigate, ingress, sip, web, site, analytics). Válido com `docker compose config`.
- `apps/api/src/index.ts`: listener em `::` com sonda de suporte (`ipv6Usable`, porta 0). Só `EAFNOSUPPORT`/`EADDRNOTAVAIL` caem para `0.0.0.0`, com aviso. Conflito de porta não é mascarado (correção do crítico F3).
- `apps/api/src/security/client-ip.ts` (novo): `rateLimitIpKey`. IPv6 agregado a /64; formas com IPv4 embutido (mapeado, traduzido, compatível, NAT64) usam o IPv4. IPv4 e entrada inválida mantêm a chave de antes (bytes idênticos).
- Chave por /64 aplicada em `rate-limit-anonymous.ts` (clientIdentity), `modules/platform/pilot-lead.ts` (ipBucket), `modules/procurement/handlers.ts` (ipQuotaKey).
- nginx: `listen [::]:8080` em `apps/web/nginx/templates/default.conf.template` e `apps/marketing/nginx.conf` (e `apps/web/nginx.conf`, que não é usado pelo Dockerfile).
- `apps/marketing/Dockerfile`: regex de URL aceita host com colchetes (`[::1]`). Não valida gramática IPv6 estrita; o charset restrito impede injeção de CSP.
- `scripts/test-db.sh`: porta livre checada em `127.0.0.1` e `[::1]`; falha explícita se não houver porta (sem mascarar com `POSTGRES_PORT` vazio). `scripts/ci-local.sh`: publicações `[::1]` do Postgres e do MQTT.
- `infra/browser-egress/squid.conf`: ACL `non_public` com faixas IPv6 disjuntas (Teredo, 6to4, NAT64 local, ORCHID, benchmarking). Sem `::/64`, porque o Squid então descarta as entradas IPv4 do mesmo ACL. Parse: só restam os dois avisos já existentes no HEAD (`0.0.0.0/8` em `0.0.0.0/0`, e `HTTP requires the use of Via`).

Testes:
- `src/security/client-ip.test.ts` (novo): 8 pass. Também: IPv6 /64 nos call sites (`rate-limit-anonymous.test.ts`, `vendor-bid-handlers.test.ts`, `pilot-lead.test.ts`).
- `scripts/test-db.sh` nas áreas afetadas (security, procurement, platform, edge, auth/rate-limit, openapi): 2086 pass, 1 todo, 0 fail, 80 arquivos.
- Suíte completa da API: 7139 pass, 1 todo, 11 fail. As 11 falhas estão fora dos arquivos desta mudança: `tenant/request-tx.ts` usa `eq` sem import (`ReferenceError`), `modules/directorio/service.ts:522` usa `tx` fora de escopo, e o guarda estático G-TENANT 4 aponta o import direto de `coproperties` em `request-tx.ts:28`. Esses arquivos estão modificados no working tree de outros autores.
- Typecheck: 446 erros, nenhum nos arquivos desta mudança. Os erros vêm do working tree (`copropertyCountryCode` ausente de `tenant/types.ts` do HEAD, entre outros). O HEAD tem 1 erro, que é artefato da exportação.
- Containers verificados por sonda: NATS (`INFO`), MQTT TLS 8883, RTMP 1935, LiveKit 7880 (200), todos em IPv4 e IPv6. API em `127.0.0.1:3000` e `[::1]:3000` (200, `api_listening` sem fallback). Web e site em `127.0.0.1` e `[::1]` (200). Proxy web para API (`/v1/status/summary`, `/api/auth/get-session`) em IPv4 e IPv6.

Lacunas e decisões (não resolvidas):
1. **Imagens não reconstruídas neste Mac.** O digest pinado de `ghcr.io/jcafeitosa/gestiaph-mirror/bun:1.4.5-alpine` (usado em `apps/api`, `apps/web`, `apps/marketing`) tem só `linux/amd64`, e o host é `arm64`. Com `DOCKER_DEFAULT_PLATFORM=linux/amd64`, a API constrói, mas o Vite do web cai com SIGILL (132) na emulação. Além disso, a base espelhada não tem o usuário `bun` no passwd, então `USER bun` falha. Decisão do devsecops/CTO: repinar para um índice multi-arquitetura e garantir o usuário.
2. **Overrides de runtime em scratchpad, a remover após rebuild:** `api-runtime-user-override.yaml` (UID 1000, sem o usuário `bun`), `api-src-runtime-override.yaml` (monta `apps/api/src` novo), `web-site-ipv6-runtime-override.yaml` (template do web e `conf` do site com `listen [::]:8080`; os hashes de CSP do site vêm do build e foram preservados).
3. **Defeito pré-existente, não corrigido: publish do S3 do host não funciona.** O SeaweedFS só escuta no IP da rede `backend` e no loopback. O publish entra pelo IP da `edge` e é recusado. Testei `-s3.ip.bind=0.0.0.0` e o appsec reprovou: alarga o S3, o gRPC (18333), o Iceberg (8181) e o Lance (9101) para a rede `edge`. Revertido. Alternativas: (a) tirar `edge` do seaweedfs e usar `docker exec` ou ferramenta na `backend`; (b) rede dedicada não interna, só com o seaweedfs e IP fixo via IPAM, com `-s3.ip.bind` nesse IP. Decisão de desenho do dono do compose.
4. **`apps/api/src/edge/pairing-handlers.ts:31-34`** usa o primeiro valor de `X-Forwarded-For` (controlado pelo cliente) como chave de `announceLimiter`. Bug confirmado pelo appsec. Não corrigi: a fonte do IP muda o comportamento de chamadas diretas à API. Corrigir no próximo PR de segurança (usar `clientIp` + `rateLimitIpKey`, decidindo o tratamento de chamadas sem `X-Real-IP`).
5. **Limitador do nginx por /128.** `apps/web/nginx/templates/default.conf.template:8-10` ainda limita por `$binary_remote_addr`. A API agrega por /64, mas a borda não. Risco de DoS nas rotas de webhook e `/v1/internal/*`, que não têm quota na API.
6. **Rede `agents` com `enable_ipv6: false` e squid com `disable_ipv6`** (compose.yaml ~461 e ~676). Decisão de CTO. Recomendação do appsec: manter IPv6 desligado (falha fechada) no egress do agente. Requisito dual-stack já atendido na entrada (API, web, site). Egress dual-stack exige ACL IPv6 testada com AAAA real.
7. **Sem IPv6 no host, `[::1]` falha.** Publicação `[::1]` do compose e `free_port` exigem `::1` no host. Aceito, pois o requisito é dual-stack.
8. **CI: `scripts/ci/start-postgres.sh:81`** segue só `127.0.0.1:5432` (não alterado; runner do GitHub precisa de `::1` validado antes).
9. **`db` na rede `backend` (interna)** não publica no host, por comportamento do engine (publish em rede interna é descartado). Pré-existente. Por isso o `[::1]` do `db` também é inerte.
10. **Arquivos não rastreados** que o código modificado exige: `apps/api/src/security/client-ip.ts`, `client-ip.test.ts`, `compose.test-db.yaml`. Não fazer commit parcial sem eles.
11. **docs-check: 51 linhas (antes 31).** As 20 novas vêm de specs `M1`, `M2`, `M3`, `M4`, `M5`, `M25` editadas no working tree por outro autor (frontmatter e links). Não alterei specs.
12. **Squid:** avisos pré-existentes `0.0.0.0/8` e `Via`.

Decisão pendente do CTO: itens 1, 3, 4 (rate-limit do pairing), 6 e 8.

## OpenAPI: check e lint, 2026-12-17 (noite, depois do IPv6)

- `openapi:check`: up to date. `openapi:lint` (Spectral): **0 erros, 9 avisos** (antes 141).
- Correções no builder (`apps/api/src/openapi/build-spec.ts`, `descriptions.ts`): `servers` com origem relativa (`/`); descrições para `convivencia`, `fiscal` e `signature`; descrições por nome para parâmetros de caminho (`coproperty_id`, `emisorId`, `itemId`, `vendor_id`, `link_id`, `unitId`, `channel`) e, para `id`, o recurso da rota; descrições compartilhadas para parâmetros de query (`limit`, `cursor`, `status`, etc.), com a descrição por rota ainda prevalecendo.
- `docs/api/openapi.json` regenerado por `openapi:generate`.
- Testes: `scripts/test-db.sh src/openapi/` → 1343 pass, 1 todo, 0 fail.
- 9 avisos restantes, de `oas-success-response`: operações que só expõem recusa, por desenho (`501` "não configurado" em OAuth de agentes e openbot; `409` em drive-links; `501` em signature-requests com "gate fechado até M36"). A spec documenta isso corretamente. Não silenciei a regra: a decisão de expor um caminho de sucesso ou de aceitar a exceção é do dono do produto.
- Fora deste escopo e não feito: a suíte completa da API segue com 11 falhas de outros autores, o typecheck com 446 erros do working tree, e o docs-check com 51 linhas.

## Fase 1 do desenho do projeto: inventário determinístico (2026-12-17)

Contagens feitas por script, não por estimativa (árvore de trabalho atual):
- Specs de módulo em `docs/specs/modulos/`: 84 arquivos, sendo 17 não rastreados pelo git.
- Linhas de índice em `docs/modulos/README.md` com ID de módulo: 78.
- Propostas em `docs/specs/propostas/`: 14.
- Entradas no `apps/api/src/openapi/catalog.ts`: 337 rotas (contagem por padrão de linha; confirmar com `route-diff`).
- Operações no `docs/api/openapi.json`: 343 operações em 290 caminhos.
- Linhas do dashi-taskboard: 336.

Divergências já conhecidas, a tratar nas próximas fases:
- 17 specs não rastreadas, 13 delas com IDs que colidem com propostas (ver rev4 da matriz de eventos).
- 78 linhas de índice contra 84 arquivos: diferença a fechar com a lista de módulos oficial.
- 343 operações contra 337 entradas de catálogo: diferença de 6 a explicar (rotas `ALL` e entradas com múltiplos métodos); não confirmada ainda.

Próxima fase: brainstorm e planejamento por domínio, com um crítico por domínio, sem alterar specs de outro dono.


## Infra e OpenAPI: IPv6 nas redes, S3 interno, usuário da API, lint (2026-12-17)

- [x] Redes do compose em dual-stack: `edge`, `backend`, `analytics` e `agents` com `enable_ipv6: true`. `edge`, `backend` e `analytics` usam alocação automática do Docker (IPv4 e IPv6); fixar sub-redes colidia com o projeto de teste (`scripts/test-db.sh`). `agents` mantém 10.250.240.0/24 e pina `fd00:250::/64`.
- [x] Decisão (pedido do CTO, 2026-12-17): `agents` com IPv6 ligado. Ponto de atenção para a revisão de appsec: `agents` tem egress. Validar que o egress IPv6 do navegador (squid, `disable_ipv6`) não vaza.
- [x] S3 (seaweedfs): saiu da rede `edge` e ficou só em `backend`. Motivo: o DNS de `seaweedfs` devolvia um IP onde o S3 não escutava, e a API não alcançava o S3. A publicação de 8333 no host foi removida (não funcionava). Validado: a API recebe 403 do S3 pelo nome.
- [x] Usuário da API: `apps/api/Dockerfile` usa `USER 1000:1000`. A base pinada do mirror não tem o usuário `bun` (`/etc/passwd`), então `USER bun` falhava no start. A correção é só do repo, sem republicar a base no GHCR.
- [x] CI: job `containers` ganhou o passo "Assert the API image runs as numeric user 1000". Valida `Config.User` e `id -u` sem subir a aplicação.
- [x] `infra/images/bun/Dockerfile` revertido ao HEAD. Commitar a mudança dispararia republicação do mirror (ação externa), e a correção não dependia dela.
- [x] OpenAPI: as 9 advertências de `operation-success-response` eram operações só de recusa (501/409), sem 2xx honesto. Virou exceção escopada em `.spectral.yaml` (filtro por método e caminho, com motivo por operação). Teste de deriva `apps/api/src/openapi/spectral-refusal.test.ts` compara a exceção com `ROUTE_CATALOG` (successStatus >= 400). Lint: 0 problemas. Mutante validado: operação sem 2xx fora da lista gera erro.
- [x] Validação: `scripts/test-db.sh` em `src/openapi/`, `recording-storage`, `mqtt-isolation`, `src/edge/`, `src/security/`: 1538 pass, 1 todo, 0 fail (30 arquivos). Containers: api (uid 1000, healthy), web, site e seaweedfs; IPv4 e IPv6 respondem em 3000, 8080 e 4321.
- [ ] Decisão do CTO: aceitar a exceção escopada do Spectral (9 operações) ou exigir documentação de 2xx alternativo. Hoje a exceção é explícita e testada.
- [ ] Decisão do CTO: republicar o mirror `gestiaph-mirror/bun` com o usuário `bun` (push no GHCR, exige confirmação). Só necessário se a identidade `bun` for requisito.
- [ ] Remover a cópia antiga de `USER bun` nos worktrees de outros autores (`.claude/worktrees/*`) quando forem mergeados.


## Edge: rate limit anônimo por /64 e varredura de erros (2026-12-17, tarde)

- [x] nginx: a zona `gestiaph_anon` agora usa chave por /64 para IPv6 (`apps/web/nginx/js/anon-key.js`, njs). O `map` por /128 saiu do template. Módulo njs carregado no contexto principal pelo `apps/web/Dockerfile`. `nginx -t` ok. Teste unitário: 7 pass (`apps/web/nginx/js/anon-key.test.ts`). Teste de ponta a ponta: um contêiner esgota a rajada, e outro contêiner com endereço diferente no mesmo /64 leva 429 no mesmo instante. Mesma regra que o API (`client-ip.ts`).
- [x] `apps/web/nginx.conf` não é usado pelo Dockerfile. Fica como arquivo morto; decisão de remover é do dono.
- [x] Typecheck da API: 446 erros, HEAD com 0. Origem: edições não commitadas em `tenant/types.ts` e `tenant/rls.ts` (`copropertyCountryCode` obrigatório, ~115 sítios de construção sem o campo). Dono: desconhecido (trabalho não commitado de outro autor). Não corrigido por mim.
- [ ] Suíte: 195 pass / 6 fail em `request-tx`, `rls-inventory`, `directorio/` (de 11). Corrigido: `import { eq }` em `request-tx.ts` (edição de outro autor, mínima). Pendente, depende de dono: `tx` fora de escopo em `directorio/service.ts:522` (`importUnits` sem transação), `jurisdictionRule` e `JsonB` indefinidos, e guard G-TENANT 4 (`request-tx.ts` lê `coproperties` fora de `withTenantContext`).
- [ ] docs-check: vermelho, erros em specs de outra sessão (1ccfb2). Não editado.
- [ ] Fase 2 do desenho (módulo por módulo, do M1 em diante): não iniciada nesta rodada.


## Docs-check: diagnóstico para o dono das specs (2026-12-17)

Estado: vermelho com 166 linhas de erro (167 em modo estrito). No HEAD já era vermelho com 7. Todas as 166 vêm de edições não commitadas da sessão 1ccfb2 (dona de docs/specs/modulos/*), de specs não rastreadas e da remoção de M21 e M26. Relatórios: scratchpad docs-check-owner-default.txt e docs-check-owner-strict.txt.

- [ ] Frontmatter divergente do índice (14 linhas, 6 arquivos): M1, M2, M3, M4, M10, M11. Regra: o índice docs/modulos/README.md é a fonte única de estado; alinhar a spec ao índice, ou registrar evidência de reauditoria.
- [ ] Frontmatter sem fechamento `---` (18 arquivos: M5 a M9, M12 a M20, M22 a M25).
- [ ] Índice aponta para spec removida: M21 (M21-seguridad-conjunto.md) e M26 (M26-seguros.md). Decisão necessária: restaurar a spec ou marcar sem spec. A exclusão de M21 parece retrabalho, porque M21-asambleas.md não rastreado tem modulo: M21.
- [ ] Links quebrados (114 linhas, 32 arquivos): ADR-020 com grafia errada (38); engineering com grafia errada (21); ADR-035-mqtt-tls-8883 inexistente (1); `debate-critic.md:217` (9, o `:217` faz parte do caminho); caminho `../../docs/product/` (12); `docs/modulos/README.md` a partir de docs/specs/modulos (6); links para M21 removido (19); links para M26 removido (4); e 4 em índices.
- [ ] Órfãos (18, todos não rastreados): colisões de ID (M5 a M8, M54 a M58, M66 a M71, M75 apontam para propostas) e M41 existe mas o índice proíbe; M21-asambleas duplica M10-asambleas.
- [ ] Estrito: M6-comunicaciones.md referencia packages/contracts/src/comm.ts, que não existe.
- Script (scripts/docs-check.mjs): não verifica M76 a M79 (laço para em M75); a checagem de M41 olha só o índice, não o arquivo.

Limitação: a sessão 1ccfb2 não aparece em ListAgents, então não foi possível enviar este diagnóstico a ela. Precisa de decisão de quem tem acesso à sessão ou de um dono explícito.


## Slice de infra: branch publicado antes do crítico (2026-12-17, correção de processo)

- Estado real: branch `feat/infra-ipv6-dual-stack-edge` publicado no remoto em commit `491346b8e` (base `a158ed5b4`). Nenhum PR, nenhum merge.
- Erro de processo: o fluxo fez push depois dos gates dos implementadores e antes do parecer do crítico. O plano era o oposto (crítico antes do push).
- Regra desde agora: branch só é candidato a PR com crítico PASS registrado no taskboard. Sem PASS, nada de merge.
- Pendências antes do PR: (1) veredito do crítico; (2) rebase sobre `main` atual (`c188989a4`); (3) regenerar `docs/api/openapi.json` depois do rebase e rodar `openapi:check`; (4) PR e CI verde (gates obrigatórios: API tests, Tenant RLS, Docker build, migration-queue, Repo + Graphify).
- Risco a validar só no CI: `enable_ipv6: true` nas redes do compose, no runner GitHub.
- Decisão pendente do CTO: manter ou apagar o branch remoto já publicado.

## Cobertura de países nas specs de módulo (2026-12-18): aguardando crítico

- Escopo: cobertura `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; registro escrito pendente, ID a definir (pendência R-a). `BR` fora (D-O1). `BO`, `EC`, `PE` e `VE` fora desta rodada.
- Branch `docs/cobertura-paises` a partir de `origin/main` (0487c2d53). Sem push, sem PR, sem merge. Worktree: `/private/tmp/claude-501/s/544903472764/scratchpad/wt-cobertura`. Backup antes da correção do crítico: branch `backup/cobertura-before-critic` (c714d4f90, estado reprovado). Backup antes da reescrita de mensagens (2026-12-18): branch `backup/cobertura-before-reword-9e7a71f` (9e7a71f4c, hashes anteriores).
- Commits (hashes finais, após a reescrita de mensagens de 2026-12-18): `94c6b8de0` cobertura; `bb9dce2c2` fecha o frontmatter de 61 specs; `fde4bd5fb` termos brasileiros nas linhas listadas; `4f0847ad5` estado dos stubs; `e1d0bb601` taskboard; `90acfa559` reverte M51-locacao e a reordenação das 5 chaves; `2bb6e97c8` decisão por voz pendente de registro escrito; `8a1649345` blocos em M1, M3, M4, M5, M6 e nos stubs; `60e572d5f` M41 declara CC e NIT para CO; `1a946013a` alinha frontmatter ao índice; `0b5125b58` maiúscula em M41; `5e86774ba` registro do taskboard. Hashes anteriores à reescrita estão em `backup/cobertura-before-reword-9e7a71f`. A mensagem de `94c6b8de0` cita a reversão pelo assunto, não pelo hash: o hash de commit posterior muda a cada reescrita.
- `5e86774ba`: a mensagem diz que substitui o registro, mas a árvore dele ainda tinha 714/560 (linhas 416-417); a substituição efetiva é `420ea209d`.
- Estado atual das 97 specs em `docs/specs/modulos/M*.md`:
  - 95 com a chave `country_packs_supported` antes da correção de M1 (96 depois dela); 96 com bloco de cobertura.
  - 91 com a lista canônica `["CO", "AR", "CL", "PY", "UY", "MX"]` (89 com bloco no corpo, 2 stubs).
  - 5 (M1, M3, M4, M5, M6) com a lista na ordem original `["CO", "MX", "AR", "PY", "UY", "CL"]`, mesmo conjunto de países; bloco no corpo.
  - 1 sem chave nem bloco: M51-locacao-espacos-ociosos.md. Exceção registrada: o arquivo não tem frontmatter (começa no H1) e tem o mesmo ID M51 de M51-locacion-espacios-ociosos.md, que o índice aponta; sem frontmatter não há onde pôr a chave sem inventar estado e completude. Fica fora até o dono decidir qual arquivo é M51 (ver pendências).
- Stubs M51-locacion-espacios-ociosos e M77-cumplimiento-registral: `estado: planejado`, `completude` 8 e 0 (índice). Conteúdo truncado: só frontmatter, sem seções. O bloco diz que não há termo de país nem regra por país declarados, e não descreve seções inexistentes.
- Frontmatter x índice: 164 campos (unidade: campos do frontmatter) em 50 specs (estado 48, completude 48, prioridade 34, dono 34) alinhados ao índice `docs/modulos/README.md`. Entradas de frontmatter no docs-check (unidade: entradas, uma por campo divergente): base origin/main 53 (47 sem frontmatter fechado + 6 divergentes em M1, M3 e M4); pai de `1a946013a` 164; HEAD 0.
- docs-check (unidade: linhas de erro): base 603 erros (492 links + 58 órfãos + 53 frontmatter); HEAD 550 erros (492 links + 58 órfãos, conjuntos idênticos à base) + 10 avisos iguais. A versão anterior registrava 560, que somava os 10 avisos aos 550 erros. Pai de `1a946013a`: 714 (492 + 58 + 164).
- Não alterados: seção de testes. Blocos de status no corpo (datas de auditoria anteriores, por exemplo "Estado auditado (2026-12-12)" em M1) podem divergir do frontmatter alinhado ao índice. Decisão do dono.
- Pendências superadas por commits desta branch:
  - 61 specs com frontmatter sem `---` de fechamento: superada por `bb9dce2c2`.
  - Termos brasileiros de CPF/CNPJ/LGPD em texto (M24, M28, M30, M41, M57): parcialmente superada por `fde4bd5fb` (9 linhas de texto trocadas nesses arquivos). Continuam: os identificadores listados abaixo e a prosa de coluna "cnpj ou cpf" em M24, M28 e M30 (linha 118), pendência do dono (item de termos brasileiros).
  - M51-locacion e M77 com `auditado`/100: superada por `4f0847ad5`; valores agora alinhados ao índice por `1a946013a`.
  - Discrepâncias de dono e prioridade em M51 e M77: superadas por `1a946013a` (valores do índice: DB/P2 e SEG/P2).
  - Pacote CO apresentado como exigindo `cnpj` e `inscricao_estadual` (M41 linhas 179 e 266): superada por `60e572d5f`, mas incompleta: a mensagem dele diz CC e NIT; o pacote declara também CE (`country_packs/CO/document_types.json:21`). Corrigida no commit de correção de texto seguinte (CC, NIT e CE).
- Pendências para decisão do dono (não resolvidas):
  - IDs duplicados (15 IDs): M1, M3, M4, M5 (x3), M6 (x3), M7 (x3), M8, M13, M21, M38, M51, M59, M63, M65, M72. M51: `M51-locacao-espacos-ociosos.md` (sem frontmatter, fora desta branch) e `M51-locacion-espacios-ociosos.md` (o índice aponta para este). O arquivo `M41-directorio-administradoras.md` existe, apesar de o índice não ter linha M41.
  - PR #1147 (`docs/links-mecanicos`) toca 67 arquivos de `docs/specs/modulos/`. Decidir a ordem de merge antes de rebasear.
  - PR #1148 (`docs/time-papeis-google`) toca `dashi-taskboard/tasks.md`: conflito provável com esta seção. Quem mergear o segundo rebaseia.
  - Identificadores com termo brasileiro, fora desta correção, porque renomear muda schema e contrato: `cnpj_cpf` em M24, M28 e M30 (colunas, campos de API, testes); `cnpj`, `inscricao_estadual` e `invalid_cnpj` em M41 (colunas, campo de corpo, código de erro); formato `XX.XXX.XXX/XXXX-XX` em M41, linha 189.
  - Mensagens `(handlers.ts)` citadas em M24, M28 e M30 não existem em `apps/` nem em `packages/` (busca vazia). São texto de spec, não evidência de código.
  - M41 cita `apps/api/src/tenant/administradoras.test.ts` (AC001), que não existe. Teste planejado.
  - "Inscrição estadual" em prosa (M41 linhas 196, 266 e 275): `[PENDENTE-ASESOR]`.
  - R-a (sem ID): os 96 blocos de cobertura em `docs/specs/modulos/M*.md` (ex.: M1-directorio.md:33) dizem "confirmação escrita pendente (D-J1)" em 86 blocos em português e "confirmación escrita pendiente (D-J1)" em 10 em espanhol (M51, M65, M66, M67, M68, M69, M70, M71, M75 e M77). Fonte que liga D-J1 ao tema: `docs/archive/2026-12/programa/decisoes-do-dono-2026-12-09.md:9` ("Outros países além da Colômbia seguem em D-J1, sem decisão aqui."). Em `docs/architecture/multi-pais-nucleo-y-adaptadores.md:124` e `docs/product/revisao-concorrentes/gap-analise.md:163`, D-J1 é outra decisão (modelo núcleo + pacote + adaptadores; decisão de fase; CEO). Não existe registro escrito da decisão com a lista CO/AR/CL/PY/UY/MX e o ID D-J1 (busca em `git grep` no HEAD, fora de `docs/specs/modulos/`: só listas de pacotes em outra ordem, sem D-J1, em `dashi-taskboard/desenho/M1-directorio-desenho.md:90` e `dashi-taskboard/desenho/M4-paqueteria-desenho.md:6`). O commit `2bb6e97c8` (mensagem) usa a mesma referência. Pendente do dono: dar ID ao registro da decisão por voz de 2026-12-18, ou trocar a referência nos blocos. Não editado: esta correção não altera specs.
  - R-c (sem ID): contradição interna em `docs/specs/modulos/M51-locacion-espacios-ociosos.md` (chave na linha 15; bloco nas linhas 18 a 20) e `docs/specs/modulos/M77-cumplimiento-registral.md` (chave na linha 16; bloco nas linhas 19 a 21). A chave e o bloco declaram 6 países (CO, AR, CL, PY, UY, MX), e o mesmo bloco diz "Esta spec no declara términos de país ni reglas por país." Pendente do dono. Não corrigido.
  - R-b: `docs/specs/modulos/M4-paqueteria.md` tem frontmatter (linhas 3 a 5: `estado: parcial`, `completude: 15`, `dono: SD`), igual ao índice, e corpo (linha 17: "Estado auditado (2026-12-12): `auditado` · 70%"). Divergência entre frontmatter e corpo. Pendente do dono. Não alterado.
- Status: `aguardando crítico`. `qa-spec` e `critic` não rodaram nesta versão. Não marcar PASS nem `pronto`.

## Spec canônica do M1 restaurada (2026-12-18, pedido do dono "Faça isso")

- Branch `docs/m1-spec-canonica-303` a partir de `origin/main` (0487c2d53): `docs/specs/modulos/M1-directorio.md` passa a ser a versão de 303 linhas do commit `a4378e72e` (status parcial 70 alinhado ao índice). Motivo: `c188989a4` removeu 273 linhas dessa spec sem menção; a spec de 303 linhas é a única que define D-M1-3, M1-8, T-12, RN-2, RN-3 e D-M1-1..4.
- Verificação: 303 linhas; D-M1-3, M1-8 e T-12 presentes; `git diff --check origin/main` exit 0. Três arquivos mudam: a spec (ajuste de exportação e de vigência, ver D-M1-S2 e D-M1-S4), `dashi-taskboard/tasks.md` (+7 linhas) e `docs/decisoes/2026-12-18-m1-saida-recomendacoes.md` (+30 linhas).
- Decisões adotadas (registro durável no repo: `docs/decisoes/2026-12-18-m1-saida-recomendacoes.md`): D-M1-S1 a D-M1-S5.
- Pendência: merge só com o sim do dono. Crítico ainda não revisou este branch.

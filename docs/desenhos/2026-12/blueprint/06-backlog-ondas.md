# GestiaPH — Blueprint 06 · Backlog executável por ondas (ordem única reconciliada)

**Coordenação:** Lume (centro). Reconcilia as ordens dos relatórios de módulos, dashboards,
administradoras e dos blueprints 01–05 numa ordem só. Regra: onda não começa com a anterior
vermelha em aceite; migration sempre na fila viva (journal até 0105, próximo 0106 #514 →
#659 → #634, um turno por vez, slot confirmado no journal); todo épico tem dono C, aceite
verificável e spec (arquivo/§ indicado). Estimativa relativa: S/M/L/XL.

## Onda 0 — Higiene e fundação (sem provedor novo)
| Épico | Dono C | Escopo | Depende | Est. | Aceite | Spec |
|---|---|---|---|---|---|---|
| B0.1 Higiene catálogo/specs | System Designer | Índice 77 módulos, M62/INT resolvidos, status ≥15 specs, specs M59–63/M72–74 | Organização repo | M | docs-check confere frontmatter; 77/77 com dono/onda | 01 §3 E-SD-01 |
| B0.2 Higiene papéis/UI | Design Patterns | supervisor_seguridad, KPI/lib únicos, locales, tela M17, criar aprovação M36 | — | M | Paridade papéis testada; encuesta ponta a ponta | 05 §8 E1 |
| B0.3 Helper RLS regra C | Segurança+DB | Helper gera `TO gestiaph_app`, gate CI policy nova | — | S | Policy nova errada reprova CI | 02 §4 |
| B0.4 Fila migrations | Banco de Dados | #514 (0106) → #659 → #634 varredura | Liberação Julio (dada 12:18) | M | 17/17 cada; 0 policy TO public nova | 02 §5 |
| B0.5 Fundação vínculos/papéis | SD+DB+Segurança | Check papéis, desacoplar residente da gestão, management_membership, unit_link, 24 testes cross-papel | B0.4 | L | Traspaso não derruba residente; 24/24 testes | 02 §2/§7, 05 E3 |
| B0.6 Audit log M34 | Segurança+DB | audit_log persistido hash-chain | B0.5 | M | Quem/quando/antes/depois consultável | 02 §6 |
| B0.7 Seed demo completo | FDE+DP | Seed todos módulos c/ tabela, director/consejo/profissional, 2 conjuntos realistas | B0.5 | M | Demo sem SQL manual; seed idempotente | 02 §10 |
| B0.8 Padrão módulo/BFF | DP+Integrações | Padrão tela/contrato Zod runtime, BFF por shell, adaptador/inbox/outbox | — | M | KPI só via BFF; contrato parseado na API | 04 §0/§6, 05 §3 |

## Onda 1 — Vendável / piloto (dinheiro + assembleia + canal + portería)
| Épico | Dono C | Escopo | Depende | Est. | Aceite | Spec |
|---|---|---|---|---|---|---|
| B1.1 M74 notificações núcleo | Integrações | In-app+push web+email, preferências, opt-in, templates es-CO; **WhatsApp via Baileys (D6, sem oficial)** c/ abstração de canal, confirmação leitura, chat | B0.5/B0.6 | L | Aviso chega c/ recibo; Ley 2300 imposto; sessão Baileys monitorada/fallback | 04 §5 |
| B1.2 Plataforma sobre backend | Arquiteto+DP | 10-12 telas API pronta, operar SaaS sem SQL | B0.8 | M | Operador sem SQL/curl | 05 §7.1 |
| B1.3 Orçamento/cartera M8+M45 | Banco de Dados | Presupuesto, liquidação coeficiente, aging, paz y salvo, fundo 1% | B0.5 | XL | Mês fecha sem Excel (c/ B1.4) | 03 E01 |
| B1.4 Recaudo/conciliação M9+M35 | Integrações | Intent pagamento, Wompi/PSE, conciliação, tesouraria | B1.3 | L | Cuota→pago→settlement sem duplicar | 03 E02 |
| B1.5 Cobrança Ley 2300 M54 | FDE | Régua, log contato, acordos | B1.1/B1.3 | M | Contato fora janela bloqueado | 03 E03 |
| B1.6 Assembleia M10+M46 | System Designer | Convocação, poder digital, quórum coeficiente, voto único, ata hash | B1.1, M36 | L | Assembleia real c/ ata publicada | 03 E04 |
| B1.7 Rendição/aprovações M32+M36 | System Designer | Rendição legível, aprovação conselho | B1.3/B1.4 | M | Conselho aprova na plataforma | 03 E05 |
| B1.8 Portería/paqueteria M3+M4 | FDE | Visita QR check-in, minuta digital, encomenda foto/assinatura, PIN staff | B1.1 | L | Visita <60s campo | 03 E15, 05 §7.4 |
| B1.9 Residente operar+pagar | SD+FDE | Inicio, pagar, visitas, paquetes, PQRS SLA, reservas | B1.1/B1.4 | L | Residente paga e registra visita | 05 E6/E8 |
| B1.10 Administradora operativa | SD+FDE | Semáforo L1, fila exceções, drill-down auditado, import xlsx Siigo | B0.5/B0.8 | L | Gerente 3–10 conjuntos sem cair em tela única | 05 §7.2 |
| B1.11 IA assistida 1 | Integrações+Arq | Triagem PQRS, RAG regulamento, mapeamento import, gateway custo/PII/eval | B0.6/B1.1 | M | Eval numérico; humano aprova saída | 04 §1 |
| B1.12 Paridade comercial/go-to-market (novo, paridade 2026-12-12) | FDE+Design Patterns | Preço público por faixa, freemium/trial (D1), demo/capacitação/ajuda, migração assistida c/ importadores Siigo/SISCO/Helisa, suporte WhatsApp, SEO comparativo/llms.txt/calculadora, assembleia operada por evento, exportar dados ao sair | B1.6/B1.9/B1.10 | L | Preço publicado; trial→piloto medido; migração Excel real <14d; comparativo honesto publicado | paridade §5 |
**Alvo fim Onda 1:** serviços completos 21/88 (24%), parcial ~44/88; telas ~75/97; módulos núcleo dinheiro/assembleia completos.

## Onda 2 — Administradora completa
| Épico | Dono C | Escopo | Depende | Est. | Aceite | Spec |
|---|---|---|---|---|---|---|
| B2.1 Contábil/DIAN M13+M47 | Banco de Dados | PUC, journal, fecho, retenções/exógena, sync Siigo/Helisa, PT DIAN | B1.3/4 | XL | Contador fecha/exporta sem Excel paralelo | 03 E07 |
| B2.2 Jurídico M22 | FDE | Cobro jurídico, dossiê, advogado parceiro PC | B1.5 | L | Título executivo gerado | 03 E08 |
| B2.3 Convivência M25 | System Designer | Manual versionado, devido processo, sanção→charge | B1.3 | M | Sanção legítima auditável | 03 E09 |
| B2.4 Seguros/patrimônio/preventivo | System Designer | M26 póliza/sinistro, M23 inventário, agenda legal certificados, **manutenção preventiva completa M11+M23+M24+M44 (quadro Puerta Dorada: ativos, planos, cronograma programado/realizado/aplazado, OT c/ evidência, certificações, orçamento×real — spec `../manutencao/`)** | B1.1 | L→XL | Alerta 60/30/15 c/ certificado; cronograma anual gerado; realizado c/ foto <60s | 03 E10 + manutencao |
| B2.5 SG-SST M76 (novo) | FDE | Perigos, plano anual, exames/EPP, SST contratistas | M52/M43 | L | Plano anual operável | 03 E11 |
| B2.6 Cumplimiento M77 (novo) | Segurança | Alcaldía, SARLAFT triagem, RNBD, direitos Ley 1581 | B0.6 | M | Certificado e DSAR operáveis | 01 §2 |
| B2.7 Censos/vida conjunto | FDE | M18 mascotas/veículos/trasteos/obras, M56 parqueadero, M72 | B1.8 | L | Censo completo seed+real | 03 E12 |
| B2.8 Traspaso/revisor | System Designer | M31 entrega inventariada, revisor dictamen leitura | B2.1/B2.4 | M | Troca administradora sem trauma | 03 E13 |
| B2.9 Pessoal sem folha | Banco de Dados | M52 CRUD, M39 marcação, export novedades, credenciais vigilância, **pontuação de colaboradores (ledger contínuo no M52, sem módulo novo — ver seção abaixo) e catálogo de faltas (4 níveis, processo disciplinar no M52 — ver seção abaixo)** | #514 | L | Export nómina conferido; extrato de pontos explica 100% do saldo; falta grave/extremamente grave abre processo sem depender de faixa | 03 E14 + pontuacao + faltas |
| B2.10 Administradora financeira+contador | DB+Integrações | L1 financeiro, contador multi C1–C6 | B1.3/B2.1 | L | 12/12 L1; contador multi operável | 05 E9 |
| B2.11 Profissional classe condomínio + marketplace fornecedores B2B | SD+Segurança | Conta, engagement, M43 logado, contratos, verificação, **empresas fornecedoras de insumos e serviços (64 categorias, verificação V0–V3, catálogo comparável, RFQ/compra direta/contrato recorrente/coletiva L1, OC×recebimento QR×fatura DIAN, CxP sem custódia, SLA/glosa — spec `../marketplace/`)** | B0.5 | L→XL | Resultado licitação volta; doc vencido suspende; compra insumo e2e c/ match 3 vias | 05 E11 + marketplace |
| B2.12 Segurança/emergências + check-points QR | Integrações | M21 rondas/pânico, plano/brigada/simulacro, **check-points QR por equipe (95 tipos de ponto, 1 placa vários checklists, QR do ativo M11/M23 reusado, rondas offline anti-fraude proporcional, SLA/glosa fornecedor — spec `../checkpoints/`)** | B1.8/B2.7 | M→L | Simulacro registrado, ronda auditável, ponto <30s offline | 03 E16 + checkpoints |
**Alvo fim Onda 2:** serviços 64/88 (73%); telas 97/97 v1; administradora 12/12.

## Onda 3 — Marketplace, receita e expansão
| Épico | Dono C | Escopo | Depende | Est. | Aceite | Spec |
|---|---|---|---|---|---|---|
| B3.1 Marketplace classe residente | Integrações+FDE | Vitrine, contratação, reputação/disputa sem custódia — **pagamento fora do app (D20, 2026-12-12) e sem comissão transacional (D23, Julio 2026-12-13): sem Wompi retenção nem checkout de terceiro; só dados de pagamento + comprovante + confirmação; monetização lead fee/assinatura fora do app** | B1.9/B2.11 | XL | e2e solicitar→avaliar; nenhum pagamento a terceiro no app | 05 §5/E13 (reconciliar) |
| B3.2 Receita acessória | FDE | M49–51 exploração zonas+IVA, seguros embedded, cobrança êxito | B2.1 | L | Attach declarado repartido | 03 E17 |
| B3.3 IA/IoT onda 2 | Integrações+Arq | Copiloto leitura, ata IA, conciliação assistida, energia/parqueadero/LPR | Piloto provado | XL | Eval por caso; bancada/kit/runbook IoT | 04 §7 |
| B3.4 Ambiental M78 + expansão | System Designer | Resíduos/reciclagem, M20/M28/M29/M30, M33 SAC, M37/M75 | Onda 2 | L | Cobertura serviços 81/88 | 01 §2 |
| B3.5 Motor dashboard M14 | Arquiteto | Layout/grants (só c/ demanda ≥3 administradoras) | B0.8 | L | Customização sem quebrar BFF | 05 §1 |
**Alvo fim Onda 3:** serviços 81/88 (92%, 7 fora por decisão); alvo completo telas >97; marketplace transacional.

## Critério de pronto (todo épico)
Dados+RLS regra C, contratos Zod runtime, telas por contexto, seed demo, testes cross-tenant/cross-papel, audit onde move dinheiro/direito, docs/specs atualizadas no mesmo PR, aceite de campo assinado C dono + validação FDE nos P0/P1.

## Extensões de paridade competitiva (2026-12-12, matriz 79 funcionalidades)
Sem épico duplicado: estendem épicos existentes. B1.3 facturación masiva/prefacturación
pronto pago · B1.4 Nequi/Daviplata/Bre-B via provedor · B1.6 voto secreto, regra 70%,
revogação de poder, pacote CSV de evidência · B1.8 citofonía nomeada + fallback celular
sem internet, chat portería, notificação serviços públicos · B1.9 reserva paga c/
liberação de cupo, calificação PQRS · B1.11 IA comunicados/OCR egresos · B2.1 exógena
12 formatos · B2.4 manutenção todero foto/custo · B2.7 tarificador parqueadero por
minuto, demográficos · B2.10 IA financeira linguagem natural, contador multi-empresa ·
B2.11 contexto empresa de vigilância · B2.12 rondas QR/NFC, programa hardware parceiro
llave en mano, portería remota operada por parceiro · B3.1 marketplace vecinal
compra/venda · B3.3 câmeras ligadas ao acesso, facial/LPR (habeas data), tarefas
agente, risco de mora, servidor MCP read-only auditado · B3.4 centros comerciais/uso
misto, apps nativas nas lojas. Nómina (HOMYCO): paridade por integração/export B2.9,
folha própria fora por D11/ADR-007. Bitcoin (portea llms.txt): fora, risco sem demanda.

## Manutenção preventiva (2026-12-12, foto Puerta Dorada Cristalina)
Sem módulo novo: estende M11 (preventivo/OT) + M23 (ativos) + M24 (fornecedor/contrato)
+ M44 (certificações) + M26 (seguros), épico B2.4 ampliado; corte vendável pode
antecipar para Onda 1 (E-MAN-1+2+3, ~8 sem: quadro digital + OT evidência + semáforo
legal) se o piloto pedir. Spec executável em `../manutencao/`
(01 enquadramento/código, 02 desenho/integrações/spec, 03 normas/catálogo/FDE);
relatório `gestiaph-manutencao-preventiva-relatorio.md`. Migration em
3 turnos na fila viva, sem slot prometido; regra C `TO gestiaph_app`.

## Check-points QR por equipe (2026-12-12, ordem do Julio)
Sem módulo novo: estende M21 Seguridad (motor único `purpose`
vigilancia/aseo/inspeccion/mantenimiento consumido por M52/M11/M24/M3), épico
B2.12 ampliado; 8 épicos E-CP-1..8, ~17 sem-equipe, corte vendável E-CP-1+2+3
= 7 sem, antecipável à Onda 1 se o piloto pedir. Spec executável em
`../checkpoints/` (01 catálogo 95 tipos, 02
desenho/integrações/spec, 03 implantação FDE/normas); relatório
`gestiaph-checkpoints-relatorio.md`. Migration em 2 fatias na
fila viva, sem slot prometido; regra C `TO gestiaph_app`. Provisionamento em
dois níveis: essencial (pontos críticos de ronda) e completo (catálogo por
piso) — decisão do conjunto na configuração.

## Marketplace de fornecedores B2B — insumos e serviços (2026-12-12, ordem do Julio)
Sem módulo novo e sem terceira classe: fornecedor-empresa é a classe condomínio
expandida de pessoa para empresa — M43 licitação/RFQ (70%, consumido) + M24
cadastro/OC/CxP (20%, domínio órfão vira backend) + M27 vitrine (25%, padrão
catálogo opt-in); B2.11 ampliado, B3.1 segue classe residente. Catálogo 64
categorias (28 insumos + 36 serviços, gate legal duro 19/médio 26/baixo 19,
preço com fonte 9/64 — resto SF até cotação do piloto). 9 épicos E-MKT-1..9,
~24 sem-equipe; corte vendável E-MKT-1+2+3 = 8 sem fecha B2.11 sem dinheiro de
residente; lançamento por liquidez: Onda 1 consumível semanal, Onda 2 agenda
técnica, Onda 3 contrato/projeto. Monetização híbrida **decidida na D22 (Julio,
2026-12-13)**: comissão de insumo só como fatura declarada
plataforma→fornecedor, declarada ao consejo, faixa 2–5% "a testar", 0%
sobre contrato recorrente e nunca retenção/split sobre pagamento/CxP do
condomínio (+ assinatura fornecedor, lead emergência); motor parametrizado
por categoria. Fornecedor não é tenant nem membership: plano global +
engagement tenant-scoped c/ GUC vendor restritivo; contexto fornecedor dentro
do contexto 6, total segue 7. Spec em `../marketplace/`
(01 catálogo/mercado, 02 modelo/monetização/regras, 03 spec executável);
relatório `gestiaph-marketplace-fornecedores-relatorio.md`.
Migration em 3 fatias na fila viva, sem slot prometido; regra C.

## Pontuação de colaboradores (2026-12-12, pergunta direta do Julio)
**Sem módulo novo: extensão do M52** (Equipo operativo/workforce), fatia M52-5
ampliada de ciclo periódico (`performance_reviews`, RN-6/RN-7, gate G-RH-EVAL)
para ledger contínuo de pontos que alimenta o ciclo — saldo inicial 1000,
faixas Destacado/Cumple/Observación/Plan de mejora/Revisión formal, ação
sempre humana, nenhuma sanção/glosa automática. Produtores donos do fato:
M21 check-points QR/NFC (D19), M11 OT, M5 PQRS, M39 assistência/escalas M52,
M76 SG-SST; pessoal `vendor` fora do ponto individual (RN-6), agrega no
`VendorScorecard` M24 p/ SLA/glosa; consejo só agregado k≥5 sem ranking;
colaborador vê extrato completo e apela (5 dias úteis, decisão em 10, silêncio
= apelação aceita); alertas/extrato via M74 Baileys (D6) com fallback.
Simulação 90 dias provada na spec: excelente 1000→1177 (Destacado sem. 4),
mediano 1000→1024 (sempre Cumple), baixo 1000→824 Plan de mejora (sem. 5–7)
→965 Cumple (sem. 13) — distingue sem condenar mês ruim. 4 épicos E-PUN-1..4,
~11 sem-equipe, dentro de B2.9 (Onda 2; E-PUN-1 em modo sombra antecipável ao
fim da Onda 1 se M52 core + 1 produtor prontos; faixas só ativam após
G-RH-EVAL/Q-5 e 60 dias de sombra calibrando pesos). Spec executável em
`../pontuacao/03-spec-simulacao.md`. Migration em 1 fatia na
fila viva, sem slot prometido; regra C `TO gestiaph_app`.

## Catálogo de faltas e processo disciplinar (2026-12-12, ordem do Julio)
**Sem módulo novo: extensão do M52**, junto à pontuação (B2.9). Classificação
do Julio em **4 níveis — leve · média · grave · extremamente grave** — com
reincidência subindo um nível como regra do sistema (3 leves/90d → média;
2 médias/90d → grave; 1 grave firme/180d → extremamente grave). Vias: leve/
média = só pontos (média reincidente = advertência formal + pontos); grave =
processo disciplinar art. 115 CST/Ley 2466; extremamente grave = processo
imediato + medida de segurança, sem esperar faixa de pontos (score alto não
imuniza). Pontos por fato confirmado reconciliados com base 1000: leve
−1..−5 · média −6..−15 · grave −16..−40 · extremamente grave −41..−80,
1 fato = 1 débito (sem dupla punição com advertência/suspensão); vendor sem
ponto individual (RN-6), cliente cobra serviço via dossiê + solicitação de
correção anti-coadministração. Procedimento em 11 etapas (detecção, triagem,
evidência com legal hold/hash — QR/NFC D19, câmera, minuta, foto —, medida
de segurança ≠ sanção com revisão ≤72h, pliego/descargos ≥5d/audiência/
decisão motivada/impugnação/execução/arquivo), 5 templates es-CO (acta,
llamado de atención, pliego de cargos, decisión, solicitud de corrección del
servicio) com advertência pré-gate. 4 épicos E-FAL-1..4, ~12 sem-equipe,
Onda 2 dentro de B2.9 (corte E-FAL-1+2 = 7 sem); 10 tabelas novas além das 6
do ledger, 17 contratos Zod, 24 rotas, telas colaborador/líder/administrador/
consejo agregado k≥5/empresa fornecedora/L1, seed com 6 casos. Spec
executável em `../faltas/03-procedimentos-spec.md`
(frentes 1/2 plugam o catálogo de condutas `F-###`). Migration em 2 fatias na
fila viva, sem slot prometido; regra C `TO gestiaph_app`. **Gate G-FAL:**
advogado trabalhista CO revisa/assina catálogo, procedimento e templates e o
RIT de cada empregador é mapeado antes de vender validade jurídica ou ativar
consequência disciplinar real.

## Contestação de pontos e avaliação do responsável (2026-12-12, ordem do Julio)
**Sem módulo novo: agregado único no M52** unificando apelação de pontos
(leve/média via A) e impugnação art. 115 (média via B/grave/extremamente
grave), absorvendo `staff_score_appeals`. Contestável nos **4/4 níveis,
inclusive leve** — muda a profundidade (P1 revisão no app → P2 revisão
reforçada → P3 descargos formais → P4 audiência com testemunhas), não o
direito; gatilhos de escalada sobem a profundidade. Evidências,
justificativas e testemunhas com reserva de identidade (prova secreta não
condena sozinha); contestação em 5 dias úteis congela os pontos, decisão
≤10 dias úteis, silêncio da gestão = pontos aceitos/estornados — mas
**sanção legal nunca nasce do silêncio nem é automática**: advertência
formal, suspensão, multa, terminación e glosa só valem com avaliação,
motivação e assinatura do responsável do empregador (terceirizado: só a
empresa; consejo/residente/plataforma nunca sancionam). Sistema detecta,
registra e propõe; invariante testável de nenhuma sanção `vigente` sem
decisão humana assinada. 4 épicos E-CON-1..4, ~9 sem-equipe incrementais
(corte E-CON-1+4 = 5 sem), Onda 2 dentro de B2.9; 6 tabelas novas + 7
estendidas, 16 contratos, 24 rotas, seed com 5 casos por nível. Spec em
`../contestacao/03-spec-executavel.md`; relatório
`gestiaph-contestacao-pontos-relatorio.md`. Migration em 1 fatia
na fila viva, sem slot prometido; regra C. Gate G-FAL se aplica.

## Autonomia do agente — salvaguardas e policy engine (2026-12-12, frente 3/3)
**Sem módulo novo: camada transversal** sobre M34 audit + M36 aprovações + M74
notificações + catálogo de agentes (M42/M64), consumida pelo módulo dono de
cada ação (M5/M8/M9/M11/M21/M24/M43/M52/M54). Faixas canônicas **A** autônoma
limitada (reversível, baixo valor/risco) · **B** condicionada (aprovação humana
prévia) · **C** nunca autônoma (dinheiro, sanção, ato jurídico — agente só
prepara dossiê) · **C⊘** proibida ao agente (nem rotular: justa causa, fuero,
diagnóstico). LLM nunca decide a própria permissão: policy engine
determinístico versionado (ação × faixa × contexto dos 7 × limites de
valor/risco × confiança calibrada × fase de sombra), negar por padrão, o mais
restritivo vence, tenant só aperta o piso, silêncio nunca aprova. Trilha de
cada decisão com hash-chain por tenant + âncora Merkle diária (retenção 36m);
confiança calibrada (A ≥0,85 informativo / ≥0,90 operacional / ≥0,95 pessoa,
erro de calibração ≤5 p.p., 10 gatilhos de escalação); amostragem estratificada
posterior (A 10–50% → 5–20%, contestado/revertido 100%, revisor ≠ aprovador);
reversão append-only com aviso ao afetado; viés monitorado por coortes
operacionais k≥30 e contrafactual sintético, **0 atributo sensível coletado ou
inferido** (Ley 1581); prompt injection: conteúdo PQRS/WhatsApp/anexo é dado
rotulado, nunca instrução, saída schema Zod, tool allowlist, Baileys (D6) não
prova identidade, QR/NFC só pelo app (D19); responsabilidade plataforma ×
cliente por matriz contratual + seguro dimensionado ao teto de autonomia.
Modo sombra por domínio×ação×tenant (S0 eval → S1 sombra → S2 supervisionado →
S3 autônomo limitado; S2→S3 exige ≥60d, ≥300 aprovações, precisão ≥97/99%,
reversão ≤1%, 0 erro grave; 8 gatilhos de rebaixamento automático, 3
kill-switches). Spec executável em `../autonomia/03-salvaguardas-spec.md`
(Architect + Database + Design Patterns C): 14 tabelas novas + 5 estendidas,
18 contratos Zod, ~28 rotas, fila de aprovação nos 7 contextos, métricas
(precisão, reversão, escalação, calibração, disparidade), seed com catálogo de
24 ações e 40 decisões. 6 épicos E-AUT-1..6, ~14 sem-equipe (corte vendável
E-AUT-1+2+3 = 8 sem: policy + trilha + fila, agente supervisionado; S3 só por
domínio com sombra cumprida); E-AUT-1/2 junto a B0.6/B1.11 (IA assistida não
vai a produção sem trilha), E-AUT-3/4 Onda 1, E-AUT-5/6 Onda 1/2. Migration em
2 fatias na fila viva, sem slot prometido; regra C `TO gestiaph_app`.
**Gates G-AUT-1/2:** asesor jurídico CO valida matriz de responsabilidade,
anexo contratual e seguro, e Ley 1581/RNBD fecha responsável/encargado e
subencargado de IA, antes de vender autonomia com efeito; G-FAL/G-RH-EVAL
seguem valendo para pontos/faltas.

## Cobrança a residentes — cuota fija e cuota variable por costos (2026-12-12)
Decisão do Julio: duas formas de cobrar (valor fixo mensal ou método variável
— esclarecimento 14:12 -05: outro nome, valor varia com custos não fixos como
em empresa/residência), fundo de reserva e taxas extras nos dois, desenhadas
a partir da Ley 675/2001. Nome de produto: **cuota fija mensual** × **cuota
variable por liquidación de costos** (técnico `fixed` × `variable_liquidation`).
Índice de distribuição é sempre o coeficiente (art. 25-3): fixo = presupuesto
aprovado ÷12 × coeficiente congelado (igual para todos/por tipo bloqueados como
regra de expensas — já anulados em juízo, Manizales 2020); variável = custo
real causado do mês anterior liquidado por coeficiente, rubricas em 6 classes
(F1/F2/V1/V2/E1/X) com evidência obrigatória, dentro de banda aprovada em ata
(tetos por rubrica/mensal/acumulado; estourou, difere visível ou caminho
legal), defasagem de 1 mês com capital de giro como requisito de ativação,
suavização opcional (anticipo+ajuste ou reserva de estabilização ≠ fondo de
imprevistos). Fundo de imprevistos obrigatório ≥1% (art. 35), suspensão aos 50%
com ato de assembleia, sem devolução na venda. Extras em 3 naturezas
(extraordinária 70% se >4×/ano; uso/exploração com IVA/FE; multa com devido
processo e teto 2×/10×). Mora teto 1,5× IBC (art. 30). Sem módulo novo: M8 +
M45 + M9 + M1; 18 tabelas novas + 1 estendida, RLS regra C, 22 contratos, 26
rotas, motor maior-resto fechando ao peso, seed nos dois modelos, emissão como
ato humano. 6 épicos E-COB-1..6, ~21 sem-equipe com delta do variável
(anexo 04, +2), dentro de B1.3 (+ imputação
B1.4); migration em 3 fatias na fila viva, sem slot prometido. Relatório em
`gestiaph-cobranca-residentes-relatorio.md`, specs em
`../cobranca/`. Gate: revisão jurídica/contábil CO dos
percentuais/tetos antes de vender validade.
Receitas extras e fundos (anexo 05, decisão do Julio 2026-12-12 14:15 -05):
aluguéis, estacionamento, ADS e outros entram no fundo apropriado — padrão
100% do líquido ao Fondo de inversión y mejoras (Ley 675 art. 19 §2º),
separado do fondo de imprevistos legal, que não recebe extra por padrão.
36 receitas catalogadas com IVA/FE e aprovação; 4 fundos, matriz de
destinação versionada por assembleia, proibições anti-mascaramento; spec
delta E-COB-7a/b, +4 sem-equipe (frente ~25), dentro de B1.3.

## Parcerias, permuta e contrapartidas em contratos (2026-12-12, ordem do Julio)
**Sem módulo novo: atributo governado do contrato** — M24 (dono do arranjo) + M43
(proposta composta comparável) + M8/M45 (fundos/destinação, reusa `extra_revenue_*`)
+ M36 aprovações + M34 audit; dentro de B2.11, depende B1.3/B2.1 p/ FE/retenções
plenas. Estado verificado no clone: 13 arranjos avaliados, **0 código operável, 5 só
spec, 8 nada**; proposta M43 é escalar em dinheiro e o match M24 rejeita
desconto/factura zero/bonificação — arranjo real nasceria invisível num PDF.
Catálogo CO de 16 arranjos (permuta total/parcial, descontos, bônus em espécie,
patrocínio/naming, comodato, revenue share, piloto, obra×prazo, comércio local,
rebates) com tributação por arranjo: "sem dinheiro" ≠ sem imposto (valor comercial
obrigatório, IVA/FE dos dois lados em 8/16, desconto condicionado não reduz base,
AIU vigilância/aseo, PEV publicidade). Regra central: **toda contrapartida com valor
de mercado lançado dos dois lados** — custo bruto c/ SLA/glosa iguais ao pago +
receita bruta de exploração c/ líquido ao fundo apropriado (padrão 100% Fondo de
inversión, Ley 675 art. 19 §2º); compensação é forma de pagamento, lançamento
líquido de permuta proibido por invariante. **Matriz das 10 partes** (princípio de
ecossistema do Julio 14:27 -05: condomínio, residentes, consejo, administrador,
administradora, fornecedor, comércio local, plataforma, contador/revisor, autoridade
tributária — ver/decidir/ganhar/arriscar/contestar viram permissão/tela/teste
T-PARTE); segregação proposta×aprovação, revelação simétrica, plataforma nunca parte
oculta, dado de residente nunca vendido. Faixas A administrador (≤10% contrato) /
B consejo (≤30%) / C assembleia (>30%, exclusividade, naming, revenue share,
obra×prazo, >24m; 70% coeficientes quando art. 46 exige) + bloqueio duro: rebate à
administradora sem revelação/autorização expressa. Licitação M43 compara custo total
ajustado (haircut 20% s/ não-caixa, valor presente) — permuta compete com dinheiro
no mesmo número. Exemplo ao peso: manutenção $4.760.000 × ADS $1.785.000 →
compensação, caixa $2.975.000, FINV +$1.500.000. 6 épicos E-PAR-1..6, ~16
sem-equipe (corte vendável E-PAR-1+3+4 = 9 sem); 7 tabelas novas + 5 estendidas,
14 contratos, ~18 rotas, seed es-CO; migration em 2 fatias na fila viva, regra C.
Spec em `../parcerias/` (01 estado/evidência, 02 catálogo/legal,
03 desenho/exemplo/spec); relatório `gestiaph-parcerias-permuta-relatorio.md`.
**Gate G-PAR:** revisão jurídica/contábil CO antes de vender validade fiscal do arranjo.

## Inadimplência — gestão de mora (2026-12-12, ordem do Julio 14:22 -05)
Estado verificado no clone: 14 módulos tocam o tema, 0 completos, 0 tabelas/
0 telas/0 seed de cartera, 97 testes de domínio órfãos (M8 aging/juros/
imputação/dunning, M54 janela Ley 2300); dono nominal M8, dono de fato
nenhum. **Sem módulo novo:** fatia nomeada dentro de M8 (dono) + M9 + M54
(régua Ley 2300) + M22 (jurídico); M58 absorvido como score interno
explicável; M74 canal (Baileys D6 opt-in). Sensibilidade protegida por
travas no banco, não por fronteira de módulo. 9 estágios E0 prevenção →
E8 castigo que não extingue dívida, sobrepostos acordo/contestação/
hardship com decisão humana; juros teto 1,5×IBC parametrizado mensal SFC
(dez/2026 ≈2,16%/mês) sem anatocismo; contato `sent` fora da janela
Ley 2300 impossível no banco; acordo sem aprovação humana impossível;
nenhuma tabela/rota de lista pública de devedores (publicação interna
art. 30 desligada por padrão); restrições só ao não-essencial, nunca
acesso/serviço essencial; voto do moroso permitido; prescrição 5+5 anos
visível; honorários em três bolsos sem repasse automático; centrais de
risco desligadas; cessão de cartera fora da v1. Princípio de ecossistema
(Julio 14:27 -05): 12 partes com matriz vê/decide/paga/contesta — devedor,
em dia, não residente, arrendatário (recorte do período), consejo só
agregado, administrador, administradora L1, contador/revisor (provisão/
aging), advogado só no engagement, plataforma sem nominal, fornecedor/
colaborador só o próprio pagamento, portería sem dado; 9 tensões com
arbitragem, 24 deltas de spec. 26 tabelas novas + 5 estendidas (delta da
cobrança), 32 contratos Zod, 40 rotas, 18 telas, 39 testes nomeados, seed
CO_E com os 9 estágios. 8 épicos E-MOR-1..8, ~23 sem-equipe; corte
vendável E-MOR-1..4 = 12 sem na Onda 1 dentro de B1.5 sobre B1.3/B1.4/B1.1,
jurídico Onda 2 em B2.2. Relatório em
`gestiaph-inadimplencia-relatorio.md`, specs em
`../inadimplencia/`. Migration em 4 fatias na fila viva,
sem slot prometido; regra C `TO gestiaph_app`. **Gate G-MOR:** advogado CO
(+ contador p/ provisão) antes de ativar restrição, prejurídico, título,
publicação interna ou central de risco em tenant real.

## Cobertura total — varredura de ecossistema (2026-12-12, diretriz Julio 14:27/14:29 -05)
Reconciliação de todas as frentes: 77 módulos, 88 serviços, 79 paridade,
97 telas, 29 temas dinheiro/pessoas/legal, 86 linhas plataforma/integrações,
68 partes do ecossistema (56 tipos + 12 externos novos) × conta/tela/direito/
canal/contestação × 10 fluxos. Estado: módulos 0 completos, média ≈27%,
11 só nomeados; matriz de partes presente 12/77 e 6/29 temas; specs b* são
stubs de 17 linhas, não executáveis. **63 lacunas completadas** (14 módulos/
serviços/paridade ≈72 sem + 15 dinheiro/pessoas/legal ≈141 sem + 34
plataforma/partes em 12 épicos E-C01…E-C12 ≈46 sem; ~58 únicas após dedupe,
deduplicar estimativas com B1/B2 ao publicar), cada uma do brainstorm à spec
executável (tabelas RLS regra C, contratos, rotas, telas, seed es-CO, testes
cross-tenant/cross-role/T-PARTE, aceite, dono C, onda). Zero módulo novo além
de M76/M77/M78 catalogados; zero restantes só nomeados sem dono; ~20
recusadas com motivo e gatilho (folha própria D11, Bitcoin, imobiliário D12,
executar vigilância/aseo D10, WhatsApp oficial D6, venda de dado, lista
pública de devedores, rebate oculto, cuota igual como expensa, agente que
sanciona/paga etc.). **Gate novo de pronto (L14, B0.1/B0.8):** nenhum épico
fecha sem matriz de partes do ecossistema. SAC/observabilidade/anti-fraude
antecipados para Onda 2. D6 Baileys supersede "WhatsApp oficial" dos
blueprints 04/05. Reconciliar G-B15 (cuota igual no anexo cobrança/03) antes
do PR de B1.3. Relatório `gestiaph-cobertura-total-relatorio.md`,
anexos `../cobertura/` (01 módulos/serviços/paridade,
02 dinheiro/pessoas/legal, 03 plataforma/integrações/partes). Migrations na
fila viva, sem slot prometido; gates de asesor CO por frente antes de vender
validade ou ativar consequência real.
Auditoria de cobertura (anexo 06, diretriz do Julio 14:29 -05 — nenhuma
lacuna só nomeada): 120 lacunas distintas — 34 já cobertas com dono+aceite,
67 fechadas agora, 19 recusadas com motivo. Bordas fechadas por 8
sub-épicos novos E-MOR-9 onboarding/migração histórica (Banco de dados C,
Onda 1), E-MOR-10 partes/títulos/eventos de vida (Arquiteto C, Onda 1→2),
E-MOR-11 dinheiro excepcional (Banco de dados C, Onda 1), E-MOR-12
prevenção pronto pago/débito automático (Arquiteto+Integrações C, Onda 1),
E-MOR-13 privacidade/retenção/auditoria nominal (Segurança C, Onda 1),
E-MOR-14 gate G-MOR operacional + calibração do piloto (Segurança+Design
Patterns C, Onda 0→1), E-MOR-15 continuidade/operação (Integrações+FDE C,
Onda 1→2), E-MOR-16 rotas/testes/seed/papéis (Arquiteto+System Designer C,
Onda 1–2); ~+12 sem líquidas sobre os ~23 (frente ~35 sem-equipe),
subconjunto pré-piloto +4 sem (migração básica, dinheiro excepcional,
privacidade mínima, paz y salvo no corte). Recusados com motivo: lista
pública/ranking, marketplace de cessão/factoring v1, módulo novo/BPO agora
(gatilho quantificado), WhatsApp oficial (D6), score como decisão/preço,
restrição de essencial, condonação/castigo automático, visita domiciliar/
robô de ligação, moeda estrangeira, tradução completa v1, app nativo de
cobrança. Spec em `../inadimplencia/06-cobertura-lacunas.md`.

## Ocupação e vínculos — proprietários × inquilinos (2026-12-12, ordem do Julio 14:31/14:35 -05)
Estado verificado no clone: só 2 relações pessoa↔unidade
(`copropietario`, `residente`), 0 rotas/0 telas de vínculo, `inquilino`
0 ocorrências, visitante somente-leitura; 26 situações = 0 suportadas,
8 parciais, 5 só spec, 13 ausentes; 22 lacunas (6 P0, incl. sem CRUD do
vínculo, arrendatario inexistente, membership sem vigência/revogação).
Taxonomia de dois ramos (correção Julio 14:35): **Proprietários**
13 situações/9 subdivisões × **Inquilinos** 13/10 (longo prazo Ley 820
≥30d, temporário turístico <30d Airbnb/Booking/direta autorizado e não
autorizado, subarrendamento, comodato, familiar, comercial etc.) +
**fora de ramo** 14 situações justificadas (trabalhista, presença sem
tenência, estado/processo, condição transversal); ramo é atributo do
vínculo, existe no modelo (`occupancy_bond.branch+subdivision` contra
catálogo, invariantes) e nas telas (navegação Propietarios | Inquilinos
| Fuera de rama). Locação curta: proibição só com RPH registrado,
reforma de destinação 70% coeficientes (Ley 675 art. 46), silêncio =
`no_expresa_en_RPH`; RNT/TRA/SIRE do anfitrião; detecção proporcional
sem vigilância abusiva, 0 sanção automática, agente sinaliza e humano
decide. Matriz 16 partes do ecossistema → permissão/tela/teste.
Enquadramento **decidido: módulo novo M79 (D25, Julio 2026-12-13)** —
fecha o gate G-M79-ENQUADRAMENTO/D-M79-1 (não expandir M1+M18); M79 segue
planejado · 0% · P1 · SD, com G-M79-LEGAL-CO, D-M79-REGISTRO e
D-M79-INTEGRACAO abertos e migration sem slot. Fronteiras com M1/M3
portería/M8 cobrança (pagador
dono×inquilino, solidariedade art. 29)/M74. 10 tabelas novas + 5
estendidas RLS regra C, 18 contratos, 25 rotas, 26 telas/7 contextos,
seed es-CO 18 cenários, 46 testes. 6 épicos, ~15,5 sem-equipe; corte
vendável 6,0 (fundação do vínculo + portería/credencial QR/PIN offline)
na Onda 1, temporário/Airbnb completo Onda 2. Relatório
`gestiaph-ocupacao-vinculos-relatorio.md`, anexos
`../ocupacao/` (01 estado/evidência, 02 catálogo/
legal CO, 03 desenho/matriz/spec). Migration em 5 fatias na fila viva,
sem slot prometido. **Gate jurídico CO:** 10 perguntas (voto arrendatario,
documento/retenção visitante-huésped, RPH/locação curta, taxa de uso)
antes de prometer ao cliente ou ativar consequência real.

### Fluxo Airbnb autorizado + controle de chaves (2026-12-12, Julio 14:40/14:42 -05)
Condomínio autoriza locação curta (política com fonte do RPH, 4 modos,
9 limites, taxa só se aprovada) → proprietário/inquilino autorizado/
gestor cadastra estadia e inquilinos temporários (API oficial/iCal/
manual, sem scraping) → QR/PIN temporário offline → portería registra
check-in e entrega chaves → notificações de check-in/check-out (18
templates es-CO; app, Baileys opt-in D6, email; Ley 2300 só cobrança;
consejo agregado) → estadia (regras/zonas/emergência/PQRS sem conta) →
check-out com conferência de chaves e expiração automática de acessos.
15 exceções, privacidade Ley 1581 (14 campos mínimos, 12 proibições),
matriz 12 partes; hóspede 0 contas/0 telas; 0 sanção automática.
**Controle de chaves no módulo:** inventário 12 classes (física, PIN,
NFC, garagem, zonas comuns, salas técnicas, emergência lacrada, mestra
limitada), custódia portería com contagem de turno, entrega/devolução
append-only por vínculo/estadia, lacre com abertura a dois, cópia só
autorizada, perda/troca de fechadura com custo por ramo, não devolvida
no check-out sem reter documento/bagagem, limpeza/manutenção entre
estadias, auditoria; matriz 19 partes. Spec delta E-AIR 10,5 sem-equipe
(corte 6,5) + chaves completas 9,0 (corte 4,5, deduplicar básico),
RLS regra C, migration em fatias sem slot prometido, gate jurídico CO.
Anexo `../ocupacao/04-fluxo-airbnb-checkin-checkout.md`
(04a–04d).

### Cadastro completo e simples de inquilinos temporários (2026-12-12, Julio 14:47 -05)
Proprietário cadastra TODOS os inquilinos temporários com dados,
documento de identificação anexado e período da estadia — simples porém
completo. Formulário 4 camadas/31 campos campo a campo (obrigatório/
opcional/condicional e por quê): essencial <2 min (unidade, período com
horas, principal+documento, contatos, contagem; p95 <120 s medido no
seed/E2E e critério de piloto ≥30 cadastros), completa sem fricção
(todos os adultos com documento, menores contagem+responsável, veículo/
placa, pet, canal/código da reserva, RNT herdado somente-leitura,
acessibilidade, emergência, observações por visibilidade). Documento:
foto/arquivo no cofre cifrado (envelope encryption, chave por tenant),
OCR lista branca com confirmação humana, 9 tipos CO/estrangeiro
(cédula, extranjería, passaporte MRZ, PPT, origem; tarjeta/registro só
visual), conferência na portería sem reter e sem ver a foto (últimos
3 dígitos), mascaramento campo×parte, retenção 11 categorias Ley 1581,
consentimento es-CO, 14 "nunca pedir"; reformula só PR-02 do 04b
(retenção física/selfie/facial seguem proibidos). Simplicidade: importar
reserva API/iCal/manual sem scraping, reuso de recorrente por referência
cifrada+HMAC com consentimento revogável, link seguro sem conta (token
hash, 1 estadia, expira 7d/check-in+2h, es/en/pt), rascunho cross-device,
edição até check-in, lote CSV multi-unidade, app/web, offline com
conflito por fato, WCAG 2.2 AA. Regras: 3 níveis de completude e gate de
10 itens no banco — sem `completa_para_acceso`, sem QR/PIN e sem chave
(exceto socorro/registro assistido); 10 exceções com dono humano,
dedupe/sobreposição por constraint, capacidade menor unidade×política,
8 vias de cadastro com delegação limitada (gestor, inquilino autorizado
expresso), 0 sanção automática. Matriz 16 partes → permissão/tela/teste.
Spec delta sobre 04c: 8 tabelas novas + 6 estendidas RLS regra C,
28 invariantes, 26 contratos, 30 rotas, 11 telas, seed 16 cenários,
64 testes + 32 DOC-T + 20 aceitação (deduplicar). Épicos E-REG 7,0
sem-equipe incremental (deduplicar E-AIR-02/03), corte vendável 3,5
(essencial+link+iCal/manual); migration 5 fatias F-REG na fila viva sem
slot prometido; gate jurídico CO 12 perguntas. Anexo
`../ocupacao/05-cadastro-inquilino-temporario.md`
(05a–05c).

### Funcionários e diaristas dos residentes — M72 materializado (2026-12-12, Julio 14:50 -05)
Controle de funcionários/diaristas DOS residentes: 24 tipos
(interna/externa, diarista, niñera, cuidador, enfermeira domiciliar,
cozinheira, motorista, jardineiro/piscineiro da unidade, trainer,
professor, técnico recorrente etc.), vínculo direto × agência/empresa
× marketplace classe residente, mesma pessoa em N unidades = N
vínculos isolados. Enquadramento: **materializar o M72 já catalogado**
(B2.7, Onda 2) — não módulo novo, não fatia de M52 (coemprego/
pontuação regime D: 0 dos 24 pontuam), ocupação M79 como camada de
identidade/acesso, portería consumidora de credencial; fallback sem
M79 +1,5 sem-equipe. Cadastro pelo residente em camadas: essencial
<2 min (9 campos, documento foto/OCR em cofre), completa 12 campos,
consentimento 4 escopos, Ley 1581 — portería vê nome/função/horário/
últimos 3 dígitos, nunca a foto nem a vida laboral (dado classe B sem
policy p/ admin/consejo/portería/vizinho). Controle QR/PIN/tag
offline sem email/smartphone, notificação ao residente (app/Baileys
opt-in/email, 11 templates es-CO), frequência/horas como relatório
não-folha visível ao trabalhador, dia extra/acompanhante/substituto
com credencial própria, pausa/encerramento imediatos revogando
QR/PIN/chave na mesma transação, saída sempre permitida, ocorrência/
contestação dos dois lados, 0 sanção automática/score/lista negra/
documento retido/conta do trabalhador; 14 exceções com dono humano.
Legal CO com fontes (Ley 1788, Ley 2466/2025, Decreto 0993/2026
trabalho doméstico, cotização por semanas, menor, PPT): condomínio
nunca empregador/coempregador, plataforma lembra (afiliação/PILA/
prima/contrato) e exporta, nunca paga/desconta/sanciona nem
condiciona acesso a PILA; 10 invariantes legais, gate 12 perguntas.
Spec: 10 tabelas novas + 5 estendidas RLS regra C, 20 invariantes de
banco, 20 contratos, 28 rotas, 14 telas, seed 12 cenários, 48
testes, migration 4 fatias sem slot prometido. Épicos E-FUN-01..05
11,0 sem-equipe, corte vendável 5,0 antecipável ao fim da Onda 1;
completo em B2.7. Relatório
`gestiaph-funcionarios-diaristas-relatorio.md`, anexos
`../funcionarios/` (01–03).

### Funcionários/diaristas — integrações e funcionalidades (2026-12-12, Julio 14:56 -05)

Mapa de integração do M72 com o catálogo inteiro: 78/78 módulos
(16 forte, 37 fraco, 25 não por desenho — dinheiro/fiscal/cobrança é
recusa desenhada), 10 eventos centrais, 12 testes INT-FUN, dado
classe B nunca sai do par empregador↔trabalhador. Brainstorm 62
ideias = 36 entra (19 delta novo: limpeza entre estadias por
check-out, PIN por turno, diária com comprovante, lembretes
PILA/prima, substituição, avaliação privada, acidente/seguro,
compras/reembolsos, agenda/checklist, encomendas, zonas comuns com
criança/idoso, emergência, carta de recomendação), 18 expansão
(marketplace com acesso pronto só com gate SPE), 8 recusadas com
motivo (escrow, crédito, folha própria, score/lista negra, screening,
vigilância contínua, IA classificadora, pool do condomínio). Spec
delta F1–F14: 13 tabelas novas + 8 estendidas RLS regra C, 38
contratos, 51 rotas, 11 telas, 64 testes, E-FUN-06..10 = 16,5
sem-equipe, corte do delta 4,5 (9,5 combinado); M72 base+delta 27,5
sem-equipe. Anexo `../funcionarios/04-integracoes-funcionalidades.md`
(04a–04c). **Correção 15:04:** F4 (diária pelo app, 2,0) supersedida
pela regra D20 — base+04c ajustada 25,5 sem-equipe.

### Regra D20 — só pagamentos do condomínio no app (2026-12-12, Julio 15:04/15:05 -05)
**Regra geral da plataforma:** cuota, fundos, taxas e demais valores
devidos ao condomínio pagam-se no app; **serviços de terceiros
nunca** (diarista/trabalhador do residente, profissional classe
residente, fornecedor do residente) — sem modo habilitado, sem
configuração por condomínio, sem intenção/trilho/custódia/comissão
sobre terceiro. Para terceiro fica só o campo de dados de pagamento
informado pelo recebedor (Nequi, Daviplata, chave Bre-B, conta, QR
validado, espécie); residente paga fora, registra comprovante,
trabalhador confirma (ack). M72: anexo
`../funcionarios/05-pagamento-fora-do-app.md`
(05a–05c), delta E-FUN-11..12 = 3,5 sem-equipe, corte 3,5; M72
somado 29,0 sem-equipe, 12 épicos, corte combinado 13,0; ausência
de pagamento a terceiro no app é invariante testável.
**Reconciliação decidida (D22/D23, Julio 2026-12-13):**
marketplace classe residente/profissionais sem pagamento protegido
Wompi e sem comissão transacional — lead fee/assinatura fora do app
(blueprint `05-dashboards-marketplace.md` e spec B3 reconciliados;
B3.1 anotado); comissão em insumo do marketplace de fornecedores do
condomínio só como fatura declarada plataforma→fornecedor, declarada
ao consejo, nunca retenção/split sobre pagamento/CxP, 0% sobre
contrato recorrente (D22).

### Módulo de cobrança completo — M8 Cobranza integral (2026-12-12, Julio 15:08 -05)
Módulo de primeira classe promovendo o M8 (absorve M54/M58, ledger
único, próximo ID livre M80), integrado a todo o sistema, agentes +
humanos, psicologia/economia comportamental com fontes dentro da lei:
17 técnicas avaliadas, vergonha/framing-ameaça/dark pattern recusados
com evidência, neurociência 0 feature (mito), jornada E0–E8 com 21
templates es-CO + 35 variantes/6 perfis, cadência mais restritiva que
Ley 2300, A/B ético por copropiedad com parada por dano, D20. Spec:
51 tabelas novas + 5 estendidas RLS regra C, 66 contratos, 80 rotas,
~58 sem-equipe, corte vendável ~23, migration 7 fatias sem slot, gate
jurídico CO 13 perguntas. Relatório
`gestiaph-modulo-cobranca-relatorio.md`, anexos
`../modulo-cobranca/` (01 pesquisa, 02 jornada,
03 enquadramento/spec).

### Agentes de voz e conversa na cobrança — delta E-VOZ (2026-12-12, Julio 15:15 -05)
Agentes TTS conversando com devedores: nota de voz assíncrona no
WhatsApp via Baileys como canal de voz principal, texto e email
conversacional com o mesmo agente, chamada síncrona só SIP/PSTN
identificado (VoIP Baileys proibido p/ devedor real). Agente
identificado, opt-in por canal/modalidade, Ley 2300+ com trava,
sem saldo no WhatsApp, lint anti-ameaça, kill switch, turno
registrado no SAC. TTS Azure es-CO + STT faster-whisper
self-hosted, ≈US$ 0,03–0,05/conversa. Delta: 17 tabelas novas + 6
estendidas RLS regra C, 28 contratos, 36 rotas, 36 testes, ~20
sem-equipe, corte ~9 texto / ~12 com voz, gate G-VOZ. Anexo
`../modulo-cobranca/04-agentes-voz-conversa.md`
(+04a/04b/04c).

## SAC canal único (D21, 2026-12-12)

M33 expandido como canal único obrigatório residente↔condomínio e condomínio↔administradora: 6 portas (app, WhatsApp Baileys D6, email, telefone TTS, QR/NFC hall, presencial assistido), uma conversa só com protocolo/SLA; saída do condomínio sempre registrada antes/junto do envio (M74 transporta, SAC registra); voz 100% transcrita com áudio vinculado. PQRS M5 vinculado sem perder o rito. 6 épicos E-SAC, 16 sem-equipe (≈4 já na cobertura — deduplicar), corte vendável 6 sem-equipe antecipado à Onda 1 (B1.9/B1.10); L1/canais/L0 Onda 2, KB/IA 2→3; B3.4 perde o item M33 SAC. Spec: `gestiaph-sac-relatorio.md` + anexos. Gate G-SAC (13 perguntas) antes de prometer validade.

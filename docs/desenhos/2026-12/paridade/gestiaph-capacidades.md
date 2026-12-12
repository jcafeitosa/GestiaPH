# GestiaPH — Inventário interno de capacidades (insumo para matriz de paridade)

> **Reconciliação D20 (2026-12-12):** B3.1 “Wompi retenção + comissão” supersedido — marketplace classe residente sem pagamento pelo app (lead fee/assinatura).


**Data-base:** 2026-12-12. **Fontes lidas:** `../blueprint/06-backlog-ondas.md`,
`gestiaph-blueprint-relatorio.md`, `gestiaph-modulos-relatorio.md`,
`gestiaph-administradoras-servicos-relatorio.md`, `gestiaph-dashboards-relatorio.md`,
`gestiaph-top10-administradoras-relatorio.md` (+ conferência pontual da decisão D6 em
`../blueprint/07-decisoes.md`).

**Como ler este inventário (regra anti-vaporware para a matriz de paridade):**

- **Operável/parcial** = tabela + rota (+ tela, quando indicado) na main, uso real parcial.
  Nenhum módulo está completo; "parcial operável" nunca significa "pronto para vender sozinho".
- **Spec/domínio** = documento ou lógica pura testada sem tabela/rota/tela. Não opera serviço.
  Na matriz, conta como **ausente hoje** e presente só na onda indicada.
- **Desenhado** = dashboard/fluxo especificado (7 contextos, 97 telas v1), sem código correspondente.
- Percentuais de módulo são a completude honesta da auditoria de 2026-12-12 contra o escopo da spec.
- D6 aplicada: backlog B1.1 já diz WhatsApp via Baileys (biblioteca não oficial) — ver §2.4.

---

## 1. Os 37 épicos por onda (ID / nome / dono C)

Fonte: blueprint 06 (ordem única reconciliada). Regra: onda não começa com a anterior vermelha
em aceite; migration sempre na fila viva (journal até 0105, próximo 0106 #514 → #659 → #634,
um turno por vez). Estimativas S/M/L/XL e aceites verificáveis estão no blueprint 06.

### Onda 0 — Higiene e fundação (sem provedor novo) · 8 épicos

| ID | Épico | Dono C |
|---|---|---|
| B0.1 | Higiene catálogo/specs (índice 77 módulos, M62/INT resolvidos, status ≥15 specs, specs M59–63/M72–74) | System Designer |
| B0.2 | Higiene papéis/UI (supervisor_seguridad, KPI/lib únicos, locales, tela M17, criar aprovação M36) | Design Patterns |
| B0.3 | Helper RLS regra C (helper gera `TO gestiaph_app`, gate CI policy nova) | Segurança+DB |
| B0.4 | Fila migrations (#514 (0106) → #659 → #634 varredura) | Banco de Dados |
| B0.5 | Fundação vínculos/papéis (check papéis, desacoplar residente da gestão, management_membership, unit_link, 24 testes cross-papel) | SD+DB+Segurança |
| B0.6 | Audit log M34 (audit_log persistido hash-chain) | Segurança+DB |
| B0.7 | Seed demo completo (todos módulos c/ tabela, director/consejo/profissional, 2 conjuntos realistas) | FDE+DP |
| B0.8 | Padrão módulo/BFF (padrão tela/contrato Zod runtime, BFF por shell, adaptador/inbox/outbox) | DP+Integrações |

### Onda 1 — Vendável / piloto (dinheiro + assembleia + canal + portería) · 11 épicos

| ID | Épico | Dono C |
|---|---|---|
| B1.1 | M74 notificações núcleo (in-app+push web+email, preferências, opt-in, templates es-CO; WhatsApp via Baileys por D6) | Integrações |
| B1.2 | Plataforma sobre backend (10–12 telas API pronta, operar SaaS sem SQL) | Arquiteto+DP |
| B1.3 | Orçamento/cartera M8+M45 (presupuesto, liquidação coeficiente, aging, paz y salvo, fundo 1%) | Banco de Dados |
| B1.4 | Recaudo/conciliação M9+M35 (intent pagamento, Wompi/PSE, conciliação, tesouraria) | Integrações |
| B1.5 | Cobrança Ley 2300 M54 (régua, log contato, acordos) | FDE |
| B1.6 | Assembleia M10+M46 (convocação, poder digital, quórum coeficiente, voto único, ata hash) | System Designer |
| B1.7 | Rendição/aprovações M32+M36 (rendição legível, aprovação conselho) | System Designer |
| B1.8 | Portería/paqueteria M3+M4 (visita QR check-in, minuta digital, encomenda foto/assinatura, PIN staff) | FDE |
| B1.9 | Residente operar+pagar (Inicio, pagar, visitas, paquetes, PQRS SLA, reservas) | SD+FDE |
| B1.10 | Administradora operativa (semáforo L1, fila exceções, drill-down auditado, import xlsx Siigo) | SD+FDE |
| B1.11 | IA assistida 1 (triagem PQRS, RAG regulamento, mapeamento import, gateway custo/PII/eval) | Integrações+Arq |

**Alvo fim Onda 1:** serviços completos 21/88 (24%), parcial ~44/88; telas ~75/97;
módulos núcleo dinheiro/assembleia completos. Piloto vendável.

### Onda 2 — Administradora completa · 12 épicos

| ID | Épico | Dono C |
|---|---|---|
| B2.1 | Contábil/DIAN M13+M47 (PUC, journal, fecho, retenções/exógena, sync Siigo/Helisa, PT DIAN) | Banco de Dados |
| B2.2 | Jurídico M22 (cobro jurídico, dossiê, advogado parceiro PC) | FDE |
| B2.3 | Convivência M25 (manual versionado, devido processo, sanção→charge) | System Designer |
| B2.4 | Seguros/patrimônio/preventivo (M26 póliza/sinistro, M23 inventário, agenda legal certificados) | System Designer |
| B2.5 | SG-SST M76 (novo) (perigos, plano anual, exames/EPP, SST contratistas) | FDE |
| B2.6 | Cumplimiento M77 (novo) (Alcaldía, SARLAFT triagem, RNBD, direitos Ley 1581) | Segurança |
| B2.7 | Censos/vida conjunto (M18 mascotas/veículos/trasteos/obras, M56 parqueadero, M72) | FDE |
| B2.8 | Traspaso/revisor (M31 entrega inventariada, revisor dictamen leitura) | System Designer |
| B2.9 | Pessoal sem folha (M52 CRUD, M39 marcação, export novedades, credenciais vigilância) | Banco de Dados |
| B2.10 | Administradora financeira+contador (L1 financeiro, contador multi C1–C6) | DB+Integrações |
| B2.11 | Profissional classe condomínio (conta, engagement, M43 logado, contratos, verificação) | SD+Segurança |
| B2.12 | Segurança/emergências (M21 rondas/pânico, plano/brigada/simulacro) | Integrações |

**Alvo fim Onda 2:** serviços 64/88 (73%); telas 97/97 v1; administradora 12/12.

### Onda 3 — Marketplace, receita e expansão · 5 épicos

| ID | Épico | Dono C |
|---|---|---|
| B3.1 | Marketplace classe residente (vitrine, contratação, reputação/disputa; **pagamento fora do app por D20 — sem Wompi retenção nem comissão transacional**) | Integrações+FDE |
| B3.2 | Receita acessória (M49–51 exploração zonas+IVA, seguros embedded, cobrança êxito) | FDE |
| B3.3 | IA/IoT onda 2 (copiloto leitura, ata IA, conciliação assistida, energia/parqueadero/LPR) | Integrações+Arq |
| B3.4 | Ambiental M78 + expansão (resíduos/reciclagem, M20/M28/M29/M30, M37/M75; **M33 SAC saiu daqui por D21 — corte vendável Onda 1**) | System Designer |
| B3.5 | Motor dashboard M14 (layout/grants, só c/ demanda ≥3 administradoras) | Arquiteto |

**Alvo fim Onda 3:** serviços 81/88 (92%, 7 fora por decisão); telas >97; marketplace transacional.

**Critério de pronto (todo épico):** dados+RLS regra C, contratos Zod runtime, telas por contexto,
seed demo, testes cross-tenant/cross-papel, audit onde move dinheiro/direito, docs/specs
atualizadas no mesmo PR, aceite de campo assinado pelo C dono + validação FDE nos P0/P1.

---

## 2. Capacidades hoje por categoria (operável/parcial × spec/domínio × desenhado)

Resumo de partida: a casca é forte (directorio/roles M1 70%/M2 75%, documentos/contratos
M16 75%, portal de proveedor/licitação M43 70%, reservas M7 65%, L0 plataforma M59–M63
65–70%); o núcleo fiduciário/legal (cartera, contabilidade, tesouraria, assembleia, jurídico)
é promessa fundamentada, não operação. Padrão dominante: **domínio puro órfão** (M8, M10, M13,
M34, M35, M44, M45 testados sem tabela/rota/tela/seed) e **evento sem consumidor** (M6/M73
publicam, M74 é o gargalo).

### 2.1 Assembleia

- **Hoje:** só domínio/spec. M10 ≈15% (domínio), M65 ≈60% (base de comunicação/votação parcial).
  Assembleia ordinária, extraordinária e 2ª convocação: **não operam** — sem tabela/rota/tela,
  sem poder digital, sem voto por coeficiente, sem quórum ao vivo, sem livro de atas probatório.
- **Parcial ao redor:** apoio ao conselho M36 45% (sem rota de criar aprovação — P0) + M16 75%;
  encuestas M17 55% com backend completo e **zero UI** (desbloqueio mais barato, B0.2).
- **Onda:** B1.6 (convocação, poder digital, quórum coeficiente, voto único por unidade, ata
  hash publicada) + B1.7 rendição/aprovações. É a **cunha comercial** (assembleia avulsa vende
  por evento na Colômbia); dinheiro é a retenção.

### 2.2 Dinheiro / contábil

- **Hoje:** nenhum serviço financeiro completo. Presupuesto anual: **não cobre** (0 arquivos
  `presupuesto`; M45 18% domínio). Liquidação por coeficiente, fundo de imprevistos ≥1%
  (Ley 675 art. 35), carteira por idades/mora/juros, acordos: M8 18% **só domínio**.
  Paz y salvo/estado de conta: **não cobre** (sem emissão por rota). Cobro jurídico: M22 0%.
- **Parcial operável:** recaudo/pagamentos M9 40% (sem criar intent; settlement, credencial por
  NIT e Bre-B M55 10% zerados); conciliação M35 22% (motor puro + endpoint 501); tesouraria
  M45/M43 parcial (portal paga o fluxo documental, tesouraria não persiste); auditoria
  M34 25% + M53 40% sem `audit_log` persistido e sem tela anti-fraude.
- **Spec/domínio:** contabilidade NIIF/NIF/PUC M13 25% domínio, M47 5% (sem journal, período
  fechado ou tela do contador); estados financeiros/fecho dependem de M8/M13; DIAN
  (RUT/retenções/exógena/IVA-fatura de zonas comuns) M48 5% stub, PT DIAN não assinado —
  quota não gera IVA nem fatura, fatura nasce na exploração de zonas comuns; revisoría fiscal
  só papel, sem dictamen. Cobrança Ley 2300 M54 15% (regra de horário sem log/canal).
- **Ondas:** B1.3 orçamento/cartera + B1.4 recaudo/conciliação (aceite: mês fecha sem Excel,
  cuota→pago→settlement sem duplicar) + B1.5 cobrança Ley 2300 + B1.7 rendição; B2.1
  contábil/DIAN (PUC, journal, fecho, retenções/exógena, sync Siigo/Helisa) + B2.2 jurídico
  (título executivo) + B2.10 L1 financeiro/contador multi.

### 2.3 Portería (e segurança física)

- **Hoje:** parcial fraco. M3 20% só lista log — sem criar visita/QR/check-in/out, minuta sem
  valor probatório/assinatura de turno. Paqueteria M4 15% só lista — sem registrar/notificar/
  entregar com foto/assinatura. Rondas/pânico M21 35% só spec/parcial; emergências
  (plano/brigada/simulacro/censo de apoio) só spec.
- **Parcial com base real:** portería virtual/híbrida e citofonía M15 45% + M65 60% + M71 35%
  (base LiveKit forte; sem app nativo do residente, sem clipes/LPR/UI de CCTV); controle de
  acesso biométrico/IoT M12 35% (unlock enfileirado, sem comando confirmado no edge).
  Vigilância fixa licenciada: físico com suporte digital parcial (credenciais/licença do
  guarda sem módulo).
- **Ondas:** B1.8 portería/paqueteria (visita QR, minuta digital, encomenda foto/assinatura,
  PIN staff sem email; aceite de campo visita <60s substituindo papel); B2.7 censos/vida do
  conjunto; B2.12 rondas/pânico/emergências. PWA antes de app nativo (apps nativas: zero código).

### 2.4 Comunicação — M74 notificações + WhatsApp via Baileys (decisão D6)

- **Hoje:** gargalo do sistema. M74 ≈25%, sem spec formal na auditoria; comunicados M6 35% +
  M74 25% parciais — **sem WhatsApp, sem FCM/APNs, entrega por canal não existe**; push solto.
  Bloqueia M6, M65, M71, M75 (e degrada PQRS, cobrança e portería). INT-WA zero.
- **Decisão D6 (Julio, 2026-12-12) — substitui "WhatsApp oficial/BSP" do blueprint:**
  **não usar WhatsApp oficial; usar a biblioteca não oficial Baileys.** Risco assumido:
  banimento do número e quebra por mudança de protocolo. Mitigações obrigatórias: número da
  administradora/condomínio (nunca pessoal), opt-in por finalidade (Ley 2300/1581), ritmo de
  envio conservador, sessão persistida e monitorada, fallback email/push/SMS e **abstração de
  canal no M74** para trocar de provedor sem reescrever. Na matriz de paridade, registrar como
  "WhatsApp não-oficial (Baileys), risco de ban" — não como paridade plena com BSP oficial.
- **Onda:** B1.1 núcleo M74 (in-app + push web + email, preferências, opt-in, templates es-CO,
  recibo de entrega, Ley 2300 imposto no canal) — espinha dorsal dos 7 contextos.

### 2.5 Reservas

- **Hoje:** dos pontos mais fortes. M7 65% parcial operável: reservas de zonas comuns e
  aluguel de salão/espaços operam no básico; faltam cobro/depósito/check-in/no-show.
  Exploração econômica de espaços M51 8% é proposta. Piscina M7/M11 parcial (parâmetros
  sanitários/salvavidas Ley 1209 sem registro).
- **Ondas:** B1.9 residente (reservas no fluxo do residente); B3.2 receita acessória
  (exploração de zonas M49–M51 + IVA/DIAN).

### 2.6 PQRS

- **Hoje:** M5 45% parcial operável — radicado existe; faltam solicitante, SLA/resposta e
  export para autoridade (P1). SAC multinivel da administradora M33 20% parcial (só tier L2,
  sem canais/SLA). Convivência (comitê/mediação/sanções) M25 0% só spec — devido processo
  sancionatório não existe na main.
- **Ondas:** B1.9 PQRS com SLA visível para o residente; B1.11 triagem IA de PQRS (humano
  aprova saída); B2.3 convivência (manual versionado, devido processo, sanção→charge);
  D21: SAC canal único, corte vendável Onda 1 (B1.9/B1.10), L1/canais Onda 2 — não B3.4.

### 2.7 Documentos

- **Hoje:** casca forte. M16 75% parcial operável (documentos/contratos, biblioteca documental
  do residente com M69 40%); contratos M44 40% domínio/parcial, alertas de vencimento não
  ligados ao M74; livro de atas com valor probatório não existe; regulamento/manual versionado
  falta (M25 0%); firma eletrônica é spec. Manutenção M11 45% + M44 40% parciais (preventivo
  por ativo e certificados legais por sistema — ascensor, tanque, gás, extintor — incompletos).
- **Ondas:** B1.6 ata hash; B2.4 seguros/patrimônio/preventivo certificado (alerta 60/30/15
  com certificado); B2.8 traspaso inventariado; B0.6 audit log hash-chain como prova documental.

### 2.8 Marketplace — profissionais em 2 classes

- **Desenho (decisão estrutural):** mesmo profissional pode estar nas **duas classes com
  identidade única**, perfis e engagements separados, contexto ativo explícito, dados que não
  atravessam e bloqueio de conflito de interesse.
  - **Classe condomínio (A/C):** jurídico, contábil, técnico, vigilância da copropiedad.
    Contrata/paga o condomínio (CxP, **sem comissão** da plataforma); licitação M43 é a via
    de entrada; verificação com tarjeta profesional/RUT/pólizas/PILA e validade.
  - **Classe residente (B/R):** liberal pessoal, serviços do lar e cuidado. Contrata/paga o
    residente (Wompi com retenção; comissão proposta 10–15% em serviços, lead fee em liberal);
    reputação e disputa desenhadas. **Nunca é membership do condomínio**: engagement com a
    unidade, sem GUC de copropiedad — fronteira de isolamento mais crítica do desenho.
- **Hoje:** classe condomínio ≈30% (licitação/portal M43 70% pronta; conta/contrato/pagamento
  do profissional não existem). Classe residente ≈10% (M27 25%: contrato+cliente sem backend;
  M28 administradoras licenciadas 0%, M30 0%, M20/M29 publicidade 0%). Marketplace vecinal:
  parcial só na vitrine desenhada.
- **Ondas:** B2.11 profissional classe condomínio (conta, engagement, M43 logado, contratos,
  verificação; doc vencido suspende); B3.1 marketplace classe residente transacional
  (solicitar→avaliar e2e; retido só libera com conclusão); B3.2/B3.4 receita e expansão
  (M28/M29/M30).

### 2.9 IA / agentes

- **Hoje:** quase nada operável. IA/WhatsApp de atendimento M19 5% + M42 28% só spec/mock
  (LLM não ligado, identidade de agente falta; telas de agentes 100% mock — 4 das 43 telas).
  Diagnóstico/dashboards M14 40% + M75 30% parciais (números dependem de M8; projetores M75 P1).
- **Ondas:** B1.11 IA assistida 1 (triagem PQRS, RAG do regulamento, mapeamento de import
  xlsx, **gateway com custo/PII/eval numérico e humano aprovando a saída**); B3.3 IA onda 2
  (copiloto de leitura, ata IA, conciliação assistida, eval por caso). Regra: IA assistida e
  auditável, nunca agente autônomo movendo dinheiro/direito.

### 2.10 IoT / operação física conectada

- **Hoje:** base parcial real, sem fechamento de campo. Citofonía/portería virtual LiveKit
  (M15 45%/M65 60%), vídeo edge M71 35% (sem clipes/LPR/UI), acesso M12 35% (unlock enfileirado
  sem confirmação no edge), energia M50 3% proposta. Redis no compose sem uso; hardware que o
  conjunto já tem é lacuna de campo (FDE).
- **Ondas:** B1.8 portería de campo; B2.12 rondas/pânico; B3.3 IoT onda 2 (energia,
  parqueadero, LPR; aceite: bancada/kit/runbook IoT). Tese: físico e regulado se
  **orquestra/parceiro assina, nunca executa** (vigilância/aseo/folha fora; folha externa por
  ADR-007, só export de novedades).

### 2.11 L1 multi-conjunto (administradora)

- **Hoje:** **0/12 telas**. Não existe dashboard da administradora: o papel `director` cai nas
  telas de um único condomínio. Sem semáforo multi-conjunto, sem fila de exceções, sem cartera
  consolidada; importação só CSV (`.xlsx` de Siigo reprova no primeiro piloto); seed demo sem
  director/consejo/profissional. É o buraco central: quem compra/implanta não tem produto.
- **Desenhado:** L1 com agregados via views KPI estreitas + drill-down com troca de contexto
  auditada (nenhuma consulta cruza `coproperty_id` por baixo do RLS); fila de exceções
  (cartera/mora, vencimentos legais, PQRS vencendo, assembleias, pessoal/turnos), não 20
  relatórios. Confirmado vazio no mercado: o L1 **não aparece em nenhum portafólio** das 10
  maiores administradoras pesquisadas.
- **Ondas:** B1.10 administradora operativa (semáforo L1, fila de exceções, drill-down
  auditado, import xlsx Siigo; aceite: gerente opera 3–10 conjuntos sem cair em tela única);
  B2.10 L1 financeiro + contador multi (12/12). Operativa antes da financeira.

### 2.12 Plataforma (operador SaaS / L0)

- **Hoje:** backend forte, UI quase zero. M59–M63 são código L0 real (migrations 0035–0095,
  FORCE RLS, testes; M61 70%, M59/M62 65%) mas sem spec e fora do catálogo na auditoria;
  M64 15%, M66/M68/M72 5%. Plataforma: **2/24 telas alvo (2/12 no recorte v1)**, ~28 rotas
  `/v1/platform/*` testadas sem UI (11 telas são só "API pronta, falta tela", zero migration);
  operação L0 hoje é por SQL. Fundação ≈10%: ~160 policies RLS, ~156 `TO public` fora da
  regra C (varredura #634); helper ainda gera `TO public`; `supervisor_seguridad` não cabe no
  check SQL de memberships; residente/consejo dependem do vínculo de gestão (traspaso derruba
  o condomínio); sem isolamento por papel/unidade no banco; impersonation proibida no desenho
  (act-as leitura / break-glass auditado).
- **Ondas:** Onda 0 inteira (higiene, helper regra C, fila #514→#659→#634, vínculos/papéis,
  audit M34, seed, BFF) + B1.2 plataforma sobre backend (operador sem SQL/curl); B3.5 motor
  de dashboard M14 só com demanda ≥3 administradoras.

### 2.13 Residente

- **Hoje:** ≈10% do desenho (5 itens de nav, 2 escritas, **0 pagar/visitas/asamblea**).
  Directorio/cadastro M1 70% parcial; reservas M7 65% e PQRS M5 45% são o que o residente
  mais usa de verdade; comunicados sem canal (M74); eventos M69 40%/encuestas M17 55% sem tela.
  Residente não consegue pagar a cuota nem registrar visita — os dois atos que definem o app.
- **Ondas:** B1.9 residente operar+pagar (Inicio, pagar, visitas, paquetes, PQRS SLA, reservas);
  B1.1 canal M74 (push web/PWA + WhatsApp Baileys D6); B3.1 marketplace classe residente.
  PWA agora, nativo pós-piloto com evidência (D5).

### 2.14 Profissionais (conta e operação, além do marketplace §2.8)

- **Hoje:** sem conta em nenhuma das duas classes. Classe condomínio ≈30% (M43 licitação/
  portal de proveedor 70%, M24 20% domínio; verificação SST/seguridade social de contratistas
  parcial — documentos no portal, sem regra SST; avaliação/vencimentos faltam). Classe
  residente ≈10% (backend 0). Pessoal do conjunto: M52 30% parcial (tenant real nasce com
  catálogo vazio, sem CRUD de cargos/equipes), M39 12% marcação fora da main (#514, slot 0106),
  trabalhadores por unidade M72 5% spec. Jurídico M22 0% e contábil do contador (0/6 telas
  multi) são as profissões-âncora ainda sem produto.
- **Ondas:** B2.11 classe condomínio (conta/engagement/verificação com validade); B2.9 pessoal
  sem folha (CRUD, marcação, export novedades, PIN, credenciais de vigilância); B2.10 contador
  multi C1–C6; B2.2 jurídico com advogado parceiro; B3.1 classe residente transacional.

---

## 3. Diferenciais que o concorrente típico não tem

Concorrente típico de referência (anexo SaaS do relatório top-10): ComunidadFeliz, Munily,
Propiedata, Vecindapp, SIPHO, portea, Kovive360, HOMYCO/Kipo — pacote comum = cartera +
contabilidade PUC (quando há) + assembleia + acesso/citofonía, âncora COP 1.000–1.600/
unidade/mês, assembleia por evento, preço público normalizado. **Atenção de paridade:**
quase todos os diferenciais abaixo são **desenhados/spec**, não operáveis hoje — na matriz,
marcar com a onda, nunca como vantagem atual. O que já existe em código está sinalizado.

### 3.1 Diferenciais desenhados (tese do blueprint)

1. **Confiança auditável como produto** — audit log hash-chain (M34/B0.6), ata de assembleia
   com hash (B1.6), rendição legível aprovada pelo conselho na plataforma (B1.7), drill-down
   L1 auditado, impersonation proibida/break-glass. Ataca a dor nº 1 do setor
   (desconfiança/morosidade); nenhuma das 10 maiores administradoras vende isso, e SaaS típico
   não expõe trilha ao conselho/residente.
2. **Administradora multi-conjunto L1 de verdade** — semáforo + fila de exceções + cartera
   consolidada com isolamento RLS preservado (§2.11). Espaço vazio confirmado no mercado
   (não aparece em nenhum portafólio pesquisado); concorrente típico é mono-conjunto com
   troca de tenant.
3. **Profissionais verificados em 2 classes, identidade única** — condomínio (CxP, sem
   comissão, via licitação M43) × residente (Wompi com retenção, comissão 10–15%), engagements
   separados e fronteira de isolamento explícita (§2.8). Marketplace de profissionais e
   assembleia-como-serviço são os dois vazios que o top-10 confirma.
4. **Um shell, 7 contextos, 34 papéis** — plataforma, administradora, condomínio,
   consejo/governo, residente, profissional-condomínio, profissional-residente, com troca de
   contexto escopo+papel auditada e BFF tipado por shell. Concorrente típico tem admin +
   residente; consejo, contador multi (C1–C6) e profissional não têm contexto próprio.
5. **Compliance colombiano como módulo, não como texto** — Ley 2300 imposto no canal de
   cobrança/notificação (janela de contato bloqueada por sistema), SG-SST M76 e cumplimiento
   M77 (alcaldía, SARLAFT, RNBD, direitos Ley 1581) e ambiental M78 como módulos novos com
   dono; traspaso inventariado entre administradoras (M31) e revisor fiscal com dictamen.
   SG-SST/cumplimiento hoje **não têm dono em nenhum módulo** — e raramente têm no concorrente.
6. **Operação física conectada orquestrada** — portería QR <60s, paqueteria foto/assinatura,
   citofonía LiveKit, rondas/pânico, IoT/LPR com kit/runbook, preventivo certificado com
   alerta 60/30/15. Físico/regulados orquestrados com evidência, sem virar empresa de
   vigilância/aseo/folha.
7. **IA assistida governada** — gateway com custo/PII/eval numérico e humano aprovando saída
   (triagem PQRS, RAG do regulamento, ata IA, conciliação assistida), em vez de chatbot
   solto. Concorrente típico anuncia "IA" sem eval nem trilha (ex.: atas IA isoladas).
8. **Monetização por attach declarado + preço público** — assembleia por evento, cobrança por
   êxito, pagamentos, seguros embedded, exploração de zonas com IVA, marketplace; preço por
   unidade publicado diferencia de administradoras (9/10 por cotização) e de SaaS
   internacionais que cotizam.

### 3.2 Diferenciais já com base em código (parciais, verificáveis hoje)

- **Multi-tenancy RLS desde a base** com testes cross-tenant e regra C (`TO gestiaph_app`)
  em implantação — isolamento por copropiedad no banco, não só na aplicação (hoje ~156/160
  policies ainda `TO public`, varredura #634 na Onda 0: vantagem arquitetural, não ainda fato).
- **L0 de plataforma testado** (~28 rotas `/v1/platform/*`, M59–M63 com FORCE RLS) esperando
  só UI (B1.2) — operador SaaS sem SQL é tela, não backend novo.
- **Licitação/portal de proveedor M43 70%** como via de entrada da classe condomínio —
  concorrente típico tem cadastro de proveedor, não processo licitatório logado.
- **Citofonía/portaría virtual sobre LiveKit** (M15/M65) e **reservas M7 65% / documentos
  M16 75% / directorio M1–M2 70–75%** — casca operável acima da média do pacote de entrada.
- **Catálogo e backlog auditados com honestidade** (77 módulos, 37 épicos com dono/aceite):
  diferencial de execução, não de produto — não usar como claim comercial.

### 3.3 Onde o concorrente típico está na frente hoje (não esconder na matriz)

Cartera+PUC+assembleia operáveis (SIPHO contabilidade mais completa NIIF/DIAN/exógena;
Propiedata assembleia núcleo com 4.000 assembleias declaradas; ComunidadFeliz +6.900 conjuntos
em 10 países), portería/citofonía/QR/facial maduros (Munily, portea), WhatsApp oficial em
alguns pacotes (citofonía WhatsApp Propiedata) — GestiaPH vai de Baileys não-oficial por D6,
com risco de ban assumido — e base instalada/preço público já operando. Paridade do núcleo
só fecha no fim da Onda 1 (dinheiro+assembleia+canal) e da Onda 2 (contábil/DIAN).

---

## 4. Números (barra de progresso e metas por onda)

### 4.1 Hoje (2026-12-12)

```text
Módulos completos        0/77 · completude média ≈27%   (auditoria: 0/74; +M76 SG-SST +M77 cumplimiento +M78 ambiental = 77; M41 nunca reusar)
  por faixa              M1–M14 39% · M15–M30 17% · M31–M45 24% · M46–M58 12% · M59–M75 42%
  estado                 ~35 parciais com código na main · ~39 só planejados/propostas (base 74)
Serviços administradora  0/88 completos (0%) · 24/88 parcial operável (27%) · 38/88 só spec/domínio (43%)
                         18/88 não cobre (20%) · 8/88 físico c/ suporte digital parcial (9%)
Telas v1 vendável        43/97 rotas (≈44%) · ≈36 com backend real · 4 mock (agentes 100% mock) · 4 shell/null/501
  por contexto           condomínio L2 23/34 (68%) · plataforma 2/24 (2/12 v1, ~28 rotas sem UI)
                         administradora L1 0/12 · contador multi 0/6 · residente ~10% do desenho
                         profissional-condomínio ~30% · profissional-residente ~10%
  cobertura              ~17/74 módulos com alguma tela · 44 rotas registradas (37 app + 7 públicas)
Fundação                 ~10% · ~160 policies RLS, ~156 TO public fora da regra C · seed demo ausente na maioria
Papéis/contextos         34 papéis RBAC (18 atuais + 16 novos) · 7 contextos desenhados 7/7 · matriz papel×módulo 74/74
Backlog                  37 épicos (O0 8 · O1 12 · O2 12 · O3 5), todos com dono C, dependência, estimativa e aceite
Decisões                 18 só do Julio c/ recomendação (07-decisoes); D6 Baileys decidida; nenhuma trava a Onda 0
Mercado (referência)     SaaS CO âncora COP 1.000–1.600/unidade/mês · assembleia por evento · attach é a receita
```

Leitura honesta dos três números pedidos: **módulos 0/77 completos a 27% de média** (não
"27% pronto para vender": o núcleo dinheiro/assembleia/canal está no quartil mais baixo);
**serviços 24/88 apenas parcial operáveis e 0 completos** (38 são spec/domínio e contam como
ausentes na paridade de hoje); **telas 43/97**, concentradas no condomínio L2 — administradora,
plataforma, contador e residente são os contextos vazios.

### 4.2 Metas por onda

| Marco | Épicos | Serviços completos | Telas | O que destrava |
|---|---|---|---|---|
| Hoje | — | 0/88 (24 parcial operável) | 43/97 | Casca: directorio, documentos, M43, reservas |
| Fim Onda 0 | 8 (B0.1–B0.8) | — (fundação) | higiene/UI pontual | Papéis/vínculos/RLS regra C/audit/seed/BFF; fila #514→#659→#634 |
| Fim Onda 1 | +11 (B1.1–B1.11) | **21/88 (24%)**, parcial ~44/88 | **~75/97** | Piloto vendável: M74, dinheiro, assembleia, portería, residente pagar, L1 operativa |
| Fim Onda 2 | +12 (B2.1–B2.12) | **64/88 (73%)** | **97/97 v1**, administradora 12/12 | Administradora completa: contábil/DIAN, jurídico, SG-SST, cumplimiento, profissional-condomínio |
| Fim Onda 3 | +5 (B3.1–B3.5) | **81/88 (92%)**, 7 fora por decisão | **>97** | Marketplace classe residente transacional, receita acessória, IA/IoT 2, ambiental M78 |

Os 7 serviços fora por decisão (Onda 3) incluem o que a plataforma orquestra mas não executa
(físico licenciado, folha/PILA externa) e o que fica fora do núcleo (imobiliário
arrendamento/venda/Airbnb) — registrar na matriz como "fora por decisão", não como lacuna.

### 4.3 Gargalos que mandam na ordem (para a matriz não prometer fora de sequência)

- **M74 notificações** bloqueia M6/M65/M71/M75 e degrada PQRS/cobrança/portería → B1.1 cedo.
- **Dinheiro** M8→M9→M35→M13→M32 e **assembleia** M36→{M32,M45,M53}: venda (assembleia) e
  retenção (dinheiro) em paralelo na Onda 1.
- **Fundação de papéis/vínculos (B0.5) antes de qualquer dashboard novo**; #634 antes de
  módulos novos criarem policy; migration sempre um turno por vez na fila viva.
- **Apps nativas: zero código** (bloqueia M15/M66/M74) → PWA primeiro (D5); WhatsApp Baileys
  (D6) com abstração de canal e fallback.
- Dependências-âncora: M2→M1→{M3,M5,M8}; M73→M74→{M6,M15,M65,M71,M75}; M16→{M23,M26,M46};
  M52→M39; M43→M32-B.

---

*Insumo interno para a matriz de paridade — não é material comercial. Percentuais e estados
são os da auditoria/blueprint de 2026-12-12 (clone snapshot 2026-12-11, main até migration
0100 + merges conhecidos até 0105); re-checar o head vivo antes de publicar qualquer número
para fora.*

# GestiaPH — Blueprint 01 · Visão, papéis e módulos

> **Reconciliação D20/D21 (2026-12-12):** comissão 10–15% e vitrine classe residente com Wompi citados abaixo estão supersedidos pela D20 (terceiro nunca pago pelo app; lead fee/assinatura). Contato residente↔condomínio/administradora só via SAC (D21).


**Frente:** blueprint completo (brainstorm + planejamento + desenho prontos para implementação).
**Assinatura:** System Designer **C** (A analisou; coordenação central Lume, hierarquia circular).
**Data:** 2026-12-12. **Base sintetizada (não repetida):** auditoria de módulos (74 módulos,
0 completos, ≈27% de completude média), desenho de dashboards (7 contextos, 43/97 telas v1),
serviços das administradoras (88 serviços, 0 completos, 27% parcial operável), arquitetura
(monorepo Bun: `api` Elysia, `web` Vite+React, `marketing` Astro, `packages/contracts` Zod;
PostgreSQL+Drizzle com RLS por copropiedad) e carta do time. Detalhe e evidência vivem nesses
relatórios e nos diretórios ``, `../dashboards/`,
`../administradoras/`; este documento decide o que entra, com que fronteira e em que ordem.

## Números crus (barra de progresso)

```text
Módulos hoje          ██████░░░░░░░░░░░░░░ 27% completude média · 0/74 completos
Serviços administrad. █████░░░░░░░░░░░░░░░ 24/88 parcial operável · 0/88 completo
Telas v1 vendável     █████████░░░░░░░░░░░ 43/97 (≈44%)
Catálogo final        77 módulos (74 atuais + M76/M77/M78 novos; M41 lacuna permanente)
Papéis finais         34 papéis RBAC · 7 contextos · 3 principais não-humanos (fora da conta)
Brainstorm            30 ideias avaliadas → 14 entra (1 condicionado) · 11 expansão · 5 descartada
Épicos System Designer 10 (E-SD-01…E-SD-10), todos com aceite verificável
```

---

## 1. Brainstorm estruturado — além do catálogo

### 1.1 Leitura competitiva que manda no brainstorm (Colômbia)

Concorrentes colombianos já vendem o pacote que hoje é o nosso buraco: Conjuntia
(cartera/pagos + contabilidade PUC automática + assembleia por coeficiente, desde
COP 25.000/mês/conjunto), HOMYCO (citofonía grátis como gancho + contabilidade
PUC/NIIF + faturação DIAN + IA), HolaJuntos (painel + app + assistente WhatsApp +
portería, COP 1.500/unidade/mês), Houzapp (PWA: carteira, pagos, reservas, porteria,
PQR). Âncora de preço SaaS: **~COP 1.000–1.600/unidade/mês** — software de gestão
sozinho comprime margem; o dinheiro está no **attach** (assembleia por evento
COP 400 mil–4,5 mi, cobrança por êxito, pagamentos, seguros, marketplace, receita da
copropiedade). Assembleia é cunha e campo de batalha ao mesmo tempo.

**Onde o GestiaPH pode ser diferente de verdade** (ativos já no repo, não promessa):
isolamento RLS rigoroso por copropiedad com testes cross-tenant; tempo real LiveKit
(citofonía/portería virtual); edge/IoT (MQTT, Frigate/MediaMTX); portal de proveedor
com proposta selada e licitação (M43, 70%); anti-fraude (M53); agentes IA (M42/M64);
analytics 360 (M75); desenho de profissionais em duas classes com fronteira de
isolamento explícita. **Tese do brainstorm:** não vencer Conjuntia/HOMYCO em
"cartera+PUC" — igualar esse núcleo (é pré-requisito, não diferencial) e diferenciar
em **confiança auditável + operação física conectada + administradora multi-conjunto
+ profissionais verificados**, monetizando por attach declarado, nunca por take-rate oculto.

Escala: valor/esforço/risco = A alto · M médio · B baixo. Veredito: **entra** = blueprint
núcleo (módulo novo ou expansão maior, onda W0–W2) · **expansão** = pós-piloto (W3) ·
**descartada** = não fazer, com motivo registrado para não reabrir sem fato novo.

### 1.2 Confiança e transparência (o diferencial nº 1: desconfiança gera morosidade e troca de administradora)

| # | Ideia | Valor | Esforço | Risco | Veredito |
|---|---|---|---|---|---|
| B1 | Rendição mensal legível ao residente + trilha de auditoria consultável (expansão M32+M34, sobre `audit_log` persistido) | A | M | B | **entra** |
| B2 | Paz y salvo / certificado de dívida digital verificável por QR, com hash e vigência (expansão M8+M36) | A | B | B | **entra** |
| B3 | Presupuesto vivo: orçamento anual aprovado × ejecutado × cenário de quota, por coeficiente (expansão M45, renomeado — §2.4) | A | M | M | **entra** |
| B4 | Score de saúde financeira do conjunto + benchmark anonimizado entre tenants (M75+M58) | M | M | A (Ley 1581, k-mínimo) | expansão |
| B5 | Crédito/BNPL para quota em mora com balanço próprio | M | A | A (regulado, inadimplência) | **descartada** — só via parceiro financeiro, se um dia (expansão M30) |

### 1.3 Dinheiro e recuperação (igualar o núcleo dos concorrentes, depois superar)

| # | Ideia | Valor | Esforço | Risco | Veredito |
|---|---|---|---|---|---|
| B6 | Cobro jurídico ponta a ponta: certificado com mérito executivo (Ley 675), processo, embargo, honorários por êxito (expansão M22+M54) | A | A | M (exige abogado classe C) | **entra** |
| B7 | Assembleia híbrida completa como produto vendável por evento: poder digital, quórum por coeficiente ao vivo, voto único por unidade, acta assinada (M10+M46+M36) | A | A | M | **entra** |
| B8 | Seguros embedded: cotação, emissão via corredor parceiro, sinistro acompanhado (M26+M30) | A | M | M (parceiro regulado) | **entra** (orquestrar, não segurar) |
| B9 | Compras coletivas da administradora: 3 cotações cegas multi-conjunto, OC↔ata↔fatura (M43+M30) | M | M | B | expansão |
| B10 | Exploração de receita do bem comum com governança declarada: antenas, publicidade, espaços, com IVA/DIAN (M49–M51+M29) | A | M | M (aprovação em assembleia) | expansão |

### 1.4 Operação física conectada (onde o edge/IoT vira produto, não demo)

| # | Ideia | Valor | Esforço | Risco | Veredito |
|---|---|---|---|---|---|
| B11 | Portería de campo <60s: visita/QR/check-in, minuta digital com valor probatório, staff com PIN sem email, offline-first com sync (M3+M4) | A | M | M | **entra** |
| B12 | Central de portería virtual multi-conjunto da administradora (M15+M65 + contexto administradora): um operador, N conjuntos, economia vs. posto 24/7 | A | A | M (operação, não só software) | expansão (piloto com parceiro) |
| B13 | Lockers/paquetería inteligente integrada (M4+M12) | M | M | M (hardware de terceiro) | expansão |
| B14 | Manutenção preditiva por sensores: água, energia, ascensor, planta (M12+M68+M11) | M | A | M | expansão |
| B15 | Gêmeo digital espacial interativo do conjunto (M67) | M | A | B | expansão |
| B16 | Executar vigilância/aseo próprios | M | A | A (licenças SuperVigilancia, folha, outro negócio) | **descartada** — orquestrar + marketplace verificado |

### 1.5 Vida do conjunto e profissionais

| # | Ideia | Valor | Esforço | Risco | Veredito |
|---|---|---|---|---|---|
| B17 | Profissionais verificados nas duas classes com garantia limitada e reputação (M27; tarjeta profesional/RUT/pólizas/PILA com validade) | A | A | M (disputa, comissão 10–15% a decidir) | **entra** |
| B18 | Obras/reformas em unidades + trasteos com autorização, depósito e janela de ascensor (expansão M18) | A | M | B | **entra** |
| B19 | Inventário de uso comum: bicicleteros, depósitos, llaves, medidores (M18+M23+M67) | M | B | B | expansão |
| B20 | Gestão ambiental: resíduos, reciclagem, shut, consumo de água/energia do bem comum (módulo novo **M78**) | M | M | B | expansão (entra no catálogo já) |
| B21 | Rede social vecinal aberta / feed público | B | M | A (moderação, conflito) | **descartada** — intranet fechada M69 basta |
| B22 | Imobiliária: arrendamento, venda, Airbnb | M | A | A (regulamento, RNT, outro negócio) | **descartada** do núcleo — vitrine M27 cobre a demanda |

### 1.6 Compliance que hoje não tem dono (obrigação legal sem módulo = risco do cliente)

| # | Ideia | Valor | Esforço | Risco | Veredito |
|---|---|---|---|---|---|
| B23 | **SG-SST** da copropiedade empregadora: matriz de perigos, plano anual, exames/EPP, verificação SST de contratistas (módulo novo **M76**) | A | M | M | **entra** |
| B24 | Cumprimento registral/corporativo PH: certificado de existência/representação (alcaldía), SARLAFT/LAFT, registro de bases de dados, direitos do titular Ley 1581 operáveis (módulo novo **M77**) | A | M | M | **entra** |
| B25 | Workspace do revisor fiscal: plano, dictamen assinado, leitura fiscal independente (expansão M32) | M | B | B | **entra** |
| B26 | Folha/PILA/nómina electrónica próprios | M | A | A | **descartada** — externo por ADR-007; só export de novedades (M52/M39) |

### 1.7 Plataforma, IA e ecossistema

| # | Ideia | Valor | Esforço | Risco | Veredito |
|---|---|---|---|---|---|
| B27 | Migração assistida Siigo/Helisa/Excel real como produto de entrada: importação `.xlsx`, conciliação de saldos, checklist de virada (M62+M47+M1) | A | M | M | **entra** (cunha de troca de sistema) |
| B28 | IA com identidade de agente: concierge WhatsApp, triagem PQRS, atas assistidas, OCR — escopo ⊆ mandante, handoff humano, trilha (M19+M42+M57+M48 sobre M74) | A | A | A (alucinação em dinheiro/jurídico) | **entra** com gate: IA nunca decide dinheiro nem sanção |
| B29 | API pública + webhooks + catálogo de integrações para terceiros (sobre M73) | M | M | M | expansão |
| B30 | White-label da administradora; app nativo; cliente desktop (M40) | M | A | M | expansão (white-label/nativo pós-piloto; **M40 congelado**, PWA primeiro) |

**Contagem:** 30 ideias → **14 entra** (B1, B2, B3, B6, B7, B8, B11, B17, B18, B23,
B24, B25, B27 e B28 condicionado a gate) · **11 expansão** (B4, B9, B10, B12–B15,
B19, B20, B29, B30) · **5 descartada** (B5, B16, B21, B22, B26; dentro de B30, o
cliente desktop M40 fica congelado). Regra de reabertura de descartada: fato novo
registrado (regulação, parceiro, demanda de piloto) + decisão do Julio — não
entusiasmo interno.

---

## 2. Visão, papéis e catálogo final

### 2.1 Visão da plataforma

**Promessa:** a copropiedade colombiana opera inteira num só sistema auditável —
dinheiro, governo, portería e profissionais — e a administradora enxerga sua carteira
inteira sem nunca ser dona do dado de nenhum conjunto.

- **Comprador econômico:** administradora (multi-conjunto). **Validador político:**
  consejo. **Usuário diário:** residente e portería. Produto que só agrada um dos três não vende.
- **Cunha de entrada:** assembleia operável por evento + migração assistida (B7+B27).
  **Retenção:** dinheiro ponta a ponta sem Excel (M8→M9→M35→M13→M32) e notificações
  reais (M74). **Expansão de receita:** attach declarado (pagamentos, seguros,
  marketplace, receita do bem comum), nunca take-rate oculto.
- **Não-objetivos:** executar vigilância/aseo, folha/PILA, imobiliária/Airbnb, crédito
  próprio, rede social aberta (§1, descartadas). Orquestrar e registrar o físico;
  parceiro regulado executa o regulado (advogado, seguradora, revisor, PT DIAN).

**Princípios de desenho (valem para todo módulo novo):**

1. **Tenant de isolamento = copropiedad** (RLS + GUC). Administradora é vínculo, não
   pai; autogestão e traspaso são estados válidos; trocar de administradora não move dado.
2. **Um login, muitos contextos.** Papel ≠ pessoa ≠ login; cada requisição atua num
   vínculo ativo explícito, troca de contexto auditada. Impersonation proibida:
   operador lê tenant só via support session/break-glass com motivo, prazo e trilha.
3. **Profissional classe C × classe R são universos separados** (engagements
   distintos, dado que não atravessa, conflito de interesse bloqueado). Classe R nunca
   é membership do condomínio — fronteira de isolamento mais crítica do desenho.
4. **Evento sem consumidor é defeito.** Todo módulo que publica evento (M73) declara
   consumidor e canal (M74: WhatsApp oficial com opt-in, push/PWA, email) no mesmo desenho.
5. **Domínio órfão é defeito.** Módulo só está "pronto" com tabela+RLS regra C
   (`TO gestiaph_app`), rota, tela por contexto, seed demo realista, testes
   cross-tenant/cross-papel e notificação — o padrão dominante da auditoria
   (domínio testado sem persistência) não se repete.
6. **Campo primeiro:** portería <60s substituindo papel, staff sem email com PIN,
   offline onde a portería vive; regulamento interno é configuração por copropiedad,
   não código; copy es-CO, código em inglês.
7. **IA com identidade e limite:** agente age em nome de um vínculo humano, escopo
   ⊆ mandante, auditado; nunca decide dinheiro, sanção ou voto.

### 2.2 Sete contextos (um shell, sete escopos)

| # | Contexto | Escopo de isolamento | Quem pousa aqui | Estado |
|---|---|---|---|---|
| 1 | Plataforma | global L0 (não é copropiedad) | operador GestiaPH | 2/24 telas; ~28 rotas backend sem UI |
| 2 | Administradora | `management_company` (vínculo) | director e equipe multi-conjunto | 0/12 telas — maior buraco comercial |
| 3 | Condomínio | copropiedad (tenant RLS) | admin_ph, operação | 23/34 telas (68%) — o shell que existe |
| 4 | Governo/consejo | copropiedad, subcontexto de governo | consejo, tesorero, secretario, revisor | parcial, compartilha shell do condomínio |
| 5 | Residente/unidade | unidade dentro da copropiedad | copropietario, residente, household | ~10% (não paga, não registra visita) |
| 6 | Profissional-condomínio (classe C) | engagement com copropiedad/administradora | abogado/contador/técnico do conjunto, proveedor | ~30% (licitação M43 pronta; conta não) |
| 7 | Profissional-residente (classe R) | engagement com unidade/residente | liberal pessoal, prestador da vitrine | ~10% (contrato+cliente; backend 0) |

Governo é subcontexto do tenant condomínio (mesmo RLS, teto de permissão próprio);
residente é escopo de unidade dentro do tenant; profissionais são escopos de
engagement transversais. Agregado da administradora nunca cruza `coproperty_id` por
baixo do RLS: views KPI estreitas + drill-down com troca de contexto auditada;
agregado por padrão, detalhe por unidade só dentro do contexto (Ley 1581).

### 2.3 Papéis finais — 34 papéis RBAC

**Regra de contagem (decisão SD, reconcilia a lista-fonte):** contam papéis RBAC
humanos. Não contam: 3 principais não-humanos (`agent`, `edge_device`,
`integration` — credencial própria, nunca sessão de pessoa), delegação/apoderado
(poder com escopo e prazo, não papel), capability de break-glass (segunda pessoa
sobre papel de plataforma), cargos de staff (M52: manutenção, aseo, salvavidas são
cargo, não RBAC) e especialidade profissional (abogado/contador/corretor/técnico/
saúde são atributo verificado do perfil profissional, não papel novo por profissão).

| Contexto | Papéis (ID) | n |
|---|---|---|
| Plataforma | `platform_operator` · `platform_support` · `platform_finance` · `platform_compliance` · `platform_sales` | 5 |
| Administradora | `director` (muda de escopo: sai da copropiedad) · `portfolio_manager` · `management_assistant` · `management_accountant` · `sac_agent` · `management_legal` | 6 |
| Condomínio/governo | `admin_ph` · `presidente_consejo` · `consejero` · `tesorero_consejo` · `secretario_consejo` · `revisor_fiscal` (só leitura fiscal) · `accountant` · `porteria` (zero financeiro) · `supervisor_seguridad` (corrigir check SQL — P0) · `staff` | 10 |
| Residente/unidade | `copropietario` (vota) · `residente` · `household_member` · `unit_authorized` (prazo obrigatório) · `unit_worker` (M72) | 5 |
| Profissional C | `vendor_member` (pessoa em empresa proveedora) · `coproperty_legal` · `service_supervisor` · `external_technician` · `insurance_broker` (+ `accountant` via engagement, reusado) | 5 |
| Profissional R | `resident_legal` · `resident_accountant` · `marketplace_provider` (especialidades: corretor, prestador do lar, profissional domiciliar) | 3 |
| **Total** | | **34** |

Regras que mandam: vínculo tem ciclo de vida (`invited/active/suspended/ended`,
vigência, quem concedeu); papel novo só entra com escopo + matriz + policy + teste
cross-papel no mesmo PR; quem solicita não aprova (M36); tesorero aprova, administradora
executa, revisor lê — três pessoas distintas no dinheiro; residente/consejo nunca
perdem acesso porque o vínculo de gestão caiu (hoje perdem — P0).

### 2.4 Catálogo final de módulos — 77

Ondas: **W0** fundação/confiança · **W1** núcleo vendável · **W2** administradora
completa · **W3** receita/diferenciação/expansão · **❄** congelado. Estado/% da
auditoria 2026-12-12 (re-checar head vivo antes de executar). Dono C por faixa como
na auditoria (SD M1–M14 · INT M15–M30 · SEG M31–M45 · DB M46–M58 · ARQ M59–M75;
DP e FDE transversais), salvo os novos.

**M1–M14 · núcleo do condomínio (SD):**
M1 Directorio y onboarding 70% W1 · M2 Acceso y roles 75% W0 · M3 Portería y acceso
20% W1 · M4 Paquetería 15% W1 · M5 PQRS 45% W1 · M6 Comunicaciones 35% W1 (aviso
oficial; fronteira com M69 intranet) · M7 Reservas 65% W2 · M8 Cartera 18% domínio
W1 (+paz y salvo B2) · M9 Pagos en línea 40% W1 · M10 Asambleas 15% domínio W1
(cunha B7) · M11 Mantenimiento 45% W2 · M12 IoT/MQTT 35% W3 · M13 Fiscal/contabilidad/
DIAN 25% domínio W2 · M14 Dashboards ejecutivos 40% W1 (KPI operativo; tendência/
benchmark é M75).

**M15–M30 · comunicação, governo e marketplace (INT):**
M15 Citofonía y VoIP 45% W3 · M16 Documentos y contratos 75% W1 · M17 Encuestas 55%
W2 (tela = desbloqueio mais barato) · M18 Mudanzas, censos **y obras en unidades**
0% W2 (expansão B18/B19; renomear na spec) · M19 IA y canales 5% W3-com-gate (B28) ·
M20 Medios indoor 0% W3 · M21 Seguridad del conjunto 35% W2 · M22 Gestión jurídica
0% W2 (+cobro jurídico B6) · M23 Patrimonio y activos 0% W2 · M24 Proveedores 20%
W2 · M25 Convivencia y sanciones 0% W2 · M26 Seguros y riesgos 0% W2 (+embedded B8) ·
M27 Vitrine de profissionais 25% W2/W3 (B17) · M28 Administradoras licenciadas 0% W3 ·
M29 Publicidad 0% W3 · M30 Catálogo de parceiros 0% W3.

**M31–M45 · governo, compliance e plataforma (SEG; sem M41):**
M31 Cambio de administradora 8% W2 · M32 Rendición y licitaciones 15% W2 (+revisor
fiscal B25, rendição legível B1) · M33 SAC multinivel 20% W3 · M34 Compliance y
auditoría 25% domínio W0 (`audit_log` persistido é P0) · M35 Finanzas y conciliación
22% domínio W2 · M36 Aprobaciones y firma 45% W1 (rota de criar aprovação é P0) ·
M37 Observabilidad 30% W3 · M38 Google Workspace 5% W3 · M39 Control de asistencia
12% W2 (slot 0106, #514) · M40 Cliente de escritorio 3% ❄ congelado (PWA primeiro) ·
~~M41~~ lacuna permanente, nunca reusar · M42 Agent OS 28% W3-com-gate · M43 Portal
proveedor 70% W2 · M44 Calendario de obligaciones 40% W2 · M45 **Presupuesto,
tesorería y fondos** 18% domínio W1/W2 (expansão B3; renomear na spec — presupuesto
anual deixa de ser "não cobre" sem criar módulo novo e fragmentar o dinheiro).

**M46–M58 · assembleia, ERP e receita do bem comum (DB):**
M46 Secretaría de asamblea 15% W2 · M47 ERP Siigo/Helisa 5% W2 (+migração B27) ·
M48 OCR facturas 5% W3 · M49 Concesiones y autoservicio 3% W3 · M50 Infraestructura,
energía y telecom 3% W3 · M51 Locación de espacios ociosos 8% W3 · M52 Equipo
operativo 30% W2 (+export de novedades, sem folha) · M53 Anti-fraude 40% W2 ·
M54 Cobranza Ley 2300 15% domínio W1 (log de contato + canal) · M55 Pagos Bre-B 10%
domínio W2 · M56 Parqueadero tarifado 5% W3 · M57 Actas asistidas por IA 8% W3-com-gate ·
M58 Score de morosidad 3% W3 pós-piloto (contestável pelo residente).

**M59–M75 · plataforma L0, eventos e propostas (ARQ):**
M59 Clientes L0 65% W1 · M60 Billing SaaS L0 55% W1 · M61 CRM ventas L0 70% W1 ·
M62 Onboarding cliente L0 65% W1 (único dono do ID — ver duplicados) · M63 Operações
L0 60% W1 · M64 Barramento de agentes 15% W3-com-gate · M65 LiveKit tempo real 60%
W3 · M66 Sensores celular 5% ❄ rebaixado (privacidade; só opt-in revogável com caso
de uso de piloto) · M67 Tipologias/modelo espacial 35% W2 · M68 Sensores fixos 5% W3 ·
M69 Intranet residente 40% W2 · M70 Wi-Fi áreas comuns 60% W3 · M71 Vídeo edge
Frigate/MediaMTX 35% W3 · M72 Trabalhadores por unidade 5% W2 · M73 Eventos de
domínio 55% W0 (spec + consumidores declarados) · M74 Notificaciones 25% W0
(**gargalo**: WhatsApp/FCM zerados bloqueiam M6/M65/M71/M75) · M75 Analytics visión
360 30% W3.

**Novos aprovados (blueprint):**

| ID | Módulo | Dono C | Onda | Fronteira (o que não é) |
|---|---|---|---|---|
| **M76** | SG-SST y seguridad laboral | SD (+FDE) | W2 | Não é folha (M52/M39 + export); não é manutenção (M11) — é a obrigação da copropiedade empregadora: perigos, plano anual, exames/EPP, SST de contratistas |
| **M77** | Cumplimiento registral y corporativo PH | SEG (+SD) | W2 | Não é auditoria interna (M34) nem agenda genérica (M44, que consome os vencimentos daqui): alcaldía/certificado de representação, SARLAFT, RNBD, direitos Ley 1581 |
| **M78** | Gestión ambiental, residuos y sostenibilidad | SD (+FDE) | W3 | Não é infraestrutura/receita de energia (M50): operação ambiental diária — resíduos, reciclagem, shut, consumo do bem comum |

**Próximo ID livre: M79.** M41 permanece lacuna deliberada.

**Duplicados, colisões e renumerações — resolvidos (decisão, não pendência):**

1. **M62 duplicado:** vale onboarding cliente L0; o wizard espacial perde o alias M62
   e vira feature da M67. Busca de referências no PR do índice canônico.
2. **INT-M25/INT-M26** colidem com M25/M26 de domínio → renomear para **INT-EDGE**
   (acesso edge) e **INT-MQTT** (MQTT produção). Integração nunca usa número de módulo.
3. **M59–M68 fora do catálogo:** entram (M59–M63 código L0 real sem spec — spec é
   dívida W1; M64/M65/M67/M68 idem). Esteira invertida registrada: M67/M69/M70/M71
   têm código sem debate/`pronto` — marcados "proposta, código mergeado" até o debate,
   sem fingir `pronto`.
4. **Sem spec:** M59–M63, M72, M73, M74 (+M76–M78 nascem com spec). ADR-034 citado
   para M73 não existe — criar o ADR ou corrigir a citação, não deixar referência fantasma.
5. **Fronteiras fechadas:** M6 aviso oficial × M69 intranet/comunidade; M14 KPI
   operativo × M75 tendência/benchmark; M45 presupuesto+tesorería × M8 cartera ×
   M35 conciliação × M13 contabilidade (quatro donos, um fluxo — E-SD-04);
   M76 SST × M52 equipe × M11 manutenção; M77 registral × M34 auditoria × M44 agenda;
   M78 ambiental × M50 energia/telecom.
6. **Renomeações de expansão** (mesmo ID, spec atualizada): M18 +obras en unidades;
   M45 presupuesto, tesorería y fondos. Nenhum ID muda de número — renumerar quebraria
   PRs, specs e a fila de migrations sem ganho.

**Cobertura dos 88 serviços após o catálogo final:** os 18 "não cobre" ganham dono —
alcaldía/SARLAFT/RNBD→M77, SG-SST→M76, presupuesto→M45, cobro jurídico→M22,
paz y salvo→M8, revisor fiscal→M32, resíduos→M78, bicicletas/depósitos/llaves/
medidores→M18/M23, obras locativas→M18 — exceto folha/PILA (externo por decisão,
export em M52), seleção/capacitação (parcial via M76/M52; ciclo completo de RH fora
do núcleo) e imobiliário/Airbnb/reformas como serviço (descartados, §1). Serviço
físico (8) continua orquestrado, não executado.

### 2.5 Matriz módulo × contexto (resumida)

● primário (opera) · ◐ escopado/secundário (lê ou atua no próprio escopo) ·
S só support session auditada · — sem acesso. Detalhe papel×módulo (74 módulos,
níveis L/E/A com sufixos de escopo) vive em `../dashboards/papeis-permissoes-modelo.md`;
esta matriz é o resumo por contexto e vale para os 77 (M76–M78 incluídos).

| Grupo de módulos | Plataf. | Admin. | Condom. | Governo | Residente | Prof-C | Prof-R |
|---|---|---|---|---|---|---|---|
| M1–M2 directorio/roles | S | ● | ● | ◐ | ◐ | ◐ | — |
| M3–M4 portería/paquetería | S | ● | ● | ◐ | ◐ | ◐ | ◐ |
| M5–M7 PQRS/comunicaciones/reservas | S | ● | ● | ◐ | ● | ◐ | ◐ |
| M8–M9, M35, M45, M54–M55 dinheiro | — | ● | ● | ◐ | ◐ | ◐ | ◐ |
| M10, M17, M36, M46, M57 governo/assembleia | S | ● | ● | ● | ◐ | ◐ | ◐ |
| M11–M12, M21, M23, M44, M67–M68, M71 operação/ativos | S | ● | ● | ◐ | ◐ | ◐ | — |
| M13, M47–M48 fiscal/ERP/OCR | — | ● | ● | ◐ | ◐ | ◐ | — |
| M15, M65, M70 tempo real/citofonía/Wi-Fi | S | ● | ● | ◐ | ● | ◐ | ◐ |
| M16, M24, M26, M43 documentos/proveedores/seguros | S | ● | ● | ◐ | ◐ | ● | ◐ |
| M18, M25, M69, M72 vida do conjunto | S | ● | ● | ◐ | ● | ◐ | ◐ |
| M19, M42, M64 IA/agentes | ● | ● | ● | ◐ | ◐ | ◐ | ◐ |
| M20, M27–M30, M49–M51, M56 receita/marketplace | ● | ◐ | ● | ◐ | ● | ● | ● |
| M22 jurídico | — | ● | ● | ● | ◐ | ● | ● |
| M31–M34, M37, M53, M58, M77 traspaso/compliance | ● | ● | ● | ◐ | ◐ | ◐ | ◐ |
| M38–M40, M52, M39, M76 equipe/ferramentas/SST | S | ● | ● | ◐ | — | ◐ | — |
| M59–M63 plataforma L0 | ● | ◐ | ◐ | ◐ | — | — | — |
| M14, M73–M75, M78 dashboards/eventos/notif./ambiental | ● | ● | ● | ◐ | ◐ | ◐ | ◐ |

Invariantes da matriz: plataforma **nunca** lê dinheiro individual nem jurídico/
convivência (—, nem em support session sem mascaramento); operação (portería/staff)
tem zero financeiro; prof-R nunca tem admin de coletivo e só atua ᵘ/ᵖ/ᵗ (própria
unidade/registro/janela); se uma tela pedir mais que a célula, a célula vence até
decisão registrada em contrário.

---

## 3. Épicos da área System Designer

Dono = C responsável pela entrega; co-donos executam suas fatias via coordenação.
Aceite é verificável (teste, tela, número ou artefato) — "melhorar" não é aceite.
Ordem respeita a fila de migrations (um turno por vez; 0106 #514 → #659 → #634
varredura RLS regra C) e a regra de que módulo novo não nasce com policy `TO public`.

| Épico | Escopo | Dono C | Dependências | Aceite verificável |
|---|---|---|---|---|
| **E-SD-01 Catálogo canônico 77** | Índice único publicado (M1–M78 sem M41), M62/INT-EDGE/INT-MQTT resolvidos, specs M59–M63/M72–M74 criadas, status defasado de ≥15 specs corrigido, frontmatter `modulo/estado/completude/dono/prioridade` validado por docs-check | SD (+ARQ) | Organização do repo (onde specs vivem) | Índice × frontmatter conferem em CI; zero referência a M62-wizard ou INT-M25/26; 77/77 módulos com linha, dono, onda |
| **E-SD-02 Papéis, vínculos e contextos** | 34 papéis, `management_membership`, desacoplar residente/consejo do vínculo de gestão, engagements C/R, delegação, support session/break-glass, GUCs de escopo | SD (+SEG, DB) | #634 regra C; fila de migrations | 24 cenários cross-tenant/cross-papel nomeados verdes; `supervisor_seguridad` persistível; autogestão representável; traspaso não derruba residente (teste) |
| **E-SD-03 Um shell, sete contextos** | Troca de contexto escopo+papel auditada, BFF tipado por shell, pouso por papel, cache isolado por contexto, deep-link com contexto | SD (+ARQ, DP) | E-SD-02; M74 | E2E: mesmo login pousa certo em cada contexto; dado do conjunto A nunca aparece no B; troca gera audit; 97 telas v1 mapeadas a contexto+papel |
| **E-SD-04 Dinheiro ponta a ponta** | Fluxo único M45 presupuesto → M8 liquidação por coeficiente/cartera → M9/M55 pago → M35 conciliação → M13 PUC/DIAN → M32 rendição; paz y salvo QR (B2); cobrança Ley 2300 com log (M54) | SD (fluxo) + DB/INT (execução) | M74; PT DIAN (decisão Julio); Wompi/Bre-B | Mês fechado de um conjunto real sem Excel; estado de conta e paz y salvo emitidos por rota; fundo de imprevistos ≥1% operável; teste de segregação tesorero/administradora/revisor |
| **E-SD-05 Assembleia e governo** | M10+M46+M36: convocação, poder digital, quórum por coeficiente ao vivo, voto único por unidade, acta assinada/publicada; aprovações do consejo com segregação | SD (+SEG) | E-SD-02 (delegação); M74; firma | Assembleia ordinária real (ou simulada com dados de piloto) fecha com quórum, votos e acta verificáveis; residente sem poder não vota (teste); vendável por evento (B7) |
| **E-SD-06 Portería e campo** | M3+M4: visita/QR/check-in-out, minuta digital probatória, paquetería foto+assinatura, PIN staff, offline-first | SD (+FDE) | M74; M15/M65 p/ citofonía | Fluxo de visita completo <60s em teste de campo com porteiro real; minuta substitui papel por 7 dias sem fallback; sync offline sem perda (teste) |
| **E-SD-07 Administradora multi-conjunto** | Contexto administradora: fila de exceções (cartera/mora, vencimentos legais, PQRS vencendo, assembleias, turnos), agregado L1 + drill-down auditado, contador multi | SD (+FDE, ARQ) | E-SD-02/03; E-SD-04 p/ onda financeira | 12/12 telas L1; director não cai mais em tela de conjunto único; agregado sem cruzar RLS (teste); piloto 3–10 conjuntos operando |
| **E-SD-08 Residente e profissionais** | Residente pagar/visitas/asamblea/PQRS; conta+engagement classe C reusando M43; vitrine classe R com Wompi, reputação, disputa, conflito de interesse | SD (+INT, SEG) | M74; M8/M9; verificação documental | Residente paga quota e registra visita sem ajuda; mesmo profissional nas duas classes sem vazamento entre engagements (teste); comissão/garantia conforme decisão do Julio |
| **E-SD-09 Módulos novos e expansões** | Specs completas M76/M77/M78 + expansões M18 (obras), M45 (presupuesto), M22 (cobro jurídico), M32 (revisor), M8 (paz y salvo) no padrão da auditoria | SD (M76/M78) · SEG (M77) | E-SD-01 (catálogo); M44 consome vencimentos M77 | 3 specs novas + 5 expansões com escopo/dados+RLS/contratos/telas/seed/testes/aceite/slot; 18 serviços "não cobre" com dono ou descarte registrado (§2.4) |
| **E-SD-10 Gate anti-domínio-órfão** | Definição de pronto executável: tabela+RLS regra C, rota, tela por contexto, seed demo, testes cross-tenant, consumidor de evento/canal M74, audit; % de completude só muda com evidência | SD (+DP, FDE) | #634; helper RLS corrigido | Checklist no template de PR + docs-check; nenhum módulo novo mergeia só com domínio; seed demo presente em 100% dos módulos com tabela; barra de módulos recalculada por evidência |

**Fora da área SD (handoffs via centro, não épicos daqui):** núcleo M74 WhatsApp/push
(INT), varredura #634 e helper RLS (SEG+DB), fila de migrations (DB), contratos
Zod/OpenAPI e PT DIAN (INT), padrões de código e KPI único (DP), validação de campo
e seed realista (FDE), ADRs e ordem estrutural (ARQ). SD define fronteira e fluxo;
o dono da disciplina executa e assina sua fatia.

**Decisões só do Julio que este blueprint não toma** (recomendação nos relatórios-fonte):
ordem #659×#634; assembleia incluída vs. cobrada por evento; comissão marketplace
classe R (10–15%) e lead fee; administradora no piloto e agregado L1 por padrão;
PWA agora vs. nativo depois; WhatsApp oficial no piloto; PT DIAN e provedor OCR;
Bre-B; M49–M52 e épica M53; planos/preço da plataforma. Todo o resto acima é decisão
do time, executável sem nova autorização.

---

**Assinatura:** System Designer **C** — fronteiras, catálogo e fluxos decididos;
A analisou a base. Coordenação: Lume (centro do círculo).

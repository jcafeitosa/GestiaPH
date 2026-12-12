# GestiaPH — Cobertura total · Frente A: matriz módulos × serviços × paridade × telas

> **AUDITORIA-C (2026-12-12):** D21 (SAC canal único) não estava aplicada neste documento: todo contato residente↔condomínio e condomínio↔administradora passa pelo SAC no app; todo contato de saída do condomínio gera registro no SAC antes/junto do envio (M74 transporta, SAC registra); voz 100% transcrita com áudio vinculado. Avisos/escalonamentos/chat descritos aqui devem nascer como registro SAC, não como canal paralelo.


**Coordenação:** Lume (centro do círculo). **Frente A da varredura de cobertura total, 2026-12-12.**
Anexo novo — não edita backlog (`../blueprint/06-backlog-ondas.md`) nem relatório-mestre.
**Fontes lidas:** `gestiaph-modulos-relatorio.md` + `` (5 grupos + índice),
`gestiaph-dashboards-relatorio.md` + `../dashboards/` (5 arquivos),
`gestiaph-administradoras-servicos-relatorio.md`, `gestiaph-paridade-concorrentes-relatorio.md` +
`../paridade/matriz-paridade.md`, `gestiaph-blueprint-relatorio.md` +
`../blueprint/06-backlog-ondas.md` + `07-decisoes.md`,
`gestiaph-manutencao-preventiva-relatorio.md`, `gestiaph-checkpoints-relatorio.md`,
`gestiaph-marketplace-fornecedores-relatorio.md`. Estado/% são da auditoria 2026-12-12
(snapshot main até migration 0100 + merges até 0105); re-checar head vivo antes de executar.

**Réguas (explícitas, para não fingir precisão):**
- **Estado:** `código parcial` = código próprio na main, escopo incompleto · `código (domínio órfão)` =
  regra pura testada sem tabela/rota/tela própria · `spec pronta` = spec vigente no repo/blueprint sem
  código próprio · `spec pronta (curta)` = spec resumida de épico · `só nomeado` = proposta/provisória/
  bloqueada/sem spec — nome existe, desenho executável não · `ausente` = nem nome (nenhum módulo; ver §2
  para serviços/funcionalidades ausentes). **Completo: 0/77.**
- **Matriz de partes (princípio de ecossistema do Julio):** `● presente` só quando existe matriz explícita
  por parte (interesses/direitos/deveres/vê/decide/paga/contesta) nas frentes de cobrança, inadimplência,
  parcerias, pontuação/faltas, manutenção preventiva, check-points e marketplace. A matriz papel×módulo
  dos dashboards (74/74 módulos, 34 papéis, `../dashboards/papeis-permissoes-modelo.md`) **não**
  conta como matriz de ecossistema — ela diz quem acessa, não quem paga/contesta/arrisca. Por essa régua,
  65/77 estão `✗ faltante`: é a maior lacuna documental da plataforma e entra como aceite obrigatório de
  cada épico ao ser executado (não vira 65 specs novas aqui; vira gate — ver L14).
- **Épico/onda/dono C:** do backlog 06 (37 épicos B0.1–B3.5 + extensões nomeadas). Onde o backlog só
  nomeia o módulo dentro de um épico guarda-chuva (B3.4) ou nem isso, a linha aponta para a lacuna L# da §2.
- Decisões vigentes respeitadas: D6 WhatsApp Baileys (sem oficial), D19 QR padrão/NFC pelo app,
  D5 PWA antes de nativo, D11 folha externa, regra C RLS `TO gestiaph_app`, M41 nunca reusar, próximo ID M79.

## 1. Matriz de cobertura

### 1.1 Módulos — 77 (M1–M78 sem M41)

| ID | Módulo (es-CO) | Estado | Épico·onda | Dono C | Partes | Spec |
|---|---|---|---|---|---|---|
| M1 | Directorio y onboarding | código parcial 70% | B0.5/B1.10·O0-1 | SD | ✗ faltante | vigente |
| M2 | Acceso y roles | código parcial 75% | B0.5·O0 | SD | ✗ faltante | vigente |
| M3 | Portería y acceso | código parcial 20% | B1.8·O1 | SD | ✗ faltante | defasada |
| M4 | Paquetería | código parcial 15% | B1.8·O1 | SD | ✗ faltante | defasada |
| M5 | PQRS | código parcial 45% | B1.9·O1 | SD | ✗ faltante | defasada |
| M6 | Comunicaciones | código parcial 35% | B1.1·O1 | SD | ✗ faltante | vigente |
| M7 | Reservas | código parcial 65% | B1.9·O1 | SD | ✗ faltante | defasada |
| M8 | Cartera | código (domínio órfão) 18% | B1.3·O1 | SD | ● presente | defasada (diz spec-only) |
| M9 | Pagos en línea | código parcial 40% | B1.4·O1 | SD | ● presente | vigente |
| M10 | Asambleas | código (domínio órfão) 15% | B1.6·O1 | SD | ✗ faltante | defasada |
| M11 | Mantenimiento | código parcial 45% | B2.4·O2 | SD | ● presente | defasada |
| M12 | IoT / MQTT | código parcial 35% | B3.3·O3 | SD | ✗ faltante | vigente |
| M13 | Fiscal/contabilidad/DIAN | código (domínio órfão) 25% | B2.1·O2 | SD | ✗ faltante | defasada |
| M14 | Dashboards ejecutivos | código parcial 40% | B3.5·O3 | SD | ✗ faltante | vigente |
| M15 | Citofonía y VoIP | código parcial 45% | B1.8·O1 | INT | ✗ faltante | defasada |
| M16 | Documentos y contratos | código parcial 75% | B1.6/B2.8·O1-2 | INT | ✗ faltante | defasada |
| M17 | Encuestas | código parcial 55% | B0.2·O0 | INT | ✗ faltante | defasada |
| M18 | Mudanzas y censos | spec pronta 0% | B2.7·O2 | INT | ✗ faltante | vigente (draft #243) |
| M19 | IA y canales | spec pronta 5% | B1.11·O1 | INT | ✗ faltante | vigente (draft #244) |
| M20 | Medios indoor | spec pronta 0% | B3.4·O3 | INT | ✗ faltante | vigente |
| M21 | Seguridad del conjunto | código parcial 35% | B2.12·O2 | INT | ● presente | vigente |
| M22 | Gestión jurídica | spec pronta 0% | B2.2·O2 | INT | ✗ faltante | vigente |
| M23 | Patrimonio y activos | spec pronta 0% | B2.4·O2 | INT | ● presente | vigente (draft #466) |
| M24 | Proveedores | código (domínio órfão) 20% | B2.11·O2 | INT | ● presente | defasada |
| M25 | Convivencia y sanciones | spec pronta 0% | B2.3·O2 | INT | ✗ faltante | vigente (draft #232) |
| M26 | Seguros y riesgos | spec pronta 0% | B2.4·O2 | INT | ✗ faltante | vigente (draft #467) |
| M27 | Vitrine de profissionais | código parcial 25% | B2.11/B3.1·O2-3 | INT | ● presente | defasada (sem backend) |
| M28 | Administradoras licenciadas | spec pronta 0% | B3.4·O3 | INT | ✗ faltante | vigente |
| M29 | Publicidad (Ads) | spec pronta 0% | B3.2·O3 | INT | ✗ faltante | vigente |
| M30 | Catálogo de parceiros | spec pronta 0% | B3.4·O3 | INT | ✗ faltante | vigente |
| M31 | Cambio de administradora | só nomeado 8% | B2.8·O2 | SEG | ✗ faltante | bloqueada D-1…D-15 |
| M32 | Rendición y licitaciones | código parcial 15% | B1.7/B2.8·O1-2 | SEG | ✗ faltante | defasada |
| M33 | SAC canal único (D21) | código parcial 20% | corte O1 (B1.9/B1.10), L1/canais O2 | SEG | ✗ faltante | defasada |
| M34 | Compliance y auditoría | código (domínio órfão) 25% | B0.6·O0 | SEG | ✗ faltante | defasada |
| M35 | Finanzas y conciliación | código (domínio órfão) 22% | B1.4/B2.1·O1-2 | SEG | ✗ faltante | defasada |
| M36 | Aprobaciones y firma | código parcial 45% | B1.7·O1 | SEG | ✗ faltante | vigente |
| M37 | Observabilidad dashboards | código parcial 30% | B3.4·O3 | SEG | ✗ faltante | defasada |
| M38 | Google Workspace | spec pronta 5% | — lacuna L6 | SEG | ✗ faltante | vigente |
| M39 | Control de asistencia | spec pronta 12% | B2.9·O2 | SEG | ✗ faltante | vigente (#514, slot 0106) |
| M40 | Cliente de escritorio | spec pronta 3% | ❄ congelado D5 | SEG | ✗ faltante | vigente |
| M42 | Agent OS (GAOS) | código parcial 28% | B1.11/B3.3·O1-3 | SEG | ✗ faltante | defasada |
| M43 | Portal proveedor | código parcial 70% | B2.11·O2 | SEG | ● presente | vigente |
| M44 | Calendario obligaciones | código parcial 40% | B2.4·O2 | SEG | ● presente | vigente |
| M45 | Tesorería consejo/fondos | código (domínio órfão) 18% | B1.3·O1 | SEG | ● presente | defasada |
| M46 | Secretaría de asamblea | código (domínio órfão) 15% | B1.6·O1 | DB | ✗ faltante | vigente, bloqueada |
| M47 | ERP Siigo/Helisa | spec pronta 5% | B2.1·O2 | DB | ✗ faltante | vigente, bloqueada |
| M48 | OCR facturas proveedor | spec pronta 5% | B1.11/B2.1·O1-2 | DB | ✗ faltante | vigente, bloqueada |
| M49 | Concesiones y autoservicio | só nomeado 3% | B3.2·O3 | DB | ✗ faltante | provisória (D-R1/D-J) |
| M50 | Infraestructura, energía y telecom | só nomeado 3% | B3.2·O3 | DB | ✗ faltante | provisória (D-R1/D-J) |
| M51 | Locación de espacios ociosos | só nomeado 8% | B3.2·O3 | DB | ✗ faltante | provisória (D-R1/D-J) |
| M52 | Equipo operativo y administrativo | código parcial 30% | B2.9·O2 | DB | ● presente | provisória, código mergeado |
| M53 | Anti-fraude | código parcial 40% | — lacuna L7 (D15) | DB | ✗ faltante | provisória, núcleo real |
| M54 | Cobranza Ley 2300 | código (domínio órfão) 15% | B1.5·O1 | DB | ● presente | proposta |
| M55 | Pagos y conciliación Bre-B | código (domínio órfão) 10% | B1.4 ext·O1 | DB | ✗ faltante | proposta |
| M56 | Parqueadero tarifado | só nomeado 5% | B2.7·O2 | DB | ✗ faltante | proposta |
| M57 | Actas asistidas por IA | só nomeado 8% | B3.3·O3 | DB | ✗ faltante | proposta |
| M58 | Score de morosidad | só nomeado 3% | B3.3·O3 | DB | ✗ faltante | proposta pós-piloto |
| M59 | Clientes L0 (contas) | código parcial 65% | B1.2·O1 | ARQ | ✗ faltante | **sem spec**, fora do catálogo |
| M60 | Billing SaaS L0 | código parcial 55% | B1.2·O1 | ARQ | ✗ faltante | **sem spec** |
| M61 | CRM vendas L0 | código parcial 70% | B1.2/B1.12·O1 | ARQ | ✗ faltante | **sem spec** |
| M62 | Onboarding cliente L0 | código parcial 65% | B1.2·O1 | ARQ | ✗ faltante | **sem spec**; alias duplicado na M67 |
| M63 | Operações L0 | código parcial 60% | B1.2·O1 | ARQ | ✗ faltante | **sem spec** |
| M64 | Barramento agentes | spec pronta 15% | B3.3·O3 | ARQ | ✗ faltante | vigente, bloqueada D-1…D-8 |
| M65 | LiveKit tempo real | código parcial 60% | B1.6/B1.8·O1 | ARQ | ✗ faltante | defasada |
| M66 | Sensores celular | só nomeado 5% | ❄ congelado | ARQ | ✗ faltante | proposta |
| M67 | Tipologias/modelo espacial | código parcial 35% | B2.7·O2 | ARQ | ✗ faltante | proposta defasada, código mergeado |
| M68 | Sensores fixos | só nomeado 5% | B3.3·O3 | ARQ | ✗ faltante | proposta |
| M69 | Intranet residente | código parcial 40% | B1.9·O1 | ARQ | ✗ faltante | proposta, código mergeado |
| M70 | Wi-Fi áreas comuns | código parcial 60% | B3.4·O3 | ARQ | ✗ faltante | proposta, código mergeado |
| M71 | Vídeo edge Frigate/MediaMTX | código parcial 35% | B3.3·O3 | ARQ | ✗ faltante | proposta + ADR-031 |
| M72 | Trabalhadores por unidade | só nomeado 5% | B2.7·O2 | ARQ | ✗ faltante | **sem spec** (draft #247) |
| M73 | Eventos de domínio | código parcial 55% | B0.8·O0 | ARQ | ✗ faltante | **sem spec** (ADR-034 citado não existe) |
| M74 | Notificaciones | código parcial 25% | B1.1·O1 | ARQ | ✗ faltante | **sem spec — gargalo** |
| M75 | Analytics visão 360 | código parcial 30% | B3.4·O3 | ARQ | ✗ faltante | proposta, núcleo mergeado (0103) |
| M76 | SG-SST y seguridad laboral | spec pronta (curta) 0% | B2.5·O2 | SD+FDE | ✗ faltante | spec curta blueprint 03 §3.6 + spec-b2.4-b2.6 |
| M77 | Cumplimiento registral y corporativo PH | spec pronta (curta) 0% | B2.6·O2 | SEG+SD | ✗ faltante | spec curta blueprint 01/03 + spec-b2.4-b2.6 |
| M78 | Gestión ambiental, residuos y sostenibilidad | só nomeado 0% | B3.4·O3 | SD+FDE | ✗ faltante | só nomeado blueprint 01 §2.4 |

**Leitura da matriz:** 48/77 têm algum código (38 parcial + 10 domínio órfão), 18/77 só spec
(16 pronta + 2 curta), 11/77 só nomeados, 0 completos, 0 ausentes como módulo. Os 11 só nomeados são
M31, M49, M50, M51, M56, M57, M58, M66 (congelado), M68, M72, M78 — todos com épico guarda-chuva no
backlog, mas sem spec executável própria; §2 desenha os que não têm desenho em nenhum anexo.
Código sem spec (dívida inversa): M59–M63, M73, M74 (este já ganhou `spec-b1-m74-notificacoes.md`),
M67/M69/M70/M71 com proposta defasada e código mergeado (esteira invertida registrada no índice).

### 1.2 Serviços de administradora — 88 (resumo; detalhe não duplicado)

Fonte e matriz linha a linha: `gestiaph-administradoras-servicos-relatorio.md` (A10+B16+C10+D18+E10+F10+G6+H8=88);
mapeamento serviço→épico→onda: blueprint `03-servicos-dinheiro-legal.md` §3.11. Aqui só o confronto:

| Cat. | Serviços | Hoje (completo/parcial/spec/não cobre/físico) | Épico(s) que fecham | Completo em |
|---|---:|---|---|---|
| A Governança/representação | 10 | ver relatório (total abaixo) | B1.6, B1.7, B2.8 (+M77 alcaldía) | 4 O1 · 8 O2 · 10 O3 |
| B Financeiro/contabilidade/cobrança | 16 | ver relatório (total abaixo) | B1.3–B1.5, B2.1, B2.2, B2.8 | 7 O1 · 14 O2 · 16 O3 |
| C Jurídico/contratos/compliance | 10 | ver relatório (total abaixo) | B2.2–B2.6, B0.6 | 1 O1 · 8 O2 · 9 O3 |
| D Operação/manutenção | 18 | ver relatório (total abaixo) | B2.4 (+preventiva), B2.7, B1.8 | 2 O1 · 12 O2 · 16 O3 |
| E Segurança/portería | 10 | ver relatório (total abaixo) | B1.8, B2.12 (+check-points) | 2 O1 · 7 O2 · 9 O3 |
| F Residentes/comunicação | 10 | ver relatório (total abaixo) | B1.1, B1.9, B2.3 | 3 O1 · 8 O2 · 10 O3 |
| G Pessoal/prestadores | 6 | ver relatório (total abaixo) | B2.9, B2.11 | 1 O1 · 4 O2 · 5 O3 |
| H Comercial/receita acessória | 8 | ver relatório (total abaixo) | B3.1, B3.2, B3.4 | 1 O1 · 3 O2 · 6 O3 |
| **Total** | **88** | **0 / 24 / 38 / 18 / 8** (27% parcial, 43% spec, 20% não cobre, 9% físico) | 37 épicos | **21 O1 · 64 O2 · 81 O3** (7 fora por decisão) |

Os 18 "não cobre" ganharam dono no catálogo final de 77 (blueprint 01 §2.4): alcaldía/SARLAFT/RNBD→M77,
SG-SST→M76, presupuesto→M45, cobro jurídico→M22, paz y salvo→M8, revisor fiscal→M32, resíduos→M78,
bicicletas/depósitos/llaves/medidores→M18/M23, obras locativas→M18. Sobram sem dono completo:
**ciclo de vida do funcionário** (seleção/capacitação/dotação — L11), folha/PILA (externo por D11, export
em M52) e imobiliário/Airbnb/reformas como serviço (recusados, §2.15). Os 8 físicos seguem orquestrados,
nunca executados (D10).

### 1.3 Paridade competitiva — 79 funcionalidades (resumo; detalhe não duplicado)

Fonte linha a linha: `../paridade/matriz-paridade.md` (O operável · P parcial · S spec/domínio · N não tem).

| Categoria | Func. | O | P | S | N | Fecha em (épico dominante) |
|---|---:|---:|---:|---:|---:|---|
| Assembleia (1–8) | 8 | 0 | 2 | 5 | 1 | B1.6 + B1.12 (operada) |
| Dinheiro (9–21) | 13 | 0 | 2 | 10 | 1 | B1.3–B1.5, B2.1 (nómina: integração B2.9) |
| Portería (22–34) | 13 | 0 | 4 | 6 | 3 | B1.8, B2.12, B3.3 |
| Comunicação (35–40) | 6 | 0 | 3 | 0 | 3 | B1.1 (Baileys D6) |
| Reservas (41) | 1 | 1 | 0 | 0 | 0 | B1.9 completa |
| PQRS (42–43) | 2 | 0 | 1 | 1 | 0 | B1.9, B1.11 |
| Documentos (44) | 1 | 0 | 1 | 0 | 0 | B1.6/B2.3/B2.8 |
| Marketplace (45–47) | 3 | 0 | 1 | 1 | 1 | B2.11, B3.1 |
| IA (48–56) | 9 | 0 | 0 | 5 | 4 | B1.11, B3.3 |
| Relatórios (57–59) | 3 | 0 | 1 | 1 | 1 | B1.7/B2.8, B2.7 |
| Multi (60–64) | 5 | 0 | 1 | 0 | 4 | B1.10, B2.10, B2.11, B3.4 |
| Canais (65–67) | 3 | 0 | 1 | 1 | 1 | B1.8/B1.9 PWA, nativo B3.4 |
| Integrações (68–69) | 2 | 0 | 1 | 1 | 0 | B1.4/B2.1, B0.8/B3.3 |
| Operação (70–71) | 2 | 0 | 2 | 0 | 0 | B2.4, B2.9 |
| Comercial (72–79) | 8 | 0 | 1 | 1 | 6 | B1.12 |
| **Total** | **79** | **1** | **21** | **32** | **25** | **44 completas fim O1 · 67 fim O2 · 79 fim O3** |

Nenhuma funcionalidade órfã de épico; as extensões nomeadas sem desenho (fallback celular #23, hardware
parceiro #33, portería remota #32, MCP #56, centros comerciais #64, demográficos #59, risco de mora #55,
vecinal #46) são desenhadas em L8–L10/L12/L13 abaixo. Exceções conscientes fora da construção: nómina
própria (paridade por integração) e Bitcoin (recusado).

### 1.4 Telas v1 e contextos — 97 telas / 7 contextos (resumo; detalhe não duplicado)

Fonte: `../dashboards/` (5 arquivos) + blueprint `05-dashboards-marketplace.md` §2/§8.
97 é o recorte v1 vendável; o alvo completo das specs soma mais (plataforma 24, L1 12, residente 14
seções, profissional 9+9) e o excedente é expansão nomeada, não dívida escondida.

| Contexto | Alvo | Hoje | v1 fecha em | Spec existente |
|---|---:|---:|---|---|
| Plataforma (L0) | 24 (12 sobre API pronta) | 2/24 | B1.2·O1 (10–12 telas, zero migration) | dashboards/dashboard-plataforma.md |
| Administradora (L1) | 12 (v1: 8) | 0/12 | B1.10 operativa O1 · B2.10 financeira O2 | dashboards/dashboard-administradora-condominio.md |
| Condomínio (L2) | 34 | 23/34 (68%) | B1.8/B1.9/B1.3 O1 | idem |
| Consejo/governo | 8 | 5/8 (2 shell) | B1.7·O1 | dashboards/papeis-permissoes-modelo.md |
| Residente | 14 seções | ~10% (0 pagar/visitas/asamblea) | B1.9·O1 | dashboards/dashboard-residentes-profissionais.md |
| Profissional-condomínio (A/C) | 9 | ~30% (M43 licitação pronta) | B2.11·O2 | idem + marketplace-fornecedores |
| Profissional-residente (B/R) | 9 | ~10% (backend 0) | B3.1·O3 | idem |
| Contador multi (sub-shell) | 6 | 0/6 | B2.10·O2 | blueprint 05 §7.5 |
| **Total v1** | **97 rotas** | **43/97 (44%) · ~36 backend real · faltam 54** | ~75 fim O1 · 97 fim O2 | blueprint 05 §8 (ondas de tela) |

Matriz papel×módulo 74/74 e 34 papéis desenhados; M76–M78 entram na matriz por contexto do blueprint
01 §2.5 mas ainda não têm linhas papel×módulo próprias — dívida de B0.1/B0.5, registrada em L14.

## 2. Lacunas reais — só nomeado sem desenho/spec/dono/aceite

Critério: entrou aqui só o que, cruzando módulos×serviços×paridade×telas, **não tem desenho executável
em nenhum anexo lido** (nome em épico guarda-chuva não conta). O que já tem spec (dinheiro, assembleia,
M74, portería, preventiva, check-points, marketplace B2B, pontuação/faltas/contestação, cobrança,
inadimplência, parcerias, autonomia) **não é redesenhado** — só apontado na §1.
Padrão de spec de todas as lacunas: tabelas com `coproperty_id` + RLS regra C (`TO gestiaph_app`,
FORCE, GUC transacional, fail-closed sem contexto), contratos Zod runtime em `packages/contracts`,
rotas EN/es-CO conforme padrão vigente, telas por contexto dos 7, seed demo es-CO idempotente,
testes cross-tenant + cross-role nomeados, audit M34 onde move dinheiro/direito, migration na fila
viva sem slot prometido. Estimativa em sem-equipe (1 time C+B+A+Worker), sem contar gates de asesor.

### L1 · M78 Gestão ambiental/resíduos — módulo novo já aprovado, zero desenho
- **Brainstorm/veredito:** serviço D "resíduos/shut/reciclagem" era "não cobre"; M78 nasceu no blueprint
  só com fronteira (≠ M50 energia). Alternativas: (a) extensão M11 — mistura obrigação ambiental com OT;
  (b) módulo próprio enxuto. **Veredito: (b)**, consumindo M11 (OT), M24 (contrato de coleta), M44 (agenda).
- **Desenho/partes:** rotas de coleta por tipo (ordinarios/reciclables/orgánicos/RESPEL), shut por torre,
  pesagem/estimativa, certificado de disposição, meta de desvio, consumo água/energia do bem comum
  (leitura, não receita). Partes: residente separa/contesta multa de shut · aseo executa/registra ·
  administradora contrata/presta contas · consejo aprova meta · empresa de coleta certifica ·
  autoridade ambiental (PGIRS municipal) exige evidência. Sanção por má separação só via M25 devido processo.
- **Spec:** tabelas `waste_stream`, `waste_collection_route`, `waste_pickup` (peso, foto, certificado),
  `shut_inspection`, `environmental_certificate`, `common_utility_reading`. Contratos `WastePickupCreate`,
  `ShutInspectionCreate`, `EnvironmentalReport`. Rotas `POST /v1/environment/pickups`,
  `GET /v1/environment/report?month=`, `POST /v1/environment/shut-inspections`. Telas: condomínio
  (calendário+certificados), residente (horários/regras, sem ranking nominal), L1 (vencidos multi-conjunto),
  aseo campo (check-point QR do shut, reusa motor M21). Seed: 2 torres, 4 fluxos, 1 certificado vencendo.
  Testes: cross-tenant pickup; residente não vê inspeção nominal de outra unidade; certificado vencido
  gera alerta M74 30/15/0. **Aceite:** mês fechado com % desvio calculado e certificado anexado por fluxo.
- **Dono C:** SD+FDE · **Onda 3** (B3.4) · **~6 sem-equipe** (corte coleta+certificado: 3).

### L2 · M28 Administradoras licenciadas + M30 Catálogo de parceiros — vitrine B2B sem desenho
- **Brainstorm/veredito:** M28 (marketplace de administradoras) e M30 (parceiros) têm spec vigente no
  repo mas nenhum desenho nos anexos de marketplace (que cobrem fornecedor-empresa e profissional).
  Risco: virar diretório pago sem verificação = dano reputacional. **Veredito: entrar O3 como vitrine
  verificada sem transação** (contrato de administração é fora da plataforma; plataforma não é parte nem
  garante), M30 absorvido como categoria de parceiro da mesma vitrine (sem superfície própria).
- **Desenho/partes:** perfil público da administradora (NIT, RUT, pólizas, conjuntos atendidos agregados
  k≥3, tempo de resposta), selo de verificação V0–V3 reusando o do marketplace B2B, solicitação de
  proposta pelo consejo (RFQ reusando M43), avaliação só de cliente verificado com contrato encerrado/ativo.
  Partes: consejo decide/contesta avaliação · administradora paga assinatura de vitrine (nunca comissão
  sobre honorário) · residente vê só o resultado (quem administra) · plataforma verifica, não recomenda ranking pago.
- **Spec:** tabelas globais (sem tenant) `partner_listing`, `partner_verification`, `partner_review`
  (RLS: leitura pública do publicado, escrita só do dono; solicitação tenant-scoped `partner_rfq`).
  Contratos `PartnerListingPublish`, `PartnerRfqCreate`. Rotas `GET /v1/partners`,
  `POST /v1/partners/:id/rfq`. Telas: plataforma (verificação), consejo (comparar/solicitar),
  administradora (perfil), residente (leitura). Seed: 3 administradoras fictícias es-CO, 1 V2.
  Testes: RFQ não vaza dados de cartera; avaliação sem vínculo é recusada; ranking sem campo pago.
  **Aceite:** consejo solicita proposta a 2 administradoras e recebe resposta sem expor dados do conjunto.
- **Dono C:** INT+FDE · **Onda 3** (B3.4) · **~5 sem-equipe**.

### L3 · M20 Medios indoor + M29 Publicidad — receita ADS sem desenho de consentimento
- **Brainstorm/veredito:** ADS já entra no desenho de fundos (100% líquido ao Fondo de inversión), mas
  quem vende, onde aparece e com que consentimento não está desenhado; blueprint 05 diz "nunca no v1 na
  home do residente". **Veredito: entrar O3 só em superfícies físicas/comuns** (pantallas ascensor/lobby,
  M20) e vitrine opt-in; proibido em fluxo de dinheiro/segurança/PQRS e proibido segmentar por dado de residente.
- **Desenho/partes:** inventário de superfícies (M23 ativo), campanha com aprovação consejo (M36),
  anunciante local via M43/M24, medição de exibição (player heartbeat), receita→fundo com FE/IVA (M13).
  Partes: consejo aprova/recusa categoria · residente não é produto (zero dado pessoal) · comércio local
  paga · administradora opera sem rebate oculto (regra parcerias) · plataforma cobra attach declarado.
- **Spec:** tabelas `ad_surface`, `ad_campaign`, `ad_placement`, `ad_impression_daily` (agregado, sem pessoa).
  Contratos `AdCampaignCreate`, `AdPlacementApprove`. Rotas `POST /v1/ads/campaigns`,
  `GET /v1/ads/surfaces/:id/playlist` (player). Telas: condomínio (inventário/aprovações), consejo
  (aprovar), plataforma (categorias proibidas). Seed: 2 pantallas, 1 campanha comércio local.
  Testes: campanha sem aprovação M36 não entra na playlist; playlist não contém dado pessoal;
  receita gera lançamento no fundo. **Aceite:** campanha aprovada exibida e receita lançada ao peso.
- **Dono C:** INT+FDE · **Onda 3** (B3.2) · **~6 sem-equipe** (sem player próprio: playlist + parceiro).

### L4 · M33 SAC multinivel — só tier L2, sem desenho de escalação
- **Brainstorm/veredito:** serviço F "SAC da administradora" parcial; paridade #76 suporte WhatsApp é
  B1.12 (suporte da plataforma), distinto do SAC que a administradora presta ao residente. Sem desenho,
  PQRS (M5) e SAC se confundem. **Veredito: extensão de M5/M33** — SAC é a fila de atendimento da
  administradora (L1→L2→plataforma), PQRS é o direito formal do residente; um ticket pode nascer do outro, nunca substituir.
- **Desenho/partes:** tiers, SLA por tier, escalação com histórico, canal WhatsApp Baileys opt-in + app,
  satisfação pós-fechamento. Partes: residente abre/avalia/contesta fechamento · administradora responde
  no SLA · plataforma só recebe escalação de produto · consejo vê agregado k≥5.
- **Spec:** tabelas `support_ticket`, `support_tier_sla`, `support_escalation`. Contratos
  `SupportTicketCreate`, `SupportEscalate`. Rotas `POST /v1/support/tickets`,
  `POST /v1/support/tickets/:id/escalate`. Telas: residente, L1 (fila multi-conjunto), plataforma (escalados).
  Seed: 6 tickets nos 3 tiers. Testes: escalação preserva histórico/audit; SLA vencido alerta M74;
  ticket não fecha PQRS vinculado. **Aceite:** ticket escala L1→plataforma sem perder contexto nem prazo.
- **Dono C:** SEG+FDE · **Onda 2** (antecipa de B3.4: administradora completa exige SAC) · **~4 sem-equipe**.

### L5 · M37 Observabilidade + M75 Analytics — fronteira nomeada, desenho ausente
- **Brainstorm/veredito:** M37 (30%) e M75 (30%, núcleo 0103) dividem "dashboards" com M14; blueprint
  fechou fronteira (M14 KPI operativo × M75 tendência/benchmark) sem spec de nenhuma das duas pontas.
  **Veredito: M37 = operação da plataforma** (SLO, filas, sessões Baileys, jobs, custo por tenant —
  nunca dado nominal de residente); **M75 = analytics do cliente** (tendência, benchmark anonimizado
  k≥10 conjuntos, demográficos agregados da paridade #59 com Ley 1581).
- **Desenho/partes:** plataforma opera sem ler dinheiro individual · administradora compara conjuntos
  próprios · consejo/residente veem tendência do próprio conjunto · benchmark nunca identifica conjunto.
- **Spec:** tabelas `slo_snapshot`, `job_health`, `analytics_snapshot_monthly`, `benchmark_cohort`
  (agregados; RLS: snapshot tenant-scoped, benchmark global só agregado). Contratos `AnalyticsTrendQuery`.
  Rotas `GET /v1/platform/health`, `GET /v1/analytics/trends`. Telas: plataforma (saúde), L1/L2 (tendência).
  Seed: 12 meses sintéticos de 2 conjuntos. Testes: benchmark com coorte <10 retorna vazio;
  operador sem support session não lê snapshot nominal. **Aceite:** tendência de mora 12m e benchmark
  anonimizado renderizam sem query cross-tenant.
- **Dono C:** ARQ+SEG · **Onda 2** (M37, sustenta B1.2) / **Onda 3** (M75) · **~7 sem-equipe** (3+4).

### L6 · M38 Google Workspace — spec vigente, nenhum épico
- **Brainstorm/veredito:** único módulo sem épico nem onda no backlog. Valor real: Drive/Calendar/Gmail
  da administradora como espelho, não fonte da verdade. Risco: sincronizar documento oficial para fora
  do audit. **Veredito: extensão fina O3** — export/espelho unidirecional (atas/documentos publicados →
  Drive; assembleia/reserva → Calendar), OAuth por administradora, revogável, logado; nunca leitura de
  caixa de email do cliente.
- **Spec:** tabelas `workspace_connection` (token cifrado, escopos), `workspace_sync_log`. Contratos
  `WorkspaceConnect`, `WorkspaceSyncRule`. Rotas `POST /v1/integrations/google/connect`,
  `GET /v1/integrations/google/sync-log`. Telas: administradora (conectar/regras), plataforma (saúde).
  Seed: conexão fictícia + 3 regras. Testes: revogar para o sync em <1min; documento não publicado
  nunca espelha; cross-tenant impossível (conexão é da administradora, escopo por conjunto explícito).
  **Aceite:** ata publicada aparece no Drive e assembleia no Calendar, com log e revogação provados.
- **Dono C:** SEG+INT · **Onda 3** · **~3 sem-equipe**.

### L7 · M53 Anti-fraude — núcleo real, sem épico de enforcement
- **Brainstorm/veredito:** 40% com núcleo real, D15 pede "alertas Onda 2", mas nenhum épico B2.x o
  carrega. Fraude em PH é desvio de tesouraria/fornecedor fantasma/rebate — cruza parcerias e autonomia.
  **Veredito: fatia nomeada em B2.10** — regras determinísticas (não ML opaco): fornecedor novo + pago
  rápido, conta bancária alterada, fatura duplicada, aprovação e pagamento pela mesma pessoa,
  fracionamento abaixo do teto M36. Alerta ≠ acusação: vai a consejo/revisor, nunca a residente nominal.
- **Desenho/partes:** administrador é monitorado e pode contestar com evidência · consejo/revisor
  recebe e decide · plataforma não julga · fornecedor não vê regra. Nenhum bloqueio automático de
  pagamento sem humano (faixa C da autonomia).
- **Spec:** tabelas `fraud_rule`, `fraud_alert`, `fraud_alert_disposition`. Contratos `FraudAlertDisposition`.
  Rotas `GET /v1/fraud/alerts`, `POST /v1/fraud/alerts/:id/disposition`. Telas: consejo/revisor,
  L1 (só dos próprios conjuntos, sem detalhe de regra), plataforma (regra, sem nominal).
  Seed: 5 alertas, 1 por regra. Testes: alerta não bloqueia CxP sozinho; disposição exige motivo+audit;
  residente não acessa. **Aceite:** 5 regras disparam no seed e disposição fica auditada.
- **Dono C:** DB+SEG · **Onda 2** · **~5 sem-equipe**.

### L8 · M72 Trabalhadores por unidade — sem spec, draft #247
- **Brainstorm/veredito:** empregada doméstica/cuidador por unidade precisa pase de portería sem virar
  membership nem dado da copropiedad empregadora. **Veredito: extensão M3/M72** — vínculo unidade↔trabalhador
  com vigência, autorização do residente, pase QR pelo app; SG-SST/PILA são do empregador-residente
  (plataforma lembra, não cumpre por ele).
- **Desenho/partes:** residente autoriza/revoga e responde · trabalhador consente e vê o próprio pase ·
  portería valida sem ver salário/contrato · administradora vê só vigência agregada.
- **Spec:** tabelas `unit_worker`, `unit_worker_pass`. Contratos `UnitWorkerAuthorize`. Rotas
  `POST /v1/me/units/:id/workers`, `POST /v1/portería/worker-passes/validate`. Telas: residente,
  portería campo. Seed: 3 trabalhadores, 1 vencido. Testes: revogação invalida pase na hora;
  portería não lê dado trabalhista; cross-unit recusado. **Aceite:** pase válido entra, revogado não.
- **Dono C:** ARQ+FDE · **Onda 2** (B2.7) · **~3 sem-equipe**.

### L9 · M59–M63 + M73 — código L0/eventos sem spec (dívida inversa)
- **Brainstorm/veredito:** código real sem spec é risco de regressão silenciosa; B0.1 promete specs
  mas sem conteúdo desenhado. **Veredito: spec de caracterização** (documentar o que o código faz,
  contratos atuais, invariantes) antes de B1.2 construir telas sobre ele; M73 ganha ADR (o citado
  ADR-034 não existe) com catálogo de eventos e consumidor nomeado por evento.
- **Spec (documental + testes):** inventário de tabelas/rotas por módulo, contratos Zod extraídos do
  código, matriz de partes L0 (plataforma/cliente/administradora), testes de caracterização nos
  fluxos billing/onboarding, catálogo `domain_event` com dono/consumidor/versão. Sem migration nova
  salvo tabela `event_catalog` se o catálogo não couber em docs. Telas: nenhuma nova (B1.2 consome).
  Seed: já existe parcial — completar cliente demo L0. **Aceite:** docs-check confere frontmatter
  77/77 e todo evento publicado tem consumidor nomeado ou é removido.
- **Dono C:** ARQ+SD · **Onda 0** (B0.1) · **~4 sem-equipe**.

### L10 · Paridade sem desenho: fallback celular (#23), hardware parceiro (#33), portería remota (#32)
- **Brainstorm/veredito:** três extensões nomeadas no backlog sem desenho. **Vereditos:** (a) citofonía
  sem internet = chamada para celular via provedor de voz com número oculto, atrás da porta M15, custo
  por minuto medido (`integration_usage`) e teto por conjunto; (b) hardware llave en mano = programa de
  parceiro instalador verificado (M43), plataforma certifica integração, não vende nem instala;
  (c) portería remota = serviço operado por empresa de vigilância parceira (contexto empresa B2.11),
  plataforma fornece fila/vídeo/audit, parceiro emprega e responde (D10).
- **Desenho/partes:** residente sem smartphone não fica fora · guarda local não é substituído sem decisão
  da assembleia · parceiro paga/arrisca a operação · plataforma nunca é vigilância.
- **Spec:** tabelas `voice_fallback_route`, `hardware_partner_certification`, `remote_porteria_shift`
  (tenant-scoped; parceiro global). Contratos `VoiceFallbackConfig`, `RemoteShiftHandover`. Rotas
  `POST /v1/citofonia/fallback`, `GET /v1/portería/remote-queue`. Telas: condomínio (config/teto),
  empresa vigilância (fila), plataforma (certificação). Seed: 1 rota fallback, 1 parceiro, 1 turno remoto.
  Testes: teto de minutos bloqueia com aviso; turno remoto sem handover assinado não fecha;
  residente sem app recebe chamada. **Aceite:** visita atendida por fallback e por portería remota com audit completo.
- **Dono C:** INT+FDE · **Onda 1** (a) / **Onda 2** (b,c) · **~8 sem-equipe** (2+2+4).

### L11 · Ciclo de vida do funcionário (serviço G) — seleção/capacitação/dotação
- **Brainstorm/veredito:** serviço "não cobre" que sobrou do catálogo de 77. Folha é externa (D11), mas
  seleção, capacitação, dotação/EPP e exames são obrigação operável (liga M76 SG-SST e pontuação M52).
  **Veredito: extensão M52+M76**, sem virar RH completo: vaga→candidato→contratação (registro),
  trilha de capacitação com certificado, entrega de dotação assinada, exame ocupacional com vencimento.
- **Desenho/partes:** colaborador vê e contesta o próprio prontuário · empregador (copropiedad ou
  empresa) decide · consejo vê agregado · dado de saúde é só apto/não-apto + vencimento, nunca diagnóstico.
- **Spec:** tabelas `staff_vacancy`, `staff_candidate`, `training_record`, `uniform_delivery`,
  `occupational_exam` (só resultado aptidão). Contratos `TrainingRecordCreate`, `UniformDeliverySign`.
  Rotas `POST /v1/staff/training`, `GET /v1/staff/:id/dossier`. Telas: condomínio/L1, colaborador (próprio).
  Seed: 2 vagas, 4 capacitações, 1 exame vencendo. Testes: diagnóstico não é campo aceito pelo contrato;
  colaborador não vê prontuário alheio. **Aceite:** prontuário completo com vencimentos alertando via M74.
- **Dono C:** DB+FDE · **Onda 2** (B2.9) · **~5 sem-equipe**.

### L12 · Centros comerciais/uso misto (paridade #64) + M67 modelo espacial
- **Brainstorm/veredito:** SIPHO/Gaona atendem comercial; GestiaPH é residencial e M67 (tipologias)
  tem código sem desenho de partes. Comercial muda coeficiente, horário, parqueadero e assembleia.
  **Veredito: entrar O3 como perfil de copropiedad** (`coproperty_kind: residential|commercial|mixed`)
  sobre M1/M67/M8, não como produto separado; piloto continua residencial.
- **Desenho/partes:** local comercial paga por coeficiente e uso · residente de uso misto não subsidia
  horário comercial · administradora opera regras distintas por tipo · consejo comercial decide exploração.
- **Spec:** extensão de tabelas existentes + `unit_use_profile`, `common_area_schedule_rule`.
  Contratos `CopropertyKindConfig`. Rotas `PUT /v1/coproperties/:id/profile`. Telas: condomínio
  (perfil/regras), L1 (filtro por tipo). Seed: 1 centro comercial demo pequeno. Testes: liquidação
  comercial não mistura regra residencial; cross-tenant. **Aceite:** mês liquidado em conjunto misto
  com regras separadas e auditadas.
- **Dono C:** SD+ARQ · **Onda 3** (B3.4) · **~8 sem-equipe**.

### L13 · API pública + MCP read-only (paridade #56/#69) e risco de mora (#55)
- **Brainstorm/veredito:** Propiedata expõe MCP; GestiaPH tem M42/M64 sem desenho de exposição externa.
  **Veredito: API pública read-only por escopo + MCP sobre a mesma superfície**, chave por administradora,
  rate limit, audit por chamada, zero escrita na v1, zero dado nominal de residente sem escopo explícito
  do tenant. Risco de mora preditivo (#55): **só score interno explicável M58** (já absorvido na
  inadimplência), nunca vendido como predição nem compartilhado com terceiros.
- **Spec:** tabelas `api_client`, `api_key` (hash), `api_call_log`. Contratos publicados OpenAPI gerados
  dos Zod. Rotas `GET /v1/public/coproperties/:id/summary` (escopado). Telas: administradora (chaves),
  plataforma (uso/abuso). Seed: 1 cliente demo read-only. Testes: chave revogada falha; escopo não
  cruza tenant; chamada sem audit não executa. **Aceite:** agente externo lê resumo autorizado e nada além.
- **Dono C:** INT+SEG · **Onda 3** (B3.3) · **~6 sem-equipe**.

### L14 · Matriz de partes faltante em 65/77 + linhas papel×módulo de M76–M78
- **Brainstorm/veredito:** não é lacuna de produto, é lacuna de desenho que o princípio de ecossistema
  proíbe deixar só nomeada. Escrever 65 matrizes agora seria papel; **veredito: gate executável** —
  nenhum épico fecha sem a matriz de partes do módulo (template das frentes que já têm: parte ×
  interesses/direitos/deveres/vê/decide/paga/contesta → permissão/tela/teste T-PARTE) e B0.1 entrega
  as linhas papel×módulo de M76–M78 + template no padrão de módulo (B0.8).
- **Spec:** template em docs + docs-check exigindo seção `## Matriz de partes` na spec do módulo tocado;
  testes T-PARTE nomeados por módulo no PR do épico. Sem tabela nova. **Aceite:** PR de épico sem
  matriz reprova no docs-check; M76–M78 com linhas na matriz papel×módulo.
- **Dono C:** SD+DP · **Onda 0** (gate) · **~2 sem-equipe** + custo marginal por épico.

### 2.15 Recusadas (com motivo — não é lacuna, é fronteira)
| Item | Motivo |
|---|---|
| Folha/PILA/nómina própria (serviço G, paridade #19) | D11/ADR-007: regulado sem diferencial; paridade por export de novedades B2.9 |
| Bitcoin (portea) | Sem demanda evidenciada; risco regulatório/volatilidade |
| Imobiliário/Airbnb/reformas como operador (serviço H) | D12: vira imobiliária/operadora; demanda coberta por vitrine M27/parceiros |
| Executar vigilância/aseo/jardinería (8 físicos) | D10: licenças e folha 24/7; plataforma orquestra/audita |
| M40 cliente desktop | D5: PWA primeiro; desktop é shell a mais sem demanda |
| M66 sensores de celular | Privacidade: só opt-in revogável com caso de uso de piloto provado |
| Ads na home/fluxo de dinheiro do residente | Destrói confiança; L3 limita a superfície física/opt-in |
| Score de mora vendido/compartilhado | Ley 1581 + estigma; M58 é interno, explicável, contestável |
| Biometria facial como padrão de acesso (paridade #25) | Habeas data; só com consentimento, alternativa não biométrica e gate jurídico |

## 3. Números crus

```
Módulos            77 (M1–M78 sem M41; próximo livre M79) · completos 0/77
  código parcial   38/77 (49%) · código domínio órfão 10/77 (13%)
  spec pronta      16/77 (21%) · spec pronta curta 2/77 (M76/M77)
  só nomeado       11/77 (14%): M31 M49 M50 M51 M56 M57 M58 M66❄ M68 M72 M78
  ausente           0/77 como módulo · completude média ≈27% (auditoria)
  matriz de partes ● 12/77 (16%) · ✗ faltante 65/77 (84%) → gate L14
  papel×módulo     74/74 desenhado · M76–M78 sem linhas próprias (L14)
Serviços admin.    88 · completo 0 · parcial 24 (27%) · spec/domínio 38 (43%)
                   não cobre 18 (20%, todos com dono no catálogo 77 exceto L11)
                   físico orquestrado 8 (9%) · alvo 21 O1 · 64 O2 · 81 O3 (7 fora)
Paridade           79 · operável 1 · parcial 21 · spec 32 · não tem 25
                   alvo completa 44/79 O1 · 67/79 O2 · 79/79 O3
Telas/contextos    97 v1 · 43/97 hoje (44%) · ~36 backend real · faltam 54
                   7/7 contextos desenhados · alvo ~75 O1 · 97 O2
Épicos             37 (B0.1–B3.5 + B1.12) · sem épico: M38 (L6), M53 enforcement (L7)
Lacunas desenhadas L1–L14 nesta frente · soma ≈72 sem-equipe
                   O0: L9+L14 ≈6 · O1: L10a ≈2 · O2: L4+L5a+L7+L8+L10bc+L11 ≈26
                   O3: L1+L2+L3+L5b+L6+L12+L13 ≈38
Recusadas          9 itens com motivo (§2.15), incl. folha, Bitcoin, imobiliário
```

**Barra de progresso (formato Julio):**
```
Módulos   ██████░░░░░░░░░░░░░░ 27% completude média · 0/77 completos · 48 código / 18 spec / 11 só nomeado
Serviços  █████░░░░░░░░░░░░░░░ 24/88 parcial operável (27%) · 0 completos · alvo 81/88 O3
Paridade  █████░░░░░░░░░░░░░░░ 22/79 operável+parcial (28%) · 1 completa · alvo 79/79 O3
Telas v1  █████████░░░░░░░░░░░ 43/97 (44%) · 7/7 contextos · alvo 97/97 O2
Partes    ███░░░░░░░░░░░░░░░░░ 12/77 matriz de ecossistema (16%) · gate L14 fecha por épico
Fila migr. journal até 0105 · próximo 0106 #514 → #659 → #634 (regra C) · lacunas sem slot prometido
```

Nenhuma lacuna ficou só nomeada: cada item sem desenho virou L1–L14 com spec executável, dono C, onda
e estimativa, ou foi recusado com motivo em §2.15. Backlog e relatório-mestre não foram editados;
a incorporação de L4/L5a/L7 na Onda 2 e do gate L14 em B0.1/B0.8 é decisão de coordenação da Lume
ao publicar este anexo.

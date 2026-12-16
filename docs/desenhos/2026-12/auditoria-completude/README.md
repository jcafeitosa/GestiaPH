# GestiaPH — Auditoria integral de completude e plano de implementação dos 78 módulos

**Decisão de Julio (2026-12-16):** seguir a auditoria técnica compartilhada.
**Critério de pronto (ponta a ponta):** módulo só está completo quando o fluxo
inteiro funciona em todas as camadas — spec, banco (migration + RLS regra C),
segurança (permissões + testes cross-tenant/cross-role), API, contratos Zod,
telas por perfil, integrações reais, eventos publicar/consumir, notificações
(enviar/preferências/histórico), auditoria, seed demo es-CO idempotente,
testes unit/integração/segurança/E2E e documentação viva no mesmo PR.
Existir rota, tela ou API isolada **não** conta como pronto.

**Ordem por blocos de dependência** (ordem de execução, não corte de escopo):

1. **Fundações operacionais:** M2, M1, M73, M74, M34, M3, M4, M5, M6
2. **Financeiro completo:** M8, M9, M35, M45, M13, M32, M47, M48
3. **Operação e governança:** M11, M52, M39, M21, M36, M33, M44, M53, M10, M16
4. **Experiência do residente:** M7, M15, M17, M18, M25, M27, M69, M70
5. **Expansão/ecossistema:** demais módulos (M19, M20, M22–M24, M26, M28–M31,
   M37, M38, M40, M42, M43, M46, M49–M51, M54–M68, M71, M72, M75–M79)

## Barra de progresso (base 2026-12-12, a revalidar com navegação ao vivo)

```
Specs de módulos   ████████████████████ 78/78 (100%)
Completude média   █████░░░░░░░░░░░░░░░ ~27% · 0/78 completos ponta a ponta
Bloco 1 fundações  ░░░░░░░░░░░░░░░░░░░░ em execução
Fila de PRs        24 abertos (14 ready · 10 drafts) em 2026-12-16
Migrations         journal 0152 na main · 0153 pendente (#969)
```

## Coordenação

- Auditoria de navegação ao vivo (perfis residente, portería, administradora,
  consejo, plataforma) roda em paralelo e alimenta a coluna "evidência de uso"
  deste documento; divergência entre código e navegação vale a navegação.
- Um dono por arquivo/PR/migration; migration um turno por vez, slot
  confirmado no journal vivo; merge squash só verde; branch apagada após
  merge/fechamento; #124 fora por risco jurídico.
- Decisões vigentes que limitam o desenho: D6 Baileys, D20 só pagamento de
  condomínio no app, D21 SAC canal único, D22–D25 comissão/receita/M79.

## Tabela dos 78 módulos

(Preenchida a partir de `tabela-78.md` nesta pasta.)

## Bloco 1 — estado e fatias executáveis

(Preenchido a partir de [bloco1-fundacoes.md](bloco1-fundacoes.md) e [bloco1-jornada.md](bloco1-jornada.md).)

## Reconciliação com avanços posteriores à base (2026-12-13 a 16)

A evidência de código acima é do snapshot local de 2026-12-12 (journal 0108);
a main já avançou até a migration 0152. Avanços conhecidos que mudam o
Bloco 1 e precisam entrar na re-medição: varredura RLS regra C (0108),
`audit_log` do M34 (0109), primeiro consumidor de notificações M73→M74 (#734),
tela de comunicados M6 (#815, verde aguardando merge), opt-in de push M74
pronto local, decisões D22–D25 aplicadas (#808) e seed demo em lotes.
Portanto as fatias abaixo são a ordem de execução, revalidando cada uma
contra a main viva antes de abrir PR — fatia já entregue vira verificação.

## Bloco 1 — fatias executáveis em ordem

1. **M2** corrigir drift `supervisor_seguridad` (CHECKs + contrato + teste de
   paridade banco×contrato) — bug que quebra convite em produção.
2. **M73** ligar relay de eventos no processo (registry + loop + flag),
   decidindo explicitamente o destino do backlog `published_at NULL`.
3. **M74** primeiro consumidor ponta a ponta: comunicado publicado → push
   idempotente + service worker + ativar notificações (parcialmente entregue
   por #734/#815/opt-in; fechar o que faltar).
4. **M1** CRUD mínimo de vínculo pessoa↔unidade (tabela já existe).
5. **M34** `audit_log` append-only ligado a ato real + leitura/export
   (tabela entrou em 0109; falta fechar writer/leitura se ainda aberto).
6. **M6** tela + seed de comunicados (#815 em voo; mergear e verificar).
7. **M5** `requester_user_id` + "minhas PQRS" + resposta/prazo.
8. **M4** registrar recebimento → notificar → entregar com confirmação.
9. **M3** pré-autorização/QR → check-in → permanência → check-out.
   M3/M4/M5 já emitindo evento de outbox no padrão do M6.

## Critério de saída do Bloco 1

Jornada básica demonstrável com seed realista: residente cadastrado e
vinculado à unidade (M1/M2), visita registrada na portería (M3), encomenda
recebida e entregue (M4), PQRS aberta e respondida com radicado (M5),
comunicado entregue com notificação e histórico (M6/M73/M74) e tudo
auditável (M34) — com testes cross-tenant/cross-role verdes.
# GestiaPH — Auditoria de completude: tabela dos 78 módulos (M1–M79, sem M41)

**Fontes (só leitura):** `~/workspace/gestiaph-modulos/*.md` (grupos M1–M14, M15–M30, M31–M45, M46–M58, M59–M75+transversal e índice-rascunho), `~/workspace/gestiaph-modulos-relatorio.md` e `~/workspace/gestiaph-sistema-completo-plano-execucao.md`.
**Base temporal das fontes:** auditoria 2026-12-12 (snapshot main até migration 0100 + merges conhecidos até 0105); plano de execução com journal até 0108. % = completude honesta contra o escopo da spec, como nas fontes — não re-medido aqui.
**Blocos de dependência:** conforme o pedido — 1 fundações, 2 financeiro, 3 operação/governança, 4 residente, 5 expansão (resto). M41 é lacuna deliberada nas fontes (não reusar).
**M76–M79:** sem % nas fontes — M76/M77/M78 catalogados no blueprint e fora do denominador até a Onda 2; M79 aguardando decisão (novo vs expandir M1+M18). Marcados `—`, não 0%, para não inventar medição.

## Resumo por bloco

| Bloco | Módulos | Com % | % média (só com %) |
|---|---:|---:|---:|
| 1 — Fundações | 9 | 9 | 40.6% |
| 2 — Financeiro | 8 | 8 | 18.5% |
| 3 — Operação/governança | 10 | 10 | 35.7% |
| 4 — Residente | 8 | 8 | 36.2% |
| 5 — Expansão (resto) | 43 | 39 | 21.0% |
| **Total** | **78** | **74** | **26.7%** |

- **% média dos 74 módulos com % nas fontes (M1–M75 sem M41): 26.7%** (fontes arredondam para ≈27%; plano cita 26,7%).
- Se M76–M79 forem contados como 0% (hipótese, não medição das fontes): 25.4% sobre 78.
- **Completos: 0** nas fontes.

## Tabela dos 78 módulos

| ID | Módulo | % atual | Bloco de dependência | Lacuna principal |
|---|---|---:|---|---|
| M1 | Directorio y onboarding | 70 | 1 — Fundações | Sem vínculo persona-unidad por API, export, leitura do próprio copropietario e regra de soma de coeficientes por jurisdição |
| M2 | Acceso y roles | 75 | 1 — Fundações | Sem remover membership, grant L0 por endpoint, flags por plano/tenant e country pack |
| M3 | Portería y acceso | 20 | 1 — Fundações | Só lista visitor_log; sem criar visita, QR, check-in/out, lista negra e aviso ao residente |
| M4 | Paquetería | 15 | 1 — Fundações | Só lista parcel pendente; sem registrar, notificar, entregar e devolver |
| M5 | PQRS | 45 | 1 — Fundações | Sem solicitante, prazo/SLA, histórico, eventos e resposta ao residente |
| M6 | Comunicaciones | 35 | 1 — Fundações | Sem entrega por canal, recibo de leitura e UI; push desconectado (depende de M74) |
| M7 | Reservas | 65 | 4 — Residente | Sem CRUD de áreas, blackouts, cobro e check-in |
| M8 | Cartera | 18 | 2 — Financeiro | Domínio puro testado; zero tabela, rota, tela e seed |
| M9 | Pagos en línea | 40 | 2 — Financeiro | Sem criar intent por API, settlement, credencial Wompi por copropiedad e UI |
| M10 | Asambleas | 15 | 3 — Operação/governança | Domínio de quórum/voto + LiveKit; sem tabela, rota e tela de assembleia |
| M11 | Mantenimiento | 45 | 3 — Operação/governança | Sem preventivos completos, evidência e SLA (work-order/PQRS→task só na 0105) |
| M12 | IoT / MQTT | 35 | 5 — Expansão (resto) | Sem publicar MQTT, adaptadores OEM e heartbeat→M21 |
| M13 | Fiscal/contabilidad/DIAN | 25 | 2 — Financeiro | Domínio + providers DIAN manuais; sem tabela, rota, tela /contador e PT DIAN |
| M14 | Dashboards ejecutivos | 40 | 5 — Expansão (resto) | Shells agregando APIs; sem registro de widgets, grants, layout, SLA e eventos |
| M15 | Citofonía y VoIP | 45 | 4 — Residente | Sem call_session/histórico, ringing/push de entrada (FCM/APNs), discador por unidade e PSTN/SIP |
| M16 | Documentos y contratos | 75 | 3 — Operação/governança | Firma 501 fail-closed (envelope M36 inexistente); contrato como entidade (vigência/renovação) não existe; Drive stub |
| M17 | Encuestas | 55 | 4 — Residente | Backend pronto, sem nenhuma tela web e sem aviso/recordatorio (M6/M74) |
| M18 | Mudanzas y censos | 0 | 4 — Residente | Zero código na main; só draft #243 aguardando slot |
| M19 | IA y canales | 5 | 5 — Expansão (resto) | Só stub OpenBot MCP; sem LlmProvider/orçamento na main (draft #244) |
| M20 | Medios indoor | 0 | 5 — Expansão (resto) | Só spec; nenhum código |
| M21 | Seguridad del conjunto | 35 | 3 — Operação/governança | Sem pânico, rondas/checkpoints, planos de emergência, escalamento, minuta e tela própria |
| M22 | Gestión jurídica | 0 | 5 — Expansão (resto) | Só spec; nenhum código (sem papel abogado) |
| M23 | Patrimonio y activos | 0 | 5 — Expansão (resto) | Zero na main; draft #466 completo sobre #224 aguardando recorte/slot |
| M24 | Proveedores | 20 | 5 — Expansão (resto) | Domínio puro sem I/O/rotas; sem cadastro vendors, órdenes de compra, facturas/CxP e avaliação |
| M25 | Convivencia y sanciones | 0 | 4 — Residente | Zero na main; draft #232 (due-process) aguardando slot |
| M26 | Seguros y riesgos | 0 | 5 — Expansão (resto) | Zero na main; draft #467 completo sobre #224 aguardando recorte/slot |
| M27 | Vitrine de profissionais | 25 | 4 — Residente | Contrato Zod + cliente web sem backend: sem tabelas, rotas F5 e moderação |
| M28 | Administadoras licenciadas | 0 | 5 — Expansão (resto) | Só spec; nenhum código (catálogo cross-tenant sem desenho de RLS pública) |
| M29 | Publicidad (Ads) | 0 | 5 — Expansão (resto) | Só spec; nenhum código |
| M30 | Catálogo de parceiros | 0 | 5 — Expansão (resto) | Só spec; nenhum código |
| M31 | Cambio de administradora | 8 | 5 — Expansão (resto) | Spec-only bloqueada D-1…D-15; só status TRANSFERRING no vínculo M1 |
| M32 | Rendición y licitaciones | 15 | 2 — Financeiro | Sem tabela; GET rendicion-status → 501 (licitação vive no M43); depende de M36/M13/M8 |
| M33 | SAC multinivel | 20 | 3 — Operação/governança | Só lista L2 persistida; sem canais WA/email/chat e demais níveis |
| M34 | Compliance y auditoría | 25 | 1 — Fundações | Domínio hash-chain sem audit_log persistido; só access_audit_log parcial |
| M35 | Finanzas y conciliación | 22 | 2 — Financeiro | Motor puro + GET month-close → 501; nenhuma tabela, sem ligação banco/Wompi/M13 |
| M36 | Aprobaciones y firma | 45 | 3 — Operação/governança | Voto real, mas sem rota de criar aprovação (#536); firma/envelope/OTP só spec |
| M37 | Observabilidad dashboards | 30 | 5 — Expansão (resto) | RED/health/redação; sem dashboard_event e OTel (ADR pendente) |
| M38 | Google Workspace | 5 | 5 — Expansão (resto) | Spec + stub de erro 'não conectado'; integração Google zero |
| M39 | Control de asistencia | 12 | 3 — Operação/governança | Contrato+regras fora da main; nenhuma tabela na main (#514, slot 0106 à época) |
| M40 | Cliente de escritorio | 3 | 5 — Expansão (resto) | Spec-only; sem cliente Tauri/Electron (adiar, P3) |
| M42 | Agent OS (GAOS) | 28 | 5 — Expansão (resto) | MCP/OpenBot + UI mock; sem AiRun/fila e LLM (3/5 tools 501) |
| M43 | Portal proveedor | 70 | 5 — Expansão (resto) | Mais maduro do grupo; fechar: convite por email a confirmar e seed demo |
| M44 | Calendario obligaciones | 40 | 3 — Operação/governança | Lista+range reais; CRUD só spec e lembretes M6/M38 não ligados |
| M45 | Tesorería consejo/fondos | 18 | 2 — Financeiro | Domínio puro rico, nada ligado: sem tabela e sem ligação M35/M36/M10 |
| M46 | Secretaría de asamblea | 15 | 5 — Expansão (resto) | Sem tabela/rota própria; shell depende de M10+M16+M38+M36 não ligados |
| M47 | ERP Siigo/Helisa | 5 | 2 — Financeiro | Spec bloqueada; sem amostra oficial Siigo/Helisa para sync |
| M48 | OCR facturas proveedor | 5 | 2 — Financeiro | Spec bloqueada; provedor OCR não escolhido |
| M49 | Concesiones y autoservicio | 3 | 5 — Expansão (resto) | Spec provisória (D-R1/D-J); nenhum código |
| M50 | Infraestructura, energía y telecom | 3 | 5 — Expansão (resto) | Spec provisória (D-R1/D-J); nenhum código |
| M51 | Locación de espacios ociosos | 8 | 5 — Expansão (resto) | Spec provisória; só fundação M7 reservas, sem código próprio |
| M52 | Equipo operativo y administrativo | 30 | 3 — Operação/governança | Sem criar equipes/cargos por rota; EquipoPage só convites; M39 pendente |
| M53 | Anti-fraude | 40 | 3 — Operação/governança | Núcleo real (4 tabelas/5 rotas) sem tela e sem seed; policy TO public (0098) |
| M54 | Cobranza Ley 2300 | 15 | 5 — Expansão (resto) | Regra contact-window pura; sem log de contato, plantillas, rota e canais ligados |
| M55 | Pagos y conciliación Bre-B | 10 | 5 — Expansão (resto) | Bre-B zero; só fundação M9/Wompi (desembolso) |
| M56 | Parqueadero tarifado | 5 | 5 — Expansão (resto) | Proposta; só unit_type=parqueadero, acesso M3 não ligado |
| M57 | Actas asistidas por IA | 8 | 5 — Expansão (resto) | Proposta; IA não ligada (só domínio M10 + LiveKit) |
| M58 | Score de morosidad | 3 | 5 — Expansão (resto) | Proposta pós-piloto; nenhum código |
| M59 | Clientes L0 (contas) | 65 | 5 — Expansão (resto) | Código L0 real sem spec e fora do catálogo; sem seed |
| M60 | Billing SaaS L0 | 55 | 5 — Expansão (resto) | Sem spec e sem UI; preços placeholder; sem cobrança/DIAN |
| M61 | CRM vendas L0 | 70 | 5 — Expansão (resto) | Sem spec e sem tela comercial (decisão P6 pendente); sem seed |
| M62 | Onboarding cliente L0 | 65 | 5 — Expansão (resto) | Sem spec/UI; alias M62 duplicado no wizard da M67 |
| M63 | Operações L0 | 60 | 5 — Expansão (resto) | Sem spec/UI própria; flags possivelmente não consumidas |
| M64 | Barramento agentes | 15 | 5 — Expansão (resto) | Spec bloqueada D-1…D-8; sem tabelas/registro e identidade de agente; UI mock |
| M65 | LiveKit tempo real | 60 | 5 — Expansão (resto) | Spec defasada; só 1 página intercom, sem seed; fix local #142 pendente à época |
| M66 | Sensores celular | 5 | 5 — Expansão (resto) | Proposta; zero código e app nativo inexistente |
| M67 | Tipologias/modelo espacial | 35 | 5 — Expansão (resto) | Código mergeado sem pronto/spec vigente; sem wizard; #659 unit_type→FK pendente à época |
| M68 | Sensores fixos | 5 | 5 — Expansão (resto) | Proposta; zero código (MQTT só planejado) |
| M69 | Intranet residente | 40 | 4 — Residente | Sem seed; M27 não consumido; fronteira M6×M69 pendente |
| M70 | Wi-Fi áreas comuns | 60 | 4 — Residente | Sem admin Wi-Fi e sem seed; hardware MikroTik/UniFi real não evidenciado |
| M71 | Vídeo edge Frigate/MediaMTX | 35 | 5 — Expansão (resto) | Frigate/MediaMTX/MQTT só compose local; sem clipes, LPR e UI |
| M72 | Trabalhadores por unidade | 5 | 5 — Expansão (resto) | Sem spec; zero na main (draft #247); depende de M3 |
| M73 | Eventos de domínio | 55 | 1 — Fundações | Forte (event_store/relay) sem spec (ADR-034 citado não existe); DLQ não evidenciada |
| M74 | Notificaciones | 25 | 1 — Fundações | Gargalo: fragmentado, sem spec; WhatsApp e FCM/APNs zerados — bloqueia M6/M65/M71/M75 |
| M75 | Analytics visão 360 | 30 | 5 — Expansão (resto) | Núcleo mergeado (0103) sem produto: sem UI, projectors, predição e benchmark |
| M76 | SG-SST | — | 5 — Expansão (resto) | Sem % nas fontes (fora do denominador até a Onda 2); perigos, plano anual, exames/EPP e SST de contratistas por construir (B2.5) |
| M77 | Cumplimiento | — | 5 — Expansão (resto) | Sem % nas fontes (fora do denominador até a Onda 2); alcaldía, SARLAFT, RNBD e direitos Ley 1581 por construir (B2.6) |
| M78 | Ambiental | — | 5 — Expansão (resto) | Sem % nas fontes (fora do denominador até a Onda 2); resíduos/reciclagem por construir (B3.4) |
| M79 | Ocupação e vínculos | — | 5 — Expansão (resto) | Sem % nas fontes; decisão pendente M79 novo vs expandir M1+M18 (§6.4); ocupação, chaves e cadastro de temporários por construir (B2.13) |

## Notas de reconciliação
- Nomes e % de M1–M75: índice-rascunho + tabelas-resumo dos cinco grupos (conferem entre si; relatório-mestre cita médias por faixa 39/17/24/12/42%, índice recalcula M59–M75 em 40% e M15–M30 em 16%).
- Nomes/lacunas de M76–M79: plano de execução (B2.5 SG-SST M76, B2.6 Cumplimiento M77, B3.4 Ambiental M78, B2.13/§6.4 Ocupação M79).
- Lacuna principal = síntese de uma linha da tabela-resumo do grupo (ou da seção do módulo, M15–M30); detalhe completo nos arquivos de grupo.

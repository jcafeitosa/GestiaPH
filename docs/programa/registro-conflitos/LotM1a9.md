# Registro de conflitos — Lote M1–M9

Regra aplicada: `docs/programa/decisoes-do-dono-2026-12-09.md` (D-O1 a D-O4). Arquivos do lote: `docs/specs/modulos/M1-directorio.md` … `M9-pagos-en-linea.md`.

| ID | Arquivo:linha | Fontes em conflito | Regra D-O3 aplicada | Resolução | Status (resolvido / pendente-CEO / pendente-asesor / defeito-código) |
|---|---|---|---|---|---|
| M1-01 | M1:5, 202, 216, 230; M2:10, 124, 204, 236; M3:7, 89, 277, 305, 319; M4:37, 231, 261; M5:148, 150, 231, 264; M6:10, 220, 253; M7:6, 217, 256; M8:5, 115, 186, 218; M9:36, 201, 298, 337 | Brasil como expansão/escopo (README jurisdição) vs D-O1 | D-O3(1) decisão do dono | Brasil "fora do sistema (D-O1)"; D-n `aceita` citando D-O1; "exceto Brasil" mantido só como exclusão | resolvido |
| M1-02 | M1 D-1 / M2 D-1 / M1 e M2 (G-TENANT) | `critico-consolidado.md` l.25 `en progreso` (tabela 12-09) vs l.80,109,127,327 `abierto`; `cluster-plataforma.md` propõe `en progreso` pendente CEO | D-O3(3) sem dossiê aceito → mais restritivo | G-TENANT = `abierto` até CEO confirmar promoção | resolvido (promoção pendente-CEO) |
| M2-01 | M2 D-2 (MFA/2FA), D-3 (verificação e-mail), D-4 (papéis de plataforma), D-5 (mapeamento P-*), D-7 (SSO) | Sem conflito de fonte localizado no lote; decisões de dono | — | Mantidas pendentes com dono | pendente-CEO |
| M1-03 | M1 D-2 | Gate coeficiente (asesor) | D-O3(6) jurídico | Mais restritivo + Q-n | pendente-asesor |
| M1-04 | M1 D-4 | Versionamento de coeficientes (CFO vs catálogo) | D-O3(4) | Sem fonte que decida | pendente-CEO |
| M1-05 | M1 D-5 | Homônimo: M1 "Directorio" vs M28 "Administradoras licenciadas"; catálogo `:27`, `:65` | D-O3(5) ID não colide (nomes distintos) | Nome é decisão de produto | pendente-CEO |
| M1-06 | M1 D-6 | Export de dados (CEO) | — | Sem fonte | pendente-CEO |
| M3-01 | M3 cabeçalho, tabela de gates, `critico-consolidado` G-DPA-BIO | `abierto` (l.71, 92, 123, 339) vs `en progreso` (l.133); dossiê `cluster-juridico-privacidade` `abierto` | D-O3(3) dossiê | G-DPA-BIO = `abierto` | resolvido |
| M3-02 | M3:190, 245, 264 (D-2) | Latência 3 s (debate-sd l.40) vs 5 s (produto M12 l.133/137) | D-O3(4) produto > debate | 5 s como referência de produto; medição só com ata lab H1 | resolvido |
| M3-03 | M3:266 (D-4) | IDs M25/M26: integração (M25 edge, M26 MQTT, ADR-004) vs catálogo (M25 Convivência, M26 Seguros) | D-O3(5) catálogo é fonte de IDs | Catálogo prevalece; plano de integração recebe ID livre (INT-M25/INT-M26 renomeados em `integracion-hardware-acceso.md`, fora do lote) | resolvido (renomeação a executar pelo dono da integração) |
| M3-04 | M3:197, 270 (D-8) | SLA 4 h (debate-ccs l.330) vs 30 min (runbook P1) | D-O3(4) runbook é operacional, sem decisão | Mais restritivo (30 min) como referência até decisão de operação | pendente-CEO |
| M3-05 | M3:271 (D-9) | G-DPA-BIO estado divergente | D-O3(3) | Ver M3-01 | resolvido |
| M3-06 | M3:272 (D-10) | ADR-004 data 2026-12-09 vs revisão 2026-12-08 | D-O3(2): cabeçalho mais recente | ADR-004 `accepted` (CEO), data 2026-12-09 vale; revisão antiga superada | resolvido |
| M3-07 | M3:181 / `infra/mqtt/mosquitto.conf` (D-3) | Tópico `access/...` (integração) vs `porteria/{gate_id}/cmd` e `evt` (debate-cto R4) | D-O3(4) integração é documento de produto/engenharia; debate é rascunho | Tópico `gestiaph/{coproperty_id}/access/...` | resolvido; ACL ausente no broker → defeito-código (D-O4, gate G-TENANT/MQTT, dono CTO) |
| M3-08 | M3:263 (D-1) | Registro de visitante ≤3 min (COO) vs <2 min (produto) | D-O3(4) produto > debate | <2 min produto | resolvido |
| M3-09 | M3:266 (D-6) | Biometria off (produto) vs "modo registro manual MVP" (debate-legal R2) | D-O3(4) | Off por padrão; MVP não é decisão | resolvido |
| M3-10 | M3 D-7, D-12, RN-9 | Retenção de visitante | D-O3(6) | Mais restritivo + Q | pendente-asesor |
| M3-11 | M3 D-13, D-14, D-16, D-17 | Lista negra, idempotência (client_event_id vs Idempotency-Key), placas, OEM | D-O3(4)/(1) | Sem fonte decisiva | pendente-CEO |
| M4-01 | M4:12, 25 e tabela de gates | G-TENANT `en progreso` (tabela 12-09) vs `abierto` (12-08) | D-O3(3) | `abierto` (ver M1-02) | resolvido |
| M4-02 | M4:15, 75, 104, 223 (D-8) | G-DPA-BIO `abierto` (l.71) vs `en progreso` (l.133) | D-O3(3) | `abierto`; foto bloqueada | resolvido |
| M4-03 | M4 G-OPS / G-OPS-04 | G-OPS `en progreso` (critico l.33,88,114,136,335; dossiê cluster-operacao-soporte) vs `abierto` (`ceo-orquestracao.md:273`); G-OPS-04 não listado na tabela | D-O3(3) dossiê | G-OPS `en progreso`; G-OPS-04 é sub-item de G-OPS (product `departamento-administrativo-operaciones.md:58-61`) | resolvido (ID de sub-item a registrar no dossiê) |
| M4-04 | M4 D-1 | Superfície App Campo nativa vs PWA Campo (catálogo `:30,35,36`) | D-O3(5) catálogo fonte de IDs; superfície é decisão | Mantido | pendente-CEO |
| M4-05 | M4 D-2 | `modulo-paqueteria-correspondencia.md` vs `modulo-paqueteria.md` (ambos accepted) | D-O3(2)/(4) | Sem regra decisiva | pendente-CEO |
| M4-06 | M4 D-9 | Numeração WhatsApp = M24 vs catálogo M24 = Proveedores | D-O3(5) catálogo | WhatsApp não tem ID de módulo; referência a INT-WhatsApp | resolvido |
| M4-07 | M4 D-10 | G-MOBILE-STORE owner CPO+CTO vs roster sem CPO | D-O3(1) | Dono = CEO (dossiê cluster-hardware C15) | pendente-CEO |
| M4-08 | M4 D-3, D-7, RN-5 | Prazo de devolução e retenção | D-O3(6) | Mais restritivo + Q | pendente-asesor |
| M5-01 | M5:33, 34, 40 | G-LEGAL-PQRS `en progreso` (critico l.30,131) vs `abierto` (l.85,112,332); dossiê `cluster-juridico-privacidade` `abierto` | D-O3(3) dossiê | `abierto` | resolvido |
| M5-02 | M5:40 (D-6) | E1 "GO condicionado" com G-LEGAL-PQRS (critico l.149) vs E1 sem G-LEGAL-PQRS (l.305); E2 NO-GO (l.306) | D-O3(6) + D-O3(3) | Sem PQRS de produção até G-LEGAL-PQRS; prazos sob asesor | resolvido (matriz: pendente-asesor) |
| M5-03 | M5:74 (D-1), D-3 | PQRS-DEN M25 (código `routing.ts:22-30`) vs M25 + copia M5 (`submodulo-enrutamiento`) | D-O3(4) produto > código | Copia em M5 + radicado M25 | resolvido; código = defeito (D-O4, dono CTO) |
| M5-04 | M5:75 (D-2) | Manutenção → M11 (`routing.ts:33`, `handlers.ts:97-100`) vs roteamento de produto | D-O3(4) | Roteamento de produto; OT com `source_pqrs_id` | resolvido; código = defeito (D-O4, dono CTO) |
| M5-05 | M5:76 (D-4) | Residente vê todas PQRS (`dev-fixtures.ts:366-368`) vs minimização (Ley 1581, debate-legal) | D-O3(6) | Mais restritivo: só próprias | pendente-asesor (base legal) |
| M5-06 | M5 RN-7, D-5 | Matriz de prazos (15/30/10/5/20 días) sem fonte legal | D-O3(6) | `[PENDENTE-ASESOR]` | pendente-asesor |
| M5-07 | M5 D-12 | Resposta de IA sem aprovação humana | — | Sem fonte | pendente-CEO |
| M6-01 | M6:19 | ADR-020 frontmatter `status: proposed` (decision_date 2026-12-08), corpo l.44 "este ADR accepted"; `cluster-plataforma` `propuesto` | D-O3(2): cabeçalho prevalece; texto corrigido | G-COMMS-PLATFORM = `propuesto` (proposed) | resolvido; texto l.44 = defeito de redação (dono CTO+Legal) |
| M6-02 | M6:21 | `critico-consolidado` l.77 vs ADR-020 l.(§7) "Aplicado no desenho (ADR-019)" | D-O3(6): gate `abierto` e restrição mais forte | `abierto`; horário Ley 2300 além de cobrança [PENDENTE-ASESOR] Q-2 | pendente-asesor |
| M6-03 | M6 D-6 | Runtime Bun (ADR-020 d.15) vs Node ≥20 (Baileys 7.1.1) | D-O3(2): ADR-020 proposed | Sem decisão aceita; G-NATS-BUN aberto | pendente-CEO |
| M6-04 | M6 D-7 | WhatsApp: ADR-010 (accepted, Baileys) vs debate-integracoes R4 (BSP/Cloud) | D-O3(2) ADR accepted | ADR-010 | resolvido (revisão de canal pendente-CEO se houver mudança) |
| M6-05 | M6:216 (D-9) | IDs M6 repetido (catalogo :32,38,40); M24 e M21 com nomes divergentes | D-O3(5) catálogo | Catálogo `M6` = Comunicações (P0); duplicatas são linhas de catálogo a corrigir (dono Main) | resolvido (catálogo a corrigir) |
| M6-06 | M6 D-2, D-3, D-4, D-5 | Ley 2300 extensão, emergency_override vs crisis, SMS fallback, retenção 12 meses vs logs | D-O3(6) / (4) | Mais restritivo; legal em asesor | pendente-asesor (D-2, D-5); pendente-CEO (D-3, D-4) |
| M6-07 | M6 G-TENANT | `en progreso` (l.25) vs `abierto` (l.327) | D-O3(3) | `abierto` | resolvido |
| M7-01 | M7 D-1, RN-13 | Depósito/multa de reserva: `modulo-pagos-residente.md:15` "opcional fase 2" vs `modulo-reservas.md:24` "fuera MVP, solo flag manual" | Ambos product (D-O3(4) não decide); cobrança não decidida | Não cobrar até decisão | pendente-CEO (+CFO) |
| M7-02 | M7:107 | Erro `{ error: <code>, message }` (`errors.ts:32–40`) vs `{ error: { code, message_es_co } }` (padrão de specs) | D-O4: código é defeito; spec fixa comportamento | Spec fixa envelope `{ error: { code, message_es_co } }` | resolvido; código = defeito (D-O4, dono CTO) |
| M7-03 | `catalogo-modulos.md:33,39,41` | M7 duplicatas (M7 ID repetido) | D-O3(5) catálogo | M7 = Reservas; linhas duplicadas a corrigir no catálogo | resolvido |
| M7-04 | M7 D-2, D-3, D-4, D-5, D-8 | Limite de reservas, aprovação manual, 4 h BBQ, "Completo" vs fixture; app/marketplace/calendários | D-O3(4) | Sem fonte decisiva; regras de produto | pendente-CEO |
| M7-05 | M7 G-TENANT | `en progreso` vs `abierto` | D-O3(3) | `abierto` | resolvido |
| M8-01 | M8:54, D-1 | Ordem de pagos: antigüedad (M8) vs mora→vigente→extraordinaria (`modulo-pagos-residente.md:82`) | D-O3(4) produto > spec, mas cobrança não decidida pelo produto | Não fixar; pendente | pendente-CEO (+CFO/contador) |
| M8-02 | M8 D-2 | Faixas de mora: 31 dias (M8) vs 1–30 / 31–60 / 61–90 (dashboard) | D-O3(6) | Mais restritivo até decisão | pendente-CEO (+asesor) |
| M8-03 | M8 RN-6, RN-8, Q-3 a Q-6 | Retenção, prejurídico, honorários | D-O3(6) | `[PENDENTE-ASESOR]` | pendente-asesor |
| M8-04 | M8:128 | `PaymentProvider` (multi-país núcleo) vs `PaymentGateway` (M9) | D-O3(4): arquitetura multi-país é documento de arquitetura; nome de M9 em D-5 | Nome fica com M9 até decisão | pendente-CEO (D-5 de M9) |
| M8 G-TENANT, G-PAY | critico-consolidado.md | G-TENANT `en progreso` (crítico l.25,80,109,127); G-PAY `en progreso` (l.32,135) vs `abierto` (l.87,334) | D-O3(3) dossiês | G-TENANT `abierto`; G-PAY `en progreso` (dossiê `cluster-financeiro-fiscal-pagos` l.12) | resolvido |
| M9-01 | M9 D-6 | Apple/Google Pay P1 (produto `modulo-pagos-residente.md:124`) vs condicionado a certificação PSP (debate-cto:159, debate-critic:179) | D-O3(4) produto > debate; dossiê `cluster-hardware-movel` l.141 e l.186: wallets atrás de flag até G-PAY | Wallets atrás de feature flag até G-PAY; prioridade P1 mantida como produto | resolvido (confirmar ordem: pendente-CEO) |
| M9-02 | M9 D-2 / RN-8 | Titular Wompi NIT copropiedad (judge-avaliacao D1:38-62) vs conta administradora (`modulo-cambio-administradora.md:306`) | D-O3(1) decisão D1 do Judge; dono do dono = CEO | NIT copropiedade (D1) | pendente-CEO (confirmar) |
| M9-03 | M9 D-3, D-4, D-7, D-9, D-11 | Persistência webhook, casing status, checkout-signature, nome do evento, pago parcial | D-O3(2): ADR-002 accepted | ADR-002 vale (persistência, WOMPI_ENV sem default, `payment.settled`); código `wompi-routes.ts:107-115` e `wompi/config.ts:28-30` = defeito-código (D-O4, dono CTO) | resolvido; código = defeito |
| M9-04 | M9 D-5 | `processed_event` vs `payment_webhook_events` | D-O3(4) | Tabela de idempotência: `payment_webhook_events` (ADR-002 e M9-1) | resolvido |
| M9-05 | M9 D-8 | G-PAY três critérios GO (l.32, 87, 135) | D-O3(3) dossiê | Critério canônico = dossiê financeiro (contrato Wompi + KYC NIT + webhook persistente) | pendente-CEO (+CFO) (confirmar canônico) |
| M9-06 | M9 D-10 | Nequi/Bancolombia P2 na fonte | D-O3(4) | Produto P2 | pendente-CEO |
| M9-07 | M9 D-12, D-13, D-14 | Pagos salientes, reembolsos, Bre-B | D-O3(6) / (1) | Fora do sistema até decisão | pendente-CEO (+asesor) |
| M9-08 | M9 RN-10, Q-4, Q-5 | Retenção, chargeback | D-O3(6) | `[PENDENTE-ASESOR]` | pendente-asesor |
| M9-09 | M9 RN-12 / `apps/api/src/wompi/webhook.ts:44-59` | Ausência de validação de timestamp | D-O4 | Spec exige tolerância (valor pendente Q-8) | defeito-código (dono CTO) |
| M2-02 | M2 RBAC / `apps/api/src/auth/roles.ts` | Papéis de plataforma (product `dashboard-plataforma-saas.md:40-46` vs código) | D-O4 | Spec fixa papéis de produto | defeito-código (dono CTO) |

## Conflitos que D-O3 não cobre
- Mapeamento D-O3(5) aplicado a integrações (INT-M25/INT-M26) e a sub-itens de gate (G-OPS-04): regra só fala de IDs de módulo; tratado como renomeação de integração.
- Qual o canônico de G-PAY (três critérios) e de G-TENANT: D-O3(3) fornece default (`abierto`/dossiê), mas a promoção de estado exige CEO.
- Envelope de erro (M7-02): D-O3 não cobre padrão de API; spec fixou o envelope de specs e marcou o código como defeito.

## Pendências de edição nas specs
- Linhas de estado de gate (G-TENANT, G-DPA-BIO, G-OPS, G-LEGAL-PQRS, G-PAY) e de D-n `pendente` → resolvido: resolvidas no registro; o texto de status nas tabelas das specs ainda mostra os dois estados em parte das linhas.
- Brasil: removido como escopo/fase/país futuro em todas as specs do lote (grep sem resíduo de expansão).

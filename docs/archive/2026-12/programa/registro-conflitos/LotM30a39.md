# Registro de conflitos — Lote M30–M39

Regra de precedência: D-O3 (`decisoes-do-dono-2026-12-09.md`). Regras citadas: 1 decisão do dono; 2 ADR accepted; 3 dossiê datado > critico (sem dossiê = `abierto`); 4 `docs/product/` > debate; 5 catálogo fonte de IDs; 6 jurídico = mais restritivo + `[PENDENTE-ASESOR]`; 7 contagem recalculada.

| ID | Arquivo:linha | Fontes em conflito | Regra D-O3 aplicada | Resolução | Status |
| --- | --- | --- | --- | --- | --- |
| M30-01 | M30:35 | G-LEGAL-MKT `en progreso` (cluster l.27) × `abierto` (cluster l.82) | 3 | `abierto` | resolvido |
| M30-02 | M30:38 | G-TENANT `en progreso` (critico l.25) × `abierto` (critico l.80) | 3 | `abierto` | resolvido |
| M30-03 | M30:39 | ID M30: catálogo l.67 (M30 = parceiros) × catálogo l.283 (dashboard) × ceo-orquestracao l.211 | 5 | Catálogo l.67 é a fonte. Linha l.283 do catálogo está fora do lote | pendente-CEO (corrigir catálogo l.283) |
| M30-04 | M30:206 (D-10) | Estados G-TENANT e G-LEGAL-MKT | 3 | `abierto` | resolvido |
| M30-05 | M30 adoção 40% vs 60% (debate-cco l.147/l.193 × modulo-catalogo-parceiros-app:40) | produto 60% vence debate | 4 | Mantido como piloto de debate, sem decisão. Não editado (linha não lida no lote) | pendente-CEO |
| M30-06 | M30:5, :79, :139 | "fase atual" e Brasil | D-O1 | Removido "fase atual"; Brasil = "fora do sistema (D-O1)" | resolvido |
| M31-01 | M31:4 | "fase atual" e "exceto Brasil" | D-O1 | Brasil fora do sistema (D-O1) | resolvido |
| M31-02 | M31:21, :164 (D-6) | G-MIGRATION-ADMIN `en progreso` (critico l.69) × `abierto` (critico l.122) | 3 | `abierto`. Correção do critico é ação do lote de critico | resolvido |
| M31-03 | M31 ID D-1 (l.159, l.220, l.284) × catálogo l.68 | catálogo é fonte de IDs | 5 | Catálogo l.68 vence. Correção das linhas do M31 fora deste lote | pendente-CEO |
| M31-04 | M31 `management_company_id` nulabilidade | produto (NULL só P-AUTO) × schema NOT NULL × debate | 1/4 + D-O4 | Spec fixa produto. Schema é defeito de código, não editado | defeito-código (dono CEO+CTO) |
| M31-05 | M31 D-3 janela de leitura | 7 dias (produto l.199, ccs R3) × 30 dias (produto l.128, ccs R5, G-LEGAL-OPS) × hypercare 14 dias (produto l.211) | 6 | Mais restritivo = 7 dias. `[PENDENTE-ASESOR]` Q-2 | pendente-asesor |
| M31-06 | M31 D-5 titular Wompi / NIT copropiedad | D1 (NIT copropiedad) × produto l.306 | 1 (decisão de CEO) | Não escolhido | pendente-CEO |
| M31-07 | M31 D-7 webhook Wompi | ADR-002 exige persistir; `apps/api/src/wompi/webhook.ts:29,44` responde 200 sem persistir | D-O4 | Spec fixa ADR-002. Código não editado | defeito-código |
| M32-01 | M32:34 (D-1) | G-ACCOUNTABILITY `doc cumplido` (critico l.72, acta 2026-12-08) × `en progreso` (critico l.124) | 3 (dossiê datado vence) | Documento cumprido como estado documental; GA segue bloqueado por D-2/Q-5. Não é produto implementado | resolvido (estado documental) |
| M32-02 | M32:5 | "fase atual" | D-O1 / limpeza | Removido | resolvido |
| M32-03 | M32:20, :295 (CEO) e D-9 (l.320, l.362) | "fase P2+" em aceita | sem D-n de fase | Linha 20 e l.295 reescritas para "fora deste módulo (D-9)". **l.320 e l.362 NÃO conferidas** (texto não lido) | pendente (conferir l.320, l.362) |
| M32-04 | M32:35, :38, :39 | G-LEGAL-ASM, G-FISC, G-TENANT (`en progreso` × `abierto`) | 3 | `abierto` | resolvido |
| M32-05 | M32 D-2 escopo do bloqueio (l.313) × debate CPO l.72 | matriz `docs/product/` (l.60) | 4 | Matriz de produto. GA bloqueado por G-LEGAL-ASM/Q-5. **Não editado** | pendente-CEO+Legal |
| M32-06 | M32 D-4 consejo × asamblea (l.315) | aprovação: ambos citados | 6 | Mais restritivo: asamblea e consejo até parecer. `[PENDENTE-ASESOR]` Q-1. **Não editado** | pendente-asesor |
| M32-07 | M32 D-5 DUAL × BOARD_MAJORITY (l.316) | duas regras de quórum | 1 | Não escolhido | pendente-CEO+CTO |
| M33-01 | M33:43, :247 (D-6) | G-TENANT `en progreso` × `abierto` (critico l.25/80/109/127 × l.327) | 3 | `abierto` | resolvido |
| M33-02 | M33:254, :287 (D-13) | Brasil | D-O1 | "Brasil fora do sistema (D-O1)" | resolvido |
| M33-03 | M33:5 | "fase atual" | D-O1 / limpeza | Removido | resolvido |
| M33-04 | M33 D-4 SLA produto × runbook (l.245) | duas tabelas de SLA | 1 (decisão de CEO) | Valores como dado de `sac_sla_policy`. Não escolhido | pendente-CEO |
| M33-05 | M33 D-7 gate `—` (catálogo l.70) × G-SAC-TIER (catálogo l.111) | catálogo é fonte de IDs | 5 | Corrigir catálogo fora do lote | pendente-CEO |
| M33-06 | M33 chat em vivo D-3 (l.244) | produto lista × ADR-020 §1 excluem chat | não coberto por D-O3 (ADR vs produto) | Mantido fora (ADR-020 §1). Não decidido | pendente-CEO |
| M34-01 | M34:37 | Brasil "fora de escopo" | D-O1 | "Brasil fora do sistema (D-O1)" | resolvido |
| M34-02 | M34:45 | G-DPA-BIO `abierto` × L133 `en progreso` | 3 | `abierto` | resolvido |
| M34-03 | M34:47, :48 | G-TENANT (critico l.25/l.80 `en progreso`, l.327 `abierto`); G-LEGAL-ASM (l.29 `en progreso`, l.84 `abierto`) | 3 | `abierto` | resolvido |
| M34-04 | M34:49 G-AGENT-OPS | critico L74 `en progreso` | sem conflito listado | Mantido `en progreso` | sem conflito |
| M35-01 | M35:43, :44, :45 (e :4) | G-FISC, G-PAY, G-TENANT (`en progreso` × `abierto`) | 3 | `abierto`. Editado | resolvido |
| M35-02 | M35:41 G-FIN-RECON | `doc cumplido` como estado de produto | 3 | Documento, não produto. Não editado (linha mantém o rótulo) | pendente-CEO (confirmar que o rótulo basta) |
| M35-03 | M35 D-4 e D-6 `aceita` | fonte de regra | sem conflito | Mantidos | sem conflito |
| M36-01 | M36:36, :4 G-LEGAL-ASM | `en progreso` (critico L29/L132) × `abierto` (L84/L111) | 3 | `abierto`. Editado | resolvido |
| M36-02 | M36:38 G-AGENT-OPS vs cluster-agentes-integracoes.md:13 | critico L74 `en progreso` × cluster `aberto` | 3 (cluster é rascunho) | `abierto`. Editado | resolvido |
| M36-03 | M36 D-1, D-3, D-4, D-5, D-8, D-10 | pendentes sem conflito | — | Permanecem `pendente` | sem conflito |
| M37-01 | M37:37 | G-AGENT-OPS `en progreso` (critico L74) × `aberto` (cluster:13) | 3 | `abierto` | resolvido |
| M37-02 | M37 D-1 OpenTelemetry (ADR) | decisão técnica pendente | — | `pendente` CTO | sem conflito |
| M37-03 | M37 `visitor_name` (dev-fixtures.ts:112, :284) | PII em fixture (C-2) | D-O4 | Spec fixa RN-4. Código não editado | defeito-código |
| M37-04 | M37 retenção 24 meses (RN-7, D-3) | ausência de fonte aprovada | 6 | `[PENDENTE-ASESOR]` Q-3 | pendente-asesor |
| M38-01 | M38:5 | "fase atual" | D-O1 / limpeza | Removido | resolvido |
| M38-02 | M38 D-1 rota de tenant (`integracion-google-workspace.md:43-46` × `apps/api/src/tenant/guard.ts`) | doc × código | D-O4 | Defeito de código. Decisão pendente CEO+CTO | defeito-código / pendente-CEO |
| M38-03 | M38 D-2 ADR-006 `proposed` × ADR-018 `accepted` | ADR accepted vence proposed | 2 | ADR-018 vence para RN-2/RN-3. **D-2 permanece pendente**: o status de ADR-006 é decisão de CEO+CTO+Legal | pendente-CEO |
| M39-01 | M39:44 (G-HW-OEM) | `en progreso` (critico :34) × `abierto` (:89) | 3 | `abierto` | resolvido |
| M39-02 | M39 D-2 CST/Ley 2101 (ADR-007 `proposed`) | ADR proposed | 2 | Permanece `pendente asesor` | pendente-asesor |
| M39-03 | M39 G-AGENT-OPS (l.45) | critico L74 | sem conflito listado | Mantido | sem conflito |

## Conflitos não cobertos por D-O3
- M33-06: produto (lista de funcionalidades) × ADR-020 §1 (chat excluído). ADR é regra 2 e produto é regra 4, mas a regra da ordem não trata ADR accepted contra produto. Decisão de CEO.
- M31-04: schema NOT NULL × produto NULL. É defeito de código (D-O4) e a spec fixa o produto. Dono CEO+CTO.
- M32-07: DUAL × BOARD_MAJORITY sem fonte de precedência. Decisão de CEO+CTO.

## Pendências desta passada
- Linhas não conferidas: M32 l.320, l.362 (P2+). Registradas acima. M35 e M36 editados.
- Correções fora do lote: `catalogo-modulos.md` l.68, l.70, l.111, l.283, l.284; critico-consolidado (estados de G-ACCOUNTABILITY, G-MIGRATION-ADMIN, G-TENANT).

---
title: Fila de decisões pendentes (por tema e por dono)
status: draft
locale: pt-BR
last_updated: 2026-12-10
owner: CEO
---

# Fila de decisões pendentes — 2026-12-10

Gerada pela faixa livre do [plano de retomada](plano-retomada-2026-12-10.md). Base: as **tabelas de decisões** das specs em [docs/specs/modulos/](../../../specs/modulos/README.md), lidas por agentes e conferidas por contagem. Lista completa, uma decisão por linha: [fila-decisoes-2026-12-10.tsv](fila-decisoes-2026-12-10.tsv).

**Atualização 2026-12-10:** esta fila é um retrato anterior às respostas do CEO. As 20 decisões da onda 1 respondidas estão em [respostas-ceo-onda1-2026-12-10.md](respostas-ceo-onda1-2026-12-10.md).

**Limites desta fila:** o tema de cada decisão foi atribuído por modelo (Haiku) e não foi revisado por pessoa; o tema `otro` mostra onde a classificação ficou fraca. Decisões que a spec descreve só em prosa e não lista na tabela ficam de fora. O M2 passou de 5 para 4 porque a D-3 e a D-5 já constam como `decidido` na tabela. Isto é uma lista para o CEO e o asesor; **nada aqui é decisão**.

## 1. Totais

- **586 decisões pendentes** em 52 módulos.
- Só CEO: **213** · CEO com outros donos (CFO, CPO, CTO, COO…): **206** · envolvem o asesor jurídico: **120** · sem passar pelo CEO: **47**.

## 2. Por tema (candidatos a decisão em lote)

| Tema | Decisões | Módulos |
| --- | ---: | ---: |
| `producto-alcance-ux` | 100 | 39 |
| `dinero-fiscal-dian` | 86 | 36 |
| `arquitectura-tecnica` | 80 | 37 |
| `ley-1581-retencion-auditoria` | 59 | 28 |
| `otro` | 54 | 27 |
| `legal-asamblea-firma` | 42 | 18 |
| `marketplace-comercial` | 42 | 18 |
| `papeis-rbac` | 39 | 24 |
| `ia-agentes` | 28 | 13 |
| `comunicaciones-notificaciones` | 20 | 12 |
| `rh-laboral` | 19 | 7 |
| `hardware-iot` | 17 | 11 |

Cada tema pode virar uma sessão de decisão: uma resposta do CEO costuma valer para vários módulos. O texto completo de cada decisão está no `.tsv`, filtrável por `tema`.

## 3. Onda 1: o que decidir primeiro

Módulos M43, M2, M44, M1 e M7 (ver [plano](plano-retomada-2026-12-10.md), seção 4). Dono entre parênteses.

### M43 (3 decisões)

- **D-1** (CEO) — Escolher rota pública singular ou plural e alinhar código e doc · tema `arquitectura-tecnica`
- **D-3** (CEO+asesor) — Definir papéis do consejo exigidos na apertura em dupla · tema `legal-asamblea-firma`
- **D-7** (CEO) — Decidir se login de proveedor e portal autenticado ficam fora do módulo · tema `producto-alcance-ux`

### M2 (4 decisões)

- **D-1** (CEO) — Estado canónico de G-TENANT (en progreso versus abierto) · tema `arquitectura-tecnica` · bloqueio: G-TENANT
- **D-2** (CEO+CTO) — Incluir ou não MFA/2FA no escopo de M2 · tema `papeis-rbac`
- **D-4** (CEO+CPO) — Roles de plataforma: superadmin, platform_operator ou support/finance/compliance · tema `papeis-rbac` · bloqueio: G-PLATFORM-ADMIN
- **D-7** (CEO) — SSO corporativo (SAML/OIDC) para administradoras e consejos: dentro ou fora · tema `papeis-rbac`

### M44 (5 decisões)

- **D-1** (CEO) — Definir se fecha obrigação só admin_ph ou também consejo com assinatura · tema `papeis-rbac`
- **D-3** (asesor) — Definir número de dias do lembrete antes do vencimento · tema `comunicaciones-notificaciones` · bloqueio: G-LEGAL-COMMS-HORARIO
- **D-4** (CEO) — Aprovar leitura por faixa from/to e inclusão do papel director · tema `papeis-rbac`
- **D-6** (asesor) — Confirmar que prazos legais não são calculados automaticamente pelo sistema · tema `otro`
- **D-7** (CEO+revisor fiscal) — Confirmar emissão e envio de documentos fiscais fora deste módulo · tema `dinero-fiscal-dian` · bloqueio: G-FISC

### M1 (6 decisões)

- **D-1** (CEO) — Estado canónico de G-TENANT para liberar M1-1 e M1-5 · tema `arquitectura-tecnica` · bloqueio: G-TENANT
- **D-2** (asesor) — Corrigir gate jurídico de coeficiente, pois G-LEGAL-OPS não cobre coeficientes · tema `legal-asamblea-firma` · bloqueio: G-LEGAL-OPS
- **D-3** (asesor) — Tolerância de soma de coeficientes e tratamento de coeficiente zero · tema `legal-asamblea-firma`
- **D-4** (CEO) — Versionamento de coeficiente com vigência entra em E0 ou depois · tema `producto-alcance-ux`
- **D-5** (CEO) — Nome do produto homônimo "Directorio" frente ao M28 · tema `producto-alcance-ux`
- **D-6** (CEO) — Quem pode exportar o directorio e com qual auditoria · tema `ley-1581-retencion-auditoria`

### M7 (6 decisões)

- **D-1** (CEO+CFO) — Cobrança de depósito ou multa de reserva entra em M8 e com qual regra · tema `dinero-fiscal-dian` · bloqueio: G-PAY; G-FISC
- **D-2** (CEO) — Limite de 2 reservas ativas por unidad, sem fonte legal · tema `producto-alcance-ux`
- **D-3** (CEO) — Quais zonas exigem aprovação manual (zona sensível) · tema `producto-alcance-ux`
- **D-4** (CEO) — Duração máxima de 4 h para BBQ e salón · tema `producto-alcance-ux`
- **D-5** (CEO) — Reconciliar o "Completo" de modulo-reservas.md com o fixture · tema `otro`
- **D-8** (CEO) — App residente nativa, marketplace e sync com calendários externos · tema `producto-alcance-ux`

## 4. Pacote do asesor jurídico

Decisões em que o asesor é dono ou co-dono: 120. Devem ir ao asesor num único pacote, com prazo, para não travar o que depende só do CEO. IDs por módulo:

| Módulo | Decisões com asesor |
| --- | --- |
| M1 | D-2, D-3 |
| M3 | D-12, D-13, D-16, D-6, D-7 |
| M4 | D-3, D-7 |
| M5 | D-13, D-4, D-5 |
| M6 | D-2, D-5, D-8 |
| M8 | D-10, D-11, D-2 |
| M9 | D-13 |
| M10 | D-11, D-2, D-4, D-5, D-6 |
| M11 | D-13 |
| M13 | D-11, D-12, D-4, D-8 |
| M14 | D-6 |
| M15 | D-4, D-6 |
| M16 | D-15, D-5, D-6 |
| M18 | D-11, D-5 |
| M19 | D-11, D-13, D-3, D-4 |
| M21 | D-7 |
| M22 | D-11, D-8 |
| M23 | D-5 |
| M24 | D-14, D-4, D-5 |
| M25 | D-12, D-2 |
| M26 | D-2 |
| M28 | D-16, D-5 |
| M29 | D-11, D-13, D-16, D-3, D-9 |
| M30 | D-5, D-6 |
| M31 | D-10, D-14, D-3, D-8, D-9 |
| M32 | D-10, D-12, D-3, D-4 |
| M33 | D-10, D-12 |
| M34 | D-1, D-2 |
| M35 | D-10 |
| M36 | D-10, D-2, D-6, D-8 |
| M37 | D-3 |
| M38 | D-6 |
| M39 | D-2, D-3, D-4 |
| M43 | D-3 |
| M44 | D-3, D-6 |
| M45 | D-3, D-R2, D-R5 |
| M46 | D-2, D-3 |
| M47 | D-3 |
| M48 | D-3, D-4 |
| M49 | D-10, D-2, D-3, D-4 |
| M50 | D-M50-4, D-R2 |
| M51 | D-15, D-17, D-18, D-2, D-3, D-5, D-7, D-9 |
| M52 | D-13, D-2, D-26, D-29, D-31, D-6, D-7 |
| M53 | D-12, D-13, D-3, D-7, D-8 |

Perguntas jurídicas `Q-n` abertas (394 no censo) não estão nesta fila: ficam nas specs.

## 5. Módulos com menos decisões pendentes

| Módulo | Pendentes | Só CEO | Com asesor |
| --- | ---: | ---: | ---: |
| M43 | 3 | 2 | 1 |
| M2 | 4 | 2 | 0 |
| M8 | 4 | 0 | 3 |
| M44 | 5 | 2 | 2 |
| M46 | 5 | 1 | 2 |
| M47 | 5 | 2 | 1 |
| M1 | 6 | 4 | 2 |
| M7 | 6 | 5 | 0 |
| M37 | 6 | 1 | 1 |
| M48 | 6 | 1 | 2 |
| M36 | 7 | 2 | 4 |
| M17 | 8 | 8 | 0 |
| M20 | 8 | 8 | 0 |
| M35 | 8 | 4 | 1 |
| M42 | 8 | 0 | 0 |

(15 módulos com menos pendências; a tabela completa sai do `.tsv`.)

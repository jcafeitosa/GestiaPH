---
snapshot: auditoria-2026-12
---

> **Snapshot imutável da auditoria de módulos 2026-12** (publicado 2026-12-12, dono C:
> Arquiteto). Fotografia datada: não editar — auditoria nova = pasta nova. Estado vivo
> mora no [índice único de módulos](../README.md) e no §9/frontmatter de cada spec.
> Caminhos `~/workspace/...` citados no texto são as fontes locais da auditoria.

# GestiaPH — Relatório-mestre de módulos (auditoria 2026-12-12)

**Coordenação:** Lume (centro do círculo). **Times (C assina):** System Designer (M1–M14), Integrações/API (M15–M30), Segurança (M31–M45), Banco de Dados (M46–M58), Arquiteto de Soluções (M59–M75+transversal); Design Patterns e FDE transversais a todas as frentes. Níveis ativados: C+A (auditoria de leitura).
**Base:** clone snapshot 2026-12-11 (main até migration 0100) + merges conhecidos até 0105 + análise de PRs/issues. Re-checar head vivo antes de executar cada plano.
**Detalhe por grupo:** [M1–M14](grupo-m01-m14.md) · [M15–M30](grupo-m15-m30.md) · [M31–M45](grupo-m31-m45.md) · [M46–M58](grupo-m46-m58.md) · [M59–M75+transversal](grupo-m59-m75-transversal.md)

## Números crus (barra de progresso)

- **Módulos no catálogo:** 74 IDs (M1–M75, sem M41; próximo livre M76)
- **Completos: 0** · parciais com código na main: ~35 · só planejados/propostas: ~39
- **Completude média honesta: ≈27%** do escopo das specs (M1–14: 39% · M15–30: 17% · M31–45: 24% · M46–58: 12% · M59–75: 42%)
- **Specs:** 55 em `docs/specs/modulos/` + 13 propostas; sem spec: M59–M63, M72, M73, M74; §9/status defasado em ≥15 specs (dizem `spec-only` onde já há código)
- **Seed demo:** ausente na maioria dos módulos com tabela (violação sistemática da regra do AGENTS.md)
- **Policies RLS:** ~160, ~156 `TO public` → varredura #634 (~0107); helper `copropertyIsolation` ainda gera `TO public` (dono: Segurança+Banco de Dados)

```
Módulos  ██████░░░░░░░░░░░░░░ 27% completude média · 0/74 completos
M1–M14   ████████░░░░░░░░░░░░ 39%
M15–M30  ███░░░░░░░░░░░░░░░░░ 17%
M31–M45  █████░░░░░░░░░░░░░░░ 24%
M46–M58  ██░░░░░░░░░░░░░░░░░░ 12%
M59–M75  ████████░░░░░░░░░░░░ 42%
```

## Catálogo reconciliado — defeitos estruturais (dono: Arquiteto + System Designer)

1. **M59–M63 existem como código L0 real** (migrations 0035–0095, FORCE RLS, testes) mas sem spec e fora do catálogo; inventário afirmava que não existiam.
2. **M62 duplicado** (onboarding L0 × wizard M67); **M64/M65/M67/M68 fora do catálogo**; M72/M73/M74 sem spec (ADR-034 citado não existe); INT-M25/INT-M26 colidem com M25/M26 de domínio.
3. **Esteira invertida:** M67/M69/M70/M71 com código mergeado sem debate/`pronto`; specs de M65/M67 defasadas.
4. **Domínio puro órfão** é o padrão dominante: M8, M10, M13, M34, M35, M44, M45 têm domínio testado sem tabela/rota/tela/seed.
5. **Evento sem consumidor:** M6/M73 publicam, M74 (notificações) é o gargalo — push solto, WhatsApp e FCM/APNs zero; bloqueia M65/M71/M75.
6. **Apps móveis nativas: zero código** — bloqueia M15/M66/M74. Redis no compose sem uso. INT-DIAN stub manual, INT-WA zero.

## Matriz de completude (resumo; detalhe nos grupos)

| Faixa | Mais avançados | Críticos | Média |
|---|---|---|---|
| M1–M14 | M2 75%, M1 70%, M7 65% | M4/M10 15%, M8 18%, M3 20%, M13 25% | 39% |
| M15–M30 | M16 75%, M17 55%, M15 45% | M20/M22/M28/M29/M30 0% na main | 17% |
| M31–M45 | M43 70%, M36 45%, M44 40% | M40 3%, M38 5%, M31 8% | 24% |
| M46–M58 | M53 40%, M52 30% | M49/M50/M58 3%, M47/M48/M56 5% | 12% |
| M59–M75 | M61 70%, M59/M62 65% | M66/M68/M72 5%, M64 15% | 42% |

## Lacunas priorizadas, com dono

**P0 (bloqueia vender/operar):**
- M3 portería só lista log, sem visita/QR/check-in — SD+FDE
- M8 cartera sem persistência; M9 sem criar intent — DB+INT
- M36 sem rota de criar aprovação (#536) — SD
- M34 sem `audit_log` persistido — SEG+DB
- M74 notificações (WhatsApp/FCM) — INT
- Helper RLS `TO public` + varredura #634 — SEG+DB
- Seed demo ausente sistemático — FDE+DP

**P1:** M5 SLA/resposta, M6 entrega por canal, M13 livro/PUC, M17 tela (desbloqueio mais barato), M21 pânico/rondas, M32 rendición, M35/M45 persistência financeira, M39 turno 0106 (#514), M42 sair do mock, M52 rotas equipes/cargos + #686, M53 tela/enforcement, M54 log Ley 2300, M55 Bre-B, M73 spec, M75 projetores.
**P2/P3:** marketplace M27–M30 (backend), M20, M22, M28–M30, M31, M38 Google, M40 desktop, M47/M48 pós-amostra, M49–M51 pós-decisão, M56–M58 pós-piloto, M66/M68/M72.

**Lacunas de campo (FDE, separadas):** onboarding com Excel real de Siigo/Helisa, staff sem email (PIN), portería <60s substituindo minuta de papel, PQRS com vencimento visível e export p/ autoridade, WhatsApp como canal real com opt-in e Ley 2300, pronto pago/mora configuráveis, poder digital em assembleia, OT com foto, hardware que o conjunto já tem, seed demo que pareça copropiedad real. Detalhe por grupo.

## Dependências que mandam na ordem

M2→M1→{M3,M5,M8}; M8→M9→M35→M13→M32; M73→M74→{M6,M15,M65,M71,M75}; M16→{M23,M26,M46}; M36→{M32,M45,M53}; M52→M39; M43→M32-B; apps nativas→{M15,M66,M74}; #634 antes de módulos novos criarem policy.

## Ordem de desenvolvimento recomendada

1. **Higiene sem migration:** corrigir status das specs defasadas, catálogo (M59–M68, M62 duplicado), tela M17, criar aprovação M36, M42 sair do mock, seed dos módulos com tabela.
2. **Fila de migrations:** 0106 #514 (M39, já regra C) → #659 → #634 ~0107 (varredura; conflito de ordem #659×#634 sinalizado) → núcleo M74 → M3/M4 estado → M5 SLA → M8/M9 dinheiro → M34 audit_log → M35/M45 → recortes M23/M26 (fecham #224) → M18/M24/M25 → demais por prioridade dos grupos.
3. **Decisões do Julio pendentes** (com recomendação nos grupos): ordem #659×#634, D-R1/D-J (M49–M52), épica M53, provedor OCR, Bre-B, M56–M58 no piloto, apps nativas vs PWA, PT DIAN.

## Pronto para publicar

Planos executáveis por módulo estão nos cinco arquivos de grupo (escopo, dados, contratos, telas, seed, testes, aceite, slot). Publicação em PRs de spec deve esperar a estrutura da frente de organização para não colidir; o conteúdo está pronto.

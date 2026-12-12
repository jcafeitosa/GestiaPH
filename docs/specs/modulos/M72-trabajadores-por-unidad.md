---
modulo: M72
estado: planejado
completude: 5
dono: ARQ
prioridade: P2
---

# M72 Trabalhadores por unidade: stub honesto (spec a escrever)

> **Estado auditado (2026-12-12):** `planejado` · 5% · P2 · dono ARQ —
> [índice único de módulos](../../modulos/README.md). Este arquivo é um **stub
> honesto**, não uma spec `documentado`: registra o escopo conhecido e o que falta
> decidir antes de escrever as 15 seções. Não desenvolver a partir daqui.

## Escopo conhecido

Autorização e controle de trabalhadores vinculados a uma unidade (empregada
doméstica, cuidador, prestador recorrente): quem autoriza (copropietario/
arrendatario), vigência, documento, entrada pela portería (sobre M3) e revogação.
Pedido de campo típico: "cadastra a empregada da unidade 502" (FDE, auditoria).

## Estado real no repo (auditoria 2026-12-12)

Zero código na main. Existe o draft **#247** (domínio de autorização, empilhado na
frente F2, migration provisória fora da fila) e a chave de cifra
`WORKER_DOC_MASTER_KEY` já prevista no env (`apps/api/src/env.ts`). Métricas do
M75 já assumem eventos M72 que não existem — contrato antes do código.

## O que falta para virar spec

- Regras: quem autoriza/revoga, vigência e renovação, documento exigido e sua
  retenção (Ley 1581 de trabalhador doméstico `[PENDENTE-ASESOR]`).
- Fronteira com M3 (portería), M52 (equipo operativo do conjunto — vínculo
  distinto: trabalhador da unidade não é staff do condomínio) e M2 (identidade).
- Debate de 15 papéis e slot de migration próprio na fila viva (não reusar
  número provisório do draft).
- Eventos M73 que o M75 consome, definidos antes da implementação.

## Pagamento fora do app (D20, Julio 2026-12-12)

Caso canônico da D20: o serviço do trabalhador por unidade **nunca** é pago
pelo app. A spec completa (M72-1) inclui: campo de dados de pagamento do
trabalhador (Nequi, Daviplata, Bre-B, conta ou QR — dado pessoal, Ley 1581,
visível só para quem o trabalhador autorizar), registro do comprovante pelo
residente após pagar por fora e confirmação pelo trabalhador. Sem retenção,
sem comissão sobre o valor e sem promessa de garantia de pagamento.

## Backlog

M72-1 spec completa (15 seções) a partir do draft #247 revisado; M72-2 código
sobre M3 no slot da fila; seed demo com trabalhadora autorizada e revogada.

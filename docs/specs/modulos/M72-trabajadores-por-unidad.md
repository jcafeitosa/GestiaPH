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

## Matriz de partes e aceite (temáticos 6–10/11)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Trabalhador por unidade (empregada/cuidador/prestador) | entrar sem fricção e receber pelo serviço | autorização vigente, documento protegido (Ley 1581), confirmar comprovante | dados verdadeiros; dado de pagamento só p/ quem autorizar | própria autorização e comprovantes | confirmar recebimento | recebe do residente fora do app (D20: Nequi/Daviplata/Bre-B/conta/QR) | contestar revogação/pagamento via SAC |
| Copropietario/arrendatario autorizante | trabalhador da unidade cadastrado | autorizar/revogar com vigência | responder pela autorização | trabalhadores da unidade | autorizar/revogar | paga por fora e registra comprovante (D20) | via admin_ph/SAC |
| Portería | entrada rápida e segura | ver autorização vigente na entrada (sobre M3) | sem reter documento além do permitido | autorizações do turno | liberar/negar entrada | — | via supervisor |
| Admin_ph/consejo | controle sem virar empregador do trabalhador | agregado e revogação por regra do conjunto | trabalhador da unidade não é staff do condomínio (≠M52) | agregado | política com consejo | — | apontar autorização indevida |
| Administradora | padrão da carteira | agregado | capacitar portería | agregado | política com consejo | assinatura (M60) | via SAC/contrato |
| Plataforma (GestiaPH) | autorização rastreável, eventos p/ M75 definidos antes do código | — | sem retenção/comissão/garantia de pagamento (D20); slot próprio na fila, não reusar número do draft #247 | métricas de autorização | — | custo da operação | — |

Aceite da spec completa (M72-1): quem autoriza/revoga, vigência/renovação, documento e retenção definidos com asesor; fronteira M3/M52/M2 fechada; eventos M73 nomeados. Testes numerados planejados: T-M72-1 autorização vencida/revogada nega entrada na portería; T-M72-2 cross-tenant (trabalhador de um conjunto não aparece em outro, RLS regra C); T-M72-3 dado de pagamento visível só a quem o trabalhador autorizou; T-M72-4 comprovante registrado pelo residente só vira confirmado com confirmação do trabalhador; T-M72-5 seed es-CO com trabalhadora autorizada e revogada.

## Backlog

M72-1 spec completa (15 seções) a partir do draft #247 revisado; M72-2 código
sobre M3 no slot da fila; seed demo com trabalhadora autorizada e revogada.

---
title: Debate CHRO — M39 Control de asistencia Colombia
status: accepted
locale: pt-BR
rounds: 6
participants: CHRO, CSO, Legal, Crítico, CPO, Integrações
last_updated: 2026-12-08
---

# Debate CHRO — M39 (6 rodadas, Crítico presente)

## Rodada 1 — Escopo vs M11

**CHRO:** M39 é motor legal + hardware; M11 permanece expediente, tarefas, OT.  
**Crítico:** Risco duplicar «marcación» em dois docs — **canônico M39**; M11 link.  
**Decisão:** M39 no catálogo; M11 referencia M39 para ponto profundo.

## Rodada 2 — GeoVictoria/Buk

**CPO:** Paridade B-15…B-19 obrigatória para administradoras médias.  
**CHRO:** Export Buk/Siigo, não competir nómina.  
**Decisão:** [benchmark](../../../../product/benchmark-asistencia-geovictoria-buk.md); gates G-RH-PAYROLL-EXPORT.

## Rodada 3 — Hardware e CSO

**CSO:** Mesmo agente INT-M25; tópicos `attendance/*` separados.  
**Integrações:** ZKTeco/Hik H1; Dahua best effort.  
**Decisão:** [integracion-reloj-biometrico-asistencia.md](../../../../engineering/integracion-reloj-biometrico-asistencia.md).

## Rodada 4 — Biometria staff

**Legal:** Tratamento distinto visitante (M3) vs empregado; contrato + política.  
**Crítico:** Sem facial em GA sem **G-DPA-BIO-STAFF**.  
**Decisão:** QR MVP; huella pós-gate.

## Rodada 5 — Motor CST e Ley 2101

**CHRO:** Rule packs versionados ADR-007.  
**Legal:** Disclaimer «referencial» em toda UI de valores %.  
**Crítico:** Novo gate **G-RH-TIME-ENGINE**.  
**Decisão:** ADR-007 proposed; revisão abogado CO.

## Rodada 6 — HE e M36

**CPO:** Pre-aprovação HE bloqueia export liquidável (modo strict default).  
**Decisão:** `OvertimePreApproval` + workflow `SINGLE` supervisor.

## Veredicto

**GO documental M39** condicionado a G-RH-LABORAL, G-RH-TIME-ENGINE, G-DPA-BIO-STAFF, G-HW-OEM, G-DPA-GEO. Código **NO-GO** gate 4.

## Referências

- [M39](../../../../product/modulo-control-asistencia-ponto-colombia.md)
- [debate-chro-detalle-es-co.md](debate-chro-detalle-es-co.md)
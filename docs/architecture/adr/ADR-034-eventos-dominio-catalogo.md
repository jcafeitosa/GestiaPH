---
title: ADR-034 — Eventos de domínio: catálogo, envelope e contrato de consumo (M73)
status: accepted
decision_date: 2026-12-12
decided_by: Arquiteto GestiaPH
depends_on: ADR-001 (RLS), ADR-020 (comunicações/notificações/eventos) [accepted], ADR-024 (event store Postgres) [proposed, conflito UUID com ADR-020 resolvido no PR do 024]
---

# ADR-034 — Eventos de domínio: catálogo, envelope e contrato de consumo

## Contexto

O ADR-034 era citado por M73, M75 e ADR-035 sem existir no repo (auditoria
total A-17). O código de eventos existe e é forte — event store append-only
transacional, relay outbox at-least-once, idempotência de consumidor e
pii-guard — e a spec reverse do M73
([M73-eventos-dominio.md](../../specs/modulos/M73-eventos-dominio.md))
documenta as regras RN-1 a RN-6 a partir desse código. ADR-020 (topologia
de transporte, `proposed`) e ADR-024 (event store em Postgres, `proposed`)
cobrem transporte e armazenamento; faltava o contrato de catálogo/envelope/
consumo que M74 (notificações) e M75 (analytics) consomem. Este ADR ocupa
esse lugar, sem decidir a topologia do ADR-020.

## Decisão (accepted)

1. **Nome**: 4 segmentos + versão, `<contexto>.<agregado>.<fato>.v<n>`,
   validado por regex. Evolução só aditiva; quebra de contrato é `v<n+1>`
   com os dois consumidores migrados antes de aposentar a versão antiga.
2. **Envelope**: `event_id`, tenant (`coproperty_id` ou âmbito
   L1/plataforma), `occurred_at` em `America/Bogota` na apresentação,
   ator, `correlation_id`/`causation_id`, `country_code` quando o fato
   carrega regra fiscal/legal, payload mínimo validado por schema.
3. **Sem PII desnecessária**: o pii-guard rejeita payload com dado pessoal
   que o consumidor pode ler da fonte sob RLS. Evento carrega IDs e fato,
   não a pessoa.
4. **Produção transacional**: o fato grava na mesma transação da mudança
   de estado do módulo produtor. Nunca anunciar o que não commitou nem
   perder o que commitou.
5. **Consumo idempotente**: entrega at-least-once pelo relay; consumidor
   grava `processed_event(consumer, event_id)` na mesma transação do
   efeito e só confirma após o commit. Projetores são comutativos e não
   dependem de ordem global de `seq` (ADR-035).
6. **Catálogo é DoD**: módulo novo publica no catálogo o que emite
   (nome, payload, consumidores) no mesmo PR; evento sem catálogo não
   entra. Consumidor novo se registra no catálogo do produtor.
7. **Dois outboxes, um contrato**: tenant e plataforma (M61) coexistem
   com envelope único; unificar transporte é decisão do ADR-020.
8. **DLQ visível**: falha permanente de consumidor vai para DLQ com
   reprocessamento auditado pela operação L0 (M73-2); silêncio não é
   destino válido.
9. **Nenhum ator externo publica direto**: ingestão de dispositivo
   (M12/INT-MQTT) e webhook de terceiro entram por módulo dono, que
   valida tenant e republica como fato de domínio.

## Matriz de partes

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Módulo produtor | anunciar fato commitado | emitir conforme catálogo | mesma transação, payload sem PII | próprios eventos | emitir | — | — |
| M74 notificações | consumir sem duplicar | at-least-once + idempotência | `processed_event` transacional; SAC registra saída (D21) | eventos asignados | notificar conforme preferência/opt-in | — | DLQ auditada |
| M75 analytics | projetar sem ordem global | replay por janela | projetor comutativo | fatos agregados | métrica | — | backtest bloqueia alerta |
| Residente | não ser exposto em evento | payload sem PII | — | nada do barramento | — | cota (M8/M9) | PQRS/SAC |
| Administradora | integração previsível | catálogo público interno | não publicar direto | catálogo | — | assinatura (M60) | via SAC/contrato |
| Platform_operator | relay saudável | observar e reprocessar DLQ com auditoria | break-glass somente leitura no piloto (D16) | métricas e DLQ | reprocessar | — | — |
| Plataforma (GestiaPH) | contrato único de envelope | — | catálogo como gate de módulo novo | métricas de relay | — | custo da operação | — |

## Consequências

- M73 deixa de "ocupar o lugar" do ADR: spec e ADR passam a se referenciar.
- Aceite deste ADR não libera topologia NATS/JetStream (ADR-020) nem
  fecha a DLQ (M73-2); os dois seguem com dono e gate próprios.
- Evento novo sem linha no catálogo reprova revisão de PR (regra de
  processo, um dono por arquivo).

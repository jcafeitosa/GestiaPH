---
modulo: M56
estado: planejado
completude: 5
dono: DB
prioridade: P2
---

# M56 Tarifa y cobro de parqueadero por tiempo: spec técnica (rascunho)

> **Estado auditado (2026-12-12):** `planejado` · 5% · P2 · dono DB — [índice único de módulos](../../modulos/README.md). Sem código; fora do piloto (decisão registrada no plano). Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Estado de preparação: `documentado` (rascunho). Não é `pronto`: debate de 15 papéis pendente e decisões `D-n` pendentes.
Estado de evidência: `spec-only`.
Estende: M3 (portería y acceso), M8 (cartera). Usa M9 para pagamento.

Gates:
- G-PAY: `en progreso`. Cobro de visitante em portería depende de meio de pago.
- G-OPS: `aberto`. Operação de portería precisa de procedimento.
- G-TENANT: `aberto`.

Fontes:
- Concorrência: ConjuntosApp declara cobro de parqueadero por tiempo ([oportunidades-concorrencia-2026-12.md](../../product/oportunidades-concorrencia-2026-12.md)).
- Módulos: [M3](../modulos/M3-porteria.md), [M8](../modulos/M8-cartera.md), [M9](../modulos/M9-pagos-en-linea.md).

## 1. Escopo

Entra:
- Tarifas de parqueadero por tipo (visitante, residente, moto, bici) y por franja de tiempo, configuradas pelo conjunto.
- Registro de entrada y salida por placa o QR, vinculado ao acceso de M3.
- Cálculo do valor devido ao fechar a estadia, com regra de franja e tolerância.
- Cobro: cargo automático em cartera de la unidad (residente) ou pago en portería/link (visitante).
- Recibo e conciliação via M8/M9.

Não entra: leitura de placa por câmera (LPR, G14, depende de hardware); gestão física de vagas (M24/M23 quando aplicável); parqueadero comercial de centros comerciais (M-mixta, GAP-16).

Público: portero, admin PH, residente, visitante.

Jurisdição: `CO`. Moneda COP en centavos. Valores de tarifa são decisão do conjunto dentro da regla do reglamento de propiedad horizontal `[PENDENTE-ASESOR]`.

Épica: E1 extensão (M3) con E3 (cobro). `[PENDENTE-CEO]`.

## 2. Bloqueios

- G-PAY: cobro real só com procesador ativo; sem ele, só cargo em cartera.
- G-OPS: procedimento de portería para cobro em caixa, se houver.
- G-TENANT.

## 3. Atores e permissões

| Ação | Portero | Admin PH | Residente | Visitante |
| --- | --- | --- | --- | --- |
| Registrar entrada/salida | ✔ | ✔ | ✖ | ✖ |
| Configurar tarifas | ✖ | ✔ | ✖ | ✖ |
| Ver estadia própria | ✖ | ✖ | ✔ própria unidad | ✖ |
| Pagar estadia | ✖ | ✖ | ✔ (cargo) | ✔ (link o caixa) |
| Isentar cobro | ✖ | ✔ (com motivo) | ✖ | ✖ |

## 4. Histórias e regras de negócio

- US-1: Como portero, quero registrar entrada y salida en un paso, para no demorar la fila.
- US-2: Como admin, quero tarifas por franja, para que el cobro sea claro y justo.
- US-3: Como residente, quero que el parqueadero de mi visita se cargue a mi unidad si yo lo autorizo.
- RN-1: Tarifa vigente é a da franja em que a entrada ocorreu; mudança de tarifa não altera estadias já abertas.
- RN-2: Tolerância de gracia por estadia: `[PENDENTE-CEO]` (valor pendente de decisão do CEO).
- RN-3: Isenção exige motivo e fica no log.
- RN-4: Estadia não fechada em 24 h gera alerta ao admin, não cobro automático.
- RN-5: Cobro a unidad só ocorre com autorización del residente (registro de autorización).

## 5. Modelo de dados (planejado)

| Tabela | Colunas-chave | Tenant | PII | Observações |
| --- | --- | --- | --- | --- |
| `parking_tariffs` | id, coproperty_id, vehicle_kind, band_from_min, band_to_min, price_cop_cents bigint, valid_from, valid_to | sim | não | Versionada |
| `parking_stays` | id, coproperty_id, plate_hash, vehicle_kind, unit_id nullable, entered_at, exited_at, amount_cop_cents, status, exemption_reason | sim | sim (placa hasheada) | Índice (coproperty_id, status) |
| `parking_charges_auth` | id, coproperty_id, unit_id, authorized_by, authorized_at, revoked_at | sim | não | RN-5 |

## 6. API (planejada)

| Método | Caminho | Papel | Resposta / erros |
| --- | --- | --- | --- |
| POST | `/v1/parking/stays` | portero | 201; 409 `PLATE_ALREADY_IN` |
| POST | `/v1/parking/stays/:id/exit` | portero | 200 com valor; `Idempotency-Key` |
| POST | `/v1/parking/stays/:id/exempt` | admin | 200; 422 sem motivo |
| GET | `/v1/parking/stays?unit_id=` | residente (própria), admin | 200 |
| PUT | `/v1/parking/tariffs` | admin | 200; 422 sobreposição de franja |

## 7. Eventos

- `parking.stay.closed` (produtor: M56; consumidores: M8 cria cargo si autorizado; M37 auditoria).
- `parking.stay.overdue` (produtor: job diário; consumidor: admin y portería).

## 8. Requisitos não funcionais

- Placa sempre hasheada; nunca em claro fora da operação de portería.
- Fuso `America/Bogota`.
- Fechamento de estadia em < 1 s p95 (meta).
- Operação offline da portería: `[PENDENTE-CEO]`.

## 9. Estado real no repo

- Parqueaderos aparecem em M3, M18, M24 e M25, sem módulo de tarifa nem cobro (verificado em `docs/` na análise de 2026-12-08).
- Sem código de tarifa no repo.

## 10. Testes (planejados)

- T-1 (RN-1): alterar tarifa não muda estadia aberta.
- T-2 (RN-3): isenção sem motivo retorna 422.
- T-3 (RN-5): cargo à unidad sem autorización vigente é bloqueado.
- T-4 (tenant): placa de tenant A não gera estadia em tenant B.
- T-5 (RN-4): estadia de 24 h gera alerta e nenhum cargo.
- T-6 (franja): entrada na borda de duas franjas usa a franja de entrada.

## 11. Debate e decisões

Debate de 15 papéis: **pendente**.

| Papel | Ponto de partida |
| --- | --- |
| CEO | Pequeno ingreso adicional; não prioritário frente a cobrança e pagos. |
| CTO | Módulo pequeno sobre M3. Placa hasheada. |
| CFO | Ingreso directo; custo baixo. |
| COO | Portería precisa de fluxo de um toque. |
| DP | Placa é dado pessoal; retenção `[PENDENTE-ASESOR]`. |
| Legal | Autorização de cobro à unidad e reglamento. |
| CPO / CMO / CCO / CCS / CSO / CHRO | Sem impacto relevante nesta fase; CPO registra como diferencial menor. |
| Crítico | Risco: cobrar visitante sem recibo ou cobrar residente sem autorização. |

Decisões:

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Entra no backlog P3 | Reanálisis, pergunta 6 | pendente CEO |
| D-2 | Tolerância de gracia | RN-2 | pendente CEO |
| D-3 | Cobro a unidad exige autorización por escrito | RN-5 | pendente asesor |
| D-4 | Retenção de placa | DP | pendente asesor |

## 12. Perguntas abertas

- Q-1 (CEO): tolerância de gracia e tarifas-padrão. (D-2)
- Q-2 (asesor): o reglamento de propiedad horizontal permite cobrar parqueadero de visitante? `[PENDENTE-ASESOR]`
- Q-3 (operação): portería cobra em caixa ou só por link? (G-OPS)

## 13. Riscos e dependências

1. Dependência de G-PAY para cobro real.
2. Conflito com reglamento se o conjunto não puder cobrar visitante.
3. Fila na portería se o fluxo tiver mais de um toque.
4. Dado de placa: risco de DP.
5. Baixo valor frente ao custo de implantação se o conjunto não tiver fluxo de visitante.

## 14. Fora de escopo

- LPR (câmera de placa e barreira): G14, depende de hardware (G-HW-OEM).
- Gestão de vagas por unidad: não especificada nesta proposta.
- Parqueadero de centro comercial: M-mixta (GAP-16).

## 15. Backlog (proposto)

| ID | Tarefa | Épica | Gate |
| --- | --- | --- | --- |
| M56-1 | Decidir D-1 a D-4 | — | CEO / asesor |
| M56-2 | Tarifas por franja e estadias (T-1, T-6) | E1 | G-TENANT |
| M56-3 | Registro de entrada/salida en M3 (T-4) | E1 | G-OPS |
| M56-4 | Cargo a cartera con autorización (T-3, T-5) | E3 | G-PAY |
| M56-5 | Isenção com motivo (T-2) | E1 | — |

## Matriz de partes, aceite e testes (frente C, 2026-12-12)

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Visitante | entrar/sair sem fila, preço claro | tarifa e tolerância visíveis antes; recibo | pagar estadia; placa/QR (D19 só app quando QR) | própria estadia | aceitar tarifa | estadia ao condomínio (D20) por link/caixa | SAC (D21)/portería |
| Residente | vaga e cargo justo | cargo só com autorização vigente; estadia própria | autorizar cargo; registrar veículo | estadia da própria unidade | autorização de cargo | cargo em cartera (D20) | SAC/PQRS |
| Portero | registrar em um passo | fluxo rápido entrada/saída | não isentar; registrar placa/QR | estadias abertas | registro | — | apontar estadia órfã |
| Admin PH | receita e ordem sem abuso | configurar tarifas; isentar com motivo | tarifa nova não muda estadia aberta; alerta 24 h sem cobro automático | todas as estadias e isenções | tarifas, isenções | custo da operação | — |
| Consejo | receita extra ao fundo de investimento | relatório de receita | destinar líquido conforme regra de receitas extras | agregado | política tarifária | — | assembleia |
| Plataforma (GestiaPH) | módulo reutilizável | — | cross-tenant por placa; sem cobro automático de órfã | métricas | — | custo da operação | — |

### Aceite e testes numerados

US-M56-1 portero registra entrada/saída e o valor fecha pela franja de entrada. **Aceite:** tarifa alterada não muda estadia aberta; isenção sem motivo é recusada; cargo à unidade só com autorização.

- T-M56-1 alterar tarifa não muda estadia aberta (= T-1 da §10).
- T-M56-2 isenção sem motivo retorna 422 (= T-2).
- T-M56-3 cargo sem autorização vigente bloqueado (= T-3).
- T-M56-4 cross-tenant: placa de A não gera estadia em B (= T-4).
- T-M56-5 estadia de 24 h gera alerta e nenhum cargo (= T-5).
- T-M56-6 borda de franjas usa a franja de entrada (= T-6); seed es-CO: tarifa visitante COP e estadia demo fechada.

---
title: ADR-023 — Computer Use como capacidade do sistema (servidor, não cliente)
status: accepted
decision_date: 2026-12-09
decided_by: dono do produto (docs/programa/decisoes-do-dono-2026-12-09.md, D-O2)
amends: ADR-012 §45, ADR-013 §53, ADR-021 §36 (exclusão de Computer Use; texto original preservado)
locale: pt-BR
---

# ADR-023: Computer Use como capacidade do sistema (servidor, não cliente)

## Contexto

Três ADRs excluíam Computer Use do produto:

- ADR-012 §45: "Computer Use / remote desktop (v1)".
- ADR-013 §53: "Sem Computer Use em cliente; sem providers CLI externos".
- ADR-021 §36: Computer Use, remote desktop, Marketplace, conectores e agentes CLI com acesso total ao host "não entram no v1 até ADR próprio".

Os módulos M40 (D-8) e M42 (D-11) carregavam a mesma exclusão. O dono do produto decidiu em 2026-12-09 (D-O2) que Computer Use é capacidade do sistema. Esta ADR é o "ADR próprio" exigido por ADR-021 §36 e registra a revogação dessas exclusões.

Local de execução já existe: o contêiner do fork OpenBot no servidor (ADR-021). ADR-021 já reconhece que o agente do fork tem superfície de acesso ao host; Computer Use herda esse contêiner como contenção.

## Decisão

1. **Computer Use entra no escopo do sistema.** Revoga M40 D-8, M42 D-11 e as exclusões de ADR-012 §45, ADR-013 §53 e ADR-021 §36, **somente no que se refere a Computer Use**. As três ADRs são emendadas por esta ADR, sem reescrita do texto original.
2. **Local de execução: contêiner do fork OpenBot no servidor (ADR-021).** Nunca na máquina do residente. O cliente GestiaPH Escritorio não recebe binário nem runtime de Computer Use.
3. **Dados pelo caminho da API.** A sessão de Computer Use atua sobre a tela de sistemas externos ou de interfaces sem API. Dados do PH são lidos e gravados pela `apps/api` (ADR-021, item 4), não por leitura direta de banco.
4. **Controles mínimos obrigatórios.** Todo módulo que usa Computer Use deve referenciá-los:

| # | Controle | Requisito | Ancoragem |
| --- | --- | --- | --- |
| C1 | Aprovação humana | Ação sensível (pagamento, firma, exclusão, envio externo, alteração de permissão) exige `ApprovalRequest` humano antes da execução. Nenhuma ação sensível é automática. | ADR-019 (política de exceção, `ApprovalRequest`) |
| C2 | Escopo por tenant | A sessão só enxerga o tenant da tarefa (`management_company_id` ou `coproperty_id`). Sem acesso cruzado. | ADR-001 |
| C3 | Kill switch | Por tenant e global, com efeito em até 60 s. | M42 |
| C4 | Log de ação de tela | Cada ação registra alvo, ação e hash da captura, em trilha imutável. | M37 |
| C5 | Minimização | Sem captura de conteúdo de pessoas fora da tarefa. Base legal e retenção: `[PENDENTE-ASESOR] Q-CU-1` (Ley 1581). | `[PENDENTE-ASESOR]` |
| C6 | Credenciais | Credenciais de sistemas externos nunca entram no contexto do agente. Uso somente por cofre. | M42 |

5. **Gates novos.**
   - `G-CU-SEC`: threat model e revisão de sandbox do contêiner. Dono: CSO + CTO.
   - `G-CU-LEGAL`: captura de tela e dados pessoais. Dono: Legal / asesor local.
   - Ambos bloqueiam **uso em produção**, não o desenho.
6. **Status de implementação: `bloqueada`** até `G-CU-SEC` e `G-CU-LEGAL` fecharem.

## Alternativas consideradas

- **Computer Use no cliente GestiaPH Escritorio:** rejeitada. O binário iria para a máquina do residente, sem controle central de tenant, kill switch nem log (D-O2).
- **Remote desktop:** continua fora. Não foi objeto de D-O2 e exige ADR própria.

## Consequências

- Positivas: agentes do PH passam a atuar em sistemas externos sem API, sob os mesmos controles de aprovação e auditoria do resto da plataforma.
- Riscos:
  - Superfície de ataque no contêiner do fork (já registrada em ADR-021).
  - A licença do fork é PolyForm Noncommercial 1.0.0 (ADR-021, item 2). Computer Use herda esse bloqueio para GA comercial até a licença comercial estar resolvida.
  - Captura de tela pode alcançar dados de terceiros (C5 e `G-CU-LEGAL`).
- Efeitos sobre outros documentos:
  - M40 D-8 e M42 D-11 deixam de ser exclusões. As specs desses módulos são atualizadas no lote delas.
  - `critico-consolidado.md` deve registrar `G-CU-SEC` e `G-CU-LEGAL` com estado `abierto`.

## Continua fora

- Remote desktop (qualquer build).
- Computer Use no cliente GestiaPH Escritorio (binário, runtime ou instalador).
- Marketplace, conectores Slack/Discord/Telegram e agentes CLI com acesso total ao host (ADR-021, item 6).
- Ações `HUMAN_ONLY` de ADR-019. Computer Use não as executa.

## Pendências

- `G-CU-SEC` (CSO + CTO): `abierto`.
- `G-CU-LEGAL` (Legal / asesor): `abierto`. Q-CU-1 `[PENDENTE-ASESOR]`.

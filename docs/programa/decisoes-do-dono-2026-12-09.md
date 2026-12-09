# Decisões do dono — 2026-12-09

Registro das decisões tomadas pelo dono do produto em 2026-12-09 e das regras usadas para resolver conflitos de fonte. Substitui todo `pendente CEO` correspondente nas specs.

## D-O1 — Brasil fora do sistema

- **Decisão:** o GestiaPH não atende o Brasil. Não há pacote, adaptador, país de dados nem roadmap para o Brasil.
- **Aplicação:** todo D-n "Brasil" marcado como `aceita` nas specs (M1–M4, M5–M7, M9, M19, M40–M49 e demais) vira decisão fechada com este registro como fonte. Nenhum texto de spec pode tratar o Brasil como "fase futura".
- **Não altera:** a arquitetura multi-país (`docs/architecture/multi-pais-nucleo-y-adaptadores.md`) continua. Colômbia é a única implementação. Outros países além da Colômbia seguem em D-J1, sem decisão aqui.

## D-O2 — Computer Use entra no escopo

- **Decisão:** o Computer Use é capacidade do sistema. Revoga as exclusões de:
  - M40 D-8 (Computer Use fora do módulo Escritório);
  - M42 D-11 (Computer Use fora do GAOS);
  - ADR-012 §45, ADR-013 §53 e ADR-021 §36 (exclusão de Computer Use). A revogação formal é feita por **ADR-023** (`docs/architecture/adr/ADR-023-computer-use.md`), que emenda essas três ADRs sem reescrevê-las.
- **Local de execução:** contêiner do fork OpenBot no servidor (ADR-021), não na máquina do residente nem no cliente GestiaPH Escritorio. Cliente não recebe binário de Computer Use.
- **Controles mínimos obrigatórios (todos os módulos que usam Computer Use devem referenciá-los):**
  1. Ação sensível (pagamento, firma, exclusão, envio externo, alteração de permissão) exige `ApprovalRequest` humano (ADR-019 §3). Nenhuma ação sensível é automática.
  2. Escopo por tenant: a sessão de Computer Use só enxerga o tenant da tarefa; sem acesso cruzado.
  3. Kill switch por tenant e global (M42) com efeito em até 60 s.
  4. Log de cada ação de tela (alvo, ação, hash da captura) em trilha imutável (M37).
  5. Sem captura de conteúdo de pessoas fora da tarefa; minimização de dados (Ley 1581, Q-n do asesor).
  6. Credenciais de sistemas externos nunca entram no contexto do agente; uso por cofre (M42).
- **Gates novos:** `G-CU-SEC` (threat model e revisão de sandbox, dono CSO + CTO) e `G-CU-LEGAL` (captura de tela e dados pessoais, dono Legal/asesor). Ambos bloqueiam uso em produção, não o desenho.
- **Status:** ADR-023 `accepted` por decisão do dono; implementação continua `bloqueada` até G-CU-SEC e G-CU-LEGAL fecharem.

## D-O3 — Conflitos de fonte: regra de resolução

Todo conflito registrado nas specs, nos programas ou nos gates é resolvido pela ordem abaixo. A resolução é registrada no registro de conflitos (`docs/programa/registro-conflitos.md`), com fonte vencedora e fonte perdedora.

1. Decisão do dono (este arquivo) vence qualquer outra fonte.
2. ADR `accepted` vence ADR `proposed`/`proposta`. Se o próprio ADR diz um status e o cabeçalho diz outro, o cabeçalho com data mais recente vale e o texto é corrigido.
3. Dossiê de gate datado vence a linha de `critico-consolidado.md`. Se não houver dossiê, vale o estado mais restritivo (`abierto`).
4. Documento de produto (`docs/product/`) vence debate (`docs/programa/debates/`, que é rascunho).
5. `catalogo-modulos.md` é a fonte de IDs de módulo. Colisão de ID: o catálogo é corrigido e o módulo que perde o ID recebe novo ID livre, com registro.
6. Conflito jurídico (prazos, horário, retenção, validade): adota-se a regra mais restritiva para o comportamento do produto até o asesor responder; a pergunta vai como `[PENDENTE-ASESOR]` com Q-n. Nenhum parecer jurídico é afirmado.
7. Conflito de contagem (vendors, IDs, linhas): corrige-se pela fonte primária, com a contagem recalculada.

## D-O4 — Defeitos de código

Conflitos entre spec e código (por exemplo `infra/mqtt/mosquitto.conf` com `allow_anonymous true` contra ADR-004; checksum e persistência Wompi em `apps/api/src/payments/wompi-routes.ts`) **não** são resolvidos editando o código nesta etapa. A spec fixa o comportamento exigido, e o defeito vira item de gate com dono. Correção de código depende de mandato separado.

## Escopo deste registro

- Não é aprovação de design de agentes. ADR-019 e a regra de agente como funcionário continuam as da spec M52.
- Não é parecer jurídico. Toda questão legal segue como `[PENDENTE-ASESOR]`.

## Decisões de gates (sessão de resolução com o dono)

Fonte: respostas do dono no formulário de gates. Riscos apontados ao dono antes da decisão ficam registrados em cada item.

- **G-TENANT:** `abierto`. Reabre a revisão completa. Fecha quando RLS, prefixo tenant em Redis e MQTT e merge blocker de CI estiverem todos fechados.
- **D-4 / G-PLATFORM-ADMIN:** separar roles de plataforma já em `support`, `finance` e `compliance`. Pendente: matriz de permissões por role (o dono ainda não enviou). Enquanto isso, o código atual (`platform_operator` único) não muda.
- **Produção da console `/platform`:** liberada com aceite de risco do dono. Pushback registrado: o gate pedia bloqueio até G-COMPLIANCE-AUDIT (Legal + CTO). Até a API ter um `EmailSender` de produção, a API não sobe em produção (`EmailProviderNotConfiguredError`), o que é bloqueio técnico separado.
- **G-STAGING:** ambiente `staging-gestiaph`, Compose espelho. Criar o host é trabalho fora do repo.
- **G-COMMS-EMAIL-SMS:** biblioteca de envio abstrata com provedor Gmail também em produção. Pushback registrado: Gmail/Google Workspace tem limites de envio e termos que não foram verificados para transacional em escala, e não há DPA por tenant. Pesquisa de referência (SES + Twilio) anexa ao registro. Pendente antes de código: doc oficial latest, linha no `stack-catalog.md`, aprovação de custo do CFO.
- **G-CU-SEC:** liberado com aceite de risco do dono. ADR-023 continua bloqueando produção até G-CU-LEGAL fechar.
- **G-CU-LEGAL:** enviado ao asesor. Bloqueia uso produtivo de Computer Use.
- **LF-44 (licença PolyForm/GPL/AGPL/ESLv2):** enviado ao asesor. Nenhuma dependência nessas licenças até parecer.
- **`[PENDENTE-ASESOR]`:** continuam abertos (G-LEGAL-OPS, G-LEGAL-COBRANZA, G-LEGAL-COMMS-HORARIO, G-COMMS-RETENCION, G-LEGAL-MKT, G-DPA-BIO, G-DPA-REC, G-CU-LEGAL, G-AGENT-OPS, LF-44). Parecer jurídico não é decidido por código nem por este registro.
- **LF-42:** fora do escopo desta sessão, a pedido do dono.
- **G-COMPLIANCE-AUDIT:** não decidido nesta sessão (depende de Legal + CTO).

## G-COMPLIANCE-AUDIT (M34): decisões do dono

- **D-9 / RN-11 (ISO e selos):** checklist nunca vira certificado. Proibido "ISO 27001/SOC2" enquanto não houver certificação real da GestiaPH. O dono aceita selo no futuro, somente com certificação real, sem data definida.
- **Q-4 (imutabilidade do `audit_log`):** hash encadeado por `coproperty_id`, papel de aplicação sem UPDATE/DELETE e trigger, no mesmo padrão do event store (ADR-024). WORM externo não é exigido para GA.
- **Q-6 (conflito de checklist):** soft. Registra abstenção e não bloqueia a pontuação até o asesor responder.
- **Status:** o gate continua aberto. Falta implementar `audit_log` (RN-5, hoje só spec: `apps/` não tem tabela nem hash), e o parecer do asesor sobre retenção (Q-2, Q-3) e copy final (Q-5).
- **Não decidido aqui:** retenção de 10 e 5 anos (Q-2) e base legal de `actor_id`/IP (Q-3) são de `[PENDENTE-ASESOR]`.

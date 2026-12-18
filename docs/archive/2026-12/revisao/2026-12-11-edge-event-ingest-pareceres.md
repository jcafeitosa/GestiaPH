# Pareceres independentes: ingestão de eventos da borda (PR #527)

Dois subagentes sonnet revisaram o diff do PR sem receber a conclusão da thread implementadora.

## Crítico (desenho) — APROVAR COM CONDIÇÕES
Condições do parecer e estado:
- Códigos estáveis de rejeição (`invalid_payload`, `tenant_mismatch`, `device_unknown`, `device_not_enrolled`): **feito**.
- Decisão sobre event_store/outbox: **registrada** no cabeçalho de `event-ingest.ts`. Telemetria de detecção fica em `edge_event`. Alertas virão na próxima fatia, a partir da linha gravada.
- Testes para dispositivo desativado, câmera conhecida e câmera desconhecida: **feitos**.
- Pendente para a fatia da rota/subscriber: a identidade vem só do certificado mTLS verificado; registrar isso como condição de merge daquela fatia. Também: política de conteúdo diferente para o mesmo `event_id` (hoje vence o primeiro) e persistir `camera_key` para reconciliar câmera desconhecida depois.

## QA — APROVAR COM CONDIÇÕES
Condições do parecer e estado:
- Testes de isolamento de tenant com verificação de linhas e de motivo: **feito** (tenant B não grava pelo dispositivo de A; o mesmo `event_id` em B é gravado sem virar duplicata de A).
- Placa em texto claro (`plate`, `plate_text`) e `plate_hash` em evento não-lpr recusados, sem linha gravada: **feito**. Teste positivo de lpr com hash: **feito**.
- Dispositivo pendente, desativado e desconhecido, com contagem de linhas: **feito**.
- Contagem de testes no documento anterior corrigida: a revisão anterior dizia 6 testes; são 3 puros e 4 de Postgres, que agora somam 46 testes em `src/edge/`.
- Pendente (PR seguinte): mutação dos filtros de `copropertyId` e do alvo de `onConflictDoNothing`, e mapeamento dos testes para T-n da spec M71 §5.1.

## Verificação local
- `src/edge/`: 46 passam, 0 falham, contra Postgres local como `gestiaph_owner`.
- `tsc --noEmit` em `apps/api`: ver saída do commit.

## Ressalva
Estes pareceres vieram de subagentes, mas não substituem a checagem de CI do head.

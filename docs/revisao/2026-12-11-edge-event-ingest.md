# Revisão: ingestão de eventos da borda (PR #527, P3 fatia 1)

Esta revisão foi escrita pela própria thread que implementou a fatia, a pedido do coordenador. Não é um parecer independente. Um parecer independente de crítico, QA e CISO deve ser feito antes do merge se o coordenador exigir.

## Escopo
`apps/api/src/edge/event-ingest.ts` e seus testes. Sem migração, sem rota HTTP, sem subscriber MQTT.

## CISO (segurança e isolamento)
- A identidade (`coproperty_id`, `device_id`) vem do chamador. Hoje o chamador ainda não existe. A próxima fatia deve preencher essa identidade **somente** a partir do certificado mTLS verificado, nunca do corpo da mensagem. Isso é condição para a rota ou o subscriber entrarem.
- Eventos com `plate` ou `plate_text` em texto claro são recusados antes de qualquer escrita. `plate_hash` só é aceito para `kind = lpr`.
- Dispositivo precisa estar `enrolled` na mesma copropriedade, senão a escrita é recusada. Um dispositivo `pending` ou `disabled` não publica.
- A escrita roda dentro de `withTenantContext`, sob FORCE RLS. O teste de tenant B tentando gravar com o dispositivo de A é recusado.
- Pendência: o tamanho máximo do corpo ainda não é limitado aqui. O limite deve ficar na rota (próxima fatia).

## Crítico (desenho)
- `ON CONFLICT (coproperty_id, event_id) DO NOTHING ... RETURNING` em vez de capturar erro de unique violation. Capturar o erro abortaria a transação no Postgres, e o `COMMIT` seguinte viraria rollback silencioso.
- Câmera desconhecida não rejeita o evento: `camera_id` fica nulo. Escolha deliberada, para não perder eventos por cadastro atrasado.
- `score` é gravado com `toFixed(3)` porque a coluna é `numeric(4,3)`.

## QA
- Testes puros (2): texto claro de placa recusado; certificado de outra copropriedade recusado.
- Testes de Postgres (4, como `gestiaph_owner`): armazenado uma vez; reentrega vira duplicata sem segunda linha; dispositivo pendente recusado; tenant B não grava com dispositivo de A.
- Resultado local: 6 passam.
- Pareamento (`edge pairing routes (HTTP, Postgres)`): falhou só no meu ambiente local, com violação de WITH CHECK. No CI, o job `API tests` do head 9440302b passou, e o check run completo está verde. Não é uma falha de CI deste PR.

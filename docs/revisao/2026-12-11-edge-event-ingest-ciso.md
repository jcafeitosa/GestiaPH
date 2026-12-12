# Revisão CISO: ingestão de eventos da borda (PR #527, P3 fatia 1)

Revisor: CISO (agente). Escopo: `apps/api/src/edge/event-ingest.ts`, testes, e a checagem de `event-contract.ts` que o ingest usa. Head revisado: `df1f08c8`.

## Veredito: APROVADO COM CONDIÇÕES (antes da rota ou do subscriber)

O desenho cumpre o que a fatia promete: a identidade vem de um parâmetro separado, não do corpo; a escrita passa por `withTenantContext` com FORCE RLS; dispositivo precisa estar `enrolled` na mesma copropiedad; placa em texto claro é recusada antes de qualquer escrita; `plate_hash` só para `kind = lpr`.

## Condições

1. **P2, faltou verificação explícita de ctx × certificado.** `ingestEdgeEvent` recebe `ctx` (tenant da transação) e `cert` (identidade) separados, e não compara os dois. Hoje a RLS barra a escrita de qualquer forma (o `WITH CHECK` exige `coproperty_id = app.coproperty_id`), mas a defesa deveria ser explícita e fail-closed: `if (ctx.copropertyId !== cert.coproperty_id) return rejected` antes de abrir a transação. Adicionar teste com ctx de B e certificado de A.
2. **Obrigatório antes da rota: identidade só do mTLS.** O chamador ainda não existe. A rota deve derivar `cert` do certificado verificado pelo terminador TLS, nunca do corpo ou de header. Também o limite de tamanho do corpo fica na rota.
3. **Explicar antes de dar por resolvido: falha de `WITH CHECK` local.** O review da thread diz que o teste de pareamento (`edge pairing routes`) falhou só localmente, com violação de `WITH CHECK`. Uma violação de RLS não é ruído de ambiente. Antes do merge, a causa precisa estar identificada (fixture com GUC errado, ou erro real de escopo no pareamento). Não aceito "passou no CI" sem a causa.
4. **Head e CI desatualizados no próprio review.** O documento cita CI verde no head `9440302b`. O head atual do PR é `df1f08c8`, e os 12 checks ainda estão na fila. Revalidar no head atual.

## Pontos verificados (sem achado)
- `event-contract.ts`: `device_id` e `coproperty_id` do corpo são comparados com o certificado (linhas 63 e 66), e UUIDs são validados antes.
- `plate` e `plate_text` recusados (linha 92), `plate_hash` só para `lpr` (linha 95).
- Duplicata por `ON CONFLICT (coproperty_id, event_id) DO NOTHING ... RETURNING`: correto, não aborta a transação.
- Câmera desconhecida grava com `camera_id` nulo: decisão aceita, sem vazamento entre tenants porque a busca de câmera filtra por copropiedad e dispositivo.

## Pendências fora deste PR
- Revogação de dispositivo entre a autenticação e o insert: janela pequena; a checagem de status ocorre na mesma transação, então é aceitável. Registrar como P3.
- Retenção e minimização de `snapshot_ref`: sujeitas a Habeas Data, marcadas [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente].

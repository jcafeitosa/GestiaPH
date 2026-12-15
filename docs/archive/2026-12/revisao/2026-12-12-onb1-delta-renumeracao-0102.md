# Delta de revisão, PR #524 (ONB-1), renumeração 0101 → 0102

- Head revisado: `b7a61719`. Escopo: só o delta de nome da migração, o caminho do teste e a referência na ADR-050. Não é uma revisão completa.
- Modelo: Claude Sonnet 5.5 em sessões separadas (fallback autorizado pelo CEO).

## QA (delta)

Veredito (somente este delta): **APROVADO**.

1. O rename não altera o SQL: `similarity index 100%`, conteúdo idêntico.
2. O caminho do teste (`onboarding-tenant-db.test.ts`, linha 438) aponta para `0102_platform_tenant_shell_hardening.sql`. A ADR-050 cita 0102; as linhas citadas (60, 26, 9) continuam válidas.
3. Journal: idx 102 logo após 101 (`0101_m52_staff_core`), tag igual ao nome do arquivo, `when` 1798004000000 > 1798003900000. Snapshot 0102 com `prevId` d82c2a33 (id do snapshot 0101 em main) e id novo 2f9861c5; só essas duas linhas mudam.
4. Sem bloqueio para QA neste delta. Não foi verificada colisão de número fora do diff; a fila de migração (`db:check-queue`) confirma uma entrada nova contra origin/main.

## CISO (delta, uma linha)

O rename 0101 → 0102 não muda conteúdo, controle nem risco aceito no ADR-050. O assinado continua valendo sem nova assinatura. A ressalva é só de referência: a assinatura cita o head `735c663a`, que foi superado, e as linhas citadas seguem válidas porque o SQL não mudou.

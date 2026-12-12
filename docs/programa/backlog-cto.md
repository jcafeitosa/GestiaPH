---
name: Backlog do CTO
description: Pendências técnicas registradas pelo CTO, com dono e estado
---

# Backlog do CTO

| Item | Estado | Dono | Nota |
|---|---|---|---|
| Web de residentes oferece 5 de 9 tipos de PQRS (faltam SUG, PAG, ASM, DAT). Resolver com o catálogo da tabela de PQRS. | aberto | Catálogos (depois da tabela pqrs_type, 0106 provisória) | Sem issue no GitHub, conforme decisão do CEO. |
| P3: confirmar no código do #597 que `AUDIT_CHAIN_HMAC_KEY` bloqueia o boot só quando `AUDIT_CHECKPOINT_URL` está definida. | aberto | SRE (código do #597) com CISO | Parecer: CISO aprovou o #655 (head c09860ed) em PR #673 (docs/revisao, ainda não na main). Não bloqueia a fila. |
| P2: tornar a suíte determinística em reuso de banco (G-TENANT e walkie). Um PR próprio, sem bloquear o #634. | aberto | QA, com CTO | Achado do CEO em 2026-12-12 sobre os dois testes que falharam com banco reaproveitado no #634. |
| P3: a asserção do G-TENANT é mais estrita que a política de RLS. Registrar sem mudar a RLS. | aberto | CTO, com CISO | Achado separado conforme o comentário #482. |
| P1: rotacionar a senha do banco de desenvolvimento (gestiaph_owner), sem imprimir o valor, e confirmar que nenhum segredo está em log. Não é produção. | aberto | SRE | Vazamento em saída de erro registrado pelo CEO em 2026-12-12. |

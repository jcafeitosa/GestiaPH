# Crítico (delta) — M24 fatia 1, PR #583, head 97450c42

Data: 2026-12-11. Revisor: crítico via scripts/ai/route.sh (NVIDIA NIM, modelo crítico da nuvem).

**Veredito:** APROVADO COM RESSALVAS  

**Achados:**  
- `apps/api/src/modules/proveedores/use-cases.test.ts:242`: testes R1 e R2 simulam corrida, mas usam chaves idempotência fixas e status estático; os ramos `idempotency_key_taken` e `stale_status` não são efetivamente exercitados em condições de verdadeira concorrência → testes vacuos, severidade: média.  
- `apps/api/src/security/critical-actions.ts:48-55`: 4 novas classificações correspondem ao risco real — `vendor.unblock` com `humanOnly` e `holdMode conditional` protege contra desbloqueio não-humano; `vendor.contract.create` com `amount_minor` dispara validação de valor mínimo. Correspondência de risco: alta, severidade: baixa.  
- `apps/api/db/schema.ts:101`: renumeração da migração M24 para `0101` sem conflitos de journal idx, alteração compatível, severidade: baixa.  

**Não conseguiu verificar:**  
- Comportamento em produção com múltiplos tenants simultâneos e races reais sobre `idempotency_key`.  
- Se a constraint `UNIQUE(idempotency_key)` foi aplicada corretamente na migração `0101_m24_vendors_contracts.sql`.  
- Execução real dos testes de corrida sob carga para confirmar se os ramos inativos são apenas decorrência de dados fixos ou de falha de cobertura.

## Verificação do achado de testes vacuosos (feita pelo líder)

Mutação temporária em apps/api/src/modules/proveedores/use-cases.ts (restaurada depois, sem commit do mutado):
- Replay de vendor (linha 152) desligado: T-7 vendor identical body FALHA.
- Replay de contract (linha 328) desligado: T-7 contract lost race FALHA.
- Replay concorrente do unblock desligado: T-15 FALHA.

Conclusão: os três ramos de corrida são cobertos por teste que falha quando o ramo é removido. O achado de vacuidade do parecer não se confirma; fica registrado como nota.

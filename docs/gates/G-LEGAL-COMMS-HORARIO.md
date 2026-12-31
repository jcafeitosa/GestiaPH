# Gate: G-LEGAL-COMMS-HORARIO — Horário de contato fora de cobrança (Ley 2300)

## Decisão de Produto

**Status:** `[PENDENTE-ASESOR]` — aguarda parecer do asesor jurídico.

### 1. Alcance da regra
- Arts. 3 e 4 da Ley 2300 aplicam-se por padrão à **cobrança** e ao **lembrete de expensas** (já definido em ADR-019).
- Para **outras categorias** (operativa, comercial, avisos), a extensão da janela horária depende de **dictamen legal** (G-LEGAL-COMMS-HORARIO).

### 2. Janela horária por canal
| Canal | Janela padrão | Observação |
|-------|--------------|-----------|
| **E-mail/SMS** (cobrança/lembrete) | Arts. 3–4 Ley 2300 | Padrão ADR-019 |
| **WhatsApp** (cobrança) | Igual a e-mail/SMS | Exige opt-in registrado (ADR-010) |
| **Outras categorias** | `[PENDENTE-ASESOR]` | Definir após parecer |

### 3. Exceção `crisis` (M6)
- Avisos de emergência (modo `crisis`) saem **fora da janela** horária.
- Requer: registro de justificativa + categoria definida + aprovador registrado.
- Até o dictamen de G-LEGAL-COMMS-HORARIO sobre outras categorias, a regra de `crisis` segue ADR-020 §7: sai fora da janela com registro de justificativa, categoria definida e aprovador registrado. Outras categorias permanecem bloqueadas fora da janela até parecer legal.

### 4. Consentimento por canal
- **Operativa** (PQRS, reservas, tarefas, incidentes, avisos legais do conjunto): respeita canal preferido, mas **nunca** cai em canal sem opt-in quando a lei exigir.
- **Comercial** (marketing, patrocínio M29): exige opt-in registrado. WhatsApp comercial bloqueado até ToS Meta revisado.


- (Consistência ADR-020 §7 confirmada: `crisis` sai fora da janela; a janela para categorias não-cobrança aguarda dictamen do asesor.)
### 5. Próximos passos
1. Legal advisor emite parecer sobre extensão da janela a categorias não-cobrança.
2. Após parecer: atualizar janela horária em todos os módulos afetados (M6, M15, M17, M19, M21, etc.).
3. Implementar validação de horário no consumer de `communications`.
4. Fechar gate: remover `[PENDENTE-ASESOR]` e documentar janela confirmada.

## Referências
- Ley 2300 arts. 3–4 (horário contato)
- ADR-019 (operación por agentes humanos residuales)
- ADR-020 §7 (horário.arts. 3 y 4 da Ley 2300)
- Dec CEO 11/12 — crisis e janela horária
- G-LEGAL-COMMS-HORARIO (gate aberto, `[PENDENTE-ASESOR]`)

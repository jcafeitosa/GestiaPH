# Registro de conflitos — LotCU (Computer Use, Brasil e aceite de ADR)

Escopo: decisões D-O1 (Brasil fora do sistema) e D-O2 (Computer Use no escopo, servidor). Regra de precedência: D-O3 de `decisoes-do-dono-2026-12-09.md`.

| ID | Arquivo:linha | Fontes em conflito | Regra D-O3 aplicada | Resolução | Status |
| --- | --- | --- | --- | --- | --- |
| CU-01 | docs/architecture/adr/ADR-023-computer-use.md | Computer Use sem ADR próprio | D-O2 | ADR-023 criado, `accepted`, com controles (ApprovalRequest, escopo por tenant, kill switch M42 ≤60 s, log imutável M37, minimização Ley 1581, credenciais fora do contexto) | resolvido |
| CU-02 | ADR-012 §45, ADR-013 §53, ADR-021 §36 | Exclusões de Computer Use no cliente | D-O2 | Emendas aditivas: Computer Use fora do cliente, só contêiner servidor | resolvido |
| CU-03 | ADR-006, ADR-007, ADR-008 (status) | Arquivo `proposed` vs índice `accepted` | D-O3(2): ADR accepted vence | `accepted` conforme `docs/programa/acta-adr-aceite-documental.md:19–21` (aceite CEO) | resolvido |
| CU-04 | ADR-020 | Status `accepted` sem decisão registrada | D-O3(2) | Corpo ajustado para `proposed` | resolvido |
| CU-05 | docs/architecture/adr/README.md | Índice desatualizado (ADR-018, ADR-021, ADR-023) | D-O3(2) | Índice reescrito; ADR-021 `accepted`; ADR-018 e ADR-023 incluídos | resolvido |
| CU-06 | multi-pais-nucleo-y-adaptadores.md; integracion-modulos-receitas-equipo.md; reanalisis-competencia-gaps-oportunidades-2026-12.md | Brasil como adaptador/escopo | D-O1 | Brasil removido; "fora do sistema (D-O1)" | resolvido |
| CU-07 | docs/product/modulo-cliente-escritorio.md:58 | Brasil como país de operação | D-O1 | Ajustado | resolvido |
| CU-08 | docs/programa/critico-consolidado.md:48 (G-DESKTOP-CLIENT) | "Computer Use en escopo" no cliente | D-O2 | "fuera del cliente (D-O2/ADR-023)" | resolvido |
| CU-09 | ADR-023 (gates) | Gates G-CU-SEC (CSO+CTO) e G-CU-LEGAL (Legal/asesor) | D-O2 | Gates abertos; G-CU-LEGAL depende de parecer | pendente-asesor |
| CU-10 | ADR-023 Q-CU-1 | Enquadramento legal do Computer Use no servidor | D-O3(6): mais restritivo + `[PENDENTE-ASESOR]` | Sem parecer; Q-CU-1 para o asesor | pendente-asesor |
| CU-11 | engineering/desktop-nightly-openbot-viabilidad.md; desktop-nightly-rebrand-corte-plan.md | Build cliente `gestiaph` com Computer Use | D-O2 | Mantido off no build cliente; consistente | resolvido |

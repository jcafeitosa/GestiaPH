# Decisão M1: anonimização de pessoa que saiu (2026-12-18)

Origem: decisão do dono, por voz, em 2026-12-18. Fecha o comportamento de D-M1-3 na [spec M1](../specs/modulos/M1-directorio.md).

> "se a pessoa sair, e nao deve nada, nao tem nenhuma pendencia com o condominio, o cadastro dela e anonimizado. E se ela tiver qualquer tipo de pendencia, o cadastro dela deve ficar completo inalterado. Porem, no status de desativado ou mudou-se. A gente nao vai apagar nenhuma informacao dessa pessoa."

**Base legal não confirmada.** A compatibilidade com a Ley 1581 de 2012 (conservar o cadastro completo de quem tem pendência, por quanto tempo, e o alcance da anonimização) ainda precisa de confirmação do asesor legal (Q-3). Este registro é decisão de produto, não parecer jurídico.

## Regra

| ID | Regra |
| --- | --- |
| ANON-1 | Só anonimiza quem já não tem vínculo vigente e não tem pendência com a copropiedad. |
| ANON-2 | Com vínculo ou pendência: 409 com todos os motivos, e nada muda. |
| ANON-3 | Anonimizar troca o nome por "Persona anonimizada" e o documento por `ANON-<id>`, e anula e-mail, telefone e `person.user_id`. |
| ANON-4 | Nenhuma linha é apagada. A conta de login e seus acessos não mudam: podem servir a outra copropiedad. |
| ANON-5 | Pendência que não pode ser atribuída com segurança conta como pendência da pessoa. |
| ANON-6 | Ação de `admin_ph`, com auditoria. Não há job automático. É irreversível. |

Inventário das fontes, com tabela e coluna: seção 5.1 da [spec M1](../specs/modulos/M1-directorio.md).

## Interpretações da implementação (revisáveis pelo dono)

| ID | Interpretação | Motivo |
| --- | --- | --- |
| ANON-I1 | Item da unidade com data posterior à saída não conta. | É do ocupante seguinte; sem esse corte, a cobrança mensal do novo morador impediria a anonimização. |
| ANON-I2 | Saldo a favor não aplicado conta como pendência. | É dinheiro em aberto entre a pessoa e o condomínio. |
| ANON-I3 | Multa conta sempre. | O sistema não registra o pagamento da multa. |
| ANON-I4 | Pessoa sem histórico de unidade não é anonimizada. | Sem unidade não há como conferir a cartera. |
| ANON-I5 | Papel operacional (administração, consejo, equipe) conta como vínculo; papel só de residente ou copropietario, não. | Nenhuma rota encerra o acesso de residente; bloquear por ele impediria toda pessoa com login. |

## Pendências

| ID | Pendência | Dono |
| --- | --- | --- |
| ANON-P1 | Base legal, prazo e alcance na Ley 1581 | Asesor CO |
| ANON-P2 | Status "desactivado" ou "se mudó": `person` não tem essa coluna. Criá-la exige número na fila de migrations e tela | SD |
| ANON-P3 | Nenhuma rota encerra `unit_membership` (M1-10). Até existir, a saída só é gravada direto no banco, e a rota recusa quase todos os casos | SD |
| ANON-P4 | O login com papel de residente mantém acesso à copropiedad depois da saída e da anonimização. Falta rota para encerrar `memberships` | SD, M2 |
| ANON-P5 | Tela no portal para a ação e para os motivos da recusa | SD |
| ANON-P6 | Mudança aprovada (M18) não tem rota de conclusão: bloqueia até o admin cancelar | SD, M18 |
| ANON-P7 | Nome e contato citados em outros registros (texto de PQRS, convites aceitos, entregas) não são alterados | Asesor CO, depois SD |

---
modulo: M54
estado: dominio
completude: 15
dono: DB
prioridade: P1
---

# M54 Cobranza compatible con Ley 2300: spec técnica (rascunho)

> **Estado auditado (2026-12-12):** `dominio` · 15% · P1 · dono DB — [índice único de módulos](../../modulos/README.md). Domínio de janelas/frequência; sem envio (depende M74) nem registro de contactos ligado. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Estado de preparação: `documentado`. Não é `pronto`: decisões CEO fechadas em 2026-12-10 (CEO delegado); decisões D-1 a D-4 de asesor seguem abertas.
Estado de evidência: `spec-only`.
Estende: M8 (cartera), M22 (gestión jurídica / cobranza), M6 (comunicaciones).

Gates:
- G-LEGAL-COBRANZA: `abierto` no registro canônico de gates. Bloqueia qualquer copy de cobranza e qualquer envio automático de mora.
- G-LEGAL-WHATSAPP: `abierto`. Bloqueia envio por WhatsApp.
- G-TENANT: `abierto`. Bloqueia GA de M8.

Fontes:
- Ley 2300 de 2023 (protección al consumidor, "Dejen de fregar"), texto oficial en [Función Pública, Gestor Normativo](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=213990).
- Análise de mercado: [oportunidades-concorrencia-2026-12.md](../../product/oportunidades-concorrencia-2026-12.md) (SmartPH declara cumprimento; gap G2 do reanálisis).
- Módulos: [M8](../modulos/M8-cartera.md), [M22](../modulos/M22-gestion-juridica.md), [M6](../modulos/M6-comunicaciones.md).

## 1. Escopo

Entra:
- Registro de cada contato de cobrança (canal, data, hora, destinatário, resultado) como evento imutável.
- Motor de regras de horário de contato por jurisdição (tabela `collection_contact_rules`, `country_code = 'CO'`), com bloqueio de envio fora da janela permitida.
- Limite de frequência de contatos por deudor e canal, configurável por regra.
- Plantillas de cobro aprovadas por Legal, com versão e vigência. Copy livre de cobrança fica bloqueado.
- Bloqueio automático de envio para deudor que informou acuerdo de pago, reclamo ou que solicitou no contactar (opt-out quando a lei o permitir, `[PENDENTE-ASESOR]`).
- Relatório de evidência de cobrança para o conselho e para a administradora.

Não entra: cálculo de intereses e topes de mora (M8 e asesor); cobrança judicial (M22); análise de score (M58).

Público: admin PH, administradora (cobrança delegada), asesor jurídico (leitura de evidência), residente deudor (recebe comunicação, não configura).

Jurisdição: `CO`. A regra de horário e frequência vem de tabela por país, nunca de constante no código.

Épica: sugestão E3 (M8) ou E6 (M22). `[PENDENTE-CEO]`.

## 2. Bloqueios

- G-LEGAL-COBRANZA: parecer do asesor sobre horários, dias, frequência, canais e conteúdo permitido. Sem isso, a regra fica em modo `pendiente` e o envio automático está desligado.
- G-LEGAL-WHATSAPP: canal WhatsApp só com parecer.
- G-TENANT: isolamento antes de qualquer dado de deudor em produção.

## 3. Atores e permissões

| Ação | Admin PH | Administradora | Asesor jurídico | Residente |
| --- | --- | --- | --- | --- |
| Editar regras de horário e frequência | ✖ | ✖ | ✔ (aprova) | ✖ |
| Aprovar plantilla de cobro | ✖ | ✖ | ✔ | ✖ |
| Enviar cobro dentro da janela | ✔ | ✔ própria cartera | ✖ | ✖ |
| Ver registro de contatos | ✔ | ✔ própria cartera | ✔ | ✖ |
| Ver próprio histórico de contatos | ✖ | ✖ | ✖ | ✔ (leitura de suas comunicações) |

## 4. Histórias e regras de negócio

- US-1: Como admin PH, quero que o sistema impeça envios de cobrança fora da janela permitida, para não expor o conjunto a reclamos.
- US-2: Como asesor, quero o registro completo de cada contato, para defender a cobrança ante queja ou SIC.
- US-3: Como residente, quero que a cobrança respeite meus horários e que eu possa registrar acuerdo de pago.
- RN-1: Nenhum envio de cobrança é gerado fora de `collection_contact_rules` vigente para `country_code` e canal. Regra ausente = envio bloqueado (fail closed).
- RN-2: Janela de contato, dias permitidos e frequência máxima são dados da regra, com fonte citada. Valores provisórios (Ley 2300, art. 3): L-V 7:00 a 19:00, sábado 8:00 a 15:00, sem domingo nem festivo, um contato por dia, e não mais de um canal por semana após contato direto. Visitas ao domicílio ou ao trabalho ficam proibidas (art. 6). **Fonte canônica única da janela de contato de cobranza (RF-121, reconciliação 2026-12-14):** os demais módulos (M8, M22, M6, M14, M44…) só referenciam esta regra e `collection_contact_rules` — não redefinem valores.
- RN-3: Cada tentativa, enviada ou bloqueada, gera `collection_contact_log` com motivo. Registros não são editáveis (append-only).
- RN-4: Quando existe acuerdo de pago vigente ou reclamo aberto, o envio automático de cobrança é suspenso para aquela unidade.
- RN-5: Plantilla sem aprovação vigente não pode ser usada. Versão usada é gravada no registro.
- RN-6: Copy de cobrança não contém ameaças, linguagem de descrédito nem menção a terceiros. Conteúdo validado por asesor `[PENDENTE-ASESOR]`.

## 5. Modelo de dados (planejado)

| Tabela | Colunas-chave | Tenant | PII | Observações |
| --- | --- | --- | --- | --- |
| `collection_contact_rules` | id, country_code, channel, weekday_window, time_window, max_per_week, valid_from, valid_to, approved_by | `coproperty_id` nulo = regra padrão do país | não | Única por (country_code, channel, valid_from) |
| `collection_templates` | id, coproperty_id, channel, body, version, status (`draft`/`approved`/`retired`), approved_by | sim | não | Versão imutável após aprovação |
| `collection_contact_log` | id, coproperty_id, unit_id, debtor_party_id, channel, template_version, attempted_at (timestamptz), outcome (`sent`/`blocked`/`failed`), block_reason | sim | sim (telefone, e-mail mascarados) | Append-only; índice (coproperty_id, attempted_at) |
| `collection_suspensions` | id, coproperty_id, unit_id, reason (`payment_agreement`/`claim`), starts_at, ends_at | sim | não | Consultada antes de cada envio |

Restrições: `UNIQUE (coproperty_id, unit_id, reason, starts_at)`. Sem `DELETE` na `collection_contact_log` (regra de banco).

Timezone de cálculo: `America/Bogota`, gravada em UTC.

## 6. API (planejada)

| Método | Caminho | Papel | Resposta / erros |
| --- | --- | --- | --- |
| GET | `/v1/cobranza/reglas?country=CO` | admin, asesor | 200 lista vigente |
| POST | `/v1/cobranza/plantillas` | admin | 201 `draft`; 422 se corpo viola RN-6 |
| POST | `/v1/cobranza/plantillas/:id/aprobar` | asesor | 200; 403 se não for asesor |
| POST | `/v1/cobranza/envios` | admin, administradora | 202; 409 `CONTACT_WINDOW_CLOSED`; 409 `SUSPENDED`; header `Idempotency-Key` obrigatório |
| GET | `/v1/cobranza/registro?unit_id=` | admin, asesor, administradora | 200 paginado |

Erros: `CONTACT_WINDOW_CLOSED`, `SUSPENDED`, `NO_APPROVED_TEMPLATE`, `RULE_MISSING`.

## 7. Eventos

- `collection.contact.attempted` (produtor: motor de cobrança; consumidores: M35 para auditoria, M37 para observabilidade). Payload: ids, canal, outcome, motivo. Sem PII. Entrega por outbox.
- `collection.suspension.changed` (produtor: M8 ao registrar acordo ou reclamo; consumidor: motor de envio).

## 8. Requisitos não funcionais

- Retenção do registro de contatos: `[PENDENTE-ASESOR]` (prazo de prescrição e de queja).
- Auditoria: todo bloqueio e envio é auditável por admin e asesor.
- Fuso: `America/Bogota`. Locale es-CO para copy.
- Performance: checagem de janela e suspensão em < 50 ms p95 por envio (meta, a validar).
- Sem envio em massa sem checagem por unidade.

## 9. Estado real no repo

- Não há regra de horário, registro de contatos nem plantillas de cobrança. Verificação: `grep -ri "2300" docs/` retorna só este documento e os de análise de mercado. Código: sem ocorrência de módulo de cobrança automática.
- Estado de M8: `spec-only` com fixture (ver [matriz spec × código](../../archive/2026-12/programa/matriz-spec-codigo-2026-12-10.md)).

## 10. Testes (planejados)

- T-1 (RN-1): envio fora da janela é bloqueado mesmo com `Idempotency-Key` nova.
- T-2 (RN-1): sem regra vigente para o país, o envio falha fechado.
- T-3 (RN-3): tentativa bloqueada gera linha no log com motivo; UPDATE/DELETE no log é negado pelo banco.
- T-4 (RN-4): unidade com acuerdo vigente não recebe envio automático; teste com dois tenants prova que a suspensão de um não afeta o outro.
- T-5 (RN-5): plantilla `draft` não pode ser enviada.
- T-6 (RN-6): corpo com termo proibido retorna 422.
- T-7 (tenant): consulta de registro com `coproperty_id` de outro tenant retorna 404, não lista vazia.

## 11. Debate e decisões

Debate de 15 papéis: **registrado por escrito pelo CEO delegado em 2026-12-10** (não é uma sessão com os 15 agentes; a posição de cada papel é recomendação, não voto). Revisão do asesor pendente para os pontos de Legal.

| Papel | Ponto de partida |
| --- | --- |
| CEO | Decidir se cobrança automática entra antes de parecer legal. Recomendação: não. |
| CTO | Motor de regras como dado, não código. Fail closed. |
| SD / SA | Log append-only e particionado por mês. |
| DP | Mascarar PII no log. Retenção `[PENDENTE-ASESOR]`. |
| CPO | Diferencial contra SmartPH: prova de conformidade, não só declaração. |
| CFO | Cobrança compatível reduz risco de devolução de cartera; custo de implantação baixo. |
| COO | Operação precisa de fila de envio com visibilidade. |
| CMO / CCO / CCS / CSO | Copy e canais dependem do parecer. Sem impacto em aquisição até lá. |
| CHRO | Sem impacto. |
| Legal | Parecer obrigatório sobre horários, frequência, canais e copy. Abertos D-1 a D-4. |
| Crítico | Risco: dar por "conforme" algo que o asesor não aprovou. Mitigação: estado `pendiente` padrão. |

Decisões:

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Janela de contato: L-V 7:00 a 19:00; sábado 8:00 a 15:00; sem domingo nem festivo; no máximo um contato por dia | Ley 2300, art. 3 (texto oficial, [Normograma DIAN](https://normograma.dian.gov.co/dian/compilacion/docs/ley_2300_2023.htm)) | **resolvido provisoriamente** (CEO delegado, 2026-12-10). Fora da janela só com autorização expressa posterior ao contrato (art. 3, parágrafo). Confirmação formal: `[PENDENTE-ASESOR]` |
| D-2 | Opt-out e prevalência de acordo de pagamento | Ley 2300, art. 3 e art. 5, par. 2 | **resolvido provisoriamente**: opt-out respeitado a qualquer momento; acordo de pagamento vigente suspende a cobrança automática (RN-4). Confirmação: `[PENDENTE-ASESOR]` |
| D-3 | Canal WhatsApp para cobrança | Ley 2300, art. 2 (só canais que o consumidor autoriza, informados antes) | **resolvido provisoriamente**: WhatsApp só com autorização prévia e registrada por canal. Sem autorização, bloqueado. Confirmação: `[PENDENTE-ASESOR]` |
| D-4 | Retenção do registro de contatos | Lei 1581/2012 (finalidade) e prazo de prescrição | **resolvido provisoriamente**: conservar 5 anos desde o último movimento da obligação. Prazo a confirmar: `[PENDENTE-ASESOR]` |
| D-5 | Entra cobrança automática ou só manual no GA | Produto | aceita CEO (delegado, 2026-12-10): no GA só cobrança manual dentro da janela; automática depois do parecer de D-1 a D-3 |

Objeções do Crítico: C-1 (ver seção 11, linha Crítico).

## 12. Perguntas abertas

- Q-1 (asesor, não bloqueante): confirmar que a Ley 2300 se aplica às cuotas de administración (relação regida pela Ley 675) e que a administradora que cobra em nome do conjunto está sujeita às mesmas janelas. Enquanto isso, o sistema aplica as janelas por padrão (conservador). `[PENDENTE-ASESOR]`
- Q-2 (asesor): quando um deudor pode pedir que não seja contactado, e qual é o efeito sobre a administradora?
- Q-3 (CEO): cobrança automática entra no GA ou só cobrança manual com checagem? (D-5)

## 13. Riscos e dependências

1. Dependência de parecer legal; sem ele o módulo não sai de `documentado`.
2. Mudança de regra pela autoridade ou pelo legislador: mitigada por tabela versionada.
3. Erro de horário por fuso: mitigado por `America/Bogota` e testes de borda.
4. Vazamento de PII no log: mitigado por mascaramento e testes de tenant.
5. Expectativa comercial de "cobrança automática total" antes do parecer.

## 14. Fora de escopo

- Cobrança judicial e processos: M22 (sem recorte de fase; ver M22).
- Cálculo de mora e topes: M8 e asesor.
- Score de morosidade: M58.
- Outros países: fora do escopo desta fase (D-O1 e pacote de país futuro).

## 15. Backlog (proposto)

| ID | Tarefa | Épica | Gate |
| --- | --- | --- | --- |
| M54-1 | Parecer asesor sobre D-1 a D-4 | — | G-LEGAL-COBRANZA |
| M54-2 | Modelo de `collection_contact_rules` e seed CO em modo `pendiente` | E3 | G-TENANT |
| M54-3 | Log append-only e testes T-3, T-7 | E3 | G-TENANT |
| M54-4 | Motor de envio com fail closed (T-1, T-2) | E3 | G-LEGAL-COBRANZA |
| M54-5 | Plantillas com aprovação e versão (T-5, T-6) | E6 | G-LEGAL-COBRANZA |
| M54-6 | Relatório de evidência para conselho e asesor | E6 | G-OBS-DASHBOARD |

## Matriz de partes, aceite e testes (frente C, 2026-12-12)

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente deudor | não ser fustigado; pagar/acordar | janela Ley 2300, opt-out quando a lei permitir, histórico próprio, acordo suspende envio | pagar ou acordar; informar reclamo | próprio histórico de contatos | acordo de pago, reclamo | cuota do condomínio no app (D20) | SAC (D21)/PQRS/SIC |
| Residente em dia | não subsidiar mora alheia | cobrança eficaz e legal | cuota em dia | agregado de cartera, sem nome de deudor | assembleia (política) | cuota (D20) | SAC/assembleia |
| Admin PH / administradora | recuperar cartera sem risco legal | enviar dentro da janela com plantilla aprovada | fail closed sem regra; log append-only; nunca copy livre | registro da própria cartera | envio dentro da regra | custo da operação | apontar regra/plantilla vencida |
| Asesor jurídico | defesa ante queja/SIC | aprovar regras e plantillas; evidência completa | parecer G-LEGAL-COBRANZA antes de envio automático | registro completo | regras, plantillas, valores da janela | — (honorário via condomínio) | — |
| Consejo | evidência sem exposição de deudor | relatório de evidência agregado | não expor nomes | relatório agregado | política com asesor | — | assembleia |
| Plataforma (GestiaPH) | motor reutilizável por país | — | D6 Baileys com opt-in/ritmo/fallback se WhatsApp; D21 registro no SAC; voz transcrita | métricas sem PII | — | custo da operação | — |

### Aceite e testes numerados

US-M54-1 admin envia cobro só dentro da janela vigente. **Aceite:** fora da janela, sem regra ou com acordo/reclamo vigente, nenhum envio sai e a tentativa fica registrada com motivo; plantilla sem aprovação vigente nunca é usada.

- T-M54-1 fora da janela bloqueado mesmo com Idempotency-Key nova (= T-1 da §10).
- T-M54-2 sem regra vigente, fail closed (= T-2).
- T-M54-3 log append-only: UPDATE/DELETE negado pelo banco (= T-3).
- T-M54-4 acordo vigente suspende envio; cross-tenant não vaza suspensão (= T-4).
- T-M54-5 plantilla `draft` não envia; termo proibido retorna 422 (= T-5/T-6).
- T-M54-6 cross-tenant no registro retorna 404 (= T-7); seed es-CO: regra CO em modo `pendiente` e contato demo sem PII real.

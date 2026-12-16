# M76 SG-SST — Checklist de Ingresso e Retiro (Issue #422)

**Base legal:** Decreto 1072 de 2015 (subrogado por Decreto 223/2026 e Decreto 234/2026) e Resolução 1843 de 2025.  
**Consulta:** 2026-12-16 na Función Pública e Ministério da Saúde (Colômbia).  
**Legal obligation:** aguarda asesor SST.

## 1. Exame médico ocupacional — três momentos

| Momento | Finalidade | Campos obrigatórios (sem diagnóstico) | Fonte |
|---|---|---|---|
| **Ingresso** | Avaliar aptidão do aspirante antes do início das atividades | `exam_kind: entry`; `fitness_status: fit|fit_with_restrictions|unfit|pending`; `performed_on`; `expires_on`; `provider_name`; `certificate_document_id` (somente certificado de aptidão) | Resolução 1843/2025 art. 5; Decreto 1072/2015 art. 485 |
| **Periódico** | Vigiar a saúde durante o contrato de trabalho | `exam_kind: periodic`; mesmos campos do ingresso; `performed_on` e `expires_on` atualizados | Resolução 1843/2025 art. 6 |
| **Retiro** | Avaliar aptidão após incapacidade ou fim do contrato | `exam_kind: exit|post_disability`; `fitness_status`; `performed_on`; `expires_on`; `provider_name`; `certificate_document_id` | Resolução 1843/2025 art. 7 |

**Regra RN-2 (design da especificação):** Nenhum campo de diagnóstico, observação clínica ou anexo de história clínica é armazenado. O payload da API rejeita `clinical_data_forbidden`. Apenas `fitness_status` enum (`fit|fit_with_restrictions|unfit|pending`) é aceito.

## 2. Checklist — Campos por momento

### Ingresso (novo colaborador)

- [ ] `exam_kind` = `entry`
- [ ] `fitness_status` preenchido com valor do enum RN-2 (sem diagnóstico)
- [ ] `performed_on` com data (fuso America/Bogota)
- [ ] `expires_on` com data de validade (padrão: 12 meses a partir de `performed_on`, conforme faixa/risco `[PENDENTE-ASESOR]`)
- [ ] `provider_name` preenchido (empresa/prestador credenciado)
- [ ] `certificate_document_id` — UUID pointing to M16 document (certificado de aptidão); **obrigatório** para status `done`
- [ ] `person_id` (M52) vinculado ao registro
- [ ] Registro criado com `validation_status: pending_specialist` (aguarda validação do especialista SST)

### Periódico (em curso de contrato)

- [ ] `exam_kind` = `periodic`
- [ ] `fitness_status` atualizado (mantém enum RN-2, sem diagnóstico)
- [ ] `performed_on` data da aplicação
- [ ] `expires_on` data de validade atualizada
- [ ] `provider_name` preenchido
- [ ] `certificate_document_id` atualizado (M16)
- [ ] Se `fitness_status` mudar para `unfit` ou `fit_with_restrictions`, acionar RN-7 (investigação/SST)

### Retiro (fim do contrato ou pós-incapacidade)

- [ ] `exam_kind` = `exit|post_disability`
- [ ] `fitness_status` preenchido (enum RN-2, sem diagnóstico)
- [ ] `performed_on` data da aplicação
- [ ] `expires_on` — se for `post_disability`, data de reavaliação
- [ ] `provider_name` preenchido
- [ ] `certificate_document_id` (M16) — certificado de aptidão ao retorno
- [ ] Se houver lesão → escala para humano nomeado (RN-7); reporte à ARL quando aplicável
- [ ] Registro fechado com `closed_by` (admin_ph ou responsável SST) e `closed_at`

## 3. RN-3: Padrões mínimos por jurisdição

- Os padrões mínimos de exame, prazos, limiares de comitê e periodicidades **são dados por jurisdição** (`country_code` + fonte + vigência), **nunca constantes no código**.
- Valor sem fonte validada fica `[PENDENTE-ASESOR]` e a UI o rotula como "pendente de validação do especialista SST".
- **Ação:** Quando o módulo M76 for implementado, a configuração por faixa de tamanho/risco virá de uma tabela de parâmetros (não hardcoded). Fonte: Resolução 0312/2019 e normativas regionais.

## 4. RN-5: Vencimento gera alerta

- Vencimento de exame gera evento M73 e lembrete via M74/D6.
- Alertas: 60 dias, 30 dias, 15 dias antes do vencimento.
- O lembrete respeita opt-in e horário permitido (Ley 2300) via M74/D6.
- **Checklist:** Verificar se `expires_on` está preenchido; se sim, evento M73 dispara automaticamente.

## 5. RN-8: Fato SST nunca gera punição automática

- Exame vencido, ausência em capacitação ou incidente **nunca** gera desconto, ponto negativo ou sanção disciplinar automática.
- Qualquer consequência disciplinar segue o catálogo de faltas (M52) com devido processo legal.
- **Checklist:** Garantir que o registro SST não tenha campo que acione punição automática em M52.

## 6. RN-9: Acesso a dados de saúde (PII)

- Dado individual de saúde/estado é visível somente para:
  - `admin_ph` autorizado
  - O próprio `colaborador` (seu próprio registro)
  - O `especialista SST` no escopo contratado
- Consejo e administradora L1 veem **apenas agregado** (contagens e vencimentos), não dados por pessoa (Ley 1581, ligação M77).
- **Checklist:** A API `GET /v1/sst/my-records` retorna apenas o registro do próprio colaborador; acesso cross-role retorna 403.

## 7. Checklist de implementação (T-testable)

| ID | Requisito | Teste esperado | Fonte |
|---|---|---|---|
| T-1 | API `POST /v1/sst/medical-exam-statuses` rejeita payload com campo de diagnóstico | `422 clinical_data_forbidden` | RN-2, M76 spec §9 |
| T-2 | API `GET /v1/sst/my-records` retorna apenas o registro do próprio colaborador (cross-role = 403) | Status 403 ao pedir outro person_id | RN-9, M76 spec §9 |
| T-3 | Vencimento em 60/30/15 dias gera evento M73 e lembrete M74/D6 | Evento aparece na fila M73; lembrete no semáforo | RN-5, M76 spec §5 |
| T-4 | Item do plano SST só fecha com evidência M16 (`evidence_required`) | `422 evidence_required` ao tentar fechar sem documento | RN-4, M76 spec §4 |
| T-5 | OT de altura/elétrica de contratado sem `contractor_compliance` vigente retorna `409 contractor_compliance_expired` | Bloqueio no `POST /v1/m11/ot`s | RN-6, M76 spec §2 |
| T-6 | Exame com `fitness_status` = `unfit` ou `fit_with_restrictions` dispara investigação RN-7 | Registro marcado para investigação SST | RN-7, M76 spec §8 |
| T-7 | Dado de saúde individual não aparece no painel do consejo (apenas agregado) | Painel mostra contagens/Vencimentos, não person_id + detalhe | RN-9, M76 spec §2 |
| T-8 | Nenhum campo de diagnóstico é persistido no banco (audit check) | `pg_dump` ou query: 0 hits por "diagnóstico" na tabela sst_medical_exam_status | RN-2, valida spec |

## 8. Referências oficiais (consulta 2026-12-16)

- **Decreto 1072 de 2015** (Subrogado por Decreto 223 de 2026 e Decreto 234 de 2026) — Estructura mínima de SST em Colombia. Función Pública. https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=72173
- **Resolução 1843 de 2025** (Ministerio de Trabajo y Economía Solidaria) — Exámenes médicos ocupacionales. Derogou a Resolução 2346 de 2007. http://www.minsalud.gov.co/Ministerio/Institucional/Procesos%20y%20procedimientos/GTHG02.pdf (consultado 16/12/2026)
- **Resolução 0312 de 2019** (Ministerio de Salud y Protección Social) — Normativas de riesgo y condiciones de trabalho. https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=...
- **Ley 2300 de 2023** — Protección al consumidor en cobranza (para horário de lembretes via M74/D6). https://normograma.dian.gov.co/dian//compilacion/docs/ley_2300_2023.htm
- **Superintendência FAQ — Vigilância Privada** — https://www.supervigilancia.gov.co/preguntas-frecuentes-supervigilancia (para contexto de empresa de segurança)

---
**Próximo passo:** Aguardar parecer do asesor SST antes de implementar qualquer regra de validação ou campo no módulo M76. Issue #422 bloqueada até validação do especialista.

**Etiquetada como:** `blocked: blocked por dono:fde <evidência>: aguarda parecer SST sobre RN-2 (sem diagnóstico), RN-3 (padrões por jurisdição), RN-5 (alertas 60/30/15) e RN-9 (acesso a dados de saúde).`

---
title: Runbook — incidente de privacidade (Ley 1581)
status: draft
locale: pt-BR
owner: DPO/encarregado + CISO
nfr: notificação à SIC imediata após a confirmação; meta interna de decisão documentada em 72 h
links: M34, M33, G-SAC-TIER
---

# Runbook: incidente de privacidade (Ley 1581 de 2012)

Cobre incidentes que afetam dados pessoais tratados pelo GestiaPH ou pelos clientes (copropiedades e administradoras),
incluindo suspeita de vazamento entre tenants. Prosa em pt-BR; os textos que saem para titulares e autoridades ficam em
es-CO, como o resto da comunicação com o cliente.

Revisão jurídica pendente: os prazos e o canal da SIC neste runbook são o procedimento operacional mínimo e **não
substituem** parecer do Legal nem a regulação vigente da Superintendencia de Industria y Comercio (SIC).

## 1. Objetivo

1. Conter e registrar um incidente de privacidade com evidência preservada.
2. Decidir e documentar a notificação à SIC e aos titulares.
3. Aprender com o incidente sem repetir a exposição.

## 2. Definições e classificação

**Incidente de privacidade:** qualquer evento confirmado ou suspeito que leve a destruição, perda, alteração, acesso ou
divulgação não autorizada de dados pessoais (Ley 1581, art. 17–18; Decreto 1377 de 2013, registro de incidentes).

| Classe | Exemplos | Ação inicial |
| --- | --- | --- |
| S1 — suspeita | alerta de acesso anômalo, e-mail enviado ao destinatário errado, log com PII inesperada | Triagem em 15 min; não comunicar ainda; preservar evidência |
| S2 — confirmado com risco | vazamento entre tenants, credencial comprometida com acesso a dados, perda de backup com PII | P0; conter; avaliar notificação |
| S3 — confirmado sem risco | dado já público, cópia interna sem acesso, erro corrigido antes de qualquer leitura | Registrar; encerrar com parecer |

Sem classificação, o incidente é tratado como **S2** (fail-closed).

## 3. Papéis e donos

| Papel | Quem | Responsabilidade |
| --- | --- | --- |
| Encarregado/DPO | dpo@gestiaph.co | Decide a notificação com Legal; mantém o registro de incidentes |
| CISO | ciso@gestiaph.co | Contenção técnica, evidência, parecer de risco |
| CTO / Eng lead | eng-oncall@gestiaph.co | Correção, rollback, postmortem técnico |
| Legal | legal@gestiaph.co | Enquadramento legal, texto à SIC e aos titulares |
| Ops on-call | roster SAC-L0 (P0 24×7) | Detecção, abertura do ticket, acionamento |
| CS/CPO | cpo@gestiaph.co | Comunicação ao cliente L1/L2 afetado |

O canal único de incidente é o ticket `INC-PRIV-YYYYMMDD-NN` no SAC-L0; P0 usa o roster 24×7 de
[runbook-sac-l0.md](runbook-sac-l0.md).

## 4. Relógio de notificação

> **Aguarda asesor (Legal):** as metas abaixo são operacionais e internas. Não estão validadas como prazos legais. Só o parecer do asesor/Legal pode confirmá-las ou alterá-las.

O relógio começa em **T0 = primeira detecção registrada** (hora UTC no ticket). Cada marco é registrado com hora real e
responsável; horários estimados não contam.

| Marco | Meta operacional | Evidência |
| --- | --- | --- |
| T0 | detecção registrada | Ticket aberto com hora e fonte do alerta |
| T0 + 15 min | triagem e classe S1/S2/S3 | Classificação no ticket |
| T0 + 1 h | contenção inicial (revogar acesso, isolar, rotacionar segredo) | Ação e hora no ticket; evento M34 |
| T0 + 24 h | parecer de risco do CISO + enquadramento do Legal | Parecer anexado |
| T0 + 72 h | decisão documentada: notificar ou não, com justificativa | Decisão assinada no ticket |

Regras do relógio:

- A meta de 72 h é **interna e mais restritiva** que o mínimo legal; ela não autoriza esperar quando o risco já está
  confirmado. Confirmado risco a titulares, a notificação à SIC e aos titulares é imediata, pelo canal oficial.
- O prazo legal não é substituído por este runbook: Ley 1581/2012, Decreto 1377/2013 e regulação da SIC prevalecem.
- Atraso no relógio exige justificativa escrita no ticket e comunicação ao CEO.

## 5. Fluxo

```mermaid
flowchart TD
  D[Detecção: alerta, SAC, auditoria] --> T[Ticket INC-PRIV + T0]
  T --> G{Triagem 15 min}
  G -->|S3| R[Registrar e encerrar com parecer]
  G -->|S1/S2| C[Contenção 1 h + evidência]
  C --> A[Parecer CISO + Legal 24 h]
  A --> Q{Risco a titulares?}
  Q -->|Sim| N[Notificar SIC + titulares]
  Q -->|Não| J[Decisão documentada 72 h]
  N --> P[Postmortem + ações]
  J --> P
  R --> P
```

## 6. Contenção e evidência

1. **Não destruir evidência:** não apagar logs, não editar o ticket, não “testar” com dados reais.
2. Revogar sessão/token comprometido, suspender a credencial e, se necessário, o break-glass (M34).
3. Exportar a evidência mínima para um cofre de acesso restrito: logs, ids, hash SHA-256 dos arquivos exportados.
4. Cruzar com a cadeia de auditoria M34 (`audit_log`) e com `event_store`; divergência de hash é incidente S2.
5. Nunca copiar PII para o ticket, chat ou e-mail; usar ids e referências.

## 7. Matriz de decisão de notificação

| Pergunta | Se sim |
| --- | --- |
| Houve acesso, divulgação, perda ou alteração não autorizada? | S2 no mínimo |
| Os dados identificam titulares (documento, contato, unidade)? | Avaliação prioritária |
| Há dados sensíveis (saúde, biometria, financeiro, menores)? | Notificar salvo parecer contrário do Legal |
| O risco de dano ao titular é real? | Notificar SIC e titulares |
| Só um tenant foi afetado? | Notificar o cliente L1/L2 pelo CS no mesmo dia |

A ausência de notificação exige parecer do Legal com a razão concreta, arquivado no ticket.

## 8. Plantilla de notificação (es-CO)

> Uso externo: preencher com o Legal antes de enviar. Nunca incluir nome de titular em cópia aberta.

**Para a SIC / para o titular:**

> Asunto: Notificación de incidente de seguridad de la información con datos personales
>
> Señores: [SIC / titular]
>
> De conformidad con la Ley 1581 de 2012 y el Decreto 1377 de 2013, GestiaPH informa un incidente que afectó datos personales tratados por [GestiaPH / la administración cliente ___].
>
> - Fecha de detección: [AAAA-MM-DD HH:mm UTC]
> - Naturaleza del incidente: [acceso no autorizado / pérdida / alteración / divulgación]
> - Categorías de datos afectados: [identificación, contacto, unidad, financiero, otro]
> - Número aproximado de titulares afectados: [n]
> - Medidas adoptadas: [contención, revocación, rotación de credenciales]
> - Riesgo identificado: [descripción breve]
> - Medidas para el titular: [cambio de contraseña, vigilancia de correo, contacto]
> - Canal de atención: [correo / teléfono / SAC]
>
> Encarregado de tratamiento: [nombre, correo, teléfono]

## 9. Comunicação interna

- Ticket único no SAC-L0 (P0/P1) com linha do tempo.
- Status page/banner só se houve indisponibilidade ou exposição ampla ([status-page-publica-gestiaph.md](status-page-publica-gestiaph.md)).
- Comunicação ao cliente afetado: CS/CPO, com o texto revisado pelo Legal.
- Nunca atribuir culpa a uma pessoa nem inventar causa antes do postmortem.

## 10. Tabletop

Cadência **semestral** (primeiro em 2026-03, a confirmar) e depois de qualquer S2 real. 90 minutos, com DPO, CISO, CTO,
Legal, Ops e CS.

Roteiro:

1. Cenário: token de suporte vazado lê tickets de outro conjunto por 2 h.
2. A equipe abre o ticket, classifica, contém, preserva evidência e decide notificar.
3. O Legal redige a notificação com a plantilla da seção 8.
4. Debrief: o que falhou, dono, prazo, e se o relógio da seção 4 foi cumprido.

Evidência do tabletop: ata com participantes, tempos medidos, decisões e ações abertas. Sem ata, o tabletop não conta
como feito (mesmo critério do drill P0).

## 11. Registro e retenção

- O registro de incidentes do encarregado guarda: ticket, classe, linha do tempo, parecer, decisão, notificação enviada
  (ou parecer de não envio), postmortem.
- Retenção sugerida: 5 anos, alinhada à guarda legal do país e à retenção do audit log; a confirmar com o Legal.
- O ticket não guarda PII; os anexos ficam no cofre com hash.

## 12. Checklist rápido

- [ ] Ticket `INC-PRIV` aberto com T0 e fonte
- [ ] Classe S1/S2/S3 em 15 min (S2 por padrão)
- [ ] Contenção em 1 h e evidência com hash
- [ ] Parecer CISO + Legal em 24 h
- [ ] Decisão de notificação documentada em 72 h
- [ ] Si notificar: SIC + titulares + cliente afetado
- [ ] Postmortem com ações, dono e prazo
- [ ] Registro do encarregado atualizado

## Referências

- [Política de Tratamento de Dados Personales (provisória)](../legal/politica-tratamiento-datos-personales.md)
- [Runbook SAC-L0](runbook-sac-l0.md)
- [Crisis PH GAP-23](playbook-comunicacion-crisis-ph.md) (CR-05 fuga de datos)
- [Cadeia de auditoria M34](audit-chain-custodia.md)
- [Status page](status-page-publica-gestiaph.md)

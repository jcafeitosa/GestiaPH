# Processo da Vigilância Privada em Conjuntos Residenciais (Colômbia)

**Fonte legal:** Decreto-Lei 356 de 1994 (Estatuto de Vigilância e Segurança Privada) e **Resolución** 2946 de 2010.  
**Consulta:** 2026-12-16 na Superintendência de Vigilância e Segurança Privada (Supervigilancia.gov.co).

## 1. Licença obrigatória

- A empresa de vigilância **precisa de licença expedida pela Superintendência de Vigilância e Segurança Privada**.
- Empresas **sem licença** geram multa de 20 a 40 salários mínimos legais mensais (Resolución 2946 de 2010, art. 3°).
- Verificação: página da Superintendência → "serviços autorizados" → lista de empresas com licença vigente.

## 2. Requisitos para obtenção da licença

| Requisito | Detalhe |
|---|---|
| Autorização para verificação de antecedentes judiciais | Sócios e pessoas envolvidas no trâmite da licença |
| Balances financeiros | Demonstração da capacidade financeira |
| Póliza de Responsabilidade Civil Extracontractual | Apólices que amparem o risco do serviço |
| Outro(s) requisito(s) | Conforme edital da Superintendência |

## 3. Obrigações da empresa de vigilância

1. **Cumprir normas trabalhistas** — salários, prestações sociais, segurança social do pessoal operacional.
2. **Desenvolver mecanismos de controle interno** — para prevenir incumprimentos nas normas laborais.
3. **Respeitar direitos fundamentais** — a atividade de vigilância deve respeitar liberdades da comunidade; não pode assumir condutas reservadas à força pública (inspeção corporal, requisições pessoais).

## 4. No contrato com o condomínio (conjunto residencial)

O que o sistema deve registrar:

| Campo | Obrigatório | Fonte |
|---|---|---|
| **Nome da empresa** | Sim | Licença Superintendência |
| **Número da licença** | Sim | Expedida pela Superintendência |
| **Validade da licença** | Sim | Até 10 anos (art. 85 do DL 356/1994, modificado por art. 83 do DL 2106/2019); 5 anos para serviços especiais/comunitários |
| **Turnos de vigilância** | Sim | Registrado por turno (matutino, vespertino, noturno) |
| **Pessoal alocado** | Sim | `staff_id` por ronda/turno |
| **Botão pânico / alerta** | Sim | Registro automático + notificação push ao coordenador (sem despacho policial automático) |
| **Rondas** | Sim | Checkpoints com hora, porta, turno; QR/NFC opcional (após piloto M12) |
| **Incidentes** | Sim | Tipo, hora, porta, turno, testemunhas, severidade; ligação a PQRS-M5 se aplicar |
| **CCTV / integrações M12** | Referência | Inventário de câmaras (marca, canal, URL snapshot on-prem); eventos OEM → incidente sugerido |
| **Retenção de vídeos** | Por política do condomínio | Política por conjunto + Habeas Data; não é default do código |

## 5. Regra de ouro para o sistema GestiaPH

> **GestiaPH não é central de alarmas certificada** nem grava video em tempo real obrigatório.  
> O sistema **documenta e coordena**: registra incidentes, rondas, pânico e correlaciona com eventos M12 (IoT/acesso OEM).  
> A **obrigação legal** = "aguarda asesor" — o parecer do asesor jurídico é necessário antes de fixar qualquer regra de retenção, opt-in ou dado pessoal no fluxo.

## 6. Referências

- **Resolución 2946 de 2010** — Superintendência de Vigilância e Segurança Privada. Consulta: 2026-12-16. Disponível em: https://www.supervigilancia.gov.co/web/content/19187?download=true
- **Decreto-Ley 356 de 1994** — Estatuto de Vigilância e Segurança Privada. Art. 3°, 74, 85. Consulta: 2026-12-16. Disponível em: http://www.secretariasenado.gov.co/senado/basedoc/decreto_0356_1994_pr001.html
- **Superintendência FAQ** — Perguntas frequentes sobre vigilância privada. https://www.supervigilancia.gov.co/preguntas-frecuentes-supervigilancia
- **Circular Externa 01/2010** — Diferença entre atividades de conserje e vigilância/s segurança privada. https://www.supervigilancia.gov.co/

---
**Próximo passo:** Aguardar parecer do asesor jurídico antes de implementar qualquer regra de validação de empresa de vigilância no sistema. Etiquetada como `blocked: blocked por dono:fde <evidência>: aguarda parecer jurídico sobre contrato e registro de vigilância privada em copropiedad colombiana`.

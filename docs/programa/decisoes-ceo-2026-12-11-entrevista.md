# Decisões do CEO — entrevista de 2026-12-11

Registro das decisões tomadas pelo CEO na entrevista de 2026-12-11, com as sugestões verificadas contra a evidência do repositório (dossiê revisado por juiz independente). Complementa [decisoes-ceo-2026-12-10.md](decisoes-ceo-2026-12-10.md); não o substitui.

Estado: **decidida** = decisão do CEO registrada. **corrigida** = decisão ajustada após conferência com o registro canônico. **pendente** = depende de dono externo.

| Ref | Tema | Decisão | Estado | Dono da execução |
|---|---|---|---|---|
| P1 | Papel `superadmin` | Sem acesso genérico em rota; usar `platform_operator` e grants explícitos | decidida | CPO (matriz de papéis) |
| P3 | Papel `vigilancia` | CTO entrega RBAC e migração; QA testa papéis e isolamento | decidida | CTO, QA |
| P5 | Concessão de `platform_role_grant` | Depende de G-TENANT cumprido | decidida | CTO |
| P7 | Nome da rota do painel interno (DB-0) | `/plataforma` (código atual); atualizar a doc que cita `/platform` | decidida | CTO, CPO |
| P8 | ADR-032 e PR #124 (absorção do fork OpenBot) | Manter o fork; ADR-032 segue em revisão até reconciliar com ADR-026 | decidida | CEO, CTO, CISO na revisão |
| P9 | Papel `legal_external` | Só após contrato e delegação formal | decidida | CEO, cliente |
| P10 | Marketplace x M27 | M27 é parte do marketplace, não substituto | decidida | CCO, CPO |
| P12 | Recuperação de senha | Validar fluxo ponta a ponta e aprovar política e texto | decidida | CTO, CPO |
| P13 | PQRS-DAT | M5 registra a solicitação; M34 executa o direito em canal dedicado | decidida | CEO, CPO, asesor legal |
| P16 | Aviso urgente do conjunto | Administrador e presidente podem publicar; crise de segurança física só administrador | decidida | CEO, CPO, CTO (RBAC) |
| P17 | Relógio do dispositivo em autorização de visita | Hora UTC do servidor decide a expiração | decidida | CTO |
| P18 | Unidade monetária | COP inteiro (`amount_cop bigint`), sem centavos. Confirma M13 D-4 e M14 D-5 de 2026-12-10 | corrigida | CFO, CTO (migração do código que usa `*_cents`) |
| P21 | Persistência do OpenBot | Dados PH ficam na plataforma via API; banco isolado só para estado operacional do agente, após aprovação | decidida | CEO, CTO, asesor legal |
| P22 | Autenticação do agente OpenBot | Identidade de vida curta e escopada por tenant; sem PAT de longa duração | decidida | CEO, CTO, Legal no gate |
| P23 | Retenção dos dados de uso dos widgets | `retention_policy` parametrizável, com expurgo suspenso até parecer; 24 meses não é decisão do repositório | corrigida | asesor legal (prazo), CTO (retenção técnica) |
| P27 | IVA 19% e arredondamento half-up | Manter 19% half-up como provisório até validação tributária e de nota fiscal eletrônica | decidida | CFO, contador |

## Pendentes (dono externo)

Sem decisão nesta rodada: P2 (unlock de porta pelo supervisor), P4 e P20 (rotação de refresh token), P6 (M61 como tela do Comercial), P11 (escopo documental de advogado e contador), P14 (papel `legal_tenant`), P15 (crise física e opt-out), P19 (fonte do MRR), P24 (prescrição 5 e 10 anos), P25 (cláusula de encarregado), P26 (regras `[PENDENTE-ASESOR]` de M3 e M5), P28 (gates sem linha canônica), P29 (SMTP transacional da plataforma).

## Regra de vínculo profissional (2026-12-11)

- Qualquer cliente pode convidar o próprio advogado ou contador. O convite sai pela plataforma, que orienta o cadastro.
- O profissional só acessa a plataforma após cadastro completo.
- Ao concluir o cadastro, fica vinculado a quem o convidou como responsável e entra no marketplace.
- O cliente pode trocar de profissional a qualquer momento, sem prejuízo para o profissional, que continua na base.
- O histórico de responsáveis por período é preservado, porque o escopo do dashboard depende dele.

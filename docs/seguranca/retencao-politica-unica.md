# Política única de retenção e gate de dados pessoais reais (RF-027 #314, RF-149 #421)

Decisão do coordenador/CTO de 2026-12-14, com base no parecer interno do Opus, até o parecer do
asesor jurídico externo. Este documento é a política única: substitui os prazos soltos que viviam
em código (12 meses / 5 anos do antigo `retention.ts`) e a proposta de 90 dias de visitante como
número fixo. Nenhum número abaixo é prazo legal: os números finais (10/5 anos ou outros) entram
somente por parecer, como linhas de configuração.

## Regras

1. **Purga automática desligada por padrão.** Toda linha de `retention_policy` nasce com
   `purge_enabled = false`.
2. **Nenhum prazo legal fixo no código.** O período mora na tabela `retention_policy`, uma linha
   por (país, categoria): base legal, `period_months`, gatilho, ação e legal hold.
   `period_months` NULL significa *não purgar* (fail-closed): sem linha, sem período, sem base
   legal, com legal hold ou com a purga desligada, nada é purgado.
3. **Sem DELETE físico em tabela transacional.** Uma purga elegível anonimiza
   (`anonymize`) ou tritura a chave do dado (`crypto_shred`) — a linha fica, sem os campos
   pessoais — e grava um registro auditável `purge.executed` no `audit_log` (M34 RN-6), com
   categoria, contagem e referência da base legal, sem conteúdo. Isso resolve o conflito
   RN-6 de M34 (evento de purga) versus D-3 (sem DELETE).
4. **Categorias pendentes nascem não executáveis.** `security_audit` (trilha encadeada M34)
   fica com ação `none` até o desenho M34-7 permitir anonimizar sem quebrar a cadeia;
   `visitor_log` e `staff_member` têm executor próprio como follow-up. Nessas categorias o
   executor se recusa (fail-closed), mesmo com um período configurado por engano.

Categorias configuradas hoje (todas sem período, migração 0152):

| Categoria | Gatilho | Ação | Estado |
| --- | --- | --- | --- |
| `access_auth_log` | idade do registro | `anonymize` | executor ativo (anonimiza `user_id`, `ip_address`, `details`; linha fica) |
| `security_audit` | idade do registro | `none` | pendente M34-7 |
| `visitor_log` | idade do check-out | `anonymize` | follow-up (função SQL manual existente não é ligada ao período da política neste PR) |
| `staff_member` | revisão manual | `crypto_shred` | follow-up |

O código que decide é `apps/api/src/compliance/retention.ts` (puro) e o que executa é
`retention-store.ts`. A linha é escrita só pela conexão owner (migração/seed/operação após o
parecer); `gestiaph_app` só lê.

## Biometria (posição única, #392)

- **Visitante e reconhecimento facial: fora do sistema.** Nenhum template biométrico de visitante ou de residente é coletado, armazenado ou processado pela GestiaPH (M16 D-18, aceita por delegação 2026-12-10; M21 RN-12 desligada por padrão até G-DPA-BIO).
- **Staff (huella de marcação): divergência aberta.** M39 RN-6 prevê plantilla preferencialmente no dispositivo do empregador/OEM, com a GestiaPH recebendo só o evento de marcação, e huella só após o gate 4 (M39 D-12); isso tensiona o «fora do sistema» da D-18. Até decisão `[PENDENTE-CSO]` + `[PENDENTE-ASESOR]` (base legal sob política do empregador, retenção de plantilla Q-1/D-4), nenhuma plantilla entra em banco/API da GestiaPH e o intake real segue bloqueado pelo gate abaixo.

## Gate de dados pessoais reais (#421)

Enquanto o parecer não chega, o registro de visitante (`POST /v1/porteria/visits`) e a criação de
colaborador (`POST /v1/workforce/staff`) ficam bloqueados para dados reais em produção:
`503 personal_data_intake_disabled`, sem gravar nada. A chave é dupla e fail-closed:

- `REAL_PERSONAL_DATA_ENABLED=1` no ambiente, **e**
- `coproperties.real_personal_data_enabled = true` para o conjunto (padrão `false`; tenant novo
  nasce bloqueado).

Sem as duas, bloqueia — inclusive valor não reconhecido da flag e tenant sem linha. Em
desenvolvimento/teste, dados sintéticos continuam liberados, com minimização: documento do
visitante é opcional (documento enviado continua exigindo formato válido e segue o RN-1 no
caminho real), foto nunca é coletada (campo recusado), e o documento do colaborador já era
opcional. `REAL_PERSONAL_DATA_ENABLED=0` bloqueia até em desenvolvimento.

Habilitar depois do parecer: registrar a base legal em `retention_policy` por categoria e ligar
`purge_enabled` só onde houver executor; para o intake, ligar a env flag e o switch do conjunto
pela conexão owner. Os dois movimentos são decisões do asesor, não deste código.

## Matriz de partes

| Parte | Interesses | Direitos | Deveres | Vê / decide / contesta |
| --- | --- | --- | --- | --- |
| Titular (visitante, colaborador, residente) | Não ter dado pessoal retido além do necessário | Informação, acesso, correção e supressão (Ley 1581) — exercício via o responsável | Veracidade mínima do que entrega na portaria | Vê avisos de privacidade; contesta o conjunto |
| Conjunto / administradora (responsável) | Operar portaria e equipe sem guardar dado sem base | Definir com o asesor os prazos e ligar as chaves | Responder pelos direitos do titular; não ligar o gate sem parecer | Decide via asesor; contesta à GestiaPH |
| GestiaPH (encargada) | Plataforma operável sem prazo inventado em código | Recusar-se a tratar dado real sem as duas chaves | Fail-closed por padrão, minimização, auditoria da purga | Vê só metadados operacionais; não decide prazo |
| Assessor jurídico | Parecer sobre bases e prazos por categoria | — | Datar e referenciar cada linha de política habilitada | Decide os números; o código só os registra |
| Portaria / RH do conjunto | Registrar entrada e colaborador sem fricção indevida | — | Não coletar foto nem documento fora do fluxo gateado | Vê o bloqueio 503 e a orientação em es-CO |

## Referências

- Código: `apps/api/src/compliance/retention.ts`, `retention-store.ts`, `personal-data-gate.ts`
- Migração 0152 `0152_retention_policy_gate.sql`; fila em
  `docs/engineering/banco-de-dados/fila-migrations.md`
- M34 (`docs/specs/modulos/M34-compliance.md` RN-6/RN-7/D-2), M3 RN-9 (proposta original de
  90 dias, substituída como número fixo por esta política)

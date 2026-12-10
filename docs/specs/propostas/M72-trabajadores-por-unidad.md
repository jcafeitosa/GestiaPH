# M72 Control de trabajadores por unidad: especificação técnica (proposta)

Estado de preparação: `documentado` (proposta). Não é `pronto`: decisões `D-n` abertas e pareceres jurídicos marcados.
Estado de evidência: `spec-only`. O parser de documento e a regra de entrada do M3 já existem no código (`packages/contracts/src/id-document`, `apps/api/src/modules/operations/visitor-policy.ts`); nada aqui está implementado.
Estende: M3 (portería), M1 (directorio e unidades), M2 (roles), M6 (comunicaciones), M43 e M24 (proveedores). Separado de M52 (equipo operativo do próprio condomínio).
Decisões de origem: pedido de Julio Cezar (2026-12-10), via coordenador como CEO delegado. **Todas as decisões deste documento são revogáveis por Julio.**
ID: M72 (próximo livre na main em 2026-12-10; confirmar no catálogo antes do merge).

## 1. Escopo

Trabalhadores que prestam serviço a **uma unidade**: empregada doméstica, obreiros de reforma, técnicos, cuidadores, professores particulares. O residente (ou proprietário) da unidade pede a autorização pela plataforma web ou pelo app. A portaria valida a entrada lendo a cédula (parser do M3) e conferindo com a autorização vigente.

Fora de escopo: pessoal do próprio condomínio (M52), proveedores contratados pela administração (M24, M43), visitantes eventuais (M3 visitas), mudanças (M18).

## 2. Atores e permissões

| Ator | Pode |
| --- | --- |
| Residente ou proprietário (com vínculo à unidade) | Pedir autorização para a sua unidade, ver, renovar e revogar as suas, receber notificações |
| `ADMIN_PH` | Aprovar ou rejeitar quando o modo é "pela administração"; revogar qualquer autorização com motivo; configurar o modo e os limites |
| `PORTERIA` | Consultar a autorização vigente, registrar entrada e saída, registrar exceção com motivo |
| `STAFF`, `DIRECTOR` | Leitura, sem alterar |

O pedido só é aceito se existir o vínculo usuário→unidade (`person.user_id` e `unit_membership`, M1). Sem esse vínculo o endpoint responde 403, nunca aceita `unit_id` do body sem validar.

## 3. Regras de negócio

- RN-1 Pedido: nome completo, tipo e número de documento, tipo de serviço, período (`valid_from`, `valid_to`), dias da semana, janela horária e observações. A data final máxima é parametrizável por copropiedad (D-2).
- RN-2 Aprovação conforme a regra do condomínio, configurável: `auto` (aprovada ao pedir) ou `admin` (fica `requested` até a administração decidir). O modo vigente é gravado na autorização no momento do pedido.
- RN-3 Revogação pelo residente a qualquer momento, com efeito imediato na portaria. A administração também pode revogar, com motivo.
- RN-4 Entrada: a portaria lê a cédula no dispositivo (PDF417 ou MRZ) e envia só os campos mínimos; o sistema busca o trabalhador pelo HMAC do número do documento e procura autorização `approved` para a data e hora atuais, no fuso da copropiedad (America/Bogota), dentro do dia da semana e da janela horária. Se o trabalhador tem autorização em várias unidades, a portaria escolhe a unidade ou o trabalhador a declara; cada unidade tem a sua autorização e o seu histórico.
- RN-5 Fora do período, do dia ou da janela: entrada bloqueada com motivo (`not_authorized`, `outside_period`, `outside_window`, `revoked`, `expired`). Exceção só pela portaria, com motivo obrigatório e aviso ao residente (D-4).
- RN-6 Registro de entrada e saída em log append-only, com leitor usado (cédula, manual), `client_event_id` para idempotência offline e o usuário da portaria. Saída automática ao fim da janela mais tolerância (D-5).
- RN-7 Notificação ao residente em cada entrada, saída e exceção, pelo envelope de eventos (ADR-020) consumido pelo M6, respeitando a janela de contato.
- RN-8 Trabalhador de proveedor: `supplier_id` opcional (M24 e M43). Se informado, a autorização exige o vínculo ativo com o proveedor e herda a revogação do proveedor.
- RN-9 Privacidade: o payload bruto da leitura (PDF417, MRZ, QR) nunca sai do dispositivo: o cliente faz o parse e envia só os campos mínimos (tipo, número, nomes, leitor); a API recusa com 400 `invalid_field` qualquer campo fora do esquema, em especial `raw`, `rh`, `minutiae`, `birth_date`, `blood_type` e `photo`. Persistem-se só o tipo e o número do documento, cifrados com AES-256-GCM (AAD = coproperty_id + id da linha + nome da coluna, chave por tenant embrulhada por chave mestra, `key_version`) e um blind index HMAC-SHA256 por tenant para busca e lista negra; e os nomes. Data de nascimento não é guardada nem aceita. Tipo sanguíneo, RH e biometria nunca são lidos nem guardados. Nas listas, o número aparece só com os últimos 4 dígitos. Aviso de privacidade na portaria e no pedido [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]. Sem consulta externa à Registraduría ou a terceiros. Revisão do CISO: `docs/seguranca/revisao-privacidade-m3-porteria.md`.
- RN-10 Seguridad social: ARL e afiliação como informação opcional do trabalhador (indicador, sem bloquear por padrão), por haver obrigação do contratante e não do condomínio [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente].

## 4. Modelo de dados (proposto; migração a alocar pelo CTO)

Todas as tabelas com `coproperty_id`, `FORCE RLS` e a política `<tabela>_tenant_isolation` como no resto do produto.

- `worker`: `id`, `coproperty_id`, `document_type`, `document_hmac` (único por copropiedad), `document_enc`, `first_name`, `second_name`, `first_surname`, `second_surname`, `arl_affiliated` bool null, `created_at`.
- `worker_authorization`: `id`, `coproperty_id`, `unit_id` (FK composta para `unit(id, coproperty_id)`), `worker_id`, `requested_by_user_id`, `service_type`, `valid_from`, `valid_to`, `weekdays` (smallint, máscara), `window_start`, `window_end`, `approval_mode`, `status` (`requested`, `approved`, `rejected`, `revoked`, `expired`), `decided_by`, `decided_at`, `revoked_by`, `revoked_at`, `revoke_reason`, `supplier_id` null, `notes`.
- `worker_access_event` (append-only, só SELECT e INSERT): `id`, `coproperty_id`, `authorization_id` null, `worker_id`, `kind` (`entry`, `exit`, `denied`, `override`), `reason`, `reader`, `client_event_id` único por copropiedad, `recorded_by`, `occurred_at`.
- `coproperty_worker_settings`: `coproperty_id`, `approval_mode`, `max_validity_days`, `exit_grace_minutes`, `timezone`.

## 5. API (es-CO nas mensagens, rotas em inglês)

- `POST /v1/worker-authorizations` (residente), `GET` (próprias; staff vê todas), `POST /:id/approve|reject` (`ADMIN_PH`), `POST /:id/revoke` (residente da unidade ou `ADMIN_PH`).
- `POST /v1/porteria/worker-check` (valida documento lido contra autorizações vigentes, sem registrar), `POST /v1/porteria/worker-entries` e `.../worker-exits` (registram, idempotentes por `client_event_id`), `POST .../worker-overrides` (exceção com motivo).
- Eventos: `access.worker_authorization.requested.v1`, `.approved.v1`, `.revoked.v1`, `access.worker_visit.entered.v1`, `.exited.v1`, `.denied.v1` no event store (ADR-024).

## 6. Decisões pendentes (D-n), com a recomendação adotada [DECIDIDO-CEO 2026-12-10, revogável]

| ID | Tema | Recomendação adotada |
| --- | --- | --- |
| D-1 | Modo de aprovação por padrão | `auto` para trabalhadores recorrentes de uma unidade; `admin` configurável por copropiedad |
| D-2 | Validade máxima da autorização | 90 dias, renovável pelo residente; parametrizável |
| D-3 | Trabalhador com várias unidades | Uma autorização por unidade, um só cadastro `worker` por copropiedad |
| D-4 | Exceção fora do período | Só a portaria, com motivo, e o residente é avisado na hora |
| D-5 | Saída automática | 60 minutos após o fim da janela, marcada como `auto_exit` |
| D-6 | Foto do trabalhador | Não guardar foto no MVP desta fatia; reavaliar com o CISO |
| D-7 | Retenção dos dados pessoais | 90 dias após a última saída (último evento de acesso), configurável por copropriedade entre 30 e 180 dias; valor fora da faixa é recusado. Vencido o prazo, um job anula nome, número cifrado e blind index e mantém a linha anônima (unidade e horários) para estatística. Visita ligada a incidente aberto (M21) fica retida até o fechamento. Backups com retenção máxima de 35 dias [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]; a SIC não fixa prazo numérico, então 90 dias é critério de necessidade e minimização, não prazo legal |

## 7. Gates e dependências

G-TENANT (RLS e teste cross-tenant), vínculo usuário→unidade do M1, migração do CTO, revisão de privacidade do CISO (parser e retenção), M6 para as notificações, ADR-020 para os eventos.

## 8. Testes exigidos

Unitários: janela de dia da semana e hora no fuso de Bogotá, passagem de meia-noite, expiração, revogação imediata, máquina de estados. Integração com Postgres: pedido só com vínculo à unidade, aprovação por modo, trabalhador com duas unidades, entrada idempotente por `client_event_id`, log append-only. Cross-tenant: a copropiedad B não lê nem altera `worker`, `worker_authorization` nem `worker_access_event` da A. Privacidade: nenhuma resposta, log ou erro contém RH, biometria ou o documento em claro.

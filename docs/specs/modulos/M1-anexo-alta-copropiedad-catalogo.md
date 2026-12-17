
modulo: M1
estado: auditado
completude: 100
--- Alta de copropiedad com vínculo ativo — anexo do M1 (catálogo definido em M52 §5.2) — V1

Status: contrato documental local para revisão independente; decisões do dono e2199/e2266. Sem implementação, migração, backfill ou acesso a banco nesta etapa.

## Objetivo

Permitir que um usuário `director` autorizado de uma empresa administradora (L1) crie uma copropiedad real (L2), a associe àquela empresa em estado `ACTIVE` e materialize, atomicamente, os dois equipos e doze roles iniciais definidos pelo M52. Ao concluir, a copropiedad existe e pode ser selecionada como tenant; o vínculo ativo já satisfaz as regras atuais de membership. Falha em qualquer etapa não deixa copropiedad, vínculo ou catálogo parcialmente criado. Repetir a mesma operação lógica não cria duplicatas nem altera registros preexistentes.

Esta entrega é separada do onboarding da empresa administradora: não cria nem verifica empresa, NIT, contrato SaaS, usuário owner, convites, unidades, personas, coeficientes, carga CSV/Excel, configuração Wompi ou checklist de implantação. Não é o cadastro de diretório B2B M28 nem traspaso M31.

## Base e distinção do estado atual

- M1 é o dono do cadastro L2 e do vínculo L1–L2: `docs/specs/modulos/M1-directorio.md` e `docs/product/modulo-empresa-administradora.md`.
- M52 especifica os catálogos `operativo` e `administrativo_conjunto` e seus roles iniciais: `docs/specs/modulos/M52-equipo-operativo.md` §5.2. Esta spec somente consome esses 2 equipos e 12 roles; não implementa pessoal, escala, cobertura ou avaliação.
- `coproperties` e `coproperty_management` existem. O vínculo já aceita `ACTIVE`; `coproperty_management` não pode ser inserido por `gestiaph_app`, e `owner-write.ts` é explicitamente restrito a testes/seed. Logo, não existe hoje fluxo de produto que crie a copropiedad e o vínculo ativo. `PENDING_ONBOARDING` não é substituto: a migration 0085 exige vínculo `ACTIVE` para inserir membership.
- Esta candidata foi reaplicada sobre a `main` fixada em `e7e48f630bf5aa1b36541677d891be16795ece28` (base verificada em 2026-12-12); menções a uma branch divergente pertencem a uma revisão anterior e não descrevem esta candidata.
- Registro histórico verificado em 2026-12-12: o PR #228 foi merged no commit `3e99f64258807767daeb22e98d1dafffc2ca1cb1`. Na base fixada estão versionados `apps/api/db/migrations/0101_m52_staff_core.sql` e `packages/contracts/src/staff.ts`, com o export `./staff`; isso comprova presença no repositório, não aplicação da migração em banco, execução de seed/backfill nem uma criação transacional de raiz L1. O `apps/api/src/app.ts` dessa base registra leitura `GET /v1/platform/coproperties`, não o fluxo de criação M1 + vínculo ativo descrito aqui; o PR #228 integrou o schema/contrato de pessoal M52, não essa operação.

## Atores e autorização

- Apenas um usuário autenticado com papel `director` e atribuição explícita, vigente e concedida pelo responsável verificado da própria administradora pode criar L2 para essa L1. O papel `director` sozinho não basta; a atribuição é limitada ao `management_company_id` do responsável que a concedeu.
- O servidor verifica identidade, estado ativo do responsável e atribuição revogável; o cliente não escolhe ator, empresa ou atribuição, e IDs/GUC enviados não são prova.
- Sem sessão: `401`; sessão sem atribuição válida à L1: `403` genérico, sem confirmar existência de empresa ou copropiedad. `admin_ph` não cria L2. A plataforma não concede/revoga diretores no fluxo ordinário; sua atuação limita-se à nomeação inicial do responsável e recuperação, com comprovação, MFA, aprovação independente e auditoria.
- A rota de criação de tenant raiz não exige `X-Coproperty-Id`: a nova copropiedad ainda não existe para ser contexto ativo. Não criar membership ou convite L2 automaticamente; o vínculo L1–L2 ACTIVE não concede acesso de usuário à nova copropiedad.
- A decisão e2199 define o responsável verificado da administradora como autoridade para conceder/revogar diretores da própria L1; e2266 determina que Compliance da plataforma, sob delegação formal, aprove somente nomeação inicial e recuperação. O aprovador deve ter identidade distinta do solicitante e do nomeado, MFA e auditoria. É contrato futuro, não autorização implementada: não presumir grant individual de `platform_compliance` nem delegação vigente.

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Director da administradora (L1) | criar copropiedad real e selecionável | alta atômica com vínculo ACTIVE e catálogo base (2 equipos, 12 roles) | autorização L1 vigente; repetir operação não duplica | copropiedades da empresa | criar alta | assinatura (M60) | via SAC/contrato |
| Administradora (empresa) | carteira crescendo sem tenant órfão | vínculo ativo satisfaz membership | não criar empresa/NIT/contrato SaaS aqui | carteira | — | assinatura (M60) | via SAC/contrato |
| Consejo/residentes do novo conjunto | nascer com equipe e roles corretos | catálogo inicial imutável da V1 | completar unidades/coeficientes fora desta entrega | conjunto após alta | assembleia futura | cota futura (D20) | PQRS/SAC |
| Admin_ph do novo conjunto | tenant pronto p/ operar | selecionar copropiedad como tenant | sem catálogo parcial em falha | conjunto | operar | — | via administradora |
| Plataforma (GestiaPH) | alta idempotente e isolada | — | falha não deixa copropiedad/vínculo/catálogo parcial; RLS por tenant | métricas de alta | — | custo da operação | — |

## Concessão e revogação da atribuição L1

M1 descreve `director`, mas deixa pendentes suas ações de diretório (Q-5); M2 guarda papéis em `memberships(user_id, coproperty_id)` e documenta convite/remoção por `admin_ph` dentro de L2. O schema e o fluxo atual não apresentam uma atribuição de autoridade independente por L1 nem vínculo de responsável legal. Portanto, não há hoje fonte server-verificável para o responsável ou os diretores L1. e2199 resolveu quem deve exercer a autoridade de produto, não implementou esse registro.

O responsável da administradora L1, após verificação de identidade e comprovação de autoridade sobre a empresa, concede e revoga diretores exclusivamente da própria L1. A concessão/revogação pelo responsável exige MFA e auditoria; nomeação inicial e recuperação exigem comprovação, MFA, aprovação independente e trilha auditável. Não há autoconcessão: ninguém pode conceder a si próprio autoridade de responsável nem aprovar a própria nomeação/recuperação. A transferência preserva o responsável atualmente ativo até a ativação do sucessor; seu modelo de aprovação não foi decidido por e2199 e fica aberto abaixo, sem ampliar poderes da plataforma.

A plataforma atua somente na nomeação inicial do responsável e na recuperação, sob comprovação, MFA, aprovação independente e auditoria. Isso não confere à plataforma concessão/revogação cotidiana nem transforma `platform_operator` em autoridade automática. A decisão define o contrato, não prova que esses fluxos ou controles existam; devem ser especificados antes de implementação.

Concessão, revogação, nomeação, recuperação, transferência e criação precisam de auditoria L1 append-only sem PII direta, com referência opaca de ator/alvo, `management_company_id`, ação, resultado, timestamp, correlation/idempotency reference e identificador opaco da evidência. Não gravar e-mail, nome, NIT, documento, IP, credenciais, token, conteúdo documental ou payload livre; a referência opaca ainda pode ser dado pessoal e exige acesso/retention definidos por CISO/Legal. O `access_audit_log` exige `coproperty_id` e seu conjunto de ações é por copropiedad; não cobre nomeação nem criação da raiz L1. `platform_tenant_creation_audit` é append-only, mas cobre somente criação do shell (`account_id`, `management_company_id`, `actor_id`, timestamp), sem evidência, aprovação ou mudanças de autoridade; não basta como trilha desta decisão.
### Fontes e controles existentes versus lacunas

| Fonte/controle no repo | O que comprova hoje | Lacunas para e2199/e2266 |
|---|---|---|
| Better Auth: sessão resolvida para `user.id`, `emailVerified`, TOTP em `two_factor` (`apps/api/src/auth/auth.ts`, `apps/api/src/db/auth-schema.ts`; M2 RN-7/RN-10) | Identidade da conta autenticada, controle do e-mail e segundo fator quando configurado. | E-mail verificado não comprova identidade civil nem autoridade pela empresa. Não há fluxo L1 que exija esses controles em concessão, revogação, nomeação ou transferência. |
| `management_companies` (`apps/api/src/db/schema.ts`) | Entidade L1 com `id` e `legal_name`. | Não guarda NIT/representante verificado, responsável atual, prova ou aprovação. `memberships` e `roles[]` são por `coproperty_id`; `director` em uma copropiedad não é autoridade L1. |
| `platform_role_grant`, `Role.PLATFORM_COMPLIANCE` e `runAsPlatformRole` (`apps/api/src/auth/roles.ts`, `apps/api/src/db/schema.ts`, `apps/api/src/modules/platform/guard.ts`) | O código enumera `platform_compliance`, a constraint da tabela aceita o valor e o guard trata grants L0/MFA para seus fluxos. | Enum/constraint não provam grant ativo para uma pessoa nem delegação formal com escopo; as fontes citadas não implementam aprovação inicial/recuperação por Compliance. e2266 limita essa autoridade a esses dois fluxos, sem concessão cotidiana de diretores. |
| Onboarding M62 / `platform_create_tenant_shell` (`apps/api/src/modules/platform/onboarding.ts`, migration `0095_platform_tenant_shell.sql`) | Operador com grant e MFA cria shell L1 a partir do lead ganho; auditoria append-only do shell. | Nome do lead não é comprovação de autoridade; não nomeia responsável, verifica documentos ou separa solicitante/aprovador. A função usa a identidade em `app.user_id`, conforme ADR-036 opção A. |
| `access_audit_log` e `platform_tenant_creation_audit` | Logs append-only para seus escopos atuais. | O primeiro exige copropiedad; o segundo só registra shell. Nenhum é trilha completa para eventos de autoridade L1. |
| `coproperty_management` e `owner-write.ts` (`apps/api/db/migrations/0084_coproperty_management_link_birth.sql`) | Inserção de vínculo reservada ao owner; helpers owner-only estão bloqueados fora de teste/seed. `0085` condiciona membership a vínculo ACTIVE. | Não há primitiva de produção para a criação M1 + vínculo ACTIVE. Nem owner helper nem `platform_create_tenant_shell` implementam autorização de diretor L1. |

### Desenho mínimo recomendado (contrato documental, não implementação)

1. **Identidade e prova no servidor.** Em toda operação protegida, resolver o `user.id` da sessão Better Auth no servidor (sem confiar em `user_id` do request); exigir e-mail verificado e MFA válidos conforme o fluxo. A API consulta um registro de autoridade ativo para o par exato (`management_company_id`, `user.id`) e deriva a empresa desse registro. `management_company_id`, `user_id`, `X-Coproperty-Id` e GUC enviados pelo cliente nunca são prova. O registro lógico precisa guardar classe de autoridade (`responsable` ou `director`), estado, vigência e referência de evidência verificada; a autorização é checada no banco a cada mutação. Este registro ainda não existe.
2. **Nomeação inicial.** Um `platform_operator` autenticado com MFA abre uma solicitação pendente para uma empresa L1 existente, com referência a evidência revisada. Conforme e2266, uma identidade titular de `platform_compliance`, com grant e delegação formal vigentes para aprovar esta ação, confere a evidência e aprova; o sistema verifica essa autoridade no servidor. A identidade do aprovador é distinta tanto do solicitante quanto do nomeado, e a aprovação exige MFA e é auditada. O nomeado conclui cadastro com e-mail verificado e MFA; somente então a transação ativa o primeiro responsável. Enum/grant do papel, delegação e fluxo não são presumidos existentes; não há autoconcessão nem autoaprovação.
3. **Concessão/revogação cotidiana.** Só o responsável verificado e atualmente ativo daquela empresa, em sessão com MFA, pode conceder ou revogar a atribuição `director` dentro da própria L1. Concessão não pode ter o próprio ator como destinatário; revogação torna a atribuição inelegível assim que a transação confirma. A criação L2 consulta essa atribuição vigente no mesmo escopo L1. `admin_ph`, `director` sem atribuição L1 e qualquer operador de plataforma não podem conceder/revogar por este caminho.
4. **Transferência voluntária.** Recomendação: o responsável ativo inicia transferência para outra pessoa; o sucessor verifica a própria conta/MFA e aceita. Se ainda não for diretor da L1, a concessão de diretor é incluída na mesma transição autorizada. A plataforma não participa do fluxo cotidiano. A transação bloqueia a autoridade L1 atual, valida estado/versão, ativa o sucessor, encerra o mandato anterior e grava auditoria como uma única unidade; até o commit o responsável antigo permanece ativo, e rollback conserva seu estado. Não permitir auto-transferência nem intervalo observável sem responsável ativo.
5. **Recuperação.** Exclusiva da plataforma, com comprovação vigente, motivo categórico e solicitante autenticado com MFA. Conforme e2266, a aprovação cabe a identidade distinta titular de `platform_compliance`, com grant e delegação formal vigente verificáveis pelo servidor; essa aprovação também exige MFA e auditoria, e o aprovador é distinto do solicitante e do nomeado/sucessor. Reset de senha ou acesso ao e-mail, isoladamente, não prova autoridade empresarial. O responsável existente permanece ativo até o commit da recuperação; a contenção de suspeita de comprometimento permanece escolha aberta, sem desativar o último responsável antes do sucessor.
6. **Auditoria.** Cada mutação aprovada escreve o evento append-only na mesma transação do estado correspondente. Guardar somente referência opaca do ator e alvo, empresa, tipo/resultado da ação, referência opaca da prova e correlação; não copiar documentos ou PII direta ao log. Falha/negação pode usar canal de segurança separado, sem transformar uma transação abortada em sucesso. Acesso, pseudonimização e retenção dependem de CISO/Legal.

**Escolhas materiais ainda abertas (opções e recomendação):**

- **Prova de autoridade empresarial:** (A) certificado atual do registro empresarial/representação legal, ou equivalente oficial, para nomear representante; (B) mandato/poder documental para um delegado; (C) contrato/declaração comercial sem validação independente. Recomendo A e, quando houver delegado, B como complemento; Legal deve definir jurisdição, atualização, evidência digital aceitável e retenção. E-mail corporativo, login verificado e KYC de outro produto não bastam por si.
- **Aprovador independente (e2266):** decisão fechada: Compliance da plataforma com delegação formal aprova somente nomeação inicial e recuperação; identidade distinta de solicitante e nomeado, MFA e auditoria. Não escolher outro papel nem estender para concessões/revogações cotidianas. A decisão não prova que haja grant de `platform_compliance`, delegação vigente, escopo verificável ou fluxo implementado; isso precisa ser confirmado/construído, sem presumir quem concede a delegação.
- **Transferência voluntária:** (A) responsável atual autoriza e sucessor aceita (recomendado, menor privilégio e sem tornar a plataforma autoridade cotidiana); (B) exigir coaprovação de outro diretor L1, que requer criar e conceder esse poder e pode bloquear L1 sem outro diretor. A decisão e2199 não concede coaprovação a diretores; escolher antes de codificar.
- **Prova/recuperação sob suspeita de comprometimento:** (A) congelar mutações L1 enquanto se mantém o responsável registrado como ativo, liberando após sucessão aprovada (recomendado); (B) desativar a autoridade atual antes do sucessor, o que contraria a exigência de preservar o último responsável e não é recomendado.

### Política jurídica de provas, revalidação e retenção (e2302)
**e2749 — escopo futuro, sem efeito operacional:** autoriza somente incluir M52 no escopo futuro da assessoria jurídica; não constitui contratação ou assinatura de contrato/encargo, não autoriza o envio do brief ou a emissão de parecer, não aprova política jurídica nem designa/delega autoridade jurídica. e2266 (aprovação operacional de Compliance sob delegação) e ADR-036 B-prime/B' (gate técnico) permanecem independentes.

Ainda não há advogado/asesor legal designado, identidade jurídica configurada nem política aprovada. Portanto, esta spec não fixa evidências aceitas, prazos, intervalos de revalidação ou períodos de retenção, e nenhuma recomendação aqui equivale a aprovação jurídica. A política deve ser configurável por escopo e versionada antes de qualquer operação real que dependa de prova de autoridade L1.

- Cada versão publicada registra escopo, evidências aceitas e critérios de suficiência, eventos que exigem revalidação, regra de validade sem prazo presumido, dados/metadados retidos, finalidade/base a validar, regra de descarte ou bloqueio legal, estado e vigência. Alteração cria nova versão; versões aplicadas e seus registros de decisão não são sobrescritos.
- A aprovação da política exige identidade autenticada e rastreável de revisor jurídico designado, escopo da autorização, versão aprovada, instante e decisão. Identidade, designação, mecanismo de verificação e vigência dessa autoridade ainda são decisões abertas; não presumir papel, pessoa ou prazo. A aprovação operacional posterior de um caso não substitui a aprovação da política.
- Cada evidência de nomeação inicial, transferência ou recuperação referencia a versão da política aplicada, registra apenas referência opaca, origem/tipo, resultado da verificação, agente verificador e instante; não copia documentos, conteúdo ou PII direta para trilhas de auditoria.
- Revalidação segue somente os gatilhos e critérios da versão aprovada. Até que evidência exigida esteja revalidada, a autoridade/solicitação dependente permanece inelegível ou pendente; não inferir validade por e-mail, login, passagem de tempo não configurada ou revisão anterior fora do escopo.
- Retenção e descarte seguem a versão aplicável e devem preservar trilha mínima de aprovação e vínculo à política sem reter o documento-fonte por padrão. Suspensão de descarte por obrigação legal só pode ser configurada com fundamento e autorização rastreáveis. Nenhuma duração fixa ou retenção indefinida é presumida.
- **Fail closed:** sem política vigente e aprovada para o escopo, identidade jurídica aprovadora verificável, ou evidência/revalidação exigida disponível, bloquear nomeação, transferência, recuperação e qualquer outra operação real que dependa dessa prova. Não criar ou alterar autoridade L1 parcialmente. Simulação/fixture isolada não autoriza operação real.
- Esta aprovação jurídica da política é distinta da aprovação operacional de Compliance delegado fechada por e2266: Compliance aprova somente solicitações de nomeação inicial e recuperação, com grant e delegação formal vigentes, MFA, segregação de identidades e auditoria. e2266 não designa advogado, não aprova a política jurídica e não define quem concede a delegação de Compliance.

## Contrato funcional

Operação proposta: `POST /v1/director/coproperties` (contrato ainda não implementado). Body mínimo: `display_name`, `country_code`; `country_code` deve ser `CO` na V1, validado no servidor conforme jurisdição suportada. O request não aceita `management_company_id` como prova ou autoridade; o L1 autorizado é resolvido no servidor.

Resposta de sucesso `201`: `coproperty_id`, `management_company_id`, vínculo `ACTIVE` e confirmação do catálogo fixo inicial. O envelope segue os contratos REST existentes; nenhuma API pública foi implementada por esta spec.

A operação executa como uma única transação lógica: (1) autenticar identidade e verificar autorização `director` no L1; (2) criar copropiedad; (3) gravar `coproperty_management` ACTIVE, sem `ended_at`; (4) inserir os dois equipos e doze roles M52; (5) gravar evento append-only de sucesso; (6) confirmar commit e só então responder. Falha em qualquer escrita ou auditoria aborta toda a operação.

Contrato recomendado: `Idempotency-Key` obrigatório, 8–128 caracteres (compatível com o padrão M62), escopado por empresa L1 e operação. Persistir hash do payload canônico e resultado protegido em armazenamento transacional; a mesma chave/payload replaya o mesmo resultado sem nova escrita/evento, mesma chave com payload diferente retorna `409`, e concorrência de chamadas idênticas serializa para um único resultado replayável. A retenção precisa ser escolhida antes da implementação. Não reutilizar a chave de M62 nem supor que seu storage resolva operações L1.

## Catálogo inicial imutável da V1

Os dados canônicos são os da M52 §5.2; cada copropiedad nova recebe exatamente:

| `team_code` | `role_code` |
|---|---|
| `operativo` | `vigilancia_porteria`, `aseo`, `mantenimiento`, `jardineria`, `piscina`, `jefe_mantenimiento`, `otros` |
| `administrativo_conjunto` | `atencion_residente`, `recepcion_secretaria`, `contabilidad_apoyo`, `cartera_apoyo`, `compras_apoyo` |

Os códigos são estáveis e únicos no escopo da copropiedad. `name_es` usa os nomes es-CO definidos/aprovados no catálogo M52; quando não houver nome canônico estabelecido, a tarefa de implementação deve resolver a fonte antes de persistir valores, sem criar tradução ad hoc. Os `role_code` deste catálogo são cargos de M52, não permissões RBAC de `apps/api/src/auth/roles.ts`.

Na criação nova, inicializar idempotentemente cada chave natural por copropiedad/equipe/cargo, sem sobrescrever nomes/estado já existentes em retry. Exigir exatamente dois equipos e doze roles, integridade de role→equipe e abortar em catálogo incompleto/incompatível; não reparar silenciosamente nem aplicar seed a copropiedades existentes.

## Transação, autorização de banco e isolamento

- Nenhuma escrita de produção pelo owner connection nem reutilização de `ownerInsertCoproperties*`; esses helpers são apenas fixtures/seed.
- Hoje `gestiaph_app` não tem `INSERT` em `coproperties`, `management_companies` ou `coproperty_management`; o INSERT do vínculo é reservado a `gestiaph_owner` sob FORCE RLS. Não conceder INSERT genérico nem reutilizar conexão/helper de owner de seed em produção.
- A alternativa de menor privilégio deve executar apenas a operação autorizada, em uma transação indivisível: criar `coproperties`, gravar vínculo `ACTIVE` sem `ended_at` e inserir o catálogo. Falha em qualquer escrita, auditoria ou commit aborta tudo; ator e empresa vêm da identidade autenticada e da atribuição L1 verificada pelo servidor.
- O primitivo futuro deve permitir somente operações de autoridade L1 aprovadas e criação M1 de copropiedad + vínculo ACTIVE + catálogo; sem `INSERT` genérico para `gestiaph_app`, owner helper de seed ou `management_company_id` arbitrário. Preferir função/procedure `SECURITY DEFINER` estreita (owner não-superuser, `search_path` fixo, `EXECUTE` mínimo, entradas não autoritativas) ou alternativa equivalente. Resolver ator, empresa e autoridade no servidor; bloquear o registro L1 concorrente; gravar estado+auditoria atomicamente; preservar RLS.
- ADR-036 B-prime/B' permanece condição de produção e não está implementada. B' deriva no banco `user_id`, copropiedad e vínculo ACTIVE a partir de token opaco; não define por si só autorização L1 nem operação raiz anterior a `coproperty_id`. Antes de produção, CTO/DB + CISO devem provar como o primitivo raiz recebe prova não falsificável de sessão e deriva autoridade L1 sem confiar nos GUC da opção A. `platform_create_tenant_shell` também usa `app.user_id` e não satisfaz isso por si só.
- RLS/FORCE RLS permanece ativa; configuração é local à transação e o escopo deriva da autoridade L1/novo `coproperty_id`, nunca de GUC de sessão enviado pelo cliente. Falha de autorização, constraint, catálogo ou commit não deixa dados parciais nem revela linhas cross-tenant.
- O `access_audit_log` não deve ser forçado a registrar operação raiz sem `coproperty_id`; armazenamento append-only L1 e seu controle de acesso/retenção ainda precisam ser definidos.

## Fatias documentais para implementação futura

1. **Política jurídica configurável:** designar autoridade jurídica e mecanismo server-verificável de identidade/escopo; aprovar uma primeira versão de política sem preencher valores por suposição. Definir evidências, gatilhos e critérios de revalidação, metadados/finalidade e retenção/descarte. Versionar cada mudança, registrar aprovador/decisão/vigência e manter versões históricas; sem aprovação vigente, provar bloqueio de todas as operações reais dependentes.
2. **Prova e revalidação:** implementar somente após política aprovada; registrar referência opaca e versão aplicada, verificar evidência no servidor, revalidar conforme gatilhos configurados e manter operação pendente/bloqueada enquanto requisito não for satisfeito.
3. **Aprovações rastreáveis:** separar aprovação da política jurídica de aprovação operacional. Preservar e2266 sem ampliação: Compliance delegado, MFA, grant/delegação vigentes verificáveis e aprovador distinto do solicitante e nomeado para nomeação inicial/recuperação; vincular decisão, identidade, versão da política e evidência.
4. **Primitivo de escrita segura:** desenhar/revisar operação de mínimo privilégio para criar copropiedad e vínculo ACTIVE; provar RLS/FORCE RLS, ausência de escopo cruzado e bloqueio de gravação via owner helper.
5. **Catálogo canônico:** exatamente dois equipos e doze roles, constraints e seed sem overwrite; provar cardinalidade, role/equipe e conflito.
6. **Transação, replay e concorrência:** compor autorização, criação, vínculo, catálogo e evento numa transação; provar rollback, replay idempotente, fingerprint divergente e chamadas concorrentes no Postgres.
7. **Contrato exposto e regressão:** OpenAPI somente após aprovação da rota; provar que a criação não cria membership, convite ou onboarding M1. ADR-036 B-prime/B' continua gate técnico separado: comprovar contexto raiz e identidade no banco antes de go-live; a configuração jurídica não satisfaz esse gate.

## Limites e fora de escopo

- Nenhuma implementação de permissões, identidade, comprovação, endpoints, tabelas, migrations, snapshots ou seed nesta etapa.
- Nenhum acesso ou escrita em banco, backfill de copropiedades existentes, onboarding/KYC de empresa L1 ou alteração da fila de migrações. O PR histórico #228 foi merged em 2026-12-12 (commit `3e99f64258807767daeb22e98d1dafffc2ca1cb1`) e não é modificado por esta spec; a presença do arquivo 0101 na main não comprova sua execução.
- Sem membership/convite automático, provisionamento de usuários, unidades, personas, coeficientes, importação ou cobrança SaaS. Esses fluxos permanecem em seus módulos próprios.
- Publicação, deploy, push e merge fora de escopo.

## Critérios de aceite para implementação futura

1. Sessão ausente retorna `401`; conta sem e-mail verificado, MFA concluído ou autoridade L1 vigente não altera estado e recebe resposta genérica sem enumerar empresa. Identidade e empresa são derivadas pelo servidor.
2. Um `director` só cria L2 na L1 cujo grant está ativo; `admin_ph`, `director` sem grant, operador L0 e tentativa com empresa/GUC de outra L1 falham. Revogação confirmada impede próxima operação; grant/revoke concorrente com criação serializa pela autoridade vigente.
3. Nomeação inicial e recuperação exigem prova registrada, MFA e aprovador Compliance da plataforma com delegação formal verificável; aprovador distinto de solicitante e nomeado, identidade e grant validados pelo servidor, evento auditado. Não presumir grant/delegação existente. Ninguém concede autoridade de responsável a si mesmo nem aprova o próprio pedido; Compliance não concede/revoga diretores no uso normal.
4. Grant/revoke e transferência validam responsável ativo L1; mutação e auditoria são atômicas. Transferências concorrentes têm um vencedor; todo commit preserva exatamente um responsável ativo, e rollback mantém o anterior ativo.
5. Criação M1 grava copropiedad, vínculo `ACTIVE` com `ended_at IS NULL`, dois equipos, doze roles e evento de auditoria numa transação. Falha em qualquer escrita/auditoria não deixa linhas parciais nem membership.
6. Mesma `Idempotency-Key` e payload canônico replayam o mesmo resultado sem duplicar estado/evento; mesma chave com payload diferente retorna `409`; duas chamadas concorrentes idênticas produzem um único resultado replayável. Chaves diferentes sobre estado-base stale resultam em conflito, sem sobrescrever mandato/grants.
7. Logs não contêm PII direta, segredo, token, documento ou payload; ator/alvo e prova são referências opacas com acesso/retenção definidos por versão aprovada, e papel de aplicação não altera/apaga trilha de sucesso.
8. Sem política jurídica aprovada e vigente para o escopo ou sem evidência/revalidação válida segundo essa versão, operações reais de nomeação, transferência e recuperação são bloqueadas sem escrita parcial. Testes Postgres cobrem política ausente, aprovada, substituída, revalidação vencida conforme regra configurada e trilha de aprovação.
9. ADR-036 B-prime/B' e suporte a contexto raiz L1 devem estar implementados e revisados antes de go-live; é gate independente da política jurídica.

## Matriz de verificação da recuperação

Esta matriz consolida casos de teste, não autoriza operação nem substitui e2266, e2302 ou B-prime. As verificações de contrato puro provam somente a decisão sobre configuração/evidência fornecida; não provam que uma fonte server-side seja completa, que haja autenticação real ou que uma transação de produção seja atômica.

| Caso | Já definido nesta spec | Verificação técnica a exigir |
|---|---|---|
| Política ausente ou revogada | e2302 já exige fail-closed sem política aprovada/vigente. O contrato puro seleciona por escopo/versão e instante e nega a versão referenciada por revogação efetiva. | Testar ausência/inaplicabilidade e revogação da versão exata: antes do instante efetivo a regra vigente ainda se aplica; no instante e depois, uma nova avaliação dessa versão nega. Lista de revogações ausente/malformada nega; lista vazia é estruturalmente válida, mas só a integração autorizada pode afirmar que está completa. Não mudar o snapshot nem a decisão já registrada; efeito sobre decisões anteriores não é decidido aqui. Reavaliar uma decisão histórica exige o snapshot imutável original de versões e revogações; o status `superseded` atual não reconstrói o passado. Isso delimita a capacidade do avaliador e não define armazenamento nem retenção. |
| Delegação ou grant Compliance ausente/revogado | e2266 já limita a aprovação operacional delegada à nomeação inicial/recuperação, com MFA, segregação e verificação server-side; grant/delegação não são presumidos. | Para nova aprovação, negar se o servidor não comprovar grant e delegação atuais e aplicáveis; testar ausência, revogação efetiva e escopo inadequado. O teste puro não comprova origem/completude dos dados de delegação. Não definir quem delega nem efeito sobre aprovações anteriores. |
| Evidência inválida ou stale | e2302 já exige evidência segundo política aprovada e bloqueio enquanto revalidação necessária estiver pendente; não há prazo padrão. | Negar referência/verificação incompatível com escopo, versão ou requisito, e revalidação pendente segundo a política. “Stale” só pode derivar de validade/gatilho explicitamente configurado; sem isso não inventar limite temporal. |
| Autoridade ou segregação não comprovada | e2266 já requer MFA e aprovador distinto do solicitante e nomeado; a spec exige verificação de autoridade no servidor. B-prime continua gate técnico independente. | Negar nova aprovação se identidade, grant/delegação, MFA ou distinção entre as identidades não puderem ser comprovados server-side. O teste do contrato puro não substitui autenticação nem o gate B-prime. |
| Recuperação bem-sucedida com troca | Já está definido que o responsável atual permanece ativo até o commit da recuperação; a atomicidade geral de mutações/aprovação/auditoria consta nas seções acima. | Quando a recuperação trocar o responsável, provar que a ativação do sucessor, encerramento do anterior e auditoria confirmatória ocorrem atomicamente, mantendo exatamente um responsável ativo. Testar na camada transacional futura, não com teste puro. |
| Falha em validação ou escrita | Já está definido fail-closed e que rollback conserva o estado anterior; a recuperação sob suspeita de comprometimento e seu congelamento permanecem decisão pendente. | Em cada falha de política, delegação, evidência, segregação, escrita, auditoria ou commit, comprovar ausência de troca e de estado operacional parcial; o responsável anterior permanece ativo. Eventual trilha de tentativa negada segue o canal seguro já previsto, sem registrar sucesso. Testes de transação dependem da integração futura. |

**Limites das decisões:** e2266 permanece exclusivamente operacional; e2302 continua dependendo de política jurídica aprovada/versionada sem identidade, evidências, gatilhos ou prazos presumidos; ADR-036 B-prime permanece gate técnico separado. A matriz não escolhe quem concede delegação, novos papéis/categorias, regra de contenção nem efeito retroativo; esses pontos continuam pendentes nas seções acima.

## Perguntas abertas antes de implementar

- **Prova empresarial:** escolher evidência aceitável e validade/frescor para representante legal e delegado; recomendação A+B acima depende de Legal.
- **Delegação Compliance (e2266):** garantir que o grant `platform_compliance` e a delegação formal, vigente e restrita a nomeação inicial/recuperação possam ser verificados pelo servidor; confirmar mecanismo e titularidade sem presumir grants nem escolher quem delega.
- **Transferência voluntária:** confirmar responsável ativo + sucessor como autorizadores ou conceder coaprovação a outro diretor L1; recomendação sem ampliar poder de plataforma.
- **Recuperação de conta comprometida:** decidir congelamento de mutações mantendo responsável registrado ativo e critérios para encerrar o congelamento após sucessão aprovada.
- **Fonte autorizadora e escrita raiz:** aprovar registro verificável L1 e primitivo de mínimo privilégio compatível com B'; CTO/DB + CISO revisam antes de DDL.
- **Política jurídica (e2302):** designar advogado/asesor legal com identidade e escopo verificáveis; aprovar evidências, gatilhos e critérios de revalidação, finalidade e retenção/descarte. Sem designação e aprovação não há valores padrão, prazos fixos nem operação real dependente de prova; cada revisão deve criar versão auditável.
- **Auditoria/idempotência:** escolher storage, pseudonimização, retenção e TTL da chave; não usar `access_audit_log` como registro raiz L1. A retenção da trilha também depende da política jurídica aprovada, sem número presumido.
- **Rótulos:** aprovar nomes es-CO canônicos dos doze cargos antes de persistir.

## Fusão SD3..5 (2026-12-12)

Resíduo de produto fundido de `docs/product/` (original arquivado em `docs/archive/2026-12/product/`); itens abaixo entram no backlog/aceite desta spec nas seções indicadas:
- `modulo-personal-colaboradores.md`: 25,3 KB, maior do lote: App Campo, taskboard, agenda, financeiro colaborador, RH → conferir contra spec 104 KB §4/§15; título diz M11 (alias velho)

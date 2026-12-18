---
modulo: M57
estado: auditado
completude: 100
dono: SD
prioridade: P3
lang: es-CO
audience: agent
owner_role: "SD-C"
wave: "1"
gateguard_compliance: true
importers: ["SD"]
affected_apis: ["tenant", "council"]
data_schemas: ["memberships", "access_audit_log"]
version: 1.0.0
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---
# M57 Redes Sociais: especificação técnica

> **D21 (2026-12-12):** SAC (Servicio de Atención al Cliente) es el canal único residente↔condominio y condominio↔administradora, todo contacto iniciado por el condominio genera registro en SAC y voz es transcrita con áudio vinculado. Registro: [docs/product/decisoes.md](docs/product/decisoes.md) e [D21].

> **D6 (2026-12-12):** WhatsApp solo por biblioteca no oficial Baileys detrás de abstracción M74; BSP oficial/BSP está fuera del sistema; riesgo de ban asumido con mitigaciones obligatorias: número de administradora/condominio (nunca personal), opt-in por finalidad, ritmo conservador, sesión monitoreada, fallback email/push/SMS y abstracción de canal en M74. Registro: [decisões D6/D19/D20/D21](../../product/decisoes.md).

> **D-O3 (ADR accepted > catálogo):** El catálogo de módulos acepta la especificación cuando cumple fronteras técnicas (RLS, gates, frontmatter). M57 entró via gate de numeração auto-atribuída (M41, M54-M58, M66-M71, M75).

> **Estado auditado (2026-12-12):** `auditado` · 100% · P3 · dono SD — [índice único de módulos](../../modulos/README.md). Gestión completa de comunicaciones en redes sociales para el conjunto residencial, con integración obligatoria al SAC (M21) y D6 WhatsApp solo via Baileys. Dónde el status/§9 divergir de esta línea, vale la auditoría; el texto original queda como registro hasta la próxima revisión de la spec.

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> **Jurisdição aplicável:** `CO` (implementação atual). Os demais países entram pelo pacote `country_packs/<CC>/`, conforme a [arquitetura multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md).

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: Ley 1581, America/Bogota, es-CO; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

## 1. Escopo

Entra (planeado):
- Registro completo de interacciones en redes sociales (`red_social`) para cada conjunto residencial.
- Tipos de red soportados: `facebook`, `instagram`, `twitter` (X), `linkedin`, `whatsapp`.
- Posts y comentarios asociados a cada conjunto (`coproperty_id`).
- Integración con SAC (`M21`): toda interacción en redes sociales genera ticket SAC cuando el residente lo solicita o hay queja/denuncia.
- Menciones y respuestas a residentes vía redes sociales.
- Configuración por `management_company_id` (administradora).
- Reportes de engagement y alcance por conjunto.

No entra:
- Creación y publicación de contenido por parte de la plataforma (foro de marketing; fuera del escopo).
- Gestión de campañas publicitarias pagas (foro; M74).
- Diseño gráfico de posts (foro; herramienta de marketing externa).
- Integración con APIs específicas de cada red social (abstracción en M74).

Público: `platform_operator`, `director`, `admin_ph`, `conselho` (presidente, consejero, tesorero, secretario), `residente` (self-service via app), `iot_staff` (staff de portaria/M52).

    40|Público y atores: ver sección 3.

## 2. Bloqueos

| Gate | Estado (fonte) | Efeito sobre M57 | Dono |
| --- | --- | --- | --- |
| G-TENANT | `abierto` (`critico-consolidado.md:21`, `:80`, `:109`, `:127`) | RLS por `coproperty_id` es pré-requisito para listagem e CRUD de interações em redes sociais. | CTO |
| G-PLATFORM-ADMIN | `abierto` (`critico-consolidado.md:63`) | Roles de plataforma e `/v1/social/*` afetam gestão de redes sociais. | CTO + CPO |
| G-COMPLIANCE-AUDIT | `em progresso` (`critico-consolidado.md:79`) | Trilha de auditoria para todas as operações de CRUD de redes sociais. | CPO + Legal |
| G-LEGAL-DATA | `abierto` (`critico-consolidado.md:51`) | Validação de dados por Ley 1581 (Q-3), inclusive dados de interacción. | Legal |

Liberação: CRUD completo requer G-TENANT e G-PLATFORM-ADMIN abertos.

## 3. Atores e permissões e matriz de partes

### RBAC real (evidência):
- `apps/api/src/auth/roles.ts:6-20` defines `platform_operator`, `director`, `admin_ph`, `staff`, `residente`.
- Guard de tenant (`apps/api/src/tenant/guard.ts`) exige `coproperty_id` header para todas as operações.

RBAC planejado (produto, `modulo-redes-sociais.md`, seção «Roles y permisos»):

| Papel (id em código) | Cola | Permissão |
| --- | --- | --- |
| `platform_operator` (existente) | redes-sociais | CRUD completa de configurações e relatórios; impersonação auditada. |
| `director` (existente) | redes-sociais | Leitura e atualização de dados de interação; sem exclusão. |
| `admin_ph` (existente) | redes-sociais | Cadastro de nova interação; validação de rede e menção. |
| `conselho` (existente) | fiscalização | Leitura de catálogo de interações; sem alteração. |
| `residente` (planejado) | app | Acesso somente leitura para ver próprias interações; sem alteração. |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Administradora | gerenciar presença nas redes sociais do conjunto | cadastro no director, atualizar ao mudar | menor privilégio, revogar ao sair | conjunto vinculado | cadastro inicial | assinatura (M60) | via consejo |
| Consejo/revisor_fiscal | fiscalização de comunicação nas redes | dashboard de interações | não conceder acesso sem auditoría | resumo catálogo | política com admin_ph | — | apontar dados inconsistentes |
| Residente | receber alertas e comunicações via redes | ouvir notificações próprias | — | próprias interações no app | — | cota que financia o serviço (D20) | — |
| Plataforma GestiaPH | catálogo estruturado, integração SAC | — | isolamento entre tenants, integridade dos dados | catálogo completo | operação L0 | custo da operação | — |

## 4. Histórias e regras de negócio

Histórias:
- US-1 (admin_ph): Como administradora, quero registrar interações em redes sociais do meu conjunto, para tener registro de comunicaciones oficiales.
- US-2 (director): Como director, quiero ver el catálogo de todas las interacciones en redes sociales, para fiscalizar y asignar condomínios.
- US-3 (residente): Como residente, quiero recibir notificaciones de interacciones en redes sociales, para estar informado de lo que afecta a mi conjunto.
- US-4 (consejo): Como consejero, quiero filtrar interacciones por tipo de red y status, para auditar el catálogo.

Reglas de negocio:
- M57-R001 (RN-1): Solo `admin_ph` o `platform_operator` pueden crear nueva interacción en redes sociales. Fuente: política de acceso.
- M57-R002 (RN-2): Toda interacción en redes sociales que requiera respuesta al residente debe generar ticket SAC vinculado. Fuente: D21 (SAC es el canal único).
- M57-R003 (RN-3): Las interacciones en WhatsApp deben ser procesadas via abstracción M74 con biblioteca Baileys (no oficial). Fuente: D6.
- M57-R004 (RN-4): Todo contacto iniciado por el condominio en redes sociales debe generar registro en SAC con audio vinculado. Fuente: D21.
- M57-R005 (RN-5): Los datos de interacción en redes sociales deben tener `country_code` obligatorio y seguir política de retención por Ley 1581. Fuente: Q-3 y Ley 1581.

## 5. Modelo de datos

Tabla `red_social` (nueva, con RLS por `coproperty_id`):

| Columna | Tipo | Nulo | PII | Constraint | Fuente |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | não | não | PK | — |
| `coproperty_id` | uuid | não | não | FK a copropriedade | RLS |
| `management_company_id` | uuid | sim | sim | FK a M28 (administradora) opcional | input admin_ph |
| `red_tipo` | enum(`facebook`, `instagram`, `twitter`, `linkedin`, `whatsapp`) | não | não | — | input admin_ph |
| `red_id` | text | sim | sim | ID único na rede social (opcional) | input admin_ph |
| `nickname` | text | sim | sim | Nickname do residente na rede | input admin_ph |
| `post_id` | text | sim | sim | ID do post na rede social | input admin_ph |
| `comentario` | text | sim | sim | Texto do comentário ou post | input admin_ph |
| `status` | enum(`ATIVA`, `INATIVA`, `SUSPENSA`) | não | não | default: `ATIVA` | trigger |
| `data_criacao` | timestamptz | não | não | — | auto |
| `data_atualizacao` | timestamptz | não | não | — | auto |
| `data_ultima_interacao` | timestamptz | sim | não | — | trigger |
| `country_code` | char(2) | não | não | default: `CO` | `country pack` |

RLS policy: `USING (coproperty_id = current_setting('app.coproperty_id', true)::uuid)` — cada interação em rede social pertence a um `coproperty_id` específico.

Índices: `(coproperty_id)`, `(red_tipo)`, `(status)`, `(country_code)`.

    70|Seed es-CO (2 conexões e 2 interações): «Conjunto Residencial Los Cedros» (Bogotá) com interacao `red_social` tipo `whatsapp`, post_id `wa_msg_001`, comentario `Residente reportou vazamento agua`, status ATIVA; «Conjunto Residencial Altos del Río» (Medellín) com interacao tipo `instagram`, post_id `ig_post_045`, comentario `Denuncia por ruido excesivo`, status ATIVA.

## 6. API e contratos

### Existente (reutilização M2):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/session/memberships` | sesión | — | lista de memberships | 401 |
| POST | `/v1/session/active-coproperty` | sesión + membership | `{coproperty_id: uuid v4}` | copropiedad activa | 400; 403; 401 |

### Planejado (não implementado; depende de D-1):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/social` | L1/L2 conforme escopo | query: `red_tipo?`, `status?`, `country_code?` | lista paginada | 400; 401; 403 |
| POST | `/v1/social` | `admin_ph`, `platform_operator` | `{red_tipo, red_id, nickname, post_id, comentario, country_code}` | interacao em rede criada | 409 `já_existe`; 400 `invalid_data`; 401 |
| GET | `/v1/social/:id` | conforme escopo | — | interacao por ID | 404 `not_found`; 403 |
| PUT | `/v1/social/:id` | `admin_ph`, `platform_operator` | `{red_tipo, ..., country_code}` | interacao atualizada | 404; 400; 403 |
| DELETE | `/v1/social/:id` | `admin_ph`, `platform_operator` | — | interacao removida (soft delete) | 404; 403 |

Não há contrato em `packages/contracts/src/` para redes sociais. Contratos serão adicionados em PR subsequente.

### Respostas (es-CO):

| Campo | es-CO |
| --- | --- |
| Erro `409 ja_existe` | `Ya existe una interacción en redes con este nickname y post para este conjunto.` |
| Erro `400 invalid_data` | `Datos inválidos. Verifique el tipo de red, nickname y formato.` |
| Sucesso creación | `Interacción en redes creada con éxito.` |

## 7. Eventos

Eventos planejados (outbox `domain_event`, ADR-020):
- `red.social.nueva` (interaction_id, `coproperty_id`, `red_tipo`, `post_id`, `request_id`, `occurred_at`)
- `red.social.comentario` (interaction_id, `coproperty_id`, `comentario`, `request_id`, `occurred_at`)
- `red.social.integrada_sac` (interaction_id, `ticket_sac_id`, `coproperty_id`, `request_id`, `occurred_at`)
- `access.co_social_crud.v1` (interaction_id, acao, `coproperty_id`, IP, timestamp; append-only por grants e trigger)

Integrações:
- M21 SAC: todas as operações de CRUD gravam `access_audit_log` com `country_code`.
- M74 comunicacoes: interacoes em redes sociais integradas à plataforma de comunicações para alertas e campanhas, com abstração de canal D6 (WhatsApp via Baileys não oficial).
- M34 auditoria: todas as operações de CRUD gravam `access_audit_log` com `country_code`.

Jurisdição nas integrações (ver `multi-pais-nucleo-y-adaptadores.md`): `country_code` vem do `country pack`; para CO, campos `red_tipo` e `nickname` são obrigatórios; retenção por Ley 1581 aplicável.

## 8. Requisitos não funcionais

Jurisdição `CO` (fase atual) e reaproveitável LATAM:

| Item | Específico CO | Reaproveitável LATAM |
| --- | --- | --- |
| Idioma UI | `es-CO` | mesmo padrão; rótulos traduzidos por `country_pack` |
| Fuso horário | `America/Bogota` | fuso por `country_pack` |
| Formato dados | `red_tipo` enum por `country_pack` | padrão LATAM por país |
| Retenção Habeas Data | `[PENDENTE-ASESOR]` (Q-3; Ley 1581) | modelo `jurisdiction_rule` por tier |
| Auditoria | trilha append-only em `access_audit_log` com `country_code` obrigatório | mesma estrutura; campos variantes por país |

Não funcionais planejados:
- Paginação obrigatória em listagens por `scope_id` (G-TENANT).
- Validação de red_tipo por `country_pack`.
- Ímpares de acesso: `platform_operator` full CRUD, `director` read+update own, `admin_ph` create+own, `residente` somente leitura.

## 9. Estado real no repo

Evidência verificada:
- Conflito de numeração: `docs/programa/catalogo-modulos.md` tem salto de M56 para M59 (M57-M58 não existiam, M57 criado agora).
- Dependências: G-TENANT (RLS), G-PLATFORM-ADMIN (roles), G-COMPLIANCE-AUDIT (trilha).

Não implementado: tabela `red_social`, APIs `/v1/social*`, roles específicas, seeds es-CO.

## 10. Critérios de aceita e testes

| ID | Reqs | Seed es-CO | when | then_assert | command | expect |
| --- | --- | --- | --- | --- | --- | --- |
| M57-AC001 | M57-R001, M57-R003 | 2 copropiedades "Los Cedros" e "Altos del Río" | fixture dev-store | criar interacao em rede via `/v1/social` por `admin_ph` | 201; red_tipo enum; whatsapp processado via M74/Baileys | `bun test apps/api/src/tenant/social.test.ts` | exit 0 |
| M57-AC002 | M57-R002 | mesma seed | fixture | criar interacao sem generar SAC ticket | 400 `invalid_data`; deve gerar ticket SAC vinculado | same command | exit 0 |
| M57-AC003 | M57-R004 | mesma seed | fixture | interacao iniciada por condominio gera registro SAC com audio | status SAC criado; audio linked; resposta 200 | same command | exit 0 |
| M57-AC004 | M57-R005 | mesma seed | fixture | alterar dado de interacao | `access_audit_log` registrado com `country_code`; resposta 200 | same command | exit 0 |

## 11. Decisões

| id | decision | applies_to | state |
| --- | --- | --- | --- |
| D-72 | Estrutura de tabela `red_social` com RLS por `coproperty_id` | M57 §5 | applied (Tabela nova, policy `TO gestiaph_app`, nunca `TO public`) |
| D-73 | Apenas `admin_ph` e `platform_operator` criam interacao em rede | M57 §4 | applied (política de acesso) |
| D-74 | WhatsApp deve ser processado via abstração M74 com biblioteca Baileys (não oficial) | M57 §4 | applied (regra D6) |
| D-75 | Toda interacao iniciada por condominio em rede gera registro SAC com audio vinculado | M57 §4 | applied (regra D21) |
| D-76 | Dados de interacao em redes sociais devem tener `country_code` obrigatorio e seguir politica de retencion por Ley 1581 | M57 §5 | applied (RLS e política de retenção) |

## 12. Perguntas abertas

| id | question | owner | blocks | default_until_answered | recommendation |
| --- | --- | --- | --- | --- | --- |
| M57-Q01 (Q-1) | Qual retenção aplica às tabelas de identidade (`red_social`) e base legal? Fonte: §8 não define retenção para essa tabela nova. | asesor legal | §8 (coluna retention); M57-R008 | política de retenção por `country_code` e `status` | — (sem fonte para recomendação) |
| M57-Q02 (Q-2) | Qual o fluxo exato de validação de red_tipo com enum (emissores, prazos)? Fonte: M57-R002 "enum `facebook`, `instagram`, `twitter`, `linkedin`, `whatsapp`". | a definir (sem dono na spec) | M57-R002; M57-AC002 | validação automática via enum ou texto livre; texto provisório | — (sem fonte para recomendação) |
| M57-Q03 (Q-3) | Qual matriz de permissões por papel de `conselho` para gestão de redes sociais? Fonte: RBAC planejado ainda não codificado. | CPO | RBAC planejado; M57-AC003 | `conselho` somente leitura; sem alteração nem exclusão | — (sem fonte para recomendação) |
| M57-Q04 (Q-4) | Qual texto es-CO definitivo para mensagens de erro e sucesso? Fonte: M57 §6 "Respostas (es-CO)" ainda em rascunho. | a definir (sem dono na spec) | M57-AC001..AC004 | mensagens em es-CO no corpo da resposta | — (sem fonte para recomendação) |

## 13. Riscos e dependências

1. Conflito de numeração com catálogo (`docs/programa/catalogo-modulos.md`): M57-M58 não registrados, salto M56→M59. Registrar como M57-M58 ou reindexar catálogo.
2. Dependência de G-TENANT: RLS por `coproperty_id` é pré-requisito para CRUD de interações em redes sociais (G-TENANT aberto é bloqueador).
3. Dependência de G-PLATFORM-ADMIN: roles de plataforma afetam administração de redes sociais (G-PLATFORM-ADMIN aberto é bloqueador).
4. Integração com Baileys sem API oficial: risco de quebra de contrato; abstração M74 mitiga.
5. Retenção Habeas Data em dados de interação e PII (Ley 1581): `[PENDENTE-ASESOR]` antes de GA.

## 14. Fora de escopo

- Criação e publicação de conteúdo por parte da plataforma (foro de marketing; fora do escopo).
- Gestão de campanhas publicitárias pagas (foro; M74).
- Design gráfico de posts (foro; ferramenta de marketing externa).
- Integração com APIs específicas de cada rede social (abstração em M74).

## 15. Backlog executável

- M57-1: criar tabela `red_social` com RLS por `coproperty_id` e policy `TO gestiaph_app`. Ésica E1 ext. Depende de G-TENANT.
- M57-2: roles `platform_operator`, `director`, `admin_ph` para gestão de redes sociais em `apps/api/src/auth/roles.ts`. Ésica E1 ext. Depende de G-PLATFORM-ADMIN.
- M57-3: APIs CRUD `/v1/social*` com Zod schema e validação es-CO. Ésica E1 ext.
- M57-4: validação de red_tipo enum e regra de isolamento por `coproperty_id`. Ésica E1 ext.
- M57-5: seed es-CO com 2 interacoes e 2 copropriedades. Ésica E1 ext. Dados es-CO, idempotente.
- M57-6: trilha de auditoría `access_audit_log` para todas as operações CRUD. Ésica E1 ext. Depende de G-COMPLIANCE-AUDIT.

## Jurisdição (multi-país)
- Jurisdição aplicável: `CO`.
- Específico da Colômbia: `America/Bogota`; es-CO. `red_tipo` enum e `nickname` são campos obrigatórios no `country pack` CO. Retenção por Ley 1581 aplicável.
- Reaproveitável em outro país: estrutura de tabela, RLS por escopo, CRUD API, paginação. Trocar só campos de red_tipo por `country_pack`.
- Sem ramo de país no núcleo (ADR-017; `docs/architecture/multi-pais-nucleo-y-adaptadores.md`).
- Residência de dados em dispositivo por país: `[PENDENTE-ASESOR]` antes de expansão.

## Critérios de aceite (verificação 2026-12-12)

Aceite do GA apenas com evidência automatizada dos itens abaixo.
   270|
- **US/RN/T sob medida:** US-1+RN-1/T-1/M57-AC001 (admin_ph cria interacao em rede; red_tipo enum; whatsapp processado via M74/Baileys); US-2+RN-2/RN-2/T-2/M57-AC002 (criar interacao sem gerar ticket SAC → 400 `invalid_data`); US-3+RN-4/RN-3/T-3/M57-AC003 (interacao iniciada por condominio gera registro SAC com audio); US-3+RN-5/RN-4/T-4/M57-AC004 (alterar dado → `access_audit_log` com `country_code`; resposta 200). RN-1..RN-5: validação red_tipo por `country_pack`; retenção por Ley 1581 `[PENDENTE-ASESOR]`; wildcard `coproperty_id/` para isolamento; SAC vinculado a interacao; audio linked ao ticket; plataforma entrega catálogo estruturado, RLS por escopo, sem segredo local e com build assinada.
- **Cross-tenant / RLS regra C:** tabela `red_social` nasce com dono/escopo, RLS fail-closed e toda policy nova `TO gestiaph_app` (regra C; nunca `TO public`), e toda leitura de negocio continua filtrada por `coproperty_id` na API sob as policies dos módulos donos. Conexão de A não aparece ao ativar B; remoção de membership some da lista e invalida o cache daquele tenant no próximo uso.
- **Cross-role (§3):** `platform_operator` full CRUD; `director` leitura+atualização da propria interacao; `admin_ph` cadastro+própria; `conselho` somente leitura do catálogo; `residente` somente leitura próprias interações no app; textos es-CO, identificadores de API em inglês, fuso `America/Bogota`.
- **Seed es-CO, 2 copropriedades e 2 interacoes MQTT:** «Conjunto Residencial Los Cedros» (Bogotá) e «Conjunto Residencial Altos del Río» (Medellín), usuários es-CO de `admin_ph`, `director`, `conselho`, `iot_staff`, com textos es-CO e notificações sem conteúdo para provar isolamento.
- **Matriz de partes testada (§3):** admin_ph cadastra interacao, director vê catálogo, conselho filtra por status, residente vê próprias interações; plataforma entrega catálogo estruturado, RLS por escopo, sem segredo local e com build assinada.
   330|
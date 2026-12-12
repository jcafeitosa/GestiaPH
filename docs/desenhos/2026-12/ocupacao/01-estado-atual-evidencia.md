# Ocupação e vínculos GestiaPH — 01 · Estado atual (evidência)

> Frente: Ocupação e vínculos · Time de evidência (System Designer / Database / Design Patterns C)
> Pedido de Julio (2026-12-12): como o sistema identifica inquilinos, proprietários e
> inquilinos temporários (Airbnb e outros, se autorizado), prevendo todas as situações.
> Método: leitura do clone `GestiaPH` (HEAD `575bb887`) — schema, migrations,
> rotas, telas, seed, testes, specs — cruzada com `../dashboards/`,
> `gestiaph-pontuacao*`, `../blueprint/` e `../cobranca/`. Nenhum código alterado.
> Convenção de estado: **operável** (ponta a ponta por API/tela) · **parcial** (peça existe,
> fluxo não fecha) · **domínio órfão** (código puro sem tabela/rota/tela) · **só spec/desenho**
> · **ausente**.

## 0. Veredito em uma frase

Hoje o GestiaPH identifica **duas** relações pessoa↔unidade — `copropietario` e `residente`
— e **nenhuma** delas é operável ponta a ponta: a tabela do vínculo existe e é lida por
reservas/polls/citofonía, mas **não há rota nem tela para criar, encerrar ou listar o
vínculo**; inquilino/arrendatário, familiar, hóspede temporário (Airbnb) e autorizado
**não existem como conceito no código** (0 ocorrências de `inquilino`; `arrendatario` só em
5 linhas de docs), e visitante é uma lista somente-leitura de nome + hora de entrada, sem
unidade, documento, saída ou autorização.

## 1. Números crus

| Medida | Valor | Evidência |
|---|---|---|
| Papéis no catálogo RBAC | **18** | `apps/api/src/auth/roles.ts:6-25` |
| Papéis persistíveis em `memberships.roles` (check) | **13** | `apps/api/src/db/schema.ts:140-143` |
| Papéis concedíveis por convite | **12** | `schema.ts:831-834` (`membership_invitation_roles_check`) |
| Papéis de vínculo com a unidade (`unit_membership.role`) | **2** (`copropietario`, `residente`) | `schema.ts:612`; migration `0003_m1_directorio_e0.sql:69` |
| Papéis de ocupação além desses 2 (arrendatario, familiar, hóspede, autorizado, trabalhador da unidade…) | **0** | busca textual em `apps/`, `packages/` |
| Ocorrências de `inquilino` (código+docs, palavra inteira) | **0** | grep em `apps packages docs e2e` |
| Ocorrências de `arrendatario` | **5, todas em docs** | `docs/product/modulo-comunicaciones-conjunto.md:27`, `reanalisis-competencia-gaps-oportunidades-2026-12.md:130`, `docs/specs/modulos/M18-mudanzas-censos.md:16,103`, `docs/specs/propostas/M67-…:38` |
| Ocorrências de `airbnb` | **1, em proposta** | `docs/specs/propostas/M69-intranet-residente.md:153` |
| Ocorrências de `huésped` | **1, proibindo o termo** | `docs/programa/debates/debate-cpo.md:202` (usar "invitado/visitante") |
| Tabelas no schema | **87** (`schema.ts`) + **6** (`auth-schema.ts`) | contagem de `pgTable(` |
| Tabelas centrais de ocupação | **6**: `person`, `unit`, `unit_membership`, `memberships`, `membership_invitation`, `visitor_log` | `schema.ts:122,261,303,590,805,1140` |
| Tabelas de ocupação planejadas e inexistentes | ≥ **6**: `visits`, `visit_events` (M3), `occupancy_record`, `move_request`, `move_policy` (M18), `proxy_power` | specs M3 §5, M18 §5; `docs/programa/migracoes-alocacao.md:48` |
| Migrations no repo | **76** arquivos SQL (0000–0108 com lacunas) | `apps/api/db/migrations/*.sql` |
| Migrations que tocam o vínculo/visitante | **8** (0003 cria, 0006/0020/0108 RLS, 0010/0011 convites, 0013 `visitor_log`, 0025) | grep nas migrations |
| Rotas HTTP totais (`app.ts`) | **183** | contagem de `.get/.post/.patch/.put/.delete(` |
| Rotas que criam/encerram/listam vínculo pessoa↔unidade | **0** | ausência em `app.ts`; handlers de directorio só têm units/persons/coefficients/import (`modules/directorio/handlers.ts:167-382`) |
| Rotas de escrita de visitante/visita | **0** (só `GET /v1/porteria/visitors`) | `app.ts:504-505` |
| Telas relacionadas | **9** (directorio 5, residente 2, portería 1, convite 1) | §6 |
| Telas de vínculo/ocupação/registro de visita | **0** | §6 |
| Arquivos de teste que mencionam `unitMembership`/`visitorLog` | **6** | §7 |
| Situações de ocupação avaliadas (§9) | **26**: **0 suportadas** ponta a ponta · **8 parciais** · **5 só spec/desenho/órfão** · **13 ausentes** | §9 |

## 2. Como a identidade é montada hoje (3 camadas que não se falam)

```
user (Better Auth, global) ──memberships (user × coproperty, roles[])──► acesso ao tenant
person (por coproperty, documento) ──person.user_id (opcional)──► user
person ──unit_membership (role, valid_from, valid_to)──► unit
visitor_log (nome solto, sem FK para unit/person/user)
```

1. **Login/acesso ao condomínio** — `memberships` (`schema.ts:122-195`): PK
   `(user_id, coproperty_id)`, `management_company_id NOT NULL`, `roles text[]` com check de
   13 valores. **Sem vigência, sem status, sem quem concedeu**: revogar = apagar a linha
   (não há rota de delete; a spec M2 lista `DELETE /v1/memberships/:user_id` como planejada).
   Guard de RLS (migration 0085) exige vínculo de gestão ACTIVE — residente e consejo
   dependem da administradora para existir (lacuna P0-2 já registrada em
   `../dashboards/papeis-permissoes-modelo.md:692`).
2. **Pessoa cadastral** — `person` (`schema.ts:303-337`): por copropiedad, `document_type`
   + `document_number` únicos por copropiedad, nome, e-mail, telefone, `user_id` opcional.
   `document_type` é **texto livre** (handler aceita qualquer string ≤32,
   `handlers.ts:228`; contrato idem, `packages/contracts/src/directorio.ts:133`): não há
   catálogo CC/CE/NIT/pasaporte, nem distinção pessoa natural × jurídica, nem data de
   nascimento (menor é irrepresentável), nem estado de verificação do documento.
3. **Vínculo com a unidade** — `unit_membership` (`schema.ts:590-620`): `unit_id`,
   `person_id`, `coproperty_id` (FKs compostas anti-cross-tenant), `role ∈
   {copropietario, residente}`, `valid_from date NOT NULL`, `valid_to date NULL`. RLS por
   copropiedad. Índice único parcial: **no máximo 1 copropietario com `valid_to IS NULL`
   por unidade** (`unit_membership_one_active_owner`).

**Dupla fonte de verdade:** ser "residente/copropietario" para o RBAC vem de
`memberships.roles`; ser dono/morador de uma unidade vem de `unit_membership.role`. Nada
sincroniza os dois: o convite concede o papel de tenant sem criar vínculo de unidade
(`apps/api/src/tenant/invitations.ts:36-125`), e o vínculo de unidade só nasce por seed ou
SQL direto. Consequência prática: dá para ter login `residente` sem unidade (reserva e voto
falham fechados) e vínculo de unidade sem login (pessoa cadastral invisível para si mesma).

**Ligação pessoa↔login:** no aceite do convite, se o papel é `residente`/`copropietario`,
o sistema liga `person.user_id` à pessoa da mesma copropiedad com o mesmo e-mail
verificado (`invitations.ts:200-207`). Se não houver `person` com aquele e-mail, nada é
ligado e "o lado residente das chamadas continua fechado" (comentário no código). Não há
rota para ligar/desligar manualmente, nem para corrigir e-mail divergente.

## 3. Papéis: o que existe e o que falta

Catálogo (`apps/api/src/auth/roles.ts:6-25`, 18): plataforma ×5 (`platform_operator`,
`platform_support`, `platform_finance`, `platform_compliance`, `platform_sales`),
`director`, `admin_ph`, `accountant`, consejo ×4, `revisor_fiscal`, `porteria`,
`supervisor_seguridad`, `staff`, `residente`, `copropietario`.

- **Persistíveis no tenant: 13** — os 5 de plataforma viram 1 (`platform_operator` cabe no
  check de tenant, anomalia já registrada) e **`supervisor_seguridad` não cabe** em
  `memberships` nem em `membership_invitation`, embora seja o único papel que destrava
  porta (`apps/api/src/access/door-unlock-rules.ts:5`): em produção ninguém pode tê-lo
  (P0-1 do modelo de papéis).
- **De unidade: 2.** Glossário oficial: "Copropietario — titular; puede o no residir" e
  "Residente — persona que habita la unidad" (`docs/product/glossario-es-co.md:10-11,16`);
  "Visitante — ingreso temporal autorizado". A regra de negócio RN-4 do M1: copropietario é
  titular; residente é ocupante, **não autoriza visitas nem vota**
  (`docs/specs/modulos/M1-directorio.md:66`, efeito de voto provisório, revisão jurídica
  pendente). Ou seja: **todo ocupante não-dono — inquilino de longo prazo, familiar,
  cônjuge, comodatário, hóspede — colapsa no mesmo `residente`**, sem distinguir título,
  prazo, quem autorizou ou quem paga.
- **Desenhados e inexistentes** (modelo de papéis §D e blueprint): `household_member`
  (familiar/habitante), `unit_authorized` (autorizado temporário com prazo obrigatório —
  visita recorrente, hóspede, corretor), `unit_worker` (trabalhador da unidade),
  apoderado como delegação (não papel), profissional classe R (abogado/contador/corretor
  do residente). Fontes: `../dashboards/papeis-permissoes-modelo.md:139-147,442-446`;
  `../blueprint/02-fundacao-dados-seguranca.md:164`; inventário de 56 integrantes da
  pontuação lista 9 tipos no contexto unidade (copropietario residente/não residente,
  arrendatario, familiar, autorizado/visitante, apoderado, trabalhador da unidade,
  locatário comercial) — `gestiaph-pontuacao-colaboradores-relatorio.md:28-36`. **Nada
  disso está no código**; é desenho pronto para virar spec, não estado atual.

## 4. Tabelas e vigência

| Tabela | Colunas relevantes | Vigência | Estado |
|---|---|---|---|
| `unit` (`schema.ts:261-302`) | `unit_code` único/copropiedad, `unit_type`+`kind_code` (FK p/ `unit_kind`), piso, área, nó espacial | — | operável (CRUD parcial: criar/editar/listar; sem excluir) |
| `unit_kind` (migration 0040) | 12 códigos, domínios incl. `turistico`: `habitacion_turistica`, `apartamento_turistico` | — | operável como catálogo; **não implica** permissão de locação curta |
| `person` (`schema.ts:303-337`) | documento (texto livre), nome, e-mail, telefone, `user_id` | sem `valid_*`, sem status | parcial (criar/listar; sem editar/excluir/anonimizar) |
| `unit_membership` (`schema.ts:590-620`) | role (2), `valid_from`, `valid_to` | **data** (dia), fim aberto = `NULL` | parcial: lida, nunca escrita por API |
| `memberships` (`schema.ts:122-195`) | roles[] (13) | **nenhuma** | parcial: nasce no aceite do convite; sem expiração/revogação |
| `membership_invitation` (`schema.ts:805-845`) | e-mail, roles[] (12), token hasheado, `expires_at` (TTL 7 dias, `invitations.ts:19`), status pending/accepted/expired | TTL do convite, não do acesso | operável |
| `visitor_log` (`schema.ts:1140-1152`) | `visitor_name`, `checked_in_at` — **sem** unit, person, documento, host, check-out, status | só instante de entrada | parcial (somente leitura; escrita só por seed/fixture) |
| `coefficient_version/value` (`schema.ts:622-678`) | coeficiente por unidade, versões com `valid_from/valid_to`, status | data | operável (base do voto/quórum) |
| `document_*` (7 tabelas, `schema.ts:2046-2305`) | pastas GOV/REG/LEG/FIN/PRV/INS/SST, versões com sha256, publicação p/ `residents`, grants com expiração | — | operável p/ documentos do conjunto; **sem FK para person/unit_membership** — escritura/contrato não se liga ao vínculo |
| `wifi_credential` / `wifi_event_credential` (`schema.ts:1233,2002`) | credencial por user; credencial de evento com `valid_from/valid_until`, `max_guests`, revogação | timestamp | operável; é o único "temporário" real — mas de Wi-Fi de evento, não de ocupação. Senha de visitante diária: `GET /v1/wifi/guest-password` (usuário fixo `gest`, contrato em `directorio.ts:262-271`) |

**Defeitos de vigência encontrados na leitura:**

- `unit_membership` não tem check `valid_to >= valid_from`, nem unicidade
  pessoa×unidade×role: linhas duplicadas/sobrepostas são possíveis via SQL/seed.
- O índice "um dono ativo" usa `valid_to IS NULL`, não a janela de datas: um dono com
  `valid_to` futuro (venda programada) **não bloqueia** um segundo dono "ativo", e um dono
  com `valid_to` passado mas não-nulo também não — a regra RN-4 é aproximada, não temporal.
- Consumidores divergem sobre "ativo": directorio/livekit testam
  `valid_from <= hoje AND (valid_to IS NULL OR valid_to >= hoje)`
  (`modules/directorio/service.ts:416-417`, `livekit/handlers.ts:41-42`,
  `livekit/assembly-access.ts:29-30`); **polls testa só `valid_to IS NULL`**
  (`modules/polls/store.ts:270`) — vínculo futuro ou com fim futuro vota; vínculo encerrado
  com data passada não vota, mas vínculo com `valid_to` amanhã já não vota hoje.
- `memberships` sem prazo: inquilino que sai, hóspede que parte e consejero com mandato
  vencido **mantêm login** até alguém apagar a linha no banco. Não há job de expiração de
  acesso (o único TTL é o do convite, 7 dias).

## 5. Rotas/API (183 no total; as que tocam ocupação)

Operáveis hoje:

| Rota | Quem | O que faz | Limite p/ ocupação |
|---|---|---|---|
| `GET/POST /v1/units`, `PATCH /v1/units/:id` | leitura admin/director/consejo/staff; escrita admin_ph+director | unidades | copropietario/residente recebem 403 (US-4 do M1 é spec-only, `M1-directorio.md:98,152`) |
| `GET/POST /v1/persons` | leitura por nível (admin tudo; director sem contato; consejo só id+nome, `handlers.ts:118-133`); escrita só admin_ph | pessoa cadastral | sem unidade, sem papel, sem documento verificado |
| `POST /v1/onboarding/imports` | admin_ph/director | importa **unidades** por CSV (`unit_code,unit_type[,floor][,area_m2]`) | não importa pessoas nem vínculos — onboarding real de um conjunto não fecha |
| `GET /v1/coefficients/current`, `POST /v1/coefficients/versions[/:id/publish]` | admin/director/consejo | coeficiente por unidade | é da unidade, não do dono |
| `POST /v1/memberships/invitations[/accept]` | só admin_ph cria | concede roles[] de tenant (12) + liga person por e-mail | pode conceder `director`/`admin_ph` (escalada, P1-5); não cria vínculo de unidade |
| `GET /v1/session/memberships`, `POST /v1/session/active-coproperty`, `GET /v1/me` | sessão | troca de copropiedad ativa | multi-condomínio existe no login |
| `GET /v1/porteria/visitors` | porteria/admin_ph (`operations/handlers.ts:704-714`) | lista `visitor_log` | somente leitura; sem filtro por unidade/data na rota |
| `GET /v1/wifi/guest-password`, `GET /v1/wifi/event-credentials`, `POST …/:id/regenerate` | conforme módulo wifi | temporário de rede | não identifica hóspede nem unidade |
| `POST /v1/access/doors/:id/unlock` | `supervisor_seguridad` (impersistível) | registra comando | domínio de acesso sem credencial de visitante/hóspede |

Ausentes (0 rotas): CRUD de `unit_membership`; autorizar/registrar/check-in/check-out de
visita (`POST /v1/porteria/visits` etc. são spec M3 §6); censo de ocupação
(`POST /v1/census/occupancy`, spec M18 §6); mudanza; poder/apoderado; revogar membership;
editar/excluir/anonimizar `person`; export do directorio (pendente D-6 do M1).

Contratos Zod (`packages/contracts/src/directorio.ts`, `operations.ts:63-72`): existem
para unit/person/coefficient/wifi/visitor-log; **não há contrato de vínculo de unidade
nem de visita** — o cliente web não tem como representar ocupação.

## 6. Telas

| Tela | Rota web | Papéis | Ocupação |
|---|---|---|---|
| Unidades | `/directorio/unidades` | admin/director/consejo/staff | lista/cria/edita unidade; não mostra dono/morador |
| Personas | `/directorio/personas` | admin/director/consejo (criar: admin) | formulário documento/nome/e-mail/telefone (`PersonasPage.tsx:32,108-130`); **sem campo unidade/papel/vigência** |
| Coeficientes, Importar, Configuración | `/directorio/*` | conforme `features/directorio/routes.ts` | coeficiente e import de unidades |
| Residente (home + zonas) | `/residente`, `/residente/zonas` | residente/copropietario | PQRS e reserva de zonas (`features/residente/api.ts:19-39`); **não mostra minha unidade, meu vínculo, visitas nem hóspedes** |
| Portería | `/porteria` | porteria/admin/staff/consejo | tabela de visitantes nome+hora, KPIs por hora (`PorteriaPage.tsx:52-53,83-99`); **sem registrar entrada/saída** |
| Convite | `features/auth/pages/InvitationPage.tsx` | convidado | aceite de convite de tenant |

Total: 9 telas relacionadas, **0** para vincular pessoa↔unidade, autorizar visitante,
registrar hóspede ou encerrar ocupação.

## 7. Seed e testes

- **Seed** (`apps/api/src/db/seed/modules/residents.ts`): 3 copropiedades demo × 6
  apartamentos; 1 copropietario por unidade (`valid_from 2024-01-01`, sem fim; 1 com login
  por copropiedad, demais só pessoa cadastral com e-mail `propietario.*@demo…`); 1
  `residente` com login na unidade 102 da copropiedad A (`valid_from 2025-01-01`). É a
  **única** forma de o vínculo existir num ambiente — e o seed só cobre demo (tenant real
  nasce sem catálogo/vínculos, problema já registrado p/ workforce). Visitantes: fixture
  de operações insere 20 linhas `vis-*` com 5 nomes (`modules/operations/store.ts:989-998`).
- **Testes** (6 arquivos citam `unitMembership`/`visitorLog`): RLS do M1
  (`tenant/m1-directorio-rls.test.ts`), probes cross-tenant g2/g3
  (`tenant/cross-tenant-probes-g2/g3.test.ts`), isolamento de operações
  (`modules/operations/tenant-isolation.test.ts`), polls HTTP/RLS inserindo vínculo direto
  no banco (`modules/polls/polls-http.test.ts:188`, `polls-rls.test.ts:82`). Cobrem
  isolamento e leitura; **não há teste de ciclo de vida do vínculo** (criar/encerrar/
  sobrepor/expirar) porque não há fluxo. A spec M1 marca T-7 (copropietario lê a própria
  unidade) e T-13 (residente não é titular; 2º dono rejeitado) como **spec-only**
  (`M1-directorio.md:170,176`).

## 8. Specs e desenhos existentes (o que já foi pensado)

| Fonte | O que prevê | Estado |
|---|---|---|
| M1 Directorio (`docs/specs/modulos/M1-directorio.md`, 267 linhas) | copropietario titular × residente ocupante (RN-4); US-4/US-5 | parcial; vínculo persona-unidad listado como faltante na linha 5 |
| M2 Acceso y roles (280 linhas) | convites, RBAC, revogação planejada | parcial |
| M3 Portería (334 linhas) | visita pré-autorizada com janela, walk-in com documento obrigatório, check-in/out, revogação, expiração, QR (E2), bitácora append-only; tabelas `visits`/`visit_events` | **só spec** além da listagem; gates G-TENANT/G-OPS/G-DPA-BIO/G-HW-OEM abertos |
| M18 Mudanzas y censos (259 linhas) | `occupancy_record` com `occupancy_type ∈ {propietario, arrendatario}` + contagem; mudanza com QR e paz y salvo | **spec-only** (declarado na linha 5), bloqueado D-1…D-6 |
| M69 Intranet residente (proposta, 327 linhas) | locação curta (Airbnb) só se o reglamento ativar `short_term_rental` (D-3); plataforma não intermedeia contrato | proposta; nenhuma regra implementada |
| Proxy-power (`modules/directorio/proxy-power/domain.ts`, 224 linhas + teste) | poder de apoderado puro: grantor/grantee/unidade/janela inclusiva America/Bogota, `documentRef`, teto por apoderado parametrizado | **domínio órfão**: sem tabela (alocação 0099 só no papel), rota, tela ou consumidor |
| Assembly domain (`modules/assembly/domain.ts`) | quórum/voto ponderado por coeficiente (Ley 675 arts. 41/45/46 provisório) | domínio; não resolve quem é o votante da unidade (dono × apoderado × inquilino) |
| Modelo de papéis (dashboards) + blueprint fundação | `household_member`, `unit_authorized` com prazo, `unit_worker`, classe R, evolução do check de `unit_membership` | desenho (workspace), não código |
| Pontuação (56 integrantes) | 9 tipos no contexto unidade; moradores/visitantes no regime D (sem pontuação) | desenho (workspace) |
| Cobrança (workspace) | cuota por coeficiente; papéis reais = os 18 atuais; quem paga quando há inquilino **não** é resolvido pelo vínculo (sem mandato de cobro) | desenho; gap N13 "propietario ausente y mandato de cobro al arrendatario" já catalogado (`docs/product/reanalisis-competencia-gaps-oportunidades-2026-12.md:130`) |
| Blueprint decisão D12 | imobiliário/Airbnb **fora do piloto** (não operar locação; vitrine de parceiros) | decisão de escopo — mas **identificar** hóspede autorizado continua sendo obrigação de portería/convivencia, não de imobiliária |

## 9. Situações de ocupação × estado atual (26)

Critério: suportada = fluxo operável por API/tela em tenant real; parcial = peça existe
(schema/leitura/seed) sem fluxo; só spec/desenho = documentado, sem código; ausente = nem
conceito.

| # | Situação | Estado | Por quê (evidência curta) |
|---|---|---|---|
| 1 | Copropietario único que mora na unidade | parcial | schema+seed+leitura; sem rota/tela de vínculo (§5-6) |
| 2 | Copropietario não residente / ausente (mora fora, unidade alugada ou vazia) | parcial | `person` sem login + role dono; sem mandato, sem contato de cobrança, sem "ausente" |
| 3 | Vários copropietarios / frações (60/40, cônjuges, herança indivisa) | ausente | índice único de 1 dono ativo; sem % de titularidade |
| 4 | Proprietário pessoa jurídica (empresa/fundo) com representante | ausente | `person` sem tipo natural/jurídica; representante sem modelo |
| 5 | Familiar/habitante que mora sem ser titular (cônjuge, filhos adultos) | parcial | colapsa em `residente`; sem parentesco, sem limite financeiro/voto por desenho |
| 6 | Arrendatario de longo prazo (inquilino residencial) | parcial | colapsa em `residente`; sem contrato, prazo, canon, garantias, quem paga cuota |
| 7 | Arrendatario comercial (local/oficina) | ausente | unidade comercial existe (`unit_kind`), ocupante comercial não |
| 8 | Subarrendatario / cesionário / ocupante derivado do inquilino | ausente | sem cadeia de título |
| 9 | Comodatário / usufrutuário / ocupante gratuito autorizado | ausente | sem tipo de título além dono/residente |
| 10 | Hóspede de curta duração autorizado (Airbnb e afins, reglamento permite) | ausente | só `unit_kind` turístico + proposta M69 `short_term_rental`; sem registro, prazo, RNT, autorização |
| 11 | Locação curta **não** autorizada pelo reglamento (detectar/impedir) | ausente | sem regra por copropiedad, sem sinal de portería, sem processo M25 |
| 12 | Visitante pontual pré-autorizado pelo morador | só spec | M3 E1 completo no papel; 0 rotas/tabelas |
| 13 | Visitante walk-in registrado na portería | parcial | `visitor_log` nome+hora, somente leitura; sem documento/unidade/saída/POST |
| 14 | Autorizado recorrente com prazo (cuidador, empregada diarista, corretor, familiar que visita) | só desenho | `unit_authorized` no modelo de papéis; 0 código |
| 15 | Trabalhador da unidade (doméstica, niñera, cuidador fixo) | só desenho | `unit_worker`/M72; regime D na pontuação |
| 16 | Apoderado/representante do dono (assembleia, trâmites) | domínio órfão | proxy-power puro, sem persistência |
| 17 | Menor de idade morador ou visitante | ausente | sem data de nascimento/responsável; M3 RN-11 pendente asesor |
| 18 | Sucessão/herdeiro, divórcio, adjudicação (troca de titular por evento legal) | ausente | sem fluxo, sem documento ligado, sem estado transitório |
| 19 | Venda/traspaso da unidade (sai dono, entra dono, histórico) | parcial | `valid_to` permite encerrar no papel; sem fluxo, paz y salvo, nem transferência de acessos/cartera |
| 20 | Fim de contrato/saída do inquilino e revogação de acessos | ausente | `memberships` sem prazo/revogação; credenciais (wifi/push/citofonía) sem cascata |
| 21 | Mesma pessoa, várias unidades no mesmo conjunto | parcial | schema permite N vínculos; sem tela/rota; polls/reservas resolvem unidade detida |
| 22 | Mesma pessoa: dona numa unidade, inquilina noutra / papéis em vários conjuntos | parcial | roles[] + N vínculos + troca de copropiedad; inquilino indistinguível de familiar |
| 23 | Unidade vazia/desocupada/em reforma (estado de ocupação) | ausente | sem status de ocupação; censo M18 é spec |
| 24 | Ocupante sem título / disputa de ocupação | ausente | sem estado contestado, sem processo |
| 25 | Imobiliária/administradora com mandato de locação e cobro ao inquilino | ausente | gap N13 catalogado; sem mandato no modelo |
| 26 | Profissional do residente autorizado a entrar (abogado, contador, prestador, saúde domiciliar) | só desenho | classe R no modelo de papéis; risco de virar membership e vazar tenant |

**Placar (contagem linha a linha da tabela): 26 situações = 0 suportadas · 8 parciais
(1, 2, 5, 6, 13, 19, 21, 22) · 5 só spec/desenho/domínio órfão (12, 14, 15, 16, 26) ·
13 ausentes (3, 4, 7, 8, 9, 10, 11, 17, 18, 20, 23, 24, 25).** Peças operáveis transversais
(criar pessoa/unidade, convidar login, listar visitante) existem, mas nenhuma situação de
ocupação fecha ponta a ponta num tenant real porque o vínculo pessoa↔unidade não tem
rota nem tela (L-01).

## 10. Matriz das partes do ecossistema (quem é afetado hoje)

| Parte | Interesse/direito | O que vê/decide/paga/contesta hoje | Furo |
|---|---|---|---|
| Copropietario residente | votar, pagar, autorizar | login por convite; reserva/poll se vínculo existir (seed/SQL) | não vê a própria unidade (403), não autoriza visita (sem fluxo) |
| Copropietario ausente | renda, voto remoto, cobrança ao inquilino | pessoa cadastral; nada operável | sem mandato/apoderado persistido, sem canal |
| Arrendatario longo prazo | morar, serviços, não ser tratado como dono | indistinguível de familiar (`residente`) | contrato/prazo/pagador invisíveis; voto barrado por RN-4 provisória |
| Familiar/habitante | acesso, citofonía, paquetes | idem `residente` | sem limite próprio; menor irrepresentável |
| Hóspede temporário | entrar/sair no prazo autorizado | nada (nem registro) | portería não sabe se é autorizado; reglamento sem regra executável |
| Visitante | entrar com autorização | nome numa lista somente-leitura | sem documento, unidade anfitriã, saída |
| Autorizado/trabalhador da unidade | acesso recorrente registrado | nada | entra como "visitante" genérico ou com login indevido |
| Apoderado | agir pelo dono no escopo do poder | domínio puro | sem persistência/validação em assembleia |
| Portería/vigilancia | saber quem pode entrar, bitácora | lista nome+hora | decide no escuro; sem autorização prévia consultável |
| Admin PH / administradora | cadastro fiel, cobrança, convivencia | cria pessoa/unidade, convida login | não vincula pessoa↔unidade pela UI; cadastro nasce incompleto |
| Consejo | governo sem expor PII | lê unidades e nomes de pessoas | sem censo de ocupação agregado |
| Revisor fiscal/contador | cartera por unidade pagadora | coeficiente por unidade | pagador (dono × inquilino) não modelado |
| Profissional classe R/C | entrar/atender com mandato | nada (classe R) | risco de membership indevida |
| Plataforma | suporte sem impersonar | papéis de plataforma | `platform_operator` dentro do tenant; suporte sem escopo de ocupação |

## 11. Lacunas numeradas (severidade e dono sugerido)

Severidade: **P0** bloqueia operar um conjunto real com ocupação fiel · **P1** bloqueia
situações comuns ou cria risco jurídico/segurança · **P2** completude.

| # | Sev | Lacuna | Evidência | Dono sugerido |
|---|---|---|---|---|
| L-01 | P0 | Sem rota/tela/contrato para criar, encerrar, listar vínculo pessoa↔unidade; vínculo só por seed/SQL | §5-6; handlers directorio | SD+DB+FDE |
| L-02 | P0 | Arrendatario não existe: inquilino = `residente` genérico, sem contrato/prazo/pagador | check 2 papéis; 0 `inquilino` | SD+DB |
| L-03 | P0 | Acesso (`memberships`) sem vigência/revogação: quem sai mantém login | `schema.ts:122-135`; sem DELETE | SEG+DB |
| L-04 | P0 | Dupla fonte RBAC × vínculo sem sincronização nem regra de precedência | convite × `unit_membership` | SD+SEG |
| L-05 | P0 | Hóspede temporário/Airbnb sem identificação, autorização por reglamento ou prazo | 1 menção em proposta M69 | SD+SEG+FDE |
| L-06 | P0 | Visitante sem autorização prévia, documento, unidade, check-out; escrita inexistente | `visitor_log` 4 colunas; só GET | SD+DB |
| L-07 | P1 | Um único dono ativo; sem frações, co-propriedade, PJ proprietária/representante | índice único parcial | DB+SD |
| L-08 | P1 | Familiar/menor/trabalhador/autorizado sem representação nem limites | desenho §D não implementado | SD+FDE |
| L-09 | P1 | Apoderado é domínio órfão; assembleia sem poder persistido | proxy-power sem I/O | SD+DB |
| L-10 | P1 | Documento de identidade texto livre, sem catálogo/verificação; evidência (escritura/contrato) sem FK ao vínculo | `handlers.ts:228`; `document_*` sem FK | DB+SEG |
| L-11 | P1 | Vigência inconsistente entre consumidores (polls só `valid_to IS NULL`); sem check de janela nem anti-sobreposição | `polls/store.ts:270` | DB |
| L-12 | P1 | Onboarding importa unidades, não pessoas/vínculos; tenant real nasce sem ocupação | CSV só de unidades | FDE+DB |
| L-13 | P1 | Copropietario não lê a própria unidade/coeficiente (US-4 spec-only, 403 hoje) | M1:98,152 | FDE |
| L-14 | P1 | Sem cascata de saída: wifi, push, citofonía, reservas, paquetes não encerram com o vínculo | ausência de fluxo | SEG+INT |
| L-15 | P1 | Mandato de cobro ao arrendatario / propietario ausente sem modelo (gap N13) | reanálise concorrência:130 | SD+DB |
| L-16 | P1 | `supervisor_seguridad` impersistível trava destrave de porta p/ visitante/hóspede | roles × checks | SEG+DB |
| L-17 | P2 | Censo de ocupação/mudanza só spec (M18), sem estado vazia/reforma/contestada | M18 spec-only | SD |
| L-18 | P2 | Sucessão/divórcio/venda sem fluxo nem estado transitório auditado | ausência | SD+DB |
| L-19 | P2 | Locação comercial (local/oficina) sem ocupante nem regras próprias | `unit_kind` sem ocupante | SD |
| L-20 | P2 | Classe R (profissional do residente) sem modelo; risco de membership vazante | modelo de papéis P0-4 | SEG+SD |
| L-21 | P2 | Retenção/anonimização de person/visitante provisória, sem rota (Q-3 M1, D-7 M3) | specs | SEG+Legal |
| L-22 | P2 | Sem auditoria de escrita do vínculo (quem vinculou/encerrou, com que evidência) | `access_audit_log` com 11 ações fechadas | SEG+DB |

## 12. O que esta evidência entrega para as próximas etapas

1. A base reaproveitável é real mas estreita: `person` + `unit` + `unit_membership`
   (FKs compostas, RLS, vigência por data) + convite com TTL + coeficiente por unidade.
   Evoluir o check de papéis e dar ciclo de vida ao vínculo é caminho mais curto que
   tabela nova paralela — alinhado ao desenho já feito no modelo de papéis (§3.3).
2. Qualquer desenho novo precisa decidir, com todas as partes (§10): título de ocupação
   × papel de acesso (são eixos diferentes), prazo obrigatório para temporário, evidência
   exigida por título, quem autoriza (dono × morador × admin), quem paga, quem vota,
   cascata de revogação e regra do reglamento para curta duração.
3. Decisões que são do Julio/asesor e não desta evidência: habilitar curta duração por
   padrão ou só por reglamento (M69 D-3), voto do arrendatario com/sem poder (M1 Q-2),
   documento obrigatório do visitante/hóspede e retenção (M3 RN-1/RN-9), e se a plataforma
   apenas **identifica** o temporário autorizado (recomendado pela evidência) sem virar
   operadora imobiliária (blueprint D12).

## 13. Leitura na taxonomia de dois ramos (correção do Julio, 2026-12-12 14:35 -05)

Reorganizando a evidência acima nos dois ramos exigidos: **Proprietários** — hoje só `copropietario` existe como vínculo, sem frações, PJ, usufruto, herança ou fidúcia; **Inquilinos** — nenhum vínculo próprio existe (`inquilino` = 0 ocorrências; arrendatário, temporário/Airbnb, subarrendamento, comodato, familiar e comercial colapsam em `residente` ou não existem). **Fora dos dois ramos** — visitante existe só como lista somente-leitura; apoderado é domínio órfão; empregado doméstico, ocupação irregular e depositário judicial não existem. A categoria de ramo, portanto, não existe hoje nem no modelo de dados nem nas telas: é criação nova da spec (anexo 03), não reorganização de algo presente.

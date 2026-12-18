# M14 — Shells de dashboard DB-0 a DB-F

Status de evidência: `parcial` (há páginas e APIs de módulos, mas o catálogo e a composição comum dos shells descritos aqui não existem como implementação completa).
Status de preparação: `documentado` — não `pronto`; decisões abertas permanecem em §12.
Jurisdição aplicável: `CO`; UI voltada ao usuário em español de Colombia (`es-CO`), prosa técnica em português brasileiro e identificadores técnicos em inglês.

## 1. Escopo

Esta extensão de M14 especifica os sete shells DB-0 a DB-F, sua entrada por papel, layout, âmbito de dados, contratos de API e limites de apresentação. M14-dashboards.md continua sendo a especificação do motor de layout e permissões; esta spec não a substitui. Cada shell é fullstack: uma tela e uma rota de API; ausência de origem de dados é dependência explícita, nunca justificativa para conteúdo fictício não identificado.

Diagnóstico do baseline `origin/main`:

- `App.tsx` monta uma única aplicação web; `dashboardFor` seleciona a entrada por grupos visíveis e regras especiais, não por tabela completa papel→shell (`apps/web/src/App.tsx:1-20`; `apps/web/src/components/app/nav.ts:73-95`).
- DB-A `/director` e DB-C `/contador` não têm shell próprio registrado; `featureRoutes` inclui `plataforma`, mas não `/director` nem `/contador` (`apps/web/src/features/registry.ts:1-30`). A navegação mantém `accountant` em `/consejo` até existir painel financeiro (`apps/web/src/components/app/nav.ts:88-95`).
- A SPA usa `/plataforma`; a fonte aceita de DB-0 declara `/platform`, enquanto ADR-009 lista `/plataforma` como rota registrada da SPA. A ADR não decide o nome canônico do shell (`apps/web/src/components/app/nav.ts:73-75`; `docs/programa/dashboard-plataforma-saas.md:7-8`; `docs/architecture/adr/ADR-009-astro-public-saas-spa.md:48-54`).
- DB-0 já tem APIs de CRM/onboarding/comercial sob `/v1/platform/*` (`apps/api/src/app.ts:572-585`); ADR-050 limita criação do casco de tenant a `platform_operator` e separa a escrita da plataforma dos dados do tenant. Isso não comprova o shell DB-0 completo (`docs/architecture/adr/ADR-050-onboarding-casco-do-tenant.md:13-22`).
- DB-D está registrado em `apps/api/src/app.ts:385-387`; o handler lê aprovações M36 do Postgres e devolve `null` para campos M32 sem persistência, não 501 nem fixture (`apps/api/src/modules/council/handlers.ts:19-41`).
- DB-B `/admin` concentra tabelas, gráficos, SAC, PQRS e formulários em `AdminPage` (`apps/web/src/features/administracion/pages/AdminPage.tsx:626-674`).
- DB-E/F são apps iOS/Android alvo; `/residente` e `/porteria` web são superfícies provisórias (`docs/programa/mapa-dashboards-completo.md:40-65`; `apps/web/src/features/registry.ts:17-30`).
- Há dois conjuntos de componentes KPI; unificação permanece backlog, sem presumir equivalência (`apps/web/src/features/plataforma/pages/PlataformaPage.tsx:8`; `apps/web/src/features/consejo/pages/ConsejoPage.tsx:9-12`).

Perfis e superfícies seguem também `docs/product/modelo-departamentos-perfil-cliente.md:79-91`; profissionais externos e fornecedor não ganham papel/shell por inferência.

Inclui a definição integral dos shells, widgets e regras de navegação/isolamento; não transfere ao M14 o cálculo nem a propriedade dos dados dos módulos-fonte.

Shells e conteúdo alvo (referências de widget são catálogo, não declaração de disponibilidade do dado):

| Shell | Rota / superfície | Layout | Papéis de entrada | Âmbito de dados | Widgets | Não pode mostrar |
| --- | --- | --- | --- | --- | --- | --- |
| DB-0 | `/platform` (fonte aceita; SPA `/plataforma`, decisão M14S-D-01 pendente) | Console interno SaaS/CRM | `platform_operator`, `platform_support`, `platform_finance`, `platform_compliance`; `superadmin` somente CTO/fundadores, grants efetivos pendentes | `platform_id`; administração SaaS e CRM interno autorizados; detalhe operacional L2 somente por suporte auditado | W-P0–W-P8 e CRM autorizado | Operação unitária, PQRS, nómina de portería, saldo residente; CRM não equivale a acesso operacional L2. |
| DB-A | `/director` | Portfolio consolidado; drill-down para DB-B autorizado | `director`; sem grant de coordenação inferido | `management_company_id` e copropiedades liberadas por membership/contrato | W-D1–W-D6, W-A7; centro jurídico conforme contrato | Ações individuais de portería, listas nominais L3, dados fora da administradora/contrato. |
| DB-B | `/admin` | Home operacional de uma copropiedade ativa, navegação por módulos e seletor conforme membership | `admin_ph`; coordenação somente com grant existente verificado | Um `coproperty_id` ativo, RLS de tenant | W-A1–W-A6, W-B7–W-B10 | Ranking/mora de outras sedes; bitácora em lista mesclada. |
| DB-C | `/contador` (destino proposto; fallback atual `/consejo`) | Área contábil de leitura/exportação | `accountant`; `revisor_fiscal` não recebe DB-C por inferência | Subset atribuído de `coproperty_id` | Sem IDs W-*; M13 é dono do painel e conteúdo NIIF | PQRS operacional, sedes não atribuídas, dados pessoais sem necessidade contábil. |
| DB-D | `/consejo` | Resumo de governança e aprovações M36 autorizadas; consulta a widgets M14 durante transição | `presidente_consejo`, `consejero`, `tesorero_consejo`, `secretario_consejo`; revisor fiscal apenas conforme grant de leitura existente | Um `coproperty_id` | Widgets M14; fontes M32/M36 disponíveis | Operação administrativa/portería, outra copropiedade, ações além do grant. |
| DB-E | App GestiaPH Residente (iOS/Android); web `/residente` provisória | Home “Mi unidad” + acessos pessoais | `residente`, `copropietario` | `unit_id` e membership | W-E1–W-E2 | Painel administrativo, unidade alheia, anúncios não aprovados. |
| DB-F | App GestiaPH Campo (iOS/Android); web `/porteria` provisória | Home por função/turno | `porteria`, `staff`; grant de `supervisor_seguridad` pendente | `coproperty_id` autorizado e turno/função | Sem IDs W-*; M3/M4/M11/M21 conforme módulo | Saldos financeiros e dados sem pertinência à tarefa/turno. |

### Perfis de cliente e correspondência com shells

Os IDs P-* são os confirmados no modelo de departamentos. Advogado externo e fornecedor não têm ID P-* canônico nesta spec.

| Perfil | Shell / superfície M14 | Escopo | Limite / estado |
| --- | --- | --- | --- |
| P-PLT — interno GestiaPH | DB-0 `/platform` (rota pendente) | `platform_id`, CRM e administração SaaS | Exclusivo a funcionário/identidade interna autorizada e grant L0. |
| P-ADM — administradora | DB-A `/director`; DB-B `/admin` no contexto concedido | `management_company_id`; detalhe `coproperty_id` | Só portfolio e condomínios liberados. |
| P-COP — condomínio com administradora | DB-B `/admin`; DB-D `/consejo` conforme papel | `coproperty_id` | Um condomínio, grants do papel. |
| P-AUTO — autogestionado | DB-B `/admin`; DB-D conforme grant | `coproperty_id` | Sem portfolio de administradora. |
| P-CON — contador/revisor | DB-C `/contador` proposto; DB-D só grants existentes | Subset de `coproperty_id` | M13 é dono do painel; fallback `/consejo` até painel financeiro existir. |
| P-RES — residente/copropietário | DB-E app Residente; web provisória | `unit_id` e membership | Somente unidades vinculadas. |
| P-CAM — campo/portería/staff | DB-F app Campo; web provisória | Copropiedad, função e turno | Somente operação autorizada. |
| P-CTR — construtora/entrega | Sem shell M14 confirmado; onboarding temporário | Vínculo temporal de projeto | Escopo/expiração exigem contrato próprio. |
| P-OTR — outros | DB-B quando aplicável | `coproperty_id` | PH mixto conforme GAP-16. |
| Advogado externo | Centro jurídico DB-B direto ou DB-A via administradora | Um condomínio ou subset contratualmente liberado | Papel `legal_external` ausente; regras propostas RN-11–13. |
| Fornecedor (`proveedor`) | Portal M43, não shell DB-0–DB-F | Convocação/contrato ao qual foi convidado | M43 está em fixture; sem navegação interna de cliente. |

**Proposta de desenho (não decidida pelo CEO):** conservar rotas de cliente descritas nas fontes e resolver a divergência DB-0 apenas pela M14S-D-01, sem consolidar a rota como decisão.
## 2. Bloqueios
| Gate / dependência | Estado canônico / fonte | Efeito sobre liberação |
| --- | --- | --- |
| M2 — matriz de papéis | Grants M14 ainda incompletos. M14 D-3/D-4 preservam `platform_operator` como L0 padrão, `superadmin` restrito a CTO/fundadores e cinco roles L0; M21 D-3 decide `vigilancia`/`supervisor_seguridad`, sem grant DB-F. | Não inferir grants de shell/widget pela existência de role. |
| G-TENANT | `cumplido` revogável; opção B’ continua gate de go-live e nenhum tenant pode ir a produção antes dela. | Cumprimento não é liberação irrestrita de produção (`docs/architecture/adr/ADR-036-modelo-confianca-guc-tenant.md:31,46,56-61`; registro canônico `docs/programa/gates/decisoes-autonomas.md:19`). |
| G-PLATFORM-ADMIN, G-LEGAL-COBRANZA | `abierto` no registro canônico. | Bloqueiam DB-0/CRM/suporte GA e centro jurídico (`docs/programa/gates/decisoes-autonomas.md:33,43`). |
| G-OPS, G-FISC, G-PAY | `en progreso` no registro canônico. | Widgets dependem de fonte e gate liberados (`docs/programa/gates/decisoes-autonomas.md:22-23,45`). |
| G-COUNCIL-SHELL | `doc cumplido`, não GA; consta no Crítico, não no registro de gates. | DB-D especificável; GA ainda depende de UI e gates aplicáveis (`docs/programa/critico-consolidado.md:43`). |
| G-LEGAL-MSA | Aberto como requisito jurídico do centro M22; cláusula de encargado sujeita a asesor. | PII profissional bloqueada até base contratual/parecer (`docs/product/modulo-gestion-juridica.md:66-70`). |
| G-OBS-DASHBOARD, G-MOBILE-STORE | `abierto`; auditoria/PII/retenção/export pendentes e binaries nativos ausentes. | Bloqueiam GA observabilidade e DB-E/F nativos (`docs/programa/critico-consolidado.md:50,52`). |
| Decisões §12 | Pendentes do dono indicado; IDs locais M14S-D-* não substituem IDs canônicos. | Não resolvidas por esta proposta. |

Estados e fontes canônicas: `docs/programa/gates/decisoes-autonomas.md:17-45`; decisões CEO `docs/programa/decisoes-ceo-2026-12-10.tsv:121-122,419-429`; gates não listados no registro consultados no Crítico.
## 3. Atores e permissões
✔ = entra no shell sob grants; ✖ = sem acesso. A autorização é aplicada na API e na rota do cliente; ocultar navegação não substitui autorização.
| Papel / perfil | DB-0 | DB-A | DB-B | DB-C | DB-D | DB-E | DB-F |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `platform_operator`, `platform_support`, `platform_finance`, `platform_compliance` | ✔ interno L0 | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| `superadmin` | ✔ somente CTO/fundadores; grants efetivos pendentes | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| `director` | ✖ | ✔ | conforme membership/grant | ✖ | ✖ | ✖ | ✖ |
| `admin_ph` | ✖ | ✖ | ✔ | ✖ | leitura somente grant aprovado | ✖ | conforme escopo operacional |
| `accountant` | ✖ | ✖ | ✖ | ✔ subset atribuído | leitura conforme grant existente | ✖ | ✖ |
| `revisor_fiscal` | ✖ | ✖ | ✖ | ✖ | ✔ leitura conforme grant existente | ✖ | ✖ |
| `presidente_consejo`, `consejero`, `tesorero_consejo`, `secretario_consejo` | ✖ | ✖ | ✖ | ✖ | ✔ grants M36 | ✖ | ✖ |
| `residente`, `copropietario` | ✖ | ✖ | ✖ | ✖ | ✖ | ✔ própria unidade | ✖ |
| `porteria`, `staff` | ✖ | ✖ | escopo explicitamente concedido | ✖ | ✖ | ✖ | ✔ turno/função |
| `supervisor_seguridad` | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | pendente grant de entrada/widgets |
| Advogado externo (`legal_external`, ausente) | ✖ | ✖ | proposta: escopo contratado RN-11–13 | ✖ | ✖ | ✖ | ✖ |
| Fornecedor (`proveedor`) | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |

O papel `accountant` existe, mas não há mecanismo completo para escopo profissional por contrato. `legal_external` não existe em `apps/api/src/auth/roles.ts:6-25`; sem papel ou grant por inferência.

`*` DB-0 é exclusivo de identidade interna de funcionário GestiaPH **e** grant L0, validado na UI e API. Papel cliente, inclusive multi-role, não dá DB-0. Suporte L2 requer sessão explícita, `support_session_id`, alvo, motivo, prazo máximo de quatro horas e log imutável; não abre CRM.
## 4. Histórias e regras de negócio
### Histórias de usuário

- **US-1:** Como operador interno GestiaPH, quero acompanhar saúde, CRM e ciclo de vida SaaS em DB-0 sem misturar dados operacionais dos conjuntos.
- **US-2:** Como director da administradora, quero acompanhar portfolio permitido e abrir condomínios liberados.
- **US-3:** Como administrador PH, quero indicadores operacionais da copropiedade ativa.
- **US-4:** Como contador, quero consultar dados contábeis dos condomínios atribuídos.
- **US-5:** Como integrante do consejo, quero consultar rendição e aprovações da minha copropiedade.
- **US-6:** Como residente, quero consultar minha unidade na superfície web provisória, sem substituir o app nativo.
- **US-7:** Como profissional de campo, quero ver somente tarefas da função/turno autorizados.
- **US-8:** Como advogado externo ou contador contratado, quero consultar somente o condomínio/subset liberado pelo vínculo vigente.
- **US-9:** Como cliente, quero contratar no marketplace ou convidar meu advogado/contador atual, sem depender de cadastro público ou de trocar de relacionamento.
- **US-10:** Como cliente que convidou um profissional, quero que ele fique vinculado após concluir o cadastro e poder substituí-lo sem apagar seu cadastro.
| RN-11 | **Proposta de desenho (não decidida pelo CEO; confirmar detalhes com CPO):** vínculo profissional direto limita advogado/contador ao `coproperty_id` contratante; vínculo via administradora limita aos condomínios liberados por ela, não ao portfolio integral. | T-11: negar condomínio não contratado no vínculo direto e sede não liberada no vínculo via administradora; permitir somente allowlist vigente. |
| RN-12 | **Proposta de desenho (não decidida pelo CEO):** profissional não acessa DB-0 nem cartera bruta, salvo quando o contrato de cobrança explicitamente inclui esse acesso e os gates aplicáveis estão liberados. | T-12: negar DB-0 e cartera sem cláusula; com cláusula válida, limitar aos dados e condomínios contratados. |
Os dois caminhos válidos de entrada são: contratação pelo marketplace, que gera o cadastro; ou convite enviado pela plataforma por qualquer cliente, inclusive para profissional com relacionamento prévio fora do marketplace, com orientação para concluir o cadastro. Não existe cadastro público nem auto-cadastro. O vínculo ao cliente convidante é aplicado automaticamente na conclusão. Os detalhes de histórico temporal, não exclusividade, revogação e ciclo de convite abaixo são **proposta de desenho (não decidida pelo CEO)**.

### Regras e testes de aceitação

| Regra | Regra de negócio | Teste que falharia sem a regra |
| --- | --- | --- |
| RN-1 | Shell inicial vem de mapeamento explícito `role -> shell` com precedência determinística para múltiplos papéis, não da ordem do menu. | T-1: papéis concorrentes + grupos reordenados ainda selecionam o shell prioritário. |
| RN-2 | `dashboardFor`, `routeAccess` e API aplicam a mesma política; rota direta sem grant é negada. | T-2: negar URL e endpoint sem papel/grant. |
| RN-3 | DB-0 é console interno GestiaPH de administração SaaS e CRM; exige identidade interna e grant L0 na UI/API. Identidade cliente, inclusive multi-role, não entra; L2 exige suporte auditado e é separado do CRM. | T-3: cliente simples/multi-role falha em UI/API; suporte vencido/revogado/de outro alvo não acessa L2 nem CRM. |
| RN-4 | DB-A restringe ao `management_company_id` e às copropiedades liberadas por membership/contrato; drill-down para DB-B por `director` exige grant de coordenação já existente, nunca inferido. | T-4: negar outra administradora, sede não liberada e coordenação sem grant. |
| RN-5 | DB-B/C/D restringem ao `coproperty_id` ou subset atribuído; RLS/autorização também isolam layouts e configurações persistidos pela chave de escopo. | T-5: leitura/alteração de resumo, layout ou config em outro tenant é negada sem revelar existência. |
| RN-6 | DB-E limita unidades vinculadas; DB-F limita copropiedade, função e turno autorizados. | T-6: residente não lê unidade alheia; campo não lê turno/conjunto alheios. |
| RN-7 | Widgets respeitam allowlist do shell; DB-0 sem operação unitária/PII salvo suporte mascarado; DB-A sem portería individual; DB-B sem ranking de outras sedes; DB-C sem PQRS; DB-D só grants; DB-E sem administração/anúncios não aprovados; DB-F sem saldo financeiro ou dados sem pertinência. | T-7: payload UI/API rejeita campos/widgets proibidos em cada shell. |
| RN-8 | Widget só é publicado com fonte, grant e gate liberados; dado ausente fica indisponível, nunca inventado. | T-8: fonte, grant ou gate ausente impede métrica e fixture silenciosa. |
| RN-9 | Logs de portería DB-A/DB-B não são lista irrestrita ou mesclada; drill-down/paginação preservam escopo da sede. | T-9: tentativa de mesclar sedes ou remover limite continua isolada e limitada. |
| RN-10 | Copy `es-CO`, fuso `America/Bogota`; CO usa COP inteiro (`amount_cop bigint`), sem float. Arredondamento é do módulo-fonte e seu dono declara regra antes de exibir derivado. | T-10: validar unidade/moeda/arredondamento, locale e fuso, sem COP implícito fora de CO. |
| RN-11 | **Proposta de desenho (não decidida pelo CEO; confirmar detalhes com CPO):** vínculo profissional direto limita advogado/contador ao `coproperty_id` contratante; vínculo via administradora limita aos condomínios liberados por ela, não ao portfolio integral. | T-11: negar condomínio não contratado no vínculo direto e sede não liberada no vínculo via administradora; permitir somente allowlist vigente. |
| RN-12 | **Proposta de desenho (não decidida pelo CEO):** profissional não acessa DB-0 nem cartera bruta, salvo quando o contrato de cobrança explicitamente inclui esse acesso e os gates aplicáveis estão liberados. | T-12: negar DB-0 e cartera sem cláusula; com cláusula válida, limitar aos dados e condomínios contratados. |
| RN-13 | Dados pessoais do profissional dependem de cláusula de encarregado válida (G-LEGAL-MSA); **[PENDENTE-ASESOR]** parecer jurídico antes da liberação. | T-13: negar PII sem cláusula/gate; quando autorizado, registrar base contratual e auditar acesso. |
| RN-14 | **Regra confirmada pelo CEO em 2026-12-11:** advogado e contador só ingressam após cadastro na plataforma; não há cadastro público nem auto-cadastro. O cadastro pode ser gerado pela contratação do marketplace ou orientado por convite enviado pela plataforma por qualquer cliente, que instrui o profissional a concluir o cadastro; o cliente pode convidar profissional externo com quem já tenha relacionamento. | T-17: tentativa de cadastro público/auto-cadastro não cria conta; contratação no marketplace gera o fluxo de cadastro e convite da plataforma orienta o profissional, inclusive se ele não constava no marketplace. |
| RN-15 | **Regra confirmada pelo CEO em 2026-12-11:** ao concluir o cadastro, o profissional fica automaticamente vinculado ao cliente que o convidou como responsável e passa a integrar o marketplace para seleção por outros clientes. O cliente pode trocar de profissional a qualquer momento, sem prejuízo ao profissional, cujo cadastro e presença na base permanecem. | T-18: após conclusão, verificar vínculo responsável e disponibilidade para outros clientes; após troca a qualquer momento, verificar perda de vínculo ativo sem apagar cadastro ou presença na plataforma. |
| RN-16 | **Proposta de desenho (não decidida pelo CEO):** vínculo de responsável é trocável e não exclusivo; cada período de responsabilidade é preservado no histórico para determinar o escopo do dashboard em cada período. | T-19: substituir responsável encerra o período anterior e inicia novo período sem sobrescrever histórico; consulta histórica retorna escopos correspondentes às datas. |
| RN-17 | **Proposta de desenho (não decidida pelo CEO):** a substituição revoga o acesso do profissional antigo ao escopo do cliente, sem excluir seu cadastro nem removê-lo da plataforma. | T-20: após troca, negar acesso do profissional anterior ao condomínio, mantendo conta e listagem de marketplace existentes. |
| RN-18 | **Proposta de desenho (não decidida pelo CEO):** convite expira, pode ser reenviado e reserva o profissional convidado ao fluxo daquele convite até concluir o cadastro; não permite ingresso por outro caminho durante a pendência. | T-21: convite vencido não conclui cadastro; reenvio gera convite utilizável; antes da conclusão, bloquear entrada por convite concorrente ou cadastro autônomo. |

Fontes: regras shell em `docs/programa/dashboard-plataforma-saas.md:21-24,38-48,50-57`; isolamento em `docs/programa/modelo-clientes-dashboards-integrados.md:76,106-115,144-177`; perfis em `docs/product/modelo-departamentos-perfil-cliente.md:79-91`; profissionais em `docs/product/modulo-dashboard-asesoria-juridica-cobranza.md:15-30,98-108,166-177`. RN-10 segue M14 D-5 no TSV CEO `docs/programa/decisoes-ceo-2026-12-10.tsv:122`.
## 5. Modelo de dados
Esta extensão não declara tabelas existentes. O motor em `M14-dashboards.md` continua normativo; esta spec define valores por shell. DB-0 usa `platform_id`/agregados e CRM interno; DB-A `management_company_id`; DB-B/C/D `coproperty_id`; DB-E `unit_id`; DB-F `coproperty_id` + turno/função. Layouts e configurações persistidos herdam isolamento por escopo, não apenas os resumos.

| Entidade / fonte | Dados usados | Propriedade / chave | Situação |
| --- | --- | --- | --- |
| M3, M4, M5, M6, M7, M8, M11, M13, M15, M16, M21, M22, M29-M36 | KPIs/cards conforme grants | Chave da entidade-fonte; filtro do shell | Dono é módulo fonte; não duplicar domínio em M14. |
| Catálogo, layout e grants | IDs DB-0…DB-F, composição, grant, versão | Definição global; escopo no layout | Planejado em `M14-dashboards.md:85-154`; motor incompleto. |
| Sessão de suporte | ator, `support_session_id`, alvo, motivo, TTL, auditoria | L0→L2 auditado | Não abre CRM. |
| CRM interno | Leads, propostas e onboarding | `platform_id`/grant L0 | Rotas comerciais existem; ADR-050 limita criação do casco a `platform_operator` e delimita a escrita da plataforma (`docs/architecture/adr/ADR-050-onboarding-casco-do-tenant.md:13-22`). |

## 6. API
Rotas abaixo são contrato proposto, não alegação de implementação. Prefixo `/v1`; sessão autenticada define papel/escopo, parâmetros não ampliam grants. Resposta contém shell, escopo autorizado, `as_of`, estado do widget e dados mínimos. Erros: `401 unauthenticated`, `403 forbidden_role`/`forbidden_coproperty`, `404 shell_not_found`/`widget_not_found`, `409 version_conflict` para layout.

| Shell | Rota API de resumo | Permissão e filtro |
| --- | --- | --- |
| DB-0 | `GET /v1/platform/dashboard-summary` | Identidade interna + grant L0; SaaS/CRM L0; sem `coproperty_id`; suporte L2 em endpoint separado e auditado. |
| DB-A | `GET /v1/dashboards/director/summary` | `director`; `management_company_id` e condomínios liberados. |
| DB-B | `GET /v1/dashboards/admin/summary?coproperty_id=` | `admin_ph`; `director` somente com grant de coordenação existente; membership e `coproperty_id`. |
| DB-C | `GET /v1/dashboards/accounting/summary?coproperty_id=` | `accountant`; subset atribuído; painel/valores M13. |
| DB-D | `GET /v1/council/dashboard-summary` durante transição | Conselho/RF/admin apenas conforme grants; D-8 manda migrar o resumo para o registro de widgets, mantendo a integração com o endpoint atual somente durante a transição. |
| DB-E | `GET /v1/dashboards/resident/summary` | Sessão L3; unidades vinculadas. |
| DB-F | `GET /v1/dashboards/field/summary` | Grant de campo; turno e conjunto autorizados. |
| Centro jurídico | Contratos M22/M8 DB-A/DB-B | Profissional externo somente por RN-11–RN-18; não implica `legal_external` implementado. |

Contrato comum/layout continuam em `M14-dashboards.md:156-170`. `Idempotency-Key` não se aplica a GET; escritas financeiras pertencem aos módulos donos.
## 7. Eventos
Não se introduz evento de composição: a spec-base M14 define visualização, acesso negado e alteração de layout via outbox. M14 é produtor e M37 consumidor de uso/auditoria; nenhum evento inclui valor de widget, detalhe de unidade ou PII. T-14/T-15 verificam emissão, entrega e ausência de dado sensível, inclusive em negação.
## 8. Requisitos não funcionais
- **Isolamento:** aplicar RN-3 a RN-6 e RN-11 a RN-18 no servidor, dados, layouts e configurações. T-3–T-6 e T-11–T-21 cobrem os casos.
- **Acessibilidade e idioma:** produto em `es-CO`; padrões de navegação/acessibilidade do portal e apps; fuso CO `America/Bogota`.
- **Performance:** manter limites da spec-base M14; sem novo SLO.
- **Resiliência:** fonte/grant/gate ausente deixa widget indisponível sem falha total nem fixture silenciosa.
- **Jurisdição:** CO; pacote controla formato fiscal/moeda; Brasil fora do sistema conforme README de specs.
- **Retenção/auditoria:** retenção de uso M14 D-6/Q-2 está **[PENDENTE-ASESOR]** e bloqueada por G-OBS-DASHBOARD; não se confunde com retenção técnica M37 de 90 dias.

Gates herdados: G-TENANT, G-PLATFORM-ADMIN, G-LEGAL-COBRANZA, G-LEGAL-MSA, G-OBS-DASHBOARD e G-MOBILE-STORE; reconciliar divergências da spec-base pelo estado canônico.
## 9. Estado real no repo
| Shell / infraestrutura | Evidência em `origin/main` | Estado observado |
| --- | --- | --- |
| Aplicação/navegação | `apps/web/src/App.tsx:1-20`; `apps/web/src/components/app/nav.ts:73-95` | SPA e navegação compartilhadas; home segue grupos/regras especiais. |
| DB-0 / CRM | `apps/web/src/components/app/nav.ts:73-75`; `apps/api/src/app.ts:572-585`; `docs/architecture/adr/ADR-050-onboarding-casco-do-tenant.md:13-22` | SPA `/plataforma`; APIs comerciais/onboarding existentes; não equivalem ao shell completo. |
| DB-A / DB-C | `apps/web/src/features/registry.ts:1-30`; `apps/api/src/app.ts:385-400` | Sem shell web próprio `/director` ou `/contador`; há rota resumo DB-D, não resumo DB-A/C. |
| DB-B | `apps/web/src/features/administracion/pages/AdminPage.tsx:626-674` | Página concentra gráficos, SAC, PQRS e formulário; não é shell M14 completo. |
| DB-D | `apps/web/src/features/consejo/pages/ConsejoPage.tsx:66-88`; `apps/api/src/modules/council/handlers.ts:19-41`; `apps/api/src/app.ts:385-387` | UI presente; M36 é lido do Postgres e campos M32 sem persistência retornam `null`; M14 D-8 migra o resumo para registro de widgets durante a transição. |
| DB-E/F | `docs/programa/mapa-dashboards-completo.md:40-65`; `apps/web/src/features/registry.ts:17-30` | Alvo nativo; telas web provisórias. |
| KPI/motor | `apps/web/src/features/plataforma/pages/PlataformaPage.tsx:8`; `apps/web/src/features/consejo/pages/ConsejoPage.tsx:9-12`; `docs/specs/modulos/M14-dashboards.md:3` | Componentes KPI distintos; motor/registro comum incompletos. |

Widgets/dados não integrados dependem de módulos-fonte; nenhum shell é declarado integralmente `real`.
## 10. Testes
| Teste | Cobertura / história | Resultado esperado |
| --- | --- | --- |
| T-1 | RN-1, US-1…US-8 | Com papéis simultâneos e menu reordenado, precedência declarada sempre escolhe o shell esperado. |
| T-2 | RN-2, US-1…US-8 | Rota direta e endpoint sem grant negados na UI e API; catálogo filtra widgets por grants e escopo ativo. |
| T-3 | RN-3, US-1 | Cliente simples/multi-role não entra DB-0; sessão de suporte expirada, revogada ou de alvo distinto não lê L2; CRM separado. |
| T-4 | RN-4, US-2 | Administradora A não lê B nem sede sem vínculo/contrato liberado; `director` sem grant de coordenação é negado. |
| T-5 | RN-5, US-3…US-5 | Catálogo, resumos, layouts e configurações DB-B/C/D isolados por chave e subset; negar acesso sem revelar existência. |
| T-6 | RN-6, US-6/US-7 | Residente isolado por unidade; campo por turno, função e condomínio. |
| T-7 | RN-7, US-1…US-8 | Payload de cada shell não contém widget/campo proibido, inclusive chamada direta API. |
| T-8 | RN-8, US-1…US-8 | Fonte ausente, grant ausente ou gate fechado deixa widget indisponível, sem valor fictício. |
| T-9 | RN-9, US-2/US-3 | Logs de portería separados por sede; sem merge cross-sede nem paginação ilimitada. |
| T-10 | RN-10, US-1…US-8 | COP inteiro, arredondamento definido pelo módulo-fonte, locale `es-CO` e fuso Bogotá. |
| T-11 | RN-11, US-8 | Escopo direto/L1, allowlist, expiração contratual e auditoria por acesso corretos. |
| T-12 | RN-12, US-8 | Negar DB-0, outra administradora e cartera bruta sem cláusula; permitir apenas escopo contratado vigente. |
| T-13 | RN-13, US-8 | Negar PII sem cláusula/gate; auditar quando autorizado. |
| T-14 | RNF eventos, US-1…US-8 | Eventos aplicáveis emitidos por M14 e entregues a M37 via outbox, sem valor de widget/PII. |
| T-15 | RNF eventos, US-1…US-8 | Log de negação não inclui unidade, dado pessoal nem valor de widget. |
| T-16 | M14S-10, RNF acessibilidade | Regressão visual/uso confirma componentes KPI equivalentes e acessíveis antes de remover duplicados. |
| T-17 | RN-14, US-9 | Cadastro público/auto-cadastro não cria usuário; contratação no marketplace gera o fluxo de cadastro e convite enviado pela plataforma orienta o profissional convidado, inclusive se ele não constava no marketplace. |
| T-18 | RN-15, US-10 | Conclusão aplica vínculo responsável e inclui o profissional na base disponível a outros clientes; a troca a qualquer momento encerra o acesso do profissional substituído sem apagar seu cadastro ou presença na plataforma. |
| T-19 | RN-16, US-10 | Troca registra dois períodos sem sobrescrever histórico; consultas por data preservam o escopo de dashboard de cada responsável. |
| T-20 | RN-17, US-10 | Profissional substituído perde acesso ao escopo do cliente, mas mantém cadastro e presença na plataforma. |
| T-21 | RN-18, US-9 | Convite expirado não permite cadastro; reenvio pode ser concluído; convite pendente impede outro caminho de ingresso. |

## 11. Debate e decisões

Registro de debate: análise de impacto, não falas atribuídas. Recomendações sem aprovação explícita são **proposta de desenho (não decidida pelo CEO)** e estão escaladas a §12.

| Papel | Posição / condição |
| --- | --- |
| CEO | Decisões reservadas listadas em §12; preservar decisões canônicas já tomadas. |
| CTO | Separar contratos/filtros do servidor; resolver `/platform` versus `/plataforma`; efetivar grants. |
| SD | Home por papel e testes cross-tenant para API, layouts e configuração. |
| SA | Grants/escopos explícitos e fail-closed. |
| DP | PII e dados não atravessam tenant nem aparecem em eventos. |
| CPO | Confirmar profissionais externos, DB-C, fragmentação admin e rotas finais. |
| CFO | Validar indicadores e moeda; M13 dono do conteúdo contábil. |
| COO | Portfolio e operação por sede sem misturar detalhe de portería. |
| CMO | Copy es-CO e identidade consistente. |
| CHRO | Confirmar acessos de staff se novos módulos forem ligados. |
| CCO | Comparativos respeitam escopo contratual. |
| CCS | Dependências de suporte/atendimento. |
| CSO | DB-F e indicadores de segurança respeitam escopo operacional. |
| Legal | Sem parecer jurídico; cláusula de encargado e retenção **[PENDENTE-ASESOR]**. |
| Crítico | UI compartilhada não impede vazamento por API; T-2 a T-8 e T-11 a T-16 são gates de aceite. |

| ID local | Decisão / estado | Fonte / destino |
| --- | --- | --- |
| M14S-D-01 | Pendente CEO/CTO: rota canônica `/platform` (dashboard aceito) ou `/plataforma` (SPA registrada). **Proposta de desenho (não decidida pelo CEO):** manter contrato `/platform` até decisão; ADR-009 só documenta rotas SPA. | `docs/programa/dashboard-plataforma-saas.md:7-8`; `docs/architecture/adr/ADR-009-astro-public-saas-spa.md:48-54`; §12 |
| M14S-D-02 | Decisões M14 D-3/D-4 preservadas: `platform_operator` operador L0 padrão; `superadmin` restrito a CTO/fundadores e conjunto de cinco roles L0. Pendente fechar grants/migration efetivos, não reabrir composição. | `docs/programa/decisoes-ceo-2026-12-10.tsv:421-422`; `apps/api/src/auth/roles.ts:6-25`; §12 |
| M14S-D-03 | M21 D-3 decide `vigilancia` e `supervisor_seguridad`; pendente somente entrada DB-F e widgets/grants de shell. | `docs/programa/decisoes-ceo-2026-12-10.tsv:419,427,449`; §12 |
| M14S-D-04 | #612 mantém `accountant` em `/consejo` até existir painel financeiro próprio; M14 D-16 entrega DB-C/consolidado NIIF ao M13. CEO decide rota final e critérios de transição, com recomendação CPO. | `apps/web/src/components/app/nav.ts:88-95`; `docs/programa/decisoes-ceo-2026-12-10.tsv:121`; §12 |
| M14S-D-05 | Pendente CEO, com recomendação CPO: ordem de decomposição `/admin` e rotas finais. **Proposta de desenho (não decidida pelo CEO):** manter `/admin` durante decomposição sem fixar ordem; bloqueia M14S-4. | §12; backlog M14S-4 |
| M14S-D-06 | Pendente CPO: confirmar detalhes de implementação do escopo e ciclo contratual profissional, preservando as regras de cadastro/entrada já confirmadas pelo CEO em 2026-12-11. Parecer de dados pessoais/cláusula de encargado **[PENDENTE-ASESOR]** conforme G-LEGAL-MSA. | `docs/product/modulo-dashboard-asesoria-juridica-cobranza.md:15-30,98-108,166-177`; `docs/product/modulo-gestion-juridica.md:66-70`; §12 |
| M14S-D-07 | Divergência de escopo: M27 restringe a vitrine aos prestadores já cadastrados no conjunto com opt-in; regras CEO de 2026-12-11 ampliam o marketplace para advogados/contadores cadastrados por contratação ou convite de qualquer cliente. M27 fica parcialmente substituído quanto a esses profissionais; não editar M27 nesta rodada. | `docs/product/modulo-vitrine-profissionais.md:3-10,74-88`; §12 |

## 12. Perguntas abertas

| ID local / pergunta exata | Dono | Estado / nota |
| --- | --- | --- |
| M14S-D-01 — DB-0 usa `/platform` ou `/plataforma` como rota canônica? | CEO/CTO | **Proposta de desenho (não decidida pelo CEO):** conservar `/platform` no contrato até decisão. Fonte aceita declara `/platform`; ADR-009 registra rota SPA `/plataforma` sem decidir canonicalidade. |
| M14S-D-02 — Quais grants/migration efetivam roles L0 preservando `superadmin` somente para CTO/fundadores? | CEO/CTO | M14 D-3/D-4 e TSV 421-422 preservados; faltam grants efetivos, sem reabrir papéis decididos. |
| M14S-D-03 — Quais grants de entrada/widgets DB-F cabem a `supervisor_seguridad` e `vigilancia`? | CEO/CPO | M21 D-3 já decide papéis e grants de domínio; **proposta de desenho (não decidida pelo CEO):** entrada DB-F restrita a escopo explícito até decisão. |
| M14S-D-04 — Qual rota final e quais critérios permitem sair do fallback `/consejo` para DB-C? | CEO, com recomendação CPO | #612 preservado; M13 é dono do painel e NIIF. |
| M14S-D-05 — Qual ordem de decomposição `/admin` e quais rotas finais dos módulos? | CEO, com recomendação CPO | **Proposta de desenho (não decidida pelo CEO):** manter `/admin` durante a decomposição, sem fixar ordem; decisão bloqueia M14S-4. |
| M14S-D-06 — Quais detalhes de implementação do escopo e ciclo contratual para advogado/contador externo ainda precisam de validação do CPO? | CPO | Regras A/B de cadastro e ciclo de vida confirmadas pelo CEO em 2026-12-11; RN-11/RN-12 e RN-16–18 são **proposta de desenho (não decidida pelo CEO)**. PII depende de cláusula de encargado e parecer **[PENDENTE-ASESOR]**. |
| M14S-D-07 — Como reconciliar o escopo de marketplace de advogados/contadores com o opt-in e a origem de cadastro de prestadores em M27? | CPO | M27 é parcialmente substituído quanto a esses profissionais; regras CEO A/B prevalecem no escopo desta spec. M27 não foi alterado nesta rodada. |
| M14-D-6 / Q-2 — Qual prazo e fundamento de retenção de uso dos widgets? | Asesor legal CO | Proposta de 24 meses não aprovada: **[PENDENTE-ASESOR]** conforme `docs/programa/decisoes-ceo-2026-12-10.tsv:280`; G-OBS-DASHBOARD bloqueado. |
| M14S-B-01 — Como materializar vínculo profissional contratual e revogação? | CPO/CTO | Backlog M14S-11; `legal_external` não existe em `apps/api/src/auth/roles.ts:6-25`, e o papel `accountant` não oferece escopo profissional por contrato. |
| M14S-B-02 — Qual escopo e duração do onboarding de P-CTR? | CPO/CEO | Vínculo temporal de projeto precisa de decisão e critérios; sem shell confirmado. |
| M14S-B-03 — Como requisitos P-OTR/GAP-16 alteram shell e widgets? | CPO | Isolamento base `coproperty_id` permanece; requisitos de PH mixto dependem GAP-16. |
| M14S-B-04 — Quais permissões e fluxo do fornecedor `proveedor`? | CPO/Legal | Portal M43 segue fixture; G-VENDOR-PORTAL `doc cumplido`, não GA; sem shell cliente M14. |

## 13. Riscos e dependências

1. **M2 / roles:** grants efetivos DB-0/DB-F e identidade interna devem refletir decisões CEO; não inferir shell por enum.
2. **M3, M4, M5, M6, M7, M8, M11, M13, M15, M16, M21, M22, M29-M36:** donos de dados/widgets; dado ausente bloqueia widget, sem mock silencioso.
3. **M14-dashboards:** motor, catálogo, layout, grants e contrato de widget; esta extensão especializa shells sem substituí-los. M14 D-8 determina substituir a fixture anterior de `dashboard-summary` pelo registro de widgets; o endpoint atual, que já persiste M36 e retorna M32 ausente como `null`, permanece só na transição (`docs/programa/decisoes-ceo-2026-12-10.tsv:25`).
4. **M37/M34:** auditoria, observabilidade e retenção; retenção de uso **[PENDENTE-ASESOR]**, G-OBS-DASHBOARD aberto.
5. **Apps nativas / DB-E/F:** superfícies web provisórias não satisfazem alvo nativo; G-MOBILE-STORE aberto.
6. **Advogado/contador externos:** escopo proposto depende de CPO, vínculo auditável e gates G-LEGAL-MSA/G-LEGAL-COBRANZA; `legal_external` não implementado.
7. **Fornecedor e P-OTR/P-CTR:** M43 continua fixture; PH mixto depende GAP-16; onboarding construtora não tem shell/escopo temporal decidido.

## 14. Fora de escopo

- Reimplementar regras, cálculos ou persistência dos módulos que fornecem widgets.
- Substituir apps nativos DB-E/DB-F por páginas web permanentes.
- Decidir questões atribuídas a CEO/CPO em §12 ou alterar decisão canônica já tomada.
- Criar política de retenção, parecer legal ou prazo operacional sem dono e fonte aprovados.
- Painéis de telemetria M37: pertencem a M37, não são widgets de negócio M14.

## 15. Backlog

Cada item descreve trabalho, gate e critério verificável; não autoriza desenvolvimento antes dos gates aplicáveis. Ao implementar shell/fluxo, atualizar seed modular e `apps/api/src/db/seed/index.ts`, com dados demo es-CO e IDs estáveis.

| ID | Épica / perfil | Trabalho | Gate / decisão | Critério de aceite | Seed do módulo |
| M14S-1 | Shell registry — todos | Contrato compartilhado shell/widget, grants, precedência e catálogo filtrado por identidade/role/escopo | G-TENANT | T-1/T-2/T-5 verificam roteamento, catálogo filtrado e isolamento do catálogo/layout/config. | `apps/api/src/db/seed/modules/dashboard-platform.ts` |
| M14S-2 | DB-0 — P-PLT | UI DB-0 + API de resumo, W-P0–W-P8 e CRM/SaaS interno autorizado | G-PLATFORM-ADMIN, M2, M14S-D-01/02 | Identidade interna + L0; CRM separado de suporte L2; T-3 passa. | `apps/api/src/db/seed/modules/dashboard-platform.ts` |
| M14S-3 | DB-A — P-ADM | UI `/director`, API portfolio e W-D1–W-D6/W-A7 | G-TENANT, M8/M22, M14S-D-05 | Escopo de empresa e condomínios liberados; T-4/T-9. | `apps/api/src/db/seed/modules/dashboard-director.ts` |
| M14S-4 | DB-B — P-ADM/P-COP/P-AUTO/P-OTR | Decompor `/admin`, W-A1–A6/W-B7–B10; sem W-A7 | G-TENANT, G-OPS, fontes e M14S-D-05 | Decisão de ordem/rotas registrada; tenant isolado; T-5/T-7/T-8. | `apps/api/src/db/seed/modules/dashboard-admin.ts` |
| M14S-5 | DB-C — P-CON | Shell/API financeiro por subset; M13 dono dos dados/NIIF | M13, M2, G-TENANT, M14S-D-04 | Fallback `/consejo` até transição aprovada; subset e T-5/T-10. | `apps/api/src/db/seed/modules/dashboard-accounting.ts` |
| M14S-6 | DB-D — P-COP/P-AUTO/consejo | Migrar resumo ao registro de widgets M14; integrar UI/read-only M32/M36 | G-COUNCIL-SHELL (`doc cumplido`, não GA), G-TENANT, M14 D-8 | M36 persistido; M32 ausente retorna indisponível/null, sem fixture; transição e chave de tenant verificadas por T-5/T-7/T-8. | `apps/api/src/db/seed/modules/dashboard-council.ts` |
| M14S-7 | DB-E — P-RES | Home nativa e API por `unit_id`, W-E1/W-E2 | G-TENANT, M8/M9/M30, G-MOBILE-STORE | Só unidade/membership próprios; T-6. | `apps/api/src/db/seed/modules/dashboard-resident.ts` |
| M14S-8 | DB-F — P-CAM | Home nativa/API por turno/conjunto; grant supervisor não inferido | G-TENANT, M2, M3/M11/M21, G-MOBILE-STORE, M14S-D-03 | Turno/função limitam; T-6/T-7. | `apps/api/src/db/seed/modules/dashboard-field.ts` |
| M14S-9 | Home routing — todos | Tabela papel→shell compartilhada por `dashboardFor`/`routeAccess` | M2 e M14S-D-01–05 | Papéis simultâneos, ordem do menu e acesso direto cobertos por T-1/T-2. | sem seed: navegação sem dado/entidade. |
| M14S-10 | KPI components — todos | Consolidar componentes após confirmar compatibilidade visual/funcional | Sem gate de autorização/dados | T-16 confirma equivalência visual/uso e acessibilidade antes de remover duplicidade. | sem seed: não cria dado/fluxo. |
| M14S-11 | Profissionais externos — abogado/contador | Modelo de vínculo direto/via administradora, allowlist, expiração, auditoria e papel/convite; não habilitar `legal_external` antes de M16/M22 | M14S-D-06, CPO, G-LEGAL-MSA/G-LEGAL-COBRANZA/G-TENANT; PII **[PENDENTE-ASESOR]** | T-11–T-13; restrição a trabalho/contrato, sem outro portfolio/DB-0/cartera bruta não contratada. | Definir seed no módulo proprietário; sem seed M14 até decisão. |
| M14S-12 | Proveedor | Integrar portal sem shell cliente; resolver fixture M43 e perfil fornecedor | G-VENDOR-PORTAL, G-TENANT, M43 | Só convite/convocação própria; teste M43 dedicado. | `apps/api/src/db/seed/modules/vendor-portal.ts` quando aprovado. |
| M14S-13 | P-CTR/P-OTR | Escopo temporário onboarding construtora e GAP-16 | CPO/CEO, GAP-16, M1/G-TENANT | P-CTR com vínculo temporal; P-OTR isolado por condomínio e requisitos GAP-16 verificáveis. | Seed nos módulos proprietários após definir fluxo. |
| M14S-15 | Cadastro e vínculo de advogados/contadores — US-9/US-10 | Fluxos de contratação/convite, conclusão de cadastro, marketplace, vínculo temporal e revogação de acesso; especificar convite com expiração e reenvio. | RN-14–RN-18, M14S-D-06/07, CPO, G-LEGAL-MSA/G-LEGAL-COBRANZA/G-TENANT; PII **[PENDENTE-ASESOR]** | T-17–T-21; negar cadastro público/autônomo, acesso antigo pós-troca e duplicação de entrada durante convite pendente; manter histórico e cadastro na base. | Definir seed no módulo proprietário; sem seed M14 até decisão. |

M14S-14 — Perfis e camadas usam `docs/product/modelo-departamentos-perfil-cliente.md:79-91` e `docs/programa/modelo-clientes-dashboards-integrados.md:130-156`; advogado e fornecedor seguem contratos/gates M22/M8 e M43. Não alterar código ou seed nesta extensão documental.


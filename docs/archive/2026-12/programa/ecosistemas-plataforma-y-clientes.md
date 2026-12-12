---
title: Dos ecosistemas: plataforma GestiaPH (L0) y clientes (L1–L3)
status: accepted
locale: pt-BR (rótulos de producto em es-CO)
last_updated: 2026-12-10
owner: CEO delegado (coordenador do projeto), por delegação de Julio Cezar
supersedes_in_part: dashboard-plataforma-saas.md §2 (nomes de papéis), rascunho-matriz-papeis-plataforma.md (nomes de papéis)
---

# Dois ecossistemas: plataforma GestiaPH (L0) e clientes (L1–L3)

Este documento fixa o mapa de domínios, a convenção de nomes, os papéis, as árvores de rotas e a separação de dados entre os dois ecossistemas do GestiaPH. Ele é a referência para qualquer spec, migration, rota ou tela nova.

## 1. Princípio

O GestiaPH não tem dois, e sim **vários contextos de ator**, cada um com seu próprio ecossistema. Um mesmo nome de departamento (financeiro, administração, suporte, compliance) aparece em vários deles e **são domínios diferentes**: têm tabelas, papéis, rotas, telas e módulos separados.

Exemplo do pedido de Julio: o **financeiro da plataforma** cobra os clientes da GestiaPH (assinaturas, licenças). O **financeiro da administradora** cobra e paga em nome de vários conjuntos. O **financeiro do condomínio** (copropiedad) gerencia cotas, cartera e tesouraria. O **financeiro do residente** é o pagamento pessoal de cotas e reservas. Cada um é um contexto próprio.

### 1.1 Contextos de ator

| Contexto | Código | Atores (exemplos) | Pergunta que responde | Chave de dados |
| --- | --- | --- | --- | --- |
| **Plataforma** | `platform` | Equipe interna GestiaPH: operação, suporte, financeiro, compliance, vendas | Como a GestiaPH opera, cobra, atende, cumpre e vende | `platform_id`; agregados e registros comerciais; sem dado pessoal de residente |
| **Administradora** (empresa administradora, L1) | `management_company` | Diretor, coordenação, equipe da administradora | Como a administradora gerencia sua carteira de conjuntos | `management_company_id` |
| **Copropiedad** (condomínio, L2) | `coproperty` | Administrador PH, consejo, contador, revisor fiscal, portaria | Como o conjunto é administrado, financiado, comunicado e atendido | `coproperty_id` |
| **Residente** (L3) | `resident` | Proprietário, residente, convidado | Minha conta, minhas cotas, minhas reservas, meus pedidos | `unit_id` + `coproperty_id` |
| **Equipe de campo** (L3) | `field` | Portaria, staff de manutenção | Minhas tarefas, meus turnos, meus registros de acesso | `coproperty_id` + turno |
| **Outros usuários** | `partner` | Prestador de serviço, parceiro do marketplace, administradora licenciada, proveedor em cotação | O que eu ofereço ou entrego, e para quem | conforme vínculo (`coproperty_id`, `marketplace_partner_id`) |

Regra de fronteira: um contexto **não lê diretamente** tabelas de outro contexto. Quando a fronteira é cruzada, passa por um contrato explícito (evento, API ou sessão de suporte, §6).

### 1.2 Mapa resumido

Cada contexto tem seu próprio financeiro, administração, suporte e compliance quando o ator precisa deles. Exemplos já previstos no programa: a administradora tem financeiro próprio para pagamentos aos conjuntos (M35, M45 em modo portfolio); o conjunto tem financeiro de cotas (M8, M35); o residente tem financeiro pessoal (M8/M9 na app residente); a plataforma tem financeiro de assinatura (M60).

## 2. Mapa de domínios por contexto

Cada linha é um departamento; cada coluna é um contexto de ator. "—" significa que o contexto não tem esse departamento.

| Departamento | Plataforma | Administradora | Copropiedad | Residente / campo | Outros usuários |
| --- | --- | --- | --- | --- | --- |
| **Financeiro** | Assinaturas da GestiaPH, MRR, conciliação de licenças (**M60**); tesouraria L0 (M35) | Pagamentos e repasses aos conjuntos da carteira, faturação de honorários (M35 portfolio) | Cotas, cartera, tesouraria do conjunto (M8, M35, M45) | Pagamento pessoal de cotas e reservas (M8, M9) | Faturação do prestador ou parceiro (M24, M29, M30) |
| **Administração** | Clientes da GestiaPH: ciclo de vida, planos, licenças (**M59**) | Carteira de conjuntos, equipe, SLA por sede (M1, M31, M14 DB-A) | Unidades, residentes, actas (M1, M2) | Meu perfil e minha unidade (M1) | Cadastro e vínculos da administradora licenciada (M28) |
| **Fiscal / contábil** | Faturas SaaS emitidas pela GestiaPH (M60) | Contabilidade da administradora (M13 portfolio) | DIAN e contabilidade do conjunto (M13) | — | Obrigações do próprio prestador (M24) |
| **Vendas / CRM** | Leads de administradoras e conjuntos, pipeline, propostas (**M61**) | — | — | — | Captação de parceiros (M27, M30) |
| **Onboarding** | Provisionamento de um cliente novo (**M62**) | Setup da carteira e das sedes | Setup do conjunto, importação de unidades (M1) | Convite e primeiro acesso (M2) | Cadastro do parceiro (M27) |
| **Operações** | Saúde, incidentes, filas, MQTT, orquestração de pagamentos (**M63**) | Operação do portfolio (M14 DB-A) | Operação diária (M3, M11, M7) | Reservas, portaria (M7, M3) | Ordens de serviço do prestador (M11, M24) |
| **Suporte** | Mesa L0 e sessões de suporte (M33 nível L0) | SAC da carteira (M33 L1) | SAC do conjunto (M33 L2, M5) | Abertura de PQRS e chamados (M5) | Chamados do parceiro (M33) |
| **Compliance e auditoria** | Trilha da plataforma, retenção, pedidos Ley 1581 (M34 L0) | Auditoria da carteira (M34 L1) | Checklists e auditoria do conjunto (M34 L2, M44) | Pedidos de titular do próprio dado | Declarações do parceiro (M34) |
| **Observabilidade** | Métricas técnicas e SLA da plataforma (M37) | — | Widgets de uso (M14) | — | — |
| **Marketplace** | Administração do marketplace B2B (M27–M30 lado L0) | Diretório de administradoras (M28) | Oferta de parceiros (M30) | Ofertas no app (M30) | Vitrine do profissional (M27) |
| **Jurídico** | Contratos e termos da GestiaPH (M34 L0) | Contratos da carteira (M22) | Centro jurídico e cobrança (M22) | — | — |
| **RH interno** | **Fora do produto** (D-E8) | Pessoal da administradora (M39, M52) | Pessoal do conjunto (M39, M52) | — | — |

Módulos novos (M59–M63) são de contexto **plataforma**. Os demais módulos citados já existem no catálogo; aqui só se fixa em qual contexto cada departamento vive.

## 3. Convenção de nomes

Regra: **todo identificador carrega o ecossistema quando o nome for ambíguo**. Em código, em inglês; em produto, em es-CO.

Padrão: `<contexto>.<departamento>` com o contexto sempre explícito quando o departamento existe em mais de um.

| Item | Plataforma | Administradora | Copropiedad | Residente / campo | Outros |
| --- | --- | --- | --- | --- | --- |
| Exemplo de departamento | `platform.finance` | `management_company.finance` | `coproperty.finance` | `resident.finance` | `partner.billing` |
| Shell (`shell_id`) | `DB-0` | `DB-A` | `DB-B`/`DB-C`/`DB-D` | `DB-E`/`DB-F` | a definir por contrato (D-E13) |
| Rota web | `/plataforma/*` | `/director/*` | `/admin/*`, `/contador/*`, `/consejo/*` | apps nativas | `/parceiro/*` (D-E13) |
| Pacote de API | `apps/api/src/modules/platform/` | `apps/api/src/modules/management-company/` | `apps/api/src/modules/<domínio>/` | `apps/api/src/modules/resident/` | `apps/api/src/modules/partner/` |
| Tabelas SQL | prefixo `platform_` (ex.: `platform_role_grant`, `platform_support_session`) | prefixo `mc_` (ex.: `mc_portfolio_account`) | sem prefixo, com `coproperty_id` | sem prefixo, com `unit_id` | prefixo `partner_` |
| Chave de tenant | `platform_id` | `management_company_id` | `coproperty_id` | `unit_id` + `coproperty_id` | vínculo com `coproperty_id` ou `partner_id` |
| Papéis | `platform_operator`, `platform_support`, `platform_finance`, `platform_compliance` | `mc_director`, `mc_coordinator`, `mc_finance` | `admin_ph`, `presidente_consejo`, `consejero`, `tesorero_consejo`, `secretario_consejo`, `accountant`, `revisor_fiscal` | `residente`, `copropietario`, `porteria`, `staff` | `partner_admin`, `partner_user` |
| Eventos | `platform.<entidade>.<acción>` | `mc.<entidade>.<acción>` | `<domínio>.<entidade>.<acción>` | `resident.<entidade>.<acción>` | `partner.<entidade>.<acción>` |
| Módulos | M59–M63 (novos) e compartilhados (M14, M33–M35, M37) | M13, M22, M28, M31, M35 (portfolio) | M1–M53 | M3, M5, M7, M8, M9 | M24, M27, M29, M30 |
| Texto ao usuário | "Plataforma GestiaPH" no cabeçalho | Nome da administradora | Nome do conjunto | Nome do conjunto + unidade | Nome do parceiro |

Regras de nome:
- `M` é o identificador de produto; `D-n` é a decisão dentro de uma spec; `D-En` é a decisão transversal deste documento.
- Um departamento com o mesmo nome em dois contextos tem dois módulos ou dois escopos, nunca um único com ramo `if (contexto)`.
- Nenhum contexto grava texto de cobrança de cota em nome da GestiaPH.

## 4. Papéis e acesso

### 4.1 Papéis da plataforma

| Papel | Persona | Lê | Escreve | Não faz |
| --- | --- | --- | --- | --- |
| `platform_operator` | Operação e customer success | Clientes, planos, saúde, faturação SaaS | Estado do cliente (suspender, reativar, plano), onboarding | Ler dados de residentes; alterar faturas emitidas |
| `platform_support` | Suporte nível 1–2 | Metadados do cliente, tickets da mesa L0 | Tickets; abrir e encerrar sessão de suporte | Ler conteúdo do cliente fora de sessão de suporte |
| `platform_finance` | Financeiro interno | MRR, conciliação de licenças, revenue share de Ads (agregados) | Notas de crédito e ajustes com dupla aprovação | Dados de pagamento de residentes |
| `platform_compliance` | Compliance e DPO interno | Trilha de auditoria, registros Ley 1581, pedidos de titular | Pedidos de retenção e exclusão; achados | Alterar configuração de cliente |

Nomes definitivos: ver D-E3. Papel comercial `platform_sales` acrescentado pela spec M61 (D-2, aceita pelo CEO em 2026-12-10). O rascunho `docs/programa/rascunho-matriz-papeis-plataforma.md` usava `support`, `finance` e `compliance`; fica substituído por estes ids.

### 4.2 Regras transversais

1. **Nenhum papel L0 herda papel L1/L2.** Um `platform_operator` não é `admin_ph` de nenhum conjunto.
2. **Entrada em cliente exige sessão de suporte.** Ação explícita "Iniciar sesión de soporte", com motivo, ticket vinculado, `coproperty_id` alvo e TTL de no máximo 4 horas (D-E5). Sem sessão, o papel L0 não lê dados de tenant.
3. **Dados pessoais mascarados** em todas as telas L0 (nome, documento, telefone, e-mail, placa, unidade quando identifica pessoa).
4. **Auditoria imutável** para toda ação L0 e toda leitura feita durante sessão de suporte.
5. **Papel e escopo vêm do servidor.** A UI esconde menus, mas toda rota e endpoint L0 confere o papel no backend. Um teste por rota verifica o 403 de papel de cliente e de residente.

### 4.3 Papéis dos clientes

Sem mudança. Ver `docs/product/personas-consejo-roles-rbac.md` e `apps/api/src/auth/roles.ts`.

## 5. Árvores de rotas

### 5.1 Plataforma (`/plataforma`, shell DB-0)

```
/plataforma                          Inicio (KPIs agregados, alertas, pendências)
/plataforma/administracion           Clientes: lista, filtros, estado
/plataforma/administracion/:id       Ficha do cliente (plano, licenças, usuários por contagem)
/plataforma/administracion/:id/soporte   Sessão de suporte (somente com sessão ativa)
/plataforma/finanzas                 MRR, cobros de licencias, conciliación, notas de crédito
/plataforma/ventas                   Pipeline, leads, propostas
/plataforma/onboarding               Clientes em provisionamento e checklist de go-live
/plataforma/soporte                  Mesa L0: tickets, sessões, SLA
/plataforma/cumplimiento             Auditoria, pedidos de titular, retenção, DPA
/plataforma/operaciones              Saúde, incidentes, filas, MQTT, Wompi (orquestração)
/plataforma/observabilidad           Métricas técnicas e SLA da plataforma (M37)
/plataforma/marketplace              Administração do marketplace (M27–M30)
/plataforma/sistema                  Papéis, feature flags, metadados de segredos (sem valores)
```

Cada área tem **um único** caminho. Subrotas só existem quando a área tem spec `pronto` ou código real. Nesta entrega existem as cascas (shells) de todas as áreas acima; o conteúdo de cada uma depende do módulo correspondente.

### 5.2 Clientes (sem mudança de caminho)

| Caminho | Shell | Ecossistema | Papel principal |
| --- | --- | --- | --- |
| `/director` | DB-A | L1 administradora | `director` |
| `/admin` | DB-B | L2 conjunto | `admin_ph` |
| `/contador` | DB-C | L2 contador | `accountant`, `revisor_fiscal` |
| `/consejo` | DB-D | L2 consejo | `presidente_consejo` e demais |
| Apps residente e campo | DB-E/F | L3 | `residente`, `porteria`, `staff` |

`/admin` pertence **só** ao cliente. Nenhuma rota L0 vive sob `/admin`.

### 5.3 Entrada única

Login único (`/entrar`) e redirecionamento ao shell do papel (PR #90). Papel `platform_*` vai a `/plataforma`; papel de cliente vai ao shell do seu escopo. Quem tem os dois papéis escolhe o ecossistema no seletor do cabeçalho; a escolha não cria escopo novo.

## 6. Separação de dados

```
┌──────────────── Plataforma (L0) ────────────────┐         ┌──────────── Clientes (L1/L2/L3) ────────────┐
│ platform_* tables · sem RLS por coproperty_id   │         │ tabelas com coproperty_id / management_co.   │
│ agregados e registros comerciais por tenant     │  sessão │ RLS FORCE + withTenantContext por request    │
│ auditoria L0 (append-only)                      │ ───────▶│ leitura só durante support_session ativa     │
└─────────────────────────────────────────────────┘ de suporte└──────────────────────────────────────────────┘
```

1. **Tabelas L0** guardam o vínculo com o cliente (`platform_tenant_ref` com `coproperty_id` ou `management_company_id` como chave estrangeira), o plano, a licença, a fatura da assinatura, o ticket e o lead. **Não** guardam dado pessoal de residente.
2. **Agregados** (MRR, número de unidades ativas, tickets abertos) são calculados por job e gravados como contagens. O L0 nunca faz `JOIN` em tabela de tenant.
3. **Leitura de dados de tenant pelo L0** só ocorre por `platform_support_session`, que liga o papel a um `coproperty_id`, com TTL, motivo e ticket. A leitura roda em transação de tenant (`withTenantContext`), então a RLS do cliente continua valendo.
4. **Auditoria L0** é append-only, encadeada, sem UPDATE/DELETE para o papel de aplicação (padrão ADR-024 já referido em `docs/programa/rascunho-matriz-papeis-plataforma.md`).
5. **Teste de regressão obrigatório:** um teste que tenta, com papel L0 sem sessão, ler qualquer tabela de tenant e espera 0 linhas ou erro; outro que confirma que a sessão expirada bloqueia a leitura.

Estado do gate: `G-TENANT` está `en progreso` (ver `docs/programa/plano-retomada-2026-12-10.md` §5). Sem FORCE RLS e sem teste cross-tenant ao vivo, nenhuma leitura L0 de tenant entra em produção.

## 7. Decisões transversais (D-E)

Decididas pelo CEO em 2026-12-10: o coordenador decidiu como CEO delegado, por delegação de Julio Cezar, aceitando as opções recomendadas. Julio pode revogar qualquer uma.

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-E1 | Dois ecossistemas com namespaces, rotas, papéis e telas separados. Nenhum papel L0 herda L1/L2. | Pedido de Julio (2026-12-10); `dashboard-plataforma-saas.md` §2 | aceita |
| D-E2 | Rota L0 é `/plataforma/*`, em espanhol, como as rotas já publicadas (`/entrar`, `/admin`, `/porteria`) e o redirecionamento de papel do PR #90. Identificadores de código seguem em inglês. Esta decisão substitui a versão anterior `/platform/*`, a pedido do coordenador (2026-12-10). | Pedido do coordenador (2026-12-10); PR #90 | aceita |
| D-E3 | Papéis L0: `platform_operator`, `platform_support`, `platform_finance`, `platform_compliance`. Substitui `support`/`finance`/`compliance` do rascunho. Segue os ids de `roles.ts` no PR #102. | PR #102; `dashboard-plataforma-saas.md` §2 | aceita |
| D-E4 | Tabelas L0 usam prefixo `platform_` e não têm RLS por `coproperty_id`, mas não guardam dado pessoal de residente. Leitura de tenant só por sessão de suporte. | Sec. 6 | aceita |
| D-E5 | Sessão de suporte: TTL máximo de 4 h, sem renovação silenciosa (nova sessão exige novo motivo). | `dashboard-plataforma-saas.md` §2 (4 h); renovação decidida aqui | aceita; prazo jurídico [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] |
| D-E6 | Módulos L0 novos recebem **M59–M63**. Os IDs M54–M58 ficam com as propostas do PR #91 (concorrência). | `docs/specs/propostas/README.md`; PR #91 | aceita |
| D-E7 | Cascas `/plataforma/*` usam os componentes shadcn já na `main` (`AppShell`, `PageHeader`, `StateMessage`, `Card`) e a barra lateral derivada do registro de rotas. Não há layout paralelo. | Padrão do projeto (UI); estado da `main` após o merge de `beb78c9` | aceita |
| D-E8 | Jurídico L0 entra em M34. RH interno da GestiaPH fica fora do produto. | Escopo; `catalogo-modulos.md` (M34) | aceita |
| D-E9 | As faturas de assinatura que a GestiaPH emite a seus clientes são documentos fiscais da GestiaPH (FE). Fluxo e obrigações em M60. | Ley 1581/DIAN fora desta decisão; regra fiscal em M60 | aceita; regra fiscal [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] |
| D-E10 | Mesa L0 (M33 nível L0) atende o cliente administrador, não o residente. Residente fala com o SAC do conjunto. | `modulo-atencion-sac-multinivel.md` | aceita |
| D-E11 | Faturamento L0 armazena valores e vínculo com o cliente. Pagamentos de residentes (Wompi de cota) ficam no ecossistema cliente; L0 vê só agregados. | M8, M9, `integracion-wompi.md` | aceita |
| D-E12 | Rótulos: cabeçalho L0 diz "Plataforma GestiaPH"; nenhum rótulo L0 e cliente usa o mesmo nome sem o escopo na frente ("Finanzas GestiaPH" x "Finanzas del conjunto"). | Sec. 3 | aceita |
| D-E13 | Cada ator (plataforma, administradora, copropiedad, residente/campo, outros usuários) é um contexto próprio com seus departamentos. Outros usuários (prestador, parceiro, administradora licenciada) recebem contexto `partner` com shell e rota a definir por contrato; nesta entrega não há casca para eles. | Pedido de Julio (2026-12-10) | aceita (CEO, 2026-12-10); casca do parceiro adiada até as specs de M27 e M30 |
| D-E14 | Um departamento que existe em mais de um contexto (ex.: financeiro) é modelado como módulos ou escopos separados, nunca como tabela única com ramo por tipo de ator. | Pedido de Julio (2026-12-10); regra de multi-tenant | aceita |

## 8. Questões jurídicas

Não há asesor externo contratado (ver `docs/programa/resolucoes-juridicas/`). Os pontos abaixo ficam como resolução provisória baseada em fontes oficiais colombianas, para revisão posterior de Julio.

| Ponto | Resolução provisória | Fonte | Marca |
| --- | --- | --- | --- |
| Papel da GestiaPH sobre dados de residentes | Encarregada do tratamento para dados que a copropriedade ou a administradora controla; responsável pelos próprios dados comerciais (clientes, contatos, faturação) | Lei 1581 de 2012, art. 3 (responsável e encarregado) | [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] |
| Prazo de retenção de registros contábeis e fiscais da GestiaPH | Dez anos para livros e comprovantes, sob o critério do Código de Comércio | Código de Comércio, art. 28 | [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] |
| TTL de sessão de suporte | 4 h (ver D-E5) | Decisão interna | [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] |
| Faturação eletrônica das assinaturas | Enquadrar na resolução de faturação eletrônica vigente da DIAN antes de emitir | DIAN, faturação eletrônica (resolução vigente a confirmar no momento da emissão) | [PENDENTE-ASESOR] |

Qualquer parecer sobre retenção de dados pessoais de residentes em logs L0 segue como `[PENDENTE-ASESOR]`.

## 9. Estado e entrega

- Documentos: este arquivo; módulos M59–M63 em `docs/specs/modulos/`; linhas no catálogo em `docs/programa/catalogo-modulos.md` (seção "Plataforma L0").
- Código: árvore `/plataforma/*` como entradas do registro `apps/web/src/features/plataforma/routes.ts`, com cascas em `pages/PlataformaAreaPage.tsx` e a lista de áreas em `areas.ts`. Nenhuma consulta de dados. Nenhum endpoint L0 novo. A página `/plataforma` já existente (copropiedades e sessões de suporte) permanece.
- Dependências: role guard real depende de PR #90 (login único e redirecionamento) e PR #102 (papéis L0). Dados reais dependem de G-TENANT e G-PLATFORM-ADMIN.
- Fora desta entrega: migrations L0, endpoints de administração, sessão de suporte de UI, tudo que depende de decisão `pendente CEO`.

## 10. Fontes

- [perfis-clientes-matriz.md](perfis-clientes-matriz.md) (perfis de cliente, módulos compartilhados e exclusivos, acessos e complexidade de backend)
- [dashboard-plataforma-saas.md](dashboard-plataforma-saas.md) (DB-0, papéis, sessão de suporte)
- [modelo-clientes-dashboards-integrados.md](modelo-clientes-dashboards-integrados.md) (L1/L2, DB-A/B)
- [mapa-dashboards-completo.md](mapa-dashboards-completo.md)
- [rascunho-matriz-papeis-plataforma.md](rascunho-matriz-papeis-plataforma.md) (substituído em nomes por D-E3)
- [catalogo-modulos.md](catalogo-modulos.md)
- [docs/specs/modulos/README.md](../../../specs/modulos/README.md) (padrão de 15 seções e regras de redação)

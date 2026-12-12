---
title: Perfis de cliente: módulos, acesso e complexidade de backend
status: accepted (decisões do CEO em 2026-12-10, em §8; revogáveis por Julio)
locale: pt-BR (rótulos de produto em es-CO)
last_updated: 2026-12-10
owner: CEO delegado (coordenador), por delegação de Julio Cezar
depends_on: ecosistemas-plataforma-y-clientes.md (contextos de ator), catalogo-modulos.md, docs/product/personas-consejo-roles-rbac.md
---

# Perfis de cliente: módulos, acesso e complexidade de backend

Esta matriz é o primeiro entregável do desenho dos ecossistemas. Ela responde quatro perguntas: quem são os perfis de cliente, quais módulos cada um usa, quais módulos são compartilhados e quais são exclusivos, e que tipo de acesso e de complexidade o backend precisa sustentar.

Escopo: contextos de cliente. O contexto plataforma (L0) fica em `ecosistemas-plataforma-y-clientes.md` e os módulos M59–M63.

## 1. Perfis de cliente

Um **perfil** é um tipo de ator com contrato próprio: quem paga, quem opera e quais dados controla. Um mesmo usuário pode ter mais de um perfil (ver §5, multi-vínculo).

| Perfil | Código | Contexto | Quem paga a GestiaPH | Unidade de dados | Exemplo |
| --- | --- | --- | --- | --- | --- |
| **Administradora** | `management_company` | L1 | Sim (licença da carteira) | Carteira de N copropiedades | Empresa de administração de propiedad horizontal |
| **Copropiedad** | `coproperty` | L2 | Sim, quando autogestionada; senão via administradora | Um conjunto (`coproperty_id`) | Conjunto residencial ou comercial |
| **Residente** | `resident` | L3 | Não (usa o conjunto) | Uma unidade dentro de um conjunto | Proprietário, arrendatário, residente |
| **Equipe de campo** | `field` | L3 | Não (vínculo empregatício com o conjunto ou administradora) | Turno no conjunto | Portaria, staff de mantenimiento |
| **Contador / revisor fiscal** | `accountant` | L2 (escopo de leitura) | Não (paga o conjunto ou a administradora) | Um ou mais conjuntos autorizados | Contador externo, revisor fiscal |
| **Consejo** | `council` | L2 (sub-escopo) | Não | Conjunto, com ações restritas | Presidente, consejeros, tesorero, secretário |
| **Prestador** (proveedor) | `partner_vendor` | Externo (portal) | Não | Cotações e OT de um conjunto | Fornecedor de manutenção, cotação em licitação |
| **Parceiro do marketplace** | `partner_marketplace` | Externo | Paga ou tem contrato de oferta (M30) | Oferta e vitrine | Parceiro de serviço na app do residente |
| **Administradora licenciada (diretório)** | `partner_admin_directory` | Externo | Não (aparece no diretório, M28) | Perfil público | Administradora listada para conjuntos |

Observação: "Prestador" e "Parceiro" são perfis distintos. Um prestador recebe ordem de serviço e cotação de um conjunto; um parceiro oferece produto ou serviço ao residente pelo marketplace.

## 2. Módulos por perfil

Legenda: **E** = exclusivo do perfil; **S** = compartilhado com outros perfis (ver §3 para o escopo de cada uso); **—** = não aplica; **L** = leitura somente.

| Módulo | Administradora | Copropiedad | Residente | Campo | Contador | Consejo | Prestador | Parceiro mkt. |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| M1 Directorio e onboarding | S (carteira) | **E** (conjunto) | L (própria unidade) | — | — | L | — | — |
| M2 Acesso e papéis | S | S | S (própria conta) | S | S | S | S | S |
| M3 Portaria e acesso | L (portfolio) | S | S (QR próprio) | **E** | — | L | — | — |
| M4 Encomendas | L | S | S | **E** (recepção) | — | — | — | — |
| M5 PQRS | S (SAC L1) | S | S (abre) | L | — | L | — | — |
| M6 Comunicações | S (envia em carteira) | S | S (recebe) | L | — | S (envia) | — | — |
| M7 Reservas | — | S | S (reserva) | S (opera) | — | — | — | — |
| M8 Cartera (cotas) | L (portfolio) | **E** | S (paga) | — | L | L | — | — |
| M9 Pagamentos online | — | S | **E** (paga pessoal) | — | — | — | — | — |
| M10 Assembleias | S | **E** | S (vota) | — | — | S | — | — |
| M11 Manutenção (OT) | S | S | S (solicita) | **E** (executa) | — | L | S (recebe OT) | — |
| M13 Fiscal e contabilidade | S (portfolio) | S | — | — | **E** | L | — | — |
| M14 Dashboards | S (DB-A) | S (DB-B) | S (home) | S (home) | S (DB-C) | S (DB-D) | — | — |
| M22 Jurídico e cobrança | S (centro) | S | — | — | — | L | — | — |
| M24 Fornecedores | S | S | — | — | L | L | **E** (cadastro próprio) | — |
| M27 Vitrine de profissionais | S (opt-in) | — | L | — | — | — | S (perfil) | S |
| M28 Diretório de administradoras | **E** (perfil público) | L | — | — | — | — | — | — |
| M29 Publicidade (Ads) | S (anunciante) | — | — | — | — | — | — | S (anunciante) |
| M30 Catálogo de parceiros | L (gestão) | S | S (vê ofertas) | — | — | — | — | **E** (oferta) |
| M31 Troca de administradora | **E** (cede/recebe) | S | — | — | — | L | — | — |
| M32 Prestação de contas e licitações | S | **E** (rendição, licitação) | S (lê parte A) | — | L | S | S (cotação) | — |
| M33 SAC multinível | S (L1) | S (L2) | S (abre) | — | — | — | — | S |
| M34 Compliance e auditoria | S | S | — | — | L | L | — | — |
| M35 Finanças e conciliação | S (pagamentos e honorários) | S (tesouraria) | — | — | S | S | — | — |
| M36 Aprovações e assinatura | S | S | — | — | — | **E** (consejo) | — | — |
| M37 Observabilidade de dashboards | — | — | — | — | — | — | — | — (só plataforma) |
| M38 Google Workspace | S (`/director/google`) | S (`/admin/google`) | — | — | — | — | — | — |
| M39 Controle de assistência | **E** (staff da administradora) | S | — | S (marcação) | — | — | — | — |
| M40 Cliente de escritório | S | S | — | — | — | — | — | — |
| M42 Agent OS | S | S | — | — | — | — | — | — |
| M43 Portal do prestador | — | — | — | — | — | — | **E** (cotação) | — |
| M44 Calendário de obrigações | S | **E** | — | — | L | L | — | — |
| M45 Tesouraria do consejo e fundos | — | **E** (fundos) | — | — | — | S | — | — |
| M46 Secretaria da assembleia | — | **E** | — | — | — | S | — | — |
| M47 ERP (Siigo / Helisa) | S (portfolio) | S | — | — | S | — | — | — |
| M48 OCR de faturas | S | S | — | — | S | — | — | — |
| M49 a M52 (concessões, infraestrutura, locação, equipe) | S | S | — | — | — | — | — | — |
| M53 Antifraude | S | S | — | — | — | — | — | — |

Módulos exclusivos por perfil, em resumo:
- **Administradora:** M28 (diretório público), M31 (troca de carteira), visão de portfolio em M1, M8, M14 DB-A.
- **Copropiedad:** M8 (cartera de cotas), M10, M32 (rendição e licitações), M44, M45, M46.
- **Residente:** M9 (pagamento pessoal) e uso de M3, M5, M7 como usuário final.
- **Equipe de campo:** M4 (recepção), M39 (marcação) e execução de M11.
- **Contador:** M13 (fiscal).
- **Consejo:** M36 (aprovações e assinatura).
- **Prestador:** M43 (portal de cotação).
- **Parceiro do marketplace:** M30 (oferta).

## 3. Tipos de acesso e escopo

Todo acesso tem três partes: **papel** (o que pode fazer), **escopo** (sobre quais dados) e **origem** (como o vínculo foi criado). O backend valida as três.

### 3.1 Escopos

| Escopo | Chave | Exemplo de alcance |
| --- | --- | --- |
| `platform` | `platform_id` | Só contexto L0 (M59–M63). Sem dado de tenant sem sessão de suporte. |
| `management_company` | `management_company_id` | Todas as copropiedades da carteira, com visão agregada e drill-down permitido. |
| `coproperty` | `coproperty_id` | Um conjunto. Nenhuma visão cruzada com outro conjunto. |
| `unit` | `unit_id` + `coproperty_id` | Uma unidade: a própria conta, cotas e reservas. |
| `shift` | turno + `coproperty_id` | Turno da equipe de campo (portaria, staff). |
| `partner` | `partner_id` | Cadastro, cotações e ofertas do próprio parceiro. |

### 3.2 Papéis por perfil

| Perfil | Papéis (`roles.ts` e propostos) | Observação |
| --- | --- | --- |
| Administradora | `director` (já existe); `mc_coordinator` e `mc_finance` (propostos) | `director` é o papel de L1 existente. |
| Copropiedad | `admin_ph` (já existe) | Administrador do conjunto. |
| Contador | `accountant`, `revisor_fiscal` (já existem) | Leitura fiscal; `revisor_fiscal` não escreve. |
| Consejo | `presidente_consejo`, `consejero`, `tesorero_consejo`, `secretario_consejo` (já existem) | Escopo `coproperty`, ações por cargo. |
| Residente | `residente`, `copropietario` (já existem) | `copropietario` pode votar e ver cotas próprias. |
| Campo | `porteria`, `staff` (já existem) | Escopo por turno. |
| Prestador | `partner_vendor` (proposto) | Escopo `partner`; sem acesso a dado de residente. |
| Parceiro marketplace | `partner_admin`, `partner_user` (propostos) | Escopo `partner`. |

### 3.3 Origem do vínculo

| Origem | Como nasce | Exemplo |
| --- | --- | --- |
| Convite | Administrador convida por e-mail | Residente, contador |
| Contrato de carteira | Administradora ganha ou perde um conjunto (M31) | Administrador do conjunto passa a ser da administradora |
| Cadastro próprio | Prestador ou parceiro se cadastra e é aprovado | Prestador em M24/M43 |
| Designação do consejo | Assembleia ou consejo nomeia | Consejero, tesorero |
| Ingresso no conjunto | Atualização de censo (M18) | Residente, proprietário |

## 4. Matriz de permissões (resumo)

Legenda: `✔` pode; `✖` não pode; `L` só leitura; `P` próprio dado; `A` ação com aprovação de segundo papel.

| Ação | Admin. carteira (`director`) | Admin. PH (`admin_ph`) | Consejo | Contador | Residente | Campo | Prestador |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Ver cartera de cotas do conjunto | L | ✔ | L | L | P | ✖ | ✖ |
| Editar cotas e cobrar | ✔ (carteira) | ✔ | ✖ | ✖ | P (pagar) | ✖ | ✖ |
| Aprovar gasto acima do limite | A | A | ✔ | ✖ | ✖ | ✖ | ✖ |
| Ver dados pessoais de residente | ✖ (sem sessão de suporte L0) | ✔ | L (mascarado) | ✖ | P | ✖ | ✖ |
| Registrar visita (portaria) | L | L | L | ✖ | ✖ | ✔ | ✖ |
| Ver e assinar ata | L | ✔ | ✔ (assinatura) | L | L | ✖ | ✖ |
| Enviar cotação (licitação) | ✖ | ✖ | L | ✖ | ✖ | ✖ | ✔ (no próprio escopo) |
| Ver faturas fiscais | ✔ | ✔ | L | ✔ | ✖ | ✖ | ✖ |

Regras:
1. Nenhum perfil herda outro. Um `director` não é `admin_ph` de nenhum conjunto a não ser que tenha vínculo próprio.
2. Papel de consejo é restrito por cargo: `consejero` vê, não aprova sozinho.
3. Leitura de dado pessoal de residente é sempre mascarada, salvo papel com vínculo direto.
4. Ação de dupla aprovação (`A`) exige dois atores distintos, registrados em auditoria (M34).

## 5. Complexidade que o backend precisa sustentar

Esta é a lista de capacidades que o backend tem de ter para suportar os perfis acima. Cada item vira requisito técnico.

### 5.1 Hierarquia de tenant

- **Administradora → copropiedades.** Uma administradora tem N copropiedades; cada copropiedade pertence a no máximo uma administradora ativa por vez (M31 trata a troca).
- **Copropiedade autogestionada.** Sem administradora; o `admin_ph` é do próprio conjunto.
- **Histórico de vínculo.** Trocas de administradora preservam histórico; consultas de períodos passados usam o vínculo vigente naquela data.
- **Hierarquia tem limite.** Não existe administradora dentro de administradora. Subcontratação é vínculo de prestador, não de tenant.

### 5.2 Multi-vínculo

- Um usuário pode ser residente de um conjunto, contador de outro e prestador de um terceiro.
- O token ou sessão carrega a lista de vínculos; cada requisição escolhe um escopo ativo (`active_scope`), validado contra a lista.
- Trocar de escopo não reemite dados: a UI recarrega, o backend revalida.

### 5.3 Modelo de permissões

- Papel por vínculo, não por usuário global. O mesmo usuário pode ser `consejero` num conjunto e `residente` em outro.
- Permissão combina papel, escopo e ação. O teste de autorização verifica as três.
- Ação com dupla aprovação registra os dois atores e exige que sejam diferentes.
- Papéis de plataforma (`platform_*`) nunca se combinam com papéis de cliente no mesmo vínculo.

### 5.4 Escopo de dados e RLS

- Toda tabela de tenant tem `coproperty_id` ou `management_company_id` e RLS com FORCE (G-TENANT).
- Tabelas de carteira (visão da administradora) não copiam dado do conjunto; leem por junção controlada ou por visão materializada com as mesmas políticas.
- Dado do residente é lido apenas pelo próprio residente ou por papel com vínculo direto. Visões agregadas usam contagens, sem linha identificável.
- Prestador recebe só o dado da OT ou da cotação que lhe foi enviada (`partner` escopo).

### 5.5 Relação de cobrança

- Quem paga a GestiaPH é o cliente de licença (administradora ou copropiedad autogestionada), não o residente (M60).
- Cota de residente é cobrada pelo conjunto ou pela administradora, em nome do conjunto (M8, M9). O residente paga; o recebedor é o conjunto.
- Honorários da administradora ao conjunto são faturados pela administradora (M35). Não passam pela GestiaPH.
- Repasse da administradora a fornecedores e a conta do conjunto são registros separados.
- Essas três relações geram três fluxos financeiros e três conjuntos de documentos fiscais. Não se misturam em uma tabela.

### 5.6 Auditoria e retenção

- Toda ação de escrita e toda leitura de dado pessoal registram ator, vínculo e escopo (M34).
- Retenção difere por perfil e por tipo de dado; prazos são `[PENDENTE-ASESOR]` ou `[RESOLVIDO-PROVISÓRIO]` conforme §7.

### 5.7 Performance

- Listagens de carteira (administradora com muitas copropiedades) precisam de paginação por escopo e índice composto `(management_company_id, coproperty_id)`.
- Contagens de painel são agregadas por job, não calculadas por consulta.
- Escopo `unit` e `shift` são os mais frequentes; índices por `unit_id` e por turno são obrigatórios.

## 6. Dependências e gates

| Complexidade | Gate ou pré-requisito | Estado |
| --- | --- | --- |
| Hierarquia e RLS | G-TENANT (FORCE RLS, teste cross-tenant) | `en progreso` |
| Papéis de plataforma | G-PLATFORM-ADMIN (PR #102) | `abierto` |
| Login único e redirecionamento por papel | PR #90 | draft |
| Dupla aprovação e auditoria | M34, ADR-024 | spec |
| Troca de administradora | M31 | `bloqueado` |

## 7. Questões jurídicas

| Ponto | Resolução provisória | Fonte | Marca |
| --- | --- | --- | --- |
| Papel da administradora sobre dados do conjunto | Encarregada do tratamento dos dados que o conjunto controla | Lei 1581 de 2012, art. 3 | [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] |
| Vínculo do contador e do revisor fiscal | Acesso de leitura fiscal conforme função legal | Lei 43 de 1990 (revisor fiscal) | [PENDENTE-ASESOR] |
| Dados de residente em visão de carteira | Mascaramento e agregação, sem identificação na visão da administradora | Lei 1581 de 2012 (finalidade) | [PENDENTE-ASESOR] |
| Prazo de retenção de atas, votos e assinaturas | Não definido nesta matriz | M36, M46 | [PENDENTE-ASESOR] |

## 8. Decisões do CEO

Decididas pelo CEO em 2026-12-10: o coordenador decidiu como CEO delegado, por delegação de Julio Cezar, aceitando as opções recomendadas. Julio pode revogar qualquer uma.

| ID | Decisão | Estado |
| --- | --- | --- |
| D-P1 | Perfis de cliente são os nove de §1, com contexto próprio e sem herança entre perfis | aceita |
| D-P2 | Módulo exclusivo de um perfil não é exibido aos outros perfis, nem na navegação | aceita |
| D-P3 | Multi-vínculo por usuário, com escopo ativo validado no backend a cada requisição | aceita |
| D-P4 | Papéis por vínculo, não globais; papéis de plataforma não combinam com papéis de cliente | aceita |
| D-P5 | Prestador e parceiro são perfis distintos, com escopo `partner` próprio | aceita |
| D-P6 | Três fluxos financeiros separados (cliente de licença, cota de residente, honorários e repasses) | aceita |
| D-P7 | Hierarquia de tenant de dois níveis (administradora e copropiedad); sem subtenant | aceita |
| D-P8 | Visões de carteira usam agregação ou visão com políticas, nunca cópia de dado do conjunto | aceita |

## 9. Próximos passos

1. Papéis novos (`partner_vendor`, `partner_admin`, `partner_user`, `mc_*`) entram no código na fase de implementação, com a matriz de §3 como referência.
2. Gerar specs dos perfis proponentes (prestador, parceiro) no padrão de 15 seções, em lote com M54–M58 quando o PR #91 for aceito.
3. Só depois, a UI de plataforma (`/plataforma/*`) segue esta matriz para decidir o que mostrar em cada contexto.

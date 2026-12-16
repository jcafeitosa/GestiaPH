---
modulo: M32
estado: parcial
completude: 15
dono: SEG
prioridade: P1
---

# M32 Rendición de cuentas y licitaciones: spec técnica

> **Estado auditado (2026-12-12):** `parcial` · 15% · P1 · dono SEG — [índice único de módulos](../../modulos/README.md). 501 honesto + página; licitação vive no M43; sem tabela própria. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status de evidência: `fixture`. Rendição, aprovações e widget de transparência existem só como dados em memória (seção 9). Licitação e cotização não têm handler; o único handler de procurement é o stub de M43.
Status de preparação: `bloqueado` (decisões D-1 a D-7 pendentes; gates G-ACCOUNTABILITY, G-LEGAL-ASM, G-LEGAL-ESIGN, G-FISC, G-COMPLIANCE-AUDIT e G-TENANT em aberto).
Jurisdição: `CO`. O núcleo é neutro: nenhum código de país, moeda ou fuso fixo; umbrales, regras de aprovação e disclaimers entram como dado (`country_code`, `jurisdiction_rule`, parâmetros versionados).

Fontes: [modulo-rendicion-cuentas-licitaciones](../../product/modulo-rendicion-cuentas-licitaciones.md), [plantillas-rendicion-m32](../../product/plantillas-rendicion-m32.md), [matriz-portal-transparencia-m32](../../product/matriz-portal-transparencia-m32.md), [matriz-portal-transparencia-administradora-l2](../../product/matriz-portal-transparencia-administradora-l2.md), [integracion-firma-actas-rendicion-m10-m32](../../product/integracion-firma-actas-rendicion-m10-m32.md), [modulo-licitacion-avanzada-e-procurement](../../product/modulo-licitacion-avanzada-e-procurement.md), [modulo-copropiedad-mixta-centro-comercial](../../product/modulo-copropiedad-mixta-centro-comercial.md), [analise-receitas-condominio](../../archive/2026-12/programa/analise-receitas-condominio.md), [catalogo-modulos](../../archive/2026-12/programa/catalogo-modulos.md) (M32, linha 69; E4 ext., linha 110), [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md), [acta-cierre-doc-g-accountability-ceo](../../archive/2026-12/programa/acta-cierre-doc-g-accountability-ceo.md), [critico-revisao-m32-m34](../../archive/2026-12/programa/critico-revisao-m32-m34.md), [wireframes M32-M34](../../archive/2026-12/programa/wireframes-texto-m32-m34-governanca.md), [multi-pais-nucleo-y-adaptadores](../../architecture/multi-pais-nucleo-y-adaptadores.md), debates [CPO M32-M34](../../archive/2026-12/programa/debates/debate-cpo-m32-m34-governanca-ph.md), [CFO M35-M36](../../archive/2026-12/programa/debates/debate-cfo-m35-m36-finanzas-aprobaciones.md), [CFO](../../archive/2026-12/programa/debates/debate-cfo.md), [Legal](../../archive/2026-12/programa/debates/debate-legal.md), [Crítico](../../archive/2026-12/programa/debates/debate-critic.md).

## 1. Escopo

Entra (planejado):
- Subdomínio `accountability`, Parte A (rendición del conjunto): `T-A-MEN` mensal, `T-A-TRI` trimestral, `T-A-ANU` anual, `T-A-EXT` extraordinaria de obra.
- Subdomínio `accountability`, Parte C (prestación de la administradora ante el conjunto): `T-C-TRI` e `T-C-ANU`. Só existe com `management_company_id` ativo (plantillas, seção Parte C).
- Subdomínio `procurement`, Parte B: cotización informal (`UM_MENOR`), licitación formal (`UM_LICITACION`) e obra estructural, com sobre cerrado, matriz ponderada e registro de conflicto de interés.
- Portal de transparencia L3 do residente, com nível `minimo`, `estandar` ou `ampliado` aprovado pelo consejo e filtrado pela matriz de publicação.
- Parâmetros `UM_MENOR` e `UM_LICITACION` editáveis por acta (valores em D-3; não são constante de código).
- Receitas de locais e espaços comuns no paquete de rendición (anexo da seção 4).

Não entra:
- Subasta inversa e e-procurement (GAP-17; fora deste módulo, D-9; fonte: [debate CPO](../../archive/2026-12/programa/debates/debate-cpo-m32-m34-governanca-ph.md), linha 20).
- Portal de proveedor e envio de propuesta por token (M43). `GET /v1/public/vendor-bids/:token` é stub de M43.
- Contabilidade NIIF, conciliação e exógena (M13, M35; G-FISC).
- Contratos de locação e cobrança de aluguel (M22, M16, M7, M8).
- Facturación electrónica.

Público (catálogo de personas da fonte): P-ADM (administrador), P-CON (contador), P-AUTO (Parte C), P-RES (residente, portal). Shells: DB-B `/admin`, DB-C `/contador`, DB-D `/consejo`, DB-A `/director`, DB-E `/transparencia`.

Premissa de tenant: `coproperty_id` é o limite de dados. A Parte C pertence ao `management_company_id` e aponta para uma copropiedad; nunca expõe dados de outra copropiedad.

## 2. Bloqueios

| Gate / decisão | Estado (fonte) | Bloqueia | Fonte |
| --- | --- | --- | --- |
| G-ACCOUNTABILITY | Conflito: `doc cumplido` (l.72, snapshot 2026-12-08) vs `en progreso` (l.124, R32 borrador com dictamen pendente). Ver D-1 | GA de M32 (rendición, licitación, portal) | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md); [acta de cierre](../../archive/2026-12/programa/acta-cierre-doc-g-accountability-ceo.md) |
| G-LEGAL-ASM | `abierto` (regra D-O3 3; `en progreso` l.29 sem dossiê datado) | aprovação de cuentas em asamblea (M10); estado `pendiente_asamblea` | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md); [integração M10-M32](../../product/integracion-firma-actas-rendicion-m10-m32.md) |
| G-LEGAL-ESIGN | `abierto` (l.50) | publicação de rendición e adjudicação com firma M36 (GA) | [M36](M36-firma-aprobaciones.md); [ADR-005](../../architecture/adr/ADR-005-firma-electronica-esign.md) |
| G-COMPLIANCE-AUDIT | `en progreso` (l.79) | log append-only de publicação e de abertura de sobre | [M34](M34-compliance.md) |
| G-FISC | `abierto` (regra D-O3 3; `en progreso` l.31, l.134 sem dossiê datado) | paquete com estados NIIF de M13 | [M13](M13-fiscal-contabilidad.md) |
| G-TENANT | `abierto` (regra D-O3 3; `en progreso` l.25, l.80; `abierto` l.327; conflito interno, ver [M24](M24-proveedores.md) C-6) | toda tabela com `coproperty_id`; RLS fail-closed | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |
| Pacote de país CO (D-J1) | `pendente CEO` | `country_code`, `jurisdiction_rule`, parâmetros de umbral | [multi-pais](../../architecture/multi-pais-nucleo-y-adaptadores.md) §9 |
| Dependências de dado | M13, M35, M36, M10, M8, M24 com estado `spec-only` ou `fixture` | paquete de rendición e checklist de publicação | seção 9 |

## 3. Atores e permissões e matriz de partes

Papéis reais: `apps/api/src/auth/roles.ts:6-19`. `COUNCIL_SHELL_ROLES` em `apps/api/src/auth/roles.ts:25-30` (`presidente_consejo`, `consejero`, `tesorero_consejo`, `secretario_consejo`). `FISCAL_OVERSIGHT_ROLES` inclui `revisor_fiscal` e `accountant`.

RBAC real: `GET /v1/governance/rendicion-status` aceita council shell, `admin_ph` e `revisor_fiscal` (`apps/api/src/modules/governance/handlers.ts:54-73`). Não há rota de escrita de rendición nem de licitação.

Não existe papel de comissão de licitação nem papel `purchasing`. Ver D-7.

Matriz planejada (C = criar; E = editar; V = ver; P = publicar após M36 `completado`; A = assinar via M36; L = ver log; vazio = sem acesso):

| Papel | Rendición (A/C) | Paquete e checklist | Licitación | Sobre e avaliação | Aprovação (M36) | Portal | Log |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `admin_ph` | C, E, V | C, V, P | C, V, publica | sem acesso | não vota | V (visão de gestão) | V |
| `accountant` | E (blocos financeiros), V | E, V | V | sem acesso | sem acesso | V | sem acesso |
| `director` | V | V | V [INFERÊNCIA] | sem acesso | sem acesso | sem acesso | sem acesso |
| `presidente_consejo` | V | V | V | sem acesso | A | V | V |
| `consejero` | V | V | V | sem acesso | A | V | sem acesso |
| `tesorero_consejo` | V | V | V | sem acesso | A [INFERÊNCIA] | V | sem acesso |
| `secretario_consejo` | V | V | V | sem acesso | registra acta | V | sem acesso |
| `revisor_fiscal` | V | V | V | sem acesso | sem acesso | sem acesso | L |
| Membro de comissão (sem papel, D-7) | sem acesso | sem acesso | V | abre sobre após cierre; avalia; declara conflito | sem acesso | sem acesso | sem acesso |
| `residente`, `copropietario` | sem acesso | sem acesso | sem acesso | sem acesso | sem acesso | V conforme nível e status `aprobada` | sem acesso |
| `porteria`, `staff` | sem acesso | sem acesso | sem acesso | sem acesso | sem acesso | sem acesso | sem acesso |

Regras: publicação e adjudicação exigem M36 `completado` (seção 4). `admin_ph` não aprova nem assina a própria rendición. Residente nunca vê borrador, pendiente ou observada.

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietário | saber onde a cota foi parar | portal de transparência no nível aprovado | — | rendición publicada | assembleia: aprovar contas | cota por coeficiente (D20) | PQRS/SAC e assembleia |
| Admin_ph | prestar contas sem retrabalho | gerar paquetes T-A/T-C, abrir cotização/licitação | sobre cerrado, matriz ponderada, conflito de interesse declarado | tudo do conjunto | abrir processo | — | — |
| Consejo | fiscalização e adjudicação justa | aprovar nível de transparência e adjudicação | parâmetros UM por acta, não constante de código | paquetes e propostas | adjudicação | — | apontar conflito de interesse |
| Administradora | provar gestão (Parte C) | rendición T-C ao conjunto | só com `management_company_id` ativo; sem expor outra copropiedad | Parte C própria | — | assinatura (M60) | via SAC/contrato |
| Proveedor licitante | processo justo | enviar propuesta (M43), ver resultado | sobre cerrado até abertura | próprio processo | propor | recebe fora da retenção de cota (D20) | impugnar adjudicação |
| Contador/revisor fiscal | números reconciliados | leitura dos paquetes | contabilidade em M13/M35, não aqui | leitura | — | honorário fora do app (D20) | via consejo |
| Plataforma (GestiaPH) | transparência rastreável | — | sem subasta inversa/e-procurement nesta spec | métricas de rendición | — | custo da operação | — |

## 4. Histórias e regras

US-1: Como `admin_ph`, quero abrir um período de rendición e compor o paquete a partir de M13, M8, M24, M23, M26, M5 e M33, para levá-lo ao consejo.
US-2: Como `presidente_consejo`, quero aprovar a rendición por M36 antes da publicação, para que o documento publicado seja o firmado.
US-3: Como `admin_ph`, quero informar o monto de uma compra e ver o processo exigido, para não escolher cotización onde a regra pede licitação.
US-4: Como membro de comissão, quero avaliar as ofertas com a matriz ponderada e declarar conflito, para deixar a decisão rastreável.
US-5: Como residente, quero ver a rendición aprovada conforme o nível do portal, para consultar o documento oficial.
US-6: Como `admin_ph`, quero que as ofertas fiquem fechadas até `fecha_cierre`, para não influenciar a competição.
US-7 (Parte C): Como `admin_ph` de uma administradora, quero apresentar a prestação trimestral ao conjunto, para cumprir o contrato de gestão.

Regras:
- RN-1: Estados do período: `borrador` → `pendiente_consejo` → `pendiente_asamblea` → `aprobada`; `observada` devolve a `borrador` como nova versão. Se a aprovação é de consejo, de asamblea ou das duas, é D-4.
- RN-2: Publicação só em `aprobada` com M36 `completado` (CA1). O PDF publicado leva hash M34. Campos de `borrador`, `pendiente_*` e `observada` não saem em `portal/*`; o filtro é no servidor, não só na UI ([matriz](../../product/matriz-portal-transparencia-m32.md)).
- RN-3: Checklist de pré-publicação, cada item bloqueia: (1) período M13 fechado ou com observação documentada; (2) conciliação M35 sem semáforo vermelho, ou waiver de consejo registrado; (3) M36 completo; (4) matriz L3/L2 verificada, sem linhas proibidas; (5) evento de auditoria `accountability.*.published` gravado ([plantillas](../../product/plantillas-rendicion-m32.md)).
- RN-4: Umbrales (default CEO, referência 2026): `UM_MENOR` < 3.000.000 COP → cotización comparada informal; `UM_LICITACION` ≥ 15.000.000 COP → licitación formal + consejo; obra estructural → licitación, e asamblea se o reglamento exigir. Os valores são `[PENDENTE-ASESOR]` (D-3, Q-2). Mudança de umbral cria nova versão; processo já criado mantém a versão de sua data.
- RN-5: Compra ≥ `UM_LICITACION` sem processo formal responde 422 `formal_process_required` (CA5). Compra < `UM_MENOR` não exige processo formal.
- RN-6: Estados da licitación: `borrador` → `publicada` → `recepcion_cotizaciones` → `evaluacion` → `adjudicacion_pendiente` → `adjudicada` | `desierta` | `anulada`. `adjudicada`, `desierta` e `anulada` são terminais; transição inválida responde 409.
- RN-7: Sobre cerrado: o conteúdo das ofertas não sai para ninguém antes de `fecha_cierre`, nem para quem não é membro da comissão (CA2). A abertura registra quem abriu e quando (capacidade 7).
- RN-8: Matriz ponderada: precio 40, plazo 20, experiencia 15, garantías 15, sostenibilidad 10. Soma = 100 (CA4). Os pesos são gravados na publicação do processo e não mudam depois. Mesma entrada, mesmo resultado.
- RN-9: Quem declara conflito de interés não pontua e registra abstención (CA3). O conflito gera registro em M34.
- RN-10: Adjudicação e aprovação da rendición usam M36. Sem M36 `completado`, a transição responde 409 `signature_not_completed`. O mecanismo (DUAL ou `BOARD_MAJORITY`) é D-5.
- RN-11: Portal por nível, aprovado pelo consejo:
  - `minimo`: resumo de egressos por rubro (anual), rendición anual PDF. Sem presupuesto, sem actas, sem licitación adjudicada (CA6).
  - `estandar`: `minimo` + presupuesto do ano em curso + actas de asamblea (M16).
  - `ampliado`: `estandar` + metadados de licitação adjudicada + extrato enmascarado de contratos marco (sem cláusulas confidenciais). Nome de adjudicatário: D-12.
- RN-12: Sempre proibido: nómina por pessoa, documento de identidade de morosos, saldo de terceiros, expedientes M22 ativos, comparendos M25 com PII, borradores NIIF não aprovados, comentários internos de consejo ou contador.
- RN-13: Parte C só existe com `management_company_id` ativo ([plantillas](../../product/plantillas-rendicion-m32.md), seção Parte C); criação de período sem administradora ativa responde 422 `management_company_required`.
- RN-14: Umbrales, regras de aprovação e referências legais são dado por jurisdição (`jurisdiction_rule` com `source_ref` e `version`). O código lê a regra; não contém constante de país.

Regras jurídicas (sem fonte validada; não são parecer):
- `[PENDENTE-ASESOR]` Exigência de asamblea para aprovar cuentas e forma de registro, Ley 675 de 2001 (Q-1).
- `[PENDENTE-ASESOR]` Valores de `UM_MENOR` e `UM_LICITACION` por tipo de copropiedad (Q-2).
- `[PENDENTE-ASESOR]` Copy e disclaimer do portal (Q-5). Disclaimer obrigatório da matriz: «Información de gestión aprobada por el órgano de gobierno del conjunto. No sustituye acta ni dictamen legal o contable.»
- `[PENDENTE-ASESOR]` Disclaimer de firma eletrônica (Ley 527), herdado de M36 ([debate CFO](../../archive/2026-12/programa/debates/debate-cfo-m35-m36-finanzas-aprobaciones.md), rodada 3).

### Anexo: receitas de locais e espaços comuns (R1 e R3)

Fonte: [analise-receitas-condominio](../../archive/2026-12/programa/analise-receitas-condominio.md), itens R1 e R3. Este anexo não cria módulo: define o que M32 mostra na prestação de contas.

- R1 (aluguel de espaços comuns a residentes: salão, BBQ, piscina, quadra) pertence a M7 (reservas) e à cobrança de M8/M9. M32 só lê o agregado de receita por rubro. Tarifa e depósito seguem sem definição (M7 RN-12 e RN-13); estado `bloqueado` por M7 D-1, G-PAY e G-FISC.
- R3 (locação de bens comuns a terceiros: locais, antenas, terraço, depósitos) é só menção hoje: M32 deve «anexar ingresos arriendo locales comunes» ([modulo-copropiedad-mixta-centro-comercial](../../product/modulo-copropiedad-mixta-centro-comercial.md), linha 40). O contrato é de M22/M16; GestiaPH não substitui o contrato ([mesma fonte](../../product/modulo-copropiedad-mixta-centro-comercial.md), linha 49).
- RN-R1: receita de locação de terceiro entra no paquete (T-A-MEN e T-A-TRI, bloco «ingresos por locación de bienes comunes») só com `contract_id` de contrato vigente. Lançamento sem contrato vigente responde 422.
- RN-R2: valor, reajuste e cobrança do aluguel ficam fora de M32 (ledger de M8 e M13). M32 não duplica o lançamento.
- RN-R3: destino da receita extra (D24, 2026-12-13; fecha a parte de destino de D-10): 100% do líquido ao Fondo de inversión y mejoras (FINV), separado do fundo legal de imprevistos; split só com ata de assembleia; nunca imprevistos/operativo por padrão e não reduz a cuota direto (só via presupuesto aprovado); o paquete mostra esse destino por `destination_rule_key`. Registro de `common_area_income` com `destination_rule_key` diferente de FINV sem ata de assembleia (M16) referenciada não é gravado; com a ata, é gravado (sem endpoint novo nesta spec; o lançamento segue o modelo da §4, campo `destination_rule_key`). Limites de multas e juros seguem Q-7/Q-8 `[PENDENTE-ASESOR]`; multas/juros não são receita extra orçada.
- RN-R4: comissão de marketplace e de mídia (D-11) não aparece na prestação de contas nem no portal até D-11 aceita. Quando aparecer, tem bloco próprio com origem (condomínio ou GestiaPH) e, por D22/D23 (2026-12-13), só como fatura declarada plataforma→fornecedor (B2B): nunca retenção oculta sobre pagamento/CxP do condomínio nem sobre serviço ao residente; rebate de fornecedor, se houver, é declarado no mesmo bloco, nunca retenção oculta.
- Contrato de locação de bem comum (forma, registro, prazos): Q-9.
- Fora deste anexo: R2 (vagas, sem módulo), R5 (rendimentos de fundos, D-R5), R6 e R7 (multas e juros, cobertos por D-10 e Q-7), R8 (fundos).

## 5. Modelo de dados

Estado real: nenhuma tabela de rendición, licitação, oferta ou avaliação (seção 9). Nomes planejados em inglês. Todas as tabelas: `id uuid pk`, `coproperty_id uuid not null` (tenant, RLS), `country_code char(2) not null`, `created_at timestamptz`, `created_by uuid`.

`accountability_period`
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `management_company_id` | uuid | sim (obrigatório na Parte C) | não | index |
| `kind` | enum `mensual`, `trimestral`, `anual`, `extraordinaria` | não | não | — |
| `period_start`, `period_end` | date (`period_end >= period_start`) | não | não | index (`coproperty_id`, `period_end`) |
| `status` | enum (RN-1) | não | não | index (`coproperty_id`, `status`) |
| `current_version_id` | uuid fk `accountability_version` | sim | não | — |

`accountability_version`
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `period_id` | uuid fk `accountability_period` | não | não | unique (`period_id`, `version`) |
| `version` | int | não | não | — |
| `template_code` | text (`T-A-MEN`, `T-A-TRI`, `T-A-ANU`, `T-A-EXT`, `T-C-TRI`, `T-C-ANU`) | não | não | — |
| `package_hash` | text (hash M34) | sim (antes da publicação) | não | — |
| `signed_document_id` | uuid (M16) | sim | não | — |
| `board_act_document_id` | uuid (M16) | sim | não | — |

`portal_publication_policy`
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `level` | enum `minimo`, `estandar`, `ampliado` | não | não | — |
| `valid_from` | date | não | não | unique (`coproperty_id`, `valid_from`) |
| `decision_ref` | uuid (M36 ou acta M16) | não | não | — |

`procurement_process`
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `category` | enum `cotizacion_informal`, `licitacion_formal`, `obra_estructural` | não | não | — |
| `threshold_code` | enum `UM_MENOR`, `UM_LICITACION` | não | não | — |
| `threshold_version_id` | uuid (D-6) | não | não | — |
| `amount_minor` | bigint (`> 0`) | não | não | — |
| `currency_code` | char(3) (`country_pack`) | não | não | — |
| `status` | enum (RN-6) | não | não | index (`coproperty_id`, `status`) |
| `fecha_cierre` | timestamptz | não | não | — |
| `weights` | jsonb (`{precio: 40, plazo: 20, experiencia: 15, garantias: 15, sostenibilidad: 10}`, soma 100) | não | não | — |
| `period_id` | uuid fk `accountability_period` | sim | não | — |

`bid`
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `process_id` | uuid fk `procurement_process` | não | não | index (`process_id`) |
| `vendor_id` | uuid (M24) | não | não | unique (`process_id`, `vendor_id`) |
| `amount_minor` | bigint | não | não | — |
| `content` | jsonb (conteúdo do sobre) | não | sim (pode conter dados de persona natural) | acesso por RLS e papel de comissão; ver RN-7 |
| `sealed_at` | timestamptz | não | não | — |
| `opened_at`, `opened_by` | timestamptz, uuid | sim | não | — |

`bid_evaluation`
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `bid_id` | uuid fk `bid` | não | não | unique (`bid_id`, `evaluator_id`, `criterion`) |
| `evaluator_id` | uuid | não | não | — |
| `criterion` | enum `precio`, `plazo`, `experiencia`, `garantias`, `sostenibilidad` | não | não | — |
| `score` | smallint (0–10) | sim (nulo se `conflict_declared`) | não | — |
| `conflict_declared` | boolean | não | não | — |

`common_area_income` (anexo, RN-R1 a RN-R4)
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `source_kind` | enum `locacion_tercero`, `reserva_residente`, `comision_marketplace` (D-11) | não | não | index (`coproperty_id`, `source_kind`) |
| `contract_id` | uuid (M22/M16) | sim (obrigatório para `locacion_tercero`) | não | — |
| `amount_minor` | bigint | não | não | — |
| `currency_code` | char(3) | não | não | — |
| `destination_rule_key` | text (`jurisdiction_rule`, D-10) | sim | não | padrão FINV/`inversion` (D24, 2026-12-13); outro destino/split só com ata de assembleia (RN-R3) |
| `period_id` | uuid fk `accountability_period` | sim | não | — |

Consumidos, não criados aqui: `country_pack` e `jurisdiction_rule` ([multi-pais](../../architecture/multi-pais-nucleo-y-adaptadores.md) §3–4); `approval_thresholds` de M24 (D-6).

## 6. API

Planejada. Nenhuma rota de M32 existe (seção 9). Prefixo: `/v1/coproperties/:coproperty_id/accountability/...`, `/v1/coproperties/:coproperty_id/procurement/...` e `/v1/coproperties/:coproperty_id/portal/...` (rotas `portal/*` da tabela; RF-125: toda rota desta seção sob `/v1`). Papel = matriz da seção 3. Escritas que alteram estado financeiro ou de aprovação (publicar, adjudicar) exigem `Idempotency-Key`.

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| POST | `/v1/coproperties/:coproperty_id/accountability/periods` | `admin_ph` | `kind`, `period_start`, `period_end`, `management_company_id?` | 201 `borrador` | 400 sem `coproperty_id`; 409 período sobreposto; 422 `management_company_required` (RN-13) |
| POST | `/v1/coproperties/:coproperty_id/accountability/periods/:id/versions` | `admin_ph`, `accountant` (blocos financeiros) | `template_code` | 201 versão | 422 template fora do `country_pack`; 409 período `aprobada` |
| POST | `/v1/coproperties/:coproperty_id/accountability/periods/:id/submit` | `admin_ph` | — | 200 `pendiente_consejo` | 422 checklist incompleto (RN-3) |
| POST | `/v1/coproperties/:coproperty_id/accountability/periods/:id/publish` | `admin_ph` | `Idempotency-Key` | 200 `aprobada` publicada | 409 `signature_not_completed` (M36); 422 checklist incompleto |
| GET | `/v1/coproperties/:coproperty_id/accountability/periods/:id` | matriz §3 | — | 200 | 404 (inclui outro tenant, via RLS) |
| PUT | `/v1/coproperties/:coproperty_id/portal/policy` | consejo (D-4) | `level`, `valid_from`, `decision_ref` | 201 nova versão | 403 fora do consejo; 422 nível inválido |
| GET | `/v1/coproperties/:coproperty_id/portal/accountability` | `residente`, `copropietario` | — | 200 só `aprobada` no nível | 404 (nunca devolve borrador) |
| POST | `/v1/coproperties/:coproperty_id/procurement/processes` | `admin_ph` | `amount_minor`, `category`, `fecha_cierre` | 201 `borrador` com `threshold_code` | 422 `formal_process_required` (RN-5) |
| POST | `/v1/coproperties/:coproperty_id/procurement/processes/:id/publish` | `admin_ph` | `Idempotency-Key`, `weights` (soma 100) | 200 `publicada` | 422 pesos ≠ 100; 409 estado inválido |
| GET | `/v1/coproperties/:coproperty_id/procurement/processes/:id/bids` | membro de comissão após `fecha_cierre` | — | 200 | 403 antes de `fecha_cierre` ou fora da comissão (CA2) |
| POST | `/v1/coproperties/:coproperty_id/procurement/processes/:id/evaluations` | membro de comissão | `bid_id`, `criterion`, `score` ou `conflict_declared` | 201 | 422 `conflict_declared` com score (CA3); 409 duplicado |
| POST | `/v1/coproperties/:coproperty_id/procurement/processes/:id/award` | consejo (M36 `BOARD_MAJORITY`, D-5) | `Idempotency-Key`, `bid_id` | 200 `adjudicada` | 409 `signature_not_completed`; 422 `bid_id` sem avaliação completa |

## 7. Eventos

Planejados; dependem do envelope e do outbox ([ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md), `proposed`). Auditoria obrigatória em M34 (G-COMPLIANCE-AUDIT).

| Evento | Quando | Consumidor |
| --- | --- | --- |
| `accountability.period.published` | publicação de rendición com hash | M34, portal (M32) |
| `accountability.period.observed` | observação do consejo | M34, `admin_ph` |
| `procurement.process.published` | processo publicado com pesos | M34, M43 (convite a fornecedor) |
| `procurement.bid.opened` | abertura de sobre (quem e quando) | M34 |
| `procurement.awarded` | adjudicação firmada | M34, M24 (contrato), M13 (somente leitura) |
| `portal.policy.changed` | mudança de nível do portal | M34 |

## 8. Requisitos não funcionais

Jurisdição (Colômbia, fase atual):
- Fuso `America/Bogota` e locale `es-CO` para textos de produto, lidos do `country_pack`. Documentação em pt-BR.
- Moeda COP com `currency_code` e `amount_minor bigint`; sem float.
- Regras legais (Ley 675, Ley 527, Ley 1581) como dado em `jurisdiction_rule` com `source_ref` e `version`; valores `[PENDENTE-ASESOR]` até parecer.
- Nenhum nome de cidade, país ou moeda fixo no código proposto.

Separação Colômbia vs reaproveitável LATAM:

| Item | Específico da Colômbia (pacote CO) | Reaproveitável (núcleo LATAM) |
| --- | --- | --- |
| Aprovação de cuentas | regra de asamblea e consejo em `jurisdiction_rule` (Q-1, D-4) | estados `borrador` → `aprobada` e checklist (RN-1, RN-3) |
| Umbrales | valores em COP (D-3, Q-2) | `UM_*` como códigos; tabela versionada (`threshold_version_id`) |
| Firma | disclaimer Ley 527 (texto de pacote) | M36 com `BOARD_MAJORITY`, `DUAL`, `TRIPLE` como enum |
| PII de fornecedor | Ley 1581 (Q-10, D-12) | campo marcado como PII, classificação por pacote |
| Matriz de publicação | copy e disclaimer es-CO (Q-5) | níveis `minimo`, `estandar`, `ampliado` e filtro de estado |
| Licitação | ordem de pesos e sobre cerrado | algoritmo ponderado e auditoria de abertura |

Integrações que tocam documento, firma, fiscal ou banco referenciam [multi-pais](../../architecture/multi-pais-nucleo-y-adaptadores.md) §3 (adaptadores). Documento: M16 por `DocumentRepository`. Firma: M36 e ADR-005. Fiscal: M13 e `FiscalDocumentProvider`, fora deste módulo. Banco: M35. M32 não emite pagamento; pagamentos de contratos adjudicados ficam em M24 e M35 e passam por adaptador.

Auditoria: log append-only para publicação, abertura de sobre, avaliação, conflito e mudança de nível do portal (M34; G-COMPLIANCE-AUDIT).

Segurança: RLS por `coproperty_id` (fail-closed); Parte C limitada ao `management_company_id`; sobre fechado acessível só pela comissão após `fecha_cierre`.

Desempenho: listas paginadas por cursor; hash do paquete calculado na publicação e gravado; pontuação calculada na escrita, não na leitura.

## 9. Estado real no repo

Verificado com grep e leitura em `apps/api/src`, `apps/web/src`, `packages/contracts/src`, `apps/api/db/migrations`:

- Fixture antiga removida: `apps/api/src/modules/domain/dev-fixtures.ts` não existe mais; nenhum dado de fixture de rendición é servido. Seed de aprovações com `module_ref: "M32"`: `apps/api/src/modules/governance/store.ts:111` (`seedApprovalFixtures`).
- Rota real: `apps/api/src/app.ts:133-134` (`GET /v1/governance/rendicion-status`); handler em `apps/api/src/modules/governance/handlers.ts:54-73` (RBAC council, `admin_ph`, `revisor_fiscal`; resposta `{open_period, status, prestacion_administradora_required}`).
- Widgets: `apps/api/src/modules/council/handlers.ts` — bloco `widgets` de `handleCouncilDashboardSummary` — os três (`rendicion_period_open_m32`, `prestacion_administradora_pending`, `portal_transparencia_nivel`) retornam `null` até a persistência de rendición; a fixture `domain/dev-fixtures.ts` não existe mais e nenhum dado de fixture é servido.
- Contratos: `packages/contracts/src/governance.ts:19-23` (`rendicionStatusSchema`); `packages/contracts/src/council.ts:9-11`.
- Web: `apps/web/src/features/consejo/pages/ConsejoRendicionPage.tsx`; `apps/web/src/api/governance.ts` (`fetchApprovals`, `voteApproval`).
- Stub de M43 (não é M32): `apps/api/src/modules/procurement/handlers.ts:1-21` (`GET /v1/public/vendor-bids/:token`, rota em `apps/api/src/app.ts:174`). O stub responde `coproperty_id` sem sessão e carrega `_note: "Stub E1"`.
- Tabelas: `apps/api/src/db/schema.ts` (`managementCompanies`), `:29` (`coproperties`), `:50` (`memberships`). Nenhuma tabela de rendición, licitação, oferta ou avaliação. `country_code`: grep vazio em `apps/api/src/db/schema.ts`. Migrations: `0000_better_auth_core.sql`, `0001_tenant_rls.sql`.
- Testes: `apps/api/src/modules/p0-p1-routes.test.ts:41` (asserta `rendicion_period_open_m32 === "2025-Q3"`, dado de fixture) e `:89` (token de demo de vendor-bid retorna 200). `apps/api/src/modules/council/council-routes.test.ts` cobre só o shell.

Conclusão: `fixture`. Nenhum fluxo real de rendición ou licitação existe.

## 10. Testes

Planejados (nenhum existe). Mapeados aos critérios de aceite originais (CA1–CA7) e às capacidades (C1–C9) da versão anterior.

- T-1 (CA1, RN-2): `publish` de período sem M36 `completado` → 409. Defeito: publicação de documento não firmado.
- T-2 (CA2, RN-7): `GET /procurement/processes/:id/bids` antes de `fecha_cierre`, por quem não é comissão → 403 e nenhum valor. Defeito: vazamento de ofertas.
- T-3 (CA3, RN-9): avaliador com `conflict_declared` tenta pontuar → 422, e a pontuação não entra no total. Defeito: voto viciado.
- T-4 (CA4, RN-8): soma dos pesos ≠ 100 → 422; mesma entrada duas vezes gera o mesmo total. Defeito: pesos inconsistentes.
- T-5 (CA5, RN-5): compra ≥ `UM_LICITACION` com `category = cotizacion_informal` → 422 `formal_process_required`; compra < `UM_MENOR` aceita cotización informal. Defeito: processo errado para o valor.
- T-6 (CA6, RN-11): portal com nível `minimo` não lista licitação adjudicada. Defeito: vazamento por nível.
- T-7 (CA7, RLS): leitura cruzada entre copropiedades → 404 em período, processo e oferta. Defeito: fuga cross-tenant (G-TENANT).
- T-8 (RN-2): `portal/*` não devolve campos de `borrador`, `pendiente_*` e `observada`, mesmo com a UI ignorando o filtro. Defeito: filtro só de UI.
- T-9 (RN-3, C3): conciliação M35 vermelha sem waiver → publicação bloqueada; com waiver de consejo → permitida e registrada. Defeito: publicação com caixa inconsistente.
- T-10 (RN-6, C6): transição inválida (`adjudicada` → `evaluacion`) → 409; estados terminais não mudam. Defeito: reabertura de processo fechado.
- T-11 (RN-7, C7): abertura de sobre registra `opened_by` e `opened_at`; leitura posterior não altera o registro. Defeito: abertura não auditada.
- T-12 (RN-3, checklist 5): publicação grava evento `accountability.period.published` com hash. Defeito: publicação sem rastro.
- T-13 (RBAC, seção 3): `residente`, `copropietario`, `porteria`, `staff` recebem 403 em todas as escritas de M32; `GET /portal/accountability` só mostra `aprobada`. Defeito: vazamento a residente.
- T-14 (substituição de fixture): `apps/api/src/modules/p0-p1-routes.test.ts:41` e `:89` devem ser trocados por testes contra dados reais do módulo, sem repinar `2025-Q3`. Defeito: teste que passa com fixture e não cobre o fluxo.
- T-15 (RN-4, RN-14): mudança de umbral cria nova versão e não altera processo já criado. Defeito: reaprovação retroativa.
- T-16 (RN-R1): lançamento de `locacion_tercero` sem `contract_id` vigente → 422. Defeito: receita sem contrato na prestação de contas.
- T-17 (RN-R4): `comision_marketplace` não aparece em `portal/*` nem na prestação de contas até D-11 aceita. Defeito: exposição de comissão antes da decisão.
- T-18 (RN-1): observação do consejo devolve o período a `borrador` como nova versão, com a versão anterior preservada e o hash da versão observada não reaproveitado. Defeito: observação apagando histórico ou reaproveitando versão reprovada.
- T-19 (RN-10): `POST /procurement/processes/:id/award` sem M36 `completado` → 409 `signature_not_completed`; nenhuma adjudicação é gravada. Defeito: adjudicação sem firma (T-1 cobre só `publish` de rendición).
- T-20 (RN-12): nenhum item da lista sempre proibida (nómina por pessoa, documento de identidade de morosos, saldo de terceiros, expedientes M22 ativos, comparendos M25 com PII, borradores NIIF não aprovados, comentários internos) aparece em `portal/*` em nenhum dos três níveis, nem com `ampliado`. Defeito: vazamento de dado proibido por nível do portal.
- T-21 (RN-13): criação de período Parte C (`T-C-TRI`/`T-C-ANU`) sem `management_company_id` ativo → 422 `management_company_required`. Defeito: Parte C sem administradora ativa.
- T-22 (RN-R3): registro de `common_area_income` com `destination_rule_key` diferente de FINV sem ata de assembleia (M16) referenciada não é gravado; com a ata, é gravado. Defeito: destino de receita extra alterado sem decisão de assembleia.

> Nota: T-18 a T-22 acrescentados pelo card GES-164 (FDE, 2026-12-16), um teste por RN sem cobertura (RN-1, RN-10, RN-12, RN-13, RN-R3).

## 11. Debate e decisões

Debate é simulação, não decisão do CEO. Papéis sem fonte específica para M32 marcam [INFERÊNCIA]. Fontes principais: [debate CPO M32-M34](../../archive/2026-12/programa/debates/debate-cpo-m32-m34-governanca-ph.md), [debate CFO M35-M36](../../archive/2026-12/programa/debates/debate-cfo-m35-m36-finanzas-aprobaciones.md), [crítico M32-M34](../../archive/2026-12/programa/critico-revisao-m32-m34.md), [debate Legal](../../archive/2026-12/programa/debates/debate-legal.md).

| Papel | Posição (simulação) | Impacto |
| --- | --- | --- |
| CEO | Decide D-1, D-2, D-4, D-5, D-6, D-7, D-11. Já aceitou Parte A e B; GAP-17 fora deste módulo (D-9). | Decisão, não debate. |
| CTO | RLS por `coproperty_id` antes de qualquer tabela; sobre cerrado em tabela separada com acesso por RLS; `Idempotency-Key` em publicar e adjudicar [INFERÊNCIA]. | Impacto alto (G-TENANT). |
| SD | Wireframes W-M32-1 a W-M32-5 como base; estado `pendiente_consejo` visível para o consejo [INFERÊNCIA]. | Impacto médio. |
| SA | Dois subdomínios no mesmo módulo, com tabelas separadas; Parte C pelo `management_company_id`. | Impacto médio (arquitetura de tenant). |
| DP | Adjudicatário pessoa natural e `content` do sobre são PII; nomes no portal `ampliado` dependem de D-12 e Q-10. | Impacto alto. |
| CPO | Rendición e licitação integradas são o diferencial D17 (debate CPO, linha 13); portal por nível (matriz). | Impacto alto. |
| CFO | Umbrales COP não calibrados (D-3); paquete ligado a M13 (`asamblea`); receitas de locação e comissão por D-10 e D-11. | Impacto alto. |
| COO | Rendición mensal e trimestral e Parte C (SLA, personal asignado) [INFERÊNCIA]. | Impacto médio. |
| CMO | Não usar "igual que Edifito/Propi em licitaciones" sem checklist T=D ([matriz](../../product/matriz-portal-transparencia-m32.md), linha 96). | Impacto médio (copy). |
| CHRO | Personal asignado na Parte C sem nome individual; nómina proibida no portal (RN-12) [INFERÊNCIA]. | Impacto médio. |
| CCO | Copy de vendas de transparência depende de demo T=D; D-11 tem dono CCO. | Impacto médio. |
| CCS | Sem impacto direto: não há debate CCS específico sobre M32 [INFERÊNCIA]. Capacitação do consejo fica no plano de adoção. | Motivo: sem debate próprio. |
| CSO | Log append-only de publicação e de abertura de sobre; hash no export; RLS (G-COMPLIANCE-AUDIT). | Impacto alto. |
| Legal | Umbrales, copy do portal, asamblea (G-LEGAL-ASM), Ley 527 na firma; nenhum item validado (`[PENDENTE-ASESOR]`). | Impacto alto (Q-1, Q-2, Q-5). |
| Crítico | C-1 a C-6 abaixo. | Impacto alto. |

Decisões (D-n):
- D-1: Estado de G-ACCOUNTABILITY. `doc cumplido` (critico-consolidado.md:72, acta de 2026-12-08) × `en progreso` (critico-consolidado.md:124, R32 borrador com dictamen pendente). Estado: `pendente CEO`. Não escolher em silêncio.
- D-2: Escopo do bloqueio de GA. A acta exige dictamen Legal para umbrales e copy do portal (acta §3); a matriz diz que o dictamen «no bloquea doc ni E4 diseño» ([matriz](../../product/matriz-portal-transparencia-m32.md), linha 60); o Crítico diz «GA NO-GO até R32–R35» ([debate CPO](../../archive/2026-12/programa/debates/debate-cpo-m32-m34-governanca-ph.md), linha 72). Estado: `pendente CEO` + Legal.
- D-3: Valores de `UM_MENOR` (3.000.000 COP) e `UM_LICITACION` (15.000.000 COP). São default CEO sem dictamen ([plantillas](../../product/plantillas-rendicion-m32.md), linhas 34–42). Estado: `pendente asesor` + CFO.
- D-4: Instância que aprova a rendición: consejo, asamblea ou ambos. Os estados `pendiente_consejo` e `pendiente_asamblea` coexistem; o copy da matriz diz «aprobada en asamblea»; o original dizia «consejo aprueba Parte A e C». Estado: `pendente CEO` + asesor (G-LEGAL-ASM).
- D-5: Mecanismo de aprovação da rendición. A integração mapeia rendición a `DUAL` (admin + presidente) e a sequência do mesmo documento usa `BOARD_MAJORITY` ([integração M10-M32](../../product/integracion-firma-actas-rendicion-m10-m32.md)). Estado: `pendente CEO` + CTO.
- D-6: Dono dos umbrales: **uma tabela só** — `approval_thresholds` do M24 ([M24](M24-proveedores.md) RN-1, §5 desta spec), com `level1` = `UM_MENOR` e `level2` = `UM_LICITACION`; o processo M32 grava `threshold_version_id` vigente e `threshold_code` derivado, sem tabela paralela nem valores próprios. A calibração dos valores segue pendente (D-3 deste módulo + D-4 do M24; CEO + asesor/CFO). Estado: `aceita` (reconciliação RF-121, 2026-12-14: dono único M24).
- D-7: Papel de membro de comissão de licitação. Não existe em `roles.ts`. Estado: `pendente CEO` + CTO.
- D-8: Subdomínios `accountability` e `procurement` no mesmo módulo M32. Estado: `aceita` (debate CPO, linha 20; acta de cierre, Parte C).
- D-9: Subasta inversa e e-procurement (GAP-17) fora de M32; fase P2+ conforme debate CPO. Estado: `aceita` (debate CPO, linha 20).
- D-10: Destino da receita de locação de bem comum e de multas; limites legais (D-R2). Estado: destino `decidido` (D24, Julio, 2026-12-13): 100% do líquido ao Fondo de inversión y mejoras (FINV), separado de imprevistos, split só com ata, sem redução direta da cuota (RN-R3); limites de multas/juros seguem `pendente asesor` (Q-7/Q-8).
- D-11: Comissão de marketplace e de mídia: parte do condomínio ou só GestiaPH; como aparece na prestação de contas (D-R3). Estado: `pendente CEO` + CFO + CCO.
- D-12: Nome de adjudicatário pessoa natural no portal `ampliado`. Estado: `pendente asesor` + DP (Ley 1581, Q-10).
- D-13: vagas de garagem (R2) e rendimentos de fundos (R5 e R8) sem módulo no sistema. Dono: CEO + CFO. Estado: `pendente CEO`.

Objeções do Crítico (C-n):
- C-1: vazamento de ofertas antes do cierre. Resposta: RN-7, T-2, T-11; piloto só depois de T-2 passar.
- C-2: publicação sem firma ou com borrador. Resposta: RN-2, T-1, T-8.
- C-3: umbrales sem dictamen e promessa de conformidade com Ley 675. Resposta: D-2, D-3, Q-2; sem claim de conformidade no copy.
- C-4: gates contraditórios (G-ACCOUNTABILITY). Resposta: D-1.
- C-5: testes atuais pinam fixture (`p0-p1-routes.test.ts:41`). Resposta: T-14.
- C-6: stub de M43 expõe `coproperty_id` sem sessão (`procurement/handlers.ts`). Resposta: M43 deve remover o campo; fora deste módulo, registrado em R-5.

Conflitos de fonte (sem escolha silenciosa): D-1, D-2, D-4, D-5 e D-6.

## 12. Perguntas abertas

| ID | Pergunta | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | Ley 675 de 2001: a rendición anual exige aprovação em asamblea? Quórum e forma de registro. | Asesor legal CO | antes de GA |
| Q-2 | Valores de `UM_MENOR` e `UM_LICITACION` por tipo de copropiedad (plantillas, linha 42: validar com contador e abogado). | Contador + abogado CO | antes de GA |
| Q-3 | Obra estructural: quando exige asamblea, conforme reglamento (plantillas, linha 40). | Asesor legal CO | antes de GA |
| Q-4 | Prazo de retenção de rendición, licitación e avaliações. | Asesor legal CO | antes de E4 |
| Q-5 | Copy e disclaimer do portal: o dictamen é «válido para piloto» ou vinculante? ([matriz](../../product/matriz-portal-transparencia-m32.md), linhas 60–62). | Legal externo | antes do piloto |
| Q-6 | Fundo ordinário e cota: receitas de bens e zonas comuns entram no fundo e podem reduzir a cota? (análise, pergunta 1). — respondida no desenho por D24 (2026-12-13): padrão 100% FINV, sem redução direta da cuota (só via presupuesto aprovado), split só com ata. | Asesor legal CO p/ validade Ley 675 | D-10 (destino) decidida D24 |
| Q-7 | Limites de juros de mora e multas por reglamento, e forma de cálculo (análise, pergunta 2). | Asesor legal CO | antes de D-10 |
| Q-8 | Aplicação de excedentes e rendimentos de fundos de reserva (análise, pergunta 3). | Asesor legal CO + CFO | antes de D-10 |
| Q-9 | Contrato de locação de bem comum: forma, registro e prazos (análise, pergunta 4). | Asesor legal CO | antes de R3 |
| Q-10 | Nome e documento de adjudicatário pessoa natural: tratamento sob Ley 1581 de 2012 (D-12). | Legal + DP | antes de `ampliado` |
| Q-11 | Waiver de conciliação vermelha (M35): quem assina e com qual quórum ([plantillas](../../product/plantillas-rendicion-m32.md), checklist item 2). | CFO + consejo | antes de publicar |

## 13. Riscos

- R-1: Vazamento de ofertas antes do cierre. Alto impacto. Mitigação: T-2 e T-11 antes de qualquer piloto (C-1).
- R-2: Publicação de rendición sem M36 completo ou com campos de borrador. Mitigação: RN-2 no servidor; T-1 e T-8.
- R-3: Dependências M13, M35, M36, M10, M8 e M24 não implementadas; a rendición não tem dado real para compor o paquete. Mitigação: M32-1 entrega modelo e versão; M32-2 espera M13 e G-FISC.
- R-4: Umbrales e copy sem dictamen. Mitigação: D-2, D-3 e Q-2; nenhum claim de conformidade (C-3).
- R-5: La fixture de cotización (`getVendorBidByToken` en `domain/dev-fixtures.ts`) ya no existe: el archivo fue removido y `DEV_FIXTURES_ENABLED` no aparece en el código. El handler público actual `handlePublicVendorBidLookup` (`procurement/handlers.ts:231`) usa repositorio inyectado y responde 404 (`bid_not_found`) para token desconocido, expirado o usado y 410 (`bid_closed`) con ventana cerrada, sin devolver `coproperty_id` en la respuesta (M43 ya lo removió). El riesgo residual es que una futura exposición al vendor vuelva a incluir datos internos sin revisar el contrato público. Mitigación: T-14 (sustituir tests que pinan fixture).

## 14. Fora de escopo

- Subasta inversa e e-procurement (GAP-17; D-9, dono CEO, `aceita`).
- Vagas de garagem (R2) e rendimentos de fundos (R5 e R8): sem módulo no sistema (D-13, dono CEO + CFO, `pendente CEO`).
- Pagamentos salientes (M35; D-7 de M35, `pendente CEO`).

## 15. Backlog

| ID | Épica | Item | Gate |
| --- | --- | --- | --- |
| M32-1 | E4 ext. | Modelo de período e versões com RLS e `country_code`; substituir fixture (T-14). | G-ACCOUNTABILITY, G-TENANT |
| M32-2 | E4 ext. | Composição automática do paquete a partir de M13, M8, M24 (checklist RN-3). | G-FISC, G-ACCOUNTABILITY, D-1 |
| M32-3 | E4 ext. | Fluxo de aprovação com M36 e publicação só em `completado` (T-1, T-8, T-12). | G-LEGAL-ESIGN, G-LEGAL-ASM, D-4, D-5 |
| M32-4 | E4 ext. | Processo de licitación com sobre cerrado e auditoria de abertura (T-2, T-10, T-11). | G-ACCOUNTABILITY, D-6, D-7 |
| M32-5 | E4 ext. | Matriz ponderada e conflito de interés (T-3, T-4). | G-COMPLIANCE-AUDIT |
| M32-6 | E4 ext. | Portal L3 em três níveis (T-6, T-7, RN-11). | G-ACCOUNTABILITY, D-2, Q-5 |
| M32-7 | E4 ext. | Prestação da administradora, Parte C (T-C-TRI, T-C-ANU). | M22 e M31 (dependência); D-8 aceita |
| M32-8 | E4 ext. | Receita de locação e comissão no paquete (anexo, T-16, T-17). | D-10, D-11, Q-9 |
